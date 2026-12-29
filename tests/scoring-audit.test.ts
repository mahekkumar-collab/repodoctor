import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { auditContext, auditDirectory, getCheck } from '../src/audit.js';
import { CHECKS, CHECK_MAP } from '../src/checks/index.js';
import { gradeFor, scoreChecks, summarize } from '../src/score.js';
import { createContext } from '../src/scanner.js';
import type { CheckResult } from '../src/types.js';
import {
  GOOD_PACKAGE,
  GOOD_REPO,
  allCheckIds,
  auditFiles,
  cleanupRepos,
  makeRepo,
  resultOf,
} from './helpers.js';

afterEach(cleanupRepos);

function result(category: CheckResult['category'], status: CheckResult['status'], weight = 1): CheckResult {
  return {
    id: `test/${category}/${status}/${weight}`,
    title: 'Test check',
    category,
    weight,
    status,
    message: 'test',
  };
}

describe('gradeFor', () => {
  it.each([
    [100, 'A+'],
    [95, 'A+'],
    [94, 'A'],
    [90, 'A'],
    [89, 'B'],
    [80, 'B'],
    [79, 'C'],
    [70, 'C'],
    [69, 'D'],
    [60, 'D'],
    [59, 'F'],
    [0, 'F'],
  ])('maps %i to %s', (score, grade) => {
    expect(gradeFor(score)).toBe(grade);
  });
});

describe('scoreChecks', () => {
  it('gives 100 when every check passes', () => {
    const report = scoreChecks([
      result('docs', 'pass'),
      result('quality', 'pass', 2),
      result('packaging', 'pass'),
    ]);
    expect(report.score).toBe(100);
    expect(report.grade).toBe('A+');
  });

  it('gives half credit for warnings and no credit for failures', () => {
    const report = scoreChecks([result('docs', 'warn'), result('docs', 'fail')]);
    // docs weight 1.2: warn=1.2*1*0.5=0.6, fail=0; possible=1.2+1.2=2.4 -> 25
    expect(report.score).toBe(25);
    expect(report.grade).toBe('F');
    expect(report.categories.find((c) => c.id === 'docs')?.score).toBe(25);
  });

  it('excludes skipped checks from the score', () => {
    const report = scoreChecks([result('docs', 'pass'), result('docs', 'skip')]);
    expect(report.score).toBe(100);
    expect(report.summary).toEqual({ passed: 1, warned: 0, failed: 0, skipped: 1 });
  });

  it('weights checks and categories', () => {
    // docs (1.2): pass weight 3 => earned 3.6/3.6
    // quality (1.3): fail weight 1 => earned 0/1.3
    // total possible 4.9, earned 3.6 -> 73.47 -> 73
    const report = scoreChecks([result('docs', 'pass', 3), result('quality', 'fail', 1)]);
    expect(report.score).toBe(73);
    expect(report.categories.find((c) => c.id === 'docs')?.possible).toBe(3.6);
    expect(report.categories.find((c) => c.id === 'quality')?.possible).toBe(1.3);
  });

  it('returns score 0 and empty summaries for no checks', () => {
    const report = scoreChecks([]);
    expect(report.score).toBe(0);
    expect(report.grade).toBe('F');
    expect(report.summary).toEqual({ passed: 0, warned: 0, failed: 0, skipped: 0 });
    expect(report.categories).toHaveLength(7);
    expect(report.categories.every((c) => c.possible === 0)).toBe(true);
  });

  it('summarize counts every status', () => {
    expect(
      summarize([
        result('docs', 'pass'),
        result('docs', 'warn'),
        result('docs', 'fail'),
        result('docs', 'skip'),
      ]),
    ).toEqual({ passed: 1, warned: 1, failed: 1, skipped: 1 });
  });
});

describe('check registry', () => {
  it('has unique ids and defined categories/weights', () => {
    const ids = allCheckIds();
    expect(new Set(ids).size).toBe(ids.length);
    for (const check of CHECKS) {
      expect(check.weight).toBeGreaterThan(0);
      expect(typeof check.run).toBe('function');
      expect(check.title.length).toBeGreaterThan(0);
    }
    expect(CHECK_MAP.size).toBe(CHECKS.length);
    expect(getCheck('docs/readme')?.category).toBe('docs');
    expect(getCheck('nope')).toBeUndefined();
  });
});

describe('auditDirectory', () => {
  it('scores a complete repository 100 with no warnings or failures', () => {
    const root = makeRepo(GOOD_REPO);
    const report = auditDirectory(root);
    const notPassing = report.checks.filter((c) => c.status === 'fail' || c.status === 'warn');
    expect(notPassing, JSON.stringify(notPassing, null, 2)).toEqual([]);
    expect(report.score).toBe(100);
    expect(report.grade).toBe('A+');
    expect(report.tool).toBe('repodoctor');
    expect(report.root).toBe(root);
    expect(report.checks).toHaveLength(CHECKS.length);
    expect(report.summary.failed).toBe(0);
    expect(report.summary.warned).toBe(0);
  });

  it('scores an empty directory low and reports concrete failures', () => {
    const root = makeRepo({});
    const report = auditDirectory(root);
    expect(report.score).toBeLessThan(30);
    expect(report.summary.failed).toBeGreaterThanOrEqual(4);
    expect(resultOf(report, 'docs/readme').status).toBe('fail');
    expect(resultOf(report, 'legal/license').status).toBe('fail');
    expect(resultOf(report, 'quality/ci').status).toBe('fail');
    expect(resultOf(report, 'security/policy').status).toBe('fail');
    expect(resultOf(report, 'packaging/identity').status).toBe('skip');
    expect(report.categories.find((c) => c.id === 'packaging')?.possible).toBe(0);
  });

  it('includes hints only for failing and warning checks', () => {
    const report = auditFiles(GOOD_REPO);
    for (const check of report.checks) {
      if (check.status === 'pass' || check.status === 'skip') {
        expect(check.hint, check.id).toBeUndefined();
      }
    }
    const empty = auditFiles({});
    expect(resultOf(empty, 'docs/readme').hint).toBeTruthy();
  });

  it('honors ignore and weight overrides', () => {
    const report = auditFiles(
      {},
      {
        ignore: ['docs/readme', 'legal/license'],
        weights: { 'quality/ci': 5 },
      },
    );
    expect(report.checks.find((c) => c.id === 'docs/readme')).toBeUndefined();
    expect(resultOf(report, 'quality/ci').weight).toBe(5);
    expect(report.checks.find((c) => c.id === 'legal/license')).toBeUndefined();
  });

  it('never throws for a missing package.json or unreadable files', () => {
    const root = makeRepo({ 'package.json': GOOD_PACKAGE });
    fs.chmodSync(`${root}/package.json`, 0o000);
    try {
      const report = auditDirectory(root);
      expect(report.checks.length).toBeGreaterThan(0);
      expect(report.score).toBeGreaterThanOrEqual(0);
    } finally {
      fs.chmodSync(`${root}/package.json`, 0o644);
    }
  });

  it('audits an existing context directly', () => {
    const ctx = createContext(makeRepo(GOOD_REPO));
    expect(auditContext(ctx).score).toBe(100);
  });
});
