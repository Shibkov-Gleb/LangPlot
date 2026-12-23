import { ContentPackage, GameState, lessonContact } from '@langplot/shared';
import { db } from './db.js';
import { readyLessons } from './course-catalog.js';
import { observedStory, selectStoryMemory } from './chat-context.js';
import {editionForPackage} from './course-editions.js';

export async function storyMemory(
  userId: string,
  packageId: string,
  state: GameState,
  startedAt: Date,
  query: string,
) {
  const current = [...readyLessons.values()].find((l) => l.content.manifest.id === packageId);
  if (!current) return [];
  const route = current.route ?? (state.flags['story.route-f'] ? 'F' : 'D');
  const limitedKnowledge = !!editionForPackage(packageId)?.limitedKnowledge;
  const contact = lessonContact(current.content,state)?.id;
  const previous = [...readyLessons.values()].filter(
    (l) =>
      l.course === current.course && l.number < current.number && (!l.route || l.route === route),
  );
  if (!previous.length) return [];
  const runs = await db.playthrough.findMany({
    where: {
      userId,historyOnly:false,
      updatedAt: { lte: startedAt },
      contentVersion: { packageId: { in: previous.map((l) => l.content.manifest.id) } },
    },
    include: { contentVersion: true },
    orderBy: { updatedAt: 'desc' },
  });
  const seen = new Set<number>();
  const episodes = runs
    .flatMap((run) => {
      const lesson = previous.find((l) => l.content.manifest.id === run.contentVersion.packageId)!;
      if (seen.has(lesson.number)) return [];
      const content = ContentPackage.parse(run.contentVersion.data);
      const saved = GameState.parse(run.state);
      if (
        content.schemaVersion === 1 ||
        !content.scenes.some((s) => s.id === saved.sceneId && s.terminal)
      )
        return [];
      seen.add(lesson.number);
      return [
        {
          number: lesson.number,
          title: content.manifest.title,
          events: limitedKnowledge
            ? content.scenes.filter(s=>s.layout==='line'&&s.speakerId===contact&&saved.visited.includes(s.id)).map(s=>'Own observed line: '+s.text)
            : observedStory(content, saved),
        },
      ];
    })
    .sort((a, b) => a.number - b.number);
  return selectStoryMemory(episodes, query);
}
