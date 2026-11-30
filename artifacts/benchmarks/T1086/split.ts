/**
 * T1086: where a save after an owner decision spends its time (→SAVE-3/8, →ARCH-34). The real
 * worker host on a `node:sqlite` game database in memory, as `scripts/perf/waits.ts` drives it: a
 * manual-mode career's 다음 이벤트 stops, each saved, and at some stops a run of owner decisions (the
 * ticket price, alternating) each followed by its save. Each save is split by timing the saver's
 * own methods in place: the cold moves (host save less the row save), building the rows
 * (`rowsOf` → `worldToRows`), keeping their places (`stable`), comparing them with the last commit
 * (the rest of `write`) and the SQLite write.
 *
 *   tsx artifacts/benchmarks/T1086/split.ts [--decade 1930 | --world <takeover.bin>]
 *     [--seed records-room-journey] [--stops 12] [--every 4] [--decisions 5] [--tree <root>]
 *     [--out <result.json>]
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
const tree = resolve(flag('--tree', '.')!);
const seed = flag('--seed', 'records-room-journey')!;
const decade = Number(flag('--decade', '1930'));
const worldFile = flag('--world');
const stops = Number(flag('--stops', '12'));
const every = Number(flag('--every', '4'));
const decisions = Number(flag('--decisions', '5'));
const load = async <T>(path: string): Promise<T> =>
  (await import(pathToFileURL(resolve(tree, path)).href)) as T;

/* eslint-disable @typescript-eslint/no-explicit-any -- the host is loaded from a chosen tree */
const { Host } = await load<any>('apps/web/src/runtime/host.ts');
const { RowSaver } = await load<any>('apps/web/src/adapters/rowSaver.ts');
const { memoryGames } = await load<any>('tests/fixtures/save-file.ts');
const { RESPONSIBILITY_KEYS } = await load<any>('packages/engine/src/responsibilities.ts');
const { daysUntilNextMatch } = await load<any>('packages/engine/src/calendar.ts');
const { worldFacts } = await load<any>('apps/web/src/adapters/worldRows.ts');

const spent: Record<string, number> = {};
const reset = () => {
  for (const key of Object.keys(spent)) delete spent[key];
};
function timeMethod(proto: any, name: string, label: string) {
  const original = proto[name];
  if (typeof original !== 'function') return;
  proto[name] = function (this: unknown, ...rest: unknown[]) {
    const t = performance.now();
    const out = original.apply(this, rest);
    if (out instanceof Promise)
      return out.finally(() => (spent[label] = (spent[label] ?? 0) + performance.now() - t));
    spent[label] = (spent[label] ?? 0) + performance.now() - t;
    return out;
  };
}
timeMethod(Host.prototype, 'save', 'save');
timeMethod(RowSaver.prototype, 'save', 'rowSave');
timeMethod(RowSaver.prototype, 'rowsOf', 'rows');
timeMethod(RowSaver.prototype, 'stable', 'stable');
/** With `--capture`, every write's changes in order, for replaying on OPFS (`opfs.ts`). */
const capture = flag('--capture');
const captured: { kind: string; changes: unknown }[] = [];
let callKind = '';
const games = memoryGames({
  wrap: (game: any) => ({
    ...game.store,
    write(changes: any) {
      if (capture) captured.push({ kind: callKind, changes: structuredClone(changes) });
      const t = performance.now();
      game.store.write(changes);
      spent.sqlite = (spent.sqlite ?? 0) + performance.now() - t;
      spent.put = (spent.put ?? 0) + changes.put.length;
      spent.putBytes =
        (spent.putBytes ?? 0) +
        changes.put.reduce((sum: number, row: any) => sum + row.data.length, 0);
      spent.deleted = (spent.deleted ?? 0) + changes.delete.length;
    },
  }),
});
const host = new Host(() => {}, {
  openStore: games.open,
  gameFiles: { list: games.list, remove: games.remove },
  databaseBytes: games.bytes,
});
let n = 0;
const req = (body: unknown) => ({
  protocol: 1,
  session: 'split',
  requestId: `s${n++}`,
  expectedRevision: host.world?.revision ?? -1,
  body,
});
async function call(kind: string, body: unknown) {
  reset();
  callKind = kind;
  const cpu0 = process.threadCpuUsage();
  const t = performance.now();
  const reply = await host.handle(req(body));
  const ms = performance.now() - t;
  const cpu1 = process.threadCpuUsage(cpu0);
  if (!reply.ok) throw new Error(`${kind}: ${reply.error}`);
  const parts = { ...spent };
  const compare =
    (parts.rowSave ?? 0) - (parts.rows ?? 0) - (parts.stable ?? 0) - (parts.sqlite ?? 0);
  const cold = (parts.save ?? 0) - (parts.rowSave ?? 0);
  return { kind, ms, cpuMs: (cpu1.user + cpu1.system) / 1000, ...parts, compare, cold };
}

