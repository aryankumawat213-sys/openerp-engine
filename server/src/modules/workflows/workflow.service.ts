import type { MembershipRole } from '../../core/auth/permissions.js';
import { eventBus } from '../../core/engine/event-bus.js';
import { AppError } from '../../core/errors/app-error.js';
import type { JsonObject, JsonValue } from '../audit-logs/audit-log.service.js';
import { db } from '../../prisma/db.js';
import type {
  CreateWorkflowDefinitionInput,
  ExecuteTransitionInput,
  ListInstancesQuery,
  StartWorkflowInstanceInput,
  UpdateWorkflowDefinitionInput,
  WorkflowStateDef,
  WorkflowTransitionDef,
} from './workflow.schemas.js';

function toJsonValue(value: unknown): JsonValue {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => toJsonValue(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, JsonValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = toJsonValue(v);
      }
    }
    return out;
  }
  return String(value);
}

export function getAvailableTransitions(
  currentState: string,
  transitions: readonly WorkflowTransitionDef[],
  role?: MembershipRole
): WorkflowTransitionDef[] {
  return transitions.filter((tr) => {
    if (tr.from !== currentState) return false;
    if (role && tr.allowedRoles && tr.allowedRoles.length > 0) {
      return tr.allowedRoles.includes(role);
    }
    return true;
  });
}

