import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { randomUUID } from 'node:crypto';
test('пробная сцена сохраняется после ошибки и регистрации', async ({ page }, info) => {
  test.setTimeout(110000);
  process.loadEnvFile('.env');
  const db = new PrismaClient(),
    email = randomUUID() + '@playwright.invalid';
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'К содержимому' })).toBeFocused();
    await expect(page.getByText('Можно начать без регистрации')).toBeVisible();
    await page.getByRole('link', { name: 'Сыграть первую сцену' }).click();
    await page.getByRole('button', { name: 'Войти в историю' }).click();
    await page.getByRole('button', { name: 'Показать перевод' }).click();
    await expect(page.getByText('Конечная. Это твоё?')).toBeVisible();
    await page.screenshot({ path: info.outputPath('sample.png') });
    for (let i = 0; i < 9; i++)
      await page.getByRole('button', { name: 'Дальше', exact: true }).click();
    await page.getByRole('button', { name: 'am take', exact: true }).click();
    await expect(page.getByRole('status')).toContainText("We're on the bus right now");
    await page.reload();
    await page.getByRole('button', { name: 'am taking' }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('link', { name: 'Сохранить и продолжить' }).click();
    await expect(page.getByRole('heading', { name: 'Создать аккаунт' })).toBeVisible();
    await expect(page.getByLabel('Имя', { exact: true })).toHaveCount(0);
    await page.getByLabel('Электронная почта').fill(email);
    await page.getByLabel('Пароль').fill('short');
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
    await expect(page).toHaveURL(/sample=1/);
    if (info.project.name === 'mobile-375') {
      await page.setViewportSize({ width: 375, height: 430 });
      await page.getByLabel('Пароль').focus();
    }
    await page.getByLabel('Пароль').fill(randomUUID());
    await page.screenshot({ path: info.outputPath('registration.png') });
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
    await expect(page).toHaveURL(/play\/last-row/);
    await expect(page.locator('.lr-speech')).toContainText('Today I am taking the bus');
    if (process.env.CONTROL_URL) {
      const control = await page.request.get(process.env.CONTROL_URL + '/api/session');
      expect((await control.json()).user).toBeNull();
    }
    const u = await db.user.findUniqueOrThrow({ where: { email } });
    expect(await db.learningAttempt.count({ where: { userId: u.id } })).toBe(2);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Продолжить урок' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
