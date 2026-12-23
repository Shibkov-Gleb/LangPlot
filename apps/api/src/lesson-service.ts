// V8 compatibility: existing editions retain their original behavior.
import { Prisma } from '@prisma/client';
import {
  PlayablePackage,
  GameState,
  initialState,
  initialLessonState,
  PlayResponse,
  RunList,
  reviewDays,
  CourseResponse,freeLessonCount,
  MaterialsResponse,
  TheoryResponse,
  theoryNotes,
  reviewSkills,
  isStaff,
} from '@langplot/shared';
import { app } from './app.js';
import { db } from './db.js';
import { ApiError } from './errors.js';
import {markLesson} from './visits.js';
import { courseAccess,isFreeLesson,requireLessonPlayer } from './guest-lesson.js';
import { requireUser } from './session.js';
import { ownedPlay, playDto, assertMutablePlay } from './play-service.js';
import {
  getLesson,
  currentLastRow,
  getCourse,
  courseDetails,
  readCourseHistory,
  materialInfo,
  readyLessons,
  allLessons,
  inheritedFlags,
  lessonStudy,
  lessonAvailability,
  isCourseFinale,
} from './course-catalog.js';
import { withCourseReview } from './course-review.js';
import { assertLessonAccess, completedPackages, lessonAccess } from './lesson-access.js';
import { independentExample } from './language-support.js';
import {germanStoryImport,importFlags} from './story-import.js';

