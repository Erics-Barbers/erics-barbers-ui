import { mkdir, writeFile } from 'node:fs/promises';
import { relative } from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export default class CiSummaryReporter implements Reporter {
  private rows: string[] = [];

  printsToStdio() {
    return true;
  }

  onTestEnd(test: TestCase, result: TestResult) {
    // Use source locations instead of runtime titles, errors, or attachments.
    const source = `${relative(process.cwd(), test.location.file)}:${test.location.line}`;
    const project = test.parent.project()?.name ?? '';
    const values = [source, project, String(result.retry + 1), result.status, String(result.duration)];
    this.rows.push(`<tr>${values.map((value) => `<td>${escapeHtml(value)}</td>`).join('')}</tr>`);
  }

  async onEnd(result: FullResult) {
    await mkdir('test-results', { recursive: true });
    await writeFile('test-results/customer-e2e.html', [
      '<!doctype html><html lang="en"><meta charset="utf-8"><title>Customer E2E</title>',
      `<h1>Customer E2E</h1><p>Run status: ${result.status}</p>`,
      '<table><thead><tr><th>Source</th><th>Browser</th><th>Attempt</th><th>Result</th><th>Duration (ms)</th></tr></thead><tbody>',
      ...this.rows,
      '</tbody></table></html>',
    ].join('\n'));
    console.log(`Customer E2E ${result.status}. Open the customer-e2e-summary artifact for test results.`);
  }
}
