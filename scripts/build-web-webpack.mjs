// Official Next.js fallback for Windows hosts where a Turbopack worker cannot start.
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));
// Load environment before spawning; --env-file is not a supported NODE_OPTIONS flag.
const child = spawn(
  process.execPath,
  [path.join(root, 'apps/web/node_modules/next/dist/bin/next'), 'build', '--webpack'],
  { cwd: path.join(root, 'apps/web'), env: process.env, stdio: 'inherit', windowsHide: true },
);
child.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
