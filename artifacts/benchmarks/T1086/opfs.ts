/**
 * T1086: one locked Chromium read of the SQLite/OPFS part of a save (→SAVE-3, →ARCH-11). Serves
 * `opfs/` with Vite, opens it in the pinned Chromium under the clone's browser lock and replays the
 * writes `split.ts --capture` recorded through the game's own OPFS driver and record store.
 *
 *   tsx artifacts/benchmarks/T1086/opfs.ts <capture.jsonl> [--runs 3] [--out <result.json>]
 */
import { writeFileSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { acquireBrowserLock } from './browser-lock';

const args = process.argv.slice(2);
const flag = (name: string, fallback?: string) => {
  const at = args.indexOf(name);
  return at < 0 ? fallback : args[at + 1];
};
const capture = resolve(args[0]!);
const runs = Number(flag('--runs', '3'));
const root = resolve(import.meta.dirname, '../../..');

const release = await acquireBrowserLock();
try {
  const server = await createServer({
    configFile: false,
    root: resolve(import.meta.dirname, 'opfs'),
    logLevel: 'error',
    optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
    server: { port: 0, fs: { allow: [root] } },
  });
  await server.listen();
  const url = server.resolvedUrls!.local[0]!;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${url}?capture=${encodeURIComponent(`/@fs${capture}`)}&runs=${runs}`);
    await page.waitForFunction(() => (window as { report?: unknown }).report, undefined, {
      timeout: 20 * 60_000,
    });
    const report = (await page.evaluate(() => (window as { report?: unknown }).report)) as {
      error?: string;
      results?: { run: number; kind: string; put: number; bytes: number; ms: number }[];
    };
    if (report.error) throw new Error(report.error);
    const byKind = new Map<string, number[]>();
    for (const r of report.results!) {
      const xs = byKind.get(r.kind) ?? [];
      xs.push(r.ms);
      byKind.set(r.kind, xs);
    }
    const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
    const summary = Object.fromEntries(
      [...byKind].map(([kind, xs]) => [
        kind,
        { n: xs.length, medianMs: median(xs), maxMs: Math.max(...xs) },
      ]),
    );
    const out = {
      capture,
      runs,
      chromium: browser.version(),
      environment: {
        node: process.version,
        cpu: cpus()[0]?.model,
        cores: cpus().length,
        loadavg: loadavg(),
      },
      summary,
      ...report,
    };
    const file = flag('--out');
    if (file) writeFileSync(file, JSON.stringify(out) + '\n');
    console.log(JSON.stringify(summary));
  } finally {
    await browser.close();
    await server.close();
  }
} finally {
  release?.();
}
