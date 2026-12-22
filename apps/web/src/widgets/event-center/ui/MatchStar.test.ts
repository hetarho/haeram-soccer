// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type {
  Fixture,
  InboxItem,
  MatchPlayback,
  Player,
  World,
} from '../../../../../../packages/contracts/src/types';
import { ATTRIBUTES } from '../../../../../../packages/contracts/src/player';
import { FORMATIONS } from '../../../../../../packages/engine/src/player';
import type { GameClient } from '../../../runtime/client';
import type { ProgressionController } from '../../../runtime/progression';
import type { View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { useNavigation } from '../../../shared/routing/state';
import { useTaskMemory } from '../../../shared/routing/taskMemory';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { setLocaleFormatters } from '../../../presentation/format';
import { validateRegistry } from '../../../presentation/registry';
import { setTextLocale } from '../../../presentation/text';
import registry from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import german from '../../../../public/presentation/locales/de-DE.json';
import { usePlayerDetail } from '../../../entities/player';
import { EventCard } from './EventCenter';
import { MatchStar } from './MatchStar';

const player = (id: string, name: string, position: string, ability = 70) =>
  ({
    id,
    name,
    position,
    positions: { [position]: 3 },
    status: 'active',
    attrs: Object.fromEntries(ATTRIBUTES.map((key) => [key, ability])),
    fatigue: 0,
    adaptation: 1,
  }) as unknown as Player;

const choice = player('keeper', 'Alex Park', 'GK');
const striker = player('forward', 'Rio Silva', 'ST');
const sub = player('sub', 'Kai Jones', 'ST', 40);
const opponent = player('opponent', 'Lex Lee', 'GK');
const fixture = (away: boolean) =>
  ({
    id: 'fixture',
    year: 1950,
    round: 1,
    kind: 'league',
    home: away ? 'other' : 'own',
    away: away ? 'own' : 'other',
  }) as Fixture;
function world(away = false) {
  return {
    id: 'career',
    seed: 'fixture',
    year: 1950,
    playerClub: 'own',
    calendar: { day: 6 },
    clubs: [{ id: 'own', name: 'Our Club', country: 'ENG' }],
    fixtures: [fixture(away)],
    cups: [],
    europe: [],
    tactic: 'balanced',
    players: [
      choice,
      striker,
      sub,
      player('banned', 'Ben Green', 'ST', 99),
      ...FORMATIONS.balanced.slots
        .slice(1, -1)
        .map(({ position }, i) => player('starter-' + i, 'Starter ' + i, position)),
    ],
    discipline: {
      bans: [{ player: 'banned', club: 'own', matches: 1, scope: 'league', reason: 'yellows' }],
      out: [],
      yellows: {},
    },
  } as unknown as World;
}
const line = (player: Player, score: number, minutes: number, goals = 0, assists = 0) => ({
  id: player.id,
  metrics: [goals, assists, 0, 0, 0, 0, 0, 0, 0, 0, minutes, 0],
  rating: [score, 0],
});
function playback(away = false) {
  const own = [line(choice, 80, 90), line(striker, 74, 66, 1, 2), line(sub, 80, 24, 2)];
  const other = [line(opponent, 98, 90)];
  return {
    record: {
      ...fixture(away),
      players: away ? [...other, ...own] : [...own, ...other],
      lineCounts: away ? [1, 3] : [3, 1],
    },
    squads: away ? [[opponent], [choice, striker, sub]] : [[choice, striker, sub], [opponent]],
    frames: [],
  } as unknown as MatchPlayback;
}
const command = vi.fn();
const client = { command, whenIdle: async () => {} } as unknown as GameClient;
const controller = {
  clearMatchEve: vi.fn(),
  playThrough: vi.fn(),
  beginWatch: vi.fn(),
  endWatch: vi.fn(),
  pause: vi.fn(),
} as unknown as ProgressionController;
const item = { id: 'notice', kind: 'match', ref: 'fixture' } as InboxItem;
let node: HTMLDivElement;
let root: Root;
let live: MatchPlayback;
function publish(w: World) {
  useTaskMemory.getState().activate(w.id);
  gameStore.setState(
    { ...initialClientState, busy: false, processing: false, view: { world: w } as View },
    true,
  );
}
const nav = useNavigation.getState();
const popover = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover');
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // happy-dom lacks the top layer. Use the real Select, stubbing only native presentation.
  if (!popover)
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      configurable: true,
      value: vi.fn(),
    });
  live = playback();
  command.mockResolvedValue({ ok: true, playback: live });
  useNavigation.setState({ page: 'dashboard', setPage: vi.fn() });
  publish(world());
  node = document.createElement('div');
  document.body.appendChild(node);
  root = createRoot(node);
});
afterEach(async () => {
  await act(async () => root.unmount());
  node.remove();
  gameStore.setState(initialClientState, true);
  useTaskMemory.getState().activate('clear');
  if (!popover) Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  useNavigation.setState(nav, true);
  usePlayerDetail.getState().close();
  setTextLocale();
  setLocaleFormatters();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
const card = () => createElement(EventCard, { client, controller, item });
const showCard = () => act(async () => root.render(card()));
const pick = () => node.querySelector<HTMLButtonElement>('[role=combobox]');
const watch = () => node.querySelector<HTMLButtonElement>('[data-ui=primary]')!;
const skip = () =>
  Array.from(node.querySelectorAll('button')).find((b) => b.textContent?.includes('결과만'))!;

const click = (button: HTMLElement) => act(async () => button.click());
const option = (label: string) =>
  [...node.querySelectorAll<HTMLElement>('[role=option]')].find((o) =>
    o.textContent?.includes(label),
  )!;
const choose = async (label: string) => {
  await click(pick()!);
  await click(option(label));
};
const showPick = (
  finished: boolean,
  active = live,
  w: World = gameStore.getSnapshot().view!.world,
) => act(async () => root.render(createElement(MatchStar, { w, playback: active, finished })));
const begin = async (name = choice.name) => {
  await showCard();
  await choose(name);
  await click(watch());
};

it('leaves both match actions available beside an optional pick', async () => {
  await showCard();
  expect(watch().disabled).toBe(false);
  expect(skip().disabled).toBe(false);
  expect(pick()).not.toBeNull();
  expect(node.textContent).toContain('관전 전용');
  await click(pick()!);
  expect(option(choice.name).textContent).toContain('Alex Park · GK');
  expect(option(striker.name).textContent).toContain('Rio Silva · ST');
  expect(node.querySelectorAll('[role=option]')).toHaveLength(12);
  expect(option('Ben Green')).toBeUndefined();
  expect(option(sub.name)).toBeUndefined();
  await click(option(striker.name));
  await choose('예측 안 함');
  await click(watch());
  expect(command).toHaveBeenCalledOnce();
  expect(command).toHaveBeenCalledWith({ type: 'next-match' }, { background: false });
  expect(useNavigation.getState().setPage).toHaveBeenCalledWith('match');
  await showPick(true);
  expect(node.textContent).toBe('');
});

it('does not allow changes while a request is running', async () => {
  gameStore.setState({ processing: true });
  await showCard();
  expect(pick()?.disabled).toBe(true);
  expect(watch().disabled).toBe(true);
  expect(skip().disabled).toBe(true);
});

it('locks only the final pick for the watch and waits through a resumed presentation', async () => {
  const original = structuredClone(live);
  await showCard();
  await choose(striker.name);
  await choose(choice.name);
  expect(command).not.toHaveBeenCalled();
  await click(watch());
  await showPick(false);
  expect(node.textContent).toContain(choice.name);
  expect(node.querySelector('button')).toBeNull();
  expect(node.innerHTML).not.toMatch(/평점|맞혔|8\.0|도움|Kai Jones|medal/);
  await act(async () => root.render(null));
  const resumed = { ...live, staged: { done: true } };
  await showPick(false, resumed);
  expect(node.textContent).toContain(choice.name);
  expect(node.textContent).not.toContain('평점');
  await showPick(true, resumed);
  expect(node.textContent).toContain('최고 평점 선수를 맞혔어요');
  expect(node.textContent).toContain('평점 8.0');
  expect(node.textContent).toContain(sub.name);
  expect(node.textContent).not.toContain(opponent.name);
  expect(live).toEqual(original);
});

it('counts an away substitute ahead of the starter, keeps player links and updates locale', async () => {
  publish(world(true));
  live = playback(true);
  live.record.players[3].rating = [91, 0];
  command.mockResolvedValue({ ok: true, playback: live });
  await begin(striker.name);
  await showPick(true);
  expect(node.textContent).toContain('이번엔 다른 선수가 앞섰어요.');
  expect(node.textContent).toContain('평점 7.4');
  expect(node.textContent).toContain('66분 · 1골 · 2도움');
  expect(node.textContent).toContain('우리 팀 최고 평점 9.1');
  expect(node.textContent).not.toContain('9.8');
  const links = node.querySelectorAll('button');
  expect([...links].map((b) => b.textContent)).toEqual([striker.name, sub.name]);
  await click(links[1]);
  expect(usePlayerDetail.getState().id).toBe(sub.id);
  await act(async () => {
    const locale = createLoadedLocale(
      validateRegistry(registry, 'locale'),
      german as LocalePack,
      korean as LocalePack,
    );
    setLocaleFormatters(locale.formatters);
    setTextLocale(locale);
  });
  expect(node.textContent).toContain('7,4');
  expect(node.textContent).toContain('9,1');
  expect(node.textContent).toContain(german.messages['match.star.miss']);
  expect(node.textContent).toContain(sub.name);
});

it('gives a sole winner credit and disregards unused bench players without ratings', async () => {
  live.record.players[2].metrics[10] = 0;
  delete live.record.players[2].rating;
  await begin();
  await showPick(true);
  expect(node.textContent).toContain('맞혔어요!');
  expect(node.textContent).toContain('8.0');
  expect(node.textContent).not.toContain(sub.name);
});

it.each(['absent', 'unused', 'no ratings', 'missing grade', 'invalid grade', 'missing split'])(
  'voids a pick with %s',
  async (issue) => {
    const { players } = live.record;
    if (issue === 'absent') players[0].id = 'replacement';
    if (issue === 'unused') {
      players[0].metrics[10] = 0;
      delete players[0].rating;
    }
    if (issue === 'no ratings') for (const player of players) delete player.rating;
    if (issue === 'missing grade') delete players[2].rating;
    if (issue === 'invalid grade') players[0].rating = [101, 0];
    if (issue === 'missing split') delete live.record.lineCounts;
    await begin();
    await showPick(true);
    expect(node.textContent).toContain(choice.name);
    expect(node.textContent).toContain('예측은 무효예요');
    expect(node.textContent).not.toMatch(/맞혔|앞섰/);
  },
);

it.each(['dismiss', 'play through', 'failure', 'wrong game', 'wrong match', 'failed reply'])(
  'does not lock a choice on %s',
  async (action) => {
    await showCard();
    await choose(choice.name);
    if (action === 'play through') {
      await click(skip());
      expect(controller.playThrough).toHaveBeenCalledOnce();
      expect(command).not.toHaveBeenCalled();
    } else if (action === 'dismiss') {
      await act(async () => root.render(null));
      expect(command).not.toHaveBeenCalled();
    } else {
      if (action === 'failure') command.mockRejectedValueOnce(new Error('unavailable'));
      if (action === 'failed reply') command.mockResolvedValueOnce({ ok: false, playback: live });
      if (action === 'wrong match') live.record.id = 'other';
      if (action === 'wrong game')
        command.mockImplementationOnce(async () => {
          publish({ ...world(), id: 'different' });
          return { ok: true, playback: live };
        });
      await click(watch());
    }
    await showPick(true);
    expect(node.textContent).toBe('');
  },
);

it('never attaches the pick to another playback or career, even with identical fixture IDs', async () => {
  await begin();
  await showPick(false);
  expect(node.textContent).toContain(choice.name);
  await showPick(true, playback());
  expect(node.textContent).toBe('');
  await showPick(true, live, { ...world(), id: 'new-game' });
  expect(node.textContent).toBe('');
});
