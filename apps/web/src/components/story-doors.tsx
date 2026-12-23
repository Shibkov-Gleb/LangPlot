'use client';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import {
  CatalogResponse,
  MyCoursesResponse,
  freeLessonCount,
  demoLevels,
  languageNames,
} from '@langplot/shared';
import { courseCover } from '@/lib/course-presentation';
import { useStudyResource } from '@/lib/use-study-resource';
import { coursePath } from '@/lib/course-paths';
import { step } from '@/lib/acquisition';
import { useLandingStatus } from './landing-account-link';

export function StoryDoors() {
  const member = useLandingStatus() === 'member';
  const { data: catalog } = useStudyResource('/catalog', CatalogResponse);
  const { data } = useStudyResource('/guest/courses', MyCoursesResponse);
  const free = catalog?.worlds
    .flatMap((w) => w.levels)
    .reduce(
      (sum, l) =>
        sum +
        (l.status === 'available' ? Math.min(freeLessonCount, l.course?.lessonCount ?? 0) : 0),
      0,
    );
  const recent = data?.access === 'guest' ? data.courses[0] : undefined;
  const next = recent?.continueLesson;
  const account = recent
    ? '/login?guest=complete&next=' + coursePath(recent.language, recent.level)
    : '';
  return (
    <section className="story-entry" aria-labelledby="entry-heading">
      <div className="wrap">
        <h1 id="entry-heading">
          Учите языки <span>через истории</span>
        </h1>
        <p className="story-lead">
          <strong>{free ? free + ' бесплатных уроков.' : 'Первые три урока бесплатно.'}</strong> Без
          регистрации и банковской карты.
        </p>
        {recent && next && (
          <Link
            className="resume-guest"
            href={next.number > freeLessonCount ? account : '/guest/' + next.slug}
          >
            <span>
              {recent.title} · Урок {next.number}
            </span>
            <b>
              {next.number > freeLessonCount
                ? 'Зарегистрироваться и продолжить'
                : 'Продолжить историю'}{' '}
              <ArrowUpRight size={17} />
            </b>
          </Link>
        )}
        <div className="story-doors">
          {(['en', 'es', 'de'] as const).map((language) => (
            <Link
              key={language}
              className={'story-door door-' + language}
              href={'/courses?language=' + language}
              onClick={() => step({ step: 'choose', language })}
              aria-label={languageNames[language] + ' · Выбрать уровень'}
            >
              <div className="door-art">
                <Image
                  fill
                  preload
                  sizes="(max-width: 680px) 185px, (max-width: 940px) 600px, 828px"
                  src={courseCover(language, demoLevels[language])}
                  alt=""
                />
              </div>
              <div className="door-name">
                <span>{languageNames[language]}</span>
                <small>A1 · A2 · B1</small>
              </div>
              <span className="door-arrow">
                <ArrowUpRight aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
        <div className="door-trial">
          <Sparkles size={16} />
          <span>Первые три урока каждого курса бесплатно</span>
          <Link href="/courses">
            Все курсы <ArrowUpRight size={16} />
          </Link>
          {member ? (
            <Link href="/dashboard">
              Продолжить свой курс <ArrowUpRight size={16} />
            </Link>
          ) : (
            <Link href="/login?mode=register&next=/courses">Создать аккаунт</Link>
          )}
        </div>
      </div>
      <div id="consent-slot" />
    </section>
  );
}
