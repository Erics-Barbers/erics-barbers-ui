import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { FullResult, TestCase, TestResult } from '@playwright/test/reporter';
import CiSummaryReporter from '@/e2e/ci-summary-reporter';

jest.mock('node:fs/promises', () => ({
  mkdir: jest.fn(),
  writeFile: jest.fn(),
}));

test('diagnostics include the test location and omit runtime details', async () => {
  const reporter = new CiSummaryReporter();
  const testCase = {
    location: { file: resolve('e2e/customer/login.spec.ts'), line: 3 },
    parent: { project: () => ({ name: 'chromium-desktop' }) },
    title: 'synthetic-booking-reference',
  } as TestCase;
  const testResult = {
    status: 'failed',
    duration: 5,
    retry: 0,
    errors: [{ message: 'synthetic-credential' }],
  } as TestResult;
  const consoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});

  try {
    reporter.onTestEnd(testCase, testResult);
    await reporter.onEnd({ status: 'failed' } as FullResult);
  } finally {
    consoleLog.mockRestore();
  }

  const [[path, report]] = jest.mocked(writeFile).mock.calls;
  expect(path).toBe('test-results/customer-e2e.html');
  expect(report).toContain('login.spec.ts:3');
  expect(report).toContain('chromium-desktop');
  expect(report).toContain('failed');
  expect(report).not.toContain('synthetic-booking-reference');
  expect(report).not.toContain('synthetic-credential');
});
