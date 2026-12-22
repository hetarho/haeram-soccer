// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FacilityPart, World } from '../../../../../../packages/contracts/src/types';
import { FACILITY_PARTS, partTop } from '../../../../../../packages/engine/src/facilities';
import { clubOf } from '../../../../../../packages/engine/src/player-state';
import { compactMoney } from '../../../presentation/format';
import { careerWorld } from '../../../../../../packages/engine/src/career.testkit';
import registryData from '../../../../public/presentation/locales/index.json';
import korean from '../../../../public/presentation/locales/ko-KR.json';
import english from '../../../../public/presentation/locales/en-GB.json';
import type { LocalePack } from '../../../presentation/contracts';
import { createLoadedLocale } from '../../../presentation/locale';
import { validateRegistry } from '../../../presentation/registry';
import { setTextLocale } from '../../../presentation/text';
import type { GameClient } from '../../../runtime/client';
import { officeRead } from '../../../runtime/officeRead';
import type { Reply, View } from '../../../runtime/protocol';
import { gameStore, initialClientState } from '../../../runtime/store';
import { effectDestination } from '../lib/officeLedger';
import { AREA_FACILITY, FacilityUpgrade } from './FacilityWork';
import { StrategyBoard } from './StrategyBoard';

vi.mock('../../../entities/office', async (original) => ({
  ...(await original<typeof import('../../../entities/office')>()),
  FacilityArt: () => null,
}));

let root: Root | undefined;
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  gameStore.setState(initialClientState, true);
  history.replaceState(null, '', '/');
  setTextLocale();
  vi.unstubAllGlobals();
});

function stopped(w: World) {
  gameStore.setState(
    {
      ...initialClientState,
      busy: false,
      processing: false,
      clockRunning: false,
      view: { world: w, office: officeRead(w) } as View,
    },
    true,
  );
}
function mount() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  return container;
}

