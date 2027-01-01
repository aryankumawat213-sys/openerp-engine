import { Router } from 'express';
import { z } from 'zod';
import { MEMBERSHIP_ROLES, type MembershipRole } from '../../core/auth/permissions.js';
import { eventBus } from '../../core/engine/event-bus.js';
import { AppError } from '../../core/errors/app-error.js';
import { requireAuth } from '../../core/middleware/require-auth.middleware.js';
import { requireOrgPermission } from '../../core/middleware/require-rbac.middleware.js';
import { parseOrThrow, uuidSchema } from '../../core/validation/parse.js';
import { db } from '../../prisma/db.js';

const router = Router({
  mergeParams: true,
});

router.use(requireAuth);

const organizationParamSchema = z.object({
  organizationId: uuidSchema,
});

const membershipParamSchema = z.object({
  organizationId: uuidSchema,
  userId: uuidSchema,
});

const createMembershipSchema = z.object({
  userId: uuidSchema,
  role: z.enum(MEMBERSHIP_ROLES).default('MEMBER'),
});

const updateMembershipRoleSchema = z.object({
  role: z.enum(MEMBERSHIP_ROLES),
});

async function countOwners(organizationId: string): Promise<number> {
  const owners = await db.orm.public.Membership.where({
    organizationId,
    role: 'OWNER',
  })
    .select('id')
    .all();

  return owners.length;
}

router.post('/', requireOrgPermission('members:manage'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    organizationParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const data = parseOrThrow(createMembershipSchema, req.body, 'Invalid membership data');

  if (data.role === 'OWNER' && req.membership!.role !== 'OWNER') {
    throw AppError.forbidden('Only an organization OWNER can assign the OWNER role');
  }

  const membership = await db.orm.public.Membership.create({
    organizationId,
    userId: data.userId,
    role: data.role,
  });

  await eventBus.emit('member.added', {
    organizationId,
    actorId: req.auth!.userId,
    targetUserId: data.userId,
    role: data.role,
  });

  res.status(201).json({
    success: true,
    data: membership,
  });
});

router.get('/', requireOrgPermission('members:read'), async (req, res) => {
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

router.patch('/:userId', requireOrgPermission('members:manage'), async (req, res) => {
  const { organizationId, userId } = parseOrThrow(
    membershipParamSchema,
    req.params,
    'Invalid membership parameters'
  );
  const { role } = parseOrThrow(updateMembershipRoleSchema, req.body, 'Invalid membership role');

  const existing = await db.orm.public.Membership.where({
    organizationId,
    userId,
  }).first();

  if (!existing) {
    throw AppError.notFound('Membership not found');
  }

  if (
    (existing.role === 'OWNER' || role === 'OWNER') &&
    req.membership!.role !== 'OWNER'
  ) {
    throw AppError.forbidden('Only an organization OWNER can grant or modify OWNER roles');
  }

  if (existing.role === 'OWNER' && role !== 'OWNER') {
    const ownerCount = await countOwners(organizationId);
    if (ownerCount <= 1) {
      throw AppError.conflict('Cannot demote the last OWNER of an organization');
    }
  }

  const membership = await db.orm.public.Membership.where({
    organizationId,
    userId,
  }).updateFirst({ role });

  await eventBus.emit('member.role_updated', {
    organizationId,
    actorId: req.auth!.userId,
    targetUserId: userId,
    previousRole: existing.role as MembershipRole,
    role,
  });

  res.status(200).json({
    success: true,
    data: membership,
  });
});

router.delete('/:userId', requireOrgPermission('members:manage'), async (req, res) => {
  const { organizationId, userId } = parseOrThrow(
    membershipParamSchema,
    req.params,
    'Invalid membership parameters'
  );

  const existing = await db.orm.public.Membership.where({
    organizationId,
    userId,
  }).first();

  if (!existing) {
    throw AppError.notFound('Membership not found');
  }

  if (existing.role === 'OWNER' && req.membership!.role !== 'OWNER') {
    throw AppError.forbidden('Only an organization OWNER can remove another OWNER');
  }

  if (existing.role === 'OWNER') {
    const ownerCount = await countOwners(organizationId);
    if (ownerCount <= 1) {
      throw AppError.conflict('Cannot remove the last OWNER of an organization');
    }
  }

  await db.orm.public.Membership.where({
    organizationId,
    userId,
  }).deleteFirst();

  await eventBus.emit('member.removed', {
    organizationId,
    actorId: req.auth!.userId,
    targetUserId: userId,
    previousRole: existing.role as MembershipRole,
  });

  res.status(200).json({
    success: true,
    message: 'Member removed from organization',
  });
});

export default router;
