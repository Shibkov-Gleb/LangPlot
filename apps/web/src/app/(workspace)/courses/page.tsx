'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, BookOpen, X } from 'lucide-react';
import {
  CatalogResponse,
  MyCoursesResponse,
  ProfileResponse,
  Language,
  catalogLevels,
  languageNames,
  levelDescriptions,
} from '@langplot/shared';
import { LanguageFlag } from '@/components/language-flag';
import { useProfile } from '@/components/workspace';
import { api, body, errorText } from '@/lib/api';
import { coursePath } from '@/lib/course-paths';
import { courseCover, coursePitch, levelPitch } from '@/lib/course-presentation';

export default function CourseCatalog() {
  const { user, setUser } = useProfile();
  const router = useRouter();
  const requested = Language.safeParse(useSearchParams().get('language'));
  const [language, setLanguage] = useState(requested.success ? requested.data : user.language);
  const [level, setLevel] = useState<(typeof catalogLevels)[number]>(
    catalogLevels.find((level) => level === user.level) ?? 'A2',
  );
  const [catalog, setCatalog] = useState<ReturnType<typeof CatalogResponse.parse>>();
  const [mine, setMine] = useState<MyCoursesResponse>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!previewOpen || !element) return;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    const description = element.querySelector<HTMLElement>('.catalog-preview-body');
    if (description) description.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    return () => {
      if (element.open) element.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [previewOpen]);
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
  const pitch = coursePitch[language][level];
  const vocabulary = selected?.course?.vocabulary;
  const formatNumber = (value: number) => new Intl.NumberFormat('ru-RU').format(value);
  const vocabularyLabel = vocabulary && (vocabulary.min === vocabulary.max
    ? formatNumber(vocabulary.min)
    : formatNumber(vocabulary.min) + '–' + formatNumber(vocabulary.max));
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
                        : world.language === 'de'
                            ? '/assets/german/a1-v2/lindenfeld-street.webp'
                          : '/assets/spanish-v2/cadiz-port.webp'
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
                            .join(' · ')}
                    </span>
                    <h2>{world.name}</h2>
                    <p>
                      {world.language === 'en'
                        ? 'Три истории Олдер-Свитча. От первых реплик до самостоятельного расследования.'
                        : world.language === 'de'
                          ? 'Право на завтра. Три истории от первого дня в Германии до выбора будущего.'
                          : 'Золотой груз, тайна отражений и последняя казна. От Севильи до Лимы.'}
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
              <span>Нажмите на уровень — узнайте об истории и программе</span>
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
                    aria-haspopup="dialog"
                    aria-controls="catalog-course-preview"
                    aria-label={'Подробнее: ' + languageNames[language] + ' ' + value}
                    onClick={() => { setLevel(value); setPreviewOpen(true); }}
                    className={
                      (available ? 'level-live ' : 'in-development ') +
                      (previewOpen && level === value ? 'selected' : '')
                    }
                  >
                    <span>{value}</span>
                    <h3>{coursePitch[language][value].headline}</h3>
                    <p>{levelPitch[value].difficulty}</p>
                    <small>{available ? 'Об истории и программе' : 'В разработке'} <ArrowRight size={14} /></small>
                  </button>
                );
              })}
            </div>
          </section>
          <dialog
            ref={dialog}
            id="catalog-course-preview"
            className="catalog-preview"
            aria-labelledby="catalog-preview-title"
            onClose={() => setPreviewOpen(false)}
            onCancel={(event) => { if (busy) event.preventDefault(); }}
            onKeyDown={(event) => {
              if (event.key !== 'Tab') return;
              const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]'));
              const first = items[0], last = items.at(-1);
              if (!first || !last) { event.preventDefault(); return; }
              if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
              else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }}
            onClick={(event) => {
              if (busy || event.target !== event.currentTarget) return;
              const bounds = event.currentTarget.getBoundingClientRect();
              if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.current?.close();
            }}
          >
            <div className="catalog-preview-art">
              <Image src={courseCover(language, level)} alt="" fill sizes="(max-width: 650px) 100vw, 900px" />
              <div className="catalog-preview-shade" />
              <button className="catalog-preview-close" aria-label="Закрыть описание курса" disabled={busy} onClick={() => dialog.current?.close()} autoFocus><X size={20} /></button>
              <div className="catalog-preview-heading">
                <span><LanguageFlag language={language} /> {languageNames[language]} · {level}</span>
                <h2 id="catalog-preview-title">{selected?.course?.title ?? 'Эта история ещё впереди'}</h2>
                <p>{levelDescriptions[level]} · {levelPitch[level].difficulty}</p>
              </div>
            </div>
            <div className="catalog-preview-body">
              <p className="catalog-preview-invitation">{pitch.invitation}</p>
              {selected?.status === 'available' && <div className="catalog-preview-stats">
                <div><strong>{formatNumber(selected.course?.lessonCount ?? 0)}</strong><span><BookOpen size={15} /> уроков с историей</span></div>
                {vocabularyLabel && <div><strong>{vocabularyLabel}</strong><span>слов и выражений в программе</span></div>}
              </div>}
              {vocabulary && vocabulary.min !== vocabulary.max && <p className="catalog-preview-route-note">Объём лексики зависит от выбранного сюжетного маршрута.</p>}
              <section><h3>Ваша история</h3><p>{pitch.story}</p></section>
              <section><h3>Что вы научитесь делать</h3><ul>{pitch.skills.map((skill) => <li key={skill}><Check size={17} /><span>{skill}</span></li>)}</ul></section>
              <section><h3>Подойдёт ли вам этот уровень?</h3><p>{levelPitch[level].audience}</p></section>
            </div>
            <div className="catalog-preview-footer">
              <p>Сначала диалог и примеры.<br />Затем — ваши решения и практика.</p>
              {selected?.status === 'available' ? enrolled ? (
                <Link className="button primary" href={coursePath(language, level)}>Открыть курс <ArrowRight size={17} /></Link>
              ) : (
                <button className="button primary" onClick={() => void enroll()} disabled={busy}>{busy ? 'Открываем курс…' : 'Открыть курс'} <ArrowRight size={17} /></button>
              ) : <span className="tag">Курс готовится</span>}
              {error && <p className="catalog-preview-error" role="alert">{error}</p>}
            </div>
          </dialog>
        </>
      )}
    </div>
  );
}
