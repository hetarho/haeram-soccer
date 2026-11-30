import { releasedMarketPlayer, importPreparedCareer } from '../fixtures/browser-career';
import { exportWorld } from './club-identity-helpers';
import { message } from '../../packages/contracts/src/messages';
import { openPersonnel } from './personnel-navigation';
import { openClubhouse, openClubRecords, openLeague } from './competition-navigation';
import { openArea } from './office';
import { marketCandidate, marketInfo, closeMarketPanel } from './market';
import { finishSeason, advanceOneRound } from './season-progression';
import { lateSeasonWorld, openLateSeason } from './late-season';
import { openCurrentClubSeason, openSeasonReview } from './record-navigation';
import { chooseOption } from './select';
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { worldOfSaveFile } from '../fixtures/save-file';
import { freeAgentsOf } from '../../packages/engine/src/free-agents';
import { worldMarketOffer } from '../../packages/engine/src/world-market';
import { recruitmentPreview } from '../../packages/engine/src/recruitment';
import { horizontalOverflow } from './layout';
import { openSaveMenu } from './save-menu';
import { leaveOffice, openOfficeArea } from './office';
import { matchDetails } from './watch';
import { startCareer } from './start';
test('operates a club, reads a season and exports/imports the actual save', async ({ page }) => {
  // Simulates a full season with staff, academy and market days; slow CI browsers need longer.
  test.slow();
  await page.goto('/');
  const club = await startCareer(page, { seed: 'ui-management' });
  await openPersonnel(page, 'players');
  // First-team work starts on the roster; the manager and his staff have their own club section,
  // and the manager picks the tactic (→WEB-43).
  await expect(page).toHaveURL(/\/first-team\?view=players$/);
  await openPersonnel(page, 'coaches');
  await expect(page.getByRole('region', { name: '스태프', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/staff\?view=coaches$/);
  await openPersonnel(page, 'players');
  await expect(page.getByRole('button', { name: '감독에게 제안하기' })).toHaveCount(0);
  await openOfficeArea(page, '후원');
  // A 1930 club has only the local slot open; signing it replaces the offers with the contract.
  const localSponsor = page.getByTestId('sponsor-slot-local');
  await localSponsor.getByRole('button', { name: '지역 후원 계약', exact: true }).first().click();
  await expect(localSponsor.getByTestId('sponsor-contract-local')).toBeVisible();
  await expect(page.getByRole('button', { name: '지역 후원 계약', exact: true })).toHaveCount(0);
  // Campaigns are no more: the club spends on the town or abroad by the dials of 팬 · 마케팅,
  // each showing the level in force (→ECON-16, WEB-14).
  const community = await openArea(page, '팬 · 마케팅');
  await expect(community.locator('[data-control="policy:globalMarketing"]')).toContainText(
    '입소문',
  );
  // The market is a primary entry, a view of the first team (→WEB-10).
  await leaveOffice(page);
  await openPersonnel(page, 'market');
  await expect(page).toHaveURL(/\/first-team\?view=market$/);
  // The market lists by OVR only, so a free agent of the actual save is found by name.
  const exported = page.waitForEvent('download');
  const exportMenu = await openSaveMenu(page);
  await exportMenu.getByRole('button', { name: '기록 내보내기', exact: true }).click();
  const saved = await exported;
  await exportMenu.getByRole('button', { name: '창 닫기', exact: true }).click();
  const world = await worldOfSaveFile(readFileSync((await saved.path())!));
  const initialCount = world.players.filter((p) => p.status === 'active').length;
  const released = await releasedMarketPlayer(world);
  expect(released?.available && released.freeAgent).toBe(true);
  await importPreparedCareer(page, world);
  await openPersonnel(page, 'market');
  // The owner's full market includes real free agents outside the scout's capped shortlist.
  // Keep this season-long fixture's payroll modest while following the UI's signing preview.
  const free = freeAgentsOf(world)
    .flatMap((agent) => {
      const offer = worldMarketOffer(world, {
        world: world.id,
        kind: 'offer',
        playerId: agent.id,
      });
      return offer?.available && offer.freeAgent ? [offer] : [];
    })
    .sort((a, b) => {
      const left = BigInt(a.player.wage),
        right = BigInt(b.player.wage);
      return left < right ? -1 : left > right ? 1 : 0;
    })
    .find((offer) => {
      const preview = recruitmentPreview(world, offer);
      return preview.eligible && preview.affordable;
    });
  if (!free) throw new Error('The actual save has no eligible, affordable free agent to sign');
  expect(free.player.id).toBe(released!.player.id);
  await marketCandidate(page, free.player.id, free.player.name);
  await page.getByRole('button', { name: '자유계약 영입', exact: true }).click();
  await closeMarketPanel(page, '영입 후보 상세');
  await expect(await marketInfo(page)).toContainText(
    message('copy.RecruitmentDesk.f59c136d52', { p0: `${initialCount + 1}/40`, p1: '' }),
  );
  await closeMarketPanel(page, '영입 정보');
  await openPersonnel(page, 'players');
  await expect(
    page.getByText(message('copy.Rich.1573cecd98', { p0: `${initialCount + 1}/40` }), {
      exact: true,
    }),
  ).toBeVisible();
  const signed = await exportWorld(page);
  expect(signed.players.find((p) => p.id === free.player.id)).toMatchObject({
    status: 'active',
    born: free.player.born,
  });
  expect(signed.cash).toBe(world.cash);
  await openClubhouse(page);
  await finishSeason(page);
  await expect(page.getByTestId('calendar')).toHaveAttribute('data-season', '1931');
  await expect(page.getByTestId('game-round')).toHaveText('0');
  await expect(page.getByTestId('save-status')).toContainText('저장 완료');
  // A closed season no longer interrupts: its review waits in the league's season list.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '시즌 진행 도구' })).toHaveCount(0);
  await openLeague(page, 1930);
  await openSeasonReview(page);
  await expect(page.getByTestId('season-move')).toBeVisible();
  await page.goBack();
  // The review opens first; the final table is the closed season's next tab.
  await page
    .getByRole('tablist', { name: '지난 시즌 보기' })
    .getByRole('tab', { name: '순위표', exact: true })
    .click();
  await expect(page.getByRole('region', { name: '최종 순위표' })).toContainText(club);
  // Any league's final table that season comes from the archive too.
  await chooseOption(
    page.getByRole('group', { name: '리그 선택' }).getByRole('combobox', { name: '국가' }),
    'GER',
  );
  const german = page.getByRole('region', { name: '최종 순위표' });
  await expect(german).toContainText('1930/31 · 독일 1부');
  await expect(german.locator('tbody tr')).toHaveCount(18);
  // Our country again returns to our league that season (→WEB-65).
  await chooseOption(
    page.getByRole('group', { name: '리그 선택' }).getByRole('combobox', { name: '국가' }),
    'ENG',
  );
  await expect(page.getByRole('region', { name: '최종 순위표' })).toContainText(club);
  await openClubRecords(page);
  await openCurrentClubSeason(page);
  await chooseOption(page.getByRole('combobox', { name: '기록 시즌', exact: true }), '1930');
  await page
    .getByRole('group', { name: '시즌 기록 보기' })
    .getByRole('button', { name: '경기', exact: true })
    .click();
  await page.getByRole('button', { name: '경기 기록 보기', exact: true }).first().click();
  await expect(page.getByRole('dialog', { name: '지난 경기 상세' })).toBeVisible();
  await page.getByRole('button', { name: '결과 보기' }).click();
  await page.getByRole('button', { name: '경기 상세', exact: true }).click();
  await expect(matchDetails(page).getByText('유효 슈팅', { exact: true })).toBeVisible();
  // Escape closes the details over the replay, then the replay.
  await page.keyboard.press('Escape');
  await expect(matchDetails(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const download = page.waitForEvent('download');
  const saveMenu = await openSaveMenu(page);
  await saveMenu.getByRole('button', { name: '기록 내보내기', exact: true }).click();
  const file = await download;
  await saveMenu.getByRole('button', { name: '창 닫기', exact: true }).click();
  const raw = readFileSync((await file.path())!);
  expect(raw.subarray(0, 8).toString()).toBe('HRSAVE1\n');
  await openClubhouse(page);
  await advanceOneRound(page);
  await expect(page.getByTestId('game-round')).toHaveText('1');
  await (await openSaveMenu(page)).locator('input[type=file]').last().setInputFiles({
    name: 'career.haeram-save',
    mimeType: 'application/octet-stream',
    buffer: raw,
  });
  await expect(page.getByRole('dialog', { name: '기록 가져오기 확인' })).toBeVisible();
  await page.getByRole('button', { name: '기록 교체하고 가져오기' }).click();
  await expect(page.getByTestId('calendar')).toHaveAttribute('data-season', '1931');
  await expect(page.getByTestId('game-round')).toHaveText('0');
});
test('browses every historical regional group and resets filters on country changes', async ({
  page,
}) => {
  // The season before its last own league match is lived in Node (→ARCH-23); a cold world cache
  // builds it first, so the journey keeps the slow budget.
  test.slow();
  // An Italian top-flight club, so the season's own league is Italy's. The career kit's opening
  // cash, years of fixed costs, carries it through the season without distress (→ECON-24).
  await openLateSeason(
    page,
    lateSeasonWorld({
      seed: 'historical-regional-groups',
      year: 1930,
      country: 'ITA',
      club: 'ITA:0:0:8',
    }),
  );
  await finishSeason(page);
  await expect(page.getByTestId('calendar')).toHaveAttribute('data-season', '1931');
  await expect(page.getByTestId('game-round')).toHaveText('0');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  // Other leagues' past tables live on the league page, never in the records room (→WEB-54).
  await openLeague(page, 1930);
  await page
    .getByRole('tablist', { name: '지난 시즌 보기' })
    .getByRole('tab', { name: '순위표', exact: true })
    .click();
  const picker = page.getByRole('group', { name: '리그 선택' });
  const division = picker.getByRole('combobox', { name: '디비전', exact: true });
  const standings = page.getByRole('region', { name: '최종 순위표' });
  const rows = standings.locator('tbody tr');
  const firstClubs: string[] = [];
  // Each regional group is a division option of its own (→WEB-40).
  for (const [value, group] of [
    ['2.0', 'A'],
    ['2.1', 'B'],
    ['2.2', 'C'],
  ]) {
    await chooseOption(division, value);
    await expect(standings).toContainText(`1930/31 · 이탈리아 3부 ${group}조 · 20팀`);
    await expect(rows).toHaveCount(20);
    firstClubs.push(await rows.first().locator('td:nth-child(2)').innerText());
  }
  expect(new Set(firstClubs).size).toBe(3);
  await chooseOption(picker.getByRole('combobox', { name: '국가', exact: true }), 'ENG');
  await expect(picker.getByRole('combobox', { name: '지역 그룹', exact: true })).toHaveCount(0);
  await expect(standings).toContainText('1930/31 · 잉글랜드 1부 · 20팀');
  await expect(rows).toHaveCount(20);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});
