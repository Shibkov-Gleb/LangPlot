import fs from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { chromium, expect } from '@playwright/test';
import { PrismaClient } from '../apps/api/node_modules/@prisma/client/index.js';
const require = createRequire(import.meta.url), { registrationConsents } = require('../tests/registration-consents.ts');
const sharp = require('../node_modules/.pnpm/sharp@0.35.5_@types+node@22.19.11/node_modules/sharp');
process.loadEnvFile('.env');
const database = new URL(process.env.DATABASE_URL!);
assert(['127.0.0.1', 'localhost'].includes(database.hostname));
assert(['', 'public'].includes(database.searchParams.get('schema') ?? ''));
const root = '.local/course-presentation-20261125/', base = 'http://localhost:3200';
const db = new PrismaClient(), browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({ baseURL: base, viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
const page = await context.newPage(); let userId = '', result: any;
const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
async function api(path: string, method = 'GET', data?: any) {
  const r = await context.request.fetch('/api' + path, { method, ...(data === undefined ? {} : { data }) });
  const value = await r.json(); assert(r.ok(), path + ' ' + JSON.stringify(value)); return value;
}
try {
  const health = await api('/health'); assert(health.ok);
  const catalog = await api('/catalog');
  assert.equal(catalog.worlds.flatMap((w: any) => w.levels).filter((l: any) => l.course?.vocabulary?.min > 0).length, 9);
  const signup = await api('/session/register', 'POST', { ...registrationConsents, name: 'LangPlot · Демонстрация', email: randomUUID() + '@course-main.invalid', password: 'Preview!2026' });
  userId = signup.user.id;
  await db.user.update({ where: { id: userId }, data: { role: 'ADMIN', sound: false } });
  for (const level of ['A1', 'A2', 'B1']) {
    await page.goto('/courses');
    await page.getByRole('button', { name: 'EN Английский', exact: true }).click();
    await page.getByRole('button', { name: 'Подробнее: Английский ' + level, exact: true }).press('Enter');
    const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible();
    await expect(dialog.locator('li')).toHaveCount(3);
    await expect(dialog.getByRole('button', { name: 'Открыть курс', exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Открыть курс', exact: true }).click();
    await expect(page).toHaveURL(new RegExp('/courses/en/' + level.toLowerCase() + '$'));
  }
  await page.goto('/dashboard'); await expect(page.locator('.my-course-card')).toHaveCount(3);
  await expect.poll(() => page.locator('.my-course-art img').evaluateAll((images) => images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const covers = await page.locator('.my-course-art img').evaluateAll((images) => images.map((image) => {
    const u = new URL((image as HTMLImageElement).src); return u.searchParams.get('url') ?? u.pathname;
  }));
  assert.equal(new Set(covers).size, 3);
  await page.screenshot({ path: root + 'screenshots/main-english-my-courses.png', fullPage: true });
  const picture = await context.request.get('/assets/spanish-v2/portrait-nikita.webp'); assert(picture.ok());
  assert((await sharp(await picture.body()).metadata()).hasAlpha);
  assert.deepEqual(errors, []);
  result = { base, previews: 3, covers, coursesWithVocabulary: 9, servedSpanishAlpha: true, keyboardOpen: true, errors };
} finally {
  await browser.close();
  try {
    if (userId) await db.user.delete({ where: { id: userId } });
    if (result) {
      const before = JSON.parse(fs.readFileSync(root + 'main-progress-before.json', 'utf8'));
      const after = { plays: await db.playthrough.count(), attempts: await db.learningAttempt.count(), skills: await db.skillState.count(), messages: await db.chatExchange.count(), enrollments: await db.courseEnrollment.count() };
      for (const key of Object.keys(before)) assert(after[key as keyof typeof after] >= before[key], 'Progress lost: ' + key);
      result.progressBefore = before; result.progressAfter = after; result.testUserRemoved = true;
      fs.writeFileSync(root + 'main-smoke-report.json', JSON.stringify(result, null, 2));
      console.log(result);
    }
  } finally { await db.$disconnect(); }
}
