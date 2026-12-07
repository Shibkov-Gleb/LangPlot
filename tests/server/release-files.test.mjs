import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, stat, rm, symlink, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  prepareReleaseFiles,
  releaseMounts,
  releasePath,
} from '../../scripts/server/release-files.mjs';
import { processCommand } from '../../scripts/server/runtime.mjs';

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'langplot-release-files-'));
  const config = { root, stateDir: path.join(root, '.local/server/test-project') };
  await mkdir(path.join(root, 'content/lessons'), { recursive: true });
  await mkdir(path.join(root, 'apps/web/public/assets/voices/en-a2'), { recursive: true });
  await writeFile(path.join(root, 'content/lessons/first.json'), '{"version":1}');
  await writeFile(
    path.join(root, 'apps/web/public/assets/voices/en-a2/audio.mp3'),
    'audio-fixture',
  );
  await writeFile(
    path.join(root, 'apps/web/public/assets/voices/en-a2/manifest.json'),
    '{"clips":{}}',
  );
  return {
    config,
    async close() {
      assert.match(path.relative(os.tmpdir(), root), /^langplot-release-files-[^/\\]+$/);
      await rm(root, { force: true, recursive: true });
    },
  };
}
test('release snapshots preserve old content, share unchanged resources, and isolate source edits', async () => {
  const f = await fixture();
  try {
    const first = await prepareReleaseFiles(f.config, 'release-1');
    await writeFile(path.join(f.config.root, 'content/lessons/first.json'), '{"version":2}');
    const second = await prepareReleaseFiles(f.config, 'release-2');
    assert.equal(
      await readFile(path.join(first, 'content/lessons/first.json'), 'utf8'),
      '{"version":1}',
    );
    assert.equal(
      await readFile(path.join(second, 'content/lessons/first.json'), 'utf8'),
      '{"version":2}',
    );
    const asset = 'public/assets/voices/en-a2/audio.mp3';
    assert.equal(
      (await stat(path.join(first, asset))).ino,
      (await stat(path.join(second, asset))).ino,
    );
    await writeFile(
      path.join(f.config.root, 'apps/web/public/assets/voices/en-a2/audio.mp3'),
      'changed-source',
    );
    assert.equal(await readFile(path.join(second, asset), 'utf8'), 'audio-fixture');
    assert.equal(
      releaseMounts(f.config, 'release-1').LANGPLOT_CONTENT_DIR,
      path.join(first, 'content'),
    );
    assert.equal(
      releaseMounts(f.config, 'release-2').LANGPLOT_PUBLIC_DIR,
      path.join(second, 'public'),
    );
    assert.equal(
      releaseMounts(f.config, 'legacy').LANGPLOT_CONTENT_DIR,
      path.join(f.config.root, 'content'),
    );
  } finally {
    await f.close();
  }
});
test('snapshots exclude secrets and do not resurrect deleted files', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.config.root, 'content/.env'), 'private');
    await prepareReleaseFiles(f.config, 'release-1');
    await rm(path.join(f.config.root, 'content/lessons/first.json'));
    const second = await prepareReleaseFiles(f.config, 'release-2');
    assert.deepEqual(await readdir(path.join(second, 'content/lessons')), []);
    assert.deepEqual(await readdir(path.join(second, 'content')), ['lessons']);
    assert.throws(() => releasePath(f.config, '../outside'), /Некорректный/);
  } finally {
    await f.close();
  }
});
test('Docker child processes receive the selected release paths and explicit Git provenance mode', async () => {
  const f = await fixture();
  try {
    const dir = await prepareReleaseFiles(f.config, 'release-1');
    const config = { ...f.config, raw: { APP_TAG: 'release-1' } };
    const result = await processCommand(
      process.execPath,
      [
        '-e',
        'console.log(JSON.stringify({public:process.env.LANGPLOT_PUBLIC_DIR,content:process.env.LANGPLOT_CONTENT_DIR,git:process.env.BUILDX_GIT_INFO}))',
      ],
      config,
      { capture: true, quiet: true },
    );
    assert.deepEqual(JSON.parse(result.stdout), {
      public: path.join(dir, 'public'),
      content: path.join(dir, 'content'),
      git: '0',
    });
  } finally {
    await f.close();
  }
});
test(
  'resources remain readable by the container user under a private launcher umask',
  { skip: process.platform === 'win32' },
  async () => {
    const f = await fixture();
    const mask = process.umask(0o077);
    try {
      const dir = await prepareReleaseFiles(f.config, 'release-private');
      assert.equal((await stat(path.join(dir, 'public/assets/voices/en-a2'))).mode & 0o777, 0o755);
      assert.equal(
        (await stat(path.join(dir, 'public/assets/voices/en-a2/audio.mp3'))).mode & 0o777,
        0o444,
      );
    } finally {
      process.umask(mask);
      await f.close();
    }
  },
);
test(
  'symlink failure cleans only its incomplete snapshot and retains the previous ready release',
  { skip: process.platform === 'win32' },
  async () => {
    const f = await fixture();
    try {
      await prepareReleaseFiles(f.config, 'release-1');
      await symlink('/etc', path.join(f.config.root, 'content/escape'));
      await assert.rejects(prepareReleaseFiles(f.config, 'release-2'), /Ссылки/);
      const dir = path.join(f.config.stateDir, 'release-files');
      assert.deepEqual((await readdir(dir)).sort(), ['latest', 'release-1']);
      assert.equal((await readFile(path.join(dir, 'latest'), 'utf8')).trim(), 'release-1');
    } finally {
      await f.close();
    }
  },
);
