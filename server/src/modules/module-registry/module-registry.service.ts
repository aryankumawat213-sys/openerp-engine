import { AppError } from '../../core/errors/app-error.js';
import { db } from '../../prisma/db.js';
import type { CreateModuleInput, UpdateModuleInput } from './module-registry.schemas.js';

async function assertOrganizationExists(organizationId: string): Promise<void> {
  const organization = await db.orm.public.Organization.whereUnique({
    id: organizationId,
  })
    .select('id')
    .first();

  if (!organization) {
    throw AppError.notFound('Organization not found');
  }
}

async function getRequiredModuleByKey(key: string) {
  const mod = await db.orm.public.Module.whereUnique({ key }).first();

  if (!mod) {
    throw AppError.notFound(`Module "${key}" not found`);
  }

  return mod;
}

export const moduleRegistryService = {
  async listModules() {
    return db.orm.public.Module.select('id', 'key', 'name', 'description', 'createdAt').all();
  },

  async getModuleByKey(key: string) {
    return getRequiredModuleByKey(key);
  },

  async createModule(input: CreateModuleInput) {
    return db.orm.public.Module.create({
      key: input.key,
      name: input.name,
      description: input.description,
    });
  },

  async updateModule(key: string, input: UpdateModuleInput) {
    const updated = await db.orm.public.Module.where({ key }).updateFirst(input);

    if (!updated) {
      throw AppError.notFound(`Module "${key}" not found`);
    }

    return updated;
  },

  async deleteModule(key: string) {
    const deleted = await db.orm.public.Module.where({ key }).deleteFirst();

    if (!deleted) {
      throw AppError.notFound(`Module "${key}" not found`);
    }

    return deleted;
  },

  async listOrganizationModules(organizationId: string, options: { enabled?: boolean } = {}) {
    await assertOrganizationExists(organizationId);

    const query =
      options.enabled !== undefined
        ? db.orm.public.OrganizationModule.where({
            organizationId,
            enabled: options.enabled,
          })
        : db.orm.public.OrganizationModule.where({ organizationId });

    return query.include('module').all();
  },

  async enableOrganizationModule(organizationId: string, moduleKey: string) {
    await assertOrganizationExists(organizationId);
    const mod = await getRequiredModuleByKey(moduleKey);

    const existing = await db.orm.public.OrganizationModule.where({
      organizationId,
      moduleId: mod.id,
    }).first();

    if (existing) {
      if (existing.enabled) {
        return {
          created: false,
          record: { ...existing, module: mod },
        };
      }

      const reactivated = await db.orm.public.OrganizationModule.where({
        organizationId,
        moduleId: mod.id,
      }).updateFirst({
        enabled: true,
        enabledAt: new Date(),
      });

      return {
        created: false,
        record: { ...reactivated!, module: mod },
      };
    }

    const created = await db.orm.public.OrganizationModule.create({
      organizationId,
      moduleId: mod.id,
      enabled: true,
    });

    return {
      created: true,
      record: { ...created, module: mod },
    };
  },

  async setOrganizationModuleEnabled(
    organizationId: string,
    moduleKey: string,
    enabled: boolean
  ) {
    await assertOrganizationExists(organizationId);
    const mod = await getRequiredModuleByKey(moduleKey);

    const updated = await db.orm.public.OrganizationModule.where({
      organizationId,
      moduleId: mod.id,
    }).updateFirst(
      enabled
        ? { enabled: true, enabledAt: new Date() }
        : { enabled: false }
    );

    if (!updated) {
      throw AppError.notFound(
        `Module "${moduleKey}" is not installed for this organization`
      );
    }

    return { ...updated, module: mod };
  },

  async uninstallOrganizationModule(organizationId: string, moduleKey: string) {
    await assertOrganizationExists(organizationId);
    const mod = await getRequiredModuleByKey(moduleKey);

    const deleted = await db.orm.public.OrganizationModule.where({
      organizationId,
      moduleId: mod.id,
    }).deleteFirst();

    if (!deleted) {
      throw AppError.notFound(
        `Module "${moduleKey}" is not installed for this organization`
      );
    }

    return deleted;
  },

  async isModuleEnabledForOrganization(
    organizationId: string,
    moduleKey: string
  ): Promise<boolean> {
    const mod = await db.orm.public.Module.whereUnique({ key: moduleKey })
      .select('id')
      .first();

    if (!mod) {
      return false;
    }

    const assignment = await db.orm.public.OrganizationModule.where({
      organizationId,
      moduleId: mod.id,
      enabled: true,
    })
      .select('id')
      .first();

    return assignment !== null;
  },
};
