import path from 'node:path';
import type {
  FullConfig,
  Reporter,
  TestCase,
  TestError,
  TestResult,
} from '@playwright/test/reporter';

/**
 * CI check-run annotations for the Chromium journeys, in place of Playwright's stock `github`
 * reporter (ARCH-23). Pinned Playwright 1.63 reports a slow file only while one worker ran all of
 * it, so a file whose tests spread over both workers (test-level scheduling, T1097) would go
 * unreported. This reporter sums each file's test durations across workers and publishes the
 * longest files over `reportSlowTests.threshold`, at most `reportSlowTests.max`, as warnings whose
 * message is JSON with a numeric `durationMs` (worker-milliseconds), the source the committed
 * shard duration table is refreshed from. Failures stay error annotations at their file and line
 * with Playwright's own error text.
 */

export type SlowFileSettings = { threshold: number; max: number };
export type FileDuration = { file: string; durationMs: number; workers: number };
type Sample = { file: string; durationMs: number; workerIndex: number };

/** Total duration per file, summed across every result and worker that ran its tests. */
export function fileDurations(samples: Iterable<Sample>): FileDuration[] {
  const byFile = new Map<string, { durationMs: number; workers: Set<number> }>();
  for (const sample of samples) {
    const entry = byFile.get(sample.file) ?? { durationMs: 0, workers: new Set<number>() };
    entry.durationMs += sample.durationMs;
    entry.workers.add(sample.workerIndex);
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

type Properties = { title?: string; file?: string; line?: number; col?: number };

export function workflowCommand(
  kind: 'error' | 'warning',
  message: string,
  properties: Properties,
): string {
  const props = Object.entries(properties)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${escapeProperty(String(value))}`)
    .join(',');
  return `::${kind}${props ? ` ${props}` : ''}::${escapeData(message)}`;
}

// ANSI colour sequences in Playwright's error text.
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, 'g');
const stripAnsi = (value: string) => value.replace(ANSI, '');

/** Playwright's error text: message, source snippet and the stack frames after the message. */
export function errorText(error: TestError): string {
  const message = stripAnsi(error.message ?? error.value ?? '');
  const parts = [message];
  if (error.snippet) parts.push(stripAnsi(error.snippet));
  const frames = stripAnsi(error.stack ?? '')
    .split('\n')
    .filter((line) => /^\s+at /.test(line));
  if (frames.length) parts.push(frames.join('\n'));
  return parts.filter((part) => part.length > 0).join('\n\n');
}

/** Repo-relative POSIX path of an absolute file, as check-run annotations name it. */
export function repoPath(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join('/');
}

type Write = (chunk: string) => void;

export default class ChromiumAnnotations implements Reporter {
  private readonly samples: Sample[] = [];
  private settings: SlowFileSettings | null = null;
  private root = process.cwd();

  private readonly write: Write;
  private readonly env: NodeJS.ProcessEnv;

  /** Playwright passes its reporter options; tests pass an output sink and environment. */
  constructor(options: { write?: Write; env?: NodeJS.ProcessEnv } = {}) {
    this.write = options.write ?? ((chunk) => void process.stdout.write(chunk));
    this.env = options.env ?? process.env;
  }

  printsToStdio(): boolean {
    return false;
  }

  onBegin(config: FullConfig): void {
    this.settings = config.reportSlowTests;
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
    if (test.outcome() === 'unexpected' && test.results.length <= test.retries) return;
    if (!failed(test)) return;
    const title = test.titlePath().filter(Boolean).join(' › ');
    for (const [attempt, run] of test.results.entries())
      for (const error of run.errors) {
        const retry = attempt > 0 ? `retry #${attempt}\n` : '';
        this.emit('error', `${title}\n${retry}\n${errorText(error)}`, {
          title,
          ...this.location(error, test.location.file),
        });
      }
  }

  onError(error: TestError): void {
    this.emit('error', errorText(error), this.location(error));
  }

  onEnd(): void {
    if (!this.settings) return;
    for (const entry of slowFiles(fileDurations(this.samples), this.settings))
      this.emit('warning', JSON.stringify(entry), {
        title: 'chromium-file-duration',
        file: entry.file,
      });
  }

  private location(error: TestError, fallback?: string): Properties {
    const file = error.location?.file ?? fallback;
    return {
      file: file ? repoPath(this.root, file) : undefined,
      line: error.location?.line,
      col: error.location?.column,
    };
  }

  private emit(kind: 'error' | 'warning', message: string, properties: Properties) {
    this.write(`\n${workflowCommand(kind, message, properties)}\n`);
  }
}

/** As the stock reporter: final failures, flaky passes and interrupted cases that errored. */
function failed(test: TestCase): boolean {
  switch (test.outcome()) {
    case 'unexpected':
    case 'flaky':
      return true;
    case 'skipped':
      return (
        test.results.some((r) => r.status === 'interrupted') && test.results.some((r) => !!r.error)
      );
    default:
      return false;
  }
}
