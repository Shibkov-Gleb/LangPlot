import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import { load, rows, playChapter } from './english-a2';
test.use({ actionTimeout: 15000 });
test('plays chapters 2–15 with their own contacts, theory and saved decisions', async ({
  page,
  context,
  baseURL,
}, info) => {
  test.setTimeout(900000);
  process.loadEnvFile(path.resolve('.env'));
  const db = new PrismaClient(),
    token = randomBytes(32).toString('hex');
  const actor = await db.user.create({
    data: {
      email: randomBytes(12).toString('hex') + '@playwright.invalid',
      passwordHash: 'fixture',
      name: 'Первый акт',
      language: 'en',
      level: 'A2',
      sound: false,
      reducedMotion: true,
    },
  });
  const external = new Set<string>(),
    errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname;
    if (host && !['localhost', '127.0.0.1', 'me.kis.v2.scr.kaspersky-labs.com'].includes(host))
      external.add(host);
  });
  try {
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
    const original = load('en-a2-v3-001');
    const v = await db.contentVersion.upsert({
      where: {
        packageId_version: { packageId: original.manifest.id, version: original.manifest.version },
      },
      update: {},
      create: {
        packageId: original.manifest.id,
        version: original.manifest.version,
        language: 'en',
        level: 'A2',
        data: JSON.parse(JSON.stringify(original)),
      },
    });
    await db.playthrough.create({
      data: {
        userId: actor.id,
        contentVersionId: v.id,
        language: 'en',
        state: {
          sceneId: 'end',
          flags: { kept: true },
          visited: ['end'],
          choices: [],
          journal: [],
        },
      },
    });
    for (const row of rows.filter((r) => r.number >= 2 && r.number <= 15)) {
      const content = load(row.slug);
      const play = await playChapter(page, row.slug, {
        alternate: row.number % 2 !== 0,
        mistake: row.number === 2 ? 'g22-qc042a783' : false,
        reloadChoices: true,
        shot: [2, 5, 15].includes(row.number)
          ? async (name) => {
              await page.screenshot({
                path: info.outputPath(name + '.png'),
                animations: 'disabled',
              });
            }
          : undefined,
      });
      if (row.number === 4) expect(play.state.visited).toContain('u5-ticket-kept-1');
      await page.getByRole('link', { name: 'Теория урока', exact: true }).click();
      await expect(page.locator('.grammar-article')).toHaveCount(
        new Set(content.lesson.notes.filter((n) => n.kind === 'grammar').map((n) => n.title)).size,
      );
      await page.getByRole('tab', { name: /Лексика/ }).click();
      await expect(page.locator('.theory-entry')).toHaveCount(
        content.lesson.notes.filter((n) => n.kind === 'word').length,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    }
    await page.goto('/dashboard/materials');
    await expect(page.locator('.learner-material-list>li')).toHaveCount(15);
    await page.goto('/courses/en/a2');
    await expect(
      page.getByRole('button', { name: 'Пройти ещё раз', exact: true, includeHidden: true }),
    ).toHaveCount(15);
    await expect(page.locator('.planned-lesson')).toHaveCount(0);
    expect([...external]).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await db.user.delete({ where: { id: actor.id } });
    await db.$disconnect();
  }
});
