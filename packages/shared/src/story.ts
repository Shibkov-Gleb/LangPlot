// V8 compatibility: existing editions retain their original behavior.
import { z } from 'zod';
import type { PlayablePackage } from './content';
import type { GameState } from './contracts';

const localImage = z.string().regex(/^\/assets\/[a-z0-9/._-]+\.webp$/);
const Source = z.object({ packageId: z.string(), sceneId: z.string(), text: z.string() }).strict();
export const ProloguePage = z
  .object({
    id: z.string(),
    eyebrow: z.string(),
    title: z.string(),
    paragraphs: z.array(z.string()).min(1),
    image: localImage,
    imageAlt: z.string(),
    imagePosition: z.string(),
  })
  .strict();
export const StoryAtlas = z
  .object({
    schemaVersion: z.literal(1),
    title: z.string(),
    introduction: z.string(),
    background: z.array(z.string()).default([]),
    prologue: z.array(ProloguePage).min(1).max(8),
    characters: z.array(
      z
        .object({
          id: z.string(),
          name: z.string(),
          role: z.string(),
          description: z.string(),
          portrait: localImage.optional(),
          aliases: z.array(z.string()),
          initial: z.boolean().default(false),
        })
        .strict(),
    ),
    chapters: z.array(
      z
        .object({
          packageId: z.string(),
          goal: z.string(),
          recap: z.string(),
          sources: z.array(Source).min(1),
        })
        .strict(),
    ),
    discoveries: z.array(
      z
        .object({
          id: z.string(),
          kind: z.enum(['observation', 'testimony', 'question']),
          text: z.string(),
          characters: z.array(z.string()),
          sources: z.array(Source).min(1),
          resolves: z.array(z.string()).default([]),
          context: z.boolean().default(false),
          updates: z
            .array(
              z
                .object({
                  character: z.string(),
                  name: z.string().optional(),
                  role: z.string().optional(),
                  description: z.string().optional(),
                })
                .strict(),
            )
            .default([]),
        })
        .strict(),
    ),
  })
  .strict()
  .superRefine((atlas, ctx) => {
    for (const rows of [atlas.characters, atlas.prologue, atlas.discoveries])
      if (new Set(rows.map((row) => row.id)).size !== rows.length)
        ctx.addIssue({ code: 'custom', message: 'Повтор идентификатора в журнале.' });
    if (new Set(atlas.chapters.map((row) => row.packageId)).size !== atlas.chapters.length)
      ctx.addIssue({ code: 'custom', message: 'Повтор главы журнала.' });
    for (const [i, row] of atlas.discoveries.entries()) {
      if (row.updates.some((update) => !atlas.characters.some((c) => c.id === update.character)))
        ctx.addIssue({
          code: 'custom',
          path: ['discoveries', i],
          message: 'Неизвестный персонаж для обновления.',
        });
      if (row.characters.some((id) => !atlas.characters.some((c) => c.id === id)))
        ctx.addIssue({
          code: 'custom',
          path: ['discoveries', i],
          message: 'Неизвестный персонаж.',
        });
      if (
        row.resolves.some(
          (id) => !atlas.discoveries.some((d) => d.id === id && d.kind === 'question'),
        )
      )
        ctx.addIssue({ code: 'custom', path: ['discoveries', i], message: 'Неизвестный вопрос.' });
    }
  });
