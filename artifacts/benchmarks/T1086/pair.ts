/**
 * T1086: a paired A/B of two row savers on the same game (→ARCH-34, →SAVE-3). The real worker host
 * plays a manual-mode career's 다음 이벤트 stops and owner decisions (the ticket price); after each
 * stop and each decision both savers save the same world, in alternating order, each into its own
 * `node:sqlite` game database, with the host's cold moves (→SAVE-32) marked on both and applied
 * once both have committed. Every write's rows are compared, and at the end both databases' rows
 * — cold ones included — by table.
 *
 *   tsx artifacts/benchmarks/T1086/pair.ts --base <dir holding adapters/{rowSaver,worldRows,
 *     saveSchema}.ts> [--decade 1930 | --world <takeover.bin>] [--stops 12] [--every 3]
 *     [--decisions 4] [--first base|candidate] [--out <result.json>]
 *
 * The baseline copies sit four directories below the repository root, so their relative imports
 * reach this tree's contracts and engine: both savers share one record-store module.
 */
import { createHash } from 'node:crypto';
import { cpus, loadavg } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const flag = (name: string, fallback?: string) => {
  const at = args.indexOf(name);
  return at < 0 ? fallback : args[at + 1];
};
const root = resolve('.');
const baseDir = resolve(flag('--base')!);
const decade = Number(flag('--decade', '1930'));
const worldFile = flag('--world');
const stops = Number(flag('--stops', '12'));
const every = Number(flag('--every', '3'));
const decisions = Number(flag('--decisions', '4'));
let baseFirst = flag('--first', 'base') === 'base';
const load = async <T>(path: string): Promise<T> =>
  (await import(pathToFileURL(resolve(root, path)).href)) as T;

/* eslint-disable @typescript-eslint/no-explicit-any -- modules are loaded from chosen paths */
const { Host } = await load<any>('apps/web/src/runtime/host.ts');
const Candidate = (await load<any>('apps/web/src/adapters/rowSaver.ts')).RowSaver;
const Base = (await import(pathToFileURL(resolve(baseDir, 'adapters/rowSaver.ts')).href)).RowSaver;
const { memoryGames } = await load<any>('tests/fixtures/save-file.ts');
const { memoryRecordStore } = await load<any>('tests/fixtures/node-sqlite.ts');
const { RESPONSIBILITY_KEYS } = await load<any>('packages/engine/src/responsibilities.ts');
const { daysUntilNextMatch } = await load<any>('packages/engine/src/calendar.ts');
const records = await load<any>('packages/contracts/src/record-store.ts');
const movers = await load<any>('apps/web/src/adapters/coldMovers.ts');
const { WORLD_TABLES } = await load<any>('apps/web/src/adapters/worldRows.ts');

const games = memoryGames();
const host = new Host(() => {}, {
  openStore: games.open,
  gameFiles: { list: games.list, remove: games.remove },
  databaseBytes: games.bytes,
});
let n = 0;
const req = (body: unknown) => ({
  protocol: 1,
  session: 'pair',
  requestId: `p${n++}`,
  expectedRevision: host.world?.revision ?? -1,
  body,
});
const handle = async (body: unknown) => {
  const reply = await host.handle(req(body));
  if (!reply.ok) throw new Error(reply.error);
  return reply;
};

if (worldFile) {
  const v8 = await import('node:v8');
  const fs = await import('node:fs');
  const fixture = v8.deserialize(fs.readFileSync(resolve(worldFile)));
  if (!fixture.newsJournal || !fixture.careerReads) {
    const { initializeReadModels } = await load<any>('packages/engine/src/read-models.ts');
    initializeReadModels(fixture);
  }
  host.world = fixture;
} else {
  const generated = await handle({
    type: 'generate',
    choice: { tier: 'oil', traits: [], decade, seed: flag('--seed', 'records-room-journey') },
  });
  const club = generated.start.listings.find((listing: any) => listing.affordable);
  await handle({ type: 'take-over', clubId: club.clubId });
}
const w0 = host.world;
w0.settings.mode = 'manual';
for (const key of RESPONSIBILITY_KEYS) w0.settings.responsibilities[key] = 'delegated';
w0.settings.observations.matchEve = true;
w0.settings.observations.windowOpen = false;
await handle({ type: 'create-game', gameId: 'g' });

/** Each saver's store records every write it commits, as sorted text for comparison. */
function recorded() {
  const store = memoryRecordStore();
  const writes: string[] = [];
  const write = store.write.bind(store);
  store.write = (changes: any) => {
    write(changes);
    const put = changes.put
      .map((row: any) => JSON.stringify([row.table, row.key, row.seq, row.cold, row.data]))
      .sort();
    const del = changes.delete.map((row: any) => `${row.table}\u0000${row.key}`).sort();
    writes.push(JSON.stringify({ put, del, meta: changes.meta }));
  };
  return { store, writes };
}
const a = recorded();
const b = recorded();
const base = new Base(a.store);
const candidate = new Candidate(b.store);

