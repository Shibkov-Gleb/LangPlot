// Optional Windows-only development fallback. Docker Compose remains the default.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (process.platform !== 'win32')
  throw new Error('This optional fallback is for Windows. Use pnpm db:up.');
const native = path.join(
  root,
  '.local/postgres/node_modules/@embedded-postgres/windows-x64/native',
);
if (!existsSync(native))
  throw new Error(
    'First run: npm install --prefix .local/postgres @embedded-postgres/windows-x64@17.7.0-beta.16 --ignore-scripts --no-audit --no-fund',
  );
const data = path.join(root, '.local/pgdata-local');
if (!existsSync(path.join(data, 'PG_VERSION'))) {
  mkdirSync(path.join(root, '.local'), { recursive: true });
  const password = path.join(root, '.local/pg-password');
  writeFileSync(password, 'langplot_local');
  execFileSync(
    path.join(native, 'bin/initdb.exe'),
    [
      '-D',
      data,
      '-U',
      'langplot',
      `--pwfile=${password}`,
      '--auth=scram-sha-256',
      '--encoding=UTF8',
      '--locale=C',
    ],
    { stdio: 'inherit', windowsHide: true },
  );
}
const postgres = spawn(
  path.join(native, 'bin/postgres.exe'),
  ['-D', data, '-h', '127.0.0.1', '-p', '55432'],
  { stdio: 'inherit', windowsHide: true },
);
let stopping = false;
postgres.on('exit', (code) => {
  if (!stopping) process.exit(code ?? 1);
});
function stop() {
  stopping = true;
  try {
    execFileSync(path.join(native, 'bin/pg_ctl.exe'), ['-D', data, '-m', 'fast', 'stop'], {
      stdio: 'inherit',
      windowsHide: true,
    });
  } catch {
    postgres.kill();
  }
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
const setup = spawn(process.execPath, [path.join(root,'scripts/local-postgres-init.mjs')], {stdio:'inherit',windowsHide:true});
await new Promise((resolve,reject)=>{setup.on('error',reject);setup.on('exit',code=>code===0?resolve():reject(Error('Local database setup failed')));});
console.log('LangPlot PostgreSQL ready at 127.0.0.1:55432.');
