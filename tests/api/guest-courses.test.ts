import { registrationConsents } from '../registration-consents';
import { analyticsCookie } from '../../packages/shared/src/analytics';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
let base = '';
let cookie = '';
let server: Server;
let db: PrismaClient;
const schema = `langplot_test_${randomUUID().replaceAll('-', '')}`;
async function request(route: string, method = 'GET', data?: unknown, sessionCookie = cookie) {
  if (['/session/register', '/session/owner'].includes(route) && data && typeof data === 'object')
    data = { ...registrationConsents, ...data };
  const response = await fetch(`${base}${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      ...(bulk ? { 'X-LangPlot-QA': '1' } : {}),
      ...(sessionCookie ? { Cookie: sessionCookie } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const payload = await response.json();
  return { status: response.status, data: payload, headers: response.headers };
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
  registerCoreRoutes();
  chat.registerChatRoutes();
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

let bulk = false;
const cookies = (headers: Headers) =>
  headers
    .getSetCookie()
    .map((s) => s.split(';')[0])
    .join('; ');
async function guest(consent = '') {
  const r = await request('/guest/start', 'POST', {}, consent);
  expect(r.status).toBe(200);
  return [consent, cookies(r.headers)].filter(Boolean).join('; ');
}
function client(who: string) {
  return async (path: string, input?: unknown) => {
    const response = await request(path, input ? 'POST' : 'GET', input, who);
    expect(response.status, path + ' ' + JSON.stringify(response.data.error)).toBe(200);
    return response.data;
  };
}
async function walkthrough(who: string, slug: string) {
  const call = client(who);
  let { play } = await call('/lessons/' + slug + '/plays', {});
  const route = '/plays/' + play.id;
  for (let i = 0; i < 300 && play.view.layout !== 'end'; i++) {
    if (play.view.layout === 'phone') {
      let conversation = await call(route + '/messages');
      expect(conversation.remaining).toBe(3);
      for (let j = 0; j < 12 && !conversation.phone?.completed; j++) {
        const phone = conversation.phone;
        expect(phone?.replies?.length, slug + ' scripted replies').toBeGreaterThan(0);
        const choice = phone.replies[0];
        conversation = await call(route + '/messages', {
          requestId: randomUUID(),
          text: choice.text,
          replyId: choice.id,
          phoneRevision: phone.revision,
        });
        expect(conversation.exchange.source).toBe('script');
      }
      expect(conversation.phone.completed).toBe(true);
      expect((await call(route + '/messages')).remaining).toBe(3);
    }
    const action = {
      revision: play.revision,
      requestId: randomUUID(),
      choiceId: play.state.exerciseResult ? 'continue-exercise' : play.view.choices[0].id,
    };
    const result = await call(route + '/actions', action);
    if (!i)
      expect((await call(route + '/actions', action)).play.revision).toBe(result.play.revision);
    play = result.play;
  }
  expect(play.view.layout, slug).toBe('end');
  return play;
}

describe.sequential('Guest courses', () => {
  it('runs all 27 free lessons in order, ignores analytics refusal, and transfers every course together', async () => {
    bulk = true;
    const who = await guest(),
      call = client(who);
    expect((await call('/guest/courses')).courses).toHaveLength(0);
    for (const language of ['es', 'de', 'en'])
      for (const level of ['a1', 'a2', 'b1']) {
        const path = '/courses/' + language + '/' + level;
        const { lessons, access } = await call(path);
        expect(access).toBe('guest');
        expect(lessons.slice(0, 4).map((l: any) => l.locked)).toEqual([false, true, true, true]);
        expect(lessons[3]).toMatchObject({ gate: 'register', theoryOpen: false, replayFrom: null });
        expect(
          (await request('/lessons/' + lessons[1].slug + '/plays', 'POST', {}, who)).status,
        ).toBe(403);
        for (const lesson of lessons.slice(0, 3)) {
          const slug = lesson.slug;
          await call('/lessons/' + slug + '/theory');
          const play = await walkthrough(who, slug);
          await call('/plays/' + play.id + '/story');
          const runs = await call('/lessons/' + slug + '/runs');
          expect(runs.course.nextLesson?.slug).toBe(
            lesson.number === 3 ? undefined : lessons[lesson.number].slug,
          );
        }
        expect(
          (await request('/lessons/' + lessons[3].slug + '/plays', 'POST', {}, who)).status,
        ).toBe(403);
        expect(
          (await request('/lessons/' + lessons[3].slug + '/theory', 'GET', undefined, who)).status,
        ).toBe(403);
        await call(path + '/story');
      }
    expect(await db.guestStep.count()).toBe(0);
    const saved = await call('/guest/courses');
    expect(saved.courses).toHaveLength(9);
    expect(
      saved.courses.every((c: any) => c.completedLessons === 3 && c.continueLesson.number === 4),
    ).toBe(true);
    const user = await request(
      '/session/register',
      'POST',
      { email: 'multiple-courses@example.test', password: randomUUID() },
      who,
    );
    expect(user.status).toBe(200);
    const member = client(cookies(user.headers));
    expect((await member('/my-courses')).courses).toHaveLength(9);
    for (const c of saved.courses.filter((c: any) => c.level === 'A1'))
      await member('/lessons/' + c.continueLesson.slug + '/plays', {});
    expect((await request('/guest/courses', 'GET', undefined, who)).data.courses).toHaveLength(0);

    // Expiring a real trial in the middle of an ongoing session must be enforced per play.
    const { lessons } = await member('/courses/es/a1');
    const playAt = async (n: number) =>
      (await member('/lessons/' + lessons[n - 1].slug + '/plays', {})).play;
    const free = await playAt(2);
    const replay = (await member('/plays/' + free.id + '/replay', {})).play;
    const paid = await playAt(4);
    const first = await member('/plays/' + paid.id + '/actions', {
      revision: paid.revision,
      requestId: randomUUID(),
      choiceId: paid.view.choices[0].id,
    });
    const owner = { userId: user.data.user.id };
    await db.billingAccount.update({
      where: owner,
      data: { trialEndsAt: new Date(Date.now() - 1000) },
    });
    const outsider = await guest();
    for (const suffix of ['', '/story', '/messages']) {
      const path = '/plays/' + paid.id + suffix;
      expect((await request(path, 'GET', undefined, cookies(user.headers))).status).toBe(402);
      expect(
        (await request('/plays/' + replay.id + suffix, 'GET', undefined, outsider)).status,
      ).toBe(403);
    }
    await member('/lessons/' + lessons[1].slug + '/theory');
    await member('/plays/' + replay.id + '/story');
    const finished = await walkthrough(cookies(user.headers), lessons[1].slug);
    expect(finished.id).toBe(replay.id);
    expect((await member('/courses/es/a1')).lessons[3].gate).toBe('subscribe');
    await db.billingAccount.update({
      where: owner,
      data: { accessUntil: new Date(Date.now() + 86400000) },
    });
    const restored = await playAt(4);
    expect(restored.id).toBe(paid.id);
    expect(restored.state).toEqual(first.play.state);
    expect(restored.revision).toBe(first.play.revision);
  }, 360000);

  it('preserves the first visit and course history across retries, consent and registration', async () => {
    bulk = false;
    const session = await guest();
    const accepted = session + '; ' + analyticsCookie + '=local.' + Date.now();
    const visit = await request(
      '/visit',
      'POST',
      { source: 'vk', campaign: 'spanish', device: 'phone', entry: 'home' },
      accepted,
    );
    const visitor = accepted + '; ' + cookies(visit.headers);
    const call = client(visitor);
    await call('/visit', { source: 'other' });
    await call('/visit/step', { step: 'choose', language: 'es' });
    await call('/visit/step', { step: 'level', language: 'es', level: 'A1' });
    const slug = 'es-a1-v2-001';
    const first = await walkthrough(visitor, slug);
    await call('/plays/' + first.id + '/replay', {});
    await walkthrough(visitor, slug);
    await call('/lessons/en-a2-v3-001/plays', {});
    const user = await request(
      '/session/register',
      'POST',
      { email: 'journey@example.test', password: randomUUID() },
      visitor,
    );
    expect(user.status).toBe(200);
    const { acquisition } = await import('../../apps/api/src/acquisition.js');
    const record = await db.productVisit.findFirstOrThrow({ where: { source: 'vk' } });
    expect(record.registeredAt).toBeTruthy();
    const week = 7 * 86400000;
    await db.productVisit.update({
      where: { id: record.id },
      data: { firstAt: new Date(record.registeredAt!.getTime() - week) },
    });
    const report = () =>
      db.$transaction((tx) => acquisition(tx, { source: 'vk', level: 'A1' }, new Date()));
    const data = await report();
    expect(data.groups[0]).toMatchObject({
      visits: 1,
      mature: 1,
      registered7: 1,
      accounts: 1,
      lessonOpens: 1,
      lessons: 1,
      responses: 1,
      phones: 1,
    });
    expect(data.guests[0]?.steps.filter((s) => s.step === 'action')).toHaveLength(2);
    expect(data.guests[0]?.steps.filter((s) => s.step === 'lesson')).toHaveLength(3);
    expect(JSON.stringify(data.guests)).not.toContain('journey@example.test');
    await db.productVisit.update({
      where: { id: record.id },
      data: { firstAt: new Date(record.registeredAt!.getTime() - week - 1) },
    });
    expect((await report()).groups[0]?.registered7).toBe(0);
    await request('/visit', 'DELETE', {}, visitor);
    expect((await report()).totalGuests).toBe(0);
    expect((await client(cookies(user.headers))('/my-courses')).courses).toHaveLength(2);
  }, 75000);
});

it('reserves the last free message across runs, releases failures, and accepts a script at zero', async () => {
  bulk = true;
  const who = await guest(),
    call = client(who);
  const { play } = await call('/lessons/en-a2-v3-001/plays', {});
  const first = await db.playthrough.findUniqueOrThrow({
    where: { id: play.id },
    include: { contentVersion: true },
  });
  const phone = (first.contentVersion.data as any).lesson.phone;
  const state = { ...play.state, sceneId: phone, visited: [...play.state.visited, phone] };
  await db.playthrough.update({ where: { id: play.id }, data: { state } });
  const second = await db.playthrough.create({
    data: {
      state,
      userId: first.userId,
      contentVersionId: first.contentVersionId,
      language: first.language,
      runNumber: 2,
    },
  });
  const path = (id: string) => '/plays/' + id + '/messages';
  const msg = { text: '/error', requestId: randomUUID() };
  const test = await call(path(play.id), msg);
  expect(test.exchange.status).toBe('failed');
  expect((await call(path(play.id))).remaining).toBe(3);
  const retry = await call(path(play.id), msg);
  expect(retry.exchange.status).toBe('completed');
  expect((await call(path(play.id), msg)).exchange.id).toBe(retry.exchange.id);
  await call(path(play.id), { text: 'I think the bus is very late.', requestId: randomUUID() });
  expect((await call(path(second.id))).remaining).toBe(1);
  const results = await Promise.all(
    [play.id, second.id].map((id) =>
      request(path(id), 'POST', { text: 'What is the next stop?', requestId: randomUUID() }, who),
    ),
  );
  expect(results.map((r) => r.status).sort()).toEqual([200, 429]);
  const current = await call(path(second.id));
  expect(current.remaining).toBe(0);
  const reply = current.phone.replies[0];
  expect(
    (await call(path(second.id), { requestId: randomUUID(), text: reply.text, replyId: reply.id }))
      .exchange.source,
  ).toBe('script');
  expect((await call(path(play.id))).remaining).toBe(0);
}, 30000);
it('merges different winning courses under simultaneous logins and retains the guest visit without a signup', async () => {
  bulk = false;
  const credentials = { email: 'existing-courses@example.test', password: randomUUID() };
  const account = await request('/session/register', 'POST', credentials, '');
  const existing = client(cookies(account.headers));
  const accepted = analyticsCookie + '=local.' + Date.now();
  const visit = await request('/visit', 'POST', { source: 'merge-test' }, accepted);
  const browser = await guest(accepted + '; ' + cookies(visit.headers)),
    visitor = client(browser);
  const open = (code: string) => '/lessons/' + code + '/plays';
  const eng = open('en-a2-v3-001'),
    spa = open('es-a1-v2-001'),
    ger = open((await visitor('/courses/de/a1')).lessons[0].slug);
  const advance = async (call: ReturnType<typeof client>, slug: string) => {
    const { play } = await call(slug, {});
    await call('/plays/' + play.id + '/actions', {
      revision: 0,
      choiceId: play.view.choices[0].id,
      requestId: randomUUID(),
    });
    return play.id;
  };
  const en = await advance(existing, eng);
  const stale = (await visitor(eng, {})).play;
  await existing(spa, {});
  const es = await advance(visitor, spa);
  const de = (await visitor(ger, {})).play.id;
  const login = await Promise.all(
    [1, 2].map(() => request('/session/login', 'POST', credentials, browser)),
  );
  expect(login.some((r) => r.status === 200)).toBe(true);
  const main = client(cookies(login.find((r) => r.status === 200)!.headers));
  expect((await main(eng, {})).play.id).toBe(en);
  expect((await main(spa, {})).play.id).toBe(es);
  expect((await main(ger, {})).play.id).toBe(de);
  expect((await main('/lessons/en-a2-v3-001/runs')).runs).toHaveLength(2);
  expect((await db.playthrough.findUniqueOrThrow({ where: { id: stale.id } })).historyOnly).toBe(
    true,
  );
  expect(await db.playthrough.count({ where: { userId: account.data.user.id } })).toBe(5);
  const record = await db.productVisit.findFirstOrThrow({ where: { source: 'merge-test' } });
  expect(record.signedInAt).toBeTruthy();
  expect(record.registeredAt).toBeNull();
  expect(record.excluded).toBe(false);
}, 30000);
