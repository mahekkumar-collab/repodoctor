import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { LICENSE_BASENAMES, detectLicense } from './license.js';
import type { PackageJson, RepoContext } from './types.js';

const DEFAULT_MAX_FILES = 8000;
const MAX_DEPTH = 10;
const MAX_READ_BYTES = 256 * 1024;

/** Directories that never contain project source/metadata worth auditing. */
const IGNORED_DIRS = new Set([
  '.git',
  '.hg',
  '.svn',
  'node_modules',
  'bower_components',
  '.pnpm-store',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.output',
  '.vercel',
  '.netlify',
  '.venv',
  'venv',
  'env',
  '__pycache__',
  '.pytest_cache',
  '.mypy_cache',
  '.ruff_cache',
  '.tox',
  'coverage',
  '.nyc_output',
  'vendor',
  'target',
  '.gradle',
  '.idea',
  '.vscode',
  '.cache',
  '.turbo',
  '.parcel-cache',
  '.terraform',
  'Pods',
]);

const IGNORED_FILES = new Set(['.DS_Store', 'Thumbs.db']);

const TEXT_EXTENSIONS = new Set([
  '.md',
  '.mdx',
  '.markdown',
  '.txt',
  '.rst',
  '.yml',
  '.yaml',
  '.json',
  '.jsonc',
  '.toml',
  '.ini',
  '.cfg',
  '.xml',
  '.html',
  '.css',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.mts',
  '.cts',
  '.jsx',
  '.tsx',
  '.py',
  '.rb',
  '.rs',
  '.go',
  '.java',
  '.kt',
  '.sh',
  '.bash',
  '.zsh',
  '.fish',
  '.php',
  '.cs',
  '.c',
  '.h',
  '.cpp',
  '.hpp',
  '.swift',
  '.scala',
  '.lua',
  '.sql',
  '.env',
  '.example',
  '.sample',
]);

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.bmp',
  '.avif',
  '.pdf',
  '.zip',
  '.gz',
  '.tgz',
  '.bz2',
  '.xz',
  '.7z',
  '.tar',
  '.mp3',
  '.mp4',
  '.mov',
  '.webm',
  '.wav',
  '.ogg',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
  '.wasm',
  '.class',
  '.jar',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.node',
  '.pyc',
  '.o',
  '.a',
  '.db',
  '.sqlite',
]);

function walk(root: string, maxFiles: number): { files: string[]; dirs: string[] } {
  const files: string[] = [];
  const dirs: string[] = [];

  const visit = (absDir: string, relDir: string, depth: number): void => {
    if (depth > MAX_DEPTH || files.length >= maxFiles) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(absDir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (files.length >= maxFiles) return;
      if (IGNORED_FILES.has(entry.name)) continue;
      const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        dirs.push(rel);
        visit(path.join(absDir, entry.name), rel, depth + 1);
      } else if (entry.isFile()) {
        files.push(rel);
      }
    }
  };

  visit(root, '', 0);
  return { files, dirs };
}

function listTrackedFiles(root: string): Set<string> | undefined {
  try {
    const output = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '-z'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 4000,
      maxBuffer: 32 * 1024 * 1024,
    });
    // A git repo with no tracked files produces empty output; execFileSync
    // throws when the directory is not inside a git work tree.
    return new Set(output.split('\0').filter(Boolean));
  } catch {
    return undefined;
  }
}

