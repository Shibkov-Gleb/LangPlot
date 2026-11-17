import { z } from 'zod';
import type { PlayablePackage } from './content';
import type { LessonView } from './lesson-view';
import { lessonChatPractice } from './chat-practice';

export const GrammarAnnotations = z
  .object({
    schemaVersion: z.literal(1),
    scenes: z.array(
      z
        .object({
          packageId: z.string(),
          sceneId: z.string(),
          source: z.string(),
          ranges: z.array(
            z
              .object({
                start: z.number().int().nonnegative(),
                end: z.number().int().positive(),
                text: z.string().min(1),
                note: z.string(),
                ruleTitle: z.string(),
              })
              .strict(),
          ),
        })
        .strict(),
    ),
  })
  .strict()
  .superRefine((data, ctx) => {
    const ids = data.scenes.map((s) => s.packageId + '\0' + s.sceneId);
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: 'custom', message: 'Повтор разметки сцены.' });
    for (const [i, scene] of data.scenes.entries())
      for (const range of scene.ranges)
        if (
          range.start >= range.end ||
          range.end > scene.source.length ||
          scene.source.slice(range.start, range.end) !== range.text
        )
          ctx.addIssue({
            code: 'custom',
            path: ['scenes', i],
            message: 'Грамматическая разметка не совпадает с исходной фразой.',
          });
  });
export type GrammarAnnotations = z.infer<typeof GrammarAnnotations>;

// Partition, rather than discard overlaps: a word inside a grammatical phrase
// must retain both hints without nested interactive elements or lost spaces.
export function annotatedSegments(view: LessonView) {
  const ranges: { start: number; end: number; note: (typeof view.notes)[number] }[] = [];
  for (const mark of view.marks) {
    const note = view.notes.find((note) => note.key === mark.note);
    if (!note || !mark.text) continue;
    let start = view.text.indexOf(mark.text);
    while (start !== -1) {
      ranges.push({ start, end: start + mark.text.length, note });
      start = view.text.indexOf(mark.text, start + mark.text.length);
    }
  }
  for (const range of view.grammarMarks ?? []) {
    const note = view.notes.find((note) => note.key === range.note && note.kind === 'grammar');
    if (note && range.start < range.end && range.end <= view.text.length)
      ranges.push({ ...range, note });
  }
  const boundaries = [
    ...new Set([0, view.text.length, ...ranges.flatMap((range) => [range.start, range.end])]),
  ].sort((a, b) => a - b);
  return boundaries.slice(0, -1).map((start, i) => {
    const end = boundaries[i + 1]!;
    const notes = [
      ...new Map(
        ranges
          .filter((range) => range.start <= start && range.end >= end)
          .map((range) => [range.note.key, range.note]),
      ).values(),
    ].sort((a, b) => Number(a.kind === 'grammar') - Number(b.kind === 'grammar'));
    return { start, text: view.text.slice(start, end), notes };
  });
}

export function grammarAnnotationsIndex(data: GrammarAnnotations) {
  const index = new Map(
    data.scenes.map((scene) => [scene.packageId + '\0' + scene.sceneId, scene]),
  );
  return (content: PlayablePackage, sceneId: string, view: LessonView): LessonView => {
    const scene = index.get(content.manifest.id + '\0' + sceneId);
    if (view.layout !== 'line') return view;
    const active = new Set(lessonChatPractice(content).grammar.map((rule) => rule.skillId));
    const notes = content.lesson.notes.filter(
      (note) => note.kind === 'grammar' && active.has(note.key),
    );
    const ranges =
      scene?.source === view.text
        ? scene.ranges.filter((range) =>
            notes.some((note) => note.key === range.note && note.title === range.ruleTitle),
          )
        : [];
    const keys = new Set(ranges.map((range) => range.note));
    return {
      ...view,
      grammarPreview: notes,
      grammarMarks: ranges.map(({ start, end, note }) => ({ start, end, note })),
      notes: [
        ...view.notes,
        ...notes.filter(
          (note) => keys.has(note.key) && !view.notes.some((current) => current.key === note.key),
        ),
      ],
    };
  };
}
