import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { StoryResponse, PrologueResponse } from '../../packages/shared/src/story';
let base = '';
let server: Server;
let db: PrismaClient;
const schema = 'langplot_story_' + randomUUID().replaceAll('-', '');
async function request(route: string, method = 'GET', data?: unknown, cookie = '') {
  const response = await fetch(base + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  return { status: response.status, data: await response.json(), headers: response.headers };
}
beforeAll(async () => {
  process.loadEnvFile(path.resolve('.env'));
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.searchParams.set('schema', schema);
  process.env.DATABASE_URL = url.toString();
  process.env.NODE_ENV = 'test';
  process.env.CHAT_PROVIDER = 'local';
  process.env.LOCAL_DEMO_MODE = 'true';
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
  registerCoreRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.on('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing address');
  base = 'http://127.0.0.1:' + address.port + '/api';
}, 90000);
afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  if (db) {
    if (!/^langplot_story_[a-f0-9]+$/.test(schema)) throw Error('Unsafe test schema');
    await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE');
    await db.$disconnect();
  }
});
describe('Story and prologue API', () => {
  it('saves the illustrated prologue separately and projects only owned observed story', async () => {
    const credentials = { email: 'story-reader@api.invalid', password: 'Ab12!x' };
    const registered = await request(
      '/session/register',
      'POST',
      { ...credentials, name: 'Журнал' },
      '',
    );
    expect(registered.status).toBe(200);
    const extract = (headers: Headers) =>
      headers
        .getSetCookie()
        .find((c) => c.startsWith('langplot_session='))!
        .split(';')[0]!;
    const own = extract(registered.headers);
    const call = (route: string, method = 'GET', data?: unknown) =>
      request(route, method, data, own);
    expect((await request('/courses/en/A2/story', 'GET', undefined, '')).status).toBe(401);
    expect((await call('/courses/de/A2/story')).status).toBe(404);
    const empty = StoryResponse.parse((await call('/courses/en/A2/story')).data);
    expect(empty.current).toBeNull();
    expect(empty.chapters).toEqual([]);
    expect(empty.characters.some((c) => c.id === 'ruth' || c.id === 'dot')).toBe(false);
    let play = (await call('/lessons/last-row/plays', 'POST', {})).data.play;
    const route = '/plays/' + play.id;
    const intro = PrologueResponse.parse((await call(route + '/prologue')).data);
    expect(intro.required).toBe(true);
    expect(intro.pages).toHaveLength(3);
    expect((await call(route + '/story')).data.current).toBeNull();
    expect(
      (await call(route + '/prologue', 'PATCH', { page: 7, completed: false, revision: 0 })).status,
    ).toBe(400);
    expect(
      (await call(route + '/prologue', 'PATCH', { page: 0, completed: true, revision: 0 })).status,
    ).toBe(400);
    expect(
      (await call(route + '/prologue', 'PATCH', { page: 1, completed: false, revision: 0 })).status,
    ).toBe(200);
    expect((await call(route + '/prologue')).data.progress).toMatchObject({
      page: 1,
      revision: 1,
      completed: false,
    });
    expect(
      (await call(route + '/prologue', 'PATCH', { page: 0, completed: false, revision: 0 })).data
        .error.code,
    ).toBe('PROLOGUE_CONFLICT');
    expect(await db.playEvent.count({ where: { playthroughId: play.id } })).toBe(0);
    expect((await call(route)).data.play).toMatchObject({
      revision: 0,
      state: { sceneId: 'arrival' },
    });
    expect((await call('/my-courses')).data.courses[0].completedLessons).toBe(0);
    expect(
      (await call(route + '/prologue', 'PATCH', { page: 2, completed: true, revision: 1 })).data
        .progress.completed,
    ).toBe(true);
    expect((await call(route + '/prologue')).data.required).toBe(false);
    for (let n = 0; n < 5; n++) {
      const action = await call(route + '/actions', 'POST', {
        choiceId: 'next',
        revision: play.revision,
        requestId: randomUUID(),
      });
      expect(action.status).toBe(200);
      play = action.data.play;
    }
    const observed = StoryResponse.parse((await call(route + '/story')).data);
    expect(observed.current?.number).toBe(1);
    expect(observed.questions.some((q) => q.id === 'who-answered')).toBe(true);
    expect(observed.discoveries.some((q) => q.id === 'mae-used-tape')).toBe(false);
    expect(observed.characters.find((c) => c.id === 'dot')?.facts).toEqual([]);
    const other = await request(
      '/session/register',
      'POST',
      { email: 'story-other@api.invalid', password: 'Ab12!x', name: 'Другой читатель' },
      '',
    );
    expect((await request(route + '/story', 'GET', undefined, extract(other.headers))).status).toBe(
      404,
    );
    expect(
      (await request('/courses/en/A2/story', 'GET', undefined, extract(other.headers))).data
        .chapters,
    ).toEqual([]);
    const guest = extract((await request('/guest/start', 'POST', {}, '')).headers);
    const guestPlay = (await request('/lessons/last-row/plays', 'POST', {}, guest)).data.play;
    expect(
      (
        await request(
          '/plays/' + guestPlay.id + '/prologue',
          'PATCH',
          { page: 1, completed: false, revision: 0 },
          guest,
        )
      ).status,
    ).toBe(200);
    expect((await request(route + '/story', 'GET', undefined, guest)).status).toBe(403);
    const login = await request('/session/login', 'POST', credentials, guest);
    expect(login.status).toBe(200);
    const after = await request(route + '/prologue', 'GET', undefined, extract(login.headers));
    expect(after.data.progress.completed).toBe(true); // Guest cannot reset an already read introduction.
    expect(await db.courseOnboarding.count({ where: { userId: registered.data.user.id } })).toBe(1);
  });
});
