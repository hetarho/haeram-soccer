import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { sourceMessages } from '../../../../packages/contracts/src/source-messages';
import { message, type SourceMessageId } from '../../../../packages/contracts/src/messages';
import { verbatimParameters } from '../../../../packages/contracts/src/message-parameters';
import { createLoadedLocale } from './locale';
import { LocalizedMessage } from './LocalizedMessage';
import {
  decimalParameters,
  displayMessage,
  localizeText,
  localizeValue,
  setTextLocale,
} from './text';
import type { LocalePack } from './contracts';
import { validateRegistry } from './registry';

const korean: LocalePack = JSON.parse(
  readFileSync(new URL('../../public/presentation/locales/ko-KR.json', import.meta.url), 'utf8'),
);
const idFor = (text: string) =>
  Object.entries(sourceMessages).find(([, source]) => source === text)![0] as SourceMessageId;
const select = (messages: LocalePack['messages']) =>
  setTextLocale(
    createLoadedLocale(
      {
        schemaVersion: 1,
        defaultId: 'ko-KR',
        entries: [
          { id: 'ko-KR', label: '한국어', direction: 'ltr', resource: 'ko-KR.json' },
          { id: 'en-GB', label: 'English', direction: 'ltr', resource: 'en-GB.json' },
        ],
      },
      { schemaVersion: 1, id: 'en-GB', messages },
      korean,
    ),
  );
afterEach(() => setTextLocale());

