/**
 * repodoctor — audit any repository's open-source health.
 *
 * Programmatic usage:
 *   import { auditDirectory } from 'repodoctor';
 *   const report = auditDirectory('.');
 *   console.log(report.score, report.grade, report.checks);
 */
export { auditContext, auditDirectory, getCheck } from './audit.js';
export { CATEGORIES, CATEGORY_MAP, CHECKS, CHECK_MAP } from './checks/index.js';
export { DEFAULT_MIN_SCORE, findConfigFile, loadConfig } from './config.js';
export type { LoadedConfig, RepoDoctorConfig } from './config.js';
export { detectLicense, isKnownSpdx, LICENSE_BASENAMES } from './license.js';
export { createPalette, formatMarkdown, formatPretty, renderReport, shouldUseColor } from './report/index.js';
export type { Palette, PrettyOptions, ReportFormat } from './report/index.js';
export { createContext, stripJsonComments } from './scanner.js';
export { gradeFor, scoreChecks, summarize } from './score.js';
export type {
  AuditOptions,
  AuditReport,
  AuditSummary,
  CategoryDefinition,
  CategoryId,
  CategoryScore,
  CheckDefinition,
  CheckOutcome,
  CheckResult,
  CheckStatus,
  PackageJson,
  RepoContext,
} from './types.js';
export { VERSION } from './version.js';
export { runCli } from './cli.js';
export type { CliIO } from './cli.js';
