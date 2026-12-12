import { test, expect } from '@playwright/test';

const nav = (page, to) => page.locator(`button[data-action="navigate"][data-page="${to}"]:visible`).first();
const activePlayer = (page) => page.locator('dialog.watch-player[open]');

test('home gallery, navigation, detail and saved library work after reload', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#hero-title')).toHaveText('Tears of Steel');
  await expect.poll(() => page.locator('.hero__art').evaluate((image) => image.naturalWidth)).toBeGreaterThan(600);
  const screenshot = testInfo.outputPath('home.png');
  await page.screenshot({ path: screenshot });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('[data-action="feature"][data-index="1"]').click();
  await expect(page.locator('#hero-title')).not.toHaveText('Tears of Steel');
  await nav(page, 'anime').click();
  await expect(page.locator('#main-content h1')).toHaveText('Anime');
  await page.locator('[data-action="detail"][data-id="kobutori"]').first().click();
  const detail = page.locator('#title-detail');
  await expect(detail).toBeVisible();
  await detail.locator('[data-action="save"]').click();
  await expect(detail.locator('[data-action="save"]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(detail).toHaveCount(0);
  await nav(page, 'library').click();
  await expect(page.locator('[data-action="detail"][data-id="kobutori"]')).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-action="detail"][data-id="kobutori"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('search filters both languages and keeps RTL preference after reload', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'search').click();
  const field = page.locator('#search-input');
  await field.fill('sci-fi');
  await expect(page.locator('#search-results [data-id="tears-of-steel"]')).toBeVisible();
  await field.fill('definitely not a title');
  await expect(page.getByText('No matches found')).toBeVisible();
  await nav(page, 'profile').click();
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await nav(page, 'search').click();
  await field.fill('دموع');
  await expect(page.locator('#search-results [data-id="tears-of-steel"]')).toBeVisible();
});

test('archival anime plays, seeks and resumes from the library', async ({ page }) => {
  await page.goto('/#anime/title/kobutori');
  await page.locator('#title-detail [data-action="play"]').first().click();
  const player = activePlayer(page);
  const video = player.locator('video');
  await expect.poll(() => video.evaluate((element) => element.readyState), { timeout: 18_000 }).toBeGreaterThan(0);
  await expect.poll(() => video.evaluate((element) => element.currentTime), { timeout: 8_000 }).toBeGreaterThan(0.15);
  await video.evaluate((element) => { element.currentTime = 31; });
  await expect.poll(() => video.evaluate((element) => element.seeking)).toBe(false);
  await player.getByRole('button', { name: 'Close player' }).click();
  await page.locator('#title-detail [data-action="close-detail"]').click();
  await nav(page, 'library').click();
  const resume = page.locator('.resume-card [data-action="play"][data-id="kobutori"]');
  await expect(resume).toBeVisible();
  await page.reload();
  await resume.click();
  await expect.poll(() => video.evaluate((element) => element.currentTime), { timeout: 18_000 }).toBeGreaterThan(30);
});

test('selects Arabic WebVTT and opens the next real episode', async ({ page }) => {
  await page.goto('/#home/title/tears-of-steel');
  await page.locator('#title-detail [data-action="play"]').first().click();
  const player = activePlayer(page);
  const subtitles = player.getByRole('combobox', { name: 'Subtitles' });
  await subtitles.selectOption({ label: 'العربية' });
  const track = player.locator('track[srclang="ar"]');
  await expect.poll(() => track.evaluate((element) => element.track.cues?.length || 0), { timeout: 12_000 }).toBeGreaterThan(10);
  await expect.poll(() => track.evaluate((element) => element.track.mode)).toBe('showing');
  await subtitles.selectOption({ label: 'Off' });
  await expect.poll(() => track.evaluate((element) => element.track.mode)).toBe('disabled');
  await player.getByRole('button', { name: 'Close player' }).click();
  await page.goto('/#series/title/caminandes');
  const episodes = page.locator('#title-detail .episode-button');
  await expect(episodes).toHaveCount(3);
  await episodes.first().click();
  const first = await player.locator('video').getAttribute('src');
  await player.getByRole('button', { name: 'Next episode' }).click();
  await expect.poll(() => player.locator('video').getAttribute('src')).not.toEqual(first);
});

test('movie and anime tabs show the complete expanded catalog', async ({ page }) => {
  const response = await page.request.get('/api/catalog');
  const catalog = await response.json();
  await page.goto('/');
  for (const [tab, category, minimum] of [['movies', 'movie', 14], ['anime', 'anime', 6]]) {
    const titles = catalog.titles.filter((title) => title.category === category);
    expect(titles.length).toBeGreaterThanOrEqual(minimum);
    await nav(page, tab).click();
    await expect(page.locator('#main-content .poster-card')).toHaveCount(titles.length);
    const lastTitle = titles.at(-1);
    await page.locator(`#main-content [data-id="${lastTitle.id}"]`).click();
    await expect(page.locator('#detail-title')).toHaveText(lastTitle.title);
    await page.locator('#title-detail [data-action="close-detail"]').click();
    await expect(page.locator('#title-detail')).toHaveCount(0);
  }
});
