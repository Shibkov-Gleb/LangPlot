// V8 compatibility: existing editions retain their original behavior.
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import {
  PlayablePackage,
  GameState,
  Language,
  Level,
  languageNames,
  validatePackage,
  decisionFlag,
  StudyGuide,
  type StudyTopics,
  type CourseLesson,
  type CourseResponse,
} from '@langplot/shared';
import { db } from './db.js';
import { ApiError } from './errors.js';
import {courseEditions,readableEditions,editionData} from './course-editions.js';

const outline = z.array(
  z.object({
    language: Language,
    level: Level,
    title: z.string().min(1),
    edition: z.string().default('legacy'),
    prologue: z.boolean().default(false),
    sections: z.array(
      z.object({
        title: z.string().min(1),
        lessons: z.array(
          z.union([
            z
              .object({
                number: z.number().int().positive(),
                slug: z.string().regex(/^[a-z][a-z0-9-]*$/),
                routes: z
                  .array(
                    z.object({
                      route: z.enum(['D', 'F']),
                      slug: z.string().regex(/^[a-z][a-z0-9-]*$/),
                    }),
                  )
                  .optional(),
              })
              .strict(),
            z
              .object({
                number: z.number().int().positive(),
                title: z.string().min(1),
                variants: z.array(z.string()).optional(),
              })
              .strict(),
          ]),
        ),
      }),
    ),
  }),
);
function readContent(path: string): unknown {
  return JSON.parse(readFileSync(new URL('../../../content/' + path, import.meta.url), 'utf8'));
}
export const courses = outline.parse(readContent('courses/catalog.json'));
for(const entry of courseEditions){
 if(entry.active||process.env.LANGPLOT_COURSE_PREVIEW==='all'||process.env.LANGPLOT_COURSE_PREVIEW?.split(',').includes(entry.id)){
  const raw=editionData(entry,'catalog');if(!raw)continue;
  const edition=outline.parse([raw])[0]!;
  const index=courses.findIndex(c=>c.language===entry.language&&c.level===entry.level);courses[index]=edition;
 }
}
export const archiveCourses=outline.parse([
 ...[...new Set(courseEditions.map(e=>e.language+'-'+e.level.toLowerCase()))].map(key=>readContent('courses/'+key+'-legacy-catalog.json')),
 ...courseEditions.filter(e=>(e.archived&&!e.active)||(e.active&&!courses.some(c=>c.edition===e.id))).flatMap(e=>{const raw=editionData(e,'catalog');return raw?[raw]:[]}),
]);
const studyGuides = ['en', 'de', 'es'].flatMap((language) =>
  ['a1', 'a2', 'b1'].map((level) =>
    StudyGuide.parse(readContent('courses/' + language + '-' + level + '-study-guide.json')),
  ),
);
const lessonTopics = new Map(studyGuides.flatMap((guide) => Object.entries(guide.lessons)));
const editionGuides=readableEditions.flatMap(e=>{const raw=editionData(e,'study-guide');return raw?[StudyGuide.parse(raw)]:[]});
for(const editionGuide of editionGuides)for(const[slug,topics]of Object.entries(editionGuide.lessons))lessonTopics.set(slug,topics);
const grammarGuides = new Map(
  studyGuides.flatMap((guide) => guide.grammar.map((g) => [g.key, g] as const)),
);
const scopedGuides = new Map([...studyGuides,...editionGuides].flatMap(guide=>Object.entries(guide.lessons).map(([slug,entry])=>[slug,entry.grammarKeys.map(key=>guide.grammar.find(g=>g.key===key)!)] as const)));
export function lessonStudy(slug: string, pinned?: PlayablePackage) {
  const entry = lessonTopics.get(slug);
  if (!entry) return {};
  const guides = (pinned?.schemaVersion===6||(pinned?.schemaVersion === 7 || pinned?.schemaVersion === 8)) ? pinned.lesson.grammarGuides : scopedGuides.get(slug) ?? entry.grammarKeys.map((key) => grammarGuides.get(key)!);
  const topics: StudyTopics = {
    grammar: [...new Set(guides.map((g) => g.title))],
    vocabulary: entry.vocabulary,
  };
  return { topics, grammarGuides: guides };
}
type Course = (typeof courses)[number];
export type ReadyLesson = {
  slug: string;
  number: number;
  course: Course;
  content: PlayablePackage;
  route?: 'D' | 'F';
  archived?: boolean;
};
export const readyLessons = new Map<string, ReadyLesson>();
export const archivedLessons = new Map<string, ReadyLesson>();
const packageIds = new Set<string>();
const courseKeys = new Set<string>();
for (const course of [...courses, ...archiveCourses]) {
  const archived = archiveCourses.includes(course);
  if (
    archived &&
    courses.some(
      (c) =>
        c.language === course.language && c.level === course.level && c.edition === course.edition,
    )
  )
    continue;
  const key = course.language + '/' + course.level;
  if (!archived && courseKeys.has(key)) throw new Error('Повтор курса ' + key);
  if (!archived) courseKeys.add(key);
  let previousNumber = 0;
  for (const section of course.sections) {
    for (const entry of section.lessons) {
      if (entry.number <= previousNumber) throw new Error('Неверный порядок уроков ' + key);
      previousNumber = entry.number;
      if (!('slug' in entry)) continue;
      for (const variant of entry.routes ?? [{ slug: entry.slug, route: undefined }]) {
        const source = readContent('lessons/' + variant.slug + '.json');
        const report = validatePackage(source);
        if (!report.valid) throw new Error(entry.slug + ': ' + report.errors.join('; '));
        const content = PlayablePackage.parse(source);
        if (
          content.manifest.language !== course.language ||
          content.manifest.level !== course.level ||
          readyLessons.has(variant.slug) ||
          packageIds.has(content.manifest.id)
        )
          throw new Error('Урок не соответствует каталогу: ' + entry.slug);
        (archived ? archivedLessons : readyLessons).set(variant.slug, {
          slug: variant.slug,
          number: entry.number,
          course,
          content,
          route: variant.route,
          archived,
        });
        packageIds.add(content.manifest.id);
      }
    }
  }
}

