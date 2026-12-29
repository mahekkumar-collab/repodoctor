import { describe, expect, it } from 'vitest';
import { checkFiles, GOOD_README, MIT_LICENSE } from './helpers.js';

const LONG_INTRO =
  'A tiny fixture library used to exercise repository health checks end to end. It formats numbers and parses dates.';

describe('documentation checks', () => {
  it('fails docs/readme when no README exists', () => {
    expect(checkFiles({}, 'docs/readme').status).toBe('fail');
  });

  it('passes every README check for a complete README', () => {
    const files = { 'README.md': GOOD_README };
    for (const id of [
      'docs/readme',
      'docs/readme-title',
      'docs/readme-description',
      'docs/readme-usage',
      'docs/readme-code-example',
      'docs/readme-license',
    ]) {
      expect(checkFiles(files, id).status, id).toBe('pass');
    }
  });

  it('skips README content checks when the README is missing', () => {
    for (const id of [
      'docs/readme-title',
      'docs/readme-description',
      'docs/readme-usage',
      'docs/readme-code-example',
      'docs/readme-license',
    ]) {
      expect(checkFiles({}, id).status, id).toBe('skip');
    }
  });

  it('requires a top-level heading', () => {
    const result = checkFiles(
      { 'README.md': `${LONG_INTRO}\n\n## Install\n\nnpm install x\n` },
      'docs/readme-title',
    );
    expect(result.status).toBe('fail');
  });

  it('fails placeholder introductions and warns on short ones', () => {
    expect(checkFiles({ 'README.md': '# X\n\nTODO\n' }, 'docs/readme-description').status).toBe('fail');
    expect(checkFiles({ 'README.md': '# X\n\nMy project\n' }, 'docs/readme-description').status).toBe('fail');
    expect(checkFiles({ 'README.md': '# X\n\nShort intro.\n' }, 'docs/readme-description').status).toBe(
      'warn',
    );
    expect(checkFiles({ 'README.md': `# X\n\n${LONG_INTRO}\n` }, 'docs/readme-description').status).toBe(
      'pass',
    );
  });

  it('ignores badges and images when measuring the introduction', () => {
    const readme = `# X\n\n[![Build](https://img.shields.io/badge/build-passing-green)](https://example.com)\n\n![logo](./logo.png)\n`;
    expect(checkFiles({ 'README.md': readme }, 'docs/readme-description').status).toBe('fail');
  });

  it('requires installation or usage guidance', () => {
    expect(checkFiles({ 'README.md': `# X\n\n${LONG_INTRO}\n` }, 'docs/readme-usage').status).toBe('fail');
    expect(
      checkFiles(
        { 'README.md': `# X\n\n${LONG_INTRO}\n\n## Getting started\n\nClone it.\n` },
        'docs/readme-usage',
      ).status,
    ).toBe('pass');
    expect(
      checkFiles(
        { 'README.md': `# X\n\n${LONG_INTRO}\n\nRun \`npm install x\` to begin.\n` },
        'docs/readme-usage',
      ).status,
    ).toBe('pass');
  });

  it('warns when there is no code example', () => {
    expect(checkFiles({ 'README.md': `# X\n\n${LONG_INTRO}\n` }, 'docs/readme-code-example').status).toBe(
      'warn',
    );
    expect(
      checkFiles(
        { 'README.md': `# X\n\n${LONG_INTRO}\n\n\`\`\`js\nx()\n\`\`\`\n` },
        'docs/readme-code-example',
      ).status,
    ).toBe('pass');
  });

  it('warns when the license is never mentioned', () => {
    expect(checkFiles({ 'README.md': `# X\n\n${LONG_INTRO}\n` }, 'docs/readme-license').status).toBe('warn');
    expect(
      checkFiles(
        { 'README.md': `# X\n\n${LONG_INTRO}\n\nReleased under the MIT license.\n` },
        'docs/readme-license',
      ).status,
    ).toBe('pass');
  });
});

