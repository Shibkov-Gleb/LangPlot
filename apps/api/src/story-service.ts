import {
  GameState,
  PlayablePackage,
  storyProjection,
  selectStoryTimeline,
  PrologueResponse,
  PrologueInput,
  type TimedStoryRun,
  languageNames,
} from '@langplot/shared';
import { app } from './app.js';
import { db } from './db.js';
import { requireUser } from './session.js';
import { courseAccess,isFreeLesson,requireStudent,requireLessonPlayer } from './guest-lesson.js';
import { ownedPlay } from './play-service.js';
import { getCourse, allLessons } from './course-catalog.js';
import { ApiError } from './errors.js';
import { translateStoryLine } from './language-support.js';
import { courseAtlas } from './story-atlas.js';
function prologueConfig(play: Awaited<ReturnType<typeof ownedPlay>>) {
  const lesson = [...allLessons.values()].find(
    (l) => l.content.manifest.id === play.contentVersion.packageId,
  );
  if (
    !lesson ||
    lesson.number !== 1 ||
    !(lesson.course.prologue || (lesson.course.language === 'en' && lesson.course.level === 'A2'))
  )
    throw new ApiError(404, 'PROLOGUE_NOT_FOUND', 'Вступление находится в первом уроке курса.');
  const atlas = courseAtlas(lesson.course.language, lesson.course.level, lesson.course.edition)!;
  const key = {
    userId: play.userId,
    language: lesson.course.language,
    level: lesson.course.level,
    edition: lesson.course.edition,
  };
  return { lesson, atlas, key };
}
async function prologue(play: Awaited<ReturnType<typeof ownedPlay>>) {
  const { lesson, atlas, key } = prologueConfig(play);
  const entrySceneId = PlayablePackage.parse(play.contentVersion.data).entrySceneId;
  const progress = await db.courseOnboarding.findUnique({
    where: { userId_language_level_edition: key },
  });
  const state = GameState.parse(play.state);
  const earlier =
    state.sceneId === entrySceneId && !progress?.completedAt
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
    state.sceneId !== entrySceneId ||
    state.visited.length > 1 ||
    earlier.some((run) => {
      const s = GameState.parse(run.state);
      return s.sceneId !== entrySceneId || s.visited.length > 1;
    });
  return PrologueResponse.parse({
    title: atlas.title,
    courseLabel: languageNames[lesson.course.language] + ' ' + lesson.course.level,
    edition: lesson.course.edition,
    pages: atlas.prologue,
    required: !progress?.completedAt && !alreadyPlayed,
    progress: {
      page: Math.min(progress?.page ?? 0, atlas.prologue.length - 1),
      revision: progress?.revision ?? 0,
      completed: !!progress?.completedAt,
    },
  });
}
async function story(
  userId: string,
  language: string,
  level: string,
  limited:boolean,
  selected?: Awaited<ReturnType<typeof ownedPlay>>,
) {
  const selectedLesson =
    selected &&
    [...allLessons.values()].find(
      (l) => l.content.manifest.id === selected.contentVersion.packageId,
    );
  const course = selectedLesson ? selectedLesson.course : getCourse(language, level);
  const currentAtlas = courseAtlas(language, level, course.edition);
  if (!currentAtlas)
    throw new ApiError(404, 'STORY_NOT_AVAILABLE', 'Для этого курса журнал ещё не подготовлен.');
  const lessons = [...allLessons.values()].filter((lesson) => lesson.course === course && (!limited||isFreeLesson(lesson)));
  const packageIds = lessons.map((lesson) => lesson.content.manifest.id);
  if (selected && !packageIds.includes(selected.contentVersion.packageId))
    throw new ApiError(404, 'STORY_NOT_AVAILABLE', 'Для этого курса журнал ещё не подготовлен.');
  const stored = await db.playthrough.findMany({
    where: { userId, OR:[{historyOnly:false},...(selected?[{id:selected.id}]:[])], contentVersion: { packageId: { in: packageIds } } },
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
  const firstLesson = lessons.find((l) => l.number === 1);
  const first =
    selected?.contentVersion.packageId === firstLesson?.content.manifest.id
      ? selected
      : stored.find(
          (run) =>
            run.contentVersion.packageId === firstLesson?.content.manifest.id &&
            GameState.parse(run.state).sceneId === firstLesson?.content.entrySceneId,
        );
  if (
    first &&
    (course.prologue || (language === 'en' && level === 'A2')) &&
    (await prologue(first)).required
  )
    runs = runs.filter((run) => run.id !== first.id);
  const current = selected ? runs.find((run) => run.id === selected.id) : undefined;
  if (selected && !current) return storyProjection(currentAtlas, [], translateStoryLine, 'play');
  const timeline = selectStoryTimeline(runs, current);
  return storyProjection(
    currentAtlas,
    timeline.runs,
    translateStoryLine,
    selected ? 'play' : 'course',
    timeline.route,
  );
}
export function registerStoryRoutes() {
  app.get('/api/courses/:language/:level/story', requireStudent, async (req, res) => {
    const course = getCourse(String(req.params.language), String(req.params.level));
    res.json(await story(req.user!.id, course.language, course.level,await courseAccess(req)!=='full'));
  });
  app.get('/api/plays/:id/story', requireLessonPlayer, async (req, res) => {
    const play = await ownedPlay(String(req.params.id), req.user!.id, req.user!.role);
    const content = PlayablePackage.safeParse(play.contentVersion.data);
    if (!content.success)
      throw new ApiError(404, 'STORY_NOT_AVAILABLE', 'Для этого курса журнал ещё не подготовлен.');
    res.json(
      await story(req.user!.id, content.data.manifest.language, content.data.manifest.level,await courseAccess(req)!=='full', play),
    );
  });
  app.get('/api/plays/:id/prologue', requireLessonPlayer, async (req, res) => {
    res.json(await prologue(await ownedPlay(String(req.params.id), req.user!.id, req.user!.role)));
  });
  app.patch('/api/plays/:id/prologue', requireLessonPlayer, async (req, res) => {
    const input = PrologueInput.parse(req.body);
    const play = await ownedPlay(String(req.params.id), req.user!.id, req.user!.role);
    await prologue(play); // Also guards the course before any write.
    const { atlas, key } = prologueConfig(play);
    if (
      input.page >= atlas.prologue.length ||
      (input.completed && input.page !== atlas.prologue.length - 1)
    )
      throw new ApiError(400, 'INVALID_PROLOGUE_PAGE', 'Такой страницы вступления нет.');
    await db.$transaction(async (tx) => {
      await tx.courseOnboarding.createMany({ data: key, skipDuplicates: true });
      const existing = await tx.courseOnboarding.findUniqueOrThrow({
        where: { userId_language_level_edition: key },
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
