'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen, Check, Plus } from 'lucide-react';
import { freeLessonCount,MyCoursesResponse, languageNames } from '@langplot/shared';
import { LanguageFlag } from '@/components/language-flag';
import { api, errorText } from '@/lib/api';
import { coursePath } from '@/lib/course-paths';
import { courseCover } from '@/lib/course-presentation';

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<MyCoursesResponse>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setError('');
    api('/my-courses', MyCoursesResponse)
      .then((result) => {
        if (!live) return;
        if (!result.courses.length) router.replace('/courses');
        else setData(result);
      })
      .catch((error) => {
        if (live) setError(errorText(error));
      });
    return () => {
      live = false;
    };
  }, [router, attempt]);
  return (
    <div className="my-courses-page">
      <div className="page-title my-courses-heading">
        <div>
          <h1>Мои курсы</h1>
          <p>Продолжайте занятия или добавьте новый курс.</p>
        </div>
        <Link className="button secondary" href="/courses">
          <Plus size={17} /> Все курсы
        </Link>
      </div>
      {error ? (
        <div className="study-state">
          <p role="alert">{error}</p>
          <button className="button secondary" onClick={() => setAttempt((value) => value + 1)}>
            Повторить
          </button>
        </div>
      ) : !data ? (
        <p role="status">Открываем ваши курсы…</p>
      ) : (
        <div className="my-courses-list">
          {data.courses.map((course, index) => {
            const next = course.continueLesson;
            const expired=data.access==='free'&&next&&next.number>freeLessonCount;
            const finished = course.completedLessons === course.totalLessons;
            const path = coursePath(course.language, course.level);
            return (
              <article className="my-course-card" key={course.language + course.level}>
                <div className="my-course-art">
                  <Image
                    src={courseCover(course.language, course.level)}
                    alt=""
                    fill
                    loading={index === 0 ? 'eager' : 'lazy'}
                    sizes="(max-width: 650px) 100vw, 40vw"
                  />
                  <span className="my-course-language">
                    <LanguageFlag language={course.language} /> {languageNames[course.language]}{' '}
                    <b>{course.level}</b>
                  </span>
                </div>
                <div className="my-course-copy">
                  <span className="my-course-status">
                    {finished ? (
                      <>
                        <Check size={14} /> Курс пройден
                      </>
                    ) : course.completedLessons || next?.started ? (
                      'В процессе'
                    ) : (
                      'Новый курс'
                    )}
                  </span>
                  <h2>
                    <Link href={path}>{course.title}</Link>
                  </h2>
                  <div className="my-course-progress">
                    <div>
                      <span>
                        Пройдено{' '}
                        <strong>
                          {course.completedLessons} из {course.totalLessons}
                        </strong>{' '}
                        уроков
                      </span>
                      <b>{course.progress}%</b>
                    </div>
                    <progress
                      value={course.completedLessons}
                      max={course.totalLessons}
                      aria-label={'Прогресс курса «' + course.title + '»'}
                    />
                  </div>
                  {next && (
                    <p className="my-course-next">
                      {next.started ? 'Продолжить' : 'Далее'}: урок {next.number} · {next.title}
                    </p>
                  )}
                  <div className="my-course-actions">
                    <Link className="button primary" href={expired?'/dashboard/subscription':next ? '/play/' + next.slug : path}>
                      {expired?'Продлить доступ':next
                        ? next.started
                          ? 'Продолжить урок'
                          : course.completedLessons
                            ? 'Следующий урок'
                            : 'Начать первый урок'
                        : 'Открыть курс'}{' '}
                      <ArrowRight size={17} />
                    </Link>
                    <Link
                      className="my-course-lessons"
                      href={finished ? '/dashboard/materials' : path}
                    >
                      <BookOpen size={16} /> {finished ? 'Мои материалы' : 'Все уроки'}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
