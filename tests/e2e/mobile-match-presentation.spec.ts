import { watchNext } from './watch';
import {
  advanceToNextMatch,
  manualSettings,
  stagedPlayback,
} from '../../packages/engine/src/testing';
import { expect, test, type Page } from '@playwright/test';
import { careerWorld } from '../../packages/engine/src/career.testkit';
import { importResponsibilityCareer } from './responsibility-fixtures';
import { configureResponsibilities } from './events';
import { expectBallSideScoreboard, horizontalOverflow } from './layout';
import { readPresentationBaselines } from '../fixtures/presentation';
import { GOAL_FEEDBACK_CONFIG } from '../../apps/web/src/features/match-viewer/lib/goalFeedback';
import {
  deadBallBeats,
  presentationMs,
  runningLength,
  WATCH_MINUTE_MS,
} from '../../apps/web/src/entities/match/lib/presentationClock';
import { textContrast } from './contrast';

const defaultThemeId = readPresentationBaselines().themeEntry.id;

for (const { id: themeId } of readPresentationBaselines().themeRegistry.entries)
  test(`${themeId}: readable match tabs and aligned result icon`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((themeId) => {
      localStorage.setItem(
        'haeram-soccor:presentation',
        JSON.stringify({ localeId: 'ko-KR', themeId }),
      );
    }, themeId);
    await importResponsibilityCareer(page, goalWorld());
    await watchNext(page);
    const chart = page.getByRole('region', { name: '경기 흐름 그래프', exact: true });
    await expect(chart).toBeVisible();
    for (const tab of await chart.getByRole('tab').all()) {
      await tab.click();
      for (const label of await chart.getByRole('tab').all())
        expect((await label.evaluate(textContrast)).ratio).toBeGreaterThanOrEqual(4.5);
    }
    const difference = await page
      .getByTestId('match-next-action')
      .locator('b')
      .evaluate((label) => {
        const text = [...label.childNodes].find((node) => node.nodeType === Node.TEXT_NODE)!;
        const range = document.createRange();
        range.selectNode(text);
        const copy = range.getBoundingClientRect();
        const icon = label.querySelector('[data-pixel-icon]')!.getBoundingClientRect();
        return Math.abs(copy.y + copy.height / 2 - icon.y - icon.height / 2);
      });
    expect(difference).toBeLessThanOrEqual(3);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  });

