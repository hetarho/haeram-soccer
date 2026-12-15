import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { dependencies, isSource, runtimeImports, sourceGraph } from './source-graph';
import {
  ORCHESTRATION,
  UI_LAYERS,
  UI_ORCHESTRATION_IMPORTS,
  uiOrchestrationImports,
} from './ui-engine-exceptions';

const closure = (entry: string) =>
  dependencies(sourceGraph(process.cwd()), [entry]).map((file) => relative(process.cwd(), file));
const isUi = (name: string) => UI_LAYERS.some((layer) => name.startsWith(`${layer}/`));
/** Every local module a file names, type-only imports included: a type still ties it to its owner. */
const named = (file: string) =>
  ts
    .preProcessFile(readFileSync(file, 'utf8'), true, true)
    .importedFiles.map((entry) => entry.fileName)
    .filter((name) => name.startsWith('.'))
    .map((name) => relative(process.cwd(), resolve(dirname(file), name)));
/** The packages a closure executes, as named in its files. */
const packages = (files: readonly string[]) =>
  files.flatMap((file) =>
    runtimeImports(readFileSync(file, 'utf8'), file).filter((name) => !name.startsWith('.')),
  );
const FRAMEWORK = /^(react|react-dom|zustand)(\/|$)/;
/** Framework-independent read models shared by the Worker, slot summaries and the UI. */
const SHARED_READS = [
  'apps/web/src/runtime/playerTallies.ts',
  'apps/web/src/presentation/competitionLabels.ts',
  'apps/web/src/presentation/crests.ts',
];
describe('runtime architecture boundaries', () => {
  it.each(['host', 'protocol', 'slots'])(
    'runtime %s names no UI module and reaches none, nor React or Zustand',
    (entry) => {
      const file = `apps/web/src/runtime/${entry}.ts`;
      expect(named(file).filter(isUi)).toEqual([]);
      const files = closure(file);
      expect(files.filter(isUi)).toEqual([]);
      expect(packages(files).filter((name) => FRAMEWORK.test(name))).toEqual([]);
    },
  );
  it.each(SHARED_READS)(
    '%s reads only contracts, catalogs and engine leaves: no UI, framework, preference or storage code',
    (entry) => {
      const files = closure(entry);
      expect(
        files.filter((name) => name.startsWith('apps/') && !SHARED_READS.includes(name)),
      ).toEqual([]);
      expect(packages(files).filter((name) => FRAMEWORK.test(name))).toEqual([]);
      for (const forbidden of ['world', 'season', 'match'])
        expect(files, forbidden).not.toContain(`packages/engine/src/${forbidden}.ts`);
    },
  );
  it('publishes views with only the view protocol: no engine, persistence, UI or browser state', () => {
    const files = closure('apps/web/src/runtime/viewPublisher.ts');
    // repository.ts holds the portable file limit the protocol bounds an import with; it imports
    // contracts only.
    expect(files.filter((name) => name.startsWith('apps/'))).toEqual([
      'apps/web/src/adapters/repository.ts',
      'apps/web/src/runtime/protocol.ts',
      'apps/web/src/runtime/viewPublisher.ts',
    ]);
    expect(files.filter((name) => name.startsWith('packages/engine/'))).toEqual([]);
    expect(packages(files).filter((name) => FRAMEWORK.test(name))).toEqual([]);
  });
  it.each([
    'events',
    'quotes',
    'market-prices',
    'player-state',
    'discipline',
    'club-stature',
    'dynamics',
    'fans',
    'fan-disposition',
    'tactics',
    'calendar',
    'staff-info',
    'competition-keys',
    'elo',
    'transfer-records',
    'person-reads',
    'kit-wear',
    'kit-patterns',
  ])('%s stays below world generation, campaign and match orchestration', (leaf) => {
    const files = closure(`packages/engine/src/${leaf}.ts`);
    for (const forbidden of ['world', 'season', 'transfers', 'managerMarket', 'match'])
      expect(files, forbidden).not.toContain(`packages/engine/src/${forbidden}.ts`);
  });
  it.each([
    'match/pitch-geometry',
    'match/baselines',
    'match/record',
    'script/cells',
    'staging/pitch',
    'staging/shape',
  ])(
    '%s uses pitch geometry without message resources or match and campaign orchestration',
    (leaf) => {
      const files = closure(`packages/engine/src/${leaf}.ts`);
      for (const forbidden of [
        ...ORCHESTRATION,
        'packages/engine/src/aggregate/engine.ts',
        'packages/engine/src/script/write.ts',
        'packages/engine/src/staging/staging.ts',
        'packages/contracts/src/messages.ts',
        'packages/contracts/src/source-messages.ts',
      ])
        expect(files, forbidden).not.toContain(forbidden);
    },
  );
  it('runs the tournament example using only the portable engine helpers', () => {
    const files = closure('packages/engine/examples/tournament.ts');
    expect(files).toEqual([
      'packages/engine/examples/tournament.ts',
      'packages/engine/src/aggregate/draws.ts',
      'packages/engine/src/league-fixtures.ts',
      'packages/engine/src/portable-math.ts',
      'packages/engine/src/primitives.ts',
      'packages/engine/src/shuffle.ts',
    ]);
    expect(packages(files)).toEqual([]);
  });
  it('reads promotion wages without contract signing or match settlement', () => {
    const files = closure('packages/engine/src/market-prices.ts');
    for (const forbidden of ['contracts', 'academy', 'aggregate/engine'])
      expect(files, forbidden).not.toContain(`packages/engine/src/${forbidden}.ts`);
    expect(files.filter((name) => name.startsWith('apps/'))).toEqual([]);
    expect(packages(files).filter((name) => FRAMEWORK.test(name))).toEqual([]);
  });
  it('queries transfer windows with only the calendar, without negotiation or orchestration', () => {
    expect(closure('packages/engine/src/transfer-window.ts')).toEqual([
      'packages/contracts/src/messages.ts',
      'packages/contracts/src/source-messages.ts',
      'packages/engine/src/calendar.ts',
      'packages/engine/src/transfer-window.ts',
    ]);
  });
});

