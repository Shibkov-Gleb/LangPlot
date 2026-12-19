import { registrationConsents } from '../registration-consents';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { randomUUID } from 'node:crypto';
import { load } from './english-a2';
import { lessonScene } from '../../packages/shared/src/lesson-engine';
const source = load('en-a2-v3-001');

test('ошибка показывает оба ответа, переживает обновление и не даёт вторую попытку', async ({
  page,
  context,
}, info) => {
  test.setTimeout(120000);
  process.loadEnvFile('.env');
  const db = new PrismaClient();
  const email = randomUUID() + '@playwright.invalid';
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const signup = await context.request.post('/api/session/register', {
      data: { ...registrationConsents, name: 'Практика QA', email, password: 'Ab12!x' },
    });
    expect(signup.ok()).toBe(true);
    await page.request.post('/api/billing/welcome', { data: {} });
    const userId = (await signup.json()).user.id;
    const response = await context.request.post('/api/lessons/last-row/plays', { data: {} });
    expect(response.ok()).toBe(true);
    const initial = (await response.json()).play;
    for (const id of [
      'practice-1-grammar-g04-q24d963ac-recall',
      'practice-1-main-last-recall',
      'review.v15.01',
    ]) {
      const scene = lessonScene(source, id)!;
      const wrong = scene.choices.find((c) => c.id !== scene.exercise!.correct)!;
      await db.playthrough.update({
        where: { id: initial.id },
        data: {
          revision: { increment: 1 },
          state: {
            ...initial.state,
            sceneId: id,
            visited: [source.entrySceneId, id],
            reviewQueue: [],
          },
        },
      });
      const attemptsBefore = await db.learningAttempt.count({ where: { userId } });
      await page.goto('/play/last-row');
      const answers = page.locator('.lr-options > button');
      await answers.getByText(wrong.label, { exact: true }).click();
      await expect(page.locator('.lr-feedback')).toContainText(
        scene.exercise!.review ? 'Неверный ответ' : 'Разберём ответ',
      );
      await expect(page.locator('.lr-feedback')).not.toContainText(
        /try again|попробуйте ещ[её] раз/i,
      );
      const incorrect = answers.filter({ hasText: 'Неверно' });
      const correct = answers.filter({ hasText: 'Верный ответ' });
      await expect(incorrect).toContainText(wrong.label);
      await expect(correct).toContainText(
        scene.choices.find((c) => c.id === scene.exercise!.correct)!.label,
      );
      await expect(incorrect).toHaveCSS('background-color', 'rgb(67, 39, 43)');
      await expect(correct).toHaveCSS('background-color', 'rgb(24, 59, 48)');
      for (const answer of await answers.all()) await expect(answer).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Продолжить', exact: true })).toBeFocused();
      await page.keyboard.press('2');
      expect(await db.learningAttempt.count({ where: { userId } })).toBe(attemptsBefore + 1);
      await page.reload();
      await expect(incorrect).toBeVisible();
      await expect(correct).toBeVisible();
      await page.screenshot({ path: info.outputPath(id + '-feedback.png'), fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.getByRole('button', { name: 'Продолжить', exact: true }).press('Enter');
      await expect(page.locator('.lr-feedback')).toHaveCount(0);
      await expect(page.locator('.lr-options .is-incorrect,.lr-options .is-correct')).toHaveCount(
        0,
      );
      expect(await db.learningAttempt.count({ where: { userId } })).toBe(attemptsBefore + 1);
      const continued = (await (await context.request.get('/api/plays/' + initial.id)).json()).play;
      expect(continued.state.exerciseResult).toBeUndefined();
      if (id === 'practice-1-main-last-recall') {
        await expect(answers).toHaveCount(3);
        for (const answer of await answers.all()) await expect(answer).toBeEnabled();
      }
    }
    expect(errors).toEqual([]);
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
