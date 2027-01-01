import type { DomainEventBus } from '../../core/engine/event-bus.js';
import type { ErpModuleDefinition } from '../../core/engine/module-contract.js';
import auditLogRoutes from './audit-log.routes.js';
import { auditLogService } from './audit-log.service.js';

export function registerAuditEventHandlers(bus: DomainEventBus): void {
  bus.on('organization.created', async ({ payload }) => {
    await auditLogService.record({
      organizationId: payload.organizationId,
      actorId: payload.actorId,
      action: 'organization.created',
      entityType: 'organization',
      entityId: payload.organizationId,
      metadata: {
        name: payload.name,
        slug: payload.slug,
      },
    });
  });

  bus.on('organization.updated', async ({ payload }) => {
    await auditLogService.record({
      organizationId: payload.organizationId,
      actorId: payload.actorId,
      action: 'organization.updated',
      entityType: 'organization',
      entityId: payload.organizationId,
      metadata: {
        changes: payload.changes,
      },
    });
  });

  bus.on('member.added', async ({ payload }) => {
    await auditLogService.record({
      organizationId: payload.organizationId,
      actorId: payload.actorId,
      action: 'member.added',
      entityType: 'membership',
      entityId: payload.targetUserId,
      metadata: {
        role: payload.role,
      },
    });
  });

  bus.on('member.role_updated', async ({ payload }) => {
    await auditLogService.record({
      organizationId: payload.organizationId,
      actorId: payload.actorId,
      action: 'member.role_updated',
      entityType: 'membership',
      entityId: payload.targetUserId,
      metadata: {
        previousRole: payload.previousRole,
        role: payload.role,
      },
    });
  });

  bus.on('member.removed', async ({ payload }) => {
    await auditLogService.record({
      organizationId: payload.organizationId,
      actorId: payload.actorId,
      action: 'member.removed',
      entityType: 'membership',
      entityId: payload.targetUserId,
      metadata: {
        previousRole: payload.previousRole,
      },
    });
  });

  bus.on('module.enabled', async ({ payload }) => {
    await auditLogService.record({
      organizationId: payload.organizationId,
      actorId: payload.actorId,
      action: 'module.enabled',
      entityType: 'organization_module',
      entityId: payload.moduleKey,
      metadata: {
        created: payload.created,
      },
    });
  });

  bus.on('module.toggled', async ({ payload }) => {
    await auditLogService.record({
      organizationId: payload.organizationId,
      actorId: payload.actorId,
      action: payload.enabled ? 'module.enabled' : 'module.disabled',
      entityType: 'organization_module',
      entityId: payload.moduleKey,
      metadata: {
        enabled: payload.enabled,
      },
    });
  });

  bus.on('module.uninstalled', async ({ payload }) => {
    await auditLogService.record({
      organizationId: payload.organizationId,
      actorId: payload.actorId,
      action: 'module.uninstalled',
      entityType: 'organization_module',
      entityId: payload.moduleKey,
    });
  });
}

export const auditLogModule: ErpModuleDefinition = {
  key: 'audit-logs',
  name: 'Audit Logs',
  version: '1.0.0',
  description: 'Tracks organization-level operational events and audit trails',
  tenantScoped: false,
  routePrefix: '/organizations/:organizationId/audit-logs',
  router: auditLogRoutes,
  permissions: [
    {
      key: 'audit:read',
      description: 'Read organization audit logs',
      defaultRoles: ['OWNER', 'ADMIN'],
    },
  ],
  registerEventHandlers: registerAuditEventHandlers,
};
