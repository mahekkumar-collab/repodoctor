import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { auditContext } from '../src/audit.js';
import { CHECKS, CHECK_MAP } from '../src/checks/index.js';
import { createContext } from '../src/scanner.js';
import type { AuditReport, CheckOutcome, RepoContext } from '../src/types.js';

const created: string[] = [];

/** Create a throwaway repository from a { relativePath: contents } map. */
export function makeRepo(files: Record<string, string | object> = {}): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'repodoctor-test-'));
  created.push(root);
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  }
  return root;
}

export function cleanupRepos(): void {
  for (const dir of created.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export function contextFor(files: Record<string, string | object>): RepoContext {
  return createContext(makeRepo(files));
}

export function auditFiles(
  files: Record<string, string | object>,
  options: Parameters<typeof auditContext>[1] = {},
): AuditReport {
  return auditContext(contextFor(files), options);
}

export function runCheck(ctx: RepoContext, id: string): CheckOutcome {
  const check = CHECK_MAP.get(id);
  if (!check) throw new Error(`Unknown check: ${id}`);
  return check.run(ctx);
}

export function checkFiles(files: Record<string, string | object>, id: string): CheckOutcome {
  return runCheck(contextFor(files), id);
}

export function resultOf(report: AuditReport, id: string) {
  const result = report.checks.find((c) => c.id === id);
  if (!result) throw new Error(`No result for ${id}`);
  return result;
}

export const MIT_LICENSE = `MIT License

Copyright (c) 2026 Test Author

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

export const GOOD_README = `# fixture-lib

A tiny fixture library used to exercise repodoctor's checks end to end. It formats numbers, parses dates, and never does anything surprising.

## Installation

\`\`\`bash
npm install fixture-lib
\`\`\`

## Usage

\`\`\`ts
import { format } from 'fixture-lib';
console.log(format(42));
\`\`\`

## Contributing

See CONTRIBUTING.md for local setup and test instructions.

## License

MIT © Test Author. See [LICENSE](./LICENSE).
`;

export const GOOD_PACKAGE = {
  name: 'fixture-lib',
  version: '1.2.3',
  description: 'A tiny fixture library for exercising repository health checks end to end.',
  license: 'MIT',
  type: 'module',
  exports: {
    '.': {
      types: './dist/index.d.ts',
      import: './dist/index.js',
    },
  },
  main: './dist/index.js',
  types: './dist/index.d.ts',
  files: ['dist'],
  engines: { node: '>=20' },
  repository: { type: 'git', url: 'git+https://github.com/example/fixture-lib.git' },
  keywords: ['fixture', 'format', 'example'],
  scripts: {
    test: 'vitest run',
    lint: 'tsc --noEmit',
    build: 'tsup',
  },
  devDependencies: { typescript: '^5.7.0', vitest: '^2.1.0' },
};

export const GOOD_WORKFLOW = `name: CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npm test
`;

export const GOOD_RELEASE_WORKFLOW = `name: Release

on:
  push:
    tags: ['v*']

permissions:
  contents: read
  id-token: write

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm test
      - run: npm publish --provenance --access public
`;

export const GOOD_REPO: Record<string, string | object> = {
  'README.md': GOOD_README,
  LICENSE: MIT_LICENSE,
  'package.json': GOOD_PACKAGE,
  'package-lock.json': '{"lockfileVersion":3}\n',
  'tsconfig.json': { compilerOptions: { strict: true, target: 'ES2022' } },
  '.gitignore': 'node_modules/\ndist/\ncoverage/\n.env\n.env.*\n!.env.example\n',
  '.editorconfig': 'root = true\n[*]\nindent_style = space\nindent_size = 2\n',
  '.prettierrc': '{ "singleQuote": true }\n',
  'src/index.ts': 'export const format = (n: number): string => n.toLocaleString("en-US");\n',
  'tests/index.test.ts': 'import { expect, test } from "vitest";\ntest("works", () => expect(1).toBe(1));\n',
  '.github/workflows/ci.yml': GOOD_WORKFLOW,
  '.github/workflows/release.yml': GOOD_RELEASE_WORKFLOW,
  '.github/dependabot.yml': 'version: 2\nupdates: []\n',
  '.github/ISSUE_TEMPLATE/bug_report.yml': 'name: Bug report\ndescription: Report a bug\n',
  '.github/pull_request_template.md': '## Summary\n\n## Checklist\n- [ ] Tests pass\n',
  'CONTRIBUTING.md': '# Contributing\n\nRun `npm install` then `npm test`.\n',
  'CODE_OF_CONDUCT.md': '# Contributor Covenant Code of Conduct\n\nBe kind.\n',
  'SECURITY.md': '# Security Policy\n\nReport vulnerabilities privately via GitHub.\n',
  'CHANGELOG.md': '# Changelog\n\n## 1.0.0\n\n- Initial release.\n',
};

export function allCheckIds(): string[] {
  return CHECKS.map((c) => c.id);
}
