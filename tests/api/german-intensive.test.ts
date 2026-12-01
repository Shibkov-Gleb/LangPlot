import { beforeAll, afterAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { initialLessonState, PlayablePackage } from '../../packages/shared/src/index';
import { registrationConsents } from '../registration-consents';

const schema = 'langplot_de_int_' + randomUUID().replaceAll('-', '');
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const pkg = (slug: string) => PlayablePackage.parse(read('content/lessons/' + slug + '.json'));
let db: PrismaClient, server: Server, base = '', cookie = '', userId = '', first: any;
async function request(route: string, method = 'GET', body?: unknown) {
  const r = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000', Cookie: cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, data: await r.json(), headers: r.headers };
}
async function seed(slug: string, flags: Record<string, boolean> = {}, extra: Record<string, unknown> = {}) {
  const p = pkg(slug);
  const version = await db.contentVersion.upsert({ where: { packageId_version: { packageId: p.manifest.id, version: p.manifest.version } }, create: { packageId: p.manifest.id, version: p.manifest.version, language: 'de', level: p.manifest.level, status: 'draft', data: p as never }, update: {} });
  return db.playthrough.create({ data: { userId, contentVersionId: version.id, language: 'de', runNumber: await db.playthrough.count({ where: { userId, contentVersionId: version.id } }) + 1, state: { ...initialLessonState(p), sceneId: 'end', visited: p.scenes.map(s => s.id), flags, ...extra } as never } });
}
beforeAll(async () => {
  process.loadEnvFile(path.resolve('.env'));
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname)) throw Error('Local database required');
  url.searchParams.set('schema', schema); process.env.DATABASE_URL = url.toString();
  process.env.NODE_ENV = 'test'; process.env.CHAT_PROVIDER = 'none'; process.env.LOCAL_DEMO_MODE = 'true';
  process.env.LANGPLOT_COURSE_PREVIEW = ['first-day', 'foreign-tomorrow', 'last-transition'].map(s => s + '-intensive-2026').join(',');
  execFileSync(process.execPath, [path.resolve('apps/api/node_modules/prisma/build/index.js'), 'migrate', 'deploy', '--schema', path.resolve('apps/api/prisma/schema.prisma')], { env: process.env, stdio: 'pipe', windowsHide: true });
  ({ db } = await import('../../apps/api/src/db.js'));
  const { app, finishRoutes } = await import('../../apps/api/src/app.js');
  (await import('../../apps/api/src/routes.js')).registerCoreRoutes();
  (await import('../../apps/api/src/chat-routes.js')).registerChatRoutes(); finishRoutes();
  server = app.listen(0, '127.0.0.1'); await new Promise<void>(r => server.on('listening', r));
  const address = server.address(); if (!address || typeof address === 'string') throw Error('No address');
  base = 'http://127.0.0.1:' + address.port + '/api';
  const r = await request('/session/register', 'POST', { ...registrationConsents, name: 'Немецкий QA', email: randomUUID() + '@api.invalid', password: 'German!2026' });
  expect(r.status).toBe(200); cookie = r.headers.get('set-cookie')!.split(';')[0]!; userId = r.data.user.id;
  await db.user.update({ where: { id: userId }, data: { role: 'ADMIN' } });
}, 120000);
afterAll(async () => {
  delete process.env.LANGPLOT_COURSE_PREVIEW;
  if (server) await new Promise<void>(r => server.close(() => r()));
  if (db) { if (!/^langplot_de_int_[a-f0-9]+$/.test(schema)) throw Error('Unsafe schema'); await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE'); await db.$disconnect(); }
});

it('publishes complete preview courses with topics and starts a pinned first attempt', async () => {
  for (const [level, count] of [['a1', 65], ['a2', 75], ['b1', 85]] as const) {
    const r = await request('/courses/de/' + level); expect(r.status).toBe(200); expect(r.data.lessons).toHaveLength(count);
    expect(r.data.lessons[0].slug).toBe('de-' + level + '-v4-001'); expect(r.data.lessons[0].topics.grammar.length).toBeGreaterThan(0); expect(r.data.lessons[0].topics.vocabulary.length).toBeGreaterThan(0);
  }
  const r = await request('/lessons/de-a1-v4-001/plays', 'POST', {}); expect(r.status, JSON.stringify(r.data)).toBe(200); first = r.data.play;
  expect(first.contentVersion).toContain('de-a1-v4-001@'+pkg('de-a1-v4-001').manifest.version); expect(first.runNumber).toBe(1); expect(first.prologueAvailable).toBe(true);
  const intro = await request('/plays/' + first.id + '/prologue'); expect(intro.data.pages.length).toBeGreaterThan(1);
  expect((await request('/lessons/de-a1-v4-001/theory')).data.grammarGuides[0].sections.length).toBeGreaterThan(1);
});

it('does not disclose a model and commits one mistake and one acknowledgement after concurrent retry', async () => {
  const p = pkg('de-a1-v4-001'), task = p.scenes.find(s => s.exercise)!;
  await db.playthrough.update({ where: { id: first.id }, data: { state: { ...first.state, sceneId: task.id, visited: p.scenes.filter(s=>s.layout!=='phone'&&!s.terminal).map(s => s.id) } } });
  const before = (await request('/plays/' + first.id)).data.play;
  expect(before.view.learningSupport).toBeUndefined(); expect(before.view.answerExplanation).toBeUndefined(); expect(before.view.phoneSupport).toBeUndefined(); expect(before.view.contact?.context).toBe('');
  expect(JSON.stringify(before.view)).not.toContain((task as any).practice.solution.text);
  const wrong = task.choices.find(c => c.id !== task.exercise!.correct)!.id;
  const input = { requestId: randomUUID(), revision: before.revision, choiceId: wrong };
  const results = await Promise.all([request('/plays/' + first.id + '/actions', 'POST', input), request('/plays/' + first.id + '/actions', 'POST', input)]);
  expect(results.map(r => r.status)).toEqual([200, 200]); expect(results[0]!.data).toEqual(results[1]!.data);
  const answer = results[0]!.data.play; expect(answer.view.answerExplanation).toMatchObject({ ...(task as any).practice.solution, correct: false });
  expect(answer.state.flags).toEqual(before.state.flags); expect((await request('/plays/' + first.id)).data.play).toEqual(answer);
  expect(await db.learningAttempt.count({ where: { userId } })).toBe(1);
  expect((await request('/plays/' + first.id + '/actions', 'POST', { requestId: randomUUID(), revision: answer.revision, choiceId: task.exercise!.correct })).status).toBe(400);
  const ack = { requestId: randomUUID(), revision: answer.revision, choiceId: 'continue-exercise' };
  const continued = await request('/plays/' + first.id + '/actions', 'POST', ack); expect(continued.status).toBe(200);
  expect((await request('/plays/' + first.id + '/actions', 'POST', ack)).data).toEqual(continued.data);
  expect(await db.learningAttempt.count({ where: { userId } })).toBe(1);
  expect(await db.skillState.findFirst({ where: { userId, skillId: task.exercise!.skill } })).toMatchObject({ attempts: 1, successes: 0 });
});

it('brings an earlier mistake into a later lesson without exposing the answer', async () => {
  const prior = pkg('de-a1-v4-001').scenes.find(s => s.exercise)!, p = pkg('de-a1-v4-002');
  await db.skillState.updateMany({ where: { userId, skillId: prior.exercise!.skill }, data: { reviewDueAt: new Date(Date.now() - 60000) } });
  const last = p.scenes.find(s => s.exercise && s.choices.some(c => c.id === s.exercise!.correct && c.target === p.lesson.gate))!;
  const row = await seed('de-a1-v4-002', {}, { sceneId: last.id, exerciseResult: { sceneId: last.id, selectedChoiceId: last.exercise!.correct, correctChoiceId: last.exercise!.correct } });
  const r = await request('/plays/' + row.id + '/actions', 'POST', { requestId: randomUUID(), revision: 0, choiceId: 'continue-exercise' }); expect(r.status, JSON.stringify(r.data)).toBe(200);
  expect(r.data.play.state.sceneId).toBe('review.' + prior.exercise!.skill); expect(r.data.play.view.learningSupport).toBeUndefined(); expect(r.data.play.view.answerExplanation).toBeUndefined();
  const wrong = r.data.play.view.choices.find((c: any) => c.id !== 'option-1');
  const a = await request('/plays/' + row.id + '/actions', 'POST', { requestId: randomUUID(), revision: r.data.play.revision, choiceId: wrong.id }); expect(a.status).toBe(200);
  expect(a.data.play.view.answerExplanation.translation).toMatch(/[а-яё]/i);
  const next = await request('/plays/' + row.id + '/actions', 'POST', { requestId: randomUUID(), revision: a.data.play.revision, choiceId: 'continue-exercise' }); expect(next.data.play.view.layout).toBe('phone');
});

it('uses a finite phone conversation without a model and keeps replay independent', async () => {
  const p = pkg('de-a1-v4-001'), row = await seed('de-a1-v4-001', {}, { sceneId: p.lesson.phone });
  const starts = await Promise.all([request('/plays/' + row.id + '/messages'), request('/plays/' + row.id + '/messages')]);
  expect(starts.map(r => r.status)).toEqual([200, 200]); expect(starts[0]!.data.phone).toEqual(starts[1]!.data.phone);
  expect(await db.phoneProgress.count({ where: { playthroughId: row.id } })).toBe(1);
  let phone = starts[0]!.data.phone;
  for (let i = 0; !phone.completed && i < 8; i++) {
    const choice = phone.replies[0], input = { requestId: randomUUID(), text: choice.text, replyId: choice.id, phoneRevision: phone.revision };
    const r = await request('/plays/' + row.id + '/messages', 'POST', input); expect(r.status, JSON.stringify(r.data)).toBe(200); expect(r.data.exchange.source).toBe('script');
    if(i===0)expect(r.data.exchange.reply).not.toBe(starts[0]!.data.opening);
    expect((await request('/plays/' + row.id + '/messages', 'POST', input)).data).toEqual(r.data); phone = r.data.phone;
  }
  expect(phone.completed).toBe(true);
  const before = await db.chatExchange.findMany({ where: { playthroughId: row.id } });
  const finish = await request('/plays/' + row.id + '/actions', 'POST', { requestId: randomUUID(), revision: 0, choiceId: 'finish' }); expect(finish.status).toBe(200); expect(finish.data.play.state.sceneId).toBe('end');
  const replay = await request('/plays/' + row.id + '/replay', 'POST', {}); expect(replay.status).toBe(200); expect(replay.data.play.runNumber).toBe(row.runNumber + 1); expect(replay.data.play.state.sceneId).toBe(initialLessonState(p).sceneId);
  expect(await db.chatExchange.count({ where: { playthroughId: replay.data.play.id } })).toBe(0);
  expect(await db.chatExchange.findMany({ where: { playthroughId: row.id } })).toEqual(before);
});

it('keeps all previous editions readable and refuses every mutation without touching progress', async () => {
  for (const level of ['a1', 'a2', 'b1']) {
    const slug = 'de-' + level + '-v3-001', row = await seed(slug, {}, { journal: ['Прежнее решение.'] });
    await db.chatExchange.create({ data: { playthroughId: row.id, requestId: randomUUID(), text: 'Hallo.', reply: 'Die alte Antwort.', status: 'completed' } });
    const before = await db.playthrough.findUnique({ where: { id: row.id } });
    const archive = await request('/courses/de/' + level + '/archive'); expect(archive.data.lessons.some((l: any) => l.slug === slug)).toBe(true);
    expect((await request('/plays/' + row.id + '/archive')).data.decisions).toEqual(['Прежнее решение.']);
    expect((await request('/lessons/' + slug + '/theory?playId=' + row.id)).data.archived).toBe(true);
    expect((await request('/plays/' + row.id + '/messages')).data.messages[0].reply).toBe('Die alte Antwort.');
    for (const [route, data] of [['/actions', { requestId: randomUUID(), revision: 0, choiceId: 'next' }], ['/messages', { requestId: randomUUID(), text: 'Hallo.' }], ['/replay', {}], ['/review', {}]] as const) {
      const r = await request('/plays/' + row.id + route, 'POST', data); expect(r.status, JSON.stringify(r.data)).toBe(409); expect(r.data.error.code).toBe('EDITION_ARCHIVED');
    }
    expect(await db.playthrough.findUnique({ where: { id: row.id } })).toEqual(before); expect(await db.chatExchange.count({ where: { playthroughId: row.id } })).toBe(1);
  }
});

it('retains the F route after returning to shared chapters at all three levels', async () => {
  for (const [level, last, next] of [['a1', '049b', '050'], ['a2', '052b', '053'], ['b1', '060b', '061']]) {
    await seed('de-' + level + '-v4-' + last, { 'story.route-f': true });
    const r = await request('/lessons/de-' + level + '-v4-' + next + '/plays', 'POST', {}); expect(r.status, JSON.stringify(r.data)).toBe(200); expect(r.data.play.state.flags['story.route-f']).toBe(true);
  }
});

it('pins known true and false facts from archived A1 and carries the snapshot through A2 into B1', async () => {
  const oldA1 = read('content/editorial/de-a1-v3/curriculum.json').at(-1)?.slug ?? 'de-a1-v3-110';
  const facts = { 'de.a1.choice-17': true, 'de.a1.choice-34': false, 'de.a1.choice-109': true, 'de.a1.choice-110': false };
  await seed(oldA1, facts);
  const a = await request('/lessons/de-a2-v4-001/plays', 'POST', {}); expect(a.status, JSON.stringify(a.data)).toBe(200); const snapshot = a.data.play.state.storyImport;
  expect(snapshot.facts).toEqual(facts); expect(snapshot.sources[0].edition).not.toBe('first-day-intensive-2026'); expect(a.data.play.state.flags['known.import.de.a1.choice-34']).toBe(true);
  await seed(oldA1, { 'de.a1.choice-17': false }); expect((await request('/plays/' + a.data.play.id)).data.play.state.storyImport).toEqual(snapshot);
  const a2Facts = { 'de.a2.choice-105': false, 'de.a2.choice-117': true, 'de.a2.choice-122': false, 'de.a2.choice-139': true, 'de.a2.choice-140': false };
  await seed('de-a2-v4-075', a2Facts, { storyImport: snapshot });
  const b = await request('/lessons/de-b1-v4-001/plays', 'POST', {}); expect(b.status).toBe(200); expect(b.data.play.state.storyImport.facts).toEqual({ ...facts, ...a2Facts }); expect(b.data.play.state.storyImport.sources.map((s: any) => s.level)).toEqual(['A1', 'A2']);
});

it('binds only exact existing recordings and marks changed lines as awaiting audio', async () => {
  const p = pkg('de-b1-v4-001'), fresh = p.scenes.find(s => s.layout === 'line' && !s.voiceId)!, exact = p.scenes.find(s => s.layout === 'line' && s.voiceId)!;
  expect(fresh).toBeTruthy(); expect(exact).toBeTruthy();
  for (const scene of [fresh, exact]) {
    const row = await seed('de-b1-v4-001', {}, { sceneId: scene.id }); const r = await request('/plays/' + row.id); expect(r.status).toBe(200);
    expect(r.data.play.view.speechPending).toBe(!scene.voiceId); expect(!!r.data.play.view.speech).toBe(!!scene.voiceId);
  }
});
