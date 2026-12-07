import path from 'node:path';
import { createHash } from 'node:crypto';
import { createReadStream, constants, existsSync } from 'node:fs';
import {
  mkdir,
  readdir,
  readFile,
  copyFile,
  link,
  chmod,
  lstat,
  writeFile,
  rename,
  rm,
} from 'node:fs/promises';

export function releasePath(config, tag) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/.test(tag) || tag === '..')
    throw Error('Некорректный выпуск файлов.');
  return path.join(config.stateDir, 'release-files', tag);
}
export function releaseMounts(config, tag) {
  const dir = tag ? releasePath(config, tag) : null;
  return dir && existsSync(path.join(dir, 'ready.json'))
    ? {
        LANGPLOT_PUBLIC_DIR: path.join(dir, 'public'),
        LANGPLOT_CONTENT_DIR: path.join(dir, 'content'),
      }
    : {
        LANGPLOT_PUBLIC_DIR: path.join(config.root, 'apps/web/public'),
        LANGPLOT_CONTENT_DIR: path.join(config.root, 'content'),
      };
}
async function digest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
// Only application resources are copied here. PostgreSQL and API user uploads
// stay in their existing volumes and are never touched by this operation.
export async function prepareReleaseFiles(config, tag, progress = () => {}) {
  const target = releasePath(config, tag);
  const parent = path.dirname(target);
  const temporary = target + '.tmp';
  await mkdir(parent, { recursive: true, mode: 0o700 });
  let previous,
    entries = new Map();
  try {
    const previousTag = (await readFile(path.join(parent, 'latest'), 'utf8')).trim();
    previous = releasePath(config, previousTag);
    const index = JSON.parse(await readFile(path.join(previous, 'ready.json'), 'utf8'));
    if (index.format === 'langplot-release-files-v1')
      entries = new Map(index.files.map((file) => [file.path, file.sha256]));
  } catch {
    previous = undefined;
  }
  // This directory belongs to this new, unique release, not to an active one.
  await mkdir(temporary, { recursive: false, mode: 0o755 });
  const files = [];
  let reused = 0;
  try {
    async function walk(source, destination, prefix) {
      const directory = await lstat(source);
      if (!directory.isDirectory() || directory.isSymbolicLink())
        throw Error('Каталог ресурсов должен быть обычной директорией: ' + prefix);
      await mkdir(destination, { recursive: true, mode: 0o755 });
      // The launcher uses umask 077; mounted resources must still be readable
      // by the non-root node user inside API/web containers.
      await chmod(destination, 0o755);
      for (const entry of await readdir(source, { withFileTypes: true })) {
        if (
          entry.name.startsWith('.env') ||
          ['.local', '.git', 'node_modules'].includes(entry.name)
        )
          continue;
        const from = path.join(source, entry.name),
          to = path.join(destination, entry.name);
        const key = prefix + '/' + entry.name;
        if (entry.isDirectory()) {
          await walk(from, to, key);
          continue;
        }
        if (!entry.isFile())
          throw Error('Ссылки и специальные файлы в ресурсах не поддерживаются: ' + key);
        const sha256 = await digest(from);
        let linked = false;
        if (previous && entries.get(key) === sha256) {
          try {
            await link(path.join(previous, ...key.split('/')), to);
            linked = true;
            reused++;
          } catch {}
        }
        if (!linked) {
          await copyFile(from, to, constants.COPYFILE_FICLONE);
          // Detect the source changing while this file is copied.
          if ((await digest(to)) !== sha256)
            throw Error('Файл изменился при подготовке выпуска: ' + key);
          await chmod(to, 0o444);
        }
        files.push({ path: key, sha256 });
        if (files.length % 1000 === 0)
          progress(`Ресурсы: ${files.length} файлов, переиспользовано ${reused}`);
      }
    }
    await walk(path.join(config.root, 'content'), path.join(temporary, 'content'), 'content');
    await walk(path.join(config.root, 'apps/web/public'), path.join(temporary, 'public'), 'public');
    await writeFile(
      path.join(temporary, 'ready.json'),
      JSON.stringify({ format: 'langplot-release-files-v1', files }),
      { mode: 0o600 },
    );
    await rename(temporary, target);
    await writeFile(path.join(parent, 'latest.tmp'), tag + '\n', { mode: 0o600 });
    await rename(path.join(parent, 'latest.tmp'), path.join(parent, 'latest'));
    progress(`Ресурсы готовы: ${files.length} файлов, переиспользовано ${reused}`);
    return target;
  } catch (error) {
    // Both paths are validated descendants of this project's private state dir.
    if (path.dirname(temporary) === parent && path.basename(temporary) === tag + '.tmp')
      await rm(temporary, { recursive: true, force: true });
    throw error;
  }
}
