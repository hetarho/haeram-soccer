import { describe, expect, it } from 'vitest';
import type { MatchRecord, World } from '../../../../../../packages/contracts/src/types';
import { MATERIAL_LAYOUT, REPORT_SLOTS } from '../../../../../../packages/engine/src/material';
import {
  dotRadius,
  missingMaterialMessageId,
  px,
  py,
  reportView,
  shotDots,
  shotTotals,
  sideReport,
} from './materialView';

/** A saved own match: the own club away, only its two lines kept, after the §9.4 layout. */
function savedRecord() {
  const report = new Array<number>(60).fill(0);
  const own = 30;
  report[own + REPORT_SLOTS.finalThirdEntries + 3] = 12;
  report[own + REPORT_SLOTS.finalThirdEntries + 2] = 4;
  report[own + REPORT_SLOTS.boxEntries + 3] = 5;
  report[own + REPORT_SLOTS.regains + 1] = 7;
  report[own + REPORT_SLOTS.losses + 0] = 3;
  report[own + REPORT_SLOTS.setPieceShots] = 2;
  report[own + REPORT_SLOTS.setPieceGoals] = 1;
  return {
    id: 'm',
    year: 1950,
    home: 'H',
    away: 'A',
    players: [
      { id: 'p1', metrics: [] },
      { id: 'p2', metrics: [] },
    ],
    lineCounts: [0, 2],
    material: {
      // Own goal by p1 (0.45 xG, header); opponent miss (0.05 xG, foot).
      shots: [1, 0, 950, 340, 45, 0, 1, 0, 3, 800, 200, 5, 3, 0],
      report,
    },
  } as unknown as MatchRecord;
}
const w = {
  playerClub: 'A',
  players: [
    { id: 'p1', name: 'Jack Smith' },
    { id: 'p2', name: 'Tom Brown' },
  ],
  history: [],
} as unknown as World;

describe('post-match material views', () => {
  it('uses the watched-state message for current-season and older matches', () => {
    expect(missingMaterialMessageId(1950, 1950)).toBe('copy.MatchMaterial.d59195b9a8');
    expect(missingMaterialMessageId(1949, 1950)).toBe('copy.MatchMaterial.d12e529078');
  });

  it('scales shot dots by xG', () => {
    const dots = shotDots(savedRecord(), w);
    expect(dots).toHaveLength(2);
    const goal = dots.find((d) => d.goal)!,
      miss = dots.find((d) => !d.goal)!;
    // The goal is drawn last, on top; its area grows with xG (0.45 against 0.05).
    expect(dots.at(-1)).toBe(goal);
    expect(goal.r).toBeGreaterThan(miss.r);
    expect(goal.r).toBeCloseTo(dotRadius(0.45));
    expect(dotRadius(0.4) - dotRadius(0)).toBeCloseTo(2 * (dotRadius(0.1) - dotRadius(0)));
    expect(goal).toMatchObject({ own: true, header: true, cx: px(95), cy: py(34) });
    expect(goal.label).toContain('Jack Smith');
    expect(goal.label).toContain('헤더');
    expect(miss).toMatchObject({ own: false, header: false });
    expect(miss.label).toContain('상대 선수');
  });

  it('keeps the recorded positions, outcomes, xG and identities in the source captions', () => {
    const record = savedRecord();
    const before = structuredClone(record);
    const [miss, goal] = shotDots(record, w);
    expect(miss).toMatchObject({
      label: '상대 선수 · 왼쪽 하프스페이스 박스 앞 · xG 0.05 · 빗나감',
      cx: px(80),
      cy: py(20),
      r: dotRadius(0.05),
    });
    expect(goal.label).toBe('Jack Smith · 페널티 스폿 부근 · xG 0.45 · 골 · 헤더');
    expect(shotTotals(record, 0)).toEqual({ shots: 1, goals: 0, xg: 0.05 });
    expect(shotTotals(record, 1)).toEqual({ shots: 1, goals: 1, xg: 0.45 });
    expect(record).toEqual(before);
  });

  it('builds report sentences with lane names', () => {
    const view = sideReport(savedRecord(), 1)!;
    expect(view.sentences).toContain('오른쪽 하프스페이스로 12번 진입했어요');
    expect(view.sentences).toContain('파이널 서드 진입은 모두 16번이에요');
    expect(
      view.sentences.some((line) => line.includes('오른쪽 하프스페이스로 가장 많이(5번)')),
    ).toBe(true);
    expect(view.sentences).toContain('공은 중원에서 가장 많이 되찾았어요 (7번)');
    expect(view.sentences).toContain('공은 수비 지역에서 가장 많이 잃었어요 (3번)');
    expect(view.sentences).toContain('세트피스에서 슛 2번, 골 1번이 나왔어요');
    expect(view.lanes.map((l) => l.label)).toEqual([
      '왼쪽 측면',
      '왼쪽 하프스페이스',
      '중앙',
      '오른쪽 하프스페이스',
      '오른쪽 측면',
    ]);
    expect(view.lanes[3]).toEqual({ label: '오른쪽 하프스페이스', entries: 12, box: 5 });
    // 으로 after a final consonant: 측면, 중앙.
    const wide = reportView({
      finalThirdEntries: [9, 0, 0, 0, 0],
      boxEntries: [0, 0, 0, 0, 0],
      regains: [0, 0, 0] as [number, number, number],
      losses: [0, 0, 0] as [number, number, number],
      setPieceShots: 0,
      setPieceGoals: 0,
      aerials: { won: 0, total: 0 },
      takeOns: { won: 0, total: 0 },
      tackles: { won: 0, total: 0 },
      counterAttacks: 0,
      counterShots: 0,
      highRegains: 0,
      crosses: 0,
      cutBacks: 0,
      throughBalls: 0,
    });
    expect(wide.sentences[0]).toBe('왼쪽 측면으로 9번 진입했어요');
    expect(wide.sentences).toContain('세트피스에서 나온 슛은 없었어요');
  });

  it('keeps the first lane on ties and the source particles for each winning lane', () => {
    const record = savedRecord();
    const own = MATERIAL_LAYOUT.report;
    const values = record.material!.report;
    values[own + REPORT_SLOTS.finalThirdEntries] = 12;
    values[own + REPORT_SLOTS.boxEntries + 2] = 5;
    const before = structuredClone(record);
    const view = sideReport(record, 1)!;
    expect(view.sentences.slice(0, 3)).toEqual([
      '왼쪽 측면으로 12번 진입했어요',
      '파이널 서드 진입은 모두 28번이에요',
      '박스에는 10번 들어갔고, 중앙으로 가장 많이(5번) 들어갔어요',
    ]);
    expect(sideReport(record, 0)!.sentences).toEqual([
      '파이널 서드에 들어간 장면이 없었어요',
      '세트피스에서 나온 슛은 없었어요',
    ]);
    expect(record).toEqual(before);
  });
});
