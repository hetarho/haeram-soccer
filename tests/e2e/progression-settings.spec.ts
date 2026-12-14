import { exportWorld } from './club-identity-helpers';
import { importPreparedCareer } from '../fixtures/browser-career';
import { retainPerson, openEmployment } from '../../packages/engine/src/person-careers';
import { movePerson } from '../../packages/engine/src/npc-continuity';
import { npcOffer } from '../../packages/engine/src/npc-market';
import { clubOf } from '../../packages/engine/src/player-state';
import { pendingDecisions } from '../../packages/engine/src/stopping';
import { validateWorld } from '../../packages/contracts/src/schema';
import { chooseOption, selectOptions } from './select';
import { advanceDays } from '../../packages/engine/src/index';
import { careerWorld } from '../../packages/engine/src/career.testkit';
import { importResponsibilityCareer, pendingAcquisitionCareer } from './responsibility-fixtures';
import { openSaveMenu } from './save-menu';
import { expect, test, type Page } from '@playwright/test';
import {
  chooseLevel,
  configureResponsibilities,
  dismissMatchReport,
  matchReport,
  openOffice,
} from './events';
import { horizontalOverflow, settle } from './layout';
import { approvalQueue, approvalRows, leaveOffice } from './office';
import { startCareer } from './start';
async function foundQuiet(page: Page) {
  await page.goto('/');
  await startCareer(page, { seed: 'intervention-levels' });
}
test('mobile clock keeps actions in one row and advances at the dropdown pace', async ({
  page,
}) => {
  // The paces are measured against match eves.
  await page.setViewportSize({ width: 360, height: 740 });
  await foundQuiet(page);
  await configureResponsibilities(page, {
    responsibilities: { recruitment: 'delegated', sales: 'delegated' },
  });
  const date = page.getByTestId('game-date');
  await expect(date).toHaveText('1930.08.01');
  const controls = page.getByRole('region', { name: '시즌 진행', exact: true });
  const pace = controls.getByRole('combobox', { name: '자동 진행 배속', exact: true });
  const toggle = controls.getByRole('button', { name: '자동 진행 시작', exact: true }),
    stop = controls.getByRole('button', { name: '자동 진행 정지', exact: true }),
    notifications = page.getByTestId('communications-button');
  await settle(page);
  const toggleBox = (await toggle.boundingBox())!;
  for (const control of [toggle, pace]) {
    const rect = (await control.boundingBox())!;
    expect(rect.width).toBeGreaterThanOrEqual(44);
    expect(rect.height).toBeGreaterThanOrEqual(44);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(360);
    expect(rect.y + rect.height).toBeLessThan(740);
    expect(rect.y).toBeCloseTo(toggleBox.y, 0);
    expect(rect.height).toBeCloseTo(toggleBox.height, 0);
  }
  await expect(notifications).toBeVisible();
  expect(await notifications.evaluate((element) => !!element.closest('header'))).toBe(true);
  const dateBox = (await date.boundingBox())!;
  expect(dateBox.y + dateBox.height).toBeLessThan(toggleBox.y);
  await expect(page.getByTestId('intervention-trigger')).toHaveCount(0);
  expect(toggleBox.y + toggleBox.height).toBeLessThanOrEqual(
    (await page.getByRole('navigation', { name: '모바일 게임 메뉴' }).boundingBox())!.y,
  );
  await expect(controls.getByRole('combobox', { name: '진행 모드', exact: true })).toHaveCount(0);
  const options = await selectOptions(pace);
  expect(options.map((option) => option.value)).toEqual(['x1', 'x2', 'x5', 'x10', 'max']);
  for (const [index, hint] of [
    '1초에 하루',
    '0.5초에 하루',
    '0.2초에 하루',
    '0.1초에 하루',
  ].entries())
    expect(options[index].label).toContain(hint);
  await expect(pace).toHaveAttribute('data-value', 'x1');
  // Selecting a pace only sets the pace (→WEB-18): the date stays until play.
  await chooseOption(pace, 'x1');
  await page.waitForTimeout(1500);
  await expect(date).toHaveText('1930.08.01');
  // Play starts the clock. The owner's stop first shows the days computed ahead at the pace, at
  // most three at x1, and management stays locked until they are shown (→WEB-18/97).
  await toggle.click();
  await expect(page.getByRole('button', { name: /진행 방식 변경/ })).toBeDisabled();
  await expect(date).toHaveText('1930.08.02');
  await stop.click();
  await expect(page.getByRole('button', { name: /진행 방식 변경/ })).toBeEnabled();
  const stopped = await date.innerText();
  expect(['1930.08.02', '1930.08.03', '1930.08.04', '1930.08.05']).toContain(stopped);
  await page.waitForTimeout(1200);
  await expect(date).toHaveText(stopped);
  // x10 runs on to the eve of our first match, computing nothing past it, and the clock stops
  // there; choosing the pace alone leaves the date.
  await chooseOption(pace, 'x10');
  await expect(pace).toHaveAttribute('data-value', 'x10');
  await expect(date).toHaveText(stopped);
  await toggle.click();
  const eve = page.getByTestId('event-card');
  await expect(eve).toContainText('내일 경기');
  await expect(date).toHaveText('1930.08.07');
  await expect(toggle).toBeVisible();
  // The card decides the match only; whether eves stop lives in the intervention dialog (→WEB-71).
  await expect(eve.getByRole('checkbox')).toHaveCount(0);
  const eveDialog = page.getByRole('dialog', { name: 'NEXT MATCH', exact: true });
  await expect(eveDialog).toBeVisible();
  await eveDialog.getByRole('button', { name: '창 닫기', exact: true }).click();
  await expect(eve).toHaveCount(0);
  await page.getByTestId('event-pill').click();
  await expect(eveDialog).toBeVisible();
  for (const name of ['관전하기 ▶', '결과만 보고 계속']) {
    const action = eve.getByRole('button', { name, exact: true });
    await action.scrollIntoViewIfNeeded();
    const rect = await action.boundingBox();
    expect(rect!.height, name).toBeGreaterThanOrEqual(44);
    expect(rect!.x, name).toBeGreaterThanOrEqual(0);
    expect(rect!.x + rect!.width, name).toBeLessThanOrEqual(360);
    expect(rect!.y + rect!.height, name).toBeLessThanOrEqual(740);
  }
  await eve.getByRole('button', { name: '결과만 보고 계속', exact: true }).click();
  await expect(page.getByTestId('game-round')).toHaveText('1');
  await expect(eve).toContainText('내일 경기');
  await expect(toggle).toBeVisible();
});

