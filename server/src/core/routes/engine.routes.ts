import { Router } from 'express';
import { getRegisteredPermissions } from '../auth/permissions.js';
import { erpEngine } from '../engine/engine.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';

const router = Router();

router.get('/manifest', requireAuth, (_req, res) => {
  const modules = erpEngine.listRegisteredModules();
  const permissions = getRegisteredPermissions();

  res.status(200).json({
    success: true,
    data: {
      engine: 'openerp-engine',
      modulesCount: modules.length,
      modules,
      registeredModulePermissions: permissions,
    },
  });
});

router.post('/sync-catalog', requireAuth, async (_req, res) => {
  const result = await erpEngine.syncTenantModulesToCatalog();

  res.status(200).json({
    success: true,
    data: result,
  });
});

export default router;
