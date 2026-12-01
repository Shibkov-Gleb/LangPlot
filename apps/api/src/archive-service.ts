import {
  ArchiveCourseResponse,
  ArchivePlayResponse,
  GameState,
  PlayablePackage,
  lessonContact,
  phoneOpening,
} from '@langplot/shared';
import { app } from './app.js';
import { db } from './db.js';
import { requireUser } from './session.js';
import { archivedLessons, getLesson } from './course-catalog.js';
import { ownedPlay } from './play-service.js';
import { ApiError } from './errors.js';

export function registerArchiveRoutes() {
  app.get('/api/courses/:language/:level/archive', requireUser, async (req, res) => {
    const lessons = [...archivedLessons.values()].filter(
      (l) =>
        l.course.language === req.params.language &&
        l.course.level.toLowerCase() === String(req.params.level).toLowerCase(),
    );
    if (!lessons.length)
      throw new ApiError(404, 'ARCHIVE_NOT_FOUND', 'У этого курса нет прежней редакции.');
    const saved = await db.playthrough.findMany({
      where: {
        userId: req.user!.id,
        contentVersion: { packageId: { in: lessons.map((l) => l.content.manifest.id) } },
      },
      include: { contentVersion: true },
      orderBy: { createdAt: 'desc' },
    });
    const course = lessons[0]!.course;
    res.json(
      ArchiveCourseResponse.parse({
        language: course.language,
        level: course.level,
        title: course.title,
        edition: course.edition,
        archived: true,
        lessons: lessons.flatMap((l) => {
          const runs = saved
            .filter((p) => p.contentVersion.packageId === l.content.manifest.id)
            .map((p) => ({
              id: p.id,
              runNumber: p.runNumber,
              updatedAt: p.updatedAt.toISOString(),
              finished: PlayablePackage.parse(p.contentVersion.data).scenes.some(
                (s) => s.terminal && s.id === GameState.parse(p.state).sceneId,
              ),
            }));
          return runs.length
            ? [{ slug: l.slug, number: l.number, title: l.content.manifest.title, edition:l.course.edition, runs }]
            : [];
        }),
      }),
    );
  });
  app.get('/api/plays/:id/archive', requireUser, async (req, res) => {
    const play = await ownedPlay(String(req.params.id), req.user!.id, req.user!.role);
    const c = PlayablePackage.parse(play.contentVersion.data),
      s = GameState.parse(play.state);
    const lesson = [...archivedLessons.values()].find(
      (l) => l.content.manifest.id === c.manifest.id,
    );
    if (!lesson) throw new ApiError(404, 'ARCHIVE_NOT_FOUND', 'Это не архивное прохождение.');
    const contact = lessonContact(c, s);
    res.json(
      ArchivePlayResponse.parse({
        id: play.id,
        slug: lesson.slug,
        number: lesson.number,
        lessonTitle: c.manifest.title,
        runNumber: play.runNumber,
        language: c.manifest.language,
        level: c.manifest.level,
        title: lesson.course.title,
        edition: lesson.course.edition,
        archived: true,
        decisions: s.journal,
        chatAvailable: !!phoneOpening(c, s),
        contact: contact
          ? { name: contact.name, role: contact.role, context: contact.context }
          : undefined,
      }),
    );
  });
}
