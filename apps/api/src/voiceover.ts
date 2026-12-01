import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export const projectRoot = fileURLToPath(new URL('../../../', import.meta.url));
export const voiceDirectory = path.join(projectRoot, 'apps/web/public/assets/voices/en-a2');
export const voiceManifestPath = path.join(voiceDirectory, 'manifest.json');
export function voiceDirectoryFor(language: string, level: string,modern=false) {
  if (language === 'en' && level === 'A2'&&!modern) return voiceDirectory;
  if (!['en','de', 'es'].includes(language) || !['A1', 'A2', 'B1'].includes(level)) return undefined;
  return path.join(
    projectRoot,
    'apps/web/public/assets/voices',
    language + '-' + level.toLowerCase() + '-gemini',
  );
}
export const VoiceClip = z.object({
  text: z.string().min(1),
  speaker: z.string().regex(/^[a-z][a-z0-9-]*$/),
  voice: z.string(),
  direction: z.string(),
  model: z.string(),
  language: z.string().optional(),
  protocol: z.enum(['verbatim-native-v2', 'directed-interactions-v1']).optional(),
  pronunciationDirection: z.string().optional(),
  delivery: z.string().optional(),
  path: z
    .string()
    .regex(/^assets\/voices\/(?:en-a2|(?:en|de|es)-(?:a1|a2|b1)-gemini)\/[a-f0-9]{24}\.mp3$/),
  bytes: z.number().int().positive(),
  duration: z.number().positive(),
});
export const VoiceManifest = z.object({
  schemaVersion: z.literal(1),
  clips: z.record(z.string(), VoiceClip),
});
export type VoiceManifest = z.infer<typeof VoiceManifest>;
export const voiceKey = (speaker: string, text: string, delivery = 'neutral') =>
  createHash('sha256')
    .update(speaker + '\0' + text + (delivery === 'neutral' ? '' : '\0' + delivery))
    .digest('hex')
    .slice(0, 24);
const loaded = new Map<string, { value: VoiceManifest; changedAt: number }>();
const bindingCache = new Map<string, { changedAt: number; keys: Map<string, string> }>();
// Audio is a sidecar to an immutable lesson version: new recordings must also
// become available to an existing play, without rewriting content or saves.
export function editionSpeechKey(packageId: string, sceneId: string) {
  const match = /^langplot\.(en|de|es)\.(a1|a2|b1)\.((?:en|de|es)-(?:a1|a2|b1)-v\d+)-/.exec(packageId);
  if (!match || !match[3]!.startsWith(match[1] + '-' + match[2] + '-')) return undefined;
  const file = path.join(projectRoot, 'content/editorial', match[3]!, 'speech-bindings.json');
  if (!existsSync(file)) return undefined;
  const changedAt = statSync(file).mtimeMs;
  let cached = bindingCache.get(file);
  if (!cached || cached.changedAt !== changedAt) {
    const rows = z.array(z.object({ slug: z.string(), sceneId: z.string(), key: z.string().regex(/^[a-f0-9]{24}$/) }))
      .parse(JSON.parse(readFileSync(file, 'utf8')));
    cached = {changedAt, keys: new Map(rows.map(row => [row.slug + '\0' + row.sceneId, row.key]))};
    bindingCache.set(file, cached);
  }
  const slug = packageId.slice(('langplot.' + match[1] + '.' + match[2] + '.').length);
  return cached.keys.get(slug + '\0' + sceneId);
}
export function sceneSpeech(
  language: string,
  level: string,
  scene?: { layout?: string; speakerId?: string; text: string },
  boundPath?: string,
  modern=false,
  bindingKey?: string,
) {
  const directory = voiceDirectoryFor(language, level,modern||!!boundPath?.startsWith('assets/voices/en-'+level.toLowerCase()+'-gemini/'));
  if (!directory || !scene || (scene.layout !== 'line' && !(scene.layout === 'reading' && bindingKey))) return undefined;
  const manifestPath = path.join(directory, 'manifest.json');
  if (!existsSync(manifestPath)) return undefined;
  const changedAt = statSync(manifestPath).mtimeMs;
  let cached = loaded.get(manifestPath);
  if (!cached || changedAt !== cached.changedAt) {
    cached = {
      value: VoiceManifest.parse(JSON.parse(readFileSync(manifestPath, 'utf8'))),
      changedAt,
    };
    loaded.set(manifestPath, cached);
  }
  const speaker = scene.speakerId ?? 'reader';
  const expectedPrefix = 'assets/voices/' + path.basename(directory) + '/';
  const clip = bindingKey ? cached.value.clips[bindingKey]
    : (boundPath?.startsWith(expectedPrefix)
      ? Object.values(cached.value.clips).find(c => c.path === boundPath)
      : undefined) ?? cached.value.clips[voiceKey(speaker, scene.text)];
  return clip &&
    (!['de', 'es'].includes(language) || Boolean(clip.protocol)) &&
    clip.text === scene.text &&
    clip.speaker === speaker &&
    clip.path.startsWith(expectedPrefix)
    ? '/' + clip.path
    : undefined;
}
