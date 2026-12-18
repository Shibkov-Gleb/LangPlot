import { randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import {
  BILLING_DAY,
  PRICE_KOPEKS,
  PERIOD_HOURS,
  billingDate,
  rubles,
  isStaff,
  nextAccessStart,
} from '@langplot/shared';
import { db } from './db.js';
import { config } from './config.js';
import { ApiError } from './errors.js';
import { RobokassaClient, amountInKopeks } from './robokassa.js';
import { locked, notice } from './billing-service.js';
const equal = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function processHostedInbox(now = new Date(), client = new RobokassaClient()) {
  const rows = await db.$queryRaw<
    { id: string; attempts: number; recipientEmail: string }[]
  >`SELECT n."id",n."attempts",n."recipientEmail" FROM "RobokassaNotification" n JOIN "HostedSubscription" h ON h."email"=n."recipientEmail" WHERE h."verifiedAt" IS NOT NULL AND h."consentAt" IS NOT NULL AND n."state"='OK' AND n."orderId" IS NULL AND n."source" IN ('RESULTURL','BOTH') AND n."attempts"<20 AND (n."lastAttemptAt" IS NULL OR n."lastAttemptAt"<${new Date(now.getTime() - 60000)}) ORDER BY n."receivedAt" ASC LIMIT 20`;
  for (const row of rows) {
    const binding = await db.hostedSubscription.findUnique({
      where: { email: row.recipientEmail! },
    });
    if (!binding?.verifiedAt || !binding.consentAt) continue;
    const claim = await db.robokassaNotification.updateMany({
      where: { id: row.id, attempts: row.attempts, orderId: null },
      data: { attempts: { increment: 1 }, lastAttemptAt: now },
    });
    if (!claim.count) continue;
    try {
      await applyHostedPayment(row.id, binding.userId, client);
    } catch (error) {
      await db.robokassaNotification.update({
        where: { id: row.id },
        data: {
          ...(error instanceof ApiError &&
          ['HOSTED_PAYMENT_REVIEW', 'PAYMENT_DATE_INVALID'].includes(error.code)
            ? { attempts: 20 }
            : {}),
          resolution:
            error instanceof ApiError
              ? error.message
              : 'Ожидаем повторной сверки операции с Robokassa.',
        },
      });
    }
  }
}

/** EMail is outside the classic hash. The sanitizing Caddy proxy must authenticate
 * the documented provider source IP; it overwrites client-supplied forwarding headers. */
export async function acceptHostedClassic(
  body: unknown,
  sourceIp: string | undefined,
  client = new RobokassaClient(),
) {
  if (!['185.59.216.65', '185.59.217.65'].includes((sourceIp ?? '').replace(/^::ffff:/, '')))
    throw new ApiError(
      403,
      'ROBOKASSA_SOURCE_REJECTED',
      'Источник уведомления подписки не подтверждён.',
    );
  const values = z.record(z.string(), z.string()).parse(body);
  const invoice = z
    .string()
    .regex(/^[1-9]\d{0,19}$/)
    .parse(values.InvId);
  const amount = values.OutSum ?? '',
    signature = values.SignatureValue ?? '';
  const fields = Object.keys(values)
    .filter((k) => /^shp_/i.test(k))
    .sort()
    .map((k) => k + '=' + values[k]);
  const expected = client.hash([amount, invoice, config.ROBOKASSA_PASSWORD2, ...fields].join(':'));
  if (
    !config.ROBOKASSA_PASSWORD2 ||
    !/^[a-f0-9]+$/i.test(signature) ||
    !equal(expected, signature.toLowerCase())
  )
    throw new ApiError(400, 'INVALID_PAYMENT_SIGNATURE', 'Подпись платежа не подтверждена.');
  const state = await client.stateByInvoice(invoice);
  if (!state || state.status !== 100 || !state.paymentId)
    throw new ApiError(503, 'PAYMENT_CONFIRMATION_PENDING', 'Ожидаем подтверждение платежа.');
  if (state.amount !== amountInKopeks(amount))
    throw new ApiError(400, 'PAYMENT_AMOUNT_MISMATCH', 'Суммы уведомления и операции не совпали.');
  const email = z.string().email().max(254).safeParse(values.EMail);
  const row = await db.$transaction(async (tx) => {
    const key = { shop: config.ROBOKASSA_MERCHANT_LOGIN, opKey: state.paymentId, state: 'OK' };
    await tx.robokassaNotification.createMany({
      data: [
        {
          ...key,
          invoiceId: invoice,
          amount: state.amount,
          settlementAmount: state.amount,
          paymentMethod: state.method,
          providerAt: new Date(),
          source: 'RESULTURL',
          payload: {},
          classicPayload: values,
          recipientEmail: email.success ? email.data.toLowerCase() : null,
        },
      ],
      skipDuplicates: true,
    });
    const saved = await tx.robokassaNotification.findUniqueOrThrow({
      where: { shop_opKey_state: key },
    });
    await tx.$queryRaw`SELECT "id" FROM "RobokassaNotification" WHERE "id"=${saved.id} FOR UPDATE`;
    const current = await tx.robokassaNotification.findUniqueOrThrow({ where: { id: saved.id } });
    if (
      current.invoiceId !== invoice ||
      (current.settlementAmount !== null && current.settlementAmount !== state.amount) ||
      (current.recipientEmail &&
        current.recipientEmail !== (email.success ? email.data.toLowerCase() : null))
    )
      throw new ApiError(
        409,
        'RESULT2_CONFLICT',
        'Данные операции противоречат предыдущему уведомлению.',
      );
    return tx.robokassaNotification.update({
      where: { id: current.id },
      data: {
        source: current.source === 'RESULT2' ? 'BOTH' : current.source,
        classicPayload: values,
        settlementAmount: state.amount,
        recipientEmail: email.success ? email.data.toLowerCase() : null,
      },
    });
  });
  if (row.recipientEmail) {
    const binding = await db.hostedSubscription.findUnique({
      where: { email: row.recipientEmail },
    });
    if (binding) {
      try {
        await applyHostedPayment(row.id, binding.userId, client);
      } catch (error) {
        // Keep verified money in the review inbox; never acknowledge a lost DB write.
        if (!(error instanceof ApiError) || error.code !== 'HOSTED_PAYMENT_REVIEW') throw error;
        await db.robokassaNotification.update({
          where: { id: row.id },
          data: { resolution: error.message },
        });
      }
    }
  }
  return 'OK' + invoice;
}

export async function applyHostedPayment(
  id: string,
  userId: string,
  client = new RobokassaClient(),
  manual?: { actorId: string; evidence: string },
) {
  const source = await db.robokassaNotification.findUniqueOrThrow({ where: { id } });
  if (source.orderId) return;
  if (source.state !== 'OK' || source.shop !== config.ROBOKASSA_MERCHANT_LOGIN)
    throw new ApiError(409, 'HOSTED_PAYMENT_REVIEW', 'Платёж не подтверждён этим магазином.');
  const state = await client.stateByInvoice(source.invoiceId);
  if (
    !state ||
    state.status !== 100 ||
    state.paymentId !== source.opKey ||
    state.amount !== PRICE_KOPEKS ||
    !/^(BankCard|Card|CardPay)$/i.test(state.method)
  )
    throw new ApiError(
      409,
      'HOSTED_PAYMENT_REVIEW',
      'Платёж требует сверки: состояние, операция, сумма или способ оплаты не совпали.',
    );
  const paidAt = new Date(state.paidAt);
  if (!Number.isFinite(paidAt.getTime()) || paidAt.getTime() > Date.now() + 300000)
    throw new ApiError(409, 'PAYMENT_DATE_INVALID', 'Не подтверждена дата платежа.');
  await locked(userId, async (tx, user, account) => {
    await tx.$queryRaw`SELECT "id" FROM "RobokassaNotification" WHERE "id"=${id} FOR UPDATE`;
    const row = await tx.robokassaNotification.findUniqueOrThrow({ where: { id } });
    if (row.orderId) return;
    const existing = await tx.billingOrder.findUnique({
      where: { providerPaymentId: source.opKey },
    });
    if (existing) {
      await tx.robokassaNotification.update({
        where: { id },
        data: {
          status: 'APPLIED',
          orderId: existing.id,
          resolvedAt: new Date(),
          resolution: 'Операция уже учтена; повторного доступа нет.',
        },
      });
      return;
    }
    const binding = await tx.hostedSubscription.findUnique({ where: { userId } });
    if (
      !binding?.verifiedAt ||
      !binding.consentAt ||
      binding.merchantLogin !== row.shop ||
      binding.email !== user.email?.toLowerCase()
    )
      return;
    if (paidAt.getTime() < binding.consentAt.getTime() - 300000)
      throw new ApiError(
        409,
        'HOSTED_PAYMENT_REVIEW',
        'Операция предшествует согласию на подписку.',
      );
    if (manual) {
      if (row.recipientEmail && row.recipientEmail !== binding.email)
        throw new ApiError(
          409,
          'HOSTED_RECIPIENT_MISMATCH',
          'Почта подтверждённого уведомления принадлежит другому получателю.',
        );
      const actor = await tx.user.findUniqueOrThrow({ where: { id: manual.actorId } });
      if (actor.role !== 'SUPERADMIN')
        throw new ApiError(
          403,
          'SUPERADMIN_REQUIRED',
          'Ручная привязка доступна главному администратору.',
        );
    } else if (!row.classicPayload || row.recipientEmail !== binding.email) return;
    const cancelled =
      !!binding.cancelRequestedAt &&
      (paidAt >= binding.cancelRequestedAt || !!account.terminatedAt);
    const accepted = binding.consentId
      ? await tx.billingConsent.findUnique({ where: { id: binding.consentId } })
      : null;
    const plan = await tx.billingPlan.findFirst({
      where: { amount: PRICE_KOPEKS, hours: PERIOD_HOURS, offeredAt: { lte: binding.consentAt } },
      orderBy: { offeredAt: 'desc' },
    });
    if (!accepted || accepted.userId !== userId || accepted.kind !== 'HOSTED_RECURRING' || !plan)
      throw new ApiError(
        409,
        'HOSTED_PAYMENT_REVIEW',
        'Не найдены исходные условия и согласие на подписку.',
      );
    const start = nextAccessStart(account, paidAt),
      end = new Date(start.getTime() + PERIOD_HOURS * 3600000);
    const order = await tx.billingOrder.create({
      data: {
        userId,
        requestId: 'hosted:' + row.opKey,
        kind: binding.lastPaidAt ? 'RENEWAL' : 'PURCHASE',
        provider: 'robokassa',
        providerInvoiceId: row.invoiceId,
        merchantLogin: row.shop,
        providerPaymentId: row.opKey,
        status: 'SUCCEEDED',
        amount: state.amount,
        hours: PERIOD_HOURS,
        planId: plan.id,
        legalVersion: accepted.legalVersion,
        consentText: accepted.text,
        email: binding.email,
        autoRenew: true,
        accountRevision: account.revision,
        paidAt,
        paymentMethod: state.method,
        receiptStatus: 'SUBMITTED',
        ...(cancelled
          ? { failure: 'PAYMENT_AFTER_CANCELLATION' }
          : { periodStart: start, periodEnd: end }),
      },
    });
    if (cancelled) {
      await tx.hostedSubscription.update({
        where: { id: binding.id },
        data: { status: 'STOP_REQUESTED', stopAttemptAt: null, stopAttempts: 0, stopError: null },
      });
      await tx.billingRefund.create({
        data: {
          userId,
          orderId: order.id,
          requestId: randomUUID(),
          amount: order.amount,
          reason: 'LATE_PAYMENT',
          approvedAt: new Date(),
          dueAt: new Date(Date.now() + 10 * BILLING_DAY),
          calculation: { comment: 'Списание после отзыва согласия. Полный возврат без комиссий.' },
        },
      });
      await notice(
        tx,
        userId,
        'hosted-late:' + row.opKey,
        'REFUND',
        'Получено списание после запроса на отключение. Создано обращение на полный возврат; новый доступ не открывался.',
      );
    } else {
      // autoRenew/nextPaymentAt belong ONLY to LangPlot's merchant scheduler.
      await tx.billingAccount.update({
        where: { userId },
        data: {
          accessUntil: end,
          terminatedAt: null,
          autoRenew: false,
          nextPaymentAt: null,
          cardId: null,
          revision: { increment: 1 },
        },
      });
      if (!isStaff(user.role)) {
        const changed = await tx.user.updateMany({
          where: { id: userId, role: user.role },
          data: { role: 'SUBSCRIBER', subscribedAt: user.subscribedAt ?? paidAt },
        });
        if (!changed.count)
          throw new ApiError(409, 'ROLE_CHANGED', 'Права аккаунта изменились; повторите сверку.');
        await tx.firstPayment.createMany({
          data: [{ userId, confirmationId: 'robokassa:hosted:' + row.opKey, paidAt }],
          skipDuplicates: true,
        });
        await tx.firstPayment.updateMany({
          where: { userId, paidAt: { gt: paidAt } },
          data: { paidAt, confirmationId: 'robokassa:hosted:' + row.opKey },
        });
      }
      await tx.hostedSubscription.update({
        where: { id: binding.id },
        data: {
          status: binding.cancelRequestedAt ? 'STOP_REQUESTED' : 'ACTIVE',
          lastPaidAt: paidAt > (binding.lastPaidAt ?? new Date(0)) ? paidAt : binding.lastPaidAt,
        },
      });
      await notice(
        tx,
        userId,
        'paid:' + order.id,
        'PAYMENT',
        `Оплата подтверждена: ${rubles(order.amount)}. Доступ до ${billingDate(end)}. Регулярными списаниями управляет Robokassa; отключить автопродление можно в кабинете LangPlot или по ссылке из письма Robokassa.`,
      );
    }
    await tx.robokassaNotification.update({
      where: { id },
      data: {
        status: 'APPLIED',
        orderId: order.id,
        resolvedAt: new Date(),
        ...(manual
          ? { actorId: manual.actorId, resolution: manual.evidence }
          : { resolution: 'Почта подтверждена; ResultURL и операция проверены.' }),
      },
    });
  });
}
