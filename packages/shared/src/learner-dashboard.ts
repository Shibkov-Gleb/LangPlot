import { z } from 'zod';
import { Language, Level, Email, ProfileResponse } from './contracts';
import { MyCoursesResponse, MaterialsResponse } from './courses';
export const LearnerMaterialsResponse = z.object({
  lessons: z.array(
    MaterialsResponse.shape.lessons.element.extend({
      edition: z.string().optional(),
      archived: z.boolean().optional(),
    }),
  ),
});
export type LearnerMaterialsResponse = z.infer<typeof LearnerMaterialsResponse>;

export const DashboardFilter = z
  .object({ language: Language.optional(), level: Level.optional() })
  .strict();
export const LearnerProgressResponse = z.object({
  courses: MyCoursesResponse.shape.courses,
  selected: z.object({ language: Language, level: Level }).nullable(),
  summary: z.object({
    completed: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
    words: z.number().int().nonnegative(),
    grammar: z.number().int().nonnegative(),
    answers: z.number().int().nonnegative(),
    correct: z.number().int().nonnegative(),
    repeatedAnswers: z.number().int().nonnegative(),
    guidedAnswers: z.number().int().nonnegative(),
    studyDays: z.number().int().nonnegative(),
    streak: z.number().int().nonnegative(),
  }),
  activity: z.array(z.object({ date: z.string(), actions: z.number().int().nonnegative() })),
  skills: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      attempts: z.number().int().positive(),
      correct: z.number().int().nonnegative(),
      recentCorrect: z.number().int().nonnegative(),
      recentAttempts: z.number().int().positive(),
      slug: z.string(),
    }),
  ),
  archiveLessons: z.number().int().nonnegative(),
});
export type LearnerProgress = z.infer<typeof LearnerProgressResponse>;

export const PasswordRecoveryInput = z.object({ email: Email }).strict();
export const PasswordRecoveryStatus = z.object({ available: z.boolean() });
export const RecoveryRequired = z.object({ passwordChangeRequired: z.literal(true) });
export const LoginResponse = z.union([ProfileResponse, RecoveryRequired]);
export const NewPasswordInput = z
  .object({ password: z.string().min(6).max(128), confirmation: z.string().min(6).max(128) })
  .strict()
  .refine((v) => v.password === v.confirmation, {
    message: 'Пароли не совпадают',
    path: ['confirmation'],
  });
export const ChangePasswordInput = z
  .object({
    currentPassword: z.string().min(1).max(128),
    password: z.string().min(6).max(128),
    confirmation: z.string().min(6).max(128),
  })
  .strict()
  .refine((v) => v.password === v.confirmation, {
    message: 'Пароли не совпадают',
    path: ['confirmation'],
  });