for (const [width, height] of [
  [360, 740],
  [1280, 800],
]) {
  test(`an own match day at x10 passes at the pace without a hold or animation and without moving the controls ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await foundQuiet(page);
    // Without the match-eve stop, x10 runs straight into our first match day (→WEB-18).
    await configureResponsibilities(page, {
      responsibilities: { recruitment: 'delegated', sales: 'delegated' },
      observations: { matchEve: false },
    });
    const controls = page.getByRole('region', { name: '시즌 진행', exact: true });
    await chooseOption(
      controls.getByRole('combobox', { name: '자동 진행 배속', exact: true }),
      'x10',
    );
    await settle(page);
    // Play/pause, the pace dropdown, the mode change button, its text and the card never move.
    // Home's first line names the next fixture (→WEB-11), so a new opponent may rewrap it once
    // the match day is shown: the card is held still from the season card's top, below the line.
    const pinned = [
      '[data-progress-mode]',
      '[data-testid="progression-mode"]',
      '[aria-label="자동 진행 배속"]',
      '[data-ui="season-transport"] [role="group"] > button',
      '[data-home-part="fixture"]',
    ];
    const boxes = () =>
      page.evaluate(
        (selectors) =>
          selectors.map((selector) => {
            const r = document.querySelector(selector)!.getBoundingClientRect();
            const top =
              selector === '[data-home-part="fixture"]'
                ? document.querySelector('[data-home-part="season-card"]')!.getBoundingClientRect()
                    .top
                : 0;
            return [r.x, r.y - top, r.width, r.height].map(Math.round);
          }),
        pinned,
      );
    const before = await boxes();
    const transport = (await controls.boundingBox())!;
    await controls.getByRole('button', { name: '자동 진행 시작', exact: true }).click();
    // Catch the frame our first match day is shown, then the frame the day after it is.
    const seen = await page.waitForFunction(
      (selectors) => {
        if (document.querySelector('[data-testid="game-round"]')?.textContent !== '1')
          return undefined;
        return {
          at: performance.now(),
          date: document.querySelector('[data-testid="game-date"]')?.textContent,
          boxes: selectors.map((selector) => {
            const r = document.querySelector(selector)!.getBoundingClientRect();
            const top =
              selector === '[data-home-part="fixture"]'
                ? document.querySelector('[data-home-part="season-card"]')!.getBoundingClientRect()
                    .top
                : 0;
            return [r.x, r.y - top, r.width, r.height].map(Math.round);
          }),
          transport: document.querySelector('[data-ui="season-transport"]')!.getBoundingClientRect()
            .height,
        };
      },
      pinned,
      { polling: 'raf', timeout: 20_000 },
    );
    const matchDay = (await seen.jsonValue())!;
    expect(matchDay.boxes).toEqual(before);
    expect(Math.round(matchDay.transport)).toBe(Math.round(transport.height));
    const next = await page.waitForFunction(
      (date) =>
        document.querySelector('[data-testid="game-date"]')?.textContent !== date
          ? performance.now()
          : 0,
      matchDay.date,
      { polling: 'raf', timeout: 20_000 },
    );
    // No ≥ 2 s hold: the next day follows within the pace and a step's own time, not a moment.
    expect((await next.jsonValue()) - matchDay.at).toBeLessThan(1500);
    await controls.getByRole('button', { name: '자동 진행 정지', exact: true }).click();
    expect(await boxes()).toEqual(before);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}

test('a hidden tab plays on like an idle game, names the date in its title, and can pause instead', async ({
  page,
}) => {
  await page.goto('/');
  const club = await startCareer(page);
  // Level 4 stops only for money, so a slow browser that reaches the first match plays it through.
  await chooseLevel(page, 4);
  const date = page.getByTestId('game-date');
  await page.getByRole('button', { name: '자동 진행 시작', exact: true }).click();
  await expect(date).toHaveText('1930.08.02');
  // Headless engines keep pages visible; exercise the real browser listener with its hidden input.
  const setHidden = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await setHidden(true);
  const hidden = await date.textContent();
  // The clock keeps its pace behind other windows and the tab title tells the date (→WEB-64).
  await expect(date).not.toHaveText(hidden!);
  await expect(page).toHaveTitle(new RegExp(`^▶ 1930년 \\d+월 \\d+일 · ${club}$`));
  await setHidden(false);
  await expect(page).toHaveTitle('Haeram — Football Archives');
  await expect(page.getByRole('button', { name: '자동 진행 정지', exact: true })).toBeVisible();

  // The owner may choose the old behaviour: hiding pauses ticks without ending the run.
  await page.getByRole('button', { name: '자동 진행 정지', exact: true }).click();
  const settings = await openSaveMenu(page);
  const background = settings
    .getByRole('region', { name: '게임 설정', exact: true })
    .getByRole('group', { name: '자동 모드의 백그라운드 진행', exact: true });
  await expect(
    background.getByRole('combobox', { name: '자리 비운 동안 진행 한도' }),
  ).toHaveAttribute('data-value', 'season');
  await background.getByLabel('부재 중에도 업무 계속').uncheck();
  await settings.getByRole('button', { name: '창 닫기', exact: true }).click();
  await page.getByRole('button', { name: '자동 진행 시작', exact: true }).click();
  await setHidden(true);
  // A day already being played when the tab hid still lands; after it the clock stays still.
  let paused = '';
  await expect
    .poll(
      async () => {
        const before = await date.textContent();
        await page.waitForTimeout(1200);
        paused = (await date.textContent())!;
        return paused === before;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  await expect(page.getByRole('button', { name: '자동 진행 정지', exact: true })).toBeVisible();
  await setHidden(false);
  await expect(date).not.toHaveText(paused);
  await page.getByRole('button', { name: '자동 진행 정지', exact: true }).click();
  await expect(page.getByRole('button', { name: '자동 진행 시작', exact: true })).toBeVisible();
});

test('a page that closed with the clock running plays the time away on return and sums it up', async ({
  page,
}) => {
  // The 30 days away are played in steps that end on news and match days, each one a worker
  // command that may wait behind a save (→SAVE-3/8): about a day a second on CI.
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await startCareer(page);
  await chooseLevel(page, 4);
  await expect(page.getByTestId('save-status')).toContainText('저장 완료');
  // The owner left the clock running at x1 and came back ten minutes later; the away limit is
  // a month, so 30 of the 600 owed days are played.
  const worldId = await page.evaluate(
    () =>
      (
        JSON.parse(localStorage.getItem('haeram-soccor:games')!) as {
          slots: ({ worldId: string } | null)[];
          active: number;
        }
      ).slots[0]!.worldId,
  );
  // Written as the next page starts, after the leaving page stored its own (stopped) clock.
  await page.addInitScript((worldId) => {
    localStorage.setItem(
      'haeram-soccor:background',
      JSON.stringify({ hidden: true, away: 'month' }),
    );
    const clocks = JSON.parse(localStorage.getItem('haeram-soccor:clock') || '{}');
    clocks[worldId] = {
      ...clocks[worldId],
      running: true,
      pace: 'x1',
      at: Date.now() - 600_000,
    };
    localStorage.setItem('haeram-soccor:clock', JSON.stringify(clocks));
  }, worldId);
  await page.reload();
  const summary = page.getByRole('dialog', { name: '자리를 비운 동안' });
  await expect(summary).toBeVisible({ timeout: 120_000 });
  await expect(summary).toContainText('1930년 8월 1일 →');
  await expect(summary).toContainText(/\d+경기 · \d+승 \d+무 \d+패|경기 없음/);
  await expect(summary).toContainText('리그 순위');
  await expect(summary).toContainText('계속 진행 중');
  const days = Number((await summary.innerText()).match(/· (\d+)일/)![1]);
  expect(days).toBeGreaterThanOrEqual(30);
  expect(days).toBeLessThan(40);
  await summary.getByRole('button', { name: '확인', exact: true }).click();
  await expect(summary).toHaveCount(0);
  await expect(page.getByRole('button', { name: '자동 진행 정지', exact: true })).toBeVisible();
});

test('approvals waiting in the 결재함 never stop manual progression (→WEB-42)', async ({
  page,
}) => {
  await foundQuiet(page);
  // Keep the original owner, seed and natural Aug3 draw. An actual Spanish buyer needs an
  // MF after two of its current players move to another real Spanish club; the ordinary market
  // then creates the one owner-held offer, with its untouched Aug8 deadline, from whichever club
  // its pull market picks. The owner holds sales and recruitment only in manual mode (→WEB-120),
  // whose entry gives back a new game's manual choices; the rest stay with the staff.
  await configureResponsibilities(page, {
    responsibilities: {
      manager: 'delegated',
      contracts: 'delegated',
      sales: 'direct',
      recruitment: 'direct',
    },
    mode: 'manual',
    observations: { matchEve: true, windowOpen: false },
  });
  const prepared = await exportWorld(page);
  expect(prepared.year).toBe(1930);
  expect(prepared.calendar!.day).toBe(0);
  expect(prepared.playerClub).toBe('ENG:0:0:12');
  expect(pendingDecisions(prepared)).toEqual([]);
  const buyer = prepared.clubs.find((c) => c.id === 'ESP:0:0:18')!;
  const destination = prepared.clubs.find((c) => c.id === 'ESP:0:0:0')!;
  for (const id of ['ESP:0:0:18:p:14:107', 'ESP:0:0:18:p:6:108']) {
    const player = prepared.squads![buyer.id]!.find((p) => p.id === id)!;
    expect(player?.status).toBe('active');
    retainPerson(prepared, player, buyer.id);
    openEmployment(prepared, player.id, 'player', buyer.id);
    movePerson(prepared, player, destination.id);
    expect(prepared.people![id]!.club).toBe(destination.id);
  }
  const target = prepared.players.find((p) => p.id === 'ENG:0:0:12:p:16:108')!;
  expect(npcOffer(prepared, buyer, target, clubOf(prepared), '4131020')).toBeDefined();
  expect(pendingDecisions(prepared)).toEqual([]);
  validateWorld(prepared);
  await importPreparedCareer(page, prepared);
  const clock = page.getByRole('region', { name: '시즌 진행', exact: true });
  const next = clock.getByRole('button', { name: '다음 이벤트', exact: true }),
    date = page.getByTestId('game-date');
  // Office work waits behind the office entrance's count, never as a home card (→WEB-39/100).
  const waiting = page
    .getByTestId('club-hub')
    .locator('[data-home-part="office"] [data-ui="count"]');
  // Every date the calendar shows from here on, with whether the entrance's count stood and how
  // many event cards the page held, so the step is read whatever the runner's pace.
  type ShownDay = { date: string; waiting: boolean; cards: number };
  await page.evaluate(() => {
    const days: ShownDay[] = [];
    Object.assign(window, { shownDays: days });
    const read = () => {
      const day = {
        date: document.querySelector('[data-testid="game-date"]')?.textContent ?? '',
        waiting: !!document.querySelector(
          '[data-testid="club-hub"] [data-home-part="office"] [data-ui="count"]',
        ),
        cards: document.querySelectorAll('[data-testid="event-card"]').length,
      };
      const last = days.at(-1);
      if (
        !last ||
        last.date !== day.date ||
        last.waiting !== day.waiting ||
        last.cards !== day.cards
      )
        days.push(day);
    };
    read();
    new MutationObserver(read).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  await next.click();
  const eve = '1930.08.07';
  await expect(matchReport(page)).toBeVisible({ timeout: 60000 });
  await expect(date).toHaveText(eve);
  await expect(waiting).toHaveText('1');
  await expect(page.getByTestId('event-card')).toHaveCount(1);
  await expect(matchReport(page).getByTestId('event-card')).toContainText('내일 경기');
  // The one step passed every day the offer waited (it came on 3 August, read below), without
  // stopping for it or showing it as a home card; it stopped for the match eve alone, where the
  // office's count first stood (→WEB-42/83).
  const shown = await page.evaluate(
    () => (window as unknown as { shownDays: ShownDay[] }).shownDays,
  );
  expect([...new Set(shown.filter((day) => day.waiting).map((day) => day.date))]).toEqual([eve]);
  expect(shown.filter((day) => day.cards > 0 && day.date !== eve)).toEqual([]);
  // Dismissing the report hides it and advances nothing (→WEB-42).
  await dismissMatchReport(page);
  await expect(next).toBeEnabled();
  await expect(date).toHaveText(eve);
  const observed = await exportWorld(page);
  const pending = pendingDecisions(observed);
  expect(pending).toHaveLength(1);
  const offered = observed.bids!.find((bid) => bid.id === pending[0]!.ref);
  expect(offered).toMatchObject({
    direction: 'in',
    playerId: target.id,
    year: 1930,
    day: 2,
    due: 7,
    status: 'pending',
    // His value at our division on the 0.8.13 wage curve (→CLUB-25), the bid's drawn share of it.
    fee: '4131020',
  });
  // The pull market picks the bidder among every club that needs him (0.8.11), so the offer is
  // read from the world: another real club's, never our own.
  expect(observed.clubs.some((club) => club.id === offered!.club)).toBe(true);
  expect(offered!.club).not.toBe(observed.playerClub);
  // The controller's 결재함 counts the same work as the entrance and opens the office's queue
  // (→WEB-18/100).
  const inbox = clock.getByTestId('approval-inbox');
  await expect(inbox).toHaveAttribute('aria-label', '결재함 · 대기 1건');
  await inbox.click();
  await expect(approvalQueue(page)).toBeVisible();
  await expect(approvalRows(page)).toHaveCount(1);
  await expect(approvalRows(page).first().getByTestId('approval-deadline')).toHaveText(
    /^(D-[1-7]|지연 \d+일)$/,
  );
  // The queue follows the days the owner steps through: its rows count their waiting days down,
  // or leave when their own course closes them, nothing answered for him (→WEB-42/100). The
  // queue is a modal over the controller, so the step starts before it opens again.
  const read = () =>
    approvalRows(page).evaluateAll((rows) => rows.map((row) => row.textContent).join('|'));
  const before = await read();
  await leaveOffice(page);
  // Without the eve report the step plays through the match day to its result.
  await configureResponsibilities(page, { observations: { matchEve: false } });
  await next.click();
  await expect(date).not.toHaveText(eve);
  await inbox.click();
  await expect.poll(read, { timeout: 30000 }).not.toBe(before);
  await expect(approvalQueue(page)).toBeVisible();
  await leaveOffice(page);
  await expect(next).toBeEnabled();
});

test('restored match eve uses actual match actions instead of acknowledging the observation', async ({
  page,
}) => {
  const w = careerWorld({ country: 'ENG', seed: 'restored-eve' });
  for (const key of Object.keys(w.settings!.responsibilities) as (keyof NonNullable<
    typeof w.settings
  >['responsibilities'])[])
    w.settings!.responsibilities[key] = 'delegated';
  advanceDays(w, 6, undefined, false);
  await importResponsibilityCareer(page, w);
  const card = page.getByTestId('event-card');
  await expect(card).toContainText('내일 경기');
  await expect(card.getByRole('button', { name: '관전하기 ▶', exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: '확인', exact: true })).toHaveCount(0);
  await card.getByRole('button', { name: '결과만 보고 계속', exact: true }).click();
  await expect(page.getByTestId('game-round')).toHaveText('1');
});

for (const themeId of ['standard', 'pixel']) {
  test(`${themeId} mode shortcut confirms, cancels and remembers both directions without advancing`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(
      (themeId) =>
        localStorage.setItem(
          'haeram-soccor:presentation',
          JSON.stringify({ themeId, localeId: 'ko-KR' }),
        ),
      themeId,
    );
    await foundQuiet(page);
    const date = page.getByTestId('game-date');
    const before = await date.innerText();
    const shortcut = page.getByRole('button', { name: /진행 방식 변경/ });
    const modeLabel = page.getByTestId('progression-mode');
    const modeGeometry = async () => ({
      button: await shortcut.boundingBox(),
      label: await modeLabel.boundingBox(),
    });
    const beforeMode = await modeGeometry();
    expect(beforeMode.label!.x).toBeGreaterThan(beforeMode.button!.x);
    expect(beforeMode.label!.x + beforeMode.label!.width).toBeLessThanOrEqual(
      beforeMode.button!.x + beforeMode.button!.width,
    );
    await expect(shortcut).toHaveAttribute('data-ui', 'primary');
    const dialog = page.getByRole('dialog', { name: '게임 진행 방식이 변경됩니다.', exact: true });
    await shortcut.click();
    // Manual mode gives the owner back a new game's own choices (→WEB-45/120), named before he
    // confirms.
    await expect(dialog).toContainText(
      '수동 모드로 바꾸면 경기 전날 보고를 켜고, 업무 위임 설정을 자동 모드 전의 선택으로 되돌립니다.',
    );
    await expect(dialog.getByTestId('mode-switch-responsibilities')).toHaveText(
      '다시 직접 결재할 업무: 감독 인사 · 선수 계약 · 선수 영입 · 선수 매각',
    );
    await dialog.getByRole('checkbox', { name: '다시 보지 않기' }).check();
    await dialog.getByRole('button', { name: '취소', exact: true }).click();
    await expect(page.getByTestId('progression-mode')).toHaveText('AUTO');
    await shortcut.click();
    await expect(dialog.getByRole('checkbox')).not.toBeChecked();
    await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button', { name: '수동 모드로 변경', exact: true }).click();
    await expect(page.getByTestId('progression-mode')).toHaveText('MANUAL');
    // The shortcut is as wide as its word, AUTO or MANUAL, with the label inside it.
    const afterMode = await modeGeometry();
    expect(afterMode.label!.x).toBeGreaterThan(afterMode.button!.x);
    expect(afterMode.label!.x + afterMode.label!.width).toBeLessThanOrEqual(
      afterMode.button!.x + afterMode.button!.width,
    );
    await expect(date).toHaveText(before);
    await expect(page.getByRole('button', { name: '다음 이벤트', exact: true })).toBeVisible();
    // The mode shortcut shows the switch itself; no outcome card or toast follows (→WEB-36).
    await expect(page.getByTestId('action-outcome')).toHaveCount(0);
    await shortcut.click();
    await expect(page.getByTestId('progression-mode')).toHaveText('AUTO');
    await expect(dialog).toHaveCount(0);
    await expect(date).toHaveText(before);
    await expect(page.getByRole('button', { name: '자동 진행 시작', exact: true })).toBeVisible();
    await expect(page.getByTestId('save-status')).toContainText('저장 완료');
    await page.reload();
    await shortcut.click();
    await expect(page.getByTestId('progression-mode')).toHaveText('MANUAL');
    await expect(dialog).toHaveCount(0);
    await expect(date).toHaveText(before);
  });
}

for (const width of [390]) {
  test(`office bulk report choices include observations and preserve mode ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const w = careerWorld({ country: 'ENG', seed: 'office-bulk' });
    for (const key of Object.keys(w.settings!.responsibilities) as (keyof NonNullable<
      typeof w.settings
    >['responsibilities'])[])
      w.settings!.responsibilities[key] = 'delegated';
    w.settings!.mode = 'manual';
    w.settings!.observations = { matchEve: true, windowOpen: true };
    await importResponsibilityCareer(page, w);
    // Reading the overview retains the current calendar date (→WEB-39).
    const date = await page.getByTestId('game-date').innerText();
    const office = await openOffice(page);
    const bulk = office.getByRole('group', { name: '전체 보고·위임 설정', exact: true });
    const rows = office.getByRole('region', { name: '보고·위임 설정', exact: true });
    const allDelegated = bulk.getByRole('button', { name: '전체 자동', exact: true });
    const report = rows.getByRole('group', { name: '경기 전날 보고', exact: true });
    const delegatedDialog = page.getByRole('dialog', {
      name: '자동으로 처리하겠습니다.',
      exact: true,
    });
    // Business already matches: the confirmation must still include both changed reports.
    await allDelegated.click();
    await expect(delegatedDialog).toContainText('경기 전날 보고');
    await expect(delegatedDialog).toContainText('이적시장 개장 보고');
    await expect(delegatedDialog).toContainText('스태프가 경기를 치르고');
    await delegatedDialog.getByRole('button', { name: '취소', exact: true }).click();
    await expect(report.getByRole('button', { name: '보고받기', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(allDelegated).toHaveAttribute('aria-pressed', 'false');
    await allDelegated.click();
    // The outgoing layer must never reappear after a paint without it. Track both the live
    // dialog and its detached exit copy, which inherits this attribute.
    await delegatedDialog.evaluate((dialog) => {
      const layer = dialog.parentElement!;
      layer.setAttribute('data-office-exit', '');
      const samples: boolean[] = [];
      let goneAt: number | undefined;
      const target = window as typeof window & { officeExitFrames?: Promise<boolean[]> };
      target.officeExitFrames = new Promise((resolve) => {
        const frame = () => {
          const present = !!document.querySelector('[data-office-exit]');
          samples.push(present);
          if (present) goneAt = undefined;
          else goneAt ??= performance.now();
          if (goneAt !== undefined && performance.now() - goneAt >= 300) resolve(samples);
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
    });
    await delegatedDialog.getByRole('button', { name: '자동으로 맡기기', exact: true }).click();
    const frames = await page.evaluate(
      () => (window as typeof window & { officeExitFrames: Promise<boolean[]> }).officeExitFrames,
    );
    const gone = frames.indexOf(false);
    expect(gone).toBeGreaterThanOrEqual(0);
    expect(frames.slice(gone)).not.toContain(true);
    await expect(rows.locator('button[aria-pressed="true"]')).toHaveText([
      ...Array(2).fill('위임'),
      ...Array(7).fill('자동'),
    ]);
    await expect(allDelegated).toHaveAttribute('aria-pressed', 'true');
    await bulk.getByRole('button', { name: '전체 직접', exact: true }).click();
    const reportDialog = page.getByRole('dialog', { name: '직접 결재하겠습니다.', exact: true });
    await expect(reportDialog).toContainText('경기 전날 보고');
    await expect(reportDialog).toContainText('선수 영입');
    await reportDialog.getByRole('button', { name: '직접 결재하기', exact: true }).click();
    await expect(rows.locator('button[aria-pressed="true"]')).toHaveText([
      ...Array(2).fill('보고받기'),
      ...Array(7).fill('직접'),
    ]);
    await expect(bulk.getByRole('button', { name: '전체 직접', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    // Outside the office the mode and the calendar stand as they were.
    await leaveOffice(page);
    await expect(page.getByRole('region', { name: '시즌 진행', exact: true })).toContainText(
      'MANUAL',
    );
    await expect(
      page
        .getByRole('region', { name: '시즌 진행', exact: true })
        .getByRole('button', { name: '진행 방식 변경', exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId('game-date')).toHaveText(date);
    await expect(page.getByTestId('save-status')).toContainText('저장 완료');
    await page.reload();
    await openOffice(page);
    await expect(rows.locator('button[aria-pressed="true"]')).toHaveText([
      ...Array(2).fill('보고받기'),
      ...Array(7).fill('직접'),
    ]);
    await leaveOffice(page);
    await expect(page.getByRole('region', { name: '시즌 진행', exact: true })).toContainText(
      'MANUAL',
    );
    await expect(
      page
        .getByRole('region', { name: '시즌 진행', exact: true })
        .getByRole('button', { name: '진행 방식 변경', exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId('game-date')).toHaveText(date);
  });
  test(`office authority confirmation and pending handover ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const w = pendingAcquisitionCareer();
    await importResponsibilityCareer(page, w);
    const office = await openOffice(page);
    await expect(page.getByRole('dialog', { name: '위임 설정', exact: true })).toBeVisible();
    const recruitment = office.getByRole('article', { name: '선수 영입', exact: true });
    const director = recruitment.getByRole('button', { name: /^단장 / });
    await director.click();
    await expect(page.getByRole('dialog', { name: '현재 단장', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(director).toBeFocused();
    const choice = office.getByRole('group', { name: '선수 영입', exact: true });
    await choice.getByRole('button', { name: '자동', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '자동으로 처리하겠습니다.', exact: true });
    await expect(dialog.locator('[data-facility-art="staff"]')).toBeVisible();
    await expect(dialog.getByRole('region', { name: '대기 업무 이관 미리보기' })).toContainText(
      '선수 영입',
    );
    await dialog.getByRole('button', { name: '취소', exact: true }).click();
    await expect(choice.getByRole('button', { name: '직접', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await choice.getByRole('button', { name: '자동', exact: true }).click();
    await dialog.getByRole('button', { name: '자동으로 맡기기', exact: true }).click();
    await expect(choice.getByRole('button', { name: '자동', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // The changed choice is the feedback; a settings change shows no card or toast (→WEB-36).
    await expect(page.getByTestId('action-outcome')).toHaveCount(0);
    await choice.getByRole('button', { name: '직접', exact: true }).click();
    const direct = page.getByRole('dialog', { name: '직접 결재하겠습니다.', exact: true });
    await expect(direct.locator('[data-facility-art="manager"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(choice.getByRole('button', { name: '자동', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}
test('manual can keep match eve disabled and stop at the next result', async ({ page }) => {
  await foundQuiet(page);
  await chooseLevel(page, 4);
  await configureResponsibilities(page, { mode: 'manual' });
  await configureResponsibilities(page, { observations: { matchEve: false } });
  await page.getByRole('button', { name: '다음 이벤트', exact: true }).click();
  await expect(page.getByTestId('game-round')).toHaveText('1');
  await expect(page.getByRole('dialog', { name: 'NEXT MATCH', exact: true })).toHaveCount(0);
  const office = await openOffice(page);
  await expect(
    office
      .getByRole('group', { name: '경기 전날 보고', exact: true })
      .getByRole('button', { name: '위임', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('save-status')).toContainText('저장 완료');
  await page.reload();
  await openOffice(page);
  await expect(office).toBeVisible();
  await leaveOffice(page);
  await expect(page.getByRole('region', { name: '시즌 진행', exact: true })).toContainText(
    'MANUAL',
  );
  await expect(
    page
      .getByRole('region', { name: '시즌 진행', exact: true })
      .getByRole('button', { name: '진행 방식 변경', exact: true }),
  ).toBeVisible();
});

for (const themeId of ['standard']) {
  test(`${themeId} dismissed NEXT MATCH reopens without settling until an explicit choice`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(
      (themeId) =>
        localStorage.setItem(
          'haeram-soccor:presentation',
          JSON.stringify({ themeId, localeId: 'ko-KR' }),
        ),
      themeId,
    );
    await foundQuiet(page);
    await chooseLevel(page, 4);
    await configureResponsibilities(page, { mode: 'manual' });
    await page.getByRole('button', { name: '다음 이벤트', exact: true }).click();
    const report = page.getByRole('dialog', { name: 'NEXT MATCH', exact: true });
    await expect(report).toBeVisible();
    const date = await page.getByTestId('game-date').innerText();
    const fixture = await report.getByRole('heading', { level: 3 }).innerText();
    const round = await page.getByTestId('game-round').innerText();
    for (let reopen = 0; reopen < 2; reopen++) {
      await report.getByRole('button', { name: '창 닫기', exact: true }).click();
      await expect(report).toHaveCount(0);
      await expect(page.getByText('NEXT MATCH · 보고 확인', { exact: true })).toHaveCount(0);
      await expect(page.getByTestId('game-date')).toHaveText(date);
      await page.getByRole('button', { name: '다음 이벤트', exact: true }).click();
      await expect(report).toBeVisible();
      await expect(report.getByRole('heading', { level: 3 })).toHaveText(fixture);
      await expect(page.getByTestId('game-date')).toHaveText(date);
      await expect(page.getByTestId('game-round')).toHaveText(round);
    }
    await report.getByRole('button', { name: '결과만 보고 계속', exact: true }).click();
    await expect(page.getByTestId('game-round')).toHaveText('1');
    await expect(report).toHaveCount(0);
    await expect(page.getByRole('button', { name: '다음 이벤트', exact: true })).toBeVisible();
  });
}
