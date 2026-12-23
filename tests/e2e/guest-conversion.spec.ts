import { test, expect } from '@playwright/test';
import { randomUUID, createHash } from 'node:crypto';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { analyticsCookie } from '../../packages/shared/src/analytics';
import { playChapter } from './english-a2';
import { registrationConsents } from '../registration-consents';

test('медленный учёт визита, третья глава, регистрация, история гостя и отзыв согласия', async ({
  page,
  context,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(210000);
  page.setDefaultTimeout(16000);
  if (!baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname))
    throw Error('Local test only');
  // Three very fast journeys from one loopback address can exhaust one shared
  // minute. Honour the server's actual window instead of changing its limits.
  const health = await context.request.get('/api/health', { headers: { 'X-LangPlot-QA': '0' } });
  const window = /r=(\d+);\s*t=(\d+)/.exec(health.headers().ratelimit ?? '');
  if (window && Number(window[1]) < 285) {
    await new Promise((resolve) =>
      setTimeout(resolve, (Math.min(60, Number(window[2])) + 1) * 1000),
    );
  }
  process.loadEnvFile('.env');
  const db = new PrismaClient();
  const email = randomUUID() + '@example.test',
    adminEmail = randomUUID() + '@playwright.invalid',
    campaign = 'winter-' + randomUUID().slice(0, 8);
  const admin = await browser.newContext({
    baseURL,
    viewport: page.viewportSize(),
    reducedMotion: 'reduce',
  });
  let release!: () => void;
  const unblock = new Promise<void>((r) => {
    release = r;
  });
  let id: string | undefined;
  try {
    await context.addCookies([
      { name: analyticsCookie, value: 'local.' + Date.now(), url: baseURL },
    ]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/**', async (route) => {
      const req = route.request(),
        headers = { ...req.headers() };
      // Only event-producing requests simulate a visitor. Keep the local QA flag on
      // background reads, which run at machine speed across the three viewports.
      if (req.method() === 'POST') delete headers['x-langplot-qa'];
      if (req.method() === 'POST' && req.url().endsWith('/api/visit')) await unblock;
      await route.continue({ headers });
    });
    await page.goto('/?utm_source=vk&utm_medium=cpc&utm_campaign=' + campaign);
    await page.locator('.door-es').click();
    const card = page.locator('[data-course="es-A1"]');
    await expect(card).toBeVisible();
    await card.getByRole('link', { name: 'Начать', exact: true }).click();
    await expect(page.locator('.lr-bar')).toBeVisible();
    await expect(page.locator('.lr-loading')).toHaveCount(0);
    const token = (await context.cookies()).find((c) => c.name === 'langplot_session')!.value;
    id = (
      await db.session.findUniqueOrThrow({
        where: { tokenHash: createHash('sha256').update(token).digest('hex') },
      })
    ).userId;
    release();
    await expect.poll(() => db.productVisit.count({ where: { campaign, userId: id } })).toBe(1);
    const scriptedPhone = async () => {
      const help = page.locator('.lr-phone-examples');
      for (let turn = 0; turn < 12; turn++) {
        await expect(help).toBeVisible();
        if ((await help.getAttribute('open')) === null) await help.locator('summary').click();
        await help.locator('button').first().click();
        const [response] = await Promise.all([
          page.waitForResponse(
            (r) => r.url().endsWith('/messages') && r.request().method() === 'POST',
          ),
          page.getByRole('button', { name: 'Отправить сообщение' }).click(),
        ]);
        expect(response.status()).toBe(200);
        const { phone, exchange } = await response.json();
        expect(exchange.source).toBe('script');
        if (phone.completed) {
          await expect(page.locator('.lr-quota')).toContainText('3 из 3');
          return;
        }
      }
      throw Error('Scripted conversation did not finish');
    };
    await page.getByRole('button', { name: 'Пропустить вступление' }).click();
    await expect(page.getByRole('button', { name: 'Пропустить вступление' })).toHaveCount(0);
    for (let n = 1; n <= 3; n++) {
      await expect(page).toHaveURL(new RegExp('/guest/es-a1-v2-00' + n + '$'));
      await expect.poll(() => db.playthrough.count({ where: { userId: id } })).toBe(n);
      const run = await db.playthrough.findFirstOrThrow({
        where: { userId: id },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });
      const initial = (await (await context.request.get('/api/plays/' + run.id)).json()).play;
      await playChapter(page, 'es-a1-v2-00' + n, { initial, scriptedPhone });
      await page.reload();
      if (n < 3) {
        await expect(
          page.getByRole('link', { name: 'Создать аккаунт и сохранить прогресс' }),
        ).toBeVisible();
        await page.getByRole('link', { name: 'Продолжить историю', exact: true }).click();
      }
    }
    await expect(page.getByRole('link', { name: 'Уже есть аккаунт? Войти' })).toBeVisible();
    await page.getByRole('link', { name: 'Зарегистрироваться и продолжить' }).click();
    await page.getByLabel('Электронная почта').fill(email);
    await page.locator('input[name=password]').fill('short');
    await page.getByRole('button', { name: 'Зарегистрироваться', exact: true }).click();
    await expect(page.locator('input[name=password]:invalid')).toHaveCount(1);
    await page.reload();
    await page.getByLabel('Электронная почта').fill(email);
    await page.locator('input[name=password]').fill(randomUUID());
    await page.locator('input[name=termsAccepted]').check();
    await page.locator('input[name=personalDataConsent]').check();
    await page.getByRole('button', { name: 'Зарегистрироваться', exact: true }).click();
    await expect(page).toHaveURL(/play\/es-a1-v2-004$/);
    await expect(page.getByRole('dialog', { name: 'Семь дней — ваша история' })).toBeVisible();
    await expect.poll(() => db.playthrough.count({ where: { userId: id } })).toBe(4);
    const data = {
      ...registrationConsents,
      name: 'Тест',
      email: adminEmail,
      password: randomUUID(),
    };
    expect(
      (
        await admin.request.post('/api/session/register', { data, headers: { Origin: baseURL } })
      ).ok(),
    ).toBe(true);
    await db.user.update({ where: { email: adminEmail }, data: { role: 'ADMIN' } });
    await admin.request.post('/api/billing/welcome', { data: {}, headers: { Origin: baseURL } });
    const report = await admin.newPage();
    await report.goto('/admin/acquisition?campaign=' + campaign);
    await expect(report.locator('.guest-history')).toHaveCount(1);
    await report.locator('.guest-history summary').click();
    await expect(report.locator('.guest-history')).toContainText('Создан аккаунт');
    await expect(report.locator('.guest-history')).not.toContainText(email);
    await expect(report.locator('.guest-history summary')).toContainText('Испанский · A1 · Урок 3');
    await expect(report.locator('.guest-history summary')).toContainText('Урок завершён · 3 из 3');
    await expect(report.locator('.guest-history li').nth(1)).toContainText('Выбран язык');
    await expect(report.locator('.guest-history li').nth(2)).toContainText('Выбран уровень');
    await expect(report.locator('.guest-history li').nth(3)).toContainText('Урок открыт');
    await expect(report.locator('.primary-conversion')).toContainText('Пока нет данных');
    expect(await report.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await report.screenshot({ path: '.local/report-' + info.project.name + '.png' });
    await context.request.delete('/api/visit', { data: {} });
    await expect.poll(() => db.productVisit.count({ where: { campaign } })).toBe(0);
    expect(await db.playthrough.count({ where: { userId: id } })).toBe(4);
  } finally {
    release();
    await admin.close();
    if (id)
      await db.user.deleteMany({
        where: { id, OR: [{ email }, { demoKey: { startsWith: 'guest-lesson:' } }] },
      });
    await db.user.deleteMany({ where: { email: adminEmail } });
    await db.productVisit.deleteMany({ where: { campaign } });
    await db.$disconnect();
  }
});
