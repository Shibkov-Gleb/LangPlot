import type { StoryRun } from './story';
export type TimedStoryRun = StoryRun & { id: string; createdAt: Date; updatedAt: Date };
const progressed = (run: TimedStoryRun) =>
  run.state.sceneId !== run.content.entrySceneId || run.state.visited.length > 1;
const finished = (run: TimedStoryRun) =>
  run.content.scenes.some((scene) => scene.terminal && scene.id === run.state.sceneId);
const routeOf = (run: TimedStoryRun) => run.route ?? (run.state.flags['story.route-f'] ? 'F' : 'D');

// A journal describes one observed chronology. Later replays and another route
// must not rewrite a character's past or leak into an old saved chapter.
export function selectStoryTimeline(
  all: TimedStoryRun[],
  selected?: TimedStoryRun,
): { runs: TimedStoryRun[]; route?: 'D' | 'F' } {
  const runs = all.filter((run) => !run.state.flags['review.only']);
  if (selected?.state.flags['review.only']) {
    const earlier = runs.filter(
      (run) => run.number <= selected.number && run.updatedAt <= selected.createdAt,
    );
    const original = earlier
      .filter((run) => run.number === selected.number && finished(run))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];
    return selectStoryTimeline(earlier, original);
  }
  const routeSource =
    selected ??
    runs
      .filter((run) => run.route && progressed(run))
      .sort(
        (a, b) =>
          b.updatedAt.getTime() - a.updatedAt.getTime() ||
          b.createdAt.getTime() - a.createdAt.getTime(),
      )[0] ??
    [...runs].sort(
      (a, b) => b.number - a.number || b.createdAt.getTime() - a.createdAt.getTime(),
    )[0];
  const route = routeSource ? routeOf(routeSource) : 'D';
  const firstRoute = Math.min(...runs.filter((run) => run.route).map((run) => run.number));
  const samePath = (run: TimedStoryRun) => run.number < firstRoute || routeOf(run) === route;
  const frontier =
    selected ??
    runs
      .filter(samePath)
      .sort((a, b) => b.number - a.number || b.createdAt.getTime() - a.createdAt.getTime())[0];
  if (!frontier) return { runs: [], route: undefined };
  const previous = runs
    .filter(
      (run) =>
        samePath(run) &&
        run.number < frontier.number &&
        run.updatedAt <= frontier.createdAt &&
        finished(run),
    )
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  const chapters = new Map<number, TimedStoryRun>();
  for (const run of previous) if (!chapters.has(run.number)) chapters.set(run.number, run);
  return {
    runs: [...chapters.values()].sort((a, b) => a.number - b.number).concat(frontier),
    route: frontier.number >= firstRoute ? route : undefined,
  };
}
