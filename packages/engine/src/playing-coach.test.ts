import { describe, expect, it, vi } from 'vitest';
import * as primitives from './primitives';
import { moneyLabel, operate } from './index';
import {
  answerPlayingCoach,
  automaticPlayingCoachFits,
  considerPlayingCoach,
  playingCoachDurations,
  playingCoachQuote,
} from './playing-coach';
import { manualSettings, stagePlayingCoach } from './testing';
import { careerDate } from './person-careers';
import { canonical, validateWorld } from '../../contracts/src/index';
import { roundTrip } from '../../../tests/fixtures/save-roundtrip';
import { recordRetirementAnnouncement } from './careers';
import { pendingDecisions } from './stopping';
import { pendingWorkPreview } from './pending-work-preview';
import { initializeCoaching } from './coaching-entry';
import { coachWage, coachMatches, staffMember } from './staff';
import { ratio } from './primitives';
import { marketWage } from './market-prices';
import { careerWorld } from './career.testkit';
function world({ seed = 'playing-coach', fieldPlayer = false, atTakeover = false } = {}) {
  const w = careerWorld({ seed });
  // Manual mode, the owner holding contracts as his default (→WEB-120).
  w.settings = manualSettings();
  w.cash = w.income = '999999999999';
  if (!atTakeover) {
    w.round = 35;
    w.calendar = { day: 245 };
  }
  const p = fieldPlayer ? w.players.find((p) => p.position !== 'GK')! : w.players[0];
  const person = w.people![p.id];
  p.born = w.year - 36;
  // On a 36-year-old's market wage: the wage he was drawn with follows his age on his club's
  // ladder (T805), which a renewal capped at 110% of the market (재계약 기조 표준) can refuse.
  p.wage = marketWage(w, p);
  p.retiring = w.year;
  p.personality.professionalism = 5;
  p.qualities = { understanding: 5, teaching: 5, judgement: 5 };
  Object.assign(person, {
    born: p.born,
    professionalism: 5,
    qualities: { ...p.qualities },
    intention: { at: careerDate(w), draw: 0, willing: true },
  });
  recordRetirementAnnouncement(w, person);
  initializeCoaching(w, person);
  return { w, id: p.id };
}
describe('combined playing-coach agreement', () => {
  it('has one owner stop whenever either contracts or staff is direct, and only both delegated may accept', () => {
    for (const contracts of ['direct', 'delegated'] as const)
      for (const staff of ['direct', 'delegated'] as const) {
        const { w, id } = world();
        w.settings!.responsibilities.contracts = contracts;
        w.settings!.responsibilities.staff = staff;
        const proposal = stagePlayingCoach(w, id, 1, 2);
        const delegated = contracts === 'delegated' && staff === 'delegated';
        expect(proposal.status).toBe(delegated ? 'accepted' : 'pending');
        expect(
          pendingDecisions(w).filter((reason) => reason.ref === id && reason.responsibilities),
        ).toHaveLength(delegated ? 0 : 1);
        if (!delegated) {
          expect(w.players.find((p) => p.id === id)!.retiring).toBe(w.year);
          expect(w.staff!.some((p) => p.person === id)).toBe(false);
        }
      }
  });
  it('names the player in the 결재함 row, in the browser projection without people as well', () => {
    const { w, id } = world();
    w.settings!.responsibilities.staff = 'direct';
    stagePlayingCoach(w, id, 1, 2);
    const title = `${w.people![id].name} 플레잉 코치 계약 검토`;
    const row = (world: typeof w) =>
      pendingDecisions(world).find((reason) => reason.id === `decision:playing-coach:${id}`);
    expect(row(w)?.title).toBe(title);
    const { people: _people, ...projected } = w;
    void _people;
    expect(row(projected)?.title).toBe(title);
  });
  it('quotes additive wages and ordinary costs without reducing player salary or adding a special fee', () => {
    const { w, id } = world();
    const p = w.players.find((p) => p.id === id)!,
      person = w.people![id];
    w.settings!.responsibilities.staff = 'direct';
    const proposal = stagePlayingCoach(w, id, 2, 3);
    expect(proposal.playerWage).toBe(p.wage);
    expect(proposal.coachWage).toBe(coachWage(w, person.coaching!.ability));
    expect(BigInt(proposal.totalWage)).toBe(BigInt(p.wage) + BigInt(proposal.coachWage));
    expect(proposal.fee).toBe(ratio(proposal.coachWage, 1n, 4n));
    expect(proposal.replacement).toBe('0');
    expect(proposal.playingEnd).toBe(w.year + 2);
    expect(proposal.coachUntil).toBe(w.year + 3);
    const before = BigInt(w.cash);
    answerPlayingCoach(w, id, true);
    expect(w.staff!.filter((member) => member.role === proposal.role)).toHaveLength(1);
    expect(w.staff!.find((member) => member.person === id)).toMatchObject({
      wage: proposal.coachWage,
      born: person.born,
    });
    expect(BigInt(w.cash)).toBe(before - BigInt(proposal.upfront));
    const after = JSON.stringify(w);
    answerPlayingCoach(w, id, true);
    expect(JSON.stringify(w)).toBe(after);
  });
  it('settles a refused player extension without accepting either part of the agreement', () => {
    const { w, id } = world();
    const p = w.players.find((p) => p.id === id)!;
    w.settings!.responsibilities.staff = 'direct';
    p.until = w.year + 1;
    p.talk = { kind: 'renew', demand: p.wage, floor: p.wage, ...careerDate(w) };
    const proposal = stagePlayingCoach(w, id, 1, 2);
    const before = { wage: p.wage, until: p.until, retiring: p.retiring };
    const staff = structuredClone(w.staff);
    const cash = w.cash;
    const employment = structuredClone(w.people![id].employment);
    const random = primitives.random;
    const spy = vi
      .spyOn(primitives, 'random')
      .mockImplementation((key) => (key.includes(':renew:') ? () => 0.999999 : random(key)));
    try {
      operate(w, { type: 'answer-playing-coach', player: id, accept: true });
    } finally {
      spy.mockRestore();
    }
    expect(w.playingCoachProposals![id]).toMatchObject({
      status: 'declined',
      settled: careerDate(w),
    });
    expect(w.players.find((p) => p.id === id)).toMatchObject({
      ...before,
      renewalRefused: { year: w.year },
    });
    expect(w.staff).toEqual(staff);
    expect(w.cash).toBe(cash);
    expect(w.people![id].employment).toEqual(employment);
    expect(w.events.at(-1)?.kind).toBe('contract-decline');
    expect(w.inbox!.at(-1)?.ref).toBe(id);
    expect(playingCoachQuote(w, id, 1, 2)).toBeUndefined();
    expect(automaticPlayingCoachFits(w, proposal)).toBe(false);
  });
  it('rejects invalid ages/durations, changed posts and missing funds without partial changes', () => {
    const { w, id } = world();
    const p = w.players.find((p) => p.id === id)!;
    w.settings!.responsibilities.staff = 'direct';
    p.born = w.year - 39;
    w.people![id].born = p.born;
    expect(playingCoachDurations(w, id)).toEqual([1]);
    expect(playingCoachQuote(w, id, 2, 2)).toBeUndefined();
    p.born = w.year - 40;
    w.people![id].born = p.born;
    expect(playingCoachDurations(w, id)).toEqual([]);
    p.born = w.year - 36;
    w.people![id].born = p.born;
    const proposal = stagePlayingCoach(w, id, 1, 2);
    staffMember(w, proposal.role)!.wage = '12345';
    const stale = JSON.stringify(w);
    expect(() => answerPlayingCoach(w, id, true)).toThrow('조건');
    expect(JSON.stringify(w)).toBe(stale);
    stagePlayingCoach(w, id, 1, 2);
    w.cash = '0';
    const poor = JSON.stringify(w);
    expect(() => answerPlayingCoach(w, id, true)).toThrow('자금');
    expect(JSON.stringify(w)).toBe(poor);
  });
  it('deduplicates handover disclosure and retains joint work while another category is direct', () => {
    const { w, id } = world();
    w.settings!.responsibilities.staff = 'direct';
    const proposal = stagePlayingCoach(w, id, 1, 2);
    expect(automaticPlayingCoachFits(w, proposal)).toBe(true);
    const one = structuredClone(w.settings!);
    one.responsibilities.contracts = 'delegated';
    expect(pendingWorkPreview(w, one).find((row) => row.key === 'contracts')?.held).toBe(1);
    operate(w, { type: 'settings', settings: one });
    expect(w.playingCoachProposals![id].status).toBe('pending');
    const both = structuredClone(one);
    both.responsibilities.staff = 'delegated';
    expect(
      pendingWorkPreview(w, both)
        .flatMap((row) => row.refs)
        .filter((ref) => ref === id),
    ).toHaveLength(1);
    operate(w, { type: 'settings', settings: both });
    expect(w.playingCoachProposals![id].status).toBe('accepted');
    const original = world();
    original.w.settings!.responsibilities.staff = 'direct';
    stagePlayingCoach(original.w, original.id, 1, 2);
    const settings = structuredClone(original.w.settings!);
    settings.responsibilities.contracts = settings.responsibilities.staff = 'delegated';
    expect(
      pendingWorkPreview(original.w, settings)
        .flatMap((row) => row.refs)
        .filter((ref) => ref === original.id),
    ).toHaveLength(1);
  });
  /** A wage of nine digits in minor units, so a raw amount in the text would show. */
  function directProposal() {
    const { w, id } = world();
    w.settings!.responsibilities.staff = 'direct';
    w.players.find((p) => p.id === id)!.wage = '123456789';
    return { w, id, proposal: stagePlayingCoach(w, id, 1, 2) };
  }
  it('the proposal event names wages in the money notation', () => {
    const { w, id, proposal } = directProposal();
    const event = w.events.findLast((e) => e.kind === 'playing-coach-proposal')!;
    expect(event.title).toBe(`${w.people![id].name} 플레잉 코치 제안`);
    expect(event.amount).toBeUndefined();
    expect(event.detail).toBe(
      `선수 연봉 ${moneyLabel(w, proposal.playerWage)} · 코치 연봉 ${moneyLabel(w, proposal.coachWage)} · 합계 ${moneyLabel(w, proposal.totalWage)} · 선납 ${moneyLabel(w, proposal.upfront)}`,
    );
    expect(event.detail).toContain(moneyLabel(w, proposal.playerWage));
    expect(event.detail).not.toMatch(/\d{5,}/);
  });
  it('the agreement event names wages in the money notation', () => {
    const { w, id, proposal } = directProposal();
    answerPlayingCoach(w, id, true);
    const event = w.events.findLast((e) => e.kind === 'playing-coach-accept')!;
    expect(event.title).toBe(`${w.people![id].name} 플레잉 코치 합의`);
    expect(event.amount).toBe(proposal.upfront);
    expect(event.detail).toContain(moneyLabel(w, proposal.playerWage));
    expect(event.detail).toContain(moneyLabel(w, proposal.coachWage));
    expect(event.detail).not.toMatch(/\d{5,}/);
  });
});

