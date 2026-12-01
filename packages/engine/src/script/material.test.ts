import { describe, expect, it } from 'vitest';
import {
  fixtureSeed,
  loadDetail,
  sampleDetail,
  smallDetail,
} from '../../../../tests/fixtures/match-script';
import { cellOf } from '../match/pitch';
import { MaterialTally, M } from '../match/record';
import { REPORT_SLOTS } from '../material';
import { TD } from '../../../contracts/src/detail';
import { cellAt, toAttack } from './cells';
import { SH } from './codes';
import type { MatchDetail } from './detail';
import { scriptMaterial } from './material';
import { materialBeat, materialScript } from './material.testkit';
import { recordOf } from './recount';
import type { Script } from './types';
import { writeScript } from './write';

const write = (d: MatchDetail, seed: string): Script => {
  const result = writeScript(d, seed);
  if ('problems' in result) throw new Error(result.problems.join(';'));
  return result.script;
};
const cases = () =>
  [
    { d: sampleDetail(), seed: 'material-small' },
    ...Array.from({ length: 10 }, (_, i) => {
      const id = `s${String(i + 1).padStart(2, '0')}`;
      return { d: loadDetail(id), seed: fixtureSeed(id) };
    }),
  ].map(({ d, seed }) => ({ d, s: write(d, seed) }));
let prepared: ReturnType<typeof cases> | undefined;
const corpus = () => (prepared ??= cases());
describe('post-match material from a script', () => {
  it('counts a headed shot once, excludes incident stops and shoot-out kicks, and keeps substitute line order', () => {
    const d = smallDetail([], [[1, 30, 32, 0, 1, 25, 0, 0, 11, -1, -1, 0]]);
    d.sides[1].lines.push({ ...d.sides[1].lines[10]!, id: 'substitute' });
    const s = materialScript([
      materialBeat({
        side: 1,
        kind: 'shot',
        actor: 11,
        shot: 0,
        header: true,
        from: [10, 30],
        outcome: 'goal',
      }),
      materialBeat({ side: 1, kind: 'stoppage', actor: 11 }),
      materialBeat({ side: 1, kind: 'shootoutKick', actor: 11, period: 5 }),
    ]);
    const m = scriptMaterial(d, s);
    expect(m.shots).toEqual([1, 11, 950, 380, 25, 0, 1]);
  });

  it('the shot map has every recorded shot at its scripted point inside its recorded cell', () => {
    const outcomes = new Set<number>(),
      headers = new Set<number>();
    for (const { d, s } of corpus()) {
      const rows = scriptMaterial(d, s).shots;
      expect(rows).toHaveLength(d.shots.length * 7);
      s.beats
        .filter((b) => b.shot !== undefined)
        .forEach((b, i) => {
          const shot = d.shots[b.shot!]!,
            p = toAttack(b.side, b.from),
            row = rows.slice(i * 7, (i + 1) * 7);
          expect(row).toEqual([
            b.side,
            b.actor,
            Math.round(p[0] * 10),
            Math.round(p[1] * 10),
            shot[SH.xg],
            shot[SH.outcome],
            shot[SH.header],
          ]);
          expect(cellAt(b.side, b.from)).toBe(shot[SH.cell]);
          expect(cellOf([row[2]! / 10, row[3]! / 10])).toBe(shot[SH.cell]);
          outcomes.add(row[5]!);
          headers.add(row[6]!);
        });
    }
    expect([...outcomes].sort()).toEqual([0, 1, 2, 3]);
    expect([...headers].sort()).toEqual([0, 1]);
  });

  it('the same detail and script give the same material without mutating either input', () => {
    const { d, s } = corpus()[0]!,
      original = structuredClone({ d, s });
    expect(scriptMaterial(d, s)).toEqual(scriptMaterial(d, structuredClone(s)));
    expect({ d, s }).toEqual(original);
  });

  it('the report preserves the record counters for passes and decisive duels', () => {
    for (const { d, s } of corpus()) {
      const r = recordOf(d),
        report = scriptMaterial(d, s).report;
      for (const side of [0, 1] as const) {
        const at = side * 30,
          m = r.metrics[side],
          td = r.detail![side];
        expect(report[at + REPORT_SLOTS.crosses], d.id).toBe(td[TD.crosses]);
        expect(report[at + REPORT_SLOTS.cutBacks], d.id).toBe(td[TD.cutBacks]);
        expect(report[at + REPORT_SLOTS.throughBalls], d.id).toBe(td[TD.throughBalls]);
        expect(report[at + REPORT_SLOTS.takeOnsWon], d.id).toBe(m[M.dribbles]);
        expect(report[at + REPORT_SLOTS.takeOns], d.id).toBe(td[TD.takeOns]);
        expect(report[at + REPORT_SLOTS.tacklesWon], d.id).toBe(m[M.tackles]);
        expect(report[at + REPORT_SLOTS.tackles], d.id).toBe(
          m[M.tackles]! + r.metrics[1 - side]![M.dribbles]!,
        );
      }
    }
  });

  it('only counts a counter once across multiple actions in its possession', () => {
    const tally = new MaterialTally();
    tally.possessionAt(0, 'counter');
    tally.possessionAt(0, 'counter');
    tally.shot(0, 3, 'goal', { x: 95, y: 34, xg: 0.25, header: true, setPiece: false });
    const m = tally.finish();
    expect(m.report[REPORT_SLOTS.counterAttacks]).toBe(1);
    expect(m.report[REPORT_SLOTS.counterShots]).toBe(1);
  });

  it("the rows fit the save schema's unchanged integer and length caps", () => {
    // schema.ts materialRow: integers 0..100000, up to 80 shots and two 30-int reports.
    for (const { d, s } of corpus()) {
      const m = scriptMaterial(d, s);
      for (const [key, cap] of [
        ['shots', 560],
        ['report', 60],
      ] as const) {
        expect(m[key].length).toBeLessThanOrEqual(cap);
        expect(
          m[key].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 100000),
          key,
        ).toBe(true);
      }
      expect(m.report).toHaveLength(60);
    }
  });

  it('empty material retains both teams’ tactical report dimensions', () => {
    const d = smallDetail(),
      m = scriptMaterial(d, materialScript([]));
    expect(m).toEqual({
      shots: [],
      report: Array(60).fill(0),
    });
  });
});
