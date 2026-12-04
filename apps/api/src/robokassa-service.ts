import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  BILLING_DAY,
  LEGAL_VERSION,
  billingDate,
  isStaff,
  rubles,
  unusedAmount,
} from '@langplot/shared';
import { db } from './db.js';
import { config } from './config.js';
import { ApiError } from './errors.js';
import { locked, currentPlan, grant, notice, consent, cancelPending } from './billing-service.js';
import { RobokassaClient, requireRobokassaReady, robokassaAvailability } from './robokassa.js';
import { mailConfiguration, sendGoMessage, escapeHtml } from './marketing-mail.js';

export async function confirmedPayment(orderId: string, client = new RobokassaClient()) {
  const source = await db.billingOrder.findUniqueOrThrow({ where: { id: orderId } });
  if (source.paidAt) return;
  const state = source.providerTest ? null : await client.state(source);
  if (
    !source.providerTest &&
    (!state || state.status !== 100 || !state.paymentId || state.amount !== source.amount)
  )
    throw new ApiError(
      503,
      'PAYMENT_CONFIRMATION_PENDING',
      'Подтверждение платежа ещё обрабатывается.',
    );
  await locked(source.userId, async (tx, user, account) => {
    const order = await tx.billingOrder.findUniqueOrThrow({ where: { id: orderId } });
    if (order.paidAt) return;
    const now = new Date(),
      paymentId = state?.paymentId ?? 'robokassa-test:' + order.invoiceId;
    // Old sandbox callbacks never give access after switching the shop to real money.
    const staleSandbox = order.providerTest && config.ROBOKASSA_TEST_MODE !== 'true';
    const eligible =
      order.status === 'PENDING' && order.accountRevision === account.revision && !staleSandbox;
    if (!order.providerTest)
      await tx.firstPayment.createMany({
        data: [{ userId: user.id, confirmationId: 'robokassa:' + order.invoiceId, paidAt: now }],
        skipDuplicates: true,
      });
    if (!eligible) {
      await tx.billingOrder.update({
        where: { id: order.id },
        data: {
          status: 'SUCCEEDED',
          paidAt: now,
          providerPaymentId: paymentId,
          paymentMethod: state?.method,
          receiptStatus: order.providerTest ? 'TEST' : 'SUBMITTED',
          failure: staleSandbox ? 'OLD_SANDBOX' : 'PAYMENT_AFTER_CANCELLATION',
        },
      });
      if (!order.providerTest)
        await tx.billingRefund.create({
          data: {
            userId: user.id,
            orderId: order.id,
            requestId: randomUUID(),
            amount: order.amount,
            reason: 'LATE_PAYMENT',
            approvedAt: now,
            dueAt: new Date(now.getTime() + 10 * BILLING_DAY),
            calculation: {
              comment:
                'Оплата поступила после отмены или изменения заказа. Полный возврат без комиссий.',
            },
          },
        });
      await notice(
        tx,
        user.id,
        'late:' + order.id,
        'PAYMENT',
        order.providerTest
          ? 'Старый тестовый платёж учтён без открытия платного доступа.'
          : `Платёж ${rubles(order.amount)} поступил после отмены заказа. Создано обращение на полный возврат.`,
        order.email,
      );
      return;
    }
    let updated = order;
    if (order.autoRenew) {
      const cardPayment =
        order.providerTest || /^(?:BankCard|Card|CardPay)$/i.test(state?.method ?? '');
      if (order.kind === 'RENEWAL' && order.cardId && robokassaAvailability().recurringAvailable) {
        updated = await tx.billingOrder.update({
          where: { id: order.id },
          data: { paymentMethod: state?.method },
        });
      } else if (robokassaAvailability().recurringAvailable && cardPayment) {
        const token = 'robokassa:' + order.merchantLogin + ':' + order.invoiceId;
        const card = await tx.billingCard.upsert({
          where: { token },
          update: {},
          create: { userId: user.id, provider: 'robokassa', token, brand: 'Robokassa', last4: '' },
        });
        updated = await tx.billingOrder.update({
          where: { id: order.id },
          data: { cardId: card.id, paymentMethod: state?.method },
        });
      } else {
        updated = await tx.billingOrder.update({
          where: { id: order.id },
          data: { autoRenew: false, cardId: null, paymentMethod: state?.method },
        });
        await notice(
          tx,
          user.id,
          'renewal-unavailable:' + order.id,
          'RENEWAL_STOPPED',
          'Оплачен один период. Автопродление не подключено для этого способа оплаты.',
          order.email,
        );
      }
    }
    await grant(tx, user, account, updated, now, paymentId);
  });
}

