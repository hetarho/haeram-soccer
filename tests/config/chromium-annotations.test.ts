import type { FullConfig, TestCase, TestError, TestResult } from '@playwright/test/reporter';
import { describe, expect, it } from 'vitest';
import ChromiumAnnotations, { escapeData, escapeProperty } from './chromium-annotations';

const ROOT = '/repo';
const config = {
  reportSlowTests: { threshold: 60_000, max: 10 },
  configFile: `${ROOT}/playwright.config.ts`,
  rootDir: `${ROOT}/tests/e2e`,
} as FullConfig;

type Outcome = ReturnType<TestCase['outcome']>;
function testCase(file: string, outcome: Outcome, results: TestResult[] = []): TestCase {
  return {
    location: { file: `${ROOT}/${file}`, line: 1, column: 1 },
    outcome: () => outcome,
    results,
    retries: 0,
    titlePath: () => ['', 'chromium', file, 'journey'],
  } as unknown as TestCase;
}
const result = (duration: number, workerIndex: number, errors: TestError[] = []) =>
  ({ duration, workerIndex, errors, status: errors.length ? 'failed' : 'passed' }) as TestResult;

function run(cases: [TestCase, TestResult][], errors: TestError[] = []) {
  const lines: string[] = [];
  const reporter = new ChromiumAnnotations({ write: (chunk) => lines.push(chunk), env: {} });
  reporter.onBegin(config);
  for (const [test, res] of cases) reporter.onTestEnd(test, res);
  for (const error of errors) reporter.onError(error);
  reporter.onEnd();
  return lines.join('').split('\n').filter(Boolean);
}

describe('chromium annotations', () => {
  it('sums a file across both workers and publishes the 10 longest over a minute, sorted', () => {
    const spread = testCase('tests/e2e/analysis.spec.ts', 'expected');
    const cases: [TestCase, TestResult][] = [
      // 40 s + 30 s on two workers: only the sum crosses the threshold.
      [spread, result(40_000, 0)],
      [spread, result(30_000, 1)],
      // Exactly 60 s stays out.
      [testCase('tests/e2e/edge.spec.ts', 'expected'), result(60_000, 0)],
    ];
    // Twelve more files over a minute, two of them tied.
    for (let i = 0; i < 12; i++)
      cases.push([testCase(`tests/e2e/f${i}.spec.ts`, 'expected'), result(61_000 + i * 1_000, 0)]);
    cases.push([testCase('tests/e2e/a-tie.spec.ts', 'expected'), result(72_000, 1)]);

    const warnings = run(cases).map((line) => {
      const match = /^::warning title=chromium-file-duration,file=([^:]+)::(.*)$/.exec(line);
      expect(match).not.toBeNull();
      const entry = JSON.parse(match![2]!) as { file: string; durationMs: number; workers: number };
      expect(entry.file).toBe(match![1]);
      return entry;
    });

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

  it('keeps a failure at its file and line with the escaped error text', () => {
    const error: TestError = {
      message: '\u001b[31mExpected: 100%\u001b[39m\nReceived: a,b',
      stack: 'Error: Expected\n    at tests/e2e/x.spec.ts:12:5',
      location: { file: `${ROOT}/tests/e2e/x.spec.ts`, line: 12, column: 5 },
    };
    const failing = testCase('tests/e2e/x.spec.ts', 'unexpected');
    const res = result(5_000, 0, [error]);
    (failing.results as TestResult[]).push(res);
    const loose: TestError = { message: 'worker crashed: 50%' };

    const [testError, globalError] = run([[failing, res]], [loose]);

    expect(testError).toMatch(
      /^::error title=chromium › tests\/e2e\/x\.spec\.ts › journey,file=tests\/e2e\/x\.spec\.ts,line=12,col=5::/,
    );
    const message = testError!.slice(testError!.lastIndexOf('::') + 2);
    expect(message).not.toMatch(/[\n\r\u001b]/);
    expect(message).toContain('Expected: 100%25%0AReceived: a,b');
    expect(message).toContain('at tests/e2e/x.spec.ts:12:5');
    expect(globalError).toBe('::error::worker crashed: 50%25');
  });

  it('escapes workflow-command data and properties', () => {
    expect(escapeData('50%\r\nnext')).toBe('50%25%0D%0Anext');
    expect(escapeProperty('a: b, c%')).toBe('a%3A b%2C c%25');
  });
});
