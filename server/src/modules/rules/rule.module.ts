import type { DomainEventBus } from '../../core/engine/event-bus.js';
import type { ErpModuleDefinition } from '../../core/engine/module-contract.js';
import ruleRoutes from './rule.routes.js';
import { ruleService } from './rule.service.js';

export function registerRuleEventHandlers(bus: DomainEventBus): void {
  bus.onAny(async (event) => {
    await ruleService.processDomainEvent(
      event.name,
      event.payload as Record<string, unknown>
    );
  });
}

export const rulesModule: ErpModuleDefinition = {
  key: 'rules',
  name: 'Business Rules Engine',
  version: '1.0.0',
  description: 'Event-driven conditional automation rules that trigger workflows and alerts',
  tenantScoped: true,
  routePrefix: '/rules',
  router: ruleRoutes,
  permissions: [
    {
      key: 'rules:read',
      description: 'View organization business rules',
      defaultRoles: ['OWNER', 'ADMIN', 'MEMBER'],
    },
    {
      key: 'rules:manage',
      description: 'Create, update, delete, and test business rules',
      defaultRoles: ['OWNER', 'ADMIN'],
    },
  ],
  registerEventHandlers: registerRuleEventHandlers,
};
