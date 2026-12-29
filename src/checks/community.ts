import type { CheckDefinition } from '../types.js';
import { firstExisting, plural } from './helpers.js';

export const communityChecks: CheckDefinition[] = [
  {
    id: 'community/contributing',
    title: 'Contributing guide',
    category: 'community',
    weight: 1,
    run(ctx) {
      const hit = firstExisting(ctx, [
        'CONTRIBUTING.md',
        'CONTRIBUTING',
        'CONTRIBUTING.rst',
        '.github/CONTRIBUTING.md',
        'docs/CONTRIBUTING.md',
        'docs/contributing.md',
      ]);
      if (hit) return { status: 'pass', message: `Found ${hit}.` };
      return {
        status: 'warn',
        message: 'No contributing guide found.',
        hint: 'Add CONTRIBUTING.md covering local setup, how to run tests, and what a good pull request looks like.',
      };
    },
  },
  {
    id: 'community/code-of-conduct',
    title: 'Code of conduct',
    category: 'community',
    weight: 1,
    run(ctx) {
      const hit = firstExisting(ctx, [
        'CODE_OF_CONDUCT.md',
        'CODE_OF_CONDUCT',
        'CODE_OF_CONDUCT.rst',
        '.github/CODE_OF_CONDUCT.md',
        'docs/CODE_OF_CONDUCT.md',
        'docs/code_of_conduct.md',
      ]);
      if (hit) return { status: 'pass', message: `Found ${hit}.` };
      return {
        status: 'warn',
        message: 'No code of conduct found.',
        hint: 'Adopt the Contributor Covenant (contributor-covenant.org) as CODE_OF_CONDUCT.md and link it from the README.',
      };
    },
  },
  {
    id: 'community/issue-templates',
    title: 'Issue templates',
    category: 'community',
    weight: 0.5,
    run(ctx) {
      const templates = ctx.files.filter(
        (f) => /^\.github\/ISSUE_TEMPLATE\//i.test(f) || /^\.github\/issue_template\.(md|ya?ml)$/i.test(f),
      );
      if (templates.length > 0) {
        return { status: 'pass', message: `Found ${plural(templates.length, 'issue template')}.` };
      }
      return {
        status: 'warn',
        message: 'No issue templates configured.',
        hint: 'Add bug-report and feature-request forms under .github/ISSUE_TEMPLATE/ so reports arrive with the details you need.',
      };
    },
  },
  {
    id: 'community/pr-template',
    title: 'Pull request template',
    category: 'community',
    weight: 0.5,
    run(ctx) {
      const hit = firstExisting(ctx, [
        '.github/pull_request_template.md',
        '.github/PULL_REQUEST_TEMPLATE.md',
        '.github/pull_request_template.txt',
        'docs/pull_request_template.md',
        'pull_request_template.md',
      ]);
      if (hit) return { status: 'pass', message: `Found ${hit}.` };
      return {
        status: 'warn',
        message: 'No pull request template found.',
        hint: 'Add .github/pull_request_template.md with a short summary checklist (what changed, how it was tested).',
      };
    },
  },
];
