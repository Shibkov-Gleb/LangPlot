'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState, type MouseEvent } from 'react';
import { api, body, errorText } from '@/lib/api';
import { useSearchParams, useRouter } from 'next/navigation';
import { ArrowRight, BookOpen, Check, LockKeyhole } from 'lucide-react';
import {
  ProfileResponse,
  CatalogResponse,
  MyCoursesResponse,
  Language,
  catalogLevels,
  freeLessonCount,
  languageNames,
} from '@langplot/shared';
import { LanguageFlag } from '@/components/language-flag';
import { coursePath } from '@/lib/course-paths';
import { courseCover, coursePitch } from '@/lib/course-presentation';
import { step } from '@/lib/acquisition';
import { useStudyResource } from '@/lib/use-study-resource';

const hooks = {
  en: {
    A1: 'В аэропорту Илью встречают табличка с его фамилией и пустая скамья.',
    A2: 'Рейс окончен, автобус пуст. Кто ответил на перекличку с последнего ряда?',
    B1: 'Всего несколько шагов до склада. Почему из-за этой короткой прогулки начинается расследование?',
  },
  es: {
    A1: 'В Севилье Никиту ждут старый друг и тайна золотого груза.',
    A2: 'У причала Веракруса Никита приходит в себя. Куда пропал целый час?',
    B1: 'В Лиме Никита слышит запись разговора, которого не помнит.',
  },
  de: {
    A1: 'Артём впервые в Линденфельде. Откуда незнакомые люди знают его имя?',
    A2: 'Встреча у служебных ворот назначена на точное время. Что изменится, если опоздать?',
    B1: 'У Эвы чужая карточка и странные вопросы о времени. Можно ли ей доверять?',
  },
};
const levelLabel = { A1: 'Начинаю с нуля', A2: 'Знаю основы', B1: 'Могу поддержать разговор' };
const order = ['en', 'es', 'de'] as const;
export default function CourseCatalog() {
  const router = useRouter();
  const [saveError, setError] = useState('');
  const selected = Language.safeParse(useSearchParams().get('language')).data;
  const catalog = useStudyResource('/catalog', CatalogResponse);
  const progress = useStudyResource('/guest/courses', MyCoursesResponse);
  const guest = progress.data?.access === 'guest';
  return (
    <section className="story-library">
      <div className="library-intro">
        <h1>{selected ? languageNames[selected] : 'Все курсы'}</h1>
        <p>
          {selected ? 'Выберите свой уровень. ' : 'Начните с любого уровня. '}Первые три урока
          каждой истории всегда бесплатны.
        </p>
      </div>
      {guest && (
        <p className="library-terms">
          Начиная урок, вы принимаете{' '}
          <Link target="_blank" href="/legal#terms">
            условия сервиса
          </Link>
          . Продолжить можно в этом браузере.
        </p>
      )}
      <nav className="library-nav" aria-label="Языки курсов">
        <Link href="/courses" aria-current={!selected ? 'page' : undefined}>
          Все курсы
        </Link>
        {order.map((language) => (
          <Link
            key={language}
            aria-current={language === selected ? 'page' : undefined}
            href={'/courses?language=' + language}
            onClick={() => step({ step: 'choose', language })}
          >
            <LanguageFlag language={language} /> {languageNames[language]}
          </Link>
        ))}
      </nav>
      {saveError && (
        <p role="alert" className="error-box">
          {saveError}
        </p>
      )}
      {catalog.error || progress.error ? (
        <div className="study-state" role="alert">
          {catalog.error || progress.error}
          <button
            className="button secondary"
            onClick={() => {
              catalog.reload();
              progress.reload();
            }}
          >
            Попробовать снова
          </button>
        </div>
      ) : !progress.data || !catalog.data ? (
        <p role="status">Открываем каталог…</p>
      ) : (
        order
          .filter((l) => !selected || selected === l)
          .map((language) => {
            const world = catalog.data!.worlds.find((w) => w.language === language);
            if (!world) return null;
            return (
              <section key={language} aria-label={world.name}>
                {!selected && (
                  <h2>
                    <LanguageFlag language={language} />
                    {world.name}
                  </h2>
                )}
                <div className="story-shelf">
                  {catalogLevels.map((level) => {
                    const entry = world.levels.find((l) => l.level === level);
                    if (!entry?.lesson || !entry.course || entry.status !== 'available')
                      return null;
                    const saved = progress.data!.courses.find(
                      (c) => c.language === language && c.level === level,
                    );
                    const next = saved?.continueLesson;
                    const path = coursePath(language, level);
                    const gate =
                      next && next.number > freeLessonCount && progress.data!.access !== 'full';
                    const finished = saved && !next;
                    const play = gate
                      ? guest
                        ? '/login?guest=complete&next=' + path
                        : '/dashboard/subscription'
                      : finished
                        ? path
                        : (guest ? '/guest/' : '/play/') + (next?.slug ?? entry.lesson.slug);
                    const info = coursePitch[language][level];
                    const choose = () => step({ step: 'level', language, level });
                    const stats = entry.course.vocabulary;
                    async function program(event: MouseEvent<HTMLAnchorElement>) {
                      choose();
                      if (guest || saved || event.ctrlKey || event.metaKey || event.shiftKey)
                        return;
                      event.preventDefault();
                      try {
                        await api('/my-courses', ProfileResponse, {
                          method: 'POST',
                          body: body({ language, level }),
                        });
                        router.push(path);
                      } catch (error) {
                        setError(errorText(error));
                      }
                    }
                    return (
                      <article
                        className="story-volume"
                        data-course={language + '-' + level}
                        key={level}
                      >
                        <Link
                          href={path}
                          onClick={program}
                          className="volume-art"
                          aria-label={'Все уроки · ' + entry.course.title}
                        >
                          <Image
                            src={courseCover(language, level)}
                            alt=""
                            fill
                            sizes="(max-width:760px) 94vw,(max-width:1120px) 45vw,410px"
                            loading={level === 'A1' ? 'eager' : 'lazy'}
                          />
                          <div>
                            <b>{level}</b>
                            <span>{levelLabel[level]}</span>
                          </div>
                        </Link>
                        <div className="volume-copy">
                          <h3>{entry.course.title}</h3>
                          <p>{hooks[language][level]}</p>
                          <div className="volume-actions">
                            <Link className="button primary" href={play} onClick={choose}>
                              {gate ? (
                                <LockKeyhole size={15} />
                              ) : finished ? (
                                <Check size={16} />
                              ) : null}
                              {gate
                                ? guest
                                  ? 'Создать аккаунт'
                                  : 'Подписка'
                                : finished
                                  ? 'Повторить'
                                  : next?.started || saved?.completedLessons
                                    ? 'Продолжить'
                                    : 'Начать'}
                              {!gate && <ArrowRight size={17} />}
                            </Link>
                            <Link href={path} prefetch={false} onClick={program}>
                              <BookOpen size={16} /> Все уроки
                            </Link>
                          </div>
                          {saved ? (
                            <div className="volume-progress">
                              <span>
                                {finished
                                  ? 'Курс пройден'
                                  : gate
                                    ? 'Далее · ' + (guest ? 'нужна регистрация' : 'нужна подписка')
                                    : 'Урок ' + next?.number + ' · ' + next?.title}
                              </span>
                              <progress max={saved.totalLessons} value={saved.completedLessons} />
                            </div>
                          ) : (
                            <small>
                              {entry.course.lessonCount} уроков
                              {stats && (
                                <>
                                  {' '}
                                  ·{' '}
                                  <span className="word-total">
                                    {Math.round((stats.min + stats.max) / 2).toLocaleString(
                                      'ru-RU',
                                    )}
                                  </span>{' '}
                                  слов
                                </>
                              )}
                            </small>
                          )}
                          <details>
                            <summary>Сюжет и навыки</summary>
                            <p>{info.story}</p>
                            <ul>
                              {info.skills.map((t) => (
                                <li key={t}>{t}</li>
                              ))}
                            </ul>
                          </details>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })
      )}
    </section>
  );
}
