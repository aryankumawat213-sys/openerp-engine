import type { Router } from 'express';
import type { PermissionDefinition } from '../auth/permissions.js';
import type { DomainEventBus } from './event-bus.js';

export interface ErpModuleDefinition {
  /** Unique lowercase identifier matching Module.key (e.g., "inventory", "hr", "audit-logs") */
  key: string;
  /** Human-readable display name */
  name: string;
  /** Semver version of this module */
  version: string;
  /** Short description for catalog / manifest */
  description?: string;
  /**
   * Core platform modules are always available (e.g., organizations, audit-logs).
   * Feature modules (tenantScoped: true) are mounted under /organizations/:organizationId/<routePrefix>
   * and automatically guarded with requireAuth + requireModule(key).
   */
  tenantScoped?: boolean;
  /** Route path relative to /api/v1 (or relative to /api/v1/organizations/:organizationId when tenantScoped) */
  routePrefix?: string;
  /** Express router implementing this module's endpoints */
  router?: Router;
  /** RBAC permissions introduced by this module */
  permissions?: readonly PermissionDefinition[];
  /** Optional lifecycle hook to subscribe to domain events */
  registerEventHandlers?: (bus: DomainEventBus) => void;
}

export interface RegisteredModuleManifest {
  key: string;
  name: string;
  version: string;
  description?: string;
  tenantScoped: boolean;
  mountPath?: string;
  permissions: readonly PermissionDefinition[];
}
