/**
 * T1086: replays a game's captured save writes (`split.ts --capture`) on the browser's game store —
 * the official SQLite WebAssembly build over its OPFS SyncAccessHandle pool, through the game's
 * own driver and record store (→ARCH-11, →SAVE-3) — and times each write.
 */
import type { RecordChanges } from '../../../../packages/contracts/src/record-store';
import {
  gameDriver,
  gameFileName,
  openGamePool,
} from '../../../../apps/web/src/adapters/sqliteWasm';
import { sqlRecordStore } from '../../../../apps/web/src/adapters/sqlRecordStore';

self.onmessage = async (event: MessageEvent<{ capture: string; runs: number }>) => {
  try {
    const text = await (await fetch(event.data.capture)).text();
    const writes = text
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { kind: string; changes: RecordChanges });
    const pool = await openGamePool();
    const results: { run: number; kind: string; put: number; bytes: number; ms: number }[] = [];
    for (let run = 0; run < event.data.runs; run++) {
      const file = gameFileName(`t1086-${run}`);
      pool.unlink(file);
      const store = sqlRecordStore(gameDriver(pool, file));
      for (const { kind, changes } of writes) {
        const t = performance.now();
        store.write(changes);
        const ms = performance.now() - t;
        const bytes = changes.put.reduce((sum, row) => sum + row.data.length, 0);
        results.push({ run, kind, put: changes.put.length, bytes, ms });
      }
      store.close();
      pool.unlink(file);
    }
    self.postMessage({ userAgent: navigator.userAgent, results });
  } catch (error) {
    self.postMessage({ error: String((error as Error)?.stack ?? error) });
  }
};
