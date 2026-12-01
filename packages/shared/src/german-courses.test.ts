import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PlayablePackage, validatePackage } from './content';
import { initialState } from './engine';
import {
  lessonScene,
  lessonTransition,
  phoneOpening,
  lessonContact,
  initialLessonState,
} from './lesson-engine';
import { StudyGuide } from './study-guide';
import { LanguageSupport, languageSupportIndex } from './language-support';
import { lessonView } from './lesson-engine';
import { StoryAtlas } from './story';
import type { GameState } from './contracts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const catalog = read('content/courses/catalog.json');
const courses = ['A1', 'A2', 'B1'].map((level) => {
  const course =
    level === 'A1'
      ? read('content/courses/de-a1-legacy-catalog.json')
      : catalog.find(
          (c: { language: string; level: string }) => c.language === 'de' && c.level === level,
        );
  const slugs: string[] = course.sections.flatMap(
    (s: { lessons: { slug: string; routes?: { slug: string }[] }[] }) =>
      s.lessons.flatMap((l) => l.routes?.map((r) => r.slug) ?? [l.slug]),
  );
  return {
    level,
    slugs,
    lessons: slugs.map((slug) => PlayablePackage.parse(read('content/lessons/' + slug + '.json'))),
    guide: StudyGuide.parse(
      read('content/courses/de-' + level.toLowerCase() + '-study-guide.json'),
    ),
    support: LanguageSupport.parse(
      read('content/courses/de-' + level.toLowerCase() + '-language-support.json'),
    ),
    atlas: StoryAtlas.parse(read('content/courses/de-' + level.toLowerCase() + '-story.json')),
  };
});

function finish(content: PlayablePackage, flags: Record<string, boolean> = {}, pick = 0) {
  let state: GameState = initialLessonState(content, flags);
  for (let i = 0; i < 150; i++) {
    const scene = lessonScene(content, state.sceneId)!;
    if (scene.terminal) return state;
    if (scene.layout === 'phone') expect(phoneOpening(content, state)).toBeTruthy();
    const id = scene.exercise?.correct ?? scene.choices[scene.layout === 'choice' ? pick : 0]!.id;
    state = lessonTransition(content, state, id, [], true);
  }
  throw new Error('Unfinished ' + content.manifest.id);
}
const chapter = (level: string, n: number) =>
  courses
    .find((c) => c.level === level)!
    .lessons.find((c) => c.manifest.id.endsWith('-' + String(n).padStart(3, '0')))!;

describe('German trilogy', () => {
  it('validates all 450 packages, teaching material and sentence translations', () => {
    const files = new Set<string>();
    for (const [i, course] of courses.entries()) {
      expect(course.lessons).toHaveLength([118, 150, 182][i]!);
      expect(course.guide.grammar).toHaveLength(64);
      const words = new Set<string>();
      const index = new Map(course.support.lines.map((l) => [l.packageId + '\0' + l.sceneId, l]));
      const support = languageSupportIndex(course.support);
      for (const [j, content] of course.lessons.entries()) {
        expect(validatePackage(content).errors, content.manifest.id).toEqual([]);
        expect(content.manifest.language).toBe('de');
        const keys = content.lesson.notes.filter((n) => n.kind === 'grammar').map((n) => n.key);
        expect(course.guide.lessons[course.slugs[j]!]!.grammarKeys).toEqual(keys);
        for (const s of content.scenes) {
          if (s.exercise?.skill.includes('.v')) words.add(s.exercise.skill);
          if (s.layout === 'line') {
            const translated = index.get(content.manifest.id + '\0' + s.id);
            expect(translated?.source, s.id).toBe(s.text);
            expect(translated?.translation).toMatch(/[а-яё]/i);
            expect(translated?.translation).not.toMatch(/>>\w+<<|▁|<unk>/);
            const state = { ...initialState(content), sceneId: s.id };
            const view = support(content.manifest.id, s.id, lessonView(content, state));
            expect(view.translation).toBe(translated?.translation);
          }
        }
        content.resources.forEach((r) => files.add(r.path));
      }
      expect(words.size).toBe([842, 1098, 1160][i]);
      for (const guide of course.guide.grammar) {
        expect(guide.sections.length).toBeGreaterThanOrEqual(4);
        expect(guide.sections.flatMap((s) => s.examples).every((e) => /[а-яё]/i.test(e.ru))).toBe(
          true,
        );
      }
    }
    for (const file of files)
      expect(existsSync(new URL('apps/web/public/' + file, root)), file).toBe(true);
  }, 60000);

  it('completes every chapter on both local choices, including IV continuation', () => {
    for (const c of courses)
      for (const content of c.lessons)
        for (const pick of [0, 1]) {
          const completed = finish(content, {}, pick);
          expect(completed.sceneId, content.manifest.id).toBe('end');
          if (content.scenes.some((s) => s.id === 'iv.arrival')) {
            const alternate = finish(content, { 'de.b1.regime': true }, pick);
            expect(alternate.visited).toContain('iv.arrival');
            expect(alternate.visited).not.toContain('arrival');
            expect(alternate.visited).not.toContain('line-1');
            expect(alternate.sceneId).toBe('end');
          }
        }
  }, 60000);

  it('bases the rescue on rights and transferred proof, never on a language error', () => {
    for (const rights of [false, true])
      for (const proof of [false, true]) {
        const consent = finish(chapter('B1', 146), {
          'de.b1.rights': rights,
          'de.b1.proof': proof,
        });
        expect(consent.flags['de.b1.consent']).toBe(rights && proof);
        for (const pick of [0, 1]) {
          const outcome = finish(chapter('B1', 149), consent.flags, pick);
          expect(outcome.flags['de.b1.regime']).toBe(!(rights && proof) && pick === 1);
          expect(outcome.flags['de.b1.alive']).toBe((rights && proof) || pick === 1);
        }
      }
  });

  it('distinguishes four finale families and retains a living/dead friend in the split', () => {
    const first = chapter('A1', 1);
    const phone = { ...initialState(first), sceneId: 'phone', visited: ['arrival', 'phone'] };
    expect(lessonView(first, phone).contact?.context).not.toContain('Не раскрывайте');
    expect(lessonContact(first, phone)?.context).toContain('Не раскрывайте');
    const content = chapter('B1', 170);
    for (const regime of [false, true])
      for (const alive of [false, true])
        for (const checked of [false, true])
          for (const ordered of [false, true]) {
            const result = finish(content, {
              'de.b1.regime': regime,
              'de.b1.alive': alive,
              'de.b1.checked': checked,
              'de.b1.ordered': ordered,
              'de.b1.step157': true,
              'de.b1.step165': true,
            });
            const expected = regime ? 3 : !checked || !ordered ? 2 : alive ? 0 : 1;
            expect(result.visited.filter((id) => /^epilogue-[0-3]-0$/.test(id))).toEqual([
              'epilogue-' + expected + '-0',
            ]);
            if (expected === 2)
              expect(result.visited).toContain(alive ? 'epilogue-alive' : 'epilogue-dead');
          }
    const repaired = finish(chapter('B1', 158), { 'de.b1.checked': false }, 0);
    expect(repaired.flags['de.b1.checked']).toBe(true);
    const retained = finish(chapter('B1', 158), { 'de.b1.checked': true }, 1);
    expect(retained.flags['de.b1.checked']).toBe(true);
    const iv = chapter('B1', 153);
    expect(
      lessonContact(iv, { ...initialState(iv), flags: { 'de.b1.regime': true } })?.context,
    ).toContain('Михаил контролирует сеть');
  });
});