const json = (v: unknown) => v as Prisma.InputJsonValue;
async function version(content: PlayablePackage) {
  const m = content.manifest;
  const where = { packageId_version: { packageId: m.id, version: m.version } };
  const existing = await db.contentVersion.findUnique({ where });
  if (existing) return existing;
  await db.contentVersion.createMany({
    data: {
      packageId: m.id,
      version: m.version,
      language: m.language,
      level: m.level,
      status: m.status,
      data: json(content),
    },
    skipDuplicates: true,
  });
  return db.contentVersion.findUniqueOrThrow({ where });
}
async function newRun(
  userId: string,
  versionId: string,
  runNumber: number,
  content: PlayablePackage,
  reviewState?: GameState,
) {
  const lesson = [...readyLessons.values()].find(
    (l) => l.content.manifest.id === content.manifest.id,
  )!;
  const baseFlags=await inheritedFlags(lesson,userId);
  const storyImport=reviewState?.storyImport??(!reviewState?await germanStoryImport(lesson,userId,baseFlags):undefined);
  const flags = {...baseFlags,...importFlags(storyImport)};
  // Merged attempts retain their original history without becoming the next replay.
  let number = runNumber;
  while (true) {
    const key = { userId, contentVersionId: versionId, runNumber: number };
    await db.playthrough.createMany({
      data: {
        ...key,
        language: content.manifest.language,
        state: json(reviewState ?? {...initialLessonState(content, flags),...(storyImport?{storyImport}:{})}),
      },
      skipDuplicates: true,
    });
    const saved = await db.playthrough.findUniqueOrThrow({
      where: { userId_contentVersionId_runNumber: key },
      include: { contentVersion: true },
    });
    if (!saved.historyOnly && Boolean(GameState.parse(saved.state).flags['review.only']) === Boolean(reviewState))
      return saved;
    number++;
  }
}
export function registerLessonRoutes() {
  app.post('/api/plays/:id/review', requireLessonPlayer, async (req, res) => {
    const prev = await ownedPlay(String(req.params.id), req.user!.id, req.user!.role);
    assertMutablePlay(prev);
    const lesson = [...readyLessons.values()].find(
      (l) => l.content.manifest.id === prev.contentVersion.packageId,
    );
    const bound = PlayablePackage.parse(prev.contentVersion.data),
      s = GameState.parse(prev.state);
    if (
      !lesson ||
      !isCourseFinale(lesson) ||
      (bound.schemaVersion !== 4 && bound.schemaVersion !== 5 && (bound.schemaVersion !== 6 && (bound.schemaVersion !== 7 && bound.schemaVersion !== 8))) ||
      !bound.scenes.some((sc) => sc.id === s.sceneId && sc.terminal)
    )
      throw new ApiError(409, 'REVIEW_LOCKED', 'Сверка журнала откроется после финала сезона.');
    const current = await version(lesson.content),
      c = withCourseReview(PlayablePackage.parse(current.data), {
        ...s.flags,
        'review.only': true,
      });
    if ((c.schemaVersion !== 4 && c.schemaVersion !== 5 && (c.schemaVersion !== 6 && (c.schemaVersion !== 7 && c.schemaVersion !== 8)))) throw new ApiError(409, 'REVIEW_LOCKED', 'Повторение недоступно.');
    const skills = await db.skillState.findMany({
      where: { userId: prev.userId, language: prev.language, skillId: { in: reviewSkills(c) } },
      orderBy: [{ reviewDueAt: 'asc' }, { skillId: 'asc' }],
    });
    const due = skills.filter((k) => k.reviewDueAt && k.reviewDueAt <= new Date());
    const selected = (due.length ? due : skills.filter((k) => k.successes < k.attempts)).slice(
      0,
      2,
    );
    if (!selected.length)
      throw new ApiError(409, 'NO_REVIEW_ITEMS', 'В журнале пока нет ошибок для повторения.');
    const [first, ...rest] = selected.map((k) => 'review.' + k.skillId);
    const state = {
      ...initialState(c),
      flags: { ...s.flags, 'review.only': true },
      sceneId: first!,
      visited: [first!],
      reviewQueue: rest,
      journal: ['Повторение прежних записей из журнала дела.'],
    };
    const play = await newRun(prev.userId, current.id, prev.runNumber + 1, c, state);
    res.json(PlayResponse.parse({ play: playDto(play) }));
  });
  app.get('/api/courses/:language/:level', async (req, res) => {
    const course = getCourse(String(req.params.language), String(req.params.level));
    const lessons = [...readyLessons.values()].filter(l=>l.course===course);
    const access=await courseAccess(req);
    const details=courseDetails(course,await readCourseHistory(lessons,(req.user??req.guest)?.id),!!req.user&&isStaff(req.user.role));
    if(access!=='full'){
      details.archiveAvailable=false;
      for(const row of details.lessons){
        if(!row.slug || row.number<=freeLessonCount)continue;
        for(const target of [row,...(row.routeLessons??[])]){
          target.gate=access==='guest'?'register':'subscribe';
          target.locked=true;
          target.lockReason=access==='guest'?'Нужна регистрация':'Нужна подписка';
          target.replayFrom=null;
          target.theoryOpen=false;
          delete target.topics;
        }
      }
    }
    res.json(CourseResponse.parse({...details,access}));
  });
  app.get('/api/materials', requireUser, async (req, res) => {
    const access=await courseAccess(req);
    const lessons = [...allLessons.values()].filter(l=>access==='full'||isFreeLesson(l));
    const histories = await readCourseHistory(lessons, req.user!.id);
    res.json(
      MaterialsResponse.parse({
        lessons: lessons.flatMap((l) => {
          const completed = histories.get(l.content.manifest.id)?.completed;
          return completed ? [materialInfo(l, completed.content)] : [];
        }),
      }),
    );
  });
  app.get('/api/lessons/:slug/theory', requireLessonPlayer, async (req, res) => {
    const selected =
      typeof req.query.playId === 'string'
        ? await ownedPlay(req.query.playId, req.user!.id, req.user!.role)
        : undefined;
    const lesson = resolveLesson(String(req.params.slug), selected?.contentVersion.packageId);
    if (selected && selected.contentVersion.packageId !== lesson.content.manifest.id)
      throw new ApiError(404, 'PLAY_NOT_FOUND', 'Прохождение не относится к этому уроку.');
    const histories = await readCourseHistory([lesson], req.user!.id);
    const history = histories.get(lesson.content.manifest.id);
    const access = await lessonAccess(lesson, req.user!.id, req.user!.role);
    if (!history?.completed && access.locked)
      throw new ApiError(403, 'LESSON_LOCKED', access.lockReason!);
    const content = selected
      ? PlayablePackage.parse(selected.contentVersion.data)
      : (history?.completed?.content ?? history?.latest?.content ?? lesson.content);
    const completed = selected
      ? content.scenes.some((s) => s.terminal && s.id === GameState.parse(selected.state).sceneId)
      : !!history?.completed;
    res.json(
      TheoryResponse.parse({
        ...materialInfo(lesson, content),
        completed,
        ...access,
        notes: theoryNotes(content).map((note) =>
          completed
            ? note
            : {
                ...note,
                example:
                  note.kind === 'word'
                    ? independentExample(
                        note.title,
                        note.meaning,
                        content.manifest.language,
                        content.manifest.level,
                        content.manifest.id,
                      )
                    : undefined,
              },
        ),
        ...lessonStudy(lesson.slug, content),
      }),
    );
  });
  app.post('/api/lessons/:slug/plays', requireLessonPlayer, async (req, res) => {
    const lesson = resolveLesson(String(req.params.slug));
    await assertLessonAccess(lesson, req.user!.id, req.user!.role);
    if (lesson.archived)
      throw new ApiError(
        409,
        'EDITION_ARCHIVED',
        'Прежние прохождения доступны в архиве. Начните новую редакцию на странице курса.',
      );
    const {language,level}=lesson.course;
    if(req.guest) {
      await db.user.updateMany({where:{id:req.guest.id,demoKey:req.guest.demoKey},data:{language,level}});
    }else if(req.user!.language!==language||req.user!.level!==level){
      await db.user.update({where:{id:req.user!.id},data:{language,level}});
    }
    const latest = await db.playthrough.findFirst({
      where: { userId: req.user!.id, historyOnly:false, contentVersion: { packageId: lesson.content.manifest.id } },
      orderBy: [{ createdAt: 'desc' }, { runNumber: 'desc' }],
      include: { contentVersion: true },
    });
    if (latest) {
      await markLesson(req,lesson,latest,'lesson');
      res.json(PlayResponse.parse({ play: playDto(latest) }));
      return;
    }
    const v = await version(lesson.content);
    const play = await newRun(req.user!.id, v.id, 1, PlayablePackage.parse(v.data));
    await markLesson(req,lesson,play,'lesson');
    res.json(PlayResponse.parse({ play: playDto(play) }));
  });
  app.get('/api/lessons/:slug/runs', requireLessonPlayer, async (req, res) => {
    const explicit=typeof req.query.playId==='string'?await ownedPlay(req.query.playId,req.user!.id,req.user!.role):undefined;
    const lesson = resolveLesson(String(req.params.slug), explicit?.contentVersion.packageId);
    if(explicit&&explicit.contentVersion.packageId!==lesson.content.manifest.id)throw new ApiError(404,'PLAY_NOT_FOUND','Прохождение не относится к этому уроку.');
    await assertLessonAccess(lesson, req.user!.id, req.user!.role);
    const plays = await db.playthrough.findMany({
      where: { userId: req.user!.id, contentVersion: { packageId: lesson.content.manifest.id } },
      orderBy: [{historyOnly:'asc'},{ createdAt: 'desc' }],
      include: { contentVersion: true },
    });
    const runs = plays.map((p) => {
      const s = GameState.parse(p.state),
        c = PlayablePackage.parse(p.contentVersion.data);
      return {
        id: p.id,
        runNumber: p.runNumber,
        finished: c.scenes.some((sc) => sc.id === s.sceneId && sc.terminal),
        decision: s.journal.at(-1) ?? null,
        ticket:
          (c.schemaVersion !== 2 && !((c.schemaVersion === 7 || c.schemaVersion === 8)&&c.lesson.interaction==='last-row')) || s.flags[c.schemaVersion===2?c.lesson.ticketFlag:c.lesson.decisionFlag] === undefined
            ? null
            : s.flags[c.schemaVersion===2?c.lesson.ticketFlag:c.lesson.decisionFlag]
              ? 'lev'
              : 'owen',
      };
    });
    const { language, level, title } = lesson.course;
    const selectedId = typeof req.query.playId === 'string' ? req.query.playId : undefined;
    const newest = selectedId ? plays.find((p) => p.id === selectedId) : plays.find(p=>!p.historyOnly),
      flags = newest ? GameState.parse(newest.state).flags : {};
    const route = lesson.route ?? (flags['story.route-f'] ? 'F' : 'D');
    const next = [...readyLessons.values()].find(
      (l) =>
        l.course === lesson.course &&
        l.number === lesson.number + 1 &&
        (!l.route || l.route === route),
    );
    const completed =
      next && !isStaff(req.user!.role)
        ? await completedPackages(
            req.user!.id,
            [...readyLessons.values()]
              .filter((l) => l.course === lesson.course)
              .map((l) => l.content.manifest.id),
          )
        : new Set<string>();
    const nextOpen = next && (isFreeLesson(next)||await courseAccess(req)==='full') && !lessonAvailability(next, completed, isStaff(req.user!.role)).locked;
    res.json(
      RunList.parse({
        runs,
        course: {
          language,
          level,
          title,
          edition: lesson.course.edition,
          archived: !!lesson.archived,
          number: lesson.number,
          finale: isCourseFinale(lesson),
          nextLesson: nextOpen
            ? { slug: next.slug, title: next.content.manifest.title }
            : undefined,
        },
      }),
    );
  });
  app.post('/api/plays/:id/replay', requireLessonPlayer, async (req, res) => {
    const prev = await ownedPlay(String(req.params.id), req.user!.id, req.user!.role);
    assertMutablePlay(prev);
    const lesson = [...readyLessons.values()].find(
      (l) => l.content.manifest.id === prev.contentVersion.packageId,
    );
    if (!lesson) throw new ApiError(400, 'NOT_A_LESSON', 'Это не прохождение урока.');
    const bound = PlayablePackage.parse(prev.contentVersion.data);
    if (!bound.scenes.some((s) => s.terminal && s.id === GameState.parse(prev.state).sceneId))
      throw new ApiError(409, 'LESSON_IN_PROGRESS', 'Сначала завершите этот урок.');
    const current = await version(lesson.content);
    const play = await newRun(
      prev.userId,
      current.id,
      prev.runNumber + 1,
      PlayablePackage.parse(current.data),
    );
    await markLesson(req,lesson,play,'lesson');
    res.json(PlayResponse.parse({ play: playDto(play) }));
  });
}

