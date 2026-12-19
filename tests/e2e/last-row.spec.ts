import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { load, playChapter, readPlay } from './english-a2';
test.use({ actionTimeout: 15000 });

async function capture(page: Page, info: TestInfo, name: string) {
  const directory = process.env.LANGPLOT_SCREEN_DIR;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: path.join(directory, name + '.png'),
    animations: 'disabled',
    fullPage: true,
  });
}
test('Последний ряд: обе ветки, сохранение, подсказки и личный телефон', async ({
  page,
  context,
  baseURL,
}, info) => {
  test.setTimeout(300000);
  process.loadEnvFile(path.resolve('.env'));
  const db = new PrismaClient(),
    token = randomBytes(32).toString('hex');
  const actor = await db.user.create({
    data: {
      email: randomBytes(12).toString('hex') + '@playwright.invalid',
      passwordHash: 'fixture',
      name: 'Исследователь',
      language: 'en',
      level: 'A2',
      reducedMotion: true,
    },
  });
  const thirdParty = new Set<string>();
  page.on('request', (request) => {
    const host = new URL(request.url()).hostname;
    if (host && !['127.0.0.1', 'localhost', 'me.kis.v2.scr.kaspersky-labs.com'].includes(host))
      thirdParty.add(host);
  });
  try {
    await page.goto('/play/last-row');
    await expect(page).toHaveURL(/login\?lesson=last-row/);
    await db.session.create({
      data: {
        userId: actor.id,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    await context.addCookies([
      {
        name: 'langplot_session',
        value: token,
        domain: new URL(baseURL!).hostname,
        path: '/api',
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
    expect((await context.request.post('/api/billing/welcome', { data: {} })).ok()).toBe(true);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/dashboard/materials/last-row');
    await expect(page.getByRole('tab', { name: /Грамматика/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('tabpanel')).toContainText('Present Simple');
    await page.getByRole('tab', { name: /Грамматика/ }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: /Лексика/ })).toBeFocused();
    await expect(page.locator('#vocabulary dt')).toHaveCount(23);
    await expect(page.locator('#grammar')).toBeHidden();
    await page.getByRole('link', { name: 'Все материалы' }).click();
    await expect(
      page.getByRole('heading', { name: 'Первый урок откроет вашу коллекцию' }),
    ).toBeVisible();
    await page.goto('/courses');
    await page.getByRole('button', { name: 'Подробнее: Английский A2', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Открыть курс', exact: true })
      .click();
    await expect(page).toHaveURL(/\/courses\/en\/a2$/);
    await expect(page.locator('.course-lessons > li')).toHaveCount(86);
    await expect(page.getByRole('link', { name: 'Теория урока', exact: true })).toHaveCount(1);
    await expect(
      page.locator('.course-lessons > li').nth(1).getByRole('link', { name: 'Начать урок' }),
    ).toHaveCount(0);
    await expect(page.locator('.locked-lesson')).toHaveCount(85);
    await page.locator('.course-section').last().locator('summary').click();
    await expect(page.getByRole('heading', { name: 'Никто не подсказывал' })).toBeVisible();
    await page
      .locator('.course-lessons>li')
      .first()
      .getByRole('link', { name: 'Начать урок' })
      .click();
    const desktop = info.project.name === 'desktop-1440',
      mobile = info.project.name === 'mobile-375';
    const button = (s: string) => page.getByRole('button', { name: s, exact: true });
    const chat = page.getByRole('log', { name: 'Переписка — Мэй Роу' });
    const first = load('en-a2-v3-001');
    await button('Пропустить вступление').click();
    for (const branch of ['keep', 'give']) {
      await expect(page.getByRole('heading', { name: 'Последний ряд' })).toBeVisible();
      if (desktop && branch === 'keep') await capture(page, info, '01-arrival');
      await button('Войти в историю').focus();
      const [entered] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/actions')),
        page.keyboard.press('Enter'),
      ]);
      await expect(page.locator('.lr-speech')).toHaveText('Last stop. Is this yours?');
      if (branch === 'keep') {
        await button('Last stop').click();
        await expect(page.getByRole('dialog', { name: 'Перевод слова' })).toContainText(
          'конечная остановка',
        );
        if (desktop) await capture(page, info, '02-translation');
        await page.keyboard.press('Escape');
        await expect(button('Last stop')).toBeFocused();
        await button('Выключить звук').click();
        await expect(button('Включить звук')).toBeVisible();
      }
      const [second] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/actions')),
        page.keyboard.press('ArrowRight'),
      ]);
      expect((await readPlay(entered)).state.sceneId).toBe('u1-line-1');
      await expect(page.locator('.lr-speech')).toHaveText('No. Mine are in my bag.');
      const terms = new Set([
        'public transport',
        'passenger',
        'platform',
        'timetable',
        'route',
        'fare',
        'single ticket',
        'return ticket',
        'ticket office',
        'bus stop',
        'coach',
        'tram',
        'subway',
        'railroad',
      ]);
      const result = await playChapter(page, 'en-a2-v3-001', {
        initial: await readPlay(second),
        alternate: branch === 'give',
        mistake: true,
        reloadChoices: true,
        reloadChat: true,
        async onScene(play) {
          const id = play.state.sceneId;
          if (id === 'u1-line-5') {
            await expect(page.locator('.lr-speech')).toHaveText('Here.');
            await expect(page.locator('.lr-portrait')).toHaveCount(0);
          }
          if (id === 'u1-line-2') {
            await button('Mine').click();
            await expect(page.getByRole('dialog')).toContainText('мои');
            await page.keyboard.press('Escape');
            await expect(button('Mine')).toBeFocused();
          }
          if (id === 'u1-grammar-read') {
            await page.locator('.lr-speech .is-rule').first().click();
            await expect(page.getByRole('dialog', { name: 'Пояснение грамматики' })).toContainText(
              'Present Continuous',
            );
            if (desktop) await capture(page, info, '03-grammar');
            await page.keyboard.press('Escape');
          }
          if (id === 'u1-kept') {
            await button('Билет').click();
            await expect(page.getByRole('dialog')).toContainText('6:10 PM');
            await page.keyboard.press('Escape');
          }
          for (const mark of first.scenes.find((s) => s.id === id)?.marks ?? []) {
            if (!terms.has(mark.text)) continue;
            await button(mark.text).click();
            await expect(page.getByRole('dialog', { name: 'Перевод слова' })).toContainText(
              mark.text,
            );
            await page.keyboard.press('Escape');
            terms.delete(mark.text);
          }
        },
      });
      expect(terms.size).toBe(0);
      expect(result.state.flags.kept).toBe(branch === 'keep');
      await expect(page.getByRole('region', { name: 'Что изучили в уроке' })).toContainText(
        'Present Simple и Present Continuous',
      );
      await expect(page.locator('.lr-recap-count')).toHaveText('23');
      await page.screenshot({
        path: info.outputPath('lesson-recap.png'),
        animations: 'disabled',
        fullPage: true,
      });
      await page.locator('.lr-recap summary').click();
      await expect(page.locator('.lr-recap-words dt')).toHaveCount(23);
      await expect(page.getByRole('heading', { name: 'Что изучили в уроке' })).toBeVisible();
      await page.locator('.lr-recap summary').click();
      if (branch === 'keep') {
        await page.getByRole('link', { name: 'Теория урока', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Последний ряд' })).toBeVisible();
        await expect(
          page
            .locator('#grammar')
            .getByRole('article', { name: /Present Simple и Present Continuous/ }),
        ).toHaveCount(1);
        await page.getByRole('tab', { name: /Лексика/ }).click();
        await expect(page.locator('#vocabulary dt')).toHaveCount(23);
        await expect(page.locator('#vocabulary')).toContainText('glove');
        await expect(page.locator('#vocabulary')).toContainText('under this glove');
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
        if (desktop || mobile)
          await page.screenshot({
            path: info.outputPath('lesson-theory.png'),
            animations: 'disabled',
          });
        await page.getByRole('tab', { name: /Грамматика 1/ }).click();
        await expect(page.locator('#grammar')).toBeInViewport();
        await expect(page.locator('#grammar')).toContainText('Today I am taking the bus.');
        await page.reload();
        await expect(page.locator('#grammar')).toContainText('Present Continuous');
        await expect(page.locator('#grammar')).toBeInViewport();
        await page.getByRole('link', { name: 'Все материалы' }).click();
        await page.getByRole('link', { name: /Последний ряд/ }).click();
        await page.getByRole('link', { name: 'К урокам курса' }).click();
        await expect(page.getByRole('link', { name: 'Теория урока' }).first()).toBeVisible();
        if (desktop || mobile)
          await page.screenshot({
            path: info.outputPath('course-overview.png'),
            animations: 'disabled',
          });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
        await button('Пройти ещё раз').click();
        await expect(page.getByRole('heading', { name: 'Последний ряд' })).toBeVisible();
        await button('Журнал').click();
        await page.getByRole('dialog').getByRole('link', { name: 'Теория урока' }).click();
        await page.getByRole('tab', { name: /Лексика/ }).click();
        await expect(page.locator('#vocabulary dt')).toHaveCount(23);
        await page.getByRole('link', { name: 'К урокам курса' }).click();
        await expect(page.getByRole('link', { name: 'Теория урока' }).first()).toBeVisible();
        await page.getByRole('link', { name: 'Продолжить', exact: true }).click();
      }
    }
    await button('Журнал').click();
    await page.getByRole('button', { name: /Рейс 01/ }).click();
    await button('Перечитать переписку').click();
    await expect(chat).toContainText('It says 6:10 PM.');
    await page.keyboard.press('Escape');
    await expect(button('К текущему прохождению')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect([...thirdParty]).toEqual([]);
  } finally {
    await db.user.deleteMany({ where: { id: actor.id } });
    await db.$disconnect();
  }
});
