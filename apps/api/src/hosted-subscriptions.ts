import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { LEGAL_VERSION, PRICE_KOPEKS, PERIOD_HOURS, rubles } from '@langplot/shared';
import { db } from './db.js';
import { config } from './config.js';
import { ApiError } from './errors.js';
import { hostedSetupReady, hostedPaymentUrl } from './robokassa.js';
import {
  locked,
  currentPlan,
  consent,
  notice,
  accessState,
  cancelPending,
} from './billing-service.js';
import { sendGoMessage, escapeHtml } from './marketing-mail.js';
type Tx = Prisma.TransactionClient;
const codeHash = (id: string, code: string) =>
  createHmac('sha256', config.ROBOKASSA_PASSWORD2)
    .update('hosted-email:' + id + ':' + code)
    .digest('hex');
const equal = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
function ready() {
  if (!hostedSetupReady())
    throw new ApiError(
      503,
      'HOSTED_SUBSCRIPTIONS_SETUP',
      'Настройка подписок Robokassa ещё не завершена.',
    );
}
export async function sendHostedCode(userId: string, requestId: string, sender = sendGoMessage) {
  ready();
  const outgoing = await locked(userId, async (tx, user) => {
    if (!user.email || user.demoKey)
      throw new ApiError(403, 'ACCOUNT_REQUIRED', 'Войдите в зарегистрированный аккаунт.');
    const email = user.email.toLowerCase();
    let binding = await tx.hostedSubscription.findUnique({ where: { userId } });
    if (
      binding &&
      (binding.email !== email ||
        binding.merchantLogin !== config.ROBOKASSA_MERCHANT_LOGIN ||
        binding.subscriptionId !== config.ROBOKASSA_SUBSCRIPTION_ID)
    )
      throw new ApiError(
        409,
        'HOSTED_BINDING_CHANGED',
        'Реквизиты подписки изменились. Обратитесь в поддержку.',
      );
    if (binding?.verifiedAt || binding?.codeRequestId === requestId) return null;
    if (binding?.codeSentAt && Date.now() - binding.codeSentAt.getTime() < 60000)
      throw new ApiError(429, 'EMAIL_CODE_COOLDOWN', 'Новый код можно запросить через минуту.');
    binding ??= await tx.hostedSubscription.create({
      data: {
        userId,
        email,
        subscriptionId: config.ROBOKASSA_SUBSCRIPTION_ID,
        merchantLogin: config.ROBOKASSA_MERCHANT_LOGIN,
      },
    });
    const code = String(randomInt(100000, 1000000));
    await tx.hostedSubscription.update({
      where: { id: binding.id },
      data: {
        codeHash: codeHash(binding.id, code),
        codeRequestId: requestId,
        codeSentAt: new Date(),
        codeExpiresAt: new Date(Date.now() + 600000),
        codeAttempts: 0,
      },
    });
    return { email, code };
  });
  if (!outgoing) return;
  try {
    await sender({
      recipients: [{ email: outgoing.email }],
      subject: 'LangPlot — подтверждение почты для подписки',
      body: {
        plaintext: `Код подтверждения: ${outgoing.code}. Он действует 10 минут. Если вы не запрашивали код, ничего делать не нужно.`,
        html: `<p>Код подтверждения почты для подписки LangPlot:</p><p style="font-size:28px;letter-spacing:5px">${escapeHtml(outgoing.code)}</p><p>Действует 10 минут. Никому не сообщайте код.</p>`,
      },
      idempotence_key: 'hosted-code:' + requestId,
    });
  } catch {
    throw new ApiError(
      503,
      'EMAIL_CODE_DELIVERY',
      'Не удалось подтвердить отправку. Если письмо пришло, введите код; повторная отправка доступна через минуту.',
    );
  }
}
export async function verifyHostedEmail(userId: string, code: string) {
  const result = await locked(userId, async (tx) => {
    const row = await tx.hostedSubscription.findUnique({ where: { userId } });
    if (row?.verifiedAt) return true;
    if (
      !row?.codeHash ||
      !row.codeExpiresAt ||
      row.codeExpiresAt <= new Date() ||
      row.codeAttempts >= 5
    )
      return false;
    const valid = equal(row.codeHash, codeHash(row.id, code));
    await tx.hostedSubscription.update({
      where: { id: row.id },
      data: valid
        ? { verifiedAt: new Date(), codeHash: null, codeExpiresAt: null }
        : { codeAttempts: { increment: 1 } },
    });
    return valid;
  });
  if (!result)
    throw new ApiError(
      400,
      'EMAIL_CODE_INVALID',
      'Код неверный или истёк. После пяти ошибок запросите новый код.',
    );
}
export async function beginHostedCheckout(
  userId: string,
  input: { requestId: string; legalVersion: string; accepted: true; recurringConsent: true },
  probe = false,
) {
  ready();
  return locked(userId, async (tx, user, account) => {
    if (probe && user.role !== 'SUPERADMIN')
      throw new ApiError(
        403,
        'SUPERADMIN_REQUIRED',
        'Контрольная оплата доступна главному администратору.',
      );
    if (!probe && config.ROBOKASSA_HOSTED_NOTIFICATIONS_CONFIRMED !== 'true')
      throw new ApiError(
        503,
        'HOSTED_PROBE_REQUIRED',
        'Проверяем подключение оплаты. Ваш прогресс сохранён.',
      );
    if (
      !probe &&
      !(
        await tx.$queryRaw<
          { id: string }[]
        >`SELECT n."id" FROM "RobokassaNotification" n JOIN "BillingOrder" o ON o."id"=n."orderId" JOIN "HostedSubscription" h ON h."userId"=o."userId" WHERE n."source"='BOTH' AND n."status"='APPLIED' AND n."shop"=${config.ROBOKASSA_MERCHANT_LOGIN} AND h."subscriptionId"=${config.ROBOKASSA_SUBSCRIPTION_ID} AND o."providerInvoiceId" IS NOT NULL AND o."periodEnd" IS NOT NULL AND o."failure" IS NULL LIMIT 1`
      ).length
    )
      throw new ApiError(
        503,
        'HOSTED_PROBE_REQUIRED',
        'Контрольная оплата ещё не подтверждена обоими уведомлениями.',
      );
    if (!probe && !['EXPIRED', 'TERMINATED'].includes(accessState(account, user.role)))
      throw new ApiError(409, 'BILLING_NOT_DUE', 'Оплачивать новый период сейчас не требуется.');
    const row = await tx.hostedSubscription.findUnique({ where: { userId } });
    if (!row?.verifiedAt || row.email !== user.email?.toLowerCase())
      throw new ApiError(409, 'BILLING_EMAIL_REQUIRED', 'Сначала подтвердите почту аккаунта.');
    if (
      row.subscriptionId !== config.ROBOKASSA_SUBSCRIPTION_ID ||
      row.merchantLogin !== config.ROBOKASSA_MERCHANT_LOGIN
    )
      throw new ApiError(
        409,
        'HOSTED_BINDING_CHANGED',
        'Условия подписки изменились. Обратитесь в поддержку.',
      );
    if (row.cancelRequestedAt || row.status !== 'AWAITING_PAYMENT')
      throw new ApiError(
        409,
        'HOSTED_SUBSCRIPTION_EXISTS',
        'Подписка уже оформлялась. Для возобновления используйте письмо Robokassa или обратитесь в поддержку.',
      );
    const plan = await currentPlan(tx);
    if (plan.amount !== PRICE_KOPEKS || plan.hours !== PERIOD_HOURS)
      throw new ApiError(
        409,
        'HOSTED_PRICE_CHANGED',
        'Тариф сайта и готовая подписка требуют сверки.',
      );
    if (input.legalVersion !== LEGAL_VERSION)
      throw new ApiError(409, 'LEGAL_VERSION_CHANGED', 'Обновите страницу и проверьте условия.');
    const event = await consent(
      tx,
      userId,
      input.requestId,
      'HOSTED_RECURRING',
      `Разрешаю оплату готовой подписки Robokassa ${row.subscriptionId}: ${rubles(plan.amount)} каждые 30 суток до отмены. Отмена по ссылке из письма Robokassa или обращением из кабинета LangPlot. Почта ${row.email}. Редакция ${LEGAL_VERSION}.`,
    );
    if (!row.consentAt) {
      await tx.billingAccount.update({
        where: { userId },
        data: { autoRenew: false, nextPaymentAt: null, revision: { increment: 1 } },
      });
      await cancelPending(tx, userId);
    }
    await tx.hostedSubscription.update({
      where: { id: row.id },
      data: { consentAt: row.consentAt ?? new Date(), consentId: row.consentId ?? event.record.id },
    });
    return { checkoutUrl: hostedPaymentUrl(), email: row.email };
  });
}
export async function requestHostedStop(tx: Tx, userId: string, requestId: string) {
  const row = await tx.hostedSubscription.findUnique({ where: { userId } });
  if (!row?.consentAt || row.status === 'STOPPED') return false;
  if (row.cancelRequestedAt) return true;
  await consent(
    tx,
    userId,
    requestId,
    'HOSTED_STOP',
    'Отозвать согласие на следующие списания готовой подписки Robokassa.',
  );
  await tx.hostedSubscription.update({
    where: { id: row.id },
    data: { status: 'STOP_REQUESTED', cancelRequestedAt: new Date() },
  });
  await notice(
    tx,
    userId,
    'hosted-stop:' + row.id,
    'RENEWAL_STOP_REQUESTED',
    'Запрос на отключение списаний зарегистрирован. Подписку также можно сразу отменить по ссылке из письма Robokassa. Команда LangPlot проверит отключение; оплаченный доступ сохраняется.',
  );
  return true;
}
export async function confirmHostedStop(id: string, actorId: string, evidence: string) {
  const source = await db.hostedSubscription.findUniqueOrThrow({ where: { id } });
  await locked(source.userId, async (tx) => {
    const actor = await tx.user.findUniqueOrThrow({ where: { id: actorId } });
    if (actor.role !== 'SUPERADMIN')
      throw new ApiError(
        403,
        'SUPERADMIN_REQUIRED',
        'Подтверждение доступно главному администратору.',
      );
    const row = await tx.hostedSubscription.findUniqueOrThrow({ where: { id } });
    if (row.status === 'STOPPED') return;
    if (!row.cancelRequestedAt)
      throw new ApiError(
        409,
        'STOP_NOT_REQUESTED',
        'Сначала должен быть зарегистрирован запрос пользователя.',
      );
    await tx.hostedSubscription.update({
      where: { id },
      data: {
        status: 'STOPPED',
        stoppedAt: new Date(),
        cancelActorId: actorId,
        cancelEvidence: evidence,
      },
    });
    await tx.crmEvent.create({
      data: {
        userId: row.userId,
        authorId: actorId,
        text: 'Отключение готовой подписки проверено в Robokassa: ' + evidence,
      },
    });
    await notice(
      tx,
      row.userId,
      'hosted-stopped:' + id,
      'RENEWAL_STOPPED',
      'Отключение подписки в Robokassa подтверждено. Новые списания запрещены. Оплаченный доступ сохраняется до окончания срока.',
    );
  });
}
