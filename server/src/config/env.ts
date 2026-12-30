import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const DEV_FALLBACK_JWT_SECRET = 'dev-only-jwt-secret-change-in-production-32chars';

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(5000),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    DATABASE_URL: z
      .string()
      .min(1, 'DATABASE_URL is required')
      .refine(
        (value) => value.startsWith('postgres://') || value.startsWith('postgresql://'),
        'DATABASE_URL must start with postgres:// or postgresql://'
      ),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters').optional(),
    JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(60 * 60 * 24),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && !data.JWT_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET is required in production',
      });
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('Invalid environment variables:', parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

const rawEnv = parsedEnv.data;

if (!rawEnv.JWT_SECRET && rawEnv.NODE_ENV === 'development') {
  console.warn(
    '[env] JWT_SECRET not set — using development fallback secret. Set JWT_SECRET in .env before deploying.'
  );
}

export const env = {
  ...rawEnv,
  JWT_SECRET: rawEnv.JWT_SECRET ?? DEV_FALLBACK_JWT_SECRET,
};
