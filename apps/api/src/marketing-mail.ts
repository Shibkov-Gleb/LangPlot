import { z } from 'zod';
import { config } from './config.js';

export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
export function mailConfiguration(
  kind: 'marketing' | 'support' | 'account' | 'billing' = 'marketing',
) {
  const freeDomain =
    /@(mail\.ru|inbox\.ru|bk\.ru|list\.ru|gmail\.com|yandex\.(ru|com)|ya\.ru|rambler\.ru|outlook\.com|hotmail\.com)$/i.test(
      config.MAIL_FROM_EMAIL,
    );
  const configured =
    (kind === 'billing'
      ? config.BILLING_EMAIL_ENABLED
      : kind === 'marketing'
        ? config.MARKETING_ENABLED
        : kind === 'support'
          ? config.SUPPORT_EMAIL_ENABLED
          : config.PASSWORD_RECOVERY_ENABLED) === 'true' &&
    config.MAIL_PROVIDER === 'unisender-go' &&
    !!config.UNISENDER_GO_API_KEY &&
    !/replace|change_me|placeholder/i.test(config.UNISENDER_GO_API_KEY) &&
    z.string().email().safeParse(config.MAIL_FROM_EMAIL).success &&
    !/\.invalid$|\.example$|@example\./i.test(config.MAIL_FROM_EMAIL) &&
    !freeDomain;
  return {
    configured,
    configurationMessage: configured
      ? `Unisender Go подключён. Отправитель: ${config.MAIL_FROM_EMAIL}. Ответы: ${config.MAIL_REPLY_TO_EMAIL}.`
      : freeDomain
        ? 'Unisender Go требует отправителя на собственном подтверждённом домене. Адрес langplot@mail.ru используется для ответов и обращений.'
        : 'Отправка отключена. Укажите API-ключ Unisender Go, подтверждённый адрес отправителя и включите отправку писем.',
  };
}
export class MailFailure extends Error {
  constructor(
    public code: string,
    public uncertain = false,
  ) {
    super(code);
  }
}
export async function sendMarketingMail(input: {
  id: string;
  email: string;
  subject: string;
  text: string;
  unsubscribeUrl: string;
}) {
  if (!mailConfiguration().configured) throw new MailFailure('MAIL_NOT_CONFIGURED');
  const footer =
    'Реклама LangPlot. Шибков Глеб Андреевич, ИНН 231519481302. Контакт: langplot@mail.ru.';
  return sendGoMessage({
    recipients: [{ email: input.email, metadata: { delivery_id: input.id } }],
    subject: input.subject,
    body: {
      plaintext: input.text + '\n\n' + footer + '\nОтписаться: ' + input.unsubscribeUrl,
      html: `<!doctype html><html lang="ru"><body><div style="font:16px/1.7 Arial;max-width:640px;margin:auto;padding:24px"><h1>${escapeHtml(input.subject)}</h1><div style="white-space:pre-wrap">${escapeHtml(input.text)}</div><hr><p style="font-size:12px">${escapeHtml(footer)}</p><p><a href="${escapeHtml(input.unsubscribeUrl)}">Отписаться от рекламы LangPlot</a></p></div></body></html>`,
    },
    idempotence_key: input.id,
    headers: {
      'List-Unsubscribe': `<${input.unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  });
}
export async function sendGoMessage(message: {
  recipients: { email: string; metadata?: Record<string, string> }[];
  subject: string;
  body: { plaintext: string; html: string };
  idempotence_key: string;
  reply_to?: string;
  headers?: Record<string, string>;
}) {
  let response: Response;
  try {
    response = await fetch('https://goapi.unisender.ru/ru/transactional/api/v1/email/send.json', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json', 'X-API-KEY': config.UNISENDER_GO_API_KEY! },
      body: JSON.stringify({
        message: {
          ...message,
          from_email: config.MAIL_FROM_EMAIL,
          from_name: config.MAIL_FROM_NAME,
          reply_to: message.reply_to ?? config.MAIL_REPLY_TO_EMAIL,
          global_language: 'ru',
          template_engine: 'simple',
          track_links: 0,
          track_read: 0,
          skip_unsubscribe: 0,
          bypass_global: 0,
          bypass_unsubscribed: 0,
          bypass_complained: 0,
          bypass_unavailable: 0,
        },
      }),
    });
  } catch {
    throw new MailFailure('MAIL_RESULT_UNKNOWN', true);
  }
  if (!response.ok) throw new MailFailure('MAIL_HTTP_' + response.status, response.status >= 500);
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new MailFailure('MAIL_RESULT_UNKNOWN', true);
  }
  const parsed = z
    .object({
      status: z.literal('success'),
      job_id: z.string().min(1),
      emails: z.array(z.string()).optional(),
      failed_emails: z.record(z.string()).optional(),
    })
    .safeParse(payload);
  if (!parsed.success) throw new MailFailure('MAIL_PROVIDER_REJECTED');
  if (
    message.recipients.every(
      (r) =>
        parsed.data.failed_emails?.[r.email] ||
        (parsed.data.emails && !parsed.data.emails.includes(r.email)),
    )
  )
    throw new MailFailure('MAIL_RECIPIENT_REJECTED');
  return parsed.data.job_id;
}
