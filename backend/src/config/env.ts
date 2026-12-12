import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load backend-local .env first, then fall back to repository root .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_URL: z.string().url('FRONTEND_URL must be a valid URL').default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .url('DATABASE_URL must be a valid URL')
    .refine((value) => value.startsWith('postgresql://') || value.startsWith('postgres://'), 'DATABASE_URL must use PostgreSQL'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long')
    .regex(/^\S+$/, 'JWT_ACCESS_SECRET must not contain whitespace'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters long')
    .regex(/^\S+$/, 'JWT_REFRESH_SECRET must not contain whitespace'),
  JWT_ACCESS_TTL: z.string().regex(/^\d+[smhd]$/, 'JWT_ACCESS_TTL must look like 15m').default('15m'),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),
  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

function normalizeEnv(values: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const refreshDays = values.REFRESH_TTL_DAYS ??
    (/^\d+d$/.test(values.JWT_REFRESH_EXPIRES_IN ?? '')
      ? values.JWT_REFRESH_EXPIRES_IN?.slice(0, -1)
      : undefined);

  return {
    ...values,
    PORT: values.PORT ?? values.BACKEND_PORT,
    JWT_ACCESS_TTL: values.JWT_ACCESS_TTL ?? values.JWT_ACCESS_EXPIRES_IN,
    REFRESH_TTL_DAYS: refreshDays,
  };
}

export function validateEnv(values: NodeJS.ProcessEnv) {
  return envSchema.safeParse(normalizeEnv(values));
}

const parsedEnv = validateEnv(process.env);

if (!parsedEnv.success) {
  const formattedErrors = parsedEnv.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');

  console.error(`[CampusCare Backend] Environment validation failed. Check your root .env:\n${formattedErrors}`);
  process.exit(1);
}

export const env = parsedEnv.data;
export type Env = z.infer<typeof envSchema>;
