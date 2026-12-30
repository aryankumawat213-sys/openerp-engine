import { SqlConnectionError, SqlQueryError } from '@prisma/orm-family-sql/errors';
import { AppError } from './app-error.js';

interface PostgresErrorInfo {
  sqlState?: string;
  constraint?: string;
  table?: string;
  column?: string;
  detail?: string;
}

function extractPostgresErrorInfo(error: unknown): PostgresErrorInfo | null {
  if (SqlQueryError.is(error)) {
    return {
      sqlState: error.sqlState,
      constraint: error.constraint,
      table: error.table,
      column: error.column,
      detail: error.detail,
    };
  }

  if (typeof error === 'object' && error !== null) {
    const candidate = error as Record<string, unknown>;
    const sqlState =
      typeof candidate['sqlState'] === 'string'
        ? candidate['sqlState']
        : typeof candidate['code'] === 'string'
          ? candidate['code']
          : undefined;

    if (sqlState && /^[0-9A-Z]{5}$/.test(sqlState)) {
      return {
        sqlState,
        constraint: typeof candidate['constraint'] === 'string' ? candidate['constraint'] : undefined,
        table: typeof candidate['table'] === 'string' ? candidate['table'] : undefined,
        column: typeof candidate['column'] === 'string' ? candidate['column'] : undefined,
        detail: typeof candidate['detail'] === 'string' ? candidate['detail'] : undefined,
      };
    }

    if ('cause' in candidate && candidate['cause'] && candidate['cause'] !== error) {
      return extractPostgresErrorInfo(candidate['cause']);
    }
  }

  return null;
}

function extractConflictField(detail?: string): string | undefined {
  if (!detail) return undefined;
  // Postgres detail format: Key (slug)=(acme) already exists.
  const match = detail.match(/Key \(([^)]+)\)=/);
  return match?.[1];
}

export function mapDatabaseError(error: unknown): AppError | null {
  if (SqlConnectionError.is(error)) {
    return AppError.serviceUnavailable('Database service is temporarily unavailable');
  }

  const pg = extractPostgresErrorInfo(error);
  if (!pg?.sqlState) {
    return null;
  }

  switch (pg.sqlState) {
    case '23505': {
      const field = extractConflictField(pg.detail);
      const message = field
        ? `A record with this ${field} already exists`
        : 'A record with these unique values already exists';
      return AppError.conflict(message, field ? { field } : undefined);
    }

    case '23503': {
      if (pg.detail?.includes('is still referenced')) {
        return AppError.conflict(
          'Cannot delete this resource because it is still referenced by other records'
        );
      }
      return AppError.notFound('Referenced resource does not exist');
    }

    case '23502': {
      const message = pg.column
        ? `Missing required field: ${pg.column}`
        : 'A required field is missing';
      return AppError.badRequest(message, pg.column ? { field: pg.column } : undefined);
    }

    case '23514':
      return AppError.badRequest('Request data violates a database constraint');

    case '22P02':
      return AppError.badRequest('Invalid identifier or data format');

    case '22001':
      return AppError.badRequest('One or more fields exceed the maximum allowed length');

    case '57P01':
    case '57P02':
    case '57P03':
    case '08000':
    case '08003':
    case '08006':
      return AppError.serviceUnavailable('Database service is temporarily unavailable');

    default:
      return null;
  }
}
