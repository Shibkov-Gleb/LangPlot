import { GameState, PlayablePackage, LearnerProgressResponse, type Role } from '@langplot/shared';
import { db } from './db.js';
import * as catalog from './course-catalog.js';
const { readyLessons } = catalog;
// The catalogue, rather than an old package's draft flag, determines playable content.
const readableLessons =
  (catalog as { allLessons?: typeof readyLessons }).allLessons ?? readyLessons;
import { myCourses } from './my-courses.js';

const DAY = 86400000;
export function moscowDay(at: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  return ['year', 'month', 'day'].map((k) => parts.find((p) => p.type === k)!.value).join('-');
}
type Run = {
  id: string;
  packageId: string;
  content: PlayablePackage;
  state: unknown;
  createdAt: Date;
};
type Event = {
  id: string;
  playthroughId: string;
  fromScene: string | null;
  correct: boolean | null;
  kind: string;
  createdAt: Date;
};
type Lesson = { packageId: string; number: number; slug: string };

/** Score accepted exercises, never page visits, speculative LLM observations, or guided examples. */
export function summarizeLearning(
  runs: Run[],
  events: Event[],
  lessons: Lesson[],
  now = new Date(),
) {
  const byPackage = new Map(lessons.map((l) => [l.packageId, l]));
  const byRun = new Map(runs.map((r) => [r.id, r]));
  const completedNumbers = new Set<number>(),
    completedPackages = new Set<string>();
  const words = new Set<string>(),
    grammar = new Set<string>();
  for (const run of [...runs].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())) {
    const state = GameState.parse(run.state);
    if (
      state.flags['review.only'] ||
      !run.content.scenes.some((s) => s.id === state.sceneId && s.terminal)
    )
      continue;
    const lesson = byPackage.get(run.packageId);
    if (!lesson) continue;
    completedNumbers.add(lesson.number);
    if (completedPackages.has(run.packageId)) continue;
    completedPackages.add(run.packageId);
    for (const note of run.content.lesson.notes) {
      const key = note.title.trim().toLocaleLowerCase(run.content.manifest.language);
      (note.kind === 'word' ? words : grammar).add(key);
    }
  }
  const firstAnswers = new Set<string>(),
    guided = new Set<string>(),
    seenEvents = new Set<string>();
  const days = new Map<string, number>();
  const skills = new Map<
    string,
    { id: string; title: string; outcomes: boolean[]; slug: string }
  >();
  let answers = 0,
    correct = 0,
    repeatedAnswers = 0;
  for (const event of [...events].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
  )) {
    const run = byRun.get(event.playthroughId),
      lesson = run && byPackage.get(run.packageId);
    if (!run || !lesson || seenEvents.has(event.id) || event.createdAt > now) continue;
    seenEvents.add(event.id);
    const day = moscowDay(event.createdAt);
    days.set(day, (days.get(day) ?? 0) + 1);
    if (event.kind === 'guided-practice') {
      guided.add(run.id + ':' + event.fromScene);
      continue;
    }
    if (event.correct === null || !event.fromScene) continue;
    const exercise = run.content.scenes.find((s) => s.id === event.fromScene)?.exercise;
    const skillId =
      exercise?.skill ?? (event.fromScene.startsWith('review.') ? event.fromScene.slice(7) : null);
    if (!skillId) continue;
    const state = GameState.parse(run.state);
    const key = run.packageId + ':' + event.fromScene;
    if (
      firstAnswers.has(key) ||
      exercise?.review ||
      event.kind === 'review' ||
      state.flags['review.only']
    )
      repeatedAnswers++;
    else {
      firstAnswers.add(key);
      answers++;
      if (event.correct) correct++;
    }
    const title =
      run.content.learningObjectives.find((o) => o.id === skillId)?.description ??
      run.content.lesson.notes.find((n) => n.key === skillId)?.title ??
      'Практика: ' + run.content.manifest.title;
    const skill = skills.get(skillId) ?? { id: skillId, title, outcomes: [], slug: lesson.slug };
    skill.outcomes.push(event.correct);
    skill.slug = lesson.slug;
    skills.set(skillId, skill);
  }
  const today = moscowDay(now),
    anchor = new Date(today + 'T12:00:00+03:00');
  let streak = 0,
    cursor = new Date(anchor);
  if (!days.has(today)) cursor = new Date(cursor.getTime() - DAY);
  while (days.has(moscowDay(cursor))) {
    streak++;
    cursor = new Date(cursor.getTime() - DAY);
  }
  return {
    summary: {
      completed: completedNumbers.size,
      total: new Set(lessons.map((l) => l.number)).size,
      words: words.size,
      grammar: grammar.size,
      answers,
      correct,
      repeatedAnswers,
      guidedAnswers: guided.size,
      studyDays: days.size,
      streak,
    },
    activity: Array.from({ length: 7 }, (_, i) => {
      const date = moscowDay(new Date(anchor.getTime() - (6 - i) * DAY));
      return { date, actions: days.get(date) ?? 0 };
    }),
    skills: [...skills.values()]
      .map(({ outcomes, ...skill }) => ({
        ...skill,
        attempts: outcomes.length,
        correct: outcomes.filter(Boolean).length,
        recentAttempts: outcomes.slice(-5).length,
        recentCorrect: outcomes.slice(-5).filter(Boolean).length,
      }))
      .sort(
        (a, b) =>
          a.recentCorrect / a.recentAttempts - b.recentCorrect / b.recentAttempts ||
          b.attempts - a.attempts,
      ),
  };
}