export async function handleRobokassaNotification(body: unknown, client = new RobokassaClient()) {
  if (!config.ROBOKASSA_PASSWORD2 && !config.ROBOKASSA_TEST_PASSWORD2)
    throw new ApiError(
      503,
      'PAYMENT_PROVIDER_NOT_CONFIGURED',
      'Приём платёжных уведомлений ещё не настроен.',
    );
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new ApiError(400, 'INVALID_PAYMENT', 'Некорректное уведомление.');
  const id = (body as Record<string, unknown>).InvId;
  if (typeof id !== 'string' || !/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647)
    throw new ApiError(400, 'INVALID_INVOICE', 'Некорректный номер счёта.');
  const order = await db.billingOrder.findUnique({ where: { invoiceId: Number(id) } });
  if (!order || order.provider !== 'robokassa')
    throw new ApiError(404, 'ORDER_NOT_FOUND', 'Заказ не найден.');
  client.verify(body, order);
  await confirmedPayment(order.id, client);
  return 'OK' + order.invoiceId;
}

export async function checkoutFields(
  userId: string,
  orderId: string,
  client = new RobokassaClient(),
) {
  requireRobokassaReady();
  return locked(userId, async (tx, _user, account) => {
    const order = await tx.billingOrder.findFirst({
      where: { id: orderId, userId, provider: 'robokassa' },
    });
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Заказ не найден.');
    if (
      order.kind !== 'PURCHASE' ||
      order.status !== 'PENDING' ||
      order.accountRevision !== account.revision ||
      order.createdAt.getTime() + 900000 < Date.now() ||
      order.providerTest !== (config.ROBOKASSA_TEST_MODE === 'true')
    )
      throw new ApiError(
        409,
        'CHECKOUT_EXPIRED',
        'Этот заказ уже завершён или устарел. Создайте новый.',
      );
    const fields = client.fields(order);
    await tx.billingOrder.update({
      where: { id: order.id },
      data: { dispatchAt: new Date(), dispatchState: 'CHECKOUT' },
    });
    return fields;
  });
}

async function endAccess(
  tx: Prisma.TransactionClient,
  userId: string,
  orderEnd: Date | null,
  now = new Date(),
) {
  const account = await tx.billingAccount.findUniqueOrThrow({ where: { userId } });
  if (!orderEnd || account.accessUntil?.getTime() !== orderEnd.getTime()) return;
  await tx.billingAccount.update({
    where: { userId },
    data: {
      accessUntil: now,
      terminatedAt: now,
      autoRenew: false,
      nextPaymentAt: null,
      revision: { increment: 1 },
    },
  });
  await cancelPending(tx, userId);
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  if (!isStaff(user.role))
    await tx.user.update({ where: { id: userId }, data: { role: 'USER', subscribedAt: null } });
}

