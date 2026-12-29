import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditDirectory } from './audit.js';
import { CATEGORIES, CHECKS } from './checks/index.js';
import { loadConfig } from './config.js';
import { renderReport, shouldUseColor, type ReportFormat } from './report/index.js';
import { VERSION } from './version.js';

export interface CliIO {
  stdout(text: string): void;
  stderr(text: string): void;
  isTTY?: boolean;
  env?: NodeJS.ProcessEnv;
  cwd?: string;
}

interface ParsedArgs {
  path?: string;
  format: ReportFormat;
  output?: string;
  minScore?: number;
  config?: string;
  color: 'auto' | 'always' | 'never';
  quiet: boolean;
  listChecks: boolean;
  help: boolean;
  version: boolean;
}

class UsageError extends Error {}

const HELP = `repodoctor ${VERSION} — audit a repository's open-source health

Usage
  repodoctor [path] [options]

Arguments
  path                 Repository directory to audit (default: current directory)

Options
  --json               Print the full report as JSON
  --markdown           Print the report as Markdown (great for PRs and issues)
  -o, --output <file>  Write the report to a file instead of stdout
  --min-score <n>      Exit 1 when the score is below n (0–100, default: 70; 0 disables)
  --config <file>      Path to a .repodoctorrc.json config file
  -q, --quiet          Only show failed and warned checks
  --no-color           Disable ANSI colors (also honors NO_COLOR)
  --list-checks        List every check with its category and weight
  -h, --help           Show this help
  -v, --version        Show the version

Examples
  npx repodoctor .                      Audit the current repository
  npx repodoctor . --markdown -o health.md
  npx repodoctor . --json --min-score 80
  npx repodoctor . --quiet              Only show what needs fixing

Configuration (.repodoctorrc.json in the repo root)
  {
    "minScore": 80,
    "ignore": ["maintenance/changelog"],
    "weights": { "docs/readme": 3 }
  }

Exit codes
  0  Audit ran and met the minimum score (or gating disabled)
  1  Audit ran but scored below --min-score
  2  Invalid usage, missing path, or unreadable config

Learn more: https://github.com/mahekkumar-collab/repodoctor
`;

function parseArgs(argv: string[]): ParsedArgs {
  const args: ParsedArgs = {
    format: 'pretty',
    color: 'auto',
    quiet: false,
    listChecks: false,
    help: false,
    version: false,
  };
  const positionals: string[] = [];
  let endOfFlags = false;

  const takeValue = (
    flag: string,
    inline: string | undefined,
    index: number,
  ): { value: string; next: number } => {
    if (inline !== undefined) return { value: inline, next: index };
    const next = argv[index + 1];
    if (next === undefined || next === '') {
      throw new UsageError(`Option ${flag} expects a value.`);
    }
    return { value: next, next: index + 1 };
  };

  for (let i = 0; i < argv.length; i += 1) {
    const raw = argv[i]!;
    if (endOfFlags) {
      positionals.push(raw);
      continue;
    }
    if (raw === '--') {
      endOfFlags = true;
      continue;
    }
    if (!raw.startsWith('-') || raw === '-') {
      positionals.push(raw);
      continue;
    }
    const eq = raw.indexOf('=');
    const flag = eq === -1 ? raw : raw.slice(0, eq);
    const inline = eq === -1 ? undefined : raw.slice(eq + 1);

    switch (flag) {
      case '--json':
        args.format = 'json';
        break;
      case '--markdown':
        args.format = 'markdown';
        break;
      case '--pretty':
        args.format = 'pretty';
        break;
      case '-o':
      case '--output': {
        const { value, next } = takeValue(flag, inline, i);
        args.output = value;
        i = next;
        break;
      }
      case '--min-score': {
        const { value, next } = takeValue(flag, inline, i);
        const parsed = Number(value);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
          throw new UsageError(`--min-score must be a number between 0 and 100 (got "${value}").`);
        }
        args.minScore = parsed;
        i = next;
        break;
      }
      case '--config': {
        const { value, next } = takeValue(flag, inline, i);
        args.config = value;
        i = next;
        break;
      }
      case '-q':
      case '--quiet':
        args.quiet = true;
        break;
      case '--no-color':
        args.color = 'never';
        break;
      case '--color':
        args.color = 'always';
        break;
      case '--list-checks':
        args.listChecks = true;
        break;
      case '-h':
      case '--help':
        args.help = true;
        break;
      case '-v':
      case '--version':
        args.version = true;
        break;
      default:
        throw new UsageError(`Unknown option: ${raw}`);
    }
  }

  if (positionals.length > 1) {
    throw new UsageError(`Expected one path, got ${positionals.length} (${positionals.join(', ')}).`);
  }
  if (positionals[0] !== undefined) args.path = positionals[0];
  return args;
}

