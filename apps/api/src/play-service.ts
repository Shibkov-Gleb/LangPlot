import { ContentPackage, GameState, lessonView } from '@langplot/shared';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { sceneSpeech } from './voiceover.js';
import { supportLesson } from './language-support.js';
export async function ownedPlay(id: string, userId: string) {
  const play = await db.playthrough.findFirst({
    where: { id, userId },
    include: { contentVersion: true },
  });
  if (!play) throw new ApiError(404, 'PLAY_NOT_FOUND', 'Прохождение не найдено.');
  return play;
}
export function playDto(play: Awaited<ReturnType<typeof ownedPlay>>) {
  const c = ContentPackage.parse(play.contentVersion.data),
    state = GameState.parse(play.state);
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
            ...supportLesson(c.manifest.id, state.sceneId, lessonView(c, state), [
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
            ]),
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
