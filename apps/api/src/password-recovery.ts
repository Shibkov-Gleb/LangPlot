import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import {
  PasswordRecoveryInput,
  NewPasswordInput,
  ChangePasswordInput,
  billingDate,
} from '@langplot/shared';
import { config } from './config.js';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { passwordDigest, verifyPassword } from './password-crypto.js';
import { mailConfiguration, sendGoMessage, escapeHtml, MailFailure } from './marketing-mail.js';

const TTL = 30 * 60000;
const cookieName = 'langplot_recovery_' + config.UI_VARIANT;
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: config.WEB_ORIGIN.startsWith('https:'),
  path: '/api',
};
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
// Domain-separated encryption; rotating the mail key invalidates only short-lived queued letters.
function encryptionKey() {
  if (!config.UNISENDER_GO_API_KEY) throw Error('RECOVERY_MAIL_NOT_CONFIGURED');
  return createHash('sha256')
    .update('langplot:password-mail:v1\0' + config.UNISENDER_GO_API_KEY)
    .digest();
}
function encrypt(value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString('base64')).join('.');
}
function decrypt(value: string) {
  const [iv, tag, body] = value.split('.').map((v) => Buffer.from(v, 'base64'));
  const cipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv!);
  cipher.setAuthTag(tag!);
  return Buffer.concat([cipher.update(body!), cipher.final()]).toString('utf8');
}
export function recoveryAvailable() {
  return mailConfiguration('account').configured;
}

