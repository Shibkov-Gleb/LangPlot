import { registrationConsents } from '../registration-consents';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
let base = '',
  cookie = '';
let server: Server, db: PrismaClient;
const schema = 'langplot_answer_' + randomUUID().replaceAll('-', '');
async function request(route: string, method = 'GET', data?: unknown) {
  if (['/session/register','/session/owner'].includes(route) && data && typeof data==='object') data={...registrationConsents,...data};
  const response = await fetch(base + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      Cookie: cookie,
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
    { env: process.env, stdio: 'pipe', windowsHide: true },
  );
  ({ db } = await import('../../apps/api/src/db.js'));
  const { app, finishRoutes } = await import('../../apps/api/src/app.js');
  const { registerCoreRoutes } = await import('../../apps/api/src/routes.js');
  registerCoreRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.on('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing test address');
  base = 'http://127.0.0.1:' + address.port + '/api';
}, 90000);
afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  if (db) {
    if (!/^langplot_answer_[a-f0-9]+$/.test(schema)) throw Error('Unsafe test schema');
    await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE');
    await db.$disconnect();
  }
});
it('persists one failed attempt, refuses a second answer and acknowledges feedback exactly once', async () => {
  const registered = await request('/session/register', 'POST', {
    name: 'Ответ QA',
    email: randomUUID() + '@api.invalid',
    password: 'Answer!42',
  });
  expect(registered.status).toBe(200);
  cookie = registered.headers.get('set-cookie')!.split(';')[0]!;
  const userId = registered.data.user.id;
  const initial = (await request('/lessons/last-row/plays', 'POST', {})).data.play;
  const catalog=JSON.parse(readFileSync('content/courses/en-a2-v3-catalog.json','utf8'));
  const content=JSON.parse(readFileSync('content/lessons/'+catalog.sections[0].lessons[0].slug+'.json','utf8'));
  const task=content.scenes.find((s:any)=>s.exercise?.mode==='recall');
  const wrong=task.choices.find((c:any)=>c.id!==task.exercise.correct).id;
  await db.playthrough.update({
    where: { id: initial.id },
    data: { state: { ...initial.state, sceneId: task.id, visited: content.scenes.map((s:any)=>s.id) } },
  });
  let play = (await request('/plays/' + initial.id)).data.play;
  const route = '/plays/' + play.id + '/actions';
  expect(
    (
      await request(route, 'POST', {
        revision: play.revision,
        choiceId: 'continue-exercise',
        requestId: randomUUID(),
      })
    ).status,
  ).toBe(400);
  const input = { revision: play.revision, choiceId: wrong, requestId: randomUUID() };
  const results = await Promise.all([request(route, 'POST', input), request(route, 'POST', input)]);
  expect(results.map((r) => r.status)).toEqual([200, 200]);
  expect(results[0]!.data).toEqual(results[1]!.data);
  play = results[0]!.data.play;
  expect(play.state.exerciseResult).toEqual({
    sceneId: task.id,
    selectedChoiceId: wrong,
    correctChoiceId: task.exercise.correct,
  });
  expect((await request('/plays/' + play.id)).data.play.state.exerciseResult).toEqual(
    play.state.exerciseResult,
  );
  for (const choiceId of [wrong, task.exercise.correct])
    expect(
      (await request(route, 'POST', { revision: play.revision, choiceId, requestId: randomUUID() }))
        .status,
    ).toBe(400);
  expect(await db.learningAttempt.count({ where: { userId } })).toBe(1);
  const skill = await db.skillState.findFirstOrThrow({ where: { userId, skillId: task.exercise.skill } });
  expect(skill).toMatchObject({ attempts: 1, successes: 0 });
  const continueInput = {
    revision: play.revision,
    choiceId: 'continue-exercise',
    requestId: randomUUID(),
  };
  const continued = await request(route, 'POST', continueInput);
  expect(continued.status).toBe(200);
  expect(continued.data.play.state).toMatchObject({
    sceneId: task.choices.find((c:any)=>c.id===task.exercise.correct).target,
    choices: [wrong],
  });
  expect(continued.data.play.state.exerciseResult).toBeUndefined();
  expect(continued.data.play.state.feedback).toBeUndefined();
  expect((await request(route, 'POST', continueInput)).data).toEqual(continued.data);
  expect(await db.learningAttempt.count({ where: { userId } })).toBe(1);
  expect(await db.skillState.findUnique({ where: { id: skill.id } })).toMatchObject({
    attempts: 1,
    successes: 0,
  });
  expect(
    await db.playEvent.findMany({
      where: { playthroughId: play.id },
      orderBy: { createdAt: 'asc' },
      select: { kind: true, correct: true },
    }),
  ).toEqual([
    { kind: 'exercise', correct: false },
    { kind: 'choice', correct: null },
  ]);
});
