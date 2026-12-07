'use client';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { billingDate, rubles, RobokassaInboxResponse as Inbox, OkResponse } from '@langplot/shared';
import { api, body, errorText } from '@/lib/api';
import { Dialog } from './dialog';

export function RobokassaNotifications({ owner }: { owner: boolean }) {
  const request = useRef(0);
  const [matching, setMatching] = useState<string | null>(null),
    [userId, setUserId] = useState(''),
    [evidence, setEvidence] = useState(''),
    [confirmed, setConfirmed] = useState(false);
  const [data, setData] = useState<z.infer<typeof Inbox> | null>(null);
  const [page, setPage] = useState(1),
    [status, setStatus] = useState('UNMATCHED');
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function load() {
    const current = ++request.current;
    setBusy(true);
    setError('');
    setData(null);
    try {
      const result = await api(
        '/admin/billing/subscriptions/notifications?' +
          new URLSearchParams({ page: String(page), ...(status ? { status } : {}) }),
        Inbox,
      );
      if (current === request.current) setData(result);
    } catch (e) {
      if (current === request.current) setError(errorText(e));
    } finally {
      if (current === request.current) setBusy(false);
    }
  }
  useEffect(() => {
    void load();
    return () => {
      ++request.current;
    };
  }, [page, status]);
  return (
    <section className="panel billing-history" aria-labelledby="result2-title">
      <h2 id="result2-title">Уведомления готовых подписок</h2>
      <p>
        Платёж связывается с подтверждённой почтой через ResultURL. Result2 дополняет запись
        подписанными данными операции. Непривязанные оплаты требуют сверки; повторное уведомление не
        добавляет доступ.
      </p>
      <div className="billing-admin-filters">
        <label className="billing-field">
          Статус уведомления
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="UNMATCHED">Нужна привязка к ученику</option>
            <option value="IGNORED">Без подтверждённого списания</option>
            <option value="APPLIED">Учтённые оплаты</option>
            <option value="">Все уведомления</option>
          </select>
        </label>
        <button className="button secondary" disabled={busy} onClick={() => void load()}>
          Обновить уведомления
        </button>
      </div>
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p role="status">Загружаем уведомления…</p>}
      {data && (
        <>
          <p>Всего: {data.total}.</p>
          {!data.rows.length ? (
            <p>В этом списке уведомлений пока нет.</p>
          ) : (
            <div className="billing-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Счёт и операция</th>
                    <th>Сумма клиента</th>
                    <th>Состояние</th>
                    <th>Получено</th>
                    {owner && <th>Данные</th>}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        №{row.invoiceId}
                        <small style={{ overflowWrap: 'anywhere' }}>{row.opKey}</small>
                      </td>
                      <td>
                        {rubles(row.amount)}
                        <small>{row.paymentMethod}</small>
                      </td>
                      <td>
                        {row.state}
                        <small>{row.source === 'BOTH' ? 'ResultURL + Result2' : row.source}</small>
                        <small>
                          {row.status === 'UNMATCHED'
                            ? 'Нужна привязка'
                            : row.status === 'APPLIED'
                              ? 'Учтено'
                              : 'Доступ не выдавался'}
                        </small>
                        {row.resolution && <small>{row.resolution}</small>}
                      </td>
                      <td>{billingDate(row.receivedAt)}</td>
                      {owner && (
                        <td>
                          <a
                            className="text-link"
                            href={
                              '/api/admin/billing/subscriptions/notifications/' +
                              row.id +
                              '/payload'
                            }
                          >
                            Скачать JSON
                          </a>
                          {row.status === 'UNMATCHED' && (
                            <button
                              className="button secondary"
                              onClick={() => {
                                setMatching(row.id);
                                setUserId('');
                                setEvidence('');
                                setConfirmed(false);
                              }}
                            >
                              Привязать после сверки
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="billing-admin-filters">
            <button
              className="button secondary"
              disabled={busy || page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Назад
            </button>
            <span>Страница {page}</span>
            <button
              className="button secondary"
              disabled={busy || page * 30 >= data.total}
              onClick={() => setPage((p) => p + 1)}
            >
              Дальше
            </button>
          </div>
        </>
      )}
      {matching && (
        <Dialog title="Сверка получателя платежа" onClose={() => setMatching(null)}>
          <p>
            В Robokassa сверьте магазин, операцию, сумму и почту подписчика с карточкой ученика.
            Сервер повторно проверит платёж. Аккаунт должен иметь подтверждённую почту и согласие на
            подписку.
          </p>
          <label className="billing-field">
            ID ученика
            <input value={userId} onChange={(e) => setUserId(e.target.value.trim())} />
          </label>
          <label className="billing-field">
            Основание сверки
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
            <span>Проверил операцию и получателя в Robokassa.</span>
          </label>
          <button
            className="button primary"
            disabled={
              busy ||
              !confirmed ||
              evidence.trim().length < 10 ||
              !z.string().uuid().safeParse(userId).success
            }
            onClick={async () => {
              setBusy(true);
              try {
                await api(
                  '/admin/billing/subscriptions/notifications/' + matching + '/match',
                  OkResponse,
                  { method: 'POST', body: body({ userId, evidence, confirmedInProvider: true }) },
                );
                setMatching(null);
                await load();
              } catch (e) {
                setError(errorText(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Проверить и учесть оплату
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
