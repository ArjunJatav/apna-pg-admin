const DAY_MS = 24 * 60 * 60 * 1000;

const REQUIRED = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_ADMIN_SECRET'] as const;
const MIN_SECRET_LENGTH = 32;

/** Stops the server at startup, with a clear reason, when its settings are unsafe. */
export function validateEnv(raw: Record<string, unknown>): Record<string, unknown> {
  const missing = REQUIRED.filter((key) => !raw[key]);
  if (missing.length > 0) {
    throw new Error(`Missing settings: ${missing.join(', ')}. Run "npm run setup:local" first.`);
  }
  for (const key of ['JWT_ACCESS_SECRET', 'JWT_ADMIN_SECRET'] as const) {
    const secret = String(raw[key]);
    if (secret.length < MIN_SECRET_LENGTH) {
      throw new Error(`${key} must be at least ${MIN_SECRET_LENGTH} characters.`);
    }
    if (raw.NODE_ENV === 'production' && secret.startsWith('change-me')) {
      throw new Error(`${key} still has its example value.`);
    }
  }
  return raw;
}

export const isDevelopment = (): boolean => process.env.NODE_ENV === 'development';

/** Sign-in attempts allowed per 15 minutes. */
export const authRateLimit = (): number => Number(process.env.AUTH_RATE_LIMIT) || 5;

export { DAY_MS };
