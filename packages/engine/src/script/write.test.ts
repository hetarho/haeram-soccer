import { describe, expect, it } from 'vitest';
import { CENTRE } from './cells';
import { EV, EVENT_RESULTS, SH } from './codes';
import { SCRIPT_CONFIG } from './config';
import { BAND_EDGES } from '../match/pitch';
import type { MatchDetail as Settled } from './detail';
import type { Script } from './types';
import { isPassLike } from './types';
import { cellAt } from './cells';
import { compareRecord, countScript, scriptCost } from './count';
import {
  loadDetail as loadSettled,
  sampleDetail as smallSettled,
  fixtureSeed,
} from '../../../../tests/fixtures/match-script';
import { validateScript as validateFitted } from './validate';
import { NATURAL, writePeriods, writeScript } from './write';
const writeFitted = (detail: Settled, seed: string): Script => {
  const result = writePeriods(detail, seed);
  if ('problems' in result) throw new Error(`${detail.id}: ${result.problems.join(';')}`);
  return result.script;
};

const cases: [string, Settled][] = [
  ['small', smallSettled()],
  ['s01', loadSettled('s01')],
];
const written = cases.map(
  ([name, settled]) => [name, settled, writeFitted(settled, 'fit')] as const,
);
const result = (s: Settled, id: number) => EVENT_RESULTS[s.events[id]![EV.result]!];
const firstHalfStart = (script: Script) => script.beats.findIndex((b) => b.clock! >= 2700);

describe('script fitted writer (T820)', () => {
  it('every event, shot and foul is performed exactly once', () => {
    for (const [name, settled, script] of written) {
      expect(validateFitted(settled, script), name).toEqual([]);
      expect(script.bound).toBe(true);
      expect(script.version).toBe(1);
    }
  });

  it('the ball never jumps', () => {
    for (const [name, settled, script] of written) {
      const jumps = validateFitted(settled, script).filter((p) => /:(jump|spot|restart)$/.test(p));
      expect(jumps, name).toEqual([]);
      // A completed beat leaves the ball where it ends.
      script.beats.forEach((b, i) => {
        const next = script.beats[i + 1];
        if (next === undefined || b.outcome !== 'complete' || i + 1 === firstHalfStart(script))
          return;
        expect(next.from, `${name} beat ${i + 1}`).toEqual(b.to);
      });
    }
  });

  it('a pass is received by the next man to play', () => {
    for (const [name, , script] of written) {
      script.beats.forEach((b, i) => {
        if (!isPassLike(b.kind) || b.outcome !== 'complete') return;
        const next = script.beats.slice(i + 1).find((x) => x.side === b.side);
        if (next === undefined || i + 1 === firstHalfStart(script)) return;
        expect(next.actor, `${name} beat ${i}`).toBe(b.receiver);
      });
    }
  });

  it('a failed pass hands the ball over as its result says', () => {
    const seen = new Set<string>();
    for (const [name, settled, script] of written) {
      script.beats.forEach((b, i) => {
        const next = script.beats[i + 1];
        if (b.event === undefined || next === undefined || i + 1 === firstHalfStart(script)) return;
        const res = result(settled, b.event);
        const at = `${name} beat ${i}`;
        if (res === 'intercepted') {
          expect(next.actor, at).toBe(b.opponent);
          expect(next.side, at).toBe(1 - b.side);
          expect(cellAt(b.side, next.from), at).toBe(settled.events[b.event]![EV.to]);
        } else if (res === 'outTouch') {
          expect([next.kind, next.side], at).toEqual(['throwIn', 1 - b.side]);
        } else if (res === 'outByline') {
          expect([next.kind, next.side], at).toEqual(['goalKick', 1 - b.side]);
        } else if (res === 'cornerWon') {
          expect([next.kind, next.side], at).toEqual(['corner', b.side]);
        } else if (res === 'offside') {
          expect([next.kind, next.side], at).toEqual(['freeKick', 1 - b.side]);
          expect(b.through).toBe(true);
          expect(b.receiver).toBe(settled.events[b.event]![EV.other]);
        } else return;
        seen.add(res!);
      });
    }
    expect([...seen].sort()).toEqual(
      ['cornerWon', 'intercepted', 'offside', 'outByline', 'outTouch'].sort(),
    );
  });

  it('goals restart from the centre and the half from the centre by the other side', () => {
    for (const [name, , script] of written) {
      const beats = script.beats;
      expect([beats[0]!.kind, beats[0]!.side, beats[0]!.clock], name).toEqual(['kickOff', 0, 0]);
      expect(beats[0]!.from).toEqual(CENTRE);
      const half = beats[firstHalfStart(script)]!;
      expect([half.kind, half.side, half.from], name).toEqual(['kickOff', 1, CENTRE]);
      expect(half.clock).toBe(2700);
      let goals = 0;
      beats.forEach((b, i) => {
        const next = beats[i + 1];
        if (b.outcome !== 'goal' || next === undefined) return;
        goals++;
        expect([next.kind, next.from], `${name} beat ${i}`).toEqual(['kickOff', CENTRE]);
        if (i + 1 !== firstHalfStart(script)) expect(next.side).toBe(1 - b.side);
      });
      expect(goals, name).toBeGreaterThan(0);
    }
  });

  it('the same detail and seed give the same script', () => {
    const settled = smallSettled();
    expect(writeFitted(settled, 'fit')).toEqual(writeFitted(settled, 'fit'));
    const s01 = loadSettled('s01');
    expect(JSON.stringify(writeFitted(s01, 'a'))).toBe(JSON.stringify(writeFitted(s01, 'a')));
    expect(JSON.stringify(writeFitted(s01, 'a'))).not.toBe(JSON.stringify(writeFitted(s01, 'b')));
  });
});

