import type { DomainEventBus } from '../../core/engine/event-bus.js';
import type { ErpModuleDefinition } from '../../core/engine/module-contract.js';
import { auditLogService, type JsonObject } from '../audit-logs/audit-log.service.js';
import inventoryRoutes from './inventory.routes.js';

export function registerInventoryEventHandlers(bus: DomainEventBus): void {
  bus.on('inventory.item_created', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'inventory.item_created',
      entityType: 'inventory_item',
      entityId: String(payload['itemId']),
      metadata: {
        sku: String(payload['sku']),
        name: String(payload['name']),
        quantity: Number(payload['quantity']),
      },
    });
  });

  bus.on('inventory.item_updated', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'inventory.item_updated',
      entityType: 'inventory_item',
      entityId: String(payload['itemId']),
      metadata: {
        sku: String(payload['sku']),
        changes: (payload['changes'] ?? {}) as JsonObject,
      },
    });
  });

  bus.on('inventory.item_deleted', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'inventory.item_deleted',
      entityType: 'inventory_item',
      entityId: String(payload['itemId']),
      metadata: {
        sku: String(payload['sku']),
        name: String(payload['name']),
      },
    });
  });

  bus.on('inventory.stock_adjusted', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'inventory.stock_adjusted',
      entityType: 'inventory_item',
      entityId: String(payload['itemId']),
      metadata: {
        sku: String(payload['sku']),
        type: String(payload['type']),
        quantityDelta: Number(payload['quantityDelta']),
        quantityAfter: Number(payload['quantityAfter']),
        reason: typeof payload['reason'] === 'string' ? payload['reason'] : null,
        reference: typeof payload['reference'] === 'string' ? payload['reference'] : null,
      },
    });
  });

  bus.on('inventory.stock_low', async ({ payload }) => {
    await auditLogService.record({
      organizationId: String(payload['organizationId']),
      actorId: typeof payload['actorId'] === 'string' ? payload['actorId'] : null,
      action: 'inventory.stock_low',
      entityType: 'inventory_item',
      entityId: String(payload['itemId']),
      metadata: {
        sku: String(payload['sku']),
        name: String(payload['name']),
        quantity: Number(payload['quantity']),
        reorderLevel: Number(payload['reorderLevel']),
      },
    });
  });
}

export const inventoryModule: ErpModuleDefinition = {
  key: 'inventory',
  name: 'Inventory Management',
  version: '1.0.0',
  description: 'Multi-tenant SKU catalog, stock movement ledger, and low-stock alerts',
  tenantScoped: true,
  routePrefix: '/inventory',
  router: inventoryRoutes,
  permissions: [
    {
      key: 'inventory:read',
      description: 'View inventory items, stock movements, and summary',
      defaultRoles: ['OWNER', 'ADMIN', 'MEMBER'],
    },
    {
      key: 'inventory:write',
      description: 'Create, update, and delete inventory items',
      defaultRoles: ['OWNER', 'ADMIN'],
    },
    {
      key: 'inventory:adjust',
      description: 'Record stock IN, OUT, and ADJUSTMENT movements',
      defaultRoles: ['OWNER', 'ADMIN'],
    },
  ],
  registerEventHandlers: registerInventoryEventHandlers,
};
