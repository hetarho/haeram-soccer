import {
  message as sourceMessage,
  type SourceMessageId,
} from '../../../../../../packages/contracts/src/messages';
/**
 * View models of an own match's post-match material (→WEB-84, MATCH-25): the read helpers of
 * `material.ts` turned into shapes on the 1.9:1 pitch and sentences of the tactical report. Every
 * drawing has the side it describes attacking right, its left touchline on top.
 */
import type { MatchRecord, World } from '../../../../../../packages/contracts/src/types';
import {
  MATERIAL_LAYOUT,
  ownSideOf,
  shotMap,
  tacticalReport,
  type ShotResult,
  type TacticalReport,
} from '../../../../../../packages/engine/src/material';
import {
  BAND_EDGES,
  LANE_EDGES,
  LANE_KEYS,
  PITCH,
  cellLane,
  cellName,
  cellOf,
  goalDistance,
  laneOf,
} from '../../../../../../packages/engine/src/match/pitch';
import { decimal } from '../../../presentation/format';

/** The drawing: 190 × 100 like the theatre's 1.9:1 canvas, with its 6.5% margin around the lines. */
export const VIEW = { width: 190, height: 100, pad: 190 * 0.065 } as const;
const FIELD_W = VIEW.width - VIEW.pad * 2;
const FIELD_H = VIEW.height - VIEW.pad * 2;
/** Metres along the pitch to the drawing. */
export const px = (x: number) => VIEW.pad + (FIELD_W * x) / PITCH.length;
/** Metres across the pitch, from the attacking side's left touchline, to the drawing. */
export const py = (y: number) => VIEW.pad + (FIELD_H * y) / PITCH.width;

/** The cell under a point of the drawing, or none off the pitch. */
export function cellAt(vx: number, vy: number) {
  const x = ((vx - VIEW.pad) / FIELD_W) * PITCH.length;
  const y = ((vy - VIEW.pad) / FIELD_H) * PITCH.width;
  if (x < 0 || x > PITCH.length || y < 0 || y > PITCH.width) return undefined;
  return cellOf([x, y]);
}

/** The lanes as Korean football media name them, keyed like the grid. */
export const LANE_LABELS: Record<(typeof LANE_KEYS)[number], string> = {
  leftWide: sourceMessage('copy.glossaryEntries.7087773f6a'),
  leftHalf: sourceMessage('copy.glossaryEntries.e6042799eb'),
  central: sourceMessage('copy.glossaryEntries.25c630c275'),
  rightHalf: sourceMessage('copy.glossaryEntries.ab7d5aa356'),
  rightWide: sourceMessage('copy.glossaryEntries.4646f1d7c9'),
};
const laneLabel = (lane: number) => LANE_LABELS[LANE_KEYS[lane]!];
const THIRDS = [
  sourceMessage('copy.materialView.e7fd4ac2da'),
  sourceMessage('copy.materialView.11d52c4180'),
  sourceMessage('copy.materialView.8afef20069'),
] as const;
const OUTCOMES: Record<ShotResult, SourceMessageId> = {
  goal: 'copy.summary.68a6cf8ed8',
  save: 'copy.RecordsRoom.2a022bd612',
  block: 'copy.materialView.4cda5cda28',
  miss: 'copy.materialView.be09794bf9',
};

/** 로 or 으로 after a Korean word: 으로 after a final consonant other than ㄹ. */
export function towards(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const final = code >= 0 && code < 11172 ? code % 28 : 0;
  return `${word}${final === 0 || final === 8 ? sourceMessage('copy.materialView.c522383bf3') : sourceMessage('copy.materialView.f3db88d1c1')}`;
}

/** The own side of the match, from the own club. */
export const ownSide = (record: MatchRecord, w: Pick<World, 'playerClub'>) =>
  ownSideOf(record, w.playerClub) ?? ownSideOf(record) ?? 0;

const nameOf = (w: Pick<World, 'players'>, id: string | undefined) =>
  (id && w.players.find((p) => p.id === id)?.name) || undefined;

export interface ShotDot {
  cx: number;
  cy: number;
  r: number;
  own: boolean;
  goal: boolean;
  header: boolean;
  /** What a tap shows: shooter, place, xG, outcome and foot or head. */
  label: string;
}

