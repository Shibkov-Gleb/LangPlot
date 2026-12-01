import { createHash } from 'node:crypto';
import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  unlinkSync,
  openSync,
  closeSync,
} from 'node:fs';
import path from 'node:path';
import { execFile as execFileCallback } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { PlayablePackage } from '@langplot/shared';
import { GeminiSpeechProvider, SpeechError } from '@langplot/agents';
import { generateSpeechBatch, speechBatchState } from './tts-batch.js';
import { replaceAudioFile } from './tts-files.js';
import { projectRoot, voiceDirectoryFor, voiceKey, VoiceManifest } from './voiceover.js';
import {courseEditions} from './course-editions.js';

const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith('--' + name + '='))?.split('=')[1];
const selected = option('lesson');
const selectedSlugs = selected?.split(',');
const course = option('course') ?? 'en-a2';
const edition = option('edition');
const editionEntry=edition?courseEditions.find(e=>e.id===edition&&e.language+'-'+e.level.toLowerCase()===course):undefined;
if(edition&&!editionEntry)throw Error('Unknown speech edition');
if (!/^(?:en|de|es)-(?:a1|a2|b1)$/.test(course)) throw Error('Unknown speech course');
const [language, courseLevel] = course.split('-');
const level = courseLevel!.toUpperCase();
const voiceDirectory = voiceDirectoryFor(language!, level,!!edition)!;
const voiceManifestPath = path.join(voiceDirectory, 'manifest.json');
const dryRun = args.includes('--dry-run');
const concurrency = z.coerce
  .number()
  .int()
  .min(1)
  .max(8)
  .parse(option('concurrency') ?? 3);
const maxWaitMs=z.coerce.number().int().min(0).parse(option('max-wait-ms')??60000);
const resumeBatch=option('resume-batch');
const batchSize=z.coerce.number().int().min(1).max(500).parse(option('batch-size')??500);
const directionFile=edition?path.join(projectRoot,'content/editorial/'+editionEntry!.prefix+'/speech-directions.json'):undefined;
const directionOverrides: Record<string,string>=directionFile&&existsSync(directionFile)?JSON.parse(readFileSync(directionFile,'utf8')):{};
const limit = z.coerce.number().int().positive().optional().parse(option('limit'));
const profiles = z
  .object({
    model: z.string(),
    language: z.string(),
    voices: z.record(
      z.string(),
      z.object({ voice: z.string(), direction: z.string(), language: z.string().optional() }),
    ),
  })
  .parse(
    JSON.parse(
      readFileSync(path.join(projectRoot, 'content/courses/' + (editionEntry?.prefix??course) + '-voices.json'), 'utf8'),
    ),
  );
const model = process.env.GEMINI_TTS_MODEL || profiles.model;
const catalog = edition
  ? [JSON.parse(readFileSync(path.join(projectRoot, 'content/courses/'+editionEntry!.prefix+'-catalog.json'), 'utf8'))]
  : JSON.parse(readFileSync(path.join(projectRoot, 'content/courses/catalog.json'), 'utf8'));
const bindings: {slug: string; sceneId: string; emotion: string}[] = edition
  ? JSON.parse(readFileSync(path.join(projectRoot, 'content/editorial/'+editionEntry!.prefix+'/speech-bindings.json'), 'utf8'))
  : [];
const slugs: string[] = catalog
  .filter((c: { language: string; level: string }) => c.language === language && c.level === level)
  .flatMap((c: { sections: { lessons: { slug: string; routes?: { slug: string }[] }[] }[] }) =>
    c.sections.flatMap((s) => s.lessons.flatMap((l) => (l.routes ?? [l]).map((r) => r.slug))),
  );
