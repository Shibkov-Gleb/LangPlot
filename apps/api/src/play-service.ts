import {
  ContentPackage,
  GameState,
  lessonView,
  lessonChatPractice,
  type Role,
} from '@langplot/shared';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { sceneSpeech } from './voiceover.js';
import { supportLesson, supportGrammar } from './language-support.js';
import { readyLessons, lessonStudy } from './course-catalog.js';
import { assertPackageAccess } from './lesson-access.js';
export async function ownedPlay(id: string, userId: string, role: Role) {
  const play = await db.playthrough.findFirst({
    where: { id, userId },
    include: { contentVersion: true },
  });
  if (!play) throw new ApiError(404, 'PLAY_NOT_FOUND', 'Прохождение не найдено.');
  await assertPackageAccess(play.contentVersion.packageId, userId, role);
  return play;
}
export function playDto(play: Awaited<ReturnType<typeof ownedPlay>>) {
  const c = ContentPackage.parse(play.contentVersion.data),
    state = GameState.parse(play.state);
  const lesson = [...readyLessons.values()].find(
    (lesson) => lesson.content.manifest.id === c.manifest.id,
  );
  return {
    id: play.id,
    language: play.language,
    revision: play.revision,
    runNumber: play.runNumber,
    contentVersion: `${play.contentVersion.packageId}@${play.contentVersion.version}`,
    state,
    ...(c.schemaVersion !== 1
      ? {
          view: {
            ...supportLesson(
              c.manifest.id,
              state.sceneId,
              supportGrammar(c, state.sceneId, lessonView(c, state)),
              [
                ...c.scenes.flatMap((scene) =>
                  scene.exercise
                    ? scene.choices
                        .filter((choice) => choice.id === scene.exercise!.correct)
                        .map((choice) => choice.label)
                    : [],
                ),
                ...(c.schemaVersion === 4
                  ? c.lesson.reviewTemplates.map((template) => template.answer)
                  : []),
              ],
            ),
            studySummary:
              c.scenes.some((scene) => scene.id === state.sceneId && scene.terminal) &&
              !state.flags['review.only']
                ? {
                    topics: lesson ? lessonStudy(lesson.slug).topics : undefined,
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
            speech: sceneSpeech(
              c.manifest.language,
              c.manifest.level,
              c.scenes.find((scene) => scene.id === state.sceneId),
            ),
          },
        }
      : {}),
  };
}
