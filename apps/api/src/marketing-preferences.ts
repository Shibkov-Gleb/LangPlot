import { randomBytes } from 'node:crypto';
import type { Prisma, User } from '@prisma/client';
import type { Request, Response } from 'express';
import { LEGAL_VERSION, MARKETING_CONSENT_VERSIONS } from '@langplot/shared';
import { db } from './db.js';

export const marketingAudience: Prisma.UserWhereInput = {
  email: { not: null },
  demoKey: null,
  marketingDataConsentAt: { not: null },
  advertisingConsentAt: { not: null },
  marketingConsentVersion: { in: [...MARKETING_CONSENT_VERSIONS] },
};
export function marketingFlags(
  user: Pick<User, 'marketingDataConsentAt' | 'advertisingConsentAt' | 'marketingConsentVersion'>,
) {
  const current = MARKETING_CONSENT_VERSIONS.some((v) => v === user.marketingConsentVersion);
  const marketingDataConsent = current && !!user.marketingDataConsentAt;
  const advertisingConsent = current && !!user.advertisingConsentAt;
  return {
    marketingDataConsent,
    advertisingConsent,
    marketingSubscribed: marketingDataConsent && advertisingConsent,
  };
}
export async function lockMarketingUser(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
}
export async function updateMarketingPreferences(
  tx: Prisma.TransactionClient,
  id: string,
  values: { marketingDataConsent: boolean; advertisingConsent: boolean },
  source: string,
) {
  await lockMarketingUser(tx, id);
  const user = await tx.user.findUniqueOrThrow({ where: { id } });
  const now = new Date();
  const currentVersion = user.marketingConsentVersion === LEGAL_VERSION;
  for (const [kind, granted, old] of [
    ['MARKETING_DATA', values.marketingDataConsent, user.marketingDataConsentAt],
    ['ADVERTISEMENT', values.advertisingConsent, user.advertisingConsentAt],
  ] as const) {
    if (!!old !== granted || (granted && user.marketingConsentVersion !== LEGAL_VERSION))
      await tx.consentRecord.create({
        data: { userId: id, kind, granted, version: LEGAL_VERSION, source, createdAt: now },
      });
  }
  return tx.user.update({
    where: { id },
    data: {
      marketingDataConsentAt: values.marketingDataConsent
        ? currentVersion
          ? (user.marketingDataConsentAt ?? now)
          : now
        : null,
      advertisingConsentAt: values.advertisingConsent
        ? currentVersion
          ? (user.advertisingConsentAt ?? now)
          : now
        : null,
      marketingConsentVersion: LEGAL_VERSION,
      marketingUnsubscribeToken: user.marketingUnsubscribeToken ?? randomBytes(32).toString('hex'),
    },
  });
}
export async function revokeMarketing(id: string, source: string) {
  return db.$transaction((tx) =>
    updateMarketingPreferences(
      tx,
      id,
      { marketingDataConsent: false, advertisingConsent: false },
      source,
    ),
  );
}
const validToken = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const page = (content: string) =>
  `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Рассылка LangPlot</title><body style="font:18px/1.6 system-ui;max-width:650px;margin:60px auto;padding:24px"><h1>Рекламная рассылка LangPlot</h1>${content}</body></html>`;
export async function unsubscribePage(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  if (!validToken(req.params.token)) {
    res.status(404).type('html').send(page('<p>Ссылка недействительна.</p>'));
    return;
  }
  const user = await db.user.findUnique({ where: { marketingUnsubscribeToken: req.params.token } });
  if (!user) {
    res.status(404).type('html').send(page('<p>Ссылка недействительна.</p>'));
    return;
  }
  res
    .type('html')
    .send(
      page(
        `<p>Нажмите кнопку, чтобы прекратить рекламные письма. Доступ к урокам сохранится.</p><form method="post"><button type="submit" style="font:inherit;padding:12px 24px">Отписаться от рекламы</button></form>`,
      ),
    );
}
export async function unsubscribe(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  if (!validToken(req.params.token)) {
    res.status(404).type('html').send(page('<p>Ссылка недействительна.</p>'));
    return;
  }
  const user = await db.user.findUnique({ where: { marketingUnsubscribeToken: req.params.token } });
  if (user) await revokeMarketing(user.id, 'email-unsubscribe');
  res
    .type('html')
    .send(
      page(
        '<p>Вы отписались от рекламных писем LangPlot.</p><p><a href="/dashboard/settings">Настройки профиля</a></p>',
      ),
    );
}
