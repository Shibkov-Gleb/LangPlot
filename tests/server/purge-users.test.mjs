import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir, writeFile, readdir, rm, symlink } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import {
  purgeOptions,
  purgePlan,
  purgeSql,
  purgeUsers,
  assertPurgeFinished,
  userTables,
  preservedTables,
} from '../../scripts/server/purge-users.mjs';

await mkdir(path.resolve('.local'), { recursive: true });
const base = await mkdtemp(path.resolve('.local/purge-files-test-'));
const helper = await readFile('deploy/purge-user-files.mjs', 'utf8');
after(async () => {
  if (
    path.dirname(base) !== path.resolve('.local') ||
    !path.basename(base).startsWith('purge-files-test-')
  )
    throw Error('Unsafe test cleanup');
  await rm(base, { recursive: true, force: true, maxRetries: 3 });
});

test('requires a separate exact project confirmation, rejects unknown or ambiguous flags', () => {
  assert.deepEqual(purgeOptions([]), { confirm: null, noBackup: false, dryRun: false });
  assert.equal(purgeOptions(['--confirm', 'langplot-production']).confirm, 'langplot-production');
  assert.equal(purgeOptions(['--no-backup']).confirm, null);
  for (const args of [
    ['--yes'],
    ['--confirm'],
    ['--confirm', '--no-backup'],
    ['--confirm', 'wrong/path'],
    ['--confirm', 'a', '--confirm', 'b'],
    ['--confirm', 'a', '--dry-run'],
    ['--no-backup', '--no-backup'],
  ])
    assert.throws(() => purgeOptions(args));
});