export async function terminateReal(userId: string, requestId: string, now = new Date()) {
  await locked(userId, async (tx, _user, account) => {
    if (account.terminatedAt) return;
    const accepted = await consent(
      tx,
      userId,
      requestId,
      'TERMINATE',
      'Прекратить платную подписку немедленно и вернуть предоплату за оставшееся время.',
    );
    if (accepted.replayed) return;
    const order = await tx.billingOrder.findFirst({
      where: {
        userId,
        provider: 'robokassa',
        status: 'SUCCEEDED',
        periodStart: { lte: now },
        periodEnd: { gt: now },
      },
      orderBy: { periodEnd: 'desc' },
    });
    if (!order)
      throw new ApiError(409, 'NO_ACTIVE_PAID_PERIOD', 'Действующего оплаченного периода нет.');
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
    if (amount > 0)
      await tx.billingRefund.create({
        data: {
          userId,
          orderId: order.id,
          requestId,
          amount,
          reason: 'UNUSED_TIME',
          approvedAt: now,
          dueAt: new Date(now.getTime() + 10 * BILLING_DAY),
          status: order.providerTest ? 'SUCCEEDED' : 'REQUESTED',
          processedAt: order.providerTest ? now : null,
          calculation: {
            price: order.amount,
            periodStart: order.periodStart!.toISOString(),
            periodEnd: order.periodEnd!.toISOString(),
            terminatedAt: now.toISOString(),
            additionalExpenses: 0,
          },
        },
      });
    await endAccess(tx, userId, order.periodEnd, now);
    await notice(
      tx,
      userId,
      accepted.record.id,
      'TERMINATED',
      `Доступ прекращён ${billingDate(now)}, продление отключено. ${order.providerTest ? 'Тестовый возврат' : 'Возврат'} за оставшееся время — ${rubles(amount)}. Дополнительных удержаний нет. ${order.providerTest ? 'Реальные деньги не перемещались.' : 'Заявка на возврат принята; срок — до 10 календарных дней.'}`,
      order.email,
    );
  });
}

export async function decideRealRefund(
  id: string,
  actorId: string,
  decision: 'approve' | 'reject',
  explanation: string,
) {
  const row = await db.billingRefund.findUniqueOrThrow({ where: { id } });
  await locked(row.userId, async (tx) => {
    const refund = await tx.billingRefund.findUniqueOrThrow({ where: { id } });
    if (
      !['REQUESTED', 'FAILED'].includes(refund.status) ||
      refund.dispatchState === 'SENDING' ||
      refund.providerRequestId
    )
      return;
    if (decision === 'reject' && explanation.trim().length < 5)
      throw new ApiError(400, 'REFUND_REASON_REQUIRED', 'Укажите причину решения.');
    if (refund.reason === 'LATE_PAYMENT' && decision === 'reject')
      throw new ApiError(
        409,
        'LATE_PAYMENT_REFUND_REQUIRED',
        'Оплата отменённого заказа подлежит полному возврату.',
      );
    const order = await tx.billingOrder.findUniqueOrThrow({ where: { id: refund.orderId } });
    const sum = await tx.billingRefund.aggregate({
      where: {
        orderId: order.id,
        id: { not: id },
        status: { in: ['SUCCEEDED', 'PROCESSING', 'UNKNOWN'] },
      },
      _sum: { amount: true },
    });
    const amount = Math.max(0, Math.min(refund.amount, order.amount - (sum._sum.amount ?? 0)));
    if (decision === 'approve' && amount <= 0)
      throw new ApiError(409, 'ALREADY_REFUNDED', 'Сумма уже возвращена или зарезервирована.');
    await tx.billingRefund.update({
      where: { id },
      data: {
        amount,
        actorId,
        approvedAt: decision === 'approve' ? new Date() : null,
        status: decision === 'reject' ? 'REJECTED' : order.providerTest ? 'SUCCEEDED' : 'REQUESTED',
        processedAt: decision === 'reject' || order.providerTest ? new Date() : null,
        dispatchState: null,
        providerError: null,
        calculation: {
          ...(refund.calculation as object),
          resolution: explanation,
        } as Prisma.InputJsonValue,
      },
    });
    if (decision === 'approve') await endAccess(tx, order.userId, order.periodEnd);
    await notice(
      tx,
      order.userId,
      'refund-decision:' + id + ':' + decision,
      'REFUND',
      decision === 'approve'
        ? `Возврат ${rubles(amount)} одобрен. Статус выполнения будет доступен в истории.`
        : 'Решение по возврату: ' + explanation,
      order.email,
    );
  });
}

