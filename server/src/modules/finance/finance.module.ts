import type { DomainEventBus } from '../../core/engine/event-bus.js';
import type { ErpModuleDefinition } from '../../core/engine/module-contract.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import financeRoutes from './finance.routes.js';

export function registerFinanceEventHandlers(bus: DomainEventBus): void {
  bus.on('finance.invoice_created', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'finance.invoice_created',
      entityType: 'invoice',
      entityId: String(payload['invoiceId']),
      metadata: {
        invoiceNumber: String(payload['invoiceNumber']),
        customerName: String(payload['customerName']),
        currency: String(payload['currency']),
        totalCents: Number(payload['totalCents']),
      },
    });
  });

  bus.on('finance.invoice_sent', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'finance.invoice_sent',
      entityType: 'invoice',
      entityId: String(payload['invoiceId']),
      metadata: {
        invoiceNumber: String(payload['invoiceNumber']),
        totalCents: Number(payload['totalCents']),
      },
    });
  });

  bus.on('finance.invoice_voided', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'finance.invoice_voided',
      entityType: 'invoice',
      entityId: String(payload['invoiceId']),
      metadata: {
        invoiceNumber: String(payload['invoiceNumber']),
      },
    });
  });

  bus.on('finance.payment_recorded', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'finance.payment_recorded',
      entityType: 'invoice',
      entityId: String(payload['invoiceId']),
      metadata: {
        invoiceNumber: String(payload['invoiceNumber']),
        paymentId: String(payload['paymentId']),
        amountCents: Number(payload['amountCents']),
        method: String(payload['method']),
        paidCents: Number(payload['paidCents']),
        totalCents: Number(payload['totalCents']),
      },
    });
  });

  bus.on('finance.invoice_paid', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'finance.invoice_paid',
      entityType: 'invoice',
      entityId: String(payload['invoiceId']),
      metadata: {
        invoiceNumber: String(payload['invoiceNumber']),
        customerName: String(payload['customerName']),
        totalCents: Number(payload['totalCents']),
      },
    });
  });
}

export const financeModule: ErpModuleDefinition = {
  key: 'finance',
  name: 'Finance Management',
  version: '1.0.0',
  description: 'Multi-tenant invoicing, line items, payment ledger, and receivables summary',
  tenantScoped: true,
  routePrefix: '/finance',
  router: financeRoutes,
  permissions: [
    {
      key: 'finance:read',
      description: 'View invoices, payments, and financial summary',
      defaultRoles: ['OWNER', 'ADMIN', 'MEMBER'],
    },
    {
      key: 'finance:write',
      description: 'Create, send, and void invoices',
      defaultRoles: ['OWNER', 'ADMIN'],
    },
    {
      key: 'finance:pay',
      description: 'Record payments against invoices',
      defaultRoles: ['OWNER', 'ADMIN'],
    },
  ],
  registerEventHandlers: registerFinanceEventHandlers,
};
