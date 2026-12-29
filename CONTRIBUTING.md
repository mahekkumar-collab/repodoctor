# Contributing to repodoctor

Thanks for wanting to make `repodoctor` better. Bug reports, new checks, clearer hints, and documentation fixes are all welcome.

Please be kind and constructive — everyone here is expected to follow the [Code of Conduct](./CODE_OF_CONDUCT.md). For security issues, follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.

## Quick setup

Requirements: **Node.js 20 or newer** and npm.

```bash
git clone https://github.com/mahekkumar-collab/repodoctor.git
cd repodoctor
npm ci
npm run verify
```

`npm run verify` runs the typecheck, the full test suite, and the production build. If it passes, your environment is ready.

### Useful commands

| Command                 | What it does                                                                     |
| ----------------------- | -------------------------------------------------------------------------------- |
| `npm test`              | Run the Vitest suite once.                                                       |
| `npm run test:watch`    | Re-run tests on change.                                                          |
| `npm run test:coverage` | Run tests with V8 coverage (fails nothing; aim to keep ≥90%).                    |
| `npm run typecheck`     | Strict TypeScript check (`tsc --noEmit`).                                        |
| `npm run format`        | Format the repository with Prettier (`format:check` verifies only).              |
| `npm run build`         | Bundle the CLI and library into `dist/` with tsup.                               |
| `npm run verify`        | Typecheck + tests + build (run before opening a PR).                             |
| `npm run docs:checks`   | Regenerate `docs/checks.md` from the check registry (run after `npm run build`). |
| `npm run doctor`        | Audit this repository with its own built CLI.                                    |

## Project principles

A pull request is much more likely to be merged if it follows these:

1. **Zero runtime dependencies.** The published package must not add anything to `dependencies`. Node built-ins only.
2. **Offline and read-only.** No network requests, telemetry, or executing code from the repository being audited.
3. **Deterministic.** The same repository must always produce the same result. No randomness, clocks, or environment lookups.
4. **Checks never throw.** A check returns a `CheckOutcome`; unreadable or malformed files should become `warn`, `fail`, or `skip`, not exceptions.
5. **Hints are actionable.** Every `fail` and `warn` should tell the user exactly what to add or change, ideally naming a file path.
6. **Skipped means "not applicable", not "missing".** Use `skip` when a check does not apply (no `package.json`, no `tsconfig.json`, no workflows). Skipped checks are excluded from scoring.

## Adding a check

1. Pick the right category module in `src/checks/` (`docs.ts`, `legal.ts`, `community.ts`, `quality.ts`, `packaging.ts`, `security.ts`, `maintenance.ts`) and append a new `CheckDefinition`:

   ```ts
   {
     id: 'docs/architecture',
     title: 'Architecture document',
     category: 'docs',
     weight: 0.5,
     run(ctx) {
       if (ctx.exists('docs/ARCHITECTURE.md')) {
         return { status: 'pass', message: 'Found docs/ARCHITECTURE.md.' };
       }
       return {
         status: 'warn',
         message: 'No architecture document found.',
         hint: 'Add docs/ARCHITECTURE.md describing the main modules and how data flows between them.',
       };
     },
   }
   ```

2. **Check IDs** are `category/kebab-case-name` and must be unique. **Weights** use `2` = essential, `1` = standard, `0.5` = nice-to-have. Keep the category's existing scale rather than inventing new weights.
3. **Use `RepoContext` helpers** (`ctx.exists`, `ctx.read`, `ctx.find`, `ctx.readJson`, `ctx.readTextFiles`, `ctx.packageJson`, `ctx.trackedFiles`) instead of touching the filesystem directly. This keeps checks fast, testable, and consistent.
4. **Add tests** in the matching `tests/*.test.ts` file using `checkFiles()` from `tests/helpers.ts`. Cover at least:
   - the failing or warning case when nothing exists,
   - the passing case,
   - the skip case if the check is conditional,
   - any tricky detection variant (alternate filenames, case differences, nested paths).
5. **Handle filesystem reality.** Filenames may differ in case (`README.md` / `readme.md`), locations vary (`.github/`, `docs/`), and package metadata may be missing or invalid.
6. Run `npm run verify`, then `npm run docs:checks` to update `docs/checks.md`.
7. Add an entry under `Unreleased` in [CHANGELOG.md](./CHANGELOG.md) if users will notice the change.

If you are unsure whether something should `warn` or `fail`, open an issue or draft PR and ask. A good rule of thumb: if a serious open-source project would be expected to have it, `fail` (or `warn` for optional conventions); if it is a nice-to-have, `warn` with weight `0.5`.

## Changing scoring or the CLI

Scoring lives in `src/score.ts`; category multipliers live in `src/checks/index.ts`. Changes to either affect every user's score, so please explain the reasoning in your PR description and update the scoring section of the README and `docs/checks.md`.

The CLI (`src/cli.ts`) is tested through `runCli(argv, io)` with injected streams — no child-process spawning needed. Keep output deterministic, honor `NO_COLOR`/`FORCE_COLOR`, and make sure `--help` stays in sync with the option parser.

## Commit and pull request guidelines

- Keep each pull request focused on one problem. Split refactors from behavior changes.
- Write commit messages in the imperative mood; [Conventional Commits](https://www.conventionalcommits.org/) prefixes (`feat:`, `fix:`, `docs:`, `test:`, `chore:`) are appreciated but not required.
- Describe **what changed and how you tested it** in the PR template.
- Update tests, docs, and the changelog together with the code.
- Low-effort or automated pull requests (whitespace-only changes, unrelated badge edits, generated spam) will be closed without review.

## Reporting bugs and requesting features

Use the issue templates:

- **Bug report** — include the exact command, output, and a minimal repository layout that reproduces the problem.
- **Feature request** — describe the problem you are trying to solve before proposing a specific check.

For check-specific issues, mention the check ID from `npx repodoctor --list-checks`. Before opening a new issue, please search existing issues and try the latest release.

## Releasing (maintainers)

1. Update `CHANGELOG.md` and bump the version in `package.json` and `src/version.ts` (keep them in sync — a test checks this).
2. Run `npm run verify` and `npm run docs:checks`; commit the results.
3. Tag the release: `git tag v1.2.3 && git push origin v1.2.3`.
4. The `Release` workflow runs verification, publishes to npm with provenance, and creates a GitHub release. It requires the `NPM_TOKEN` repository secret and the `release` environment.

Thank you for contributing!
