'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { Download, RefreshCw } from 'lucide-react';
import { billingDate, rubles, OkResponse } from '@langplot/shared';
import { api, body, errorText } from '@/lib/api';
import { Dialog } from '@/components/dialog';
const Response = z.object({
  orders: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      amount: z.number(),
      status: z.string(),
      kind: z.string(),
      createdAt: z.string(),
    }),
  ),
  total: z.number(),
  page: z.number(),
  refunds: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      orderId: z.string(),
      amount: z.number(),
      reason: z.string(),
      requestedAt: z.string(),
      dueAt: z.string(),
      calculation: z.unknown(),
    }),
  ),
  metrics: z.object({ trial: z.number(), legacy: z.number(), active: z.number() }),
  simulated: z.boolean(),
});
export default function BillingAdmin() {
  const [data, setData] = useState<z.infer<typeof Response> | null>(null),
    [status, setStatus] = useState(''),
    [page, setPage] = useState(1),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState<{
      id: string;
      amount: number;
      action: 'approve' | 'reject';
    } | null>(null),
    [explanation, setExplanation] = useState(''),
    [exporting, setExporting] = useState(false);
  const query = new URLSearchParams({ page: String(page), ...(status ? { status } : {}) });
  async function reload() {
    try {
      setData(await api('/admin/billing?' + query, Response));
      setError('');
    } catch (e) {
      setError(errorText(e));
    }
  }
  useEffect(() => {
    void reload();
  }, [status, page]);
  async function process(path: string, input: unknown) {
    setBusy(true);
    try {
      await api('/admin/billing/' + path, OkResponse, { method: 'POST', body: body(input) });
      await reload();
      setDecision(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="billing-page billing-admin">
      <Link href="/admin">← Обзор</Link>
      <header className="billing-hero">
        <div>
          <span className="eyebrow">Администрирование</span>
          <h1>Подписки и операции</h1>
          <p>Сроки доступа, тестовые заказы и обращения о возврате.</p>
        </div>
      </header>
      <div className="billing-mode">
        Robokassa не подключена. Все операции и суммы тестовые; они не являются выручкой и не
        попадают в конверсию подтверждённых оплат.
      </div>
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      {data && (
        <>
          <div className="billing-admin-metrics">
            <div>
              <strong>{data.metrics.trial}</strong>На пробном доступе
            </div>
            <div>
              <strong>{data.metrics.active}</strong>Активных тестовых подписок
            </div>
            <div>
              <strong>{data.metrics.legacy}</strong>Сохранённых бесплатных аккаунтов
            </div>
          </div>
          <section className="panel billing-history">
            <h2>Обращения о возврате · {data.refunds.length}</h2>
            {!data.refunds.length ? (
              <p>Неразобранных обращений нет.</p>
            ) : (
              data.refunds.map((r) => (
                <article className="billing-refund" key={r.id}>
                  <strong>
                    {rubles(r.amount)} ·{' '}
                    {(
                      {
                        duplicate: 'Повторная оплата',
                        unauthorized: 'Списание без разрешения',
                        service_issue: 'Вопрос к предоставленному доступу',
                      } as Record<string, string>
                    )[r.reason] ?? r.reason}
                  </strong>
                  <Link href={'/admin/' + r.userId}>Карточка ученика</Link>
                  <span>Заказ {r.orderId}</span>
                  <small>
                    Принято {billingDate(r.requestedAt)} · срок {billingDate(r.dueAt)}
                  </small>
                  <p>
                    {typeof r.calculation === 'object' &&
                    r.calculation &&
                    'comment' in r.calculation
                      ? String(r.calculation.comment)
                      : 'Обращение по заказу'}
                  </p>
                  <div className="billing-admin-filters">
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={() => {
                        setExplanation('');
                        setDecision({ id: r.id, amount: r.amount, action: 'approve' });
                      }}
                    >
                      Подтвердить тестовый возврат
                    </button>
                    <button
                      className="button secondary"
                      disabled={busy}
                      onClick={() => {
                        setExplanation('');
                        setDecision({ id: r.id, amount: r.amount, action: 'reject' });
                      }}
                    >
                      Завершить рассмотрение без возврата
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
          <section className="panel billing-history">
            <header>
              <h2>Заказы · {data.total}</h2>
              <a
                className="button secondary"
                href={'/api/admin/billing/export' + (status ? '?status=' + status : '')}
                onClick={(e) => {
                  e.preventDefault();
                  setExporting(true);
                }}
              >
                <Download size={16} /> Все строки по фильтру · CSV
              </a>
            </header>
            <div className="billing-admin-filters">
              <select
                aria-label="Статус заказа"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все статусы</option>
                <option value="SUCCEEDED">Подтверждён</option>
                <option value="PENDING">Ожидает</option>
                <option value="FAILED">Неуспешно</option>
                <option value="CANCELLED">Отменён</option>
              </select>
              <button className="button secondary" onClick={() => void reload()}>
                <RefreshCw size={15} /> Обновить
              </button>
            </div>
            <div className="billing-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Заказ</th>
                    <th>Ученик</th>
                    <th>Сумма</th>
                    <th>Статус</th>
                    <th>Дата</th>
                  </tr>
                </thead>
                <tbody>
                  {data.orders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        {o.id.slice(0, 8)}
                        <small>{o.kind === 'RENEWAL' ? 'Продление' : 'Покупка'}</small>
                      </td>
                      <td>
                        <Link href={'/admin/' + o.userId}>{o.userId.slice(0, 8)}</Link>
                      </td>
                      <td>{rubles(o.amount)}</td>
                      <td>{o.status}</td>
                      <td>{billingDate(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="billing-admin-filters">
              <button
                className="button secondary"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Назад
              </button>
              <span>Страница {page}</span>
              <button
                className="button secondary"
                disabled={page * 30 >= data.total}
                onClick={() => setPage((p) => p + 1)}
              >
                Дальше
              </button>
            </div>
          </section>
        </>
      )}
      {decision && (
        <Dialog
          title={decision.action === 'approve' ? 'Подтвердить возврат?' : 'Решение по обращению'}
          onClose={() => setDecision(null)}
        >
          <p>Сумма обращения: {rubles(decision.amount)}. Операция тестовая.</p>
          <label className="billing-field">
            Пояснение для пользователя
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              maxLength={2000}
            />
          </label>
          {decision.action === 'reject' && (
            <p>
              Укажите основание решения. Оно сохранится в истории и будет доступно пользователю.
            </p>
          )}
          <button
            className="button primary"
            disabled={busy || (decision.action === 'reject' && explanation.trim().length < 5)}
            onClick={() =>
              void process('refunds/' + decision.id, { decision: decision.action, explanation })
            }
          >
            Подтвердить решение
          </button>
          {error && (
            <p className="error-box" role="alert">
              {error}
            </p>
          )}
        </Dialog>
      )}
      {exporting && data && (
        <Dialog title="Выгрузка операций" onClose={() => setExporting(false)}>
          <p>
            Все строки по фильтру «{status || 'Все статусы'}»: <strong>{data.total}</strong>.
            Текущая страница не ограничивает выгрузку.
          </p>
          <p>
            Столбцы: заказ, псевдонимный ID ученика, статус, сумма в копейках, провайдер, дата
            заказа и оплаты, начало и конец доступа. Имена и email не включаются.
          </p>
          <p>UTF-8 с BOM, разделитель «;».</p>
          <a
            className="button primary"
            href={'/api/admin/billing/export' + (status ? '?status=' + status : '')}
            onClick={() => setExporting(false)}
          >
            Скачать CSV
          </a>
        </Dialog>
      )}
    </div>
  );
}
