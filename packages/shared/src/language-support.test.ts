import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LanguageSupport, languageSupportIndex } from './language-support';
import { PlayablePackage } from './content';
import { initialState } from './engine';
import { lessonView } from './lesson-engine';

const root = new URL('../../../content/', import.meta.url);
const supports = Object.fromEntries(
  (['A1', 'A2', 'B1'] as const).map((level) => [
    level,
    LanguageSupport.parse(
      JSON.parse(
        readFileSync(
          new URL('courses/en-' + level.toLowerCase() + '-language-support.json', root),
          'utf8',
        ),
      ),
    ),
  ]),
);
const support = supports.A2!;
const enhance = languageSupportIndex(support);
const packages = readdirSync(new URL('lessons/', root))
  .filter((x) => x.endsWith('.json'))
  // Modern editions own immutable, separately scoped translation banks.
  // Their coverage is checked by their edition/outcome audits.
  .filter((x) => !/^en-(?:a1|a2|b1)-v\d+-/.test(x))
  .map((file) => JSON.parse(readFileSync(new URL('lessons/' + file, root), 'utf8')))
  .filter((content) => content.manifest.language === 'en')
  .map((content) => PlayablePackage.parse(content));

describe('language support for existing story versions', () => {
  it.each(['A1', 'A2', 'B1'])('covers every dialogue line in English %s', (level) => {
    const data = supports[level]!;
    const applySupport = languageSupportIndex(data);
    const remaining = new Set(data.lines.map((line) => line.packageId + ':' + line.sceneId));
    const lessons = packages.filter((content) => content.manifest.level === level);
    expect(lessons.length).toBeGreaterThan(0);
    for (const content of lessons) {
      for (const scene of content.scenes.filter((entry) => entry.layout === 'line')) {
        const key = content.manifest.id + ':' + scene.id;
        const view = lessonView(content, { ...initialState(content), sceneId: scene.id });
        expect(applySupport(content.manifest.id, scene.id, view).translation, key).toBeTruthy();
        remaining.delete(key);
      }
    }
    expect([...remaining]).toEqual([]);
  });
  it('keeps an independent vocabulary example for every English A2 entry', () => {
    for (const content of packages.filter((content) => content.manifest.level === 'A2')) {
      for (const note of content.lesson.notes.filter((x) => x.kind === 'word')) {
        const entry = support.vocabulary.find(
          (x) => x.title === note.title && x.meaning === note.meaning,
        );
        expect(entry, content.manifest.id + ':' + note.title).toBeDefined();
        if (note.example) expect(entry?.example.toLowerCase()).not.toBe(note.example.toLowerCase());
      }
    }
  });
  it('does not translate exercises or apply an out-of-date line translation', () => {
    const content = packages.find((x) => x.manifest.id.endsWith('.last-row'))!;
    const view = lessonView(content, { ...initialState(content), sceneId: 'line-1' });
    expect(
      enhance(content.manifest.id, 'line-1', { ...view, text: 'Changed dialogue.' }).translation,
    ).toBeUndefined();
    expect(
      enhance(content.manifest.id, 'line-1', { ...view, layout: 'task' }).translation,
    ).toBeUndefined();
    expect(enhance('other.story', 'line-1', view).translation).toBeUndefined();
  });
  it('keeps word meanings while removing examples that reveal another exercise answer', () => {
    const content = packages.find((x) => x.manifest.id.endsWith('.blank-field'))!;
    const view = lessonView(content, { ...initialState(content), sceneId: 'word-1' });
    const local = languageSupportIndex({
      ...support,
      vocabulary: [
        {
          title: view.notes[0]!.title,
          meaning: view.notes[0]!.meaning,
          example: 'Please change direction.',
        },
      ],
    });
    const result = local(content.manifest.id, 'word-1', view, ['direction']);
    expect(result.notes[0]?.meaning).toBe(view.notes[0]?.meaning);
    expect(result.notes[0]?.example).toBeUndefined();
    expect(result.text).toBe(view.text);
    expect(view.notes[0]?.example).toBeDefined();
  });
  it('rejects duplicate records rather than silently replacing translations', () => {
    expect(
      LanguageSupport.safeParse({ ...support, lines: [...support.lines, support.lines[0]] })
        .success,
    ).toBe(false);
  });
  it('recognizes a German noun under its article and inflection label without revealing other answers', () => {
    const content = packages.find((x) => x.manifest.id.endsWith('.last-row'))!;
    const view = lessonView(content, { ...initialState(content), sceneId: 'line-1' });
    const note = {
      key: 'de.a1.v16.10',
      kind: 'word' as const,
      title: 'das Gleis, -e',
      meaning: 'путь',
      example: 'Das Gleis ist leer.',
    };
    const local = languageSupportIndex({
      schemaVersion: 1,
      language: 'de',
      level: 'A1',
      lines: [
        {
          packageId: 'german.test',
          sceneId: 'line',
          source: 'Das Gleis ist leer.',
          translation: 'Путь пуст.',
        },
      ],
      vocabulary: [{ title: note.title, meaning: note.meaning, example: note.example }],
    });
    const projected = { ...view, text: 'Das Gleis ist leer.', notes: [note] };
    expect(local('german.test', 'line', projected, ['Gleis']).notes[0]?.example).toBe(note.example);
    expect(
      local('german.test', 'line', projected, ['Gleis', 'leer']).notes[0]?.example,
    ).toBeUndefined();
  });
});
