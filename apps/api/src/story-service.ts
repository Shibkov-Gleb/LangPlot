import {
  GameState,
  PlayablePackage,
  storyProjection,
  selectStoryTimeline,
  PrologueResponse,
  PrologueInput,
  type TimedStoryRun,
} from '@langplot/shared';
import { app } from './app.js';
import { db } from './db.js';
import { requireUser } from './session.js';
import { requireLessonPlayer } from './guest-lesson.js';
import { ownedPlay } from './play-service.js';
import { readyLessons } from './course-catalog.js';
import { ApiError } from './errors.js';
import { translateStoryLine } from './language-support.js';
import { storyAtlas as atlas } from './story-atlas.js';

const lessons = [...readyLessons.values()].filter(
  (lesson) => lesson.course.language === 'en' && lesson.course.level === 'A2',
);
const packageIds = lessons.map((lesson) => lesson.content.manifest.id);
const identity = { language: 'en', level: 'A2' };
const onboardingKey = (userId: string) => ({ userId, ...identity });
async function prologue(play: Awaited<ReturnType<typeof ownedPlay>>) {
  if (play.contentVersion.packageId !== 'langplot.en.a2.last-row')
    throw new ApiError(404, 'PROLOGUE_NOT_FOUND', 'Вступление находится в первом уроке курса.');
  const progress = await db.courseOnboarding.findUnique({
    where: { userId_language_level: onboardingKey(play.userId) },
  });
  const state = GameState.parse(play.state);
  const earlier =
    state.sceneId === 'arrival' && !progress?.completedAt
      ? await db.playthrough.findMany({
          where: {
            userId: play.userId,
            contentVersion: { packageId: play.contentVersion.packageId },
            id: { not: play.id },
          },
          select: { state: true },
        })
      : [];
  const alreadyPlayed =
    state.sceneId !== 'arrival' ||
    state.visited.length > 1 ||
    earlier.some((run) => {
      const s = GameState.parse(run.state);
      return s.sceneId !== 'arrival' || s.visited.length > 1;
    });
  return PrologueResponse.parse({
    title: atlas.title,
    pages: atlas.prologue,
    required: !progress?.completedAt && !alreadyPlayed,
    progress: {
      page: Math.min(progress?.page ?? 0, atlas.prologue.length - 1),
      revision: progress?.revision ?? 0,
      completed: !!progress?.completedAt,
    },
  });
}
async function story(userId: string, selected?: Awaited<ReturnType<typeof ownedPlay>>) {
  if (selected && !packageIds.includes(selected.contentVersion.packageId))
    throw new ApiError(404, 'STORY_NOT_AVAILABLE', 'Для этого курса журнал ещё не подготовлен.');
  const stored = await db.playthrough.findMany({
    where: { userId, contentVersion: { packageId: { in: packageIds } } },
    include: { contentVersion: true },
  });
  let runs: TimedStoryRun[] = stored.map((run) => {
    const lesson = lessons.find(
      (lesson) => lesson.content.manifest.id === run.contentVersion.packageId,
    )!;
    return {
      id: run.id,
      createdAt: run.createdAt,
      updatedAt: run.updatedAt,
      slug: lesson.slug,
      number: lesson.number,
      route: lesson.route,
      content: PlayablePackage.parse(run.contentVersion.data),
      state: GameState.parse(run.state),
    };
  });
  const first =
    selected?.contentVersion.packageId === 'langplot.en.a2.last-row'
      ? selected
      : stored.find(
          (run) =>
            run.contentVersion.packageId === 'langplot.en.a2.last-row' &&
            GameState.parse(run.state).sceneId === 'arrival',
        );
  if (first && (await prologue(first)).required) runs = runs.filter((run) => run.id !== first.id);
  const current = selected ? runs.find((run) => run.id === selected.id) : undefined;
  if (selected && !current) return storyProjection(atlas, [], translateStoryLine, 'play');
  const timeline = selectStoryTimeline(runs, current);
  return storyProjection(
    atlas,
    timeline.runs,
    translateStoryLine,
    selected ? 'play' : 'course',
    timeline.route,
  );
}
export function registerStoryRoutes() {
  app.get('/api/courses/:language/:level/story', requireUser, async (req, res) => {
    if (String(req.params.language) !== 'en' || String(req.params.level).toUpperCase() !== 'A2')
      throw new ApiError(404, 'STORY_NOT_AVAILABLE', 'Для этого курса журнал ещё не подготовлен.');
    res.json(await story(req.user!.id));
  });
  app.get('/api/plays/:id/story', requireLessonPlayer, async (req, res) => {
    res.json(
      await story(
        req.user!.id,
        await ownedPlay(String(req.params.id), req.user!.id, req.user!.role),
      ),
    );
  });
  app.get('/api/plays/:id/prologue', requireLessonPlayer, async (req, res) => {
    res.json(await prologue(await ownedPlay(String(req.params.id), req.user!.id, req.user!.role)));
  });
  app.patch('/api/plays/:id/prologue', requireLessonPlayer, async (req, res) => {
    const input = PrologueInput.parse(req.body);
    const play = await ownedPlay(String(req.params.id), req.user!.id, req.user!.role);
    await prologue(play); // Also guards the course before any write.
    if (
      input.page >= atlas.prologue.length ||
      (input.completed && input.page !== atlas.prologue.length - 1)
    )
      throw new ApiError(400, 'INVALID_PROLOGUE_PAGE', 'Такой страницы вступления нет.');
    await db.$transaction(async (tx) => {
      const key = onboardingKey(play.userId);
      await tx.courseOnboarding.createMany({ data: key, skipDuplicates: true });
      const existing = await tx.courseOnboarding.findUniqueOrThrow({
        where: { userId_language_level: key },
      });
      const result = await tx.courseOnboarding.updateMany({
        where: { ...key, revision: input.revision },
        data: {
          page: input.page,
          revision: { increment: 1 },
          completedAt: existing.completedAt ?? (input.completed ? new Date() : null),
        },
      });
      if (!result.count)
        throw new ApiError(
          409,
          'PROLOGUE_CONFLICT',
          'Вступление уже открыто в другой вкладке. Обновляем страницу.',
        );
    });
    res.json(await prologue(play));
  });
}
