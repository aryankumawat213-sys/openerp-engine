import { eventBus } from '../../core/engine/event-bus.js';
import { AppError } from '../../core/errors/app-error.js';
import { db } from '../../prisma/db.js';
import type {
  CreateInvoiceInput,
  InvoiceLineItemInput,
  ListInvoicesQuery,
  RecordPaymentInput,
} from './finance.schemas.js';

export function computeInvoiceTotals(
  lineItems: readonly InvoiceLineItemInput[],
  taxCents: number
): {
  lines: Array<InvoiceLineItemInput & { lineTotalCents: number }>;
  subtotalCents: number;
  totalCents: number;
} {
  let subtotalCents = 0;
  const lines = lineItems.map((line) => {
    const lineTotalCents = line.quantity * line.unitPriceCents;
    subtotalCents += lineTotalCents;
    return { ...line, lineTotalCents };
  });

  return {
    lines,
    subtotalCents,
    totalCents: subtotalCents + taxCents,
  };
}

export const financeService = {
  async listInvoices(organizationId: string, query: ListInvoicesQuery) {
    const filter: {
      organizationId: string;
      status?: 'DRAFT' | 'SENT' | 'PAID' | 'VOID';
    } = { organizationId };

    if (query.status) {
      filter.status = query.status;
    }

    return db.orm.public.Invoice.where(filter)
      .orderBy((inv) => inv.createdAt.desc())
      .offset(query.offset)
      .limit(query.limit)
      .all();
  },

  async getInvoice(organizationId: string, invoiceId: string) {
    const invoice = await db.orm.public.Invoice.where({
      id: invoiceId,
      organizationId,
    }).first();

    if (!invoice) {
      throw AppError.notFound('Invoice not found');
    }

    const [lineItems, payments] = await Promise.all([
      db.orm.public.InvoiceLineItem.where({ organizationId, invoiceId })
        .orderBy((li) => li.createdAt.asc())
        .all(),
      db.orm.public.Payment.where({ organizationId, invoiceId })
        .orderBy((p) => p.paidAt.desc())
        .all(),
    ]);

    return {
      ...invoice,
      lineItems,
      payments,
    };
  },

  async createInvoice(
    organizationId: string,
    actorId: string,
    input: CreateInvoiceInput
  ) {
    const { lines, subtotalCents, totalCents } = computeInvoiceTotals(
      input.lineItems,
      input.taxCents
    );

    const dueDate = input.dueDate ? new Date(input.dueDate) : null;

    const result = await db.transaction(async (tx) => {
      const invoice = await tx.orm.public.Invoice.create({
        organizationId,
        invoiceNumber: input.invoiceNumber,
        customerName: input.customerName,
        customerEmail: input.customerEmail ?? null,
        currency: input.currency,
        status: 'DRAFT',
        subtotalCents,
        taxCents: input.taxCents,
        totalCents,
        paidCents: 0,
        dueDate,
        notes: input.notes ?? null,
        createdById: actorId,
      });

      const createdLines = [];
      for (const line of lines) {
        const createdLine = await tx.orm.public.InvoiceLineItem.create({
          organizationId,
          invoiceId: invoice.id,
          description: line.description,
          quantity: line.quantity,
          unitPriceCents: line.unitPriceCents,
          lineTotalCents: line.lineTotalCents,
        });
        createdLines.push(createdLine);
      }

      return {
        ...invoice,
        lineItems: createdLines,
        payments: [],
      };
    });

    await eventBus.emit('finance.invoice_created', {
      organizationId,
      actorId,
      invoiceId: result.id,
      invoiceNumber: result.invoiceNumber,
      customerName: result.customerName,
      currency: result.currency,
      totalCents: result.totalCents,
    });

    return result;
  },

  async sendInvoice(organizationId: string, actorId: string, invoiceId: string) {
    const existing = await db.orm.public.Invoice.where({
      id: invoiceId,
      organizationId,
    }).first();

    if (!existing) {
      throw AppError.notFound('Invoice not found');
    }

    if (existing.status !== 'DRAFT') {
      throw AppError.conflict(`Only DRAFT invoices can be sent (current status: ${existing.status})`);
    }

    const updated = await db.orm.public.Invoice.where({
      id: invoiceId,
      organizationId,
    }).updateFirst({
      status: 'SENT',
      issuedAt: new Date(),
    });

    await eventBus.emit('finance.invoice_sent', {
      organizationId,
      actorId,
      invoiceId: updated!.id,
      invoiceNumber: updated!.invoiceNumber,
      customerName: updated!.customerName,
      totalCents: updated!.totalCents,
    });

    return updated!;
  },

  async voidInvoice(organizationId: string, actorId: string, invoiceId: string) {
    const existing = await db.orm.public.Invoice.where({
      id: invoiceId,
      organizationId,
    }).first();

    if (!existing) {
      throw AppError.notFound('Invoice not found');
    }

    if (existing.status === 'PAID') {
      throw AppError.conflict('Cannot void a PAID invoice');
    }

    if (existing.status === 'VOID') {
      throw AppError.conflict('Invoice is already VOID');
    }

    if (existing.paidCents > 0) {
      throw AppError.conflict('Cannot void an invoice that already has recorded payments');
    }

    const updated = await db.orm.public.Invoice.where({
      id: invoiceId,
      organizationId,
    }).updateFirst({
      status: 'VOID',
    });

    await eventBus.emit('finance.invoice_voided', {
      organizationId,
      actorId,
      invoiceId: updated!.id,
      invoiceNumber: updated!.invoiceNumber,
    });

    return updated!;
  },

  async recordPayment(
    organizationId: string,
    actorId: string,
    invoiceId: string,
    input: RecordPaymentInput
  ) {
    const result = await db.transaction(async (tx) => {
      const existing = await tx.orm.public.Invoice.where({
        id: invoiceId,
        organizationId,
      }).first();

      if (!existing) {
        throw AppError.notFound('Invoice not found');
      }

      if (existing.status === 'VOID') {
        throw AppError.conflict('Cannot record payment on a VOID invoice');
      }

      if (existing.status === 'PAID') {
        throw AppError.conflict('Invoice is already fully PAID');
      }

      const remainingCents = existing.totalCents - existing.paidCents;
      if (input.amountCents > remainingCents) {
        throw AppError.conflict(
          `Payment amount (${input.amountCents}) exceeds remaining balance (${remainingCents})`
        );
      }

      const newPaidCents = existing.paidCents + input.amountCents;
      const isNowPaid = newPaidCents >= existing.totalCents;

      const payment = await tx.orm.public.Payment.create({
        organizationId,
        invoiceId,
        amountCents: input.amountCents,
        method: input.method,
        reference: input.reference ?? null,
        notes: input.notes ?? null,
        recordedById: actorId,
      });

      const updatedInvoice = await tx.orm.public.Invoice.where({
        id: invoiceId,
        organizationId,
      }).updateFirst({
        paidCents: newPaidCents,
        status: isNowPaid ? 'PAID' : existing.status === 'DRAFT' ? 'SENT' : existing.status,
        issuedAt: existing.issuedAt ?? new Date(),
        ...(isNowPaid ? { paidAt: new Date() } : {}),
      });

      return {
        invoice: updatedInvoice!,
        payment,
        isNowPaid,
      };
    });

    await eventBus.emit('finance.payment_recorded', {
      organizationId,
      actorId,
      invoiceId: result.invoice.id,
      invoiceNumber: result.invoice.invoiceNumber,
      paymentId: result.payment.id,
      amountCents: result.payment.amountCents,
      method: result.payment.method,
      paidCents: result.invoice.paidCents,
      totalCents: result.invoice.totalCents,
    });

    if (result.isNowPaid) {
      await eventBus.emit('finance.invoice_paid', {
        organizationId,
        actorId,
        invoiceId: result.invoice.id,
        invoiceNumber: result.invoice.invoiceNumber,
        customerName: result.invoice.customerName,
        totalCents: result.invoice.totalCents,
      });
    }

    return {
      invoice: result.invoice,
      payment: result.payment,
    };
  },

  async getSummary(organizationId: string) {
    const invoices = await db.orm.public.Invoice.where({ organizationId }).all();

    let draftCount = 0;
    let sentCount = 0;
    let paidCount = 0;
    let voidCount = 0;
    let totalBilledCents = 0;
    let totalCollectedCents = 0;

    for (const inv of invoices) {
      if (inv.status === 'DRAFT') draftCount += 1;
      else if (inv.status === 'SENT') sentCount += 1;
      else if (inv.status === 'PAID') paidCount += 1;
      else if (inv.status === 'VOID') voidCount += 1;

      if (inv.status !== 'VOID') {
        totalBilledCents += inv.totalCents;
        totalCollectedCents += inv.paidCents;
      }
    }

    return {
      totalInvoices: invoices.length,
      draftCount,
      sentCount,
      paidCount,
      voidCount,
      totalBilledCents,
      totalCollectedCents,
      outstandingCents: Math.max(0, totalBilledCents - totalCollectedCents),
    };
  },
};
