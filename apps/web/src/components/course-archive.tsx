'use client';
import Link from 'next/link';
import { ArchiveCourseResponse, ArchivePlayResponse, languageNames } from '@langplot/shared';
import { ArrowLeft, BookOpen, History } from 'lucide-react';
import { useStudyResource } from '@/lib/use-study-resource';
import { coursePath, theoryPath } from '@/lib/course-paths';
import { StoryJournal } from './story-journal';
import { MaePhone } from '@/app/(workspace)/play/last-row/phone';
export function CourseArchive({ language, level }: { language: string; level: string }) {
  const { data, error, reload } = useStudyResource(
    '/courses/' + encodeURIComponent(language) + '/' + encodeURIComponent(level) + '/archive',
    ArchiveCourseResponse,
  );
  return (
    <article className="study-page">
      <Link className="study-back" href={coursePath(language, level)}>
        <ArrowLeft size={16} />
        Новая редакция курса
      </Link>
      <header className="theory-heading">
        <span className="study-kicker">Архив прежней редакции</span>
        <h1>{data?.title ?? 'История курса'}</h1>
        <p>
          Сохранённые прохождения, решения, переписки и материалы. Новую историю вы начинаете
          отдельно.
        </p>
      </header>
      {error ? (
        <p role="alert">
          {error} <button onClick={reload}>Повторить</button>
        </p>
      ) : !data ? (
        <p role="status">Открываем историю…</p>
      ) : !data.lessons.length ? (
        <p>Прежних прохождений этого курса у вас пока нет.</p>
      ) : (
        data.lessons.map((l) => (
          <section className="archive-lesson" key={l.slug}>
            <p className="study-kicker">{l.edition==='legacy'?'Исходная версия':'Предыдущая редакция'}</p>
            <h2>
              {l.number}. {l.title}
            </h2>
            <Link className="lesson-theory" href={theoryPath(l.slug)}>
              <BookOpen size={16} />
              Теория прежнего урока
            </Link>
            <ul>
              {l.runs.map((r) => (
                <li key={r.id}>
                  <Link href={'/archive/plays/' + r.id}>
                    <History size={16} />
                    Попытка {r.runNumber} · {r.finished ? 'Завершена' : 'Сохранённая сцена'}
                  </Link>
                  <time dateTime={r.updatedAt}>
                    {new Date(r.updatedAt).toLocaleDateString('ru-RU')}
                  </time>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </article>
  );
}
const noop = () => {};
export function ArchivePlay({ id }: { id: string }) {
  const { data, error, reload } = useStudyResource(
    '/plays/' + encodeURIComponent(id) + '/archive',
    ArchivePlayResponse,
  );
  if (!data)
    return (
      <article className="study-page">
        {error ? (
          <p role="alert">
            {error} <button onClick={reload}>Повторить</button>
          </p>
        ) : (
          <p role="status">Открываем сохранённое прохождение…</p>
        )}
      </article>
    );
  return (
    <article className="study-page">
      <Link className="study-back" href={coursePath(data.language, data.level) + '/archive'}>
        <ArrowLeft size={16} />
        Все прежние прохождения
      </Link>
      <header className="theory-heading">
        <span className="study-kicker">
          {languageNames[data.language]} {data.level} · Архив · Попытка {data.runNumber}
        </span>
        <h1>{data.lessonTitle}</h1>
        <p>Это сохранённая история прежней редакции. Она доступна для чтения.</p>
        <Link
          className="lesson-theory"
          href={theoryPath(data.slug) + '?playId=' + encodeURIComponent(data.id)}
        >
          <BookOpen size={16} />
          Лексика и грамматика этого прохождения
        </Link>
      </header>
      {data.decisions.length > 0 && (
        <section className="archive-lesson">
          <h2>Ваши решения</h2>
          <ul>
            {data.decisions.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </section>
      )}
      <StoryJournal endpoint={'/plays/' + data.id + '/story'} language={data.language} />
      {data.chatAvailable && (
        <section className="archive-phone">
          <h2>Сохранённая переписка</h2>
          <MaePhone
            playId={data.id}
            readOnly
            onReady={noop}
            contact={data.contact}
            language={data.language}
          />
        </section>
      )}
    </article>
  );
}
