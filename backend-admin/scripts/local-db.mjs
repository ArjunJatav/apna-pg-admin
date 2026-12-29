// Runs a PostgreSQL server for local development, with no system install.
// Reads host, port, user, password and database from DATABASE_URL in .env.
// Data lives in .local-db/ (git-ignored). Stop it with Ctrl+C.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.DATABASE_URL && existsSync(path.join(root, '.env'))) {
  process.loadEnvFile(path.join(root, '.env'));
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing. Run "npm run setup:local" first.');
  process.exit(1);
}

const url = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
  console.error(`DATABASE_URL points at ${url.hostname}, not this computer. Nothing was started.`);
  process.exit(1);
}

// npm may skip install scripts; the Postgres binaries need these symlinks.
const require = createRequire(import.meta.url);
try {
  const binaryPackage = `@embedded-postgres/${process.platform}-${process.arch}`;
  const entry = require.resolve(binaryPackage);
  const packageRoot = entry.slice(0, entry.lastIndexOf(binaryPackage) + binaryPackage.length);
  const hydrate = path.join(packageRoot, 'scripts', 'hydrate-symlinks.js');
  if (existsSync(hydrate)) execFileSync(process.execPath, [hydrate]);
} catch {
  // The start below reports a missing binary clearly enough.
}

const { default: EmbeddedPostgres } = await import('embedded-postgres');
const dataDir = path.join(root, '.local-db');
const database = decodeURIComponent(url.pathname.slice(1));
const port = Number(url.port || 5432);
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  port,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-c', 'listen_addresses=localhost'],
  onLog: () => {},
});

if (!existsSync(path.join(dataDir, 'PG_VERSION'))) {
  await pg.initialise();
}
await pg.start();

const client = pg.getPgClient();
await client.connect();
const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
await client.end();
if (found.rowCount === 0) await pg.createDatabase(database);

console.log(`PostgreSQL is ready on localhost:${port}, database "${database}".`);

let stopping = false;
const stop = async () => {
  if (stopping) return;
  stopping = true;
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
