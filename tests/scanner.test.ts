import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createContext, stripJsonComments } from '../src/scanner.js';
import { GOOD_REPO, MIT_LICENSE, cleanupRepos, makeRepo } from './helpers.js';

afterEach(cleanupRepos);

describe('stripJsonComments', () => {
  it('removes line and block comments', () => {
    const input = `{
      // a line comment
      "a": 1, /* block */
      "b": "string with // not a comment and /* neither */",
    }`;
    expect(JSON.parse(stripJsonComments(input))).toEqual({
      a: 1,
      b: 'string with // not a comment and /* neither */',
    });
  });

  it('removes trailing commas without touching strings', () => {
    const input = '{"a": [1, 2, 3,], "b": "x,]",}';
    expect(JSON.parse(stripJsonComments(input))).toEqual({ a: [1, 2, 3], b: 'x,]' });
  });

  it('handles escaped quotes inside strings', () => {
    const input = '{"a": "he said \\"// hi\\"", // comment\n "b": true,}';
    expect(JSON.parse(stripJsonComments(input))).toEqual({ a: 'he said "// hi"', b: true });
  });
});

describe('createContext', () => {
  it('detects README, LICENSE, package.json, and SPDX id', () => {
    const root = makeRepo(GOOD_REPO);
    const ctx = createContext(root);
    expect(ctx.readmePath).toBe('README.md');
    expect(ctx.readme).toContain('fixture-lib');
    expect(ctx.licensePath).toBe('LICENSE');
    expect(ctx.licenseSpdx).toBe('MIT');
    expect(ctx.packageJson?.name).toBe('fixture-lib');
    expect(ctx.hasPackageJson).toBe(true);
    expect(ctx.isPrivatePackage).toBe(false);
  });

  it('finds README and license files case-insensitively', () => {
    const ctx = createContext(
      makeRepo({
        'readme.markdown': '# Hello\n\nWorld\n',
        licence: MIT_LICENSE,
      }),
    );
    expect(ctx.readmePath).toBe('readme.markdown');
    expect(ctx.licensePath).toBe('licence');
    expect(ctx.licenseSpdx).toBe('MIT');
  });

  it('ignores node_modules, dist, and .git contents', () => {
    const ctx = createContext(
      makeRepo({
        'src/index.ts': 'export {};\n',
        'node_modules/pkg/index.js': 'x',
        'node_modules/pkg/package.json': '{}',
        'dist/index.js': 'x',
        '.git/config': '[core]\n',
      }),
    );
    expect(ctx.files).toEqual(['src/index.ts']);
    expect(ctx.exists('node_modules')).toBe(false);
    expect(ctx.exists('src')).toBe(true);
  });

  it('handles JSONC tsconfig files through readJson', () => {
    const ctx = createContext(
      makeRepo({
        'tsconfig.json': '{\n  // comment\n  "compilerOptions": { "strict": true, },\n}\n',
      }),
    );
    expect(
      ctx.readJson<{ compilerOptions: { strict: boolean } }>('tsconfig.json')?.compilerOptions.strict,
    ).toBe(true);
  });

  it('returns undefined for invalid package.json and marks hasPackageJson', () => {
    const ctx = createContext(makeRepo({ 'package.json': '{ not json' }));
    expect(ctx.hasPackageJson).toBe(true);
    expect(ctx.packageJson).toBeUndefined();
    expect(ctx.packageJsonRaw).toBe('{ not json');
  });

  it('handles a UTF-8 BOM in package.json', () => {
    const ctx = createContext(makeRepo({ 'package.json': '\uFEFF{"name":"x"}' }));
    expect(ctx.packageJson?.name).toBe('x');
  });

  it('reads text files below a prefix and skips binaries', () => {
    const root = makeRepo({
      '.github/workflows/a.yml': 'name: A\n',
      '.github/workflows/b.png': Buffer.from([0, 1, 2, 3]).toString('binary'),
      'other/x.txt': 'nope',
    });
    // Write a real binary file (NUL byte) to ensure it is skipped.
    fs.writeFileSync(path.join(root, '.github/workflows/c.txt'), Buffer.from([0x41, 0x00, 0x42]));
    const ctx = createContext(root);
    const files = ctx.readTextFiles('.github/');
    expect(files.map((f) => f.path)).toEqual(['.github/workflows/a.yml']);
  });

  it('respects the maxFiles limit', () => {
    const files: Record<string, string> = {};
    for (let i = 0; i < 20; i += 1) files[`file-${i}.txt`] = 'x';
    const ctx = createContext(makeRepo(files), { maxFiles: 5 });
    expect(ctx.files.length).toBeLessThanOrEqual(5);
  });

  it('exposes read/find helpers and caches missing files', () => {
    const ctx = createContext(makeRepo({ 'docs/a.md': 'hello' }));
    expect(ctx.read('docs/a.md')).toBe('hello');
    expect(ctx.read('docs/missing.md')).toBeUndefined();
    expect(ctx.read('docs')).toBeUndefined();
    expect(ctx.find(/\.md$/)).toEqual(['docs/a.md']);
  });
});
