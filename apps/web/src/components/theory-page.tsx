'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Languages } from 'lucide-react';
import { TheoryResponse, languageNames } from '@langplot/shared';
import { coursePath } from '@/lib/course-paths';
import { useStudyResource } from '@/lib/use-study-resource';
import { GrammarArticle } from './grammar-article';
import { StudyTopicList } from './study-topics';
export function TheoryPage({ slug, onBack, playId }: { slug: string; onBack?: () => void; playId?:string }) {
  const [tab, setTab] = useState<'grammar' | 'vocabulary'>('grammar');
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const {
    data: lesson,
    error,
    errorCode,
    reload,
  } = useStudyResource('/lessons/' + encodeURIComponent(slug) + '/theory'+(playId?'?playId='+encodeURIComponent(playId):''), TheoryResponse);
  useEffect(() => {
    const sync = () => setTab(window.location.hash === '#vocabulary' ? 'vocabulary' : 'grammar');
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [slug]);
  function select(next: 'grammar' | 'vocabulary') {
    setTab(next);
    if (!onBack) window.history.replaceState(null, '', '#' + next);
  }
  return (
    <article className="study-page theory-page">
      {!onBack && (
        <Link
          className="study-back"
          href={lesson ? coursePath(lesson.language, lesson.level)+(lesson.archived?'/archive':'') : '/dashboard'}
        >
          <ArrowLeft size={16} /> {lesson ? 'К урокам курса' : 'Мои курсы'}
        </Link>
      )}
      {error ? (
        <div className="study-state">
          <BookOpen size={30} />
          <h1>Теория урока</h1>
          <p role="alert">{error}</p>
          {errorCode !== 'LESSON_LOCKED' && (
            <button className="button secondary" onClick={reload}>
              Повторить
            </button>
          )}
          {onBack ? (
            <button className="button secondary" onClick={onBack}>
              Вернуться к уроку
            </button>
          ) : (
            <Link href="/dashboard">
              К моим курсам <ArrowRight size={15} />
            </Link>
          )}
        </div>
      ) : !lesson ? (
        <p role="status">Открываем теорию…</p>
      ) : (
        <>
          <header className="theory-heading">
            <span className="study-kicker">
              {languageNames[lesson.language]} · {lesson.level} <span>/ {lesson.title}</span>
            </span>
            <h1>{lesson.lessonTitle}</h1>
            <p>
              Теория урока {lesson.number}{lesson.archived&&' · Прежняя редакция'}
              {!lesson.completed && ' · Можно изучить до начала занятия'}
            </p>
            <StudyTopicList topics={lesson.topics} />
          </header>
          <nav className="theory-nav" role="tablist" aria-label="Разделы теории">
            {(['grammar', 'vocabulary'] as const).map((name, i) => (
              <button
                key={name}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                id={'tab-' + name}
                role="tab"
                aria-selected={tab === name}
                aria-controls={name}
                tabIndex={tab === name ? 0 : -1}
                onClick={() => select(name)}
                onKeyDown={(e) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
                  e.preventDefault();
                  const index = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - i;
                  select(index === 0 ? 'grammar' : 'vocabulary');
                  tabs.current[index]?.focus();
                }}
              >
                {name === 'grammar' ? <BookOpen size={16} /> : <Languages size={16} />}
                {name === 'grammar' ? 'Грамматика' : 'Лексика'}
                <b>
                  {
                    name === 'grammar' ? new Set(lesson.notes.filter(n=>n.kind==='grammar').map(n=>n.title)).size : lesson.notes.filter(n=>n.kind==='word').length
                  }
                </b>
              </button>
            ))}
          </nav>
          <section
            hidden
            role="tabpanel"
            id={tab === 'grammar' ? 'vocabulary' : 'grammar'}
            aria-labelledby={'tab-' + (tab === 'grammar' ? 'vocabulary' : 'grammar')}
          />
          {([tab === 'grammar' ? 'grammar' : 'word'] as const).map((kind) => {
            const grammar = kind === 'grammar',
              notes = lesson.notes.filter((n) => n.kind === kind).filter((n,i,rows)=>!grammar||rows.findIndex(row=>row.title===n.title)===i);
            return (
              <section
                className={'theory-section' + (grammar ? ' theory-grammar' : '')}
                id={grammar ? 'grammar' : 'vocabulary'}
                role="tabpanel"
                aria-labelledby={'tab-' + (grammar ? 'grammar' : 'vocabulary')}
                tabIndex={0}
                key={kind}
              >
                <h2>{grammar ? 'Грамматика' : 'Лексика'}</h2>
                {grammar && notes.length ? (
                  <div className="theory-grammar-list">
                    {notes.map((n) => (
                      <GrammarArticle
                        key={n.key}
                        note={n}
                        language={lesson.language}
                        guide={lesson.grammarGuides.find((g) => g.key === n.key)}
                      />
                    ))}
                  </div>
                ) : notes.length ? (
                  <dl className="theory-entries">
                    {notes.map((n) => (
                      <div key={n.key} className="theory-entry">
                        <dt lang={grammar ? 'ru' : lesson.language}>{n.title}</dt>
                        <dd>{n.meaning}</dd>
                        {n.example && (
                          <dd className="theory-example" lang={lesson.language}>
                            {n.example}
                          </dd>
                        )}
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p>В этом уроке нет новых {grammar ? 'грамматических правил' : 'слов'}.</p>
                )}
              </section>
            );
          })}
          <div className="theory-footer">
            {onBack ? (
              <button className="button primary" onClick={onBack}>
                Вернуться к уроку <ArrowRight size={16} />
              </button>
            ) : lesson.locked ? (
              <p className="theory-access-note">
                Материалы пройденного урока сохранены. Чтобы вернуться к игре: {lesson.lockReason}
              </p>
            ) : (
              <Link className="button primary" href={'/play/' + encodeURIComponent(slug)}>
                {lesson.completed ? 'Вернуться в урок' : 'Перейти к уроку'} <ArrowRight size={16} />
              </Link>
            )}
            {!onBack && (
              <Link className="study-back" href="/dashboard/materials">
                <BookOpen size={16} /> Все материалы
              </Link>
            )}
          </div>
        </>
      )}
    </article>
  );
}
