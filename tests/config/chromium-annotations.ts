import path from 'node:path';
import type { FullConfig, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

/**
 * CI check-run warnings with each Chromium spec file's duration summed across workers (ARCH-23),
 * beside Playwright's stock `github` reporter, which keeps the failure annotations and the run
 * summary. Pinned Playwright 1.63 reports a slow file only while one worker ran all of it, so with
 * test-level scheduling a heavy file that spreads over both workers would go unreported; CI turns
 * the stock `reportSlowTests` off and this reporter publishes the longest files over `threshold`,
 * at most `max`, as warnings whose message is JSON with a numeric `durationMs`
 * (worker-milliseconds), the source the committed shard duration table is refreshed from.
 */

export type SlowFileSettings = { threshold: number; max: number };
export type FileDuration = { file: string; durationMs: number; workers: number };
type Sample = { file: string; durationMs: number; workerIndex: number };

/** Total duration per file, summed across every result; tests never dispatched count no worker. */
export function fileDurations(samples: Iterable<Sample>): FileDuration[] {
  const byFile = new Map<string, { durationMs: number; workers: Set<number> }>();
  for (const sample of samples) {
    const entry = byFile.get(sample.file) ?? { durationMs: 0, workers: new Set<number>() };
    entry.durationMs += sample.durationMs;
    if (sample.workerIndex >= 0) entry.workers.add(sample.workerIndex);
    byFile.set(sample.file, entry);
  }
  return [...byFile].map(([file, { durationMs, workers }]) => ({
    file,
    durationMs,
    workers: workers.size,
  }));
}

/** Files strictly over the threshold, longest first with ties by path, at most `max` (0: all). */
export function slowFiles(durations: readonly FileDuration[], settings: SlowFileSettings) {
  return durations
    .filter((entry) => entry.durationMs > settings.threshold)
    .sort((a, b) => b.durationMs - a.durationMs || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0))
    .slice(0, settings.max > 0 ? settings.max : undefined);
}

/** Workflow-command escaping of a message (data). */
export function escapeData(value: string): string {
  return value.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

/** Workflow-command escaping of a property value. */
export function escapeProperty(value: string): string {
  return escapeData(value).replace(/:/g, '%3A').replace(/,/g, '%2C');
}

/** Repo-relative POSIX path of an absolute file, as check-run annotations name it. */
export function repoPath(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join('/');
}

type Write = (chunk: string) => void;
type Options = Partial<SlowFileSettings> & { write?: Write; env?: NodeJS.ProcessEnv };

export default class ChromiumFileDurations implements Reporter {
  private readonly samples: Sample[] = [];
  private readonly settings: SlowFileSettings;
  private readonly write: Write;
  private readonly env: NodeJS.ProcessEnv;
  private root = process.cwd();

  /** Playwright passes the reporter options from the config; tests also pass a sink and env. */
  constructor(options: Options = {}) {
    this.settings = { threshold: options.threshold ?? 60_000, max: options.max ?? 10 };
    this.write = options.write ?? ((chunk) => void process.stdout.write(chunk));
    this.env = options.env ?? process.env;
  }

  printsToStdio(): boolean {
    return false;
  }

  onBegin(config: FullConfig): void {
    this.root =
      this.env.GITHUB_WORKSPACE ||
      (config.configFile ? path.dirname(config.configFile) : config.rootDir);
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    this.samples.push({
      file: repoPath(this.root, test.location.file),
      durationMs: result.duration,
      workerIndex: result.workerIndex,
    });
  }

  onEnd(): void {
    for (const entry of slowFiles(fileDurations(this.samples), this.settings)) {
      const properties = `title=chromium-file-duration,file=${escapeProperty(entry.file)}`;
      this.write(`\n::warning ${properties}::${escapeData(JSON.stringify(entry))}\n`);
    }
  }
}
