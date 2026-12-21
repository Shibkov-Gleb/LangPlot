'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AcquisitionReport, languageNames } from '@langplot/shared';
import { ReportHeader, ReportFilters, ExportButton } from '@/components/report-ui';
import { useStudyResource } from '@/lib/use-study-resource';
import './acquisition.css';

const screens: Record<string, string> = {
  phone: 'Телефон',
  tablet: 'Планшет',
  desktop: 'Компьютер',
};
const entries: Record<string, string> = {
  home: 'Главная',
  demo: 'Демосцена',
  guest: 'Пробный урок',
  auth: 'Вход',
  other: 'Другая',
};
const pct = (value: number, total: number) =>
  total ? ((100 * value) / total).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + '%' : '—';
const attributes = [
  ['campaign', 'Кампания', 'utm_campaign'],
  ['creative', 'Объявление', 'utm_content'],
  ['medium', 'Канал', 'utm_medium'],
] as const;
function Filters({ data }: { data?: AcquisitionReport }) {
  const search = useSearchParams();
  return (
    <ReportFilters sources={data?.sources}>
      {attributes.map(([name, label, placeholder]) => {
        const list =
          name === 'campaign' ? data?.campaigns : name === 'creative' ? data?.creatives : undefined;
        return (
          <label className="field" key={name}>
            {label}
            <input
              name={name}
              defaultValue={search.get(name) ?? ''}
              placeholder={placeholder}
              maxLength={96}
              list={list ? name + '-values' : undefined}
            />
            {list && (
              <datalist id={name + '-values'}>
                {list.map((tag) => (
                  <option key={tag} value={tag} />
                ))}
              </datalist>
            )}
          </label>
        );
      })}
      {(
        [
          ['language', 'Первый язык', languageNames],
          ['device', 'Экран', screens],
          ['entry', 'Точка входа', entries],
        ] as const
      ).map(([name, label, options]) => (
        <label className="field" key={name}>
          {label}
          <select name={name} defaultValue={search.get(name) ?? ''}>
            <option value="">Все</option>
            {Object.entries(options).map(([value, title]) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </select>
        </label>
      ))}
      <Link href="/admin/acquisition" className="reset-filters">
        Сбросить
      </Link>
    </ReportFilters>
  );
}
function Funnel({ data }: { data: AcquisitionReport }) {
  const count = (key: string) => data.rows.find((r) => r.step === key)?.count ?? 0;
  const visits = count('visits'),
    signed = count('accounts');
  return (
    <>
      <div className="report-highlights">
        <article>
          <h2>Все новые аккаунты</h2>
          <strong>{data.accounts}</strong>
          <p>
            По дате регистрации с {data.from} по {data.to} по Москве. Включает учеников без согласия
            на аналитику. Фильтры трафика к этой карточке не применяются.
          </p>
        </article>
        <article>
          <h2>Регистрации среди посетителей</h2>
          <strong>{pct(signed, visits)}</strong>
          <p>
            {visits
              ? signed + ' из ' + visits + ' посетителей в выборке.'
              : 'В выборке пока нет посещений.'}{' '}
            Учитывается согласие на аналитику LangPlot и дата первого визита.
          </p>
        </article>
      </div>
      <section className="crm-directory">
        <header>
          <h2>От первого визита до оплаты</h2>
        </header>
        <p className="report-note">
          Доли считаются от всех посетителей в выборке. Повторные действия одного браузера
          учитываются один раз. При прямом переходе в сцену выбор языка пропускается.
          Начало урока фиксирует первый принятый ответ или выбор в первом уроке любого курса.
          Учитываются действия с первого визита до текущего момента.
        </p>
        {visits ? (
          <ol className="traffic-steps">
            {data.rows
              .filter((r) => r.step !== 'errors')
              .map((row) => (
                <li key={row.step}>
                  <span>{row.label}</span>
                  <meter min={0} max={visits} value={row.count} aria-label={row.label} />
                  <b>
                    {row.count} из {visits}
                  </b>
                  <span>{pct(row.count, visits)}</span>
                </li>
              ))}
          </ol>
        ) : (
          <p className="report-note">
            {data.firstTracked
              ? 'Первый учтённый визит в новом отчёте — ' +
                new Date(data.firstTracked).toLocaleDateString('ru-RU', {
                  timeZone: 'Europe/Moscow',
                }) +
                '. Измените период или фильтры.'
              : 'Новые этапы начнут заполняться после первых визитов с согласием. Старые визиты в этом отчёте не учитываются.'}
          </p>
        )}
        <details className="traffic-issues" open={count('errors') > 0}>
          <summary>Столкнулись с ошибкой регистрации · {count('errors')}</summary>
          {data.errors.length ? (
            <ul>
              {data.errors.map((e) => (
                <li key={e.label}>
                  {e.label} · {e.count}
                </li>
              ))}
            </ul>
          ) : (
            <p>Ошибок в выборке нет.</p>
          )}
          <p>
            Один посетитель может столкнуться с несколькими видами ошибок, затем успешно создать
            аккаунт.
          </p>
        </details>
      </section>
    </>
  );
}
export default function AcquisitionPage() {
  const query = useSearchParams().toString();
  const { data, error, reload } = useStudyResource(
    '/admin/reports/acquisition?' + query,
    AcquisitionReport,
  );
  return (
    <div className="crm traffic">
      <ReportHeader active="acquisition" />
      <Filters data={data} />
      {error ? (
        <p role="alert">
          {error} <button onClick={reload}>Повторить</button>
        </p>
      ) : !data ? (
        <p role="status">Собираем отчёт…</p>
      ) : (
        <>
          <Funnel data={data} />
          <section className="crm-directory">
            <header>
              <h2>Источники и объявления</h2>
              <ExportButton type="acquisition" label="CSV по источникам" query={query} />
            </header>
            <p className="report-note">
              Источник и рекламные метки берём с первой учтённой страницы. Категорию экрана
              определяем по его ширине. В CSV доступны все этапы для каждой строки.
            </p>
            {data.groups.length ? (
              <div
                className="crm-table-scroll"
                tabIndex={0}
                role="region"
                aria-label="Источники и объявления"
              >
                <table className="report-table">
                  <thead>
                    <tr>
                      {[
                        'Источник и канал',
                        'Кампания и объявление',
                        'Экран и вход',
                        'Язык',
                        'Визиты',
                        'Ответили',
                        'Завершили демо',
                        'Отправили форму',
                        'Создали аккаунт',
                        'Начали урок',
                        'Завершили урок',
                        'Оплатили',
                      ].map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.groups.map((g, i) => (
                      <tr key={i}>
                        <th>
                          {g.source}
                          <small>{g.medium || '—'}</small>
                        </th>
                        <th>
                          {g.campaign || '—'}
                          <small>{g.creative || '—'}</small>
                        </th>
                        <th>
                          {screens[g.device] || '—'}
                          <small>{entries[g.entry] || '—'}</small>
                        </th>
                        <td>{g.language.toUpperCase() || '—'}</td>
                        {[
                          g.visits,
                          g.answers,
                          g.finishes,
                          g.attempts,
                          g.accounts,
                          g.starts,
                          g.lessons,
                          g.paid,
                        ].map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="report-note">Нет строк для выбранных фильтров.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
