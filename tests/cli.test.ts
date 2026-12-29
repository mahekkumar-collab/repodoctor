import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CHECKS } from '../src/checks/index.js';
import { runCli } from '../src/cli.js';
import { VERSION } from '../src/version.js';
import { GOOD_REPO, cleanupRepos, makeRepo } from './helpers.js';

afterEach(cleanupRepos);

interface RunOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  isTTY?: boolean;
}

function run(argv: string[], options: RunOptions = {}) {
  let stdout = '';
  let stderr = '';
  const code = runCli(argv, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
    cwd: options.cwd,
    env: options.env ?? {},
    isTTY: options.isTTY ?? false,
  });
  return { code, stdout, stderr };
}

describe('runCli — informational commands', () => {
  it('prints the version', () => {
    const result = run(['--version']);
    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe(`repodoctor ${VERSION}`);
  });

  it('prints help with usage, options, and exit codes', () => {
    const result = run(['--help']);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Usage');
    expect(result.stdout).toContain('--min-score');
    expect(result.stdout).toContain('Exit codes');
    expect(result.stdout).toContain('.repodoctorrc.json');
  });

  it('lists every check', () => {
    const result = run(['--list-checks']);
    expect(result.code).toBe(0);
    for (const check of CHECKS) {
      expect(result.stdout).toContain(check.id);
    }
    expect(result.stdout).toContain('37 checks across 7 categories');
  });
});

describe('runCli — auditing', () => {
  it('defaults to the current directory and exits 0 for a healthy repo', () => {
    const root = makeRepo(GOOD_REPO);
    const result = run(['--no-color'], { cwd: root });
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Score 100/100');
    expect(result.stdout).toContain('Grade A+');
    expect(result.stdout).toContain('meets minimum 70');
    expect(result.stderr).toBe('');
  });

  it('accepts a path argument', () => {
    const root = makeRepo(GOOD_REPO);
    const result = run([root, '--no-color'], { cwd: makeRepo({}) });
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(root);
  });

  it('outputs valid JSON with minScore and meetsMinScore', () => {
    const root = makeRepo(GOOD_REPO);
    const result = run([root, '--json']);
    expect(result.code).toBe(0);
    const json = JSON.parse(result.stdout);
    expect(json.tool).toBe('repodoctor');
    expect(json.version).toBe(VERSION);
    expect(json.score).toBe(100);
    expect(json.grade).toBe('A+');
    expect(json.minScore).toBe(70);
    expect(json.meetsMinScore).toBe(true);
    expect(json.checks).toHaveLength(CHECKS.length);
    expect(json.categories).toHaveLength(7);
  });

  it('outputs a Markdown report', () => {
    const root = makeRepo(GOOD_REPO);
    const result = run([root, '--markdown']);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('# repodoctor report');
    expect(result.stdout).toContain('## All checks');
  });

  it('exits 1 when below the minimum score and reports it', () => {
    const root = makeRepo({});
    const result = run([root, '--no-color'], {});
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('below minimum 70');

    const json = JSON.parse(run([root, '--json']).stdout);
    expect(json.meetsMinScore).toBe(false);
  });

  it('allows overriding or disabling the minimum score', () => {
    const root = makeRepo({});
    expect(run([root, '--min-score', '0', '--json']).code).toBe(0);
    expect(run([root, '--min-score=0', '--json']).code).toBe(0);
    expect(JSON.parse(run([root, '--min-score', '0', '--json']).stdout).minScore).toBe(0);
    expect(run([root, '--min-score', '100', '--json']).code).toBe(1);

    const good = makeRepo(GOOD_REPO);
    expect(run([good, '--min-score', '100', '--json']).code).toBe(0);
  });

  it('honors minScore from .repodoctorrc.json', () => {
    const root = makeRepo({
      ...GOOD_REPO,
      '.repodoctorrc.json': { minScore: 10, ignore: ['maintenance/changelog'] },
    });
    const result = run([root, '--json']);
    const json = JSON.parse(result.stdout);
    expect(result.code).toBe(0);
    expect(json.minScore).toBe(10);
    expect(json.checks.find((c: { id: string }) => c.id === 'maintenance/changelog')).toBeUndefined();
    // The CLI flag wins over the config file.
    expect(JSON.parse(run([root, '--json', '--min-score', '5']).stdout).minScore).toBe(5);
  });

  it('loads an explicit config file and errors when it is missing', () => {
    const root = makeRepo({});
    const configDir = makeRepo({ 'strict.json': { minScore: 0, ignore: ['legal/license'] } });
    const configPath = path.join(configDir, 'strict.json');
    const result = run([root, '--json', '--config', configPath]);
    expect(result.code).toBe(0);
    const json = JSON.parse(result.stdout);
    expect(json.minScore).toBe(0);
    expect(json.checks.find((c: { id: string }) => c.id === 'legal/license')).toBeUndefined();

    const missing = run([root, '--config', path.join(configDir, 'nope.json')]);
    expect(missing.code).toBe(2);
    expect(missing.stderr).toContain('config file not found');
  });

  it('prints config warnings to stderr but still audits', () => {
    const root = makeRepo({ ...GOOD_REPO, '.repodoctorrc.json': '{ invalid' });
    const result = run([root, '--json']);
    expect(result.code).toBe(0);
    expect(result.stderr).toContain('warning:');
    expect(JSON.parse(result.stdout).score).toBe(100);
  });

  it('writes reports to a file with --output and never includes ANSI codes', () => {
    const root = makeRepo(GOOD_REPO);
    const result = run([root, '--markdown', '--output', 'reports/health.md', '--color'], { cwd: root });
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('wrote markdown report to');
    expect(result.stdout).toContain('score 100/100');
    const written = fs.readFileSync(path.join(root, 'reports/health.md'), 'utf8');
    expect(written).toContain('# repodoctor report');
    expect(written).not.toContain('\u001b[');

    const jsonOut = run(['-o', 'out.json', '--json'], { cwd: root });
    expect(jsonOut.code).toBe(0);
    const parsed = JSON.parse(fs.readFileSync(path.join(root, 'out.json'), 'utf8'));
    expect(parsed.score).toBe(100);
  });

  it('reports below-minimum status when writing to a file', () => {
    const root = makeRepo({});
    const result = run([root, '--output', 'r.txt', '--json'], { cwd: root });
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('below minimum score 70');
    expect(JSON.parse(fs.readFileSync(path.join(root, 'r.txt'), 'utf8')).meetsMinScore).toBe(false);
  });

  it('quiet mode only shows problems', () => {
    const good = makeRepo(GOOD_REPO);
    const goodResult = run([good, '--quiet', '--no-color']);
    expect(goodResult.code).toBe(0);
    expect(goodResult.stdout).toContain('Score 100/100');
    expect(goodResult.stdout).not.toContain('✔');

    const bad = run([makeRepo({}), '--quiet', '--no-color']);
    expect(bad.code).toBe(1);
    expect(bad.stdout).toContain('✖');
    expect(bad.stdout).not.toContain('–');
  });

  it('colors output only when appropriate', () => {
    const root = makeRepo(GOOD_REPO);
    expect(run([root, '--color'], { env: {} }).stdout).toContain('\u001b[');
    expect(run([root, '--no-color'], { isTTY: true, env: {} }).stdout).not.toContain('\u001b[');
    expect(run([root], { isTTY: false, env: {} }).stdout).not.toContain('\u001b[');
    expect(run([root], { isTTY: true, env: { NO_COLOR: '1' } }).stdout).not.toContain('\u001b[');
    expect(run([root], { isTTY: true, env: {} }).stdout).toContain('\u001b[');
    expect(run([root], { isTTY: false, env: { FORCE_COLOR: '1' } }).stdout).toContain('\u001b[');
  });
});

