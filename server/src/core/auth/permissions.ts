export const MEMBERSHIP_ROLES = ['OWNER', 'ADMIN', 'MEMBER'] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const PERMISSIONS = [
  'organization:read',
  'organization:update',
  'organization:delete',
  'members:read',
  'members:manage',
  'modules:read',
  'modules:manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Readonly<Record<MembershipRole, readonly Permission[]>> = {
  OWNER: [
    'organization:read',
    'organization:update',
    'organization:delete',
    'members:read',
    'members:manage',
    'modules:read',
    'modules:manage',
  ],
  ADMIN: [
    'organization:read',
    'organization:update',
    'members:read',
    'members:manage',
    'modules:read',
    'modules:manage',
  ],
  MEMBER: ['organization:read', 'members:read', 'modules:read'],
};

export function roleHasPermissions(
  role: MembershipRole,
  requiredPermissions: readonly Permission[]
): boolean {
  const granted = ROLE_PERMISSIONS[role];
  return requiredPermissions.every((permission) => granted.includes(permission));
}

export function roleIsAllowed(
  role: MembershipRole,
  allowedRoles: readonly MembershipRole[]
): boolean {
  return allowedRoles.includes(role);
}
