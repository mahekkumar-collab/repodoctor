# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-29

### Added

- **37 zero-config checks** across 7 weighted categories: Documentation (6), Licensing (3), Community (4), Engineering quality (8), Packaging (9), Security (5), and Maintenance (2).
- Weighted **0–100 score** with letter grades (A+ to F), per-category scores, half credit for warnings, and skipped checks excluded from scoring rather than penalized.
- **Actionable hints** on every failing and warning check, plus a prioritized “Fix these first” list.
- **CLI** (`repodoctor [path]`) with `--json`, `--markdown`, `--output`, `--min-score`, `--config`, `--quiet`, `--no-color`, `--list-checks`, `--help`, and `--version`, with deterministic exit codes (0 / 1 / 2).
- **Configuration** via `.repodoctorrc.json` / `repodoctor.config.json`: `minScore`, `ignore`, and per-check `weights`, with comments and trailing commas supported and invalid fields reported as warnings.
- **Pretty, Markdown, and JSON reports**; colors honor TTY detection, `NO_COLOR`, and `FORCE_COLOR`.
- **TypeScript programmatic API** (`auditDirectory`, `auditContext`, `createContext`, `loadConfig`, `scoreChecks`, `renderReport`, check registry, and all types) bundled with `.d.ts` declarations.
- **GitHub Action** (`action.yml`) with `path`, `min-score`, `output`, `quiet`, and `version` inputs.
- **License detection** from standard license text to SPDX identifiers (MIT, Apache-2.0, GPL, LGPL, AGPL, BSD, ISC, MPL-2.0, BSL-1.0, Unlicense, CC0-1.0) and SPDX expression validation for `package.json`.
- **Multilingual detection**: JS/TS, Python, Rust (including inline `#[test]` unit tests), Go, Ruby, Java/Kotlin/C#, and more for tests and linters; JSONC parsing for `tsconfig.json`.
- **Git-aware secret hygiene**: the environment-file check uses `git ls-files` in git repositories, so untracked local `.env` files never fail the audit.
- **GitHub repository polish**: MIT license, contributing guide, code of conduct, security policy, changelog, issue forms, PR template, Dependabot config, CI matrix on Node 20/22/24, provenance-enabled release workflow, and self-auditing CI.
- **153 Vitest tests** with temporary fixture repositories and ~97% line coverage.

[Unreleased]: https://github.com/mahekkumar-collab/repodoctor/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/mahekkumar-collab/repodoctor/releases/tag/v1.0.0
