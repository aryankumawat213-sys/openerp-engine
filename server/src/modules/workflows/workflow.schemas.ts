import { z } from 'zod';
import { MEMBERSHIP_ROLES } from '../../core/auth/permissions.js';
import { uuidSchema } from '../../core/validation/parse.js';

export const WORKFLOW_INSTANCE_STATUSES = ['OPEN', 'COMPLETED', 'CANCELLED'] as const;
export type WorkflowInstanceStatus = (typeof WORKFLOW_INSTANCE_STATUSES)[number];

export const workflowKeySchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(64)
  .regex(
    /^[a-z][a-z0-9_-]*$/,
    'Key must start with a letter and contain only lowercase letters, numbers, hyphens, or underscores'
  );

export const workflowStateKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, 'State key must be alphanumeric with hyphens or underscores');

export const workflowStateSchema = z.object({
  key: workflowStateKeySchema,
  label: z.string().trim().min(1).max(100),
  isTerminal: z.boolean().default(false),
});

export const workflowTransitionSchema = z.object({
  key: workflowKeySchema,
  label: z.string().trim().min(1).max(100),
  from: workflowStateKeySchema,
  to: workflowStateKeySchema,
  allowedRoles: z.array(z.enum(MEMBERSHIP_ROLES)).min(1).optional(),
});

export const createWorkflowDefinitionSchema = z
  .object({
    key: workflowKeySchema,
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).optional(),
    entityType: z.string().trim().min(2).max(80),
    initialState: workflowStateKeySchema,
    states: z.array(workflowStateSchema).min(2, 'Workflow must have at least 2 states'),
    transitions: z
      .array(workflowTransitionSchema)
      .min(1, 'Workflow must have at least 1 transition'),
    active: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    const stateKeys = new Set<string>();
    data.states.forEach((state, idx) => {
      if (stateKeys.has(state.key)) {
        ctx.addIssue({
          code: 'custom',
          path: ['states', idx, 'key'],
          message: `Duplicate state key "${state.key}"`,
        });
      }
      stateKeys.add(state.key);
    });

    if (!stateKeys.has(data.initialState)) {
      ctx.addIssue({
        code: 'custom',
        path: ['initialState'],
        message: `Initial state "${data.initialState}" must exist in states`,
      });
    }

    const fromTransitionKeys = new Set<string>();
    data.transitions.forEach((tr, idx) => {
      if (!stateKeys.has(tr.from)) {
        ctx.addIssue({
          code: 'custom',
          path: ['transitions', idx, 'from'],
          message: `Source state "${tr.from}" does not exist in states`,
        });
      }
      if (!stateKeys.has(tr.to)) {
        ctx.addIssue({
          code: 'custom',
          path: ['transitions', idx, 'to'],
          message: `Target state "${tr.to}" does not exist in states`,
        });
      }
      const pairKey = `${tr.from}:${tr.key}`;
      if (fromTransitionKeys.has(pairKey)) {
        ctx.addIssue({
          code: 'custom',
          path: ['transitions', idx, 'key'],
          message: `Duplicate transition "${tr.key}" from state "${tr.from}"`,
        });
      }
      fromTransitionKeys.add(pairKey);
    });
  });

export const updateWorkflowDefinitionSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const startWorkflowInstanceSchema = z.object({
  workflowKey: workflowKeySchema,
  title: z.string().trim().min(2).max(200),
  entityId: z.string().trim().min(1).max(120).optional(),
  context: z.record(z.string(), z.unknown()).optional(),
});

export const executeTransitionSchema = z.object({
  transitionKey: workflowKeySchema,
  comment: z.string().trim().max(500).optional(),
});

export const listInstancesQuerySchema = z.object({
  status: z.enum(WORKFLOW_INSTANCE_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const workflowOrgParamSchema = z.object({
  organizationId: uuidSchema,
});

export const workflowDefinitionParamSchema = z.object({
  organizationId: uuidSchema,
  definitionId: uuidSchema,
});

export const workflowInstanceParamSchema = z.object({
  organizationId: uuidSchema,
  instanceId: uuidSchema,
});

export type WorkflowStateDef = z.infer<typeof workflowStateSchema>;
export type WorkflowTransitionDef = z.infer<typeof workflowTransitionSchema>;
export type CreateWorkflowDefinitionInput = z.infer<typeof createWorkflowDefinitionSchema>;
export type UpdateWorkflowDefinitionInput = z.infer<typeof updateWorkflowDefinitionSchema>;
export type StartWorkflowInstanceInput = z.infer<typeof startWorkflowInstanceSchema>;
export type ExecuteTransitionInput = z.infer<typeof executeTransitionSchema>;
export type ListInstancesQuery = z.infer<typeof listInstancesQuerySchema>;
