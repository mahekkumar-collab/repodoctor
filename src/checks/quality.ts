import type { CheckDefinition, RepoContext } from '../types.js';
import { firstExisting, plural, workflowFiles } from './helpers.js';

const TEST_FILE =
  /(^|\/)(tests?|__tests__|spec|specs)\/|\.(test|spec)\.[cm]?[jt]sx?$|_test\.(go|py|rb|rs|exs?)$|^test_.*\.py$|(Test|Tests)\.(java|kt|scala|cs)$|_spec\.rb$/i;

const DEFAULT_TEST_SCRIPT = /no test specified/i;

const CI_FILES = [
  '.gitlab-ci.yml',
  '.circleci/config.yml',
  '.travis.yml',
  'azure-pipelines.yml',
  'bitbucket-pipelines.yml',
  'Jenkinsfile',
  '.drone.yml',
  '.buildkite/pipeline.yml',
];

const TEST_COMMAND =
  /\b(npm (run )?(test|verify|ci|check)|pnpm (run )?(test|verify|check)|yarn (run )?(test|verify|check)|bun (run )?(test|verify)|pytest|tox|nox|cargo test|cargo nextest|go test|mvn (test|verify|package)|gradle(w)? (test|check|build)|bundle exec rspec|rspec|dotnet test|make (test|check)|vitest|jest|phpunit|ctest|mix test|zig build test)\b/i;

const LINT_CONFIG =
  /^(\.eslintrc(\.(js|cjs|mjs|json|ya?ml))?|eslint\.config\.[cm]?[jt]s|\.prettierrc(\.(js|cjs|mjs|json|ya?ml|toml))?|prettier\.config\.[cm]?[jt]s|biome\.jsonc?|\.oxlintrc\.json|oxlint\.json|ruff\.toml|\.ruff\.toml|\.flake8|\.rubocop\.yml|rustfmt\.toml|\.rustfmt\.toml|\.clippy\.toml|\.golangci\.ya?ml|\.stylelintrc(\.(json|js|ya?ml))?|dprint\.json|\.swiftlint\.yml|\.php-cs-fixer\.php|pint\.json)$/i;

const LOCKFILES = [
  'package-lock.json',
  'npm-shrinkwrap.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lockb',
  'bun.lock',
  'uv.lock',
  'poetry.lock',
  'Pipfile.lock',
  'Cargo.lock',
  'go.sum',
  'Gemfile.lock',
  'composer.lock',
  'pubspec.lock',
  'mix.lock',
];

const MANIFESTS = [
  'package.json',
  'pyproject.toml',
  'requirements.txt',
  'Cargo.toml',
  'go.mod',
  'Gemfile',
  'composer.json',
  'pubspec.yaml',
  'mix.exs',
];

function testScriptOf(ctx: RepoContext): string | undefined {
  const script = ctx.packageJson?.scripts?.test;
  if (typeof script !== 'string' || !script.trim()) return undefined;
  if (DEFAULT_TEST_SCRIPT.test(script)) return undefined;
  return script.trim();
}

function isCodeProject(ctx: RepoContext): boolean {
  if (ctx.hasPackageJson) return true;
  if (
    firstExisting(ctx, [
      'tsconfig.json',
      'pyproject.toml',
      'requirements.txt',
      'Cargo.toml',
      'go.mod',
      'Gemfile',
    ])
  ) {
    return true;
  }
  return ctx.files.some((f) => /\.(py|rs|go|rb|js|ts|jsx|tsx|java|kt|cs|php|c|cpp|swift)$/i.test(f));
}