const DOT = { min: 1.2, max: 6.5 } as const;
/** A dot's radius: its area grows with xG, so a 0.40 chance covers four times a 0.10 one. */
export const dotRadius = (xg: number) =>
  DOT.min + (DOT.max - DOT.min) * Math.sqrt(Math.min(1, Math.max(0, xg)));

/** Both sides' shots, each attacking right; goals first in the list are drawn last, on top. */
export function shotDots(
  record: MatchRecord,
  w: Pick<World, 'players' | 'playerClub'>,
  t: (id: SourceMessageId, values?: Record<string, string>) => string = sourceMessage,
  resolve: (source: string) => string = (source) => source,
) {
  const own = ownSide(record, w);
  return shotMap(record)
    .map((shot): ShotDot => {
      const mine = shot.side === own;
      const cell = cellOf([shot.x, shot.y]);
      const place = cellName(cell);
      const lane = laneLabel(cellLane(cell));
      // Like the glossary, split only the canonical lane prefix. Named zones stand alone.
      // Interpolate once so a player's name is never treated as translatable source prose.
      const facts = {
        player:
          (mine && nameOf(w, shot.player)) ||
          (mine ? t('copy.EventCenter.45d9ddc729') : t('copy.materialView.56afb7f831')),
        xg: decimal(shot.xg, 2),
        outcome: t(OUTCOMES[shot.outcome]),
        header: shot.header ? t('copy.materialView.96252d8ea3') : '',
      };
      const label = place.startsWith(`${lane} `)
        ? t('shotMap.captionByLane', {
            ...facts,
            lane: resolve(lane),
            band: resolve(place.slice(lane.length + 1)),
          })
        : t('shotMap.caption', { ...facts, zone: resolve(place) });
      return {
        cx: px(shot.x),
        cy: py(shot.y),
        r: dotRadius(shot.xg),
        own: mine,
        goal: shot.outcome === 'goal',
        header: shot.header,
        label,
      };
    })
    .sort((a, b) => Number(a.goal) - Number(b.goal) || b.r - a.r);
}

/** Unsorted shots in the same attack frame as the map. A quiz can never infer a missing result. */
export function comparisonShots(record: MatchRecord) {
  const rows = record.material?.shots;
  if (!rows) return [];
  return shotMap(record).flatMap((shot, index) => {
    const { side, x, y, xg, header, outcome } = shot;
    // Decoding scales integers and converts the last flag to a boolean. Reject malformed inputs
    // before treating a missing xG as zero or an unknown header flag as a foot shot.
    const end = (index + 1) * MATERIAL_LAYOUT.shot;
    const flag = rows[end - 1];
    if (
      !rows.slice(end - MATERIAL_LAYOUT.shot, end).every(Number.isInteger) ||
      (side !== 0 && side !== 1) ||
      !(x >= 0 && x <= PITCH.length && y >= 0 && y <= PITCH.width) ||
      !(xg >= 0 && xg <= 1) ||
      (flag !== 0 && flag !== 1) ||
      !OUTCOMES[outcome]
    )
      return [];
    return [
      {
        cx: px(x),
        cy: py(y),
        lane: laneLabel(laneOf(y)),
        distance: goalDistance([x, y]),
        header,
        xg,
        outcome: OUTCOMES[outcome],
      },
    ];
  });
}

/** Shots, goals and xG of one side. */
export function shotTotals(record: MatchRecord, side: 0 | 1) {
  const shots = shotMap(record).filter((s) => s.side === side);
  return {
    shots: shots.length,
    goals: shots.filter((s) => s.outcome === 'goal').length,
    xg: shots.reduce((sum, s) => sum + s.xg, 0),
  };
}

/** One of the 40 cells as a rectangle of the drawing. */
export function cellRect(cell: number) {
  const lane = cell % 5,
    band = Math.floor(cell / 5);
  const x = px(BAND_EDGES[band]!),
    y = py(LANE_EDGES[lane]!);
  return { x, y, width: px(BAND_EDGES[band + 1]!) - x, height: py(LANE_EDGES[lane + 1]!) - y };
}

