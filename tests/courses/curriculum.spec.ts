import { test, expect, type Page } from '@playwright/test';
import { editions, chaptersFor, read, type Row, withActor } from './support';
import { PlayablePackage } from '../../packages/shared/src/content';
import { lessonScene } from '../../packages/shared/src/lesson-engine';
import { CourseResponse, TheoryResponse } from '../../packages/shared/src/courses';
import { readPlay, reply } from '../e2e/english-a2';

// A course has thousands of transitions. Dispatch the next click only once React
// has displayed the expected, enabled control. The player still submits every answer.
async function clickStep(page: Page, selector: string, index: number, label?: string) {
  const result = await page.waitForFunction(
    ({ selector, index, label }) => {
      const button = document.querySelectorAll<HTMLButtonElement>(selector)[index];
      if (!button || button.disabled || !button.getClientRects().length) return false;
      if (label !== undefined && button.querySelector('span')?.textContent !== label) return false;
      button.click();
      return true;
    },
    { selector, index, label },
    { timeout: 20000 },
  );
  await result.dispose();
}
async function intro(page: Page) {
  for (let i = 0; i < 20; i++) {
    const next = page.locator('.prologue-actions .primary');
    await expect(next).toBeEnabled();
    const last = (await next.innerText()).includes('К первому уроку');
    const [saved] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().endsWith('/prologue') && r.request().method() === 'PATCH',
      ),
      next.click(),
    ]);
    expect(saved.ok()).toBe(true);
    if (last) return;
  }
  throw Error('Prologue did not finish');
}
async function chapter(page: Page, row: Row, makeMistake: boolean) {
  const content = PlayablePackage.parse(read('lessons/' + row.slug));
  const [opened] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/api/lessons/' + row.slug + '/plays')),
    page.goto('/play/' + row.slug, { waitUntil: 'domcontentloaded' }),
  ]);
  let play = await readPlay(opened);
  expect(play.contentVersion).toBe(content.manifest.id + '@' + content.manifest.version);
  if (row.number === 1) await intro(page);
  // Some Spanish finales resolve a saved decision before the title screen.
  if (play.view?.layout !== 'arrival') {
    expect(['line', 'reading']).toContain(play.view?.layout);
    await expect(page.locator('.lr-speech')).toHaveText(play.view!.text);
  }
  let answered = 0,
    phone: 'live' | 'history' | undefined,
    wrong = false;
  for (let i = 0; i < content.scenes.length * 3 + 20; i++) {
    const scene = lessonScene(content, play.state.sceneId);
    if (!scene || !play.view) throw Error('Missing playable scene: ' + play.state.sceneId);
    if (scene.terminal) break;
    const view = play.view;
    const ack = !!play.state.exerciseResult;
    let selector = '.lr-forward .lr-next',
      index = 0,
      label: string | undefined;
    let expectedChoice = view.choices[0]?.id;
    let incorrect = false;
    if (ack) {
      selector = '.lr-answer-continue button';
      expectedChoice = 'continue-exercise';
    } else if (view.layout === 'arrival') {
      await expect(page.locator('.lr-intro h1')).toHaveText(content.manifest.title);
      selector = '.lr-intro-cta button';
    } else if (view.layout === 'phone') {
      await reply(page, content, play);
      selector = '.lr-messenger-stage footer .lr-primary';
      phone = view.phoneMode ?? 'live';
    } else if (view.layout === 'task' || view.layout === 'choice') {
      selector = '.lr-options > button';
      if (scene.exercise) {
        const exercise = scene.exercise;
        incorrect =
          makeMistake &&
          !wrong &&
          !exercise.review &&
          'mode' in exercise &&
          exercise.mode === 'recall';
        index = view.choices.findIndex((c) =>
          incorrect ? c.id !== exercise.correct : c.id === exercise.correct,
        );
        answered++;
      } else {
        const preferred = view.choices.findIndex((c) =>
          /-(read-report|choose-safe|return-checks)$/.test(c.id),
        );
        index = preferred >= 0 ? preferred : 0;
      }
      const option = view.choices[index];
      if (!option) throw Error('No answer for ' + scene.id);
      expectedChoice = option.id;
      label = option.label;
    }
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().endsWith('/plays/' + play.id + '/actions') && r.request().method() === 'POST',
      ),
      clickStep(page, selector, index, label),
    ]);
    const input = response.request().postDataJSON();
    if (input.choiceId !== expectedChoice || input.revision !== play.revision)
      throw Error('Unexpected input at ' + scene.id);
    const updated = await readPlay(response);
    if (updated.revision !== play.revision + 1) throw Error('Lost revision at ' + scene.id);
    play = updated;
    if (incorrect) {
      expect(play.state.exerciseResult?.correctChoiceId).toBe(scene.exercise!.correct);
      await expect(page.locator('.lr-feedback')).toBeVisible();
      wrong = true;
    }
  }
  expect(play.view?.layout).toBe('end');
  expect(phone).toBeDefined();
  expect(answered).toBeGreaterThan(0);
  if (makeMistake) expect(wrong).toBe(true);
  await expect(
    page.getByRole('heading', { name: play.view!.presentation!.finishTitle }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const [theoryResponse] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/lessons/' + row.slug + '/theory?')),
    page.getByRole('link', { name: 'Теория урока', exact: true }).click(),
  ]);
  expect(theoryResponse.ok()).toBe(true);
  const theory = TheoryResponse.parse(await theoryResponse.json());
  expect(theory.completed).toBe(true);
  expect(theory.slug).toBe(row.slug);
  await expect(page.locator('.theory-heading h1')).toHaveText(content.manifest.title);
  await expect(page.locator('.grammar-article')).toHaveCount(
    new Set(theory.notes.filter((n) => n.kind === 'grammar').map((n) => n.title)).size,
  );
  await page.getByRole('tab', { name: /Лексика/ }).click();
  await expect(page.locator('#vocabulary dt')).toHaveCount(
    content.lesson.notes.filter((n) => n.kind === 'word').length,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  console.log('FINISHED', row.slug, play.revision, answered, phone);
  return play;
}

