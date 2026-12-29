import { execFileSync } from 'child_process';

/**
 * Prepares a separate database, `apnapg_test`, so tests never touch real data.
 * Nothing is wiped: every test signs up its own people with new phone numbers.
 */
export default function globalSetup(): void {
  process.loadEnvFile('.env');
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('End-to-end tests only run against a local database');
  }
  url.pathname = '/apnapg_test';
  Object.assign(process.env, {
    DATABASE_URL: url.toString(),
    NODE_ENV: 'development',
    AUTH_RATE_LIMIT: '1000',
    ALLOW_DEV_TOTP_BYPASS: 'true',
    BOOTSTRAP_ADMIN_EMAIL: 'admin@test.local',
    BOOTSTRAP_ADMIN_PASSWORD: 'Test@12345',
    RAZORPAY_KEY_ID: 'rzp_test_local',
    RAZORPAY_KEY_SECRET: 'local-key-secret',
    RAZORPAY_WEBHOOK_SECRET: 'local-webhook-secret',
    MSG91_AUTH_KEY: '',
    UPLOADS_DIR: 'test-uploads/public',
    PRIVATE_UPLOADS_DIR: 'test-uploads/private',
  });
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { stdio: 'pipe' });
  execFileSync('npx', ['tsx', 'prisma/bootstrap.ts'], { stdio: 'pipe' });
}
