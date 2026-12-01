import { registrationConsents } from '../registration-consents';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PlayablePackage } from '../../packages/shared/src/content';
import { initialState } from '../../packages/shared/src/engine';

test('предыстория сохраняется, журнал обновляется без спойлеров, вкладка не теряет переписку', async ({
  page,
  context,
}, info) => {
  test.setTimeout(150000);
  process.loadEnvFile('.env');
  const db = new PrismaClient();
  const email = randomUUID() + '@playwright.invalid';
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const registered = await context.request.post('/api/session/register', {
    data: { ...registrationConsents, name: 'Сюжет QA', email, password: 'Ab12!x' },
  });
  expect(registered.ok()).toBe(true);
  await page.request.post('/api/billing/welcome', { data: {} });
  const actor = (await registered.json()).user;
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const outerTab = (name: string) => page.getByRole('tab', { name, exact: true });
  async function seed(slug: string) {
    const c = PlayablePackage.parse(
      JSON.parse(readFileSync('content/lessons/' + slug + '.json', 'utf8')),
    );
    const v = await db.contentVersion.upsert({
      where: { packageId_version: { packageId: c.manifest.id, version: c.manifest.version } },
      update: {},
      create: {
        packageId: c.manifest.id,
        version: c.manifest.version,
        language: 'en',
        level: 'A2',
        data: JSON.parse(JSON.stringify(c)),
      },
    });
    return db.playthrough.create({
      data: {
        userId: actor.id,
        contentVersionId: v.id,
        language: 'en',
        state: { ...initialState(c), sceneId: 'end', visited: ['end'] },
      },
    });
  }
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/courses/en/a2?tab=story');
    await expect(page.getByRole('heading', { name: 'Перед началом истории' })).toBeVisible();
    await outerTab('Персонажи').click();
    await expect(page.locator('.story-people > nav button')).toHaveCount(5);
    await expect(page.locator('.story-people > nav')).not.toContainText('Рут');
    await page.goto('/play/last-row');
    await expect(page.getByRole('heading', { name: 'Неделя у дяди' })).toBeVisible();
    await expect(page.locator('.prologue-copy')).toContainText('23 года');
    await expect(page.locator('.prologue-copy')).toContainText('Перми');
    await page.screenshot({ path: info.outputPath('prologue-first.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await outerTab('Урок').focus();
    await page.keyboard.press('ArrowRight');
    await expect(outerTab('Сюжет')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: 'Перед началом истории' })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('heading', { name: 'Неделя у дяди' })).toBeVisible();
    await button('Далее').click();
    await expect(page.getByRole('heading', { name: 'Илья и его мастерская' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Илья и его мастерская' })).toBeVisible();
    await button('Далее').click();
    await expect(page.getByRole('heading', { name: 'Последний вечерний рейс' })).toBeVisible();
    await button('К первому уроку').click();
    await expect(page.getByRole('heading', { name: 'Последний ряд' })).toBeVisible();
    await button('Войти в историю').click();
    for (let i = 0; i < 4; i++) await button('Дальше').click();
    await outerTab('Сюжет').click();
    await expect(page.getByRole('heading', { name: 'Открытые вопросы' })).toBeVisible();
    await expect(page.locator('.story-journal')).toContainText('Кто или что ответило');
    await expect(page.locator('.story-journal')).not.toContainText('Мэй признаёт');
    await outerTab('Хроника').click();
    await page.locator('.story-chronicle > li > details > summary').click();
    await page.getByText('Перечитать разговор', { exact: true }).click();
    await expect(page.locator('.story-evidence')).toContainText('Дот');
    await outerTab('Персонажи').click();
    await page.locator('.story-people > nav button').filter({ hasText: 'Дот Керр' }).click();
    await expect(page.locator('.story-person')).not.toContainText('сестра Оуэна');
    await page.screenshot({ path: info.outputPath('story-early.png'), fullPage: true });
    const first = await db.playthrough.findFirstOrThrow({ where: { userId: actor.id } });
    const state = initialState(
      PlayablePackage.parse(JSON.parse(readFileSync('content/lessons/last-row.json', 'utf8'))),
    );
    await db.playthrough.update({
      where: { id: first.id },
      data: {
        state: {
          ...state,
          sceneId: 'end',
          visited: ['arrival', 'line-4', 'line-5', 'line-6', 'end'],
        },
      },
    });
    await seed('tea-at-the-door');
    const third = (
      await (
        await context.request.post('/api/lessons/glove-on-a-saucer/plays', { data: {} })
      ).json()
    ).play;
    await db.playthrough.update({
      where: { id: third.id },
      data: {
        state: {
          ...third.state,
          sceneId: 'line-6',
          visited: ['arrival', 'line-1', 'line-4', 'line-5', 'line-6'],
        },
      },
    });
    await page.goto('/play/glove-on-a-saucer');
    await outerTab('Сюжет').click();
    await outerTab('Персонажи').click();
    await page.locator('.story-people > nav button').filter({ hasText: 'Дот Керр' }).click();
    await expect(page.locator('.story-person')).toContainText('Дот — сестра Оуэна');
    await expect(page.locator('.story-person > header')).toContainText('Сестра Оуэна Керра');
    await page.screenshot({ path: info.outputPath('story-character.png'), fullPage: true });
    await page.goto('/courses/en/a2?tab=story');
    await expect(page.locator('.story-current')).toContainText('Урок 3');
    await outerTab('Персонажи').click();
    await page.locator('.story-people > nav button').filter({ hasText: 'Дот Керр' }).click();
    await expect(page.locator('.story-person')).toContainText('Дот — сестра Оуэна');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await db.playthrough.update({
      where: { id: first.id },
      data: {
        state: {
          ...state,
          sceneId: 'phone',
          flags: { kept: true },
          visited: ['arrival', 'line-4', 'line-5', 'phone'],
        },
      },
    });
    await page.goto('/play/last-row');
    await page
      .getByRole('textbox', { name: 'Сообщение Мэй' })
      .fill('I want to ask about the voice.');
    await outerTab('Сюжет').click();
    await outerTab('Персонажи').click();
    await page.locator('.story-people > nav button').filter({ hasText: 'Дот Керр' }).click();
    await expect(page.locator('.story-person')).not.toContainText('Дот — сестра Оуэна');
    await outerTab('Урок').click();
    await expect(page.getByRole('textbox', { name: 'Сообщение Мэй' })).toHaveValue(
      'I want to ask about the voice.',
    );
    expect(errors).toEqual([]);
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
