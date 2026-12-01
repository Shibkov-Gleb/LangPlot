import { z } from 'zod';
import { LEGAL_VERSION } from './legal';

export const PROJECT_EMAIL = 'langplot@mail.ru';
export const SupportCategory = z.enum([
  'FEEDBACK',
  'TECHNICAL',
  'CONTENT',
  'ACCOUNT',
  'PRIVACY',
  'OTHER',
]);
export const supportCategoryNames = {
  FEEDBACK: 'Отзыв или предложение',
  TECHNICAL: 'Техническая проблема',
  CONTENT: 'Вопрос об уроках',
  ACCOUNT: 'Аккаунт и доступ',
  PRIVACY: 'Персональные данные',
  OTHER: 'Другое',
} as const;
export const SupportStatus = z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED']);
export const supportStatusNames = {
  NEW: 'Новое',
  IN_PROGRESS: 'В работе',
  RESOLVED: 'Решено',
} as const;
export const SupportText = z.string().trim().min(10, 'Напишите не менее 10 символов.').max(10000);
export const SupportInput = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    category: SupportCategory,
    subject: z
      .string()
      .trim()
      .min(3)
      .max(160)
      .refine((s) => !/[\r\n]/.test(s)),
    text: SupportText,
    consent: z.literal(true),
    legalVersion: z.literal(LEGAL_VERSION),
    requestId: z.string().uuid(),
  })
  .strict();
export const SupportReply = z.object({ text: SupportText, requestId: z.string().uuid() }).strict();
export const SupportFilter = z
  .object({
    status: SupportStatus.optional(),
    category: SupportCategory.optional(),
    search: z.string().trim().max(200).default(''),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict();
export const SupportTicketSummary = z.object({
  id: z.string().uuid(),
  subject: z.string(),
  email: z.string(),
  category: SupportCategory,
  status: SupportStatus,
  userId: z.string(),
  userName: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export const SupportMailStatus = z.enum(['PENDING', 'PROCESSING', 'ACCEPTED', 'FAILED', 'UNKNOWN']);
export const SupportMessage = z.object({
  id: z.string().uuid(),
  text: z.string(),
  kind: z.enum(['USER', 'STAFF']),
  author: z.string(),
  createdAt: z.string(),
  mailStatus: SupportMailStatus.nullable(),
});
export const SupportDetail = z.object({
  ticket: SupportTicketSummary,
  messages: z.array(SupportMessage),
});
export const SupportList = z.object({
  tickets: z.array(SupportTicketSummary),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  emailConfigured: z.boolean(),
});
export const SupportStatusInput = z.object({ status: SupportStatus }).strict();
export type SupportDetail = z.infer<typeof SupportDetail>;
export type SupportTicketSummary = z.infer<typeof SupportTicketSummary>;
export type SupportCategory = z.infer<typeof SupportCategory>;
