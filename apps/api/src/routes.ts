import { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  ActionInput,
  CatalogResponse,
  ContentPackage,
  GameState,
  Language,
  PlayResponse,
  ProfileResponse,
  ProfileSettings,
  ProgressResponse,
  Selection,
  languageNames,
  catalogLevels,
  isStaff,
  transition,
  lessonTransition,
  lessonActionChoice,
  lessonPhoneMode,
  lessonScene,
  reviewSkills,
  supportedExercise,
  courseVocabularyRange,
} from '@langplot/shared';
import { registerAccountRoutes } from './admin-routes.js';
import { registerMarketingRoutes } from './marketing-routes.js';
import { registerSupportRoutes } from './support-routes.js';
import { app } from './app.js';
import { db } from './db.js';
import { ApiError } from './errors.js';
import {markLesson} from './visits.js';
import { livePackage,courseAccess,requireLessonPlayer } from './guest-lesson.js';
import { profile, requireUser } from './session.js';
import { ownedPlay, playDto, assertMutablePlay } from './play-service.js';
import { recordLessonAttempt, registerLessonRoutes } from './lesson-service.js';
import{phoneCompleted}from'./phone-service.js';
import { courses, readyLessons, courseDetails, readCourseHistory } from './course-catalog.js';
import { myCourses } from './my-courses.js';
import { withCourseReview } from './course-review.js';
import { registerStoryRoutes } from './story-service.js';
import { registerArchiveRoutes } from './archive-service.js';
import { registerBillingRoutes } from './billing-routes.js';
import { DashboardFilter } from '@langplot/shared';
import { learnerProgress } from './learner-progress.js';

