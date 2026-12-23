// V8 compatibility: existing editions retain their original behavior.
import {
  ContentPackage,
  GameState,
  lessonView,
  lessonChatPractice,
  type Role,
} from '@langplot/shared';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { sceneSpeech, editionSpeechKey } from './voiceover.js';
import { supportLesson, supportGrammar } from './language-support.js';
import { allLessons, archivedPackageIds, lessonStudy } from './course-catalog.js';
import { assertPackageAccess } from './lesson-access.js';
import { withCourseReview } from './course-review.js';
export async function ownedPlay(id: string, userId: string, role: Role) {
  const play = await db.playthrough.findFirst({
    where: { id, userId },
    include: { contentVersion: true },
  });
  if (!play) throw new ApiError(404, 'PLAY_NOT_FOUND', 'Прохождение не найдено.');
  await assertPackageAccess(play.contentVersion.packageId, userId, role);
  return play;
}
export function playDto(
  play: Awaited<ReturnType<typeof ownedPlay>>,
  c = ContentPackage.parse(play.contentVersion.data),
) {
  const state = GameState.parse(play.state);
  const lesson = [...allLessons.values()].find(
    (lesson) => lesson.content.manifest.id === c.manifest.id,
  );
  const view =
    c.schemaVersion !== 1 ? lessonView(withCourseReview(c, state.flags), state) : undefined;
  const speech=c.schemaVersion!==1
    ?sceneSpeech(c.manifest.language,c.manifest.level,c.scenes.find(scene=>scene.id===state.sceneId),view?.speech?.slice(1),c.schemaVersion >= 7&&c.manifest.language==='en',editionSpeechKey(c.manifest.id,state.sceneId))??view?.speech
    :undefined;
  return {
    id: play.id,
    language: play.language,
    revision: play.revision,
    runNumber: play.runNumber,
    archived: !!lesson?.archived,
    prologueAvailable:
      !!lesson &&
      lesson.number === 1 &&
      (lesson.course.prologue || (lesson.course.language === 'en' && lesson.course.level === 'A2')),
    contentVersion: `${play.contentVersion.packageId}@${play.contentVersion.version}`,
    state,
    ...(c.schemaVersion !== 1
      ? {
          view: {
            ...supportLesson(
              c.manifest.id,
              state.sceneId,
              supportGrammar(c, state.sceneId, view!),
              [
                ...c.scenes.flatMap((scene) =>
                  scene.exercise
                    ? scene.choices
                        .filter((choice) => choice.id === scene.exercise!.correct)
                        .map((choice) => choice.label)
                    : [],
                ),
                ...((c.schemaVersion === 4 || c.schemaVersion === 5 || (c.schemaVersion === 6 || (c.schemaVersion === 7 || c.schemaVersion === 8)))
                  ? c.lesson.reviewTemplates.map((template) => template.answer)
                  : []),
              ],
            ),
            studySummary:
              c.scenes.some((scene) => scene.id === state.sceneId && scene.terminal) &&
              !state.flags['review.only']
                ? {
                    topics: lesson ? lessonStudy(lesson.slug, c).topics : undefined,
                    grammar: lessonChatPractice(c).grammar.map((rule) => ({
                      key: rule.skillId,
                      title: rule.title,
                    })),
                    vocabulary: c.lesson.notes
                      .filter((note) => note.kind === 'word')
                      .map((note) => ({ key: note.key, word: note.title, meaning: note.meaning })),
                    wordCount: c.lesson.notes.filter((note) => note.kind === 'word').length,
                  }
                : undefined,
            speech,
            speechPending:(c.schemaVersion===8||c.schemaVersion===7&&c.manifest.language==='en')&&view?.layout==='line'&&!speech,
          },
        }
      : {}),
  };
}
export function assertMutablePlay(play: Awaited<ReturnType<typeof ownedPlay>>) {
  if (play.historyOnly) throw new ApiError(409,'HISTORY_ONLY','Это сохранение доступно только для просмотра. Откройте актуальную главу на странице курса.');
  if (archivedPackageIds.has(play.contentVersion.packageId))
    throw new ApiError(
      409,
      'EDITION_ARCHIVED',
      'Это архив прежней редакции. История и материалы доступны для чтения; новая редакция начинается отдельно.',
    );
}
