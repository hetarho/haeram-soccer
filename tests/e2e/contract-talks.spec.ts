import { contractRenewalChance } from '../../packages/engine/src/contracts';
import { message } from '../../packages/contracts/src/messages';
import { approvalQueue } from './office';
import { openPersonnel } from './personnel-navigation';
import { advanceOneRound } from './season-progression';
import { expect, test, type Page } from '@playwright/test';
import {
  currentDay,
  ROUND_INTERVAL_DAYS,
  talksRound,
  UNHAPPY_CONFIG,
} from '../../packages/engine/src/index';
import { saveFileOf } from '../fixtures/save-roundtrip';
import { contractTalkCareer } from './responsibility-fixtures';
import { configureResponsibilities, eventCard, reviewInOffice } from './events';
import { openClubhouse } from './competition-navigation';
import { continueSlot, seedSlotFile } from './slots';
import { savedWorld } from './club-identity-helpers';
import { importLegacyDirection } from './legacy-direction';

/**
 * A club on 1 January 1951 whose owner answers contract talks: one player in his contract's final
 * season has just asked to renew, and the manager would fail to talk him round (→CLUB-27).
 */
async function talking() {
  const { w, playerId, newYear } = contractTalkCareer();
  // Atomic delegated decisions can replace the world objects while the day settles.
  const player = w.players.find((candidate) => candidate.id === playerId)!;
  expect(player.talk).toMatchObject({ kind: 'renew', day: newYear });
  expect(talksRound(w, player, player.talk!)).toBe(false);
  // Routine notifications are marked read; the one canonical contract decision remains pending.
  for (const item of w.inbox ?? []) if (item.kind !== 'contract-talk') item.read = true;
  return {
    renewal: contractRenewalChance(w, player, player.talk!),
    file: await saveFileOf(w),
    name: player.name,
    dueDay: currentDay(w) + UNHAPPY_CONFIG.requestDays,
  };
}
async function seed(page: Page, file: Uint8Array) {
  await seedSlotFile(page, file);
}

