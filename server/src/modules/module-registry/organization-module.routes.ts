import { Router } from 'express';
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

router.get('/', async (req, res) => {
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

router.post('/', async (req, res) => {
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

  res.status(created ? 201 : 200).json({
    success: true,
    data: record,
  });
});

router.patch('/:moduleKey', async (req, res) => {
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

  res.status(200).json({
    success: true,
    data: record,
  });
});

router.delete('/:moduleKey', async (req, res) => {
  const { organizationId, moduleKey } = parseOrThrow(
    organizationModuleParamSchema,
    req.params,
    'Invalid organization module parameters'
  );

  await moduleRegistryService.uninstallOrganizationModule(organizationId, moduleKey);

  res.status(200).json({
    success: true,
    message: `Module "${moduleKey}" removed from organization`,
  });
});

export default router;
