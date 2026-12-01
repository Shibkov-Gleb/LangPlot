import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('../node_modules/.pnpm/sharp@0.35.5_@types+node@22.19.11/node_modules/sharp');
const directory = '.local/course-presentation-20261125';
const rows = JSON.parse(fs.readFileSync(directory + '/generated-sprites.json', 'utf8').replace(/^\uFEFF/, ''));
assert.equal(rows.length, 12);
const backup = directory + '/original-portraits', staging = directory + '/transparent-portraits';
fs.mkdirSync(backup, { recursive: true });
fs.mkdirSync(staging, { recursive: true });
const report = [];
for (const row of rows) {
  assert(row.ready && row.source && /^[a-z0-9-]+$/.test(row.name));
  const base = 'portrait-' + row.name;
  const source = sharp(row.source), metadata = await source.metadata();
  assert(metadata.hasAlpha, 'Opaque source: ' + row.name);
  const { data, info } = await source.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let transparent = 0, highOpacity = 0;
  for (let i = info.channels - 1; i < data.length; i += info.channels) {
    if (data[i] === 0) transparent++;
    if (data[i] >= 240) highOpacity++;
  }
  const pixels = info.width * info.height;
  assert(transparent > pixels * .05 && highOpacity > pixels * .25, 'Invalid cutout: ' + row.name);
  const target = 'apps/web/public/assets/spanish-v2/' + base;
  const original = await sharp(target + '.png').metadata();
  assert.equal(metadata.width, original.width);
  assert.equal(metadata.height, original.height);
  await sharp(row.source).webp({ quality: 90, alphaQuality: 100, effort: 5 }).toFile(staging + '/' + base + '.webp');
  assert((await sharp(staging + '/' + base + '.webp').metadata()).hasAlpha, 'Lost alpha: ' + row.name);
  report.push({ name: row.name, source: row.source, path: target + '.webp', width: info.width, height: info.height, transparentPixels: transparent, highOpacityPixels: highOpacity, bytes: fs.statSync(staging + '/' + base + '.webp').size });
}
for (const row of report) {
  const base = 'portrait-' + row.name, target = 'apps/web/public/assets/spanish-v2/' + base;
  for (const ext of ['png', 'webp']) {
    if (!fs.existsSync(backup + '/' + base + '.' + ext)) fs.copyFileSync(target + '.' + ext, backup + '/' + base + '.' + ext);
  }
  fs.copyFileSync(row.source, target + '.png');
  fs.copyFileSync(staging + '/' + base + '.webp', target + '.webp');
}
fs.writeFileSync(directory + '/sprite-report.json', JSON.stringify(report, null, 2) + '\n');
console.log({ sprites: report.length, alphaPreserved: true, originalBackups: path.resolve(backup), bytes: report.reduce((sum, row) => sum + row.bytes, 0) });
