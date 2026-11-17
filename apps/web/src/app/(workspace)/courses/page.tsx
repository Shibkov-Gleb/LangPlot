'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, BookOpen } from 'lucide-react';
import {
  CatalogResponse,
  MyCoursesResponse,
  ProfileResponse,
  catalogLevels,
  languageNames,
  levelDescriptions,
} from '@langplot/shared';
import { LanguageFlag } from '@/components/language-flag';
import { useProfile } from '@/components/workspace';
import { api, body, errorText } from '@/lib/api';
import { coursePath } from '@/lib/course-paths';

export default function CourseCatalog() {
  const { user, setUser } = useProfile();
  const router = useRouter();
  const [language, setLanguage] = useState(user.language);
  const [level, setLevel] = useState<(typeof catalogLevels)[number]>(
    catalogLevels.find((level) => level === user.level) ?? 'A2',
  );
  const [catalog, setCatalog] = useState<ReturnType<typeof CatalogResponse.parse>>();
  const [mine, setMine] = useState<MyCoursesResponse>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setError('');
    Promise.all([api('/catalog', CatalogResponse), api('/my-courses', MyCoursesResponse)])
      .then(([catalog, mine]) => {
        if (live) {
          setCatalog(catalog);
          setMine(mine);
        }
      })
      .catch((error) => {
        if (live) setError(errorText(error));
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  const world = catalog?.worlds.find((world) => world.language === language);
  const selected = world?.levels.find((course) => course.level === level);
  const enrolled = mine?.courses.some(
    (course) => course.language === language && course.level === level,
  );
  async function enroll() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await api('/my-courses', ProfileResponse, {
        method: 'POST',
        body: body({ language, level }),
      });
      setUser(result.user);
      router.push(coursePath(language, level));
    } catch (error) {
      setError(errorText(error));
      setBusy(false);
    }
  }
  return (
    <div className="course-catalog-page">
      {!!mine?.courses.length && (
        <Link className="study-back" href="/dashboard">
          <ArrowLeft size={16} /> Мои курсы
        </Link>
      )}
      <header className="page-title">
        <div>
          <h1>{mine?.courses.length ? 'Все курсы' : 'С какой истории начнём?'}</h1>
          <p>Выберите язык и уровень. Сюжет поможет сделать первый шаг.</p>
        </div>
      </header>
      {error && (
        <div className="error-box" role="alert">
          {error} <button onClick={() => setAttempt((value) => value + 1)}>Повторить</button>
        </div>
      )}
      {!catalog ? (
        !error && <p role="status">Открываем каталог…</p>
      ) : (
        <>
          <div className="catalog-worlds" role="group" aria-label="Язык курса">
            {catalog.worlds.map((world) => {
              const preparing = !world.levels.some((level) => level.status === 'available');
              return (
                <button
                  type="button"
                  className={
                    'catalog-world ' +
                    (preparing ? 'is-preparing ' : '') +
                    (world.language === language ? 'is-selected' : '')
                  }
                  key={world.language}
                  aria-pressed={world.language === language}
                  aria-label={world.language.toUpperCase() + ' ' + world.name}
                  disabled={busy}
                  onClick={() => {
                    setLanguage(world.language);
                    setLevel(
                      catalogLevels.find((value) =>
                        world.levels.some(
                          (course) => course.level === value && course.status === 'available',
                        ),
                      ) ?? 'A1',
                    );
                  }}
                >
                  <Image
                    src={
                      world.language === 'en'
                        ? '/assets/last-row/arrival.webp'
                        : '/images/german-world.webp'
                    }
                    alt=""
                    fill
                    loading="eager"
                    sizes="(max-width: 650px) 45vw, 40vw"
                  />
                  <div className="catalog-world-shade" />
                  <div className="catalog-world-top">
                    <span className="catalog-language">
                      <LanguageFlag language={world.language} /> {world.language.toUpperCase()}
                    </span>
                    <span className="selection-circle">
                      {world.language === language && <Check size={14} />}
                    </span>
                  </div>
                  <div className="catalog-world-copy">
                    <span className="tag">
                      {preparing
                        ? 'В разработке'
                        : world.levels
                            .filter((level) => level.status === 'available')
                            .map((level) => level.level)
                            .join(' · ') + ' · доступен'}
                    </span>
                    <h2>{world.name}</h2>
                    <p>
                      {world.language === 'en'
                        ? 'Последняя перекличка. Один рейс — десятки решений.'
                        : 'Новые слова, новые разговоры. Готовим первые истории.'}
                    </p>
                    <span className="catalog-world-discover">
                      Выбрать язык <ArrowRight size={16} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          <section className="catalog-level-section" aria-labelledby="course-level-heading">
            <div className="section-label">
              <h2 id="course-level-heading">
                <span>{languageNames[language]} · ваш уровень</span>
              </h2>
              <span>Можно начать с любого доступного</span>
            </div>
            <div className="levels catalog-levels">
              {catalogLevels.map((value) => {
                const available =
                  world?.levels.find((course) => course.level === value)?.status === 'available';
                return (
                  <button
                    type="button"
                    key={value}
                    disabled={busy}
                    aria-pressed={level === value}
                    onClick={() => setLevel(value)}
                    className={
                      (available ? 'level-live ' : 'in-development ') +
                      (level === value ? 'selected' : '')
                    }
                  >
                    <span>{value}</span>
                    <p>{levelDescriptions[value]}</p>
                    <small>{available ? 'Доступен' : 'В разработке'}</small>
                    {level === value && <Check size={14} />}
                  </button>
                );
              })}
            </div>
          </section>
          <section
            className={
              'catalog-selection ' + (selected?.status !== 'available' ? 'is-preparing' : '')
            }
            aria-live="polite"
          >
            <BookOpen size={24} />
            <div>
              <span>
                {languageNames[language]} · {level}
              </span>
              <h2>{selected?.course?.title ?? 'Эта история ещё впереди'}</h2>
              <p>
                {selected?.status === 'available'
                  ? selected.course?.lessonCount + ' уроков · диалоги, выборы и практика'
                  : 'Готовим курс для этого уровня. Он появится здесь, когда будет готов.'}
              </p>
            </div>
            {selected?.status === 'available' &&
              (enrolled ? (
                <Link className="button primary" href={coursePath(language, level)}>
                  Открыть курс <ArrowRight size={17} />
                </Link>
              ) : (
                <button className="button primary" onClick={() => void enroll()} disabled={busy}>
                  {busy ? 'Добавляем курс…' : 'Начать учиться'} <ArrowRight size={17} />
                </button>
              ))}
          </section>
        </>
      )}
    </div>
  );
}
