import { expect, test, type Page } from '@playwright/test';
import { saveFileOf } from '../fixtures/save-file';
import { careerWorld } from '../../packages/engine/src/career.testkit';
import { withOwner } from '../../packages/engine/src/testing';
import type { World } from '../../packages/contracts/src/types';
import { acknowledgeEvents } from './events';
import { horizontalOverflow, settle } from './layout';
import { startFlow } from './start';
import { openOfficePage } from './office';

/** Imports a career that has an owner beside its club (→WEB-114) and opens it. */
async function importCareer(page: Page, w: World) {
  await page.goto('/');
  await expect(startFlow(page)).toBeVisible();
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({
      name: 'owner-sheet.haeram-save',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(await saveFileOf(w)),
    });
  await expect(page.getByTestId('club-hub')).toBeVisible();
  await acknowledgeEvents(page);
}

// No CSS rule falls between 360 and 390 px or 740 and 844 px on this screen, so a fit at 360x740
// implies one at 390x844 (T786).
for (const viewport of [{ width: 360, height: 740 }]) {
  test(`shows the owner's fortune with the cash and opens 자금 관리 at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const w = careerWorld({ country: 'ENG', seed: 'owner-sheet' });
    // 팬 민심 under the floor for three rounds: 퇴진 압박 shows as a status, never a dialog.
    withOwner(w, { fanMood: 12, fanCrisis: { rounds: 3 } });
    await importCareer(page, w);

    // One HUD action shows the club's cash over the owner's business funds (→WEB-114).
    const money = page.getByTestId('hud-cash');
    await expect(money).toBeVisible();
    await expect(money).toHaveAccessibleName(/^구단 자금 .+ · 사업자금 .+ · 자금 관리$/);
    await expect(page.getByTestId('fans-crisis')).toContainText('퇴진 압박');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // It stays on the right and clear of the centred date.
    await settle(page);
    const date = (await page.locator('[data-ui="hud-date"]').boundingBox())!;
    const box = (await money.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(date.x + date.width);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

    await money.click();
    const sheet = page.getByRole('dialog', { name: '자금 관리' });
    await expect(sheet).toBeVisible();
    // 구단 예산 opens first, season by season; 내 자산 holds the owner's own money (→WEB-114).
    await expect(sheet.getByTestId('club-budget')).toBeVisible();
    await sheet.getByRole('tab', { name: '내 자산', exact: true }).click();
    for (const section of [
      '내 돈이 오가는 곳',
      '시즌별 내 자산',
      '내 돈 움직이기',
      '사업 투자',
      '자금 투입',
      '배당',
    ])
      await expect(sheet).toContainText(section);
    // 내 자산 only reads (→WEB-114): no slider or command, one way to the board's owner group.
    await expect(sheet.getByRole('slider')).toHaveCount(0);
    await settle(page);
    const sheetBox = (await sheet.boundingBox())!;
    expect(sheetBox.x).toBeGreaterThanOrEqual(0);
    expect(sheetBox.x + sheetBox.width).toBeLessThanOrEqual(viewport.width);
    const office = sheet.getByRole('button', {
      name: '구단주 사무실로, 내 자산 설정',
      exact: true,
    });
    await expect(office).toHaveCount(1);
    await office.click();
    await expect(sheet).toHaveCount(0);
    // The board's owner group puts money in beside the stake and the dividend (→WEB-116);
    // drafting spends nothing.
    await expect(page.locator('#strategy-editor-owner')).toBeFocused();
    const strategy = page.getByTestId('owner-strategy');
    await expect(strategy.getByRole('slider')).toHaveCount(3);
    const inject = strategy.locator('[data-control="inject"]');
    await inject.getByRole('slider', { name: '자금 투입 금액', exact: true }).fill('7');
    await expect(inject.getByRole('button', { name: /\d\S* 넣기$/ })).toBeEnabled();
    const stake = strategy.locator('[data-control="stake"]');
    await stake.getByRole('slider', { name: /사업에 걸기/ }).fill('40');
    await expect(stake).toContainText('자금의 40%를 사업에 걸기');
    await expect(stake).toContainText('성공 60%');
    await expect(stake).toContainText('정산마다 투자금의 5%를 벌거나 잃어요');
    await page.goBack();
    await expect(sheet).toBeVisible();
    await expect(office).toBeFocused();
    await office.click();
    const dividend = strategy.locator('[data-control="dividend"]');
    await expect(dividend).toBeVisible();
    await page.reload();
    await expect(dividend.getByRole('slider', { name: '배당 비율', exact: true })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}

test('a career without owner state keeps the cash alone in the HUD', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // As a hand-built world holds it (T670's no-owner cases).
  const ownerless = careerWorld({ country: 'ENG', seed: 'owner-sheet-founded' });
  delete ownerless.owner;
  await importCareer(page, ownerless);
  await expect(page.getByTestId('hud-cash')).toBeVisible();
  await expect(page.getByTestId('hud-cash')).not.toContainText('사업자금');
  await expect(page.getByTestId('hud-cash')).toHaveAccessibleName(/^구단 자금 .+ · 자금 관리$/);
  const board = (await openOfficePage(page)).getByTestId('strategy-board');
  await expect(board.locator('#strategy-group-owner')).toHaveCount(0);
});
