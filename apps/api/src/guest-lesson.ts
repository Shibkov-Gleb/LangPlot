import type { NextFunction, Request, Response } from 'express';
import type { Prisma, User } from '@prisma/client';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { currentLastRow, readyLessons, type ReadyLesson } from './course-catalog.js';
import { GameState, freeLessonCount, isStaff, PhoneSession } from '@langplot/shared';
import { hasCourseAccess } from './billing-service.js';

export const guestPrefix = 'guest-lesson:';
export const guestSlug = 'last-row';
export function isLessonGuest(user: User) {
  return (
    user.role === 'USER' &&
    !user.email &&
    !user.passwordHash &&
    user.demoKey?.startsWith(guestPrefix)
  );
}

export async function courseAccess(req: Request) {
  if (req.guest || !req.user) return 'guest' as const;
  return isStaff(req.user.role) || (await hasCourseAccess(req.user))
    ? ('full' as const)
    : ('free' as const);
}
export function isFreeLesson(lesson?: ReadyLesson) {
  return !!lesson && !lesson.archived && lesson.number >= 1 && lesson.number <= freeLessonCount;
}
export function livePackage(id: string) {
  return [...readyLessons.values()].find((l) => l.content.manifest.id === id);
}
export function requireStudent(req: Request, _res: Response, next: NextFunction) {
  if (!req.user && req.guest) req.user = req.guest;
  if (!req.user) throw new ApiError(401, 'UNAUTHENTICATED', 'Откройте урок или войдите в аккаунт.');
  next();
}
export async function requireLessonPlayer(req: Request, res: Response, next: NextFunction) {
  const who = req.user ?? req.guest;
  if (!who) return requireStudent(req, res, next);
  const access = await courseAccess(req);
  if (access !== 'full') {
    const slug = req.params.slug ? String(req.params.slug) : null;
    const current =
      slug === 'last-row' ? currentLastRow() : slug ? readyLessons.get(slug) : undefined;
    const playId = req.params.id ?? req.query.playId;
    const play =
      typeof playId === 'string'
        ? await db.playthrough.findFirst({
            where: { id: playId, userId: who.id },
            select: { contentVersion: { select: { packageId: true } } },
          })
        : undefined;
    if (
      (slug && !isFreeLesson(current)) ||
      (!slug && !play) ||
      (playId !== undefined && (!play || !isFreeLesson(livePackage(play.contentVersion.packageId))))
    ) {
      if (access === 'guest')
        throw new ApiError(
          403,
          'GUEST_LESSON_ONLY',
          'С четвёртого урока нужен аккаунт. Войдите или зарегистрируйтесь.',
        );
      throw new ApiError(
        402,
        'SUBSCRIPTION_REQUIRED',
        'Для продолжения нужна подписка. Ваш прогресс сохранён.',
      );
    }
  }
  req.user = who;
  next();
}

