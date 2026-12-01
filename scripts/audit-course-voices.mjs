import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  VoiceManifest,
  voiceKey,
  voiceDirectoryFor,
  projectRoot,
} from '../apps/api/src/voiceover.ts';
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const catalog = read(path.join(projectRoot, 'content/courses/catalog.json'));
const decode = process.argv.includes('--decode');
const allowPending = process.argv.includes('--allow-pending');
const publicRoot = path.join(projectRoot, 'apps/web/public');
const assets = new Set(),
  report = [];
const problems = [];
for (const course of catalog.filter((c) => ['de', 'es'].includes(c.language))) {
  const code = course.language + '-' + course.level.toLowerCase();
  const profiles = read(path.join(projectRoot, 'content/courses/' + code + '-voices.json'));
  const directory = voiceDirectoryFor(course.language, course.level);
  const manifestPath = path.join(directory, 'manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? VoiceManifest.parse(read(manifestPath))
    : { clips: {} };
  const expected = new Map();
  const slugs = course.sections.flatMap((s) =>
    s.lessons.flatMap((l) => (l.routes ?? [l]).map((r) => r.slug)),
  );
  for (const slug of slugs) {
    const p = read(path.join(projectRoot, 'content/lessons/' + slug + '.json'));
    for (const scene of p.scenes.filter((s) => s.layout === 'line')) {
      const speaker = scene.speakerId ?? 'reader';
      expected.set(voiceKey(speaker, scene.text), {
        text: scene.text,
        speaker,
        slug,
        scene: scene.id,
      });
    }
  }
  let ready = 0,
    seconds = 0,
    bytes = 0;
  const pending = [];
  for (const [key, line] of expected) {
    const clip = manifest.clips[key];
    const voice = profiles.voices[line.speaker];
    if (!voice) problems.push(code + ' missing profile ' + line.speaker);
    if (
      !clip ||
      !clip.protocol ||
      clip.model !== profiles.model ||
      clip.voice !== voice?.voice ||
      clip.direction !== voice?.direction
    ) {
      pending.push(line.slug + ':' + line.scene);
      continue;
    }
    const target = path.join(publicRoot, clip.path);
    if (clip.text !== line.text || clip.speaker !== line.speaker)
      problems.push(code + ' source mismatch ' + key);
    if (!clip.path.startsWith('assets/voices/' + code + '-gemini/'))
      problems.push(code + ' foreign directory ' + key);
    if (!fs.existsSync(target)) {
      problems.push(code + ' missing audio ' + key);
      continue;
    }
    const size = fs.statSync(target).size;
    if (size !== clip.bytes || size < 500) problems.push(code + ' invalid size ' + key);
    const words = line.text.split(/\s+/).length;
    if (
      !Number.isFinite(clip.duration) ||
      clip.duration < 0.08 ||
      clip.duration > Math.max(10, words * 3 + 5)
    )
      problems.push(code + ' suspicious duration ' + key + ' ' + clip.duration);
    assets.add(target);
    ready++;
    seconds += clip.duration;
    bytes += size;
  }
  report.push({
    course: code,
    expected: expected.size,
    ready,
    pending: pending.length,
    seconds: Math.round(seconds),
    bytes,
    firstPending: pending.slice(0, 3),
  });
}
const decodeCachePath = path.join(projectRoot, '.local/tts-de-es/decode-cache.json');
let decodeCache = {};
if (fs.existsSync(decodeCachePath)) {
  try {
    decodeCache = read(decodeCachePath);
  } catch {
    fs.renameSync(decodeCachePath, decodeCachePath + '.invalid-' + Date.now());
  }
}
const unchanged = (target) => {
  const stat = fs.statSync(target),
    cached = decodeCache[target];
  return cached?.bytes === stat.size && cached?.mtime === stat.mtimeMs;
};
if (decode) {
  const ffmpeg =
    process.env.FFMPEG_PATH ||
    path.join(projectRoot, '.local/audio-tools/node_modules/ffmpeg-static/ffmpeg.exe');
  const queue = [...assets].filter((target) => !unchanged(target));
  console.log(
    'Decoding',
    queue.length,
    'new files;',
    assets.size - queue.length,
    'already verified',
  );
  const groups = [];
  for (let i = 0; i < queue.length; i += 128) groups.push(queue.slice(i, i + 128));
  let cursor = 0,
    done = 0;
  const run = promisify(execFile);
  const mark = (target) => {
    const stat = fs.statSync(target);
    decodeCache[target] = { bytes: stat.size, mtime: stat.mtimeMs };
  };
  const save = () => {
    fs.writeFileSync(decodeCachePath + '.tmp', JSON.stringify(decodeCache));
    fs.renameSync(decodeCachePath + '.tmp', decodeCachePath);
  };
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (cursor < groups.length) {
        const group = groups[cursor++];
        const list = path.join(
          projectRoot,
          '.local/tts-de-es',
          'decode-' + process.pid + '-' + cursor + '.ffconcat',
        );
        fs.writeFileSync(
          list,
          'ffconcat version 1.0\n' +
            group
              .map(
                (target) => "file '" + target.replaceAll('\\', '/').replaceAll("'", "'\\''") + "'",
              )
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
            { windowsHide: true, maxBuffer: 1024 * 1024 },
          );
          group.forEach(mark);
        } catch {
          // Identify a bad file individually if the batch decoder reports a problem.
          for (const target of group) {
            try {
              await run(
                ffmpeg,
                ['-hide_banner', '-loglevel', 'error', '-xerror', '-i', target, '-f', 'null', '-'],
                { windowsHide: true, maxBuffer: 1024 * 1024 },
              );
              mark(target);
            } catch {
              problems.push('Decode failed ' + target);
            }
          }
        } finally {
          fs.unlinkSync(list);
        }
        done += group.length;
        save();
        console.log('Decoded', done, '/', queue.length);
      }
    }),
  );
  save();
}
const output = {
  date: new Date().toISOString(),
  decoded: decode ? [...assets].filter(unchanged).length : 0,
  courses: report,
  problems,
};
fs.mkdirSync(path.join(projectRoot, '.local/tts-de-es'), { recursive: true });
fs.writeFileSync(
  path.join(projectRoot, '.local/tts-de-es/audit.json'),
  JSON.stringify(output, null, 2) + '\n',
);
for (const row of report) console.log(JSON.stringify(row));
console.log(JSON.stringify({ problems: problems.slice(0, 20), totalProblems: problems.length }));
if (problems.length || (!allowPending && report.some((r) => r.pending))) process.exitCode = 1;
