import { z } from 'zod';
import type { Request } from 'express';

const schema = z.object({
  DATABASE_URL: z.string().url(),
  UI_VARIANT: z.enum(['original', 'first-scene']).default('original'),
  PAYMENTS_ENABLED: z.enum(['true', 'false']).default('false'),
  BILLING_MODE: z.enum(['stub', 'disabled', 'robokassa']).default('stub'),
  ROBOKASSA_MERCHANT_LOGIN: z.string().max(100).default(''),
  ROBOKASSA_PASSWORD1: z.string().default(''),
  ROBOKASSA_PASSWORD2: z.string().default(''),
  ROBOKASSA_PASSWORD3: z.string().default(''),
  ROBOKASSA_TEST_PASSWORD1: z.string().default(''),
  ROBOKASSA_TEST_PASSWORD2: z.string().default(''),
  ROBOKASSA_TEST_MODE: z.enum(['true', 'false']).default('true'),
  ROBOKASSA_HASH: z.enum(['SHA256', 'SHA512', 'MD5']).default('SHA256'),
  ROBOKASSA_RECURRING_ENABLED: z.enum(['true', 'false']).default('false'),
  ROBOKASSA_SUBSCRIPTIONS_MODE: z.enum(['merchant', 'hosted']).default('merchant'),
  ROBOKASSA_SUBSCRIPTION_ID: z.union([z.literal(''), z.string().uuid()]).default(''),
  ROBOKASSA_HOSTED_NOTIFICATIONS_CONFIRMED: z.enum(['true', 'false']).default('false'),
  ROBOKASSA_FISCAL_READY: z.enum(['true', 'false']).default('false'),
  BILLING_EMAIL_ENABLED: z.enum(['true', 'false']).default('true'),
  PASSWORD_RECOVERY_ENABLED: z.enum(['true', 'false']).default('true'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.enum(['127.0.0.1', '0.0.0.0', '::']).default('127.0.0.1'),
  TRUST_PROXY: z.coerce.number().int().nonnegative().default(0),
  WEB_ORIGIN: z
    .string()
    .url()
    .refine((value) => {
      let url: URL;
      try {
        url = new URL(value);
      } catch {
        return false;
      }
      return (
        ['http:', 'https:'].includes(url.protocol) &&
        url.pathname === '/' &&
        !url.search &&
        !url.hash &&
        !url.username &&
        !url.password
      );
    })
    .transform((value) => new URL(value).origin)
    .default('http://localhost:3000'),
  OWNER_INVITE_FILE: z.string().min(1).optional(),
  LOCAL_DEMO_MODE: z.enum(['true', 'false']).default('false'),
  SESSION_DAYS: z.coerce.number().min(1).max(30).default(7),
  CHAT_PROVIDER: z.enum(['local', 'none', 'deepseek', 'yandex']).default('local'),
  YANDEX_FOLDER_ID: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z
      .string()
      .regex(/^[a-z0-9]{20}$/)
      .optional(),
  ),
  YANDEX_MODEL: z
    .string()
    .regex(/^deepseek-[a-z0-9.-]+(?:\/[a-z0-9.-]+)?$/)
    .default('deepseek-v4.1-flash/latest'),
  DEEPSEEK_MODEL: z
    .string()
    .regex(/^deepseek-[a-z0-9.-]+$/)
    .default('deepseek-flash'),
  COURSE_PROVIDER: z.enum(['local', 'none']).default('local'),
  TTS_PROVIDER: z.enum(['none', 'gemini']).default('none'),
  STORAGE_PROVIDER: z.literal('local').default('local'),
  MAIL_PROVIDER: z.enum(['none', 'unisender-go']).default('none'),
  MARKETING_ENABLED: z.enum(['true', 'false']).default('false'),
  UNISENDER_GO_API_KEY: z.string().optional(),
  MAIL_FROM_EMAIL: z.string().email().default('news@langplot.ru'),
  MAIL_FROM_NAME: z.string().trim().min(1).max(100).default('LangPlot'),
  MAIL_REPLY_TO_EMAIL: z.string().email().default('langplot@mail.ru'),
  MAIL_PUBLIC_ORIGIN: z
    .string()
    .url()
    .refine((value) => {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && url.href === url.origin + '/';
    })
    .transform((value) => new URL(value).origin)
    .default('https://langplot.ru'),
  SUPPORT_EMAIL_ENABLED: z.enum(['true', 'false']).default('true'),
});
export function readConfig(env: NodeJS.ProcessEnv) {
  const parsed = schema.safeParse(env);
  if (!parsed.success)
    throw Error(
      'Некорректные переменные окружения: ' +
        [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))].join(', '),
    );
  if (
    parsed.data.CHAT_PROVIDER === 'yandex' &&
    (!env.YANDEX_API_KEY || !parsed.data.YANDEX_FOLDER_ID)
  )
    throw Error('Для CHAT_PROVIDER=yandex задайте YANDEX_API_KEY и YANDEX_FOLDER_ID.');
  if (env.NODE_ENV === 'production') {
    if (
      parsed.data.BILLING_MODE === 'robokassa' &&
      parsed.data.ROBOKASSA_SUBSCRIPTIONS_MODE === 'hosted' &&
      parsed.data.TRUST_PROXY !== 1
    )
      throw Error(
        'Для готовых подписок нужны TRUST_PROXY=1, штатный Caddy и закрытый порт Express.',
      );
    if (!parsed.data.WEB_ORIGIN.startsWith('https://'))
      throw Error('WEB_ORIGIN должен использовать HTTPS в production.');
    if (parsed.data.CHAT_PROVIDER === 'deepseek' && !(env.DEEPSEEK_API_KEY || env.DEEPSEEK_API))
      throw Error('Для CHAT_PROVIDER=deepseek задайте DEEPSEEK_API_KEY.');
  }
  return parsed.data;
}
export const config = readConfig(process.env);
export const isQaRequest = (req: Pick<Request, 'headers'>) =>
  process.env.NODE_ENV !== 'production' && req.headers['x-langplot-qa'] === '1';
export const localMode = config.LOCAL_DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production';
// External tracing is deliberately disabled, including values inherited from the shell.
process.env.LANGSMITH_TRACING = 'false';
process.env.LANGCHAIN_TRACING_V2 = 'false';
delete process.env.LANGCHAIN_API_KEY;
delete process.env.LANGSMITH_API_KEY;
