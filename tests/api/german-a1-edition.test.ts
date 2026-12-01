import './german-v3-fixture';
import { registrationConsents } from '../registration-consents';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { PlayablePackage, GameState, initialLessonState } from '../../packages/shared/src/index';
let db: PrismaClient,
  server: Server,
  base = '',
  cookie = '',
  userId = '',
  oldId = '',
  newId = '';
const schema = 'langplot_de_a1_edition_' + randomUUID().replaceAll('-', '');
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
async function request(route: string, method = 'GET', data?: unknown, auth = cookie) {
  if (['/session/register','/session/owner'].includes(route) && data && typeof data==='object') data={...registrationConsents,...data};
  const r = await fetch(base + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      ...(auth ? { Cookie: auth } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  return { status: r.status, data: await r.json(), headers: r.headers };
}
beforeAll(async () => {
  process.loadEnvFile(path.resolve('.env'));
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.searchParams.set('schema', schema);
  process.env.DATABASE_URL = url.toString();
  process.env.NODE_ENV = 'test';
  process.env.CHAT_PROVIDER = 'local';
  process.env.LOCAL_DEMO_MODE = 'true';
  process.env.LANGPLOT_COURSE_PREVIEW = 'first-day-learning-2026';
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
  ({ db } = await import('../../apps/api/src/db.js'));
  const { app, finishRoutes } = await import('../../apps/api/src/app.js');
  const { registerCoreRoutes } = await import('../../apps/api/src/routes.js');
  const { registerChatRoutes } = await import('../../apps/api/src/chat-routes.js');
  registerCoreRoutes();
  registerChatRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.on('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing test address');
  base = 'http://127.0.0.1:' + address.port + '/api';
  const registered = await request(
    '/session/register',
    'POST',
    { name: 'Новая редакция', email: 'edition@api.invalid', password: 'Edition!42' },
    '',
  );
  expect(registered.status).toBe(200);
  cookie = registered.headers.get('set-cookie')!.split(';')[0]!;
  userId = registered.data.user.id;
  const c = PlayablePackage.parse(read('content/lessons/de-a1-001.json'));
  const version = await db.contentVersion.create({
    data: {
      packageId: c.manifest.id,
      version: c.manifest.version,
      language: 'de',
      level: 'A1',
      status: 'draft',
      data: c as never,
    },
  });
  const state = {
    ...initialLessonState(c),
    sceneId: 'end',
    visited: ['arrival', 'line-1', 'phone', 'end'],
    journal: ['Старый билет сохранён.'],
    flags: { 'de.a1.choice-1': true, 'de.a1.choice-2': false },
  };
  const old = await db.playthrough.create({
    data: {
      userId,
      contentVersionId: version.id,
      language: 'de',
      runNumber: 1,
      state: state as never,
    },
  });
  oldId = old.id;
  await db.chatExchange.create({
    data: {
      playthroughId: oldId,
      requestId: randomUUID(),
      text: 'Hallo. Das ist meine Karte.',
      reply: 'Danke. Ich prüfe das.',
      status: 'completed',
    },
  });
  const last = PlayablePackage.parse(read('content/lessons/de-a1-110.json'));
  const lastVersion = await db.contentVersion.create({
    data: {
      packageId: last.manifest.id,
      version: last.manifest.version,
      language: 'de',
      level: 'A1',
      status: 'draft',
      data: last as never,
    },
  });
  await db.playthrough.create({
    data: {
      userId,
      contentVersionId: lastVersion.id,
      language: 'de',
      state: { ...initialLessonState(last), sceneId: 'end' } as never,
    },
  });
  await db.courseOnboarding.create({
    data: {
      userId,
      language: 'en',
      level: 'A2',
      edition: 'legacy',
      completedAt: new Date(),
      page: 2,
    },
  });
}, 90000);
afterAll(async () => {
  delete process.env.LANGPLOT_COURSE_PREVIEW;
  if (server) await new Promise<void>((r) => server.close(() => r()));
  if (db) {
    if (!/^langplot_de_a1_edition_[a-f0-9]+$/.test(schema)) throw Error('Unsafe test schema');
    await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE');
    await db.$disconnect();
  }
});
describe('German A1 edition boundary', () => {
  it('starts a fresh 95 lesson course despite a finished legacy finale', async () => {
    const r = await request('/courses/de/a1');
    expect(r.status).toBe(200);
    expect(r.data.edition).toBe('first-day-learning-2026');
    expect(r.data.lessons).toHaveLength(95);
    expect(r.data.lessons[0]).toMatchObject({
      slug: 'de-a1-v3-001',
      completed: false,
      locked: false,
    });
    expect(r.data.lessons[1]).toMatchObject({ completed: false, locked: true });
    expect(r.data.archiveAvailable).toBe(true);
    const start = await request('/lessons/de-a1-v3-001/plays', 'POST', {});
    expect(start.status).toBe(200);
    newId = start.data.play.id;
    expect(start.data.play.state.flags).toEqual({'story.route-f':false});
    expect(start.data.play.prologueAvailable).toBe(true);
    const intro = await request('/plays/' + newId + '/prologue');
    expect(intro.data).toMatchObject({
      required: true,
      edition: 'first-day-learning-2026',
      courseLabel: 'Немецкий A1',
    });
    expect(intro.data.pages).toHaveLength(4);
    expect(JSON.stringify(intro.data)).not.toContain('2054');
    expect(
      (
        await request('/plays/' + newId + '/prologue', 'PATCH', {
          page: 3,
          completed: true,
          revision: 0,
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await request('/plays/' + newId + '/prologue', 'PATCH', {
          page: 0,
          completed: false,
          revision: 0,
        })
      ).status,
    ).toBe(409);
    expect(await db.courseOnboarding.count({ where: { userId } })).toBe(2);
  });
  it('retains old decisions, chat and theory while rejecting every mutation', async () => {
    const before = await db.playthrough.findUniqueOrThrow({ where: { id: oldId } });
    expect(
      (await request('/courses/de/a1/archive')).data.lessons.map((l: { slug: string }) => l.slug),
    ).toContain('de-a1-001');
    const saved = await request('/plays/' + oldId + '/archive');
    expect(saved.data.decisions).toEqual(['Старый билет сохранён.']);
    expect(saved.data.chatAvailable).toBe(true);
    expect((await request('/plays/' + oldId + '/messages')).data.messages[0]).toMatchObject({
      text: 'Hallo. Das ist meine Karte.',
      reply: 'Danke. Ich prüfe das.',
    });
    const theory = await request('/lessons/de-a1-001/theory?playId=' + oldId);
    expect(theory.status).toBe(200);
    expect(theory.data.archived).toBe(true);
    expect(theory.data.notes.length).toBeGreaterThan(0);
    for (const [route, data] of [
      ['/lessons/de-a1-001/plays', {}],
      ['/plays/' + oldId + '/replay', {}],
      ['/plays/' + oldId + '/review', {}],
      ['/plays/' + oldId + '/actions', { requestId: randomUUID(), revision: 0, choiceId: 'next' }],
      ['/plays/' + oldId + '/messages', { requestId: randomUUID(), text: 'Noch einmal.' }],
      ['/plays/' + oldId + '/messages/' + randomUUID() + '/cancel', {}],
    ] as const) {
      const r = await request(route, 'POST', data);
      expect(r.status, route).toBe(409);
      expect(r.data.error.code).toBe('EDITION_ARCHIVED');
    }
    const after = await db.playthrough.findUniqueOrThrow({ where: { id: oldId } });
    expect(after).toEqual(before);
    expect(await db.chatExchange.count({ where: { playthroughId: oldId } })).toBe(1);
    expect(await db.playEvent.count({ where: { playthroughId: oldId } })).toBe(0);
  });
  it('keeps a retry idempotent, preserves choices and completes the local phone exchange', async () => {
    const c = PlayablePackage.parse(read('content/lessons/de-a1-v3-001.json'));
    let p = (await request('/plays/' + newId)).data.play;
    let checked = false,
      guard = 0;
    while (p.state.sceneId !== 'end') {
      expect(++guard).toBeLessThan(160);
      if(p.state.exerciseResult){p=(await request('/plays/'+newId+'/actions','POST',{requestId:randomUUID(),revision:p.revision,choiceId:'continue-exercise'})).data.play;continue;}
      const s = c.scenes.find((s) => s.id === p.state.sceneId)!;
      if (s.layout === 'phone') {
        const messages = await request('/plays/' + newId + '/messages');
        expect(messages.data.opening).toContain('Lena');
        const reply=messages.data.phone.replies[0];
        const body = { requestId: randomUUID(), text:reply.text,replyId:reply.id,phoneRevision:messages.data.phone.revision };
        const first = await request('/plays/' + newId + '/messages', 'POST', body);
        expect(first.status).toBe(200);
        expect(first.data.exchange.source).toBe('script');
        expect(first.data.phone.completed).toBe(true);
        const again = await request('/plays/' + newId + '/messages', 'POST', body);
        expect(again.data.exchange.id).toBe(first.data.exchange.id);
      }
      if (s.exercise?.mode==='recall' && !checked) {
        const wrong = s.choices.find((x) => x.id !== s.exercise!.correct)!;
        const input = { requestId: randomUUID(), revision: p.revision, choiceId: wrong.id };
        const before = p.state.flags;
        const first = await request('/plays/' + newId + '/actions', 'POST', input);
        const again = await request('/plays/' + newId + '/actions', 'POST', input);
        expect(again.data).toEqual(first.data);
        expect(first.data.play.state.sceneId).toBe(s.id);
        expect(first.data.play.state.flags).toEqual(before);
        expect(
          await db.learningAttempt.count({
            where: { userId, sourceId: 'lesson:' + newId + ':' + input.requestId },
          }),
        ).toBe(1);
        p = first.data.play;
        checked = true;continue;
      }
      const choice = s.exercise
        ? s.choices.find((x) => x.id === s.exercise!.correct)!
        : s.choices[0]!;
      const r = await request('/plays/' + newId + '/actions', 'POST', {
        requestId: randomUUID(),
        revision: p.revision,
        choiceId: choice.id,
      });
      expect(r.status, s.id+' '+JSON.stringify(r.data)).toBe(200);
      p = r.data.play;
    }
    expect(checked).toBe(true);
    expect(p.state.flags).toMatchObject({ 'de.a1.choice-1': true });
    expect(await db.chatExchange.count({ where: { playthroughId: newId } })).toBe(1);
    expect((await request('/courses/de/a1')).data.lessons[1].locked).toBe(false);
    const story = await request('/plays/' + newId + '/story');
    expect(story.data.characters.find((c: { id: string }) => c.id === 'mara').name).toBe(
      'Женщина из аэропорта',
    );
    expect(JSON.stringify(story.data)).not.toContain('2054');
  }, 90000);
  it('reconstructs an early lesson error after the finale without replaying its phone or choices', async () => {
    await db.user.update({ where: { id: userId }, data: { role: 'ADMIN' } });
    const c = PlayablePackage.parse(read('content/lessons/de-a1-v3-095.json'));
    const v = await db.contentVersion.create({
      data: {
        packageId: c.manifest.id,
        version: c.manifest.version,
        language: 'de',
        level: 'A1',
        status: 'draft',
        data: c as never,
      },
    });
    const final = await db.playthrough.create({
      data: {
        userId,
        contentVersionId: v.id,
        language: 'de',
        state: {
          ...initialLessonState(c),
          sceneId: 'end',
          flags: { 'story.route-f': true, 'de.a1.choice-110': false },
        } as never,
      },
    });
    await db.skillState.updateMany({
      where: { userId },
      data: { reviewDueAt: new Date(Date.now() + 86400000) },
    });
    await db.skillState.upsert({
      where: { userId_language_skillId: { userId, language: 'de', skillId: 'de.a1.v01.01' } },
      create: {
        userId,
        language: 'de',
        skillId: 'de.a1.v01.01',
        attempts: 1,
        successes: 0,
        reviewDueAt: new Date(0),
      },
      update: { reviewDueAt: new Date(0) },
    });
    const r = await request('/plays/' + final.id + '/review', 'POST', {});
    expect(r.status).toBe(200);
    const p = r.data.play;
    expect(p.state.sceneId).toBe('review.de.a1.v01.01');
    expect(p.state.flags).toMatchObject({
      'review.only': true,
      'story.route-f': true,
      'de.a1.choice-110': false,
    });
    expect(p.view.caption).toBeTruthy();
    expect(p.view.layout).toBe('task');
    const answered = await request('/plays/' + p.id + '/actions', 'POST', {
      requestId: randomUUID(),
      revision: p.revision,
      choiceId: 'option-1',
    });
    expect(answered.status).toBe(200);
    expect(answered.data.play.state.sceneId).toBe('end');
    expect(await db.chatExchange.count({ where: { playthroughId: p.id } })).toBe(0);
  });
});
