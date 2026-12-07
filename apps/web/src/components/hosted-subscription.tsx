'use client';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { LEGAL_VERSION, OkResponse, BillingResponse, rubles } from '@langplot/shared';
import { api, body, errorText } from '@/lib/api';
import { useBilling } from './billing-shell';
import { Dialog } from './dialog';
export function HostedSubscription({ probe = false }: { probe?: boolean }) {
  const { billing, reload } = useBilling();
  const [code, setCode] = useState(''),
    [accepted, setAccepted] = useState(false),
    [renewal, setRenewal] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [stopping, setStopping] = useState(false);
  useEffect(() => {
    if (billing?.hosted?.status !== 'STOP_REQUESTED') return;
    const timer = setInterval(() => void reload(), 10000);
    return () => clearInterval(timer);
  }, [billing?.hosted?.status, reload]);
  if (!billing || billing.subscriptionsMode !== 'hosted') return null;
  const subscription = billing.hosted;
  const current = !!subscription?.consentAt;
  const payable = probe || ['EXPIRED', 'TERMINATED'].includes(billing.state);
  async function act(path: string, input: unknown, done: string) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api(path, path === '/billing/renewal/stop' ? BillingResponse : OkResponse, {
        method: 'POST',
        body: body(input),
      });
      await reload();
      setMessage(done);
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function checkout() {
    setBusy(true);
    setError('');
    try {
      const result = await api(
        probe ? '/admin/billing/subscriptions/probe' : '/billing/hosted/checkout',
        z.object({ checkoutUrl: z.string().url(), email: z.string().email() }),
        {
          method: 'POST',
          body: body({
            requestId: crypto.randomUUID(),
            legalVersion: LEGAL_VERSION,
            accepted: current || accepted,
            recurringConsent: current || renewal,
          }),
        },
      );
      window.location.assign(result.checkoutUrl);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  return (
    <section
      className="panel billing-history"
      aria-labelledby={probe ? 'hosted-probe' : 'hosted-title'}
    >
      <h2 id={probe ? 'hosted-probe' : 'hosted-title'}>
        {probe ? 'Контрольное подключение Robokassa' : 'Подписка через Robokassa'}
      </h2>
      {probe && (
        <p>
          Это настоящая подписка: {rubles(billing.plan.amount)} каждые 30 суток. Открытие страницы
          ничего не списывает. Подтверждение и ввод карты выполняете вы на стороне Robokassa. После
          проверки отмените следующие списания.
        </p>
      )}
      {current ? (
        <>
          <p>
            Почта подписки: <strong>{subscription!.email}</strong>.
          </p>
          <p>
            {subscription!.status === 'STOPPED'
              ? 'Отключение в Robokassa подтверждено.'
              : subscription!.status === 'STOP_REQUESTED'
                ? 'Отключение отправляется в Robokassa. Если связь недоступна, повторим автоматически. Подтверждение появится здесь.'
                : subscription!.status === 'ACTIVE'
                  ? 'Оплата подтверждена. Расписание списаний ведёт Robokassa.'
                  : 'Ожидаем подтверждение первой оплаты. Если вы ещё не оплатили, можно вернуться к оформлению.'}
          </p>
          {subscription!.status === 'AWAITING_PAYMENT' && (
            <button className="button primary" disabled={busy} onClick={() => void checkout()}>
              Вернуться к оформлению Robokassa
            </button>
          )}
          {subscription!.status !== 'STOPPED' && (
            <p>
              Отключите автопродление здесь — команда будет передана прямо в Robokassa. Оплаченный
              доступ сохранится до конца срока.
            </p>
          )}
          {!subscription!.cancelRequestedAt && subscription!.status !== 'STOPPED' && (
            <button className="button secondary" onClick={() => setStopping(true)}>
              Отключить автопродление
            </button>
          )}
          <button className="button secondary" disabled={busy} onClick={() => void reload()}>
            Проверить оплату
          </button>
        </>
      ) : payable ? (
        <>
          <p>
            {rubles(billing.plan.amount)} каждые 30 суток до отмены. Доступ открывается после
            подтверждения оплаты. Семь бесплатных суток не запускают списания.
          </p>
          {!subscription?.emailVerified ? (
            <div className="billing-checkout">
              <p>
                Один раз подтвердите почту аккаунта. Эту же почту нужно указать в форме Robokassa —
                по ней платёж будет связан с вашим доступом.
              </p>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  void act(
                    '/billing/hosted/email/code',
                    { requestId: crypto.randomUUID() },
                    'Код отправлен на почту аккаунта. Он действует 10 минут; повторная отправка через минуту.',
                  )
                }
              >
                Получить код на почту
              </button>
              <label className="billing-field">
                Код из письма
                <input
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
              </label>
              <button
                className="button primary"
                disabled={busy || code.length !== 6}
                onClick={() =>
                  void act('/billing/hosted/email/verify', { code }, 'Почта подтверждена.')
                }
              >
                Подтвердить почту
              </button>
            </div>
          ) : (
            <div className="billing-checkout">
              <p>
                В форме Robokassa укажите <strong>{subscription.email}</strong>. Реквизиты карты
                останутся у платёжного сервиса.
              </p>
              <label className="billing-consent">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                />
                <span>
                  Принимаю{' '}
                  <a href="/legal.html" target="_blank" rel="noreferrer">
                    условия оферты
                  </a>
                  , цену {rubles(billing.plan.amount)} и срок 30 суток.
                </span>
              </label>
              <label className="billing-consent">
                <input
                  type="checkbox"
                  checked={renewal}
                  onChange={(e) => setRenewal(e.target.checked)}
                />
                <span>
                  Разрешаю Robokassa списывать {rubles(billing.plan.amount)} каждые 30 суток до
                  отмены подписки. Отключить автопродление можно в кабинете LangPlot или по ссылке
                  из письма Robokassa.
                </span>
              </label>
              <button
                className="button primary"
                disabled={busy || !accepted || !renewal || (!probe && !billing.configured)}
                onClick={() => void checkout()}
              >
                {busy ? 'Переходим…' : 'Оформить подписку в Robokassa'}
              </button>
              {!probe && !billing.configured && (
                <p>Подключение проходит контрольную проверку. Оплата пока закрыта.</p>
              )}
            </div>
          )}
        </>
      ) : (
        <p>
          Оформление будет доступно после окончания текущего доступа. Бесплатный срок сохраняется
          полностью.
        </p>
      )}
      {message && (
        <p className="billing-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      {stopping && (
        <Dialog title="Отключение списаний Robokassa" onClose={() => setStopping(false)}>
          <p>
            Мы передадим отключение прямо в Robokassa и покажем подтверждение. Оплаченный доступ
            сохранится до конца срока. Если связь прервётся, повторим команду автоматически.
          </p>
          <button
            className="button primary"
            disabled={busy}
            onClick={async () => {
              if (
                await act(
                  '/billing/renewal/stop',
                  { requestId: crypto.randomUUID() },
                  'Отзыв согласия сохранён. Результат отключения показан в статусе подписки.',
                )
              )
                setStopping(false);
            }}
          >
            {busy ? 'Отключаем…' : 'Подтвердить отключение'}
          </button>
          {error && (
            <p className="error-box" role="alert">
              {error}
            </p>
          )}
        </Dialog>
      )}
    </section>
  );
}
