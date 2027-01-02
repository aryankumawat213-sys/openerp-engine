import { z } from 'zod';
import { uuidSchema } from '../../core/validation/parse.js';
import { workflowKeySchema } from '../workflows/workflow.schemas.js';
import { RULE_OPERATORS } from './rule-evaluator.js';

export const BUSINESS_RULE_ACTION_TYPES = ['START_WORKFLOW', 'AUDIT_ALERT'] as const;
export type BusinessRuleActionType = (typeof BUSINESS_RULE_ACTION_TYPES)[number];

export const ruleConditionSchema = z.object({
  field: z.string().trim().min(1).max(120),
  operator: z.enum(RULE_OPERATORS),
  value: z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(z.union([z.string(), z.number(), z.boolean()])),
  ]),
});

const startWorkflowActionConfigSchema = z.object({
  workflowKey: workflowKeySchema,
  titleTemplate: z.string().trim().min(2).max(200).optional(),
});

const auditAlertActionConfigSchema = z.object({
  severity: z.enum(['INFO', 'WARNING', 'CRITICAL']).default('WARNING'),
  messageTemplate: z.string().trim().min(2).max(300),
});

export const createBusinessRuleSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).optional(),
    triggerEvent: z
      .string()
      .trim()
      .min(3)
      .max(120)
      .regex(/^[a-z][a-z0-9_.-]*$/, 'Trigger event must be lowercase dot-notation (e.g. inventory.stock_low)'),
    conditions: z.array(ruleConditionSchema).default([]),
    actionType: z.enum(BUSINESS_RULE_ACTION_TYPES),
    actionConfig: z.record(z.string(), z.unknown()),
    enabled: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.triggerEvent.startsWith('rule.')) {
      ctx.addIssue({
        code: 'custom',
        path: ['triggerEvent'],
        message: 'Rules cannot trigger on internal rule.* events',
      });
    }

    const configSchema =
      data.actionType === 'START_WORKFLOW'
        ? startWorkflowActionConfigSchema
        : auditAlertActionConfigSchema;

    const parsed = configSchema.safeParse(data.actionConfig);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({
          code: 'custom',
          path: ['actionConfig', ...issue.path],
          message: issue.message,
        });
      }
    }
  });

export const updateBusinessRuleSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    conditions: z.array(ruleConditionSchema).optional(),
    enabled: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const testBusinessRuleSchema = z.object({
  payload: z.record(z.string(), z.unknown()),
});

export const ruleOrgParamSchema = z.object({
  organizationId: uuidSchema,
});

export const ruleParamSchema = z.object({
  organizationId: uuidSchema,
  ruleId: uuidSchema,
});

export type CreateBusinessRuleInput = z.infer<typeof createBusinessRuleSchema>;
export type UpdateBusinessRuleInput = z.infer<typeof updateBusinessRuleSchema>;
export type StartWorkflowActionConfig = z.infer<typeof startWorkflowActionConfigSchema>;
export type AuditAlertActionConfig = z.infer<typeof auditAlertActionConfigSchema>;
