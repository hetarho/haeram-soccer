import { expect, it } from 'vitest';
import { emptyPlayerDetail, M, PD } from '../../../contracts/src/detail';
import { zeroMetrics } from '../primitives';
import { calculateMatchRating } from './rating';

it('weights own-box wins for a defender and adds a bounded allowance for reading the play', () => {
  const metrics = zeroMetrics();
  const detail = emptyPlayerDetail();
  metrics[M.minutes] = 90;
  metrics[M.tackles] = 6;
  metrics[M.interceptions] = 4;
  detail[PD.keyPasses] = 1;
  detail[PD.xa] = 15;
  detail[PD.lineBreakingPasses] = 1;

  expect(calculateMatchRating(metrics, detail, 2, { DF: 90 }, 0.5)).toBe(99);
  expect(calculateMatchRating(metrics, detail, 2, { DF: 90 }, 0.9)).toBe(100);
  expect(calculateMatchRating(metrics, detail, 0, { DF: 90 }, 0.5)).toBe(88);
});

it('rewards successful take-ons and the quality of chances created, and debits failed take-ons', () => {
  const metrics = zeroMetrics();
  const detail = emptyPlayerDetail();
  metrics[M.minutes] = 90;
  detail[PD.takeOns] = 4;
  const failed = calculateMatchRating(metrics, detail, 0, { MF: 90 }, 0.5)!;
  metrics[M.dribbles] = 4;
  const successful = calculateMatchRating(metrics, detail, 0, { MF: 90 }, 0.5)!;
  detail[PD.keyPasses] = 2;
  detail[PD.lineBreakingPasses] = 3;
  const created = calculateMatchRating(metrics, detail, 0, { MF: 90 }, 0.5)!;
  detail[PD.xa] = 85;
  const dangerous = calculateMatchRating(metrics, detail, 0, { MF: 90 }, 0.5)!;
  expect(successful).toBeGreaterThan(failed);
  expect(created).toBeGreaterThan(successful);
  expect(dangerous).toBeGreaterThan(created);
});

it('weights saves by time in the keeper slot and counts extra time as actual minutes', () => {
  const metrics = zeroMetrics();
  const detail = emptyPlayerDetail();
  metrics[M.minutes] = 120;
  metrics[M.saves] = 5;
  expect(calculateMatchRating(metrics, detail, 0, { GK: 120 }, 0.5)).toBe(75);
  expect(calculateMatchRating(metrics, detail, 0, { GK: 60, FW: 60 }, 0.5)).toBe(69);
  expect(calculateMatchRating(metrics, detail, 0, { FW: 120 }, 0.5)).toBe(66);
});

it('counts a late goal without per-90 extrapolation and charges a dismissal only once', () => {
  const metrics = zeroMetrics();
  const detail = emptyPlayerDetail();
  expect(calculateMatchRating(metrics, detail, 0, {}, 1)).toBeUndefined();
  metrics[M.minutes] = 9;
  metrics[M.goals] = 1;
  metrics[M.onTarget] = 1;
  expect(calculateMatchRating(metrics, detail, 0, { FW: 9 }, 0.5)).toBe(74);
  detail[PD.yellowCards] = 1;
  expect(calculateMatchRating(metrics, detail, 0, { FW: 9 }, 0.5)).toBe(72);
  detail[PD.redCards] = 1;
  detail[PD.yellowCards] = 2;
  expect(calculateMatchRating(metrics, detail, 0, { FW: 9 }, 0.5)).toBe(65);
  detail[PD.yellowCards] = 0;
  expect(calculateMatchRating(metrics, detail, 0, { FW: 9 }, 0.5)).toBe(65);
});

it('gives decisive goals more separation than an assist on identical routine play', () => {
  const metrics = zeroMetrics();
  const detail = emptyPlayerDetail();
  metrics[M.minutes] = 90;
  metrics[M.dribbles] = 3;
  metrics[M.tackles] = 1;
  detail[PD.takeOns] = 3;
  detail[PD.keyPasses] = 1;
  detail[PD.xa] = 20;

  const quiet = calculateMatchRating(metrics, detail, 0, { FW: 90 }, 0.75)!;
  metrics[M.goals] = metrics[M.onTarget] = 1;
  const oneGoal = calculateMatchRating(metrics, detail, 0, { FW: 90 }, 0.75)!;
  metrics[M.goals] = metrics[M.onTarget] = 2;
  const twoGoals = calculateMatchRating(metrics, detail, 0, { FW: 90 }, 0.75)!;
  metrics[M.goals] = metrics[M.onTarget] = 3;
  const hatTrick = calculateMatchRating(metrics, detail, 0, { FW: 90 }, 0.75)!;
  metrics[M.goals] = 0;
  metrics[M.onTarget] = 0;
  metrics[M.assists] = 1;
  const assist = calculateMatchRating(metrics, detail, 0, { FW: 90 }, 0.75)!;

  expect(quiet).toBeGreaterThanOrEqual(62);
  expect(quiet).toBeLessThanOrEqual(68);
  expect(twoGoals).toBeGreaterThanOrEqual(85);
  expect(hatTrick).toBeGreaterThanOrEqual(90);
  expect(assist).toBeGreaterThan(quiet);
  expect(oneGoal).toBeGreaterThan(assist);
  expect(twoGoals).toBeGreaterThan(oneGoal);
  expect(hatTrick).toBeGreaterThan(twoGoals);
});

it('clamps extreme scores to the scale', () => {
  const metrics = zeroMetrics();
  const detail = emptyPlayerDetail();
  metrics[M.minutes] = 90;
  metrics[M.goals] = metrics[M.onTarget] = metrics[M.dribbles] = metrics[M.tackles] = 20;
  detail[PD.takeOns] = detail[PD.keyPasses] = 20;
  expect(calculateMatchRating(metrics, detail, 10, { DF: 90 }, 1)).toBe(100);
  detail[PD.yellowCards] = 100;
  expect(calculateMatchRating(metrics, detail, 10, { DF: 90 }, 1)).toBe(10);
});
