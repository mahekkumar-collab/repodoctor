# repodoctor

**Audit any repository's open-source health in one command — 37 zero-config checks, a 0–100 score, and concrete fixes.**

[![CI](https://github.com/mahekkumar-collab/repodoctor/actions/workflows/ci.yml/badge.svg)](https://github.com/mahekkumar-collab/repodoctor/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/repodoctor.svg)](https://www.npmjs.com/package/repodoctor)
[![npm downloads](https://img.shields.io/npm/dm/repodoctor.svg)](https://www.npmjs.com/package/repodoctor)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![node >= 20](https://img.shields.io/badge/node-%3E%3D20-3c873a.svg)](./package.json)

```bash
npx repodoctor .
```

`repodoctor` looks at the files a repository already has — README, LICENSE, tests, CI workflows, community docs, package metadata, security policies — and tells you what is missing, why it matters, and exactly what to add. It **never makes network requests**, has **zero runtime dependencies**, and runs in milliseconds.

It is for maintainers who want an honest map of what their project still lacks: new open-source projects, libraries preparing for a release, and maintainers getting ready for open-source support programs.

---

## Quick start

```bash
# Audit the current directory (needs network only for the first npx download)
npx repodoctor .

# Only show what needs fixing
npx repodoctor . --quiet

# Fail CI below a score of 80 and write a Markdown report
npx repodoctor . --min-score 80 --markdown --output repodoctor-report.md

# Machine-readable output
npx repodoctor . --json
```

A trimmed example of the default report:

```text
repodoctor v1.0.0  /path/to/my-library

Documentation            100/100 ██████████  6 passed
  ✔ README at repository root — Found README.md (4,210 characters).
  ✔ README has a title — Title: “my-library”.
  ...

Engineering quality       82/100 ████████░░  5 passed, 1 warned, 2 failed
  ! CI runs the test suite — CI is configured, but no workflow appears to run the test suite.
      → Add a step such as `npm test` (or `pytest`, `cargo test`, …) to your CI workflow.
  ✖ Automated tests exist — No tests or test script found.
      → Add tests and wire them to a "test" script so contributors and CI can verify changes.
  ...

────────────────────────────────────────────────────────
Score 74/100  Grade C  ✓ meets minimum 70
27 passed · 6 warnings · 2 failed · 2 skipped

Fix these first
  1. ✖ quality/tests — Automated tests exist
     Add tests and wire them to a "test" script so contributors and CI
     can verify changes.
  ...

Markdown for a PR: --markdown   ·   machine-readable: --json   ·   docs: --help
```

## Why repodoctor?

- **One command, no setup.** Every check runs by default with sensible weights. No plugins, no API keys, no config required.
- **Actionable, not just a grade.** Every failure and warning includes the concrete next step, and the report ends with the highest-impact fixes to make first.
- **Works on any language.** Core checks (docs, licensing, community, security, CI, tests) are language-agnostic. Packaging checks activate when a `package.json` exists; test and lint detection understand JavaScript/TypeScript, Python, Rust, Go, Ruby, and more.
- **CI- and automation-friendly.** Deterministic exit codes, `--min-score`, JSON output, a Markdown format made for PR comments, and a GitHub Action.
- **Safe by design.** Strictly offline, read-only, never executes project code, ignores `node_modules`/`dist`/`.git`, and caps how many files it scans.
- **Honest scoring.** Warnings earn half credit, skipped checks are excluded instead of dragging the score down, and every weight is documented so you can tune it.

## What it checks

| Category            | Checks | Multiplier | What it looks at                                                                                                        |
| ------------------- | -----: | ---------: | ----------------------------------------------------------------------------------------------------------------------- |
| Documentation       |      6 |       ×1.2 | README presence, title, introduction, install/usage, code example, license mention                                      |
| Licensing           |      3 |       ×1.2 | LICENSE file, standard license text, `package.json` license consistency                                                 |
| Community           |      4 |       ×1.0 | Contributing guide, code of conduct, issue templates, PR template                                                       |
| Engineering quality |      8 |       ×1.3 | Tests, CI, CI running tests, `.gitignore`, lockfile, TypeScript strict mode, linter/formatter, `.editorconfig`          |
| Packaging           |      9 |       ×1.0 | Valid `package.json`, name/version, description, repository, keywords, entry point, types, `files` allowlist, `engines` |
| Security            |      5 |       ×1.3 | Security policy, no committed `.env` files, `.gitignore` env coverage, Dependabot/Renovate, workflow permissions        |
| Maintenance         |      2 |       ×0.7 | Changelog, repeatable release process                                                                                   |

The full list of all 37 checks with IDs, weights, and status meanings lives in **[docs/checks.md](./docs/checks.md)**. You can also print it from the CLI:

```bash
npx repodoctor --list-checks
```

## Installation

```bash
# Run without installing
npx repodoctor .

# Or add it as a dev dependency
npm install --save-dev repodoctor
npx repodoctor .
```

Requires **Node.js 20 or newer**. Also works with pnpm, yarn, and bun (`pnpm dlx repodoctor .`, `yarn dlx repodoctor .`, `bunx repodoctor .`).

## CLI usage

```text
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
  -h, --help           Show help
  -v, --version        Show the version
```

### Exit codes

| Code | Meaning                                                                                      |
| ---: | -------------------------------------------------------------------------------------------- |
|  `0` | Audit completed and the score met the minimum (or gating was disabled with `--min-score 0`). |
|  `1` | Audit completed but the score is below the minimum.                                          |
|  `2` | Invalid usage, missing path, unreadable config, or the report could not be written.          |

### Examples

```bash
# Audit another directory
npx repodoctor ../my-other-project

# Try it without failing CI while you improve things
npx repodoctor . --min-score 0

# Strict gate with Markdown output saved to a file
npx repodoctor . --min-score 90 --markdown -o docs/health.md

# JSON for dashboards and scripts
npx repodoctor . --json | jq '{score, grade, failed: [.checks[] | select(.status == "fail") | .id]}'

# Override a config file's threshold from the command line
npx repodoctor . --config ci/repodoctor.json --min-score 100
```

## GitHub Action

Add a workflow that audits every push and pull request:

```yaml
name: Repository health

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  repodoctor:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: mahekkumar-collab/repodoctor@v1
        with:
          min-score: 80
          quiet: true
          output: repodoctor-report.md
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: repodoctor-report
          path: repodoctor-report.md
```

The action runs the published `repodoctor` CLI from npm via `npx`. Inputs: `path`, `min-score`, `output` (writes a Markdown report), `quiet`, and `version` (defaults to `1`, the latest 1.x release).

## Configuration

Drop a `.repodoctorrc.json` (or `repodoctor.config.json`) in your repository root:

```json
{
  "minScore": 80,
  "ignore": ["maintenance/changelog", "docs/readme-license"],
  "weights": {
    "docs/readme": 3,
    "quality/tests": 3
  }
}
```

| Field      | Type           | Default | Description                                                                                                        |
| ---------- | -------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| `minScore` | number (0–100) | `70`    | Exit code is 1 when the score is below this value. `0` reports without failing. A `--min-score` flag overrides it. |
| `ignore`   | string[]       | `[]`    | Check IDs to skip completely. They disappear from the report and do not affect the score.                          |
| `weights`  | object         | `{}`    | Per-check weight overrides. Accepts any non-negative number.                                                       |

Config files may contain comments and trailing commas. Unknown keys and invalid fields are reported as warnings on stderr and ignored rather than crashing the audit. Use `--config <file>` to load a config from another path (and to audit directories that cannot contain their own config).

## Scoring

Every check produces one of four statuses:

| Status | Credit   | Meaning                                                                           |
| ------ | -------- | --------------------------------------------------------------------------------- |
| `pass` | 100%     | The repository has what the check looks for.                                      |
| `warn` | 50%      | Something useful is missing.                                                      |
| `fail` | 0%       | Something important is missing or wrong.                                          |
| `skip` | excluded | The check does not apply (for example, npm packaging checks in a Python project). |

A check's contribution is `check.weight × category.weight`. The overall score is:

```text
score = round(100 × Σ(weight × credit) / Σ(weight))   over all non-skipped checks
```

Category scores use the same formula within each category, and are displayed in the report. Grades:

| Score | 95–100 | 90–94 | 80–89 | 70–79 | 60–69 | 0–59 |
| ----- | ------ | ----- | ----- | ----- | ----- | ---- |
| Grade | A+     | A     | B     | C     | D     | F    |

Weights are intentionally opinionated toward things users and contributors feel first: README, license, tests, CI, and a security policy carry weight `2`, while conveniences like `.editorconfig`, keywords, or a PR template carry weight `0.5`. Override any of them in configuration.

## Output formats

- **Pretty** (default): human-readable report grouped by category with progress bars, hints, and a “Fix these first” section. Colors appear only on a TTY and honor `NO_COLOR` / `FORCE_COLOR`.
- **Markdown** (`--markdown`): summary, category table, prioritized fixes, and every check with `- [x]`-friendly status icons. Ideal for PR comments, issues, and docs.
- **JSON** (`--json`): the complete `AuditReport` object.

```jsonc
{
  "tool": "repodoctor",
  "version": "1.0.0",
  "root": "/path/to/repo",
  "score": 84,
  "grade": "B",
  "summary": { "passed": 29, "warned": 5, "failed": 1, "skipped": 2 },
  "categories": [
    {
      "id": "docs",
      "title": "Documentation",
      "score": 100,
      "earned": 7.2,
      "possible": 7.2,
      "passed": 6,
      "warned": 0,
      "failed": 0,
      "skipped": 0,
    },
  ],
  "checks": [
    {
      "id": "docs/readme",
      "title": "README at repository root",
      "category": "docs",
      "weight": 2,
      "status": "pass",
      "message": "Found README.md (4,210 characters).",
    },
  ],
  "minScore": 70,
  "meetsMinScore": true,
}
```

`minScore` and `meetsMinScore` are added by the CLI; `hint` is present on failing and warning checks. With `--output <file>`, the report is written to the file (never containing ANSI escapes) and stdout only receives a one-line confirmation.

## Programmatic API

Everything the CLI does is available as a typed ESM library:

```ts
import { auditDirectory, renderReport, loadConfig } from 'repodoctor';

const { config } = loadConfig(process.cwd());
const report = auditDirectory(process.cwd(), {
  ignore: config.ignore,
  weights: config.weights,
});

console.log(`${report.score}/100 (${report.grade})`);

const failed = report.checks.filter((check) => check.status === 'fail');
for (const check of failed) {
  console.error(`${check.id}: ${check.hint ?? check.message}`);
}

const markdown = renderReport(report, 'markdown');
```

Useful exports:

| Export                                               | Purpose                                                          |
| ---------------------------------------------------- | ---------------------------------------------------------------- |
| `auditDirectory(dir, options?)`                      | Scan a directory and return an `AuditReport`.                    |
| `createContext(dir)` + `auditContext(ctx, options?)` | Scan once and audit an existing context, or reuse it in tooling. |
| `CHECKS`, `CATEGORIES`, `getCheck(id)`               | Introspect the check registry.                                   |
| `loadConfig(root, path?)`                            | Load and validate `.repodoctorrc.json`.                          |
| `scoreChecks(results)`                               | Score a custom list of `CheckResult`s.                           |
| `renderReport(report, format, color?, quiet?)`       | Render `pretty`, `markdown`, or `json`.                          |
| `formatPretty`, `formatMarkdown`, `createPalette`    | Lower-level rendering helpers.                                   |

All types (`AuditReport`, `CheckResult`, `CheckDefinition`, `RepoContext`, …) are exported from the package root.

## How it works

1. **Scan** (`src/scanner.ts`): walks the repository, skipping dependency/build/VCS directories (`node_modules`, `dist`, `build`, `.git`, `.venv`, `target`, `vendor`, …), capping at 8,000 files and 10 directory levels. Reads only small text files. If the directory is inside a git work tree, `git ls-files` is used so the env-file check only flags **tracked** files, never your local untracked `.env`.
2. **Detect**: parses `package.json` (including BOM tolerance), JSONC `tsconfig.json`, README variants, license text → SPDX identifier, and workflow/community file locations.
3. **Check** (`src/checks/`): runs 37 pure functions against the context. A crash in one check is reported as that check failing — it never aborts the audit.
4. **Score** (`src/score.ts`): applies check weights, category multipliers, and partial credit for warnings.
5. **Report** (`src/report/`): pretty terminal output, Markdown, or JSON.

No network access, no telemetry, no code execution from the audited repository.

## Development

```bash
git clone https://github.com/mahekkumar-collab/repodoctor.git
cd repodoctor
npm ci

npm run dev          # rebuild on change (tsup --watch)
npm test             # vitest unit + integration suites
npm run test:watch   # vitest in watch mode
npm run test:coverage
npm run typecheck    # tsc --noEmit
npm run build        # bundle CLI + library to dist/
npm run verify       # typecheck + tests + build
npm run docs:checks  # regenerate docs/checks.md (after build)
npm run doctor       # audit this repository with its own CLI
```

Project layout:

```text
src/
  cli.ts            argument parsing, IO, exit codes
  index.ts          public programmatic API
  audit.ts          run checks against a context, build the report
  scanner.ts        file tree scan + well-known file detection
  score.ts          weighted scoring and grades
  config.ts         .repodoctorrc.json loading and validation
  license.ts        license text -> SPDX detection
  checks/           one module per category + helpers
  report/           pretty, markdown, json renderers and colors
tests/              vitest suites with temporary fixture repositories
docs/checks.md      generated check reference
action.yml          GitHub Action
```

To add or change a check, read [CONTRIBUTING.md](./CONTRIBUTING.md#adding-a-check). User-visible changes should be noted in [CHANGELOG.md](./CHANGELOG.md).

## Contributing

Contributions are welcome — new checks, better detection, clearer messages, and documentation fixes alike. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) and the [Code of Conduct](./CODE_OF_CONDUCT.md) first. Good starter tasks are labeled [`good first issue`](https://github.com/mahekkumar-collab/repodoctor/labels/good%20first%20issue).

## Security

Please report vulnerabilities privately as described in [SECURITY.md](./SECURITY.md). Do not open a public issue for security problems.

## License

[MIT](./LICENSE) © Mahek Kumar
