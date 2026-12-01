import { z } from 'zod';
import { ChatPractice } from './chat-practice';
import { StudyTopics } from './study-guide';

export const GrammarRange = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  note: z.string(),
});
export const LessonSummary = z.object({
  topics: StudyTopics.optional(),
  grammar: z.array(z.object({ key: z.string(), title: z.string() })),
  vocabulary: z.array(z.object({ key: z.string(), word: z.string(), meaning: z.string() })),
  wordCount: z.number().int().nonnegative(),
});

export const LessonPhase = z.enum([
  'arrival',
  'dialogue',
  'grammar',
  'ticket',
  'reading',
  'practice',
  'phone',
  'end',
]);
export const SceneLayout = z.enum([
  'arrival',
  'line',
  'task',
  'choice',
  'reading',
  'phone',
  'end',
  'gate',
  'branch',
]);
export const LessonNote = z
  .object({
    key: z.string().min(1).max(80),
    kind: z.enum(['word', 'grammar']),
    title: z.string().min(1).max(120),
    meaning: z.string().min(1).max(600),
    example: z.string().max(300).optional(),
  })
  .strict();
export const Mark = z
  .object({ text: z.string().min(1).max(180), note: z.string().max(80) })
  .strict();
export const LessonView = z.object({
  title: z.string(),
  interaction:z.enum(['last-row']).optional(),
  phase: LessonPhase,
  layout: SceneLayout,
  text: z.string(),
  translation: z.string().optional(),
  speaker: z.string().optional(),
  backdrop: z.string(),
  ambience: z.string().optional(),
  cue: z.string().optional(),
  speech: z
    .string()
    .regex(/^\/assets\/voices\/(?:en|de|es)-(?:a1|a2|b1)(?:-gemini)?\/[a-f0-9]{24}\.mp3$/)
    .optional(),
  dimLights: z.boolean().optional(),
  speechPending: z.boolean().optional(),
  portrait: z.string().optional(),
  notes: z.array(LessonNote),
  marks: z.array(Mark),
  grammarMarks: z.array(GrammarRange).optional(),
  grammarPreview: z.array(LessonNote).optional(),
  studySummary: LessonSummary.optional(),
  choices: z.array(z.object({ id: z.string(), label: z.string(), translation: z.string().optional() })),
  step: z.number(),
  steps: z.number(),
  taskNumber: z.number().optional(),
  taskTotal: z.number().optional(),
  artifact: z.enum(['ticket', 'poster']).optional(),
  phoneAvailable: z.boolean(),
  phoneMode:z.enum(['live','history']).optional(),
  phoneHistory:z.object({label:z.string(),ownerName:z.string(),messages:z.array(z.object({from:z.enum(['contact','player']),text:z.string(),translation:z.string().optional()}))}).optional(),
  phonePractice: ChatPractice.optional(),
  postReview: z.boolean().optional(),
  caption: z.string().optional(),
  learningSupport: z.object({ model: z.string(), translation: z.string(), explanation: z.string(), mode: z.enum(['supported', 'recall']) }).optional(),
  practiceHint: z.string().optional(),
  answerExplanation: z.object({text:z.string(),translation:z.string(),explanation:z.string(),correct:z.boolean()}).optional(),
  phoneSupport: z.object({ mode: z.enum(['guided','free']), openingTranslation: z.string(), replies: z.array(z.object({text:z.string(),translation:z.string()})), patterns:z.array(z.string()) }).optional(),
  contact: z.object({ name: z.string(), role: z.string(), context: z.string() }).optional(),
  presentation: z
    .object({
      location: z.string(),
      time: z.string(),
      duration: z.string(),
      finishTitle: z.string(),
    })
    .optional(),
});
export type LessonView = z.infer<typeof LessonView>;
export type LessonNote = z.infer<typeof LessonNote>;
export const RunList = z.object({
  course: z
    .object({
      language: z.enum(['en', 'de', 'es']),
      level: z.string(),
      title: z.string(),
      number: z.number().int().positive(),
      finale: z.boolean().optional(),
      edition: z.string().optional(),
      archived: z.boolean().optional(),
      nextLesson: z.object({ slug: z.string(), title: z.string() }).optional(),
    })
    .optional(),
  runs: z.array(
    z.object({
      id: z.string(),
      runNumber: z.number(),
      finished: z.boolean(),
      ticket: z.enum(['lev', 'owen']).nullable(),
      decision: z.string().nullable().optional(),
    }),
  ),
});
