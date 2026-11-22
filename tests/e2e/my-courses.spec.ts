import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { randomUUID } from 'node:crypto';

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
          data: { name: 'Ученик', email, password: 'Ab12!x' },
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
    await page.getByRole('button', { name: 'Начать учиться' }).click();
    await expect(page).toHaveURL(/\/courses\/en\/a2$/);
    await page.goto('/dashboard');
    await expect(page.locator('.my-course-progress')).toContainText('0 из 90');
    await page.getByRole('link', { name: 'Все курсы', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Все курсы', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'DE Немецкий' }).click();
    await expect(page.locator('.catalog-selection')).toContainText('Немецкий · A1');
    await page.getByRole('link', { name: 'Мои курсы', exact: true }).last().click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.reload();
    await expect(page.locator('.my-course-card')).toHaveCount(1);
    await expect(page.locator('.my-course-language')).toContainText('Английский');
    const first = (
      await (await page.request.post('/api/lessons/last-row/plays', { data: {} })).json()
    ).play;
    await db.playthrough.update({
      where: { id: first.id },
      data: { state: { ...first.state, sceneId: 'end' } },
    });
    const repeat = (
      await (await page.request.post('/api/plays/' + first.id + '/replay', { data: {} })).json()
    ).play;
    await db.playthrough.update({
      where: { id: repeat.id },
      data: {
        state: { ...repeat.state, sceneId: 'line-2', visited: ['arrival', 'line-1', 'line-2'] },
      },
    });
    await page.reload();
    await expect(page.locator('.my-course-progress')).toContainText('1 из 90');
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
    await page.screenshot({ path: info.outputPath('my-course-progress.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole('link', { name: 'Продолжить урок', exact: true }).click();
    await expect(page.locator('.lr-speech')).toHaveText('No. Mine are in my bag.');
    expect(
      (await db.playthrough.findUniqueOrThrow({ where: { id: repeat.id } })).state,
    ).toMatchObject({ sceneId: 'line-2' });
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
