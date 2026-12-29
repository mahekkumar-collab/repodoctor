import type { CheckDefinition } from '../types.js';
import { isPlaceholderText } from './helpers.js';

function repositoryUrl(pkgRepo: unknown): string | undefined {
  if (typeof pkgRepo === 'string' && pkgRepo.trim()) return pkgRepo.trim();
  if (pkgRepo && typeof pkgRepo === 'object') {
    const url = (pkgRepo as { url?: unknown }).url;
    if (typeof url === 'string' && url.trim()) return url.trim();
  }
  return undefined;
}

export const packagingChecks: CheckDefinition[] = [
  {
    id: 'packaging/valid-json',
    title: 'package.json is valid JSON',
    category: 'packaging',
    weight: 1,
    run(ctx) {
      if (!ctx.hasPackageJson) return { status: 'skip', message: 'No package.json found.' };
      if (ctx.packageJson) return { status: 'pass', message: 'package.json parsed successfully.' };
      return {
        status: 'fail',
        message: 'package.json exists but is not valid JSON.',
        hint: 'Fix the syntax error (often a trailing comma or unquoted key) so npm and tooling can read it.',
      };
    },
  },
  {
    id: 'packaging/identity',
    title: 'Package name and version',
    category: 'packaging',
    weight: 1,
    run(ctx) {
      if (!ctx.packageJson) return { status: 'skip', message: 'No readable package.json.' };
      const name = typeof ctx.packageJson.name === 'string' ? ctx.packageJson.name.trim() : '';
      const version = typeof ctx.packageJson.version === 'string' ? ctx.packageJson.version.trim() : '';
      const missing = [!name && 'name', !version && 'version'].filter(Boolean);
      if (missing.length > 0) {
        return {
          status: 'fail',
          message: `package.json is missing ${missing.join(' and ')}.`,
          hint: 'Set "name" and a semver "version" (e.g. "1.0.0") in package.json.',
        };
      }
      return { status: 'pass', message: `Package is ${name}@${version}.` };
    },
  },
  {
    id: 'packaging/description',
    title: 'Package description',
    category: 'packaging',
    weight: 1,
    run(ctx) {
      if (!ctx.packageJson) return { status: 'skip', message: 'No readable package.json.' };
      const description =
        typeof ctx.packageJson.description === 'string' ? ctx.packageJson.description.trim() : '';
      if (!description || isPlaceholderText(description)) {
        return {
          status: 'fail',
          message: 'package.json has no real description.',
          hint: 'Write a one-sentence "description" explaining what the package does; it appears in registry search results.',
        };
      }
      if (description.length < 20) {
        return {
          status: 'warn',
          message: `Description is very short (${description.length} characters).`,
          hint: 'Aim for 40–160 characters that describe what the package does and who it is for.',
        };
      }
      return { status: 'pass', message: `Description is ${description.length} characters.` };
    },
  },
  {
    id: 'packaging/repository',
    title: 'Repository field',
    category: 'packaging',
    weight: 1,
    run(ctx) {
      if (!ctx.packageJson) return { status: 'skip', message: 'No readable package.json.' };
      const url = repositoryUrl(ctx.packageJson.repository);
      if (url) return { status: 'pass', message: `Repository points to ${url}.` };
      return {
        status: 'warn',
        message: 'package.json has no "repository" field.',
        hint: 'Add "repository": { "type": "git", "url": "git+https://github.com/you/repo.git" } so users can find the source.',
      };
    },
  },
  {
    id: 'packaging/keywords',
    title: 'Discovery keywords',
    category: 'packaging',
    weight: 0.5,
    run(ctx) {
      if (!ctx.packageJson) return { status: 'skip', message: 'No readable package.json.' };
      const keywords = ctx.packageJson.keywords;
      const count = Array.isArray(keywords)
        ? keywords.filter((k) => typeof k === 'string' && k.trim()).length
        : 0;
      if (count > 0) return { status: 'pass', message: `package.json lists ${count} keyword(s).` };
      return {
        status: 'warn',
        message: 'package.json has no "keywords".',
        hint: 'Add 5–10 lowercase keywords users might search for on the registry.',
      };
    },
  },
  {
    id: 'packaging/entry-point',
    title: 'Package entry point',
    category: 'packaging',
    weight: 1,
    run(ctx) {
      if (!ctx.packageJson) return { status: 'skip', message: 'No readable package.json.' };
      if (ctx.isPrivatePackage)
        return { status: 'skip', message: 'Private package; entry point is optional.' };
      const pkg = ctx.packageJson;
      const entries = ['exports', 'main', 'module', 'bin'].filter((key) => pkg[key] !== undefined);
      if (entries.length > 0) {
        return { status: 'pass', message: `Entry point declared via ${entries.join(', ')}.` };
      }
      return {
        status: 'fail',
        message: 'package.json declares no entry point.',
        hint: 'Add "exports" (preferred) or "main" so consumers can import the package.',
      };
    },
  },
  {
    id: 'packaging/types',
    title: 'Type declarations advertised',
    category: 'packaging',
    weight: 1,
    run(ctx) {
      if (!ctx.packageJson) return { status: 'skip', message: 'No readable package.json.' };
      if (ctx.isPrivatePackage)
        return { status: 'skip', message: 'Private package; type declarations are optional.' };
      const pkg = ctx.packageJson;
      const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
      const isTs =
        Object.prototype.hasOwnProperty.call(deps, 'typescript') ||
        ctx.exists('tsconfig.json') ||
        ctx.files.some((f) => /\.tsx?$/.test(f) && !/\.d\.ts$/.test(f));
      if (!isTs) return { status: 'skip', message: 'No TypeScript detected.' };
      const hasTypes =
        typeof pkg.types === 'string' ||
        typeof pkg.typings === 'string' ||
        (pkg.exports !== undefined && /"types"\s*:/.test(JSON.stringify(pkg.exports)));
      if (hasTypes)
        return { status: 'pass', message: 'TypeScript declarations are advertised in package.json.' };
      return {
        status: 'warn',
        message: 'TypeScript project, but package.json does not advertise type declarations.',
        hint: 'Emit .d.ts files and point "types" (or an "exports" condition "types") at them so TypeScript users get autocomplete.',
      };
    },
  },
  {
    id: 'packaging/files',
    title: 'Publish allowlist',
    category: 'packaging',
    weight: 0.5,
    run(ctx) {
      if (!ctx.packageJson) return { status: 'skip', message: 'No readable package.json.' };
      if (ctx.isPrivatePackage)
        return { status: 'skip', message: 'Private package; publish allowlist is optional.' };
      const files = ctx.packageJson.files;
      if (Array.isArray(files) && files.length > 0) {
        return { status: 'pass', message: `"files" allowlist covers ${files.length} pattern(s).` };
      }
      return {
        status: 'warn',
        message: 'package.json has no "files" allowlist.',
        hint: 'Add a "files" array (e.g. ["dist"]) so the published tarball only includes what consumers need.',
      };
    },
  },
  {
    id: 'packaging/engines',
    title: 'Supported runtime declared',
    category: 'packaging',
    weight: 0.5,
    run(ctx) {
      if (!ctx.packageJson) return { status: 'skip', message: 'No readable package.json.' };
      if (ctx.isPrivatePackage) return { status: 'skip', message: 'Private package; engines are optional.' };
      const node = ctx.packageJson.engines?.node;
      if (typeof node === 'string' && node.trim()) {
        return { status: 'pass', message: `engines.node is set to ${node}.` };
      }
      if (ctx.exists('.nvmrc') || ctx.exists('.node-version')) {
        return { status: 'pass', message: 'Node version pinned via .nvmrc/.node-version.' };
      }
      return {
        status: 'warn',
        message: 'No supported Node version declared.',
        hint: 'Add "engines": { "node": ">=20" } so users know which Node versions work.',
      };
    },
  },
];
