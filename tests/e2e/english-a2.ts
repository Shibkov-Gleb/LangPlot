import { expect, type Page, type Locator, type Response } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { PlayablePackage } from '../../packages/shared/src/content';
import { PlayResponse, type Play } from '../../packages/shared/src/contracts';
import { lessonScene, lessonContact, phoneOpening } from '../../packages/shared/src/lesson-engine';

type Row = { number: number; slug: string; routes?: { slug: string }[] };
const catalog = JSON.parse(readFileSync('content/courses/en-a2-v3-catalog.json', 'utf8'));
export const rows = catalog.sections.flatMap((s: { lessons: Row[] }) =>
  s.lessons.flatMap((row) =>
    (row.routes ?? [row]).map((r) => ({ number: row.number, slug: r.slug })),
  ),
) as Row[];
export function load(slug: string) {
  const c = PlayablePackage.parse(
    JSON.parse(readFileSync('content/lessons/' + slug + '.json', 'utf8')),
  );
  if (c.schemaVersion !== 7) throw Error('Unexpected English A2 schema for ' + slug);
  return c;
}
export async function readPlay(response: Response) {
  expect(response.status(), response.url()).toBe(200);
  return PlayResponse.parse(await response.json()).play;
}
export async function act(page: Page, button: Locator) {
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/actions') && r.request().method() === 'POST'),
    button.click({ timeout: 15000 }),
  ]);
  return readPlay(res);
}
function opening(content: PlayablePackage, play: Play) {
  const text = phoneOpening(content, play.state);
  if (!text) throw new Error('Missing opening for ' + content.manifest.id);
  return text;
}
export async function reply(page: Page, content: PlayablePackage, play: Play) {
  const finish = page.getByRole('button', { name: 'Завершить урок', exact: true });
  const contact = lessonContact(content, play.state)!;
  await expect(page.locator('.lr-phone header')).toContainText(contact.name);
  if (play.view?.phoneMode === 'history') {
    await expect(page.getByRole('heading', { name: 'Сохранённый разговор' })).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    return;
  }
  await expect(finish).toBeDisabled();
  const log = page.getByRole('log');
  await expect(log.locator('.incoming').first()).toContainText(opening(content, play));
  const help = page.locator('.lr-phone-examples');
  await expect(help).toBeVisible();
  if ((await help.getAttribute('open')) === null) await help.locator('summary').click();
  const example = help.locator('button').first();
  const text = await example.locator('span').innerText();
  await example.click();
  await expect(page.getByRole('textbox', { name: 'Сообщение — ' + contact.name })).toHaveValue(
    text,
  );
  await page.getByRole('button', { name: 'Отправить сообщение' }).click();
  await expect(log.locator('.outgoing')).toHaveCount(1);
  await expect(log.locator('.incoming').nth(1)).toBeVisible();
  await expect(finish).toBeEnabled();
}
export async function playChapter(
  page: Page,
  slug: string,
  options: {
    onScene?: (play: Play) => Promise<void>;
    reloadChat?: boolean;
    ending?: string;
    alternate?: boolean;
    shot?: (name: string) => Promise<void>;
    mistake?: boolean | string;
    reloadChoices?: boolean;
    initial?: Play;
    beforePhone?: () => Promise<void>;
    scriptedPhone?: () => Promise<void>;
  } = {},
) {
  const content = load(slug);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  let play = options.initial;
  if (!play) {
    const [opened] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/lessons/' + slug + '/plays')),
      page.goto('/play/' + slug),
    ]);
    play = await readPlay(opened);
    if (play.view?.layout === 'end') {
      const [replay] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/replay')),
        button('Пройти ещё раз').click({ timeout: 15000 }),
      ]);
      play = await readPlay(replay);
    }
    await expect(
      page.getByRole('heading', { name: content.manifest.title, exact: true }),
    ).toBeVisible();
  }
  let mistake = options.mistake;
  let translated = false;
  for (let step = 0; step < content.scenes.length * 2 + 10; step++) {
    const scene = lessonScene(content, play.state.sceneId);
    if (!scene) throw Error(slug + ' / ' + play.state.sceneId);
    if (scene.terminal) break;
    if (play.state.exerciseResult) {
      play = await act(page, button('Продолжить'));
      continue;
    }
    await options.onScene?.(play);
    if (scene.id === 'u5-ticket-kept-1')
      await expect(page.locator('.lr-speech')).toHaveText(
        'This is the ticket I kept. The flat sides match.',
      );
    if (slug === 'en-a2-v3-002' && !translated && scene.layout === 'line' && scene.marks.length) {
      const mark = scene.marks[0]!;
      const note = content.lesson.notes.find((n) => n.key === mark.note)!;
      await page
        .locator('.lr-speech')
        .getByRole('button', { name: mark.text, exact: true })
        .first()
        .click({ timeout: 10000 });
      await expect(page.getByRole('dialog', { name: 'Перевод слова' })).toContainText(note.meaning);
      await page.keyboard.press('Escape');
      translated = true;
    }
    if (scene.layout === 'phone') {
      await options.beforePhone?.();
      if (options.scriptedPhone) await options.scriptedPhone();
      else await reply(page, content, play);
      if (options.reloadChat) {
        const log = page.getByRole('log');
        const text = await log.locator('.outgoing span').first().innerText();
        await page.reload();
        await expect(log.locator('.incoming').first()).toContainText(opening(content, play));
        await expect(log.locator('.outgoing')).toContainText(text);
        await expect(log.locator('.incoming').nth(1)).toContainText(
          "Thanks, Lev. I'll check the station log.",
        );
      }
      if (options.shot) await options.shot('phone-' + slug + '-' + options.ending);
    }
    if (scene.exercise?.skill === 'v25.04') {
      await expect(page.locator('.lr-speech')).toHaveText(scene.text.replace('____', '…'));
      await expect(page.locator('.lr-speech')).not.toContainText('…ance');
    }
    const choices = play.view!.choices;
    const ending = scene.id.endsWith('ending-choice');
    let choice = choices[0]!;
    if (ending) {
      await options.shot?.('ending-options');
      const target = 'u85-ending-' + (options.ending ?? 'h');
      expect(choices.map((c) => c.id)).toContain(target);
      choice = choices.find((c) => c.id === target)!;
    } else if (scene.layout === 'choice' && options.alternate) choice = choices[1]!;
    else if (scene.exercise) {
      const wrong =
        mistake &&
        !scene.exercise.review &&
        (!('mode' in scene.exercise) || scene.exercise.mode !== 'supported') &&
        (mistake === true || mistake === scene.exercise.skill);
      choice = choices.find((c) =>
        wrong ? c.id !== scene.exercise!.correct : c.id === scene.exercise!.correct,
      )!;
      if (wrong) mistake = false;
    }
    const control =
      scene.layout === 'arrival'
        ? button('Войти в историю')
        : scene.layout === 'phone'
          ? button('Завершить урок')
          : ['choice', 'task'].includes(scene.layout)
            ? page.locator('.lr-options').getByText(choice.label, { exact: true })
            : button('Дальше');
    play = await act(page, control);
    if (scene.exercise && choice.id !== scene.exercise.correct) {
      expect(play.state.sceneId).toBe(scene.id);
      await expect(page.locator('.lr-feedback')).toContainText(scene.exercise.feedback);
    }
    if (scene.layout === 'arrival') await options.shot?.(slug);
    if (scene.layout === 'choice' && options.reloadChoices) {
      await page.reload();
      await expect(page.locator('.lr-speech')).toHaveText(play.view!.text);
    }
  }
  expect(play.state.sceneId, slug).toBe('end');
  expect(mistake).toBeFalsy();
  if (slug === 'en-a2-v3-002') expect(translated).toBe(true);
  await expect(
    page.getByRole('heading', { name: content.lesson.presentation.finishTitle }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  return play;
}
