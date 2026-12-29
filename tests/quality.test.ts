import { describe, expect, it } from 'vitest';
import { checkFiles, GOOD_WORKFLOW } from './helpers.js';

describe('quality checks', () => {
  it('fails quality/tests when nothing exists', () => {
    expect(checkFiles({}, 'quality/tests').status).toBe('fail');
  });

  it('passes with test files and a test script', () => {
    const result = checkFiles(
      {
        'package.json': { scripts: { test: 'vitest run' } },
        'tests/a.test.ts': 'test("a", () => {});',
      },
      'quality/tests',
    );
    expect(result.status).toBe('pass');
    expect(result.message).toContain('1 test file');
  });

  it('warns when test files exist without a test script', () => {
    const result = checkFiles({ 'package.json': { name: 'x' }, 'tests/a.test.ts': 'x' }, 'quality/tests');
    expect(result.status).toBe('warn');
  });

  it('warns when only a test script exists', () => {
    const result = checkFiles({ 'package.json': { scripts: { test: 'node --test' } } }, 'quality/tests');
    expect(result.status).toBe('warn');
  });

  it('ignores the npm init placeholder test script', () => {
    const result = checkFiles(
      { 'package.json': { scripts: { test: 'echo "Error: no test specified" && exit 1' } } },
      'quality/tests',
    );
    expect(result.status).toBe('fail');
  });

  it('detects tests in Python, Go, Rust, and Ruby layouts', () => {
    expect(checkFiles({ 'test_app.py': 'def test_x(): pass' }, 'quality/tests').status).toBe('pass');
    expect(checkFiles({ 'pkg/server_test.go': 'package pkg' }, 'quality/tests').status).toBe('pass');
    expect(checkFiles({ 'src/lib.rs': '#[test] fn it_works() {}' }, 'quality/tests').status).toBe('pass');
    expect(checkFiles({ 'spec/app_spec.rb': 'describe App' }, 'quality/tests').status).toBe('pass');
  });

  it('detects CI from GitHub Actions or other providers', () => {
    expect(checkFiles({ '.github/workflows/ci.yml': 'on: push\n' }, 'quality/ci').status).toBe('pass');
    expect(checkFiles({ '.gitlab-ci.yml': 'test:\n  script: npm test\n' }, 'quality/ci').status).toBe('pass');
    expect(checkFiles({}, 'quality/ci').status).toBe('fail');
  });

  it('does not count dependabot.yml as a CI workflow', () => {
    expect(checkFiles({ '.github/workflows/dependabot.yml': 'version: 2\n' }, 'quality/ci').status).toBe(
      'fail',
    );
  });

  it('checks whether CI runs tests', () => {
    expect(checkFiles({}, 'quality/ci-runs-tests').status).toBe('skip');
    expect(checkFiles({ '.github/workflows/ci.yml': GOOD_WORKFLOW }, 'quality/ci-runs-tests').status).toBe(
      'pass',
    );
    const lintOnly = 'name: Lint\non: push\njobs:\n  x:\n    steps:\n      - run: echo hello\n';
    expect(checkFiles({ '.github/workflows/lint.yml': lintOnly }, 'quality/ci-runs-tests').status).toBe(
      'warn',
    );
  });

  it('validates .gitignore presence and content', () => {
    expect(checkFiles({}, 'quality/gitignore').status).toBe('warn');
    expect(checkFiles({ '.gitignore': '# only comments\n\n' }, 'quality/gitignore').status).toBe('warn');
    expect(checkFiles({ '.gitignore': 'node_modules/\n' }, 'quality/gitignore').status).toBe('pass');
  });

  it('checks lockfiles only when a manifest exists', () => {
    expect(checkFiles({}, 'quality/lockfile').status).toBe('skip');
    expect(checkFiles({ 'package.json': { name: 'x' } }, 'quality/lockfile').status).toBe('warn');
    expect(
      checkFiles(
        { 'package.json': { name: 'x' }, 'pnpm-lock.yaml': 'lockfileVersion: 9\n' },
        'quality/lockfile',
      ).status,
    ).toBe('pass');
    expect(
      checkFiles({ 'Cargo.toml': '[package]', 'Cargo.lock': 'version = 3' }, 'quality/lockfile').status,
    ).toBe('pass');
  });

  it('checks TypeScript strict mode', () => {
    expect(checkFiles({}, 'quality/typescript-strict').status).toBe('skip');
    expect(
      checkFiles({ 'tsconfig.json': { compilerOptions: { strict: true } } }, 'quality/typescript-strict')
        .status,
    ).toBe('pass');
    expect(checkFiles({ 'tsconfig.json': { compilerOptions: {} } }, 'quality/typescript-strict').status).toBe(
      'warn',
    );
    expect(checkFiles({ 'tsconfig.json': '{}' }, 'quality/typescript-strict').status).toBe('warn');
    expect(checkFiles({ 'tsconfig.json': '{ not json' }, 'quality/typescript-strict').status).toBe('warn');
  });

  it('detects lint/format configuration and scripts', () => {
    expect(checkFiles({}, 'quality/lint').status).toBe('skip');
    expect(checkFiles({ '.prettierrc': '{}' }, 'quality/lint').status).toBe('pass');
    expect(checkFiles({ 'biome.json': '{}' }, 'quality/lint').status).toBe('pass');
    expect(checkFiles({ 'eslint.config.js': 'export default [];' }, 'quality/lint').status).toBe('pass');
    expect(checkFiles({ 'pyproject.toml': '[tool.ruff]\nline-length = 100\n' }, 'quality/lint').status).toBe(
      'pass',
    );
    expect(checkFiles({ 'package.json': { scripts: { lint: 'eslint .' } } }, 'quality/lint').status).toBe(
      'pass',
    );
    expect(checkFiles({ 'package.json': { scripts: { build: 'tsc' } } }, 'quality/lint').status).toBe('warn');
  });

  it('checks .editorconfig', () => {
    expect(checkFiles({ '.editorconfig': 'root = true\n' }, 'quality/editorconfig').status).toBe('pass');
    expect(checkFiles({}, 'quality/editorconfig').status).toBe('warn');
  });
});
