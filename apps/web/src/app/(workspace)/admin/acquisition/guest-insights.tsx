'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { type AcquisitionReport, languageNames, CampaignTag } from '@langplot/shared';
import { Copy, Link2, ChevronRight } from 'lucide-react';

const label: Record<string, string> = {
  choose: 'Выбран язык',
  level: 'Выбран уровень',
  lesson: 'Урок открыт',
  action: 'Первое действие',
  response: 'Ответ на упражнение',
  phone: 'Переписка',
  complete: 'Урок завершён',
  form: 'Открыта регистрация',
  submit: 'Форма отправлена',
  error: 'Ошибка регистрации',
  open: 'Открыта демосцена',
  answer: 'Ответ в демосцене',
  finish: 'Демосцена пройдена',
};
const errors: Record<string, string> = {
  field: 'проверьте поля',
  terms: 'согласия',
  email_used: 'адрес занят',
  network: 'нет связи',
  limit: 'лимит запросов',
  server: 'сбой сервера',
};
const date = (v: string) =>
  new Date(v).toLocaleString('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Moscow',
  });
type Step = AcquisitionReport['guests'][number]['steps'][number];
function description(s: Step) {
  return [
    s.language && languageNames[s.language as keyof typeof languageNames],
    s.level,
    s.lesson && 'Урок ' + s.lesson,
    (s.attempt ?? 0) > 1 ? 'Повтор ' + (s.attempt! - 1) : '',
    label[s.step],
    s.reason && errors[s.reason],
  ]
    .filter(Boolean)
    .join(' · ');
}
export function GuestInsights({ data: d }: { data: AcquisitionReport }) {
  const search = useSearchParams();
  const page = Number(search.get('page') ?? 1);
  function url(n: number) {
    const q = new URLSearchParams(search);
    q.set('page', String(n));
    return '/admin/acquisition?' + q + '#guests';
  }
  return (
    <>
      <section className="crm-directory">
        <header>
          <h2>Занятия во всех курсах</h2>
        </header>
        <p className="report-note">
          Уникальные ученики и гости по дате действия, включая тех, кто отказался от аналитики.
          Учитываются первые три главы. Открытие означает создание прохождения. В этой таблице
          действуют только даты, язык и уровень.
        </p>
        <div className="crm-table-scroll" tabIndex={0} role="region" aria-label="Занятия по курсам">
          <table className="report-table">
            <thead>
              <tr>
                {['Курс', 'Открыли', 'Начали', 'Ответили', 'Завершили №1', '№2', '№3'].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.study.map((row) => (
                <tr key={row.language + row.level}>
                  <th>
                    {languageNames[row.language]} {row.level}
                    <small>{row.title}</small>
                  </th>
                  {[row.opened, row.started, row.answered, ...row.completed].map((n, i) => (
                    <td key={i}>{n}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section id="guests" className="crm-directory">
        <header>
          <h2>Гостевые прохождения · {d.totalGuests}</h2>
        </header>
        <p className="report-note">
          Одна строка соответствует браузеру с согласием на аналитику LangPlot. Время московское.{' '}
          {d.detailSince
            ? 'Первые подробные события записаны ' +
              date(d.detailSince) +
              '. Прошлые действия могли не сохраниться.'
            : 'После выбора языка или открытия урока здесь появится история гостя.'}
        </p>
        {!d.guests.length && <p className="report-note">Для этой выборки гостевых действий нет.</p>}
        {d.guests.map((g) => {
          const last = g.steps.at(-1)!;
          const activity =
            [...g.steps]
              .reverse()
              .find((s) => s.lesson || s.step === 'level' || s.step === 'choose') ?? last;
          const finished = new Set(
            g.steps
              .filter(
                (s) =>
                  s.step === 'complete' &&
                  s.language === activity.language &&
                  s.level === activity.level,
              )
              .map((s) => s.lesson),
          ).size;
          return (
            <details key={g.code} className="guest-history">
              <summary>
                <ChevronRight size={17} />
                <b>Гость {g.code}</b>
                <span>
                  {description(activity)}
                  {activity.lesson ? ' · ' + finished + ' из 3' : ''}
                  {last !== activity && !g.registeredAt && !g.signedInAt && (
                    <small>{label[last.step]}</small>
                  )}
                  <small>{date(g.registeredAt ?? g.signedInAt ?? last.at)}</small>
                </span>
                <strong>
                  {g.registeredAt
                    ? 'Зарегистрировался'
                    : g.signedInAt
                      ? 'Вошёл в аккаунт'
                      : 'Гость'}
                </strong>
              </summary>
              <ol>
                {[
                  [
                    g.firstAt,
                    'Первый визит · ' + (g.source === 'direct' ? 'Источник неизвестен' : g.source),
                  ],
                  ...g.steps.map((s) => [s.at, description(s)]),
                  ...(g.registeredAt
                    ? [[g.registeredAt, 'Создан аккаунт']]
                    : g.signedInAt
                      ? [[g.signedInAt, 'Вход в существующий аккаунт']]
                      : []),
                ].map(([at, text], i) => (
                  <li key={i}>
                    <time dateTime={at}>{date(at!)}</time>
                    {text}
                  </li>
                ))}
              </ol>
            </details>
          );
        })}
        <nav className="report-note" aria-label="Страницы гостей">
          {page > 1 && <Link href={url(page - 1)}>← Назад</Link>}{' '}
          {page * 20 < d.totalGuests && <Link href={url(page + 1)}>Следующие гости →</Link>}
        </nav>
      </section>
    </>
  );
}
function normalize(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_.~-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}
export function LinkBuilder() {
  const [campaign, setCampaign] = useState(''),
    [creative, setCreative] = useState(''),
    [message, setMessage] = useState('');
  const c = normalize(campaign),
    a = normalize(creative);
  const valid =
    CampaignTag.safeParse(c).success &&
    (!creative.trim() || CampaignTag.safeParse(a).success) &&
    !/@|\d{10}/.test(campaign + creative);
  const url = valid
    ? 'https://langplot.ru/?utm_source=vk&utm_medium=cpc&utm_campaign=' +
      encodeURIComponent(c) +
      (a ? '&utm_content=' + encodeURIComponent(a) : '')
    : '';
  return (
    <details className="crm-directory link-maker">
      <summary>
        <Link2 size={20} />
        Создать ссылку для рекламы в VK Ads
      </summary>
      <p>
        UTM — метки в ссылке, по которым видны кампания и объявление. Дайте им короткие названия без
        имён, телефонов и почты. Скопируйте ссылку в поле адреса сайта в VK Ads.
      </p>
      <div>
        <label className="field">
          Источник
          <select defaultValue="vk">
            <option value="vk">VK Ads</option>
          </select>
        </label>
        <label className="field">
          Кампания
          <input
            placeholder="Испанский зимой"
            value={campaign}
            onChange={(e) => {
              setCampaign(e.target.value);
              setMessage('');
            }}
            maxLength={96}
          />
        </label>
        <label className="field">
          Объявление (необязательно)
          <input
            placeholder="Обложка А1"
            value={creative}
            onChange={(e) => {
              setCreative(e.target.value);
              setMessage('');
            }}
            maxLength={96}
          />
        </label>
      </div>
      {valid ? (
        <>
          <p>
            Кампания «{c}»{a ? ' · Объявление «' + a + '»' : ''}
          </p>
          <input
            aria-label="Ссылка на LangPlot"
            value={url}
            readOnly
            onFocus={(e) => e.target.select()}
          />
          <button
            className="button secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setMessage('Ссылка скопирована');
              } catch {
                setMessage('Выделите ссылку и скопируйте вручную');
              }
            }}
          >
            <Copy size={17} /> Скопировать
          </button>{' '}
          <span role="status">{message}</span>
        </>
      ) : (
        campaign && <p>Проверьте названия. Используйте буквы и короткие числа.</p>
      )}
    </details>
  );
}
