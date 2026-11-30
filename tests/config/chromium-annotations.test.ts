import type { FullConfig, TestCase, TestResult } from '@playwright/test/reporter';
import { describe, expect, it } from 'vitest';
import ChromiumFileDurations, { escapeData, escapeProperty } from './chromium-annotations';

const ROOT = '/repo';
const config = {
  configFile: `${ROOT}/playwright.config.ts`,
  rootDir: `${ROOT}/tests/e2e`,
} as FullConfig;

const testCase = (file: string) =>
  ({ location: { file: `${ROOT}/${file}`, line: 1, column: 1 } }) as unknown as TestCase;
const result = (duration: number, workerIndex: number) => ({ duration, workerIndex }) as TestResult;

function run(cases: [TestCase, TestResult][]) {
  const lines: string[] = [];
  const reporter = new ChromiumFileDurations({
    threshold: 60_000,
    max: 10,
    write: (chunk) => lines.push(chunk),
    env: {},
  });
  reporter.onBegin(config);
  for (const [test, res] of cases) reporter.onTestEnd(test, res);
  reporter.onEnd();
  return lines
    .join('')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const match = /^::warning title=chromium-file-duration,file=([^:]+)::(.*)$/.exec(line);
      expect(match).not.toBeNull();
      const entry = JSON.parse(match![2]!) as { file: string; durationMs: number; workers: number };
      expect(entry.file).toBe(match![1]);
      return entry;
    });
}

describe('chromium file durations', () => {
  it('sums a file across both workers and publishes the 10 longest over a minute, sorted', () => {
    const spread = testCase('tests/e2e/analysis.spec.ts');
    const cases: [TestCase, TestResult][] = [
      // 40 s + 30 s on two workers: only the sum crosses the threshold.
      [spread, result(40_000, 0)],
      [spread, result(30_000, 1)],
      // A test skipped before dispatch has no worker.
      [spread, result(0, -1)],
      // Exactly 60 s stays out.
      [testCase('tests/e2e/edge.spec.ts'), result(60_000, 0)],
    ];
    // Twelve more files over a minute, two of them tied.
    for (let i = 0; i < 12; i++)
      cases.push([testCase(`tests/e2e/f${i}.spec.ts`), result(61_000 + i * 1_000, 0)]);
    cases.push([testCase('tests/e2e/a-tie.spec.ts'), result(72_000, 1)]);

    const warnings = run(cases);

    expect(warnings).toHaveLength(10);
    expect(warnings.map((w) => [w.file, w.durationMs])).toEqual([
      ['tests/e2e/a-tie.spec.ts', 72_000],
      ['tests/e2e/f11.spec.ts', 72_000],
      ['tests/e2e/f10.spec.ts', 71_000],
      ['tests/e2e/analysis.spec.ts', 70_000],
      ['tests/e2e/f9.spec.ts', 70_000],
      ['tests/e2e/f8.spec.ts', 69_000],
      ['tests/e2e/f7.spec.ts', 68_000],
      ['tests/e2e/f6.spec.ts', 67_000],
      ['tests/e2e/f5.spec.ts', 66_000],
      ['tests/e2e/f4.spec.ts', 65_000],
    ]);
    expect(warnings.find((w) => w.file === 'tests/e2e/analysis.spec.ts')?.workers).toBe(2);
    expect(warnings.some((w) => w.file === 'tests/e2e/edge.spec.ts')).toBe(false);
  });

  it('escapes workflow-command data and properties', () => {
    expect(escapeData('50%\r\nnext')).toBe('50%25%0D%0Anext');
    expect(escapeProperty('a: b, c%')).toBe('a%3A b%2C c%25');
  });
});
