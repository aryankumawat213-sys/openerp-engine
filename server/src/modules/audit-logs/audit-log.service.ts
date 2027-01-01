import { db } from '../../prisma/db.js';
import type { ListAuditLogsQuery } from './audit-log.schemas.js';

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { readonly [key: string]: JsonValue }
  | readonly JsonValue[];

export type JsonObject = { readonly [key: string]: JsonValue };

export interface RecordAuditLogInput {
  organizationId: string;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: JsonObject | null;
}

export const auditLogService = {
  async record(input: RecordAuditLogInput) {
    return db.orm.public.AuditLog.create({
      organizationId: input.organizationId,
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata ?? null,
    });
  },

  async listByOrganization(organizationId: string, query: ListAuditLogsQuery) {
    const filter: {
      organizationId: string;
      action?: string;
      entityType?: string;
      entityId?: string;
    } = { organizationId };

    if (query.action) {
      filter.action = query.action;
    }
    if (query.entityType) {
      filter.entityType = query.entityType;
    }
    if (query.entityId) {
      filter.entityId = query.entityId;
    }

    return db.orm.public.AuditLog.where(filter)
      .orderBy((entry) => entry.createdAt.desc())
      .offset(query.offset)
      .limit(query.limit)
      .all();
  },
};
