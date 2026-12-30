import { z } from 'zod';
import { uuidSchema } from '../../core/validation/parse.js';

export const moduleKeySchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Module key must be at least 2 characters')
  .max(50, 'Module key must be at most 50 characters')
  .regex(
    /^[a-z][a-z0-9_-]*$/,
    'Module key must start with a letter and contain only lowercase letters, numbers, hyphens, or underscores'
  );

export const moduleKeyParamSchema = z.object({
  key: moduleKeySchema,
});

export const createModuleSchema = z.object({
  key: moduleKeySchema,
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
});

export const updateModuleSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const organizationParamSchema = z.object({
  organizationId: uuidSchema,
});

export const organizationModuleParamSchema = z.object({
  organizationId: uuidSchema,
  moduleKey: moduleKeySchema,
});

export const listOrganizationModulesQuerySchema = z.object({
  enabled: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export const enableOrganizationModuleSchema = z.object({
  moduleKey: moduleKeySchema,
});

export const updateOrganizationModuleSchema = z.object({
  enabled: z.boolean(),
});

export type CreateModuleInput = z.infer<typeof createModuleSchema>;
export type UpdateModuleInput = z.infer<typeof updateModuleSchema>;
