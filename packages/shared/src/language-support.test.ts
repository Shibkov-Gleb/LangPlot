import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LanguageSupport, languageSupportIndex } from './language-support';
import { PlayablePackage } from './content';
import { initialState } from './engine';
import { lessonView } from './lesson-engine';

const root = new URL('../../../content/', import.meta.url);
const support = LanguageSupport.parse(
  JSON.parse(readFileSync(new URL('courses/en-a2-language-support.json', root), 'utf8')),
);
const enhance = languageSupportIndex(support);
const packages = readdirSync(new URL('lessons/', root))
  .filter((x) => x.endsWith('.json'))
  .map((file) =>
    PlayablePackage.parse(JSON.parse(readFileSync(new URL('lessons/' + file, root), 'utf8'))),
  );

describe('language support for existing story versions', () => {
  it('covers every character line and word in all English A2 lesson variants', () => {
    for (const content of packages) {
      for (const scene of content.scenes.filter((x) => x.layout === 'line')) {
        const view = lessonView(content, { ...initialState(content), sceneId: scene.id });
        expect(
          enhance(content.manifest.id, scene.id, view).translation,
          content.manifest.id + ':' + scene.id,
        ).toBeTruthy();
      }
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
});
