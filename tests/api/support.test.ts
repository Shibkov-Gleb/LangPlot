import { beforeAll, beforeEach, afterAll, describe, it, expect } from 'vitest';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { LEGAL_VERSION, PROJECT_EMAIL } from '../../packages/shared/src';

let db: PrismaClient,
  server: Server,
  base = '',
  admin = '',
  student = '',
  studentId = '',
  other = '';
let processOne: typeof import('../../apps/api/src/support-mail').processSupportNotification;
let recover: typeof import('../../apps/api/src/support-mail').recoverSupportMail;
let mailConfig: typeof import('../../apps/api/src/marketing-mail').mailConfiguration;
const schema = 'langplot_support_' + randomUUID().replaceAll('-', ''),
  originalFetch = globalThis.fetch;
let calls: any[] = [],
  uncertain = false;
async function request(route: string, method = 'GET', data?: unknown, cookie = student) {
  const r = await originalFetch(base + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  return { status: r.status, data: await r.json() };
}
async function account(role: 'ADMIN' | 'USER' = 'USER') {
  const user = await db.user.create({
      data: {
        email: randomUUID() + '@support.invalid',
        name: 'Проверка поддержки',
        passwordHash: 'fixture',
        role,
      },
    }),
    token = randomBytes(32).toString('hex');
  await db.session.create({
    data: {
      userId: user.id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  return { user, cookie: 'langplot_session=' + token };
}
const input = () => ({
  email: 'reply@support.invalid',
  category: 'TECHNICAL',
  subject: 'Не открывается урок',
  text: 'После выбора ответа урок не продолжается. <script>alert(1)</script>',
  consent: true,
  legalVersion: LEGAL_VERSION,
  requestId: randomUUID(),
});
async function ticket() {
  const r = await request('/support', 'POST', input());
  expect(r.status).toBe(201);
  return r.data.ticket;
}
beforeAll(async () => {
  process.loadEnvFile('.env');
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  if (!['localhost', '127.0.0.1'].includes(url.hostname))
    throw Error('Support tests require a local database');
  url.searchParams.set('schema', schema);
  Object.assign(process.env, {
    DATABASE_URL: url.toString(),
    NODE_ENV: 'test',
    UI_VARIANT: 'original',
    CHAT_PROVIDER: 'local',
    MAIL_PROVIDER: 'unisender-go',
    MARKETING_ENABLED: 'false',
    SUPPORT_EMAIL_ENABLED: 'true',
    UNISENDER_GO_API_KEY: 'support-test-key',
    MAIL_FROM_EMAIL: 'news@langplot.ru',
    MAIL_REPLY_TO_EMAIL: PROJECT_EMAIL,
    WEB_ORIGIN: 'http://localhost:3000',
  });
  execFileSync(
    process.execPath,
    [
      path.resolve('apps/api/node_modules/prisma/build/index.js'),
      'migrate',
      'deploy',
      '--schema',
      path.resolve('apps/api/prisma/schema.prisma'),
    ],
    { env: process.env, stdio: 'pipe', windowsHide: true },
  );
  ({ db } = await import('../../apps/api/src/db'));
  const { app, finishRoutes } = await import('../../apps/api/src/app'),
    { registerCoreRoutes } = await import('../../apps/api/src/routes');
  ({ processSupportNotification: processOne, recoverSupportMail: recover } =
    await import('../../apps/api/src/support-mail'));
  ({ mailConfiguration: mailConfig } = await import('../../apps/api/src/marketing-mail'));
  registerCoreRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.on('listening', r));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No server');
  base = 'http://127.0.0.1:' + address.port + '/api';
  admin = (await account('ADMIN')).cookie;
  const fixture = await account();
  student = fixture.cookie;
  studentId = fixture.user.id;
  other = (await account()).cookie;
  globalThis.fetch = (async (url: any, init?: RequestInit) => {
    if (String(url).startsWith('https://goapi.unisender.ru/')) {
      calls.push(JSON.parse(String(init?.body)));
      if (uncertain) throw new TypeError('network unavailable');
      return new Response(
        JSON.stringify({ status: 'success', job_id: 'support-' + calls.length }),
        { headers: { 'Content-Type': 'application/json' } },
      );
    }
    return originalFetch(url, init);
  }) as typeof fetch;
}, 90000);
beforeEach(async () => {
  calls = [];
  uncertain = false;
  await db.supportTicket.deleteMany();
});
afterAll(async () => {
  globalThis.fetch = originalFetch;
  if (server) await new Promise<void>((r) => server.close(() => r()));
  if (db) {
    if (!/^langplot_support_[a-f0-9]+$/.test(schema)) throw Error('Unsafe schema');
    await db.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await db.$disconnect();
  }
});

describe.sequential('support requests and project mail', () => {
  it('requires a registered account, valid consent and a fixed recipient', async () => {
    expect((await request('/support', 'POST', input(), '')).status).toBe(401);
    expect((await request('/support', 'POST', { ...input(), consent: false })).status).toBe(400);
    expect((await request('/support', 'POST', { ...input(), legalVersion: 'old' })).status).toBe(
      400,
    );
    expect(
      (await request('/support', 'POST', { ...input(), email: 'a@b.ru\r\nBcc:other@b.ru' })).status,
    ).toBe(400);
    expect((await request('/support', 'POST', { ...input(), to: 'attacker@b.ru' })).status).toBe(
      400,
    );
    const t = await ticket();
    expect(
      await db.consentRecord.count({
        where: {
          userId: studentId,
          kind: 'SUPPORT_DATA',
          source: 'support:' + t.id,
          version: LEGAL_VERSION,
        },
      }),
    ).toBe(1);
    expect(calls).toHaveLength(0);
  });
  it('saves retries once and does not return another user’s ticket', async () => {
    const data = input(),
      a = await request('/support', 'POST', data),
      b = await request('/support', 'POST', data);
    expect(a.status).toBe(201);
    expect(b.data.ticket.id).toBe(a.data.ticket.id);
    expect(await db.supportTicket.count()).toBe(1);
    expect(await db.supportMessage.count()).toBe(1);
    expect(
      (await request('/support', 'POST', { ...data, text: 'Изменённое содержание сообщения' }))
        .status,
    ).toBe(409);
    expect((await request('/support/' + a.data.ticket.id, 'GET', undefined, other)).status).toBe(
      404,
    );
    expect(
      (
        await request(
          '/support/' + a.data.ticket.id + '/messages',
          'POST',
          { text: 'Попытка прочитать чужую переписку', requestId: randomUUID() },
          other,
        )
      ).status,
    ).toBe(404);
    expect((await request('/support', 'GET', undefined, other)).data.total).toBe(0);
    expect((await request('/admin/support', 'GET', undefined, student)).status).toBe(403);
  });
  it('publishes staff replies, updates status and links requests from the CRM', async () => {
    const t = await ticket(),
      reply = { text: 'Спасибо за сообщение. Исправление уже готовим.', requestId: randomUUID() };
    expect(
      (await request('/admin/support/' + t.id + '/messages', 'POST', reply, student)).status,
    ).toBe(403);
    expect(
      (await request('/admin/support/' + t.id + '/messages', 'POST', reply, admin)).status,
    ).toBe(201);
    expect(
      (await request('/admin/support/' + t.id + '/messages', 'POST', reply, admin)).status,
    ).toBe(201);
    const userView = (await request('/support/' + t.id)).data;
    expect(userView.messages).toHaveLength(2);
    expect(userView.messages[1].author).toBe('Команда LangPlot');
    expect(userView.ticket.status).toBe('IN_PROGRESS');
    expect(
      (await request('/admin/support/' + t.id, 'PATCH', { status: 'RESOLVED' }, admin)).status,
    ).toBe(200);
    expect(
      (
        await request('/support/' + t.id + '/messages', 'POST', {
          text: 'Уточняю, ошибка всё ещё повторяется.',
          requestId: randomUUID(),
        })
      ).data.ticket.status,
    ).toBe('NEW');
    const crm = (await request('/admin/users/' + studentId, 'GET', undefined, admin)).data;
    expect(crm.supportTicketCount).toBe(1);
    expect(crm.supportTickets[0].id).toBe(t.id);
    expect(
      (
        await request(
          '/admin/support?category=TECHNICAL&status=NEW&search=Не%20открывается',
          'GET',
          undefined,
          admin,
        )
      ).data.total,
    ).toBe(1);
  });
  it('mails the project and staff replies without requiring advertising consent', async () => {
    expect(mailConfig().configured).toBe(false);
    expect(mailConfig('support').configured).toBe(true);
    const t = await ticket();
    expect(await processOne()).toBe(true);
    expect(calls[0].message.recipients).toEqual([{ email: PROJECT_EMAIL }]);
    expect(calls[0].message.from_email).toBe('news@langplot.ru');
    expect(calls[0].message.reply_to).toBe('reply@support.invalid');
    expect(calls[0].message.body.html).toContain('&lt;script&gt;');
    expect(calls[0].message.body.html).not.toContain('<script>');
    expect(calls[0].message.track_links).toBe(0);
    expect(await processOne()).toBe(false);
    await request(
      '/admin/support/' + t.id + '/messages',
      'POST',
      { text: 'Исправление проверено, попробуйте снова.', requestId: randomUUID() },
      admin,
    );
    expect(await processOne()).toBe(true);
    expect(calls[1].message.recipients).toEqual([{ email: 'reply@support.invalid' }]);
    expect(calls[1].message.reply_to).toBe(PROJECT_EMAIL);
    expect(await processOne()).toBe(false);
    expect(await db.supportNotification.count({ where: { status: 'ACCEPTED' } })).toBe(2);
  });
  it('never resends uncertain submissions or interrupted requests automatically', async () => {
    await ticket();
    uncertain = true;
    await processOne();
    expect(await db.supportNotification.count({ where: { status: 'UNKNOWN' } })).toBe(1);
    expect(await processOne()).toBe(false);
    expect(calls).toHaveLength(1);
    await db.supportNotification.updateMany({ data: { status: 'PROCESSING' } });
    await recover();
    expect(await db.supportNotification.count({ where: { status: 'UNKNOWN' } })).toBe(1);
  });
  it('limits new requests and counts duplicates only once', async () => {
    const fixture = await account();
    for (let i = 0; i < 5; i++)
      expect((await request('/support', 'POST', input(), fixture.cookie)).status).toBe(201);
    expect((await request('/support', 'POST', input(), fixture.cookie)).status).toBe(429);
  });
});
