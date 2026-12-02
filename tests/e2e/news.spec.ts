import { gameHud } from './layout';
import { advanceOneRound } from './season-progression';
import { expect, test, type Page } from '@playwright/test';
import { advanceRound, clubNews } from '../../packages/engine/src/index';
import { tierFortune } from '../../packages/engine/src/club-value';
import { generateHistory } from '../../packages/engine/src/history';
import { clubListings } from '../../packages/engine/src/listing';
import { takeOver } from '../../packages/engine/src/takeover';
import {
  canAfford,
  defaultFilter,
  filterListings,
} from '../../apps/web/src/entities/league/lib/startChoices';
import { ALL_DELEGATED, configureResponsibilities } from './events';
import { enterManual } from './responsibility-fixtures';
import { horizontalOverflow, settle } from './layout';
import { DEFAULT_START, startCareer } from './start';

/**
 * The career the start flow makes on `seed` with its defaults (→WEB-15): the first row the list
 * opens on that the fortune pays for, taken over.
 */
function takeoverCareer(seed: string) {
  const { tier, decade } = DEFAULT_START;
  const world = generateHistory(seed, decade);
  const listings = clubListings(world, tier),
    fortune = tierFortune(world, tier);
  const row = filterListings(listings, defaultFilter(listings, fortune), fortune).find((listing) =>
    canAfford(listing, fortune),
  )!;
  return takeOver(world, row.clubId, { tier, traits: [] });
}
/** A seed whose first round brings a celebrated achievement (the club's first win). */
const seed = (() => {
  for (let i = 0; i < 60; i++) {
    const w = takeoverCareer(`news-celebrate-${i}`);
    // As the test plays it (`found`): manual mode entered, which gives the owner back a new game's
    // own choices, then every responsibility handed to the staff (→WEB-45/120).
    enterManual(w, ALL_DELEGATED, { matchEve: false, windowOpen: false });
    advanceRound(w, undefined, false);
    if (clubNews(w).some((item) => item.celebrate)) return `news-celebrate-${i}`;
  }
  throw new Error('No seed in range wins its first round');
})();

/** Takes the seed's club over at 360 px; returns its name. */
async function found(page: Page) {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const name = await startCareer(page, { seed });
  // Nothing but the test's own steps may stop the clock or open a card: the staff decide
  // everything, as the seed's round was played. The rounds are played in manual mode, whose entry
  // would give the owner back a new game's own choices (→WEB-120), so it is entered with every
  // responsibility kept with the staff.
  await configureResponsibilities(page, {
    responsibilities: ALL_DELEGATED,
    mode: 'manual',
    observations: { matchEve: false, windowOpen: false },
  });
  return name;
}
async function playRound(page: Page) {
  await advanceOneRound(page);
  await expect(page.getByTestId('game-round')).toHaveText('1');
}
const newsButton = (page: Page) => page.getByTestId('communications-button');

test('keeps the crest, today and compact cash readable in a 360 px HUD', async ({ page }) => {
  const name = await found(page);
  // Phones show the crest alone; the name stays for assistive technology.
  await expect(gameHud(page).locator('[data-ui="hud-club"] > svg')).toBeVisible();
  await expect(gameHud(page).getByText(name, { exact: true })).toHaveCSS('position', 'absolute');
  await expect(gameHud(page).getByTestId('game-date')).toBeVisible();
  // The money notation on every viewport (→WEB-67): the club's cash over the owner's business
  // funds (→WEB-114); label and title keep the exact amounts.
  expect(await page.getByTestId('hud-cash').innerText()).toMatch(/^£[\d,]+\n£[\d.,]+[KM]?$/);
  await expect(page.getByTestId('hud-cash')).toHaveAttribute('aria-label', /\d+s \d+d/);
  await expect(page.getByTestId('hud-cash')).toHaveAttribute('title', /\d+s \d+d/);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  // The desktop HUD reads the same way: no second, fully written amount beside it.
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await page.getByTestId('hud-cash').innerText()).toMatch(
    /^구단 자금\s*£[\d,]+\s*£[\d.,]+[KM]?$/,
  );
});

test('celebrates in one lower line, with headlines collected in the clock news button', async ({
  page,
}) => {
  // A first round can queue several celebrations, each shown for a few seconds.
  test.setTimeout(60000);
  await found(page);
  // Stay at the earned result instead of spending the banner's lifetime restoring settings.
  await configureResponsibilities(page, { mode: 'manual' });
  await expect(newsButton(page)).toHaveAttribute('aria-label', /^알림·뉴스/);
  await playRound(page);
  const banner = page.getByTestId('celebration');
  await expect(banner).toContainText('축하합니다');
  // The banner stays clear of the HUD and the clock row.
  const status = banner.getByRole('status');
  // Measure after the entry animation (the first one listed) has settled.
  await status.evaluate((el) => el.getAnimations()[0]?.finished);
  const clock = (await page.getByRole('region', { name: '시즌 진행' }).boundingBox())!;
  const card = (await status.boundingBox())!;
  const button = (await newsButton(page).boundingBox())!;
  expect(card.y + card.height).toBeLessThanOrEqual(clock.y);
  // A phone keeps the view readable: one 44 px line above transport and navigation.
  expect(card.height).toBeLessThanOrEqual(44);
  expect(card.y).toBeGreaterThanOrEqual(button.y + button.height);
  const navigation = (await page
    .getByRole('navigation', { name: '모바일 게임 메뉴' })
    .boundingBox())!;
  expect(card.y + card.height).toBeLessThanOrEqual(navigation.y);
  // Every queued celebration (a first win, a hat-trick…) clears on its own.
  await expect(banner).toHaveCount(0, { timeout: 25000 });
  await expect(newsButton(page)).toHaveAttribute('aria-label', /새 소식 \d+개/);
  await newsButton(page).click();
  const sheet = page.getByRole('dialog', { name: '알림·뉴스', exact: true });
  await sheet.getByRole('tab', { name: /^뉴스/ }).click();
  await expect(sheet).toContainText('인수 후 첫 공식전 승리');
  await sheet.getByRole('button', { name: '창 닫기', exact: true }).click();
  await expect(newsButton(page)).toHaveAttribute('aria-label', /^알림·뉴스/);
});