test('every Prisma model has an explicit data retention decision', async () => {
  const source = await readFile('apps/api/prisma/schema.prisma', 'utf8');
  const known = new Set([...userTables, ...preservedTables]);
  for (const match of source.matchAll(/^model\s+(\w+)\s*\{/gm))
    assert(known.has(match[1]), 'Classify the new model before permitting a purge: ' + match[1]);
  assert.equal(known.size, userTables.length + preservedTables.length);
});

test('rejects unknown schemas and produces a transactional, explicit RESTRICT purge', () => {
  const plan = purgePlan({
    counts: { User: 3, Session: 2, ContentVersion: 10, BillingPlan: 1, _prisma_migrations: 9 },
  });
  assert.deepEqual(plan.tables, ['Session', 'User']);
  const statement = purgeSql(plan);
  assert.match(statement, /^BEGIN;/);
  assert.match(
    statement,
    /TRUNCATE TABLE "public"\."Session", "public"\."User" CONTINUE IDENTITY RESTRICT;/,
  );
  assert(!statement.includes('CASCADE'));
  assert(!statement.includes('TRUNCATE TABLE "public"."ContentVersion"'));
  assert.throws(() => purgeSql(plan, 'public;DROP SCHEMA public'));
  assert.throws(() => purgeSql({ ...plan, tables: ['User', 'ContentVersion'] }));
  assert.throws(() => purgePlan({ counts: { User: 1, NewTable: 1 } }), /Неизвестные/);
  assert.throws(() => purgePlan({ counts: { ContentVersion: 10 } }), /User/);
  assert.throws(() => purgePlan({ counts: { User: -1 } }));
});

function fixture(options = purgeOptions([])) {
  const calls = [],
    state = { mode: 'running' };
  const config = {
    root: '/langplot',
    project: 'langplot-production',
    origin: 'https://langplot.example',
    database: 'langplot',
  };
  let cleared = false,
    filesCleared = false;
  const counts = {
    User: 4,
    CrmEvent: 3,
    ProductVisit: 5,
    ContactExport: 1,
    ContentVersion: 9,
    BillingPlan: 1,
    _prisma_migrations: 8,
  };
  const context = {
    config,
    state,
    options,
    log: () => {},
    identity: async () => calls.push('identity'),
    currentTag: async () => 'release-current',
    onBegin: () => calls.push('begin'),
    stage: async (name) => {
      state.operation.stage = name;
    },
    save: async () => {},
    stopWriters: async () => calls.push('stop'),
    start: async (tag) => {
      assert.equal(tag, 'release-current');
      assert(cleared);
      assert(filesCleared);
      calls.push('start');
    },
    openSite: async () => {
      calls.push('open');
      return true;
    },
  };
  const io = {
    volume: async () => ({}),
    container: async (_config, service) => ({
      Mounts: [
        {
          Type: 'volume',
          Name: config.project + (service === 'postgres' ? '_postgres-data' : '_api-data'),
          Destination: service === 'postgres' ? '/var/lib/postgresql/data' : '/app/var',
        },
      ],
    }),
    compose: async (_config, args) => calls.push('compose:' + args.join(' ')),
    databaseInfo: async () => ({
      migrations: [],
      counts: cleared
        ? Object.fromEntries(
            Object.entries(counts).map(([name, count]) => [
              name,
              userTables.includes(name) ? 0 : count,
            ]),
          )
        : counts,
    }),
    localMigrations: async () => ({}),
    sql: async () => {
      calls.push('delete');
      cleared = true;
    },
    backup: async () => {
      calls.push('backup');
      return '/backups/original.tar.gz';
    },
    persistentFiles: async (_config, action) => {
      calls.push('files:' + action);
      if (action === 'clear') filesCleared = true;
      return filesCleared
        ? { files: 0, directories: 0, bytes: 0 }
        : { files: 1, directories: 0, bytes: 15 };
    },
  };
  return { context, io, calls, state };
}
const confirmed = () => purgeOptions(['--confirm', 'langplot-production']);

test('preview never deletes, stops the application, creates backups, or opens maintenance', async () => {
  const { context, io, calls, state } = fixture();
  await purgeUsers(context, io);
  assert.deepEqual(state, { mode: 'running' });
  assert(
    !calls.some((call) =>
      ['begin', 'stop', 'delete', 'backup', 'start', 'open', 'files:clear'].includes(call),
    ),
  );
});

test('wrong project and transfer mode fail before changing services', async () => {
  const one = fixture(purgeOptions(['--confirm', 'other-project']));
  await assert.rejects(purgeUsers(one.context, one.io), /не совпало/);
  assert.deepEqual(one.calls, []);
  const two = fixture(confirmed());
  two.state.mode = 'transfer';
  await assert.rejects(purgeUsers(two.context, two.io), /переноса/);
  assert.deepEqual(two.calls, []);
});

test('a volume mounted from another project is never purged', async () => {
  const f = fixture(confirmed());
  f.io.container = async () => ({
    Mounts: [
      { Type: 'volume', Name: 'other_postgres-data', Destination: '/var/lib/postgresql/data' },
    ],
  });
  await assert.rejects(purgeUsers(f.context, f.io), /Том/);
  assert(!f.calls.includes('delete'));
  assert(!f.calls.includes('stop'));
});

test('backs up only after stopping writers and opens the site only after complete cleanup', async () => {
  const { context, io, calls, state } = fixture(confirmed());
  await purgeUsers(context, io);
  assert(calls.indexOf('stop') < calls.indexOf('backup'));
  assert(calls.indexOf('backup') < calls.indexOf('delete'));
  assert(calls.indexOf('delete') < calls.indexOf('files:clear'));
  assert(calls.indexOf('files:clear') < calls.indexOf('start'));
  assert(calls.indexOf('start') < calls.indexOf('open'));
  assert(calls.includes('compose:rm -f api web'));
  assert.equal(state.userPurge.pending, false);
  assert.equal(state.mode, 'running');
  assert.equal(state.operation.backup, '/backups/original.tar.gz');
});

test('backup failure prevents deletion; interrupted cleanup cannot be bypassed by deploy or resume', async () => {
  const f = fixture(confirmed());
  f.io.backup = async () => {
    throw Error('disk full');
  };
  await assert.rejects(purgeUsers(f.context, f.io), /disk full/);
  assert(!f.calls.includes('delete'));
  assert.equal(f.state.mode, 'maintenance');
  assert.equal(f.state.userPurge.pending, true);
  for (const command of ['deploy', 'resume', 'transfer', 'restore', 'owner'])
    assert.throws(() => assertPurgeFinished(f.state, command));
  for (const command of ['purge-users', 'status', 'logs', 'backup', 'stop'])
    assert.doesNotThrow(() => assertPurgeFinished(f.state, command));
});

test('retry completes a partial purge without overwriting the original recovery copy', async () => {
  const f = fixture(confirmed()),
    files = f.io.persistentFiles;
  f.io.persistentFiles = async (config, action) => {
    if (action === 'clear') throw Error('volume unavailable');
    return files(config, action);
  };
  await assert.rejects(purgeUsers(f.context, f.io), /volume unavailable/);
  assert(f.state.userPurge.databaseClearedAt);
  assert(!f.calls.includes('open'));
  f.io.persistentFiles = files;
  await purgeUsers(f.context, f.io);
  assert.equal(f.calls.filter((call) => call === 'backup').length, 1);
  assert.equal(f.state.userPurge.pending, false);
});

test('skipping the new backup requires an explicit option and still checks the full cleanup', async () => {
  const f = fixture(purgeOptions(['--confirm', 'langplot-production', '--no-backup']));
  await purgeUsers(f.context, f.io);
  assert(!f.calls.includes('backup'));
  assert(f.calls.includes('files:clear'));
  assert.equal(f.state.userPurge.noBackup, true);
});

test('SQL and startup failures keep cleanup pending; reopening failure permits recovery only after verified deletion', async () => {
  for (const phase of ['sql', 'start', 'open']) {
    const f = fixture(confirmed());
    if (phase === 'sql')
      f.io.sql = async () => {
        throw Error('SQL failed');
      };
    if (phase === 'start')
      f.context.start = async () => {
        throw Error('startup failed');
      };
    if (phase === 'open') f.context.openSite = async () => false;
    await assert.rejects(purgeUsers(f.context, f.io));
    assert.equal(f.state.mode, 'maintenance');
    if (phase === 'open') {
      assert.equal(f.state.userPurge.pending, false);
      assert(f.state.userPurge.verifiedAt);
      assert.doesNotThrow(() => assertPurgeFinished(f.state, 'resume'));
    } else {
      assert.equal(f.state.userPurge.pending, true);
      assert.throws(() => assertPurgeFinished(f.state, 'resume'));
      assert(!f.calls.includes('open'));
    }
  }
});

const runFiles = (root, action) =>
  JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', helper, '--', action], {
      env: { ...process.env, LANGPLOT_FILE_ROOT: root },
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    }),
  );

