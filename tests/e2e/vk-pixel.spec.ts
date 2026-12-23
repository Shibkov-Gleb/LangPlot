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

test('only the two demo milestones and a confirmed registration reach VK, without personal fields', async ({
  page,
}) => {
  const { scripts } = await setup(page);
  const payloads: Array<Record<string, unknown>> = [];
  await page.route('**/api/visit**', (route) => {
    payloads.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  let duplicate = true;
  await page.route('**/api/session/register', (route) => {
    if (duplicate) {
      duplicate = false;
      return route.fulfill({
        status: 409,
        json: { error: { code: 'EMAIL_IN_USE', message: 'Адрес уже занят.' } },
      });
    }
    return route.fulfill({
      json: {
        user: {
          id: 'qa',
          role: 'USER',
          email: 'qa@playwright.invalid',
          name: 'Тест',
          subscribed: false,
          sound: true,
          subtitles: true,
          nativeLanguage: 'ru',
          reducedMotion: false,
          language: 'es',
          level: 'A1',
        },
      },
    });
  });
  const goals = async () =>
    (await events(page)).filter((e) => (e as { type: string }).type === 'reachGoal');
  await page.goto(
    '/demo/es?utm_source=vk&utm_medium=cpc&utm_campaign=test&utm_content=port&email=private',
  );
  await panel(page).getByText('Разрешить всё').click();
  await expect.poll(() => scripts.length).toBe(1);
  await page.locator('.sample-options button').first().click();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await page.locator('.sample-options button').last().click();
  await page.getByRole('button', { name: 'Сохранить и продолжить' }).click();
  await page.getByLabel('Электронная почта').fill('qa@playwright.invalid');
  await page.getByLabel('Пароль').fill('qa-only-example');
  await page.locator('input[name=termsAccepted]').check();
  await page.locator('input[name=personalDataConsent]').check();
  const submit = page.getByRole('button', { name: 'Зарегистрироваться' });
  await submit.click();
  await expect(page.getByText('Адрес уже занят.')).toBeVisible();
  await expect.poll(() => payloads.some((p) => p.reason === 'email_used')).toBe(true);
  expect(payloads.find((p) => p.source === 'vk')).toMatchObject({
    source: 'vk',
    medium: 'cpc',
    campaign: 'test',
    creative: 'port',
    entry: 'demo',
  });
  expect(await goals()).toHaveLength(2);
  await submit.click();
  await expect.poll(goals).toEqual(
    ['demo_answer', 'demo_complete', 'registration'].map((goal) => ({
      type: 'reachGoal',
      goal,
      id: '3830229',
    })),
  );
  expect(JSON.stringify([...payloads, ...(await events(page))])).not.toMatch(
    /qa@|qa-only|private|answers/,
  );
});

test('late opt-in keeps only campaign tags and does not backfill earlier actions', async ({
  page,
}) => {
  const { scripts } = await setup(page);
  const sent: Array<Record<string, unknown>> = [];
  await page.route('**/api/visit**', (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/?utm_source=vk&utm_medium=cpc&utm_content=harbour&email=hidden&token=private');
  await page.locator('.door-es').click();
  await expect(page).toHaveURL(/courses\?language=es$/);
  expect(sent).toHaveLength(0);
  await panel(page).getByText('Настроить', { exact: true }).click();
  await panel(page)
    .getByLabel(/Аналитика LangPlot/)
    .check();
  await panel(page).getByText('Сохранить выбор').click();
  await expect.poll(() => sent.some((e) => e.source === 'vk')).toBe(true);
  expect(sent[0]).toMatchObject({
    source: 'vk',
    medium: 'cpc',
    creative: 'harbour',
    entry: 'home',
  });
  expect(sent.some((e) => e.step === 'choose')).toBe(false);
  expect(JSON.stringify(sent)).not.toMatch(/hidden|private/);
  expect(scripts).toEqual([]);
});

test('no tracking before a choice, after refusal, or for VK when only local analytics is enabled', async ({
  page,
}, info) => {
  const { visits, scripts } = await setup(page);
  await page.goto('/');
  await expect(panel(page)).toBeVisible();
  await page
    .getByRole('link', { name: /Английский · Выбрать уровень/ })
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

test('сбой отправки визита и отзыв согласия при потере сети восстанавливаются без повторного сбора', async ({
  page,
  context,
}) => {
  const { scripts } = await setup(page);
  const completed = new Set<string>();
  const calls: string[] = [];
  await page.route('**/api/visit', async (route) => {
    const method = route.request().method();
    calls.push(method);
    if (!completed.has(method)) {
      completed.add(method);
      return route.abort('internetdisconnected');
    }
    await route.fulfill({ json: { ok: true } });
  });
  await page.goto('/#cookie-settings');
  await panel(page)
    .getByLabel(/Аналитика LangPlot/)
    .check();
  await panel(page).getByText('Сохранить выбор').click();
  await expect.poll(() => calls).toEqual(['POST']);
  await context.setOffline(true);
  await context.setOffline(false);
  await expect.poll(() => calls).toEqual(['POST', 'POST']);
  await page.getByRole('button', { name: 'Настройки cookie' }).click();
  await panel(page).getByText('Отказаться').click();
  await expect.poll(() => calls).toEqual(['POST', 'POST', 'DELETE']);
  await page.reload();
  await expect.poll(() => calls).toEqual(['POST', 'POST', 'DELETE', 'DELETE']);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('langplot-forget-visit')))
    .toBeNull();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Войти' })).toBeVisible();
  expect(calls).toEqual(['POST', 'POST', 'DELETE', 'DELETE']);
  expect(scripts).toEqual([]);
});
