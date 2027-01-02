import type { DomainEventBus } from '../../core/engine/event-bus.js';
import type { ErpModuleDefinition } from '../../core/engine/module-contract.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import workflowRoutes from './workflow.routes.js';

export function registerWorkflowEventHandlers(bus: DomainEventBus): void {
  bus.on('workflow.definition_created', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'workflow.definition_created',
      entityType: 'workflow_definition',
      entityId: String(payload['definitionId']),
      metadata: {
        key: String(payload['key']),
        name: String(payload['name']),
        entityType: String(payload['entityType']),
      },
    });
  });

  bus.on('workflow.started', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'workflow.started',
      entityType: 'workflow_instance',
      entityId: String(payload['instanceId']),
      metadata: {
        workflowKey: String(payload['workflowKey']),
        title: String(payload['title']),
        currentState: String(payload['currentState']),
      },
    });
  });

  bus.on('workflow.transitioned', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'workflow.transitioned',
      entityType: 'workflow_instance',
      entityId: String(payload['instanceId']),
      metadata: {
        workflowKey: String(payload['workflowKey']),
        transitionKey: String(payload['transitionKey']),
        fromState: String(payload['fromState']),
        toState: String(payload['toState']),
        status: String(payload['status']),
        comment: typeof payload['comment'] === 'string' ? payload['comment'] : null,
      },
    });
  });
}

export const workflowModule: ErpModuleDefinition = {
  key: 'workflows',
  name: 'Workflow Engine',
  version: '1.0.0',
  description: 'Configurable state machines, multi-role approvals, and transition histories',
  tenantScoped: true,
  routePrefix: '/workflows',
  router: workflowRoutes,
  permissions: [
    {
      key: 'workflows:read',
      description: 'View workflow definitions, instances, and transition history',
      defaultRoles: ['OWNER', 'ADMIN', 'MEMBER'],
    },
    {
      key: 'workflows:manage',
      description: 'Create, update, and delete workflow definitions',
      defaultRoles: ['OWNER', 'ADMIN'],
    },
    {
      key: 'workflows:act',
      description: 'Start workflow instances and execute role-permitted transitions',
      defaultRoles: ['OWNER', 'ADMIN', 'MEMBER'],
    },
  ],
  registerEventHandlers: registerWorkflowEventHandlers,
};
