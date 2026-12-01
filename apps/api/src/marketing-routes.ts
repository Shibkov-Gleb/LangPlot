import { randomBytes } from 'node:crypto';
import {
  CampaignInput,
  CampaignList,
  CampaignResponse,
  CampaignSend,
  MarketingPreferences,
  ProfileResponse,
  OkResponse,
} from '@langplot/shared';
import type { MarketingCampaign } from '@prisma/client';
import { app } from './app.js';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { profile, requireUser } from './session.js';
import {
  marketingAudience,
  marketingFlags,
  lockMarketingUser,
  updateMarketingPreferences,
  revokeMarketing,
} from './marketing-preferences.js';
import { mailConfiguration, MailFailure, sendMarketingMail } from './marketing-mail.js';
import { config } from './config.js';

async function campaignDto(c: MarketingCampaign) {
  const groups = await db.marketingDelivery.groupBy({
    by: ['status'],
    where: { campaignId: c.id },
    _count: true,
  });
  const count = (status: string) => groups.find((g) => g.status === status)?._count ?? 0;
  return {
    id: c.id,
    subject: c.subject,
    text: c.text,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    startedAt: c.startedAt?.toISOString() ?? null,
    counts: {
      pending: count('PENDING'),
      processing: count('PROCESSING'),
      accepted: count('ACCEPTED'),
      skipped: count('SKIPPED'),
      failed: count('FAILED'),
      unknown: count('UNKNOWN'),
    },
  };
}
export function registerMarketingRoutes() {
  app.put('/api/profile/marketing', requireUser, async (req, res) => {
    const input = MarketingPreferences.parse(req.body);
    const user = await db.$transaction((tx) =>
      updateMarketingPreferences(tx, req.user!.id, input, 'profile'),
    );
    res.json(ProfileResponse.parse({ user: profile(user) }));
  });
  // /api/admin middleware is installed by registerAccountRoutes before these routes.
  app.post('/api/admin/users/:id/marketing-revoke', async (req, res) => {
    const id = String(req.params.id);
    if (!(await db.user.findFirst({ where: { id, email: { not: null }, demoKey: null } })))
      throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Аккаунт не найден.');
    await revokeMarketing(id, 'admin:' + req.user!.id);
    res.json(OkResponse.parse({ ok: true }));
  });
  app.get('/api/admin/campaigns', async (_req, res) => {
    const [campaigns, eligible] = await Promise.all([
      db.marketingCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      db.user.count({ where: marketingAudience }),
    ]);
    res.json(
      CampaignList.parse({
        ...mailConfiguration(),
        eligible,
        campaigns: await Promise.all(campaigns.map(campaignDto)),
      }),
    );
  });
  app.post('/api/admin/campaigns', async (req, res) => {
    const input = CampaignInput.parse(req.body);
    const campaign = await db.marketingCampaign.create({
      data: { ...input, authorId: req.user!.id },
    });
    res.status(201).json(CampaignResponse.parse({ campaign: await campaignDto(campaign) }));
  });
  app.put('/api/admin/campaigns/:id', async (req, res) => {
    const input = CampaignInput.parse(req.body),
      id = String(req.params.id);
    const changed = await db.marketingCampaign.updateMany({
      where: { id, status: 'DRAFT' },
      data: input,
    });
    if (!changed.count)
      throw new ApiError(409, 'CAMPAIGN_NOT_DRAFT', 'Редактировать можно только черновик.');
    res.json(
      CampaignResponse.parse({
        campaign: await campaignDto(
          await db.marketingCampaign.findUniqueOrThrow({ where: { id } }),
        ),
      }),
    );
  });
  app.post('/api/admin/campaigns/:id/send', async (req, res) => {
    const input = CampaignSend.parse(req.body),
      id = String(req.params.id);
    if (!mailConfiguration().configured)
      throw new ApiError(503, 'MAIL_NOT_CONFIGURED', mailConfiguration().configurationMessage);
    await db.$transaction(async (tx) => {
      const changed = await tx.marketingCampaign.updateMany({
        where: { id, status: 'DRAFT', updatedAt: new Date(input.updatedAt) },
        data: { status: 'SENDING', startedAt: new Date() },
      });
      if (!changed.count)
        throw new ApiError(
          409,
          'CAMPAIGN_CHANGED',
          'Рассылка уже запущена или изменена. Обновите страницу.',
        );
      const users = await tx.user.findMany({ where: marketingAudience, select: { id: true } });
      if (!users.length)
        throw new ApiError(
          409,
          'NO_RECIPIENTS',
          'Нет пользователей с двумя действующими согласиями.',
        );
      await tx.marketingDelivery.createMany({
        data: users.map((u) => ({ campaignId: id, userId: u.id })),
        skipDuplicates: true,
      });
    });
    res.json(
      CampaignResponse.parse({
        campaign: await campaignDto(
          await db.marketingCampaign.findUniqueOrThrow({ where: { id } }),
        ),
      }),
    );
  });
  app.post('/api/admin/campaigns/:id/cancel', async (req, res) => {
    const id = String(req.params.id);
    await db.$transaction(async (tx) => {
      const changed = await tx.marketingCampaign.updateMany({
        where: { id, status: 'SENDING' },
        data: { status: 'CANCELLED' },
      });
      if (!changed.count)
        throw new ApiError(409, 'CAMPAIGN_NOT_SENDING', 'Эта рассылка не отправляется.');
      await tx.marketingDelivery.updateMany({
        where: { campaignId: id, status: 'PENDING' },
        data: { status: 'SKIPPED', errorCode: 'CAMPAIGN_CANCELLED' },
      });
    });
    res.json(OkResponse.parse({ ok: true }));
  });
}
export async function recoverMarketing() {
  // Never retry an interrupted HTTP submission: the provider may have accepted it.
  await db.marketingDelivery.updateMany({
    where: { status: 'PROCESSING' },
    data: { status: 'UNKNOWN', errorCode: 'INTERRUPTED' },
  });
}
export async function processMarketingDelivery() {
  if (!mailConfiguration().configured) return false;
  const next = await db.marketingDelivery.findFirst({
    where: { status: 'PENDING', campaign: { status: 'SENDING' } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  if (!next) {
    await db.marketingCampaign.updateMany({
      where: {
        status: 'SENDING',
        deliveries: { none: { status: { in: ['PENDING', 'PROCESSING'] } } },
      },
      data: { status: 'COMPLETED' },
    });
    return false;
  }
  const claim = await db.marketingDelivery.updateMany({
    where: { id: next.id, status: 'PENDING' },
    data: { status: 'PROCESSING' },
  });
  if (!claim.count) return true;
  try {
    await db.$transaction(
      async (tx) => {
        // Serialize opt-out and submission for this user. A completed opt-out wins.
        await lockMarketingUser(tx, next.userId);
        const [user, campaign] = await Promise.all([
          tx.user.findUnique({ where: { id: next.userId } }),
          tx.marketingCampaign.findUnique({ where: { id: next.campaignId } }),
        ]);
        if (
          !user?.email ||
          user.demoKey ||
          !marketingFlags(user).marketingSubscribed ||
          campaign?.status !== 'SENDING'
        ) {
          await tx.marketingDelivery.update({
            where: { id: next.id },
            data: { status: 'SKIPPED', errorCode: 'CONSENT_OR_CAMPAIGN_INACTIVE' },
          });
          return;
        }
        const token = user.marketingUnsubscribeToken ?? randomBytes(32).toString('hex');
        if (!user.marketingUnsubscribeToken)
          await tx.user.update({
            where: { id: user.id },
            data: { marketingUnsubscribeToken: token },
          });
        try {
          const jobId = await sendMarketingMail({
            id: next.id,
            email: user.email,
            subject: campaign.subject,
            text: campaign.text,
            unsubscribeUrl: config.MAIL_PUBLIC_ORIGIN + '/api/marketing/unsubscribe/' + token,
          });
          await tx.marketingDelivery.update({
            where: { id: next.id },
            data: { status: 'ACCEPTED', providerJobId: jobId },
          });
        } catch (error) {
          const failure =
            error instanceof MailFailure ? error : new MailFailure('MAIL_RESULT_UNKNOWN', true);
          await tx.marketingDelivery.update({
            where: { id: next.id },
            data: { status: failure.uncertain ? 'UNKNOWN' : 'FAILED', errorCode: failure.code },
          });
        }
      },
      { timeout: 15000 },
    );
  } catch {
    await db.marketingDelivery.updateMany({
      where: { id: next.id, status: 'PROCESSING' },
      data: { status: 'UNKNOWN', errorCode: 'RESULT_NOT_PERSISTED' },
    });
  }
  return true;
}
export function startMarketingWorker() {
  let busy = false;
  const timer = setInterval(() => {
    if (busy) return;
    busy = true;
    void processMarketingDelivery()
      .catch(() => console.error('[marketing] Не удалось обработать очередь.'))
      .finally(() => {
        busy = false;
      });
  }, 1000);
  timer.unref();
  return () => clearInterval(timer);
}