export type StoryAtlas = z.infer<typeof StoryAtlas>;
const Evidence = z.object({
  sceneId: z.string(),
  speaker: z.string().optional(),
  characterId: z.string().optional(),
  text: z.string(),
  translation: z.string().optional(),
});
const Discovery = z.object({
  id: z.string(),
  kind: z.enum(['observation', 'testimony', 'question']),
  text: z.string(),
  chapter: z.number(),
  chapterTitle: z.string(),
  characters: z.array(z.string()),
});
export const StoryResponse = z.object({
  title: z.string(),
  introduction: z.string(),
  prologue: z.array(ProloguePage),
  scope: z.enum(['course', 'play']),
  route: z.enum(['D', 'F']).optional(),
  current: z
    .object({
      number: z.number(),
      title: z.string(),
      location: z.string(),
      context: z.string(),
      goal: z.string(),
      finished: z.boolean(),
    })
    .nullable(),
  chapters: z.array(
    z.object({
      number: z.number(),
      title: z.string(),
      slug: z.string(),
      route: z.enum(['D', 'F']).optional(),
      setup: z.string().optional(),
      recap: z.string().optional(),
      finished: z.boolean(),
      decisions: z.array(z.string()),
      evidence: z.array(Evidence),
    }),
  ),
  characters: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      role: z.string(),
      description: z.string(),
      portrait: localImage.optional(),
      facts: z.array(Discovery),
      recent: z.array(Evidence.extend({ chapter: z.number(), chapterTitle: z.string() })),
    }),
  ),
  discoveries: z.array(Discovery),
  questions: z.array(Discovery),
});
export type StoryResponse = z.infer<typeof StoryResponse>;
export const PrologueResponse = z.object({
  title: z.string(),
  courseLabel: z.string().optional(),
  edition: z.string().optional(),
  pages: z.array(ProloguePage),
  required: z.boolean(),
  progress: z.object({
    page: z.number().int().nonnegative(),
    revision: z.number().int().nonnegative(),
    completed: z.boolean(),
  }),
});
export type PrologueResponse = z.infer<typeof PrologueResponse>;
export const PrologueInput = z
  .object({
    page: z.number().int().nonnegative().max(7),
    revision: z.number().int().nonnegative(),
    completed: z.boolean(),
  })
  .strict();

