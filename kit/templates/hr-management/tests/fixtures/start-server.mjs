import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const projectRoot = process.cwd();
const backendDir = existsSync(join(projectRoot, 'backend', 'wrangler.jsonc'))
  ? join(projectRoot, 'backend')
  : projectRoot;
const seedFile = existsSync(join(backendDir, 'db', 'seed.sql'))
  ? join(backendDir, 'db', 'seed.sql')
  : join(projectRoot, 'db', 'seed.sql');

const stateDirectory = mkdtempSync(join(tmpdir(), 'vibecode-e2e-'));
const wranglerBin = existsSync(resolve(projectRoot, 'node_modules/.bin/wrangler'))
  ? resolve(projectRoot, 'node_modules/.bin/wrangler')
  : resolve(backendDir, 'node_modules/.bin/wrangler');

const env = {
  ...process.env,
  WRANGLER_SEND_METRICS: 'false',
  WRANGLER_LOG_PATH: join(stateDirectory, 'wrangler.log'),
};
const options = { cwd: backendDir, env, stdio: 'inherit' };
process.once('exit', () => rmSync(stateDirectory, { recursive: true, force: true }));

function prepare(args) {
  const result = spawnSync(wranglerBin, [...args, '--local', '--persist-to', stateDirectory], options);
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

prepare(['d1', 'migrations', 'apply', 'DB']);
if (existsSync(seedFile)) {
  prepare(['d1', 'execute', 'DB', '--file', seedFile]);
}

const port = process.env.E2E_PORT || '8789';
const server = spawn(
  wranglerBin,
  ['dev', '--ip', '127.0.0.1', '--port', port, '--persist-to', stateDirectory],
  options,
);
server.once('error', (error) => {
  console.error(error);
  process.exit(1);
});
server.once('exit', (code) => process.exit(code ?? 0));
process.once('SIGTERM', () => server.kill('SIGTERM'));
process.once('SIGINT', () => server.kill('SIGINT'));
