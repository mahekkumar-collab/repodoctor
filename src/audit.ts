import { CHECKS, CHECK_MAP } from './checks/index.js';
import { scoreChecks } from './score.js';
import { createContext } from './scanner.js';
import type { AuditOptions, AuditReport, CheckResult, RepoContext } from './types.js';
import { VERSION } from './version.js';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Run every check against an already-built repo context. */
export function auditContext(ctx: RepoContext, options: AuditOptions = {}): AuditReport {
  const ignore = new Set(options.ignore ?? []);
  const results: CheckResult[] = [];

  for (const check of CHECKS) {
    if (ignore.has(check.id)) continue;
    const override = options.weights?.[check.id];
    const weight =
      typeof override === 'number' && Number.isFinite(override) && override >= 0 ? override : check.weight;
    try {
      const outcome = check.run(ctx);
      const result: CheckResult = {
        id: check.id,
        title: check.title,
        category: check.category,
        weight,
        status: outcome.status,
        message: outcome.message,
      };
      if (outcome.hint && outcome.status !== 'pass' && outcome.status !== 'skip') {
        result.hint = outcome.hint;
      }
      results.push(result);
    } catch (error) {
      results.push({
        id: check.id,
        title: check.title,
        category: check.category,
        weight,
        status: 'fail',
        message: `Check crashed: ${errorMessage(error)}`,
      });
    }
  }

  const { score, grade, summary, categories } = scoreChecks(results);
  return {
    tool: 'repodoctor',
    version: VERSION,
    root: ctx.root,
    score,
    grade,
    summary,
    categories,
    checks: results,
  };
}

/** Scan a directory and audit it. The main programmatic entry point. */
export function auditDirectory(dir: string, options: AuditOptions = {}): AuditReport {
  const ctx = createContext(dir, { maxFiles: options.maxFiles });
  return auditContext(ctx, options);
}

/** Look up a check definition by id (useful for tooling and docs generation). */
export function getCheck(id: string) {
  return CHECK_MAP.get(id);
}
