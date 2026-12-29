import path from 'node:path';
import type { CheckDefinition } from '../types.js';
import { firstExisting, plural, workflowFiles } from './helpers.js';

const ALLOWED_ENV_BASENAMES = /^\.env\.(example|sample|template|dist|defaults|schema)$/i;
const GITIGNORE_ENV_PATTERN = /^(?:\*\*\/)?\.env(?:\*|\.\*|\*\.local)?$|^\*\.env$/;

export const securityChecks: CheckDefinition[] = [
  {
    id: 'security/policy',
    title: 'Security policy',
    category: 'security',
    weight: 2,
    run(ctx) {
      const hit = firstExisting(ctx, [
        'SECURITY.md',
        'SECURITY',
        'SECURITY.rst',
        '.github/SECURITY.md',
        'docs/SECURITY.md',
        'docs/security.md',
      ]);
      if (hit) return { status: 'pass', message: `Found ${hit}.` };
      return {
        status: 'fail',
        message: 'No SECURITY.md found.',
        hint: 'Add SECURITY.md explaining how to report vulnerabilities privately (for example via GitHub private vulnerability reporting).',
      };
    },
  },
  {
    id: 'security/no-committed-env',
    title: 'No environment files committed',
    category: 'security',
    weight: 1,
    run(ctx) {
      const candidates = ctx.trackedFiles ? [...ctx.trackedFiles] : ctx.files;
      const envFiles = candidates.filter((f) => {
        const base = path.basename(f);
        return /^\.env(\..+)?$/i.test(base) && !ALLOWED_ENV_BASENAMES.test(base);
      });
      if (envFiles.length === 0) {
        return { status: 'pass', message: 'No environment files found in the repository.' };
      }
      const shown = envFiles.slice(0, 3).join(', ');
      return {
        status: 'fail',
        message: `Environment file(s) present: ${shown}${envFiles.length > 3 ? ` (+${envFiles.length - 3} more)` : ''}.`,
        hint: 'Remove them from git (`git rm --cached .env`), rotate any exposed secrets, and add .env to .gitignore.',
      };
    },
  },
  {
    id: 'security/gitignore-env',
    title: '.gitignore excludes .env files',
    category: 'security',
    weight: 0.5,
    run(ctx) {
      const gitignore = ctx.read('.gitignore');
      if (gitignore === undefined) {
        return { status: 'skip', message: 'No .gitignore to inspect.' };
      }
      const lines = gitignore
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#') && !l.startsWith('!'));
      const covered = lines.some((line) => GITIGNORE_ENV_PATTERN.test(line));
      if (covered) return { status: 'pass', message: '.gitignore excludes .env files.' };
      return {
        status: 'warn',
        message: '.gitignore does not exclude .env files.',
        hint: 'Add `.env` and `.env.*` (then `!.env.example`) to .gitignore so local secrets are never committed.',
      };
    },
  },
  {
    id: 'security/dependabot',
    title: 'Automated dependency updates',
    category: 'security',
    weight: 0.5,
    run(ctx) {
      const hit = firstExisting(ctx, [
        '.github/dependabot.yml',
        '.github/dependabot.yaml',
        'renovate.json',
        'renovate.json5',
        '.renovaterc',
        '.renovaterc.json',
        '.github/renovate.json',
      ]);
      if (hit) return { status: 'pass', message: `Automated updates configured via ${hit}.` };
      return {
        status: 'warn',
        message: 'No automated dependency updates configured.',
        hint: 'Add .github/dependabot.yml (or enable Renovate) so dependency and security updates arrive as pull requests.',
      };
    },
  },
  {
    id: 'security/workflow-permissions',
    title: 'CI workflows use least-privilege permissions',
    category: 'security',
    weight: 0.5,
    run(ctx) {
      const workflows = workflowFiles(ctx);
      if (workflows.length === 0) {
        return { status: 'skip', message: 'No GitHub Actions workflows to inspect.' };
      }
      const missing = workflows.filter((f) => {
        const text = ctx.read(f) ?? '';
        return !/^permissions\s*:/m.test(text);
      });
      if (missing.length === 0) {
        return {
          status: 'pass',
          message: `All ${plural(workflows.length, 'workflow')} declare top-level permissions.`,
        };
      }
      return {
        status: 'warn',
        message: `${missing.length} of ${plural(workflows.length, 'workflow')} do not declare top-level permissions.`,
        hint: 'Add `permissions: contents: read` at the top of each workflow and grant broader scopes per job only where needed.',
      };
    },
  },
];
