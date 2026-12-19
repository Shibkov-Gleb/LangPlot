import { expect, test } from '@playwright/test';
import { catalogLevels, Language, languageNames } from '../../packages/shared/src/index';

test('главная показывает опубликованные уровни и сохраняет выбранный язык при входе', async ({
  page,
}) => {
  const profile = {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Ученик',
    email: 'learner@example.test',
    role: 'USER',
    subscribed: false,
    nativeLanguage: 'ru',
    language: 'en',
    level: 'A2',
    sound: true,
    subtitles: true,
    reducedMotion: true,
  };
  let signedIn = false;
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/catalog') {
      await route.fulfill({
        json: {
          worlds: Language.options.map((language) => ({
            language,
            name: languageNames[language],
            levels: catalogLevels.map((level) => ({
              level,
              status: language === 'de' && level === 'B1' ? 'preparing' : 'available',
              course: { title: languageNames[language] + ' ' + level, lessonCount: 1 },
            })),
          })),
        },
      });
    } else if (path === '/api/session/login') {
      signedIn = true;
      await route.fulfill({ json: { user: profile } });
    } else if (path === '/api/session') {
      await route.fulfill({ json: { user: signedIn ? profile : null, localMode: false } });
    } else if (path === '/api/my-courses') {
      await route.fulfill({ json: { courses: [] } });
    } else {
      await route.fulfill({ json: { ok: true } });
    }
  });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const worlds = page.locator('#worlds');
  await expect(worlds.locator('.world-card')).toHaveCount(3);
  const spanish = worlds.getByRole('link', { name: /Испанский/ });
  await expect(spanish.locator('.tag')).toHaveText('A1 · A2 · B1');
  await expect(worlds.getByRole('link', { name: /Немецкий/ }).locator('.tag')).toHaveText(
    'A1 · A2',
  );
  await expect(page.getByText('будет на другом языке?', { exact: false })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await spanish.click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole('button', { name: 'Уже есть аккаунт? Войти' }).click();
  await page.getByLabel('Электронная почта').fill(profile.email);
  await page.getByLabel('Пароль', { exact: true }).fill('BrowserTest');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/courses\?language=es$/);
  await expect(page.getByRole('button', { name: 'ES Испанский' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
