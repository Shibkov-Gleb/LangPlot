'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AcquisitionReport, languageNames } from '@langplot/shared';
import { ReportHeader, ReportFilters, ExportButton } from '@/components/report-ui';
import { useStudyResource } from '@/lib/use-study-resource';
import { GuestInsights, LinkBuilder } from './guest-insights';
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
function Filters({ data }: { data?: AcquisitionReport }) {
  const search = useSearchParams();
  return (
    <ReportFilters sources={data?.sources}>
      {(
        [
          ['campaign', 'Кампания', Object.fromEntries((data?.campaigns ?? []).map((t) => [t, t]))],
          [
            'creative',
            'Объявление',
            Object.fromEntries((data?.creatives ?? []).map((t) => [t, t])),
          ],
          ['language', 'Первый язык', languageNames],
          ['level', 'Первый уровень', { A1: 'A1', A2: 'A2', B1: 'B1' }],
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
  const sum = (key: 'registered7' | 'mature' | 'paid30' | 'mature30') =>
    data.groups.reduce((n, g) => n + g[key], 0);
  const mature = sum('mature'),
    registered = sum('registered7');
  const params = useSearchParams();
  const filtered = Array.from(params.keys()).some((k) => !['from', 'to', 'page'].includes(k));
  return (
    <>
      <div className="report-highlights">
        <article className="primary-conversion">
          <h2>Конверсия в регистрацию за 7 дней</h2>
          <strong>{pct(registered, mature)}</strong>
          <p>
            {mature
              ? registered + ' из ' + mature + ' посетителей с полными семью днями.'
              : 'Пока нет данных за полные семь дней.'}{' '}
            {visits > mature ? 'Пока не прошли 7 дней у ' + (visits - mature) + ' чел.' : ''}
          </p>
          <p>
            Период задаёт дату первого визита по Москве. Учитываем создание аккаунта в первые 168
            часов, в том числе за пределами выбранных дат.
          </p>
        </article>
        <article>
          <h2>Все новые аккаунты</h2>
          <strong>{data.accounts}</strong>
          <p>
            По дате регистрации с {data.from} по {data.to} по Москве. Включает учеников без согласия
            на аналитику. Фильтры трафика к этой карточке не применяются.
          </p>
        </article>
        <article>
          <h2>Все регистрации среди посетителей</h2>
          <strong>{pct(signed, visits)}</strong>
          <p>
            {visits
              ? signed + ' из ' + visits + ' посетителей в выборке.'
              : 'В выборке пока нет посещений.'}{' '}
            Учитывается согласие на аналитику LangPlot и дата первого визита.
          </p>
        </article>
        <article>
          <h2>Первая оплата за 30 дней</h2>
          <strong>{pct(sum('paid30'), sum('mature30'))}</strong>
          <p>
            {sum('mature30')
              ? sum('paid30') + ' из ' + sum('mature30') + ' посетителей с полными 30 днями.'
              : 'Пока нет посетителей с полным окном наблюдения.'}
          </p>
        </article>
      </div>
      <section className="crm-directory">
        <header>
          <h2>От первого визита до оплаты</h2>
        </header>
        <p className="report-note">
          Доли считаются от всех посетителей в выборке. Повторные действия одного браузера
          учитываются один раз. При прямом переходе в сцену выбор языка пропускается. Начало урока
          фиксирует первый принятый ответ или выбор в первом уроке любого курса. Регистрация
          возможна на любом этапе. Клик по рекламе в VK и визит с согласием на аналитику LangPlot
          учитываются раздельно.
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
              ? (filtered
                  ? 'По выбранным фильтрам визитов нет. Сбросьте фильтры. '
                  : 'За этот период нет учтённых визитов. ') +
                'Первый учтённый визит — ' +
                new Date(data.firstTracked).toLocaleDateString('ru-RU', {
                  timeZone: 'Europe/Moscow',
                }) +
                '. Измените период или фильтры.'
              : 'Новые этапы начнут заполняться после первых визитов с согласием. События до согласия не учитываются.'}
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
      <LinkBuilder />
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
          <GuestInsights data={data} />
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
                        'Создали аккаунт за 7 дней',
                        'Открыли урок',
                        'Ответили в уроке',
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
                          {g.source === 'direct' ? 'Источник неизвестен' : g.source}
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
                        <td>
                          {g.language.toUpperCase() || '—'} {g.level}
                        </td>
                        {[
                          g.visits,
                          g.mature
                            ? g.registered7 +
                              ' из ' +
                              g.mature +
                              ' · ' +
                              pct(g.registered7, g.mature)
                            : '—',
                          g.lessonOpens,
                          g.responses,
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