export const allLessons = new Map([...readyLessons, ...archivedLessons]);
export const archivedPackageIds = new Set(
  [...archivedLessons.values()].map((l) => l.content.manifest.id),
);
export function getLesson(slug: string) {
  const lesson = allLessons.get(slug);
  if (!lesson) throw new ApiError(404, 'LESSON_NOT_FOUND', 'Урок не найден.');
  return lesson;
}
export function currentLastRow(){
 const lesson=[...readyLessons.values()].find(l=>l.course.language==='en'&&l.course.level==='A2'&&l.number===1);
 if(!lesson)throw new ApiError(404,'LESSON_NOT_FOUND','Первый урок пока недоступен.');
 return lesson;
}
export function isCourseFinale(lesson: ReadyLesson) {
  return lesson.course.sections.at(-1)?.lessons.at(-1)?.number === lesson.number;
}
export function getCourse(language: string, level: string): Course {
  const lang = Language.safeParse(language),
    lv = Level.safeParse(level.toUpperCase());
  if (!lang.success || !lv.success) throw new ApiError(404, 'COURSE_NOT_FOUND', 'Курс не найден.');
  return (
    courses.find((c) => c.language === lang.data && c.level === lv.data) ?? {
      language: lang.data,
      level: lv.data,
      title: languageNames[lang.data] + ' · ' + lv.data,
      edition: 'legacy',
      prologue: false,
      sections: [],
    }
  );
}

