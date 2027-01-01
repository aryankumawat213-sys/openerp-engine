import { Router } from 'express';
import { eventBus } from '../../core/engine/event-bus.js';
import { requireAuth } from '../../core/middleware/require-auth.middleware.js';
import { requireOrgPermission } from '../../core/middleware/require-rbac.middleware.js';
import { parseOrThrow } from '../../core/validation/parse.js';
import {
  enableOrganizationModuleSchema,
  listOrganizationModulesQuerySchema,
  organizationModuleParamSchema,
  organizationParamSchema,
  updateOrganizationModuleSchema,
} from './module-registry.schemas.js';
import { moduleRegistryService } from './module-registry.service.js';

const router = Router({
  mergeParams: true,
});

router.use(requireAuth);

router.get('/', requireOrgPermission('modules:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    organizationParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const { enabled } = parseOrThrow(
    listOrganizationModulesQuerySchema,
    req.query,
    'Invalid query parameters'
  );

  const modules = await moduleRegistryService.listOrganizationModules(organizationId, {
    enabled,
  });

  res.status(200).json({
    success: true,
    results: modules.length,
    data: modules,
  });
});

router.post('/', requireOrgPermission('modules:manage'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    organizationParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const { moduleKey } = parseOrThrow(
    enableOrganizationModuleSchema,
    req.body,
    'Invalid organization module data'
  );

  const { created, record } = await moduleRegistryService.enableOrganizationModule(
    organizationId,
    moduleKey
  );

  await eventBus.emit('module.enabled', {
    organizationId,
    actorId: req.auth!.userId,
    moduleKey,
    created,
  });

  res.status(created ? 201 : 200).json({
    success: true,
    data: record,
  });
});

router.patch('/:moduleKey', requireOrgPermission('modules:manage'), async (req, res) => {
  const { organizationId, moduleKey } = parseOrThrow(
    organizationModuleParamSchema,
    req.params,
    'Invalid organization module parameters'
  );
  const { enabled } = parseOrThrow(
    updateOrganizationModuleSchema,
    req.body,
    'Invalid module status payload'
  );

  const record = await moduleRegistryService.setOrganizationModuleEnabled(
    organizationId,
    moduleKey,
    enabled
  );

  await eventBus.emit('module.toggled', {
    organizationId,
    actorId: req.auth!.userId,
    moduleKey,
    enabled,
  });

  res.status(200).json({
    success: true,
    data: record,
  });
});

router.delete('/:moduleKey', requireOrgPermission('modules:manage'), async (req, res) => {
  const { organizationId, moduleKey } = parseOrThrow(
    organizationModuleParamSchema,
    req.params,
    'Invalid organization module parameters'
  );

  await moduleRegistryService.uninstallOrganizationModule(organizationId, moduleKey);

  await eventBus.emit('module.uninstalled', {
    organizationId,
    actorId: req.auth!.userId,
    moduleKey,
  });

  res.status(200).json({
    success: true,
    message: `Module "${moduleKey}" removed from organization`,
  });
});

export default router;
