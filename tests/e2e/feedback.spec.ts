import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { load, act } from './english-a2';
import { randomUUID } from 'node:crypto';

test.use({ hasTouch: true });
test('ранний доступ: пробелы, мобильный бренд, вход, перевод и смена вопроса', async ({
  page,
}, info) => {
  test.setTimeout(150000);
  process.loadEnvFile('.env');
  const db = new PrismaClient();
  const email = randomUUID() + '@playwright.invalid';
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /same key|hydration|did not match/i.test(message.text()))
      errors.push(message.text());
  });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const next = () => button('Дальше').click();
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Войти', exact: true })).toBeVisible();
    await expect(page.locator('.section-heading > p').first()).toHaveText(/списком\.\s+Они/);
    await expect(page.locator('#worlds .section-heading > p')).toHaveText(
      /испанский\.\s+На каждом/,
    );
    await expect(page.locator('.card-topline')).not.toContainText(['01', '02', '03', '04']);
    await page.getByRole('link', { name: 'Выбрать язык', exact: true }).click();
    await button('Создать аккаунт').click();
    await page.getByLabel('Имя', { exact: true }).fill('Ученик');
    await page.getByLabel('Электронная почта').fill(email);
    await expect(page.getByLabel('Пароль')).toHaveAttribute('minlength', '6');
    await page.getByLabel('Пароль').fill('Ab12!x');
    await page.locator('input[name="termsAccepted"]').check();
    await page.locator('input[name="personalDataConsent"]').check();
    await button('Зарегистрироваться').click();
    await page
      .getByRole('dialog', { name: 'Семь дней — ваша история' })
      .getByRole('button', { name: /Начать учиться/ })
      .click();
    await expect(page).toHaveURL(/\/courses$/);
    await page.getByRole('button', { name: 'Подробнее: Английский A2', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Открыть курс', exact: true })
      .click();
    await expect(page).toHaveURL(/\/courses\/en\/a2$/);
    await page.getByRole('link', { name: 'Мои курсы', exact: true }).last().click();
    await expect(page.getByRole('heading', { name: 'Мои курсы', exact: true })).toBeVisible();
    await expect(page.locator('.brand:visible')).toHaveCount(1);
    await page.screenshot({ path: info.outputPath('dashboard.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.locator('.brand:visible').click();
    await expect(page.getByRole('link', { name: 'К занятиям' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Войти', exact: true })).toHaveCount(0);
    await page.reload();
    await page.getByRole('link', { name: 'К занятиям' }).click();
    await page.goto('/play/last-row');
    await button('Пропустить вступление').click();
    await button('Войти в историю').click();
    await expect(page.locator('.lr-speech')).toHaveText('Last stop. Is this yours?');
    await button('Перевести реплику').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#lr-sentence-translation')).toHaveText(/Это твоё/);
    await next();
    await expect(page.locator('#lr-sentence-translation')).toHaveCount(0);
    await expect(button('Перевести реплику')).toHaveAttribute('aria-expanded', 'false');
    await page.reload();
    await expect(page.locator('.lr-speech')).toHaveText('No. Mine are in my bag.');
    for (let i = 0; i < 8; i++) await next();
    await expect(page.locator('.lr-options')).toBeVisible();
    await expect(button('Перевести реплику')).toHaveCount(0);
    const previous = await page.locator('.lr-speech').textContent();
    const scene = load('en-a2-v3-001').scenes.find((s) => s.id === 'practice-1-main-last-recall')!;
    const answer = scene.choices.find((c) => c.id === scene.exercise!.correct)!;
    await act(page, page.locator('.lr-options').getByText(answer.label, { exact: true }));
    await expect(page.locator('.lr-feedback')).toContainText('Верно');
    await act(page, button('Продолжить'));
    await expect(page.locator('.lr-speech')).not.toHaveText(previous!);
    await expect(page.locator('.lr-options button:focus')).toHaveCount(0);
    const colors = await page
      .locator('.lr-options button')
      .evaluateAll((buttons) => buttons.map((b) => getComputedStyle(b).backgroundColor));
    expect(new Set(colors).size).toBe(1);
    await expect(page.locator('.lr-options button.is-hovered')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('practice.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.goto('/dashboard');
    await button('Выйти').click();
    await expect(page.getByRole('link', { name: 'Войти', exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
