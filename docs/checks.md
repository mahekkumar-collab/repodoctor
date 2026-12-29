# Checks

repodoctor v1.0.0 ships **37 checks** across **7 categories**. Every check is deterministic, offline, and needs no configuration to run. Checks that do not apply to a repository (for example, npm packaging checks in a Python project) are marked *skipped* and excluded from the score.

> This file is generated from `src/checks` with `npm run docs:checks`. Edit the check source, not this table.

## How weighting works

- Each check has a **weight**: `2` = essential, `1` = standard, `0.5` = nice-to-have.
- Each category has a **multiplier** that scales every check inside it.
- A pass earns full credit, a warning earns half credit, and a failure earns nothing.
- Skipped checks are removed from the total, so they never lower the score.
- Checks can be ignored entirely with `"ignore": ["<id>"]` in `.repodoctorrc.json`.

## Documentation — 6 checks (multiplier ×1.2)

Can a newcomer understand the project in ten seconds and start using it?

| Check ID | Weight | What it looks for |
| --- | ---: | --- |
| `docs/readme` | 2 | README at repository root |
| `docs/readme-title` | 1 | README has a title |
| `docs/readme-description` | 1 | README opens with a real description |
| `docs/readme-usage` | 1 | README explains install and usage |
| `docs/readme-code-example` | 0.5 | README includes a code example |
| `docs/readme-license` | 0.5 | README mentions the license |

## Licensing — 3 checks (multiplier ×1.2)

Is the code legally reusable, and do the license file and package metadata agree?

| Check ID | Weight | What it looks for |
| --- | ---: | --- |
| `legal/license` | 2 | LICENSE file present |
| `legal/license-recognized` | 1 | License text is a standard license |
| `legal/package-license` | 1 | package.json declares the license |

## Community — 4 checks (multiplier ×1)

Are the paths for asking questions, reporting issues, and contributing obvious?

| Check ID | Weight | What it looks for |
| --- | ---: | --- |
| `community/contributing` | 1 | Contributing guide |
| `community/code-of-conduct` | 1 | Code of conduct |
| `community/issue-templates` | 0.5 | Issue templates |
| `community/pr-template` | 0.5 | Pull request template |

## Engineering quality — 8 checks (multiplier ×1.3)

Tests, CI, strict typing, reproducible installs, and consistent style.

| Check ID | Weight | What it looks for |
| --- | ---: | --- |
| `quality/tests` | 2 | Automated tests exist |
| `quality/ci` | 2 | Continuous integration configured |
| `quality/ci-runs-tests` | 0.5 | CI runs the test suite |
| `quality/gitignore` | 1 | .gitignore present |
| `quality/lockfile` | 0.5 | Dependency lockfile committed |
| `quality/typescript-strict` | 0.5 | TypeScript strict mode enabled |
| `quality/lint` | 0.5 | Linter or formatter configured |
| `quality/editorconfig` | 0.5 | .editorconfig present |

## Packaging — 9 checks (multiplier ×1)

Is the published package discoverable, typed, and tidy?

| Check ID | Weight | What it looks for |
| --- | ---: | --- |
| `packaging/valid-json` | 1 | package.json is valid JSON |
| `packaging/identity` | 1 | Package name and version |
| `packaging/description` | 1 | Package description |
| `packaging/repository` | 1 | Repository field |
| `packaging/keywords` | 0.5 | Discovery keywords |
| `packaging/entry-point` | 1 | Package entry point |
| `packaging/types` | 1 | Type declarations advertised |
| `packaging/files` | 0.5 | Publish allowlist |
| `packaging/engines` | 0.5 | Supported runtime declared |

## Security — 5 checks (multiplier ×1.3)

Vulnerability reporting, secret hygiene, and least-privilege automation.

| Check ID | Weight | What it looks for |
| --- | ---: | --- |
| `security/policy` | 2 | Security policy |
| `security/no-committed-env` | 1 | No environment files committed |
| `security/gitignore-env` | 0.5 | .gitignore excludes .env files |
| `security/dependabot` | 0.5 | Automated dependency updates |
| `security/workflow-permissions` | 0.5 | CI workflows use least-privilege permissions |

## Maintenance — 2 checks (multiplier ×0.7)

Can users follow what changed and can maintainers ship releases repeatably?

| Check ID | Weight | What it looks for |
| --- | ---: | --- |
| `maintenance/changelog` | 1 | Changelog maintained |
| `maintenance/release-automation` | 0.5 | Release process is repeatable |

## Status meanings

| Status | Symbol | Meaning |
| --- | --- | --- |
| pass | ✔ | The repository has what the check looks for. |
| warn | ! | Something useful is missing; half credit is awarded. |
| fail | ✖ | Something important is missing or wrong; no credit. |
| skip | – | The check does not apply to this repository; excluded from scoring. |

When a check fails or warns, the report includes a concrete next step so you know exactly what to add.