function listChecksText(): string {
  const lines: string[] = [];
  lines.push(`repodoctor ${VERSION} — ${CHECKS.length} checks across ${CATEGORIES.length} categories`);
  for (const category of CATEGORIES) {
    const checks = CHECKS.filter((c) => c.category === category.id);
    lines.push('');
    lines.push(`${category.title} (weight ×${category.weight}) — ${checks.length} checks`);
    for (const check of checks) {
      const id = check.id.padEnd(30);
      const weight = `[${check.weight}]`.padEnd(6);
      lines.push(`  ${id} ${weight} ${check.title}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

/**
 * Run the CLI without touching process.exit. Returns the exit code:
 * 0 = ok, 1 = below min-score, 2 = usage/IO error.
 */
export function runCli(argv: string[], io: CliIO = defaultIO()): number {
  const cwd = io.cwd ?? process.cwd();
  const env = io.env ?? process.env;

  let args: ParsedArgs;
  try {
    args = parseArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      io.stderr(`repodoctor: ${error.message}\nRun "repodoctor --help" for usage.\n`);
      return 2;
    }
    throw error;
  }

  if (args.help) {
    io.stdout(HELP);
    return 0;
  }
  if (args.version) {
    io.stdout(`repodoctor ${VERSION}\n`);
    return 0;
  }
  if (args.listChecks) {
    io.stdout(listChecksText());
    return 0;
  }

  const root = path.resolve(cwd, args.path ?? '.');
  let stat: fs.Stats;
  try {
    stat = fs.statSync(root);
  } catch {
    io.stderr(`repodoctor: path not found: ${root}\n`);
    return 2;
  }
  if (!stat.isDirectory()) {
    io.stderr(`repodoctor: not a directory: ${root}\n`);
    return 2;
  }

  let explicitConfig: string | undefined;
  if (args.config !== undefined) {
    explicitConfig = path.resolve(cwd, args.config);
    try {
      if (!fs.statSync(explicitConfig).isFile()) throw new Error('not a file');
    } catch {
      io.stderr(`repodoctor: config file not found: ${explicitConfig}\n`);
      return 2;
    }
  }

  const { config, warnings } = loadConfig(root, explicitConfig);
  for (const warning of warnings) {
    io.stderr(`repodoctor: warning: ${warning}\n`);
  }

  const minScore = args.minScore ?? config.minScore;

  let report;
  try {
    report = auditDirectory(root, { ignore: config.ignore, weights: config.weights });
  } catch (error) {
    io.stderr(
      `repodoctor: failed to scan ${root}: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    return 2;
  }
  report.minScore = minScore;
  report.meetsMinScore = report.score >= minScore;

  let color = shouldUseColor(io.isTTY, env, args.color);
  const outputPath = args.output !== undefined ? path.resolve(cwd, args.output) : undefined;
  if (outputPath !== undefined) {
    // Files should never contain terminal escape codes.
    color = false;
    const rendered = renderReport(report, args.format, false, args.quiet);
    try {
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, rendered, 'utf8');
    } catch (error) {
      io.stderr(
        `repodoctor: could not write ${outputPath}: ${error instanceof Error ? error.message : String(error)}\n`,
      );
      return 2;
    }
    const shown = path.relative(cwd, outputPath) || outputPath;
    const gate = report.meetsMinScore ? '' : ` — below minimum score ${minScore}`;
    io.stdout(
      `repodoctor: wrote ${args.format} report to ${shown} (score ${report.score}/100, grade ${report.grade}${gate})\n`,
    );
  } else {
    io.stdout(renderReport(report, args.format, color, args.quiet));
  }

  return report.meetsMinScore ? 0 : 1;
}

function defaultIO(): CliIO {
  return {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
    isTTY: process.stdout.isTTY,
    env: process.env,
    cwd: process.cwd(),
  };
}

function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    const real = fs.realpathSync(entry);
    return (
      import.meta.url === pathToFileURL(real).href ||
      import.meta.url === pathToFileURL(path.resolve(entry)).href
    );
  } catch {
    return false;
  }
}

if (isDirectRun()) {
  process.exitCode = runCli(process.argv.slice(2));
}
