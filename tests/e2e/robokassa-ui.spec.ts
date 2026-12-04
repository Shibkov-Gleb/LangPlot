import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
const userId = '11111111-1111-4111-8111-111111111111',
  orderId = '22222222-2222-4222-8222-222222222222';
const profile = {
  id: userId,
  email: 'billing@ui.invalid',
  name: 'Ученик QA',
  role: 'USER',
  subscribed: false,
  nativeLanguage: 'ru',
  language: 'en',
  level: 'A2',
  sound: true,
  subtitles: true,
  reducedMotion: true,
};
function snapshot() {
  return {
    mode: 'robokassa',
    testMode: false,
    configured: true,
    recurringAvailable: false,
    plan: { id: 'base', amount: 49900, hours: 720, currency: 'RUB' },
    state: 'EXPIRED',
    access: false,
    trialStartedAt: new Date(Date.now() - 9 * 86400000).toISOString(),
    trialEndsAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    accessUntil: null,
    welcomeSeen: true,
    autoRenew: false,
    nextPaymentAt: null,
    card: null,
    orders: [],
    refunds: [],
    notices: [],
  };
}
async function intercept(page: Page, opts: { trial?: boolean; admin?: boolean } = {}) {
  const billing = {
    ...snapshot(),
    ...(opts.trial
      ? {
          state: 'TRIAL',
          access: true,
          welcomeSeen: false,
          trialEndsAt: new Date(Date.now() + 7 * 86400000).toISOString(),
        }
      : {}),
  };
  let checkout: any = null;
  await page.route('https://**', (route) => route.abort());
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname;
    let json: unknown = { ok: true };
    if (path === '/api/session')
      json = { user: { ...profile, role: opts.admin ? 'SUPERADMIN' : 'USER' }, localMode: false };
    else if (path === '/api/billing/availability')
      json = { mode: 'robokassa', testMode: false, configured: true, recurringAvailable: false };
    else if (path === '/api/billing') json = billing;
    else if (path === '/api/billing/welcome') {
      billing.welcomeSeen = true;
      json = billing;
    } else if (path === '/api/billing/checkout') {
      checkout = route.request().postDataJSON();
      json = { orderId, checkoutUrl: '/api/billing/orders/' + orderId + '/pay' };
    } else if (path.endsWith('/pay')) {
      await route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="ru"><title>Переход к оплате</title><h1>Переход к Robokassa — тест интерфейса</h1></html>',
      });
      return;
    } else if (path === '/api/admin/billing')
      json = {
        orders: [],
        total: 0,
        page: 1,
        refunds: [
          {
            id: randomUUID(),
            userId,
            orderId,
            amount: 24950,
            reason: 'UNUSED_TIME',
            requestedAt: new Date().toISOString(),
            dueAt: new Date(Date.now() + 10 * 86400000).toISOString(),
            calculation: {},
            status: 'UNKNOWN',
            approvedAt: new Date().toISOString(),
            providerError: 'RESULT_UNKNOWN',
          },
        ],
        metrics: { trial: 3, legacy: 2, active: 1 },
        simulated: false,
        provider: {
          mode: 'robokassa',
          configured: true,
          testMode: false,
          recurringAvailable: false,
        },
        billingMail: true,
      };
    await route.fulfill({ json });
  });
  return { checkout: () => checkout };
}
test('рабочая оплата: понятная цена, отдельное согласие и переход без симулятора', async ({
  page,
}, info) => {
  const mocked = await intercept(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dashboard/subscription');
  const pay = page.getByRole('button', { name: /Перейти к оплате/ });
  await expect(pay).toBeVisible();
  await expect(pay).toBeDisabled();
  await expect(page.getByRole('radio', { name: /С автопродлением/ })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Добавить способ оплаты', exact: true }),
  ).toHaveCount(0);
  await page.locator('.billing-checkout input[type=checkbox]').check();
  await expect(pay).toBeEnabled();
  await expect(page.locator('.billing-mode')).toContainText('Оплата через Robokassa');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('real-checkout.png'), fullPage: true });
  await pay.focus();
  await expect(pay).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp('/api/billing/orders/' + orderId + '/pay'));
  expect(mocked.checkout()).toMatchObject({
    autoRenew: false,
    recurringConsent: false,
    accepted: true,
  });
  expect(errors).toEqual([]);
});
test('семь дней: окно без карты и преждевременной оплаты', async ({ page }, info) => {
  await intercept(page, { trial: true });
  await page.goto('/dashboard/subscription');
  const dialog = page.getByRole('dialog', { name: 'Семь дней — ваша история' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Карта сейчас не нужна');
  await expect(dialog.getByRole('button', { name: 'Добавить способ оплаты сейчас' })).toHaveCount(
    0,
  );
  await page.screenshot({ path: info.outputPath('live-trial.png'), fullPage: true });
  await dialog.getByRole('button', { name: /Начать учиться/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /Перейти к оплате/ })).toHaveCount(0);
});
test('администратор видит неизвестный результат возврата и отдельную сверку', async ({
  page,
}, info) => {
  await intercept(page, { admin: true });
  await page.goto('/admin/billing');
  await expect(page.getByText('Требуется ручная сверка', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Одобрить возврат' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Указать найденный возврат' }).click();
  const dialog = page.getByRole('dialog', { name: 'Сверка возврата с Robokassa' });
  await expect(dialog).toBeVisible();
  const submit = dialog.getByRole('button', { name: 'Сверить и обновить статус' });
  await expect(submit).toBeDisabled();
  await dialog.getByLabel('UUID возврата').fill(randomUUID());
  await dialog.getByRole('checkbox').check();
  await expect(submit).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('refund-reconciliation.png'), fullPage: true });
});
