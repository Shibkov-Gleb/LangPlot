import { test, expect } from '@playwright/test';
import { LEGAL_VERSION } from '../../packages/shared/src/legal';

const legalEdition = 'Редакция ' + LEGAL_VERSION.split('-')[0];

test('условия, цена, контакты и возврат доступны покупателю без аккаунта', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // This public journey must not require a session or write analytics for a QA visitor.
  await page.route('**/api/**', (route) =>
    route.fulfill({
      json: route.request().url().includes('/session') ? { user: null } : { ok: true },
    }),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const noOverflow = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );

  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer).toContainText('Шибков Глеб Андреевич');
  await expect(footer).toContainText('231519481302');
  await expect(footer.getByRole('link', { name: 'langplot@mail.ru' })).toHaveAttribute(
    'href',
    'mailto:langplot@mail.ru',
  );
  await noOverflow();
  await footer.getByRole('link', { name: 'Оплата и возврат', exact: true }).click();
  await expect(page).toHaveURL(/\/purchase$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('До вашего решения');
  await expect(page.locator('#price')).toContainText('499 ₽ за 30 суток');
  await expect(page.locator('#order')).toContainText('После бесплатного периода');
  await expect(page.locator('#order')).toContainText('через защищённую платёжную страницу Robokassa');
  await expect(page.locator('#order')).toContainText('Автопродление — только по вашему выбору');
  await expect(page.locator('#access')).toContainText('720 часов');
  await expect(page.locator('#refund')).toContainText(
    'не позднее 10 календарных дней с получения требования',
  );
  await expect(page.locator('#refund')).toContainText('не вычитаются');
  await expect(page.locator('#refund')).toContainText('332,67 ₽');
  await expect(page.locator('#contacts')).toContainText('Шибков Глеб Андреевич');
  await expect(page.locator('#contacts')).toContainText('231519481302');
  await noOverflow();
  await page.screenshot({ path: info.outputPath('purchase.png'), fullPage: true });

  // The first keyboard action reaches the content; the tab sequence remains visible.
  await page.reload();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'К содержимому', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await page
    .getByRole('navigation', { name: 'Условия покупки' })
    .getByRole('link', { name: 'Отказ и возврат' })
    .click();
  await expect(page).toHaveURL(/#refund$/);
  await expect(
    page.getByRole('heading', { name: 'Отказ от подписки и возврат денег', exact: true }),
  ).toBeInViewport();
  await page.getByRole('link', { name: /Раздел оферты об отказе и возврате/ }).click();
  await expect(page).toHaveURL(/\/legal#terms-5$/);
  await expect(page.locator('#terms')).toContainText(legalEdition);
  await expect(page.locator('#terms')).toContainText(
    'Комиссии Robokassa, банков и иных платёжных посредников из суммы возврата не вычитаются',
  );
  await expect(page.locator('#privacy')).toContainText('Политика обработки персональных данных');
  await noOverflow();

  const archive = await page.request.get('/legal/versions/1.8-2026-11-22/index.html');
  expect(archive.status()).toBe(200);
  expect(await archive.text()).toContain('Редакция 1.8');
  for (const name of ['account', 'analytics', 'chat', 'marketing-data', 'advertising', 'support']) {
    const document = await page.request.get(`/legal/consent-${name}.html`);
    expect(document.status()).toBe(200);
    expect(await document.text()).toContain(legalEdition);
  }

  await page.goto('/subscription');
  await expect(page.getByRole('heading', { name: /Семь дней бесплатно/ })).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: 'Информация для покупателя' })
      .getByRole('link', { name: 'Персональные данные' }),
  ).toHaveAttribute('href', '/legal#privacy');
  await noOverflow();
  await page.screenshot({ path: info.outputPath('subscription.png'), fullPage: true });
  expect(errors).toEqual([]);
});
