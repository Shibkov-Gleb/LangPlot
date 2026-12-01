import { existsSync, readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { PlayablePackage, validatePackage } from './content';
import {
  initialLessonState,
  lessonScene,
  lessonTransition,
  lessonContact,
  lessonView,
} from './lesson-engine';
import { StudyGuide } from './study-guide';
import { LanguageSupport, languageSupportIndex } from './language-support';
import { StoryAtlas } from './story';
import type { GameState } from './contracts';
const root = new URL('../../../', import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const catalog = read('content/courses/catalog.json');
const courses = ['A1', 'A2', 'B1'].map((level) => {
  const c = catalog.find(
    (c: { language: string; level: string }) => c.language === 'es' && c.level === level,
  );
  const slugs: string[] = c.sections.flatMap(
    (s: { lessons: { slug: string; routes?: { slug: string }[] }[] }) =>
      s.lessons.flatMap((l) => l.routes?.map((r) => r.slug) ?? [l.slug]),
  );
  return {
    level,
    slugs,
    lessons: slugs.map((slug) => PlayablePackage.parse(read('content/lessons/' + slug + '.json'))),
    guide: StudyGuide.parse(
      read('content/courses/es-' + level.toLowerCase() + '-study-guide.json'),
    ),
    support: LanguageSupport.parse(
      read('content/courses/es-' + level.toLowerCase() + '-language-support.json'),
    ),
    story: StoryAtlas.parse(read('content/courses/es-' + level.toLowerCase() + '-story.json')),
  };
});
function chapter(level: string, n: number) {
  return courses
    .find((c) => c.level === level)!
    .lessons.find((p) => p.manifest.id.endsWith('-' + String(n).padStart(3, '0')))!;
}
function advance(content: PlayablePackage, state: GameState, id?: string) {
  const s = lessonScene(content, state.sceneId)!;
  return lessonTransition(content, state, id ?? s.exercise?.correct ?? s.choices[0]!.id, [], true);
}
function to(content: PlayablePackage, state: GameState, sceneId: string) {
  for (let i = 0; i < 150; i++) {
    if (state.sceneId === sceneId) return state;
    const s = lessonScene(content, state.sceneId)!;
    if (s.terminal) throw Error('Missed ' + sceneId + ' in ' + content.manifest.id);
    state = advance(content, state, s.choices.find((c) => c.id === 'read-report')?.id);
  }
  throw Error('Loop ' + state.sceneId);
}
function finish(content: PlayablePackage, flags: Record<string, boolean> = {}, pick = 0) {
  let state = initialLessonState(content, flags);
  for (let i = 0; i < 180; i++) {
    const s = lessonScene(content, state.sceneId)!;
    if (s.terminal) return state;
    const chosen =
      s.choices.find((c) => c.id === 'read-report')?.id ??
      (s.id.endsWith('decision') && !content.manifest.id.endsWith('-177')
        ? s.choices[Math.min(pick, s.choices.length - 1)]?.id
        : undefined);
    state = advance(content, state, s.exercise?.correct ?? chosen);
  }
  throw Error('Unfinished ' + content.manifest.id + ':' + state.sceneId);
}
const prepared = {
  'es.b1.method': true,
  'es.b1.operator': true,
  'es.b1.evacuation': true,
  'es.b1.safe-confirmed': true,
};
describe('Spanish trilogy', () => {
  it('validates every package, every teaching item and every translated line on both routes', () => {
    const assets = new Set<string>();
    for (const [i, c] of courses.entries()) {
      expect(c.lessons).toHaveLength([171, 175, 196][i]!);
      expect(c.guide.grammar).toHaveLength([32, 36, 40][i]!);
      const index = new Map(c.support.lines.map((l) => [l.packageId + '\0' + l.sceneId, l]));
      const project = languageSupportIndex(c.support);
      for (const [j, p] of c.lessons.entries()) {
        expect(validatePackage(p).errors, p.manifest.id).toEqual([]);
        expect(c.guide.lessons[c.slugs[j]!]!.grammarKeys).toEqual(
          p.lesson.notes.filter((n) => n.kind === 'grammar').map((n) => n.key),
        );
        expect(c.guide.lessons[c.slugs[j]!]!.vocabulary.length).toBeGreaterThan(0);
        for (const s of p.scenes) {
          if (s.layout === 'line') {
            const t = index.get(p.manifest.id + '\0' + s.id);
            expect(t?.source).toBe(s.text);
            expect(t?.translation.length).toBeGreaterThan(0);
            expect(t?.translation).not.toMatch(/▁|>>\w+<<|<unk>/);
            expect(
              project(
                p.manifest.id,
                s.id,
                lessonView(p, { ...initialLessonState(p), sceneId: s.id }),
              ).translation,
            ).toBe(t?.translation);
          }
        }
        p.resources.forEach((a) => assets.add(a.path));
      }
      for (const alternate of [false, true]) {
        const route = c.lessons.filter((p, j) =>
          alternate ? !c.slugs.includes(c.slugs[j] + 'b') : !p.manifest.id.endsWith('b'),
        );
        expect(route.length).toBe([152, 160, 180][i]);
        const vocabulary = new Set(
          route.flatMap((p) =>
            p.scenes.flatMap((s) => (s.exercise?.skill.includes('.v') ? [s.exercise.skill] : [])),
          ),
        );
        expect(vocabulary.size).toBe([846, 1040, 1232][i]);
        const grammar = new Set(
          route.flatMap((p) =>
            p.lesson.notes.filter((n) => n.kind === 'grammar').map((n) => n.key),
          ),
        );
        expect([...grammar].sort()).toEqual(c.guide.grammar.map((g) => g.key).sort());
      }
      for (const g of c.guide.grammar) {
        expect(g.sections.length).toBeGreaterThan(3);
        expect(g.sections.flatMap((s) => s.examples).length).toBeGreaterThan(0);
        expect(g.sections.flatMap((s) => s.examples).every((e) => e.ru.length > 0)).toBe(true);
      }
    }
    for (const path of assets)
      expect(existsSync(new URL('apps/web/public/' + path, root)), path).toBe(true);
  }, 60000);
  it('reaches the end of every main and alternate chapter without skipping exercises', () => {
    for (const c of courses)
      for (const p of c.lessons)
        for (const pick of [0, 1]) {
          expect(finish(p, prepared, pick).sceneId, p.manifest.id).toBe('end');
          if (p.scenes.some((s) => s.id === 'death.arrival')) {
            const died = finish(p, { ...prepared, 'es.b1.death-confirmed': true }, 0);
            expect(died.visited).toContain('death.arrival');
            expect(died.visited).not.toContain('arrival');
          }
        }
  }, 60000);
  it('requires all three factual preparations and never turns a missing check into death', () => {
    const p = chapter('B1', 177);
    for (const method of [false, true])
      for (const operator of [false, true])
        for (const evacuation of [false, true]) {
          let state = to(
            p,
            initialLessonState(p, {
              'es.b1.method': method,
              'es.b1.operator': operator,
              'es.b1.evacuation': evacuation,
            }),
            'final-menu',
          );
          state = advance(p, state, 'choose-safe');
          expect(state.sceneId).toBe(
            !method
              ? 'missing-method'
              : !operator
                ? 'missing-operator'
                : !evacuation
                  ? 'missing-exit'
                  : 'arrival',
          );
          expect(state.flags['es.b1.dead']).not.toBe(true);
          expect(state.flags['es.b1.death-confirmed']).not.toBe(true);
        }
  });
  it('keeps a fatal preview reversible and requires a separate explicit confirmation', () => {
    const p = chapter('B1', 177);
    let state = to(p, initialLessonState(p, {}), 'final-menu');
    state = advance(p, state, 'preview-sacrifice');
    expect(state.sceneId).toBe('death.arrival');
    expect(state.flags['es.b1.death-confirmed']).not.toBe(true);
    state = to(p, state, 'death.decision');
    const cancelled = advance(p, state, 'death.decision-1');
    expect(cancelled.sceneId).toBe('preparation-menu');
    expect(cancelled.flags['es.b1.dead']).not.toBe(true);
    const accepted = advance(p, state, 'death.decision-0');
    expect(accepted.flags['es.b1.death-confirmed']).toBe(true);
    const death = finish(chapter('B1', 178), accepted.flags);
    expect(death.flags['es.b1.dead']).toBe(true);
    const later = finish(chapter('B1', 180), death.flags);
    expect(later.visited).toContain('death.arrival');
    const contact = lessonContact(chapter('B1', 180), later);
    expect(contact?.name).not.toMatch(/Никита/);
  });
  it('preserves completed checks when another check is declined, and names the actual outside actor and exit', () => {
    const saved = finish(chapter('B1', 173), prepared, 1);
    expect(saved.flags['es.b1.method']).toBe(true);
    const selected = finish(chapter('B1', 174), saved.flags, 0);
    expect(selected.flags['es.b1.operator-paloma']).toBe(true);
    const service = finish(chapter('B1', 175), selected.flags, 0);
    expect(service.flags['es.b1.service-exit']).toBe(true);
    const final = finish(chapter('B1', 178), service.flags);
    expect(final.visited).toContain('arrival-paloma-service');
    expect(final.visited.some((id) => id.endsWith('-paloma'))).toBe(true);
    expect(final.visited.some((id) => id.endsWith('-ines'))).toBe(false);
  });
});
