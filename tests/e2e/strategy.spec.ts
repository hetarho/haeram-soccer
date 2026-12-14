import { expect, test } from '@playwright/test';
import { decisionGuide } from '../../packages/engine/src/delegation-info';
import { exportedCareer } from './career-fixtures';
import { dismissFeedback } from './feedback';
import { pendingAcquisitionCareer, importResponsibilityCareer } from './responsibility-fixtures';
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

test('saved direct guidance and delegated spending use the same board without answering pending work', async ({
  page,
}) => {
  const w = pendingAcquisitionCareer();
  w.settings!.mode = 'manual';
  w.delegationRequests = { recruitment: 1, sales: 5 };
  await importResponsibilityCareer(page, w);
  const area = await openArea(page, '스카우팅');
  const bridge = area.locator('[data-strategy-responsibility="recruitment"]').getByRole('button');
  await expect(area.locator('[data-strategy-guide="recruitment"]')).toContainText(
    decisionGuide('recruitment', 1),
  );
  await bridge.click();
  const request = page.getByTestId('delegation-request-recruitment');
  await expect(request).toBeFocused();
  await expect(request.getByTestId('delegation-plan-recruitment')).toHaveCount(0);
  const slider = request.getByRole('slider');
  await slider.fill('3');
  await expect(request).toContainText(decisionGuide('recruitment', 4));
  await request.getByRole('button', { name: '지침 적용' }).click();
  await dismissFeedback(page);
  await page.goBack();
  await expect(bridge).toBeFocused();
  await expect(area.locator('[data-strategy-guide="recruitment"]')).toContainText(
    decisionGuide('recruitment', 4),
  );
  const office = await openOfficePage(page);
  await office.locator('#strategy-group-firstTeam').click();
  const sales = office.getByTestId('delegation-request-sales');
  await expect(sales.getByRole('slider')).toHaveValue('4');
  await expect(sales.getByTestId('delegation-plan-sales')).toBeVisible();
  const after = await exportedCareer(page);
  expect(after.delegationRequests).toEqual({ recruitment: 4, sales: 5 });
  expect(after.cash).toBe(w.cash);
  expect(after.bids).toEqual(w.bids);
  expect(after.calendar).toEqual(w.calendar);
});

test('a board popover states the drafted step’s cost, then what the change moved, at 360x740', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await startCareer(page);
  const board = (await openOfficePage(page)).getByTestId('strategy-board');
  // An owner-held dial: dragging drafts a step (input) before it settles (change).
  const scouting = board.locator('[data-card-control="policy:globalScouting"]');
  await scouting.getByRole('button').first().click();
  const popover = scouting.getByRole('group');
  const slider = popover.getByRole('slider');
  await slider.evaluate((input: HTMLInputElement) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '2');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const cost = popover.getByTestId('board-step-cost');
  await expect(cost).toContainText('이 항목 연간 투자');
  await expect(cost).toContainText('다음 라운드 지출');
  await expect(cost).toContainText('증가');
  // The whole popover, not just part of it, lies inside the 360x740 view.
  await expect(popover).toBeInViewport({ ratio: 1 });
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await slider.dispatchEvent('change');
  const result = popover.getByTestId('board-step-result');
  await expect(result).toContainText(/^적용됨 · .+ → .+$/);
  await expect(result.locator('li')).toHaveCount(0);
  await expect(popover.getByTestId('board-step-preview')).toHaveCount(0);
  await expect(popover).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(popover).toHaveCount(0);

  // A delegated request: its 단장 re-plans the rows he sets, and the popover names them.
  const request = board.locator('[data-card-control="request:recruitment"]');
  await request.getByRole('button').first().click();
  // The seeded cautious director acts one level below the request. Level five moves recruitment
  // from its initial level three to level four and applies his preferred support direction.
  await request.getByRole('group').getByRole('slider').fill('4');
  const moved = request.getByTestId('board-step-result');
  await expect(moved).toContainText('함께 바뀐 설정');
  await expect(moved.locator('li')).toHaveText([/^영입 기조 · /, /^단장·감독 지원 · /]);
  await expect(request.getByRole('group')).toBeInViewport({ ratio: 1 });
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});