export interface ReportView {
  sentences: string[];
  /** Final-third and box entries by lane, left to right. */
  lanes: { label: string; entries: number; box: number }[];
  regains: { label: string; count: number }[];
  losses: { label: string; count: number }[];
}

const most = (values: readonly number[]) =>
  values.reduce((best, v, i) => (v > values[best]! ? i : best), 0);

/** For translated reports, the display service resolves source labels in message parameters. */
interface ReportDisplay {
  message: (id: SourceMessageId, values?: Record<string, string>) => string;
  count: (n: number) => string;
}

/** The tactical report of one side as sentences and the counts drawn beside them. */
export function reportView(report: TacticalReport, display?: ReportDisplay): ReportView {
  const message = display?.message ?? sourceMessage;
  const count = display?.count ?? String;
  // Only source sentences take Korean particles. Display messages resolve the bare lane label.
  const route = (lane: number) => (display ? laneLabel(lane) : towards(laneLabel(lane)));
  const sentences: string[] = [];
  const entries = report.finalThirdEntries;
  const totalEntries = entries.reduce((a, b) => a + b, 0);
  if (totalEntries) {
    const lane = most(entries);
    sentences.push(
      message('copy.materialView.f4f68247d7', {
        p0: route(lane),
        p1: count(entries[lane]),
      }),
    );
    sentences.push(message('copy.materialView.e67b3e201d', { p0: count(totalEntries) }));
  } else sentences.push(message('copy.materialView.606b44fd42'));
  const box = report.boxEntries.reduce((a, b) => a + b, 0);
  if (box) {
    const lane = most(report.boxEntries);
    sentences.push(
      message('copy.materialView.5610a5272e', {
        p0: count(box),
        p1: route(lane),
        p2: count(report.boxEntries[lane]),
      }),
    );
  }
  const regains = report.regains.reduce((a, b) => a + b, 0);
  if (regains) {
    const third = most(report.regains);
    sentences.push(
      message('copy.materialView.ec305617d2', {
        p0: THIRDS[third],
        p1: count(report.regains[third]),
      }),
    );
  }
  const losses = report.losses.reduce((a, b) => a + b, 0);
  if (losses) {
    const third = most(report.losses);
    sentences.push(
      message('copy.materialView.6b91fed884', {
        p0: THIRDS[third],
        p1: count(report.losses[third]),
      }),
    );
  }
  sentences.push(
    report.setPieceShots
      ? message('copy.materialView.497c3fb511', {
          p0: count(report.setPieceShots),
          p1: count(report.setPieceGoals),
        })
      : message('copy.materialView.0d3f6cf08f'),
  );
  if (report.counterAttacks)
    sentences.push(
      message('copy.materialView.74ceb5bce1', {
        p0: count(report.counterAttacks),
        p1: count(report.counterShots),
      }),
    );
  const duel = (label: string, x: { won: number; total: number }) =>
    x.total ? `${label} ${count(x.won)}/${count(x.total)}` : undefined;
  const duels = [
    duel(message('copy.materialView.fbdef67817'), report.aerials),
    duel(message('copy.materialView.1658226456'), report.takeOns),
    duel(message('copy.Pitch.3f6ba38a9e'), report.tackles),
  ].filter(Boolean);
  if (duels.length)
    sentences.push(message('copy.materialView.1dbabaa79a', { p0: duels.join(' · ') }));
  return {
    sentences,
    lanes: entries.map((n, lane) => ({
      label: laneLabel(lane),
      entries: n,
      box: report.boxEntries[lane] ?? 0,
    })),
    regains: report.regains.map((count, i) => ({ label: THIRDS[i]!, count })),
    losses: report.losses.map((count, i) => ({ label: THIRDS[i]!, count })),
  };
}

export function sideReport(record: MatchRecord, side: 0 | 1, display?: ReportDisplay) {
  const report = tacticalReport(record, side);
  return report && reportView(report, display);
}

/** Existing copy for a match whose post-match maps are not retained. */
export function missingMaterialMessageId(matchYear: number, currentYear: number) {
  return matchYear === currentYear
    ? ('copy.MatchMaterial.d59195b9a8' as const)
    : ('copy.MatchMaterial.d12e529078' as const);
}