const TEN = ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10'];
const recorded = (b: Script['beats'][number]) =>
  b.event !== undefined || b.shot !== undefined || b.foul !== undefined;
const rowsByMinute = (script: Script) => {
  const per = Array<number>(90).fill(0);
  for (const b of script.beats) if (recorded(b)) per[Math.floor(b.clock! / 60)]!++;
  return per;
};

describe('script fitted order of play (T822)', () => {
  const ten = TEN.map((id) => {
    const settled = loadSettled(id);
    return [id, settled, writeFitted(settled, fixtureSeed(id))] as const;
  });
  const s01 = ten[0]![2];
  const s06 = ten[5]![2];

  it('every fixture is written exactly', () => {
    // Rows the record gives no minute float to wherever the order of play reaches them; a restart
    // owed as a half ends is delivered and its pass received before the kick-off (s07 lost one).
    for (const [id, settled, script] of ten) {
      expect(validateFitted(settled, script), id).toEqual([]);
      expect(compareRecord(settled, countScript(script, settled)), id).toEqual([]);
    }
  }, 30_000);

  it("what the script adds stays at the prototype's level", () => {
    const sum = { linkMetres: 0, miscontrols: 0, connectiveRestarts: 0 };
    for (const [, d, s] of ten) {
      const c = scriptCost(s, d);
      for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] += c[k];
    }
    // T1081 measured 36,345 m once each minute takes its share of the time and no longer waits on
    // touches the side on the ball cannot reach (38,565 m before; the owner allowed up to 7% more
    // than the prototype's 54,014 m).
    expect(sum.linkMetres).toBeLessThanOrEqual(36345 * 1.02);
    expect(sum.miscontrols).toBeLessThanOrEqual(172 * 1.02);
    expect(sum.connectiveRestarts).toBeLessThanOrEqual(114 * 1.02);
  });

  it('nobody passes to himself, a restart included', () => {
    // s09's connective goal kick went from its keeper to its keeper, the next touch being his: the
    // ball jumped 16 m in a frame on the page (ball.maxSpeed).
    for (const [id, , script] of ten) {
      const self = script.beats.filter((b) => b.receiver !== undefined && b.receiver === b.actor);
      expect(
        self.map((b) => `${b.index}:${b.kind}`),
        id,
      ).toEqual([]);
    }
  });

  it('a completed pass is mostly received where the next touch starts', () => {
    // The next touch is taken from the whole match, not a dealt minute: under the greedy writer of
    // T820 two of every three completed passes needed a link carry after them.
    let passes = 0;
    let linked = 0;
    s01.beats.forEach((b, i) => {
      if (b.kind !== 'pass' || b.outcome !== 'complete' || b.event === undefined) return;
      passes++;
      if (s01.beats[i + 1]?.move === 'link') linked++;
    });
    expect(linked / passes).toBeLessThan(0.4);
  });

  it('every minute holds its share of the recorded rows', () => {
    // s09 piled 4.5 times a minute's share into one minute while both sides, each with a touch
    // fixed to it, gave the ball away in turn (T1081).
    // A half's last minute also holds its added time, so its share is 1 + the added minutes (s02's
    // 89' held 37 rows for three minutes of play once T1082 moved the blocks, 27 before).
    for (const [id, settled, script] of ten) {
      const per = rowsByMinute(script);
      const mean = per.reduce((s, n) => s + n, 0) / (90 + settled.added[0]! + settled.added[1]!);
      const span = (m: number) =>
        1 + (m === 44 ? settled.added[0]! : m === 89 ? settled.added[1]! : 0);
      expect(Math.min(...per), id).toBeGreaterThan(0);
      for (const [m, n] of per.entries()) expect(n, `${id} ${m}'`).toBeLessThan(mean * 3 * span(m));
    }
  });

  it('a shot is blocked in front of the shooter, and the blocker plays on from there', () => {
    // T1082: the record names no blocker; the script blocks the shot 4.5–8 m out on its way to
    // goal (nearer for a shot from closer in), and the blocker takes the ball there.
    let blocks = 0;
    for (const [id, , script] of ten)
      script.beats.forEach((b, i) => {
        if (b.outcome !== 'blocked' || b.corner) return;
        blocks++;
        const goal: [number, number] = [b.side === 0 ? 105 : 0, 34];
        const length = Math.hypot(goal[0] - b.from[0], goal[1] - b.from[1]);
        const out = Math.hypot(b.to[0] - b.from[0], b.to[1] - b.from[1]);
        const toGoal = Math.hypot(goal[0] - b.to[0], goal[1] - b.to[1]);
        expect(out, `${id} beat ${i}`).toBeGreaterThanOrEqual(Math.min(4.5, 0.9 * length) - 0.01);
        expect(out, `${id} beat ${i}`).toBeLessThanOrEqual(8.01);
        expect(toGoal, `${id} beat ${i}`).toBeLessThan(length);
        // A block that ends the match is followed by the whistle (s07's last beat since T1083).
        const next = script.beats[i + 1];
        if (!next) return;
        expect([next.actor, next.side, next.from], `${id} beat ${i}`).toEqual([
          b.opponent,
          b.side === 0 ? 1 : 0,
          b.to,
        ]);
      });
    expect(blocks).toBeGreaterThan(20);
  });

  it('a shot from outside the box is struck from its cell’s goal side, keeping its record', () => {
    // T1083: the place within the recorded cell is the script's; the cell, xG and outcome are the
    // record's. Outside shots stand within NATURAL.shot.depth of the cell's goal-side edge, nearer
    // it the more often and drawn toward the goal's middle, so the ten fixtures' shots average
    // MATCH-23's 15–18 m (17.77 m; 18.36 m with the depth drawn evenly and no pull to the middle).
    const distances: number[] = [];
    let outside = 0;
    for (const [id, settled, script] of ten)
      script.beats.forEach((b, i) => {
        if (b.kind !== 'shot' || b.shot === undefined) return;
        const s = settled.shots[b.shot]!;
        const attack = b.side === 0 ? b.from : ([105 - b.from[0], 68 - b.from[1]] as const);
        distances.push(Math.hypot(105 - attack[0], 34 - attack[1]));
        expect([cellAt(b.side, b.from), b.xg], `${id} beat ${i}`).toEqual([s[SH.cell], s[SH.xg]]);
        const band = Math.floor(s[SH.cell]! / 5);
        if (b.header || band >= 6) return;
        outside++;
        const depth = BAND_EDGES[band + 1]! - attack[0];
        expect(depth, `${id} beat ${i}`).toBeLessThanOrEqual(
          NATURAL.shot.depth + SCRIPT_CONFIG.cellMargin + 0.01,
        );
      });
    expect(outside).toBeGreaterThan(50);
    const mean = distances.reduce((n, d) => n + d, 0) / distances.length;
    expect(mean).toBeGreaterThanOrEqual(15);
    expect(mean).toBeLessThanOrEqual(18);
  });

  it('both sides spend their possession-ending rows at one pace, so neither runs out', () => {
    // s06: the home side has 79 rows that end a possession, the away side 45; the difference is
    // lost by heavy touches spread over the match, not piled into its last minutes.
    const lastTen = [0, 1].map(
      (t) => s06.beats.filter((b) => b.clock! >= 80 * 60 && b.side === t && recorded(b)).length,
    );
    expect(Math.min(...lastTen)).toBeGreaterThan(20);
    const heavy = s06.beats.filter((b) => b.move === 'miscontrol').map((b) => b.clock! / 60);
    const late = heavy.filter((m) => m >= 80).length;
    expect(late / heavy.length).toBeLessThan(0.3);
  });
});

describe('script public boundary', () => {
  it('accepts the supported regular match with a booked foul', () => {
    const d = smallSettled();
    const r = writeScript(d, 'ordinary');
    expect('script' in r).toBe(true);
    if ('script' in r) expect(compareRecord(d, countScript(r.script, d))).toEqual([]);
  });
});