const cpu = () => {
  const u = process.threadCpuUsage();
  return (u.user + u.system) / 1000;
};
const samples: {
  kind: string;
  baseMs: number;
  candidateMs: number;
  baseWall: number;
  candidateWall: number;
  baseFirst: boolean;
}[] = [];
let mismatches = 0;

/** Both savers save the world as the host would (cold moves included), alternating who goes first. */
function pairedSave(kind: string) {
  const w = host.world;
  const people = movers.coldPeopleIds(w);
  const marks = (saver: any) => [
    movers.moveColdPeople(w, saver, people),
    movers.moveColdPlayerRecords(w, saver, new Set(people)),
    movers.moveColdOwnMatches(w, saver),
    movers.moveColdEvents(w, saver),
    movers.moveColdNews(w, saver),
    movers.moveColdArchives(w, saver),
  ];
  const after = marks(base);
  marks(candidate);
  const pending = records.pendingDeletions(w);
  const time = (saver: any) => {
    // The first saver's commit forgets the pending deletions; the second sees them again.
    for (const { table, key } of pending) records.deleteRecords(w, table, [key]);
    const c = cpu();
    const t = performance.now();
    saver.save(w);
    return { ms: cpu() - c, wall: performance.now() - t };
  };
  let bt, ct;
  if (baseFirst) {
    bt = time(base);
    ct = time(candidate);
  } else {
    ct = time(candidate);
    bt = time(base);
  }
  for (const done of after) done();
  samples.push({
    kind,
    baseMs: bt.ms,
    candidateMs: ct.ms,
    baseWall: bt.wall,
    candidateWall: ct.wall,
    baseFirst,
  });
  baseFirst = !baseFirst;
  if (a.writes.at(-1) !== b.writes.at(-1)) mismatches++;
}

// Both databases start as the host's committed game, each saver primed on it as an opened game.
const hostStore = records.recordStoreOf(host.world);
for (const side of [a, b]) {
  const put = WORLD_TABLES.flatMap((table: string) => hostStore.rows(table, {}));
  side.store.write({ put, delete: [], meta: hostStore.meta() });
  side.writes.length = 0;
}
base.prime(host.world);
candidate.prime(host.world);
// The engine reads cold rows from the baseline's database from here on.
records.attachRecordStore(host.world, a.store);
let price = 0.05;
for (let step = 0; step < stops; step++) {
  const command =
    daysUntilNextMatch(host.world) === 1
      ? { type: 'advance-days', days: 1 }
      : { type: 'next-event' };
  await handle({ type: 'command', command });
  pairedSave('stop');
  if (step % every === every - 1)
    for (let d = 0; d < decisions; d++) {
      price = price === 0.05 ? 0.08 : 0.05;
      await handle({ type: 'command', command: { type: 'club-ticket', price } });
      pairedSave('decision');
    }
}

/** Every row of a store, cold ones included, by table. */
function contents(store: any) {
  const out: Record<string, string> = {};
  for (const table of WORLD_TABLES)
    out[table] = createHash('sha256')
      .update(
        JSON.stringify(
          store.rows(table, {}).map((row: any) => [row.key, row.seq, row.cold, row.data]),
        ),
      )
      .digest('hex')
      .slice(0, 16);
  out.meta = JSON.stringify(store.meta());
  return out;
}
const baseRows = contents(a.store);
const candidateRows = contents(b.store);
const identical = JSON.stringify(baseRows) === JSON.stringify(candidateRows);

const logRatio = (kind: string, pick: 'ms' | 'wall') => {
  const xs = samples
    .filter((s) => s.kind === kind)
    .map((s) => Math.log(pick === 'ms' ? s.candidateMs / s.baseMs : s.candidateWall / s.baseWall))
    .sort((x, y) => x - y);
  return xs.length ? xs[Math.floor(xs.length / 2)]! : NaN;
};
const med = (kind: string, side: 'baseMs' | 'candidateMs') => {
  const xs = samples
    .filter((s) => s.kind === kind)
    .map((s) => s[side])
    .sort((x, y) => x - y);
  return xs[Math.floor(xs.length / 2)];
};
const report = {
  base: baseDir,
  decade: worldFile ? undefined : decade,
  world: worldFile,
  year: host.world.year,
  writes: a.writes.length,
  mismatches,
  identical,
  tables: baseRows,
  decision: {
    logCpu: logRatio('decision', 'ms'),
    logWall: logRatio('decision', 'wall'),
    baseMs: med('decision', 'baseMs'),
    candidateMs: med('decision', 'candidateMs'),
  },
  stop: {
    logCpu: logRatio('stop', 'ms'),
    logWall: logRatio('stop', 'wall'),
    baseMs: med('stop', 'baseMs'),
    candidateMs: med('stop', 'candidateMs'),
  },
  environment: {
    node: process.version,
    cpu: cpus()[0]?.model,
    cores: cpus().length,
    loadavg: loadavg(),
  },
  samples,
};
const out = flag('--out');
if (out) (await import('node:fs')).writeFileSync(out, JSON.stringify(report) + '\n');
console.log(
  JSON.stringify({
    mismatches,
    identical,
    writes: a.writes.length,
    decision: report.decision,
    stop: report.stop,
  }),
);
if (mismatches || !identical) process.exitCode = 1;
