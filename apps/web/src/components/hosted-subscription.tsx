'use client';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import {
  LEGAL_VERSION,
  OkResponse,
  BillingResponse,
  billingDate,
  canBuyPeriod,
  rubles,
} from '@langplot/shared';
import { api, body, errorText } from '@/lib/api';
import { useBilling } from './billing-shell';
import { Dialog } from './dialog';
import { useProfile } from './workspace';
import { ArrowUpRight, CircleCheck, Mail, RefreshCw } from 'lucide-react';
import Link from 'next/link';

const Checkout = z.object({
  checkoutUrl: z
    .string()
    .url()
    .refine((value) => new URL(value).origin === 'https://auth.robokassa.ru'),
  email: z.string().email(),
});

export function HostedSubscription() {
  const { user } = useProfile();
  const { billing, reload } = useBilling();
  const [code, setCode] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [renewal, setRenewal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stopping, setStopping] = useState(false);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [launched, setLaunched] = useState(false);
  const [checked, setChecked] = useState(false);
  const subscription = billing?.hosted;
  const current = !!subscription?.consentAt;
  const pending = (current || launched) && subscription?.status === 'AWAITING_PAYMENT';
  const checking = pending || subscription?.status === 'STOP_REQUESTED';
  useEffect(() => {
    if (!checking) return;
    const refresh = () => {
      if (!document.hidden) void reload();
    };
    const timer = setInterval(refresh, 6000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [checking, reload]);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  if (!billing) return null;
  const price = rubles(billing.plan.amount);
  const email = subscription?.email ?? user.email;
  async function act(path: string, input: unknown) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await api(path, path === '/billing/renewal/stop' ? BillingResponse : OkResponse, {
        method: 'POST',
        body: body(input),
      });
      await reload();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function sendCode() {
    setCode('');
    setSent(true);
    if (await act('/billing/hosted/email/code', { requestId: crypto.randomUUID() })) {
      setCooldown(60);
    }
  }
  async function checkout() {
    if (busy) return;
    setBusy(true);
    setChecked(false);
    setError('');
    // Reserve a tab in the click handler. Keep this page available for status updates.
    const tab = window.open('about:blank', '_blank');
    try {
      if (tab) {
        tab.opener = null;
        tab.document.title = 'LangPlot · Переход к оплате';
        tab.document.body.textContent = 'Готовим переход в Robokassa…';
      }
      const result = await api('/billing/hosted/checkout', Checkout, {
        method: 'POST',
        body: body({
          requestId: crypto.randomUUID(),
          legalVersion: LEGAL_VERSION,
          accepted: current || accepted,
          recurringConsent: current || renewal,
        }),
        signal: AbortSignal.timeout(15000),
      });
      setLaunched(true);
      if (tab && !tab.closed) tab.location.replace(result.checkoutUrl);
      else if (!tab) window.location.assign(result.checkoutUrl);
      await reload();
    } catch (e) {
      tab?.close();
      await reload();
      setError(
        e instanceof Error && e.name === 'TimeoutError'
          ? 'Переход занял слишком много времени. Проверьте статус подписки.'
          : errorText(e),
      );
    } finally {
      setBusy(false);
    }
  }
  const hasCode = sent || !!subscription;
  return (
    <section className="billing-checkout hosted-checkout" aria-label="Подписка через Robokassa">
      {current || pending ? (
        <>
          <h3 role="status">
            {pending
              ? 'Ждём подтверждения оплаты'
              : subscription?.status === 'STOPPED'
                ? 'Автопродление отключено'
                : subscription?.status === 'STOP_REQUESTED'
                  ? 'Отключаем автопродление'
                  : 'Оплата подтверждена'}
          </h3>
          <p>
            Почта подписки <strong>{email}</strong>
          </p>
          {pending ? (
            <>
              <p>
                Укажите этот же адрес в Robokassa. Если форма долго загружается, оставьте её
                открытой. Здесь статус обновится автоматически.
              </p>
              <p>
                <strong>Если деньги списались, не платите повторно.</strong> Если статус не
                изменится, <Link href="/dashboard/contact">напишите в поддержку</Link> и укажите
                номер счёта из письма Robokassa.
              </p>
              <button
                type="button"
                className="button primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await reload();
                  setChecked(true);
                  setBusy(false);
                }}
              >
                <RefreshCw size={16} /> Проверить оплату
              </button>
              {checked && <p role="status">Подтверждения пока нет. Продолжаем проверять.</p>}
              {billing.hostedCheckoutAvailable && canBuyPeriod(billing.state) && (
                <details>
                  <summary>Закрыли форму до оплаты?</summary>
                  <button
                    type="button"
                    className="billing-text-button"
                    disabled={busy}
                    onClick={() => void checkout()}
                  >
                    Вернуться к оформлению в Robokassa
                  </button>
                </details>
              )}
            </>
          ) : subscription?.status === 'STOPPED' ? (
            <p>Отключение в Robokassa подтверждено. Новых списаний по этой подписке не будет.</p>
          ) : subscription?.status === 'STOP_REQUESTED' ? (
            <p>
              Ждём ответ Robokassa. Если связь прервётся, повторим автоматически. Подтверждение
              появится здесь.
            </p>
          ) : (
            <p>
              {subscription?.lastPaidAt && (
                <>
                  Последний платёж — {billingDate(subscription.lastPaidAt)}. Следующее плановое
                  списание —{' '}
                  {billingDate(
                    new Date(Date.parse(subscription.lastPaidAt) + billing.plan.hours * 3600000),
                  )}
                  .{' '}
                </>
              )}
              Robokassa продлевает подписку за {price} каждые 30 суток до отмены.
            </p>
          )}
          {subscription && !subscription.cancelRequestedAt && subscription.status !== 'STOPPED' && (
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => setStopping(true)}
            >
              Отключить автопродление
            </button>
          )}
        </>
      ) : !subscription?.emailVerified ? (
        <>
          <p>
            Для автопродления подтвердите почту аккаунта. Затем укажите тот же адрес в Robokassa и
            привяжите карту при первой оплате.
          </p>
          <strong className="hosted-address">
            <Mail size={17} />
            {email}
          </strong>
          {hasCode && (
            <form
              className="hosted-code"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.length === 6) void act('/billing/hosted/email/verify', { code });
              }}
            >
              <label className="billing-field">
                Код из письма
                <input
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
              </label>
              <button type="submit" className="button primary" disabled={busy || code.length !== 6}>
                Подтвердить почту
              </button>
              <p role="status">Код действует 10 минут. Если письма нет, проверьте папку «Спам».</p>
            </form>
          )}
          <button
            type="button"
            className={hasCode ? 'billing-text-button' : 'button primary'}
            disabled={busy || cooldown > 0}
            onClick={() => void sendCode()}
          >
            {cooldown
              ? 'Новый код через ' + cooldown + ' с'
              : hasCode
                ? 'Отправить код ещё раз'
                : 'Получить код на почту'}
          </button>
        </>
      ) : (
        <>
          <p className="hosted-address">
            <CircleCheck size={18} />В Robokassa укажите {email}
          </p>
          <label className="billing-consent">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            <span>
              Принимаю{' '}
              <a href="/legal#terms" target="_blank" rel="noreferrer">
                условия оферты
              </a>{' '}
              и заказываю доступ на 30 суток за {price}.
            </span>
          </label>
          <label className="billing-consent">
            <input
              type="checkbox"
              checked={renewal}
              onChange={(e) => setRenewal(e.target.checked)}
            />
            <span>
              Разрешаю Robokassa списать {price} сейчас и затем каждые 30 суток до отмены. Отключить
              продление можно в кабинете LangPlot или по ссылке из письма Robokassa.
            </span>
          </label>
          <p>
            При оплате сейчас следующее списание —{' '}
            {billingDate(new Date(Date.now() + billing.plan.hours * 3600000))}.{' '}
            {billing.state === 'TRIAL' && (
              <>
                Это раньше конца оплаченного доступа. Каждая оплата добавит ещё 30 суток к вашему
                сроку.{' '}
              </>
            )}
            Форма откроется в новой вкладке.
          </p>
          <button
            type="button"
            className="button primary"
            disabled={busy || !accepted || !renewal || !billing.hostedCheckoutAvailable}
            onClick={() => void checkout()}
          >
            {busy ? 'Переходим…' : 'Оформить подписку в Robokassa · ' + price}{' '}
            <ArrowUpRight size={17} />
          </button>
        </>
      )}
      {error && !stopping && (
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
              if (await act('/billing/renewal/stop', { requestId: crypto.randomUUID() }))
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
