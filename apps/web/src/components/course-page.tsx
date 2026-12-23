'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { courseCover } from '@/lib/course-presentation';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  List,
  LockKeyhole,
  RotateCcw,
} from 'lucide-react';
import {
  CourseResponse,
  PlayResponse,
  demoLevels,
  languageNames,
  type CourseLesson,
} from '@langplot/shared';
import { api, errorText } from '@/lib/api';
import { useStudyResource } from '@/lib/use-study-resource';
import { theoryPath } from '@/lib/course-paths';
import { StudyTopicList } from './study-topics';
import { StoryTabs } from './story-tabs';
import { StoryJournal } from './story-journal';
import { openGuest } from '@/lib/open-guest';
import { Dialog } from './dialog';
import { TheoryPage } from './theory-page';
import { DemoRecap } from './story-sample';

export function CoursePage({ language, level }: { language: string; level: string }) {
  const {
    data: course,
    error,
    reload,
  } = useStudyResource(
    '/courses/' + encodeURIComponent(language) + '/' + encodeURIComponent(level),
    CourseResponse,
  );
  const guest = course?.access === 'guest';
  const base = guest ? '/guest/' : '/play/';
  const [topic, setTopic] = useState('');
  async function guestTopic(slug: string) {
    try {
      await openGuest();
      setTopic(slug);
    } catch (e) {
      setReplayError(errorText(e));
    }
  }
  const router = useRouter();
  const [tab, setTab] = useState('lessons');
  useEffect(() => {
    setTab(
      new URLSearchParams(window.location.search).get('tab') === 'story' ? 'story' : 'lessons',
    );
  }, []);
  function changeTab(next: string) {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === 'story') url.searchParams.set('tab', 'story');
    else url.searchParams.delete('tab');
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  }
  const [replaying, setReplaying] = useState<string | null>(null);
  const [replayError, setReplayError] = useState('');
  const lock = useRef(false);
  async function replay(lesson: CourseLesson) {
    if (!lesson.slug || !lesson.replayFrom || lock.current) return;
    lock.current = true;
    setReplaying(lesson.slug);
    setReplayError('');
    try {
      await api('/plays/' + encodeURIComponent(lesson.replayFrom) + '/replay', PlayResponse, {
        method: 'POST',
        body: '{}',
      });
      router.push(base + lesson.slug);
    } catch (e) {
      setReplayError(errorText(e));
      reload();
    } finally {
      lock.current = false;
      setReplaying(null);
    }
  }
  function actions(l: CourseLesson) {
    return l.slug ? (
      <div className="lesson-actions">
        {l.gate ? (
          <Link
            prefetch={false}
            className="lesson-theory"
            href={
              l.gate === 'subscribe'
                ? '/dashboard/subscription'
                : '/login?mode=register&guest=complete&next=/courses/' +
                  language +
                  '/' +
                  level.toLowerCase()
            }
          >
            <LockKeyhole size={15} />
            {l.lockReason}
          </Link>
        ) : l.locked ? (
          <span className="lesson-locked">
            <LockKeyhole size={15} /> {l.lockReason ?? 'После предыдущего урока'}
          </span>
        ) : l.replayFrom ? (
          <button
            className="button primary"
            onClick={() => void replay(l)}
            disabled={replaying !== null}
          >
            <RotateCcw size={15} />
            {replaying === l.slug ? 'Открываем…' : 'Пройти ещё раз'}
          </button>
        ) : (
          <Link className="button primary" href={base + l.slug}>
            {l.status === 'active' ? 'Продолжить' : 'Начать урок'} <ArrowRight size={15} />
          </Link>
        )}
        {l.gate ? null : l.theoryOpen && guest ? (
          <button className="lesson-theory" onClick={() => void guestTopic(l.slug!)}>
            <BookOpen size={15} />
            Теория урока
          </button>
        ) : l.theoryOpen ? (
          <Link className="lesson-theory" href={theoryPath(l.slug)}>
            <BookOpen size={15} /> Теория урока
          </Link>
        ) : (
          <span className="lesson-locked">
            <BookOpen size={13} /> Теория откроется вместе с уроком
          </span>
        )}
      </div>
    ) : null;
  }
  const sections = new Map<string, CourseLesson[]>();
  course?.lessons.forEach((lesson) => {
    const title = lesson.section ?? 'Уроки';
    if (!sections.has(title)) sections.set(title, []);
    sections.get(title)!.push(lesson);
  });
  const available = course?.lessons.filter((l) => l.slug && !l.locked).length ?? 0;
  const finished = course?.lessons.filter((l) => l.completed).length ?? 0;
  return (
    <div className="study-page">
      {topic && (
        <Dialog title="Теория урока" className="lr-theory-dialog" onClose={() => setTopic('')}>
          <TheoryPage slug={topic} onBack={() => setTopic('')} />
        </Dialog>
      )}
      <Link className="study-back" href={guest ? '/courses?language=' + language : '/dashboard'}>
        <ArrowLeft size={16} /> {guest ? 'К выбору уровня' : 'Мои курсы'}
      </Link>
      {error ? (
        <div className="study-state">
          <p role="alert">{error}</p>
          <button className="button secondary" onClick={reload}>
            Повторить
          </button>
        </div>
      ) : !course ? (
        <p role="status">Открываем курс…</p>
      ) : (
        <>
          <header
            style={
              course.lessons.length
                ? { backgroundImage: `url("${courseCover(course.language, course.level)}")` }
                : undefined
            }
            className={
              'course-cover ' +
              (['en', 'de', 'es'].includes(course.language) &&
              ['A1', 'A2', 'B1'].includes(course.level) &&
              course.lessons.length
                ? 'course-cover-' + course.language + '-' + course.level.toLowerCase()
                : 'course-planned')
            }
          >
            <div className="course-cover-copy">
              <span className="study-kicker">
                {languageNames[course.language]} · {course.level}
              </span>
              <h1>{course.title}</h1>
              {course.lessons.length > 0 && (
                <div className="course-counts">
                  <span>
                    <List size={15} /> Уроков в курсе <b>{course.lessons.length}</b>
                  </span>
                  <span>
                    Доступно <b>{available}</b>
                  </span>
                  <span>
                    <Check size={15} /> Пройдено <b>{finished}</b>
                  </span>
                </div>
              )}
            </div>
          </header>
          {!guest && demoLevels[course.language] === course.level && (
            <DemoRecap language={course.language} />
          )}
          {course.preview && (
            <p className="course-preview" role="status">
              {course.preview}
            </p>
          )}
          {course.access === 'full' && course.archiveAvailable && (
            <p className="course-archive-link">
              <Link href={coursePathForArchive(course.language, course.level)}>
                Архив прежних редакций курса
              </Link>
            </p>
          )}
          {course.lessons.length > 0 && (
            <StoryTabs
              label="Разделы курса"
              items={[
                { id: 'lessons', label: 'Уроки' },
                { id: 'story', label: 'Сюжет' },
              ]}
              value={tab}
              onChange={changeTab}
            />
          )}
          {tab === 'story' && course.lessons.length > 0 ? (
            guest && !course.lessons.some((l) => l.completed || l.status === 'active') ? (
              <p className="study-state">
                Откройте первый урок. Здесь появятся персонажи, события и ваши решения.
              </p>
            ) : (
              <StoryJournal
                endpoint={'/courses/' + course.language + '/' + course.level + '/story'}
                language={course.language}
              />
            )
          ) : course.lessons.length === 0 ? (
            <div className="study-state">
              <BookOpen size={30} />
              <h2>В разработке</h2>
              <p>
                Здесь появятся главы курса «{languageNames[course.language]} · {course.level}».
              </p>
            </div>
          ) : (
            <>
              <div className="study-section-title">
                <h2>Уроки курса</h2>
                {guest ? (
                  <Link href="/courses">Все курсы</Link>
                ) : (
                  <Link href="/dashboard/materials">
                    <BookOpen size={16} /> Мои материалы
                  </Link>
                )}
              </div>
              {guest && (
                <p className="library-terms">
                  Начиная урок, вы принимаете{' '}
                  <Link target="_blank" href="/legal#terms">
                    условия сервиса
                  </Link>
                  .
                </p>
              )}
              {replayError && (
                <p className="error-box" role="alert">
                  {replayError}
                </p>
              )}
              {[...sections].map(([section, lessons], index) => (
                <details
                  className="course-section"
                  key={section}
                  open={index === 0 || lessons.some((l) => l.status === 'active')}
                >
                  <summary>
                    <span>{section}</span>
                    <small>
                      Уроки {lessons[0]?.number}–{lessons.at(-1)?.number}
                    </small>
                    <ChevronDown size={18} />
                  </summary>
                  <ol className="course-lessons" start={lessons[0]?.number}>
                    {lessons.map((l) => (
                      <li
                        value={l.number}
                        key={l.number}
                        className={
                          !l.slug
                            ? 'planned-lesson'
                            : l.locked
                              ? 'locked-lesson'
                              : 'available-lesson'
                        }
                      >
                        <span className="lesson-num">{String(l.number).padStart(2, '0')}</span>
                        <div className="lesson-info">
                          <h3>
                            {l.routeLessons || l.variants?.length ? 'Два пути истории' : l.title}
                          </h3>
                          {!l.routeLessons && <StudyTopicList topics={l.topics} />}
                          {l.variants && (
                            <ul className="lesson-variants">
                              {l.variants.map((v) => (
                                <li key={v}>{v}</li>
                              ))}
                            </ul>
                          )}
                          <span className="lesson-status">
                            {l.status === 'planned' ? (
                              <>
                                <Clock3 size={13} /> Готовится
                              </>
                            ) : l.locked ? (
                              <>
                                <LockKeyhole size={13} />{' '}
                                {l.gate
                                  ? l.completed
                                    ? 'Пройден'
                                    : 'Закрыт'
                                  : l.completed
                                    ? 'Пройден · доступ по порядку'
                                    : 'Пока закрыт'}
                              </>
                            ) : l.status === 'finished' ? (
                              <>
                                <Check size={14} /> Пройден
                              </>
                            ) : l.status === 'active' ? (
                              l.completed ? (
                                'Повторное прохождение'
                              ) : (
                                'В процессе'
                              )
                            ) : (
                              'Можно начать'
                            )}
                          </span>
                        </div>
                        {l.routeLessons ? (
                          <div className="course-route-lessons">
                            {l.routeLessons.map((route) => (
                              <div
                                className={'course-route' + (route.locked ? ' locked-route' : '')}
                                key={route.slug}
                              >
                                <div>
                                  <span>
                                    {course.edition === 'first-day-2026'
                                      ? route.route === 'D'
                                        ? 'С Эмре · люди у депо'
                                        : 'С Леной · документы'
                                      : course.language !== 'en'
                                        ? route.route === 'D'
                                          ? 'Основной маршрут'
                                          : 'Альтернативный маршрут'
                                        : route.route === 'D'
                                          ? 'Депо с Оуэном'
                                          : 'Семьи с Нэлл'}
                                  </span>
                                  <h4>{route.title}</h4>
                                  <StudyTopicList topics={route.topics} />
                                  {route.status === 'finished' && <small>Пройден</small>}
                                </div>
                                {actions(route)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          actions(l)
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
const coursePathForArchive = (language: string, level: string) =>
  '/courses/' + language + '/' + level.toLowerCase() + '/archive';
