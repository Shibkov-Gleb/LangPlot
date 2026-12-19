'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Clock3, ArrowRight, BookOpen } from 'lucide-react';
import {
  BillingResponse,
  billingDate,
  isStaff,
  type Billing,
  type Profile,
} from '@langplot/shared';
import { api, errorText } from '@/lib/api';
import { Dialog } from './dialog';
const Context = createContext<{
  billing: Billing | null;
  reload: () => Promise<void>;
  setBilling: (value: Billing) => void;
  error: string;
} | null>(null);
export function useBilling() {
  const value = useContext(Context);
  if (!value) throw Error('Billing provider required');
  return value;
}
export function BillingShell({ user, children }: { user: Profile; children: React.ReactNode }) {
  const [billing, setBilling] = useState<Billing | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const pathname = usePathname(),
    router = useRouter();
  const reload = useCallback(async () => {
    try {
      setBilling(await api('/billing', BillingResponse));
      setError('');
    } catch (e) {
      setError(errorText(e));
    }
  }, []);
  useEffect(() => {
    void reload();
    const timer = setInterval(() => {
      if (!document.hidden) void reload();
    }, 30000);
    const visible = () => {
      if (!document.hidden) void reload();
    };
    window.addEventListener('focus', visible);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', visible);
    };
  }, [reload, pathname]);
  async function welcome(openCheckout = false) {
    if (busy) return;
    setBusy(true);
    try {
      setBilling(await api('/billing/welcome', BillingResponse, { method: 'POST', body: '{}' }));
      if (openCheckout)
        router.push(
          billing?.mode === 'stub' ? '/dashboard/subscription?card=1' : '/dashboard/subscription',
        );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Context.Provider value={{ billing, reload, setBilling, error }}>
      {children}
      {billing?.state === 'TRIAL' && !billing.welcomeSeen && !isStaff(user.role) && (
        <Dialog
          title="Семь дней — ваша история"
          className="billing-welcome"
          onClose={() => void welcome()}
        >
          <img
            className="billing-parrot"
            src="/assets/brand/parrot.svg"
            alt=""
            width="72"
            height="68"
          />
          <p className="billing-lead">Все опубликованные курсы уже открыты.</p>
          <p>
            Ваши 7 бесплатных суток начались с регистрации и закончатся{' '}
            <strong>{billing.trialEndsAt && billingDate(billing.trialEndsAt)}</strong>.
          </p>
          <div className="billing-welcome-facts">
            <span>
              <BookOpen size={18} /> Играйте и сохраняйте прогресс
            </span>
            <span>
              <Clock3 size={18} /> После пробного срока — 499 ₽ за 30 суток
            </span>
          </div>
          <p>
            Карта сейчас не нужна. Если оплатите заранее, 30 суток добавятся после бесплатных дней.
            Без вашего согласия списаний не будет.
          </p>
          <button className="button primary" disabled={busy} onClick={() => void welcome()}>
            Начать учиться <ArrowRight size={17} />
          </button>
          {billing.configured && (
            <button
              className="billing-text-button"
              disabled={busy}
              onClick={() => void welcome(true)}
            >
              {billing.mode === 'stub' ? 'Добавить способ оплаты сейчас' : 'Оплатить заранее'}
            </button>
          )}
          {billing.testMode && (
            <small>Платежи работают в тестовом режиме. Реальных списаний нет.</small>
          )}
          {error && (
            <p className="error-box" role="alert">
              {error}
            </p>
          )}
        </Dialog>
      )}
    </Context.Provider>
  );
}
export function BillingGate({ children }: { children: React.ReactNode }) {
  const { billing, error, reload } = useBilling();
  const pathname = usePathname();
  const restricted =
    /^\/play(?:\/|$)|^\/courses\/[^/]+\/[^/]+|^\/dashboard\/materials|^\/archive/.test(pathname);
  if (!restricted) return children;
  if (!billing)
    return (
      <section className="study-state">
        <p role="status">Проверяем доступ к истории…</p>
        {error && (
          <>
            <p role="alert">{error}</p>
            <button className="button secondary" onClick={() => void reload()}>
              Повторить
            </button>
          </>
        )}
      </section>
    );
  if (billing.access) return children;
  return (
    <section className="billing-locked">
      <Clock3 size={30} />
      <h1>
        {billing.state === 'TERMINATED'
          ? 'Подписка прекращена'
          : 'Бесплатный или оплаченный период завершён'}
      </h1>
      <p>
        История подождёт вас. Прогресс сохранён — после оформления подписки вы продолжите с того же
        места.
      </p>
      <Link className="button primary" href="/dashboard/subscription">
        Выбрать подписку <ArrowRight size={17} />
      </Link>
      <Link href="/dashboard/contact">Связаться с поддержкой</Link>
    </section>
  );
}
export function BillingBadge() {
  const { billing } = useBilling();
  if (!billing) return null;
  return (
    <>
      {
        {
          TRIAL: 'Пробный доступ',
          ACTIVE: 'Подписка',
          LEGACY: 'Бесплатный аккаунт',
          EXPIRED: 'Доступ завершён',
          TERMINATED: 'Подписка прекращена',
          STAFF: 'Администратор',
        }[billing.state]
      }
    </>
  );
}
