import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { LEGAL_VERSION, RegisterInput } from '../../packages/shared/src/index';
const registrationConsents =
  'legalVersion' in RegisterInput.shape
    ? { legalVersion: LEGAL_VERSION, termsAccepted: true, personalDataConsent: true }
    : {};
test.use({ actionTimeout: 15000 });
test('подписка: семь дней, необязательная карта, тестовая оплата, отмена и CSV', async ({
  page,
  context,
}, info) => {
  test.setTimeout(180000);
  process.loadEnvFile('.env');
  const db = new PrismaClient(),
    email = randomUUID() + '@playwright.invalid';
  let id = '';
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/subscription');
    await expect(page.getByRole('heading', { name: /Семь дней бесплатно/ })).toBeVisible();
    await page.screenshot({ path: info.outputPath('public-plan.png'), fullPage: true });
    await page.getByRole('link', { name: /Попробовать 7 дней/ }).click();
    await page.getByLabel('Имя', { exact: true }).fill('Подписка QA');
    await page.getByLabel('Электронная почта').fill(email);
    await page.locator('input[name="password"]').fill('Billing!42');
    for (const name of ['termsAccepted', 'personalDataConsent']) {
      const input = page.locator('input[name="' + name + '"]');
      if (await input.count()) await input.check();
    }
    await page
      .locator('form')
      .getByRole('button', { name: /Зарегистрироваться|Создать аккаунт/ })
      .click();
    const welcome = page.getByRole('dialog', { name: 'Семь дней — ваша история' });
    await expect(welcome).toBeVisible();
    await expect(welcome).toContainText('Карта сейчас не нужна');
    await page.screenshot({ path: info.outputPath('trial-welcome.png'), fullPage: true });
    await welcome.getByRole('button', { name: /Начать учиться/ }).click();
    await expect(welcome).toBeHidden();
    await expect(page).toHaveURL(/\/dashboard\/subscription$/);
    id = (await (await context.request.get('/api/profile')).json()).user.id;
    await expect(page.locator('.billing-status-card')).toContainText('Бесплатные дни сохранятся');
    await expect(page.getByRole('button', { name: /К тестовой оплате/ })).toBeVisible();
    await button('Добавить способ оплаты').click();
    const card = page.getByRole('dialog', { name: 'Добавить способ оплаты' });
    await card.getByRole('checkbox').check();
    await card.getByRole('button', { name: 'Добавить демо-карту' }).click();
    await expect(card).toBeHidden();
    await expect(page.locator('.billing-manage')).toContainText('Демо-карта');
    await page.screenshot({ path: info.outputPath('trial-account.png'), fullPage: true });
    await db.billingAccount.update({
      where: { userId: id },
      data: { trialEndsAt: new Date(Date.now() - 1) },
    });
    await page.reload();
    await page.getByRole('radio', { name: /С автопродлением/ }).check();
    const consents = page.locator('.billing-checkout input[type=checkbox]');
    await expect(consents.nth(0)).not.toBeChecked();
    await expect(consents.nth(1)).not.toBeChecked();
    await consents.nth(0).check();
    await consents.nth(1).check();
    await page.getByRole('button', { name: /К тестовой оплате/ }).click();
    let payment = page.getByRole('dialog', { name: 'Подтверждение тестового заказа' });
    await expect(payment).toContainText('499');
    await payment.getByRole('button', { name: 'Проверить отказ оплаты' }).click();
    await expect(payment).toBeHidden();
    await expect(page.locator('.billing-history')).toContainText('Неуспешно');
    await page.getByRole('button', { name: /К тестовой оплате/ }).click();
    payment = page.getByRole('dialog', { name: 'Подтверждение тестового заказа' });
    await payment.getByRole('button', { name: 'Подтвердить тестовую оплату' }).click();
    await expect(page.locator('.billing-status-card')).toContainText('Подписка действует');
    await expect(page.locator('.billing-status-card')).toContainText('Следующая тестовая оплата');
    await button('Отключить автопродление').click();
    await expect(page.locator('.billing-status-card')).toContainText(
      'Следующего списания не будет',
    );
    await button('Запретить списания с этого способа оплаты').click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Запретить списания', exact: true })
      .click();
    await expect(page.locator('.billing-manage')).toContainText('Карта не добавлена');
    await page.screenshot({ path: info.outputPath('active-no-renewal.png'), fullPage: true });
    await button('Прекратить подписку сейчас').click();
    const termination = page.getByRole('dialog', { name: 'Прекратить подписку сейчас?' });
    await expect(termination).toContainText('Предварительный возврат');
    await termination
      .getByRole('button', { name: 'Прекратить подписку сейчас', exact: true })
      .click();
    await expect(termination).toBeHidden();
    await expect(page.locator('.billing-refund')).toContainText('Тестовый возврат подтверждён');
    await page.goto('/play/last-row');
    await expect(page.getByRole('heading', { name: 'Подписка прекращена' })).toBeVisible();
    expect((await context.request.get('/api/admin/billing')).status()).toBe(403);
    await db.user.update({ where: { id }, data: { role: 'ADMIN' } });
    await page.goto('/admin/billing');
    await expect(page.getByRole('heading', { name: 'Подписки и операции' })).toBeVisible();
    await page.getByRole('link', { name: /Все строки по фильтру/ }).click();
    const exporting = page.getByRole('dialog', { name: 'Выгрузка операций' });
    await expect(exporting).toContainText('Имена и email не включаются');
    const download = page.waitForEvent('download');
    await exporting.getByRole('link', { name: 'Скачать CSV', exact: true }).click();
    const file = info.outputPath('orders.csv');
    await (await download).saveAs(file);
    const bytes = readFileSync(file);
    expect(bytes.subarray(0, 3).toString('hex')).toBe('efbbbf');
    expect(bytes.toString()).not.toContain(email);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect(errors).toEqual([]);
  } finally {
    if (!id) id = (await db.user.findUnique({ where: { email } }))?.id ?? '';
    if (id) {
      await db.billingRefund.deleteMany({ where: { userId: id } });
      await db.user.deleteMany({ where: { id } });
    }
    await db.$disconnect();
  }
});

