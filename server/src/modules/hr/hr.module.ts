import type { DomainEventBus } from '../../core/engine/event-bus.js';
import type { ErpModuleDefinition } from '../../core/engine/module-contract.js';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import hrRoutes from './hr.routes.js';

export function registerHrEventHandlers(bus: DomainEventBus): void {
  bus.on('hr.department_created', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'hr.department_created',
      entityType: 'department',
      entityId: String(payload['departmentId']),
      metadata: {
        code: String(payload['code']),
        name: String(payload['name']),
      },
    });
  });

  bus.on('hr.employee_created', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'hr.employee_created',
      entityType: 'employee',
      entityId: String(payload['employeeId']),
      metadata: {
        employeeCode: String(payload['employeeCode']),
        fullName: String(payload['fullName']),
        title: String(payload['title']),
      },
    });
  });

  bus.on('hr.employee_updated', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'hr.employee_updated',
      entityType: 'employee',
      entityId: String(payload['employeeId']),
      metadata: {
        employeeCode: String(payload['employeeCode']),
        status: String(payload['status']),
      },
    });
  });

  bus.on('hr.leave_requested', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'hr.leave_requested',
      entityType: 'leave_request',
      entityId: String(payload['leaveId']),
      metadata: {
        employeeCode: String(payload['employeeCode']),
        employeeName: String(payload['employeeName']),
        type: String(payload['type']),
        days: Number(payload['days']),
      },
    });
  });

  bus.on('hr.leave_reviewed', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'hr.leave_reviewed',
      entityType: 'leave_request',
      entityId: String(payload['leaveId']),
      metadata: {
        employeeName: String(payload['employeeName']),
        decision: String(payload['decision']),
        days: Number(payload['days']),
      },
    });
  });
}

export const hrModule: ErpModuleDefinition = {
  key: 'hr',
  name: 'HR Management',
  version: '1.0.0',
  description: 'Multi-tenant departments, employee directory, payroll summary, and leave approvals',
  tenantScoped: true,
  routePrefix: '/hr',
  router: hrRoutes,
  permissions: [
    {
      key: 'hr:read',
      description: 'View departments, employees, HR summary, and submit leave requests',
      defaultRoles: ['OWNER', 'ADMIN', 'MEMBER'],
    },
    {
      key: 'hr:write',
      description: 'Create, update, and delete departments and employees',
      defaultRoles: ['OWNER', 'ADMIN'],
    },
    {
      key: 'hr:approve_leave',
      description: 'Approve or reject employee leave requests',
      defaultRoles: ['OWNER', 'ADMIN'],
    },
  ],
  registerEventHandlers: registerHrEventHandlers,
};