type SavedRun = {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  finished: boolean;
  content: PlayablePackage;
  flags: Record<string, boolean>;
};
type LessonHistory = { latest?: SavedRun; completed?: SavedRun };
export async function readCourseHistory(lessons: ReadyLesson[], userId?: string) {
  const history = new Map<string, LessonHistory>();
  if (!userId || !lessons.length) return history;
  const versions = await db.contentVersion.findMany({
    where: {
      packageId: { in: lessons.map((l) => l.content.manifest.id) },
      plays: { some: { userId } },
    },
    select: {
      packageId: true,
      data: true,
      plays: {
        where: { userId, historyOnly:false },
        select: { id: true, state: true, createdAt: true, updatedAt: true },
        orderBy: { runNumber: 'desc' },
      },
    },
  });
  for (const version of versions) {
    const content = PlayablePackage.parse(version.data);
    const terminalIds = new Set(content.scenes.filter((s) => s.terminal).map((s) => s.id));
    const entry = history.get(version.packageId) ?? {};
    for (const play of version.plays) {
      const run: SavedRun = {
        ...play,
        finished: terminalIds.has(GameState.parse(play.state).sceneId),
        content,
        flags: GameState.parse(play.state).flags,
      };
      if (!entry.latest || run.createdAt > entry.latest.createdAt) entry.latest = run;
      if (run.finished && (!entry.completed || run.updatedAt > entry.completed.updatedAt))
        entry.completed = run;
    }
    history.set(version.packageId, entry);
  }
  return history;
}
export async function inheritedFlags(lesson: ReadyLesson, userId: string) {
  if (lesson.content.schemaVersion === 2) return {};
  const companion = lesson.course.edition==='legacy'&&lesson.course.language === 'en' && ['A1', 'B1'].includes(lesson.course.level);
  const preceding = [...readyLessons.values()]
    .filter(
      (l) =>
        l.course === lesson.course &&
        l.number < lesson.number &&
        (!companion ||
          l.number === lesson.number - 1 ||
          (lesson.course.level === 'B1' &&
            [1, 96, 168, 180, 190, 228, 252, 282].includes(l.number))),
    )
    .sort((a, b) => a.number - b.number);
  const history = await readCourseHistory(preceding, userId);
  const routeSources = preceding
    .filter((l) => l.route || l.number === 30)
    .map((l) => ({ lesson: l, run: history.get(l.content.manifest.id)?.completed }))
    .filter((x) => x.run)
    .sort((a, b) => b.run!.updatedAt.getTime() - a.run!.updatedAt.getTime());
  const selectedRoute = lesson.route ?? (routeSources[0]?.run?.flags['story.route-f'] ? 'F' : 'D');
  const flags: Record<string, boolean> = {};
  if (lesson.course.language === 'en' && lesson.course.level === 'B1') {
    const first =
      lesson.number === 1
        ? (await readCourseHistory([lesson], userId)).get(lesson.content.manifest.id)?.latest
        : history.get([...allLessons.values()].find(l=>l.course===lesson.course&&l.number===1)!.content.manifest.id)?.completed;
    Object.assign(
      flags,
      first
        ? Object.fromEntries(Object.entries(first.flags).filter(([key]) => key.startsWith('a2.')))
        : await a2Memory(userId),
    );
  }
  for (const prior of preceding) {
    if (prior.route && prior.route !== selectedRoute) continue;
    const completed = history.get(prior.content.manifest.id)?.completed;
    if (!completed) continue;
    const exports =
      (completed.content.schemaVersion === 4 || completed.content.schemaVersion === 5 || (completed.content.schemaVersion === 6 || (completed.content.schemaVersion === 7 || completed.content.schemaVersion === 8)))
        ? [decisionFlag(completed.content), ...completed.content.lesson.exportFlags]
        : [decisionFlag(completed.content)];
    for (const key of exports) {
      if (lesson.content.lesson.carryFlags.includes(key) && completed.flags[key] !== undefined) {
        flags[key] = completed.flags[key]!;
        flags['known.' + key] = true;
      }
    }
  }
  return {
    ...flags,
    ...((lesson.content.schemaVersion === 4 || lesson.content.schemaVersion === 5 || (lesson.content.schemaVersion === 6 || (lesson.content.schemaVersion === 7 || lesson.content.schemaVersion === 8))) ? lesson.content.lesson.initialFlags : {}),
  };
}
async function a2Memory(userId: string): Promise<Record<string, boolean>> {
  const finales=[...allLessons.values()].filter(l=>l.course.language==='en'&&l.course.level==='A2'&&isCourseFinale(l));
  const completed=[...(await readCourseHistory(finales,userId)).values()].flatMap(h=>h.completed?[h.completed]:[]).sort((a,b)=>b.updatedAt.getTime()-a.updatedAt.getTime())[0];
  const flags = completed?.flags;
  if (!flags)
    return {
      'a2.owen-alive': true,
      'a2.owen-injured': false,
      'a2.copy': true,
      'a2.ada': true,
      'a2.families': true,
      'a2.public': true,
      'a2.nickname': true,
    };
  const known:Record<string,boolean>={};
  for(const [source,target]of [['owen.alive','a2.owen-alive'],['e24.a','a2.copy'],['e21.a','a2.ada'],['story.route-f','a2.families'],['ending.h','a2.public'],['e90.a','a2.nickname']])
    if(typeof flags[source!]==='boolean')known[target!]=flags[source!]!;
  if(flags['owen.alive']===false)known['a2.owen-injured']=false;
  else if(flags['owen.alive']===true&&typeof flags['e55.a']==='boolean'&&typeof flags['e65.a']==='boolean')known['a2.owen-injured']=flags['e55.a']===false&&flags['e65.a']===true;
  return known;
}

