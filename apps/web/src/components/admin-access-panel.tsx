'use client';
import { useEffect, useRef, useState } from 'react';
import { Gift } from 'lucide-react';
import { BillingResponse, BILLING_DAY, billingDate, type Billing } from '@langplot/shared';
import { api, body, errorText } from '@/lib/api';
export function AdminAccessPanel({
  userId,
  onChanged,
}: {
  userId: string;
  onChanged: () => void | Promise<void>;
}) {
  const [billing, setBilling] = useState<Billing | null>(null),
    [days, setDays] = useState('30'),
    [reason, setReason] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const request = useRef<{ signature: string; id: string } | null>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash === '#subscription-access') {
      panel.current?.scrollIntoView({ block: 'start' });
      panel.current?.focus({ preventScroll: true });
    }
  }, [userId]);
  useEffect(() => {
    const c = new AbortController();
    void api('/admin/users/' + userId + '/billing', BillingResponse, { signal: c.signal })
      .then(setBilling)
      .catch((e) => {
        if (!c.signal.aborted) setError(errorText(e));
      });
    return () => c.abort();
  }, [userId]);
  const count = Number(days),
    valid = Number.isInteger(count) && count >= 1 && count <= 3650;
  const preview =
    valid && billing?.extensionStartsAt
      ? new Date(Date.parse(billing.extensionStartsAt) + count * BILLING_DAY)
      : null;
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !valid || reason.trim().length < 3) return;
    setBusy(true);
    setError('');
    const signature = JSON.stringify([userId, count, reason.trim()]);
    if (request.current?.signature !== signature)
      request.current = { signature, id: crypto.randomUUID() };
    try {
      setBilling(
        await api('/admin/users/' + userId + '/access', BillingResponse, {
          method: 'POST',
          body: body({ requestId: request.current.id, days: count, reason: reason.trim() }),
        }),
      );
      request.current = null;
      setReason('');
      setDays('');
      await onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      id="subscription-access"
      ref={panel}
      tabIndex={-1}
      className="panel crm-panel scroll-mt-24"
    >
      <h2>
        <Gift size={18} /> Подписка и доступ
      </h2>
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      {!billing ? (
        <p role="status">Проверяем срок доступа…</p>
      ) : (
        <>
          <p>
            {billing.state === 'STAFF'
              ? 'Администратору доступны все занятия без ограничения срока. Выдавать временную подписку не требуется.'
              : billing.state === 'LEGACY'
                ? 'У этого аккаунта уже есть бессрочный бесплатный доступ ко всем занятиям. Выдавать временную подписку не требуется.'
                : billing.state === 'TRIAL'
                  ? 'Пробный доступ до ' +
                    billingDate(billing.trialEndsAt!) +
                    (billing.accessUntil
                      ? ' · продолжение до ' + billingDate(billing.accessUntil)
                      : '')
                  : billing.access && billing.accessUntil
                    ? 'Доступ до ' + billingDate(billing.accessUntil)
                    : 'Активного доступа нет.'}
          </p>
          {!['STAFF', 'LEGACY'].includes(billing.state) && (
            <form className="admin-access-form" onSubmit={submit}>
              <label className="field">
                Количество суток
                <input
                  type="number"
                  placeholder="Например, 30"
                  min="1"
                  max="3650"
                  step="1"
                  required
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                />
              </label>
              <label className="field">
                Основание выдачи
                <textarea
                  required
                  minLength={3}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Например: ранний доступ или компенсация за технический сбой"
                />
              </label>
              <p>
                Дни добавятся после текущего доступа. Оплата не создаётся.
                {billing.hosted?.consentAt && billing.hosted.status !== 'STOPPED'
                  ? ' Расписание Robokassa не изменится. Для паузы в списаниях сначала отключите подписку в Robokassa.'
                  : ' Автопродление выключается.'}
                {preview && (
                  <>
                    {' '}
                    Новый срок: <strong>{billingDate(preview)}</strong>.
                  </>
                )}
              </p>
              <button
                className="button primary"
                disabled={busy || !valid || reason.trim().length < 3}
              >
                {busy ? 'Выдаём подписку…' : 'Выдать подписку бесплатно'}
              </button>
            </form>
          )}
          {billing.grants.length > 0 && (
            <ul className="admin-access-history">
              {billing.grants.map((g) => (
                <li key={g.id}>
                  <strong>
                    {g.days} суток ·{' '}
                    {g.revokedAt
                      ? 'Прекращён'
                      : Date.parse(g.endAt) <= Date.now()
                        ? 'Завершён'
                        : Date.parse(g.startAt) > Date.now()
                          ? 'Запланирован'
                          : 'Действует'}
                  </strong>
                  <small>
                    {g.actorName} · {billingDate(g.createdAt)}
                  </small>
                  <span>
                    {billingDate(g.startAt)} — {billingDate(g.endAt)}
                  </span>
                  <p>{g.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
