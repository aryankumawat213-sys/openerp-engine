import { Router } from 'express';
import { requireOrgPermission } from '../../core/middleware/require-rbac.middleware.js';
import { parseOrThrow } from '../../core/validation/parse.js';
import {
  createInventoryItemSchema,
  inventoryItemParamSchema,
  inventoryOrgParamSchema,
  listInventoryItemsQuerySchema,
  listStockMovementsQuerySchema,
  recordStockMovementSchema,
  updateInventoryItemSchema,
} from './inventory.schemas.js';
import { inventoryService } from './inventory.service.js';

const router = Router({
  mergeParams: true,
});

router.get('/summary', requireOrgPermission('inventory:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    inventoryOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );

  const summary = await inventoryService.getSummary(organizationId);

  res.status(200).json({
    success: true,
    data: summary,
  });
});

router.get('/items', requireOrgPermission('inventory:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    inventoryOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const query = parseOrThrow(
    listInventoryItemsQuerySchema,
    req.query,
    'Invalid inventory query parameters'
  );

  const items = await inventoryService.listItems(organizationId, query);

  res.status(200).json({
    success: true,
    results: items.length,
    pagination: {
      limit: query.limit,
      offset: query.offset,
    },
    data: items,
  });
});

router.get('/items/:itemId', requireOrgPermission('inventory:read'), async (req, res) => {
  const { organizationId, itemId } = parseOrThrow(
    inventoryItemParamSchema,
    req.params,
    'Invalid inventory item parameters'
  );

  const item = await inventoryService.getItem(organizationId, itemId);

  res.status(200).json({
    success: true,
    data: item,
  });
});

router.post('/items', requireOrgPermission('inventory:write'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    inventoryOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const data = parseOrThrow(createInventoryItemSchema, req.body, 'Invalid inventory item data');

  const item = await inventoryService.createItem(organizationId, req.auth!.userId, data);

  res.status(201).json({
    success: true,
    data: item,
  });
});

router.patch('/items/:itemId', requireOrgPermission('inventory:write'), async (req, res) => {
  const { organizationId, itemId } = parseOrThrow(
    inventoryItemParamSchema,
    req.params,
    'Invalid inventory item parameters'
  );
  const data = parseOrThrow(updateInventoryItemSchema, req.body, 'Invalid inventory item data');

  const item = await inventoryService.updateItem(
    organizationId,
    req.auth!.userId,
    itemId,
    data
  );

  res.status(200).json({
    success: true,
    data: item,
  });
});

router.delete('/items/:itemId', requireOrgPermission('inventory:write'), async (req, res) => {
  const { organizationId, itemId } = parseOrThrow(
    inventoryItemParamSchema,
    req.params,
    'Invalid inventory item parameters'
  );

  await inventoryService.deleteItem(organizationId, req.auth!.userId, itemId);

  res.status(200).json({
    success: true,
    message: 'Inventory item deleted successfully',
  });
});

router.get(
  '/items/:itemId/movements',
  requireOrgPermission('inventory:read'),
  async (req, res) => {
    const { organizationId, itemId } = parseOrThrow(
      inventoryItemParamSchema,
      req.params,
      'Invalid inventory item parameters'
    );
    const query = parseOrThrow(
      listStockMovementsQuerySchema,
      req.query,
      'Invalid stock movement query parameters'
    );

    const movements = await inventoryService.listMovements(organizationId, itemId, query);

    res.status(200).json({
      success: true,
      results: movements.length,
      pagination: {
        limit: query.limit,
        offset: query.offset,
      },
      data: movements,
    });
  }
);

router.post(
  '/items/:itemId/movements',
  requireOrgPermission('inventory:adjust'),
  async (req, res) => {
    const { organizationId, itemId } = parseOrThrow(
      inventoryItemParamSchema,
      req.params,
      'Invalid inventory item parameters'
    );
    const data = parseOrThrow(
      recordStockMovementSchema,
      req.body,
      'Invalid stock movement payload'
    );

    const result = await inventoryService.recordMovement(
      organizationId,
      req.auth!.userId,
      itemId,
      data
    );

    res.status(201).json({
      success: true,
      data: result,
    });
  }
);

export default router;
