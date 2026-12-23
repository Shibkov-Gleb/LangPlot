import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
const langs = [
  ['en', 'Английский', 'a2', 0],
  ['es', 'Испанский', 'a1', 1],
  ['de', 'Немецкий', 'a1', 0],
] as const;

test('при 360×620 все три языка доступны с клавиатуры без закрытия cookie', async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.setViewportSize({ width: 360, height: 620 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('complementary', { name: 'Настройки cookie' })).toBeAttached();
  for (const [language] of langs) {
    const card = page.locator('.door-' + language);
    await expect(card).toBeInViewport({ ratio: 1 });
    await card.click({ trial: true });
  }
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath('small.png') });
  await page.locator('.door-de').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/courses\?language=de$/);
  await expect(page.locator('.story-volume')).toHaveCount(3);
  await noOverflow(page);
});

test('три истории, перевод, местная озвучка и сохранение результата при регистрации', async ({
  page,
  context,
}, info) => {
  test.setTimeout(180000);
  process.loadEnvFile('.env');
  const db = new PrismaClient();
  const email = randomUUID() + '@playwright.invalid',
    password = randomUUID();
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const btn = (name: string) => page.getByRole('button', { name, exact: true });
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.door-art img')).toHaveCount(3);
    await expect
      .poll(() =>
        page
          .locator('.door-art img')
          .evaluateAll((imgs) => imgs.every((el) => (el as HTMLImageElement).naturalWidth > 0)),
      )
      .toBe(true);
    await page.screenshot({ path: info.outputPath('home.png') });
    // Each viewport starts with a different language before the account exists.
    const first =
      info.project.name === 'mobile-375' ? 1 : info.project.name === 'tablet-768' ? 2 : 0;
    const order = [...langs.slice(first), ...langs.slice(0, first)];
    for (const [language, label, level, wrong] of order) {
      await page.goto('/demo/' + language);
      await expect(page).toHaveURL(new RegExp('/demo/' + language + '$'));
      await expect(page.locator('.sample-options button').first()).toBeEnabled();
      await noOverflow(page);
      await page.screenshot({ path: info.outputPath('demo-' + language + '.png') });
      await btn('Послушать реплику').click();
      await expect
        .poll(() =>
          page.locator('audio').evaluate((audio) => (audio as HTMLAudioElement).currentTime),
        )
        .toBeGreaterThan(0);
      await btn('Показать перевод').click();
      await expect(btn('Скрыть перевод')).toHaveAttribute('aria-expanded', 'true');
      await page.locator('.sample-options button').nth(wrong).click();
      await expect(page.locator('.is-wrong')).toHaveCount(1);
      await expect(page.locator('.is-correct')).toHaveCount(1);
      await page.reload();
      await btn('Продолжить').click();
      await expect(page.locator('.sample-options button').first()).toBeEnabled();
      await expect(page.locator('.is-wrong')).toHaveCount(0);
      await btn('Послушать реплику').click();
      await expect
        .poll(() =>
          page.locator('audio').evaluate((audio) => (audio as HTMLAudioElement).currentTime),
        )
        .toBeGreaterThan(0);
      await page.locator('.sample-options button').nth(wrong).click();
      await expect(page.locator('.is-correct')).toHaveCount(1);
      await noOverflow(page);
      await page.screenshot({ path: info.outputPath('result-' + language + '.png') });
      await btn('Сохранить и продолжить').click();
      if (language === order[0]![0]) {
        await expect(page.locator('input[name=name]')).toHaveCount(0);
        await expect(page.locator('form input[type=checkbox]')).toHaveCount(2);
        await page.reload();
        await page.getByLabel('Электронная почта').fill(email);
        await page.getByLabel('Пароль').fill(password);
        await page.locator('input[name=termsAccepted]').check();
        await page.locator('input[name=personalDataConsent]').check();
        await noOverflow(page);
        await page.screenshot({ path: info.outputPath('signup.png'), fullPage: true });
        await btn('Зарегистрироваться').click();
        await page
          .getByRole('dialog', { name: 'Семь дней — ваша история' })
          .getByRole('button', { name: /Начать учиться/ })
          .click();
      }
      await expect(page).toHaveURL(new RegExp('/courses/' + language + '/' + level + '$'));
      await expect(page.locator('.sample-recap')).toContainText('Верно 1 из 2');
      const saved = await context.request.get('/api/demo/' + language);
      expect((await saved.json()).result).toEqual({ language, answers: [wrong, wrong] });
      await page.goto('/');
      await expect(
        page.getByRole('link', { name: 'Продолжить свой курс', exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('link', { name: 'Создать аккаунт' })).toHaveCount(0);
    }
    await db.user.update({ where: { email }, data: { role: 'ADMIN' } });
    await page.goto('/admin/acquisition');
    await expect(page.getByRole('heading', { name: 'Все новые аккаунты' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Конверсия в регистрацию за 7 дней' }),
    ).toBeVisible();
    await page.locator('.link-maker summary').click();
    await page.getByPlaceholder('Испанский зимой').fill('Story one');
    await page.getByPlaceholder('Обложка А1').fill('Test 1');
    await expect(page.getByLabel('Ссылка на LangPlot')).toHaveValue(
      'https://langplot.ru/?utm_source=vk&utm_medium=cpc&utm_campaign=story-one&utm_content=test-1',
    );
    await expect(page.locator('select[name=source]')).toBeVisible();
    await page.locator('select[name=language]').selectOption('es');
    await btn('Применить').click();
    await expect(page).toHaveURL(/language=es/);
    await noOverflow(page);
    await page.screenshot({ path: info.outputPath('funnel.png'), fullPage: true });
    await btn('CSV по источникам').click();
    await expect(page.getByRole('link', { name: 'Скачать CSV' })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
