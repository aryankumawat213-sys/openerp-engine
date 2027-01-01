import { z } from 'zod';
import { uuidSchema } from '../../core/validation/parse.js';

export const auditOrganizationParamSchema = z.object({
  organizationId: uuidSchema,
});

export const listAuditLogsQuerySchema = z.object({
  action: z.string().trim().min(1).max(100).optional(),
  entityType: z.string().trim().min(1).max(100).optional(),
  entityId: z.string().trim().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
