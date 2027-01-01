import { Router } from 'express';
import { z } from 'zod';
import { eventBus } from '../../core/engine/event-bus.js';
import { AppError } from '../../core/errors/app-error.js';
import { requireAuth } from '../../core/middleware/require-auth.middleware.js';
import { requireOrgPermission } from '../../core/middleware/require-rbac.middleware.js';
import { parseOrThrow, uuidSchema } from '../../core/validation/parse.js';
import { db } from '../../prisma/db.js';

const router = Router();

router.use(requireAuth);

const idParamSchema = z.object({
  id: uuidSchema,
});

const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens'),
});

const updateOrganizationSchema = createOrganizationSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

router.get('/', async (req, res) => {
  const memberships = await db.orm.public.Membership.where({
    userId: req.auth!.userId,
  })
    .include('organization')
    .all();

  const organizations = memberships.map((membership) => ({
    ...membership.organization,
    role: membership.role,
  }));

  res.status(200).json({
    success: true,
    results: organizations.length,
    data: organizations,
  });
});

router.get(
  '/:id',
  requireOrgPermission('organization:read', { paramName: 'id' }),
  async (req, res) => {
    const { id } = parseOrThrow(idParamSchema, req.params, 'Invalid organization ID');

    const organization = await db.orm.public.Organization.whereUnique({ id }).first();

    if (!organization) {
      throw AppError.notFound('Organization not found');
    }

    res.status(200).json({
      success: true,
      data: {
        ...organization,
        role: req.membership!.role,
      },
    });
  }
);

router.post('/', async (req, res) => {
  const data = parseOrThrow(createOrganizationSchema, req.body, 'Invalid organization data');
  const userId = req.auth!.userId;

  const result = await db.transaction(async (tx) => {
    const organization = await tx.orm.public.Organization.create({
      name: data.name,
      slug: data.slug,
    });

    const membership = await tx.orm.public.Membership.create({
      organizationId: organization.id,
      userId,
      role: 'OWNER',
    });

    return { organization, membership };
  });

  await eventBus.emit('organization.created', {
    organizationId: result.organization.id,
    actorId: userId,
    name: result.organization.name,
    slug: result.organization.slug,
  });

  res.status(201).json({
    success: true,
    data: {
      ...result.organization,
      role: result.membership.role,
    },
  });
});

router.patch(
  '/:id',
  requireOrgPermission('organization:update', { paramName: 'id' }),
  async (req, res) => {
    const { id } = parseOrThrow(idParamSchema, req.params, 'Invalid organization ID');
    const data = parseOrThrow(updateOrganizationSchema, req.body, 'Invalid organization data');

    const organization = await db.orm.public.Organization.where({ id }).updateFirst(data);

    if (!organization) {
      throw AppError.notFound('Organization not found');
    }

    await eventBus.emit('organization.updated', {
      organizationId: id,
      actorId: req.auth!.userId,
      changes: data,
    });

    res.status(200).json({
      success: true,
      data: organization,
    });
  }
);

router.delete(
  '/:id',
  requireOrgPermission('organization:delete', { paramName: 'id' }),
  async (req, res) => {
    const { id } = parseOrThrow(idParamSchema, req.params, 'Invalid organization ID');

    const organization = await db.orm.public.Organization.where({ id }).deleteFirst();

    if (!organization) {
      throw AppError.notFound('Organization not found');
    }

    await eventBus.emit('organization.deleted', {
      organizationId: id,
      actorId: req.auth!.userId,
    });

    res.status(200).json({
      success: true,
      message: 'Organization deleted successfully',
    });
  }
);

export default router;