export async function requestPasswordRecovery(req: Request, res: Response) {
  const { email } = PasswordRecoveryInput.parse(req.body);
  if (!recoveryAvailable())
    throw new ApiError(
      503,
      'RECOVERY_MAIL_UNAVAILABLE',
      'Восстановление по почте временно недоступно. Напишите на langplot@mail.ru.',
    );
  // Same expensive work and public response for known and unknown addresses.
  const password = randomBytes(12).toString('base64url');
  const hash = await passwordDigest(password);
  const user = await db.user.findUnique({ where: { email } });
  if (user?.passwordHash && !user.demoKey)
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id=${user.id} FOR UPDATE`;
      const now = new Date();
      const recent = await tx.passwordRecovery.findMany({
        where: { userId: user.id, createdAt: { gt: new Date(now.getTime() - 86400000) } },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      if (
        recent.length >= 5 ||
        (recent[0] && now.getTime() - recent[0].createdAt.getTime() < 60000)
      )
        return;
      await tx.passwordRecovery.updateMany({
        where: { userId: user.id, usedAt: null, verifiedAt: null },
        data: {
          status: 'SUPERSEDED',
          encryptedPassword: null,
          sessionHash: null,
          passwordHash: '',
        },
      });
      await tx.passwordRecovery.create({
        data: {
          userId: user.id,
          passwordHash: hash,
          encryptedPassword: encrypt(password),
          expiresAt: new Date(now.getTime() + TTL),
        },
      });
    });
  res.status(202).json({ ok: true });
}

/** A mailed credential grants only a password-change session, never course or admin access. */
export async function temporaryPasswordLogin(userId: string, password: string, res: Response) {
  const reset = await db.passwordRecovery.findFirst({
    where: {
      userId,
      usedAt: null,
      verifiedAt: null,
      expiresAt: { gt: new Date() },
      status: { in: ['PENDING', 'PROCESSING', 'SENT', 'FAILED'] },
    },
    orderBy: { createdAt: 'desc' },
  });
  if (!(await verifyPassword(password, reset?.passwordHash)) || !reset) return false;
  const token = randomBytes(32).toString('hex');
  const updated = await db.passwordRecovery.updateMany({
    where: {
      id: reset.id,
      usedAt: null,
      verifiedAt: null,
      expiresAt: { gt: new Date() },
      status: { in: ['PENDING', 'PROCESSING', 'SENT', 'FAILED'] },
    },
    data: { verifiedAt: new Date(), sessionHash: digest(token), encryptedPassword: null },
  });
  if (!updated.count) return false;
  res.cookie(cookieName, token, { ...cookieOptions, expires: reset.expiresAt });
  res.json({ passwordChangeRequired: true });
  return true;
}
export function clearRecoveryCookie(res: Response) {
  res.clearCookie(cookieName, cookieOptions);
}
export async function recoverySessionStatus(req: Request, res: Response) {
  const token: unknown = req.cookies?.[cookieName];
  const reset =
    typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
      ? await db.passwordRecovery.findUnique({ where: { sessionHash: digest(token) } })
      : null;
  res.json({
    valid:
      !!reset &&
      !!reset.verifiedAt &&
      !reset.usedAt &&
      reset.expiresAt > new Date() &&
      reset.status !== 'SUPERSEDED',
  });
}

export async function finishPasswordRecovery(req: Request, res: Response) {
  const { password } = NewPasswordInput.parse(req.body);
  const token: unknown = req.cookies?.[cookieName];
  const hash = await passwordDigest(password);
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
    throw new ApiError(
      401,
      'RECOVERY_EXPIRED',
      'Войдите с временным паролем из письма или запросите новое письмо.',
    );
  const row = await db.passwordRecovery.findUnique({ where: { sessionHash: digest(token) } });
  if (!row)
    throw new ApiError(
      401,
      'RECOVERY_EXPIRED',
      'Срок восстановления истёк. Запросите новое письмо.',
    );
  await db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id=${row.userId} FOR UPDATE`;
      const reset = await tx.passwordRecovery.findUniqueOrThrow({ where: { id: row.id } });
      if (
        reset.usedAt ||
        !reset.verifiedAt ||
        reset.expiresAt <= new Date() ||
        reset.sessionHash !== digest(token) ||
        reset.status === 'SUPERSEDED'
      )
        throw new ApiError(
          401,
          'RECOVERY_EXPIRED',
          'Срок восстановления истёк. Запросите новое письмо.',
        );
      if (await verifyPassword(password, reset.passwordHash))
        throw new ApiError(
          400,
          'NEW_PASSWORD_REQUIRED',
          'Задайте свой пароль, отличный от временного.',
        );
      await tx.user.update({ where: { id: row.userId }, data: { passwordHash: hash } });
      await tx.session.deleteMany({ where: { userId: row.userId } });
      await tx.passwordRecovery.updateMany({
        where: { userId: row.userId },
        data: {
          usedAt: new Date(),
          status: 'USED',
          encryptedPassword: null,
          sessionHash: null,
          passwordHash: '',
        },
      });
    },
    { timeout: 15000 },
  );
  clearRecoveryCookie(res);
  res.json({ ok: true });
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, password } = ChangePasswordInput.parse(req.body);
  const hash = await passwordDigest(password);
  await db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id=${req.user!.id} FOR UPDATE`;
      const user = await tx.user.findUniqueOrThrow({ where: { id: req.user!.id } });
      if (!(await verifyPassword(currentPassword, user.passwordHash)))
        throw new ApiError(400, 'CURRENT_PASSWORD_INVALID', 'Текущий пароль указан неверно.');
      if (currentPassword === password)
        throw new ApiError(
          400,
          'NEW_PASSWORD_REQUIRED',
          'Новый пароль должен отличаться от текущего.',
        );
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: hash } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.passwordRecovery.updateMany({
        where: { userId: user.id },
        data: {
          usedAt: new Date(),
          status: 'USED',
          encryptedPassword: null,
          sessionHash: null,
          passwordHash: '',
        },
      });
    },
    { timeout: 15000 },
  );
  clearRecoveryCookie(res);
  res.json({ ok: true });
}

type Sender = typeof sendGoMessage;
export async function processRecoveryMail(sender: Sender = sendGoMessage, now = new Date()) {
  await db.passwordRecovery.updateMany({
    where: { expiresAt: { lte: now }, status: { in: ['PENDING', 'PROCESSING', 'SENT', 'FAILED'] } },
    data: { status: 'EXPIRED', encryptedPassword: null, sessionHash: null, passwordHash: '' },
  });
  await db.passwordRecovery.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - 7 * 86400000) } },
  });
  if (!recoveryAvailable()) return false;
  const where = {
    usedAt: null,
    verifiedAt: null,
    expiresAt: { gt: now },
    encryptedPassword: { not: null },
    attempts: { lt: 3 },
    OR: [
      { status: 'PENDING', nextAttemptAt: { lte: now } },
      { status: 'PROCESSING', leaseUntil: { lte: now } },
    ],
  };
  const row = await db.passwordRecovery.findFirst({
    where,
    orderBy: { createdAt: 'asc' },
    include: { user: { select: { email: true } } },
  });
  if (!row) return false;
  const claim = await db.passwordRecovery.updateMany({
    where: { ...where, id: row.id },
    data: {
      status: 'PROCESSING',
      attempts: { increment: 1 },
      leaseUntil: new Date(now.getTime() + 30000),
    },
  });
  if (!claim.count) return true;
  try {
    const password = decrypt(row.encryptedPassword!);
    const text = `Вы запросили восстановление доступа к LangPlot.\n\nВременный пароль: ${password}\n\nОн действует до ${billingDate(row.expiresAt)} и подходит только для однократного входа на страницу смены пароля. После входа задайте свой постоянный пароль.\n\nВойти: ${config.WEB_ORIGIN}/login?mode=login\n\nСтарый пароль пока продолжает работать. Если вы не запрашивали письмо, просто проигнорируйте его: доступ к аккаунту не изменён. Никому не сообщайте этот пароль.\nСвязь: langplot@mail.ru`;
    const job = await sender({
      recipients: [{ email: row.user.email! }],
      subject: 'Временный пароль для LangPlot',
      body: {
        plaintext: text,
        html:
          '<!doctype html><html lang="ru"><body><div style="font:16px/1.7 Arial;max-width:600px;margin:auto;padding:24px"><h1>Вернёмся к вашей истории</h1><div style="white-space:pre-wrap">' +
          escapeHtml(text) +
          '</div></div></body></html>',
      },
      idempotence_key: row.id,
    });
    await db.passwordRecovery.updateMany({
      where: { id: row.id, status: 'PROCESSING' },
      data: {
        status: 'SENT',
        sentAt: new Date(),
        providerJobId: job,
        encryptedPassword: null,
        leaseUntil: null,
        errorCode: null,
      },
    });
  } catch (error) {
    const retry = error instanceof MailFailure && error.uncertain && row.attempts < 2;
    await db.passwordRecovery.updateMany({
      where: { id: row.id, status: 'PROCESSING' },
      data: {
        status: retry ? 'PENDING' : 'FAILED',
        nextAttemptAt: new Date(now.getTime() + 60000),
        leaseUntil: null,
        ...(!retry ? { encryptedPassword: null } : {}),
        errorCode: error instanceof MailFailure ? error.code : 'DELIVERY_FAILED',
      },
    });
  }
  return true;
}
export function startRecoveryMailWorker() {
  let busy = false;
  const run = () => {
    if (busy) return;
    busy = true;
    void processRecoveryMail()
      .catch(() => console.error('RECOVERY_MAIL_UNAVAILABLE'))
      .finally(() => {
        busy = false;
      });
  };
  const timer = setInterval(run, 2000);
  timer.unref();
  run();
  return () => clearInterval(timer);
}