describe('legal checks', () => {
  it('fails when no LICENSE file exists', () => {
    expect(checkFiles({}, 'legal/license').status).toBe('fail');
    expect(checkFiles({}, 'legal/license-recognized').status).toBe('skip');
  });

  it('recognizes a standard MIT license', () => {
    expect(checkFiles({ LICENSE: MIT_LICENSE }, 'legal/license').status).toBe('pass');
    expect(checkFiles({ LICENSE: MIT_LICENSE }, 'legal/license-recognized').status).toBe('pass');
  });

  it('warns on an empty or unrecognized license file', () => {
    expect(checkFiles({ LICENSE: '   \n' }, 'legal/license-recognized').status).toBe('fail');
    expect(
      checkFiles({ LICENSE: 'All rights reserved, do not copy.' }, 'legal/license-recognized').status,
    ).toBe('warn');
  });

  it('accepts license files named LICENSE.md or COPYING', () => {
    expect(checkFiles({ 'LICENSE.md': MIT_LICENSE }, 'legal/license').status).toBe('pass');
    expect(checkFiles({ COPYING: MIT_LICENSE }, 'legal/license-recognized').status).toBe('pass');
  });

  it('skips package.json license check when there is no package.json', () => {
    expect(checkFiles({}, 'legal/package-license').status).toBe('skip');
  });

  it('fails a public package without a license field', () => {
    const result = checkFiles({ 'package.json': { name: 'x', version: '1.0.0' } }, 'legal/package-license');
    expect(result.status).toBe('fail');
  });

  it('only warns for a private package without a license field', () => {
    const result = checkFiles(
      { 'package.json': { name: 'x', version: '1.0.0', private: true } },
      'legal/package-license',
    );
    expect(result.status).toBe('warn');
  });

  it('warns on unknown or mismatched licenses', () => {
    expect(
      checkFiles({ 'package.json': { license: 'Totally Made Up' } }, 'legal/package-license').status,
    ).toBe('warn');
    expect(
      checkFiles({ 'package.json': { license: 'Apache-2.0' }, LICENSE: MIT_LICENSE }, 'legal/package-license')
        .status,
    ).toBe('warn');
  });

  it('accepts matching package.json and license file', () => {
    expect(
      checkFiles({ 'package.json': { license: 'MIT' }, LICENSE: MIT_LICENSE }, 'legal/package-license')
        .status,
    ).toBe('pass');
  });

  it('treats GPL-3.0 and GPL-3.0-only as matching', () => {
    const gpl = 'GNU GENERAL PUBLIC LICENSE\nVersion 3, 29 June 2007\n';
    expect(
      checkFiles({ 'package.json': { license: 'GPL-3.0-only' }, LICENSE: gpl }, 'legal/package-license')
        .status,
    ).toBe('pass');
  });
});

describe('community checks', () => {
  it('warns when all community files are missing', () => {
    for (const id of [
      'community/contributing',
      'community/code-of-conduct',
      'community/issue-templates',
      'community/pr-template',
    ]) {
      expect(checkFiles({}, id).status, id).toBe('warn');
    }
  });

  it('passes with root community files', () => {
    const files = {
      'CONTRIBUTING.md': '# Contributing\n',
      'CODE_OF_CONDUCT.md': '# Code of Conduct\n',
      '.github/ISSUE_TEMPLATE/bug.yml': 'name: Bug\n',
      '.github/pull_request_template.md': '## Summary\n',
    };
    for (const id of [
      'community/contributing',
      'community/code-of-conduct',
      'community/issue-templates',
      'community/pr-template',
    ]) {
      expect(checkFiles(files, id).status, id).toBe('pass');
    }
  });

  it('accepts GitHub and docs variants', () => {
    const files = {
      '.github/CONTRIBUTING.md': '# Contributing\n',
      'docs/CODE_OF_CONDUCT.md': '# Code of Conduct\n',
      '.github/ISSUE_TEMPLATE.md': 'template\n',
      'docs/pull_request_template.md': '## Summary\n',
    };
    for (const id of [
      'community/contributing',
      'community/code-of-conduct',
      'community/issue-templates',
      'community/pr-template',
    ]) {
      expect(checkFiles(files, id).status, id).toBe('pass');
    }
  });
});