// No CSS rule falls between 360 and 390 px on the match screen; each width already steps
// through 844, 740 and 920 px of height (T786).
for (const width of [360]) {
  test(`fixed pitch ratio ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const world = careerWorld({ country: 'ENG', seed: 'mobile-pitch' });
    world.settings!.responsibilities.sales = 'delegated';
    await importResponsibilityCareer(page, world);
    const date = await page.getByTestId('game-date').boundingBox();
    const pace = await page
      .getByRole('combobox', { name: '자동 진행 배속', exact: true })
      .boundingBox();
    expect(date!.width).toBeGreaterThan(0);
    expect(date!.x + date!.width).toBeLessThanOrEqual(width);
    // Calendar metadata sits in its framed header above the content; transport has its own
    // bottom row.
    expect(date!.y + date!.height).toBeLessThanOrEqual(pace!.y);
    await watchNext(page);
    const canvas = page.getByLabel('22명의 선수와 공으로 표현하는 경기');
    await expect(canvas).toBeVisible();
    for (const height of [844, 740, 920]) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() =>
          canvas.evaluate((node) => {
            const rect = node.getBoundingClientRect();
            return rect.width / rect.height;
          }),
        )
        .toBeCloseTo(1.9, 2);
      const action = page.getByTestId('match-next-action');
      await expect(action).toBeInViewport();
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    }
  });
}

test('mobile result-only continuation preserves the exiting card position', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 390, height: 844 });
  const world = careerWorld({ country: 'ENG', seed: 'intervention-levels' });
  const settings = world.settings!;
  settings.mode = 'manual';
  settings.observations.windowOpen = false;
  for (const key of Object.keys(
    settings.responsibilities,
  ) as (keyof typeof settings.responsibilities)[])
    settings.responsibilities[key] = 'delegated';
  // These are the owner's manual choices, not a new game's kept aside: the switch to automatic
  // keeps them and the switch back restores them (→WEB-120).
  delete settings.manualResponsibilities;
  await importResponsibilityCareer(page, world);
  await configureResponsibilities(page, { mode: 'automatic' });
  await expect(page.getByRole('button', { name: '자동 진행 시작', exact: true })).toBeVisible();
  await configureResponsibilities(page, { mode: 'manual' });
  await expect(page.getByRole('button', { name: '다음 이벤트', exact: true })).toBeVisible();
  for (let round = 0; round < 2; round++) {
    await page.getByRole('button', { name: '다음 이벤트', exact: true }).click();
    const card = page.getByTestId('event-card').filter({ hasText: '내일 경기' });
    await expect(card).toBeVisible();
    await card.evaluate(async (node) => {
      await Promise.all(node.getAnimations().map((animation) => animation.finished));
      const rect = node.getBoundingClientRect();
      const className = node.className;
      const samples: { x: number; y: number; width: number; height: number }[] = [];
      const observer = new MutationObserver((records) => {
        for (const record of records)
          for (const added of record.addedNodes)
            if (
              added instanceof HTMLElement &&
              added.className === className &&
              added.getAttribute('aria-hidden') === 'true'
            ) {
              const bounds = added.getBoundingClientRect();
              samples.push({
                x: bounds.x,
                y: bounds.y,
                width: bounds.width,
                height: bounds.height,
              });
            }
      });
      observer.observe(document.body, { childList: true });
      Object.assign(window, {
        exitGeometry: {
          before: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
          samples,
        },
        exitObserver: observer,
      });
    });
    await card.getByRole('button', { name: '결과만 보고 계속', exact: true }).click();
    await expect(page.getByTestId('event-group')).toHaveCount(0);
    const geometry = await page.evaluate(() => {
      const state = window as unknown as {
        exitGeometry: { before: Record<string, number>; samples: Record<string, number>[] };
        exitObserver: MutationObserver;
      };
      state.exitObserver.disconnect();
      return state.exitGeometry;
    });
    expect(geometry.samples).toHaveLength(1);
    for (const [key, value] of Object.entries(geometry.before))
      expect(Math.abs(geometry.samples[0][key] - value), key).toBeLessThan(2);
    await expect(page.getByRole('button', { name: '다음 이벤트', exact: true })).toBeEnabled();
  }
});

/** An early home goal for presentation checks; later goals follow the current model. */
function goalWorld() {
  // The seeded record opens with a home goal at 4′ and holds five goals with full staged build-ups.
  // scripts/find-goal-seeds.ts verifies the same scene as goal-replay.spec.ts.
  const world = careerWorld({ country: 'ENG', seed: 'goal-feedback-8' });
  // The scene was found with a new game's own choices held by the owner (→WEB-45), which he holds
  // only in manual mode (→WEB-120): with every responsibility delegated the match plays otherwise.
  world.settings = manualSettings();
  world.settings.responsibilities.sales = 'delegated';
  return world;
}

type Box = { x: number; y: number; width: number; height: number };
/** A GOAL cue as the page read it once its entrance settled, still inside the hold. */
type CueLook = {
  text: string;
  shown: boolean;
  box: Box;
  canvas?: Box;
  emphasis?: string;
  pulse?: string;
};

/**
 * Counts every GOAL cue the page mounts, so a rerender that repeated one would show, and records
 * the presented minute each cue opened on and any change of it while a cue still shows. The goal
 * hold is one real second, shorter than a few test steps, so only the page itself can watch it:
 * it also reads each cue once its entrance settles, with the pitch and the scoreboard's emphasis.
 */
async function countCues(page: Page) {
  await page.evaluate(() => {
    const cues: string[] = [];
    const looks: CueLook[] = [];
    const held: string[] = [];
    const moved: string[] = [];
    let minute: string | undefined;
    const box = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    const look = (cue: HTMLElement) => {
      const emphasis = document.querySelector<HTMLElement>(
        '[data-testid="match-score"] [data-testid="goal-score"]',
      );
      const canvas = document.querySelector(
        'canvas[aria-label="22명의 선수와 공으로 표현하는 경기"]',
      );
      looks.push({
        text: cue.textContent ?? '',
        shown: cue.isConnected,
        box: box(cue),
        canvas: canvas ? box(canvas) : undefined,
        emphasis: emphasis?.textContent ?? undefined,
        pulse: emphasis ? getComputedStyle(emphasis).animationName : undefined,
      });
    };
    new MutationObserver((records) => {
      for (const record of records)
        for (const added of record.addedNodes)
          if (added instanceof HTMLElement && added.dataset.testid === 'goal-cue') {
            cues.push(added.textContent ?? '');
            // A cue removed before its entrance ends cancels it and leaves no look.
            void Promise.all(added.getAnimations().map((animation) => animation.finished)).then(
              () => look(added),
              () => undefined,
            );
          }
      // The presented minute from the meta line (`3′ · …`), whatever the commentary last called.
      const shown = (
        document.querySelector('[data-ui="match-meta"] > span')?.textContent ?? ''
      ).split(' · ')[0]!;
      if (!document.querySelector('[data-testid="goal-cue"]')) minute = undefined;
      else if (minute === undefined) held.push((minute = shown));
      else if (shown !== minute) moved.push(`${minute} → ${shown}`);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    Object.assign(window, { goalCues: cues, goalCueLooks: looks, goalCueMinutes: { held, moved } });
  });
  return {
    cues: () => page.evaluate(() => (window as unknown as { goalCues: string[] }).goalCues),
    looks: () =>
      page.evaluate(() => (window as unknown as { goalCueLooks: CueLook[] }).goalCueLooks),
    minutes: () =>
      page.evaluate(
        () =>
          (window as unknown as { goalCueMinutes: { held: string[]; moved: string[] } })
            .goalCueMinutes,
      ),
  };
}

for (const viewport of [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
])
  test(`goal cue and ball ownership in the normal view at ${viewport.width}`, async ({ page }) => {
    // Verify the early home goal before entering the browser; later goals and added time come
    // from the current fixture, so a model revision cannot silently stale the UI expectations.
    test.slow();
    await page.emulateMedia({ reducedMotion: viewport.width === 390 ? 'reduce' : 'no-preference' });
    await page.setViewportSize(viewport);
    // Desktop watches in pixel; phones exercise the registered default theme.
    if (viewport.width === 1280)
      await page.addInitScript(() =>
        localStorage.setItem(
          'haeram-soccor:presentation',
          JSON.stringify({ localeId: 'ko-KR', themeId: 'pixel' }),
        ),
      );
    const world = goalWorld();
    // The settled record holds the goals and score; only the full-match budget at 360 reads the
    // staged frames, so only that case stages, still before the browser watch.
    const settled = advanceToNextMatch(structuredClone(world))!;
    const expected = settled.record;
    const frames = viewport.width === 360 ? stagedPlayback(settled).frames : [];
    const openingGoal = expected.highlights[0];
    expect(openingGoal).toMatchObject({ side: 0 });
    expect(openingGoal!.minute).toBeLessThanOrEqual(5);
    expect(expected.highlights.length).toBeGreaterThanOrEqual(3);
    await importResponsibilityCareer(page, world);
    await expect(page.locator('html')).toHaveAttribute(
      'data-theme',
      viewport.width === 1280 ? 'pixel' : defaultThemeId,
    );
    const cues = await countCues(page);
    await watchNext(page);
    // Every ownership state the scoreboard passes through, to show both sides take their turn.
    await page.getByTestId('match-score').evaluate((node) => {
      const states = new Set<string>();
      const read = () =>
        states.add(
          `${node.getAttribute('data-possession')}:${node.getAttribute('data-possession-side') ?? '-'}`,
        );
      read();
      new MutationObserver(read).observe(node, { attributes: true });
      Object.assign(window, { possessionStates: states });
    });
    // Ownership shows without match details or player inspection.
    await expect(page.getByRole('button', { name: '경기 상세', exact: true })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    // The side on the ball fills the scoreboard in its shirt (→WEB-95).
    await expect(page.getByTestId('match-score')).toHaveAttribute('data-ball-side', /^[01]$/, {
      timeout: 10_000,
    });
    await expectBallSideScoreboard(page);
    const boardBox = (await page.getByTestId('match-score').boundingBox())!;
    expect(boardBox.x).toBeGreaterThanOrEqual(0);
    expect(boardBox.x + boardBox.width).toBeLessThanOrEqual(viewport.width);
    const cue = page.getByTestId('goal-cue');
    // The hold lasts one real second, less than the steps below take on a slow runner (CI
    // 41524887826 measured a cue already gone): read the opening goal's cue as the page saw it.
    // With 1x in real time (→WEB-32) the match plays on to its early goal at 16x rather
    // than a minute at the default speed; on CI a frame advances the clock at most
    // FRAME_STEP_LIMIT_MS, and WebKit drew the 1280 pitch at about three frames a second there
    // (CI 43288257211): CI waits three times as long, as playwright.config scales every project's
    // budget.
    await page.getByRole('radio', { name: '16×', exact: true }).click();
    const cueWait = (openingGoal!.minute * WATCH_MINUTE_MS) / 16 + 3000;
    await expect
      .poll(async () => (await cues.looks()).length, {
        timeout: process.env.CI ? 3 * cueWait : cueWait,
      })
      .toBeGreaterThan(0);
    const [opening] = await cues.looks();
    expect(opening!.shown).toBe(true);
    expect(opening!.text).toContain('GOAL');
    expect(opening!.text).toContain('득점');
    const score = page.getByTestId('match-score').locator('strong');
    await expect(score).toHaveText('1 : 0');
    expect(opening!.emphasis).toBe('1');
    // Reduced motion keeps the same hold with a still emphasis.
    if (viewport.width === 390) expect(opening!.pulse).toBe('none');
    else expect(opening!.pulse).toMatch(/goal-pulse/);
    // The cue clears the corner controls.
    const { box: cueBox, canvas: pitch } = opening!;
    expect(cueBox.x).toBeGreaterThanOrEqual(pitch!.x);
    expect(cueBox.x + cueBox.width).toBeLessThanOrEqual(pitch!.x + pitch!.width);
    expect(cueBox.y).toBeGreaterThanOrEqual(pitch!.y);
    expect(cueBox.y + cueBox.height).toBeLessThanOrEqual(pitch!.y + pitch!.height);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    await expect(cue).toHaveCount(0, { timeout: 3000 });
    const canvasBox = (await page.getByLabel('22명의 선수와 공으로 표현하는 경기').boundingBox())!;
    // The presented goal can be replayed from a pitch corner (→WEB-105); the tactics matchup sits
    // beside the speeds above the pitch, clear of it.
    const replay = page.getByTestId('goal-replay-open');
    await expect(replay).toBeVisible();
    const replayBox = (await replay.boundingBox())!;
    const tacticsBox = (await page
      .getByTestId('match-theatre')
      .locator('[data-ui="match-tactics"]')
      .boundingBox())!;
    expect(replayBox.height).toBeGreaterThanOrEqual(44);
    expect(replayBox.x).toBeGreaterThanOrEqual(canvasBox.x);
    expect(replayBox.x + replayBox.width).toBeLessThanOrEqual(canvasBox.x + canvasBox.width);
    expect(tacticsBox.y + tacticsBox.height).toBeLessThanOrEqual(canvasBox.y);
    expect(replayBox.y + replayBox.height).toBeLessThanOrEqual(canvasBox.y + canvasBox.height);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    // The presented minute opened on the goal's and stayed put while the cue showed.
    expect(await cues.minutes()).toEqual({ held: [`${openingGoal!.minute}′`], moved: [] });
    await expect(score).toHaveText('1 : 0');
    if (viewport.width !== 360) return;
    // Include actual added time and every goal hold using the presentation clock's own rule.
    const restMs =
      presentationMs(0, runningLength(frames.length), 16, deadBallBeats(frames)) +
      expected.highlights.length * GOAL_FEEDBACK_CONFIG.holdMs +
      5000;
    test.info().setTimeout(test.info().timeout + restMs);
    await page.getByRole('radio', { name: '16×', exact: true }).click();
    await expect(page.getByText(/90(\+\d+)?′ ·.*경기 종료/)).toBeVisible({ timeout: restMs });
    await expect(score).toHaveText(`${expected.score.home} : ${expected.score.away}`);
    await expect(cue).toHaveCount(0);
    const seen = await cues.cues();
    expect(seen).toHaveLength(expected.highlights.length);
    expect(seen.every((text) => text.startsWith('GOAL'))).toBe(true);
    const states = await page.evaluate(() => [
      ...(window as unknown as { possessionStates: Set<string> }).possessionStates,
    ]);
    expect(states).toEqual(expect.arrayContaining(['carrier:0', 'carrier:1']));
  });
