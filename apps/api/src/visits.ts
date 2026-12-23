import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import type { Prisma, User } from '@prisma/client';
import {
  AcquisitionInput,
  VisitInput,
  allowsVisits,
  analyticsChoice,
  analyticsCookie,
  analyticsLifetime,
} from '@langplot/shared';
import type { ReadyLesson } from './course-catalog.js';
import { db } from './db.js';
import { config, isQaRequest } from './config.js';
export const variant = config.UI_VARIANT;
export const visitCookie = 'langplot_visit_' + variant;
function visitAllowed(req: Request) {
  return allowsVisits(analyticsChoice(req.cookies?.[analyticsCookie]));
}
function visitKey(req: Request) {
  const value = req.cookies?.[visitCookie];
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
    ? createHash('sha256').update(value).digest('hex')
    : undefined;
}
export async function forgetVisit(req: Request, res: Response) {
  const id = visitKey(req);
  if (id) await db.productVisit.deleteMany({ where: { id } });
  res.clearCookie(visitCookie, { path: '/api' });
}
export async function recordStep(req: Request, res: Response) {
  // A slow first /visit must not delay (or reorder) the visitor's language and level choices.
  if (!visitAllowed(req) || req.user || isQaRequest(req)) return res.json({ ok: true });
  const data = AcquisitionInput.parse(req.body);
  const id = visitKey(req) ?? (await initializePendingVisit(req, res));
  if (id) {
    await db.$transaction(async (tx) => {
      const visit = await tx.productVisit.findFirst({
        where: { id, excluded: false, registeredAt: null, signedInAt: null },
        select: { id: true },
      });
      if (!visit) return;
      if (data.language)
        await tx.productVisit.updateMany({
          where: { id, firstLanguage: null },
          data: { firstLanguage: data.language },
        });
      if (data.step === 'level')
        await tx.productVisit.updateMany({
          where: { id, firstLevel: null, firstLanguage: data.language },
          data: { firstLevel: data.level },
        });
      const info = {
        visitId: id,
        step: data.step,
        language: data.language,
        reason: data.step === 'error' ? data.reason : undefined,
      };
      await tx.guestStep.createMany({
        data: [
          {
            ...info,
            id: [
              id,
              data.step,
              data.language,
              data.step === 'level' ? data.level : info.reason,
            ].join('/'),
            level: data.step === 'level' ? data.level : undefined,
          },
        ],
        skipDuplicates: true,
      });
      await tx.acquisitionEvent.createMany({
        data: [info],
        skipDuplicates: true,
      });
    });
  }
  res.json({ ok: true });
}
// A slow /visit and the first gameplay or signup request can arrive in either order.
// Use one random, short-lived, per-document nonce only while the cookie is in flight.
export async function initializePendingVisit(req: Request, res: Response) {
  if (!visitAllowed(req) || visitKey(req) || !req.get('X-LangPlot-Arrival')) return;
  try {
    const arrival = JSON.parse(decodeURIComponent(req.get('X-LangPlot-Arrival')!));
    return await ensureVisit(req, res, arrival);
  } catch {
    return;
  }
}
export async function ensureVisit(req: Request, res: Response, input: unknown = req.body) {
  if (!visitAllowed(req)) return;
  const { source, ...attribution } = VisitInput.parse(input);
  const prior = visitKey(req);
  if (prior && (await db.productVisit.findUnique({ where: { id: prior }, select: { id: true } })))
    return prior;
  const nonce = req.get('X-LangPlot-Nonce');
  const token = nonce && /^[a-f0-9]{64}$/.test(nonce) ? nonce : randomBytes(32).toString('hex'),
    id = createHash('sha256').update(token).digest('hex');
  await db.productVisit.upsert({
    where: { id },
    update: {},
    create: {
      userId: req.guest?.id,
      id,
      ...attribution,
      source: source.toLowerCase(),
      variant,
      excluded: !!req.user || isQaRequest(req),
    },
  });
  req.cookies[visitCookie] = token;
  res.cookie(visitCookie, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.WEB_ORIGIN.startsWith('https:'),
    path: '/api',
    maxAge: analyticsLifetime * 1000,
  });
  return id;
}
export async function attributeAccount(
  tx: Prisma.TransactionClient,
  req: Request,
  user: User,
  newAccount: boolean,
) {
  if (!visitAllowed(req)) return;
  const id = visitKey(req);
  if (!id) return;
  const eligible =
    !user.demoKey && !user.excludedFromAnalytics && ['USER', 'SUBSCRIBER'].includes(user.role);
  if (!eligible || user.email?.endsWith('.invalid') || isQaRequest(req)) {
    await tx.productVisit.updateMany({
      where: { id, OR: [{ userId: null }, { userId: user.id }] },
      data: { excluded: true },
    });
    return;
  }
  await tx.productVisit.updateMany({
    where: {
      id,
      excluded: false,
      registeredAt: null,
      signedInAt: null,
      OR: [{ userId: null }, { userId: user.id }],
    },
    data: newAccount
      ? { userId: user.id, registeredAt: user.createdAt }
      : { signedInAt: new Date() },
  });
}

// Persist only server-validated milestones. Replays use distinct run IDs.
export async function markLesson(
  req: Request,
  lesson: ReadyLesson | undefined,
  run: { id: string; runNumber: number },
  ...steps: string[]
) {
  const id = visitKey(req);
  if (!lesson || !steps.length || !id || !req.guest || !visitAllowed(req) || isQaRequest(req))
    return;
  const { language, level } = lesson.course;
  try {
    const scope = {
      id,
      excluded: false,
      signedInAt: null,
      registeredAt: null,
      OR: [{ userId: req.guest.id }, { userId: null }],
    };
    const owner = await db.productVisit.findFirst({
      where: scope,
      select: { userId: true, firstLevel: true, firstLanguage: true },
    });
    if (!owner) return;
    if (!owner.userId || !owner.firstLevel)
      await db.productVisit.updateMany({
        where: scope,
        data: {
          userId: req.guest.id,
          ...(!owner.firstLevel && (!owner.firstLanguage || owner.firstLanguage === language)
            ? { firstLanguage: language, firstLevel: level }
            : {}),
        },
      });
    await db.guestStep.createMany({
      data: steps.map((step) => ({
        visitId: id,
        id: [id, run.id, step].join('/'),
        step,
        language,
        level,
        lesson: lesson.number,
        attempt: run.runNumber,
      })),
      skipDuplicates: true,
    });
  } catch {
    /* Revocation or telemetry failures must not roll back gameplay. */
  }
}
// Trusted server-side adapter for a future verified payment notification.
export async function confirmFirstPayment(userId: string, confirmationId: string, paidAt: Date) {
  if (!confirmationId.trim() || !Number.isFinite(paidAt.getTime()))
    throw new Error('Invalid payment confirmation');
  await db.firstPayment.createMany({
    data: [{ userId, confirmationId, paidAt }],
    skipDuplicates: true,
  });
}
