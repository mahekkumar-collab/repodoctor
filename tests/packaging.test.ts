import { describe, expect, it } from 'vitest';
import { checkFiles, GOOD_PACKAGE } from './helpers.js';

describe('packaging checks', () => {
  it('skips all package checks when there is no package.json', () => {
    for (const id of [
      'packaging/valid-json',
      'packaging/identity',
      'packaging/description',
      'packaging/repository',
      'packaging/keywords',
      'packaging/entry-point',
      'packaging/types',
      'packaging/files',
      'packaging/engines',
    ]) {
      expect(checkFiles({}, id).status, id).toBe('skip');
    }
  });

  it('passes every packaging check for a complete package', () => {
    const files = { 'package.json': GOOD_PACKAGE };
    for (const id of [
      'packaging/valid-json',
      'packaging/identity',
      'packaging/description',
      'packaging/repository',
      'packaging/keywords',
      'packaging/entry-point',
      'packaging/types',
      'packaging/files',
      'packaging/engines',
    ]) {
      expect(checkFiles(files, id).status, id).toBe('pass');
    }
  });

  it('fails on invalid JSON and skips dependent checks', () => {
    const files = { 'package.json': '{ "name": "x", }' };
    expect(checkFiles(files, 'packaging/valid-json').status).toBe('fail');
    expect(checkFiles(files, 'packaging/identity').status).toBe('skip');
  });

  it('validates name and version', () => {
    expect(checkFiles({ 'package.json': { name: 'x' } }, 'packaging/identity').status).toBe('fail');
    expect(checkFiles({ 'package.json': { version: '1.0.0' } }, 'packaging/identity').status).toBe('fail');
    expect(checkFiles({ 'package.json': { name: 'x', version: '1.0.0' } }, 'packaging/identity').status).toBe(
      'pass',
    );
  });

  it('validates descriptions', () => {
    expect(checkFiles({ 'package.json': {} }, 'packaging/description').status).toBe('fail');
    expect(
      checkFiles({ 'package.json': { description: 'My package' } }, 'packaging/description').status,
    ).toBe('fail');
    expect(checkFiles({ 'package.json': { description: 'Too short' } }, 'packaging/description').status).toBe(
      'warn',
    );
    expect(
      checkFiles(
        { 'package.json': { description: 'A useful little library that formats numbers.' } },
        'packaging/description',
      ).status,
    ).toBe('pass');
  });

  it('accepts repository as string or object', () => {
    expect(checkFiles({ 'package.json': { repository: 'github:me/x' } }, 'packaging/repository').status).toBe(
      'pass',
    );
    expect(
      checkFiles(
        { 'package.json': { repository: { type: 'git', url: 'https://github.com/me/x' } } },
        'packaging/repository',
      ).status,
    ).toBe('pass');
    expect(checkFiles({ 'package.json': {} }, 'packaging/repository').status).toBe('warn');
  });

  it('validates keywords', () => {
    expect(checkFiles({ 'package.json': { keywords: [] } }, 'packaging/keywords').status).toBe('warn');
    expect(checkFiles({ 'package.json': { keywords: ['a', 'b'] } }, 'packaging/keywords').status).toBe(
      'pass',
    );
  });

  it('requires an entry point for public packages', () => {
    expect(checkFiles({ 'package.json': { name: 'x' } }, 'packaging/entry-point').status).toBe('fail');
    expect(checkFiles({ 'package.json': { main: './index.js' } }, 'packaging/entry-point').status).toBe(
      'pass',
    );
    expect(checkFiles({ 'package.json': { exports: './index.js' } }, 'packaging/entry-point').status).toBe(
      'pass',
    );
    expect(checkFiles({ 'package.json': { bin: { x: './cli.js' } } }, 'packaging/entry-point').status).toBe(
      'pass',
    );
  });

  it('skips release-oriented checks for private packages', () => {
    const files = { 'package.json': { name: 'app', version: '0.1.0', private: true } };
    for (const id of ['packaging/entry-point', 'packaging/files', 'packaging/engines', 'packaging/types']) {
      expect(checkFiles(files, id).status, id).toBe('skip');
    }
  });

  it('warns when a TypeScript package does not advertise types', () => {
    const files = {
      'package.json': { main: './dist/index.js', devDependencies: { typescript: '^5' } },
      'src/index.ts': 'export const x = 1;',
    };
    expect(checkFiles(files, 'packaging/types').status).toBe('warn');
  });

  it('accepts types through exports conditions', () => {
    const files = {
      'package.json': { exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } } },
      'tsconfig.json': { compilerOptions: { strict: true } },
    };
    expect(checkFiles(files, 'packaging/types').status).toBe('pass');
  });

  it('skips the types check for non-TypeScript packages', () => {
    expect(checkFiles({ 'package.json': { main: './index.js' } }, 'packaging/types').status).toBe('skip');
  });

  it('warns when files allowlist is missing', () => {
    expect(checkFiles({ 'package.json': {} }, 'packaging/files').status).toBe('warn');
    expect(checkFiles({ 'package.json': { files: ['dist'] } }, 'packaging/files').status).toBe('pass');
  });

  it('accepts engines.node or a pinned node version file', () => {
    expect(checkFiles({ 'package.json': {} }, 'packaging/engines').status).toBe('warn');
    expect(checkFiles({ 'package.json': { engines: { node: '>=20' } } }, 'packaging/engines').status).toBe(
      'pass',
    );
    expect(checkFiles({ 'package.json': {}, '.nvmrc': '22' }, 'packaging/engines').status).toBe('pass');
  });
});
