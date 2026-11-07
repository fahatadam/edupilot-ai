import { z } from 'zod';
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  SUPABASE_URL: z.url().optional(),
  SUPABASE_JWT_ISSUER: z.url().optional(),
  SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  AI_ENGINE_URL: z.url().optional(),
  AI_ENGINE_SHARED_SECRET: z.string().min(32).optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(55000),
});
export function validateEnvironment(input: Record<string, unknown>) {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new Error(
      'Invalid backend configuration: ' +
        result.error.issues.map((i) => i.path.join('.')).join(', '),
    );
  const env = result.data;
  if (Boolean(env.SUPABASE_URL) !== Boolean(env.SUPABASE_ANON_KEY))
    throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY must be configured together.');
  if (
    env.NODE_ENV === 'production' &&
    (!env.SUPABASE_URL ||
      !env.AI_ENGINE_URL ||
      !env.AI_ENGINE_SHARED_SECRET ||
      !env.SUPABASE_SERVICE_ROLE_KEY)
  )
    throw new Error('Production authentication and internal service configuration is required.');
  if (
    env.NODE_ENV === 'production' &&
    (!env.WEB_ORIGIN.startsWith('https://') || !env.SUPABASE_URL?.startsWith('https://'))
  )
    throw new Error('Production public origins must use HTTPS.');
  return env;
}
