'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { ArrowRight, Check, Clock3, CreditCard, Download, MessageCircle } from 'lucide-react';
import {
  BillingResponse,
  LEGAL_VERSION,
  billingDate,
  rubles,
  unusedAmount,
  canBuyPeriod,
} from '@langplot/shared';
import { useBilling } from '@/components/billing-shell';
import { useProfile } from '@/components/workspace';
import { Dialog } from '@/components/dialog';
import { api, body, errorText } from '@/lib/api';
import { HostedSubscription } from '@/components/hosted-subscription';
export default function SubscriptionPage() {
  const query = useSearchParams().toString();
  const { billing, setBilling, error: loadError, reload } = useBilling();
  const { user } = useProfile();
  const [hostedSelected, setHostedSelected] = useState(false);
  const [auto, setAuto] = useState(false),
    [accepted, setAccepted] = useState(false),
    [recurring, setRecurring] = useState(false),
    [email, setEmail] = useState(user.email ?? '');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const [dialog, setDialog] = useState<'card' | 'revoke' | 'terminate' | 'refund' | null>(null),
    [cardAccepted, setCardAccepted] = useState(false),
    [order, setOrder] = useState<string | null>(null);
  const [refundOrder, setRefundOrder] = useState(''),
    [reason, setReason] = useState('service_issue'),
    [comment, setComment] = useState('');
  const [returnId, setReturnId] = useState<string | null>(null);
  useEffect(() => {
    if (new URLSearchParams(query).has('payment')) {
      try {
        setReturnId(sessionStorage.getItem('langplot-checkout'));
      } catch {}
    }
  }, [query]);
  const returnedOrder = billing?.orders.find((o) => o.id === returnId);
  useEffect(() => {
    if (!returnedOrder) return;
    if (returnedOrder.status === 'SUCCEEDED')
      setMessage(
        returnedOrder.end
          ? 'Оплата подтверждена. Доступ открыт до ' + billingDate(returnedOrder.end) + '.'
          : 'Платёж получен после отмены заказа. Обращение на возврат доступно в истории.',
      );
    else if (['FAILED', 'CANCELLED'].includes(returnedOrder.status))
      setMessage(
        'Оплата не подтверждена. Новый период не открыт. Если деньги списались, напишите в поддержку.',
      );
  }, [returnedOrder?.status, returnedOrder?.end]);
  useEffect(() => {
    const params = new URLSearchParams(query);
    if (params.has('card') && billing?.mode === 'stub') setDialog('card');
    if (params.get('order') && billing?.mode === 'stub') setOrder(params.get('order'));
    if (params.get('payment') === 'fail')
      setMessage(
        'Оплата не завершена. Если деньги списались, дождитесь подтверждения в истории или напишите в поддержку.',
      );
    if (params.get('payment') === 'return') {
      setMessage('Проверяем подтверждение оплаты. Результат появится в истории операций.');
      void reload();
      let attempts = 0;
      const timer = setInterval(() => {
        void reload();
        if (++attempts >= 30) clearInterval(timer);
      }, 3000);
      return () => clearInterval(timer);
    }
  }, [query]);
  async function act(path: string, input: unknown = {}, success = 'Изменения сохранены.') {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await api('/billing/' + path, BillingResponse, {
        method: 'POST',
        body: body(input),
      });
      setBilling(updated);
      setDialog(null);
      setMessage(success);
      return updated;
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function checkout(event: React.FormEvent) {
    event.preventDefault();
    if (!billing || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await api(
        '/billing/checkout',
        z.object({ orderId: z.string(), checkoutUrl: z.string().nullable() }),
        {
          method: 'POST',
          body: body({
            requestId: crypto.randomUUID(),
            planId: billing.plan.id,
            legalVersion: LEGAL_VERSION,
            accepted,
            autoRenew: auto,
            recurringConsent: recurring,
            email,
          }),
        },
      );
      if (result.checkoutUrl) {
        try {
          sessionStorage.setItem('langplot-checkout', result.orderId);
        } catch {}
        window.location.assign(result.checkoutUrl);
        return;
      }
      setOrder(result.orderId);
      await reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function simulate(outcome: 'success' | 'failure' | 'cancel') {
    if (!order) return;
    const updated = await act(
      'orders/' + order + '/simulate',
      { outcome },
      outcome === 'success'
        ? 'Тестовый период открыт. Можно продолжать историю.'
        : 'Заказ завершён без оплаты. Новый период не открыт.',
    );
    if (updated) {
      if (
        outcome === 'success' &&
        updated.orders.find((o) => o.id === order)?.status !== 'SUCCEEDED'
      )
        setMessage(
          'Заказ не подтверждён: срок или условия изменились. Проверьте историю и оформите новый заказ.',
        );
      setOrder(null);
    }
  }
  if (!billing)
    return (
      <section className="study-state">
        <p role="status">Открываем вашу подписку…</p>
        {loadError && <p role="alert">{loadError}</p>}
      </section>
    );
  const paidPeriods = billing.orders.filter(
    (o) =>
      o.status === 'SUCCEEDED' &&
      !o.accessCancelledAt &&
      o.start &&
      o.end &&
      Date.parse(o.end) > Date.now(),
  );
  const current = paidPeriods[0];
  const estimated = paidPeriods.reduce(
    (sum, o) => sum + unusedAmount(o.amount, new Date(o.start!), new Date(o.end!), new Date()),
    0,
  );
  const trial = billing.state === 'TRIAL';
  const trialUntil =
    billing.trialEndsAt && Date.parse(billing.trialEndsAt) > Date.now()
      ? billing.trialEndsAt
      : null;
  const periodStart = trial && billing.trialEndsAt ? Date.parse(billing.trialEndsAt) : Date.now();
  const periodEnd = new Date(periodStart + billing.plan.hours * 3600000);
  const payable = canBuyPeriod(billing.state) && billing.configured;
  const hosted = billing.mode === 'robokassa' && billing.subscriptionsMode === 'hosted';
  const canChoose =
    hosted && billing.hostedCheckoutAvailable && payable && !billing.hosted?.consentAt;
  const showSubscription = !!billing.hosted?.consentAt || (canChoose && hostedSelected);
  const openOrder =
    billing.mode === 'robokassa' &&
    billing.orders.find((o) => o.checkoutAvailable && o.status === 'PENDING');
  const pending = billing.orders.find((o) => o.id === order);
  return (
    <div className="billing-page">
      <header className="billing-hero">
        <div>
          <span className="eyebrow">Подписка LangPlot</span>
          <h1>
            {billing.state === 'TRIAL'
              ? 'Пробный доступ'
              : billing.access
                ? 'Моя подписка'
                : 'Продолжить обучение'}
          </h1>
          <p>
            Все языки, сюжетные уроки и практика в одной подписке. Прогресс сохранится, даже если вы
            сделаете паузу.
          </p>
        </div>
        <img src="/assets/brand/parrot.svg" width="100" height="94" alt="" />
      </header>
      {message && (
        <p className="billing-message" role="status">
          {message}
        </p>
      )}
      {(error || loadError) && (
        <p className="error-box" role="alert">
          {error || loadError}
        </p>
      )}
      <div className="billing-grid">
        <section className="billing-plan">
          <div className="billing-plan-heading">
            <span className="billing-pill">Все курсы LangPlot</span>
            <div className="billing-price">
              {rubles(billing.plan.amount)} <span>/ 30 суток</span>
            </div>
            <p>
              {billing.testMode && billing.configured
                ? 'Тестовая оплата без списания денег.'
                : '720 часов доступа. Цена за весь период.'}
            </p>
          </div>
          {trial && billing.trialEndsAt && (
            <div className="billing-status-card trial-schedule">
              <h3>
                <Clock3 size={19} aria-hidden="true" /> Бесплатные дни сохранятся
              </h3>
              <p>
                Пробный доступ до <strong>{billingDate(billing.trialEndsAt)}</strong>.
              </p>
              {payable && (
                <p>
                  При оплате сейчас 30 суток начнутся сразу после пробного периода. Доступ будет
                  открыт до <strong>{billingDate(periodEnd)}</strong>.
                </p>
              )}
              <Link className="billing-text-button" href="/dashboard">
                Продолжить учиться
              </Link>
            </div>
          )}
          {canChoose && (
            <fieldset className="billing-choice" disabled={busy}>
              <legend>Как вам удобнее?</legend>
              {[false, true].map((value) => (
                <label
                  key={String(value)}
                  className={'billing-renewal ' + (hostedSelected === value ? 'selected' : '')}
                >
                  <input
                    type="radio"
                    name="payment-kind"
                    checked={hostedSelected === value}
                    onChange={() => {
                      setHostedSelected(value);
                      setAccepted(false);
                      setError('');
                    }}
                  />
                  <span>
                    <strong>{value ? 'С автопродлением' : 'Один период'}</strong>
                    <small>
                      {value
                        ? 'Привязать карту при оплате. Затем каждые 30 суток.'
                        : 'Один платёж без следующих списаний.'}
                    </small>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {showSubscription && <HostedSubscription />}
          {billing.state === 'LEGACY' && (
            <div className="billing-status-card">
              <h3>Ваш бесплатный доступ сохранён</h3>
              <p>
                Вы создали аккаунт до запуска подписок. Оплачивать доступ сейчас не требуется. Об
                изменении условий мы сообщим заранее.
              </p>
              <Link className="button primary" href="/dashboard">
                К занятиям
              </Link>
            </div>
          )}
          {billing.state === 'STAFF' && (
            <div className="billing-status-card">
              <h3>Доступ администратора</h3>
              <p>Вам доступны все учебные функции.</p>
              <Link className="button secondary" href="/admin/billing">
                Операции и возвраты
              </Link>
            </div>
          )}
          {billing.state === 'ACTIVE' && (
            <div className="billing-status-card">
              <h3>{trialUntil && current ? 'Подписка оплачена заранее' : 'Подписка действует'}</h3>
              {trialUntil && current && (
                <p>
                  До {billingDate(trialUntil)} действует пробный доступ. Затем начнётся оплаченный
                  период.
                </p>
              )}
              <p>
                Доступ до <strong>{billingDate(billing.accessUntil!)}</strong>.
              </p>
              <p>
                {billing.hosted?.consentAt && billing.hosted.status !== 'STOPPED'
                  ? 'Списаниями управляет Robokassa.'
                  : billing.autoRenew && billing.nextPaymentAt
                    ? (billing.testMode ? 'Следующая тестовая оплата ' : 'Следующая оплата ') +
                      rubles(billing.plan.amount) +
                      ' — ' +
                      billingDate(billing.nextPaymentAt)
                    : 'Автопродление выключено. Следующего списания не будет.'}
              </p>
              <Link className="button primary" href="/dashboard">
                Продолжить историю <ArrowRight size={16} />
              </Link>
            </div>
          )}
          {payable && (!showSubscription || billing.hosted?.status === 'STOPPED') && (
            <form onSubmit={checkout} className="billing-checkout">
              {hosted && !canChoose && <h3>Оплатить один период без автопродления</h3>}
              {openOrder && (
                <div className="billing-message" role="status">
                  У вас уже есть незавершённый заказ. Если деньги списались, дождитесь
                  подтверждения.{' '}
                  <a href={'/api/billing/orders/' + openOrder.id + '/pay'}>Продолжить оплату</a>
                </div>
              )}
              {!hosted && (
                <>
                  <h3>Как вам удобнее?</h3>
                  <fieldset>
                    <legend className="sr-only">Режим продления</legend>
                    {[
                      [
                        false,
                        'Один период',
                        rubles(billing.plan.amount) + ' один раз. Следующего списания нет.',
                      ],
                      [
                        true,
                        'С автопродлением',
                        rubles(billing.plan.amount) +
                          ' каждые 30 суток. Можно отключить в любой момент.',
                      ],
                    ]
                      .filter(([value]) => !value || billing.recurringAvailable)
                      .map(([value, title, text]) => (
                        <label
                          key={String(value)}
                          className={'billing-renewal ' + (auto === value ? 'selected' : '')}
                        >
                          <input
                            type="radio"
                            name="renewal"
                            checked={auto === value}
                            onChange={() => {
                              setAuto(Boolean(value));
                              setRecurring(false);
                            }}
                          />
                          <span>
                            <strong>{title}</strong>
                            <small>{text}</small>
                          </span>
                        </label>
                      ))}
                  </fieldset>
                </>
              )}
              <label className="billing-field">
                Email для подтверждения и чека
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="billing-consent">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  required
                />
                <span>
                  Подтверждаю отдельный заказ: {rubles(billing.plan.amount)} за 30 суток. Принимаю{' '}
                  <a href="/legal#terms" target="_blank" rel="noreferrer">
                    условия платной оферты
                  </a>
                  .
                </span>
              </label>
              <Link
                className="billing-purchase-link"
                href="/purchase"
                target="_blank"
                rel="noreferrer"
              >
                Состав доступа, порядок оплаты и возврата
              </Link>
              {auto && (
                <label className="billing-consent">
                  <input
                    type="checkbox"
                    checked={recurring}
                    onChange={(e) => setRecurring(e.target.checked)}
                    required
                  />
                  <span>
                    Разрешаю ООО «РОБОКАССА» (ИНН 5047063929) по поручению исполнителя списывать{' '}
                    {rubles(billing.plan.amount)} с выбранного способа оплаты каждые 30 суток до
                    отключения. {billing.testMode && 'В этом режиме операции тестовые.'}
                  </span>
                </label>
              )}
              {auto && !billing.card && billing.mode === 'stub' && (
                <p>
                  Для автопродления{' '}
                  <button
                    type="button"
                    className="billing-text-button"
                    onClick={() => setDialog('card')}
                  >
                    добавьте способ оплаты
                  </button>
                  . Это отдельное действие, без разрешения списаний.
                </p>
              )}
              <p className="billing-fine">
                {trial
                  ? 'Оплата сейчас, начало платного периода — ' +
                    billingDate(billing.trialEndsAt!) +
                    '. '
                  : 'Первый период начнётся после подтверждения платежа. '}
                {auto
                  ? 'При подтверждении сейчас следующее продление — ' + billingDate(periodEnd) + '.'
                  : 'Автопродление не включается.'}
              </p>
              <button
                className="button primary"
                disabled={
                  busy ||
                  !accepted ||
                  (auto &&
                    (!recurring ||
                      !billing.recurringAvailable ||
                      (billing.mode === 'stub' && !billing.card)))
                }
              >
                {busy
                  ? 'Готовим заказ…'
                  : billing.testMode
                    ? 'К тестовой оплате'
                    : 'Перейти к оплате'}{' '}
                · {rubles(billing.plan.amount)} <ArrowRight size={16} />
              </button>
            </form>
          )}
          {canBuyPeriod(billing.state) && !billing.configured && (
            <p>
              Платёжная форма пока недоступна. Окончание доступа не создаёт задолженности.{' '}
              <Link href="/dashboard/contact">Напишите в поддержку</Link>.
            </p>
          )}
        </section>
        <aside className="billing-manage">
          <section className="panel">
            <h2>Что входит в подписку</h2>
            <ul className="billing-features">
              {[
                'Все опубликованные языки и уровни',
                'Сюжетные уроки и аудирование',
                'Переписка с персонажами',
                'Материалы и персональная практика',
              ].map((text) => (
                <li key={text}>
                  <Check size={17} />
                  {text}
                </li>
              ))}
            </ul>
            <Link href="/purchase">Оплата, условия доступа и возврат</Link>
          </section>
          {(billing.card || billing.mode === 'stub') && (
            <section className="panel">
              <CreditCard size={22} />
              <h2>Способ оплаты</h2>
              {billing.card ? (
                <>
                  <p>
                    <strong>
                      {billing.card.brand}
                      {billing.card.last4 ? ' •••• ' + billing.card.last4 : ' · автопродление'}
                    </strong>
                  </p>
                  <small>
                    {billing.card.simulated
                      ? 'Тестовый способ оплаты.'
                      : 'Разрешение на продление через Robokassa. Номер карты и CVV в LangPlot не хранятся.'}
                  </small>
                  <button className="billing-text-button" onClick={() => setDialog('revoke')}>
                    Запретить списания с этого способа оплаты
                  </button>
                </>
              ) : (
                <>
                  <p>Карта не добавлена</p>
                  <small>Можно добавить тестовый способ оплаты.</small>
                  {billing.mode === 'stub' && (
                    <button
                      className="button secondary"
                      disabled={billing.mode !== 'stub'}
                      onClick={() => setDialog('card')}
                    >
                      Добавить способ оплаты
                    </button>
                  )}
                </>
              )}
            </section>
          )}
          <section className="panel">
            <h2>Вы управляете подпиской</h2>
            {billing.autoRenew && (
              <button
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  void act(
                    'renewal/stop',
                    { requestId: crypto.randomUUID() },
                    'Автопродление отключено. Доступ до конца оплаченного срока сохранён.',
                  )
                }
              >
                Отключить автопродление
              </button>
            )}
            <p>
              Отключение продления сохраняет доступ до конца периода.{' '}
              {trialUntil
                ? 'При отказе до начала оплаченного периода вернём всю предоплату. Бесплатные дни сохранятся.'
                : 'Немедленное прекращение закрывает доступ сейчас и запускает возврат за оставшееся время.'}
            </p>
            {billing.state === 'ACTIVE' && (
              <button className="billing-danger" onClick={() => setDialog('terminate')}>
                Прекратить подписку сейчас
              </button>
            )}
            <Link href="/dashboard/contact">
              <MessageCircle size={16} /> Поддержка и вопросы об оплате
            </Link>
          </section>
          <section className="billing-art">
            <img
              src="/assets/last-row/arrival.webp"
              alt="Вечерний автобус — начало Последней переклички"
            />
            <div>
              <span>Ваш прогресс останется с вами</span>
              <p>Даже если вы сделаете паузу.</p>
            </div>
          </section>
        </aside>
      </div>
      <section className="billing-history panel">
        <header>
          <div>
            <h2>История операций</h2>
            <p>
              Платежи, подтверждения и обращения о возврате. Тестовые операции отмечены отдельно.
            </p>
          </div>
          <a className="button secondary" href="/api/billing/export">
            <Download size={16} /> Полная история CSV
          </a>
        </header>
        {!billing.orders.length ? (
          <p className="billing-empty">
            Заказов пока нет. Регистрация и пробный доступ не являются покупкой.
          </p>
        ) : (
          <div className="billing-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Заказ / дата</th>
                  <th>Сумма</th>
                  <th>Статус</th>
                  <th>Доступ</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {billing.orders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <small>{o.id.slice(0, 8)}</small>
                      <br />
                      {billingDate(o.createdAt)}
                    </td>
                    <td>
                      {rubles(o.amount)}
                      <small>
                        {o.simulated
                          ? 'Тестовая операция'
                          : 'Robokassa · счёт ' + (o.providerInvoiceId ?? o.invoiceId)}
                      </small>
                    </td>
                    <td>
                      {
                        {
                          PENDING: 'Ожидает подтверждения',
                          SUCCEEDED: 'Подтверждён',
                          FAILED: 'Неуспешно',
                          CANCELLED: 'Отменён',
                        }[o.status]
                      }
                      <small>
                        {o.receiptStatus === 'SUBMITTED'
                          ? 'Данные для чека переданы Robokassa'
                          : o.simulated
                            ? 'Реального чека нет'
                            : 'Чек после оплаты'}
                      </small>
                    </td>
                    <td>
                      {o.accessCancelledAt ? (
                        'Прекращён'
                      ) : o.end ? (
                        <>
                          {o.start && <small>С {billingDate(o.start)}</small>}До{' '}
                          {billingDate(o.end)}
                        </>
                      ) : (
                        'Не открыт'
                      )}
                    </td>
                    <td>
                      {o.checkoutAvailable && billing.mode === 'robokassa' ? (
                        <a
                          className="billing-text-button"
                          href={'/api/billing/orders/' + o.id + '/pay'}
                        >
                          Продолжить оплату
                        </a>
                      ) : o.status === 'PENDING' && billing.mode === 'stub' && o.simulated ? (
                        <button className="billing-text-button" onClick={() => setOrder(o.id)}>
                          Открыть
                        </button>
                      ) : o.status === 'SUCCEEDED' ? (
                        <button
                          className="billing-text-button"
                          onClick={() => {
                            setRefundOrder(o.id);
                            setDialog('refund');
                          }}
                        >
                          Обратиться по возврату
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {billing.refunds.map((r) => (
          <div className="billing-refund" key={r.id}>
            <strong>Возврат · {rubles(r.amount)}</strong>
            <span>
              {
                {
                  REQUESTED: 'Обращение рассматривается',
                  PROCESSING: 'Возврат обрабатывается платёжной системой',
                  UNKNOWN: 'Поддержка сверяет результат с платёжной системой',
                  SUCCEEDED: billing.orders.find((o) => o.id === r.orderId)?.simulated
                    ? 'Тестовый возврат подтверждён'
                    : 'Возврат выполнен',
                  FAILED: 'Требует повторной обработки',
                  REJECTED: 'Решение принято — свяжитесь с поддержкой',
                }[r.status]
              }
            </span>
            <small>
              Обращение от {billingDate(r.requestedAt)} · срок до {billingDate(r.dueAt)}
            </small>
          </div>
        ))}
      </section>
      <section className="billing-notices panel">
        {billing.grants.length > 0 && (
          <>
            <h2>Доступ от команды LangPlot</h2>
            {billing.grants.map((g) => (
              <article key={g.id}>
                <strong>{g.days} суток бесплатно</strong>
                <p>
                  {g.revokedAt
                    ? 'Доступ прекращён'
                    : `${billingDate(g.startAt)} — ${billingDate(g.endAt)}`}
                  . Оплаты и списания по этой выдаче нет.
                </p>
              </article>
            ))}
          </>
        )}
        <h2>Подтверждения</h2>
        {billing.notices.length ? (
          billing.notices.map((n) => (
            <article key={n.id}>
              <small>{billingDate(n.createdAt)}</small>
              <p>{n.text}</p>
            </article>
          ))
        ) : (
          <p>Здесь сохранятся подтверждения ваших действий с подпиской.</p>
        )}
      </section>
      <footer className="billing-legal">
        <a href="/legal#terms" target="_blank" rel="noreferrer">
          Оферта, продление и возврат
        </a>
        <span>Все даты — по Москве (UTC+3)</span>
      </footer>
      {dialog === 'card' && billing.mode === 'stub' && (
        <PaymentDialog error={error} title="Добавить способ оплаты" onClose={() => setDialog(null)}>
          <p>
            Настоящая карта будет добавляться на защищённой странице Robokassa. Сейчас доступна
            только демо-карта: никакие номер карты, срок и CVV не нужны.
          </p>
          <label className="billing-consent">
            <input
              type="checkbox"
              checked={cardAccepted}
              onChange={(e) => setCardAccepted(e.target.checked)}
            />
            <span>
              Добавить тестовый идентификатор способа оплаты. Это не разрешает регулярные списания.
            </span>
          </label>
          <button
            className="button primary"
            disabled={busy || !cardAccepted}
            onClick={() =>
              void act(
                'card',
                { requestId: crypto.randomUUID(), accepted: true, legalVersion: LEGAL_VERSION },
                'Демо-карта добавлена. Автопродление не включено.',
              )
            }
          >
            Добавить демо-карту
          </button>
        </PaymentDialog>
      )}
      {dialog === 'revoke' && (
        <PaymentDialog error={error} title="Запретить списания?" onClose={() => setDialog(null)}>
          <p>
            Сохранённый способ оплаты больше не будет использоваться, включая повторные попытки.
            Автопродление отключится, оплаченный доступ сохранится.
          </p>
          <button
            className="button primary"
            disabled={busy}
            onClick={() =>
              void act(
                'card/revoke',
                { requestId: crypto.randomUUID() },
                'Использование способа оплаты запрещено. Подтверждение сохранено.',
              )
            }
          >
            Запретить списания
          </button>
        </PaymentDialog>
      )}
      {dialog === 'terminate' && (
        <PaymentDialog
          error={error}
          title="Прекратить подписку сейчас?"
          onClose={() => setDialog(null)}
        >
          <p>
            {trialUntil
              ? 'Оплаченный период отменится. Пробный доступ останется до ' +
                billingDate(trialUntil) +
                '.'
              : 'Доступ к курсам закроется сразу. Прогресс останется в аккаунте.'}
            {billing.hosted?.consentAt && billing.hosted.status !== 'STOPPED'
              ? ' Команда остановки списаний автоматически отправится в Robokassa. Её подтверждение появится в разделе подписки.'
              : ' Дальнейшее продление прекратится.'}
          </p>
          <div className="billing-refund-preview">
            <span>Предварительный возврат</span>
            <strong>{rubles(estimated)}</strong>
            <small>
              Пропорционально оставшемуся времени, без дополнительных удержаний. Точная сумма
              рассчитывается в момент подтверждения.{' '}
              {current?.simulated
                ? 'Возврат тестовый.'
                : 'Возврат — не позднее 10 календарных дней.'}
            </small>
          </div>
          <button
            className="button primary"
            disabled={busy}
            onClick={() =>
              void act(
                'terminate',
                { requestId: crypto.randomUUID() },
                'Подписка прекращена. Расчёт возврата и подтверждение сохранены.',
              )
            }
          >
            Прекратить подписку сейчас
          </button>
          <button className="billing-text-button" onClick={() => setDialog(null)}>
            Сохранить доступ
          </button>
        </PaymentDialog>
      )}
      {dialog === 'refund' && (
        <PaymentDialog error={error} title="Обращение о возврате" onClose={() => setDialog(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act(
                'refunds',
                { requestId: crypto.randomUUID(), orderId: refundOrder, reason, comment },
                'Обращение принято. Его статус доступен в истории.',
              );
            }}
          >
            <label className="billing-field">
              Причина
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="service_issue">Доступ не предоставлен или есть недостаток</option>
                <option value="duplicate">Повторная оплата</option>
                <option value="unauthorized">Не разрешал списание</option>
              </select>
            </label>
            <label className="billing-field">
              Что произошло
              <textarea
                required
                minLength={5}
                maxLength={1500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </label>
            <p>
              Чек не обязателен. Не указывайте полный номер карты или CVV. Срок возврата — не
              позднее 10 календарных дней, если законом не установлен более короткий срок.
            </p>
            <button className="button primary" disabled={busy}>
              Отправить обращение
            </button>
          </form>
        </PaymentDialog>
      )}
      {order && billing.mode === 'stub' && (
        <PaymentDialog
          error={error}
          title="Подтверждение тестового заказа"
          onClose={() => setOrder(null)}
        >
          <p>
            Сумма тестового заказа <strong>{rubles(pending?.amount ?? billing.plan.amount)}</strong>{' '}
            за 30 суток.
          </p>
          <p>
            {pending?.autoRenew
              ? 'С автопродлением каждые 30 суток. Если подтвердить сейчас, следующая тестовая оплата — ' +
                billingDate(periodEnd) +
                '.'
              : 'Один период. Следующего списания не будет.'}
          </p>
          <p>
            Реальные деньги не списываются, чек НПД и письмо не отправляются. Доступ откроется
            только после серверного подтверждения.
          </p>
          <div className="billing-dialog-actions">
            <button
              className="button primary"
              disabled={busy}
              onClick={() => void simulate('success')}
            >
              Подтвердить тестовую оплату
            </button>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => void simulate('failure')}
            >
              Проверить отказ оплаты
            </button>
            <button
              className="billing-text-button"
              disabled={busy}
              onClick={() => void simulate('cancel')}
            >
              Отменить заказ
            </button>
          </div>
        </PaymentDialog>
      )}
    </div>
  );
}

function PaymentDialog({
  error,
  children,
  ...props
}: React.ComponentProps<typeof Dialog> & { error: string }) {
  return (
    <Dialog {...props}>
      {children}
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
