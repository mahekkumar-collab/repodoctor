export type CategoryId =
  'docs' | 'legal' | 'community' | 'quality' | 'packaging' | 'security' | 'maintenance';

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skip';

export interface CategoryDefinition {
  id: CategoryId;
  title: string;
  /** Multiplier applied to every check in the category when scoring. */
  weight: number;
  description: string;
}

export interface CheckOutcome {
  status: CheckStatus;
  /** What was found, in one short sentence. */
  message: string;
  /** Concrete next step when the check did not pass. */
  hint?: string;
}

export interface CheckDefinition {
  id: string;
  title: string;
  category: CategoryId;
  /** Relative importance. 1 = normal, 2 = essential, 0.5 = nice-to-have. */
  weight: number;
  run(ctx: RepoContext): CheckOutcome;
}

export interface CheckResult {
  id: string;
  title: string;
  category: CategoryId;
  weight: number;
  status: CheckStatus;
  message: string;
  hint?: string;
}

export interface PackageJson {
  name?: string;
  version?: string;
  description?: string;
  license?: string;
  private?: boolean;
  keywords?: string[];
  files?: string[];
  main?: string;
  module?: string;
  types?: string;
  typings?: string;
  exports?: unknown;
  bin?: unknown;
  engines?: Record<string, string>;
  repository?: unknown;
  homepage?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  [key: string]: unknown;
}

export interface RepoContext {
  /** Absolute path to the audited repository root. */
  root: string;
  /** Relative POSIX paths of all scanned files. */
  files: string[];
  /** Relative POSIX paths of all scanned directories (excluding root). */
  dirs: string[];
  /** Relative POSIX paths reported by `git ls-files`, when inside a git work tree. */
  trackedFiles?: Set<string>;
  /** Parsed package.json, when present and valid. */
  packageJson?: PackageJson;
  /** Raw package.json text, when present. */
  packageJsonRaw?: string;
  /** Whether `package.json` exists at all. */
  hasPackageJson: boolean;
  /** Path of the root README (case-insensitive), if any. */
  readmePath?: string;
  /** Contents of the root README, if readable. */
  readme?: string;
  /** Path of the root license file, if any. */
  licensePath?: string;
  /** SPDX identifier detected from the license text, if recognized. */
  licenseSpdx?: string;
  /** True when the repository itself is private in package.json. */
  isPrivatePackage: boolean;
  exists(relPath: string): boolean;
  read(relPath: string): string | undefined;
  /** Files whose relative path matches the pattern. */
  find(pattern: RegExp): string[];
  /** Parsed JSON/JSONC object, or undefined when missing/unparseable. */
  readJson<T = Record<string, unknown>>(relPath: string): T | undefined;
  /** Contents of every scanned file below a directory prefix that is text-like. */
  readTextFiles(prefix: string, maxBytesPerFile?: number): Array<{ path: string; text: string }>;
}

export interface CategoryScore {
  id: CategoryId;
  title: string;
  description: string;
  score: number;
  earned: number;
  possible: number;
  passed: number;
  warned: number;
  failed: number;
  skipped: number;
}

export interface AuditSummary {
  passed: number;
  warned: number;
  failed: number;
  skipped: number;
}

export interface AuditReport {
  tool: 'repodoctor';
  version: string;
  root: string;
  score: number;
  grade: string;
  summary: AuditSummary;
  categories: CategoryScore[];
  checks: CheckResult[];
  /** Checks below the configured minimum score (populated by the CLI). */
  minScore?: number;
  meetsMinScore?: boolean;
}

export interface AuditOptions {
  /** Check IDs to skip entirely. */
  ignore?: string[];
  /** Per-check weight overrides. */
  weights?: Record<string, number>;
  /** Max files to scan before stopping. */
  maxFiles?: number;
}
