import { Prisma } from '@prisma/client';
import { isStaff, type Role } from '@langplot/shared';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { readyLessons, lessonAvailability, type ReadyLesson } from './course-catalog.js';

export async function completedPackages(userId: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  // Check each pinned package's real terminal scenes; no hard-coded "end" and
  // no full JSON course download for every game action.
  const rows = await db.$queryRaw<{ packageId: string }[]>(Prisma.sql`
    SELECT DISTINCT v."packageId" FROM "Playthrough" p
    JOIN "ContentVersion" v ON v.id = p."contentVersionId"
    WHERE p."userId" = ${userId} AND v."packageId" IN (${Prisma.join(ids)})
      AND EXISTS (SELECT 1 FROM jsonb_array_elements(v.data->'scenes') scene
        WHERE scene->>'id' = p.state->>'sceneId' AND scene->>'terminal' = 'true')
  `);
  return new Set(rows.map((row) => row.packageId));
}
export async function lessonAccess(lesson: ReadyLesson, userId: string, role: Role) {
  if (isStaff(role)) return { locked: false, lockReason: undefined };
  const preceding = [...readyLessons.values()].filter(
    (l) => l.course === lesson.course && l.number < lesson.number,
  );
  const completed = await completedPackages(
    userId,
    preceding.map((l) => l.content.manifest.id),
  );
  return lessonAvailability(lesson, completed);
}
export async function assertLessonAccess(lesson: ReadyLesson, userId: string, role: Role) {
  const access = await lessonAccess(lesson, userId, role);
  if (access.locked) throw new ApiError(403, 'LESSON_LOCKED', access.lockReason!);
}
export async function assertPackageAccess(packageId: string, userId: string, role: Role) {
  const lesson = [...readyLessons.values()].find((l) => l.content.manifest.id === packageId);
  if (lesson) await assertLessonAccess(lesson, userId, role);
}
