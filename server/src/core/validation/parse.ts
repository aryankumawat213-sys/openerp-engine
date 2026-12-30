import { z } from 'zod';
import { AppError } from '../errors/app-error.js';

export interface ValidationIssue {
  field: string;
  message: string;
}

export function formatZodIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : 'root',
    message: issue.message,
  }));
}

export function parseOrThrow<T>(
  schema: z.ZodType<T>,
  data: unknown,
  message = 'Validation failed'
): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw AppError.validation(message, formatZodIssues(result.error));
  }
  return result.data;
}

export const uuidSchema = z.string().uuid('Must be a valid UUID');
