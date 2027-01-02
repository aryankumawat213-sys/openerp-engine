import { eventBus } from '../../core/engine/event-bus.js';
import { AppError } from '../../core/errors/app-error.js';
import { db } from '../../prisma/db.js';
import { auditLogService, type JsonValue } from '../audit-logs/audit-log.service.js';
import { moduleRegistryService } from '../module-registry/module-registry.service.js';
import { workflowService } from '../workflows/workflow.service.js';
import {
  evaluateConditions,
  renderTemplate,
  type RuleCondition,
} from './rule-evaluator.js';
import type {
  AuditAlertActionConfig,
  CreateBusinessRuleInput,
  StartWorkflowActionConfig,
  UpdateBusinessRuleInput,
} from './rule.schemas.js';

function toJsonValue(value: unknown): JsonValue {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => toJsonValue(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, JsonValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = toJsonValue(v);
      }
    }
    return out;
  }
  return String(value);
}

export const ruleService = {
  async listRules(organizationId: string) {
    return db.orm.public.BusinessRule.where({ organizationId })
      .orderBy((r) => r.createdAt.desc())
      .all();
  },

  async createRule(
    organizationId: string,
    actorId: string,
    input: CreateBusinessRuleInput
  ) {
    const rule = await db.orm.public.BusinessRule.create({
      organizationId,
      name: input.name,
      description: input.description ?? null,
      triggerEvent: input.triggerEvent,
      conditions: toJsonValue(input.conditions),
      actionType: input.actionType,
      actionConfig: toJsonValue(input.actionConfig),
      enabled: input.enabled,
    });

    await auditLogService.record({
      organizationId,
      actorId,
      action: 'rule.created',
      entityType: 'business_rule',
      entityId: rule.id,
      metadata: {
        name: rule.name,
        triggerEvent: rule.triggerEvent,
        actionType: rule.actionType,
      },
    });

    return rule;
  },

  async updateRule(
    organizationId: string,
    ruleId: string,
    input: UpdateBusinessRuleInput
  ) {
    const patch: {
      name?: string;
      description?: string | null;
      conditions?: JsonValue;
      enabled?: boolean;
    } = {};

    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) patch.description = input.description;
    if (input.conditions !== undefined) patch.conditions = toJsonValue(input.conditions);
    if (input.enabled !== undefined) patch.enabled = input.enabled;

    const updated = await db.orm.public.BusinessRule.where({
      id: ruleId,
      organizationId,
    }).updateFirst(patch);

    if (!updated) {
      throw AppError.notFound('Business rule not found');
    }

    return updated;
  },

  async deleteRule(organizationId: string, ruleId: string) {
    const deleted = await db.orm.public.BusinessRule.where({
      id: ruleId,
      organizationId,
    }).deleteFirst();

    if (!deleted) {
      throw AppError.notFound('Business rule not found');
    }

    return deleted;
  },

  async testRule(
    organizationId: string,
    ruleId: string,
    samplePayload: Record<string, unknown>
  ) {
    const rule = await db.orm.public.BusinessRule.where({
      id: ruleId,
      organizationId,
    }).first();

    if (!rule) {
      throw AppError.notFound('Business rule not found');
    }

    const conditions = rule.conditions as unknown as RuleCondition[];
    const matched = evaluateConditions(samplePayload, conditions);

    let preview: Record<string, unknown> | null = null;
    if (matched) {
      if (rule.actionType === 'START_WORKFLOW') {
        const cfg = rule.actionConfig as unknown as StartWorkflowActionConfig;
        preview = {
          actionType: 'START_WORKFLOW',
          workflowKey: cfg.workflowKey,
          title: renderTemplate(
            cfg.titleTemplate ?? `${rule.name} (${rule.triggerEvent})`,
            samplePayload
          ),
        };
      } else {
        const cfg = rule.actionConfig as unknown as AuditAlertActionConfig;
        preview = {
          actionType: 'AUDIT_ALERT',
          severity: cfg.severity ?? 'WARNING',
          message: renderTemplate(cfg.messageTemplate, samplePayload),
        };
      }
    }

    return {
      ruleId: rule.id,
      ruleName: rule.name,
      triggerEvent: rule.triggerEvent,
      matched,
      preview,
    };
  },

  async processDomainEvent(
    eventName: string,
    payload: Record<string, unknown>
  ): Promise<{ evaluated: number; triggered: number }> {
    if (eventName.startsWith('rule.') || eventName.startsWith('workflow.')) {
      return { evaluated: 0, triggered: 0 };
    }

    const organizationId = payload['organizationId'];
    if (typeof organizationId !== 'string') {
      return { evaluated: 0, triggered: 0 };
    }

    const rulesModuleEnabled = await moduleRegistryService.isModuleEnabledForOrganization(
      organizationId,
      'rules'
    );
    if (!rulesModuleEnabled) {
      return { evaluated: 0, triggered: 0 };
    }

    const rules = await db.orm.public.BusinessRule.where({
      organizationId,
      triggerEvent: eventName,
      enabled: true,
    }).all();

    let triggered = 0;
    const actorId = typeof payload['actorId'] === 'string' ? payload['actorId'] : null;

    for (const rule of rules) {
      const conditions = rule.conditions as unknown as RuleCondition[];
      if (!evaluateConditions(payload, conditions)) {
        continue;
      }

      triggered += 1;

      if (rule.actionType === 'START_WORKFLOW') {
        const workflowsEnabled =
          await moduleRegistryService.isModuleEnabledForOrganization(
            organizationId,
            'workflows'
          );

        if (!workflowsEnabled) {
          console.warn(
            `[RulesEngine] Rule "${rule.name}" matched, but "workflows" module is not enabled for org ${organizationId}`
          );
          continue;
        }

        const cfg = rule.actionConfig as unknown as StartWorkflowActionConfig;
        const title = renderTemplate(
          cfg.titleTemplate ?? `${rule.name} (${eventName})`,
          payload
        );
        const entityId =
          typeof payload['itemId'] === 'string'
            ? payload['itemId']
            : typeof payload['entityId'] === 'string'
              ? payload['entityId']
              : undefined;

        const instance = await workflowService.startInstance(organizationId, actorId, {
          workflowKey: cfg.workflowKey,
          title,
          entityId,
          context: {
            triggeredByRuleId: rule.id,
            triggeredByRuleName: rule.name,
            triggerEvent: eventName,
            eventPayload: payload,
          },
        });

        await eventBus.emit('rule.executed', {
          organizationId,
          actorId,
          ruleId: rule.id,
          ruleName: rule.name,
          triggerEvent: eventName,
          actionType: rule.actionType,
          workflowInstanceId: instance.id,
        });
      } else if (rule.actionType === 'AUDIT_ALERT') {
        const cfg = rule.actionConfig as unknown as AuditAlertActionConfig;
        const message = renderTemplate(cfg.messageTemplate, payload);

        await auditLogService.record({
          organizationId,
          actorId,
          action: 'rule.alert_triggered',
          entityType: 'business_rule',
          entityId: rule.id,
          metadata: {
            ruleName: rule.name,
            triggerEvent: eventName,
            severity: cfg.severity ?? 'WARNING',
            message,
          },
        });

        await eventBus.emit('rule.executed', {
          organizationId,
          actorId,
          ruleId: rule.id,
          ruleName: rule.name,
          triggerEvent: eventName,
          actionType: rule.actionType,
          message,
        });
      }
    }

    return { evaluated: rules.length, triggered };
  },
};
