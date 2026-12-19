import fs from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { chromium, expect } from '@playwright/test';
import { PrismaClient } from '../apps/api/node_modules/@prisma/client/index.js';
import { PlayablePackage, initialLessonState } from '../packages/shared/src/index.ts';
const { registrationConsents } = createRequire(import.meta.url)('../tests/registration-consents.ts');

const root = '.local/course-presentation-20261125/';
const read = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const setup = read(root + 'qa-environment.json'), base = setup.base;
process.loadEnvFile('.env');
const url = new URL(process.env.DATABASE_URL!);
assert(['127.0.0.1', 'localhost'].includes(url.hostname));
assert(/^langplot_course_ui_[a-f0-9]{32}$/.test(setup.schema));
url.searchParams.set('schema', setup.schema);
const db = new PrismaClient({ datasourceUrl: url.toString() });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({ baseURL: base, viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
const page = await context.newPage();
page.setDefaultTimeout(30000);
const errors: string[] = [], external: string[] = [], previews: any[] = [], mobile: string[] = [], scenes: string[] = [];
const names = { en: 'Английский', de: 'Немецкий', es: 'Испанский' };
context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
page.on('pageerror', (e) => errors.push(e.message));
await context.route('**/*', (route) => {
  const request = route.request().url();
  if (request.startsWith(base) || request.startsWith('data:') || request.startsWith('about:')) return route.continue();
  if (!new URL(request).hostname.endsWith('kaspersky-labs.com')) external.push(request);
  return route.abort();
});
fs.mkdirSync(root + 'screenshots', { recursive: true });
let userId = '';
async function api(path: string, method = 'GET', data?: any) {
  const r = await context.request.fetch('/api' + path, { method, ...(data === undefined ? {} : { data }) });
  const body = await r.json();
  assert(r.ok(), path + ': ' + r.status() + ' ' + JSON.stringify(body));
  return body;
}
async function screenshot(name: string) {
  await page.screenshot({ path: root + 'screenshots/' + name + '.png', fullPage: !name.startsWith('mobile-') });
}
async function open(language: keyof typeof names, level: string) {
  await page.getByRole('button', { name: language.toUpperCase() + ' ' + names[language], exact: true }).click();
  const trigger = page.getByRole('button', { name: 'Подробнее: ' + names[language] + ' ' + level, exact: true });
  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect.poll(() => page.locator('.catalog-preview-body').evaluate((element) => element.scrollTop)).toBe(0);
  await expect.poll(() => page.locator('.catalog-preview-art img').evaluate((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0)).toBe(true);
  return trigger;
}
try {
  await expect.poll(async () => { try { return (await context.request.get('/api/health')).status(); } catch { return 0; } }, { timeout: 60000 }).toBe(200);
  const signup = await api('/session/register', 'POST', { ...registrationConsents, name: 'Проверка описаний курсов', email: randomUUID() + '@course-preview.invalid', password: 'Preview!2026' });
  userId = signup.user.id;
  await db.user.update({ where: { id: userId }, data: { role: 'ADMIN', sound: false, reducedMotion: true } });
  const catalog = await api('/catalog');
  const expected = read(root + 'counts.json');
  await page.goto('/courses');
  await expect(page.locator('.catalog-levels button')).toHaveCount(3);
  await expect(page.locator('.catalog-selection')).toHaveCount(0);
  const enrollmentCount = (await api('/my-courses')).courses.length;
  for (const language of ['en', 'de', 'es'] as const) for (const level of ['A1', 'A2', 'B1']) {
    const data = catalog.worlds.find((w: any) => w.language === language).levels.find((l: any) => l.level === level).course;
    const source = expected.find((e: any) => e.lang === language && e.level === level);
    assert.deepEqual(data.vocabulary, { min: Math.min(source.rr.D.unique, source.rr.F.unique), max: Math.max(source.rr.D.unique, source.rr.F.unique) });
    assert.equal(data.lessonCount, source.lessons);
    const trigger = await open(language, level), dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { level: 2 })).toHaveText(data.title);
    await expect(dialog.getByRole('heading', { name: 'Ваша история', exact: true })).toBeVisible();
    await expect(dialog.locator('li')).toHaveCount(3);
    const average = Math.round((data.vocabulary.min + data.vocabulary.max) / 2);
    await expect(dialog.locator('.catalog-preview-stats strong').nth(1)).toHaveText(average.toLocaleString('ru-RU'));
    await expect(dialog.getByRole('button', { name: 'Открыть курс', exact: true })).toBeVisible();
    assert(await dialog.locator('.catalog-preview-body').evaluate((element) => element.clientHeight > 0 && getComputedStyle(element).overflowY === 'auto'));
    await screenshot('preview-' + language + '-' + level.toLowerCase());
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    previews.push({ language, level, title: data.title, vocabulary: data.vocabulary, lessons: data.lessonCount });
  }
  assert.equal((await api('/my-courses')).courses.length, enrollmentCount, 'Preview must not enroll');
  for (const level of ['A1', 'A2', 'B1']) {
    await open('en', level);
    await page.getByRole('dialog').getByRole('button', { name: 'Открыть курс', exact: true }).click();
    await expect(page).toHaveURL(new RegExp('/courses/en/' + level.toLowerCase() + '$'));
    await page.goto('/courses');
  }
  await page.goto('/dashboard');
  await expect(page.locator('.my-course-card')).toHaveCount(3);
  await expect.poll(() => page.locator('.my-course-art img').evaluateAll((images) => images.every((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const covers = await page.locator('.my-course-art img').evaluateAll((images) => images.map((image) => {
    const img = image as HTMLImageElement;
    if (!(img.complete && img.naturalWidth > 0)) return 'unloaded';
    const u = new URL(img.src); return u.searchParams.get('url') ?? u.pathname;
  }));
  assert.equal(new Set(covers).size, 3);
  assert(!covers.includes('unloaded'));
  assert(covers.includes('/assets/new-courses/airport.webp'));
  assert(covers.includes('/assets/last-row/arrival.webp'));
  assert(covers.includes('/assets/english-v2/jo-cafe-yard.webp'));
  await screenshot('english-my-courses');
  await page.goto('/courses');
  await open('en', 'A2');
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Открыть курс', exact: true })).toHaveAttribute('href', '/courses/en/a2');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [language, level] of [['en', 'B1'], ['de', 'A2'], ['es', 'A1']] as const) {
    await open(language, level);
    const dialog = page.getByRole('dialog');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const box = await dialog.boundingBox(); assert(box && box.x >= 0 && box.x + box.width <= 391);
    await expect(dialog.locator('.catalog-preview-footer .button')).toBeVisible();
    await screenshot('mobile-' + language + '-' + level.toLowerCase());
    await dialog.locator('.catalog-preview-body').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect(dialog.getByRole('heading', { name: 'Подойдёт ли вам этот уровень?', exact: true })).toBeVisible();
    for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); assert(await dialog.evaluate((el) => el.contains(document.activeElement))); }
    await dialog.getByRole('button', { name: 'Закрыть описание курса' }).click();
    mobile.push(language + '-' + level);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const level of ['A1', 'A2', 'B1']) {
    const info = catalog.worlds.find((w: any) => w.language === 'es').levels.find((l: any) => l.level === level);
    const p = PlayablePackage.parse(read('content/lessons/' + info.lesson.slug + '.json'));
    const scene = p.scenes.find((s) => s.layout === 'line' && s.portraitId)!;
    const version = await db.contentVersion.upsert({ where: { packageId_version: { packageId: p.manifest.id, version: p.manifest.version } }, create: { packageId: p.manifest.id, version: p.manifest.version, language: p.manifest.language, level: p.manifest.level, status: p.manifest.status, data: p as never }, update: {} });
    const play = await db.playthrough.create({ data: { userId, contentVersionId: version.id, language: 'es', state: { ...initialLessonState(p), sceneId: scene.id, visited: [p.entrySceneId, scene.id] } as never } });
    const prologue = await api('/plays/' + play.id + '/prologue');
    if (prologue.required) await api('/plays/' + play.id + '/prologue', 'PATCH', { page: prologue.pages.length - 1, completed: true, revision: prologue.progress.revision });
    await page.goto('/play/' + info.lesson.slug);
    await expect(page.locator('.lr-portrait')).toBeVisible();
    await expect.poll(() => page.locator('.lr-portrait').evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await screenshot('spanish-' + level.toLowerCase() + '-transparent-scene');
    scenes.push(level);
  }
  const portraits = read(root + 'sprite-report.json');
  const gallery = await context.newPage();
  await gallery.setViewportSize({ width: 1320, height: 1200 });
  await gallery.setContent('<style>body{margin:0;background:#10201f;color:white;font:14px sans-serif;padding:20px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:15px}.card{background:repeating-conic-gradient(#173a32 0% 25%,#c6b994 0% 50%) 50%/24px 24px;border-radius:10px}img{width:100%;height:320px;object-fit:contain}p{background:#10201f;margin:0;padding:10px}</style><div class="grid">' + portraits.map((r: any) => '<div class="card"><img src="' + base + '/' + r.path.replace('apps/web/public/', '') + '"><p>' + r.name + '</p></div>').join('') + '</div>');
  await expect.poll(() => gallery.locator('img').evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await gallery.screenshot({ path: root + 'screenshots/all-transparent-portraits.png', fullPage: true });
  await gallery.close();
  assert.deepEqual(errors, []); assert.deepEqual(external, []);
  fs.writeFileSync(root + 'browser-report.json', JSON.stringify({ previews, covers, mobile, scenes, portraits: portraits.length, noEnrollmentOnPreview: true, keyboardAndFocus: true, errors, external }, null, 2));
  console.log({ previews: previews.length, differentEnglishCovers: covers.length, mobile: mobile.length, spanishScenes: scenes.length, transparentPortraits: portraits.length, errors });
} catch (error) {
  await screenshot('failure');
  fs.writeFileSync(root + 'browser-failure.json', JSON.stringify({ error: String(error), url: page.url(), text: await page.locator('body').innerText(), errors, external }, null, 2));
  throw error;
} finally {
  await browser.close();
  if (userId) await db.user.delete({ where: { id: userId } });
  await db.$disconnect();
}
