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
    await expect(page.locator('.billing-status-card')).toContainText('Сейчас для вас бесплатно');
    await expect(page.getByRole('button', { name: /К тестовой оплате/ })).toHaveCount(0);
    await expect(button('Добавить способ оплаты')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('trial-account.png'), fullPage: true });
    await db.billingAccount.update({
      where: { userId: id },
      data: { trialEndsAt: new Date(Date.now() - 1) },
    });
    await page.reload();
    await expect(page.getByRole('button', { name: /К тестовой оплате/ })).toBeVisible();
    await button('Добавить способ оплаты').click();
    const card = page.getByRole('dialog', { name: 'Добавить способ оплаты' });
    await card.getByRole('checkbox').check();
    await card.getByRole('button', { name: 'Добавить демо-карту' }).click();
    await expect(card).toBeHidden();
    await expect(page.locator('.billing-manage')).toContainText('Демо-карта');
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

test('старая ссылка на карту не обходит пробный срок, форма открывается после его окончания', async ({
  page,
  context,
}) => {
  process.loadEnvFile('.env');
  const db = new PrismaClient(),
    email = randomUUID() + '@playwright.invalid';
  let id = '';
  try {
    const signup = await context.request.post('/api/session/register', {
      data: { ...registrationConsents, name: 'Пробный срок QA', email, password: 'Billing!42' },
    });
    expect(signup.ok()).toBe(true);
    id = (await signup.json()).user.id;
    await page.goto('/dashboard/subscription?card=1');
    const welcome = page.getByRole('dialog', { name: 'Семь дней — ваша история' });
    await expect(welcome).toBeVisible();
    await expect(welcome.getByRole('button', { name: /оплат|карт/i })).toHaveCount(0);
    await welcome.getByRole('button', { name: /Начать учиться/ }).click();
    await expect(welcome).toBeHidden();
    await expect(page.locator('.trial-schedule')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('.billing-checkout')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Добавить способ оплаты' })).toHaveCount(0);
    await db.billingAccount.update({
      where: { userId: id },
      data: { trialEndsAt: new Date(Date.now() + 5000) },
    });
    await page.reload();
    await expect(page.locator('.trial-schedule')).toBeVisible();
    await expect(page.getByRole('radio', { name: /С автопродлением/ })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await db.billingCard.count({ where: { userId: id } })).toBe(0);
    expect(await db.billingOrder.count({ where: { userId: id } })).toBe(0);
  } finally {
    if (id) await db.user.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});