describe('facility works on the strategy board (→WEB-116, ECON-32/43)', () => {
  it('reads each stage on its topic card and starts the quoted work from the group page', async () => {
    const w = careerWorld({ seed: 'facility-board-start' });
    w.cash = '100000000000';
    w.stadium = 1;
    w.trainingGround = 0;
    w.academyFacility = 0;
    stopped(w);
    const command = vi.fn<GameClient['command']>();
    command.mockResolvedValue({ ok: true, requestId: 'work' } satisfies Reply);
    const client = { command } as unknown as GameClient;
    const container = mount();
    const draw = () => root!.render(createElement(StrategyBoard, { w, client }));

    history.replaceState(null, '', '/club-operations?view=investment');
    await act(async () => draw());
    for (const [area, part] of Object.entries(AREA_FACILITY)) {
      const card = container
        .querySelector(`#strategy-group-${area}`)!
        .closest<HTMLElement>('[data-surface="tile"]')!;
      expect(card.querySelector(`[data-facility-stage="${part}"]`)!.textContent).toContain(
        `${part === 'stadium' ? 1 : 0}/${partTop(part)}단계`,
      );
    }
    // Only the 1군, 유소년 and 경기장 groups build.
    expect(container.querySelectorAll('[data-facility-stage]')).toHaveLength(3);

    for (const [area, part] of Object.entries(AREA_FACILITY)) {
      history.replaceState(null, '', `/club-operations?view=investment&strategy=${area}`);
      await act(async () => draw());
      const page = container.querySelector<HTMLElement>(`#strategy-editor-${area}`)!;
      const editor = page.querySelector<HTMLElement>(`[data-control="facility:${part}"]`)!;
      expect(editor.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);
      const start = editor.querySelector<HTMLButtonElement>('button[data-ui="primary"]')!;
      expect(start.disabled).toBe(false);
      expect(editor.querySelectorAll('[data-money]')).toHaveLength(0);
      // The start opens its quote; nothing is sent until the quote is confirmed.
      await act(async () => start.click());
      expect(command).not.toHaveBeenCalled();
      const quote = document.querySelector<HTMLElement>('[role="dialog"]')!;
      const preview = officeRead(w).facilities[part];
      expect(quote.querySelectorAll('[data-future]')).toHaveLength(1);
      await act(async () =>
        quote.querySelector<HTMLButtonElement>('button[data-ui="primary"]')!.click(),
      );
      expect(command).toHaveBeenCalledExactlyOnceWith(
        {
          type: 'facility-upgrade',
          part,
          from: part === 'stadium' ? 1 : 0,
          cost: preview.next!.cost,
        },
        { background: true },
      );
      expect(document.querySelector('[role="dialog"]')).toBeNull();
      // Its continuation is set beside it, on the same group page.
      await act(async () =>
        editor.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(),
      );
      expect(command).toHaveBeenLastCalledWith(
        { type: 'facility-auto-upgrade', part, enabled: true },
        { background: true },
      );
      command.mockClear();
    }
  });

  it.each([undefined, 'awaiting-funds'] as const)(
    'shows the unaffordable training work cost and balance with continuation %s',
    async (continuation) => {
      const w = careerWorld({ seed: 'facility-shortfall' });
      w.trainingGround = 0;
      w.cash = '0';
      w.facilityAutoUpgrade = continuation ? { training: continuation } : {};
      stopped(w);
      const office = officeRead(w);
      const preview = office.facilities.training;
      const client = { command: vi.fn() } as unknown as GameClient;
      const container = mount();
      await act(async () =>
        root!.render(createElement(FacilityUpgrade, { w, part: 'training', office, client })),
      );
      const control = container.querySelector<HTMLElement>('[data-control="facility:training"]')!;
      expect(control.querySelector<HTMLButtonElement>('button[data-ui="primary"]')!.disabled).toBe(
        true,
      );
      const amounts = [...control.querySelectorAll('[data-money]')].map(
        (element) => element.textContent,
      );
      expect(amounts).toEqual([
        compactMoney(preview.next!.cost, clubOf(w).country, w.year),
        compactMoney(w.cash, clubOf(w).country, w.year),
        compactMoney(preview.cashAfter, clubOf(w).country, w.year),
      ]);
    },
  );

  it('opens an effect factor of a facility on the board group that builds it', async () => {
    const w = careerWorld({ seed: 'facility-board-factor' });
    stopped(w);
    const client = { command: vi.fn() } as unknown as GameClient;
    const container = mount();
    for (const [area, part] of Object.entries(AREA_FACILITY)) {
      // The effects page sends a facility's factor where its works are set (→WEB-116).
      const destination = effectDestination({ kind: 'facility', part });
      expect(destination).toEqual({ kind: 'strategy', area, control: `facility:${part}` });
      history.replaceState(
        null,
        '',
        `/club-operations?view=investment&strategy=${area}&control=facility:${part}`,
      );
      await act(async () => root!.render(createElement(StrategyBoard, { key: area, w, client })));
      await act(async () => {
        await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      });
      expect(document.activeElement).toBe(
        container.querySelector(`#strategy-editor-${area} [data-control="facility:${part}"]`),
      );
    }
  });

  it('keeps the continuation checkbox and its localized states on the board', async () => {
    const w = careerWorld({ seed: 'facility-automation-ui' });
    w.stadium = 1;
    w.academyFacility = 1;
    w.facilityWorks = { stadium: { to: 2, year: w.year, day: 0 } };
    w.facilityAutoUpgrade = { stadium: 'armed', academy: 'awaiting-funds' };
    stopped(w);
    const command = vi.fn<GameClient['command']>();
    const reply = { ok: true, requestId: 'setting' } satisfies Reply;
    let finish!: (reply: Reply) => void;
    const pending = new Promise<Reply>((resolve) => {
      finish = resolve;
    });
    command.mockReturnValueOnce(pending).mockResolvedValue(reply);
    const client = { command } as unknown as GameClient;
    const container = mount();
    const draw = () => {
      const office = officeRead(w);
      root!.render(
        FACILITY_PARTS.map((part) =>
          createElement(FacilityUpgrade, { key: part, w, part, office, client }),
        ),
      );
    };
    const checkbox = (part: FacilityPart) =>
      container.querySelector<HTMLInputElement>(
        `[data-control="facility:${part}"] input[type=checkbox]`,
      )!;
    const label = (part: FacilityPart) => checkbox(part).labels![0]!.textContent;
    const status = (part: FacilityPart) => {
      const id = checkbox(part).getAttribute('aria-describedby');
      return id && document.getElementById(id)?.textContent;
    };
    await act(async () => draw());

    expect(container.querySelectorAll('input[type=checkbox]')).toHaveLength(3);
    expect(label('stadium')).toContain('재건축 포함');
    expect(checkbox('stadium').checked).toBe(true);
    expect(status('stadium')).toContain('공사 중');
    expect(checkbox('training').checked).toBe(false);
    expect(status('training')).toBeNull();
    expect(checkbox('academy').checked).toBe(true);
    expect(status('academy')).toBe(korean.messages['facility.auto.awaitingFunds']);

    const registry = validateRegistry(registryData, 'locale');
    await act(async () =>
      setTextLocale(createLoadedLocale(registry, english as LocalePack, korean as LocalePack)),
    );
    expect(label('stadium')).toBe(english.messages['facility.auto.stadiumLabel']);
    expect(label('training')).toBe(
      english.messages['facility.auto.label'].replace(
        '{part}',
        english.messages['copy.outcome.e9dbbe23f3'],
      ),
    );
    expect(status('academy')).toBe(english.messages['facility.auto.awaitingFunds']);

    await act(async () => checkbox('training').click());
    expect(command).toHaveBeenCalledExactlyOnceWith(
      { type: 'facility-auto-upgrade', part: 'training', enabled: true },
      { background: true },
    );
    expect(checkbox('training').disabled).toBe(true);
    await act(async () => checkbox('training').click());
    expect(command).toHaveBeenCalledTimes(1);
    await act(async () => {
      w.facilityAutoUpgrade = { ...w.facilityAutoUpgrade, training: 'armed' };
      finish(reply);
      draw();
    });
    expect(checkbox('training').checked).toBe(true);
    expect(status('training')).toBe(english.messages['facility.auto.manualStart']);

    w.academyFacility = partTop('academy');
    await act(async () => draw());
    expect(checkbox('academy').checked).toBe(false);
    expect(checkbox('academy').disabled).toBe(true);
    expect(status('academy')).toBe(english.messages['copy.InvestmentView.c36d1bbda5']);
    await act(async () => checkbox('academy').click());
    expect(command).toHaveBeenCalledTimes(1);
    await act(async () => checkbox('stadium').click());
    expect(command).toHaveBeenLastCalledWith(
      { type: 'facility-auto-upgrade', part: 'stadium', enabled: false },
      { background: true },
    );
  });
});
