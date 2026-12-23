import { z } from 'zod';
import { Language } from './contracts';
export const CampaignTag = z.string().regex(/^[\p{L}\p{N}_.~-]{1,96}$/u);
export const VisitDevice = z.enum(['phone', 'tablet', 'desktop']);
export const VisitEntry = z.enum(['home', 'demo', 'guest', 'auth', 'other']);
export const VisitInput = z
  .object({
    source: z
      .string()
      .regex(/^[a-z0-9._-]{1,64}$/i)
      .default('direct'),
    medium: CampaignTag.optional(),
    campaign: CampaignTag.optional(),
    creative: CampaignTag.optional(),
    device: VisitDevice.optional(),
    entry: VisitEntry.optional(),
  })
  .strict();
export const SignupError = z.enum(['field', 'terms', 'email_used', 'network', 'limit', 'server']);
export const AcquisitionInput = z.discriminatedUnion('step', [
  z
    .object({ step: z.literal('level'), language: Language, level: z.enum(['A1', 'A2', 'B1']) })
    .strict(),
  z.object({ step: z.enum(['choose', 'open', 'answer', 'finish']), language: Language }).strict(),
  z.object({ step: z.enum(['form', 'submit']), language: Language.optional() }).strict(),
  z
    .object({ step: z.literal('error'), language: Language.optional(), reason: SignupError })
    .strict(),
]);
export type AcquisitionInput = z.infer<typeof AcquisitionInput>;
export const Segment = z.enum(['not-started', 'stalled', 'completed', 'registered', 'completed7']);
export const Variant = z.enum(['original', 'first-scene']);
export const DAY = 86400000;
export const moscowDay = (d: Date) =>
  new Date(d.getTime() + 3 * 3600000).toISOString().slice(0, 10);
export const DateFilters = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  source: z
    .string()
    .regex(/^[a-z0-9._-]{1,64}$/)
    .optional(),
  variant: Variant.optional(),
});
export const ReportFilter = DateFilters.strict().refine(
  (q) => !q.from || !q.to || q.from <= q.to,
  'Проверьте период',
);
export type ReportFilter = z.infer<typeof ReportFilter>;
export const AcquisitionFilter = DateFilters.extend({
  campaign: CampaignTag.optional(),
  creative: CampaignTag.optional(),
  medium: CampaignTag.optional(),
  language: Language.optional(),
  level: z.enum(['A1', 'A2', 'B1']).optional(),
  page: z.coerce.number().int().min(1).max(100000).optional(),
  device: VisitDevice.optional(),
  entry: VisitEntry.optional(),
})
  .strict()
  .refine((q) => !q.from || !q.to || q.from <= q.to, 'Проверьте период');
export type AcquisitionFilter = z.infer<typeof AcquisitionFilter>;
export const AcquisitionReport = z.object({
  from: z.string(),
  to: z.string(),
  firstTracked: z.string().nullable(),
  accounts: z.number(),
  totalGuests: z.number(),
  detailSince: z.string().nullable(),
  guests: z.array(
    z.object({
      code: z.string(),
      firstAt: z.string(),
      source: z.string(),
      registeredAt: z.string().nullable(),
      signedInAt: z.string().nullable(),
      steps: z.array(
        z.object({
          step: z.string(),
          language: z.string().nullable(),
          level: z.string().nullable(),
          lesson: z.number().nullable(),
          attempt: z.number().nullable(),
          reason: z.string().nullable(),
          at: z.string(),
        }),
      ),
    }),
  ),
  study: z.array(
    z.object({
      language: Language,
      level: z.string(),
      title: z.string(),
      opened: z.number(),
      started: z.number(),
      answered: z.number(),
      completed: z.array(z.number()),
    }),
  ),
  sources: z.array(z.string()),
  campaigns: z.array(z.string()),
  creatives: z.array(z.string()),
  rows: z.array(z.object({ step: z.string(), label: z.string(), count: z.number() })),
  errors: z.array(z.object({ label: z.string(), count: z.number() })),
  groups: z.array(
    z.object({
      source: z.string(),
      campaign: z.string(),
      creative: z.string(),
      medium: z.string(),
      language: z.string(),
      device: z.string(),
      entry: z.string(),
      level: z.string(),
      mature: z.number(),
      registered7: z.number(),
      mature30: z.number(),
      paid30: z.number(),
      levels: z.number(),
      lessonOpens: z.number(),
      responses: z.number(),
      phones: z.number(),
      second: z.number(),
      third: z.number(),
      visits: z.number(),
      choices: z.number(),
      opens: z.number(),
      answers: z.number(),
      finishes: z.number(),
      forms: z.number(),
      attempts: z.number(),
      errors: z.number(),
      accounts: z.number(),
      starts: z.number(),
      lessons: z.number(),
      paid: z.number(),
    }),
  ),
});
export type AcquisitionReport = z.infer<typeof AcquisitionReport>;
export const LessonReportFilter = DateFilters.extend({
  course: z.string().min(1).max(128).optional(),
})
  .strict()
  .refine((q) => !q.from || !q.to || q.from <= q.to, 'Проверьте период');
export type LessonReportFilter = z.infer<typeof LessonReportFilter>;
export const Metric = z.object({
  key: z.string(),
  label: z.string(),
  count: z.number(),
  base: z.number(),
  pending: z.number(),
  enabled: z.boolean(),
});
export const Overview = z.object({
  trackingSince: z.string(),
  from: z.string(),
  to: z.string(),
  previousFrom: z.string(),
  previousTo: z.string(),
  metrics: z.array(Metric),
  previous: z.array(Metric),
  sources: z.array(z.string()),
});
const ReportCourse = z.object({
  id: z.string(),
  label: z.string(),
  edition: z.string(),
  archived: z.boolean(),
});
export const LessonsReport = z.object({
  course: ReportCourse,
  courses: z.array(ReportCourse),
  lessons: z.array(
    z.object({
      number: z.number(),
      title: z.string(),
      started: z.number(),
      finished: z.number(),
      continued: z.number().nullable(),
      replays: z.number(),
    }),
  ),
  scenes: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      people: z.number(),
      actions: z.number(),
      mistakes: z.number(),
    }),
  ),
});
export const ExportPreview = z.object({
  id: z.string(),
  columns: z.array(z.string()),
  count: z.number(),
  period: z.string(),
});
