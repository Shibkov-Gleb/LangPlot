import { Prisma, type User } from '@prisma/client';
import type { Request } from 'express';
import {
  ActionInput,
  GameState,
  initialState,
  lessonTransition,
  lessonView,
  lessonScene,
  PlayablePackage,
  moscowDay,
  PlayResponse,
} from '@langplot/shared';
import { db } from './db.js';
import { app } from './app.js';
import { version, recordLessonAttempt } from './lesson-service.js';
import { getLesson, readyLessons } from './course-catalog.js';
import { playDto } from './play-service.js';
import { ApiError } from './errors.js';
import { visitKey, ensureVisit } from './visits.js';
const json = (v: unknown) => v as Prisma.InputJsonValue;
const ending = 'grammar-read';
const translations: Record<string, string> = {
  'line-1': 'Конечная. Это твоё?',
  'line-2': 'Нет. Мои лежат в сумке.',
  'line-3': 'Оуэн, попробуй старую линию. Прочти первое имя.',
  'line-4': 'Дот Керр?',
  'line-5': 'Здесь.',
  'line-6': 'В автобусе ещё кто-то есть?',
  'line-7': 'Сделай погромче. Пожалуйста.',
  'line-8': 'Илья, моя рация вот здесь. Ты слышал динамик за своей спиной.',
  'line-9': 'Лев, можешь переспросить его. Ты не обязан соглашаться.',
  grammar: 'Обычно я езжу на поезде. Сегодня я еду на автобусе.',
  'grammar-read': 'Обычно я езжу на поезде. Сегодня я еду на автобусе.',
};
function present(c: PlayablePackage, s: GameState, revision: number) {
  return {
    scene: s.sceneId,
    revision,
    view: lessonView(c, s),
    translation: translations[s.sceneId] ?? null,
    feedback: s.feedback ?? null,
    complete: s.sceneId === ending,
  };
}
function unavailable() {
  return new ApiError(409, 'TRIAL_CLAIMED', 'Прогресс уже сохранён. Войдите в аккаунт.');
}
async function lockTrial(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT "visitId" FROM "Trial" WHERE "visitId"=${id} FOR UPDATE`;
  return tx.trial.findUnique({ where: { visitId: id }, include: { version: true } });
}
export function registerTrialRoutes() {
  app.get('/api/trial/resume', async (req, res) => {
    if (!req.user) {
      res.json({ signedIn: false, slug: null });
      return;
    }
    const runs = await db.playthrough.findMany({
      where: {
        userId: req.user.id,
        contentVersion: {
          packageId: { in: [...readyLessons.values()].map((l) => l.content.manifest.id) },
        },
      },
      select: { state: true, contentVersion: { select: { packageId: true, data: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    const last = runs.find((r) => {
      const c = PlayablePackage.parse(r.contentVersion.data);
      return !lessonScene(c, GameState.parse(r.state).sceneId)?.terminal;
    });
    const slug = last
      ? [...readyLessons.values()].find(
          (l) => l.content.manifest.id === last.contentVersion.packageId,
        )?.slug
      : null;
    res.json({ signedIn: true, slug: slug ?? null });
  });
  app.post('/api/trial/open', async (req, res) => {
    if (req.user) throw unavailable();
    const visitId = await ensureVisit(req, res),
      c = getLesson('last-row').content,
      v = await version(c);
    const trial = await db.trial.upsert({
      where: { visitId },
      create: { visitId, versionId: v.id, state: json(initialState(c)) },
      update: {},
      include: { version: true },
    });
    if (trial.claimedBy) throw unavailable();
    res.json(
      present(
        PlayablePackage.parse(trial.version.data),
        GameState.parse(trial.state),
        trial.revision,
      ),
    );
  });
  app.post('/api/trial/actions', async (req, res) => {
    const id = visitKey(req),
      input = ActionInput.parse(req.body);
    if (!id || req.user) throw unavailable();
    const result = await db.$transaction(async (tx) => {
      const trial = await lockTrial(tx, id);
      if (!trial || trial.claimedBy) throw unavailable();
      const c = PlayablePackage.parse(trial.version.data),
        s = GameState.parse(trial.state);
      const replay = await tx.trialStep.findUnique({
        where: { visitId_requestId: { visitId: id, requestId: input.requestId } },
      });
      if (replay) {
        if (replay.choice !== input.choiceId || replay.revision !== input.revision)
          throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'Выбор уже изменился.');
        return present(c, s, trial.revision);
      }
      if (input.revision !== trial.revision || s.sceneId === ending)
        throw new ApiError(409, 'REVISION_CONFLICT', 'Обновите сцену.');
      const scene = lessonScene(c, s.sceneId);
      if (
        !scene ||
        !['arrival', 'dialogue', 'grammar'].includes(scene.phase) ||
        !scene.choices.some((x) => x.id === input.choiceId)
      )
        throw new ApiError(400, 'INVALID_CHOICE', 'Выбор недоступен.');
      const next = lessonTransition(c, s, input.choiceId, [], false),
        at = new Date(),
        day = moscowDay(at);
      await tx.trialStep.create({
        data: {
          visitId: id,
          revision: trial.revision,
          origin: s.sceneId,
          choice: input.choiceId,
          requestId: input.requestId,
          createdAt: at,
        },
      });
      await tx.trial.update({
        where: { visitId: id },
        data: { revision: { increment: 1 }, state: json(next) },
      });
      await tx.guestActivity.upsert({
        where: { visitId_day: { visitId: id, day } },
        create: { visitId: id, day, firstAt: at },
        update: {},
      });
      return present(c, next, trial.revision + 1);
    });
    res.json(result);
  });
}
// Runs in the same transaction that creates the authenticated session.
export async function claimTrial(tx: Prisma.TransactionClient, req: Request, user: User) {
  const id = visitKey(req);
  if (!id) return;
  const t = await lockTrial(tx, id);
  if (!t || t.claimedBy || !t.revision) return;
  await tx.$queryRaw`SELECT id FROM "User" WHERE id=${user.id} FOR UPDATE`;
  const content = PlayablePackage.parse(t.version.data);
  const existing = await tx.playthrough.findFirst({
    where: { userId: user.id, contentVersion: { packageId: t.version.packageId } },
    orderBy: [{ createdAt: 'desc' }, { runNumber: 'desc' }],
  });
  await tx.trial.update({ where: { visitId: id }, data: { claimedBy: user.id } });
  if (existing && existing.contentVersionId !== t.versionId) return;
  const run =
    existing ??
    (await tx.playthrough.upsert({
      where: {
        userId_contentVersionId_runNumber: {
          userId: user.id,
          contentVersionId: t.versionId,
          runNumber: 1,
        },
      },
      update: {},
      create: {
        userId: user.id,
        language: 'en',
        contentVersionId: t.versionId,
        state: json(initialState(content)),
      },
    }));
  await tx.$queryRaw`SELECT id FROM "Playthrough" WHERE id=${run.id} FOR UPDATE`;
  const locked = await tx.playthrough.findUniqueOrThrow({
    where: { id: run.id },
    include: { contentVersion: true },
  });
  let state = GameState.parse(locked.state),
    revision = locked.revision;
  const steps = await tx.trialStep.findMany({
    where: { visitId: id },
    orderBy: { revision: 'asc' },
  });
  for (const step of steps) {
    if (step.origin !== state.sceneId) continue;
    const scene = lessonScene(content, state.sceneId)!,
      choice = scene.choices.find((x) => x.id === step.choice)!;
    const next = lessonTransition(content, state, step.choice, [], false);
    const input = { requestId: step.requestId, revision, choiceId: step.choice };
    const correct = scene.exercise ? scene.exercise.correct === step.choice : null;
    if (scene.exercise)
      await recordLessonAttempt(
        tx,
        locked,
        step.requestId,
        scene.exercise.skill,
        choice.label,
        !!correct,
        false,
      );
    revision++;
    const result = PlayResponse.parse({
      play: playDto({ ...locked, revision, state: json(next) as Prisma.JsonValue }),
    });
    await tx.playEvent.create({
      data: {
        playthroughId: run.id,
        requestId: step.requestId,
        kind: scene.exercise ? 'exercise' : 'choice',
        input: json(input),
        result: json(result),
        fromScene: state.sceneId,
        toScene: next.sceneId,
        terminal: false,
        correct,
        createdAt: step.createdAt,
      },
    });
    state = next;
  }
  if (revision !== locked.revision)
    await tx.playthrough.update({ where: { id: run.id }, data: { state: json(state), revision } });
}
