#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/7c807350ac66538214e959ade2b16de749fc214986b7df49b4e68f5732fe6a73/contract';
import startContract from '../../snapshots/7c807350ac66538214e959ade2b16de749fc214986b7df49b4e68f5732fe6a73/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/b1e95198b8cc409bafc9a91c780ec7b2ca4594ab66968e3fde9364f23620e9af/contract';
import endContract from '../../snapshots/b1e95198b8cc409bafc9a91c780ec7b2ca4594ab66968e3fde9364f23620e9af/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'BusinessRule',
        columns: [
          col('actionConfig', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('actionType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('conditions', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('enabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('organizationId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('triggerEvent', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'BusinessRule_actionType_check_e4271d7d',
            sql`"actionType" IN ('START_WORKFLOW', 'AUDIT_ALERT')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'WorkflowDefinition',
        columns: [
          col('active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('entityType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('initialState', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('organizationId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('states', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('transitions', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'WorkflowInstance',
        columns: [
          col('context', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('currentState', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('definitionId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('entityId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('entityType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('organizationId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('OPEN'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'WorkflowInstance_status_check_335e9174',
            sql`"status" IN ('OPEN', 'COMPLETED', 'CANCELLED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'WorkflowTransitionLog',
        columns: [
          col('actorId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('comment', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fromState', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('instanceId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('organizationId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('toState', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('transitionKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'WorkflowDefinition',
        constraint: 'WorkflowDefinition_organizationId_key_key',
        columns: ['organizationId', 'key'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BusinessRule',
        index: 'BusinessRule_organizationId_idx_2e17ef41',
        columns: ['organizationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BusinessRule',
        index: 'BusinessRule_organizationId_triggerEvent_enabled_idx_f58c082e',
        columns: ['organizationId', 'triggerEvent', 'enabled'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowDefinition',
        index: 'WorkflowDefinition_organizationId_active_idx_0c9a1852',
        columns: ['organizationId', 'active'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowDefinition',
        index: 'WorkflowDefinition_organizationId_idx_2e17ef41',
        columns: ['organizationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowInstance',
        index: 'WorkflowInstance_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowInstance',
        index: 'WorkflowInstance_definitionId_idx_4d3f79b8',
        columns: ['definitionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowInstance',
        index: 'WorkflowInstance_organizationId_definitionId_idx_dc7a6e13',
        columns: ['organizationId', 'definitionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowInstance',
        index: 'WorkflowInstance_organizationId_idx_2e17ef41',
        columns: ['organizationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowInstance',
        index: 'WorkflowInstance_organizationId_status_createdAt_idx_0185a408',
        columns: ['organizationId', 'status', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowTransitionLog',
        index: 'WorkflowTransitionLog_actorId_idx_a58f6b4b',
        columns: ['actorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowTransitionLog',
        index: 'WorkflowTransitionLog_instanceId_idx_426b851a',
        columns: ['instanceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowTransitionLog',
        index: 'WorkflowTransitionLog_organizationId_idx_2e17ef41',
        columns: ['organizationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WorkflowTransitionLog',
        index: 'wf_log_org_inst_created_idx',
        columns: ['organizationId', 'instanceId', 'createdAt'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BusinessRule',
        foreignKey: {
          name: 'BusinessRule_organizationId_fkey',
          columns: ['organizationId'],
          references: { schema: 'public', table: 'Organization', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkflowDefinition',
        foreignKey: {
          name: 'WorkflowDefinition_organizationId_fkey',
          columns: ['organizationId'],
          references: { schema: 'public', table: 'Organization', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkflowInstance',
        foreignKey: {
          name: 'WorkflowInstance_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkflowInstance',
        foreignKey: {
          name: 'WorkflowInstance_definitionId_fkey',
          columns: ['definitionId'],
          references: { schema: 'public', table: 'WorkflowDefinition', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkflowInstance',
        foreignKey: {
          name: 'WorkflowInstance_organizationId_fkey',
          columns: ['organizationId'],
          references: { schema: 'public', table: 'Organization', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkflowTransitionLog',
        foreignKey: {
          name: 'WorkflowTransitionLog_actorId_fkey',
          columns: ['actorId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkflowTransitionLog',
        foreignKey: {
          name: 'WorkflowTransitionLog_instanceId_fkey',
          columns: ['instanceId'],
          references: { schema: 'public', table: 'WorkflowInstance', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WorkflowTransitionLog',
        foreignKey: {
          name: 'WorkflowTransitionLog_organizationId_fkey',
          columns: ['organizationId'],
          references: { schema: 'public', table: 'Organization', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