/** Rust projects commonly keep unit tests inline (`#[test]`) rather than in separate files. */
function inlineRustTestFiles(ctx: RepoContext): string[] {
  const hits: string[] = [];
  for (const file of ctx.files) {
    if (!file.endsWith('.rs')) continue;
    const text = ctx.read(file);
    if (text !== undefined && /#\[\s*(?:cfg\s*\(\s*test\s*\)|test)\s*\]/.test(text)) hits.push(file);
  }
  return hits;
}

export const qualityChecks: CheckDefinition[] = [
  {
    id: 'quality/tests',
    title: 'Automated tests exist',
    category: 'quality',
    weight: 2,
    run(ctx) {
      const testFiles = [
        ...ctx.find(TEST_FILE),
        ...inlineRustTestFiles(ctx).filter((f) => !TEST_FILE.test(f)),
      ];
      const script = testScriptOf(ctx);
      if (testFiles.length > 0 && script) {
        return {
          status: 'pass',
          message: `Found ${plural(testFiles.length, 'test file')} and a test script (${script}).`,
        };
      }
      if (testFiles.length > 0) {
        if (ctx.hasPackageJson) {
          return {
            status: 'warn',
            message: `Found ${plural(testFiles.length, 'test file')}, but no package.json "test" script.`,
            hint: 'Add a "test" script to package.json so contributors and CI can run the suite with one command.',
          };
        }
        return { status: 'pass', message: `Found ${plural(testFiles.length, 'test file')}.` };
      }
      if (script) {
        return {
          status: 'warn',
          message: `package.json defines a test script (${script}), but no test files were found.`,
          hint: 'Add real test files (e.g. *.test.ts) so the test script has something to run.',
        };
      }
      return {
        status: 'fail',
        message: 'No tests or test script found.',
        hint: 'Add tests and wire them to a "test" script so contributors and CI can verify changes.',
      };
    },
  },
  {
    id: 'quality/ci',
    title: 'Continuous integration configured',
    category: 'quality',
    weight: 2,
    run(ctx) {
      const workflows = workflowFiles(ctx);
      if (workflows.length > 0) {
        const name = workflows.length === 1 ? workflows[0]! : `${workflows.length} GitHub Actions workflows`;
        return { status: 'pass', message: `CI configured via ${name}.` };
      }
      const other = firstExisting(ctx, CI_FILES);
      if (other) return { status: 'pass', message: `CI configured via ${other}.` };
      return {
        status: 'fail',
        message: 'No CI configuration found.',
        hint: 'Add .github/workflows/ci.yml that installs dependencies and runs your tests on every push and pull request.',
      };
    },
  },
  {
    id: 'quality/ci-runs-tests',
    title: 'CI runs the test suite',
    category: 'quality',
    weight: 0.5,
    run(ctx) {
      const files = [...workflowFiles(ctx), ...CI_FILES.filter((f) => ctx.exists(f))];
      if (files.length === 0) return { status: 'skip', message: 'No CI configuration to inspect.' };
      const hit = files.find((f) => {
        const text = ctx.read(f);
        return text !== undefined && TEST_COMMAND.test(text);
      });
      if (hit) return { status: 'pass', message: `${hit} runs a test command.` };
      return {
        status: 'warn',
        message: 'CI is configured, but no workflow appears to run the test suite.',
        hint: 'Add a step such as `npm test` (or `pytest`, `cargo test`, …) to your CI workflow.',
      };
    },
  },
  {
    id: 'quality/gitignore',
    title: '.gitignore present',
    category: 'quality',
    weight: 1,
    run(ctx) {
      if (ctx.exists('.gitignore')) {
        const lines = (ctx.read('.gitignore') ?? '')
          .split(/\r?\n/)
          .filter((l) => l.trim() && !l.trim().startsWith('#'));
        if (lines.length === 0) {
          return {
            status: 'warn',
            message: '.gitignore exists but is empty.',
            hint: 'Add entries for dependencies, build output, logs, and local environment files.',
          };
        }
        return { status: 'pass', message: `.gitignore has ${plural(lines.length, 'rule')}.` };
      }
      return {
        status: 'warn',
        message: 'No .gitignore found.',
        hint: 'Add .gitignore for dependencies, build output, and local environment files so they are never committed.',
      };
    },
  },
  {
    id: 'quality/lockfile',
    title: 'Dependency lockfile committed',
    category: 'quality',
    weight: 0.5,
    run(ctx) {
      const manifest = firstExisting(ctx, MANIFESTS);
      if (!manifest) return { status: 'skip', message: 'No dependency manifest found.' };
      const lock = firstExisting(ctx, LOCKFILES);
      if (lock) return { status: 'pass', message: `Found ${lock} for ${manifest}.` };
      return {
        status: 'warn',
        message: `Found ${manifest}, but no lockfile is committed.`,
        hint: 'Commit the lockfile your package manager generates (package-lock.json, pnpm-lock.yaml, uv.lock, …) for reproducible installs.',
      };
    },
  },
  {
    id: 'quality/typescript-strict',
    title: 'TypeScript strict mode enabled',
    category: 'quality',
    weight: 0.5,
    run(ctx) {
      const tsconfigPath = firstExisting(ctx, ['tsconfig.json', 'tsconfig.base.json']);
      if (!tsconfigPath) return { status: 'skip', message: 'No tsconfig.json found.' };
      const config = ctx.readJson<{ compilerOptions?: { strict?: boolean } }>(tsconfigPath);
      if (!config) {
        return {
          status: 'warn',
          message: `${tsconfigPath} could not be parsed.`,
          hint: 'Make sure tsconfig.json is valid JSON with comments so tooling can read it.',
        };
      }
      if (config.compilerOptions?.strict === true) {
        return { status: 'pass', message: `${tsconfigPath} enables "strict": true.` };
      }
      return {
        status: 'warn',
        message: `${tsconfigPath} does not enable "strict": true.`,
        hint: 'Turn on "strict": true in compilerOptions to catch null/undefined and implicit-any bugs early.',
      };
    },
  },
  {
    id: 'quality/lint',
    title: 'Linter or formatter configured',
    category: 'quality',
    weight: 0.5,
    run(ctx) {
      const configs = ctx.find(LINT_CONFIG);
      const scripts = ctx.packageJson?.scripts ?? {};
      const scriptNames = Object.keys(scripts).filter((name) =>
        /^(lint|format|fmt|check|style)(:.*)?$/i.test(name),
      );
      const pyproject = ctx.read('pyproject.toml') ?? '';
      const setupCfg = ctx.read('setup.cfg') ?? '';
      const embedded =
        /\[tool\.(ruff|black|isort|pylint|mypy)/.test(pyproject) || /\[flake8\]/.test(setupCfg);
      if (configs.length > 0 || embedded) {
        return {
          status: 'pass',
          message: `Linting or formatting configured (${configs[0] ?? (pyproject.includes('[tool.') ? 'pyproject.toml' : 'setup.cfg')}).`,
        };
      }
      if (scriptNames.length > 0) {
        return { status: 'pass', message: `package.json defines ${scriptNames.join(', ')}.` };
      }
      if (!isCodeProject(ctx)) return { status: 'skip', message: 'No code project detected.' };
      return {
        status: 'warn',
        message: 'No linter or formatter configuration found.',
        hint: 'Add a formatter/linter (Prettier or Biome, ESLint, Ruff, RuboCop, …) plus a `lint`/`format` script to keep style consistent.',
      };
    },
  },
  {
    id: 'quality/editorconfig',
    title: '.editorconfig present',
    category: 'quality',
    weight: 0.5,
    run(ctx) {
      if (ctx.exists('.editorconfig')) return { status: 'pass', message: 'Found .editorconfig.' };
      return {
        status: 'warn',
        message: 'No .editorconfig found.',
        hint: 'Add a small .editorconfig to keep indentation, charset, and line endings consistent across editors.',
      };
    },
  },
];