const json = (value: unknown) => value as Prisma.InputJsonValue;
export function registerCoreRoutes() {
  registerBillingRoutes();
  registerAccountRoutes();
  registerMarketingRoutes();
  registerSupportRoutes();
  registerLessonRoutes();
  registerStoryRoutes();
  registerArchiveRoutes();
  app.get('/api/catalog', async (req, res) => {
    const history = await readCourseHistory([...readyLessons.values()], (req.user??req.guest)?.id);
    res.json(
      CatalogResponse.parse({
        worlds: Language.options.map((language) => ({
          language,
          name: languageNames[language],
          levels: catalogLevels.map((level) => {
            const course = courses.find((c) => c.language === language && c.level === level);
            if (!course) return { level, status: 'preparing' };
            const { lessons } = courseDetails(course, history);
            const first = lessons.find((l) => l.slug);
            return {
              level,
              status: first ? 'available' : 'preparing',
              course: {
                title: course.title,
                lessonCount: lessons.length,
                vocabulary: courseVocabularyRange([...readyLessons.values()]
                  .filter((lesson) => lesson.course === course)
                  .map((lesson) => ({ route: lesson.route, notes: lesson.content.lesson.notes }))),
              },
              lesson: first
                ? {
                    slug: first.slug,
                    title: first.title,
                    started: first.status !== 'ready',
                    completed: first.completed,
                  }
                : undefined,
            };
          }),
        })),
      }),
    );
  });
  app.get('/api/guest/courses',async (req,res)=>{
    const who=req.user??req.guest;
    const access=await courseAccess(req);
    res.json(who ? {...await myCourses(who.id,isStaff(who.role)),access}:{courses:[],access});
  });
  app.get('/api/my-courses', requireUser, async (req, res) => {
    res.json({...await myCourses(req.user!.id, isStaff(req.user!.role)),access:await courseAccess(req)});
  });
  app.post('/api/my-courses', requireUser, async (req, res) => {
    const selection = Selection.parse(req.body);
    const course = courses.find(
      (c) => c.language === selection.language && c.level === selection.level,
    );
    if (
      !course ||
      !catalogLevels.some((level) => level === selection.level) ||
      ![...readyLessons.values()].some((l) => l.course === course)
    )
      throw new ApiError(409, 'COURSE_NOT_AVAILABLE', 'Этот курс ещё в разработке.');
    const user = await db.$transaction(async (tx) => {
      await tx.courseEnrollment.createMany({
        data: { userId: req.user!.id, ...selection },
        skipDuplicates: true,
      });
      return tx.user.update({ where: { id: req.user!.id }, data: selection });
    });
    res.json(ProfileResponse.parse({ user: profile(user) }));
  });
  app.patch('/api/profile', requireUser, async (req, res) => {
    const settings = ProfileSettings.parse(req.body);
    const user = await db.user.update({ where: { id: req.user!.id }, data: settings });
    res.json(ProfileResponse.parse({ user: profile(user) }));
  });
  app.put('/api/profile/selection', requireUser, async (req, res) => {
    const data = Selection.parse(req.body);
    const available = [...readyLessons.values()].some(
      (l) => l.course.language === data.language && l.course.level === data.level,
    );
    const user = await db.$transaction(async (tx) => {
      if (available)
        await tx.courseEnrollment.createMany({
          data: { userId: req.user!.id, ...data },
          skipDuplicates: true,
        });
      return tx.user.update({ where: { id: req.user!.id }, data });
    });
    res.json(ProfileResponse.parse({ user: profile(user) }));
  });
  app.get('/api/plays/:id', requireLessonPlayer, async (req, res) => {
    res.json(
      PlayResponse.parse({
        play: playDto(await ownedPlay(String(req.params.id), req.user!.id, req.user!.role)),
      }),
    );
  });
  app.post('/api/plays/:id/actions', requireLessonPlayer, async (req, res) => {
    const input = ActionInput.parse(req.body);
    const id = String(req.params.id);
    const current = await ownedPlay(id, req.user!.id, req.user!.role);
    assertMutablePlay(current);
    const replay = await db.playEvent.findUnique({
      where: { playthroughId_requestId: { playthroughId: id, requestId: input.requestId } },
    });
    if (replay) {
      if (JSON.stringify(ActionInput.parse(replay.input)) !== JSON.stringify(input))
        throw new ApiError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'Этот идентификатор уже использован для другого действия.',
        );
      res.json(PlayResponse.parse(replay.result));
      return;
    }
    if (current.revision !== input.revision)
      throw new ApiError(
        409,
        'REVISION_CONFLICT',
        'Сохранение изменилось в другой вкладке. Загрузите актуальную сцену.',
      );
    const parsedContent = ContentPackage.parse(current.contentVersion.data);
    const state = GameState.parse(current.state);
    const content =
      parsedContent.schemaVersion === 1
        ? parsedContent
        : withCourseReview(parsedContent, state.flags);
    try {
      const result = await db.$transaction(async (tx) => {
        let nextState;
        let kind = 'choice';
        if (content.schemaVersion !== 1) {
          const scene = lessonScene(content, state.sceneId);
          const choice = lessonActionChoice(content, state, input.choiceId);
          if (!scene || !choice)
            throw new ApiError(400, 'INVALID_CHOICE', 'Этот выбор недоступен в текущей сцене.');
          const hasExchange = scene.layout!=='phone'||await phoneCompleted(tx,id,content,state);
          if (!hasExchange)
            throw new ApiError(409, 'CHAT_REQUIRED', 'Сначала ответьте собеседнику.');
          const due =
            choice.target === content.lesson.gate && !state.reviewQueue
              ? await tx.skillState.findMany({
                  where: {
                    userId: current.userId,
                    language: current.language,
                    skillId: {
                      in: reviewSkills(content),
                    },
                    reviewDueAt: { lte: new Date() },
                  },
                  orderBy: [{ reviewDueAt: 'asc' }, { skillId: 'asc' }],
                  take: 2,
                })
              : [];
          try {
            nextState = lessonTransition(
              content,
              state,
              input.choiceId,
              due.map((s) => s.skillId),
              hasExchange,
            );
          } catch {
            throw new ApiError(400, 'INVALID_CHOICE', 'Этот выбор недоступен в текущей сцене.');
          }
          if (scene.exercise && !state.exerciseResult && supportedExercise(content, state)) kind = 'guided-practice';
          if (scene.exercise && !state.exerciseResult && !supportedExercise(content, state)) {
            kind = scene.exercise.review ? 'review' : 'exercise';
            await recordLessonAttempt(
              tx,
              current,
              input.requestId,
              scene.exercise.skill,
              choice.label,
              choice.id === scene.exercise.correct,
              scene.exercise.review,
            );
          }
        } else {
          try {
            nextState = transition(content, state, input.choiceId);
          } catch {
            throw new ApiError(400, 'INVALID_CHOICE', 'Этот выбор недоступен в текущей сцене.');
          }
        }
        const updated = await tx.playthrough.updateMany({
          where: { id, historyOnly:false, userId: req.user!.id, revision: input.revision, contentVersionId: current.contentVersionId },
          data: { state: json(nextState), revision: { increment: 1 } },
        });
        if (updated.count !== 1)
          throw new ApiError(
            409,
            'REVISION_CONFLICT',
            'Сохранение уже изменилось. Загрузите актуальную сцену.',
          );
        // The guarded update changes only state and revision in the response.
        // Reuse the pinned package instead of fetching and parsing it twice per click.
        const saved = { ...current, state: nextState, revision: current.revision + 1 };
        const result = PlayResponse.parse({ play: playDto(saved, parsedContent) });
        await tx.playEvent.create({
          data: {
            playthroughId: id,
            requestId: input.requestId,
            kind,
            fromScene: state.sceneId,
            toScene: nextState.sceneId,
            terminal: content.scenes.some((s) => s.id === nextState.sceneId && s.terminal),
            correct:
              content.schemaVersion !== 1 &&
              !state.exerciseResult &&
              !supportedExercise(content, state) &&
              lessonScene(content, state.sceneId)?.exercise
                ? lessonScene(content, state.sceneId)!.exercise!.correct === input.choiceId
                : null,
            input: json(input),
            result: json(result),
          },
        });
        return result;
      });
      if(content.schemaVersion!==1 && req.guest){
        const scene=lessonScene(content,state.sceneId);
        const next=lessonScene(content,result.play.state.sceneId);
        const milestones:string[]=[];
        if(!current.revision)milestones.push('action');
        if(scene?.exercise && !state.exerciseResult)milestones.push('response');
        if(next?.layout==='phone') milestones.push('phone');
        if(next?.terminal)milestones.push('complete');
        await markLesson(req,livePackage(current.contentVersion.packageId),current,...milestones);
      }
      res.json(result);
    } catch (error) {
      const retry = await db.playEvent.findUnique({
        where: { playthroughId_requestId: { playthroughId: id, requestId: input.requestId } },
      });
      if (retry && JSON.stringify(ActionInput.parse(retry.input)) === JSON.stringify(input)) {
        res.json(PlayResponse.parse(retry.result));
        return;
      }
      throw error;
    }
  });
  app.get('/api/progress', requireUser, async (req, res) => {
    const language = Language.parse(req.query.language ?? req.user!.language);
    const [technicalAttempts, skills] = await Promise.all([
      db.learningAttempt.count({
        where: { userId: req.user!.id, language, NOT: { sourceId: { startsWith: 'lesson:' } } },
      }),
      db.skillState.findMany({
        where: { userId: req.user!.id, language },
        select: { skillId: true, successes: true, attempts: true },
      }),
    ]);
    const objectiveNames = new Map(
      [...readyLessons.values()]
        .filter((l) => l.course.language === language)
        .flatMap((l) => l.content.learningObjectives.map((o) => [o.id, o.description] as const)),
    );
    res.json(
      ProgressResponse.parse({
        technicalAttempts,
        skills: skills.map((s) => ({
          ...s,
          description: objectiveNames.get(s.skillId),
        })),
        publishedCourses: new Set(
          [...readyLessons.values()]
            .filter((l) => l.course.language === language)
            .map((l) => l.course.level),
        ).size,
      }),
    );
  });
  app.get('/api/progress/dashboard', requireUser, async (req, res) => {
    res.json(await learnerProgress(req.user!, DashboardFilter.parse(req.query)));
  });
}