const started = performance.now();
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
  const generated = await host.handle(
    req({ type: 'generate', choice: { tier: 'oil', traits: [], decade, seed } }),
  );
  if (!generated.ok) throw new Error(generated.error);
  const club = generated.start.listings.find((listing: any) => listing.affordable);
  const taken = await host.handle(req({ type: 'take-over', clubId: club.clubId }));
  if (!taken.ok) throw new Error(taken.error);
}
const w = host.world;
w.settings.mode = 'manual';
for (const key of RESPONSIBILITY_KEYS) w.settings.responsibilities[key] = 'delegated';
w.settings.observations.matchEve = true;
w.settings.observations.windowOpen = false;
const created = await call('create-game', { type: 'create-game', gameId: 'g' });
const startMs = performance.now() - started;
console.error(`start ${(startMs / 1000).toFixed(1)} s, create ${created.ms.toFixed(0)} ms`);

const rows: Record<string, unknown>[] = [{ step: -1, ...created }];
let price = 0.05;
for (let step = 0; step < stops; step++) {
  const command =
    daysUntilNextMatch(host.world) === 1
      ? { type: 'advance-days', days: 1 }
      : { type: 'next-event' };
  const advanced = await call(command.type, { type: 'command', command });
  const saved = await call('save', { type: 'save' });
  rows.push({ step, ...advanced }, { step, ...saved });
  if (step % every === every - 1)
    for (let d = 0; d < decisions; d++) {
      price = price === 0.05 ? 0.08 : 0.05;
      const decided = await call('decision', {
        type: 'command',
        command: { type: 'club-ticket', price },
      });
      const decisionSave = await call('decision-save', { type: 'save' });
      rows.push({ step, d, ...decided }, { step, d, ...decisionSave });
      console.error(
        `${step}.${d} decision-save ${decisionSave.ms.toFixed(0)} ms: rows ${decisionSave.rows?.toFixed(0)} compare ${decisionSave.compare.toFixed(1)} stable ${decisionSave.stable?.toFixed(1)} sqlite ${decisionSave.sqlite?.toFixed(1)} cold ${decisionSave.cold.toFixed(1)} put ${decisionSave.put}`,
      );
    }
}
const hash = createHash('sha256')
  .update(worldFacts({ ...host.world, receiptIds: [] }))
  .digest('hex')
  .slice(0, 16);
const out = flag('--out');
const report = {
  tree,
  seed,
  decade: worldFile ? undefined : decade,
  world: worldFile,
  year: host.world.year,
  stops,
  startMs,
  hash,
  environment: {
    node: process.version,
    cpu: cpus()[0]?.model,
    cores: cpus().length,
    loadavg: loadavg(),
  },
  rows,
};
if (out) (await import('node:fs')).writeFileSync(out, JSON.stringify(report) + '\n');
if (capture) {
  const fs = await import('node:fs');
  const lines = captured.map((entry) => JSON.stringify(entry));
  fs.writeFileSync(capture, lines.join('\n') + '\n');
}
console.log(JSON.stringify({ hash, year: host.world.year, startMs }));
