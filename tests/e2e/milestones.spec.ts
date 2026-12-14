import { clubhouseTab } from './competition-navigation';
import { STAGING_TIMEOUT_MS, watchNext } from './watch';
import { delegateSales, dismissMatchReport } from './events';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { worldOfSaveFile } from '../fixtures/save-file';
import { clubMilestones } from '../../packages/engine/src/goals';
import type { World } from '../../packages/contracts/src/types';
import { expectHomeBounds, settle } from './layout';
import { ownLeagueProgress } from '../../apps/web/src/entities/league/lib/league';
import { startCareer } from './start';

async function exportWorld(page: Page): Promise<World> {
  await dismissMatchReport(page);
  await page.getByRole('button', { name: '설정', exact: true }).click();
  const menu = page.getByRole('dialog', { name: '설정' });
  const downloading = page.waitForEvent('download');
  await menu.getByRole('button', { name: '기록 내보내기', exact: true }).click();
  const download = await downloading;
  const raw = await readFile((await download.path())!);
  await menu.getByRole('button', { name: '창 닫기', exact: true }).click();
  return worldOfSaveFile(raw);
}

async function expectCompactHome(page: Page) {
  await expectHomeBounds(page);
}

for (const viewport of [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`keeps a compact home with calendar progress and retained milestone facts at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    // The takeover, three menu exports and a full observed match share this journey's budget.
    test.slow();
    await page.setViewportSize(viewport);
    await page.goto('/');
    await startCareer(page, { seed: `milestone-ui-${viewport.width}` });
    const hub = page.getByTestId('club-hub');
    await expect(hub).toBeVisible();
    // Measured on arrival: delegating goes through the owner office, whose entrance near the
    // bottom of a wide home is scrolled into view to be clicked, and leaving the office restores
    // that remembered scroll.
    await expectCompactHome(page);
    await delegateSales(page);
    const nextCard = hub.getByRole('region', { name: '다음 경기', exact: true });
    await expect(nextCard.getByTestId('home-watch')).toHaveCount(0);
    await expect(nextCard.getByRole('button', { name: '상세 리포트' })).toBeVisible();
    await settle(page);
    const cardBox = (await nextCard.boundingBox())!;
    const hubBox = (await hub.boundingBox())!;
    expect(Math.abs(cardBox.width - hubBox.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(cardBox.x - hubBox.x)).toBeLessThanOrEqual(1);
    const titleBox = (await nextCard.locator('h3').boundingBox())!;
    const prepare = nextCard.getByRole('button', { name: '상세 리포트', exact: true });
    const prepareBox = (await prepare.boundingBox())!;
    expect(cardBox.height).toBeLessThanOrEqual(152);
    const progressBox = (await hub
      .getByRole('progressbar', { name: '리그 진행률', exact: true })
      .boundingBox())!;
    const entranceBox = (await hub
      .getByRole('region', { name: '구단주 사무실', exact: true })
      .boundingBox())!;
    // NEXT MATCH follows the season card, ahead of the illustrated office entrance; home holds no
    // quick actions (→WEB-11).
    expect(progressBox.y + progressBox.height).toBeLessThanOrEqual(cardBox.y);
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(entranceBox.y);
    await expect(hub.getByTestId('quick-actions')).toHaveCount(0);
    expect(
      await nextCard.evaluate(
        (element) =>
          element.previousElementSibling?.getAttribute('data-home-part') === 'season-card',
      ),
    ).toBe(true);
    // Home opens with one line stating what waits for the owner, above the season card; a new
    // automatic career has nothing waiting and names its first fixture (→WEB-11).
    const ownerLine = hub.getByRole('region', { name: '구단주 현안', exact: true });
    await expect(ownerLine).toContainText('결재·보고 없음');
    await expect(ownerLine).toContainText('자동 모드에서는 모든 업무를 위임해요.');
    // The line is the hub's first child; an observation's card slot, empty here, may follow it.
    expect(
      await hub.evaluate((element) => [
        element.firstElementChild?.getAttribute('data-home-part'),
        ...[...element.children]
          .map((child) => child.getAttribute('data-home-part'))
          .filter(Boolean)
          .slice(1, 2),
      ]),
    ).toEqual(['agenda', 'season-card']);
    await expect(hub.getByTestId('event-group')).toHaveCount(0);
    const lineBox = (await ownerLine.boundingBox())!;
    expect(lineBox.x + lineBox.width).toBeLessThanOrEqual(viewport.width);
    expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(progressBox.y);
    if (viewport.width <= 460) {
      // The opponent can use the full width. Date and tactics sit beside the report below it.
      const facts = (await nextCard.getByRole('paragraph').boundingBox())!;
      expect(titleBox.x + titleBox.width).toBeGreaterThanOrEqual(
        prepareBox.x + prepareBox.width - 1,
      );
      expect(prepareBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height);
      expect(prepareBox.x).toBeGreaterThanOrEqual(facts.x + facts.width);
      expect(prepareBox.y).toBeLessThan(facts.y + facts.height);
      expect(prepareBox.y + prepareBox.height).toBeGreaterThan(facts.y);
    } else {
      expect(prepareBox.x).toBeGreaterThanOrEqual(titleBox.x + titleBox.width);
      expect(prepareBox.y).toBeLessThan(titleBox.y + titleBox.height);
      expect(prepareBox.y + prepareBox.height).toBeGreaterThan(titleBox.y);
    }
    // Firefox's protocol rounds 44px at fractional positions below 44; read the DOM size itself.
    expect(
      await prepare.evaluate((element) => element.getBoundingClientRect().height),
    ).toBeGreaterThanOrEqual(44);
    // Notifications sit in the HUD; preparation stays usable across the full home content.
    await prepare.scrollIntoViewIfNeeded();
    await settle(page);
    await prepare.click({ trial: true });
    if (viewport.width < 760) {
      const contentBox = (await hub.locator('..').boundingBox())!;
      const viewBox = (await page.getByTestId('view-scroller').boundingBox())!;
      expect(
        Math.abs(viewBox.y + viewBox.height - contentBox.y - contentBox.height),
      ).toBeLessThanOrEqual(1);
      const prepareBox = (await prepare.boundingBox())!;
      const navBox = (await page
        .getByRole('navigation', { name: '모바일 게임 메뉴' })
        .boundingBox())!;
      expect(prepareBox.y + prepareBox.height).toBeLessThanOrEqual(navBox.y);
    }
    await page
      .locator('[class*="coreContent"]')
      .evaluateAll((elements) => elements.forEach((element) => (element.scrollTop = 0)));
    const before = await exportWorld(page);
    const initial = clubMilestones(before);
    // Seven milestones: 우리만의 선발 (a saved owner XI) left with owner lineups (T648).
    expect(initial.total).toBe(7);
    // A bought club brings its stadium and its thousand supporters; its first match is still ahead.
    expect(initial.completed).toBe(2);
    expect(initial.next?.id).toBe('debut');
    expect(initial.next).toBeDefined();
    expect(before.ownMatches).toHaveLength(0);
    const first = initial.next!;
    await expect(hub.getByRole('button', { name: '성장 목표 보기', exact: true })).toHaveCount(0);
    await expect(hub.getByTestId('news-headlines')).toHaveCount(0);
    await expect(
      hub.getByRole('heading', {
        name: before.clubs.find((club) => club.id === before.playerClub)!.name,
      }),
    ).toHaveCount(0);
    await expect(hub).not.toContainText('시즌 운영실');
    const progress = hub.getByRole('progressbar', { name: '리그 진행률', exact: true });
    await expect(progress).toHaveAttribute('value', '0');
    await expect(hub).toContainText('리그 진행률 0.0%');
    await settle(page);
    await page.screenshot({ path: test.info().outputPath(`home-${viewport.width}.png`) });
    const opener = page.getByTestId('communications-button');
    await opener.click();
    const sheet = page.getByRole('dialog', { name: '알림·뉴스', exact: true });
    await sheet.getByRole('tab', { name: /^뉴스/ }).click();
    await sheet.getByRole('button', { name: '닫기', exact: true }).click();
    await expect(opener).toBeFocused();
    const afterBrowsing = await exportWorld(page);
    expect(afterBrowsing.revision).toBe(before.revision);
    expect(afterBrowsing.cash).toBe(before.cash);
    expect(afterBrowsing).toEqual(before);

    await watchNext(page, { manual: true });
    await page.getByRole('button', { name: '결과 보기', exact: true }).click();
    // The final whistle shows once the page's worker has staged it (→MATCH-39, WEB-23).
    await expect(page.getByText(/90(\+\d+)?′ ·.*경기 종료/)).toBeVisible({
      timeout: STAGING_TIMEOUT_MS,
    });
    await clubhouseTab(page).click();
    await expect(page.getByTestId('save-status')).toContainText('저장 완료');
    await page.reload();
    await expect(hub).toBeVisible();
    await expect(page.getByTestId('save-status')).toContainText('저장 완료');
    await expectCompactHome(page);
    const settled = await exportWorld(page);
    expect(settled.ownMatches).toHaveLength(1);
    const earned = clubMilestones(settled);
    expect(earned.goals.find((goal) => goal.id === first.id)?.done).toBe(true);
    expect(earned.completed).toBeGreaterThan(initial.completed);
    expect(earned.next?.id).not.toBe(first.id);
    // League progress counts from the first league match day, so the first match may still read 0%.
    const percent = ownLeagueProgress(settled);
    await expect(progress).toHaveAttribute('value', String(percent));
    await expect(hub).toContainText(`리그 진행률 ${percent.toFixed(1)}%`);
  });
}