describe('source prose and display translation', () => {
  it('resolves the two elite stadium step names from stored source prose in every pack (→ECON-32)', () => {
    const registry = JSON.parse(
      readFileSync(
        new URL('../../public/presentation/locales/index.json', import.meta.url),
        'utf8',
      ),
    ) as { entries: { resource: string }[] };
    for (const { resource } of registry.entries) {
      const pack: LocalePack = JSON.parse(
        readFileSync(
          new URL(`../../public/presentation/locales/${resource}`, import.meta.url),
          'utf8',
        ),
      );
      select(pack.messages);
      for (const id of ['facility.stadium.grandGround', 'facility.stadium.upperTier'] as const) {
        expect(pack.messages[id]).toBeTruthy();
        expect(localizeValue(message(id))).toBe(pack.messages[id]);
      }
    }
  });

  it('leaves sentences that share words with the other-worlds templates alone in every pack', () => {
    // A stored sentence around the same words must keep its own translation (→MULTI-4).
    const scores =
      '모든 대회의 90분 스코어 기준이에요. 승부차기로 끝난 동점 경기는 무승부로 집계해요.';
    const own = idFor(scores);
    const registry = JSON.parse(
      readFileSync(
        new URL('../../public/presentation/locales/index.json', import.meta.url),
        'utf8',
      ),
    ) as { entries: { id: string; resource: string }[] };
    for (const { id, resource } of registry.entries.filter((entry) => entry.id !== 'ko-KR')) {
      const pack: LocalePack = JSON.parse(
        readFileSync(
          new URL(`../../public/presentation/locales/${resource}`, import.meta.url),
          'utf8',
        ),
      );
      select(pack.messages);
      expect(localizeText(scores), id).toBe(pack.messages[own]);
      expect(localizeText('100곳 중 3곳'), id).toBe('100곳 중 3곳');
      expect(localizeText(message('otherWorlds.real', { score: '2–0', count: 6 })), id).toBe(
        displayMessage('otherWorlds.real', { score: '2–0', count: 6 }),
      );
    }
  });

  it('keeps every canonical source message unchanged without reading a locale', () => {
    for (const id of Object.keys(sourceMessages) as SourceMessageId[])
      expect(message(id)).toBe(sourceMessages[id]);
    const id = idFor('약 {p0}주');
    expect(message(id, { p0: '$&{literal}' })).toBe('약 $&{literal}주');
    select({ [id]: 'About {p0} weeks' });
    expect(message(id, { p0: 3 })).toBe('약 3주');
    expect(displayMessage(id, { p0: 3 })).toBe('About 3 weeks');
  });

  it('translates exact source labels and recognized historical templates without mutating data', () => {
    const label = idFor('인수'),
      weeks = idFor('약 {p0}주');
    select({ [label]: 'Takeover', [weeks]: 'About {p0} weeks' });
    const record = {
      label: '인수',
      detail: '약 3주',
      unknown: '아카이브에만 존재하는 오래된 소식',
    };
    expect(localizeValue([record.label, record.detail, 3])).toEqual([
      'Takeover',
      'About 3 weeks',
      3,
    ]);
    expect(localizeText(' 인수 ')).toBe(' Takeover ');
    expect(localizeText(record.unknown)).toBe(record.unknown);
    expect(localizeValue(record)).toBe(record);
    expect(record.detail).toBe('약 3주');
  });

  it('reads the exhibition lines whole and leaves other prose to its own message (→LEGEND-4)', () => {
    const pack: LocalePack = JSON.parse(
      readFileSync(
        new URL('../../public/presentation/locales/en-GB.json', import.meta.url),
        'utf8',
      ),
    );
    select(pack.messages);
    expect(
      localizeValue(message('legends.career', { seasons: 7, appearances: 90, goals: 5 })),
    ).toBe('Seasons 7 · Apps 90 · Goals 5');
    expect(localizeValue(message('legends.tally', { won: 2, drawn: 1, lost: 0 }))).toBe(
      'This visit: 2W 1D 0L',
    );
    expect(localizeValue(message('copy.LeagueInsights.9f2c790122', { p0: 2, p1: 1, p2: 0 }))).toBe(
      '2W 1D 0L',
    );
  });

  it('keeps saved project reports translatable after their producer retires', () => {
    const directory = new URL('../../public/presentation/locales/', import.meta.url);
    const registry = validateRegistry(
      JSON.parse(readFileSync(new URL('index.json', directory), 'utf8')),
      'locale',
    );
    const english: LocalePack = JSON.parse(readFileSync(new URL('en-GB.json', directory), 'utf8'));
    const saved = Object.freeze({
      title: '인수, 대형 투자 유치',
      detail:
        '새 구단주와 대규모 투자로 앞으로 몇 시즌 동안 전력이 크게 오를 전망이에요. 지금 전력 64.',
    });
    select(english.messages);
    expect(localizeText(saved.title)).toBe('인수 attracts major investment');
    expect(localizeText(saved.detail)).toBe(
      "A new owner and heavy investment should lift the team's strength considerably over the next few seasons. Current strength 64.",
    );
    for (const entry of registry.entries) {
      const pack: LocalePack = JSON.parse(readFileSync(new URL(entry.resource, directory), 'utf8'));
      expect(pack.messages['copy.dynamics.d1735c6a1e']).toContain('{p0}');
      expect(pack.messages['copy.dynamics.f3616ce2a8']).toContain('{p0}');
    }
    setTextLocale();
    expect(localizeText(saved.title)).toBe(saved.title);
    expect(localizeText(saved.detail)).toBe(saved.detail);
  });

  it('translates authored competition names inside generated messages', () => {
    const directory = new URL('../../public/presentation/locales/', import.meta.url);
    const registry = validateRegistry(
      JSON.parse(readFileSync(new URL('index.json', directory), 'utf8')),
      'locale',
    );
    const english: LocalePack = JSON.parse(readFileSync(new URL('en-GB.json', directory), 'utf8'));
    setTextLocale(createLoadedLocale(registry, english, korean));
    const id = 'copy.cups.f3b8bcee16';
    expect(displayMessage(id, { p0: '국내 컵' })).not.toMatch(/[가-힣]/);
    expect(localizeText(message(id, { p0: '국내 컵' }))).not.toMatch(/[가-힣]/);
  });

  it("shows a generated plan report's fractional figures in the reader's decimal notation", () => {
    const directory = new URL('../../public/presentation/locales/', import.meta.url);
    const registry = validateRegistry(
      JSON.parse(readFileSync(new URL('index.json', directory), 'utf8')),
      'locale',
    );
    const pack = (resource: string): LocalePack =>
      JSON.parse(readFileSync(new URL(resource, directory), 'utf8'));
    for (const [id, names] of Object.entries(decimalParameters))
      for (const name of names)
        expect(sourceMessages[id as SourceMessageId]).toContain(`{${name}}`);
    // The engine writes source digits, so the saved report reads the same in every locale.
    const runway = message('delegation.plan.runway', {
        years: 0.25,
        capital: '£9,000',
        seasons: 1,
      }),
      youth = message('delegation.plan.youth', {
        share: 0.5,
        budget: '£100',
        pay: '£50',
        level: '기본 운영',
        cost: '£50',
      });
    const currentYouth = message('delegation.floor.youth', {
      share: 1.6,
      budget: '£100',
      pay: '£50',
      level: '기본 운영',
      cost: '£50',
    });
    expect(runway).toContain('0.25');
    setTextLocale(createLoadedLocale(registry, pack('de-DE.json'), korean));
    expect(localizeText(runway)).toContain('0,25');
    expect(localizeText(currentYouth)).toContain('1,6');
    expect(localizeText(runway)).not.toContain('0.25');
    expect(localizeText(runway)).toContain('£9,000');
    expect(localizeText(youth)).toContain('0,5');
    // A whole number of years reads as written.
    expect(localizeText(message('delegation.plan.runwayNone', { years: 1, capital: '£0' }))).toBe(
      (pack('de-DE.json').messages['delegation.plan.runwayNone'] as string)
        .replace('{years}', '1')
        .replace('{capital}', '£0'),
    );
    setTextLocale(createLoadedLocale(registry, pack('en-GB.json'), korean));
    expect(localizeText(runway)).toContain('0.25');
  });

  it('preserves identity parameters even when a name happens to equal a translated label', () => {
    const [id, names] = Object.entries(verbatimParameters).find(
      ([id, names]) =>
        names.includes('p0') && sourceMessages[id as SourceMessageId].includes('{p0}'),
    )!;
    const source = sourceMessages[id as SourceMessageId];
    const parameters = Object.fromEntries(
      [...source.matchAll(/\{(p\d+)\}/g)].map((match) => [match[1], '인수']),
    );
    const translation = Object.keys(parameters)
      .map((name) => `{${name}}`)
      .join(' / ');
    select({ [id]: translation, [idFor('인수')]: 'Takeover' });
    expect(names).toContain('p0');
    expect(displayMessage(id as SourceMessageId, parameters).split(' / ')[0]).toBe('인수');
  });

  it('reorders rich inline content, escapes text and updates when the selected locale changes', () => {
    const id = idFor('난이도 {p0}');
    const node = createElement(LocalizedMessage, {
      id,
      values: { p0: createElement('strong', null, '<hard>') },
    });
    expect(renderToStaticMarkup(node)).toContain('난이도 <strong>&lt;hard&gt;</strong>');
    select({ [id]: '{p0} difficulty' });
    expect(renderToStaticMarkup(node)).toBe('<strong>&lt;hard&gt;</strong> difficulty');
    setTextLocale();
    expect(renderToStaticMarkup(node)).toContain('난이도 <strong>&lt;hard&gt;</strong>');
  });
});