export async function reconcileRefund(
  id: string,
  requestId: string,
  actorId: string,
  client = new RobokassaClient(),
) {
  const row = await db.billingRefund.findUniqueOrThrow({ where: { id } });
  if (row.status !== 'UNKNOWN')
    throw new ApiError(409, 'REFUND_NOT_UNKNOWN', 'Этот возврат не требует ручной сверки.');
  const status = await client.refundState(requestId);
  if (status.requestId !== requestId || Math.round(status.amount * 100) !== row.amount)
    throw new ApiError(
      409,
      'REFUND_AMOUNT_MISMATCH',
      'Сумма или идентификатор в Robokassa не совпали.',
    );
  await locked(row.userId, async (tx) => {
    const current = await tx.billingRefund.findUniqueOrThrow({ where: { id } });
    if (current.status !== 'UNKNOWN') return;
    await tx.billingRefund.update({
      where: { id },
      data: {
        providerRequestId: requestId,
        actorId,
        dispatchState: 'ACCEPTED',
        status: 'PROCESSING',
        providerError: null,
      },
    });
  });
  await pollRefund(id, client);
}

async function pollRefund(id: string, client: RobokassaClient) {
  const refund = await db.billingRefund.findUniqueOrThrow({ where: { id } });
  if (refund.status !== 'PROCESSING' || !refund.providerRequestId) return;
  const state = await client.refundState(refund.providerRequestId);
  if (
    state.requestId !== refund.providerRequestId ||
    Math.round(state.amount * 100) !== refund.amount
  )
    throw new Error('ROBOKASSA_REFUND_AMOUNT_MISMATCH');
  if (state.label === 'processing') return;
  await locked(refund.userId, async (tx) => {
    const current = await tx.billingRefund.findUniqueOrThrow({ where: { id } });
    if (current.status !== 'PROCESSING') return;
    await tx.billingRefund.update({
      where: { id },
      data: {
        status: state.label === 'finished' ? 'SUCCEEDED' : 'FAILED',
        processedAt: new Date(),
        dispatchState: state.label === 'finished' ? 'COMPLETE' : 'CANCELED',
        providerRequestId: state.label === 'canceled' ? null : current.providerRequestId,
        providerError:
          state.label === 'canceled' ? 'PROVIDER_CANCELED:' + current.providerRequestId : null,
      },
    });
    await notice(
      tx,
      refund.userId,
      'refund-result:' + id + ':' + state.label,
      'REFUND',
      state.label === 'finished'
        ? `Возврат ${rubles(refund.amount)} выполнен платёжной системой.`
        : 'Платёжная система отменила возврат. Обращение остаётся в работе поддержки.',
    );
  });
}

async function sendRefund(id: string, client: RobokassaClient) {
  const row = await db.billingRefund.findUniqueOrThrow({ where: { id }, include: { order: true } });
  const claimed = await locked(row.userId, async (tx) => {
    const refund = await tx.billingRefund.findUniqueOrThrow({ where: { id } });
    if (refund.status !== 'REQUESTED' || !refund.approvedAt || refund.dispatchState) return false;
    const reserved = await tx.billingRefund.aggregate({
      where: {
        orderId: row.orderId,
        id: { not: id },
        status: { in: ['SUCCEEDED', 'PROCESSING', 'UNKNOWN'] },
      },
      _sum: { amount: true },
    });
    if (refund.amount + (reserved._sum.amount ?? 0) > row.order.amount)
      throw new Error('REFUND_LIMIT_EXCEEDED');
    await tx.billingRefund.update({
      where: { id },
      data: { status: 'PROCESSING', dispatchState: 'SENDING', dispatchAt: new Date() },
    });
    return true;
  });
  if (!claimed) return;
  try {
    if (!row.order.providerPaymentId) throw new Error('PAYMENT_REFERENCE_MISSING');
    const response = await client.refund(row.order, row.order.providerPaymentId, row.amount);
    if (!response.success || !response.requestId) {
      await db.billingRefund.update({
        where: { id },
        data: { status: 'FAILED', dispatchState: 'REJECTED', providerError: 'PROVIDER_REJECTED' },
      });
      return;
    }
    await db.billingRefund.update({
      where: { id },
      data: {
        providerRequestId: response.requestId,
        dispatchState: 'ACCEPTED',
        providerError: null,
      },
    });
    await pollRefund(id, client);
  } catch {
    // No blind retry: the provider may already have accepted the refund.
    await db.billingRefund.updateMany({
      where: { id, status: 'PROCESSING', providerRequestId: null },
      data: { status: 'UNKNOWN', dispatchState: 'UNKNOWN', providerError: 'RESULT_UNKNOWN' },
    });
  }
}

