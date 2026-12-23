import { registrationConsents } from '../registration-consents';
import { analyticsCookie, analyticsLifetime } from '../../packages/shared/src/analytics';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { createDraft } from '../../packages/shared/src/content.js';
import { readFileSync } from 'node:fs';
import { PlayablePackage } from '../../packages/shared/src/content.js';
import { lessonScene } from '../../packages/shared/src/lesson-engine.js';
import lessonPackage from '../../content/lessons/en-a2-v3-001.json';
import legacyPackage from '../../content/lessons/last-row.json';
import { CourseResponse, TheoryResponse } from '../../packages/shared/src/courses.js';
import { fixtureFor, initialState } from '../../packages/shared/src/engine';
let base = '';
let cookie = '';
let server: Server;
let db: PrismaClient;
let recoverJobs: () => Promise<void>;
let recoverChats: () => Promise<void>;
const schema = `langplot_test_${randomUUID().replaceAll('-', '')}`;
async function request(route: string, method = 'GET', data?: unknown, sessionCookie = cookie) {
  if (['/session/register', '/session/owner'].includes(route) && data && typeof data === 'object')
    data = { ...registrationConsents, ...data };
  const response = await fetch(`${base}${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      ...(route.endsWith('/actions') ? { 'X-LangPlot-QA': '1' } : {}),
      ...(sessionCookie ? { Cookie: sessionCookie } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const payload = await response.json();
  return { status: response.status, data: payload, headers: response.headers };
}
async function technicalFixture(language: 'en' | 'de') {
  const data = fixtureFor(language),
    owner = await db.user.findUniqueOrThrow({ where: { email: 'owner@example.test' } });
  const version = await db.contentVersion.create({
    data: {
      packageId: 'fixture.' + randomUUID(),
      version: '1.0.0',
      language,
      level: 'A1',
      status: 'technical',
      data,
    },
  });
  return db.playthrough.create({
    data: { contentVersionId: version.id, userId: owner.id, language, state: initialState(data) },
  });
}
beforeAll(async () => {
  process.loadEnvFile(path.resolve('.env'));
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.searchParams.set('schema', schema);
  process.env.DATABASE_URL = url.toString();
  process.env.LOCAL_DEMO_MODE = 'true';
  process.env.HOST = '127.0.0.1';
  process.env.CHAT_PROVIDER = 'local';
  process.env.PAYMENTS_ENABLED = 'false';
  process.env.BILLING_MODE = 'stub';
  process.env.NODE_ENV = 'test';
  execFileSync(
    process.execPath,
    [
      path.resolve('apps/api/node_modules/prisma/build/index.js'),
      'migrate',
      'deploy',
      '--schema',
      path.resolve('apps/api/prisma/schema.prisma'),
    ],
    { env: process.env, stdio: 'pipe' },
  );
  ({ db } = await import('../../apps/api/src/db.js'));
  const { app, finishRoutes } = await import('../../apps/api/src/app.js');
  const { registerCoreRoutes } = await import('../../apps/api/src/routes.js');
  const chat = await import('../../apps/api/src/chat-routes.js');
  const studio = await import('../../apps/api/src/studio-routes.js');
  recoverJobs = studio.recoverJobs;
  recoverChats = chat.recoverChats;
  registerCoreRoutes();
  chat.registerChatRoutes();
  studio.registerStudioRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.on('listening', r));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test address');
  base = `http://127.0.0.1:${address.port}/api`;
}, 90000);
afterAll(async () => {
  if (server) await new Promise<void>((r) => server.close(() => r()));
  if (db) {
    if (!/^langplot_test_[a-f0-9]+$/.test(schema)) throw new Error('Unsafe test schema');
    await db.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await db.$disconnect();
  }
});
describe.sequential('PostgreSQL API integration', () => {
  it('claims the owner invitation once and creates an HttpOnly account session', async () => {
    expect((await request('/profile', 'GET', undefined, '')).status).toBe(401);
    const token = randomBytes(32).toString('hex');
    await db.ownerInvite.create({
      data: {
        id: 'initial',
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    const input = { name: 'Owner', email: 'owner@example.test', password: randomUUID(), token };
    const login = await request('/session/owner', 'POST', input);
    expect(
      (await request('/session/owner', 'POST', { ...input, email: 'other@example.test' })).status,
    ).toBe(403);
    expect((await request('/session/demo', 'POST', {})).status).toBe(404);
    expect(login.status).toBe(200);
    const setCookie = login.headers.get('set-cookie')!;
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    cookie = setCookie.split(';')[0]!;
    expect((await request('/session')).data.user.role).toBe('SUPERADMIN');
  });
  it('enforces roles on every entry point and immediately applies grants and revocations', async () => {
    const reg = { name: 'Ученик', email: 'Learner@example.test', password: 'Ab12!x' };
    expect(
      (await request('/session/register', 'POST', { ...reg, password: '12345' }, '')).status,
    ).toBe(400);
    expect(
      (await request('/session/register', 'POST', { ...reg, role: 'SUPERADMIN' }, '')).status,
    ).toBe(400);
    const registered = await request('/session/register', 'POST', reg, '');
    expect(registered.data.user).toMatchObject({ role: 'USER', email: 'learner@example.test' });
    expect(registered.data.user).not.toHaveProperty('passwordHash');
    expect(
      (await request('/session/register', 'POST', { ...reg, email: reg.email.toLowerCase() }, ''))
        .status,
    ).toBe(409);
    expect(
      (await request('/session/login', 'POST', { email: reg.email, password: 'incorrect' }, ''))
        .status,
    ).toBe(401);
    const signedIn = await request(
      '/session/login',
      'POST',
      { email: reg.email, password: reg.password },
      '',
    );
    const student = signedIn.headers.get('set-cookie')!.split(';')[0]!,
      id = registered.data.user.id;
    const call = (url: string, method = 'GET', payload?: unknown) =>
      request(url, method, payload, student);
    expect((await call('/courses/en/a2')).status).toBe(200);
    expect((await request('/admin/users', 'GET', undefined, '')).status).toBe(401);
    for (const [url, method] of [
      ['/admin/users', 'GET'],
      ['/admin/metrics', 'GET'],
      ['/studio/jobs', 'GET'],
      ['/studio/import', 'POST'],
      ['/studio/validate', 'POST'],
      ['/studio/publish', 'POST'],
      ['/studio/jobs', 'POST'],
    ] as const) {
      expect((await call(url, method, method === 'POST' ? {} : undefined)).status).toBe(403);
    }
    expect((await call('/profile', 'PATCH', { role: 'ADMIN' })).status).toBe(400);
    const subscriptions = await Promise.all([
      call('/subscription/test', 'POST', {}),
      call('/subscription/test', 'POST', {}),
    ]);
    expect(subscriptions.map((r) => r.status)).toEqual([410, 410]);
    expect((await call('/billing')).data.state).toBe('TRIAL');
    expect((await call('/courses/en/a2')).status).toBe(200);
    expect((await call('/studio/jobs')).status).toBe(403);
    expect((await request('/admin/users/' + id + '/role', 'PATCH', { admin: true })).status).toBe(
      200,
    );
    expect((await call('/studio/jobs')).status).toBe(200);
    expect((await call('/admin/exports', 'POST', { type: 'contacts', filters: {} })).status).toBe(
      403,
    );
    expect((await call('/admin/users/' + id + '/role', 'PATCH', { admin: false })).status).toBe(
      403,
    );
    const owner = (await request('/profile')).data.user.id;
    expect(
      (await request('/admin/users/' + owner + '/role', 'PATCH', { admin: false })).status,
    ).toBe(403);
    expect(
      (await call('/admin/users/' + id + '/notes', 'POST', { text: 'Обсудили урок' })).status,
    ).toBe(201);
    expect(
      (
        await call('/admin/users/' + id + '/contact', 'PATCH', {
          stage: 'FOLLOW_UP',
          followUp: '2020-01-01',
        })
      ).status,
    ).toBe(200);
    const filtered = await call('/admin/users?search=learner&role=ADMIN&stage=FOLLOW_UP&due=true');
    expect(filtered.data.users.map((u: { id: string }) => u.id)).toEqual([id]);
    const detail = await call('/admin/users/' + id);
    expect(detail.data.history.some((e: { text: string }) => e.text === 'Обсудили урок')).toBe(
      true,
    );
    expect((await request('/admin/users/' + id + '/role', 'PATCH', { admin: false })).status).toBe(
      200,
    );
    expect((await call('/profile')).data.user.role).toBe('USER');
    expect((await call('/admin/users/' + id)).status).toBe(403);
    expect((await call('/studio/jobs')).status).toBe(403);
    expect((await call('/session', 'DELETE', {})).status).toBe(200);
    expect((await call('/profile')).status).toBe(401);
  });
  it('reports mature cohorts, real learning events and all filtered CSV rows', async () => {
    const now = Date.now(),
      day = 86400000,
      old = new Date(now - 10 * day),
      yesterday = new Date(now - day);
    const ids = Array.from({ length: 40 }, () => randomUUID());
    await db.user.createMany({
      data: ids.map((id, i) => ({
        id,
        email: id + '@example.test',
        name: i === 0 ? '=опасно; "да"\nстрока' : 'Когорта',
        createdAt: old,
      })),
    });
    await db.productVisit.createMany({
      data: ids.map((userId) => ({
        id: randomUUID(),
        userId,
        source: 'fixture',
        variant: 'original',
        entry: 'home',
        firstAt: old,
      })),
    });
    await db.productVisit.createMany({
      data: [
        { id: randomUUID(), source: 'fixture', variant: 'original', firstAt: yesterday },
        { id: randomUUID(), source: 'fixture', variant: 'original', firstAt: old, excluded: true },
      ],
    });
    const pkg = await db.contentVersion.create({
      data: {
        packageId: lessonPackage.manifest.id,
        version: 'test-report',
        language: 'en',
        level: 'A2',
        data: lessonPackage,
      },
    });
    for (const id of ids.slice(0, 8)) {
      const run = await db.playthrough.create({
        data: { userId: id, contentVersionId: pkg.id, language: 'en', state: {} },
      });
      await db.playEvent.createMany({
        data: [1, 7].map((n) => ({
          playthroughId: run.id,
          requestId: randomUUID(),
          kind: 'choice',
          input: {},
          result: {},
          fromScene: lessonPackage.scenes[0]!.id,
          toScene: n === 1 ? 'u1-ticket-choice' : 'end',
          terminal: n === 7,
          createdAt: new Date(old.getTime() + n * day),
        })),
      });
    }
    const q = 'source=fixture&variant=original';
    const ov = (await request('/admin/reports/overview?' + q)).data;
    const metric = (key: string) => ov.metrics.find((m: { key: string }) => m.key === key);
    expect(metric('completed7')).toMatchObject({ count: 8, base: 40, pending: 1 });
    expect(metric('visits').count).toBe(41);
    expect(metric('d7').count).toBe(8);
    const traffic = (await request('/admin/reports/acquisition?' + q)).data;
    expect(traffic.groups).toMatchObject([{ visits: 40, starts: 8, lessons: 8, mature:40 },{visits:1,mature:0}]);
    expect(metric('paid30').enabled).toBe(false);
    const l = (await request('/admin/reports/lessons?' + q)).data;
    expect(l.lessons[0]).toMatchObject({ started: 8, finished: 8, replays: 0 });
    expect(l.lessons).toHaveLength(86);
    expect(l.scenes.find((s: { id: string }) => s.id === 'u1-arrival')).toMatchObject({
      people: 8,
      actions: 16,
    });
    const filters = { source: 'fixture', variant: 'original' };
    const list = (await request('/admin/users?' + q)).data;
    expect(list.total).toBe(40);
    expect(list.users).toHaveLength(20);
    const prepare = async (type: string, f: Record<string, string> = filters) =>
      (await request('/admin/exports', 'POST', { type, filters: f })).data;
    // Same learner, same chapter number, different course and different English edition.
    const { getLesson } = await import('../../apps/api/src/course-catalog.js');
    for (const slug of ['de-a1-v4-001', 'last-row']) {
      const { content, course } = getLesson(slug);
      const version = await db.contentVersion.create({
        data: {
          packageId: content.manifest.id,
          version: 'test-report',
          language: course.language,
          level: course.level,
          data: JSON.parse(JSON.stringify(content)),
        },
      });
      const run = await db.playthrough.create({
        data: {
          userId: ids[9]!,
          contentVersionId: version.id,
          language: course.language,
          state: {},
        },
      });
      await db.playEvent.create({
        data: {
          playthroughId: run.id,
          requestId: randomUUID(),
          kind: 'choice',
          input: {},
          result: {},
          fromScene: content.scenes[0]!.id,
          toScene: 'end',
          terminal: true,
          createdAt: yesterday,
        },
      });
    }
    const current = (await request('/admin/reports/lessons?' + q)).data;
    expect(current.lessons).toEqual(l.lessons);
    expect(current.scenes).toEqual(l.scenes);
    const historical = (await request('/admin/reports/overview?' + q)).data.metrics;
    expect(historical.find((m: { key: string }) => m.key === 'finished').count).toBe(9);
    expect(historical.find((m: { key: string }) => m.key === 'completed7').count).toBe(8);
    for (const [course, size] of [
      ['de/A1/first-day-intensive-2026', 65],
      ['en/A2/legacy', 90],
    ] as const) {
      const report = (
        await request('/admin/reports/lessons?' + q + '&course=' + encodeURIComponent(course))
      ).data;
      expect(report.course.id).toBe(course);
      expect(report.lessons).toHaveLength(size);
      expect(report.lessons[0]).toMatchObject({ started: 1, finished: 1, replays: 0 });
      const csv = await prepare('lessons', { ...filters, course });
      expect(csv.count).toBe(size);
      const text = await (
        await fetch(base + '/admin/exports/' + csv.id, { headers: { Cookie: cookie } })
      ).text();
      expect(text).toContain(report.course.edition);
      expect(text).toContain(report.course.label);
      expect((await prepare('scenes', { ...filters, course })).count).toBe(report.scenes.length);
    }
    expect((await request('/admin/reports/lessons?course=unknown')).status).toBe(400);
    const pre = await prepare('contacts');
    expect(pre.count).toBe(40);
    const bytes = Buffer.from(
      await (
        await fetch(base + '/admin/exports/' + pre.id, { headers: { Cookie: cookie } })
      ).arrayBuffer(),
    );
    expect([...bytes.subarray(0, 3)]).toEqual([239, 187, 191]);
    expect(bytes.toString()).toContain(`"'=опасно; ""да""\nстрока"`);
    expect(await db.contactExport.count({ where: { rows: 40 } })).toBe(1);
    const pseudo = await prepare('students', { ...filters, segment: 'completed7' });
    expect(pseudo.count).toBe(8);
    expect(
      await (
        await fetch(base + '/admin/exports/' + pseudo.id, { headers: { Cookie: cookie } })
      ).text(),
    ).not.toContain('@example.test');
    const { confirmFirstPayment } = await import('../../apps/api/src/visits.js');
    await confirmFirstPayment(ids[0]!, 'verified-test', yesterday);
    await confirmFirstPayment(ids[0]!, 'verified-test', yesterday);
    expect(await db.firstPayment.count({ where: { userId: ids[0] } })).toBe(1);
    await db.user.deleteMany({ where: { id: { in: ids } } });
  }, 30000);
  it('saves settings and language across database reconnection', async () => {
    expect(
      (await request('/profile/selection', 'PUT', { language: 'de', level: 'B2' })).status,
    ).toBe(200);
    expect(
      (
        await request('/profile', 'PATCH', {
          name: 'Тестовый пользователь',
          nativeLanguage: 'ru',
          sound: false,
          subtitles: true,
          reducedMotion: true,
        })
      ).status,
    ).toBe(200);
    await db.$disconnect();
    const result = await request('/profile');
    expect(result.data.user).toMatchObject({
      language: 'de',
      level: 'B2',
      name: 'Тестовый пользователь',
      sound: false,
    });
    expect(
      (await request('/profile/selection', 'PUT', { language: 'xx', level: 'A1' })).status,
    ).toBe(400);
  });
  it('isolates play ownership', async () => {
    const play = await technicalFixture('en');
    const other = await db.user.create({ data: { name: 'Other' } });
    await db.playthrough.update({ where: { id: play.id }, data: { userId: other.id } });
    expect((await request(`/plays/${play.id}`)).status).toBe(404);
  });
  it('atomically saves choices, replays ids, rejects conflicts', async () => {
    const play = await technicalFixture('en');
    const action = { requestId: randomUUID(), revision: 0, choiceId: 'observe' };
    const results = await Promise.all([
      request(`/plays/${play.id}/actions`, 'POST', action),
      request(`/plays/${play.id}/actions`, 'POST', action),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(results[0]!.data).toEqual(results[1]!.data);
    expect(results[0]!.data.play.revision).toBe(1);
    expect(await db.playEvent.count({ where: { playthroughId: play.id } })).toBe(1);
    expect((await request(`/plays/${play.id}/actions`, 'POST', action)).data).toEqual(
      results[0]!.data,
    );
    expect(
      (await request(`/plays/${play.id}/actions`, 'POST', { ...action, choiceId: 'continue' }))
        .status,
    ).toBe(409);
    expect(
      (await request(`/plays/${play.id}/actions`, 'POST', { ...action, requestId: randomUUID() }))
        .data.error.code,
    ).toBe('REVISION_CONFLICT');
    expect((await request(`/plays/${play.id}`)).data.play.state.flags.observed).toBe(true);
  });
  it('allows only one of two different concurrent choices', async () => {
    const play = await technicalFixture('de');
    const responses = await Promise.all(
      ['observe', 'continue'].map((choiceId) =>
        request(`/plays/${play.id}/actions`, 'POST', {
          requestId: randomUUID(),
          revision: 0,
          choiceId,
        }),
      ),
    );
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await db.playEvent.count({ where: { playthroughId: play.id } })).toBe(1);
  });
  it('persists messages exactly once and retries a failed provider', async () => {
    const play = await technicalFixture('en');
    const input = { requestId: randomUUID(), text: 'Hello' };
    const first = await request(`/plays/${play.id}/messages`, 'POST', input);
    expect(first.data.exchange.status).toBe('completed');
    expect(first.data.exchange.replies).toEqual([first.data.exchange.reply]);
    expect((await request(`/plays/${play.id}/messages`, 'POST', input)).data.exchange.id).toBe(
      first.data.exchange.id,
    );
    expect(await db.learningAttempt.count({ where: { sourceId: first.data.exchange.id } })).toBe(1);
    const fail = { requestId: randomUUID(), text: '/error' };
    expect((await request(`/plays/${play.id}/messages`, 'POST', fail)).data.exchange.status).toBe(
      'failed',
    );
    expect((await request(`/plays/${play.id}/messages`, 'POST', fail)).data.exchange.status).toBe(
      'completed',
    );
    expect((await request(`/plays/${play.id}/messages`)).data.messages).toHaveLength(2);
  });
  it('cancels generation without applying learning results', async () => {
    const play = await technicalFixture('en');
    const input = { requestId: randomUUID(), text: '/timeout' };
    const pending = request(`/plays/${play.id}/messages`, 'POST', input);
    let exchange;
    for (let i = 0; i < 30; i++) {
      exchange = await db.chatExchange.findUnique({
        where: { playthroughId_requestId: { playthroughId: play.id, requestId: input.requestId } },
      });
      if (exchange) break;
      await new Promise((r) => setTimeout(r, 25));
    }
    expect(exchange).toBeTruthy();
    expect(
      (
        await request(`/plays/${play.id}/messages`, 'POST', {
          requestId: randomUUID(),
          text: 'A second message',
        })
      ).data.error.code,
    ).toBe('CHAT_BUSY');
    expect(
      (await request(`/plays/${play.id}/messages/${input.requestId}/cancel`, 'POST', {})).status,
    ).toBe(200);
    expect((await pending).data.exchange.status).toBe('cancelled');
    expect(await db.learningAttempt.count({ where: { sourceId: exchange!.id } })).toBe(0);
  });
  it('runs the studio graph, exports draft, imports immutable versions, rejects publish', async () => {
    const created = await request('/studio/jobs', 'POST', {
      brief: 'Prepare a neutral skeleton for future review',
      language: 'en',
      level: 'A1',
    });
    expect(created.status).toBe(202);
    let job;
    for (let i = 0; i < 50; i++) {
      job = (await request('/studio/jobs')).data.jobs.find(
        (x: { id: string }) => x.id === created.data.job.id,
      );
      if (job?.status === 'completed') break;
      await new Promise((r) => setTimeout(r, 60));
    }
    expect(job.status).toBe('completed');
    expect(job.report.publishable).toBe(false);
    const exported = await request(`/studio/jobs/${job.id}/export`);
    expect(exported.data.scenes).toEqual([]);
    expect((await request('/studio/import', 'POST', exported.data)).status).toBe(200);
    expect((await request('/studio/import', 'POST', exported.data)).status).toBe(409);
    expect((await request('/studio/publish', 'POST', exported.data)).data.error.code).toBe(
      'NOT_PUBLISHABLE',
    );
  });
  it('rejects path traversal and oversized imports', async () => {
    const p = createDraft('test brief', 'en', 'A1', 'unsafe.test');
    p.resources = [{ id: 'bad', path: 'assets/../../secret.png', mediaType: 'image' }];
    expect((await request('/studio/import', 'POST', p)).status).toBe(400);
    expect((await request('/studio/import', 'POST', { junk: 'x'.repeat(1100000) })).status).toBe(
      413,
    );
  });
  it('attributes the first language, deduplicates steps, and saves the demo without a grade', async () => {
    const report = '/admin/reports/acquisition';
    const filters = {
      source: 'vk-sample',
      campaign: 'Языки',
      device: 'phone',
      medium: 'cpc',
      creative: 'airport',
      entry: 'demo',
    };
    const url = report + '?' + new URLSearchParams(filters) + '&language=es';
    const before = (await request(url)).data.accounts;
    const consent = analyticsCookie + '=local.' + Date.now();
    const visit = await request('/visit', 'POST', filters, consent);
    const token = visit.headers.getSetCookie()[0]!.split(';')[0]!;
    const visitor = token + '; ' + consent;
    const emit = (step: string, extras: object = {}, c = visitor) =>
      request('/visit/step', 'POST', { step, language: 'es', ...extras }, c);
    expect((await emit('accounts')).status).toBe(400);
    expect((await emit('answer', { email: 'unwanted@example.test' })).status).toBe(400);
    await emit('choose', {}, token);
    for (const step of ['open', 'answer', 'answer', 'finish', 'form', 'submit'])
      expect((await emit(step)).status).toBe(200);
    await emit('open', { language: 'de' });
    await emit('error', { reason: 'field' });
    const demo = { language: 'es', answers: [1, 1] };
    const email = 'sample@example.test',
      password = randomUUID();
    expect(
      (
        await request(
          '/session/register',
          'POST',
          { email, password, demo: { ...demo, answers: [0, 2] } },
          visitor,
        )
      ).status,
    ).toBe(400);
    const signed = await request('/session/register', 'POST', { email, password, demo }, visitor);
    expect(signed.data.user).toMatchObject({
      name: 'Исследователь',
      language: 'es',
      level: 'A1',
      marketingSubscribed: false,
    });
    const account = signed.headers
      .getSetCookie()
      .find((c) => c.startsWith('langplot_session='))!
      .split(';')[0]!;
    expect((await request('/demo/es', 'GET', undefined, account)).data.result).toEqual(demo);
    expect((await request('/demo/de', 'GET', undefined, account)).data.result).toBeNull();
    expect((await request('/demo/es', 'GET', undefined, '')).status).toBe(401);
    expect((await request(url, 'GET', undefined, account)).status).toBe(403);
    expect((await request(report + '?device=other')).status).toBe(400);
    expect(await db.playthrough.count({ where: { userId: signed.data.user.id } })).toBe(0);
    const direct = await request(
      '/session/register',
      'POST',
      { email: 'no-tracking@example.test', password },
      '',
    );
    expect(direct.status).toBe(200);
    const data = (await request(url)).data;
    expect(data.accounts).toBe(before + 2);
    expect(data.groups).toMatchObject([
      {
        ...filters,
        language: 'es',
        visits: 1,
        choices: 0,
        opens: 1,
        answers: 1,
        finishes: 1,
        forms: 1,
        attempts: 1,
        errors: 1,
        accounts: 1,
        starts: 0,
        lessons: 0,
        paid: 0,
      },
    ]);
    expect(data.errors).toEqual([{ label: 'Поля формы', count: 1 }]);
    expect((await request(url.replace('language=es', 'language=de'))).data.groups).toEqual([]);
    const pre = (
      await request('/admin/exports', 'POST', {
        type: 'acquisition',
        filters: { ...filters, language: 'es' },
      })
    ).data;
    expect(pre.count).toBe(1);
    const csv = await (
      await fetch(base + '/admin/exports/' + pre.id, { headers: { Cookie: cookie } })
    ).text();
    expect(csv).toContain('Языки');
    expect(csv.replaceAll('"', '')).toContain(
      'vk-sample;cpc;Языки;airport;phone;es;demo;1;0;1;1;1;1;1;1;1;0;0;0',
    );
    expect(csv).not.toContain(email);
    const second = { language: 'de', answers: [0, 1] };
    const logged = await request('/session/login', 'POST', { email, password, demo: second }, '');
    expect(logged.status).toBe(200);
    expect(await db.demoResult.count({ where: { userId: signed.data.user.id } })).toBe(2);
    await request('/visit', 'DELETE', {}, token);
    expect((await request(url)).data).toMatchObject({ groups: [], accounts: before + 2 });
    expect(await db.acquisitionEvent.count()).toBe(0);
  });
  it('only creates visits with a current LangPlot opt-in, independently of VK and guest access', async () => {
    const source = 'cookie-preferences';
    const data = { source };
    for (const value of [
      '',
      'none.' + Date.now(),
      'vk.' + Date.now(),
      'all.invalid',
      'all.' + (Date.now() - analyticsLifetime * 1000),
    ]) {
      const { headers } = await request(
        '/visit',
        'POST',
        data,
        value && analyticsCookie + '=' + value,
      );
      expect(headers.get('set-cookie')).toBeNull();
    }
    const guest = await request('/guest/start', 'POST', data, '');
    expect(guest.data).toEqual({ guest: true });
    expect(guest.headers.get('set-cookie')).not.toContain('langplot_visit_');
    const count = () => db.productVisit.count({ where: { source } });
    expect(await count()).toBe(0);
    const accepted = await request(
      '/visit',
      'POST',
      data,
      analyticsCookie + '=local.' + Date.now(),
    );
    expect(accepted.headers.get('set-cookie')).toContain('Max-Age=' + analyticsLifetime);
    expect(await count()).toBe(1);
    const token = accepted.headers.getSetCookie()[0]!.split(';')[0]!;
    const revoked = await request('/visit', 'DELETE', {}, token);
    expect(revoked.status).toBe(200);
    expect(await count()).toBe(0);
  });
  it('limits guests to their own free lessons and claims their run only after valid authentication', async () => {
    const sessionCookie = (headers: Headers) =>
      headers
        .getSetCookie()
        .find((value) => value.startsWith('langplot_session='))!
        .split(';')[0]!;
    const start = async () => {
      const res = await request(
        '/guest/start',
        'POST',
        { source: 'guest-entry' },
        analyticsCookie + '=all.' + Date.now(),
      );
      expect(res.data).toEqual({ guest: true });
      return sessionCookie(res.headers);
    };
    const guest = await start(),
      other = await start();
    const reg = {
      email: 'guest-claim@example.test',
      name: 'Путешественник',
      password: 'learner-guest-password',
    };
    const as = (token: string, path: string, method = 'GET', input?: unknown) =>
      request(path, method, input, token);
    expect((await as(guest, '/profile')).status).toBe(401);
    expect((await as(guest, '/session')).data.user).toBeNull();
    expect((await as(guest, '/lessons/last-row/theory')).status).toBe(200);
    expect((await as(guest, '/lessons/letter-l/theory')).status).toBe(403);
    expect((await as(guest, '/lessons/another-lesson/plays', 'POST', {})).status).toBe(403);
    expect((await as(guest, '/guest/start', 'POST', {})).headers.get('set-cookie')).toBeNull();
    const play = (await as(guest, '/lessons/last-row/plays', 'POST', {})).data.play;
    const route = '/plays/' + play.id;
    const theory = await as(guest, '/lessons/last-row/theory?playId=' + play.id);
    expect(theory.data).toMatchObject({ slug: 'en-a2-v3-001', completed: false });
    expect((await as(other, '/lessons/last-row/theory?playId=' + play.id)).status).not.toBe(200);
    expect((await as(other, route)).status).toBe(403);
    expect((await as(other, route + '/messages')).status).toBe(403);
    expect((await as(guest, route + '/replay', 'POST', {})).status).toBe(409);
    const next = {
      requestId: randomUUID(),
      choiceId: play.view.choices[0].id,
      revision: play.revision,
    };
    expect((await as(guest, route + '/actions', 'POST', next)).data.play.revision).toBe(1);
    const counts = async () => {
      const report = await request('/admin/reports/overview?source=guest-entry');
      return Object.fromEntries(
        report.data.metrics.map((m: { key: string; count: number }) => [m.key, m.count]),
      );
    };
    expect(await counts()).toMatchObject({ visits: 2, registered: 0, started: 1 });
    const signed = await as(guest, '/session/register', 'POST', reg);
    expect(signed.status).toBe(200);
    const account = sessionCookie(signed.headers);
    expect(await counts()).toMatchObject({ visits: 2, registered: 1, started: 1 });
    expect((await as(account, '/guest/start', 'POST', {})).data.guest).toBe(false);
    expect((await as(account, '/lessons/last-row/plays', 'POST', {})).data.play).toMatchObject({
      id: play.id,
      revision: 1,
    });
    expect((await as(guest, route)).status).toBe(401);

    const second = (await as(other, '/lessons/last-row/plays', 'POST', {})).data.play;
    await as(other, '/plays/' + second.id + '/actions', 'POST', next);
    const credentials = { email: reg.email, password: reg.password };
    expect((await as(other, '/session/register', 'POST', reg)).status).toBe(409);
    expect(
      (await as(other, '/session/login', 'POST', { ...credentials, password: 'wrong' })).status,
    ).toBe(401);
    expect((await as(other, '/plays/' + second.id)).data.play.revision).toBe(1);
    const login = await as(other, '/session/login', 'POST', credentials);
    expect(login.status).toBe(200);
    const list = (await as(sessionCookie(login.headers), '/lessons/last-row/runs')).data.runs;
    expect(list.map((r: { id: string }) => r.id).sort()).toEqual([play.id, second.id].sort());
    expect((await as(other, '/plays/' + second.id)).status).toBe(401);
  });
  it('lists the course without starting a run or unlocking another profile’s materials', async () => {
    const count = await db.playthrough.count();
    const course = CourseResponse.parse((await request('/courses/en/a2')).data);
    expect(course.lessons.map((l) => l.number)).toEqual(
      Array.from({ length: 86 }, (_, i) => i + 1),
    );
    expect(course.lessons[0]).toMatchObject({
      slug: 'en-a2-v3-001',
      status: 'ready',
      theoryOpen: true,
      completed: false,
      locked: false,
      replayFrom: null,
    });
    expect(course.lessons[30]?.routeLessons).toHaveLength(2);
    expect(course.lessons.filter((l) => l.status === 'planned')).toHaveLength(0);
    expect((await request('/courses/de/B1')).data.lessons).toHaveLength(85);
    expect((await request('/courses/fr/a2')).status).toBe(404);
    expect((await request('/lessons/unknown/theory')).status).toBe(404);
    expect((await request('/materials')).data.lessons).toEqual([]);
    expect((await request('/lessons/last-row/theory')).data.completed).toBe(false);
    expect((await request('/materials', 'GET', undefined, '')).status).toBe(401);
    expect(await db.playthrough.count()).toBe(count);
  });
  it('keeps explicit course choices and counts completed chapters once across replays and routes', async () => {
    const reg = await request(
      '/session/register',
      'POST',
      {
        name: 'Курсы',
        email: 'my-courses@example.test',
        password: 'Ab12!x',
      },
      '',
    );
    const student = reg.headers.get('set-cookie')!.split(';')[0]!;
    const call = (path: string, method = 'GET', data?: unknown) =>
      request(path, method, data, student);
    expect((await request('/my-courses', 'GET', undefined, '')).status).toBe(401);
    expect((await call('/my-courses')).data.courses).toEqual([]);
    expect(
      (await call('/catalog')).data.worlds.every(
        (world: { levels: { level: string }[] }) =>
          world.levels.map((x) => x.level).join(',') === 'A1,A2,B1',
      ),
    ).toBe(true);
    expect((await call('/my-courses', 'POST', { language: 'de', level: 'B2' })).status).toBe(409);
    expect((await call('/my-courses', 'POST', { language: 'en', level: 'B2' })).status).toBe(409);
    const added = await Promise.all(
      [1, 2].map(() => call('/my-courses', 'POST', { language: 'en', level: 'A2' })),
    );
    expect(added.map((x) => x.status)).toEqual([200, 200]);
    expect(await db.courseEnrollment.count({ where: { userId: reg.data.user.id } })).toBe(1);
    expect((await call('/my-courses')).data.courses[0]).toMatchObject({
      completedLessons: 0,
      totalLessons: 86,
      progress: 0,
      continueLesson: { slug: 'en-a2-v3-001', started: false },
    });
    let play = (await call('/lessons/last-row/plays', 'POST', {})).data.play;
    expect((await call('/my-courses')).data.courses[0].continueLesson.started).toBe(true);
    await db.playthrough.update({
      where: { id: play.id },
      data: { state: { ...play.state, sceneId: 'end' } },
    });
    await call('/plays/' + play.id + '/replay', 'POST', {});
    expect((await call('/my-courses')).data.courses[0]).toMatchObject({
      completedLessons: 1,
      totalLessons: 86,
      progress: 1,
    });
    const { readyLessons } = await import('../../apps/api/src/course-catalog.js');
    // Build a sparse legacy history as an administrator; a learner cannot skip
    // chapters to create these saves now. The progress count must still dedupe.
    await db.user.update({ where: { id: reg.data.user.id }, data: { role: 'ADMIN' } });
    for (const lesson of [...readyLessons.values()].filter(
      (l) => l.course.language === 'en' && l.course.level === 'A2' && l.number === 31,
    )) {
      play = (await call('/lessons/' + lesson.slug + '/plays', 'POST', {})).data.play;
      await db.playthrough.update({
        where: { id: play.id },
        data: { state: { ...play.state, sceneId: 'end' } },
      });
    }
    await db.user.update({ where: { id: reg.data.user.id }, data: { role: 'USER' } });
    const summary = (await call('/my-courses')).data.courses;
    expect(summary).toHaveLength(1);
    expect(summary[0]).toMatchObject({ completedLessons: 2, totalLessons: 86, progress: 2 });
    expect((await call('/session')).data.user).toMatchObject({ language: 'en', level: 'A2' });
    // Legacy/direct lesson entry and claimed guest runs remain discoverable too.
    await db.courseEnrollment.deleteMany({ where: { userId: reg.data.user.id } });
    expect((await call('/my-courses')).data.courses[0].completedLessons).toBe(2);
  });

  it('opens theory before study and enforces sequential prerequisites on every play route with a staff bypass', async () => {
    const { readyLessons, lessonAvailability } =
      await import('../../apps/api/src/course-catalog.js');
    const actor = await db.user.create({
      data: { email: 'sequential@example.test', name: 'Порядок', passwordHash: 'fixture' },
    });
    const token = randomBytes(32).toString('hex');
    await db.session.create({
      data: {
        userId: actor.id,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    const call = (path: string, method = 'GET', data?: unknown) =>
      request(path, method, data, 'langplot_session=' + token);
    const all = [...readyLessons.values()].filter(
      (l) => l.course.language === 'en' && l.course.level === 'A2',
    );
    const first = all.find((l) => l.number === 1)!;
    const second = all.find((l) => l.number === 2)!;
    const third = all.find((l) => l.number === 3)!;
    async function seed(slug: string, finished: boolean) {
      const c = readyLessons.get(slug)!.content;
      const v = await db.contentVersion.upsert({
        where: { packageId_version: { packageId: c.manifest.id, version: c.manifest.version } },
        update: {},
        create: {
          packageId: c.manifest.id,
          version: c.manifest.version,
          language: 'en',
          level: 'A2',
          data: JSON.parse(JSON.stringify(c)),
        },
      });
      return db.playthrough.create({
        data: {
          userId: actor.id,
          contentVersionId: v.id,
          language: 'en',
          state: {
            ...initialState(c),
            ...(finished ? { sceneId: c.scenes.find((s) => s.terminal)!.id } : {}),
          },
        },
      });
    }
    const before = await db.playthrough.count({ where: { userId: actor.id } });
    const theory = TheoryResponse.parse((await call('/lessons/last-row/theory')).data);
    expect(theory.completed).toBe(false);
    expect(theory.grammarGuides[0]?.sections.length).toBeGreaterThan(0);
    expect(theory.notes.filter((n) => n.kind === 'word')).toHaveLength(23);
    expect(await db.playthrough.count({ where: { userId: actor.id } })).toBe(before);
    const course = CourseResponse.parse((await call('/courses/en/a2')).data);
    expect(course.lessons[0]).toMatchObject({ completed: false, locked: false, theoryOpen: true });
    expect(course.lessons.slice(1).every((l) => l.locked && !l.theoryOpen)).toBe(true);
    for (const slug of [second.slug, third.slug]) {
      expect((await call('/lessons/' + slug + '/theory')).data.error.code).toBe('LESSON_LOCKED');
      expect((await call('/lessons/' + slug + '/plays', 'POST', {})).status).toBe(403);
    }
    const future = await seed(third.slug, false); // Legacy save must not bypass the new rule.
    const protectedCalls: [string, string, unknown?][] = [
      ['/plays/' + future.id, 'GET'],
      [
        '/plays/' + future.id + '/actions',
        'POST',
        { requestId: randomUUID(), revision: 0, choiceId: 'start' },
      ],
      ['/plays/' + future.id + '/messages', 'GET'],
      ['/plays/' + future.id + '/story', 'GET'],
      ['/plays/' + future.id + '/prologue', 'GET'],
      ['/plays/' + future.id + '/prologue', 'PATCH', { page: 1, completed: false, revision: 0 }],
      ['/plays/' + future.id + '/messages', 'POST', { requestId: randomUUID(), text: 'Hi.' }],
      ['/plays/' + future.id + '/messages/' + randomUUID() + '/cancel', 'POST', {}],
      ['/plays/' + future.id + '/replay', 'POST', {}],
      ['/plays/' + future.id + '/review', 'POST', {}],
      ['/lessons/' + third.slug + '/runs', 'GET'],
    ];
    for (const [path, method, data] of protectedCalls)
      expect((await call(path, method, data)).data.error.code, path).toBe('LESSON_LOCKED');
    // Completing the immediately previous chapter cannot hide an earlier gap.
    await seed(second.slug, true);
    expect((await call('/lessons/' + third.slug + '/plays', 'POST', {})).status).toBe(403);
    expect((await call('/lessons/' + second.slug + '/theory')).status).toBe(200); // Previously earned materials stay readable.
    expect((await call('/lessons/' + second.slug + '/theory')).data.locked).toBe(true);
    await seed(first.slug, true);
    expect((await call('/lessons/' + third.slug + '/theory')).status).toBe(200);
    expect((await call('/lessons/' + third.slug + '/plays', 'POST', {})).data.play.id).toBe(
      future.id,
    );
    const final = all.at(-1)!;
    expect((await call('/lessons/' + final.slug + '/plays', 'POST', {})).status).toBe(403);
    for (const role of ['ADMIN'] as const) {
      await db.user.update({ where: { id: actor.id }, data: { role } });
      expect((await call('/lessons/' + final.slug + '/theory')).status).toBe(200);
      expect((await call('/lessons/' + final.slug + '/plays', 'POST', {})).status).toBe(200);
      expect(
        CourseResponse.parse((await call('/courses/en/a2')).data).lessons.every(
          (l) => !l.locked && l.theoryOpen,
        ),
      ).toBe(true);
    }
    // There is exactly one SUPERADMIN; use the real test owner's session.
    expect(
      CourseResponse.parse((await request('/courses/en/a2')).data).lessons.every(
        (l) => !l.locked && l.theoryOpen,
      ),
    ).toBe(true);
    await db.user.update({ where: { id: actor.id }, data: { role: 'SUBSCRIBER' } });
    expect((await call('/lessons/' + final.slug + '/plays', 'POST', {})).status).toBe(403);
    // The alternate routes run from chapter 29 through 42 in the intensive edition.
    const completed = new Set(all.filter((l) => l.number < 29).map((l) => l.content.manifest.id));
    completed.add(readyLessons.get('en-a2-v3-029')!.content.manifest.id);
    expect(lessonAvailability(readyLessons.get('en-a2-v3-030')!, completed).locked).toBe(false);
    expect(lessonAvailability(readyLessons.get('en-a2-v3-030b')!, completed).locked).toBe(true);
    for (const l of all.filter((l) => l.number >= 30 && l.number <= 42 && l.route === 'D'))
      completed.add(l.content.manifest.id);
    expect(lessonAvailability(readyLessons.get('en-a2-v3-043')!, completed).locked).toBe(false);
  });
  it('loads chat memory only from owned, earlier completed chapters on the pinned route', async () => {
    const { readyLessons } = await import('../../apps/api/src/course-catalog.js');
    const { storyMemory } = await import('../../apps/api/src/chat-memory.js');
    const all = [...readyLessons.values()].filter(
      (l) => l.course.language === 'en' && l.course.level === 'A2',
    );
    const actor = await db.user.create({
      data: { email: 'memory@example.test', excludedFromAnalytics: true },
    });
    const foreign = await db.user.create({
      data: { email: 'foreign-memory@example.test', excludedFromAnalytics: true },
    });
    let sequence = 0;
    const save = async (
      number: number,
      marker: string,
      date: string,
      userId = actor.id,
      route?: 'D' | 'F',
    ) => {
      const lesson = all.find((l) => l.number === number && (!route || l.route === route))!;
      const content = structuredClone(lesson.content);
      content.manifest.version = '77.0.' + ++sequence;
      const lines = content.scenes.filter((scene) => scene.layout === 'line');
      // In this edition Ada can recall only her own observed dialogue.
      lines[0]!.speakerId = 'ada';
      lines[0]!.text = marker;
      lines[1]!.speakerId = 'ada';
      lines[2]!.speakerId = 'owen';
      lines[2]!.text = 'OTHER_SPEAKER';
      lines[1]!.text = 'HIDDEN_LINE';
      content.characters[0]!.knownFacts.push('PRIVATE_OTHER_CHARACTER');
      const version = await db.contentVersion.create({
        data: {
          packageId: content.manifest.id,
          version: content.manifest.version,
          language: 'en',
          level: 'A2',
          data: JSON.parse(JSON.stringify(content)),
        },
      });
      await db.playthrough.create({
        data: {
          userId,
          contentVersionId: version.id,
          language: 'en',
          createdAt: new Date(date),
          updatedAt: new Date(date),
          state: {
            ...initialState(content),
            sceneId: content.scenes.find((s) => s.terminal)!.id,
            visited: [lines[0]!.id, lines[2]!.id, content.scenes.find((s) => s.terminal)!.id],
          },
        },
      });
    };
    await save(1, 'KNOWN_PINNED_VERSION', '2026-01-01');
    await save(1, 'OTHER_ACCOUNT', '2026-01-02', foreign.id);
    await save(1, 'AFTER_RUN_STARTED', '2026-01-25');
    await save(61, 'FUTURE_CHAPTER', '2026-01-03');
    await save(31, 'UNCHOSEN_BRANCH', '2026-01-03', actor.id, 'F');
    const current = all.find((l) => l.number === 60)!;
    const memory = await storyMemory(
      actor.id,
      current.content.manifest.id,
      initialState(current.content),
      new Date('2026-01-20'),
      'Dot Kerr',
    );
    const serialized = JSON.stringify(memory);
    expect(serialized).toContain('KNOWN_PINNED_VERSION');
    for (const secret of [
      'OTHER_ACCOUNT',
      'AFTER_RUN_STARTED',
      'FUTURE_CHAPTER',
      'UNCHOSEN_BRANCH',
      'HIDDEN_LINE',
      'OTHER_SPEAKER',
      'PRIVATE_OTHER_CHARACTER',
    ])
      expect(serialized).not.toContain(secret);
  });
  it('keeps the ticket, retries, due reviews and Mae messages bound to one run', async () => {
    const start = await request('/lessons/last-row/plays', 'POST', {});
    expect(start.status).toBe(200);
    let play = start.data.play;
    const first = play.id;
    const content = PlayablePackage.parse(lessonPackage);
    expect((await request('/courses/en/a2')).data.lessons[0]).toMatchObject({
      status: 'active',
      theoryOpen: true,
      completed: false,
    });
    expect((await request('/lessons/last-row/theory')).status).toBe(200);
    async function act(choiceId: string, requestId = randomUUID()) {
      const input = { requestId, revision: play.revision, choiceId };
      const res = await request('/plays/' + play.id + '/actions', 'POST', input);
      expect(res.status, JSON.stringify(res.data.error)).toBe(200);
      play = res.data.play;
      return input;
    }
    const messages = () => '/plays/' + play.id + '/messages';
    expect((await request(messages(), 'GET')).status).toBe(409);
    expect(
      (await request(messages(), 'POST', { requestId: randomUUID(), text: 'Hello' })).status,
    ).toBe(409);
    for (const branch of ['keep', 'give']) {
      let decided = false;
      let retried = false;
      let reviewed = false;
      for (let i = 0; i < 145 && play.view.layout !== 'phone'; i++) {
        const scene = lessonScene(content, play.state.sceneId)!;
        if (play.state.exerciseResult) {
          await act('continue-exercise');
          continue;
        }
        if (scene.id === 'u1-ticket-choice') {
          await act('u1-' + branch);
          expect((await request('/plays/' + play.id)).data.play.state.flags.kept).toBe(
            branch === 'keep',
          );
          decided = true;
          continue;
        }
        if (scene.exercise?.review) reviewed = true;
        if (scene.exercise && !retried) {
          const wrong = scene.choices.find((c) => c.id !== scene.exercise!.correct)!;
          const attempt = await act(wrong.id);
          expect(play.state.feedback).toBe(scene.exercise.feedback);
          const again = await request('/plays/' + play.id + '/actions', 'POST', attempt);
          expect(again.data.play.revision).toBe(play.revision);
          expect(
            await db.learningAttempt.count({
              where: { sourceId: 'lesson:' + play.id + ':' + attempt.requestId },
            }),
          ).toBe(1);
          retried = true;
          continue;
        }
        if (
          branch === 'give' &&
          scene.choices.some((c) => c.target === content.lesson.gate) &&
          !scene.exercise?.review
        ) {
          await db.skillState.updateMany({
            where: { userId: (await request('/profile')).data.user.id, skillId: 'v15.01' },
            data: { reviewDueAt: new Date(Date.now() - 1000) },
          });
        }
        await act(scene.exercise?.correct ?? play.view.choices[0].id);
      }
      expect(decided).toBe(true);
      expect(retried).toBe(true);
      expect(reviewed).toBe(branch === 'give');
      expect(play.state.sceneId).toBe('phone');
      expect(
        (
          await request('/plays/' + play.id + '/actions', 'POST', {
            requestId: randomUUID(),
            revision: play.revision,
            choiceId: 'finish',
          })
        ).status,
      ).toBe(409);
      const before = (await request(messages())).data;
      expect(before.opening).toContain(branch === 'keep' ? 'What time' : 'Did you give');
      expect(before.messages).toHaveLength(0);
      const reply = before.phone.replies[0];
      expect(reply.id).toBe(branch === 'keep' ? 'kept' : 'given');
      const msg = {
        requestId: randomUUID(),
        text: reply.text,
        replyId: reply.id,
        phoneRevision: before.phone.revision,
      };
      const responses = await Promise.all([
        request(messages(), 'POST', msg),
        request(messages(), 'POST', msg),
      ]);
      expect(responses.map((r) => r.status)).toEqual([200, 200]);
      expect(new Set(responses.map((r) => r.data.exchange.id)).size).toBe(1);
      const thread = (await request(messages())).data;
      expect(thread.phone.completed).toBe(true);
      expect(thread.messages[0].reply).toBe(
        lessonPackage.lesson.phoneFlow.nodes[0]!.replies.find((r) => r.id === reply.id)!
          .response[0]!.text,
      );
      await act('finish');
      expect(play.state.sceneId).toBe('end');
      expect(play.view.studySummary).toMatchObject({
        wordCount: 23,
        grammar: [{ key: 'g04-q24d963ac', title: 'Present Simple и Present Continuous' }],
        topics: { vocabulary: ['Транспорт и билеты'] },
      });
      expect(play.view.studySummary.vocabulary).toHaveLength(23);
      expect((await request(messages())).data.messages).toHaveLength(1);
      if (branch === 'keep') {
        const old = play.id;
        const counts = await Promise.all([
          db.playthrough.count(),
          db.playEvent.count(),
          db.learningAttempt.count(),
          db.chatExchange.count(),
        ]);
        const notes = TheoryResponse.parse((await request('/lessons/last-row/theory')).data).notes;
        expect(notes.map((n) => n.title)).toEqual(lessonPackage.lesson.notes.map((n) => n.title));
        expect(notes.find((n) => n.title === 'glove')?.example).toContain('under this glove');
        expect(notes.find((n) => n.kind === 'grammar')?.example).toBe(
          'I usually take the train. Today I am taking the bus.',
        );
        expect((await request('/materials')).data.lessons).toHaveLength(1);
        expect((await request('/courses/en/a2')).data.lessons[0]).toMatchObject({
          status: 'finished',
          theoryOpen: true,
          replayFrom: old,
        });
        expect(
          await Promise.all([
            db.playthrough.count(),
            db.playEvent.count(),
            db.learningAttempt.count(),
            db.chatExchange.count(),
          ]),
        ).toEqual(counts);
        const ret = await Promise.all([
          request('/plays/' + old + '/replay', 'POST', {}),
          request('/plays/' + old + '/replay', 'POST', {}),
        ]);
        expect(ret[0].data.play.id).toBe(ret[1].data.play.id);
        play = ret[0].data.play;
        expect(play.runNumber).toBe(2);
        expect(play.state.sceneId).toBe('u1-arrival');
        expect((await request('/courses/en/a2')).data.lessons[0]).toMatchObject({
          status: 'active',
          theoryOpen: true,
          replayFrom: null,
        });
        expect(
          TheoryResponse.parse((await request('/lessons/last-row/theory')).data).notes,
        ).toEqual(notes);
      }
    }
    expect(
      (await request('/lessons/last-row/runs')).data.runs.map((r: { ticket: string }) => r.ticket),
    ).toEqual(['owen', 'lev']);
    expect((await request('/plays/' + first + '/messages')).data.messages[0].text).toBe(
      'It says 6:10 PM.',
    );
  }, 120000);
  it('opens only the finished version owned by the reader', async () => {
    const user = await db.user.create({
      data: { email: 'reader@example.test', passwordHash: 'fixture', name: 'Читатель' },
    });
    const token = randomBytes(32).toString('hex');
    const readerCookie = 'langplot_session=' + token;
    await db.session.create({
      data: {
        userId: user.id,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    expect((await request('/materials', 'GET', undefined, readerCookie)).data.lessons).toEqual([]);
    expect((await request('/lessons/last-row/theory', 'GET', undefined, readerCookie)).status).toBe(
      200,
    );
    const oldVersion = await db.contentVersion.create({
      data: {
        packageId: legacyPackage.manifest.id,
        version: legacyPackage.manifest.version,
        language: 'en',
        level: 'A2',
        data: JSON.parse(JSON.stringify(legacyPackage)),
      },
    });
    const oldRun = await db.playthrough.create({
      data: {
        userId: user.id,
        contentVersionId: oldVersion.id,
        language: 'en',
        state: { sceneId: 'end', flags: {}, journal: [], choices: [], visited: ['end'] },
      },
    });
    const archivedUrl = '/lessons/last-row/theory?playId=' + oldRun.id;
    expect((await request(archivedUrl, 'GET', undefined, readerCookie)).data).toMatchObject({
      archived: true,
      slug: 'last-row',
    });
    expect((await request(archivedUrl)).status).toBe(404);
    expect(
      (await request('/lessons/last-row/theory', 'GET', undefined, readerCookie)).data.slug,
    ).toBe('en-a2-v3-001');
    const archived = structuredClone(lessonPackage);
    archived.manifest.version = '1.0.0';
    archived.lesson.notes[0]!.meaning = 'перевод из первой версии';
    const v = await db.contentVersion.create({
      data: {
        packageId: archived.manifest.id,
        version: archived.manifest.version,
        language: 'en',
        level: 'A2',
        data: JSON.parse(JSON.stringify(archived)),
      },
    });
    const state = { sceneId: 'end', flags: {}, journal: [], choices: [], visited: ['end'] };
    await db.playthrough.create({
      data: { userId: user.id, contentVersionId: v.id, language: 'en', state },
    });
    const savedTheory = TheoryResponse.parse(
      (await request('/lessons/last-row/theory', 'GET', undefined, readerCookie)).data,
    );
    expect(savedTheory.notes[0]?.meaning).toBe(archived.lesson.notes[0]!.meaning);
    expect(
      TheoryResponse.parse((await request('/lessons/last-row/theory')).data).notes[0]?.meaning,
    ).toBe(lessonPackage.lesson.notes[0]!.meaning);
    expect(
      (await request('/lessons/last-row/plays', 'POST', {}, readerCookie)).data.play.state.sceneId,
    ).toBe('end');
    const original = (await request('/lessons/last-row/plays', 'POST', {}, readerCookie)).data.play;
    const fresh = (await request('/plays/' + original.id + '/replay', 'POST', {}, readerCookie))
      .data.play;
    expect(fresh.contentVersion).toBe(
      lessonPackage.manifest.id + '@' + lessonPackage.manifest.version,
    );
    expect(
      (await request('/plays/' + original.id, 'GET', undefined, readerCookie)).data.play
        .contentVersion,
    ).toBe(archived.manifest.id + '@' + archived.manifest.version);
    expect(
      TheoryResponse.parse(
        (await request('/lessons/last-row/theory', 'GET', undefined, readerCookie)).data,
      ).notes[0]?.meaning,
    ).toBe(archived.lesson.notes[0]!.meaning);
  });
  async function storyFixture(email: string) {
    const actor = await db.user.create({
      data: { email, passwordHash: 'fixture', name: 'Сезон', role: 'ADMIN' },
    });
    const token = randomBytes(32).toString('hex'),
      ownedCookie = 'langplot_session=' + token;
    await db.session.create({
      data: {
        userId: actor.id,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    const call = (route: string, method = 'GET', data?: unknown) =>
      request(route, method, data, ownedCookie);
    async function seed(slug: string, flags: Record<string, boolean>) {
      const c = PlayablePackage.parse(
        JSON.parse(readFileSync('content/lessons/' + slug + '.json', 'utf8')),
      );
      const v = await db.contentVersion.upsert({
        where: { packageId_version: { packageId: c.manifest.id, version: c.manifest.version } },
        update: {},
        create: {
          packageId: c.manifest.id,
          version: c.manifest.version,
          language: 'en',
          level: 'A2',
          data: JSON.parse(JSON.stringify(c)),
        },
      });
      return db.playthrough.create({
        data: {
          userId: actor.id,
          contentVersionId: v.id,
          language: 'en',
          state: { sceneId: 'end', flags, visited: ['end'], choices: [], journal: [] },
        },
      });
    }
    return { actor, call, seed };
  }
  it('pins inherited story decisions and takes fresh history only when replaying', async () => {
    const { call, seed } = await storyFixture('inherited@example.test');
    const first = await seed('en-a2-v3-001', { kept: false });
    const start = (await call('/lessons/en-a2-v3-002/plays', 'POST', {})).data.play;
    expect(start.state.flags).toMatchObject({ kept: false, 'known.kept': true });
    const move = await call('/plays/' + start.id + '/actions', 'POST', {
      requestId: randomUUID(),
      revision: start.revision,
      choiceId: start.view.choices[0].id,
    });
    expect(move.status).toBe(200);
    const play = move.data.play;
    expect(play.state.sceneId).toBe('u2-line-1');
    const before = await db.playthrough.findUniqueOrThrow({ where: { id: start.id } });
    await db.playthrough.update({
      where: { id: first.id },
      data: {
        state: {
          sceneId: 'end',
          flags: { kept: true },
          visited: ['end'],
          choices: [],
          journal: [],
        },
      },
    });
    expect((await call('/plays/' + start.id)).data.play.state.flags.kept).toBe(false);
    const c = await db.contentVersion.findUniqueOrThrow({ where: { id: before.contentVersionId } });
    const content = JSON.parse(JSON.stringify(c.data));
    await db.playthrough.update({
      where: { id: start.id },
      data: {
        state: {
          sceneId: 'end',
          flags: play.state.flags,
          visited: ['phone', 'end'],
          choices: [],
          journal: [],
        },
      },
    });
    const fresh = (await call('/plays/' + start.id + '/replay', 'POST', {})).data.play;
    expect(fresh.state.flags.kept).toBe(true);
    expect((await call('/plays/' + start.id)).data.play.state.flags.kept).toBe(false);
    expect(content.lesson.contact).toBe('jo');
  });
  it('keeps routes, ending permissions and post-season reviews bound to owned attempts', async () => {
    const { actor, call, seed } = await storyFixture('season@example.test');
    try {
      await seed('en-a2-v3-028', { 'e30.a': true, 'story.route-f': false });
      const first = (await call('/lessons/en-a2-v3-029b/plays', 'POST', {})).data.play;
      expect(first.state.flags['story.route-f']).toBe(true);
      expect((await call('/lessons/en-a2-v3-029b/runs')).data.course.nextLesson.slug).toBe(
        'en-a2-v3-030b',
      );
      await seed('en-a2-v3-085', { 'e85.a': true, 'ending.h': true, 'ending.f': false });
      await db.skillState.create({
        data: {
          userId: actor.id,
          language: 'en',
          skillId: 'v15.01',
          attempts: 1,
          successes: 0,
          reviewDueAt: new Date(Date.now() - 1000),
        },
      });
      let play = (await call('/lessons/en-a2-v3-086/plays', 'POST', {})).data.play;
      const content = PlayablePackage.parse(
        JSON.parse(readFileSync('content/lessons/en-a2-v3-086.json', 'utf8')),
      );
      for (let i = 0; i < 250 && play.state.sceneId !== 'end'; i++) {
        const scene = lessonScene(content, play.state.sceneId)!;
        if (scene.layout === 'phone') {
          const message = (await call('/plays/' + play.id + '/messages')).data;
          expect(message.opening).toContain('keep your note');
          const reply = message.phone.replies[0];
          const response = await call('/plays/' + play.id + '/messages', 'POST', {
            requestId: randomUUID(),
            text: reply.text,
            replyId: reply.id,
            phoneRevision: message.phone.revision,
          });
          expect(response.data.phone.completed).toBe(true);
        }
        const result = await call('/plays/' + play.id + '/actions', 'POST', {
          requestId: randomUUID(),
          revision: play.revision,
          choiceId: play.state.exerciseResult
            ? 'continue-exercise'
            : (scene.exercise?.correct ?? play.view.choices[0].id),
        });
        expect(result.status).toBe(200);
        play = result.data.play;
      }
      expect(play.state.sceneId).toBe('end');
      const original = play.id;
      const review = (await call('/plays/' + original + '/review', 'POST', {})).data.play;
      expect(review.view.postReview).toBe(true);
      const repeated = (await call('/plays/' + original + '/review', 'POST', {})).data.play;
      expect(repeated.id).toBe(review.id);
      const { withCourseReview } = await import('../../apps/api/src/course-review.js');
      const reviewScene = lessonScene(
        withCourseReview(content, review.state.flags),
        review.state.sceneId,
      )!;
      const result = await call('/plays/' + review.id + '/actions', 'POST', {
        requestId: randomUUID(),
        revision: review.revision,
        choiceId: reviewScene.exercise!.correct,
      });
      expect(result.data.play.state.sceneId).toBe('end');
      expect(
        (await call('/plays/' + original)).data.play.state.flags['review.only'],
      ).toBeUndefined();
      const replay = (await call('/plays/' + original + '/replay', 'POST', {})).data.play;
      expect(replay.id).not.toBe(review.id);
      expect(replay.state.sceneId).toBe(content.scenes[0]!.id);
      expect((await call('/lessons/en-a2-v3-086/theory')).status).toBe(200);
      expect((await request('/plays/' + original + '/review', 'POST', {})).status).toBe(404);
    } finally {
      await db.user.delete({ where: { id: actor.id } });
    }
  }, 120000);
  it('marks unfinished work as interrupted after restart', async () => {
    const user = await db.user.findUniqueOrThrow({ where: { email: 'owner@example.test' } });
    const job = await db.studioJob.create({
      data: {
        userId: user.id,
        brief: 'Interrupted test',
        language: 'en',
        level: 'A1',
        status: 'running',
      },
    });
    const play = await db.playthrough.findFirstOrThrow({ where: { userId: user.id } });
    const chat = await db.chatExchange.create({
      data: { playthroughId: play.id, requestId: randomUUID(), text: 'Pending test' },
    });
    await recoverJobs();
    await recoverChats();
    expect((await db.studioJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe(
      'interrupted',
    );
    expect((await db.chatExchange.findUniqueOrThrow({ where: { id: chat.id } })).errorCode).toBe(
      'INTERRUPTED',
    );
  });
  it('rejects cross-origin writes and invalidates logout', async () => {
    const result = await fetch(`${base}/profile/selection`, {
      method: 'PUT',
      headers: {
        Origin: 'https://attacker.example',
        'Content-Type': 'application/json',
        Cookie: cookie,
      },
      body: JSON.stringify({ language: 'en', level: 'A1' }),
    });
    expect(result.status).toBe(403);
    expect((await request('/session', 'DELETE', {})).status).toBe(200);
    expect((await request('/profile')).status).toBe(401);
  });
});
