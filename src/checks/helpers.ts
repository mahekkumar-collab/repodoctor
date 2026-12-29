import path from 'node:path';
import type { PackageJson, RepoContext } from '../types.js';

/** Return the first candidate path that exists in the repo. */
export function firstExisting(ctx: RepoContext, candidates: string[]): string | undefined {
  for (const candidate of candidates) {
    // Allow glob-like suffix "dir/*" to mean "any file below dir".
    if (candidate.endsWith('/*')) {
      const prefix = candidate.slice(0, -1);
      const hit = ctx.files.find((f) => f.startsWith(prefix));
      if (hit) return hit;
    } else if (ctx.exists(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

/** Match files whose basename is one of the provided names (case-insensitive). */
export function findBasenames(ctx: RepoContext, names: string[]): string[] {
  const set = new Set(names.map((n) => n.toLowerCase()));
  return ctx.files.filter((f) => set.has(path.basename(f).toLowerCase()));
}

export function allDeps(pkg: PackageJson | undefined): Record<string, string> {
  return {
    ...(pkg?.dependencies ?? {}),
    ...(pkg?.devDependencies ?? {}),
    ...(pkg?.peerDependencies ?? {}),
  };
}

export function hasDep(pkg: PackageJson | undefined, names: string[]): boolean {
  const deps = allDeps(pkg);
  return names.some((name) => Object.prototype.hasOwnProperty.call(deps, name));
}

/** Remove fenced code blocks, badge images, HTML tags and link URLs from Markdown. */
export function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, ' ')
    .replace(/^\s*[-*+]\s+(?:\[[ xX]\]\s+)?/gm, ' ')
    .replace(/^\s*\|.*\|\s*$/gm, ' ')
    .replace(/[*_`>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extract Markdown headings (levels 1-6). */
export function markdownHeadings(markdown: string): Array<{ level: number; text: string }> {
  const headings: Array<{ level: number; text: string }> = [];
  const lines = markdown.split(/\r?\n/);
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (match) {
      headings.push({ level: match[1]!.length, text: match[2]!.replace(/[*_`]/g, '').trim() });
    }
  }
  return headings;
}

/** A short description is considered placeholder content when it matches these. */
export function isPlaceholderText(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t) return true;
  return /^(todo|tbd|wip|coming soon|project (name|description)|my project|my package|description|placeholder|n\/a|none)\.?$/.test(
    t,
  );
}

/** Combine all root-level workflow files. */
export function workflowFiles(ctx: RepoContext): string[] {
  return ctx.files.filter(
    (f) => /^\.github\/workflows\/[^/]+\.(ya?ml)$/i.test(f) && !/dependabot\.ya?ml$/i.test(f),
  );
}

/** Return the first line of a file, trimmed (useful for hints/messages). */
export function firstLine(text: string | undefined): string {
  if (!text) return '';
  const line = text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? '';
  return line.trim();
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