const SLICED_LAYERS = ['pages', 'widgets', 'features', 'entities'];
const SLICE_INDEX =
  /^apps\/web\/src\/(pages|widgets|features|entities)\/[^/]+\/index\.[cm]?[jt]sx?$/;
/** Every `*.ts` fixture loaded under Node. */
const nodeLoaded = (dir: string) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts'))
    .map((name) => join(dir, name).split('\\').join('/'));
/** Each slice's framework-free entry (→ARCH-4 r35). */
const logicEntries = () =>
  SLICED_LAYERS.flatMap((layer) =>
    readdirSync(`apps/web/src/${layer}`)
      .map((slice) => `apps/web/src/${layer}/${slice}/logic.ts`)
      .filter((file) => existsSync(file)),
  );

describe('outside the Vite build', () => {
  it('resolves the OPFS replay and its benchmark-local browser lock', () => {
    const replay = 'artifacts/benchmarks/T1086/opfs.ts';
    expect(closure(replay)).toContain(join(dirname(replay), 'browser-lock.ts'));
  });
  it('code run outside the Vite build loads only script and JSON modules and no slice index', () => {
    const graph = sourceGraph(process.cwd());
    const entries = [...nodeLoaded('tests/fixtures'), ...logicEntries()];
    expect(entries).toContain('apps/web/src/entities/match/logic.ts');
    const loaded = entries.flatMap((entry) =>
      dependencies(graph, [entry])
        .map((file) => relative(process.cwd(), file).split('\\').join('/'))
        .filter((file) => !isSource(file) || SLICE_INDEX.test(file))
        .map((file) => `${entry} → ${file}`),
    );
    expect(loaded).toEqual([]);
  });
});

describe('UI engine imports', () => {
  it('UI imports engine orchestration only through the listed exceptions', () => {
    expect(uiOrchestrationImports(process.cwd())).toEqual(UI_ORCHESTRATION_IMPORTS);
  });
  it('lists only existing UI files and engine modules that reach orchestration', () => {
    const graph = sourceGraph(process.cwd());
    for (const [file, modules] of Object.entries(UI_ORCHESTRATION_IMPORTS)) {
      expect(existsSync(file), file).toBe(true);
      for (const module of modules) {
        const files = dependencies(graph, [module]).map((name) => relative(process.cwd(), name));
        expect(
          ORCHESTRATION.some((name) => files.includes(name)),
          module,
        ).toBe(true);
      }
    }
  });
});
