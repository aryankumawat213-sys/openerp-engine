import { z } from 'zod';
import { uuidSchema } from '../../core/validation/parse.js';

export const STOCK_MOVEMENT_TYPES = ['IN', 'OUT', 'ADJUSTMENT'] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const skuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, 'SKU must be at least 2 characters')
  .max(64, 'SKU must be at most 64 characters')
  .regex(
    /^[A-Z0-9][A-Z0-9._-]*$/,
    'SKU must start with a letter or number and contain only letters, numbers, dots, hyphens, or underscores'
  );

export const inventoryOrgParamSchema = z.object({
  organizationId: uuidSchema,
});

export const inventoryItemParamSchema = z.object({
  organizationId: uuidSchema,
  itemId: uuidSchema,
});

export const createInventoryItemSchema = z.object({
  sku: skuSchema,
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).optional(),
  unit: z.string().trim().min(1).max(30).default('unit'),
  quantity: z.number().int().min(0, 'Initial quantity cannot be negative').default(0),
  reorderLevel: z.number().int().min(0, 'Reorder level cannot be negative').default(0),
  unitPriceCents: z.number().int().min(0, 'Unit price cannot be negative').default(0),
});

export const updateInventoryItemSchema = z
  .object({
    sku: skuSchema.optional(),
    name: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    reorderLevel: z.number().int().min(0).optional(),
    unitPriceCents: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const listInventoryItemsQuerySchema = z.object({
  lowStock: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const listStockMovementsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const recordStockMovementSchema = z
  .object({
    type: z.enum(STOCK_MOVEMENT_TYPES),
    quantity: z.number().int().refine((n) => n !== 0, {
      message: 'Quantity cannot be zero',
    }),
    reason: z.string().trim().max(255).optional(),
    reference: z.string().trim().max(120).optional(),
  })
  .superRefine((data, ctx) => {
    if ((data.type === 'IN' || data.type === 'OUT') && data.quantity < 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['quantity'],
        message: `Quantity must be positive for ${data.type} movements`,
      });
    }
  });

export type CreateInventoryItemInput = z.infer<typeof createInventoryItemSchema>;
export type UpdateInventoryItemInput = z.infer<typeof updateInventoryItemSchema>;
export type ListInventoryItemsQuery = z.infer<typeof listInventoryItemsQuerySchema>;
export type ListStockMovementsQuery = z.infer<typeof listStockMovementsQuerySchema>;
export type RecordStockMovementInput = z.infer<typeof recordStockMovementSchema>;
