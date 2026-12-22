// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Club,
  LegendsMatch as LegendsRead,
  LegendsStarter,
  MatchPlayback,
  World,
} from '../../../../../../packages/contracts/src/types';
import { FORMATIONS } from '../../../../../../packages/engine/src/player';
import { worldMarketFixture } from '../../../../../../packages/engine/src/world-market.testkit';
import registry from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import { displayMessage, setTextLocale } from '../../../presentation/text';
import { PlaybackStaging } from '../../../runtime/staging';
import { gameStore, initialClientState } from '../../../runtime/store';
import type { GameClient } from '../../../runtime/client';
import type { View } from '../../../runtime/protocol';
import { MatchReport } from '../../../features/match-viewer';
import { legendsMatch } from '../../../../../../packages/engine/src/legends-match';
import { LegendsMatch } from './LegendsMatch';
import { RecordsRoom } from './RecordsRoom';

vi.mock('../../../shared/ui/Dialog', () => ({
  Dialog: ({ children, actions }: { children: ReactNode; actions?: ReactNode }) =>
    createElement('section', null, children, actions),
}));
vi.mock('../../../presentation/react', async (original) => ({
  ...(await original<typeof import('../../../presentation/react')>()),
  useLocale: () => ({ t: displayMessage }),
}));
/** The theatre without its canvas: its world, and a button that ends the match on the screen. */
const theatre = vi.hoisted(() => ({ world: undefined as World | undefined }));
vi.mock('../../../features/match-viewer', async (original) => {
  const { createElement, useState } = await import('react');
  return {
    ...(await original<typeof import('../../../features/match-viewer')>()),
    Pitch: ({
      playback,
      world,
      onFinish,
      actions,
    }: {
      playback: MatchPlayback;
      world: World;
      onFinish: (id: string) => void;
      actions: (at: { finished: boolean; reveal: () => void }) => ReactNode;
    }) => {
      theatre.world = world;
      const [done, setDone] = useState<string>();
      const finish = () => {
        setDone(playback.record.id);
        onFinish(playback.record.id);
      };
      return createElement(
        'div',
        { 'data-testid': 'theatre' },
        actions({ finished: done === playback.record.id, reveal: finish }),
      );
    },
  };
});

const loaded = (pack: typeof korean | typeof english) =>
  createLoadedLocale(
    validateRegistry(registry, 'locale'),
    pack as LocalePack,
    korean as LocalePack,
  );
const starters = (side: string, former?: LegendsStarter['former']): LegendsStarter[] =>
  FORMATIONS.balanced.slots.map(({ position }, i) => ({
    id: `${side}:${i}`,
    name: `${side} ${i}`,
    position,
    ovr: 60 + i,
    ...(former && { former }),
  }));
const club = { id: 'legends', name: '레전드 팀', short: '레전드' } as Club;
const ready: LegendsRead = {
  club,
  found: 20,
  missing: [],
  elevens: [starters('Now'), starters('Then', { seasons: 7, appearances: 1234, goals: 56 })],
};
const SCORES = [
  { home: 2, away: 1 },
  { home: 0, away: 3 },
  { home: 1, away: 1 },
];

