import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PlayablePackage, validatePackage, type ContentPackageV4 } from './content';
import { initialState } from './engine';
import { lessonScene, lessonTransition, phoneOpening } from './lesson-engine';
import type { GameState } from './contracts';
import { StudyGuide } from './study-guide';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const catalog = read('content/courses/catalog.json');
const courses = (['A1', 'B1'] as const).map((level) => {
  const source = catalog.find(
    (course: { language: string; level: string }) =>
      course.language === 'en' && course.level === level,
  );
  const slugs: string[] = source.sections.flatMap((section: { lessons: { slug: string }[] }) =>
    section.lessons.map((lesson) => lesson.slug),
  );
  return {
    level,
    slugs,
    lessons: slugs.map((slug) => PlayablePackage.parse(read('content/lessons/' + slug + '.json'))),
    guide: StudyGuide.parse(
      read('content/courses/en-' + level.toLowerCase() + '-study-guide.json'),
    ),
  };
});

function finish(
  content: PlayablePackage,
  flags: Record<string, boolean>,
  pick: (state: GameState) => string,
) {
  let state = { ...initialState(content), flags };
  for (let i = 0; i < 90; i++) {
    const scene = lessonScene(content, state.sceneId)!;
    if (scene.terminal) return state;
    if (scene.layout === 'phone') {
      expect(phoneOpening(content, state)).toBeTruthy();
      expect(scene.choices[0]?.id).toBe('finish');
    }
    const choice =
      scene.layout === 'choice' ? pick(state) : (scene.exercise?.correct ?? scene.choices[0]!.id);
    state = lessonTransition(content, state, choice, [], true);
  }
  throw new Error(content.manifest.id + ' did not reach the end');
}

describe('English A1 and B1 seasons', () => {
  it('loads every lesson with its assigned grammar, vocabulary and local assets', () => {
    const files = new Set<string>();
    for (const { level, guide, slugs, lessons } of courses) {
      expect(lessons.length).toBe(level === 'A1' ? 216 : 288);
      expect(guide.grammar).toHaveLength(32);
      const vocabulary = new Set<string>();
      for (const [i, lesson] of lessons.entries()) {
        expect(validatePackage(lesson).errors, lesson.manifest.id).toEqual([]);
        expect(guide.lessons[slugs[i]!]!.grammarKeys).toEqual(
          lesson.lesson.notes.filter((note) => note.kind === 'grammar').map((note) => note.key),
        );
        expect(guide.lessons[slugs[i]!]!.vocabulary.every((topic) => /[а-яё]/i.test(topic))).toBe(
          true,
        );
        for (const scene of lesson.scenes)
          if (scene.exercise && !scene.exercise.review && scene.exercise.skill.includes('.v'))
            vocabulary.add(scene.exercise.skill);
        lesson.resources.forEach((resource) => files.add(resource.path));
      }
      expect(vocabulary.size).toBe(level === 'A1' ? 842 : 1160);
    }
    for (const file of files)
      expect(existsSync(new URL('apps/web/public/' + file, root)), file).toBe(true);
  }, 30000);

  it('reaches the end of every chapter with choices and all required exercises', () => {
    for (const course of courses) {
      let flags: Record<string, boolean> = {};
      for (const [index, lesson] of course.lessons.entries()) {
        const result = finish(
          lesson,
          flags,
          (state) =>
            lessonScene(lesson, state.sceneId)!.choices.find((choice) => !choice.condition)!.id,
        );
        expect(result.sceneId, lesson.manifest.id).toBe('end');
        flags = {
          ...result.flags,
          ['known.' + course.level.toLowerCase() + '.decision.' + (index + 1)]: true,
        };
      }
    }
  }, 30000);

  it('gates the B1 rescue and keeps the three epilogues separate', () => {
    const b1 = courses[1]!.lessons;
    const fork = b1[281]!;
    for (const team of [false, true])
      for (const route of [false, true])
        for (const pact of [false, true]) {
          const flags = { 'b1.team': team, 'b1.route': route, 'b1.pact': pact };
          finish(fork, flags, (state) => {
            expect(state.flags['b1.can-rescue'] ?? false).toBe(team && route && pact);
            return 'choose-b';
          });
        }
    const ready = { 'b1.team': true, 'b1.route': true, 'b1.pact': true };
    for (const [i, branch] of ['r', 'e', 's'].entries()) {
      const ending = finish(fork, ready, () => 'choose-' + ['a', 'b', 'c'][i]);
      for (const lesson of b1.slice(282)) {
        const result = finish(lesson, ending.flags, () => 'choose-' + branch + '-a');
        expect(result.visited).toContain('finish-' + branch);
        expect(result.visited.filter((id) => /^[res]-arrival$/.test(id))).toEqual([
          branch + '-arrival',
        ]);
      }
    }
  });

  it('keeps a repair decision when a later optional check is declined', () => {
    const b1 = courses[1]!.lessons;
    for (const [number, flag] of [
      [190, 'b1.pact'],
      [228, 'b1.team'],
      [252, 'b1.route'],
    ] as const) {
      const lesson = b1[number - 1] as ContentPackageV4;
      expect(finish(lesson, { [flag]: true }, () => 'choose-b').flags[flag]).toBe(true);
      expect(finish(lesson, { [flag]: false }, () => 'choose-a').flags[flag]).toBe(true);
      expect(finish(lesson, { [flag]: false }, () => 'choose-b').flags[flag]).toBe(false);
    }
  });
});