test('"뉴스 표시 안 함" files achievements behind the news button without a banner', async ({
  page,
}) => {
  await found(page);
  await page.getByRole('button', { name: /^알림·뉴스/ }).click();
  const inbox = page.getByRole('dialog', { name: '알림·뉴스', exact: true });
  await inbox.getByLabel(/뉴스 표시 안 함/).check();
  await inbox.getByRole('button', { name: '닫기', exact: true }).click();
  await playRound(page);
  await expect(newsButton(page)).toHaveAttribute('aria-label', /새 소식 \d+개/);
  await expect(page.getByTestId('celebration')).toHaveCount(0);
  // The choice is per browser and shared with the news tab.
  await expect(page.getByTestId('save-status')).toContainText('저장 완료');
  await page.reload();
  await newsButton(page).click();
  await page
    .getByRole('dialog', { name: '알림·뉴스', exact: true })
    .getByRole('tab', { name: /^뉴스/ })
    .click();
  await expect(
    page.getByRole('dialog', { name: '알림·뉴스', exact: true }).getByLabel(/뉴스 표시 안 함/),
  ).toBeChecked();
});

for (const width of [390, 1280]) {
  test(`shares one notification/news dialog with independent read counts and keyboard tabs at ${width}px`, async ({
    page,
  }) => {
    await found(page);
    await page.setViewportSize({ width, height: 844 });
    await playRound(page);
    const trigger = newsButton(page);
    await expect(trigger).toHaveCount(1);
    await expect(page.locator('header').getByTestId('communications-button')).toBeVisible();
    await settle(page);
    const triggerBox = (await trigger.boundingBox())!;
    const clockBox = (await page
      .getByRole('region', { name: '시즌 진행', exact: true })
      .boundingBox())!;
    expect(triggerBox.y + triggerBox.height).toBeLessThanOrEqual(clockBox.y);
    // Firefox reads the 44 px trigger at a fractional position as 43.999999 px (CI 41917704988).
    expect(triggerBox.width).toBeGreaterThanOrEqual(44 - 1 / 64);
    expect(triggerBox.height).toBeGreaterThanOrEqual(44 - 1 / 64);
    await expect(trigger).toBeInViewport();
    await expect(page.getByRole('button', { name: /^알림·결정/ })).toHaveCount(0);
    const address = page.url();
    await trigger.click();
    const sheet = page.getByRole('dialog', { name: '알림·뉴스', exact: true });
    const notifications = sheet.getByRole('tab', { name: /^알림·결정/ });
    const news = sheet.getByRole('tab', { name: /^뉴스/ });
    await expect(notifications).toHaveAttribute('aria-selected', 'true');
    const fresh = await news.textContent();
    expect(fresh).toMatch(/뉴스\d+/);
    const unread = await notifications.textContent();
    expect(unread).toMatch(/알림·결정\d+/);
    await sheet.getByRole('button', { name: '닫기', exact: true }).click();
    await trigger.click();
    await expect(news).toHaveText(fresh!);
    await notifications.focus();
    await notifications.press('ArrowRight');
    await expect(news).toBeFocused();
    await expect(news).toHaveAttribute('aria-selected', 'true');
    await expect(sheet.getByTestId('news-item').first()).toBeVisible();
    await expect(sheet.getByRole('button', { name: '모두 읽음' })).toHaveCount(0);
    await sheet.getByRole('button', { name: '기록', exact: true }).click();
    for (const item of await sheet.getByTestId('news-item').all())
      await expect(item).toContainText('기록');
    await news.focus();
    await news.press('Home');
    await expect(notifications).toBeFocused();
    await expect(notifications).toHaveText(unread!);
    await expect(news).toHaveText('뉴스');
    await sheet.getByRole('button', { name: '모두 읽음', exact: true }).click();
    await expect(notifications).toHaveText('알림·결정');
    await sheet.getByRole('button', { name: '닫기', exact: true }).click();
    await expect(trigger).toHaveAccessibleName('알림·뉴스');
    await expect(trigger).toBeFocused();
    await expect(page).toHaveURL(address);
    await page.getByRole('button', { name: '설정', exact: true }).click();
    await page
      .getByRole('dialog', { name: '설정' })
      .getByRole('button', { name: '알림·뉴스', exact: true })
      .click();
    await expect(sheet).toHaveCount(1);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await sheet.getByRole('tab', { name: /^뉴스/ }).click();
    await settle(page);
    await page.screenshot({ path: test.info().outputPath(`news-dialog-${width}.png`) });
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}