if (selectedSlugs?.some(slug=>!slugs.includes(slug))) throw Error('Unknown lesson slug');
const lines = [
  ...new Map(
    slugs
      .filter((slug) => !selectedSlugs || selectedSlugs.includes(slug))
      .flatMap((slug) => {
        const content = PlayablePackage.parse(
          JSON.parse(
            readFileSync(path.join(projectRoot, 'content/lessons', slug + '.json'), 'utf8'),
          ),
        );
        return content.scenes
          .filter((s) => (s.layout === 'line' && (course !== 'en-a2' || s.speakerId)) ||
            (s.layout === 'reading' && bindings.some(b => b.slug === slug && b.sceneId === s.id)))
          .map((s) => {
            const speaker = s.layout === 'reading' ? 'reader' : s.speakerId ?? 'reader';
            const profile = profiles.voices[speaker];
            if (!profile) throw Error('Missing voice for ' + speaker);
            const delivery = bindings.find(b => b.slug === slug && b.sceneId === s.id)?.emotion ?? 'neutral';
            const directed = delivery !== 'neutral';
            const direction = profile.direction + (directionOverrides[voiceKey(speaker,s.text,delivery)]??'') + (directed
              ? delivery === 'warm' ? ' In this scene speak with quiet warm reassurance and a small sincere smile.' : ' In this scene speak with restrained concern, a short thoughtful pause, never melodramatic.'
              : '');
            return [
              voiceKey(speaker, s.text, delivery),
              {
                key: voiceKey(speaker, s.text, delivery),
                text: s.text,
                speaker,
                ...profile,
                direction,
                ...(edition ? { delivery } : {}),
              },
            ] as const;
          });
      }),
  ).values(),
];
mkdirSync(voiceDirectory, { recursive: true });
const manifest = existsSync(voiceManifestPath)
  ? VoiceManifest.parse(JSON.parse(readFileSync(voiceManifestPath, 'utf8')))
  : ({ schemaVersion: 1 as const, clips: {} } as VoiceManifest);
function ready(line: (typeof lines)[number]) {
  const clip = manifest.clips[line.key];
  return (
    clip &&
    clip.text === line.text &&
    clip.model === model &&
    clip.voice === line.voice &&
    clip.direction === line.direction &&
    (!model.startsWith('gemini-3.8-') || Boolean(clip.protocol)) &&
    (!((args.includes('--require-directed') && line.delivery !== 'neutral') || directionOverrides[line.key]) || clip.protocol === 'directed-interactions-v1') &&
    clip.language === line.language &&
    existsSync(path.join(projectRoot, 'apps/web/public', clip.path))
  );
}
const missing = lines.filter((line) => !ready(line));
function writeQueue(){
  if(!edition||!args.includes('--write-queue'))return;
  const pending=lines.filter(line=>!ready(line));
  writeFileSync(path.join(projectRoot,'content/editorial/'+editionEntry!.prefix+'/pending-speech.json'),JSON.stringify({checkedAt:new Date().toISOString(),model,language:profiles.language,expected:lines.length,ready:lines.length-pending.length,pending:pending.map(l=>({key:l.key,speaker:l.speaker,text:l.text,voice:l.voice,delivery:l.delivery,kind:l.delivery!=='neutral'||directionOverrides[l.key]?'directed':'native'}))},null,2)+'\n');
}
writeQueue();
console.log(
  JSON.stringify({
    course,
    batchState: dryRun ? speechBatchState(lines, model).statePath : undefined,
    lines: lines.length,
    ready: lines.length - missing.length,
    pending: missing.length,
    characters: missing.reduce((sum, l) => sum + l.text.length, 0),
    model,
  }),
);
if (dryRun || !missing.length) process.exit(0);
const key = process.env.GEMINI_API_KEY || process.env.GEMINI_API || process.env.GOOGLE_API_KEY;
if (!key) throw Error('Set GEMINI_API_KEY or GEMINI_API in .env');
const ffmpeg =
  process.env.FFMPEG_PATH ||
  path.join(projectRoot, '.local/audio-tools/node_modules/ffmpeg-static/ffmpeg.exe');
if (!existsSync(ffmpeg))
  throw Error('Install ffmpeg-static in .local/audio-tools or set FFMPEG_PATH');