export async function learnerProgress(
  user: { id: string; language: string; level: string; role: Role },
  filter: { language?: string; level?: string },
) {
  const { courses } = await myCourses(user.id, user.role === 'ADMIN' || user.role === 'SUPERADMIN');
  const selected =
    (filter.language || filter.level
      ? courses.find(
          (c) =>
            (!filter.language || c.language === filter.language) &&
            (!filter.level || c.level === filter.level),
        )
      : undefined) ??
    (!filter.language
      ? courses.find((c) => c.language === user.language && c.level === user.level)
      : undefined) ??
    courses[0];
  if (!selected)
    return LearnerProgressResponse.parse({
      courses,
      selected: null,
      ...summarizeLearning([], [], []),
      archiveLessons: 0,
    });
  const lessons = [...readyLessons.values()].filter(
    (l) => l.course.language === selected.language && l.course.level === selected.level,
  );
  const rows = await db.playthrough.findMany({
    where: {
      userId: user.id,
      contentVersion: {
        packageId: {
          in: [...readableLessons.values()]
            .filter(
              (l) => l.course.language === selected.language && l.course.level === selected.level,
            )
            .map((l) => l.content.manifest.id),
        },
      },
    },
    select: {
      id: true,
      state: true,
      createdAt: true,
      contentVersion: { select: { packageId: true, data: true } },
    },
  });
  const activeIds = new Set(lessons.map((l) => l.content.manifest.id));
  const parsed = rows.flatMap((r) => {
    const content = PlayablePackage.safeParse(r.contentVersion.data);
    if (!content.success) return [];
    return [
      {
        id: r.id,
        state: r.state,
        createdAt: r.createdAt,
        packageId: r.contentVersion.packageId,
        content: content.data,
      },
    ];
  });
  const runs = parsed.filter((r) => activeIds.has(r.packageId));
  const events = await db.playEvent.findMany({
    where: { playthroughId: { in: runs.map((r) => r.id) } },
    select: {
      id: true,
      playthroughId: true,
      fromScene: true,
      kind: true,
      correct: true,
      createdAt: true,
    },
  });
  const archiveLessons = new Set(
    parsed
      .filter(
        (r) =>
          !activeIds.has(r.packageId) &&
          !GameState.parse(r.state).flags['review.only'] &&
          r.content.scenes.some((s) => s.terminal && s.id === GameState.parse(r.state).sceneId),
      )
      .map((r) => r.packageId),
  ).size;
  return LearnerProgressResponse.parse({
    courses,
    selected: { language: selected.language, level: selected.level },
    ...summarizeLearning(
      runs,
      events,
      lessons.map((l) => ({ packageId: l.content.manifest.id, number: l.number, slug: l.slug })),
    ),
    archiveLessons,
  });
}