export async function lockGuest(tx: Prisma.TransactionClient, guest: User) {
  const locked = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "User" WHERE id = ${guest.id} AND "demoKey" = ${guest.demoKey} AND email IS NULL FOR UPDATE`;
  if (!locked.length)
    throw new ApiError(409, 'GUEST_CLAIMED', 'Прохождение уже сохранено. Войдите в аккаунт.');
  await tx.session.deleteMany({ where: { userId: guest.id } });
}

// Compare milestones of a whole storyline, never timestamps, retry counts or attempts.
async function reconcileStories(tx: Prisma.TransactionClient, guestId: string, accountId: string) {
  const rows = await tx.playthrough.findMany({
    where: { userId: { in: [guestId, accountId] }, historyOnly: false },
    select: {
      id: true,
      userId: true,
      state: true,
      contentVersion: { select: { packageId: true } },
      phones: { select: { state: true } },
    },
  });
  type Progress = { ids: string[]; rank: number; path: string[] };
  const courses = new Map<string, Map<string, Progress>>();
  for (const row of rows) {
    const lesson = livePackage(row.contentVersion.packageId);
    if (!lesson) continue;
    const { language, level, edition } = lesson.course;
    const key = [language, level, edition].join('/');
    const byUser = courses.get(key) ?? new Map<string, Progress>();
    const current = byUser.get(row.userId) ?? { ids: [], rank: 0, path: [] };
    current.ids.push(row.id);
    const state = GameState.parse(row.state),
      content = lesson.content;
    const scene = content.scenes.find((s) => s.id === state.sceneId);
    const done = scene?.terminal;
    const answered = row.phones.some((p) => PhoneSession.safeParse(p.state).data?.completed);
    // A loop for feedback or review must not make an earlier branch win.
    const seen = new Set(state.visited);
    const exercises = content.scenes.filter(
      (s) => seen.has(s.id) && !!s.exercise && !s.exercise.review,
    ).length;
    const milestone: number = done
      ? 9500
      : scene?.layout === 'phone'
        ? answered
          ? 9000
          : 8500
        : exercises
          ? 4000 + Math.min(exercises, 100) * 10 + Number(!!state.exerciseResult)
          : Math.min(
              3000,
              content.scenes.filter(
                (s) => seen.has(s.id) && (s.layout === 'line' || s.layout === 'reading'),
              ).length,
            );
    const rank = lesson.number * 10000 + milestone;
    if (rank > current.rank) {
      current.rank = rank;
      current.path = state.visited.filter((id) =>
        content.scenes.some((s) => s.id === id && !s.exercise && s.layout === 'line'),
      );
    }
    byUser.set(row.userId, current);
    courses.set(key, byUser);
  }
  for (const byUser of courses.values()) {
    const guest = byUser.get(guestId),
      account = byUser.get(accountId);
    if (!guest || !account) continue;
    // Do not rank divergent story branches by how verbose their dialogue is.
    const sameChapter = Math.floor(guest.rank / 10000) === Math.floor(account.rank / 10000);
    const divergent =
      sameChapter && guest.path.some((id, i) => i < account.path.length && id !== account.path[i]);
    const bothInDialogue = guest.rank % 10000 < 4000 && account.rank % 10000 < 4000;
    const other = guest.rank > account.rank && !(divergent && bothInDialogue) ? account : guest;
    await tx.playthrough.updateMany({
      where: { id: { in: other.ids } },
      data: { historyOnly: true },
    });
  }
}
export async function mergeGuest(tx: Prisma.TransactionClient, guest: User, accountId: string) {
  await lockGuest(tx, guest);
  // The caller already holds a row lock on the destination account.
  await reconcileStories(tx, guest.id, accountId);
  const runs = await tx.playthrough.findMany({ where: { userId: guest.id } });
  const courses = await tx.courseEnrollment.findMany({ where: { userId: guest.id } });
  await tx.courseEnrollment.createMany({
    data: courses.map(({ language, level }) => ({ userId: accountId, language, level })),
    skipDuplicates: true,
  });
  for (const run of runs) {
    const max = await tx.playthrough.aggregate({
      where: { userId: accountId, contentVersionId: run.contentVersionId },
      _max: { runNumber: true },
    });
    await tx.playthrough.update({
      where: { id: run.id },
      data: {
        userId: accountId,
        runNumber: (max._max.runNumber ?? 0) + 1,
        updatedAt: run.updatedAt,
      },
    });
  }
  await tx.learningAttempt.updateMany({ where: { userId: guest.id }, data: { userId: accountId } });
  for (const progress of await tx.courseOnboarding.findMany({ where: { userId: guest.id } })) {
    const key = {
      userId: accountId,
      language: progress.language,
      level: progress.level,
      edition: progress.edition,
    };
    const existing = await tx.courseOnboarding.findUnique({
      where: { userId_language_level_edition: key },
    });
    await tx.courseOnboarding.upsert({
      where: { userId_language_level_edition: key },
      create: { ...key, page: progress.page, completedAt: progress.completedAt },
      update: {
        ...(!existing?.completedAt ? { page: Math.max(existing?.page ?? 0, progress.page) } : {}),
        ...(!existing?.completedAt && progress.completedAt
          ? { completedAt: progress.completedAt, page: progress.page }
          : {}),
        revision: { increment: 1 },
      },
    });
  }
  for (const {
    language,
    skillId,
    attempts,
    successes,
    reviewDueAt,
    reviewStage,
  } of await tx.skillState.findMany({ where: { userId: guest.id } })) {
    const key = { userId: accountId, language, skillId };
    const existing = await tx.skillState.findUnique({ where: { userId_language_skillId: key } });
    const keepGuestReview =
      reviewDueAt && (!existing?.reviewDueAt || reviewDueAt < existing.reviewDueAt);
    await tx.skillState.upsert({
      where: { userId_language_skillId: key },
      create: { ...key, attempts, successes, reviewDueAt, reviewStage },
      update: {
        attempts: { increment: attempts },
        successes: { increment: successes },
        ...(keepGuestReview ? { reviewDueAt, reviewStage } : {}),
      },
    });
  }
  await tx.productVisit.updateMany({
    where: { userId: guest.id },
    data: { userId: null, signedInAt: new Date() },
  });
  await tx.user.delete({ where: { id: guest.id } });
}
