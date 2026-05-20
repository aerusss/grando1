import { config as loadDotEnv } from 'dotenv';
import { z } from 'zod';
import path from 'node:path';
import fs from 'node:fs';

/**
 * Loads `.env` files from the monorepo root then validates the environment
 * using Zod. Call `loadEnv()` once at the very top of the app entry point.
 */
function findRootEnv(): string | undefined {
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(dir, '.env');
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

const envFile = findRootEnv();
if (envFile) loadDotEnv({ path: envFile });

const booleanFromString = z
  .union([z.string(), z.boolean()])
  .transform((v) => (typeof v === 'boolean' ? v : v === 'true' || v === '1'));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  // API
  API_PORT: z.coerce.number().int().positive().default(3001),
  API_HOST: z.string().default('0.0.0.0'),
  API_PUBLIC_URL: z.string().url().default('http://localhost:3001'),
  API_BASE_URL: z.string().url().optional(),

  // Web
  WEB_PUBLIC_URL: z.string().url().default('http://localhost:3000'),

  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // JWT
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),

  // CORS
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://localhost:5173')
    .transform((s) => s.split(',').map((v) => v.trim()).filter(Boolean)),

  // Logging
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  // AI — Claude (Anthropic) via Vercel AI SDK
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL_SONNET: z.string().default('claude-sonnet-4-20250514'),
  ANTHROPIC_MODEL_OPUS: z.string().default('claude-opus-4-20250514'),

  // n8n (self-hosted automation engine)
  N8N_API_URL: z.string().url().default('http://localhost:5678'),
  N8N_API_KEY: z.string().optional(),
  N8N_ENCRYPTION_KEY: z.string().optional(),
  N8N_DB_USER: z.string().default('n8n'),
  N8N_DB_NAME: z.string().default('n8n'),
  N8N_DB_PASSWORD: z.string().optional(),
  N8N_HOST: z.string().default('localhost'),
  N8N_PROTOCOL: z.enum(['http', 'https']).default('http'),
  N8N_WEBHOOK_BASE_URL: z.string().url().default('http://localhost:5678/webhook'),
  N8N_WEBHOOK_SECRET: z.string().optional(),
  TEST_DATABASE_URL: z.string().optional(),
  N8N_AUTOPROVISION: booleanFromString.default('true'),
  GENERIC_TIMEZONE: z.string().default('America/Sao_Paulo'),

  // Meta Ads
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  META_AD_ACCOUNT_ID: z.string().optional(),
  META_WEBHOOK_VERIFY_TOKEN: z.string().optional(),

  // Google Ads
  GOOGLE_ADS_CLIENT_ID: z.string().optional(),
  GOOGLE_ADS_CLIENT_SECRET: z.string().optional(),
  GOOGLE_ADS_DEVELOPER_TOKEN: z.string().optional(),

  // WhatsApp
  WHATSAPP_API_URL: z.string().optional(),
  WHATSAPP_API_TOKEN: z.string().optional(),

  // Storage
  STORAGE_PROVIDER: z.enum(['local', 's3', 'r2']).default('local'),
  STORAGE_BUCKET: z.string().optional(),
  STORAGE_REGION: z.string().default('auto'),
  STORAGE_ACCESS_KEY: z.string().optional(),
  STORAGE_SECRET_KEY: z.string().optional(),
  STORAGE_ENDPOINT: z.string().optional(),
  STORAGE_PUBLIC_URL: z.string().default('http://localhost:3001/uploads'),
  LOCAL_STORAGE_PATH: z.string().default('./uploads'),

  // Cloudflare R2 (preferred production object storage)
  CF_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  R2_PUBLIC_URL: z.string().optional(),

  // Email
  SENDGRID_API_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  FROM_EMAIL: z.string().email().default('noreply@autocrm.com.br'),

  // FIPE
  FIPE_API_URL: z.string().url().default('https://parallelum.com.br/fipe/api/v1'),

  // Billing (Asaas)
  ASAAS_API_KEY: z.string().optional(),
  ASAAS_API_URL: z.string().url().default('https://api.asaas.com/v3'),
  ASAAS_WEBHOOK_TOKEN: z.string().optional(),

  // Observability
  OTEL_SERVICE_NAME: z.string().default('autocrm-api'),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),

  // Feature flags
  ENABLE_SWAGGER: booleanFromString.default('true'),
  ENABLE_WORKERS: booleanFromString.default('true'),

  // Internal service-to-service auth (n8n trigger, workers)
  INTERNAL_API_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

/** Validates and returns the typed environment. Throws on invalid env. */
export function loadEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const rows = parsed.error.issues.map((i) => ({
      variable: i.path.join('.'),
      message: i.message,
    }));
    // eslint-disable-next-line no-console
    console.error('\n❌ Invalid environment variables:\n');
    // eslint-disable-next-line no-console
    console.table(rows);
    process.exit(1);
  }
  cached = {
    ...parsed.data,
    API_BASE_URL: parsed.data.API_BASE_URL ?? parsed.data.API_PUBLIC_URL,
  };
  return cached;
}

export const env = new Proxy({} as Env, {
  get(_target, prop) {
    return loadEnv()[prop as keyof Env];
  },
});

export function isProduction(): boolean {
  return loadEnv().NODE_ENV === 'production';
}

export function isDevelopment(): boolean {
  return loadEnv().NODE_ENV === 'development';
}

export function isTest(): boolean {
  return loadEnv().NODE_ENV === 'test';
}
