import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, CHECKS } from '../src/checks/index.js';
import { VERSION } from '../src/version.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as Record<string, unknown>;

describe('package metadata', () => {
  it('keeps src/version.ts in sync with package.json', () => {
    expect(pkg.version).toBe(VERSION);
  });

  it('has no runtime dependencies', () => {
    expect(pkg.dependencies).toBeUndefined();
    expect(pkg.peerDependencies).toBeUndefined();
  });

  it('publishes the expected entry points and files', () => {
    expect(pkg.name).toBe('repodoctor');
    expect(pkg.license).toBe('MIT');
    expect(pkg.bin).toEqual({ repodoctor: 'dist/cli.js' });
    expect(pkg.types).toBe('./dist/index.d.ts');
    expect(pkg.files).toEqual(
      expect.arrayContaining(['dist', 'action.yml', 'README.md', 'LICENSE', 'CHANGELOG.md']),
    );
    expect(pkg.engines).toEqual({ node: '>=20' });
  });

  it('keeps the check count in the README in sync with the registry', () => {
    const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
    expect(readme).toContain(`${CHECKS.length} zero-config checks`);
    expect(readme).toContain(`all ${CHECKS.length} checks`);
    for (const category of CATEGORIES) {
      expect(readme).toMatch(new RegExp(`\\|\\s*${category.title}\\s*\\|`));
    }
  });

  it('documents every check in docs/checks.md', () => {
    const docs = fs.readFileSync(path.join(root, 'docs', 'checks.md'), 'utf8');
    for (const check of CHECKS) {
      expect(docs, check.id).toContain(`\`${check.id}\``);
    }
  });
});
