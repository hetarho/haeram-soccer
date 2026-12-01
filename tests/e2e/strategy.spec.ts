import { expect, test } from '@playwright/test';
import { horizontalOverflow } from './layout';
import { openArea, openOfficePage } from './office';
import { openPersonnel } from './personnel-navigation';
import { importLegacyDirection } from './legacy-direction';
import { startCareer } from './start';

test('reads the legacy direction in force on the board and its investment areas', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  // A saved preset remains effective after new takeovers stop offering the choice.
  await importLegacyDirection(page, 'local-pride');
  // 1군 reads the direction its squad runs on. The owner reads a direction, never a "build"
  // (빌드업 is the football phase of play).
  await openPersonnel(page, 'players');
  const areas = page.getByTestId('direction-areas');
  await expect(areas).not.toContainText(/빌드(?!업)/);
  await expect(areas.getByRole('heading', { level: 3 })).toHaveText('구단 방향 · 유스 순혈주의');
  const board = (await openOfficePage(page)).getByTestId('strategy-board');
  await expect(board.getByRole('heading', { name: '구단 전략판' })).toBeVisible();
  await expect(board).toContainText('운영 카드 조합 · 유스 순혈주의');
  // The areas continue to read the preset's saved levels.
  const community = await openArea(page, '팬 · 마케팅');
  for (const [key, level] of [
    ['localInvest', '지역 상권 투자'],
    ['globalMarketing', '입소문'],
    ['tour', '안 함'],
  ])
    await expect(community.locator(`[data-strategy-fact="policy:${key}"] dd`)).toHaveText(level);
  await expect(
    (await openArea(page, '경기장')).locator('[data-strategy-fact="ticket"] dd'),
  ).toHaveText('저렴');
  await expect(
    (await openArea(page, '유소년')).locator('[data-strategy-fact="policy:academy"] dd'),
  ).toContainText('기본 운영');
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});

for (const viewport of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`keeps the direction in force readable at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await startCareer(page);
    await openPersonnel(page, 'players');
    const areas = page.getByTestId('direction-areas');
    await expect(areas.getByRole('heading', { level: 3 })).toHaveText('구단 방향 · 기본 방향');
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

    const stadium = await openArea(page, '경기장');
    await expect(stadium.locator('[data-strategy-fact="ticket"] dd')).toHaveText('보통');
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

    const board = (await openOfficePage(page)).getByTestId('strategy-board');
    await expect(board.getByRole('heading', { name: '구단 전략판' })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}
