'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  PROJECT_EMAIL,
  SupportDetail,
  SupportStatus,
  supportCategoryNames,
  supportStatusNames,
} from '@langplot/shared';
import { api, body, errorText } from '@/lib/api';

const mailStatusNames = {
  PENDING: 'Уведомление ожидает отправки',
  PROCESSING: 'Уведомление отправляется',
  ACCEPTED: 'Уведомление принято почтовым сервисом',
  FAILED: 'Не удалось отправить уведомление',
  UNKNOWN: 'Результат отправки уведомления неизвестен',
};
export function SupportThread({ staff = false }: { staff?: boolean }) {
  const { id } = useParams<{ id: string }>(),
    path = (staff ? '/admin/support/' : '/support/') + encodeURIComponent(id);
  const [data, setData] = useState<SupportDetail>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [text, setText] = useState(''),
    [notice, setNotice] = useState('');
  const submission = useRef<{ text: string; id: string } | null>(null);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setError('');
        setData(await api(path, SupportDetail, { signal }));
      } catch (e) {
        if (!signal?.aborted) setError(errorText(e));
      }
    },
    [path],
  );
  useEffect(() => {
    setData(undefined);
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);
  async function reply(e: FormEvent) {
    e.preventDefault();
    if (submission.current?.text !== text) submission.current = { text, id: crypto.randomUUID() };
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setData(
        await api(path + '/messages', SupportDetail, {
          method: 'POST',
          body: body({ text, requestId: submission.current.id }),
        }),
      );
      setText('');
      submission.current = null;
      setNotice('Сообщение сохранено в переписке.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function status(status: string) {
    setBusy(true);
    setError('');
    try {
      setData(await api(path, SupportDetail, { method: 'PATCH', body: body({ status }) }));
      setNotice('Статус обновлён.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="support-page">
      <Link href={staff ? '/admin/support' : '/dashboard/contact'}>
        ← {staff ? 'К списку обращений' : 'Мои обращения'}
      </Link>
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {!data ? (
        <p>Загрузка обращения…</p>
      ) : (
        <>
          <header>
            <h1>{data.ticket.subject}</h1>
            <p>
              {supportCategoryNames[data.ticket.category]} ·{' '}
              {supportStatusNames[data.ticket.status]}
            </p>
            <p>
              Номер обращения: {data.ticket.id.slice(0, 8).toUpperCase()} ·{' '}
              {new Date(data.ticket.createdAt).toLocaleString('ru-RU')}
            </p>
            <p>
              Почта для ответа: <a href={'mailto:' + data.ticket.email}>{data.ticket.email}</a>
            </p>
            {staff && (
              <p>
                <Link href={'/admin/' + data.ticket.userId}>
                  Карточка пользователя: {data.ticket.userName}
                </Link>
              </p>
            )}
          </header>
          <div className="support-toolbar">
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => void load()}
            >
              Обновить переписку
            </button>
            {staff && (
              <label className="field">
                Статус
                <select
                  value={data.ticket.status}
                  disabled={busy}
                  onChange={(e) => void status(e.target.value)}
                >
                  {SupportStatus.options.map((s) => (
                    <option key={s} value={s}>
                      {supportStatusNames[s]}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <section aria-label="Переписка по обращению">
            {data.messages.map((m) => (
              <article
                key={m.id}
                className={
                  'panel support-message ' + (m.kind === 'STAFF' ? 'support-message-staff' : '')
                }
              >
                <header>
                  <strong>{m.author}</strong>
                  <time dateTime={m.createdAt}>
                    {new Date(m.createdAt).toLocaleString('ru-RU')}
                  </time>
                </header>
                <p className="support-text">{m.text}</p>
                {staff && m.mailStatus && <small>{mailStatusNames[m.mailStatus]}</small>}
              </article>
            ))}
          </section>
          <form className="panel support-form" onSubmit={reply}>
            <h2>{staff ? 'Ответить пользователю' : 'Дополнить обращение'}</h2>
            <label className="field">
              Сообщение
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                minLength={10}
                maxLength={10000}
                rows={6}
                required
              />
            </label>
            <p>
              {staff
                ? 'Ответ будет виден пользователю в личном кабинете. Уведомление на указанную почту отправляется при подключённом почтовом сервисе.'
                : 'Сообщение будет добавлено к этому обращению. Ответы команды доступны в этой переписке.'}
            </p>
            <button className="button primary" disabled={busy}>
              {busy ? 'Сохраняем…' : staff ? 'Опубликовать ответ' : 'Отправить сообщение'}
            </button>
          </form>
          <p>
            Написать напрямую: <a href={'mailto:' + PROJECT_EMAIL}>{PROJECT_EMAIL}</a>.
          </p>
        </>
      )}
    </div>
  );
}
