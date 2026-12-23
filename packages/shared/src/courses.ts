import { z } from 'zod';
import { Language, Level } from './contracts';
import { LessonNote } from './lesson-view';
import type { PlayablePackage } from './content';
import { GrammarGuide, StudyTopics } from './study-guide';

export const freeLessonCount = 3;
export const freeChatLimit = 3;
export const accessKind = z.enum(['guest','free','full']);
const courseIdentity = z.object({ language: Language, level: Level, title: z.string(), edition: z.string().optional(), archived: z.boolean().optional() });
const courseLesson = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  slug: z.string().nullable(),
  section: z.string().optional(),
  variants: z.array(z.string()).optional(),
  status: z.enum(['planned', 'ready', 'active', 'finished']),
  theoryOpen: z.boolean(),
  completed: z.boolean(),
  locked: z.boolean(),
  lockReason: z.string().optional(),
  gate:z.enum(['register','subscribe']).optional(),
  replayFrom: z.string().nullable(),
  topics: StudyTopics.optional(),
});
export const CourseLesson = courseLesson.extend({
  routeLessons: z.array(courseLesson.extend({ route: z.enum(['D', 'F']) })).optional(),
});
export type CourseLesson = z.infer<typeof CourseLesson>;
export const CourseResponse = courseIdentity.extend({ access:accessKind.optional(), lessons: z.array(CourseLesson), archiveAvailable: z.boolean().optional(), preview:z.string().optional() });
export type CourseResponse = z.infer<typeof CourseResponse>;
export const MyCoursesResponse = z.object({
  access:accessKind.optional(),
  courses: z.array(
    courseIdentity.extend({
      completedLessons: z.number().int().nonnegative(),
      totalLessons: z.number().int().positive(),
      progress: z.number().int().min(0).max(100),
      continueLesson: z
        .object({
          slug: z.string(),
          title: z.string(),
          number: z.number().int().positive(),
          started: z.boolean(),
        })
        .nullable(),
    }),
  ),
});
export type MyCoursesResponse = z.infer<typeof MyCoursesResponse>;
const materialLesson = courseIdentity.extend({
  slug: z.string(),
  number: z.number().int().positive(),
  lessonTitle: z.string(),
});
export const MaterialsResponse = z.object({ lessons: z.array(materialLesson) });
export type MaterialsResponse = z.infer<typeof MaterialsResponse>;
export const TheoryResponse = materialLesson.extend({
  completed: z.boolean(),
  locked: z.boolean(),
  lockReason: z.string().optional(),
  notes: z.array(LessonNote),
  topics: StudyTopics.optional(),
  grammarGuides: z.array(GrammarGuide).default([]),
});
export type TheoryResponse = z.infer<typeof TheoryResponse>;
export const ArchiveCourseResponse = courseIdentity.extend({
  lessons: z.array(z.object({slug:z.string(),number:z.number(),title:z.string(),edition:z.string().default('legacy'),runs:z.array(z.object({id:z.string(),runNumber:z.number(),finished:z.boolean(),updatedAt:z.string()}))})),
});
export const ArchivePlayResponse = courseIdentity.extend({
  id:z.string(),slug:z.string(),number:z.number(),lessonTitle:z.string(),runNumber:z.number(),
  decisions:z.array(z.string()),chatAvailable:z.boolean(),contact:z.object({name:z.string(),role:z.string(),context:z.string()}).optional(),
});

export function theoryNotes(content: PlayablePackage): LessonNote[] {
  const examples = new Map<string, string>();
  for (const scene of content.scenes) {
    if (scene.text.includes('____')) continue;
    for (const mark of scene.marks) {
      if (examples.has(mark.note)) continue;
      const sentence = scene.text
        .match(/[^.!?]+(?:[.!?]+|$)/g)
        ?.find((part) => part.includes(mark.text));
      if (sentence && sentence.trim().length <= 300) examples.set(mark.note, sentence.trim());
    }
  }
  return content.lesson.notes.map((note) => ({
    ...note,
    example: note.example ?? examples.get(note.key),
  }));
}