async function renewDue(now: Date, client: RobokassaClient) {
  if (config.BILLING_MODE !== 'robokassa' || !robokassaAvailability().recurringAvailable) return;
  const due = await db.billingAccount.findMany({
    where: { autoRenew: true, nextPaymentAt: { lte: now } },
    take: 30,
  });
  for (const candidate of due) {
    await locked(candidate.userId, async (tx, user, account) => {
      if (!account.autoRenew || !account.nextPaymentAt || account.nextPaymentAt > now) return;
      if (
        await tx.billingOrder.findUnique({
          where: { userId_renewalFor: { userId: user.id, renewalFor: account.nextPaymentAt } },
        })
      )
        return;
      const card = account.cardId
        ? await tx.billingCard.findFirst({
            where: { id: account.cardId, userId: user.id, revokedAt: null, provider: 'robokassa' },
          })
        : null;
      const authorization = account.consentId
        ? await tx.billingOrder.findUnique({
            where: { userId_requestId: { userId: user.id, requestId: account.consentId } },
          })
        : null;
      const plan = await currentPlan(tx);
      if (
        !card ||
        !authorization ||
        authorization.providerTest ||
        !authorization.autoRenew ||
        authorization.status !== 'SUCCEEDED' ||
        authorization.amount !== plan.amount ||
        authorization.hours !== plan.hours ||
        authorization.cardId !== card.id ||
        account.planId !== plan.id ||
        authorization.merchantLogin !== config.ROBOKASSA_MERCHANT_LOGIN
      ) {
        await tx.billingAccount.update({
          where: { userId: user.id },
          data: { autoRenew: false, nextPaymentAt: null, revision: { increment: 1 } },
        });
        await notice(
          tx,
          user.id,
          'renewal-invalid:' + user.id + ':' + account.revision,
          'RENEWAL_STOPPED',
          'Автопродление остановлено. Для оплаты требуется новое подтверждение условий.',
        );
        return;
      }
      // The order and its dispatch intent are durable before the external call.
      await tx.billingOrder.create({
        data: {
          userId: user.id,
          requestId: randomUUID(),
          kind: 'RENEWAL',
          provider: 'robokassa',
          merchantLogin: config.ROBOKASSA_MERCHANT_LOGIN,
          amount: plan.amount,
          hours: plan.hours,
          planId: plan.id,
          legalVersion: LEGAL_VERSION,
          consentText: 'Продление по разрешению ' + account.consentId,
          email: user.email!,
          autoRenew: true,
          cardId: card.id,
          accountRevision: account.revision,
          renewalFor: account.nextPaymentAt,
          receiptStatus: 'PENDING',
          dispatchState: 'READY',
        },
      });
    });
  }
  const ready = await db.billingOrder.findMany({
    where: { provider: 'robokassa', kind: 'RENEWAL', status: 'PENDING', dispatchState: 'READY' },
    take: 30,
  });
  for (const order of ready) {
    const claimed = await locked(order.userId, async (tx, _user, account) => {
      const current = await tx.billingOrder.findUniqueOrThrow({ where: { id: order.id } });
      const card = current.cardId
        ? await tx.billingCard.findUnique({ where: { id: current.cardId } })
        : null;
      if (
        current.status !== 'PENDING' ||
        current.dispatchState !== 'READY' ||
        account.revision !== current.accountRevision ||
        !account.autoRenew ||
        !card ||
        card.revokedAt
      )
        return null;
      const plan = await currentPlan(tx);
      if (
        card.provider !== 'robokassa' ||
        card.userId !== order.userId ||
        current.merchantLogin !== config.ROBOKASSA_MERCHANT_LOGIN ||
        plan.id !== current.planId ||
        plan.amount !== current.amount ||
        plan.hours !== current.hours
      ) {
        await tx.billingOrder.update({
          where: { id: current.id },
          data: { status: 'CANCELLED', failure: 'AUTHORIZATION_CHANGED' },
        });
        await tx.billingAccount.update({
          where: { userId: order.userId },
          data: { autoRenew: false, nextPaymentAt: null, revision: { increment: 1 } },
        });
        await notice(
          tx,
          order.userId,
          'dispatch-stopped:' + order.id,
          'RENEWAL_STOPPED',
          'Условия изменились до отправки платежа. Подтвердите новый заказ.',
        );
        return null;
      }
      await tx.billingOrder.update({
        where: { id: order.id },
        data: { dispatchState: 'SENDING', dispatchAt: new Date() },
      });
      return card.token.split(':').at(-1)!;
    });
    if (!claimed) continue;
    try {
      await client.recurring(order, claimed);
      await db.billingOrder.updateMany({
        where: { id: order.id, status: 'PENDING' },
        data: { dispatchState: 'ACCEPTED' },
      });
    } catch {
      await db.billingOrder.updateMany({
        where: { id: order.id, status: 'PENDING' },
        data: { dispatchState: 'UNKNOWN', failure: 'AWAITING_PROVIDER_CONFIRMATION' },
      });
    }
  }
}