export type StoryRun = {
  number: number;
  slug: string;
  route?: 'D' | 'F';
  content: PlayablePackage;
  state: GameState;
};
export function storyProjection(
  atlas: StoryAtlas,
  runs: StoryRun[],
  translate: (packageId: string, sceneId: string, source: string) => string | undefined,
  scope: 'course' | 'play',
  route?: 'D' | 'F',
): StoryResponse {
  const visible = new Map<string, Set<string>>();
  const seenCharacters = new Set(atlas.characters.filter((c) => c.initial).map((c) => c.id));
  const chapters = runs.map((run) => {
    const { content, state } = run;
    const seen = new Set(state.visited);
    const scenes = content.scenes.filter(
      (scene) =>
        seen.has(scene.id) &&
        (scene.layout === 'arrival' ||
          (scene.layout === 'line' && !['grammar', 'practice'].includes(scene.phase))),
    );
    const setting =
      (content.schemaVersion === 4 || content.schemaVersion === 5 || (content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8)))
        ? content.lesson.settingVariants.find(
            (v) => (state.flags[v.when.flag] ?? false) === v.when.equals,
          )
        : undefined;
    visible.set(
      content.manifest.id,
      new Set(
        content.scenes
          .filter(
            (scene) =>
              seen.has(scene.id) &&
              ['arrival', 'line', 'reading', 'choice', 'end'].includes(scene.layout),
          )
          .map(
            (scene) =>
              scene.id +
              '\0' +
              (scene.layout === 'arrival' ? (setting?.arrivalText ?? scene.text) : scene.text),
          ),
      ),
    );
    for (const scene of scenes)
      for (const c of atlas.characters)
        if (
          c.aliases.some((alias) =>
            new RegExp(
              '(?<![\\p{L}])' + alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])',
              'iu',
            ).test(scene.text),
          )
        )
          seenCharacters.add(c.id);
    const evidence = scenes
      .filter((scene) => scene.layout === 'line')
      .map((scene) => {
        const character = content.characters.find((c) => c.id === scene.speakerId);
        if (character) seenCharacters.add(character.id);
        const translation = translate(content.manifest.id, scene.id, scene.text);
        for (const c of atlas.characters)
          if (
            c.aliases.some((alias) =>
              new RegExp(
                '(?<![\\p{L}])' + alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])',
                'iu',
              ).test(scene.text + ' ' + (translation ?? '')),
            )
          )
            seenCharacters.add(c.id);
        return {
          sceneId: scene.id,
          speaker: character?.name,
          characterId: character?.id,
          text: scene.text,
          translation,
        };
      });
    const arrival = content.scenes.find(
      (scene) => seen.has(scene.id) && scene.layout === 'arrival',
    );
    const decisions = content.scenes
      .filter((scene) => scene.layout === 'choice' && seen.has(scene.id))
      .flatMap((scene) =>
        scene.choices
          .filter(
            (choice) =>
              state.choices.includes(choice.id) &&
              Object.entries(choice.setFlags).every(([key, value]) => state.flags[key] === value),
          )
          .map((choice) => choice.label),
      );
    return {
      number: run.number,
      slug: run.slug,
      route: run.route,
      title: content.manifest.title,
      setup: arrival ? (setting?.arrivalText ?? arrival.text) : undefined,
      recap: undefined as string | undefined,
      finished: content.scenes.some((s) => s.terminal && s.id === state.sceneId),
      decisions,
      evidence,
    };
  });
  const unlocked = (sources: z.infer<typeof Source>[]) =>
    sources.every((source) =>
      visible.get(source.packageId)?.has(source.sceneId + '\0' + source.text),
    );
  for (const chapter of chapters) {
    const run = runs.find((run) => run.number === chapter.number)!;
    const note = atlas.chapters.find((note) => note.packageId === run.content.manifest.id);
    if (note && unlocked(note.sources)) chapter.recap = note.recap;
  }
  const discoveries = atlas.discoveries
    .filter((row) => unlocked(row.sources))
    .map((row) => {
      row.characters.forEach((id) => seenCharacters.add(id));
      const last = runs
        .filter((run) => row.sources.some((source) => source.packageId === run.content.manifest.id))
        .at(-1)!;
      return {
        id: row.id,
        kind: row.kind,
        text: row.text,
        chapter: last.number,
        chapterTitle: last.content.manifest.title,
        characters: row.characters,
      };
    })
    .sort((a, b) => a.chapter - b.chapter);
  const resolved = new Set(
    atlas.discoveries.filter((row) => unlocked(row.sources)).flatMap((row) => row.resolves),
  );
  for (const discovery of discoveries) {
    if (!atlas.discoveries.find((row) => row.id === discovery.id)!.context) continue;
    const chapter = chapters.find((chapter) => chapter.number === discovery.chapter);
    if (chapter)
      chapter.recap = chapter.recap ? chapter.recap + ' ' + discovery.text : discovery.text;
  }
  const current = chapters.at(-1),
    currentRun = runs.at(-1);
  const updates = new Map<string, { name?: string; role?: string; description?: string }>();
  for (const discovery of discoveries)
    for (const update of atlas.discoveries.find((row) => row.id === discovery.id)!.updates)
      updates.set(update.character, { ...updates.get(update.character), ...update });
  const note = atlas.chapters.find((note) => note.packageId === currentRun?.content.manifest.id);
  return StoryResponse.parse({
    title: atlas.title,
    introduction: atlas.introduction,
    prologue: atlas.prologue,
    scope,
    route,
    current:
      current && currentRun
        ? {
            number: current.number,
            title: current.title,
            location:
              ((currentRun.content.schemaVersion === 4 || currentRun.content.schemaVersion === 5 || (currentRun.content.schemaVersion === 6 || (currentRun.content.schemaVersion === 7 || currentRun.content.schemaVersion === 8)))
                ? currentRun.content.lesson.settingVariants.find(
                    (v) => (currentRun.state.flags[v.when.flag] ?? false) === v.when.equals,
                  )?.location
                : undefined) ??
              (currentRun.content.schemaVersion === 2
                ? 'Олдер-Свитч · конечная остановка'
                : currentRun.content.lesson.presentation.location),
            context: current.recap ?? current.setup ?? atlas.introduction,
            goal: note?.goal ?? 'Продолжить разговор и записать только то, что удалось узнать.',
            finished: current.finished,
          }
        : null,
    chapters,
    discoveries: discoveries.filter((row) => row.kind !== 'question'),
    questions: discoveries.filter((row) => row.kind === 'question' && !resolved.has(row.id)),
    characters: atlas.characters
      .filter((c) => seenCharacters.has(c.id))
      .map((c) => ({
        id: c.id,
        name: updates.get(c.id)?.name ?? c.name,
        role: updates.get(c.id)?.role ?? c.role,
        description: updates.get(c.id)?.description ?? c.description,
        portrait: c.portrait,
        facts: discoveries.filter(
          (row) => row.kind !== 'question' && row.characters.includes(c.id),
        ),
        recent: chapters
          .flatMap((chapter) =>
            chapter.evidence
              .filter((row) => row.characterId === c.id)
              .map((row) => ({ ...row, chapter: chapter.number, chapterTitle: chapter.title })),
          )
          .slice(-3)
          .reverse(),
      })),
  });
}
