import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PlayablePackage } from './content';
import { initialState } from './engine';
import { lessonView } from './lesson-engine';
import { lessonChatPractice } from './chat-practice';
import { annotatedSegments, GrammarAnnotations, grammarAnnotationsIndex } from './grammar-marks';
import firstSource from '../../../content/lessons/last-row.json';
import annotations from '../../../content/courses/en-a2-grammar-marks.json';
import catalog from '../../../content/courses/catalog.json';

const first = PlayablePackage.parse(firstSource);
const data = GrammarAnnotations.parse(annotations);
const support = grammarAnnotationsIndex(data);
const viewAt = (sceneId: string) => lessonView(first, { ...initialState(first), sceneId });

describe('grammar hints in dialogue', () => {
  it('keeps a short word separate from longer words with the same prefix', () => {
    const view = {
      ...viewAt('line-1'),
      text: 'Mein Essen. Es ist groß.',
      notes: [{ key: 'test.es', kind: 'word' as const, title: 'es', meaning: 'оно; это' }],
      marks: [{ text: 'Es', note: 'test.es' }],
      grammarMarks: [],
    };
    const pieces = annotatedSegments(view);
    expect(pieces.map((p) => p.text).join('')).toBe(view.text);
    expect(pieces.filter((p) => p.notes.length).map((p) => p.text)).toEqual(['Es']);
  });
  it('matches exact immutable source and current lesson rules throughout the course', () => {
    const course = catalog.find((entry) => entry.language === 'en' && entry.level === 'A2')!;
    const packages = new Map(
      course.sections
        .flatMap((section) =>
          section.lessons.flatMap((lesson) =>
            'routes' in lesson && lesson.routes
              ? lesson.routes.map((route) => route.slug)
              : [lesson.slug],
          ),
        )
        .map((slug) => {
          const content = PlayablePackage.parse(
            JSON.parse(readFileSync('content/lessons/' + slug + '.json', 'utf8')),
          );
          return [
            content.manifest.id,
            {
              content,
              rules: lessonChatPractice(content).grammar,
            },
          ] as const;
        }),
    );
    for (const row of data.scenes) {
      const lesson = packages.get(row.packageId);
      expect(lesson, row.packageId).toBeDefined();
      const scene = lesson!.content.scenes.find((scene) => scene.id === row.sceneId)!;
      expect(scene?.layout).toBe('line');
      expect(scene.text).toBe(row.source);
      for (const range of row.ranges) {
        expect(row.source.slice(range.start, range.end)).toBe(range.text);
        expect(lesson!.rules).toContainEqual(
          expect.objectContaining({ skillId: range.note, title: range.ruleTitle }),
        );
      }
    }
    const annotatedPackages = new Set(data.scenes.map((row) => row.packageId));
    expect(annotatedPackages).toEqual(new Set(packages.keys()));
    // "too" meaning "also", bare "was", and -ing from the wrong tense are
    // deliberately not presented as examples of the lesson's new grammar.
    for (const [slug, sceneId] of [
      ['episode-65', 'line-1'],
      ['episode-53', 'line-2'],
      ['order-number', 'line-2'],
    ])
      expect(
        data.scenes.some(
          (row) => row.packageId === 'langplot.en.a2.' + slug && row.sceneId === sceneId,
        ),
      ).toBe(false);
  });
  it('offers the rule and real present-tense examples before the first answer', () => {
    const original = viewAt('line-1');
    const enriched = support(first, 'line-1', original);
    expect(enriched.grammarMarks?.length).toBeGreaterThan(0);
    expect(enriched.grammarPreview?.[0]?.title).toContain('Present Simple');
    expect(enriched.text).toBe(original.text);
    expect(enriched.choices).toEqual(original.choices);
    const changed = { ...original, text: 'Changed text.' };
    expect(support(first, 'line-1', changed).grammarMarks).toEqual([]);
    expect(support(first, 'arrival', viewAt('arrival'))).toEqual(viewAt('arrival'));
  });
  it('retains both explanations on overlapping spans without losing spaces or punctuation', () => {
    const view = viewAt('line-1');
    const word = { key: 'word', kind: 'word' as const, title: 'this', meaning: 'это' };
    const rule = first.lesson.notes.find((n) => n.kind === 'grammar')!;
    const text = 'Is this yours? Is this yours?';
    const segments = annotatedSegments({
      ...view,
      text,
      notes: [word, rule],
      marks: [{ text: 'this', note: word.key }],
      grammarMarks: [{ start: 0, end: 14, note: rule.key }],
    });
    expect(segments.map((segment) => segment.text).join('')).toBe(text);
    expect(segments.find((segment) => segment.start === 3)?.notes.map((n) => n.kind)).toEqual([
      'word',
      'grammar',
    ]);
    expect(segments.find((segment) => segment.start === 18)?.notes.map((n) => n.kind)).toEqual([
      'word',
    ]);
  });
  it('rejects stale offsets and duplicate scene annotations', () => {
    const changed = structuredClone(annotations);
    changed.scenes[0]!.ranges[0]!.start++;
    expect(GrammarAnnotations.safeParse(changed).success).toBe(false);
    expect(
      GrammarAnnotations.safeParse({
        ...annotations,
        scenes: [...annotations.scenes, annotations.scenes[0]],
      }).success,
    ).toBe(false);
  });
});
