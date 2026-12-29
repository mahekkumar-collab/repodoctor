import { CATEGORIES, CATEGORY_MAP } from './checks/index.js';
import type { AuditSummary, CategoryScore, CheckResult, CheckStatus } from './types.js';

const STATUS_VALUE: Record<CheckStatus, number> = {
  pass: 1,
  warn: 0.5,
  fail: 0,
  skip: 0,
};

export function gradeFor(score: number): string {
  if (score >= 95) return 'A+';
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

export function summarize(checks: CheckResult[]): AuditSummary {
  const summary: AuditSummary = { passed: 0, warned: 0, failed: 0, skipped: 0 };
  for (const check of checks) {
    if (check.status === 'pass') summary.passed += 1;
    else if (check.status === 'warn') summary.warned += 1;
    else if (check.status === 'fail') summary.failed += 1;
    else summary.skipped += 1;
  }
  return summary;
}

/**
 * Weighted score: each check contributes its weight (times its category weight).
 * pass = full credit, warn = half credit, fail/skip = none. Skipped checks are
 * excluded from the possible total so they never lower the score.
 */
export function scoreChecks(checks: CheckResult[]): {
  score: number;
  grade: string;
  summary: AuditSummary;
  categories: CategoryScore[];
} {
  let totalEarned = 0;
  let totalPossible = 0;
  const categories: CategoryScore[] = [];

  for (const category of CATEGORIES) {
    const inCategory = checks.filter((c) => c.category === category.id);
    let earned = 0;
    let possible = 0;
    let passed = 0;
    let warned = 0;
    let failed = 0;
    let skipped = 0;

    for (const check of inCategory) {
      if (check.status === 'pass') passed += 1;
      else if (check.status === 'warn') warned += 1;
      else if (check.status === 'fail') failed += 1;
      else skipped += 1;

      if (check.status === 'skip') continue;
      const weight = Math.max(0, check.weight) * category.weight;
      possible += weight;
      earned += weight * STATUS_VALUE[check.status];
    }

    totalEarned += earned;
    totalPossible += possible;
    categories.push({
      id: category.id,
      title: category.title,
      description: category.description,
      score: possible > 0 ? Math.round((earned / possible) * 100) : 100,
      earned: Math.round(earned * 100) / 100,
      possible: Math.round(possible * 100) / 100,
      passed,
      warned,
      failed,
      skipped,
    });
  }

  const score = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0;
  return { score, grade: gradeFor(score), summary: summarize(checks), categories };
}

/** Ensure category outputs always use the canonical category title even if inputs are partial. */
export function categoryTitle(id: string): string {
  return CATEGORY_MAP.get(id as never)?.title ?? id;
}
