import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors/app-error.js';
import { parseOrThrow, uuidSchema } from '../../core/validation/parse.js';
import { db } from '../../prisma/db.js';

const router = Router({
  mergeParams: true,
});

const organizationParamSchema = z.object({
  organizationId: uuidSchema,
});

const membershipParamSchema = z.object({
  organizationId: uuidSchema,
  userId: uuidSchema,
});

const createMembershipSchema = z.object({
  userId: uuidSchema,
  role: z.enum(['OWNER', 'ADMIN', 'MEMBER']).default('MEMBER'),
});

const updateMembershipRoleSchema = z.object({
  role: z.enum(['OWNER', 'ADMIN', 'MEMBER']),
});

router.post('/', async (req, res) => {
  const { organizationId } = parseOrThrow(
    organizationParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const data = parseOrThrow(createMembershipSchema, req.body, 'Invalid membership data');

  const membership = await db.orm.public.Membership.create({
    organizationId,
    userId: data.userId,
    role: data.role,
  });

  res.status(201).json({
    success: true,
    data: membership,
  });
});

router.get('/', async (req, res) => {
  const { organizationId } = parseOrThrow(
    organizationParamSchema,
    req.params,
    'Invalid organization ID'
  );

  const memberships = await db.orm.public.Membership.where({ organizationId }).all();

  res.status(200).json({
    success: true,
    results: memberships.length,
    data: memberships,
  });
});

router.patch('/:userId', async (req, res) => {
  const { organizationId, userId } = parseOrThrow(
    membershipParamSchema,
    req.params,
    'Invalid membership parameters'
  );
  const { role } = parseOrThrow(updateMembershipRoleSchema, req.body, 'Invalid membership role');

  const membership = await db.orm.public.Membership.where({
    organizationId,
    userId,
  }).updateFirst({ role });

  if (!membership) {
    throw AppError.notFound('Membership not found');
  }

  res.status(200).json({
    success: true,
    data: membership,
  });
});

router.delete('/:userId', async (req, res) => {
  const { organizationId, userId } = parseOrThrow(
    membershipParamSchema,
    req.params,
    'Invalid membership parameters'
  );

  const membership = await db.orm.public.Membership.where({
    organizationId,
    userId,
  }).deleteFirst();

  if (!membership) {
    throw AppError.notFound('Membership not found');
  }

  res.status(200).json({
    success: true,
    message: 'Member removed from organization',
  });
});

export default router;