const idle = { ...initialClientState, processing: false, busy: false };
let root: Root, container: HTMLDivElement;
let stop: ReturnType<typeof vi.spyOn>, replace: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  setTextLocale(loaded(korean));
  gameStore.publish(idle);
  stop = vi.spyOn(PlaybackStaging.prototype, 'stop');
  // Publish the match as it is: drawing its frames is staging.test.ts's.
  replace = vi.spyOn(PlaybackStaging.prototype, 'replace').mockImplementation(function (
    this: PlaybackStaging,
    playback?: MatchPlayback,
  ) {
    (this as unknown as { publish(p?: MatchPlayback): void }).publish(playback);
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  gameStore.publish(idle);
  setTextLocale();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const w = worldMarketFixture();
const show = (legendsMatch: (seed?: number) => Promise<LegendsRead>) =>
  act(async () =>
    root.render(createElement(LegendsMatch, { w, client: { legendsMatch }, onClose: () => {} })),
  );
const button = (id: keyof typeof korean.messages) =>
  [...container.querySelectorAll('button')].find(
    (node) => node.textContent === korean.messages[id],
  );
const press = (id: keyof typeof korean.messages) => act(async () => button(id)!.click());
/** Answers the elevens, then a match per kick-off with the scores above in turn. */
const matches = () => {
  let played = 0;
  return vi.fn(async (seed?: number): Promise<LegendsRead> => {
    if (seed === undefined) return ready;
    const playback = {
      record: { id: `legends:${played}`, score: SCORES[played % SCORES.length] },
      script: {},
      frames: [],
      squads: [[], []],
    } as unknown as MatchPlayback;
    played++;
    return { ...ready, playback };
  });
};

describe('the match against our former players (LEGEND-2/4/5)', () => {
  it('stays locked with the number found and the positions missing', async () => {
    await show(async () => ({ club, found: 6, missing: ['GK', 'ST'] }));
    expect(container.textContent).toContain('찾은 옛 선수는 6명');
    expect(container.textContent).toContain('아직 비어 있는 자리: GK, ST');
    expect(button('legends.kickoff')).toBeUndefined();
  });

  it('shows both elevens with position, rating and career, and links nobody', async () => {
    await show(matches());
    const rows = [...container.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(11);
    expect(rows[3]!.textContent).toContain('Now 3');
    expect(rows[3]!.textContent).toContain('Then 3');
    expect(rows[3]!.textContent).toContain('63');
    expect(rows[3]!.textContent).toContain(FORMATIONS.balanced.slots[3]!.position);
    expect(rows[3]!.textContent).toContain('통산 7시즌 1,234경기 56골');
    expect(container.textContent).toContain(korean.messages['legends.attributes']);
    expect(container.querySelectorAll('a, table button')).toHaveLength(0);
    await act(async () => setTextLocale(loaded(english)));
    expect(container.textContent).toContain('Seasons 7 · Apps 1,234 · Goals 56');
    expect(container.textContent).not.toMatch(/[가-힣]/);
  });

  it('kicks off, plays again and counts each finished match once', async () => {
    const ask = matches();
    await show(ask);
    await press('legends.kickoff');
    expect(container.querySelector('[data-testid="theatre"]')).not.toBeNull();
    expect(theatre.world!.clubs.map((c) => c.id)).toContain('legends');
    expect(w.clubs.map((c) => c.id)).not.toContain('legends');
    // Nothing of the result shows before the match ends.
    expect(container.textContent).not.toContain('이번 대결');
    expect(button('legends.again')).toBeUndefined();
    await press('copy.LiveSeason.1547b2a6d2');
    expect(container.textContent).toContain('이번 대결 1승 0무 0패');
    await press('legends.again');
    expect(container.textContent).not.toContain('이번 대결');
    await press('copy.LiveSeason.1547b2a6d2');
    await press('legends.again');
    await press('copy.LiveSeason.1547b2a6d2');
    expect(container.textContent).toContain('이번 대결 1승 1무 1패');
    const seeds = ask.mock.calls.slice(1).map(([seed]) => seed!);
    expect(new Set(seeds).size).toBe(3);
    for (const seed of seeds) expect(Number.isInteger(seed) && seed >= 0).toBe(true);
    await press('legends.open');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(11);
    expect(container.textContent).toContain('이번 대결 1승 1무 1패');
  });

  it('stops its own staging on leaving and drops a match still on its way', async () => {
    let answer!: (read: LegendsRead) => void;
    await show(async (seed) =>
      seed === undefined
        ? ready
        : new Promise<LegendsRead>((resolve) => {
            answer = resolve;
          }),
    );
    await press('legends.kickoff');
    expect(button('legends.kickoff')!.disabled).toBe(true);
    stop.mockClear();
    await act(async () => root.render(null));
    expect(stop).toHaveBeenCalled();
    await act(async () => answer({ ...ready, playback: { script: {} } as MatchPlayback }));
    expect(replace).not.toHaveBeenCalled();
  });

  it('starts nothing while the calendar runs', async () => {
    gameStore.publish({ ...idle, clockRunning: true });
    const ask = matches();
    await show(ask);
    expect(button('legends.kickoff')!.disabled).toBe(true);
    expect(container.textContent).toContain(korean.messages['legends.running']);
    await press('legends.kickoff');
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('says so when a match cannot be prepared, and can try again', async () => {
    const ask = matches();
    ask.mockImplementationOnce(async () => ready);
    ask.mockImplementationOnce(async () => {
      throw new Error('no');
    });
    await show(ask);
    await press('legends.kickoff');
    expect(container.querySelector('[role="alert"]')!.textContent).toBe(
      korean.messages['legends.failed'],
    );
    await press('legends.kickoff');
    expect(container.querySelector('[data-testid="theatre"]')).not.toBeNull();
  });

  it('reports the finished exhibition without a way to a team sheet', async () => {
    const career = worldMarketFixture();
    career.players.push(
      ...career.players.map((p) => ({ ...p, id: `old:${p.id}`, status: 'retired' as const })),
    );
    const { club, playback } = legendsMatch(career, 1);
    const world = { ...career, clubs: [...career.clubs, club] };
    await act(async () =>
      root.render(createElement(MatchReport, { record: playback!.record, w: world })),
    );
    expect(container.textContent).toContain(korean.messages['legends.title']);
    expect(container.querySelector('a')).toBeNull();
    for (const node of container.querySelectorAll('button'))
      for (const side of ['own', club.name]) expect(node.textContent).not.toBe(side);
  });

  it('opens from the honours of the record room only while the calendar stands', async () => {
    history.replaceState(null, '', '/history?section=club&view=honours');
    const client = { legendsMatch: async () => ready } as unknown as GameClient;
    const room = (clockRunning: boolean) =>
      act(async () =>
        root.render(
          createElement(RecordsRoom, {
            client,
            state: {
              ...idle,
              clockRunning,
              view: { world: w, totalMatches: 0 } as unknown as View,
            },
          }),
        ),
      );
    await room(true);
    expect(button('legends.open')!.disabled).toBe(true);
    await room(false);
    await press('legends.open');
    await vi.waitFor(() =>
      act(async () => expect(container.querySelectorAll('tbody tr')).toHaveLength(11)),
    );
    history.replaceState(null, '', '/');
  });
});
