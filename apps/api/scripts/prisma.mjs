import { config as loadDotEnv } from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const apiDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(apiDir, '../..');
const envPath = resolve(repoRoot, '.env');
if (existsSync(envPath)) loadDotEnv({ path: envPath });
const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node scripts/prisma.mjs <generate|migrate ...|studio ...>');
  process.exit(2);
}
const executable = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const child = spawn(executable, ['prisma', ...args, '--schema', resolve(apiDir, 'prisma/schema.prisma')], {
  cwd: apiDir,
  env: process.env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
child.on('error', (error) => { console.error(error); process.exitCode = 1; });
child.on('exit', (code) => { process.exitCode = code ?? 1; });
