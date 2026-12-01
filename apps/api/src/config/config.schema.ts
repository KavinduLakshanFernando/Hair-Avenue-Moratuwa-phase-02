import { z } from 'zod';

export const DEV_FALLBACK_ACCESS = 'hair-avenue-access-secret-dev-2026-key';
export const DEV_FALLBACK_REFRESH = 'hair-avenue-refresh-secret-dev-2026-key';

export const envSchema = z
  .object({
    PORT: z.coerce.number().default(4000),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    JWT_ACCESS_SECRET: z.string().default(DEV_FALLBACK_ACCESS),
    JWT_REFRESH_SECRET: z.string().default(DEV_FALLBACK_REFRESH),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
    BOOTSTRAP_ADMIN_USERNAME: z.string().optional(),
    BOOTSTRAP_ADMIN_EMAIL: z.string().optional(),
    BOOTSTRAP_ADMIN_PASSWORD: z.string().optional(),
    AUTO_MIGRATE: z.preprocess(
      (val) => val === 'true' || val === true || val === '1' || val === 1,
      z.boolean().default(false),
    ),
    AUTO_SEED: z.preprocess(
      (val) => val === 'true' || val === true || val === '1' || val === 1,
      z.boolean().default(false),
    ),
    REFRESH_COOKIE_SAME_SITE: z
      .enum(['lax', 'strict', 'none'])
      .default('lax'),
    DO_SPACES_KEY: z.string().optional(),
    DO_SPACES_SECRET: z.string().optional(),
    DO_SPACES_BUCKET: z.string().optional().default('dartcodes.data'),
    DO_SPACES_REGION: z.string().optional().default('sgp1'),
    DO_SPACES_ENDPOINT: z.string().optional().default('https://dartcodes.data.sgp1.digitaloceanspaces.com'),
    DO_SPACES_PREFIX: z.string().optional().default('hair_avanue'),
    SMS_PROVIDER: z.string().optional().default('none'),
    SMS_INVOICE_ISSUED_ENABLED: z.string().optional(),
    SMSLENZ_BASE_URL: z.string().url().optional().default('https://smslenz.lk'),
    SMSLENZ_USER_ID: z.string().optional(),
    SMSLENZ_API_KEY: z.string().optional(),
    SMSLENZ_SENDER_ID: z.string().optional().default('DARTCODES'),
    SMSLENZ_CONNECTION_TIMEOUT_MS: z.coerce.number().optional().default(30000),
    SMSLENZ_READ_TIMEOUT_MS: z.coerce.number().optional().default(30000),
    FRONTEND_URL: z.string().url().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      // Access Secret Invariants
      if (!data.JWT_ACCESS_SECRET || data.JWT_ACCESS_SECRET === DEV_FALLBACK_ACCESS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'Production cannot start with development fallback JWT_ACCESS_SECRET.',
        });
      } else if (data.JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'JWT_ACCESS_SECRET must be at least 32 characters in production.',
        });
      }

      // Refresh Secret Invariants
      if (!data.JWT_REFRESH_SECRET || data.JWT_REFRESH_SECRET === DEV_FALLBACK_REFRESH) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'Production cannot start with development fallback JWT_REFRESH_SECRET.',
        });
      } else if (data.JWT_REFRESH_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_REFRESH_SECRET must be at least 32 characters in production.',
        });
      }

      // Secret separation invariant
      if (
        data.JWT_ACCESS_SECRET &&
        data.JWT_REFRESH_SECRET &&
        data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct keys in production.',
        });
      }

      // CORS Origin Invariants
      if (data.CORS_ORIGIN.includes('localhost') || data.CORS_ORIGIN.includes('*')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGIN'],
          message: 'CORS_ORIGIN cannot permit localhost or wildcard (*) in production.',
        });
      }
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    console.error('Environment configuration validation errors:', result.error.format());
    throw new Error('Invalid environment configuration');
  }
  return result.data;
}
