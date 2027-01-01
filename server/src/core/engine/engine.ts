import type { Express } from 'express';
import { registerModulePermissions } from '../auth/permissions.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requireModule } from '../middleware/require-module.middleware.js';
import { db } from '../../prisma/db.js';
import { DomainEventBus, eventBus as defaultEventBus } from './event-bus.js';
import type {
  ErpModuleDefinition,
  RegisteredModuleManifest,
} from './module-contract.js';

function normalizePrefix(prefix: string): string {
  const trimmed = prefix.trim();
  if (!trimmed.startsWith('/')) {
    return `/${trimmed}`;
  }
  return trimmed.endsWith('/') && trimmed.length > 1 ? trimmed.slice(0, -1) : trimmed;
}

export class ErpEngine {
  public readonly eventBus: DomainEventBus;
  private readonly modules = new Map<string, ErpModuleDefinition>();
  private readonly wiredEventModules = new Set<string>();
  private readonly mountedModules = new Set<string>();

  constructor(bus: DomainEventBus = defaultEventBus) {
    this.eventBus = bus;
  }

  registerModule(definition: ErpModuleDefinition): this {
    const key = definition.key.trim().toLowerCase();
    if (this.modules.has(key)) {
      throw new Error(`ERP module "${key}" is already registered`);
    }

    const normalized: ErpModuleDefinition = {
      ...definition,
      key,
    };

    this.modules.set(key, normalized);

    if (normalized.permissions && normalized.permissions.length > 0) {
      registerModulePermissions(normalized.permissions);
    }

    if (normalized.registerEventHandlers && !this.wiredEventModules.has(key)) {
      normalized.registerEventHandlers(this.eventBus);
      this.wiredEventModules.add(key);
    }

    return this;
  }

  resolveMountPath(definition: ErpModuleDefinition, apiPrefix = '/api/v1'): string | undefined {
    if (!definition.routePrefix) {
      return undefined;
    }

    const base = normalizePrefix(apiPrefix);
    const route = normalizePrefix(definition.routePrefix);

    if (definition.tenantScoped) {
      return `${base}/organizations/:organizationId${route}`;
    }

    return `${base}${route}`;
  }

  mountRoutes(app: Express, apiPrefix = '/api/v1'): void {
    for (const mod of this.modules.values()) {
      if (!mod.router || !mod.routePrefix || this.mountedModules.has(mod.key)) {
        continue;
      }

      const mountPath = this.resolveMountPath(mod, apiPrefix)!;

      if (mod.tenantScoped) {
        app.use(mountPath, requireAuth, requireModule(mod.key), mod.router);
      } else {
        app.use(mountPath, mod.router);
      }

      this.mountedModules.add(mod.key);
    }
  }

  getModule(key: string): ErpModuleDefinition | undefined {
    return this.modules.get(key.trim().toLowerCase());
  }

  listRegisteredModules(apiPrefix = '/api/v1'): RegisteredModuleManifest[] {
    return Array.from(this.modules.values()).map((mod) => ({
      key: mod.key,
      name: mod.name,
      version: mod.version,
      ...(mod.description !== undefined ? { description: mod.description } : {}),
      tenantScoped: Boolean(mod.tenantScoped),
      ...(mod.routePrefix ? { mountPath: this.resolveMountPath(mod, apiPrefix) } : {}),
      permissions: mod.permissions ?? [],
    }));
  }

  async syncTenantModulesToCatalog(): Promise<{ synced: string[] }> {
    const synced: string[] = [];

    for (const mod of this.modules.values()) {
      if (!mod.tenantScoped) {
        continue;
      }

      const existing = await db.orm.public.Module.whereUnique({ key: mod.key })
        .select('id')
        .first();

      if (!existing) {
        await db.orm.public.Module.create({
          key: mod.key,
          name: mod.name,
          description: mod.description,
        });
      }

      synced.push(mod.key);
    }

    return { synced };
  }
}

export const erpEngine = new ErpEngine();
