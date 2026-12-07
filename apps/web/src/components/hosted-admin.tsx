'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { billingDate } from '@langplot/shared';
import { api, errorText } from '@/lib/api';
const Stops = z.object({
  rows: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      cancelRequestedAt: z.string(),
      stopAttempts: z.number().default(0),
      stopAttemptAt: z.string().nullable().default(null),
      stopError: z.string().nullable().default(null),
    }),
  ),
});
export function HostedAdmin() {
  const [data, setData] = useState<z.infer<typeof Stops> | null>(null);
  const [error, setError] = useState('');
  async function load() {
    try {
      setData(await api('/admin/billing/subscriptions/stops', Stops));
      setError('');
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
        <h2>Ожидают ответа Robokassa · {data?.rows.length ?? '…'}</h2>
        <button className="button secondary" onClick={() => void load()}>
          Обновить
        </button>
      </header>
      <p>
        Пользователи отключают автопродление самостоятельно. Запросы передаются в Robokassa
        автоматически, подтверждение администратора не требуется. Здесь видны только ещё не
        подтверждённые операции; при сбое сервер повторяет их с интервалом до 15 минут.
      </p>
      {data?.rows.map((row) => (
        <article className="billing-refund" key={row.id}>
          <Link href={'/admin/' + row.userId}>Карточка ученика · {row.userId.slice(0, 8)}</Link>
          <p>
            Получен {billingDate(row.cancelRequestedAt)}. Попыток: {row.stopAttempts}.
          </p>
          {row.stopAttemptAt && <p>Последняя попытка: {billingDate(row.stopAttemptAt)}.</p>}
          {row.stopError && (
            <p>
              Нет подтверждения провайдера · {row.stopError}. Автоматический повтор запланирован.
            </p>
          )}
        </article>
      ))}
      {data && !data.rows.length && <p>Все запросы обработаны.</p>}
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
