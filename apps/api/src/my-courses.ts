import { freeLessonCount, MyCoursesResponse, type CourseLesson } from '@langplot/shared';
import { db } from './db.js';
import { courses, readyLessons, readCourseHistory, courseDetails } from './course-catalog.js';

export async function myCourses(userId: string, staff = false): Promise<MyCoursesResponse> {
  const [enrollments, history] = await Promise.all([
    db.courseEnrollment.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    readCourseHistory([...readyLessons.values()], userId),
  ]);
  const result = courses
    .flatMap((course) => {
      const lessons = [...readyLessons.values()].filter((l) => l.course === course);
      const enrollment = enrollments.find(
        (e) => e.language === course.language && e.level === course.level,
      );
      const runs = lessons
        .flatMap((lesson) => {
          const run = history.get(lesson.content.manifest.id)?.latest;
          return run ? [{ lesson, run }] : [];
        })
        .sort((a, b) => b.run.updatedAt.getTime() - a.run.updatedAt.getTime());
      // History also covers a guest lesson just claimed by a newly created account.
      if (!enrollment && !runs.length) return [];
      const rows = courseDetails(course, history, staff).lessons.filter((row) => row.slug);
      if (!rows.length) return [];
      const completedLessons = rows.filter((row) => row.completed).length;
      const last = runs.find(x=>!x.run.finished && x.lesson.number>freeLessonCount)??runs[0];
      const routeRun = runs.find((x) => x.lesson.route);
      const route = routeRun?.lesson.route ?? (last?.run.flags['story.route-f'] ? 'F' : 'D');
      const next = rows.find((row) => !row.completed && !row.locked);
      const candidate: CourseLesson | undefined =
        next?.routeLessons?.find((l) => l.route === route && !l.locked) ??
        next?.routeLessons?.find((l) => !l.locked) ??
        next;
      const lastRow = rows.find((row) => row.number === last?.lesson.number);
      const lastLocked =
        lastRow?.routeLessons?.find((row) => row.slug === last?.lesson.slug)?.locked ??
        lastRow?.locked;
      const continuation =
        last && !last.run.finished && !lastLocked
          ? {
              slug: last.lesson.slug,
              title: last.lesson.content.manifest.title,
              number: last.lesson.number,
              started: true,
            }
          : candidate?.slug
            ? {
                slug: candidate.slug,
                title: candidate.title,
                number: candidate.number,
                started: candidate.status === 'active',
              }
            : null;
      return [
        {
          language: course.language,
          level: course.level,
          title: course.title,
          completedLessons,
          totalLessons: rows.length,
          progress: Math.floor((completedLessons / rows.length) * 100),
          continueLesson: continuation,
          activity: last?.run.updatedAt.getTime() ?? enrollment?.createdAt.getTime() ?? 0,
        },
      ];
    })
    .sort((a, b) => b.activity - a.activity);
  return MyCoursesResponse.parse({ courses: result });
}