const lockPath = path.join(voiceDirectory, '.generation-lock');
const lock = openSync(lockPath, 'wx');
writeFileSync(lock,JSON.stringify({pid:process.pid,startedAt:new Date().toISOString(),course,edition}));
const provider = new GeminiSpeechProvider(key, model);
const controller = new AbortController();
process.once('SIGINT', () => controller.abort());
const batchPath = speechBatchState(lines, model).statePath;
const queuedKeys = new Set<string>(
  args.includes('--hybrid') && existsSync(batchPath)
    ? JSON.parse(readFileSync(batchPath, 'utf8'))
        .jobs.filter((j: { processed: boolean }) => !j.processed)
        .flatMap((j: { keys: string[] }) => j.keys)
    : [],
);
const queue = args.includes('--harvest-only')?[]:missing.filter((line) => !queuedKeys.has(line.key)).slice(0, limit ?? missing.length);
const needsDirection = (line:(typeof lines)[number]) => line.delivery !== 'neutral' || Boolean(directionOverrides[line.key]);
const directed = edition && args.includes('--batch') && !args.includes('--verbatim-takes') ? queue.filter(needsDirection) : [];
const batchQueue = edition && args.includes('--batch') && !args.includes('--verbatim-takes') ? queue.filter(l => !needsDirection(l)) : queue;
const directQueue = edition && args.includes('--batch') ? directed : queue;
let cursor = 0,
  completed = 0,
  failure: string | undefined;
