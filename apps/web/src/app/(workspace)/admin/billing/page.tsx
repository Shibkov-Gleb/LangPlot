'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { Download, RefreshCw } from 'lucide-react';
import { billingDate, rubles, OkResponse } from '@langplot/shared';
import { api, body, errorText } from '@/lib/api';
import { Dialog } from '@/components/dialog';
import { useProfile } from '@/components/workspace';
import { RobokassaNotifications } from '@/components/robokassa-notifications';
import { HostedAdmin } from '@/components/hosted-admin';
const Response = z.object({
  orders: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      amount: z.number(),
      status: z.string(),
      kind: z.string(),
      createdAt: z.string(),
      invoiceId: z.number(),
      providerInvoiceId: z.string().nullable().default(null),
      provider: z.string(),
      providerTest: z.boolean(),
      dispatchState: z.string().nullable(),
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
      status: z.string(),
      approvedAt: z.string().nullable(),
      providerError: z.string().nullable(),
    }),
  ),
  metrics: z.object({ trial: z.number(), legacy: z.number(), active: z.number() }),
  simulated: z.boolean(),
  provider: z.object({
    mode: z.string(),
    testMode: z.boolean(),
    configured: z.boolean(),
    recurringAvailable: z.boolean(),
    subscriptionsMode: z.enum(['merchant', 'hosted']).default('merchant'),
    hostedHealth: z
      .enum(['ready', 'missing_email', 'signature', 'shop', 'unavailable', 'checking'])
      .nullish(),
  }),
  billingMail: z.boolean(),
});
export default function BillingAdmin() {
  const { user } = useProfile();
  const [reconcile, setReconcile] = useState<string | null>(null),
    [providerId, setProviderId] = useState(''),
    [matched, setMatched] = useState(false);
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
      setReconcile(null);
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
          <p>Сроки доступа, платежи и обращения о возврате.</p>
        </div>
      </header>
      <section className="panel billing-history" aria-labelledby="grant-subscription-title">
        <h2 id="grant-subscription-title">Выдать подписку бесплатно</h2>
        <p>
          Выберите ученика, укажите число суток и основание выдачи. Дни добавятся к текущему
          доступу. Подключение Robokassa для этого не требуется.
        </p>
        <Link className="button primary" href="/admin/students">
          Выбрать ученика
        </Link>
      </section>
      <div className="billing-mode">
        {data
          ? data.provider.subscriptionsMode === 'hosted'
            ? data.provider.hostedHealth
              ? {
                  ready:
                    'Robokassa подключена. Разовые платежи и подписки доступны после окончания бесплатного доступа. Оплаченные периоды открываются автоматически.',
                  missing_email:
                    'Разовые платежи доступны. Для автопродления не пришла почта плательщика. Проверьте ResultURL магазина и повторите доставку уведомления по оплаченному счёту в Robokassa.',
                  signature:
                    'Robokassa отклонила подпись сверки. Проверьте рабочий пароль №2 и алгоритм хеширования магазина. Новые платежи приостановлены.',
                  shop: 'Robokassa не распознала магазин. Проверьте его идентификатор и статус активации.',
                  unavailable:
                    'Не удалось сверить операцию с Robokassa. Следующая проверка пройдёт автоматически в течение минуты.',
                  checking: 'Сверяем настройки с Robokassa. Обновите статус через минуту.',
                }[data.provider.hostedHealth]
              : 'Приём платежей приостановлен. Проверьте реквизиты, тариф, фискализацию и служебную почту.'
            : data.provider.mode === 'robokassa'
              ? data.provider.configured
                ? data.provider.testMode
                  ? 'Robokassa: тестовый режим. Реальных списаний нет.'
                  : 'Robokassa: реальные платежи. Тестовые заказы отмечены отдельно.'
                : 'Robokassa: настройка не завершена. Новые оплаты недоступны.'
              : data.provider.mode === 'stub'
                ? 'Платёжный симулятор. Тестовые заказы не являются выручкой.'
                : 'Приём новых платежей выключен.'
          : 'Проверяем платёжные настройки…'}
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
              <strong>{data.metrics.active}</strong>Активных подписок
            </div>
            <div>
              <strong>{data.metrics.legacy}</strong>Сохранённых бесплатных аккаунтов
            </div>
          </div>
          <p>
            {data.provider.subscriptionsMode === 'hosted'
              ? 'Автопродлением управляет Robokassa'
              : 'Автопродление: ' +
                (data.provider.recurringAvailable ? 'доступно' : 'выключено')}{' '}
            · Служебные письма:{' '}
            {data.billingMail ? 'настроены' : 'не настроены; подтверждения сохраняются в кабинете'}
          </p>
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
                  <span>
                    {(
                      {
                        REQUESTED: 'Рассмотрение',
                        PROCESSING: 'Обработка у провайдера',
                        UNKNOWN: 'Требуется ручная сверка',
                        FAILED: 'Ошибка исполнения',
                      } as Record<string, string>
                    )[r.status] ?? r.status}
                    {r.approvedAt ? ' · одобрен' : ''}
                  </span>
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
                  {['REQUESTED', 'FAILED'].includes(r.status) && !r.approvedAt && (
                    <div className="billing-admin-filters">
                      <button
                        className="button primary"
                        disabled={busy}
                        onClick={() => {
                          setExplanation('');
                          setDecision({ id: r.id, amount: r.amount, action: 'approve' });
                        }}
                      >
                        Одобрить возврат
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
                  )}
                  {r.status === 'FAILED' && r.approvedAt && (
                    <button
                      className="button secondary"
                      disabled={busy}
                      onClick={() =>
                        void process('refunds/' + r.id, {
                          decision: 'approve',
                          explanation: 'Повтор после подтверждённого отказа провайдера',
                        })
                      }
                    >
                      Повторить после отказа
                    </button>
                  )}
                  {r.status === 'UNKNOWN' && (
                    <p>
                      Не создавайте повторный возврат: первый запрос мог быть принят. Сверьте
                      операцию в кабинете Robokassa.
                      {user.role === 'SUPERADMIN' && (
                        <button
                          className="button secondary"
                          onClick={() => {
                            setReconcile(r.id);
                            setProviderId('');
                            setMatched(false);
                          }}
                        >
                          Указать найденный возврат
                        </button>
                      )}
                    </p>
                  )}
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
                        №{o.providerInvoiceId ?? o.invoiceId} · {o.id.slice(0, 8)}
                        <small>
                          {o.kind === 'RENEWAL' ? 'Продление' : 'Покупка'} ·{' '}
                          {o.provider === 'stub' || o.providerTest ? 'Тест' : o.provider}
                        </small>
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
      <HostedAdmin />
      <RobokassaNotifications owner={user.role === 'SUPERADMIN'} />
      {decision && (
        <Dialog
          title={decision.action === 'approve' ? 'Подтвердить возврат?' : 'Решение по обращению'}
          onClose={() => setDecision(null)}
        >
          <p>
            Сумма обращения: {rubles(decision.amount)}. После одобрения реальный возврат передаётся
            в Robokassa. Выполнение подтверждается отдельно.
          </p>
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
      {reconcile && (
        <Dialog title="Сверка возврата с Robokassa" onClose={() => setReconcile(null)}>
          <p>
            Найдите возврат именно по этому платежу в кабинете Robokassa. Укажите UUID заявки. Сумма
            и уникальность идентификатора будут проверены сервером.
          </p>
          <label className="billing-field">
            UUID возврата
            <input value={providerId} onChange={(e) => setProviderId(e.target.value.trim())} />
          </label>
          <label className="billing-consent">
            <input
              type="checkbox"
              checked={matched}
              onChange={(e) => setMatched(e.target.checked)}
            />
            <span>Проверил магазин, платёж и сумму в кабинете Robokassa.</span>
          </label>
          <button
            className="button primary"
            disabled={busy || !matched || !z.string().uuid().safeParse(providerId).success}
            onClick={() =>
              void process('refunds/' + reconcile + '/reconcile', {
                providerRequestId: providerId,
                confirmedInDashboard: true,
              })
            }
          >
            Сверить и обновить статус
          </button>
          {error && (
            <p role="alert" className="error-box">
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
            Столбцы: заказ, счёт Robokassa, псевдонимный ID ученика, статус, сумма в копейках,
            провайдер, режим, дата заказа и оплаты, начало и конец доступа. Имена и email не
            включаются.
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
