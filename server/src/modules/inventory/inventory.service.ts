import { eventBus } from '../../core/engine/event-bus.js';
import { AppError } from '../../core/errors/app-error.js';
import { db } from '../../prisma/db.js';
import type {
  CreateInventoryItemInput,
  ListInventoryItemsQuery,
  ListStockMovementsQuery,
  RecordStockMovementInput,
  UpdateInventoryItemInput,
} from './inventory.schemas.js';

export function computeQuantityDelta(
  type: RecordStockMovementInput['type'],
  quantity: number
): number {
  switch (type) {
    case 'IN':
      return Math.abs(quantity);
    case 'OUT':
      return -Math.abs(quantity);
    case 'ADJUSTMENT':
      return quantity;
  }
}

export const inventoryService = {
  async listItems(organizationId: string, query: ListInventoryItemsQuery) {
    const baseQuery = db.orm.public.InventoryItem.where({ organizationId });
    const filtered = query.lowStock
      ? baseQuery.where((item) => item.quantity.lte(item.reorderLevel))
      : baseQuery;

    return filtered
      .orderBy((item) => item.name.asc())
      .offset(query.offset)
      .limit(query.limit)
      .all();
  },

  async getItem(organizationId: string, itemId: string) {
    const item = await db.orm.public.InventoryItem.where({
      id: itemId,
      organizationId,
    }).first();

    if (!item) {
      throw AppError.notFound('Inventory item not found');
    }

    return item;
  },

  async createItem(
    organizationId: string,
    actorId: string,
    input: CreateInventoryItemInput
  ) {
    const item = await db.transaction(async (tx) => {
      const created = await tx.orm.public.InventoryItem.create({
        organizationId,
        sku: input.sku,
        name: input.name,
        description: input.description,
        unit: input.unit,
        quantity: input.quantity,
        reorderLevel: input.reorderLevel,
        unitPriceCents: input.unitPriceCents,
      });

      if (input.quantity > 0) {
        await tx.orm.public.StockMovement.create({
          organizationId,
          itemId: created.id,
          type: 'IN',
          quantityDelta: input.quantity,
          quantityAfter: input.quantity,
          reason: 'Initial stock',
          actorId,
        });
      }

      return created;
    });

    await eventBus.emit('inventory.item_created', {
      organizationId,
      actorId,
      itemId: item.id,
      sku: item.sku,
      name: item.name,
      quantity: item.quantity,
    });

    if (item.quantity <= item.reorderLevel) {
      await eventBus.emit('inventory.stock_low', {
        organizationId,
        actorId,
        itemId: item.id,
        sku: item.sku,
        name: item.name,
        quantity: item.quantity,
        reorderLevel: item.reorderLevel,
      });
    }

    return item;
  },

  async updateItem(
    organizationId: string,
    actorId: string,
    itemId: string,
    input: UpdateInventoryItemInput
  ) {
    const updated = await db.orm.public.InventoryItem.where({
      id: itemId,
      organizationId,
    }).updateFirst(input);

    if (!updated) {
      throw AppError.notFound('Inventory item not found');
    }

    await eventBus.emit('inventory.item_updated', {
      organizationId,
      actorId,
      itemId: updated.id,
      sku: updated.sku,
      changes: input,
    });

    if (
      input.reorderLevel !== undefined &&
      updated.quantity <= updated.reorderLevel
    ) {
      await eventBus.emit('inventory.stock_low', {
        organizationId,
        actorId,
        itemId: updated.id,
        sku: updated.sku,
        name: updated.name,
        quantity: updated.quantity,
        reorderLevel: updated.reorderLevel,
      });
    }

    return updated;
  },

  async deleteItem(organizationId: string, actorId: string, itemId: string) {
    const deleted = await db.orm.public.InventoryItem.where({
      id: itemId,
      organizationId,
    }).deleteFirst();

    if (!deleted) {
      throw AppError.notFound('Inventory item not found');
    }

    await eventBus.emit('inventory.item_deleted', {
      organizationId,
      actorId,
      itemId: deleted.id,
      sku: deleted.sku,
      name: deleted.name,
    });

    return deleted;
  },

  async listMovements(
    organizationId: string,
    itemId: string,
    query: ListStockMovementsQuery
  ) {
    await this.getItem(organizationId, itemId);

    return db.orm.public.StockMovement.where({
      organizationId,
      itemId,
    })
      .orderBy((movement) => movement.createdAt.desc())
      .offset(query.offset)
      .limit(query.limit)
      .all();
  },

  async recordMovement(
    organizationId: string,
    actorId: string,
    itemId: string,
    input: RecordStockMovementInput
  ) {
    const quantityDelta = computeQuantityDelta(input.type, input.quantity);

    const { item, movement } = await db.transaction(async (tx) => {
      const existing = await tx.orm.public.InventoryItem.where({
        id: itemId,
        organizationId,
      }).first();

      if (!existing) {
        throw AppError.notFound('Inventory item not found');
      }

      const quantityAfter = existing.quantity + quantityDelta;
      if (quantityAfter < 0) {
        throw AppError.conflict(
          `Insufficient stock for SKU "${existing.sku}": available ${existing.quantity}, requested change ${quantityDelta}`
        );
      }

      const updatedItem = await tx.orm.public.InventoryItem.where({
        id: itemId,
        organizationId,
      }).updateFirst({
        quantity: quantityAfter,
      });

      const createdMovement = await tx.orm.public.StockMovement.create({
        organizationId,
        itemId,
        type: input.type,
        quantityDelta,
        quantityAfter,
        reason: input.reason ?? null,
        reference: input.reference ?? null,
        actorId,
      });

      return {
        item: updatedItem!,
        movement: createdMovement,
      };
    });

    await eventBus.emit('inventory.stock_adjusted', {
      organizationId,
      actorId,
      itemId: item.id,
      sku: item.sku,
      type: input.type,
      quantityDelta,
      quantityAfter: item.quantity,
      reason: input.reason ?? null,
      reference: input.reference ?? null,
    });

    if (item.quantity <= item.reorderLevel) {
      await eventBus.emit('inventory.stock_low', {
        organizationId,
        actorId,
        itemId: item.id,
        sku: item.sku,
        name: item.name,
        quantity: item.quantity,
        reorderLevel: item.reorderLevel,
      });
    }

    return { item, movement };
  },

  async getSummary(organizationId: string) {
    const items = await db.orm.public.InventoryItem.where({ organizationId }).all();

    let totalUnits = 0;
    let totalValueCents = 0;
    const lowStockItems: Array<{
      id: string;
      sku: string;
      name: string;
      quantity: number;
      reorderLevel: number;
    }> = [];

    for (const item of items) {
      totalUnits += item.quantity;
      totalValueCents += item.quantity * item.unitPriceCents;
      if (item.quantity <= item.reorderLevel) {
        lowStockItems.push({
          id: item.id,
          sku: item.sku,
          name: item.name,
          quantity: item.quantity,
          reorderLevel: item.reorderLevel,
        });
      }
    }

    return {
      totalItems: items.length,
      totalUnits,
      totalValueCents,
      lowStockCount: lowStockItems.length,
      lowStockItems,
    };
  },
};
