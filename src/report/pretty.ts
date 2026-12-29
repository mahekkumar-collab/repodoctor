import type { AuditReport, CategoryScore, CheckResult, CheckStatus } from '../types.js';
import type { Palette } from './colors.js';

const SYMBOLS: Record<CheckStatus, string> = {
  pass: '✔',
  warn: '!',
  fail: '✖',
  skip: '–',
};

function statusColor(palette: Palette, status: CheckStatus, text: string): string {
  if (status === 'pass') return palette.green(text);
  if (status === 'warn') return palette.yellow(text);
  if (status === 'fail') return palette.red(text);
  return palette.dim(text);
}

function scoreColor(palette: Palette, score: number, text: string): string {
  if (score >= 80) return palette.green(text);
  if (score >= 60) return palette.yellow(text);
  return palette.red(text);
}

function progressBar(palette: Palette, score: number, width = 10): string {
  const filled = Math.max(0, Math.min(width, Math.round((score / 100) * width)));
  const bar = '█'.repeat(filled) + '░'.repeat(width - filled);
  return scoreColor(palette, score, bar);
}

function wrapText(text: string, width: number, indent: string): string {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= width) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.join(`\n${indent}`);
}

export interface PrettyOptions {
  color?: boolean;
  quiet?: boolean;
}

/** Human-friendly terminal report. */
export function formatPretty(report: AuditReport, palette: Palette, options: PrettyOptions = {}): string {
  const lines: string[] = [];
  const quiet = options.quiet === true;
  const { summary } = report;

  lines.push(
    `${palette.bold('repodoctor')} ${palette.dim(`v${report.version}`)}  ${palette.dim(report.root)}`,
  );
  lines.push('');

  for (const category of report.categories) {
    const checks = report.checks.filter((c) => c.category === category.id);
    if (checks.length === 0) continue;
    const visible = quiet ? checks.filter((c) => c.status === 'fail' || c.status === 'warn') : checks;
    if (quiet && visible.length === 0) continue;

    lines.push(categoryHeader(palette, category));
    for (const check of visible) {
      lines.push(formatCheck(palette, check));
    }
    lines.push('');
  }

  lines.push(palette.dim('─'.repeat(56)));

  const gate =
    report.minScore !== undefined
      ? report.meetsMinScore
        ? `  ${palette.green(`✓ meets minimum ${report.minScore}`)}`
        : `  ${palette.red(`✖ below minimum ${report.minScore}`)}`
      : '';
  lines.push(
    `${palette.bold('Score')} ${scoreColor(palette, report.score, palette.bold(`${report.score}/100`))}  ${palette.bold(
      `Grade ${report.grade}`,
    )}${gate}`,
  );
  lines.push(
    `${palette.green(`${summary.passed} passed`)} · ${palette.yellow(`${summary.warned} warnings`)} · ${palette.red(
      `${summary.failed} failed`,
    )} · ${palette.dim(`${summary.skipped} skipped`)}`,
  );

  const fixes = report.checks
    .filter((c) => c.status === 'fail' || c.status === 'warn')
    .sort((a, b) => {
      const statusDelta = (b.status === 'fail' ? 1 : 0) - (a.status === 'fail' ? 1 : 0);
      if (statusDelta !== 0) return statusDelta;
      return b.weight - a.weight;
    })
    .slice(0, 3);

  if (fixes.length > 0) {
    lines.push('');
    lines.push(palette.bold('Fix these first'));
    fixes.forEach((check, index) => {
      const color = check.status === 'fail' ? palette.red : palette.yellow;
      lines.push(
        `  ${index + 1}. ${color(check.status === 'fail' ? '✖' : '!')} ${palette.bold(check.id)} ${palette.dim(`— ${check.title}`)}`,
      );
      const detail = check.hint ?? check.message;
      const wrapped = wrapText(detail, 68, '     ');
      lines.push(`     ${palette.cyan(wrapped)}`);
    });
  }

  lines.push('');
  lines.push(palette.dim('Markdown for a PR: --markdown   ·   machine-readable: --json   ·   docs: --help'));
  return lines.join('\n');
}

function categoryHeader(palette: Palette, category: CategoryScore): string {
  const counts = [
    category.passed ? `${category.passed} passed` : '',
    category.warned ? `${category.warned} warned` : '',
    category.failed ? `${category.failed} failed` : '',
    category.skipped ? `${category.skipped} skipped` : '',
  ]
    .filter(Boolean)
    .join(', ');
  return `${palette.bold(category.title.padEnd(22))} ${scoreColor(palette, category.score, `${String(category.score).padStart(3)}/100`)} ${progressBar(
    palette,
    category.score,
  )}  ${palette.dim(counts)}`;
}

function formatCheck(palette: Palette, check: CheckResult): string {
  const symbol = statusColor(palette, check.status, SYMBOLS[check.status]);
  const title = check.status === 'skip' ? palette.dim(check.title) : palette.bold(check.title);
  const lines = [
    `  ${symbol} ${title} ${palette.dim('—')} ${check.status === 'skip' ? palette.dim(check.message) : check.message}`,
  ];
  if (check.hint && check.status !== 'pass' && check.status !== 'skip') {
    lines.push(`      ${palette.cyan(`→ ${check.hint}`)}`);
  }
  return lines.join('\n');
}
