import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors/app-error.js';
import { parseOrThrow, uuidSchema } from '../../core/validation/parse.js';
import { db } from '../../prisma/db.js';

const router = Router();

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

router.get('/', async (_req, res) => {
  const organizations = await db.orm.public.Organization.select(
    'id',
    'name',
    'slug',
    'createdAt'
  ).all();

  res.status(200).json({
    success: true,
    results: organizations.length,
    data: organizations,
  });
});

router.get('/:id', async (req, res) => {
  const { id } = parseOrThrow(idParamSchema, req.params, 'Invalid organization ID');

  const organization = await db.orm.public.Organization.whereUnique({ id }).first();

  if (!organization) {
    throw AppError.notFound('Organization not found');
  }

  res.status(200).json({
    success: true,
    data: organization,
  });
});

router.post('/', async (req, res) => {
  const data = parseOrThrow(createOrganizationSchema, req.body, 'Invalid organization data');

  const organization = await db.orm.public.Organization.create({
    name: data.name,
    slug: data.slug,
  });

  res.status(201).json({
    success: true,
    data: organization,
  });
});

router.patch('/:id', async (req, res) => {
  const { id } = parseOrThrow(idParamSchema, req.params, 'Invalid organization ID');
  const data = parseOrThrow(updateOrganizationSchema, req.body, 'Invalid organization data');

  const organization = await db.orm.public.Organization.where({ id }).updateFirst(data);

  if (!organization) {
    throw AppError.notFound('Organization not found');
  }

  res.status(200).json({
    success: true,
    data: organization,
  });
});

router.delete('/:id', async (req, res) => {
  const { id } = parseOrThrow(idParamSchema, req.params, 'Invalid organization ID');

  const organization = await db.orm.public.Organization.where({ id }).deleteFirst();

  if (!organization) {
    throw AppError.notFound('Organization not found');
  }

  res.status(200).json({
    success: true,
    message: 'Organization deleted successfully',
  });
});

export default router;
