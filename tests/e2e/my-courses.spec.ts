import { readFileSync } from 'node:fs';
import { registrationConsents } from '../registration-consents';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { randomUUID } from 'node:crypto';

test('карточки доступных курсов показывают одно округлённое количество слов', async ({ page }) => {
  process.loadEnvFile('.env');
  const db = new PrismaClient();
  const email = randomUUID() + '@playwright.invalid';
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const registration = await page.request.post('/api/session/register', {
      data: { ...registrationConsents, name: 'Ученик', email, password: 'Ab12!x' },
    });
    expect(registration.ok()).toBe(true);
    await page.request.post('/api/billing/welcome', { data: {} });
    const catalog = await (await page.request.get('/api/catalog')).json();
    await page.goto('/courses');
    let checked = 0;
    for (const world of catalog.worlds) {
      await page
        .getByRole('button', { name: world.language.toUpperCase() + ' ' + world.name, exact: true })
        .click();
      for (const level of world.levels) {
        if (level.status !== 'available' || !level.course?.vocabulary) continue;
        const { min, max } = level.course.vocabulary;
        const expected = Math.round((min + max) / 2).toLocaleString('ru-RU');
        await page
          .getByRole('button', {
            name: 'Подробнее: ' + world.name + ' ' + level.level,
            exact: true,
          })
          .click();
        await expect(page.locator('.catalog-preview-stats strong').nth(1)).toHaveText(expected);
        await page.getByRole('button', { name: 'Закрыть описание курса' }).click();
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});

test('мои курсы: выбор сохраняется, повторы не сбрасывают прогресс, текущий урок продолжается', async ({
  page,
}, info) => {
  process.loadEnvFile('.env');
  const db = new PrismaClient();
  const email = randomUUID() + '@playwright.invalid';
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(
      (
        await page.request.post('/api/session/register', {
          data: { ...registrationConsents, name: 'Ученик', email, password: 'Ab12!x' },
        })
      ).ok(),
    ).toBe(true);
    await page.request.post('/api/billing/welcome', { data: {} });
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/courses$/);
    await expect(page.locator('.catalog-levels button')).toHaveCount(3);
    await page.screenshot({ path: info.outputPath('catalog.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const catalog = await (await page.request.get('/api/catalog')).json();
    const current = catalog.worlds
      .find((w: any) => w.language === 'en')
      .levels.find((l: any) => l.level === 'A2');
    const lesson = JSON.parse(
      readFileSync('content/lessons/' + current.lesson.slug + '.json', 'utf8'),
    );
    await page.getByRole('button', { name: 'Подробнее: Английский A2', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Открыть курс', exact: true }).click();
    await expect(page).toHaveURL(/\/courses\/en\/a2$/);
    await page.goto('/dashboard');
    await expect(page.locator('.my-course-progress')).toContainText(
      '0 из ' + current.course.lessonCount,
    );
    await page.getByRole('link', { name: 'Все курсы', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Все курсы', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'DE Немецкий' }).click();
    await page.getByRole('button', { name: 'Подробнее: Немецкий A1', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('Первый день');
    await page.getByRole('button', { name: 'Закрыть описание курса' }).click();
    await page.getByRole('link', { name: 'Мои курсы', exact: true }).last().click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.reload();
    await expect(page.locator('.my-course-card')).toHaveCount(1);
    await expect(page.locator('.my-course-language')).toContainText('Английский');
    const entry = lesson.scenes.find((scene: { id: string }) => scene.id === lesson.entrySceneId);
    const firstLine = lesson.scenes.find(
      (scene: { id: string }) => scene.id === entry.choices[0].target,
    );
    expect(firstLine.layout).toBe('line');
    const first = (
      await (
        await page.request.post('/api/lessons/' + current.lesson.slug + '/plays', { data: {} })
      ).json()
    ).play;
    await db.playthrough.update({
      where: { id: first.id },
      data: { state: { ...first.state, sceneId: lesson.scenes.find((s: any) => s.terminal).id } },
    });
    const repeat = (
      await (await page.request.post('/api/plays/' + first.id + '/replay', { data: {} })).json()
    ).play;
    await db.playthrough.update({
      where: { id: repeat.id },
      data: {
        state: {
          ...repeat.state,
          sceneId: firstLine.id,
          visited: [lesson.entrySceneId, firstLine.id],
        },
      },
    });
    await page.reload();
    await expect(page.locator('.my-course-progress')).toContainText(
      '1 из ' + current.course.lessonCount,
    );
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
    await page.screenshot({ path: info.outputPath('my-course-progress.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole('link', { name: 'Продолжить урок', exact: true }).click();
    await expect(page.locator('.lr-speech')).toHaveText(firstLine.text);
    expect(
      (await db.playthrough.findUniqueOrThrow({ where: { id: repeat.id } })).state,
    ).toMatchObject({ sceneId: firstLine.id });
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