/** Remove comments and trailing commas from JSONC, preserving string contents. */
export function stripJsonComments(input: string): string {
  let out = '';
  let i = 0;
  const n = input.length;
  while (i < n) {
    const ch = input[i]!;
    const next = input[i + 1];
    if (ch === '"') {
      out += ch;
      i += 1;
      while (i < n) {
        const c = input[i]!;
        out += c;
        i += 1;
        if (c === '\\' && i < n) {
          out += input[i]!;
          i += 1;
        } else if (c === '"') {
          break;
        }
      }
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < n && input[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(input[i] === '*' && input[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  // Strip trailing commas outside strings.
  let result = '';
  let inString = false;
  for (let j = 0; j < out.length; j += 1) {
    const c = out[j]!;
    if (inString) {
      result += c;
      if (c === '\\') {
        result += out[j + 1] ?? '';
        j += 1;
      } else if (c === '"') {
        inString = false;
      }
      continue;
    }
    if (c === '"') {
      inString = true;
      result += c;
      continue;
    }
    if (c === ',') {
      let k = j + 1;
      while (k < out.length && /\s/.test(out[k]!)) k += 1;
      if (out[k] === '}' || out[k] === ']') continue;
    }
    result += c;
  }
  return result;
}

function parseJsonc<T>(text: string): T | undefined {
  try {
    return JSON.parse(stripJsonComments(text)) as T;
  } catch {
    return undefined;
  }
}

function isProbablyBinary(buffer: Buffer): boolean {
  const limit = Math.min(buffer.length, 8192);
  for (let i = 0; i < limit; i += 1) {
    if (buffer[i] === 0) return true;
  }
  return false;
}

function readmeRank(name: string): number {
  const lower = name.toLowerCase();
  const order = [
    'readme.md',
    'readme.markdown',
    'readme.mdx',
    'readme.rst',
    'readme.txt',
    'readme.adoc',
    'readme',
  ];
  const index = order.indexOf(lower);
  return index === -1 ? order.length : index;
}

/**
 * Build the audit context for a repository directory by scanning its file tree
 * and reading a small set of well-known files. Never throws for unreadable files.
 */
export function createContext(rootDir: string, options: { maxFiles?: number } = {}): RepoContext {
  const root = path.resolve(rootDir);
  const maxFiles = options.maxFiles ?? DEFAULT_MAX_FILES;
  const { files, dirs } = walk(root, maxFiles);
  const fileSet = new Set(files);
  const dirSet = new Set(dirs);
  const textCache = new Map<string, string | undefined>();
  const jsonCache = new Map<string, unknown>();

  const read = (relPath: string): string | undefined => {
    if (textCache.has(relPath)) return textCache.get(relPath);
    let value: string | undefined;
    try {
      const abs = path.join(root, relPath);
      const stat = fs.statSync(abs);
      if (stat.isFile() && stat.size <= MAX_READ_BYTES) {
        const buffer = fs.readFileSync(abs);
        if (!isProbablyBinary(buffer)) value = buffer.toString('utf8');
      }
    } catch {
      value = undefined;
    }
    textCache.set(relPath, value);
    return value;
  };

  const readJson = <T = Record<string, unknown>>(relPath: string): T | undefined => {
    if (jsonCache.has(relPath)) return jsonCache.get(relPath) as T | undefined;
    const text = read(relPath);
    const parsed = text === undefined ? undefined : parseJsonc<T>(text);
    jsonCache.set(relPath, parsed);
    return parsed;
  };

  const rootFiles = files.filter((f) => !f.includes('/'));

  // package.json
  const hasPackageJson = fileSet.has('package.json');
  const packageJsonRaw = hasPackageJson ? read('package.json') : undefined;
  let packageJson: PackageJson | undefined;
  if (packageJsonRaw !== undefined) {
    try {
      const parsed: unknown = JSON.parse(packageJsonRaw.replace(/^\uFEFF/, ''));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        packageJson = parsed as PackageJson;
      }
    } catch {
      packageJson = undefined;
    }
  }

  // README
  const readmeCandidates = rootFiles
    .filter((f) => /^readme(\.(md|markdown|mdown|mdx|rst|txt|adoc|org))?$/i.test(f))
    .sort((a, b) => readmeRank(a) - readmeRank(b));
  const readmePath = readmeCandidates[0];
  const readme = readmePath ? read(readmePath) : undefined;

  // LICENSE
  const licensePath = rootFiles
    .filter((f) => LICENSE_BASENAMES.includes(f.toLowerCase()))
    .sort((a, b) => (a.toLowerCase() === 'license' ? -1 : b.toLowerCase() === 'license' ? 1 : 0))[0];
  const licenseText = licensePath ? read(licensePath) : undefined;
  const licenseSpdx = licenseText ? detectLicense(licenseText) : undefined;

  const trackedFiles = listTrackedFiles(root);

  return {
    root,
    files,
    dirs,
    trackedFiles,
    packageJson,
    packageJsonRaw,
    hasPackageJson,
    readmePath,
    readme,
    licensePath,
    licenseSpdx,
    isPrivatePackage: packageJson?.private === true,
    exists: (relPath) => fileSet.has(relPath) || dirSet.has(relPath),
    read,
    find: (pattern) => files.filter((f) => pattern.test(f)),
    readJson,
    readTextFiles: (prefix, maxBytesPerFile = 64 * 1024) => {
      const out: Array<{ path: string; text: string }> = [];
      for (const rel of files) {
        if (!rel.startsWith(prefix)) continue;
        const ext = path.extname(rel).toLowerCase();
        const base = path.basename(rel).toLowerCase();
        if (BINARY_EXTENSIONS.has(ext)) continue;
        if (!TEXT_EXTENSIONS.has(ext) && !base.startsWith('.') && !base.includes('readme')) {
          // Unknown extension: still allow small, NUL-free files.
        }
        try {
          const abs = path.join(root, rel);
          const stat = fs.statSync(abs);
          if (!stat.isFile() || stat.size > maxBytesPerFile) continue;
          const buffer = fs.readFileSync(abs);
          if (isProbablyBinary(buffer)) continue;
          out.push({ path: rel, text: buffer.toString('utf8') });
        } catch {
          // Ignore unreadable files.
        }
      }
      return out;
    },
  };
}
