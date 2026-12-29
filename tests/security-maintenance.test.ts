import { execFileSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { createContext } from '../src/scanner.js';
import { checkFiles, cleanupRepos, GOOD_WORKFLOW, makeRepo, runCheck } from './helpers.js';

afterEach(cleanupRepos);

describe('security checks', () => {
  it('fails when SECURITY.md is missing and passes when present', () => {
    expect(checkFiles({}, 'security/policy').status).toBe('fail');
    expect(checkFiles({ 'SECURITY.md': '# Security\n' }, 'security/policy').status).toBe('pass');
    expect(checkFiles({ '.github/SECURITY.md': '# Security\n' }, 'security/policy').status).toBe('pass');
  });

  it('fails when environment files are present', () => {
    expect(checkFiles({ '.env': 'SECRET=1\n' }, 'security/no-committed-env').status).toBe('fail');
    expect(checkFiles({ 'config/.env.production': 'SECRET=1\n' }, 'security/no-committed-env').status).toBe(
      'fail',
    );
    expect(checkFiles({ '.env.local': 'SECRET=1\n' }, 'security/no-committed-env').status).toBe('fail');
  });

  it('allows example and template env files', () => {
    const files = {
      '.env.example': 'SECRET=\n',
      '.env.sample': 'SECRET=\n',
      '.env.template': 'SECRET=\n',
      'config/.env.example': 'SECRET=\n',
    };
    expect(checkFiles(files, 'security/no-committed-env').status).toBe('pass');
  });

  it('only fails on tracked env files in a git repository', () => {
    const root = makeRepo({ '.env': 'SECRET=1\n', '.gitignore': '.env\n', 'README.md': '# X\n' });
    try {
      execFileSync('git', ['init', '-q'], { cwd: root, stdio: 'ignore' });
    } catch {
      return; // git unavailable; covered by non-git tests above
    }
    const untracked = createContext(root);
    expect(runCheck(untracked, 'security/no-committed-env').status).toBe('pass');

    execFileSync('git', ['add', '-f', '.env'], { cwd: root, stdio: 'ignore' });
    const tracked = createContext(root);
    expect(runCheck(tracked, 'security/no-committed-env').status).toBe('fail');
  });

  it('checks .gitignore for env coverage', () => {
    expect(checkFiles({}, 'security/gitignore-env').status).toBe('skip');
    expect(checkFiles({ '.gitignore': 'node_modules/\n' }, 'security/gitignore-env').status).toBe('warn');
    expect(checkFiles({ '.gitignore': 'node_modules/\n.env\n' }, 'security/gitignore-env').status).toBe(
      'pass',
    );
    expect(checkFiles({ '.gitignore': '.env*\n' }, 'security/gitignore-env').status).toBe('pass');
    expect(checkFiles({ '.gitignore': '**/.env\n' }, 'security/gitignore-env').status).toBe('pass');
    expect(checkFiles({ '.gitignore': '!.env\n' }, 'security/gitignore-env').status).toBe('warn');
  });

  it('recognizes dependabot and renovate configs', () => {
    expect(checkFiles({}, 'security/dependabot').status).toBe('warn');
    expect(checkFiles({ '.github/dependabot.yml': 'version: 2\n' }, 'security/dependabot').status).toBe(
      'pass',
    );
    expect(checkFiles({ 'renovate.json': '{}\n' }, 'security/dependabot').status).toBe('pass');
  });

  it('checks top-level workflow permissions', () => {
    expect(checkFiles({}, 'security/workflow-permissions').status).toBe('skip');
    expect(
      checkFiles({ '.github/workflows/ci.yml': GOOD_WORKFLOW }, 'security/workflow-permissions').status,
    ).toBe('pass');
    const noPermissions =
      'name: CI\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: npm test\n';
    const result = checkFiles(
      {
        '.github/workflows/ci.yml': noPermissions,
        '.github/workflows/lint.yml': GOOD_WORKFLOW,
      },
      'security/workflow-permissions',
    );
    expect(result.status).toBe('warn');
    expect(result.message).toContain('1 of 2');
  });

  it('ignores indented permissions that are not top-level', () => {
    const workflow =
      'name: CI\non: push\njobs:\n  test:\n    permissions:\n      contents: read\n    steps:\n      - run: npm test\n';
    expect(checkFiles({ '.github/workflows/ci.yml': workflow }, 'security/workflow-permissions').status).toBe(
      'warn',
    );
  });
});

describe('maintenance checks', () => {
  it('recognizes changelog variants', () => {
    expect(checkFiles({}, 'maintenance/changelog').status).toBe('warn');
    expect(checkFiles({ 'CHANGELOG.md': '# Changelog\n' }, 'maintenance/changelog').status).toBe('pass');
    expect(checkFiles({ 'HISTORY.md': '# History\n' }, 'maintenance/changelog').status).toBe('pass');
  });

  it('detects release automation via config, script, or workflow', () => {
    expect(checkFiles({}, 'maintenance/release-automation').status).toBe('warn');
    expect(
      checkFiles(
        { 'package.json': { scripts: { release: 'changeset publish' } } },
        'maintenance/release-automation',
      ).status,
    ).toBe('pass');
    expect(checkFiles({ '.changeset/config.json': '{}' }, 'maintenance/release-automation').status).toBe(
      'pass',
    );
    expect(
      checkFiles(
        { '.github/workflows/release.yml': 'on: push\njobs:\n  x:\n    steps:\n      - run: npm publish\n' },
        'maintenance/release-automation',
      ).status,
    ).toBe('pass');
  });
});
