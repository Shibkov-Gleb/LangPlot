import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:net';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const exec = promisify(execFile);
const source = path.resolve(import.meta.dirname, '../..');
const linux = { skip: process.platform !== 'linux', timeout: 15000 };
async function until(read) {
  for (let i = 0; i < 100; i++) {
    try {
      const result = await read();
      if (result) return result;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw Error('Timed out waiting for fixture');
}
async function fixture(extra = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'langplot-wrapper-'));
  const root = path.join(dir, 'repo with spaces');
  for (const name of ['scripts', 'deploy', 'bin'])
    await mkdir(path.join(root, name), { recursive: true });
  for (const name of ['langplot', 'scripts/server-job.sh', 'deploy/manager.Dockerfile'])
    await writeFile(
      path.join(root, name),
      (await readFile(path.join(source, name), 'utf8')).replaceAll('\r\n', '\n'),
      { mode: 0o700 },
    );
  await writeFile(path.join(root, '.env'), 'POSTGRES_PASSWORD=must-stay-unchanged\n');
  const socket = createServer();
  await new Promise((resolve) => socket.listen(path.join(root, 'docker.sock'), resolve));
  await writeFile(
    path.join(root, 'bin/docker'),
    `#!/bin/bash
set -euo pipefail
echo "$*" >>"$CASE_ROOT/calls"
case "$1" in
  info|compose) exit 0 ;;
  context) echo "unix://$CASE_ROOT/docker.sock" ;;
  build) [[ "\${@: -1}" == - ]]; cat >/dev/null ;;
  run)
    task="\${@: -1}"
    if [[ "$task" == deploy ]]; then
      echo 'fake build started'; touch "$CASE_ROOT/started"
      for ((i=0;i<100;i++)); do
        if [[ -f "$CASE_ROOT/continue" ]]; then echo 'fake build finished'; exit "\${FAKE_DEPLOY_EXIT:-0}"; fi
        sleep .05
      done
      exit 99
    fi
    echo "read-only $task"
    ;;
  *) exit 98 ;;
esac
`,
    { mode: 0o700 },
  );
  await writeFile(
    path.join(root, 'bin/git'),
    `#!/bin/bash
echo "git $*" >>"$CASE_ROOT/calls"
case "$1" in status) exit 0 ;; pull) exit "\${FAKE_PULL_EXIT:-0}" ;; rev-parse) echo test-commit ;; esac
`,
    { mode: 0o700 },
  );
  const env = {
    ...process.env,
    ...extra,
    CASE_ROOT: root,
    PATH: path.join(root, 'bin') + ':' + process.env.PATH,
  };
  delete env.LANGPLOT_LOCK_HELD;
  delete env.DOCKER_HOST;
  const run = (...args) => exec('bash', ['langplot', ...args], { cwd: root, env, timeout: 8000 });
  const job = async () =>
    (await readFile(path.join(root, '.local/server/jobs/latest'), 'utf8')).trim();
  const finished = async () =>
    until(async () =>
      readFile(path.join(root, '.local/server/jobs', (await job()) + '.exit'), 'utf8'),
    );
  return {
    root,
    env,
    run,
    finished,
    async release() {
      await writeFile(path.join(root, 'continue'), '');
    },
    async close() {
      await writeFile(path.join(root, 'continue'), '');
      await new Promise((resolve) => socket.close(resolve));
      const relative = path.relative(os.tmpdir(), dir);
      assert.match(relative, /^langplot-wrapper-[^/\\]+$/);
      await rm(dir, { recursive: true, force: true });
    },
  };
}

test(
  'background update holds the lock through git and deploy, permits status/logs and records its result',
  linux,
  async () => {
    const f = await fixture();
    try {
      assert.match((await f.run('update', '--background')).stdout, /Фоновая операция запущена/);
      await until(() => readFile(path.join(f.root, 'started'), 'utf8').then(() => true));
      await assert.rejects(f.run('deploy', '--background'), /другая серверная операция/);
      assert.match((await f.run('status')).stdout, /read-only status/);
      assert.match((await f.run('logs')).stdout, /read-only logs/);
      await f.release();
      assert.equal((await f.finished()).trim(), '0');
      assert.match((await f.run('progress')).stdout, /fake build finished/);
      const calls = await readFile(path.join(f.root, 'calls'), 'utf8');
      assert.match(calls, /--name langplot-manager-read-\d+/);
      assert.match(calls, /build --quiet -t langplot-manager:local -\n/);
      assert.match(calls, /git pull --ff-only/);
      assert.equal(
        await readFile(path.join(f.root, '.env'), 'utf8'),
        'POSTGRES_PASSWORD=must-stay-unchanged\n',
      );
    } finally {
      await f.close();
    }
  },
);

test('a failed git update is journalled and does not start deployment', linux, async () => {
  const f = await fixture({ FAKE_PULL_EXIT: '7' });
  try {
    await f.run('update', '--background');
    assert.equal((await f.finished()).trim(), '7');
    await assert.rejects(
      f.run('progress'),
      (error) => error.code === 1 && /Код завершения операции: 7/.test(error.stdout),
    );
    assert.doesNotMatch(await readFile(path.join(f.root, 'calls'), 'utf8'), /run /);
  } finally {
    await f.close();
  }
});

test('deployment survives SIGHUP of the launching terminal process group', linux, async () => {
  const f = await fixture();
  let terminal;
  try {
    terminal = spawn('bash', ['-c', 'bash ./langplot deploy --background; sleep 20'], {
      cwd: f.root,
      env: f.env,
      detached: true,
      stdio: 'ignore',
    });
    const exited = new Promise((resolve) => terminal.once('exit', resolve));
    await until(() => readFile(path.join(f.root, 'started'), 'utf8').then(() => true));
    process.kill(-terminal.pid, 'SIGHUP');
    await exited;
    await f.release();
    assert.equal((await f.finished()).trim(), '0');
    assert.match((await f.run('progress')).stdout, /завершена успешно/);
  } finally {
    if (terminal?.exitCode === null && terminal.signalCode === null) terminal.kill();
    await f.close();
  }
});
