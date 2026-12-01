import { z } from 'zod';
import type { LessonView } from './lesson-view';

// Presentation data can improve independently of immutable story/save versions.
export const LanguageSupport = z
  .object({
    schemaVersion: z.literal(1),
    language: z.enum(['en', 'de', 'es']),
    level: z.enum(['A1', 'A2', 'B1']),
    lines: z.array(
      z
        .object({
          packageId: z.string().min(1).max(80),
          sceneId: z.string().min(1).max(80),
          source: z.string().min(1).max(2000),
          translation: z.string().trim().min(1).max(1200),
        })
        .strict(),
    ),
    vocabulary: z.array(
      z
        .object({
          title: z.string().min(1).max(120),
          meaning: z.string().min(1).max(600),
          example: z.string().trim().min(1).max(300),
        })
        .strict(),
    ),
  })
  .strict()
  .superRefine((value, context) => {
    for (const [kind, keys] of [
      ['lines', value.lines.map((x) => x.packageId + '\0' + x.sceneId)],
      ['vocabulary', value.vocabulary.map((x) => x.title + '\0' + x.meaning)],
    ] as const) {
      if (new Set(keys).size !== keys.length)
        context.addIssue({
          code: 'custom',
          path: [kind],
          message: 'Повтор записи языковой поддержки.',
        });
    }
  });
export type LanguageSupport = z.infer<typeof LanguageSupport>;

export function languageSupportIndex(data: LanguageSupport) {
  const lines = new Map(data.lines.map((x) => [x.packageId + '\0' + x.sceneId, x]));
  const vocabulary = new Map(data.vocabulary.map((x) => [x.title + '\0' + x.meaning, x.example]));
  const packageIds = new Set(data.lines.map((x) => x.packageId));
  return (
    packageId: string,
    sceneId: string,
    view: LessonView,
    exerciseAnswers: string[] = [],
  ): LessonView => {
    if (!packageIds.has(packageId)) return view;
    const line = lines.get(packageId + '\0' + sceneId);
    return {
      ...view,
      translation:
        view.layout === 'line' && line?.source === view.text ? line.translation : undefined,
      notes: view.notes.map((note) => {
        if (note.kind !== 'word') return note;
        const ownForms = new Set([
          note.title.toLowerCase(),
          ...(data.language === 'de'
            ? note.title
                .replace(/\([^)]*\)/g, '')
                .split(/[,/]/)
                .map((form) =>
                  form
                    .trim()
                    .replace(/^(?:der|die|das)\s+/i, '')
                    .toLowerCase(),
                )
                .filter(Boolean)
            : []),
        ]);
        let example = vocabulary.get(note.title + '\0' + note.meaning);
        // A word hint must never fill another gap in the same lesson, including
        // review questions. Older packages receive the same protection.
        if (
          example &&
          exerciseAnswers.some(
            (answer) => !ownForms.has(answer.toLowerCase()) && containsTerm(example!, answer),
          )
        )
          example = undefined;
        return { ...note, example };
      }),
    };
  };
}
function containsTerm(text: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])', 'iu').test(text);
}
