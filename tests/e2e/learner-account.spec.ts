import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  RegisterInput,
  LEGAL_VERSION,
  PlayablePackage,
  initialState,
} from '../../packages/shared/src/index';
import { passwordDigest } from '../../apps/api/src/password-crypto';
const consent =
  'legalVersion' in RegisterInput.shape
    ? { legalVersion: LEGAL_VERSION, termsAccepted: true, personalDataConsent: true }
    : {};
test.use({ actionTimeout: 15000 });

test('прогресс по курсу, фильтры материалов и действующие настройки', async ({
  page,
  context,
}, info) => {
  test.setTimeout(180000);
  process.loadEnvFile('.env');
  const db = new PrismaClient(),
    email = randomUUID() + '@learner.invalid';
  let id = '';
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const signup = await context.request.post('/api/session/register', {
      data: { ...consent, name: 'Мой путь QA', email, password: 'Start!123' },
    });
    expect(signup.ok()).toBe(true);
    id = (await signup.json()).user.id;
    await context.request.post('/api/billing/welcome', { data: {} });
    let german = false;
    for (const [language, level] of [
      ['en', 'A2'],
      ['en', 'A1'],
      ['de', 'A1'],
    ] as const) {
      const response = await context.request.get('/api/courses/' + language + '/' + level);
      const course = await response.json();
      const slug = course.lessons?.find((l: { slug?: string }) => l.slug)?.slug;
      if (!slug) continue;
      if (language === 'de') german = true;
      const content = PlayablePackage.parse(
        JSON.parse(readFileSync('content/lessons/' + slug + '.json', 'utf8')),
      );
      const version = await db.contentVersion.upsert({
        where: {
          packageId_version: { packageId: content.manifest.id, version: content.manifest.version },
        },
        update: {},
        create: {
          packageId: content.manifest.id,
          version: content.manifest.version,
          language,
          level,
          status: 'published',
          data: content as any,
        },
      });
      const state = initialState(content);
      const first = await db.playthrough.create({
        data: {
          userId: id,
          contentVersionId: version.id,
          language,
          state: { ...state, sceneId: content.scenes.find((s) => s.terminal)!.id },
        },
      });
      if (language === 'en' && level === 'A2') {
        const replay = await db.playthrough.create({
          data: { userId: id, contentVersionId: version.id, language, runNumber: 2, state },
        });
        const scene = content.scenes.find((s) => s.exercise && !s.exercise.review)!;
        for (const [playthroughId, correct] of [
          [first.id, false],
          [replay.id, true],
        ] as const)
          await db.playEvent.create({
            data: {
              playthroughId,
              correct,
              kind: 'exercise',
              fromScene: scene.id,
              requestId: randomUUID(),
              input: {},
              result: {},
            },
          });
      }
    }
    await page.goto('/dashboard/progress?language=en&level=A2');
    await expect(page.getByRole('heading', { name: 'Ваш прогресс', exact: true })).toBeVisible();
    await expect(page.getByRole('progressbar', { name: 'Пройденные уроки' })).toHaveAttribute(
      'value',
      '1',
    );
    await expect(page.locator('.learner-accuracy')).toContainText('0%');
    await expect(page.locator('.learner-practice-meta')).toContainText('Повторных ответов: 1');
    await page.screenshot({ path: info.outputPath('progress.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if (info.project.name === 'mobile-375') {
      for (const link of await page.locator('.sidebar nav a').all()) {
        const bounds = await link.boundingBox();
        expect(bounds).not.toBeNull();
        expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(812);
        expect(bounds!.width).toBeGreaterThanOrEqual(44);
      }
    }
    if (german) {
      await page.getByLabel('Курс для прогресса').selectOption('de/A1');
      await expect(page).toHaveURL(/language=de&level=A1/);
      await expect(page.locator('.learner-kicker').first()).toContainText('Немецкий');
    }
    await page.goto('/dashboard/materials?language=en&level=A2');
    await expect(page.locator('.learner-material-group')).toHaveCount(1);
    await expect(page.getByRole('combobox', { name: 'Язык', exact: true })).toHaveValue('en');
    await expect(page.getByRole('combobox', { name: 'Уровень', exact: true })).toHaveValue('A2');
    if (german) {
      await page.getByRole('combobox', { name: 'Язык', exact: true }).selectOption('de');
      await page.getByRole('combobox', { name: 'Уровень', exact: true }).selectOption('A1');
      await expect(page.locator('.learner-material-group')).toHaveCount(1);
      await page.reload();
      await expect(page.getByRole('combobox', { name: 'Язык', exact: true })).toHaveValue('de');
    }
    await page.screenshot({ path: info.outputPath('materials.png'), fullPage: true });
    await page.getByLabel('Найти урок').pressSequentially('неизвестный урок', { delay: 20 });
    await expect(page.getByRole('heading', { name: 'Таких материалов пока нет' })).toBeVisible();
    await page.getByRole('link', { name: 'Показать все материалы' }).click();
    await expect(page.locator('.learner-material-group')).not.toHaveCount(0);
    await page.goto('/dashboard/settings');
    await expect(page.getByLabel('Родной язык', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Субтитры', { exact: true })).toHaveCount(0);
    await page.getByRole('checkbox', { name: /Звук и озвучка/ }).uncheck();
    await page.getByRole('checkbox', { name: /Меньше анимации/ }).check();
    await page.getByRole('button', { name: 'Сохранить настройки', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Настройки сохранены');
    await page.reload();
    await expect(page.getByRole('checkbox', { name: /Звук и озвучка/ })).not.toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Меньше анимации/ })).toBeChecked();
    await page.screenshot({ path: info.outputPath('settings.png'), fullPage: true });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
    await expect(page.locator('.hero-art')).toHaveCSS('animation-name', 'none');
    await page.reload();
    await expect(page.locator('.hero-art')).toHaveCSS('animation-name', 'none');
    expect(errors).toEqual([]);
  } finally {
    if (id) await db.user.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test('форма восстановления и ограниченный вход с временным паролем', async ({
  page,
  context,
}, info) => {
  test.setTimeout(150000);
  process.loadEnvFile('.env');
  const db = new PrismaClient(),
    email = randomUUID() + '@recovery.invalid',
    temporary = randomUUID().replaceAll('-', '').slice(0, 16);
  let id = '';
  try {
    const signup = await context.request.post('/api/session/register', {
      data: { ...consent, name: 'Доступ QA', email, password: 'Start!123' },
    });
    expect(signup.ok()).toBe(true);
    id = (await signup.json()).user.id;
    await context.request.post('/api/billing/welcome', { data: {} });
    await context.request.delete('/api/session', { data: {} });
    // Only letter delivery is stubbed in the browser; credential exchange and password change use the real API.
    await page.route('**/api/session/recovery', (route) =>
      route.fulfill({ json: { available: true } }),
    );
    await page.route('**/api/session/forgot-password', async (route) => {
      expect(route.request().postDataJSON()).toEqual({ email });
      await route.fulfill({ status: 202, json: { ok: true } });
    });
    await page.goto('/login?mode=login');
    await page.getByRole('link', { name: 'Забыли пароль?', exact: true }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await page.getByLabel('Электронная почта').fill(email);
    await page.screenshot({ path: info.outputPath('forgot-password.png'), fullPage: true });
    await page.getByRole('button', { name: /Получить временный пароль/ }).click();
    await expect(page.getByRole('heading', { name: 'Проверьте почту' })).toBeVisible();
    await db.passwordRecovery.create({
      data: {
        userId: id,
        passwordHash: await passwordDigest(temporary),
        status: 'SENT',
        expiresAt: new Date(Date.now() + 30 * 60000),
      },
    });
    await page.getByRole('link', { name: /У меня есть пароль из письма/ }).click();
    await expect(page).toHaveURL(/\/login\?mode=login$/);
    await page.getByLabel('Электронная почта').fill(email);
    await page.locator('input[name=password]').fill(temporary);
    await page.locator('form').getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page).toHaveURL(/\/reset-password$/);
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Ваш новый пароль', exact: true }),
    ).toBeVisible();
    expect((await context.request.get('/api/profile')).status()).toBe(401);
    await page.getByLabel('Новый пароль', { exact: true }).fill('Fresh6');
    await page.getByLabel('Повторите пароль', { exact: true }).fill('Wrong6');
    await page.getByRole('button', { name: /Сохранить новый пароль/ }).click();
    await expect(page.locator('.recovery-card [role=alert]')).toContainText('Пароли не совпадают');
    await page.getByLabel('Повторите пароль', { exact: true }).fill('Fresh6');
    await page.screenshot({ path: info.outputPath('new-password.png'), fullPage: true });
    await page.getByRole('button', { name: /Сохранить новый пароль/ }).click();
    await expect(page).toHaveURL(/reset=done/);
    await page.getByLabel('Электронная почта').fill(email);
    await page.locator('input[name=password]').fill('Fresh6');
    await page.locator('form').getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page).toHaveURL(/\/(dashboard|courses)$/);
    const profile = await context.request.get('/api/profile');
    expect(profile.ok()).toBe(true);
    expect((await profile.json()).user.id).toBe(id);
    expect(
      (
        await context.request.post('/api/session/login', { data: { email, password: temporary } })
      ).status(),
    ).toBe(401);
  } finally {
    if (id) await db.user.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});
