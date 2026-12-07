'use client';
import { useState } from 'react';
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
                ? 'Запрос на отключение принят. Проверяем остановку в Robokassa.'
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
              Для самостоятельной отмены откройте письмо Robokassa о подписке и перейдите по ссылке
              отмены. Если письма нет, отправьте запрос ниже — команда LangPlot отключит подписку в
              кабинете Robokassa и подтвердит результат.
            </p>
          )}
          {!subscription!.cancelRequestedAt && subscription!.status !== 'STOPPED' && (
            <button className="button secondary" onClick={() => setStopping(true)}>
              Запросить отключение списаний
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
                  отмены подписки. Отменить можно по ссылке из письма Robokassa или обращением из
                  кабинета LangPlot.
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
            Запрос сразу сохранится в LangPlot. Отключение расписания проверит администратор в
            Robokassa. Для немедленной самостоятельной отмены используйте ссылку в письме Robokassa.
            Оплаченный доступ сохраняется.
          </p>
          <button
            className="button primary"
            disabled={busy}
            onClick={async () => {
              if (
                await act(
                  '/billing/renewal/stop',
                  { requestId: crypto.randomUUID() },
                  'Запрос на отключение зарегистрирован.',
                )
              )
                setStopping(false);
            }}
          >
            Отправить запрос на отключение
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