test('declines a contract talk: the badge, then the transfer request', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'One browser covers the journey.');
  // Six weeks of real match events are played in the browser, after the taken-over club's first
  // half season (a 24-club division, all own matches on the grid engine) is lived in Node to reach
  // 1 January. On the takeover the journey reached its last check as the slow 90 s ran out
  // (dfa39857's Chromium run), so it has the 180 s of the other journeys that live a season first.
  test.setTimeout(180_000);
  const { file, name, dueDay, renewal } = await talking();
  await seed(page, file);
  await page.goto('/');
  await continueSlot(page);
  const card = eventCard(page);
  // The talk waits in the owner office's tray, not among home's events (→WEB-39).
  await expect(card).toHaveCount(0);
  await reviewInOffice(page, `${name} 선수 계약에 답변해 주세요`);

  // The sheet states the demand, the floor, the term, the cost, the runway and the risk.
  const sheet = page.getByRole('dialog', { name: '계약 협상' });
  await expect(sheet.getByRole('heading', { name: `${name} 재계약 협상` })).toBeVisible();
  await expect(sheet).toContainText('요구');
  await expect(sheet).toContainText('하한');
  const response = sheet.getByTestId('renewal-chance');
  await expect(response).toContainText(`선수 수락 확률 ${Math.round(renewal.chance * 100)}%`);
  for (const line of renewal.lines)
    await expect(response).toContainText(message(line.message, line.params));
  // His agent's rating and the clauses the new contract would carry (→CLUB-29, CLUB-30).
  await expect(sheet).toContainText(/에이전트 [1-5]등급/);
  await expect(sheet).toContainText('새 계약 조항');
  // Signed in the winter window: the rest of this season and 0–4 more (→CLUB-26).
  const terms = sheet.getByRole('radiogroup', { name: '계약 기간' }).getByRole('radio');
  await expect(terms).toHaveText(['½시즌', '1½시즌', '2½시즌', '3½시즌', '4½시즌']);
  await expect(sheet).toContainText('겨울 계약');
  await expect(sheet).toContainText('연 비용');
  await expect(sheet).toContainText('자금 여력');
  await expect(sheet).toContainText(/거절하면 감독이 설득해요: 성공 \d+%/);
  await sheet.getByRole('button', { name: '거절', exact: true }).click();
  await expect(sheet).toHaveCount(0);

  // The manager could not talk him round: the roster card on 사람's 선수 wears the badge with its
  // reason. The answered review returned to the 결재함 (→WEB-100).
  await expect(approvalQueue(page)).toBeVisible();
  await openPersonnel(page, 'players');
  const roster = page.locator('article').filter({ hasText: name });
  // 선수 ends with who answers talks: the owner, at level 1 (→WEB-43).
  await expect(
    page.getByRole('region', { name: '계약 협상 위임' }).getByTestId('decision-owner-contracts'),
  ).toContainText('직접');
  await expect(roster.getByText('언해피 · 재계약 거절')).toBeVisible();
  await expect(roster).toContainText('시장');

  await openClubhouse(page);
  await expect(card).toHaveCount(0);

  // Six weeks later he hands in a transfer request.
  let day = currentDay(await savedWorld(page));
  const maxMatches = Math.ceil(UNHAPPY_CONFIG.requestDays / ROUND_INTERVAL_DAYS) + 1;
  for (let match = 0; day < dueDay && match < maxMatches; match++) {
    await advanceOneRound(page);
    const nextDay = currentDay(await savedWorld(page));
    expect(nextDay).toBeGreaterThan(day);
    day = nextDay;
  }
  expect(day).toBeGreaterThanOrEqual(dueDay);
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await page.getByTestId('communications-button').click();
  const news = page.getByRole('dialog', { name: '알림·뉴스', exact: true });
  await expect(news).toContainText(`${name}, 이적 요청서 제출`);
  await news.getByRole('button', { name: '닫기', exact: true }).click();

  // 사람 opens on 선수, the roster.
  await openPersonnel(page, 'players');
  await expect(page).toHaveURL(/\/first-team\?view=players$/);
  await expect(roster.getByText('이적 요청', { exact: true })).toBeVisible();
  await expect(
    roster.getByRole('button', { name: `${name} 이적 상태 · 이적 명단 · 바꾸기` }),
  ).toBeVisible();
});

test('the talk rule shows under 선수 as the club was taken over', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'One browser covers the journey.');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  // An existing 알뜰 생존 save retains 재계약 기조 짠물 and asks every person to spend the minimum.
  await importLegacyDirection(page, 'shoestring', 'talk-rule-journey');
  // The owner holds contracts only in manual mode, which gives back a new game's own choices
  // (→WEB-45/120).
  await configureResponsibilities(page, { mode: 'manual' });
  await openPersonnel(page, 'players');
  // The owner holds contracts; the delegated criteria remain visible for a later handover.
  const talks = page.getByRole('region', { name: '계약 협상 위임' });
  await expect(talks.getByRole('checkbox')).toHaveCount(0);
  await expect(talks.getByTestId('decision-owner-contracts')).toContainText('직접');
  // The rows read as taken over; no line opens an editor (→STAFF-26, ECON-25). Direct work reads
  // the owner's saved guide in place of the delegate's plan (→WEB-14, ECON-39).
  await expect(talks.locator('[data-row="renewal"]')).toContainText('짠물');
  await expect(talks.locator('[data-row="plan"]')).toHaveCount(0);
  await expect(talks.locator('[data-strategy-guide="contracts"]')).toContainText(
    '선수 계약 직접 결정 기준',
  );
  await expect(talks.getByRole('button', { name: /^재계약 기조/ })).toHaveCount(0);
  await expect(talks).toContainText('시장가까지만');
  await expect(talks).toContainText('32세부터 1시즌');
  // The delegated money line states the live cash floor and the commitment horizon (T972).
  await expect(talks).toContainText('새 연봉·인상분은 이번 시즌 남은 기간과 다음 시즌까지 계산해');
  await expect(talks).toContainText('언해피');
  await expect(page.getByRole('dialog', { name: '재정 업무 기준', exact: true })).toHaveCount(0);
});