const blocked: {key:string;speaker:string;text:string;voice:string;direction:string;model:string;code:string}[]=[];
let saving = Promise.resolve();
function saveManifest() {
  saving = saving.then(async () => {
    writeFileSync(voiceManifestPath + '.tmp', JSON.stringify(manifest, null, 2) + '\n');
    await replaceAudioFile(voiceManifestPath + '.tmp', voiceManifestPath);
  });
  return saving;
}
const execFile = promisify(execFileCallback);
async function saveClip(
  line: (typeof lines)[number],
  waveBytes: Uint8Array,
  delivery?: { tempo: number },
) {
  if (ready(line)) return;
  const wav = path.join(voiceDirectory, line.key + '.wav.tmp');
  writeFileSync(wav, waveBytes);
  const filename =
    createHash('sha256')
      .update(
        line.key +
          model +
          line.voice +
          line.direction +
          (line.language ?? '') +
          (delivery?.tempo ?? 1) +
          (model.startsWith('gemini-3.8-')
            ? delivery
              ? 'verbatim-native-v2'
              : 'directed-interactions-v1'
            : ''),
      )
      .digest('hex')
      .slice(0, 24) + '.mp3';
  const destination = path.join(voiceDirectory, filename);
  try {
    await execFile(
      ffmpeg,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        wav,
        '-af',
        'loudnorm=I=-18:TP=-2:LRA=7' +
          (delivery?.tempo && delivery.tempo !== 1 ? ',atempo=' + delivery.tempo : ''),
        '-ar',
        '24000',
        '-ac',
        '1',
        '-codec:a',
        'libmp3lame',
        '-b:a',
        '64k',
        '-f',
        'mp3',
        destination + '.tmp',
      ],
      { windowsHide: true },
    );
    const bytes = readFileSync(destination + '.tmp').length;
    if (bytes < 400) throw Error('Empty encoded audio');
    await replaceAudioFile(destination + '.tmp', destination);
    const pcmBytes = new DataView(waveBytes.buffer, waveBytes.byteOffset).getUint32(40, true);
    const sampleRate = new DataView(waveBytes.buffer, waveBytes.byteOffset).getUint32(24, true);
    manifest.clips[line.key] = {
      ...line,
      model,
      ...(model.startsWith('gemini-3.8-')
        ? {
            protocol: delivery
              ? ('verbatim-native-v2' as const)
              : ('directed-interactions-v1' as const),
          }
        : {}),
      path: 'assets/voices/' + path.basename(voiceDirectory) + '/' + filename,
      bytes,
      duration: pcmBytes / (2 * sampleRate * (delivery?.tempo ?? 1)),
    };
    await saveManifest();
    console.log(
      'Generated ' + ++completed + '/' + queue.length + ' ' + line.speaker + ' ' + line.key,
    );
  } finally {
    unlinkSync(wav);
  }
}
async function worker() {
  while (!failure && !controller.signal.aborted && cursor < directQueue.length) {
    const line = directQueue[cursor++]!;
    if (ready(line)) continue;
    try {
      let audio: Awaited<ReturnType<typeof provider.synthesize>> | undefined;
      for (let attempt = 0; !audio; attempt++) {
        try {
          audio = await provider.synthesize(
            { ...line, language: line.language ?? profiles.language },
            controller.signal,
          );
        } catch (e) {
          const networkFailure =
            e instanceof TypeError || (e instanceof Error && e.name === 'TimeoutError');
          if (
            (!networkFailure &&
              (!(e instanceof SpeechError) ||
                !['TTS_QUOTA', 'TTS_UNAVAILABLE', 'TTS_INVALID_AUDIO'].includes(e.code))) ||
            attempt >= 12
          )
            throw e;
          const wait =
            e instanceof SpeechError && e.code === 'TTS_QUOTA'
              ? Math.max(10000, e.retryAfterMs)
              : 2000 * (attempt + 1);
          if(wait>maxWaitMs){
            console.error('Deferred '+(e instanceof SpeechError?e.code:'TTS_NETWORK')+'; retry after '+Math.ceil(wait/1000)+'s');
            writeFileSync(path.join(voiceDirectory,'deferred.json'),JSON.stringify({date:new Date().toISOString(),retryAt:new Date(Date.now()+wait).toISOString(),code:e instanceof SpeechError?e.code:'TTS_NETWORK',keys:lines.filter(l=>!ready(l)).map(l=>l.key)},null,2)+'\n');
            throw e;
          }
          if (e instanceof SpeechError && e.quota?.length)
            console.log('Speech quota ' + JSON.stringify(e.quota));
          console.log(
            'Retry ' +
              (e instanceof SpeechError ? e.code : 'TTS_NETWORK') +
              ' in ' +
              Math.ceil(wait / 1000) +
              's',
          );
          await delay(wait, undefined, { signal: controller.signal });
        }
      }
      await saveClip(line, audio.bytes);
    } catch (e) {
      if(e instanceof SpeechError&&e.code==='TTS_CONTENT_BLOCKED') {
        blocked.push({key:line.key,speaker:line.speaker,text:line.text,voice:line.voice,direction:line.direction,model,code:e.code});
        const blockedPath=path.join(projectRoot,'.local/tts','content-blocked-'+(editionEntry?.prefix??course)+'.json');
        mkdirSync(path.dirname(blockedPath),{recursive:true});
        writeFileSync(blockedPath,JSON.stringify({date:new Date().toISOString(),course,edition,lines:blocked},null,2)+'\n');
        console.error('Content blocked '+line.key+'; not retried. Continuing other recordings.');
        continue;
      }
      failure =
        e instanceof SpeechError
          ? e.code
          : controller.signal.aborted
            ? 'CANCELLED'
            : 'TTS_GENERATION_FAILED';
      console.error(
        'Stopped: ' +
          failure +
          '. ' +
          (e instanceof Error ? e.message.replaceAll(key!, '[redacted]') : '') +
          '. Completed files are saved. Re-run the same command to resume.',
      );
    }
  }
}
// Undici and AbortSignal timeout handles can be unref'ed while a large batch
// response is pending. Keep this explicit CLI job alive until its finally block.
const keepAlive=setInterval(()=>{},30000);
try {
  if (args.includes('--batch')) {
    await Promise.all([generateSpeechBatch(
      lines,
      batchQueue,
      model,
      key,
      profiles.language,
      saveClip,
      controller.signal,
      resumeBatch,
      batchSize,
    ), ...(edition ? Array.from({ length: concurrency }, worker) : [])]);
  }
  await Promise.all([
    ...(args.includes('--hybrid')
      ? [generateSpeechBatch(lines, [], model, key, profiles.language, saveClip, controller.signal,resumeBatch,batchSize)]
      : []),
    ...Array.from({ length: concurrency }, worker),
  ]);
} catch(error){
  controller.abort();
  const code=error instanceof Error?error.message:'TTS_GENERATION_FAILED';
  writeFileSync(path.join(voiceDirectory,'blocked.json'),JSON.stringify({date:new Date().toISOString(),code,retainedBatchState:resumeBatch??speechBatchState(lines,model).fingerprint,keys:lines.filter(l=>!ready(l)).map(l=>l.key)},null,2)+'\n');
  throw error;
} finally {
  clearInterval(keepAlive);
  closeSync(lock);
  unlinkSync(lockPath);
}
console.log(
  JSON.stringify({
    generated: completed,
    remaining: lines.filter((l) => !ready(l)).length,
    failure,
    blocked:blocked.length,
  }),
);
writeQueue();
if (failure || blocked.length || controller.signal.aborted) process.exitCode = 1;
