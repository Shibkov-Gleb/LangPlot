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
    extensionStartsAt: new Date().toISOString(),
    grants: [],
    reminder: null,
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
async function intercept(
  page: Page,
  opts: {
    trial?: boolean;
    admin?: boolean;
    reminder?: boolean;
    ordinaryAdmin?: boolean;
    hosted?: boolean;
    hostedActive?: boolean;
    stopPending?: boolean;
  } = {},
) {
  const billing: any = {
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
  if (opts.reminder) {
    billing.state = 'TRIAL';
    billing.access = true;
    billing.welcomeSeen = true;
    billing.trialEndsAt = new Date(Date.now() + 47 * 3600000).toISOString();
    billing.reminder = { kind: 'trial', endsAt: billing.trialEndsAt };
  }
  if (opts.trial || opts.reminder) {
    billing.extensionStartsAt = billing.trialEndsAt;
  }
  let checkout: any = null;
  if (opts.hosted || opts.hostedActive) {
    billing.subscriptionsMode = 'hosted';
    billing.hostedCheckoutAvailable = true;
    billing.hosted = null;
    if (opts.hostedActive)
      Object.assign(billing, {
        state: 'ACTIVE',
        access: true,
        accessUntil: new Date(Date.now() + 30 * 86400000).toISOString(),
        hosted: {
          status: 'ACTIVE',
          email: profile.email,
          emailVerified: true,
          consentAt: new Date().toISOString(),
          lastPaidAt: new Date().toISOString(),
          cancelRequestedAt: null,
          stoppedAt: null,
        },
      });
  }
  let grant: any = null;
  await page.route('https://**', (route) => route.abort());
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname;
    let json: unknown = { ok: true };
    if (path === '/api/session')
      json = {
        user: {
          ...profile,
          role: opts.ordinaryAdmin ? 'ADMIN' : opts.admin ? 'SUPERADMIN' : 'USER',
        },
        localMode: false,
      };
    else if (path === '/api/billing/availability')
      json = { mode: 'robokassa', testMode: false, configured: true, recurringAvailable: false };
    else if (path === '/api/billing') json = billing;
    else if (path === '/api/admin/metrics')
      json = { accounts: 1, subscribed: 0, recentLogins: 1, due: 0 };
    else if (path === '/api/admin/users')
      json = {
        users: [
          {
            ...profile,
            role: 'USER',
            stage: 'NEW',
            followUp: null,
            createdAt: new Date().toISOString(),
            lastLoginAt: null,
          },
        ],
        total: 1,
        page: 1,
        pageSize: 30,
      };
    else if (path === '/api/admin/billing/subscriptions/stops') json = { rows: [] };
    else if (path === '/api/billing/hosted/email/code')
      billing.hosted = {
        status: 'AWAITING_PAYMENT',
        email: profile.email,
        emailVerified: false,
        consentAt: null,
        lastPaidAt: null,
        cancelRequestedAt: null,
        stoppedAt: null,
      };
    else if (path === '/api/billing/hosted/email/verify') billing.hosted.emailVerified = true;
    else if (path === '/api/billing/renewal/stop' && opts.hostedActive) {
      billing.hosted.status = opts.stopPending ? 'STOP_REQUESTED' : 'STOPPED';
      billing.hosted.cancelRequestedAt = new Date().toISOString();
      billing.hosted.stoppedAt = opts.stopPending ? null : new Date().toISOString();
      json = billing;
    } else if (path === '/api/billing/hosted/checkout') {
      checkout = route.request().postDataJSON();
      billing.hosted.consentAt = new Date().toISOString();
      json = {
        checkoutUrl:
          'https://auth.robokassa.ru/RecurringSubscriptionPage/Subscription/Subscribe?SubscriptionId=bd37398d-1179-44f3-a40c-720a45720f17',
        email: profile.email,
      };
    } else if (path === '/api/my-courses')
      json = {
        courses: [
          {
            language: 'en',
            level: 'A2',
            title: 'Последняя перекличка',
            completedLessons: 1,
            totalLessons: 90,
            progress: 1,
            continueLesson: { slug: 'last-row', title: 'Последний ряд', number: 1, started: true },
          },
        ],
      };
    else if (path === '/api/admin/users/' + userId + '/billing') json = billing;
    else if (path === '/api/admin/users/' + userId + '/access') {
      grant = route.request().postDataJSON();
      const start = billing.extensionStartsAt,
        end = new Date(Date.parse(start) + grant.days * 86400000).toISOString();
      Object.assign(billing, {
        state: 'ACTIVE',
        access: true,
        accessUntil: end,
        extensionStartsAt: end,
        grants: [
          {
            id: randomUUID(),
            days: grant.days,
            reason: grant.reason,
            actorName: 'Администратор QA',
            startAt: start,
            endAt: end,
            revokedAt: null,
            createdAt: new Date().toISOString(),
          },
        ],
      });
      json = billing;
    } else if (path === '/api/admin/users/' + userId)
      json = {
        user: {
          ...profile,
          role: grant ? 'SUBSCRIBER' : 'USER',
          stage: 'NEW',
          followUp: null,
          createdAt: new Date().toISOString(),
          lastLoginAt: null,
        },
        runs: 0,
        attempts: 0,
        lessons: [],
        history: grant
          ? [
              {
                id: randomUUID(),
                author: 'Администратор QA',
                text: 'Выдан бесплатный доступ: ' + grant.reason,
                createdAt: new Date().toISOString(),
              },
            ]
          : [],
      };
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
    } else if (path === '/api/admin/billing/subscriptions/notifications') {
      const rows =
        url.searchParams.get('status') === 'IGNORED'
          ? []
          : [
              {
                id: orderId,
                shop: 'qa-hosted',
                opKey: '12345678-ABCD-EFAB-CDEF-123456789012-LongOperationKey',
                invoiceId: '700001',
                state: 'OK',
                amount: 49900,
                paymentMethod: 'BankCard',
                providerAt: new Date().toISOString(),
                receivedAt: new Date().toISOString(),
                status: 'UNMATCHED',
                orderId: null,
              },
            ];
      json = { rows, total: rows.length, page: 1 };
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
  return {
    checkout: () => checkout,
    grant: () => grant,
    confirmHosted: () => {
      billing.hosted.status = 'ACTIVE';
      billing.hosted.lastPaidAt = new Date().toISOString();
      billing.state = 'ACTIVE';
      billing.access = true;
      billing.accessUntil = new Date(Date.now() + 30 * 86400000).toISOString();
    },
  };
}

test('готовая подписка: подтверждение почты, два согласия и переход на заданную подписку', async ({
  page,
}, info) => {
  const mocked = await intercept(page, { hosted: true });
  await page
    .context()
    .route('https://auth.robokassa.ru/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<h1>Robokassa — локальный макет</h1>' }),
    );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dashboard/subscription');
  await expect(page.getByRole('radio', { name: /Один период/ })).toBeChecked();
  await expect(page.getByRole('button', { name: /Перейти к оплате/ })).toBeVisible();
  await page.getByRole('radio', { name: /С автопродлением/ }).check();
  await expect(page.getByRole('button', { name: /Перейти к оплате/ })).toHaveCount(0);
  const panel = page.getByRole('region', { name: 'Подписка через Robokassa' });
  await panel.getByRole('button', { name: 'Получить код на почту' }).click();
  await panel.getByLabel('Код из письма').fill('123456');
  await panel.getByRole('button', { name: 'Подтвердить почту' }).click();
  const pay = panel.getByRole('button', { name: 'Оформить подписку в Robokassa' });
  await expect(pay).toBeDisabled();
  await panel.getByRole('checkbox').nth(0).check();
  await expect(pay).toBeDisabled();
  await panel.getByRole('checkbox').nth(1).check();
  await expect(pay).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('hosted-checkout.png'), fullPage: true });
  await pay.focus();
  const newTab = page.waitForEvent('popup');
  await page.keyboard.press('Enter');
  const tab = await newTab;
  await expect(tab).toHaveURL(/SubscriptionId=bd37398d-1179-44f3-a40c-720a45720f17/);
  expect(await tab.evaluate(() => window.opener === null)).toBe(true);
  await tab.close();
  await expect(panel).toContainText('Ждём подтверждения оплаты');
  await expect(page.getByRole('radio', { name: /Один период/ })).toHaveCount(0);
  await page.reload();
  await expect(panel).toContainText('не платите повторно');
  mocked.confirmHosted();
  await panel.getByRole('button', { name: 'Проверить оплату' }).click();
  await expect(panel).toContainText('Оплата подтверждена');
  await expect(page.getByRole('link', { name: /Продолжить историю/ })).toBeVisible();
  expect(mocked.checkout()).toMatchObject({ accepted: true, recurringConsent: true });
});
test('готовая подписка: пользователь сам отключает автопродление и сохраняет доступ', async ({
  page,
}, info) => {
  await intercept(page, { hostedActive: true });
  await page.goto('/dashboard/subscription');
  await page.getByRole('button', { name: 'Отключить автопродление', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Отключение списаний Robokassa' });
  await expect(dialog).toContainText('Оплаченный доступ сохранится');
  await dialog.getByRole('button', { name: 'Подтвердить отключение' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('region', { name: 'Подписка через Robokassa' })).toContainText(
    'Отключение в Robokassa подтверждено',
  );
  await expect(page.getByText('Карта хранится в Robokassa')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('hosted-stop.png'), fullPage: true });
});

test('готовая подписка: сбой провайдера показывает автоматический повтор без ложного подтверждения', async ({
  page,
}) => {
  await intercept(page, { hostedActive: true, stopPending: true });
  await page.goto('/dashboard/subscription');
  await page.getByRole('button', { name: 'Отключить автопродление', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Подтвердить отключение' }).click();
  const region = page.getByRole('region', { name: 'Подписка через Robokassa' });
  await expect(region).toContainText('повторим автоматически');
  await expect(region).not.toContainText('Отключение в Robokassa подтверждено');
  await expect(region).not.toContainText('администратор');
});

test('готовые подписки: очередь Result2, фильтр и ограничение выгрузки JSON', async ({
  page,
}, info) => {
  await intercept(page, { admin: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/admin/billing');
  const inbox = page.getByRole('region', { name: 'Уведомления готовых подписок' });
  await expect(inbox.getByText('№700001')).toBeVisible();
  await expect(inbox.getByRole('link', { name: 'Скачать JSON' })).toHaveAttribute(
    'href',
    '/api/admin/billing/subscriptions/notifications/' + orderId + '/payload',
  );
  await inbox.getByLabel('Статус уведомления').selectOption('IGNORED');
  await expect(inbox).toContainText('В этом списке уведомлений пока нет.');
  await inbox.getByLabel('Статус уведомления').selectOption('UNMATCHED');
  await expect(inbox.getByText('№700001')).toBeVisible();
  await inbox.getByRole('button', { name: 'Обновить уведомления' }).focus();
  await expect(inbox.getByRole('button', { name: 'Обновить уведомления' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('result2-inbox.png'), fullPage: true });
  await page.unroute('**/api/**');
  await intercept(page, { admin: true, ordinaryAdmin: true });
  await page.reload();
  await expect(inbox.getByText('№700001')).toBeVisible();
  await expect(inbox.getByRole('link', { name: 'Скачать JSON' })).toHaveCount(0);
});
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
  await expect(page.locator('.billing-mode')).toHaveCount(0);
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
test('в пробный период можно оплатить заранее и привязать карту через Robokassa', async ({
  page,
}, info) => {
  await intercept(page, { trial: true, hosted: true });
  await page.goto('/dashboard/subscription');
  const dialog = page.getByRole('dialog', { name: 'Семь дней — ваша история' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Карта сейчас не нужна');
  await expect(dialog.getByRole('button', { name: 'Добавить способ оплаты сейчас' })).toHaveCount(
    0,
  );
  await page.screenshot({ path: info.outputPath('live-trial.png'), fullPage: true });
  await dialog.getByRole('button', { name: 'Оплатить заранее' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /Перейти к оплате/ })).toBeVisible();
  await expect(page.locator('.trial-schedule')).toContainText('Бесплатные дни сохранятся');
  await expect(page.getByRole('radio', { name: /Один период/ })).toBeChecked();
  await page.getByRole('radio', { name: /С автопродлением/ }).check();
  const panel = page.getByRole('region', { name: 'Подписка через Robokassa' });
  await panel.getByRole('button', { name: 'Получить код на почту' }).click();
  await panel.getByLabel('Код из письма').fill('123456');
  await panel.getByRole('button', { name: 'Подтвердить почту' }).click();
  await expect(panel).toContainText('раньше конца оплаченного доступа');
  await expect(panel.getByRole('button', { name: /Оформить подписку/ })).toBeDisabled();
  await expect(page.locator('.billing-mode')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('trial-pay.png'), fullPage: true });
});

test('напоминание видно на главной и в моих курсах, с переходом к подписке', async ({
  page,
}, info) => {
  await intercept(page, { reminder: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/', '/dashboard']) {
    await page.goto(path);
    const notice = page.getByRole('status', { name: 'Срок доступа' });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('Бесплатный период скоро закончится');
    if (path === '/') {
      const nav = await page.locator('.landing-nav').boundingBox(),
        box = await notice.boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(nav!.y + nav!.height + 12);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: info.outputPath(path === '/' ? 'landing-reminder.png' : 'dashboard-reminder.png'),
      fullPage: true,
    });
  }
  await page.getByRole('link', { name: 'Моя подписка', exact: true }).click();
  await expect(page).toHaveURL(/dashboard\/subscription/);
  await expect(page.locator('.billing-status-card')).toContainText('Пробный доступ');
});

test('администратор выдаёт доступ на нужное число суток и видит запись в истории', async ({
  page,
}, info) => {
  const mocked = await intercept(page, { admin: true });
  await page.goto('/admin/billing');
  await page.getByRole('link', { name: 'Выбрать ученика', exact: true }).click();
  await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/admin/users' &&
        new URL(response.url()).searchParams.get('search') === profile.email &&
        response.ok(),
    ),
    page.getByLabel('Поиск по имени или почте').fill(profile.email),
  ]);
  await page.getByRole('link', { name: 'Выдать подписку', exact: true }).click();
  await expect(page).toHaveURL(/#subscription-access$/);
  const panel = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Подписка и доступ' }) });
  await panel.getByLabel('Количество суток').fill('14');
  await panel.getByLabel('Основание выдачи').fill('Компенсация за сбой');
  const submit = panel.getByRole('button', { name: 'Выдать подписку бесплатно' });
  await submit.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('status').filter({ hasText: 'Бесплатный доступ выдан' }),
  ).toBeVisible();
  expect(mocked.grant()).toMatchObject({ days: 14, reason: 'Компенсация за сбой' });
  await expect(page.locator('.admin-access-history')).toContainText('14 суток');
  await expect(panel.getByLabel('Количество суток')).toHaveValue('');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('admin-access-grant.png'), fullPage: true });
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
