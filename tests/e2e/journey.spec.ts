import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { randomUUID } from 'node:crypto';
test('ученик выбирает курс, управляет пробным доступом и работает с CRM только после назначения', async ({
  page,
}, info) => {
  test.setTimeout(150000);
  process.loadEnvFile('.env');
  const db = new PrismaClient(),
    email = randomUUID() + '@playwright.invalid',
    password = randomUUID();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Ещё одна глава');
    await page.screenshot({ path: info.outputPath('cover.png') });
    await page.getByRole('link', { name: 'Выбрать язык', exact: true }).click();
    await page.getByRole('button', { name: 'Создать аккаунт' }).click();
    await page.getByLabel('Имя', { exact: true }).fill('Ученик CRM');
    await page.getByLabel('Электронная почта').fill(email);
    await page.getByLabel('Пароль', { exact: false }).fill(password);
    await page.locator('input[name="termsAccepted"]').check();
    await page.locator('input[name="personalDataConsent"]').check();
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
    await page
      .getByRole('dialog', { name: 'Семь дней — ваша история' })
      .getByRole('button', { name: /Начать учиться/ })
      .click();
    await expect(page).toHaveURL(/\/courses$/);
    await expect(page.getByRole('heading', { name: 'С какой истории начнём?' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Флаг Великобритании' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Флаг Германии' })).toBeVisible();
    await expect(page.locator('.levels .level-live')).toHaveCount(3);
    await expect(page.locator('.levels .in-development')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('catalog.png') });
    await page.getByRole('button', { name: /DE Немецкий/ }).click();
    await expect(page.locator('.levels .in-development')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Подробнее: Немецкий/ })).toHaveCount(3);
    await expect(page.getByRole('link', { name: 'Открыть курс' })).toHaveCount(0);
    await page.getByRole('button', { name: /EN Английский/ }).click();
    await page.getByRole('button', { name: 'Подробнее: Английский A2', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Открыть курс', exact: true })
      .click();
    await expect(page.getByRole('heading', { name: 'Последняя перекличка' })).toBeVisible();
    await page.getByRole('link', { name: 'Мои курсы', exact: true }).last().click();
    await expect(page.getByRole('heading', { name: 'Мои курсы', exact: true })).toBeVisible();
    await expect(page.locator('.my-course-card')).toHaveCount(1);
    await expect(page.locator('.my-course-progress')).toContainText('0 из 86');
    await page.getByRole('link', { name: 'Открыть профиль' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/dashboard\/settings$/);
    await page.getByRole('link', { name: 'Управлять подпиской' }).click();
    await expect(page.locator('.billing-status-card')).toContainText('Сейчас для вас бесплатно');
    await page.reload();
    await expect(page.locator('.billing-price')).toContainText('499');
    for (const path of ['/admin', '/studio']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'Доступ ограничен' })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Выйти', exact: true }).click();
    await page.goto('/courses/en/a2');
    await page.getByRole('button', { name: 'Уже есть аккаунт? Войти' }).click();
    await page.getByLabel('Электронная почта').fill(email);
    await page.getByLabel('Пароль').fill(password);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Последняя перекличка' })).toBeVisible();
    await db.user.update({ where: { email }, data: { role: 'ADMIN' } });
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Администрирование' })).toBeVisible();
    await expect(page.getByText('Данные об оплатах ещё не собираются').first()).toBeVisible();
    await page.getByRole('button', { name: 'CSV по когортам' }).click();
    await expect(page.getByRole('dialog')).toContainText('Столбцы');
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Скачать CSV' }).click();
    expect((await download).suggestedFilename()).toContain('cohorts');
    await page.getByRole('link', { name: 'Уроки', exact: true }).click();
    const course = page.getByRole('combobox', { name: 'Курс и редакция' });
    const lessons = page.locator('.report-table').first().locator('tbody tr');
    await expect(
      page.getByRole('heading', { name: /Английский A2 · Последняя перекличка/ }),
    ).toBeVisible();
    await expect(lessons).toHaveCount(86);
    for (const [edition, count] of [
      ['de/A1/first-day-intensive-2026', 65],
      ['en/A2/legacy', 90],
    ] as const) {
      await course.selectOption(edition);
      await page.getByRole('button', { name: 'Применить' }).click();
      await expect(lessons).toHaveCount(count);
      await expect(course).toHaveValue(edition);
    }
    await expect(page.getByRole('heading', { name: /Английский A2 .*Архив/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /действия по сценам/ })).toBeAttached();
    await page.getByRole('link', { name: 'Ученики', exact: true }).click();
    // The date-filtered student segment excludes staff and test accounts.
    await page.getByLabel('Поиск по имени или почте').fill(email);
    await page.getByRole('button', { name: 'Сбросить фильтры' }).click({ timeout: 15000 });
    await expect(page).toHaveURL(/\/admin\/students$/);
    await page.getByLabel('Поиск по имени или почте').fill(email);
    await page.getByRole('link', { name: new RegExp(email.replaceAll('.', '\\.')) }).click();
    await expect(page.getByRole('button', { name: 'Назначить администратором' })).toHaveCount(0);
    await page.getByLabel('Внутренняя заметка').fill('Разобрали первый урок.');
    await page.getByRole('button', { name: 'Добавить заметку' }).click();
    await expect(page.locator('.crm-timeline')).toContainText('Разобрали первый урок.');
    await page.getByLabel('Статус контакта').selectOption('FOLLOW_UP');
    await page.getByLabel('Следующий контакт').fill('2026-01-18');
    await page.getByRole('button', { name: 'Сохранить контакт' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Контакт сохранён.' })).toBeVisible();
    await page.getByRole('link', { name: 'К списку аккаунтов' }).click();
    await expect(page.getByLabel('Поиск по имени или почте')).toHaveValue(email);
    await page.getByLabel('Уровень доступа').selectOption('ADMIN');
    await page.getByRole('button', { name: 'На сегодня' }).click();
    await expect(page.getByRole('link', { name: new RegExp(email) })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: info.outputPath('crm.png') });
    await page.getByRole('link', { name: 'Студия контента' }).click();
    await expect(page.getByRole('heading', { name: /Студия контента/ })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    const user = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (user) {
      await db.crmEvent.deleteMany({ where: { authorId: user.id } });
      await db.user.delete({ where: { id: user.id } });
    }
    await db.$disconnect();
  }
});
test('reduced motion and keyboard navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'К содержимому' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeInViewport();
  expect(await page.locator('.hero-art').evaluate((el) => getComputedStyle(el).animationName)).toBe(
    'none',
  );
});
