import { expect, test } from '@playwright/test';

test('с главной на уровни испанского, общий каталог и первый гостевой урок', async ({
  page,
  context,
}, info) => {
  test.setTimeout(100000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const check = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  await page.goto('/');
  await expect(page.locator('.story-lead')).toContainText('27 бесплатных уроков');
  await expect(page.locator('.door-trial a').first()).toHaveAttribute('href', '/courses');
  await check();
  await page.screenshot({ path: '.local/hero-' + info.project.name + '.png' });
  await page.locator('.door-es').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/courses\?language=es$/);
  await expect(page.locator('.story-volume')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Испанский', level: 1 })).toBeVisible();
  await expect(page.locator('.story-shelf')).toContainText('Могу поддержать разговор');
  await page.waitForFunction(() =>
    [...document.querySelectorAll<HTMLImageElement>('.volume-art img')]
      .slice(0, 2)
      .every((el) => el.complete),
  );
  await page.screenshot({ path: '.local/spanish-' + info.project.name + '.png' });
  await check();
  await page.locator('.library-nav a').first().click();
  await expect(page.locator('.story-volume')).toHaveCount(9);
  expect((await context.cookies()).find((c) => c.name === 'langplot_session')).toBeUndefined();
  await page.locator('.library-nav a[href$="language=es"]').click();
  const first = page.locator('.story-volume').first();
  await first.getByRole('link', { name: 'Все уроки', exact: true }).click();
  await expect(page).toHaveURL(/courses\/es\/a1$/);
  await expect(page.getByText('Нужна регистрация', { exact: true }).first()).toBeVisible();
  await check();
  await page.getByRole('button', { name: 'Теория урока' }).first().click();
  await expect(page.getByRole('tab', { name: /Лексика/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'К выбору уровня' }).click();
  await first.getByRole('link', { name: 'Начать', exact: true }).click();
  await expect(page).toHaveURL(/guest\/es-a1-v2-001$/);
  await expect(page.locator('.lr-bar')).toBeVisible();
  await expect(page.locator('.lr-loading')).toHaveCount(0);
  await check();
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Продолжить историю/ })).toHaveAttribute(
    'href',
    '/guest/es-a1-v2-001',
  );
});
