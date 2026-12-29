// Regenerates docs/checks.md from the compiled check registry.
// Usage: npm run build && npm run docs:checks
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, CHECKS, VERSION } from '../dist/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lines = [];

lines.push(`# Checks`);
lines.push('');
lines.push(
  `repodoctor v${VERSION} ships **${CHECKS.length} checks** across **${CATEGORIES.length} categories**. Every check is deterministic, offline, and needs no configuration to run. Checks that do not apply to a repository (for example, npm packaging checks in a Python project) are marked *skipped* and excluded from the score.`,
);
lines.push('');
lines.push(
  `> This file is generated from \`src/checks\` with \`npm run docs:checks\`. Edit the check source, not this table.`,
);
lines.push('');
lines.push('## How weighting works');
lines.push('');
lines.push('- Each check has a **weight**: `2` = essential, `1` = standard, `0.5` = nice-to-have.');
lines.push('- Each category has a **multiplier** that scales every check inside it.');
lines.push('- A pass earns full credit, a warning earns half credit, and a failure earns nothing.');
lines.push('- Skipped checks are removed from the total, so they never lower the score.');
lines.push('- Checks can be ignored entirely with `"ignore": ["<id>"]` in `.repodoctorrc.json`.');
lines.push('');

for (const category of CATEGORIES) {
  const checks = CHECKS.filter((check) => check.category === category.id);
  lines.push(`## ${category.title} — ${checks.length} checks (multiplier ×${category.weight})`);
  lines.push('');
  lines.push(category.description);
  lines.push('');
  lines.push('| Check ID | Weight | What it looks for |');
  lines.push('| --- | ---: | --- |');
  for (const check of checks) {
    lines.push(`| \`${check.id}\` | ${check.weight} | ${check.title.replace(/\|/g, '\\|')} |`);
  }
  lines.push('');
}

lines.push('## Status meanings');
lines.push('');
lines.push('| Status | Symbol | Meaning |');
lines.push('| --- | --- | --- |');
lines.push('| pass | ✔ | The repository has what the check looks for. |');
lines.push('| warn | ! | Something useful is missing; half credit is awarded. |');
lines.push('| fail | ✖ | Something important is missing or wrong; no credit. |');
lines.push('| skip | – | The check does not apply to this repository; excluded from scoring. |');
lines.push('');
lines.push(
  'When a check fails or warns, the report includes a concrete next step so you know exactly what to add.',
);
lines.push('');

const output = path.join(root, 'docs', 'checks.md');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, lines.join('\n'), 'utf8');
console.log(
  `Wrote ${path.relative(root, output)} (${CHECKS.length} checks, ${CATEGORIES.length} categories).`,
);
