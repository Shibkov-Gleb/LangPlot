import { z } from 'zod';
import {
  BillingRequest,
  CheckoutInput,
  CardInput,
  StubOutcome,
  RefundInput,
  isStaff,
} from '@langplot/shared';
import { app } from './app.js';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { requireUser, requireStaff } from './session.js';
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
} from './billing-service.js';
export function registerBillingRoutes() {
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
        'Тестовый',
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
    res.json({ orderId: order.id });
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
  app.post('/api/billing/robokassa/notification', (_req, _res) => {
    throw new ApiError(
      503,
      'PAYMENT_PROVIDER_NOT_CONFIGURED',
      'Robokassa пока не подключена. Уведомление не принято.',
    );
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
        where: { status: { in: ['REQUESTED', 'FAILED'] } },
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
      simulated: true,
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
      'Псевдонимный ID ученика',
      'Статус',
      'Сумма, коп.',
      'Провайдер',
      'Создан',
      'Оплачен',
      'Начало доступа',
      'Конец доступа',
    ];
    const rows = orders.map((o) => [
      o.id,
      o.userId,
      o.status,
      o.amount,
      o.provider,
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
}
