import { randomUUID } from 'node:crypto';
import { Prisma, type User, type BillingAccount, type BillingOrder } from '@prisma/client';
import {
  BILLING_DAY,
  TRIAL_HOURS,
  BillingResponse,
  isStaff,
  LEGAL_VERSION,
  billingDate,
  rubles,
  unusedAmount,
  nextAccessStart,
  canBuyPeriod,
  type CheckoutInput,
} from '@langplot/shared';
import type { z } from 'zod';
import { db } from './db.js';
import { config } from './config.js';
import { ApiError } from './errors.js';
import { StubBillingGateway, type BillingGateway } from './billing-provider.js';
import { robokassaAvailability, requireRobokassaReady } from './robokassa.js';
type Tx = Prisma.TransactionClient;
const gateway = new StubBillingGateway();
export const billingMode = () => config.BILLING_MODE;
const date = (value: Date | null) => value?.toISOString() ?? null;
export async function currentPlan(tx: Tx = db) {
  const plan = await tx.billingPlan.findFirst({
    where: { active: true, offeredAt: { lte: new Date() } },
    orderBy: { offeredAt: 'desc' },
  });
  if (!plan)
    throw new ApiError(503, 'BILLING_NOT_READY', 'Тариф пока недоступен. Обратитесь в поддержку.');
  return plan;
}
export async function initializeTrial(tx: Tx, userId: string, at: Date) {
  return tx.billingAccount.create({
    data: {
      userId,
      trialStartedAt: at,
      trialEndsAt: new Date(at.getTime() + TRIAL_HOURS * 3600000),
    },
  });
}
async function ensure(tx: Tx, user: User) {
  const where = { userId: user.id };
  const existing = await tx.billingAccount.findUnique({ where });
  if (existing) return existing;
  const first = await tx.billingPlan.findFirst({ orderBy: { offeredAt: 'asc' } });
  const legacy = !!first && user.createdAt < first.offeredAt;
  // The profile and access middleware can initialize a legacy account concurrently.
  await tx.billingAccount.createMany({
    skipDuplicates: true,
    data: {
      userId: user.id,
      legacyFree: legacy,
      trialStartedAt: legacy ? null : user.createdAt,
      trialEndsAt: legacy ? null : new Date(user.createdAt.getTime() + TRIAL_HOURS * 3600000),
    },
  });
  return tx.billingAccount.findUniqueOrThrow({ where });
}
export function accessState(account: BillingAccount, role: User['role'], now = new Date()) {
  if (isStaff(role)) return 'STAFF' as const;
  if (account.legacyFree) return 'LEGACY' as const;
  if (account.terminatedAt) return 'TERMINATED' as const;
  if (account.accessUntil && account.accessUntil > now) return 'ACTIVE' as const;
  if (account.trialEndsAt && account.trialEndsAt > now) return 'TRIAL' as const;
  return 'EXPIRED' as const;
}
export function requireCheckoutDue(state: ReturnType<typeof accessState>) {
  if (!canBuyPeriod(state))
    throw new ApiError(
      409,
      'BILLING_NOT_DUE',
      state === 'TRIAL'
        ? 'Оформить подписку и привязать карту можно после семи бесплатных суток.'
        : 'Сейчас оплачивать новый период не требуется.',
    );
}
export async function hasCourseAccess(user: User, now = new Date()) {
  if (isStaff(user.role) || user.demoKey?.startsWith('guest-lesson:')) return true;
  const account = await ensure(db, user);
  return ['STAFF', 'LEGACY', 'TRIAL', 'ACTIVE'].includes(accessState(account, user.role, now));
}
export async function subscriptionSnapshot(
  user: User,
  now = new Date(),
  includeGrantAudit = false,
) {
  const account = await ensure(db, user),
    plan = await currentPlan();
  const [card, orders, refunds, notices, grants, hosted] = await Promise.all([
    account.cardId
      ? db.billingCard.findFirst({
          where: { id: account.cardId, userId: user.id, revokedAt: null },
        })
      : null,
    db.billingOrder.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    db.billingRefund.findMany({
      where: { userId: user.id },
      orderBy: { requestedAt: 'desc' },
      take: 100,
    }),
    db.billingNotice.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    db.billingGrant.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    db.hostedSubscription.findUnique({ where: { userId: user.id } }),
  ]);
  const state = accessState(account, user.role, now);
  const start = nextAccessStart(account, now);
  const deadline = nextAccessStart(account, now);
  const remind =
    ['TRIAL', 'ACTIVE'].includes(state) &&
    deadline.getTime() > now.getTime() &&
    deadline.getTime() - now.getTime() <= 2 * BILLING_DAY;
  return BillingResponse.parse({
    ...robokassaAvailability(),
    hosted: hosted
      ? {
          status: hosted.status,
          email: hosted.email,
          emailVerified: !!hosted.verifiedAt,
          consentAt: date(hosted.consentAt),
          cancelRequestedAt: date(hosted.cancelRequestedAt),
          stoppedAt: date(hosted.stoppedAt),
          lastPaidAt: date(hosted.lastPaidAt),
        }
      : null,
    extensionStartsAt: start.toISOString(),
    reminder: remind
      ? {
          kind:
            state === 'TRIAL' && deadline.getTime() === account.trialEndsAt?.getTime()
              ? 'trial'
              : 'access',
          endsAt: deadline.toISOString(),
        }
      : null,
    grants: grants.map((g) => ({
      id: g.id,
      days: g.days,
      reason: includeGrantAudit ? g.reason : '',
      actorName: includeGrantAudit ? g.actorName : 'Команда LangPlot',
      startAt: g.startAt.toISOString(),
      endAt: g.endAt.toISOString(),
      revokedAt: date(g.revokedAt),
      createdAt: g.createdAt.toISOString(),
    })),
    plan: { id: plan.id, amount: plan.amount, hours: plan.hours, currency: 'RUB' },
    state,
    access: ['STAFF', 'LEGACY', 'TRIAL', 'ACTIVE'].includes(state),
    trialStartedAt: date(account.trialStartedAt),
    trialEndsAt: date(account.trialEndsAt),
    accessUntil: date(account.accessUntil),
    welcomeSeen: !!account.welcomeSeenAt,
    autoRenew: account.autoRenew,
    nextPaymentAt: date(account.nextPaymentAt),
    card: card
      ? { id: card.id, brand: card.brand, last4: card.last4, simulated: card.provider === 'stub' }
      : null,
    orders: orders.map((o) => ({
      id: o.id,
      status: o.status,
      kind: o.kind,
      amount: o.amount,
      createdAt: date(o.createdAt),
      paidAt: date(o.paidAt),
      start: date(o.periodStart),
      end: date(o.periodEnd),
      autoRenew: o.autoRenew,
      simulated: o.provider === 'stub' || o.providerTest,
      invoiceId: o.invoiceId,
      providerInvoiceId: o.providerInvoiceId,
      checkoutAvailable:
        o.provider === 'robokassa' &&
        o.kind === 'PURCHASE' &&
        o.status === 'PENDING' &&
        o.createdAt.getTime() + 900000 > Date.now(),
      receiptStatus: o.receiptStatus,
      failure: o.failure,
      accessCancelledAt: date(o.accessCancelledAt),
    })),
    refunds: refunds.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      amount: r.amount,
      reason: r.reason,
      status: r.status,
      requestedAt: date(r.requestedAt),
      dueAt: date(r.dueAt),
      processedAt: date(r.processedAt),
    })),
    notices: notices.map((n) => ({
      id: n.id,
      kind: n.kind,
      text: n.text,
      createdAt: date(n.createdAt),
    })),
  });
}
export async function locked<T>(
  userId: string,
  operation: (tx: Tx, user: User, account: BillingAccount) => Promise<T>,
) {
  return db.$transaction(
    async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Аккаунт не найден.');
      await ensure(tx, user);
      await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId"=${userId} FOR UPDATE`;
      return operation(
        tx,
        await tx.user.findUniqueOrThrow({ where: { id: userId } }),
        await tx.billingAccount.findUniqueOrThrow({ where: { userId } }),
      );
    },
    { timeout: 15000 },
  );
}
export async function notice(
  tx: Tx,
  userId: string,
  key: string,
  kind: string,
  text: string,
  email?: string,
) {
  const recipient =
    billingMode() === 'robokassa'
      ? (email ??
        (await tx.user.findUnique({ where: { id: userId }, select: { email: true } }))?.email)
      : null;
  await tx.billingNotice.upsert({
    where: { key },
    update: {},
    create: {
      userId,
      key,
      kind,
      text,
      email: recipient,
      mailStatus: recipient ? 'PENDING' : 'NONE',
    },
  });
}
export async function consent(
  tx: Tx,
  userId: string,
  requestId: string,
  kind: string,
  text: string,
) {
  const existing = await tx.billingConsent.findUnique({
    where: { userId_requestId: { userId, requestId } },
  });
  if (existing) {
    if (existing.kind !== kind || existing.text !== text)
      throw new ApiError(
        409,
        'BILLING_IDEMPOTENCY_CONFLICT',
        'Идентификатор уже использован для другого действия.',
      );
    return { record: existing, replayed: true };
  }
  return {
    record: await tx.billingConsent.create({
      data: { userId, requestId, kind, text, legalVersion: LEGAL_VERSION },
    }),
    replayed: false,
  };
}
function configured() {
  if (billingMode() !== 'stub')
    throw new ApiError(
      503,
      'PAYMENT_PROVIDER_NOT_CONFIGURED',
      'Платёжная форма пока недоступна. Деньги не списываются.',
    );
}
export async function cancelPending(tx: Tx, userId: string) {
  await tx.billingOrder.updateMany({
    where: { userId, status: 'PENDING' },
    data: { status: 'CANCELLED', failure: 'ACCOUNT_CHANGED' },
  });
}
export async function attachStubCard(userId: string, requestId: string) {
  configured();
  await locked(userId, async (tx, user, account) => {
    requireCheckoutDue(accessState(account, user.role));
    const accepted = await consent(
      tx,
      userId,
      requestId,
      'CARD_LINK',
      'Добавить тестовый способ оплаты. Это не разрешает регулярные списания.',
    );
    if (accepted.replayed) return;
    if (
      account.cardId &&
      (await tx.billingCard.findFirst({ where: { id: account.cardId, revokedAt: null } }))
    )
      return;
    const card = await tx.billingCard.create({ data: { userId, token: 'stub:' + randomUUID() } });
    await tx.billingAccount.update({
      where: { userId },
      data: { cardId: card.id, autoRenew: false, nextPaymentAt: null, revision: { increment: 1 } },
    });
    await cancelPending(tx, userId);
    await notice(
      tx,
      userId,
      accepted.record.id,
      'CARD_LINK',
      'Добавлена демо-карта •••• 4242. Реальная карта не запрашивалась. Автопродление не включено.',
    );
  });
}
export async function createCheckout(userId: string, input: z.infer<typeof CheckoutInput>) {
  const real = billingMode() === 'robokassa';
  if (real && config.ROBOKASSA_SUBSCRIPTIONS_MODE === 'hosted' && input.autoRenew)
    throw new ApiError(
      503,
      'HOSTED_SUBSCRIPTIONS_SETUP',
      'Регулярные списания оформляются через готовую подписку Robokassa.',
    );
  if (real) requireRobokassaReady();
  else configured();
  return locked(userId, async (tx, user, account) => {
    if (
      real &&
      config.ROBOKASSA_SUBSCRIPTIONS_MODE === 'hosted' &&
      (await tx.hostedSubscription.count({
        where: { userId, consentAt: { not: null }, status: { not: 'STOPPED' } },
      }))
    )
      throw new ApiError(
        409,
        'HOSTED_SUBSCRIPTION_EXISTS',
        'Сначала отключите готовую подписку Robokassa, чтобы отдельная оплата не пересеклась с её списаниями.',
      );
    const existing = await tx.billingOrder.findUnique({
      where: { userId_requestId: { userId, requestId: input.requestId } },
    });
    if (existing) {
      if (
        existing.planId !== input.planId ||
        existing.autoRenew !== input.autoRenew ||
        existing.autoRenew !== input.recurringConsent ||
        existing.email !== input.email
      )
        throw new ApiError(409, 'BILLING_IDEMPOTENCY_CONFLICT', 'Этот запрос уже использован.');
      return existing;
    }
    const now = new Date();
    requireCheckoutDue(accessState(account, user.role, now));
    const plan = await currentPlan(tx);
    if (input.planId !== plan.id)
      throw new ApiError(409, 'PRICE_CHANGED', 'Условия тарифа изменились. Проверьте их ещё раз.');
    if (input.autoRenew !== input.recurringConsent)
      throw new ApiError(
        400,
        'RECURRING_CONSENT_REQUIRED',
        'Разрешение регулярных списаний должно быть отдельным и явным.',
      );
    const card = account.cardId
      ? await tx.billingCard.findFirst({
          where: {
            id: account.cardId,
            userId,
            revokedAt: null,
            provider: real ? 'robokassa' : 'stub',
          },
        })
      : null;
    if (input.autoRenew && real && !robokassaAvailability().recurringAvailable)
      throw new ApiError(
        409,
        'RECURRING_UNAVAILABLE',
        'Автопродление пока недоступно. Можно оплатить один период.',
      );
    if (input.autoRenew && !card && !real)
      throw new ApiError(409, 'CARD_REQUIRED', 'Сначала добавьте способ оплаты.');
    if (real) await cancelPending(tx, userId);
    const text = `${real ? 'Заказ' : 'Тестовый заказ'}: ${rubles(plan.amount)} за ${plan.hours} часов. ${input.autoRenew ? 'Разрешаю ООО «РОБОКАССА» (ИНН 5047063929) по поручению исполнителя списывать эту сумму каждые 30 суток до отключения.' : 'Один период, без регулярных списаний.'} Редакция ${input.legalVersion}.`;
    const order = await tx.billingOrder.create({
      data: {
        userId,
        requestId: input.requestId,
        amount: plan.amount,
        hours: plan.hours,
        planId: plan.id,
        legalVersion: input.legalVersion,
        consentText: text,
        email: input.email,
        autoRenew: input.autoRenew,
        cardId: card?.id,
        accountRevision: account.revision,
        provider: real ? 'robokassa' : 'stub',
        providerTest: real && config.ROBOKASSA_TEST_MODE === 'true',
        merchantLogin: real ? config.ROBOKASSA_MERCHANT_LOGIN : null,
        receiptStatus: real ? 'PENDING' : 'SIMULATED',
      },
    });
    await consent(tx, userId, input.requestId, input.autoRenew ? 'RECURRING' : 'PURCHASE', text);
    return order;
  });
}
export async function grant(
  tx: Tx,
  user: User,
  account: BillingAccount,
  order: BillingOrder,
  at: Date,
  paymentId?: string,
) {
  const start = nextAccessStart(account, at);
  const end = new Date(start.getTime() + order.hours * 3600000);
  await tx.billingOrder.update({
    where: { id: order.id },
    data: {
      status: 'SUCCEEDED',
      paidAt: at,
      periodStart: start,
      periodEnd: end,
      providerPaymentId: paymentId ?? 'stub:' + order.id,
      receiptStatus:
        order.provider === 'robokassa' ? (order.providerTest ? 'TEST' : 'SUBMITTED') : 'SIMULATED',
    },
  });
  await tx.billingAccount.update({
    where: { userId: user.id },
    data: {
      accessUntil: end,
      terminatedAt: null,
      autoRenew: order.autoRenew,
      nextPaymentAt: order.autoRenew ? end : null,
      planId: order.planId,
      consentId: order.kind === 'RENEWAL' ? account.consentId : order.requestId,
      ...(order.provider === 'robokassa' ? { cardId: order.autoRenew ? order.cardId : null } : {}),
      revision: { increment: 1 },
    },
  });
  if (!isStaff(user.role))
    await tx.user.update({
      where: { id: user.id },
      data: { role: 'SUBSCRIBER', subscribedAt: at },
    });
  if (order.provider === 'robokassa' && !order.providerTest)
    await tx.firstPayment.createMany({
      data: [{ userId: user.id, confirmationId: 'robokassa:' + order.invoiceId, paidAt: at }],
      skipDuplicates: true,
    });
  await notice(
    tx,
    user.id,
    'paid:' + order.id,
    'PAYMENT',
    order.provider === 'robokassa'
      ? `${order.providerTest ? 'Тестовый платёж подтверждён' : 'Оплата подтверждена'}: ${rubles(order.amount)}. Доступ до ${billingDate(end)}. ${order.autoRenew ? 'Следующее списание — ' + billingDate(end) + '.' : 'Автопродление выключено.'} ${order.providerTest ? 'Деньги не списывались.' : 'Чек направляет Robokassa на указанную при оплате почту.'}`
      : `Тестовый период ${rubles(order.amount)} открыт до ${billingDate(end)}. ${order.autoRenew ? 'Следующая тестовая оплата — ' + billingDate(end) + '.' : 'Автопродление выключено.'} Реального платежа и чека НПД не было.`,
    order.email,
  );
}
export async function settleStub(
  userId: string,
  orderId: string,
  outcome: 'success' | 'failure' | 'cancel',
) {
  configured();
  await locked(userId, async (tx, user, account) => {
    const order = await tx.billingOrder.findFirst({ where: { id: orderId, userId } });
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Заказ не найден.');
    if (order.provider !== 'stub')
      throw new ApiError(409, 'REAL_ORDER', 'Этот заказ подтверждается только платёжной системой.');
    if (order.status !== 'PENDING') return;
    const now = new Date();
    if (
      order.accountRevision !== account.revision ||
      now.getTime() - order.createdAt.getTime() > 900000
    ) {
      await tx.billingOrder.update({
        where: { id: order.id },
        data: { status: 'CANCELLED', failure: 'CHECKOUT_EXPIRED' },
      });
      return;
    }
    if (outcome !== 'success') {
      await tx.billingOrder.update({
        where: { id: order.id },
        data: {
          status: outcome === 'cancel' ? 'CANCELLED' : 'FAILED',
          failure: outcome === 'cancel' ? 'USER_CANCELLED' : 'DECLINED',
        },
      });
      await notice(
        tx,
        userId,
        'failed:' + order.id,
        'PAYMENT_FAILED',
        'Тестовая оплата не завершена. Новый период не открыт, задолженности нет. Можно оформить новый заказ.',
      );
      return;
    }
    if (
      order.autoRenew &&
      (!order.cardId ||
        !(await tx.billingCard.findFirst({ where: { id: order.cardId, userId, revokedAt: null } })))
    )
      throw new ApiError(409, 'CARD_REVOKED', 'С этого способа оплаты списания запрещены.');
    await grant(tx, user, account, order, now);
  });
}
export async function stopRenewal(userId: string, requestId: string, revoke = false) {
  await locked(userId, async (tx, _user, account) => {
    if (await (await import('./hosted-subscriptions.js')).requestHostedStop(tx, userId, requestId))
      return;
    const event = await consent(
      tx,
      userId,
      requestId,
      revoke ? 'REVOKE' : 'STOP_RENEWAL',
      revoke
        ? 'Запретить списания с сохранённого способа оплаты, включая повторы.'
        : 'Отключить автопродление с момента получения распоряжения.',
    );
    if (event.replayed) return;
    if (revoke && account.cardId) {
      const card = await tx.billingCard.findUnique({ where: { id: account.cardId } });
      if (card) {
        await gateway.revoke(card.token);
        await tx.billingCard.update({ where: { id: card.id }, data: { revokedAt: new Date() } });
      }
    }
    await tx.billingAccount.update({
      where: { userId },
      data: {
        autoRenew: false,
        nextPaymentAt: null,
        ...(revoke ? { cardId: null } : {}),
        revision: { increment: 1 },
      },
    });
    await cancelPending(tx, userId);
    await notice(
      tx,
      userId,
      event.record.id,
      revoke ? 'CARD_REVOKED' : 'RENEWAL_STOPPED',
      `${revoke ? 'Использование сохранённых реквизитов запрещено, включая повторные списания.' : 'Автопродление отключено.'} ${account.accessUntil ? 'Доступ сохраняется до ' + billingDate(account.accessUntil) + '.' : 'Бесплатный доступ не изменился.'}`,
    );
  });
  await (await import('./hosted-cancellation.js')).dispatchHostedStop(userId);
}
export async function grantComplimentaryAccess(
  userId: string,
  actorId: string,
  input: { requestId: string; days: number; reason: string },
  now = new Date(),
) {
  return locked(userId, async (tx, user, account) => {
    const actor = await tx.user.findUnique({ where: { id: actorId } });
    if (!actor || !isStaff(actor.role))
      throw new ApiError(403, 'ADMIN_REQUIRED', 'Выдача доступа доступна администраторам.');
    if (!user.email || user.demoKey)
      throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Аккаунт не найден.');
    const replay = await tx.billingGrant.findUnique({
      where: { userId_requestId: { userId, requestId: input.requestId } },
    });
    if (replay) {
      if (
        replay.days !== input.days ||
        replay.reason !== input.reason ||
        replay.actorId !== actorId
      )
        throw new ApiError(
          409,
          'BILLING_IDEMPOTENCY_CONFLICT',
          'Запрос уже использован для другой выдачи доступа.',
        );
      return replay;
    }
    if (isStaff(user.role) || account.legacyFree)
      throw new ApiError(409, 'UNLIMITED_ACCESS', 'У аккаунта уже есть бессрочный доступ.');
    const start = nextAccessStart(account, now),
      end = new Date(start.getTime() + input.days * BILLING_DAY);
    const grant = await tx.billingGrant.create({
      data: {
        userId,
        actorId,
        actorName: actor.name,
        requestId: input.requestId,
        days: input.days,
        reason: input.reason,
        startAt: start,
        endAt: end,
      },
    });
    await tx.billingAccount.update({
      where: { userId },
      data: {
        accessUntil: end,
        terminatedAt: null,
        autoRenew: false,
        nextPaymentAt: null,
        consentId: null,
        revision: { increment: 1 },
      },
    });
    await cancelPending(tx, userId);
    const changed = await tx.user.updateMany({
      where: { id: userId, role: user.role },
      data: { role: 'SUBSCRIBER', subscribedAt: user.subscribedAt ?? now },
    });
    if (!changed.count)
      throw new ApiError(409, 'ROLE_CHANGED', 'Права аккаунта изменились. Обновите карточку.');
    await tx.crmEvent.create({
      data: {
        userId,
        authorId: actorId,
        text: `Выдан бесплатный доступ на ${input.days} суток: с ${billingDate(start)} до ${billingDate(end)}. Основание: ${input.reason}`,
      },
    });
    await notice(
      tx,
      userId,
      'grant:' + grant.id,
      'ACCESS_GRANTED',
      `Команда LangPlot добавила ${input.days} суток доступа. Новый срок — до ${billingDate(end)}. ${(await tx.hostedSubscription.count({ where: { userId, consentAt: { not: null }, status: { not: 'STOPPED' } } })) ? 'Подаренные дни не меняют расписание Robokassa. Его можно отменить в разделе подписки.' : 'Оплата не требуется, автопродление выключено.'}`,
    );
    return grant;
  });
}