for (const edition of editions) {
  test(edition.prefix + ' complete curriculum', async ({ page, context, baseURL }) => {
    const { prefix, language, level } = edition;
    const chapters = chaptersFor(prefix);
    page.setDefaultTimeout(45000);
    const rows: Row[] = chapters.flatMap((r) =>
      (r.routes ?? [r]).map((v) => ({ number: r.number, slug: v.slug, route: v.route })),
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400 && new URL(r.url()).origin === baseURL)
        errors.push(r.status() + ' ' + new URL(r.url()).pathname);
    });
    await withActor(context, baseURL, edition, 'USER', async () => {
      const coursePath = '/courses/' + language + '/' + level.toLowerCase();
      const getCourse = async () =>
        CourseResponse.parse(await (await context.request.get('/api' + coursePath)).json());
      const initial = await getCourse();
      expect(initial.edition).toBe(edition.id);
      expect(initial.lessons.flatMap((l) => (l.routeLessons ?? [l]).map((r) => r.slug))).toEqual(
        rows.map((r) => r.slug),
      );
      expect(initial.lessons[0]?.locked).toBe(false);
      expect(initial.lessons[1]?.locked).toBe(true);
      for (const row of rows) {
        await test
          .step(row.slug, async () => {
            const play = await chapter(page, row, row.number === 1);
            if (row.route) expect(!!play.state.flags['story.route-f']).toBe(row.route === 'F');
            expect(errors).toEqual([]);
          })
          .catch((error) => {
            console.error('Failed at', row.slug, errors, String(error).slice(0, 480));
            throw error;
          });
      }
      const completed = await getCourse();
      expect(
        completed.lessons.every(
          (l) => l.completed && (l.routeLessons ?? [l]).every((v) => v.completed),
        ),
      ).toBe(true);
      await page.goto(coursePath);
      await expect(page.locator('.course-counts')).toContainText('Пройдено ' + chapters.length);
      await expect(
        page.getByRole('button', { name: 'Пройти ещё раз', exact: true, includeHidden: true }),
      ).toHaveCount(rows.length);
      expect(errors).toEqual([]);
    });
  });
}
