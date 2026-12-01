import { z } from 'zod';
import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import {
  LEGAL_VERSION,
  SupportInput,
  SupportReply,
  SupportFilter,
  SupportList,
  SupportDetail,
  SupportStatusInput,
  supportStatusNames,
} from '@langplot/shared';
import { app } from './app.js';
import { db } from './db.js';
import { ApiError } from './errors.js';
import { requireUser, requireStaff } from './session.js';
import { mailConfiguration } from './marketing-mail.js';

const withUser = { user: { select: { name: true } } } as const;
type Ticket = Prisma.SupportTicketGetPayload<{ include: typeof withUser }>;
export const supportSummary = (t: Ticket) => ({
  id: t.id,
  subject: t.subject,
  email: t.email,
  category: t.category,
  status: t.status,
  userId: t.userId,
  userName: t.user.name,
  createdAt: t.createdAt.toISOString(),
  updatedAt: t.updatedAt.toISOString(),
});
async function details(id: string, userId?: string) {
  const ticket = await db.supportTicket.findFirst({
    where: { id, ...(userId ? { userId } : {}) },
    include: withUser,
  });
  if (!ticket) throw new ApiError(404, 'SUPPORT_NOT_FOUND', 'Обращение не найдено.');
  const messages = await db.supportMessage.findMany({
    where: { ticketId: id },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: { author: { select: { name: true } }, notification: { select: { status: true } } },
  });
  return SupportDetail.parse({
    ticket: supportSummary(ticket),
    messages: messages.map((m) => ({
      id: m.id,
      text: m.text,
      kind: m.kind,
      author: m.kind === 'STAFF' ? 'Команда LangPlot' : (m.author?.name ?? 'Пользователь'),
      createdAt: m.createdAt.toISOString(),
      mailStatus: m.notification?.status ?? null,
    })),
  });
}
const ticketId = (req: Request) => z.string().uuid().parse(req.params.id);
const conflict = () =>
  new ApiError(409, 'REQUEST_REUSED', 'Этот запрос уже использован. Обновите страницу.');