async function paymentMail(now: Date) {
  await db.billingNotice.updateMany({
    where: {
      mailStatus: 'SENDING',
      mailAttempts: { gte: 5 },
      mailAttemptAt: { lt: new Date(now.getTime() - 5 * 60000) },
    },
    data: { mailStatus: 'FAILED' },
  });
  if (!mailConfiguration('billing').configured) return;
  const rows = await db.billingNotice.findMany({
    where: {
      email: { not: null },
      mailStatus: { in: ['PENDING', 'SENDING'] },
      mailAttempts: { lt: 5 },
      OR: [{ mailAttemptAt: null }, { mailAttemptAt: { lt: new Date(now.getTime() - 5 * 60000) } }],
    },
    take: 30,
    orderBy: { createdAt: 'asc' },
  });
  for (const row of rows) {
    const claim = await db.billingNotice.updateMany({
      where: { id: row.id, mailAttempts: row.mailAttempts, mailStatus: row.mailStatus },
      data: { mailStatus: 'SENDING', mailAttempts: { increment: 1 }, mailAttemptAt: now },
    });
    if (!claim.count) continue;
    try {
      await sendGoMessage({
        idempotence_key: row.id,
        recipients: [{ email: row.email! }],
        subject: 'LangPlot — подписка',
        body: {
          plaintext:
            row.text +
            '\n\nПодписка: ' +
            config.WEB_ORIGIN +
            '/dashboard/subscription\nПоддержка: langplot@mail.ru',
          html:
            '<p>' +
            escapeHtml(row.text) +
            '</p><p><a href="' +
            config.WEB_ORIGIN +
            '/dashboard/subscription">Управление подпиской</a></p>',
        },
      });
      await db.billingNotice.update({ where: { id: row.id }, data: { mailStatus: 'SENT' } });
    } catch {
      await db.billingNotice.update({
        where: { id: row.id },
        data: { mailStatus: row.mailAttempts >= 4 ? 'FAILED' : 'PENDING' },
      });
    }
  }
}

