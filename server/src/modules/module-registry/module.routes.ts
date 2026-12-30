import { Router } from 'express';
import { requireAuth } from '../../core/middleware/require-auth.middleware.js';
import { parseOrThrow } from '../../core/validation/parse.js';
import {
  createModuleSchema,
  moduleKeyParamSchema,
  updateModuleSchema,
} from './module-registry.schemas.js';
import { moduleRegistryService } from './module-registry.service.js';

const router = Router();

router.use(requireAuth);

router.get('/', async (_req, res) => {
  const modules = await moduleRegistryService.listModules();

  res.status(200).json({
    success: true,
    results: modules.length,
    data: modules,
  });
});

router.get('/:key', async (req, res) => {
  const { key } = parseOrThrow(moduleKeyParamSchema, req.params, 'Invalid module key');
  const mod = await moduleRegistryService.getModuleByKey(key);

  res.status(200).json({
    success: true,
    data: mod,
  });
});

router.post('/', async (req, res) => {
  const data = parseOrThrow(createModuleSchema, req.body, 'Invalid module data');
  const mod = await moduleRegistryService.createModule(data);

  res.status(201).json({
    success: true,
    data: mod,
  });
});

router.patch('/:key', async (req, res) => {
  const { key } = parseOrThrow(moduleKeyParamSchema, req.params, 'Invalid module key');
  const data = parseOrThrow(updateModuleSchema, req.body, 'Invalid module data');
  const mod = await moduleRegistryService.updateModule(key, data);

  res.status(200).json({
    success: true,
    data: mod,
  });
});

router.delete('/:key', async (req, res) => {
  const { key } = parseOrThrow(moduleKeyParamSchema, req.params, 'Invalid module key');
  await moduleRegistryService.deleteModule(key);

  res.status(200).json({
    success: true,
    message: `Module "${key}" deleted successfully`,
  });
});

export default router;