// Remove only the unused part of a refunded period; keep all later paid/gift days.
export async function removePaidEntitlement(tx: Tx, order: BillingOrder, now = new Date()) {
  if (order.accessCancelledAt || !order.periodStart || !order.periodEnd) return;
  if (order.providerInvoiceId)
    await (
      await import('./hosted-subscriptions.js')
    ).requestHostedStop(tx, order.userId, 'refund-stop:' + order.id);
  await tx.billingOrder.update({ where: { id: order.id }, data: { accessCancelledAt: now } });
  const removed = Math.max(
    0,
    order.periodEnd.getTime() - Math.max(now.getTime(), order.periodStart.getTime()),
  );
  if (!removed) return;
  const [following, gifts, account, user] = await Promise.all([
    tx.billingOrder.findMany({
      where: {
        userId: order.userId,
        status: 'SUCCEEDED',
        accessCancelledAt: null,
        periodStart: { gte: order.periodEnd },
      },
    }),
    tx.billingGrant.findMany({
      where: { userId: order.userId, revokedAt: null, startAt: { gte: order.periodEnd } },
    }),
    tx.billingAccount.findUniqueOrThrow({ where: { userId: order.userId } }),
    tx.user.findUniqueOrThrow({ where: { id: order.userId } }),
  ]);
  for (const row of following)
    await tx.billingOrder.update({
      where: { id: row.id },
      data: {
        periodStart: new Date(row.periodStart!.getTime() - removed),
        periodEnd: new Date(row.periodEnd!.getTime() - removed),
      },
    });
  for (const row of gifts)
    await tx.billingGrant.update({
      where: { id: row.id },
      data: {
        startAt: new Date(row.startAt.getTime() - removed),
        endAt: new Date(row.endAt.getTime() - removed),
      },
    });
  const end = new Date(
    Math.max(
      now.getTime(),
      (account.accessUntil?.getTime() ?? now.getTime()) - removed,
      account.terminatedAt ? 0 : (account.trialEndsAt?.getTime() ?? 0),
    ),
  );
  await tx.billingAccount.update({
    where: { userId: order.userId },
    data: {
      accessUntil: end.getTime() === account.trialEndsAt?.getTime() ? null : end,
      terminatedAt: end > now ? null : now,
      autoRenew: false,
      nextPaymentAt: null,
      revision: { increment: 1 },
    },
  });
  await cancelPending(tx, order.userId);
  const remainingPaid = await tx.billingOrder.count({
    where: {
      userId: order.userId,
      status: 'SUCCEEDED',
      accessCancelledAt: null,
      periodEnd: { gt: now },
    },
  });
  const remainingGifts = await tx.billingGrant.count({
    where: { userId: order.userId, revokedAt: null, endAt: { gt: now } },
  });
  if (!isStaff(user.role))
    await tx.user.update({
      where: { id: order.userId },
      data: {
        role: remainingPaid || remainingGifts ? 'SUBSCRIBER' : 'USER',
        subscribedAt: remainingPaid || remainingGifts ? user.subscribedAt : null,
      },
    });
}
export async function terminateNow(userId: string, requestId: string, now = new Date()) {
  await locked(userId, async (tx, user, account) => {
    if (account.terminatedAt) return;
    const event = await consent(
      tx,
      userId,
      requestId,
      'TERMINATE',
      'Прекратить платную подписку немедленно и вернуть предоплату за оставшееся время.',
    );
    if (event.replayed) return;
    const hostedStop = await (
      await import('./hosted-subscriptions.js')
    ).requestHostedStop(tx, userId, 'terminate:' + requestId);
    const orders = await tx.billingOrder.findMany({
      where: { userId, status: 'SUCCEEDED', accessCancelledAt: null, periodEnd: { gt: now } },
      orderBy: { periodStart: 'asc' },
    });
    const gifts = await tx.billingGrant.count({
      where: { userId, revokedAt: null, endAt: { gt: now } },
    });
    if (!orders.length && !gifts)
      throw new ApiError(
        409,
        'NO_ACTIVE_PAID_PERIOD',
        'Действующего или заранее оплаченного периода нет.',
      );
    let total = 0;
    for (const order of orders) {
      const reserved = await tx.billingRefund.aggregate({
        where: {
          orderId: order.id,
          status: { in: ['SUCCEEDED', 'REQUESTED', 'PROCESSING', 'UNKNOWN'] },
        },
        _sum: { amount: true },
      });
      const amount = Math.max(
        0,
        unusedAmount(order.amount, order.periodStart!, order.periodEnd!, now) -
          (reserved._sum.amount ?? 0),
      );
      const simulated = order.provider === 'stub' || order.providerTest;
      if (amount > 0)
        await tx.billingRefund.create({
          data: {
            userId,
            orderId: order.id,
            requestId: orders.length === 1 ? requestId : randomUUID(),
            amount,
            reason: 'UNUSED_TIME',
            approvedAt: now,
            dueAt: new Date(now.getTime() + 10 * BILLING_DAY),
            status: simulated ? 'SUCCEEDED' : 'REQUESTED',
            processedAt: simulated ? now : null,
            calculation: {
              price: order.amount,
              periodStart: order.periodStart!.toISOString(),
              periodEnd: order.periodEnd!.toISOString(),
              terminatedAt: now.toISOString(),
              terminationRequestId: requestId,
              additionalExpenses: 0,
            },
          },
        });
      total += amount;
      await tx.billingOrder.update({ where: { id: order.id }, data: { accessCancelledAt: now } });
    }
    await tx.billingGrant.updateMany({
      where: { userId, revokedAt: null, endAt: { gt: now } },
      data: { revokedAt: now },
    });
    const trialContinues = account.trialEndsAt && account.trialEndsAt > now;
    await tx.billingAccount.update({
      where: { userId },
      data: {
        accessUntil: trialContinues ? null : now,
        terminatedAt: trialContinues ? null : now,
        autoRenew: false,
        nextPaymentAt: null,
        revision: { increment: 1 },
      },
    });
    await cancelPending(tx, userId);
    if (!isStaff(user.role))
      await tx.user.update({ where: { id: userId }, data: { role: 'USER', subscribedAt: null } });
    const simulated = orders.every((o) => o.provider === 'stub' || o.providerTest);
    await notice(
      tx,
      userId,
      event.record.id,
      'TERMINATED',
      (trialContinues
        ? 'Заказ отменён. Пробный доступ сохраняется до ' + billingDate(account.trialEndsAt!)
        : 'Доступ прекращён ' + billingDate(now)) +
        (hostedStop
          ? ', отключение списаний автоматически отправляется в Robokassa. '
          : ', продление отключено. ') +
        (simulated ? 'Тестовый возврат' : 'Возврат') +
        ' за оставшееся время и ещё не начавшиеся периоды — ' +
        rubles(total) +
        '. Дополнительных удержаний нет. ' +
        (simulated
          ? 'Реальные деньги не перемещались.'
          : 'Заявки приняты; срок возврата — до 10 календарных дней.'),
    );
  });
  await (await import('./hosted-cancellation.js')).dispatchHostedStop(userId);
}
export async function requestRefund(
  userId: string,
  input: { requestId: string; orderId: string; reason: string; comment: string },
) {
  await locked(userId, async (tx) => {
    const existing = await tx.billingRefund.findUnique({
      where: { userId_requestId: { userId, requestId: input.requestId } },
    });
    if (existing) {
      if (
        existing.orderId !== input.orderId ||
        existing.reason !== input.reason ||
        (existing.calculation as { comment?: string })?.comment !== input.comment
      )
        throw new ApiError(409, 'BILLING_IDEMPOTENCY_CONFLICT', 'Запрос уже использован.');
      return;
    }
    const order = await tx.billingOrder.findFirst({
      where: { id: input.orderId, userId, status: 'SUCCEEDED' },
    });
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Подтверждённый заказ не найден.');
    if (
      await tx.billingRefund.findFirst({
        where: { orderId: order.id, status: { in: ['REQUESTED', 'PROCESSING', 'UNKNOWN'] } },
      })
    )
      throw new ApiError(409, 'REFUND_PENDING', 'Обращение по этому заказу уже рассматривается.');
    const sum = await tx.billingRefund.aggregate({
      where: { orderId: order.id, status: 'SUCCEEDED' },
      _sum: { amount: true },
    });
    const amount = order.amount - (sum._sum.amount ?? 0);
    if (amount <= 0) throw new ApiError(409, 'ALREADY_REFUNDED', 'Сумма заказа уже возвращена.');
    const refund = await tx.billingRefund.create({
      data: {
        userId,
        orderId: order.id,
        requestId: input.requestId,
        amount,
        reason: input.reason,
        dueAt: new Date(Date.now() + 10 * BILLING_DAY),
        calculation: { comment: input.comment, originalAmount: order.amount },
      },
    });
    await notice(
      tx,
      userId,
      refund.id,
      'REFUND_REQUESTED',
      `Обращение о возврате принято. Срок обработки — до ${billingDate(refund.dueAt)}. Чек и полные реквизиты карты для обращения не нужны.`,
    );
  });
}
export async function processRefund(
  refundId: string,
  actorId: string,
  decision: 'approve' | 'reject',
  explanation = '',
) {
  const targetOrder = await db.billingRefund.findUnique({
    where: { id: refundId },
    select: { order: { select: { provider: true } } },
  });
  if (targetOrder?.order.provider === 'robokassa')
    return (await import('./robokassa-service.js')).decideRealRefund(
      refundId,
      actorId,
      decision,
      explanation,
    );
  const row = await db.billingRefund.findUnique({ where: { id: refundId } });
  if (!row) throw new ApiError(404, 'REFUND_NOT_FOUND', 'Обращение не найдено.');
  await locked(row.userId, async (tx, user, account) => {
    const refund = await tx.billingRefund.findUniqueOrThrow({ where: { id: refundId } });
    if (!['REQUESTED', 'FAILED'].includes(refund.status)) return;
    if (decision === 'reject' && explanation.trim().length < 5)
      throw new ApiError(
        400,
        'REFUND_REASON_REQUIRED',
        'Укажите понятную причину решения для пользователя.',
      );
    const order = await tx.billingOrder.findUniqueOrThrow({ where: { id: refund.orderId } });
    const refunded = await tx.billingRefund.aggregate({
      where: { orderId: order.id, status: 'SUCCEEDED' },
      _sum: { amount: true },
    });
    const amount = Math.min(refund.amount, order.amount - (refunded._sum.amount ?? 0));
    if (decision === 'approve') await gateway.refund(refund.id, order.providerPaymentId!, amount);
    await tx.billingRefund.update({
      where: { id: refundId },
      data: {
        amount,
        status: decision === 'approve' ? 'SUCCEEDED' : 'REJECTED',
        processedAt: new Date(),
        actorId,
        calculation: {
          ...(typeof refund.calculation === 'object' &&
          refund.calculation &&
          !Array.isArray(refund.calculation)
            ? refund.calculation
            : {}),
          resolution: explanation,
        } as Prisma.InputJsonValue,
      },
    });
    if (decision === 'approve') await removePaidEntitlement(tx, order);
    await notice(
      tx,
      user.id,
      'refund:' + refund.id,
      'REFUND',
      decision === 'approve'
        ? `Тестовый возврат ${rubles(amount)} подтверждён. Реальные деньги не перемещались.`
        : 'Решение по возврату: ' +
            explanation +
            '. Вы можете запросить пояснение и документы: langplot@mail.ru.',
    );
  });
}
export async function processBillingDue(now = new Date(), provider: BillingGateway = gateway) {
  await db.user.updateMany({
    where: {
      role: 'SUBSCRIBER',
      billing: { is: { legacyFree: false, accessUntil: { lte: now } } },
    },
    data: { role: 'USER', subscribedAt: null },
  });
  await (await import('./robokassa-service.js')).processRealBilling(now);
  if (billingMode() !== 'stub') return;
  const upcoming = await db.billingAccount.findMany({
    where: {
      autoRenew: true,
      nextPaymentAt: { gt: now, lte: new Date(now.getTime() + BILLING_DAY) },
    },
    take: 100,
  });
  for (const account of upcoming)
    await notice(
      db,
      account.userId,
      'upcoming:' + account.userId + ':' + account.nextPaymentAt!.toISOString(),
      'UPCOMING_PAYMENT',
      'Следующее тестовое продление — ' +
        billingDate(account.nextPaymentAt!) +
        '. Отключить его можно в разделе «Подписка». Реальных списаний нет.',
    );
  const due = await db.billingAccount.findMany({
    where: { autoRenew: true, nextPaymentAt: { lte: now } },
    take: 50,
  });
  for (const candidate of due)
    await locked(candidate.userId, async (tx, user, account) => {
      if (!account.autoRenew || !account.nextPaymentAt || account.nextPaymentAt > now) return;
      if (
        account.cardId &&
        (await tx.billingCard.findUnique({ where: { id: account.cardId } }))?.provider !== 'stub'
      )
        return;
      const plan = await currentPlan(tx),
        card = account.cardId
          ? await tx.billingCard.findFirst({
              where: { id: account.cardId, userId: user.id, revokedAt: null },
            })
          : null;
      const authorization = account.consentId
        ? await tx.billingOrder.findUnique({
            where: { userId_requestId: { userId: user.id, requestId: account.consentId } },
          })
        : null;
      if (
        !card ||
        account.planId !== plan.id ||
        !authorization ||
        authorization.amount !== plan.amount ||
        authorization.hours !== plan.hours ||
        authorization.cardId !== card.id
      ) {
        await tx.billingAccount.update({
          where: { userId: user.id },
          data: { autoRenew: false, nextPaymentAt: null, revision: { increment: 1 } },
        });
        await notice(
          tx,
          user.id,
          'renewal-stopped:' + account.revision + ':' + user.id,
          'RENEWAL_STOPPED',
          !card
            ? 'Автопродление остановлено: способ оплаты недоступен.'
            : 'Условия тарифа изменились. Для нового списания требуется ваше явное подтверждение.',
        );
        return;
      }
      if (
        await tx.billingOrder.findUnique({
          where: { userId_renewalFor: { userId: user.id, renewalFor: account.nextPaymentAt } },
        })
      )
        return;
      const order = await tx.billingOrder.create({
        data: {
          userId: user.id,
          requestId: randomUUID(),
          kind: 'RENEWAL',
          amount: plan.amount,
          hours: plan.hours,
          planId: plan.id,
          legalVersion: LEGAL_VERSION,
          consentText: 'Продление по ранее выданному разрешению ' + account.consentId,
          email: user.email!,
          autoRenew: true,
          cardId: card.id,
          accountRevision: account.revision,
          renewalFor: account.nextPaymentAt,
        },
      });
      try {
        await provider.recurring(order.id, card.token);
        await grant(tx, user, account, order, now);
      } catch {
        await tx.billingOrder.update({
          where: { id: order.id },
          data: { status: 'FAILED', failure: 'DECLINED' },
        });
        await tx.billingAccount.update({
          where: { userId: user.id },
          data: { autoRenew: false, nextPaymentAt: null, revision: { increment: 1 } },
        });
        await notice(
          tx,
          user.id,
          'failed:' + order.id,
          'PAYMENT_FAILED',
          'Продление не выполнено. Доступ завершён, задолженности нет. Для продолжения подтвердите новый заказ.',
        );
      }
    });
}
export function startBillingWorker() {
  let working = false;
  const tick = async () => {
    if (working) return;
    working = true;
    try {
      await processBillingDue();
    } catch {
      console.error('BILLING_WORKER_UNAVAILABLE');
    } finally {
      working = false;
    }
  };
  const timer = setInterval(() => void tick(), 30000);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
