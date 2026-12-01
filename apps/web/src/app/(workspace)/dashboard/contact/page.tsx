'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  PROJECT_EMAIL,
  LEGAL_VERSION,
  legalLinks,
  SupportDetail,
  SupportList,
  supportCategoryNames,
  supportStatusNames,
} from '@langplot/shared';
import { useProfile } from '@/components/workspace';
import { api, body, errorText } from '@/lib/api';

export default function ContactPage() {
  const { user } = useProfile(),
    router = useRouter();
  const [list, setList] = useState<ReturnType<typeof SupportList.parse>>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const submission = useRef<{ payload: string; id: string } | null>(null);
  const [page, setPage] = useState(1);
  useEffect(() => {
    const c = new AbortController();
    api('/support?page=' + page, SupportList, { signal: c.signal })
      .then(setList)
      .catch((e) => {
        if (!c.signal.aborted) setError(errorText(e));
      });
    return () => c.abort();
  }, [page]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const input = {
      email: String(data.get('email')),
      category: String(data.get('category')),
      subject: String(data.get('subject')),
      text: String(data.get('text')),
      consent: data.get('consent') === 'on',
      legalVersion: LEGAL_VERSION,
    };
    const payload = JSON.stringify(input);
    if (submission.current?.payload !== payload)
      submission.current = { payload, id: crypto.randomUUID() };
    setBusy(true);
    setError('');
    try {
      const result = await api('/support', SupportDetail, {
        method: 'POST',
        body: body({ ...input, requestId: submission.current.id }),
      });
      router.push('/dashboard/contact/' + result.ticket.id);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  return (
    <div className="support-page">
      <header>
        <p className="eyebrow">МЫ НА СВЯЗИ</p>
        <h1>Связаться с нами</h1>
        <p>
          Задайте вопрос, сообщите о проблеме или поделитесь впечатлениями. Ответ команды появится в
          переписке с обращением.
        </p>
        <p>
          Почта проекта: <a href={'mailto:' + PROJECT_EMAIL}>{PROJECT_EMAIL}</a>
        </p>
      </header>
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      <form className="panel support-form" onSubmit={submit}>
        <h2>Новое обращение</h2>
        <label className="field">
          Ваша почта для ответа
          <input
            type="email"
            name="email"
            autoComplete="email"
            defaultValue={user.email ?? ''}
            maxLength={254}
            required
          />
        </label>
        <label className="field">
          Причина обращения
          <select name="category" required>
            {Object.entries(supportCategoryNames).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Тема
          <input
            name="subject"
            minLength={3}
            maxLength={160}
            required
            placeholder="Кратко опишите вопрос"
          />
        </label>
        <label className="field">
          Ваше сообщение
          <textarea
            name="text"
            rows={8}
            minLength={10}
            maxLength={10000}
            required
            placeholder="Расскажите, что произошло или что вы хотели бы улучшить"
          />
        </label>
        <p>
          Для технической проблемы укажите урок, устройство и действия перед ошибкой. Пароли и
          данные карты не присылайте.
        </p>
        <div className="legal-choices">
          <label>
            <input name="consent" type="checkbox" required />
            <span>
              Даю{' '}
              <a href={legalLinks.supportData} target="_blank" rel="noopener noreferrer">
                отдельное согласие на обработку данных обращения
              </a>
              .{' '}
              <a href={legalLinks.privacy} target="_blank" rel="noopener noreferrer">
                Политика обработки данных
              </a>
              .
            </span>
          </label>
        </div>
        <button className="button primary" disabled={busy}>
          {busy ? 'Отправляем…' : 'Отправить обращение'}
        </button>
      </form>
      <section className="panel">
        <h2>Мои обращения</h2>
        {!list ? (
          <p>Загрузка…</p>
        ) : !list.tickets.length ? (
          <p>Здесь появятся отправленные обращения и ответы команды.</p>
        ) : (
          list.tickets.map((t) => (
            <article className="support-card" key={t.id}>
              <Link href={'/dashboard/contact/' + t.id}>{t.subject}</Link>
              <p>
                {supportCategoryNames[t.category]} · {supportStatusNames[t.status]} ·{' '}
                {new Date(t.updatedAt).toLocaleString('ru-RU')}
              </p>
            </article>
          ))
        )}
        {list && list.total > list.pageSize && (
          <div className="support-toolbar">
            <button
              className="button secondary"
              disabled={list.page <= 1}
              onClick={() => setPage(list.page - 1)}
            >
              Предыдущая страница
            </button>
            <span>
              Страница {list.page} из {Math.ceil(list.total / list.pageSize)}
            </span>
            <button
              className="button secondary"
              disabled={list.page * list.pageSize >= list.total}
              onClick={() => setPage(list.page + 1)}
            >
              Следующая страница
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
