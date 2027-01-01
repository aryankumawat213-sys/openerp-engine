export const MEMBERSHIP_ROLES = ['OWNER', 'ADMIN', 'MEMBER'] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const CORE_PERMISSIONS = [
  'organization:read',
  'organization:update',
  'organization:delete',
  'members:read',
  'members:manage',
  'modules:read',
  'modules:manage',
  'audit:read',
] as const;

export type CorePermission = (typeof CORE_PERMISSIONS)[number];
export type Permission = CorePermission | `${string}:${string}`;

export interface PermissionDefinition {
  key: Permission;
  description: string;
  defaultRoles: readonly MembershipRole[];
}

const CORE_ROLE_PERMISSIONS: Readonly<Record<MembershipRole, readonly CorePermission[]>> = {
  OWNER: [
    'organization:read',
    'organization:update',
    'organization:delete',
    'members:read',
    'members:manage',
    'modules:read',
    'modules:manage',
    'audit:read',
  ],
  ADMIN: [
    'organization:read',
    'organization:update',
    'members:read',
    'members:manage',
    'modules:read',
    'modules:manage',
    'audit:read',
  ],
  MEMBER: ['organization:read', 'members:read', 'modules:read'],
};

const dynamicRolePermissions: Record<MembershipRole, Set<Permission>> = {
  OWNER: new Set(CORE_ROLE_PERMISSIONS.OWNER),
  ADMIN: new Set(CORE_ROLE_PERMISSIONS.ADMIN),
  MEMBER: new Set(CORE_ROLE_PERMISSIONS.MEMBER),
};

const permissionRegistry = new Map<Permission, PermissionDefinition>();

export function registerModulePermissions(
  definitions: readonly PermissionDefinition[]
): void {
  for (const def of definitions) {
    permissionRegistry.set(def.key, def);
    for (const role of def.defaultRoles) {
      dynamicRolePermissions[role].add(def.key);
    }
  }
}

export function getRegisteredPermissions(): PermissionDefinition[] {
  return Array.from(permissionRegistry.values());
}

export function getRolePermissions(role: MembershipRole): Permission[] {
  return Array.from(dynamicRolePermissions[role]);
}

export function roleHasPermissions(
  role: MembershipRole,
  requiredPermissions: readonly Permission[]
): boolean {
  const granted = dynamicRolePermissions[role];
  return requiredPermissions.every((permission) => granted.has(permission));
}

export function roleIsAllowed(
  role: MembershipRole,
  allowedRoles: readonly MembershipRole[]
): boolean {
  return allowedRoles.includes(role);
}
