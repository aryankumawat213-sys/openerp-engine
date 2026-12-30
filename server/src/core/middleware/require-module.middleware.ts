import type { RequestHandler } from 'express';
import { AppError } from '../errors/app-error.js';
import { parseOrThrow, uuidSchema } from '../validation/parse.js';
import { moduleRegistryService } from '../../modules/module-registry/module-registry.service.js';

export function requireModule(moduleKey: string): RequestHandler {
  const normalizedKey = moduleKey.trim().toLowerCase();

  return async (req, _res, next) => {
    const rawOrganizationId =
      req.params['organizationId'] ?? req.header('x-organization-id');

    if (!rawOrganizationId || typeof rawOrganizationId !== 'string') {
      throw AppError.badRequest(
        'Organization context is required (provide :organizationId param or x-organization-id header)'
      );
    }

    const organizationId = parseOrThrow(
      uuidSchema,
      rawOrganizationId,
      'Invalid organization ID'
    );

    const enabled = await moduleRegistryService.isModuleEnabledForOrganization(
      organizationId,
      normalizedKey
    );

    if (!enabled) {
      throw AppError.forbidden(
        `Module "${normalizedKey}" is not enabled for this organization`
      );
    }

    next();
  };
}
