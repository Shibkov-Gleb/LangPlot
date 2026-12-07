import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import {
  BillingRequest,
  CheckoutInput,
  CardInput,
  StubOutcome,
  RefundInput,
  isStaff,
  AdminAccessInput,
  RobokassaInboxFilter,
  RobokassaInboxResponse,
  HostedCheckout,
  HostedEmailCode,
} from '@langplot/shared';
import { app } from './app.js';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { requireUser, requireStaff } from './session.js';
import { ROBOKASSA_PAY_URL, robokassaAvailability } from './robokassa.js';
import { checkoutFields, reconcileRefund } from './robokassa-service.js';
import { escapeHtml, mailConfiguration } from './marketing-mail.js';
import {
  sendHostedCode,
  verifyHostedEmail,
  beginHostedCheckout,
  confirmHostedStop,
} from './hosted-subscriptions.js';
import { applyHostedPayment } from './hosted-payments.js';
import {
  subscriptionSnapshot,
  hasCourseAccess,
  attachStubCard,
  createCheckout,
  settleStub,
  stopRenewal,
  terminateNow,
  requestRefund,
  processRefund,
  processBillingDue,
  grantComplimentaryAccess,
} from './billing-service.js';
export function registerBillingRoutes() {
  app.post('/api/billing/hosted/email/code', requireUser, async (req, res) => {
    await sendHostedCode(req.user!.id, BillingRequest.parse(req.body).requestId);
    res.json({ ok: true });
  });
  app.post('/api/billing/hosted/email/verify', requireUser, async (req, res) => {
    await verifyHostedEmail(req.user!.id, HostedEmailCode.parse(req.body).code);
    res.json({ ok: true });
  });
  app.post('/api/billing/hosted/checkout', requireUser, async (req, res) => {
    res.json(await beginHostedCheckout(req.user!.id, HostedCheckout.parse(req.body)));
  });
  app.post(
    '/api/admin/billing/subscriptions/probe',
    requireUser,
    requireStaff,
    async (req, res) => {
      res.json(await beginHostedCheckout(req.user!.id, HostedCheckout.parse(req.body), true));
    },
  );
  app.get(
    '/api/admin/billing/subscriptions/stops',
    requireUser,
    requireStaff,
    async (_req, res) => {
      const rows = await db.hostedSubscription.findMany({
        where: { status: 'STOP_REQUESTED' },
        select: { id: true, userId: true, cancelRequestedAt: true },
        orderBy: { cancelRequestedAt: 'asc' },
        take: 100,
      });
      res.json({ rows });
    },
  );
  app.post(
    '/api/admin/billing/subscriptions/:id/stopped',
    requireUser,
    requireStaff,
    async (req, res) => {
      const input = z
        .object({
          confirmedInProvider: z.literal(true),
          evidence: z.string().trim().min(10).max(1000),
        })
        .strict()
        .parse(req.body);
      await confirmHostedStop(z.string().uuid().parse(req.params.id), req.user!.id, input.evidence);
      res.json({ ok: true });
    },
  );
  app.post(
    '/api/admin/billing/subscriptions/notifications/:id/match',
    requireUser,
    requireStaff,
    async (req, res) => {
      if (req.user!.role !== 'SUPERADMIN')
        throw new ApiError(
          403,
          'SUPERADMIN_REQUIRED',
          'Привязка доступна главному администратору.',
        );
      const input = z
        .object({
          userId: z.string().uuid(),
          confirmedInProvider: z.literal(true),
          evidence: z.string().trim().min(10).max(1000),
        })
        .strict()
        .parse(req.body);
      await applyHostedPayment(z.string().uuid().parse(req.params.id), input.userId, undefined, {
        actorId: req.user!.id,
        evidence: input.evidence,
      });
      res.json({ ok: true });
    },
  );
  app.get(
    '/api/admin/billing/subscriptions/notifications',
    requireUser,
    requireStaff,
    async (req, res) => {
      const filter = RobokassaInboxFilter.parse(req.query);
      const where = filter.status ? { status: filter.status } : {};
      const [rows, total] = await db.$transaction([
        db.robokassaNotification.findMany({
          where,
          select: {
            id: true,
            shop: true,
            opKey: true,
            invoiceId: true,
            state: true,
            amount: true,
            paymentMethod: true,
            providerAt: true,
            receivedAt: true,
            status: true,
            orderId: true,
            source: true,
            resolution: true,
          },
          orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
          skip: (filter.page - 1) * 30,
          take: 30,
        }),
        db.robokassaNotification.count({ where }),
      ]);
      res.json(
        RobokassaInboxResponse.parse({
          rows: rows.map((row) => ({
            ...row,
            providerAt: row.providerAt.toISOString(),
            receivedAt: row.receivedAt.toISOString(),
          })),
          total,
          page: filter.page,
        }),
      );
    },
  );
  app.get(
    '/api/admin/billing/subscriptions/notifications/:id/payload',
    requireUser,
    requireStaff,
    async (req, res) => {
      if (req.user!.role !== 'SUPERADMIN')
        throw new ApiError(
          403,
          'SUPERADMIN_REQUIRED',
          'Данные уведомления доступны главному администратору.',
        );
      const row = await db.robokassaNotification.findUnique({
        where: { id: z.string().uuid().parse(req.params.id) },
      });
      if (!row) throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Уведомление не найдено.');
      res.setHeader('Content-Disposition', 'attachment; filename="robokassa-result2.json"');
      res.json({ result2: row.payload, resultUrl: row.classicPayload });
    },
  );
  app.get('/api/billing/availability', (_req, res) => res.json(robokassaAvailability()));
  app.use('/api', async (req, _res, next) => {
    if (
      req.user &&
      !isStaff(req.user.role) &&
      /^\/(?:plays|lessons|materials|learn|archive)(?:\/|$)|^\/courses\/[^/]+\/[^/]+(?:\/|$)/.test(
        req.path,
      ) &&
      !(await hasCourseAccess(req.user))
    )
      throw new ApiError(
        402,
        'SUBSCRIPTION_REQUIRED',
        'Бесплатный или оплаченный период завершён. Выберите подписку, чтобы продолжить. Прогресс сохранён.',
      );
    next();
  });
  const send = async (req: { user?: { id: string } }, res: { json: (value: unknown) => unknown }) =>
    res.json(
      await subscriptionSnapshot(await db.user.findUniqueOrThrow({ where: { id: req.user!.id } })),
    );
  app.get('/api/billing', requireUser, send);
  app.get('/api/admin/users/:id/billing', requireUser, requireStaff, async (req, res) => {
    const user = await db.user.findFirst({
      where: { id: z.string().uuid().parse(req.params.id), email: { not: null }, demoKey: null },
    });
    if (!user) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Аккаунт не найден.');
    res.json(await subscriptionSnapshot(user, new Date(), true));
  });
  app.post('/api/admin/users/:id/access', requireUser, requireStaff, async (req, res) => {
    const userId = z.string().uuid().parse(req.params.id);
    await grantComplimentaryAccess(userId, req.user!.id, AdminAccessInput.parse(req.body));
    res.json(
      await subscriptionSnapshot(
        await db.user.findUniqueOrThrow({ where: { id: userId } }),
        new Date(),
        true,
      ),
    );
  });
  app.get('/api/billing/export', requireUser, async (req, res) => {
    const orders = await db.billingOrder.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });
    const cell = (value: unknown) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    const rows = [
      ['Заказ', 'Статус', 'Сумма, коп.', 'Режим', 'Дата', 'Начало доступа', 'Конец доступа'],
      ...orders.map((o) => [
        o.id,
        o.status,
        o.amount,
        o.provider === 'stub' || o.providerTest ? 'Тестовый' : 'Реальный',
        o.createdAt.toISOString(),
        o.periodStart?.toISOString(),
        o.periodEnd?.toISOString(),
      ]),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="langplot-my-orders.csv"');
    res.send('\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n'));
  });
  app.post('/api/billing/welcome', requireUser, async (req, res) => {
    await subscriptionSnapshot(req.user!);
    await db.billingAccount.update({
      where: { userId: req.user!.id },
      data: { welcomeSeenAt: new Date() },
    });
    await send(req, res);
  });
  app.post('/api/billing/card', requireUser, async (req, res) => {
    const input = CardInput.parse(req.body);
    await attachStubCard(req.user!.id, input.requestId);
    await send(req, res);
  });
  app.post('/api/billing/checkout', requireUser, async (req, res) => {
    const order = await createCheckout(req.user!.id, CheckoutInput.parse(req.body));
    res.json({
      orderId: order.id,
      checkoutUrl:
        order.provider === 'robokassa' ? '/api/billing/orders/' + order.id + '/pay' : null,
    });
  });
  app.get('/api/billing/orders/:id/pay', requireUser, async (req, res) => {
    const fields = await checkoutFields(req.user!.id, z.string().uuid().parse(req.params.id));
    const nonce = randomBytes(18).toString('base64');
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; form-action https://auth.robokassa.ru; base-uri 'none'; frame-ancestors 'none'`,
    );
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.type('html').send(
      `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Переход к оплате — LangPlot</title><style nonce="${nonce}">body{background:#0b1116;color:#edf4ee;font:16px/1.7 system-ui;max-width:560px;padding:60px 24px;margin:auto}button{padding:14px 20px;font:inherit;background:#b5edcf;border:0;border-radius:8px;cursor:pointer}a{color:#b5edcf}</style><h1>Переходим к оплате</h1><p>Данные карты вводятся на защищённой странице Robokassa.</p><form method="post" action="${ROBOKASSA_PAY_URL}">${Object.entries(
        fields,
      )
        .map(
          ([key, value]) =>
            `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(value)}">`,
        )
        .join(
          '',
        )}<button>Открыть Robokassa</button></form><p><a href="/dashboard/subscription">Вернуться к подписке</a></p><script nonce="${nonce}">document.forms[0].submit()</script></html>`,
    );
  });
  app.post('/api/billing/orders/:id/simulate', requireUser, async (req, res) => {
    await settleStub(req.user!.id, String(req.params.id), StubOutcome.parse(req.body).outcome);
    await send(req, res);
  });
  app.post('/api/billing/renewal/stop', requireUser, async (req, res) => {
    await stopRenewal(req.user!.id, BillingRequest.parse(req.body).requestId);
    await send(req, res);
  });
  app.post('/api/billing/card/revoke', requireUser, async (req, res) => {
    await stopRenewal(req.user!.id, BillingRequest.parse(req.body).requestId, true);
    await send(req, res);
  });
  app.post('/api/billing/terminate', requireUser, async (req, res) => {
    await terminateNow(req.user!.id, BillingRequest.parse(req.body).requestId);
    await send(req, res);
  });
  app.post('/api/billing/refunds', requireUser, async (req, res) => {
    await requestRefund(req.user!.id, RefundInput.parse(req.body));
    await send(req, res);
  });
  app.get('/api/admin/billing', requireUser, requireStaff, async (req, res) => {
    const filter = z
      .object({
        status: z.enum(['PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED']).optional(),
        userId: z.string().uuid().optional(),
        page: z.coerce.number().int().min(1).default(1),
      })
      .parse(req.query);
    const where = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.userId ? { userId: filter.userId } : {}),
    };
    const [orders, total, refunds, trial, legacy, active] = await Promise.all([
      db.billingOrder.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (filter.page - 1) * 30,
        take: 30,
      }),
      db.billingOrder.count({ where }),
      db.billingRefund.findMany({
        where: { status: { in: ['REQUESTED', 'PROCESSING', 'UNKNOWN', 'FAILED'] } },
        orderBy: { dueAt: 'asc' },
        take: 100,
      }),
      db.billingAccount.count({
        where: {
          legacyFree: false,
          terminatedAt: null,
          trialEndsAt: { gt: new Date() },
          accessUntil: null,
        },
      }),
      db.billingAccount.count({ where: { legacyFree: true } }),
      db.billingAccount.count({ where: { accessUntil: { gt: new Date() }, terminatedAt: null } }),
    ]);
    res.json({
      orders,
      total,
      page: filter.page,
      refunds,
      metrics: { trial, legacy, active },
      simulated: robokassaAvailability().testMode,
      provider: robokassaAvailability(),
      billingMail: mailConfiguration('billing').configured,
    });
  });
  app.get('/api/admin/billing/export', requireUser, requireStaff, async (req, res) => {
    const status = z
      .enum(['PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED'])
      .optional()
      .parse(req.query.status);
    const userId = z.string().uuid().optional().parse(req.query.userId);
    const orders = await db.billingOrder.findMany({
      where: { ...(status ? { status } : {}), ...(userId ? { userId } : {}) },
      orderBy: { createdAt: 'desc' },
    });
    const cell = (value: unknown) =>
      '"' +
      String(value ?? '')
        .replace(/^[=+@\-\t\r]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const columns = [
      'Заказ',
      'Счёт Robokassa',
      'Псевдонимный ID ученика',
      'Статус',
      'Сумма, коп.',
      'Провайдер',
      'Режим',
      'Создан',
      'Оплачен',
      'Начало доступа',
      'Конец доступа',
    ];
    const rows = orders.map((o) => [
      o.id,
      o.providerInvoiceId ?? o.invoiceId,
      o.userId,
      o.status,
      o.amount,
      o.provider,
      o.provider === 'stub' || o.providerTest ? 'Тестовый' : 'Реальный',
      o.createdAt.toISOString(),
      o.paidAt?.toISOString(),
      o.periodStart?.toISOString(),
      o.periodEnd?.toISOString(),
    ]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="langplot-billing.csv"');
    res.send('\uFEFF' + [columns, ...rows].map((row) => row.map(cell).join(';')).join('\r\n'));
  });
  app.post('/api/admin/billing/refunds/:id', requireUser, requireStaff, async (req, res) => {
    const input = z
      .object({
        decision: z.enum(['approve', 'reject']),
        explanation: z.string().trim().max(2000).default(''),
      })
      .strict()
      .parse(req.body);
    await processRefund(String(req.params.id), req.user!.id, input.decision, input.explanation);
    res.json({ ok: true });
  });
  app.post('/api/admin/billing/process', requireUser, requireStaff, async (_req, res) => {
    await processBillingDue();
    res.json({ ok: true });
  });
  app.post(
    '/api/admin/billing/refunds/:id/reconcile',
    requireUser,
    requireStaff,
    async (req, res) => {
      if (req.user!.role !== 'SUPERADMIN')
        throw new ApiError(
          403,
          'SUPERADMIN_REQUIRED',
          'Ручная сверка доступна главному администратору.',
        );
      const input = z
        .object({ providerRequestId: z.string().uuid(), confirmedInDashboard: z.literal(true) })
        .strict()
        .parse(req.body);
      await reconcileRefund(String(req.params.id), input.providerRequestId, req.user!.id);
      res.json({ ok: true });
    },
  );
}
