import { z } from 'zod';

export const LEGAL_VERSION = '1.12-2026-12-19';
// Clarifying purchase/refund terms does not change marketing purposes or processors.
export const MARKETING_CONSENT_VERSIONS = [
  '1.6-2026-11-20',
  '1.7-2026-11-22',
  '1.8-2026-11-22',
  '1.9-2026-11-25',
  '1.10-2026-11-30',
  '1.11-2026-12-04',
  LEGAL_VERSION,
] as const;
export const legalLinks = {
  terms: '/legal#terms',
  privacy: '/legal#privacy',
  accountData: '/legal/consent-account.html',
  marketingData: '/legal/consent-marketing-data.html',
  advertising: '/legal/consent-advertising.html',
  chat: '/legal/consent-chat.html',
  analytics: '/legal/consent-analytics.html',
  supportData: '/legal/consent-support.html',
} as const;
export const MarketingPreferences = z
  .object({
    legalVersion: z.literal(LEGAL_VERSION),
    marketingDataConsent: z.boolean(),
    advertisingConsent: z.boolean(),
  })
  .strict();
export const CampaignInput = z
  .object({
    subject: z
      .string()
      .trim()
      .min(1)
      .max(180)
      .refine((s) => !/[\r\n]/.test(s)),
    text: z.string().trim().min(1).max(20000),
  })
  .strict();
export const Campaign = CampaignInput.extend({
  id: z.string(),
  status: z.enum(['DRAFT', 'SENDING', 'COMPLETED', 'CANCELLED']),
  createdAt: z.string(),
  updatedAt: z.string(),
  startedAt: z.string().nullable(),
  counts: z.object({
    pending: z.number(),
    processing: z.number(),
    accepted: z.number(),
    skipped: z.number(),
    failed: z.number(),
    unknown: z.number(),
  }),
});
export const CampaignResponse = z.object({ campaign: Campaign });
export const CampaignList = z.object({
  campaigns: z.array(Campaign),
  eligible: z.number(),
  configured: z.boolean(),
  configurationMessage: z.string(),
});
export const CampaignSend = z
  .object({ confirm: z.literal('SEND_TO_CONSENTED'), updatedAt: z.string().datetime() })
  .strict();
