// Creates .env for local development from .env.example, with random secrets.
// Never overwrites an existing .env.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, '.env');
if (existsSync(target)) {
  console.log('.env already exists; left unchanged.');
  process.exit(0);
}

const secret = (bytes = 32) => randomBytes(bytes).toString('hex');
const values = {
  DATABASE_URL: `postgresql://apnapg:${secret(12)}@localhost:5433/apnapg?schema=public`,
  JWT_ACCESS_SECRET: secret(),
  JWT_ADMIN_SECRET: secret(),
  // Ends in a symbol, a capital and a digit so it meets the password rule.
  BOOTSTRAP_ADMIN_PASSWORD: `${secret(8)}@Pg1`,
};
let env = readFileSync(path.join(root, '.env.example'), 'utf8');
for (const [key, value] of Object.entries(values)) {
  env = env.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}="${value}"`);
}
writeFileSync(target, env, { mode: 0o600 });
console.log('.env created. The first super admin login is BOOTSTRAP_ADMIN_EMAIL / BOOTSTRAP_ADMIN_PASSWORD in that file.');
