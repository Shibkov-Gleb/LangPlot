import { PROJECT_EMAIL, supportCategoryNames, type SupportCategory } from '@langplot/shared';
import { db } from './db.js';
import { config } from './config.js';
import { mailConfiguration, MailFailure, sendGoMessage, escapeHtml } from './marketing-mail.js';

export async function recoverSupportMail() {
  await db.supportNotification.updateMany({
    where: { status: 'PROCESSING' },
    data: { status: 'UNKNOWN', errorCode: 'INTERRUPTED' },
  });
}
export async function processSupportNotification() {
  if (!mailConfiguration('support').configured) return false;
  const next = await db.supportNotification.findFirst({
    where: { status: 'PENDING' },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: { message: { include: { ticket: true } } },
  });
  if (!next) return false;
  const claim = await db.supportNotification.updateMany({
    where: { id: next.id, status: 'PENDING' },
    data: { status: 'PROCESSING' },
  });
  if (!claim.count) return true;
  const message = next.message,
    ticket = message.ticket,
    inbound = message.kind === 'USER';
  const url =
    config.MAIL_PUBLIC_ORIGIN + (inbound ? '/admin/support/' : '/dashboard/contact/') + ticket.id;
  const subject = (inbound ? 'Обращение: ' : 'Ответ LangPlot: ') + ticket.subject;
  const text =
    (inbound
      ? `Категория: ${supportCategoryNames[ticket.category as SupportCategory]}\nEmail для ответа: ${ticket.email}\n\n`
      : '') +
    message.text +
    '\n\nОткрыть обращение: ' +
    url +
    '\nСвязь с LangPlot: ' +
    PROJECT_EMAIL;
  try {
    const jobId = await sendGoMessage({
      recipients: [{ email: inbound ? PROJECT_EMAIL : ticket.email }],
      subject,
      body: {
        plaintext: text,
        html: `<!doctype html><html lang="ru"><body><h1>${escapeHtml(subject)}</h1><div style="white-space:pre-wrap">${escapeHtml(text)}</div><p><a href="${escapeHtml(url)}">Открыть обращение в LangPlot</a></p></body></html>`,
      },
      idempotence_key: next.id,
      reply_to: inbound ? ticket.email : PROJECT_EMAIL,
    });
    await db.supportNotification.update({
      where: { id: next.id },
      data: { status: 'ACCEPTED', providerJobId: jobId },
    });
  } catch (error) {
    const failure =
      error instanceof MailFailure ? error : new MailFailure('RESULT_NOT_PERSISTED', true);
    await db.supportNotification.updateMany({
      where: { id: next.id, status: 'PROCESSING' },
      data: { status: failure.uncertain ? 'UNKNOWN' : 'FAILED', errorCode: failure.code },
    });
  }
  return true;
}
export function startSupportMailWorker() {
  let busy = false;
  const timer = setInterval(() => {
    if (busy) return;
    busy = true;
    void processSupportNotification()
      .catch(() => console.error('[support] Не удалось обработать очередь уведомлений.'))
      .finally(() => {
        busy = false;
      });
  }, 1000);
  timer.unref();
  return () => clearInterval(timer);
}