it('offers a playing coach only in ordinary hiring order and never automatically replaces an unexpired paid post', () => {
  const { w, id } = world();
  const person = w.people![id],
    role = person.coaching!.role;
  person.coaching!.ability = 55;
  const ordinary = coachMatches(w, role, staffMember(w, role))[0];
  const quote = stagePlayingCoach(w, id, 1, 2);
  expect(automaticPlayingCoachFits(w, quote)).toBe(true);
  delete w.playingCoachProposals![id];
  expect(considerPlayingCoach(w, role)).toBe(
    !ordinary || BigInt(quote.coachWage) < BigInt(ordinary.wage),
  );
  delete w.playingCoachProposals![id];
  const member = staffMember(w, role)!;
  member.wage = '100';
  member.until = w.year + 2;
  const paid = stagePlayingCoach(w, id, 1, 2);
  expect(automaticPlayingCoachFits(w, paid)).toBe(false);
});

it('preserves the player contract and complete saved career when a playing coach is released', async () => {
  const { w, id } = world({ seed: 'coach-force', fieldPlayer: true, atTakeover: true });
  w.settings!.responsibilities.contracts = w.settings!.responsibilities.staff = 'direct';
  const proposal = stagePlayingCoach(w, id, 1, 2);
  expect(proposal.role).toBe('youth');
  answerPlayingCoach(w, id, true);
  const person = w.people![id],
    member = staffMember(w, 'youth')!;
  member.ability += 0.125;
  const player = structuredClone(w.players.find((p) => p.id === id)!),
    playing = structuredClone(person.employment.find((j) => j.role === 'player' && !j.to)!),
    totals = structuredClone(person.ownCareer);
  const learned = member.ability,
    at = careerDate(w),
    trust = w.manager.trust;
  operate(w, { type: 'release-staff', role: 'youth' });
  expect(staffMember(w, 'youth')).toBeUndefined();
  expect(person.employment.find((j) => j.role === 'youth')!.to).toEqual(at);
  expect(person.employment.find((j) => j.role === 'player' && !j.to)).toEqual(playing);
  expect(w.players.find((p) => p.id === id)).toEqual(player);
  expect(person.ownCareer).toEqual(totals);
  expect(person.coaching!.ability).toBe(learned);
  expect(w.manager.trust).toBe(trust);
  validateWorld(w);
  expect(canonical(roundTrip(w))).toBe(canonical(w));
});
