'use client';
import { useEffect, useState } from 'react';
import { CampaignList, CampaignResponse, OkResponse } from '@langplot/shared';
import { ReportHeader } from '@/components/report-ui';
import { Dialog } from '@/components/dialog';
import { api, body, errorText } from '@/lib/api';

type Item = ReturnType<typeof CampaignResponse.parse>['campaign'];
const statusNames = {
  DRAFT: 'Черновик',
  SENDING: 'Отправляется',
  COMPLETED: 'Завершена',
  CANCELLED: 'Остановлена',
};
export default function CampaignsPage() {
  const [data, setData] = useState<ReturnType<typeof CampaignList.parse>>();
  const [subject, setSubject] = useState(''),
    [text, setText] = useState(''),
    [editing, setEditing] = useState<string>();
  const [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState<Item>();
  async function refresh() {
    setData(await api('/admin/campaigns', CampaignList));
  }
  useEffect(() => {
    let live = true;
    const load = () => {
      api('/admin/campaigns', CampaignList)
        .then((d) => {
          if (live) setData(d);
        })
        .catch((e) => {
          if (live) setError(errorText(e));
        });
    };
    load();
    const timer = setInterval(load, 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api('/admin/campaigns' + (editing ? '/' + editing : ''), CampaignResponse, {
        method: editing ? 'PUT' : 'POST',
        body: body({ subject, text }),
      });
      setSubject('');
      setText('');
      setEditing(undefined);
      setMessage('Черновик сохранён.');
      await refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    if (!confirm) return;
    setBusy(true);
    setError('');
    try {
      await api('/admin/campaigns/' + confirm.id + '/send', CampaignResponse, {
        method: 'POST',
        body: body({ confirm: 'SEND_TO_CONSENTED', updatedAt: confirm.updatedAt }),
      });
      setConfirm(undefined);
      setMessage('Рассылка поставлена в очередь.');
      await refresh();
    } catch (e) {
      setConfirm(undefined);
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function cancel(id: string) {
    setBusy(true);
    setError('');
    try {
      await api('/admin/campaigns/' + id + '/cancel', OkResponse, { method: 'POST', body: '{}' });
      await refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="crm marketing-admin">
      <ReportHeader active="campaigns" />
      <section className="panel">
        <h2>Рекламные письма LangPlot</h2>
        <p>
          Получателей с двумя действующими согласиями: <strong>{data?.eligible ?? '—'}</strong>.
          Согласие проверяется повторно перед каждой отправкой.
        </p>
        {data && <p role="status">{data.configurationMessage}</p>}
      </section>
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <form className="panel" onSubmit={save}>
        <h2>{editing ? 'Редактировать черновик' : 'Новое письмо'}</h2>
        <label className="field">
          Тема
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={180}
            required
          />
        </label>
        <label className="field">
          Текст письма
          <textarea
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={20000}
            required
          />
        </label>
        <p>Подпись отправителя и ссылка отписки добавляются автоматически.</p>
        <details>
          <summary>Предпросмотр письма</summary>
          <article className="mail-preview">
            <h3>{subject || 'Тема письма'}</h3>
            <p>{text || 'Текст письма'}</p>
            <hr />
            <small>
              Реклама LangPlot · Шибков Глеб Андреевич, ИНН 231519481302
              <br />
              Отписаться от рекламы LangPlot
            </small>
          </article>
        </details>
        <div className="campaign-actions">
          <button className="button primary" disabled={busy}>
            Сохранить черновик
          </button>
          {editing && (
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                setEditing(undefined);
                setSubject('');
                setText('');
              }}
            >
              Отменить редактирование
            </button>
          )}
        </div>
      </form>
      <section className="panel">
        <h2>Сохранённые рассылки</h2>
        {!data ? (
          <p>Загрузка…</p>
        ) : data.campaigns.length === 0 ? (
          <p>Здесь появятся ваши черновики и результаты отправок.</p>
        ) : (
          data.campaigns.map((c) => (
            <article className="campaign-card" key={c.id}>
              <h3>{c.subject}</h3>
              <p>
                {statusNames[c.status]} · {new Date(c.createdAt).toLocaleString('ru-RU')}
              </p>
              <details>
                <summary>Текст письма</summary>
                <p className="mail-preview">{c.text}</p>
              </details>
              {c.status !== 'DRAFT' && (
                <p>
                  Принято сервисом: {c.counts.accepted} · В очереди:{' '}
                  {c.counts.pending + c.counts.processing} · Пропущено: {c.counts.skipped} · Ошибки:{' '}
                  {c.counts.failed} · Результат неизвестен: {c.counts.unknown}
                </p>
              )}
              {!!c.counts.unknown && (
                <p>
                  Письма с неизвестным результатом автоматически не повторяются, чтобы не отправить
                  дубликаты. Проверьте их в Unisender Go.
                </p>
              )}
              <div className="campaign-actions">
                {c.status === 'DRAFT' && (
                  <>
                    <button
                      className="button secondary"
                      disabled={busy}
                      onClick={() => {
                        setEditing(c.id);
                        setSubject(c.subject);
                        setText(c.text);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Редактировать
                    </button>
                    <button
                      className="button primary"
                      disabled={busy || !data.configured || !data.eligible}
                      onClick={() => setConfirm(c)}
                    >
                      Отправить согласившимся
                    </button>
                  </>
                )}
                {c.status === 'SENDING' && (
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => void cancel(c.id)}
                  >
                    Остановить оставшиеся отправки
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </section>
      {confirm && (
        <Dialog title="Отправить рекламное письмо" onClose={() => !busy && setConfirm(undefined)}>
          <h3>{confirm.subject}</h3>
          <p>
            Письмо получат до {data?.eligible ?? 0} пользователей с двумя действующими согласиями.
            Отозванные согласия исключаются перед отправкой. Уже переданные почтовому сервису письма
            отозвать нельзя.
          </p>
          <div className="campaign-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setConfirm(undefined)}
            >
              Вернуться
            </button>
            <button className="button primary" disabled={busy} onClick={() => void send()}>
              Подтверждаю отправку
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
