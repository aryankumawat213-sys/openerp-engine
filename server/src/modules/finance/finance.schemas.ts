import { z } from 'zod';
import { uuidSchema } from '../../core/validation/parse.js';

export const INVOICE_STATUSES = ['DRAFT', 'SENT', 'PAID', 'VOID'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_METHODS = ['BANK_TRANSFER', 'CARD', 'CASH', 'OTHER'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const invoiceNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, 'Invoice number must be at least 2 characters')
  .max(64)
  .regex(
    /^[A-Z0-9][A-Z0-9._-]*$/,
    'Invoice number must start with a letter or number and contain no spaces'
  );

export const invoiceLineItemInputSchema = z.object({
  description: z.string().trim().min(1, 'Line description is required').max(255),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  unitPriceCents: z.number().int().min(0, 'Unit price cannot be negative'),
});

export const createInvoiceSchema = z.object({
  invoiceNumber: invoiceNumberSchema,
  customerName: z.string().trim().min(1, 'Customer name is required').max(150),
  customerEmail: z.string().trim().email().toLowerCase().optional(),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .length(3, 'Currency must be a 3-letter ISO code (e.g. USD)')
    .default('USD'),
  taxCents: z.number().int().min(0, 'Tax cannot be negative').default(0),
  dueDate: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  notes: z.string().trim().max(1000).optional(),
  lineItems: z.array(invoiceLineItemInputSchema).min(1, 'Invoice must have at least 1 line item'),
});

export const listInvoicesQuerySchema = z.object({
  status: z.enum(INVOICE_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const recordPaymentSchema = z.object({
  amountCents: z.number().int().min(1, 'Payment amount must be greater than zero'),
  method: z.enum(PAYMENT_METHODS).default('BANK_TRANSFER'),
  reference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const financeOrgParamSchema = z.object({
  organizationId: uuidSchema,
});

export const financeInvoiceParamSchema = z.object({
  organizationId: uuidSchema,
  invoiceId: uuidSchema,
});

export type InvoiceLineItemInput = z.infer<typeof invoiceLineItemInputSchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
