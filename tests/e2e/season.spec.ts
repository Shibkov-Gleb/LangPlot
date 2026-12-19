import { test, expect, type BrowserContext } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { playChapter, load, rows, act } from './english-a2';
import { decisionFlag, lessonScene } from '../../packages/shared/src/lesson-engine';
const finale = 'en-a2-v3-086';
const reviews = JSON.parse(readFileSync('content/courses/en-a2-v3-review.json', 'utf8'));
function reviewContent(flags: Record<string, boolean>) {
  const c = load(finale);
  c.lesson.reviewTemplates = reviews[flags['story.route-f'] ? 'F' : 'D'];
  return c;
}
test.use({ actionTimeout: 15000 });
async function setup(context: BrowserContext, baseURL: string) {
  process.loadEnvFile(path.resolve('.env'));
  const db = new PrismaClient(),
    token = randomBytes(32).toString('hex');
  const actor = await db.user.create({
    data: {
      email: randomBytes(12).toString('hex') + '@playwright.invalid',
      passwordHash: 'fixture',
      name: 'Полный сезон',
      role: 'ADMIN',
      language: 'en',
      level: 'A2',
      sound: false,
      reducedMotion: true,
    },
  });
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
      domain: new URL(baseURL).hostname,
      path: '/api',
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
  async function seed(slug: string, flags: Record<string, boolean>) {
    const c = load(slug),
      v = await db.contentVersion.upsert({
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
    await db.playthrough.create({
      data: {
        userId: actor.id,
        contentVersionId: v.id,
        language: 'en',
        state: { sceneId: 'end', flags, visited: ['phone', 'end'], choices: [], journal: [] },
      },
    });
  }
  return {
    db,
    actor,
    seed,
    async close() {
      await db.user.delete({ where: { id: actor.id } });
      await db.$disconnect();
    },
  };
}
test('plays every remaining chapter and both investigation routes', async ({
  page,
  context,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'desktop-1440', 'Полное прохождение выполняется на компьютере.');
  test.setTimeout(2700000);
  const actor = await setup(context, baseURL!);
  const errors: string[] = [],
    external = new Set<string>();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname;
    if (host && !['localhost', '127.0.0.1', 'me.kis.v2.scr.kaspersky-labs.com'].includes(host))
      external.add(host);
  });
  const shot = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: info.outputPath(name + '.png'),
      animations: 'disabled',
      fullPage: true,
    });
  };
  try {
    for (const row of rows.filter((r: { number: number }) => r.number <= 15)) {
      const c = load(row.slug);
      await actor.seed(row.slug, { [decisionFlag(c)]: true });
    }
    for (const row of rows.filter((r: { number: number }) => r.number >= 16)) {
      await playChapter(page, row.slug, {
        ending: 'h',
        shot: [16, 29, 45, 73, 85, 86].includes(row.number) ? shot : undefined,
        mistake: row.number === 16,
      });
      await page.getByRole('link', { name: 'Теория урока', exact: true }).click();
      await page.getByRole('tab', { name: /Лексика/ }).click();
      await expect(page.locator('.theory-entry')).toHaveCount(
        load(row.slug).lesson.notes.filter((n) => n.kind === 'word').length,
      );
      console.log('Пройден', row.slug);
    }
    await page.goto('/courses/en/a2');
    await expect(page.locator('.course-lessons>li')).toHaveCount(86);
    await expect(page.locator('.course-route')).toHaveCount(28);
    await expect(
      page.getByRole('button', { name: 'Пройти ещё раз', exact: true, includeHidden: true }),
    ).toHaveCount(100);
    await shot('complete-course');
    await page.goto('/play/en-a2-v3-086');
    const openedReview = page.waitForResponse((r) => r.url().endsWith('/review'));
    await page.getByRole('button', { name: 'Повторить ошибки из журнала' }).click();
    let review = (await (await openedReview).json()).play;
    await expect(page.locator('.lr-card')).toContainText('Журнал');
    for (let i = 0; i < 2 && review.state.sceneId !== 'end'; i++) {
      const scene = lessonScene(reviewContent(review.state.flags), review.state.sceneId)!;
      const result = page.waitForResponse((r) => r.url().endsWith('/actions'));
      await page
        .locator('.lr-options')
        .getByText(scene.choices.find((c) => c.id === scene.exercise!.correct)!.label, {
          exact: true,
        })
        .click();
      review = (await (await result).json()).play;
    }
    await expect(page.getByRole('heading', { name: 'Журнал сверен' })).toBeVisible();
    await expect(page.locator('.lr-phone')).toHaveCount(0);
    await shot('post-season-review');
    expect(errors).toEqual([]);
    expect([...external]).toEqual([]);
  } finally {
    await actor.close();
  }
});
test('plays all three ending sequences on a mobile screen', async ({
  page,
  context,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'mobile-375', 'Развязки проверяются на телефоне.');
  test.setTimeout(600000);
  const actor = await setup(context, baseURL!);
  const shot = async (name: string) => {
    await page.screenshot({
      path: info.outputPath(name + '.png'),
      animations: 'disabled',
      fullPage: true,
    });
  };
  try {
    await actor.seed('en-a2-v3-019', { 'e21.a': true });
    await actor.seed('en-a2-v3-022', { 'e24.a': true });
    for (const ending of ['h', 'f', 'p']) {
      for (const slug of ['en-a2-v3-085', finale]) {
        const play = await playChapter(page, slug, { ending, shot });
        expect(play.state.flags['ending.h'] ?? false).toBe(ending === 'h');
        expect(play.state.flags['ending.f'] ?? false).toBe(ending === 'f');
        if (slug === finale) expect(play.state.visited).toContain('u87-ending-' + ending + '-0');
      }
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Сезон завершён' })).toBeVisible();
    }
  } finally {
    await actor.close();
  }
});
test('keeps the complete prompt for perform in both lesson 32 routes and the final review bank', async ({
  page,
  context,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'desktop-1440');
  test.setTimeout(180000);
  const actor = await setup(context, baseURL!);
  try {
    await playChapter(page, 'en-a2-v3-032', { mistake: 'v25.04' });
    await playChapter(page, 'en-a2-v3-032b');
    await actor.seed(finale, { 'ending.h': false, 'ending.f': false });
    await page.goto('/play/en-a2-v3-086');
    await page.getByRole('button', { name: 'Повторить ошибки из журнала' }).click();
    await expect(page.locator('.lr-speech')).toContainText(
      reviews.D.find((t: { skill: string }) => t.skill === 'v25.04').prompt.replace('____', '…'),
    );
    await expect(page.locator('.lr-speech')).not.toContainText('…ance');
    await page.locator('.lr-options').getByText('perform', { exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Журнал сверен' })).toBeVisible();
  } finally {
    await actor.close();
  }
});

test('opens all completed results and reconstructs two old errors after the finale', async ({
  page,
  context,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'desktop-1440');
  test.setTimeout(180000);
  const actor = await setup(context, baseURL!);
  try {
    for (const row of rows) {
      const c = load(row.slug);
      await actor.seed(row.slug, {
        [decisionFlag(c)]: true,
        'story.route-f': row.slug.endsWith('b'),
        'owen.alive': true,
        'ending.h': true,
        'ending.f': false,
      });
    }
    await actor.db.skillState.createMany({
      data: ['v25.04', 'v39.13'].map((skillId) => ({
        userId: actor.actor.id,
        language: 'en',
        skillId,
        attempts: 1,
        successes: 0,
        reviewDueAt: new Date(Date.now() - 1000),
      })),
    });
    await page.goto('/courses/en/a2');
    await expect(page.locator('.course-counts')).toContainText('Пройдено 86');
    await expect(
      page.getByRole('button', { name: 'Пройти ещё раз', exact: true, includeHidden: true }),
    ).toHaveCount(100);
    await page.screenshot({
      path: info.outputPath('complete-course.png'),
      animations: 'disabled',
      fullPage: true,
    });
    await page.locator('.course-section').nth(2).locator('summary').click();
    await expect(page.locator('.course-route').first()).toBeVisible();
    await page.locator('.course-section').nth(2).scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('two-routes.png'), animations: 'disabled' });
    await page.goto('/play/en-a2-v3-086');
    const response = page.waitForResponse((r) => r.url().endsWith('/review'));
    await page.getByRole('button', { name: 'Повторить ошибки из журнала' }).click();
    let review = (await (await response).json()).play;
    const c = reviewContent(review.state.flags);
    expect([review.state.sceneId, ...review.state.reviewQueue].sort()).toEqual([
      'review.v25.04',
      'review.v39.13',
    ]);
    for (let i = 0; i < 2; i++) {
      const scene = lessonScene(c, review.state.sceneId)!;
      const option = scene.choices.find((c) => c.id === scene.exercise!.correct)!;
      await expect(page.locator('.lr-speech')).not.toContainText('…ance');
      await expect(page.locator('.lr-speech')).not.toContainText('…ature');
      review = await act(
        page,
        page.locator('.lr-options').getByText(option.label, { exact: true }),
      );
    }
    await expect(page.getByRole('heading', { name: 'Журнал сверен' })).toBeVisible();
    await expect(page.locator('.lr-phone')).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath('post-season-review.png'),
      animations: 'disabled',
      fullPage: true,
    });
  } finally {
    await actor.close();
  }
});
