import { test, expect } from '@playwright/test';
import { PlayablePackage } from '../../packages/shared/src/content';
import { act, readPlay } from '../e2e/english-a2';
import { editions, chaptersFor, read, withActor } from './support';

test.use({ viewport: { width: 375, height: 812 } });
test.setTimeout(120000);

type Template = { skill: string; answer: string };

// A focused mobile regression independent of the full learner walkthrough. Use a
// staff fixture only here to open the finale directly, with two older mistakes.
for (const edition of editions) {
  const { prefix, language, level } = edition;
  const chapters = chaptersFor(prefix);
  const finale = chapters.at(-1)!;
  const routes = chapters.some((c) => c.routes?.length) ? (['D', 'F'] as const) : (['D'] as const);
  for (const route of routes) {
    test(prefix + ' mobile final review ' + route, async ({ page, context, baseURL }) => {
      const content = PlayablePackage.parse(read('lessons/' + finale.slug));
      const bank = read('courses/' + prefix + '-review') as Record<'D' | 'F', Template[]>;
      const other = new Set(bank[route === 'D' ? 'F' : 'D'].map((r) => r.skill));
      const templates = bank[route];
      const selected = [
        templates[0]!,
        templates.find((t) => t.skill !== templates[0]!.skill && !other.has(t.skill)) ??
          templates.at(-1)!,
      ];
      expect(selected[0]!.skill).not.toBe(selected[1]!.skill);
      await withActor(context, baseURL, edition, 'ADMIN', async (db, userId) => {
        const { id: packageId, version, status } = content.manifest;
        // Route D and F may be the first users of the same version in a fresh database.
        await db.contentVersion.createMany({
          data: {
            packageId,
            version,
            language,
            level,
            status,
            data: JSON.parse(JSON.stringify(content)),
          },
          skipDuplicates: true,
        });
        const saved = await db.contentVersion.findUniqueOrThrow({
          where: { packageId_version: { packageId, version } },
          select: { id: true },
        });
        const last = content.scenes.find((s) => s.terminal)!.id;
        await db.playthrough.create({
          data: {
            userId,
            language,
            contentVersionId: saved.id,
            state: {
              sceneId: last,
              flags: { 'story.route-f': route === 'F' },
              visited: [content.lesson.phone, last],
              choices: [],
              journal: [],
            },
          },
        });
        await db.skillState.createMany({
          data: selected.map(({ skill }, i) => ({
            userId,
            language,
            skillId: skill,
            attempts: 1,
            successes: 0,
            reviewDueAt: new Date(Date.now() - (2 - i) * 60000),
          })),
        });
        await page.goto('/play/' + finale.slug);
        const [started] = await Promise.all([
          page.waitForResponse((r) => r.url().endsWith('/review'), { timeout: 30000 }),
          page.getByRole('button', { name: 'Повторить ошибки из журнала' }).click(),
        ]);
        let play = await readPlay(started);
        for (const template of selected) {
          expect(play.state.sceneId).toBe('review.' + template.skill);
          expect(play.view?.postReview).toBe(true);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          ).toBe(true);
          play = await act(
            page,
            page.locator('.lr-options').getByText(template.answer, { exact: true }),
          );
          if (play.state.exerciseResult) {
            expect(play.state.exerciseResult.selectedChoiceId).toBe(
              play.state.exerciseResult.correctChoiceId,
            );
            play = await act(page, page.getByRole('button', { name: 'Продолжить', exact: true }));
          }
        }
        expect(play.state.sceneId).toBe(last);
        await expect(page.getByRole('heading', { name: 'Журнал сверен' })).toBeVisible();
        await expect(page.locator('.lr-phone')).toHaveCount(0);
        expect(
          await db.skillState.count({
            where: { userId, language, attempts: 2, successes: 1, reviewStage: 1 },
          }),
        ).toBe(2);
      });
    });
  }
}