async function list(req: Request, res: Response, staff: boolean) {
  const q = SupportFilter.parse(req.query);
  const where: Prisma.SupportTicketWhereInput = {
    ...(!staff ? { userId: req.user!.id } : {}),
    ...(q.status ? { status: q.status } : {}),
    ...(q.category ? { category: q.category } : {}),
    ...(q.search
      ? {
          OR: [
            { subject: { contains: q.search, mode: 'insensitive' } },
            { email: { contains: q.search, mode: 'insensitive' } },
            { user: { name: { contains: q.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
  const total = await db.supportTicket.count({ where }),
    pageSize = 20,
    page = Math.min(q.page, Math.max(1, Math.ceil(total / pageSize)));
  const tickets = await db.supportTicket.findMany({
    where,
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    take: pageSize,
    skip: (page - 1) * pageSize,
    include: withUser,
  });
  res.json(
    SupportList.parse({
      tickets: tickets.map(supportSummary),
      total,
      page,
      pageSize,
      emailConfigured: mailConfiguration('support').configured,
    }),
  );
}
async function reply(req: Request, res: Response, staff: boolean) {
  const id = ticketId(req),
    input = SupportReply.parse(req.body);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${req.user!.id} FOR UPDATE`;
    const ticket = await tx.supportTicket.findFirst({
      where: { id, ...(!staff ? { userId: req.user!.id } : {}) },
    });
    if (!ticket) throw new ApiError(404, 'SUPPORT_NOT_FOUND', 'Обращение не найдено.');
    const existing = await tx.supportMessage.findUnique({ where: { requestId: input.requestId } });
    if (existing) {
      if (
        existing.ticketId !== id ||
        existing.authorId !== req.user!.id ||
        existing.text !== input.text ||
        existing.kind !== (staff ? 'STAFF' : 'USER')
      )
        throw conflict();
      return;
    }
    if (
      !staff &&
      (await tx.supportMessage.count({
        where: {
          authorId: req.user!.id,
          kind: 'USER',
          createdAt: { gte: new Date(Date.now() - 3600000) },
        },
      })) >= 30
    )
      throw new ApiError(429, 'SUPPORT_LIMIT', 'Слишком много сообщений. Попробуйте позже.');
    await tx.supportMessage.create({
      data: {
        ticketId: id,
        authorId: req.user!.id,
        kind: staff ? 'STAFF' : 'USER',
        text: input.text,
        requestId: input.requestId,
        notification: { create: {} },
      },
    });
    await tx.supportTicket.update({
      where: { id },
      data: { status: staff ? 'IN_PROGRESS' : 'NEW', updatedAt: new Date() },
    });
    if (staff)
      await tx.crmEvent.create({
        data: {
          userId: ticket.userId,
          authorId: req.user!.id,
          text: `Опубликован ответ на обращение «${ticket.subject}» (${ticket.id}).`,
        },
      });
  });
  res.status(201).json(await details(id, staff ? undefined : req.user!.id));
}
export function registerSupportRoutes() {
  app.get('/api/support', requireUser, (req, res) => list(req, res, false));
  app.post('/api/support', requireUser, async (req, res) => {
    const input = SupportInput.parse(req.body);
    if (input.legalVersion !== LEGAL_VERSION)
      throw new ApiError(
        400,
        'LEGAL_VERSION_CHANGED',
        'Обновите страницу и ознакомьтесь с актуальным согласием.',
      );
    const id = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id=${req.user!.id} FOR UPDATE`;
      const existing = await tx.supportTicket.findUnique({
        where: { requestId: input.requestId },
        include: { messages: { where: { requestId: input.requestId } } },
      });
      if (existing) {
        if (
          existing.userId !== req.user!.id ||
          existing.email !== input.email ||
          existing.category !== input.category ||
          existing.subject !== input.subject ||
          existing.messages[0]?.text !== input.text
        )
          throw conflict();
        return existing.id;
      }
      if (
        (await tx.supportTicket.count({
          where: { userId: req.user!.id, createdAt: { gte: new Date(Date.now() - 3600000) } },
        })) >= 5
      )
        throw new ApiError(
          429,
          'SUPPORT_LIMIT',
          'Можно создать до пяти обращений в час. Дополните уже отправленное обращение или напишите на langplot@mail.ru.',
        );
      const ticket = await tx.supportTicket.create({
        data: {
          userId: req.user!.id,
          requestId: input.requestId,
          email: input.email,
          category: input.category,
          subject: input.subject,
          messages: {
            create: {
              authorId: req.user!.id,
              requestId: input.requestId,
              kind: 'USER',
              text: input.text,
              notification: { create: {} },
            },
          },
        },
      });
      await tx.consentRecord.create({
        data: {
          userId: req.user!.id,
          kind: 'SUPPORT_DATA',
          granted: true,
          version: LEGAL_VERSION,
          source: 'support:' + ticket.id,
        },
      });
      return ticket.id;
    });
    res.status(201).json(await details(id, req.user!.id));
  });
  app.get('/api/support/:id', requireUser, async (req, res) =>
    res.json(await details(ticketId(req), req.user!.id)),
  );
  app.post('/api/support/:id/messages', requireUser, (req, res) => reply(req, res, false));
  app.get('/api/admin/support', requireUser, requireStaff, (req, res) => list(req, res, true));
  app.get('/api/admin/support/:id', requireUser, requireStaff, async (req, res) =>
    res.json(await details(ticketId(req))),
  );
  app.post('/api/admin/support/:id/messages', requireUser, requireStaff, (req, res) =>
    reply(req, res, true),
  );
  app.patch('/api/admin/support/:id', requireUser, requireStaff, async (req, res) => {
    const id = ticketId(req),
      { status } = SupportStatusInput.parse(req.body);
    await db.$transaction(async (tx) => {
      const ticket = await tx.supportTicket.findUnique({ where: { id } });
      if (!ticket) throw new ApiError(404, 'SUPPORT_NOT_FOUND', 'Обращение не найдено.');
      if (ticket.status === status) return;
      await tx.supportTicket.update({ where: { id }, data: { status } });
      await tx.crmEvent.create({
        data: {
          userId: ticket.userId,
          authorId: req.user!.id,
          text: `Обращение «${ticket.subject}»: ${supportStatusNames[status]}.`,
        },
      });
    });
    res.json(await details(id));
  });
}
