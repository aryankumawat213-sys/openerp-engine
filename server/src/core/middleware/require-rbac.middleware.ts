import type { Request, RequestHandler } from 'express';
import {
  roleHasPermissions,
  roleIsAllowed,
  type MembershipRole,
  type Permission,
} from '../auth/permissions.js';
import { AppError } from '../errors/app-error.js';
import { parseOrThrow, uuidSchema } from '../validation/parse.js';
import { db } from '../../prisma/db.js';
import type { MembershipContext } from '../../shared/types/express.js';

export interface OrgGuardOptions {
  paramName?: string;
}

export const rbacMembershipStore = {
  async findMembership(
    organizationId: string,
    userId: string
  ): Promise<MembershipContext | null> {
    const membership = await db.orm.public.Membership.where({
      organizationId,
      userId,
    })
      .select('id', 'organizationId', 'userId', 'role')
      .first();

    if (!membership) {
      return null;
    }

    return {
      id: membership.id,
      organizationId: membership.organizationId,
      userId: membership.userId,
      role: membership.role as MembershipRole,
    };
  },
};

function resolveOrganizationId(req: Request, paramName: string): string {
  const raw = req.params[paramName] ?? req.header('x-organization-id');

  if (!raw || typeof raw !== 'string') {
    throw AppError.badRequest(
      `Organization context is required (provide :${paramName} param or x-organization-id header)`
    );
  }

  return parseOrThrow(uuidSchema, raw, 'Invalid organization ID');
}

async function resolveMembership(req: Request, paramName: string): Promise<MembershipContext> {
  if (!req.auth) {
    throw AppError.unauthorized('Authentication required');
  }

  const organizationId = resolveOrganizationId(req, paramName);

  if (
    req.membership &&
    req.membership.organizationId === organizationId &&
    req.membership.userId === req.auth.userId
  ) {
    return req.membership;
  }

  const membership = await rbacMembershipStore.findMembership(
    organizationId,
    req.auth.userId
  );

  if (!membership) {
    throw AppError.forbidden('You are not a member of this organization');
  }

  req.membership = membership;
  return membership;
}

export function requireOrgRole(
  allowedRoles: readonly MembershipRole[],
  options: OrgGuardOptions = {}
): RequestHandler {
  const paramName = options.paramName ?? 'organizationId';

  return async (req, _res, next) => {
    const membership = await resolveMembership(req, paramName);

    if (!roleIsAllowed(membership.role, allowedRoles)) {
      throw AppError.forbidden(
        `Insufficient role: requires one of [${allowedRoles.join(', ')}]`
      );
    }

    next();
  };
}

export function requireOrgPermission(
  requiredPermissions: Permission | readonly Permission[],
  options: OrgGuardOptions = {}
): RequestHandler {
  const paramName = options.paramName ?? 'organizationId';
  const permissions = Array.isArray(requiredPermissions)
    ? requiredPermissions
    : [requiredPermissions];

  return async (req, _res, next) => {
    const membership = await resolveMembership(req, paramName);

    if (!roleHasPermissions(membership.role, permissions)) {
      throw AppError.forbidden(
        `Insufficient permissions: requires [${permissions.join(', ')}]`
      );
    }

    next();
  };
}