export async function processRealBilling(now = new Date(), client = new RobokassaClient()) {
  // Recover crashed dispatches without creating a second charge/refund.
  await db.billingRefund.updateMany({
    where: {
      status: 'PROCESSING',
      dispatchState: 'SENDING',
      providerRequestId: null,
      dispatchAt: { lt: new Date(now.getTime() - 60000) },
    },
    data: { status: 'UNKNOWN', dispatchState: 'UNKNOWN', providerError: 'INTERRUPTED' },
  });
  await renewDue(now, client);
  const payments = await db.billingOrder.findMany({
    where: {
      provider: 'robokassa',
      providerTest: false,
      paidAt: null,
      dispatchAt: { not: null },
      createdAt: { gt: new Date(now.getTime() - 7 * BILLING_DAY) },
      OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: new Date(now.getTime() - 60000) } }],
    },
    take: 30,
    orderBy: { lastCheckedAt: { sort: 'asc', nulls: 'first' } },
  });
  for (const order of payments) {
    await db.billingOrder.update({ where: { id: order.id }, data: { lastCheckedAt: now } });
    try {
      const state = await client.state(order);
      if (state?.status === 100) await confirmedPayment(order.id, client);
      else if (
        (state && [10, 60].includes(state.status)) ||
        order.createdAt.getTime() + BILLING_DAY < now.getTime()
      ) {
        await locked(order.userId, async (tx, _user, account) => {
          const current = await tx.billingOrder.findUniqueOrThrow({ where: { id: order.id } });
          if (current.paidAt || current.status !== 'PENDING') return;
          await tx.billingOrder.update({
            where: { id: order.id },
            data: { status: 'FAILED', failure: 'PAYMENT_NOT_CONFIRMED' },
          });
          if (current.kind === 'RENEWAL' && account.revision === current.accountRevision) {
            await tx.billingAccount.update({
              where: { userId: order.userId },
              data: { autoRenew: false, nextPaymentAt: null, revision: { increment: 1 } },
            });
            await notice(
              tx,
              order.userId,
              'renewal-failed:' + order.id,
              'PAYMENT_FAILED',
              'Продление не выполнено. Новый период не открыт, задолженности нет.',
            );
          }
        });
      }
    } catch {
      /* Keep the same invoice pending; never substitute a new charge. */
    }
  }
  if (config.BILLING_MODE === 'robokassa') {
    const upcoming = await db.billingAccount.findMany({
      where: {
        autoRenew: true,
        nextPaymentAt: { gt: now, lte: new Date(now.getTime() + BILLING_DAY) },
      },
      take: 100,
    });
    for (const account of upcoming) {
      const card = account.cardId
        ? await db.billingCard.findUnique({ where: { id: account.cardId } })
        : null;
      if (card?.provider === 'robokassa')
        await notice(
          db,
          account.userId,
          'upcoming:' + account.userId + ':' + account.nextPaymentAt!.toISOString(),
          'UPCOMING_PAYMENT',
          'Следующее списание — ' +
            billingDate(account.nextPaymentAt!) +
            '. Отключить автопродление можно в разделе «Подписка».',
        );
    }
  }
  const refunds = await db.billingRefund.findMany({
    where: {
      order: { provider: 'robokassa', providerTest: false },
      OR: [
        { status: 'REQUESTED', approvedAt: { not: null } },
        { status: 'PROCESSING', providerRequestId: { not: null } },
      ],
    },
    take: 30,
    orderBy: { dueAt: 'asc' },
  });
  for (const refund of refunds)
    try {
      if (refund.status === 'REQUESTED') await sendRefund(refund.id, client);
      else await pollRefund(refund.id, client);
    } catch {
      /* Retain the durable record for the next reconciliation. */
    }
  await paymentMail(now);
}