test('file cleanup affects only the mounted root and does not print file contents', async () => {
  const root = path.join(base, 'volume');
  await mkdir(path.join(root, 'nested'), { recursive: true });
  await writeFile(path.join(base, 'outside.txt'), 'preserve');
  await writeFile(path.join(root, 'admin-invite.txt'), 'secret-token');
  await writeFile(path.join(root, 'nested', 'data.txt'), 'personal');
  assert.equal(runFiles(root, 'scan').files, 2);
  assert.equal(runFiles(root, 'clear').files, 2);
  assert.deepEqual(await readdir(root), []);
  assert.equal(await readFile(path.join(base, 'outside.txt'), 'utf8'), 'preserve');
  assert.throws(() => runFiles(path.parse(base).root, 'clear'));
});

test('a symlink cannot turn file cleanup into deletion outside the API volume', async (t) => {
  const root = path.join(base, 'linked-volume'),
    outside = path.join(base, 'linked-outside');
  await mkdir(root);
  await mkdir(outside);
  await writeFile(path.join(outside, 'keep'), 'safe');
  try {
    await symlink(outside, path.join(root, 'link'), 'junction');
  } catch (error) {
    if (error.code === 'EPERM') {
      t.skip('Creating a symlink is unavailable');
      return;
    }
    throw error;
  }
  assert.throws(() => runFiles(root, 'clear'));
  assert.equal(await readFile(path.join(outside, 'keep'), 'utf8'), 'safe');
});
