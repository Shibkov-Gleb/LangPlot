'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, BookOpen, ChevronRight, Search, X } from 'lucide-react';
import {
  LearnerMaterialsResponse as MaterialsResponse,
  languageNames,
  catalogLevels,
  Language,
} from '@langplot/shared';
import { LanguageFlag } from '@/components/language-flag';
import { coursePath, theoryPath } from '@/lib/course-paths';
import { useStudyResource } from '@/lib/use-study-resource';

export default function MaterialsPage() {
  const { data, error, reload } = useStudyResource('/materials', MaterialsResponse);
  const search = useSearchParams();
  const language = search.get('language') ?? '',
    level = search.get('level') ?? '',
    queryTerm = search.get('q') ?? '';
  const [term, setTerm] = useState(queryTerm);
  // A second filter can change before React has rendered the first one.
  function replaceQuery(query: URLSearchParams) {
    window.history.replaceState(null, '', '/dashboard/materials' + (query.size ? '?' + query : ''));
  }
  useEffect(() => setTerm(queryTerm), [queryTerm]);
  useEffect(() => {
    if (term === queryTerm) return;
    const timer = setTimeout(() => {
      const query = new URLSearchParams(window.location.search);
      if (term) query.set('q', term);
      else query.delete('q');
      replaceQuery(query);
    }, 250);
    return () => clearTimeout(timer);
  }, [term, queryTerm]);
  function filter(key: string, value: string) {
    const query = new URLSearchParams(window.location.search);
    if (term) query.set('q', term);
    else query.delete('q');
    if (value) query.set(key, value);
    else query.delete(key);
    replaceQuery(query);
  }
  const languages = [...Language.options].sort((a, b) =>
    languageNames[a].localeCompare(languageNames[b], 'ru'),
  );
  const filtered =
    data?.lessons
      .filter(
        (l) =>
          (!language || l.language === language) &&
          (!level || l.level === level) &&
          (l.lessonTitle + ' ' + l.title + ' ' + languageNames[l.language])
            .toLocaleLowerCase('ru')
            .includes(term.trim().toLocaleLowerCase('ru')),
      )
      .sort(
        (a, b) =>
          languageNames[a.language].localeCompare(languageNames[b.language], 'ru') ||
          a.level.localeCompare(b.level) ||
          Number(!!a.archived) - Number(!!b.archived) ||
          (a.edition ?? '').localeCompare(b.edition ?? '') ||
          a.number - b.number ||
          a.slug.localeCompare(b.slug),
      ) ?? [];
  const groups = new Map<string, MaterialsResponse['lessons']>();
  for (const lesson of filtered) {
    const key = [lesson.language, lesson.level, lesson.edition ?? 'legacy'].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(lesson);
  }
  const hasFilters = !!(language || level || term);
  return (
    <div className="learner-page learner-materials">
      <header className="learner-heading">
        <div>
          <h1>Мои материалы</h1>
          <p>
            Лексика и грамматика завершённых уроков. Выберите язык, уровень или найдите нужный урок.
          </p>
        </div>
      </header>
      {!!data?.lessons.length && (
        <div className="learner-filters">
          <label>
            <span>Язык</span>
            <select value={language} onChange={(e) => filter('language', e.target.value)}>
              <option value="">Все языки</option>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {languageNames[l]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Уровень</span>
            <select value={level} onChange={(e) => filter('level', e.target.value)}>
              <option value="">Все уровни</option>
              {catalogLevels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="learner-search">
            <span>Найти урок</span>
            <div>
              <Search size={18} />
              <input
                type="search"
                value={term}
                placeholder="Название урока или истории"
                onChange={(e) => setTerm(e.target.value)}
              />
            </div>
          </label>
          {hasFilters && (
            <Link className="learner-clear" href="/dashboard/materials" onClick={() => setTerm('')}>
              <X size={15} />
              Сбросить
            </Link>
          )}
        </div>
      )}
      {error ? (
        <div className="study-state">
          <p role="alert">{error}</p>
          <button className="button secondary" onClick={reload}>
            Повторить
          </button>
        </div>
      ) : !data ? (
        <p className="learner-loading" role="status">
          Открываем материалы…
        </p>
      ) : !data.lessons.length ? (
        <section className="learner-empty">
          <BookOpen size={36} />
          <h2>Первый урок откроет вашу коллекцию</h2>
          <p>После завершения урока здесь появятся его слова, примеры и грамматика.</p>
          <Link className="button primary" href="/dashboard">
            К моим курсам <ArrowRight size={16} />
          </Link>
        </section>
      ) : !groups.size ? (
        <section className="learner-empty">
          <Search size={30} />
          <h2>Таких материалов пока нет</h2>
          <p>
            Попробуйте другой язык, уровень или название. Фильтры показывают материалы только
            завершённых уроков.
          </p>
          <Link
            className="button secondary"
            href="/dashboard/materials"
            onClick={() => setTerm('')}
          >
            Показать все материалы
          </Link>
        </section>
      ) : (
        <>
          <p className="learner-result-count" role="status">
            Найдено уроков: {filtered.length}
          </p>
          {[...groups.values()].map((lessons) => {
            const first = lessons[0]!;
            return (
              <section
                className="learner-material-group"
                key={[first.language, first.level, first.edition].join('/')}
              >
                <header>
                  <LanguageFlag language={first.language} />
                  <div>
                    <span className="learner-kicker">
                      {languageNames[first.language]} · {first.level}
                      {first.archived ? ' · Архив' : ''}
                    </span>
                    <h2>
                      {first.archived ? (
                        first.title
                      ) : (
                        <Link href={coursePath(first.language, first.level)}>{first.title}</Link>
                      )}
                    </h2>
                  </div>
                  <span>{lessons.length} ур.</span>
                </header>
                <ol className="learner-material-list">
                  {lessons.map((l) => (
                    <li key={l.slug}>
                      <Link href={theoryPath(l.slug)}>
                        <BookOpen size={19} />
                        <span>
                          <small>Урок {l.number}</small>
                          <strong>{l.lessonTitle}</strong>
                        </span>
                        <span className="learner-material-type">Лексика и грамматика</span>
                        <ChevronRight size={18} />
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
