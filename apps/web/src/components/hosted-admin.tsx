'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { billingDate, OkResponse } from '@langplot/shared';
import { api, body, errorText } from '@/lib/api';
import { Dialog } from './dialog';
const Stops = z.object({
  rows: z.array(z.object({ id: z.string(), userId: z.string(), cancelRequestedAt: z.string() })),
});
export function HostedAdmin({ owner }: { owner: boolean }) {
  const [data, setData] = useState<z.infer<typeof Stops> | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null),
    [evidence, setEvidence] = useState(''),
    [confirmed, setConfirmed] = useState(false);
  async function load() {
    try {
      setData(await api('/admin/billing/subscriptions/stops', Stops));
    } catch (e) {
      setError(errorText(e));
    }
  }
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section className="panel billing-history">
      <header>
        <h2>Отключение подписок Robokassa · {data?.rows.length ?? '…'}</h2>
        <button className="button secondary" onClick={() => void load()}>
          Обновить запросы
        </button>
      </header>
      <p>
        Остановите подписку покупателя в кабинете Robokassa. Локальный запрос сохраняет отзыв
        согласия, но не управляет внешним расписанием. Списание после отзыва автоматически ставится
        на полный возврат.
      </p>
      <a
        className="text-link"
        href="https://partner.robokassa.ru/"
        target="_blank"
        rel="noreferrer"
      >
        Открыть кабинет Robokassa ↗
      </a>
      {data?.rows.map((row) => (
        <article className="billing-refund" key={row.id}>
          <Link href={'/admin/' + row.userId}>Карточка ученика · {row.userId.slice(0, 8)}</Link>
          <p>Запрос получен {billingDate(row.cancelRequestedAt)}.</p>
          {owner && (
            <button
              className="button secondary"
              onClick={() => {
                setSelected(row.id);
                setEvidence('');
                setConfirmed(false);
              }}
            >
              Подтвердить отключение в Robokassa
            </button>
          )}
        </article>
      ))}
      {data && !data.rows.length && <p>Открытых запросов нет.</p>}
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      {selected && (
        <Dialog title="Подтверждение отключения" onClose={() => setSelected(null)}>
          <p>
            Сначала отключите подписку именно этого покупателя в Robokassa. Это действие в LangPlot
            только фиксирует проверенный результат.
          </p>
          <label className="billing-field">
            Основание проверки
            <textarea
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              maxLength={1000}
            />
          </label>
          <label className="billing-consent">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span>Проверил покупателя и остановку подписки в Robokassa.</span>
          </label>
          <button
            className="button primary"
            disabled={busy || !confirmed || evidence.trim().length < 10}
            onClick={async () => {
              setBusy(true);
              try {
                await api('/admin/billing/subscriptions/' + selected + '/stopped', OkResponse, {
                  method: 'POST',
                  body: body({ confirmedInProvider: true, evidence }),
                });
                setSelected(null);
                await load();
              } catch (e) {
                setError(errorText(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Сохранить подтверждение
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
