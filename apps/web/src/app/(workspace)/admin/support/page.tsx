'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  PROJECT_EMAIL,
  SupportList,
  SupportStatus,
  SupportCategory,
  supportStatusNames,
  supportCategoryNames,
} from '@langplot/shared';
import { ReportHeader } from '@/components/report-ui';
import { api, errorText } from '@/lib/api';
export default function SupportPage() {
  const [data, setData] = useState<ReturnType<typeof SupportList.parse>>(),
    [error, setError] = useState(''),
    [status, setStatus] = useState(''),
    [category, setCategory] = useState(''),
    [search, setSearch] = useState(''),
    [page, setPage] = useState(1),
    [reload, setReload] = useState(0);
  useEffect(() => {
    const c = new AbortController(),
      q = new URLSearchParams({ page: String(page), search });
    if (status) q.set('status', status);
    if (category) q.set('category', category);
    setError('');
    api('/admin/support?' + q, SupportList, { signal: c.signal })
      .then(setData)
      .catch((e) => {
        if (!c.signal.aborted) setError(errorText(e));
      });
    return () => c.abort();
  }, [status, category, search, page, reload]);
  return (
    <div className="crm-page">
      <ReportHeader active="support" />
      <section className="panel">
        <h2>Обращения пользователей</h2>
        <p>
          Почта проекта: <a href={'mailto:' + PROJECT_EMAIL}>{PROJECT_EMAIL}</a>. Здесь отображаются
          обращения, отправленные из личного кабинета.
        </p>
        {data && !data.emailConfigured && (
          <p>
            Почтовые уведомления пока не настроены. Все обращения и ответы сохраняются здесь и
            доступны пользователям в личном кабинете.
          </p>
        )}
        <div className="support-filters">
          <label className="field">
            Статус
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Все статусы</option>
              {SupportStatus.options.map((s) => (
                <option key={s} value={s}>
                  {supportStatusNames[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Причина
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Все причины</option>
              {SupportCategory.options.map((s) => (
                <option key={s} value={s}>
                  {supportCategoryNames[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Поиск
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              maxLength={200}
              placeholder="Тема, имя или почта"
            />
          </label>
          <button className="button secondary" onClick={() => setReload((v) => v + 1)}>
            Обновить
          </button>
        </div>
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
        {!data ? (
          <p>Загрузка…</p>
        ) : (
          <>
            <p>Найдено: {data.total}</p>
            {data.tickets.map((t) => (
              <article className="support-card" key={t.id}>
                <h3>
                  <Link href={'/admin/support/' + t.id}>{t.subject}</Link>
                </h3>
                <p>
                  {t.userName} · {t.email}
                </p>
                <p>
                  {supportCategoryNames[t.category]} · {supportStatusNames[t.status]} ·{' '}
                  {new Date(t.updatedAt).toLocaleString('ru-RU')}
                </p>
              </article>
            ))}
            {!data.total && <p>Обращений пока нет.</p>}
            <div className="support-toolbar">
              <button
                className="button secondary"
                disabled={data.page <= 1}
                onClick={() => setPage(data.page - 1)}
              >
                Предыдущая страница
              </button>
              <span>
                Страница {data.page} из {Math.max(1, Math.ceil(data.total / data.pageSize))}
              </span>
              <button
                className="button secondary"
                disabled={data.page * data.pageSize >= data.total}
                onClick={() => setPage(data.page + 1)}
              >
                Следующая страница
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