test('карта из первого окна, досрочная оплата и возврат без потери пробных дней', async ({
  page,
  context,
}) => {
  process.loadEnvFile('.env');
  const db = new PrismaClient(),
    email = randomUUID() + '@playwright.invalid';
  let id = '';
  try {
    const signup = await context.request.post('/api/session/register', {
      data: { ...registrationConsents, name: 'Сразу карта QA', email, password: 'Billing!42' },
    });
    expect(signup.ok()).toBe(true);
    id = (await signup.json()).user.id;
    await page.goto('/dashboard/subscription');
    const welcome = page.getByRole('dialog', { name: 'Семь дней — ваша история' });
    await expect(welcome).toBeVisible();
    await welcome
      .getByRole('button', { name: 'Добавить способ оплаты сейчас', exact: true })
      .click();
    const card = page.getByRole('dialog', { name: 'Добавить способ оплаты', exact: true });
    await card.getByRole('checkbox').check();
    await card.getByRole('button', { name: 'Добавить демо-карту' }).click();
    await expect(card).toBeHidden();
    const snapshot = async () => (await context.request.get('/api/billing')).json();
    const trial = await snapshot();
    expect(trial).toMatchObject({ state: 'TRIAL', autoRenew: false });
    await page.getByRole('radio', { name: /С автопродлением/ }).check();
    for (const consent of await page.locator('.billing-checkout input[type=checkbox]').all())
      await consent.check();
    await page.getByRole('button', { name: /К тестовой оплате/ }).click();
    await page.getByRole('button', { name: 'Подтвердить тестовую оплату' }).click();
    await expect(page.locator('.billing-status-card')).toContainText('Подписка оплачена заранее');
    await page.reload();
    await expect(page.locator('.billing-status-card')).toContainText('Подписка оплачена заранее');
    const paid = await snapshot();
    expect(paid.orders[0].start).toBe(trial.trialEndsAt);
    expect(Date.parse(paid.accessUntil) - Date.parse(trial.trialEndsAt)).toBe(30 * 86400000);
    await page.getByRole('button', { name: 'Прекратить подписку сейчас' }).click();
    const stop = page.getByRole('dialog', { name: 'Прекратить подписку сейчас?' });
    await expect(stop).toContainText('Пробный доступ останется');
    await expect(stop.locator('.billing-refund-preview strong')).toContainText('499');
    await stop.getByRole('button', { name: 'Прекратить подписку сейчас' }).click();
    await expect(page.locator('.trial-schedule')).toBeVisible();
    expect(await snapshot()).toMatchObject({
      state: 'TRIAL',
      trialEndsAt: trial.trialEndsAt,
      refunds: [{ amount: 49900 }],
    });
  } finally {
    if (id) {
      await db.billingRefund.deleteMany({ where: { userId: id } });
      await db.user.deleteMany({ where: { id } });
    }
    await db.$disconnect();
  }
});