describe('runCli — usage errors', () => {
  it('rejects unknown options', () => {
    const result = run(['--bogus']);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('Unknown option: --bogus');
    expect(result.stderr).toContain('--help');
  });

  it('rejects missing or invalid option values', () => {
    expect(run(['--min-score']).code).toBe(2);
    expect(run(['--min-score', 'abc']).code).toBe(2);
    expect(run(['--min-score', '101']).code).toBe(2);
    expect(run(['--min-score', '-1']).code).toBe(2);
    expect(run(['--output']).code).toBe(2);
    expect(run(['--config']).code).toBe(2);
    expect(run(['--min-score', 'abc']).stderr).toContain('between 0 and 100');
  });

  it('rejects too many positional arguments', () => {
    const result = run(['one', 'two']);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('Expected one path');
  });

  it('rejects missing paths and non-directories', () => {
    const fileRoot = makeRepo({ 'file.txt': 'hello' });
    const missing = run(['/definitely/not/a/real/directory']);
    expect(missing.code).toBe(2);
    expect(missing.stderr).toContain('path not found');

    const file = run([path.join(fileRoot, 'file.txt')]);
    expect(file.code).toBe(2);
    expect(file.stderr).toContain('not a directory');
  });

  it('treats -- as the end of options', () => {
    const root = makeRepo(GOOD_REPO);
    const result = run(['--json', '--', root]);
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout).score).toBe(100);
  });
});
