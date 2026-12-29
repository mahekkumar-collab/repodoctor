import type { AuditReport } from '../types.js';
import { createPalette } from './colors.js';
import { formatMarkdown } from './markdown.js';
import { formatPretty } from './pretty.js';

export { createPalette, shouldUseColor } from './colors.js';
export type { Palette } from './colors.js';
export { formatMarkdown } from './markdown.js';
export { formatPretty } from './pretty.js';
export type { PrettyOptions } from './pretty.js';

export type ReportFormat = 'pretty' | 'markdown' | 'json';

export function renderReport(
  report: AuditReport,
  format: ReportFormat,
  color = false,
  quiet = false,
): string {
  if (format === 'json') return `${JSON.stringify(report, null, 2)}\n`;
  if (format === 'markdown') return `${formatMarkdown(report)}\n`;
  return `${formatPretty(report, createPalette(color), { quiet })}\n`;
}