export function lessonAvailability(lesson: ReadyLesson, completed: Set<string>, staff = false) {
  if (staff) return { locked: false };
  for (const entry of lesson.course.sections
    .flatMap((section) => section.lessons)
    .filter((entry) => entry.number < lesson.number)
    .sort((a, b) => a.number - b.number)) {
    const variants =
      'slug' in entry
        ? (entry.routes?.filter((route) => !lesson.route || route.route === lesson.route) ?? [
            { slug: entry.slug },
          ])
        : [];
    if (!variants.some((variant) => completed.has(getLesson(variant.slug).content.manifest.id)))
      return { locked: true, lockReason: 'Сначала завершите урок ' + entry.number + '.' };
  }
  return { locked: false };
}

export function courseDetails(
  course: Course,
  history: Map<string, LessonHistory>,
  staff = false,
): CourseResponse {
  const completedPackages = new Set(
    [...history.entries()].filter(([, entry]) => entry.completed).map(([id]) => id),
  );
  return {
    language: course.language,
    level: course.level,
    title: course.title,
    edition: course.edition,
    ...((course.language==='en'&&courseEditions.some(e=>e.id===course.edition&&!e.active))?{preview:'Предпросмотр новой редакции. Часть озвучки ещё не готова. Прежние прохождения и записи сохранены.'}:{}),
    archiveAvailable: [...archivedLessons.values()].some(
      (l) => l.course.language === course.language && l.course.level === course.level,
    ),
    lessons: course.sections.flatMap((section) =>
      section.lessons.map((entry): CourseLesson => {
        if (!('slug' in entry))
          return {
            ...entry,
            section: section.title,
            slug: null,
            status: 'planned',
            theoryOpen: false,
            completed: false,
            locked: true,
            replayFrom: null,
          };
        const lesson = getLesson(entry.slug),
          progress = history.get(lesson.content.manifest.id);
        const access = lessonAvailability(lesson, completedPackages, staff);
        const routeLessons = entry.routes?.map((v) => {
          const l = getLesson(v.slug),
            p = history.get(l.content.manifest.id);
          const access = lessonAvailability(l, completedPackages, staff);
          return {
            number: entry.number,
            title: l.content.manifest.title,
            slug: v.slug,
            topics: lessonStudy(v.slug).topics,
            route: v.route,
            status: p?.latest
              ? p.latest.finished
                ? ('finished' as const)
                : ('active' as const)
              : ('ready' as const),
            ...access,
            completed: !!p?.completed,
            theoryOpen: !access.locked || !!p?.completed,
            replayFrom: p?.latest?.finished ? p.latest.id : null,
          };
        });
        return {
          number: entry.number,
          title: lesson.content.manifest.title,
          slug: entry.slug,
          topics: lessonStudy(entry.slug).topics,
          section: section.title,
          status: progress?.latest ? (progress.latest.finished ? 'finished' : 'active') : 'ready',
          ...access,
          completed: !!progress?.completed,
          theoryOpen: !access.locked || !!progress?.completed,
          replayFrom: progress?.latest?.finished ? progress.latest.id : null,
          ...(routeLessons
            ? {
                routeLessons,
                theoryOpen: routeLessons.some((l) => l.theoryOpen),
                completed: routeLessons.some((l) => l.completed),
                locked: routeLessons.every((l) => l.locked),
                status: routeLessons.some((l) => l.status === 'active')
                  ? 'active'
                  : routeLessons.some((l) => l.status === 'finished')
                    ? 'finished'
                    : 'ready',
              }
            : {}),
        };
      }),
    ),
  };
}
export function materialInfo(lesson: ReadyLesson, content: PlayablePackage) {
  return {
    language: lesson.course.language,
    level: lesson.course.level,
    title: lesson.course.title,
    slug: lesson.slug,
    number: lesson.number,
    lessonTitle: content.manifest.title,
    edition: lesson.course.edition,
    archived: !!lesson.archived,
  };
}
