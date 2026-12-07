// Production start helper for hosts without shell access (e.g. Render free tier).
// 1. Applies the Prisma schema with `db push` (this repo has no migration history).
// 2. Seeds demo data only when the database is still empty.
// 3. Starts the compiled API on the host-provided port.
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PrismaClient } from '@prisma/client';

const apiDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const schemaPath = resolve(apiDir, 'prisma/schema.prisma');
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

// Render (and most PaaS) inject PORT; the API reads API_PORT.
if (process.env.PORT) process.env.API_PORT = process.env.PORT;

function run(args, label) {
  const result = spawnSync(npx, args, {
    cwd: apiDir,
    env: process.env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) {
    console.error(`[start] ${label} failed with exit code ${result.status}`);
    process.exit(result.status ?? 1);
  }
}

async function isEmptyDatabase() {
  const prisma = new PrismaClient();
  try {
    const users = await prisma.user.count();
    return users === 0;
  } finally {
    await prisma.$disconnect();
  }
}

const shouldSeed = process.env.SEED_DEMO_DATA !== 'false';
const forceSeed = process.env.SEED_DEMO_DATA === 'always';

console.log('[start] applying database schema');
run(['prisma', 'db', 'push', '--schema', schemaPath, '--skip-generate'], 'schema push');

if (shouldSeed) {
  if (forceSeed || (await isEmptyDatabase())) {
    console.log('[start] seeding demo data');
    run(['tsx', 'prisma/seed.ts'], 'database seed');
  } else {
    console.log('[start] existing data found; skipping seed');
  }
}

console.log('[start] launching PeopleCore API');
await import(pathToFileURL(resolve(apiDir, 'dist/server.js')).href);
