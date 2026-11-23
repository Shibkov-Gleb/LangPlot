'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, BookOpen, Check, Flame, Layers3, Sprout, Target } from 'lucide-react';
import { LearnerProgressResponse, languageNames } from '@langplot/shared';
import { LanguageFlag } from '@/components/language-flag';
import { useStudyResource } from '@/lib/use-study-resource';
import { coursePath, theoryPath } from '@/lib/course-paths';
const pluralRules = new Intl.PluralRules('ru');
function countLabel(count: number, one: string, few: string, many: string) {
  const form = pluralRules.select(count);
  return form === 'one' ? one : form === 'few' ? few : many;
}

export default function ProgressPage() {
  const search = useSearchParams(),
    router = useRouter();
  const query = new URLSearchParams();
  for (const key of ['language', 'level']) if (search.get(key)) query.set(key, search.get(key)!);
  const { data, error, reload } = useStudyResource(
    '/progress/dashboard?' + query,
    LearnerProgressResponse,
  );
  const [allSkills, setAllSkills] = useState(false);
  const selected = data?.courses.find(
    (c) => c.language === data.selected?.language && c.level === data.selected.level,
  );
  const summary = data?.summary;
  const percent = summary?.total ? Math.floor((summary.completed / summary.total) * 100) : 0;
  const accuracy = summary?.answers ? Math.round((summary.correct / summary.answers) * 100) : null;
  const maximum = Math.max(1, ...(data?.activity.map((d) => d.actions) ?? []));
  return (
    <div className="learner-page">
      <header className="learner-heading">
        <div>
          <h1>Ваш прогресс</h1>
          <p>Пройденные истории, практика и темы, к которым стоит вернуться.</p>
        </div>
        {!!data?.courses.length && (
          <label className="learner-course-select">
            {selected && <LanguageFlag language={selected.language} />}
            <span className="sr-only">Курс для прогресса</span>
            <select
              aria-label="Курс для прогресса"
              value={selected ? selected.language + '/' + selected.level : ''}
              onChange={(e) => {
                const [language, level] = e.target.value.split('/');
                setAllSkills(false);
                router.replace(
                  '/dashboard/progress?' +
                    new URLSearchParams({ language: language!, level: level! }),
                  { scroll: false },
                );
              }}
            >
              {data.courses.map((c) => (
                <option key={c.language + c.level} value={c.language + '/' + c.level}>
                  {languageNames[c.language]} · {c.level}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      {error ? (
        <div className="study-state">
          <p role="alert">{error}</p>
          <button className="button secondary" onClick={reload}>
            Повторить
          </button>
        </div>
      ) : !data ? (
        <div className="learner-loading" role="status">
          Собираем ваш прогресс…
        </div>
      ) : !selected || !summary ? (
        <section className="learner-empty">
          <Sprout size={36} />
          <h2>Выберите свою первую историю</h2>
          <p>Здесь появятся результаты уроков и понятные рекомендации для повторения.</p>
          <Link className="button primary" href="/courses">
            Выбрать курс <ArrowRight size={17} />
          </Link>
        </section>
      ) : (
        <>
          <div className="learner-progress-grid">
            <section className="learner-course-progress">
              <span className="learner-kicker">
                {languageNames[selected.language]} · {selected.level}
              </span>
              <h2>{selected.title}</h2>
              <div className="learner-completion">
                <strong>{summary.completed}</strong>
                <span>из {summary.total} уроков завершено</span>
                <b>{percent}%</b>
              </div>
              <progress
                value={summary.completed}
                max={Math.max(1, summary.total)}
                aria-label="Пройденные уроки"
              />
              <p>
                {summary.completed === 0
                  ? 'Начните с первого урока. Прогресс засчитывается после его завершения.'
                  : summary.completed === summary.total
                    ? 'Вы завершили все доступные уроки курса. Материалы и повторения остаются с вами.'
                    : 'Каждый урок считается один раз. Повторные прохождения не сбрасывают результат.'}
              </p>
              <Link
                className="button primary"
                href={
                  selected.continueLesson
                    ? '/play/' + selected.continueLesson.slug
                    : coursePath(selected.language, selected.level)
                }
              >
                {selected.continueLesson
                  ? selected.continueLesson.started
                    ? 'Продолжить урок'
                    : 'К следующему уроку'
                  : 'Открыть курс'}{' '}
                <ArrowRight size={17} />
              </Link>
            </section>
            <section className="learner-inventory">
              <BookOpen size={23} />
              <h2>В вашей коллекции</h2>
              <div>
                <strong>{summary.words}</strong>
                <span>
                  {countLabel(
                    summary.words,
                    'слово или выражение',
                    'слова и выражения',
                    'слов и выражений',
                  )}
                </span>
              </div>
              <div>
                <strong>{summary.grammar}</strong>
                <span>
                  {countLabel(
                    summary.grammar,
                    'грамматическая тема',
                    'грамматические темы',
                    'грамматических тем',
                  )}
                </span>
              </div>
              <p>
                Из завершённых уроков, без повторного подсчёта одинаковых записей. Это объём
                материалов, а не оценка владения языком.
              </p>
              <Link
                href={
                  '/dashboard/materials?' +
                  new URLSearchParams({ language: selected.language, level: selected.level })
                }
              >
                Открыть материалы <ArrowRight size={15} />
              </Link>
            </section>
          </div>
          <div className="learner-analysis-grid">
            <section className="learner-panel">
              <div className="learner-section-title">
                <h2>Практика</h2>
                <Target size={20} />
              </div>
              {accuracy === null ? (
                <div className="learner-panel-empty">
                  <p>Здесь появятся результаты самостоятельных упражнений.</p>
                  <small>Примеры с готовой подсказкой не считаются проверкой знаний.</small>
                </div>
              ) : (
                <>
                  <div className="learner-accuracy">
                    <strong>{accuracy}%</strong>
                    <span>
                      {summary.correct} из {summary.answers}
                      <br />
                      первых ответов верны
                    </span>
                  </div>
                  <p>
                    Первый ответ на каждое задание учитывается один раз, даже если вы пройдёте урок
                    заново.
                  </p>
                </>
              )}
              <div className="learner-practice-meta">
                <span>
                  <Layers3 size={15} />
                  Повторных ответов: {summary.repeatedAnswers}
                </span>
                <span>Упражнений с опорой: {summary.guidedAnswers}</span>
              </div>
            </section>
            <section className="learner-panel">
              <div className="learner-section-title">
                <h2>Последние 7 дней</h2>
                <span className="learner-streak">
                  <Flame size={16} />
                  {summary.streak} дн. подряд
                </span>
              </div>
              <div className="learner-activity" aria-label="Учебная активность за неделю">
                {data.activity.map((day, index) => (
                  <div
                    key={day.date}
                    className={index === 6 ? 'today' : ''}
                    title={day.date + ': ' + day.actions + ' действий'}
                    tabIndex={0}
                    aria-label={day.date + ', учебных действий: ' + day.actions}
                  >
                    <span>{day.actions || '—'}</span>
                    <div>
                      <i
                        style={{
                          height: day.actions
                            ? Math.max(8, (day.actions / maximum) * 100) + '%'
                            : '3px',
                        }}
                      />
                    </div>
                    <small>
                      {new Intl.DateTimeFormat('ru-RU', {
                        weekday: 'short',
                        timeZone: 'Europe/Moscow',
                      }).format(new Date(day.date + 'T12:00:00+03:00'))}
                    </small>
                  </div>
                ))}
              </div>
              <p>
                Учитываются действия в уроках этого курса. Простое открытие страницы не считается
                занятием.
              </p>
            </section>
          </div>
          <section className="learner-panel learner-skills">
            <div className="learner-section-title">
              <div>
                <h2>Темы в практике</h2>
                <p>
                  Последние ответы помогают выбрать, что повторить. Маленькая выборка ещё не
                  означает, что тема освоена.
                </p>
              </div>
              <BookOpen size={21} />
            </div>
            {!data.skills.length ? (
              <p className="learner-panel-empty">
                После самостоятельных заданий здесь появятся темы и ссылки на их теорию.
              </p>
            ) : (
              <>
                <div className="learner-skill-list">
                  {data.skills.slice(0, allSkills ? undefined : 6).map((skill) => {
                    const revisit = skill.recentCorrect < skill.recentAttempts;
                    return (
                      <article key={skill.id}>
                        <span className={'learner-skill-icon ' + (revisit ? 'revisit' : '')}>
                          {revisit ? <BookOpen size={18} /> : <Check size={18} />}
                        </span>
                        <div>
                          <h3>{skill.title}</h3>
                          <p>
                            Последние ответы: {skill.recentCorrect} из {skill.recentAttempts} верно
                            · всего {skill.attempts}
                          </p>
                        </div>
                        <Link href={theoryPath(skill.slug)}>
                          {revisit ? 'Повторить теорию' : 'К теории'} <ArrowRight size={15} />
                        </Link>
                      </article>
                    );
                  })}
                </div>
                {data.skills.length > 6 && (
                  <button className="billing-text-button" onClick={() => setAllSkills((v) => !v)}>
                    {allSkills ? 'Свернуть темы' : 'Показать все темы (' + data.skills.length + ')'}
                  </button>
                )}
              </>
            )}
          </section>
          {!!data.archiveLessons && (
            <div className="learner-archive-note">
              <BookOpen size={19} />
              <p>
                В прежних редакциях завершено уроков: {data.archiveLessons}. Они хранятся отдельно и
                не прибавляются к прогрессу новой истории.
              </p>
              <Link
                href={
                  '/dashboard/materials?' +
                  new URLSearchParams({ language: selected.language, level: selected.level })
                }
              >
                К материалам архива
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
