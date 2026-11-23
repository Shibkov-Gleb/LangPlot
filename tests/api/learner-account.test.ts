import { beforeAll, afterAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import {
  RegisterInput,
  LEGAL_VERSION,
  initialState,
  PlayablePackage,
} from '../../packages/shared/src/index';
const consent =
  'legalVersion' in RegisterInput.shape
    ? { legalVersion: LEGAL_VERSION, termsAccepted: true, personalDataConsent: true }
    : {};
const schema = 'langplot_account_' + randomUUID().replaceAll('-', '');
let db: PrismaClient,
  server: Server,
  base = '';
let recovery: typeof import('../../apps/api/src/password-recovery');
let catalog: typeof import('../../apps/api/src/course-catalog');
const cookie = (headers: Headers, name: string) =>
  headers
    .getSetCookie()
    .find((v) => v.startsWith(name + '='))
    ?.split(';')[0] ?? '';
async function call(route: string, method = 'GET', data?: unknown, cookies = '') {
  const response = await fetch(base + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      Cookie: cookies,
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  return { status: response.status, data: await response.json(), headers: response.headers };
}
beforeAll(async () => {
  process.loadEnvFile('.env');
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.searchParams.set('schema', schema);
  Object.assign(process.env, {
    DATABASE_URL: url.toString(),
    NODE_ENV: 'test',
    CHAT_PROVIDER: 'local',
    LOCAL_DEMO_MODE: 'true',
    MAIL_PROVIDER: 'unisender-go',
    MAIL_FROM_EMAIL: 'account@langplot.ru',
    UNISENDER_GO_API_KEY: 'test-recovery-key-never-used-on-network',
    PASSWORD_RECOVERY_ENABLED: 'true',
    SUPPORT_EMAIL_ENABLED: 'false',
    MARKETING_ENABLED: 'false',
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
  recovery = await import('../../apps/api/src/password-recovery');
  catalog = await import('../../apps/api/src/course-catalog');
  const { app, finishRoutes } = await import('../../apps/api/src/app');
  const { registerCoreRoutes } = await import('../../apps/api/src/routes');
  registerCoreRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.on('listening', r));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No test port');
  base = 'http://127.0.0.1:' + address.port + '/api';
}, 180000);
afterAll(async () => {
  if (server) await new Promise<void>((r) => server.close(() => r()));
  if (db) {
    if (!/^langplot_account_[a-f0-9]+$/.test(schema)) throw Error('Unsafe schema');
    await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE');
    await db.$disconnect();
  }
});
async function account() {
  const email = randomUUID() + '@account.invalid',
    password = 'Old!123';
  const r = await call('/session/register', 'POST', {
    ...consent,
    name: 'Личный кабинет QA',
    email,
    password,
  });
  expect(r.status).toBe(200);
  return {
    id: r.data.user.id as string,
    email,
    password,
    cookie: cookie(r.headers, 'langplot_session'),
  };
}
async function letter(user: { email: string }) {
  const requested = await call('/session/forgot-password', 'POST', { email: user.email });
  expect(requested.status).toBe(202);
  let password = '';
  await recovery.processRecoveryMail(async (message) => {
    password = /Временный пароль: ([^\s]+)/.exec(message.body.plaintext)![1]!;
    return 'fake-job';
  });
  expect(password.length).toBe(16);
  return password;
}
it('uses a generic recovery response and does not create records for unknown email', async () => {
  expect((await call('/session/recovery')).data.available).toBe(true);
  expect(
    (await call('/session/forgot-password', 'POST', { email: 'unknown@account.invalid' })).data,
  ).toEqual({ ok: true });
  expect(await db.passwordRecovery.count()).toBe(0);
  expect((await call('/session/forgot-password', 'POST', { email: 'bad' })).status).toBe(400);
});
it('sends one encrypted queued letter, keeps the old password working, and grants only a restricted single-use session', async () => {
  const u = await account();
  const requested = await call('/session/forgot-password', 'POST', { email: u.email });
  expect(requested.status).toBe(202);
  await call('/session/forgot-password', 'POST', { email: u.email });
  expect(await db.passwordRecovery.count({ where: { userId: u.id } })).toBe(1);
  const queued = await db.passwordRecovery.findFirstOrThrow({ where: { userId: u.id } });
  let temporary = '',
    sends = 0;
  const sender = async (message: { body: { plaintext: string } }) => {
    sends++;
    temporary = /Временный пароль: ([^\s]+)/.exec(message.body.plaintext)![1]!;
    return 'mock-job';
  };
  await Promise.all([recovery.processRecoveryMail(sender), recovery.processRecoveryMail(sender)]);
  expect(sends).toBe(1);
  expect(queued.encryptedPassword).not.toContain(temporary);
  expect(
    (await db.passwordRecovery.findUniqueOrThrow({ where: { id: queued.id } })).encryptedPassword,
  ).toBeNull();
  const normal = await call('/session/login', 'POST', { email: u.email, password: u.password });
  expect(normal.data.user.id).toBe(u.id);
  const limited = await call('/session/login', 'POST', { email: u.email, password: temporary });
  expect(limited.data).toEqual({ passwordChangeRequired: true });
  expect(cookie(limited.headers, 'langplot_session')).toBe('');
  const resetCookie = cookie(limited.headers, 'langplot_recovery_original');
  expect(resetCookie).not.toBe('');
  await db.passwordRecovery.update({ where: { id: queued.id }, data: { createdAt: new Date(Date.now() - 61000) } });
  expect((await call('/session/forgot-password', 'POST', { email: u.email })).status).toBe(202);
  expect((await call('/session/reset-password', 'GET', undefined, resetCookie)).data.valid).toBe(true);
  expect((await call('/profile', 'GET', undefined, resetCookie)).status).toBe(401);
  expect((await call('/admin/billing', 'GET', undefined, resetCookie)).status).toBe(401);
  expect(
    (await call('/session/login', 'POST', { email: u.email, password: temporary })).status,
  ).toBe(401);
  expect(
    (
      await call(
        '/session/reset-password',
        'POST',
        { password: temporary, confirmation: temporary },
        resetCookie,
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await call(
        '/session/reset-password',
        'POST',
        { password: 'New!456', confirmation: 'New!456' },
        resetCookie,
      )
    ).status,
  ).toBe(200);
  expect((await call('/profile', 'GET', undefined, u.cookie)).status).toBe(401);
  expect(
    (await call('/profile', 'GET', undefined, cookie(normal.headers, 'langplot_session'))).status,
  ).toBe(401);
  expect(
    (
      await call(
        '/session/reset-password',
        'POST',
        { password: 'Other!123', confirmation: 'Other!123' },
        resetCookie,
      )
    ).status,
  ).toBe(401);
  expect(
    (await call('/session/login', 'POST', { email: u.email, password: u.password })).status,
  ).toBe(401);
  expect(
    (await call('/session/login', 'POST', { email: u.email, password: 'New!456' })).data.user.id,
  ).toBe(u.id);
}, 45000);

it('expires a mailed password without replacing the existing password', async () => {
  const u = await account(),
    temporary = await letter(u);
  await db.passwordRecovery.updateMany({
    where: { userId: u.id },
    data: { expiresAt: new Date(Date.now() - 1) },
  });
  await recovery.processRecoveryMail(async () => {
    throw Error('No expired mail must be sent');
  });
  expect(
    (await call('/session/login', 'POST', { email: u.email, password: temporary })).status,
  ).toBe(401);
  expect(
    (await call('/session/login', 'POST', { email: u.email, password: u.password })).status,
  ).toBe(200);
});
it('retries an uncertain delivery using the same provider idempotency key', async () => {
  const u = await account();
  await call('/session/forgot-password', 'POST', { email: u.email });
  const { MailFailure } = await import('../../apps/api/src/marketing-mail');
  const keys: string[] = [];
  let receivedPassword = '';
  await recovery.processRecoveryMail(async (message) => {
    keys.push(message.idempotence_key);
    receivedPassword = /Временный пароль: ([^\s]+)/.exec(message.body.plaintext)![1]!;
    throw new MailFailure('MAIL_RESULT_UNKNOWN', true);
  });
  await recovery.processRecoveryMail(
    async (message) => {
      keys.push(message.idempotence_key);
      return 'retry-job';
    },
    new Date(Date.now() + 61000),
  );
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
  expect((await db.passwordRecovery.findFirstOrThrow({ where: { userId: u.id } })).status).toBe(
    'SENT',
  );
  // The recipient may already have the letter even if persisting delivery acknowledgement fails.
  await db.passwordRecovery.updateMany({ where: { userId: u.id }, data: { status: 'FAILED' } });
  const limited = await call('/session/login', 'POST', { email: u.email, password: receivedPassword });
  expect(limited.data).toEqual({ passwordChangeRequired: true });
  expect(cookie(limited.headers, 'langplot_session')).toBe('');
});
it('requires the current password, accepts six characters and invalidates all earlier sessions', async () => {
  const u = await account();
  expect(
    (
      await call(
        '/profile/password',
        'POST',
        { currentPassword: 'wrong', password: 'New!12', confirmation: 'New!12' },
        u.cookie,
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await call(
        '/profile/password',
        'POST',
        { currentPassword: u.password, password: 'New!12', confirmation: 'New!12' },
        u.cookie,
      )
    ).status,
  ).toBe(200);
  expect((await call('/profile', 'GET', undefined, u.cookie)).status).toBe(401);
  expect(
    (await call('/session/login', 'POST', { email: u.email, password: 'New!12' })).status,
  ).toBe(200);
});
it('reports accepted first answers, deduplicates completed lessons and ignores chat estimates and technical fixtures', async () => {
  const u = await account();
  const lesson = [...catalog.readyLessons.values()].find(
    (l) => l.course.language === 'en' && l.course.level === 'A2',
  )!;
  const content = structuredClone(lesson.content),
    terminal = content.scenes.find((s) => s.terminal)!.id;
  const exercises = content.scenes.filter((s) => s.exercise && !s.exercise.review).slice(0, 2);
  content.lesson.notes = [
    { kind: 'word', key: 'fixture.one', title: 'Ticket', meaning: 'билет' },
    { kind: 'word', key: 'fixture.two', title: 'ticket', meaning: 'билет' },
    { kind: 'word', key: 'fixture.three', title: 'Seat', meaning: 'место' },
    {
      kind: 'grammar',
      key: 'fixture.grammar',
      title: 'Present Simple',
      meaning: 'настоящее время',
    },
  ];
  PlayablePackage.parse(content);
  const version = await db.contentVersion.create({
    data: {
      packageId: content.manifest.id,
      version: content.manifest.version,
      language: 'en',
      level: 'A2',
      status: 'published',
      data: content as any,
    },
  });
  const initial = initialState(content);
  const first = await db.playthrough.create({
    data: {
      userId: u.id,
      contentVersionId: version.id,
      language: 'en',
      state: { ...initial, sceneId: terminal },
      runNumber: 1,
    },
  });
  const replay = await db.playthrough.create({
    data: {
      userId: u.id,
      contentVersionId: version.id,
      language: 'en',
      state: initial,
      runNumber: 2,
    },
  });
  const events = [
    [first.id, exercises[0]!.id, false],
    [replay.id, exercises[0]!.id, true],
    [replay.id, exercises[1]!.id, true],
  ] as const;
  for (let i = 0; i < events.length; i++) {
    const [playthroughId, fromScene, correct] = events[i]!;
    await db.playEvent.create({
      data: {
        playthroughId,
        fromScene,
        correct,
        kind: 'exercise',
        requestId: randomUUID(),
        input: {},
        result: {},
        createdAt: new Date(Date.now() - (events.length - i) * 1000),
      },
    });
  }
  await db.playEvent.create({
    data: {
      playthroughId: replay.id,
      fromScene: 'guided-example',
      correct: null,
      kind: 'guided-practice',
      requestId: randomUUID(),
      input: {},
      result: {},
    },
  });
  await db.skillState.create({
    data: {
      userId: u.id,
      language: 'en',
      skillId: 'technical.fake',
      attempts: 300,
      successes: 300,
    },
  });
  const report = await call('/progress/dashboard?language=en&level=A2', 'GET', undefined, u.cookie);
  expect(report.status).toBe(200);
  expect(report.data.summary).toMatchObject({
    completed: 1,
    words: 2,
    grammar: 1,
    answers: 2,
    correct: 1,
    repeatedAnswers: 1,
    guidedAnswers: 1,
    studyDays: 1,
  });
  expect(report.data.skills.every((s: { id: string }) => s.id !== 'technical.fake')).toBe(true);
  expect(report.data.activity.reduce((n: number, d: { actions: number }) => n + d.actions, 0)).toBe(
    4,
  );
  const other = await account();
  expect(
    (await call('/progress/dashboard', 'GET', undefined, other.cookie)).data.selected,
  ).toBeNull();
});
it('uses Moscow calendar boundaries for learning activity', async () => {
  const { moscowDay } = await import('../../apps/api/src/learner-progress');
  expect(moscowDay(new Date('2026-11-22T21:05:00Z'))).toBe('2026-11-23');
  expect(moscowDay(new Date('2026-11-22T20:55:00Z'))).toBe('2026-11-22');
});
it('does not treat a rejected recipient as successfully sent', async () => {
  const u = await account();
  expect((await call('/session/forgot-password', 'POST', { email: u.email })).status).toBe(202);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (String(input).startsWith('https://goapi.unisender.ru/'))
      return new Response(
        JSON.stringify({
          status: 'success',
          job_id: 'rejected-fixture',
          emails: [],
          failed_emails: { [u.email]: 'invalid' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    return originalFetch(input, init);
  };
  try {
    await recovery.processRecoveryMail();
  } finally {
    globalThis.fetch = originalFetch;
  }
  const row = await db.passwordRecovery.findFirstOrThrow({ where: { userId: u.id } });
  expect(row.status).toBe('FAILED');
  expect(row.encryptedPassword).toBeNull();
});
