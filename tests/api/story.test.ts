import { registrationConsents } from '../registration-consents';
import { readFileSync } from 'node:fs';
import { PlayablePackage } from '../../packages/shared/src/content';
import { initialState } from '../../packages/shared/src/engine';
import { CourseResponse, TheoryResponse } from '../../packages/shared/src/courses';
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
  if (['/session/register', '/session/owner'].includes(route) && data && typeof data === 'object')
    data = { ...registrationConsents, ...data };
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
  it('lists Spanish in the catalog and starts all three Spanish courses with translated theory', async () => {
    const registered = await request('/session/register', 'POST', {
      name: 'Испанские курсы',
      email: 'spanish-course@api.invalid',
      password: 'Course!42',
    });
    expect(registered.status).toBe(200);
    const cookie = registered.headers.get('set-cookie')!.split(';')[0]!;
    const call = (route: string, method = 'GET', data?: unknown) =>
      request(route, method, data, cookie);
    expect(
      (await call('/catalog')).data.worlds.map((w: { language: string }) => w.language),
    ).toEqual(['en', 'de', 'es']);
    expect((await call('/my-courses', 'POST', { language: 'es', level: 'A1' })).status).toBe(200);
    for (const [level, count] of [
      ['a1', 68],
      ['a2', 75],
      ['b1', 97],
    ] as const) {
      const course = CourseResponse.parse((await call('/courses/es/' + level)).data);
      expect(course.lessons).toHaveLength(count);
      expect(course.lessons[0]).toMatchObject({ locked: false, theoryOpen: true });
      const slug = course.lessons[0]!.slug!;
      const theory = TheoryResponse.parse((await call('/lessons/' + slug + '/theory')).data);
      expect(theory.language).toBe('es');
      expect(theory.grammarGuides[0]!.sections.length).toBeGreaterThan(3);
      const play = (await call('/lessons/' + slug + '/plays', 'POST', {})).data.play;
      const advanced = await call('/plays/' + play.id + '/actions', 'POST', {
        requestId: randomUUID(),
        revision: play.revision,
        choiceId: play.view.choices[0].id,
      });
      expect(advanced.status).toBe(200);
      expect(advanced.data.play.language).toBe('es');
      expect(advanced.data.play.view.translation).toMatch(/[а-яё]/i);
      expect(advanced.data.play.view.speech).toMatch(
        new RegExp('^/assets/voices/es-' + level + '(?:-gemini)?/'),
      );
      expect((await call('/plays/' + play.id + '/story')).status).toBe(200);
      expect(
        (await call('/lessons/' + course.lessons[1]!.slug + '/plays', 'POST', {})).status,
      ).toBe(403);
    }
  });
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
    expect((await call('/courses/de/A2/story')).status).toBe(200);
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
      state: { sceneId: 'u1-arrival' },
    });
    expect((await call('/my-courses')).data.courses[0].completedLessons).toBe(0);
    expect(
      (await call(route + '/prologue', 'PATCH', { page: 2, completed: true, revision: 1 })).data
        .progress.completed,
    ).toBe(true);
    expect((await call(route + '/prologue')).data.required).toBe(false);
    for (let n = 0; n < 5; n++) {
      const action = await call(route + '/actions', 'POST', {
        choiceId: play.view.choices[0].id,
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
  it('opens A1 and B1 independently and imports the completed A2 outcome into B1', async () => {
    const registered = await request(
      '/session/register',
      'POST',
      {
        name: 'Проверка новых курсов',
        email: 'english-companion@example.test',
        password: 'Course!42',
      },
      '',
    );
    expect(registered.status).toBe(200);
    const session = registered.headers.get('set-cookie')!.split(';')[0]!;
    const call = (route: string, method = 'GET', data?: unknown) =>
      request(route, method, data, session);
    for (const [level, size] of [
      ['a1', 70],
      ['b1', 89],
    ] as const) {
      const catalog = CourseResponse.parse((await call('/courses/en/' + level)).data);
      expect(catalog.lessons).toHaveLength(size);
      expect(catalog.lessons[0]).toMatchObject({ locked: false, theoryOpen: true });
      expect(catalog.lessons[1]).toMatchObject({ locked: true });
      const theory = TheoryResponse.parse(
        (await call('/lessons/' + catalog.lessons[0]!.slug + '/theory')).data,
      );
      expect(theory.grammarGuides[0]?.sections.some((section) => section.table)).toBe(true);
      expect(
        (await call('/lessons/' + catalog.lessons[1]!.slug + '/plays', 'POST', {})).status,
      ).toBe(403);
      expect((await call('/courses/en/' + level + '/story')).status).toBe(200);
    }
    const a1 = await call('/lessons/en-a1-v3-001/plays', 'POST', {});
    const line = await call('/plays/' + a1.data.play.id + '/actions', 'POST', {
      requestId: randomUUID(),
      revision: a1.data.play.revision,
      choiceId: a1.data.play.view.choices[0].id,
    });
    expect(line.data.play.view.speech).toMatch(/^\/assets\/voices\/en-a1-gemini\//);
    expect(line.data.play.view.translation).toMatch(/Джейн/);

    const finale = PlayablePackage.parse(
      JSON.parse(readFileSync('content/lessons/episode-90.json', 'utf8')),
    );
    const version = await db.contentVersion.upsert({
      where: {
        packageId_version: { packageId: finale.manifest.id, version: finale.manifest.version },
      },
      update: {},
      create: {
        packageId: finale.manifest.id,
        version: finale.manifest.version,
        language: 'en',
        level: 'A2',
        data: JSON.parse(JSON.stringify(finale)),
      },
    });
    await db.playthrough.create({
      data: {
        userId: registered.data.user.id,
        contentVersionId: version.id,
        language: 'en',
        state: {
          ...initialState(finale),
          sceneId: 'end',
          flags: {
            'owen.alive': false,
            'e21.a': false,
            'e24.a': true,
            'ending.h': false,
            'story.route-f': true,
            'e90.a': true,
          },
        },
      },
    });
    const b1 = await call('/lessons/en-b1-v3-001/plays', 'POST', {});
    expect(b1.status).toBe(200);
    expect(b1.data.play.state.flags).toMatchObject({
      'a2.owen-alive': false,
      'a2.owen-injured': false,
      'a2.copy': true,
      'a2.ada': false,
      'a2.families': true,
      'a2.public': false,
      'a2.nickname': true,
    });
    expect((await call('/plays/' + b1.data.play.id + '/story')).status).toBe(200);
  });
  it('opens German courses with complete theory and translated German dialogue', async () => {
    const { independentExample } = await import('../../apps/api/src/language-support.js');
    expect(independentExample('wild', 'дикий', 'de', 'A2')).not.toBe(
      independentExample('wild', 'дикий', 'en', 'A2'),
    );
    const registered = await request('/session/register', 'POST', {
      name: 'Немецкие курсы',
      email: 'german-courses@api.invalid',
      password: 'Course!42',
    });
    const cookie = registered.headers.get('set-cookie')!.split(';')[0]!;
    const call = (route: string, method = 'GET', data?: unknown) =>
      request(route, method, data, cookie);
    for (const [level, count] of [
      ['a1', 65],
      ['a2', 75],
      ['b1', 85],
    ] as const) {
      const course = CourseResponse.parse((await call('/courses/de/' + level)).data);
      expect(course.lessons).toHaveLength(count);
      expect(course.lessons[0]).toMatchObject({ locked: false, theoryOpen: true });
      const slug = course.lessons[0]!.slug!;
      const theory = TheoryResponse.parse((await call('/lessons/' + slug + '/theory')).data);
      expect(theory.language).toBe('de');
      expect(theory.grammarGuides[0]!.sections.length).toBeGreaterThan(3);
      expect(theory.topics?.vocabulary.length).toBeGreaterThan(0);
      const play = (await call('/lessons/' + slug + '/plays', 'POST', {})).data.play;
      let next = await call('/plays/' + play.id + '/actions', 'POST', {
        requestId: randomUUID(),
        revision: play.revision,
        choiceId: play.view.choices[0].id,
      });
      expect(next.status).toBe(200);
      const pkg = PlayablePackage.parse(
        JSON.parse(readFileSync('content/lessons/' + slug + '.json', 'utf8')),
      );
      for (let i = 0; next.data.play.view.layout !== 'line' && i < 12; i++) {
        const p = next.data.play,
          s = pkg.scenes.find((s) => s.id === p.state.sceneId)!;
        next = await call('/plays/' + p.id + '/actions', 'POST', {
          requestId: randomUUID(),
          revision: p.revision,
          choiceId: s.exercise?.correct ?? p.view.choices[0].id,
        });
        expect(next.status).toBe(200);
      }
      expect(next.data.play.view.translation).toMatch(/[а-яё]/i);
      expect(next.data.play.view.speech).toMatch(
        new RegExp('^/assets/voices/de-' + level + '(?:-gemini)?/'),
      );
      expect((await call('/plays/' + play.id + '/story')).status).toBe(200);
      const nextSlug = course.lessons[1]!.slug!;
      expect((await call('/lessons/' + nextSlug + '/plays', 'POST', {})).status).toBe(403);
    }
  });
});
