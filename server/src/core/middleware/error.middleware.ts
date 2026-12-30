import type { ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../errors/app-error.js';
import { mapDatabaseError } from '../errors/database-error.js';
import { formatZodIssues } from '../validation/parse.js';

function isMalformedJsonError(err: unknown): boolean {
  return (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: unknown }).status === 400 &&
    'body' in err
  );
}

function normalizeError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  if (err instanceof z.ZodError) {
    return AppError.validation('Validation failed', formatZodIssues(err));
  }

  if (isMalformedJsonError(err)) {
    return AppError.invalidJson();
  }

  const dbError = mapDatabaseError(err);
  if (dbError) {
    return dbError;
  }

  return new AppError('Internal server error', 500, {
    code: 'INTERNAL_ERROR',
    isOperational: false,
    cause: err,
  });
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const appError = normalizeError(err);

  if (!appError.isOperational || appError.statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}`, err);
  } else if (env.NODE_ENV === 'development') {
    console.warn(
      `[${appError.statusCode} ${appError.code}] ${req.method} ${req.originalUrl} - ${appError.message}`
    );
  }

  res.status(appError.statusCode).json({
    success: false,
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details !== undefined ? { details: appError.details } : {}),
    },
  });
};
