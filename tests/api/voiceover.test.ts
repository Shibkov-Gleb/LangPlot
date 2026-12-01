import { beforeEach, describe, expect, it, vi } from 'vitest';
const files = vi.hoisted(() => new Map<string, string>());
const stamp = vi.hoisted(() => ({ value: 1 }));
vi.mock('node:fs', () => ({
  existsSync: (p: string) => files.has(p),
  readFileSync: (p: string) => files.get(p),
  statSync: () => ({ mtimeMs: stamp.value }),
}));
import path from 'node:path';
import { sceneSpeech, voiceDirectoryFor, voiceKey, editionSpeechKey, projectRoot } from '../../apps/api/src/voiceover';
beforeEach(() => {
  files.clear();
  stamp.value++;
});
const put = (
  language: string,
  level: string,
  text: string,
  speaker = 'reader',
  folderLanguage = language,
) => {
  const directory = voiceDirectoryFor(language, level)!;
  const filename = 'a'.repeat(24) + '.mp3';
  const clipPath =
    'assets/voices/' +
    (language === 'en' ? 'en-a2' : folderLanguage + '-' + level.toLowerCase() + '-gemini') +
    '/' +
    filename;
  files.set(
    path.join(directory, 'manifest.json'),
    JSON.stringify({
      schemaVersion: 1,
      clips: {
        [voiceKey(speaker, text)]: {
          text,
          speaker,
          voice: language === 'de' ? 'de-de-storyteller-6' : 'es-es-commercial-3',
          direction: 'Clear native speech',
          model: 'gemini-3.8-flash-tts',
          protocol: 'verbatim-native-v2',
          path: clipPath,
          bytes: 6000,
          duration: 2,
        },
      },
    }),
  );
  return '/' + clipPath;
};
describe('Gemini voice projection', () => {
  it('updates directed audio in existing saves without an obsolete bound path taking priority', () => {
    put('de', 'A1', 'Bitte.', 'lena');
    const manifestPath = path.join(voiceDirectoryFor('de', 'A1')!, 'manifest.json');
    const manifest = JSON.parse(files.get(manifestPath)!);
    const key = voiceKey('lena', 'Bitte.', 'warm');
    const directed = {...manifest.clips[voiceKey('lena', 'Bitte.')], path:'assets/voices/de-a1-gemini/'+'b'.repeat(24)+'.mp3',protocol:'directed-interactions-v1',delivery:'warm'};
    manifest.clips[key]=directed;
    files.set(manifestPath,JSON.stringify(manifest));
    const bindingFile=path.join(projectRoot,'content/editorial/de-a1-v4/speech-bindings.json');
    files.set(bindingFile,JSON.stringify([{slug:'de-a1-v4-001',sceneId:'line-1',key}]));
    const actualKey=editionSpeechKey('langplot.de.a1.de-a1-v4-001','line-1');
    expect(actualKey).toBe(key);
    expect(sceneSpeech('de','A1',{layout:'line',speakerId:'lena',text:'Bitte.'},'assets/voices/de-a1-gemini/'+'c'.repeat(24)+'.mp3',true,actualKey)).toBe('/'+directed.path);
    expect(sceneSpeech('de','A1',{layout:'line',speakerId:'mara',text:'Bitte.'},undefined,true,actualKey)).toBeUndefined();
    expect(editionSpeechKey('langplot.es.a1.de-a1-v4-001','line-1')).toBeUndefined();
    stamp.value++;
    files.set(bindingFile,JSON.stringify([{slug:'de-a1-v4-001',sceneId:'line-1',key:voiceKey('lena','Bitte.')} ]));
    expect(editionSpeechKey('langplot.de.a1.de-a1-v4-001','line-1')).toBe(voiceKey('lena','Bitte.'));
  });
  it('voices explicitly bound written evidence and keeps other reading scenes silent',()=>{
    const expected=put('es','A1','El número es tres.');
    const scene={layout:'reading',text:'El número es tres.'};
    expect(sceneSpeech('es','A1',scene)).toBeUndefined();
    expect(sceneSpeech('es','A1',scene,undefined,true,voiceKey('reader',scene.text))).toBe(expected);
  });
  it('keeps unverified native files out of the game while accepting the legacy English manifest', () => {
    for (const [language, level, text, speaker] of [
      ['de', 'A1', 'Hallo.', 'reader'],
      ['en', 'A2', 'Here.', 'voice'],
    ]) {
      const expected = put(language!, level!, text!, speaker!);
      const manifestPath = path.join(voiceDirectoryFor(language!, level!)!, 'manifest.json');
      const manifest = JSON.parse(files.get(manifestPath)!);
      const clip = manifest.clips[voiceKey(speaker!, text!)];
      delete clip.protocol;
      if (language === 'en') clip.model = 'gemini-3.1-flash-tts-preview';
      files.set(manifestPath, JSON.stringify(manifest));
      expect(
        sceneSpeech(language!, level!, { layout: 'line', text: text!, speakerId: speaker! }),
      ).toBe(language === 'en' ? expected : undefined);
    }
  });
  it.each(['de', 'es'])(
    'projects exact %s text at all levels, including educational narration',
    (language) => {
      for (const level of ['A1', 'A2', 'B1']) {
        const source = language === 'de' ? 'Guten Abend.' : 'Buenas tardes.';
        const expected = put(language, level, source);
        expect(sceneSpeech(language, level, { layout: 'line', text: source })).toBe(expected);
        expect(
          sceneSpeech(language, level, { layout: 'line', text: source + ' Changed.' }),
        ).toBeUndefined();
        expect(sceneSpeech(language, level, { layout: 'task', text: source })).toBeUndefined();
        expect(
          sceneSpeech(language, level, { layout: 'line', text: source, speakerId: 'other-person' }),
        ).toBeUndefined();
      }
    },
  );
  it('preserves existing English clips and refreshes the cache when a manifest changes', () => {
    const expected = put('en', 'A2', 'Here.', 'voice');
    expect(sceneSpeech('en', 'A2', { layout: 'line', text: 'Here.', speakerId: 'voice' })).toBe(
      expected,
    );
    stamp.value++;
    put('en', 'A2', 'There.', 'voice');
    expect(
      sceneSpeech('en', 'A2', { layout: 'line', text: 'Here.', speakerId: 'voice' }),
    ).toBeUndefined();
    expect(sceneSpeech('en', 'A2', { layout: 'line', text: 'There.', speakerId: 'voice' })).toBe(
      expected,
    );
    expect(
      sceneSpeech('en', 'A1', { layout: 'line', text: 'There.', speakerId: 'voice' }),
    ).toBeUndefined();
  });
  it('never projects another language folder even if its source key matches', () => {
    put('de', 'A1', 'Hallo.', 'reader', 'es');
    expect(sceneSpeech('de', 'A1', { layout: 'line', text: 'Hallo.' })).toBeUndefined();
    expect(voiceDirectoryFor('es', 'C2')).toBeUndefined();
    expect(sceneSpeech('es', 'A1', { layout: 'line', text: 'Hallo.' })).toBeUndefined();
  });
});
