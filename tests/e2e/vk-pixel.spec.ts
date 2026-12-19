import { expect, test, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const panel = (page: Page) => page.getByRole('complementary', { name: 'Настройки cookie' });
const events = (page: Page) =>
  page.evaluate(() => (window as Window & { _tmr?: unknown[] })._tmr ?? []);

// Keep all requests local. Exercise the production loader with only its origin changed.
async function setup(page: Page) {
  const visits: string[] = [];
  const scripts: string[] = [];
  await page.route('https://*.mail.ru/**', (route) => {
    scripts.push(route.request().url());
    return route.fulfill({ contentType: 'application/javascript', body: '/* offline */' });
  });
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/visit') visits.push(route.request().method());
    return route.fulfill({ json: url.pathname === '/api/session' ? { user: null } : { ok: true } });
  });
  await page.route('**/vk-pixel.js', async (route) => {
    const response = await route.fetch();
    const origin = new URL(route.request().url()).origin;
    await route.fulfill({
      response,
      body: (await response.text()).replace('https://langplot.ru', origin),
    });
  });
  return { visits, scripts };
}

test('no tracking before a choice, after refusal, or for VK when only local analytics is enabled', async ({
  page,
}, info) => {
  const { visits, scripts } = await setup(page);
  await page.goto('/');
  await expect(panel(page)).toBeVisible();
  await page
    .getByRole('link', { name: 'Выбрать язык', exact: true })
    .first()
    .click({ trial: true });
  await page.screenshot({ path: info.outputPath('cookie-choice.png') });
  expect(scripts).toEqual([]);
  expect(visits).toEqual([]);
  await panel(page).getByText('Отказаться').click();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Войти' })).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Настройки cookie' }).click();
  const local = panel(page).getByLabel(/Аналитика LangPlot/);
  await expect(local).not.toBeChecked();
  await expect(panel(page).getByLabel(/Пиксель VK/)).not.toBeChecked();
  await local.check();
  await panel(page).getByText('Сохранить выбор').click();
  await expect.poll(() => visits).toEqual(['POST']);
  expect(scripts).toEqual([]);
  expect(await events(page)).toEqual([]);
});

test('single VK script, a pageView per Next route, safe URLs and withdrawal', async ({ page }) => {
  const { visits, scripts } = await setup(page);
  await page.goto('/?utm_source=vk&mt_click_id=xyz&email=private%40example.org#secret');
  await panel(page).getByText('Разрешить всё').click();
  await expect.poll(() => scripts).toEqual(['https://top-fwz1.mail.ru/js/code.js']);
  await expect.poll(() => visits).toEqual(['POST']);
  const home = new URL(page.url()).origin + '/?utm_source=vk&mt_click_id=xyz';
  const firstView = { id: '3830229', type: 'pageView', url: home };
  expect(await events(page)).toMatchObject([firstView]);
  await page.getByRole('contentinfo').getByText('Оплата и возврат').click();
  await expect
    .poll(() => events(page))
    .toMatchObject([
      firstView,
      { id: '3830229', type: 'pageView', url: new URL('/purchase', home).href, referrer: home },
    ]);
  expect(scripts).toHaveLength(1);
  await page.getByRole('button', { name: 'Настройки cookie' }).click();
  await Promise.all([page.waitForEvent('load'), panel(page).getByText('Отказаться').click()]);
  await expect.poll(() => visits).toEqual(['POST', 'DELETE']);
  await expect(page.locator('#tmr-code')).toHaveCount(0);
  await page.goto('/legal');
  expect(await events(page)).toEqual([]);
  expect(scripts).toHaveLength(1);
});

test('VK alone works on current legal pages and skips privileged links', async ({ page }) => {
  const { visits, scripts } = await setup(page);
  await page.goto('/#cookie-settings');
  await panel(page)
    .getByLabel(/Пиксель VK/)
    .check();
  await panel(page).getByText('Сохранить выбор').click();
  await expect.poll(() => scripts.length).toBe(1);
  for (const path of ['/legal', '/legal/consent-analytics.html']) {
    await page.goto(path);
    await expect
      .poll(() => events(page))
      .toMatchObject([{ id: '3830229', type: 'pageView', url: page.url() }]);
  }
  await page.goto('/login#owner=private');
  await expect(page.locator('script[src="/vk-pixel.js"]')).toHaveCount(1);
  expect(await events(page)).toEqual([]);
  expect(scripts).toHaveLength(3);
  expect(visits).toEqual([]);
});
