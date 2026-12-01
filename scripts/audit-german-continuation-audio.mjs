import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const lower=process.argv.find(a=>a.startsWith('--level='))?.slice(8)??'a2'; if(!['a1','a2','b1'].includes(lower))throw Error('Unknown level');
const edition=process.argv.includes('--v3')?'v3':'v2', auditRoot=edition==='v3'?'.local/german-methodology-2026':'.local/german-rework-2026';
const bindings = read('content/editorial/de-'+lower+'-'+edition+'/speech-bindings.json');
const manifest = read('apps/web/public/assets/voices/de-'+lower+'-gemini/manifest.json');
const profiles = read('content/courses/de-'+lower+'-'+edition+'-voices.json');
const packages = new Map(
  [...new Set(bindings.map((b) => b.slug))].map((s) => [s, read('content/lessons/' + s + '.json')]),
);
const assets = new Set(),
  problems = [];
const protocols = {};
for (const binding of bindings) {
  const clip = manifest.clips[binding.key],
    p = packages.get(binding.slug),
    s = p.scenes.find((s) => s.id === binding.sceneId);
  if (
    !clip ||
    clip.text !== binding.text ||
    clip.speaker !== binding.speaker ||
    clip.model !== profiles.model ||
    clip.voice !== profiles.voices[binding.speaker].voice ||
    clip.language !== 'de-DE'
  ) {
    problems.push('Voice binding ' + binding.slug + '/' + binding.sceneId);
    continue;
  }
  const resource = p.resources.find((r) => r.id === s.voiceId);
  if (resource?.path !== clip.path)
    problems.push('Pinned voice ' + binding.slug + '/' + binding.sceneId);
  assets.add(path.resolve('apps/web/public', clip.path));
  protocols[clip.protocol] = (protocols[clip.protocol] ?? 0) + 1;
}
const images = new Set();
for (const p of packages.values())
  for (const r of p.resources) {
    if (!fs.existsSync('apps/web/public/' + r.path)) problems.push('Missing asset ' + r.path);
    if (r.mediaType === 'image') images.add(r.path);
  }
const ffmpeg = path.resolve('.local/audio-tools/node_modules/ffmpeg-static/ffmpeg.exe'),
  run = promisify(execFile);
let decoded = 0;
if (process.argv.includes('--decode')) {
  const queue = [...assets],
    groups = [];
  for (let i = 0; i < queue.length; i += 96) groups.push(queue.slice(i, i + 96));
  let cursor = 0;
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (cursor < groups.length) {
        const i = cursor++,
          group = groups[i],
          list = path.resolve(auditRoot+'/'+lower+'-decode-' + i + '.ffconcat');
        fs.writeFileSync(
          list,
          'ffconcat version 1.0\n' +
            group
              .map((p) => "file '" + p.replaceAll('\\', '/').replaceAll("'", "'\\''") + "'")
              .join('\n') +
            '\n',
        );
        try {
          await run(
            ffmpeg,
            [
              '-hide_banner',
              '-loglevel',
              'error',
              '-xerror',
              '-f',
              'concat',
              '-safe',
              '0',
              '-i',
              list,
              '-vn',
              '-af',
              'asetpts=N/SR/TB',
              '-f',
              'null',
              '-',
            ],
            { windowsHide: true, maxBuffer: 1048576 },
          );
          decoded += group.length;
        } catch {
          for (const p of group) {
            try {
              await run(
                ffmpeg,
                ['-hide_banner', '-loglevel', 'error', '-xerror', '-i', p, '-f', 'null', '-'],
                { windowsHide: true, maxBuffer: 1048576 },
              );
              decoded++;
            } catch {
              problems.push('Decode ' + p);
            }
          }
        } finally {
          fs.unlinkSync(list);
        }
      }
    }),
  );
}
const report = {
  date: new Date().toISOString(),
  packages: packages.size,
  sceneBindings: bindings.length,
  uniqueClips: assets.size,
  protocols,
  decoded,
  images: images.size,
  problems,
};
fs.writeFileSync(auditRoot+'/'+lower+'-audio-audit.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
assert(!problems.length, 'Audio / resource audit failed');
