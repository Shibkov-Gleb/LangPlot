import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { Prisma, type User } from '@prisma/client';
import {
  LoginInput,
  RegisterInput,
  OwnerInput,
  isStaff,
  OkResponse,
  ProfileResponse,
  GuestSessionResponse,
  LEGAL_VERSION,
  demoLevels,
  type DemoResult,
} from '@langplot/shared';
import { config, isQaRequest } from './config.js';
import { db } from './db.js';
import { ApiError } from './errors.js';
declare global {
  namespace Express {
    interface Request {
      user?: User;
      guest?: User;
    }
  }
}
import { guestPrefix, isLessonGuest, lockGuest, mergeGuest } from './guest-lesson.js';
import { attributeAccount, ensureVisit,initializePendingVisit } from './visits.js';
import { marketingFlags } from './marketing-preferences.js';
import { initializeTrial } from './billing-service.js';
import { passwordDigest, verifyPassword } from './password-crypto.js';
import { temporaryPasswordLogin, clearRecoveryCookie } from './password-recovery.js';
const cookieName =
  config.UI_VARIANT === 'original' ? 'langplot_session' : 'langplot_session_first_scene';
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: config.WEB_ORIGIN.startsWith('https:'),
  path: '/api',
};
export async function session(req: Request, _res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[cookieName];
  if (typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)) {
    const entry = await db.session.findUnique({
      where: { tokenHash: tokenHash(token) },
      include: { user: true },
    });
    if (
      entry &&
      entry.expiresAt > new Date() &&
      !entry.user.demoKey &&
      entry.user.email &&
      entry.user.passwordHash
    )
      req.user = entry.user;
    else if (entry && entry.expiresAt > new Date() && isLessonGuest(entry.user))
      req.guest = entry.user;
  }
  next();
}
export function requireUser(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) throw new ApiError(401, 'UNAUTHENTICATED', 'Войдите в свой аккаунт.');
  next();
}
export function requireStaff(req: Request, _res: Response, next: NextFunction) {
  if (!req.user || !isStaff(req.user.role))
    throw new ApiError(403, 'STAFF_REQUIRED', 'Этот раздел доступен администраторам.');
  next();
}
export function requireOwner(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'SUPERADMIN')
    throw new ApiError(
      403,
      'OWNER_REQUIRED',
      'Назначать администраторов может только главный администратор.',
    );
  next();
}
export function profile(user: User) {
  const {
    id,
    name,
    nativeLanguage,
    sound,
    subtitles,
    reducedMotion,
    language,
    level,
    email,
    role,
  } = user;
  return {
    id,
    name,
    nativeLanguage,
    sound,
    subtitles,
    reducedMotion,
    language,
    level,
    email,
    role,
    subscribed: user.subscribedAt !== null,
    ...marketingFlags(user),
  };
}
async function issueSession(req: Request, res: Response, tx: Prisma.TransactionClient, user: User) {
  const previous = req.cookies?.[cookieName];
  if (typeof previous === 'string')
    await tx.session.deleteMany({ where: { tokenHash: tokenHash(previous) } });
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + config.SESSION_DAYS * 86400000);
  await tx.session.create({
    data: { userId: user.id, tokenHash: tokenHash(token), expiresAt: expires },
  });
  return () => res.cookie(cookieName, token, { ...cookieOptions, expires });
}
export async function startGuest(req: Request, res: Response) {
  if (req.user || req.guest) {
    res.json(GuestSessionResponse.parse({ guest: !!req.guest }));
    return;
  }
  const visitId = (await initializePendingVisit(req,res)) ?? await ensureVisit(req,res).catch(()=>undefined);
  const send = await db.$transaction(async (tx) => {
    const guest = await tx.user.create({
      data: {
        demoKey: guestPrefix + randomUUID(),
        name: 'Гость',
        language: 'en',
        level: 'A2',
        excludedFromAnalytics: isQaRequest(req),
      },
    });
    if (visitId) {
      await tx.productVisit.updateMany({
        where: { id: visitId, userId: null,signedInAt:null,registeredAt:null,excluded:false },
        data: { userId: guest.id },
      });
    }
    return issueSession(req, res, tx, guest);
  });
  send().json(GuestSessionResponse.parse({ guest: true }));
}
// A sample is a bookmark, never a graded lesson or an unlock.
export async function saveDemo(
  tx: Prisma.TransactionClient,
  userId: string,
  { language, answers }: DemoResult,
) {
  await tx.demoResult.upsert({
    where: { userId_language: { userId, language } },
    create: { userId, language, answers },
    update: { answers, savedAt: new Date() },
  });
  await tx.courseEnrollment.createMany({
    data: [{ userId, language, level: demoLevels[language] }],
    skipDuplicates: true,
  });
}
export async function createAccount(req: Request, res: Response, owner = false) {
  const invitation = owner ? OwnerInput.parse(req.body) : null;
  const input = invitation ?? RegisterInput.parse(req.body);
  await initializePendingVisit(req,res);
  const passwordHash = await passwordDigest(input.password);
  try {
    const send = await db.$transaction(async (tx) => {
      if (invitation) {
        const invite = await tx.ownerInvite.deleteMany({
          where: {
            id: 'initial',
            tokenHash: tokenHash(invitation.token),
            expiresAt: { gt: new Date() },
          },
        });
        if (!invite.count || (await tx.user.count({ where: { role: 'SUPERADMIN' } })))
          throw new ApiError(
            403,
            'INVITE_INVALID',
            'Ссылка недействительна или срок её действия истёк.',
          );
      }
      const data: Prisma.UserCreateInput = {
        name: input.name,
        email: input.email,
        passwordHash,
        excludedFromAnalytics: isQaRequest(req) || input.email.endsWith('.invalid'),
        role: owner ? 'SUPERADMIN' : 'USER',
        ...(input.demo
          ? { language: input.demo.language, level: demoLevels[input.demo.language] }
          : req.guest&&!owner?{language:req.guest.language,level:req.guest.level}:{ level: 'A2' }),
        lastLoginAt: new Date(),
        termsAcceptedAt: new Date(),
        termsVersion: LEGAL_VERSION,
        personalDataConsentAt: new Date(),
        personalDataVersion: LEGAL_VERSION,
        marketingDataConsentAt: input.marketingDataConsent ? new Date() : null,
        advertisingConsentAt: input.advertisingConsent ? new Date() : null,
        marketingConsentVersion: LEGAL_VERSION,
        marketingUnsubscribeToken: randomBytes(32).toString('hex'),
      };
      const guest = !owner && req.guest;
      if (guest) await lockGuest(tx, guest);
      const user = guest
        ? await tx.user.update({
            where: { id: guest.id },
            data: { ...data, demoKey: null, createdAt: new Date() },
          })
        : await tx.user.create({ data });
      await tx.consentRecord.createMany({
        data: [
          { kind: 'TERMS', granted: true },
          { kind: 'ACCOUNT_DATA', granted: true },
          { kind: 'MARKETING_DATA', granted: input.marketingDataConsent },
          { kind: 'ADVERTISEMENT', granted: input.advertisingConsent },
        ].map((choice) => ({
          ...choice,
          userId: user.id,
          version: LEGAL_VERSION,
          source: 'registration',
        })),
      });
      await initializeTrial(tx, user.id, user.createdAt);
      if (input.demo) await saveDemo(tx, user.id, input.demo);
      await attributeAccount(tx, req, user, true);
      const setCookie = await issueSession(req, res, tx, user);
      return () => setCookie().json(ProfileResponse.parse({ user: profile(user) }));
    });
    send();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
      throw new ApiError(409, 'EMAIL_IN_USE', 'Этот адрес уже используется.');
    throw error;
  }
}
export async function login(req: Request, res: Response) {
  const { email, password, demo } = LoginInput.parse(req.body);
  const user = await db.user.findUnique({ where: { email } });
  if (!(await verifyPassword(password, user?.passwordHash))) {
    if (user && (await temporaryPasswordLogin(user.id, password, res))) return;
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Неверный адрес или пароль.');
  }
  if (!user) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Неверный адрес или пароль.');
  await initializePendingVisit(req,res);
  const send = await db.$transaction(async (tx) => {
    const current = await tx.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    if (req.guest) await mergeGuest(tx, req.guest, current.id);
    if (demo) await saveDemo(tx, current.id, demo);
    await attributeAccount(tx, req, current, false);
    const setCookie = await issueSession(req, res, tx, current);
    return () => setCookie().json(ProfileResponse.parse({ user: profile(current) }));
  });
  send();
}
export async function logout(req: Request, res: Response) {
  clearRecoveryCookie(res);
  const token = req.cookies?.[cookieName];
  if (typeof token === 'string')
    await db.session.deleteMany({ where: { tokenHash: tokenHash(token) } });
  res.clearCookie(cookieName, cookieOptions).json(OkResponse.parse({ ok: true }));
}