export const workflowService = {
  async listDefinitions(organizationId: string) {
    return db.orm.public.WorkflowDefinition.where({ organizationId })
      .orderBy((d) => d.createdAt.desc())
      .all();
  },

  async createDefinition(
    organizationId: string,
    actorId: string,
    input: CreateWorkflowDefinitionInput
  ) {
    const definition = await db.orm.public.WorkflowDefinition.create({
      organizationId,
      key: input.key,
      name: input.name,
      description: input.description ?? null,
      entityType: input.entityType,
      initialState: input.initialState,
      states: toJsonValue(input.states),
      transitions: toJsonValue(input.transitions),
      active: input.active,
    });

    await eventBus.emit('workflow.definition_created', {
      organizationId,
      actorId,
      definitionId: definition.id,
      key: definition.key,
      name: definition.name,
      entityType: definition.entityType,
    });

    return definition;
  },

  async updateDefinition(
    organizationId: string,
    definitionId: string,
    input: UpdateWorkflowDefinitionInput
  ) {
    const updated = await db.orm.public.WorkflowDefinition.where({
      id: definitionId,
      organizationId,
    }).updateFirst(input);

    if (!updated) {
      throw AppError.notFound('Workflow definition not found');
    }

    return updated;
  },

  async deleteDefinition(organizationId: string, definitionId: string) {
    const deleted = await db.orm.public.WorkflowDefinition.where({
      id: definitionId,
      organizationId,
    }).deleteFirst();

    if (!deleted) {
      throw AppError.notFound('Workflow definition not found');
    }

    return deleted;
  },

  async listInstances(organizationId: string, query: ListInstancesQuery) {
    const filter: {
      organizationId: string;
      status?: 'OPEN' | 'COMPLETED' | 'CANCELLED';
    } = { organizationId };

    if (query.status) {
      filter.status = query.status;
    }

    return db.orm.public.WorkflowInstance.where(filter)
      .include('definition')
      .orderBy((inst) => inst.createdAt.desc())
      .offset(query.offset)
      .limit(query.limit)
      .all();
  },

  async getInstance(organizationId: string, instanceId: string) {
    const instance = await db.orm.public.WorkflowInstance.where({
      id: instanceId,
      organizationId,
    })
      .include('definition')
      .first();

    if (!instance) {
      throw AppError.notFound('Workflow instance not found');
    }

    const history = await db.orm.public.WorkflowTransitionLog.where({
      organizationId,
      instanceId,
    })
      .orderBy((log) => log.createdAt.asc())
      .all();

    return {
      ...instance,
      history,
    };
  },

  async startInstance(
    organizationId: string,
    actorId: string | null,
    input: StartWorkflowInstanceInput
  ) {
    const definition = await db.orm.public.WorkflowDefinition.where({
      organizationId,
      key: input.workflowKey,
    }).first();

    if (!definition) {
      throw AppError.notFound(`Workflow definition "${input.workflowKey}" not found`);
    }

    if (!definition.active) {
      throw AppError.conflict(`Workflow definition "${input.workflowKey}" is inactive`);
    }

    const states = definition.states as unknown as WorkflowStateDef[];
    const initialDef = states.find((s) => s.key === definition.initialState);
    const initialStatus = initialDef?.isTerminal ? 'COMPLETED' : 'OPEN';

    const instance = await db.orm.public.WorkflowInstance.create({
      organizationId,
      definitionId: definition.id,
      entityType: definition.entityType,
      entityId: input.entityId ?? null,
      title: input.title,
      currentState: definition.initialState,
      status: initialStatus,
      context: input.context ? (toJsonValue(input.context) as JsonObject) : null,
      createdById: actorId,
    });

    await eventBus.emit('workflow.started', {
      organizationId,
      actorId,
      instanceId: instance.id,
      workflowKey: definition.key,
      title: instance.title,
      entityType: instance.entityType,
      entityId: instance.entityId,
      currentState: instance.currentState,
    });

    return {
      ...instance,
      definition,
    };
  },

  async executeTransition(
    organizationId: string,
    instanceId: string,
    actorId: string,
    actorRole: MembershipRole,
    input: ExecuteTransitionInput
  ) {
    const result = await db.transaction(async (tx) => {
      const instance = await tx.orm.public.WorkflowInstance.where({
        id: instanceId,
        organizationId,
      })
        .include('definition')
        .first();

      if (!instance) {
        throw AppError.notFound('Workflow instance not found');
      }

      if (instance.status !== 'OPEN') {
        throw AppError.conflict(
          `Cannot transition workflow instance because its status is ${instance.status}`
        );
      }

      const states = instance.definition.states as unknown as WorkflowStateDef[];
      const transitions = instance.definition.transitions as unknown as WorkflowTransitionDef[];

      const transition = transitions.find(
        (tr) => tr.from === instance.currentState && tr.key === input.transitionKey
      );

      if (!transition) {
        throw AppError.conflict(
          `Transition "${input.transitionKey}" is not valid from state "${instance.currentState}"`
        );
      }

      if (
        transition.allowedRoles &&
        transition.allowedRoles.length > 0 &&
        !transition.allowedRoles.includes(actorRole)
      ) {
        throw AppError.forbidden(
          `Role "${actorRole}" is not allowed to execute transition "${transition.key}" (requires: ${transition.allowedRoles.join(', ')})`
        );
      }

      const targetState = states.find((s) => s.key === transition.to);
      const nextStatus = targetState?.isTerminal ? 'COMPLETED' : 'OPEN';

      const updated = await tx.orm.public.WorkflowInstance.where({
        id: instanceId,
        organizationId,
      }).updateFirst({
        currentState: transition.to,
        status: nextStatus,
      });

      const log = await tx.orm.public.WorkflowTransitionLog.create({
        organizationId,
        instanceId,
        transitionKey: transition.key,
        fromState: instance.currentState,
        toState: transition.to,
        actorId,
        comment: input.comment ?? null,
      });

      return {
        instance: { ...updated!, definition: instance.definition },
        log,
        completed: nextStatus === 'COMPLETED',
      };
    });

    await eventBus.emit('workflow.transitioned', {
      organizationId,
      actorId,
      instanceId: result.instance.id,
      workflowKey: result.instance.definition.key,
      transitionKey: result.log.transitionKey,
      fromState: result.log.fromState,
      toState: result.log.toState,
      status: result.instance.status,
      comment: result.log.comment,
    });

    return result;
  },
};