// The public trial URL follows the live edition. Only an owned legacy run selects the archive.
function resolveLesson(slug: string, savedPackage?: string) {
  if (slug !== 'last-row') return getLesson(slug);
  if (savedPackage && savedPackage === getLesson(slug).content.manifest.id) return getLesson(slug);
  return currentLastRow();
}

export async function recordLessonAttempt(
  tx: Prisma.TransactionClient,
  play: { id: string; userId: string; language: string },
  requestId: string,
  skillId: string,
  label: string,
  success: boolean,
  isReview: boolean,
) {
  const now = new Date(),
    observation = { skillId, outcome: success ? 'success' : 'practice', note: label };
  await tx.learningAttempt.create({
    data: {
      userId: play.userId,
      language: play.language,
      sourceId: 'lesson:' + play.id + ':' + requestId,
      observations: json([observation]),
    },
  });
  const key = { userId: play.userId, language: play.language, skillId };
  const skill = await tx.skillState.upsert({
    where: { userId_language_skillId: key },
    create: {
      ...key,
      attempts: 1,
      successes: success ? 1 : 0,
      ...(/^(?:a1|b1|(?:de|es)\.(?:a1|a2|b1))\.v\d{2}\.\d{2}$/.test(skillId)
        ? { reviewDueAt: new Date(now.getTime() + 86400000) }
        : {}),
    },
    update: { attempts: { increment: 1 }, successes: { increment: success ? 1 : 0 } },
  });
  if (!success) {
    await tx.skillState.update({
      where: { id: skill.id },
      data: { reviewStage: 0, reviewDueAt: new Date(now.getTime() + 86400000) },
    });
  } else if (isReview && skill.reviewDueAt && skill.reviewDueAt <= now) {
    const stage = skill.reviewStage + 1,
      next = reviewDays[stage],
      last = reviewDays[skill.reviewStage] ?? 1;
    await tx.skillState.update({
      where: { id: skill.id },
      data: {
        reviewStage: stage,
        reviewDueAt: next ? new Date(now.getTime() + (next - last) * 86400000) : null,
      },
    });
  }
}
