// Runs only against the api-data volume, mounted at /data in a short-lived container.
import fs from 'node:fs/promises';
import path from 'node:path';

const action = process.argv[1];
if (!['scan', 'clear'].includes(action)) throw Error('Ожидалось scan или clear.');
const supplied = process.env.LANGPLOT_FILE_ROOT || '/data';
const root = path.resolve(supplied);
if (
  !path.isAbsolute(supplied) ||
  root === path.parse(root).root ||
  (await fs.realpath(root)) !== root
)
  throw Error('Небезопасный корень постоянных файлов.');
const result = { files: 0, directories: 0, bytes: 0 };
async function inspect(dir, depth = 0) {
  if (depth > 32) throw Error('Слишком большая вложенность постоянных файлов.');
  const relative = path.relative(root, dir);
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw Error('Путь вне тома API.');
  for (const name of await fs.readdir(dir)) {
    const target = path.join(dir, name),
      stat = await fs.lstat(target);
    if (stat.isSymbolicLink()) throw Error('В томе найдена ссылка. Очистка файлов отменена.');
    if (stat.isDirectory()) {
      result.directories++;
      await inspect(target, depth + 1);
    } else if (stat.isFile()) {
      result.files++;
      result.bytes += stat.size;
    } else throw Error('В томе найден специальный файл. Очистка отменена.');
  }
}
// Validate the full tree before removing the first file. Never follow symlinks.
await inspect(root);
if (action === 'clear') {
  for (const name of await fs.readdir(root)) {
    const target = path.resolve(root, name);
    if (path.dirname(target) !== root) throw Error('Путь вне тома API.');
    await fs.rm(target, { recursive: true, force: true });
  }
}
process.stdout.write(JSON.stringify(result));
