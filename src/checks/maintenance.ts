import type { CheckDefinition } from '../types.js';
import { firstExisting, workflowFiles } from './helpers.js';

const RELEASE_COMMAND =
  /\b(npm publish|pnpm publish|yarn npm publish|changeset publish|semantic-release|release-please|goreleaser|cargo publish|twine upload|poetry publish|uv publish|gem push|gh release|softprops\/action-gh-release|pypa\/gh-action-pypi-publish|JS-DevTools\/npm-publish|ncipollo\/release-action)\b/i;

const RELEASE_CONFIG =
  /^(\.releaserc(\.(json|js|cjs|ya?ml))?|release-please-config\.json|\.release-please-manifest\.json|\.changeset\/config\.json|\.goreleaser\.ya?ml|goreleaser\.ya?ml)$/i;

export const maintenanceChecks: CheckDefinition[] = [
  {
    id: 'maintenance/changelog',
    title: 'Changelog maintained',
    category: 'maintenance',
    weight: 1,
    run(ctx) {
      const hit = firstExisting(ctx, [
        'CHANGELOG.md',
        'CHANGELOG',
        'CHANGELOG.rst',
        'CHANGES.md',
        'CHANGES',
        'HISTORY.md',
        'docs/CHANGELOG.md',
        '.github/CHANGELOG.md',
      ]);
      if (hit) return { status: 'pass', message: `Found ${hit}.` };
      return {
        status: 'warn',
        message: 'No changelog found.',
        hint: 'Start a CHANGELOG.md (Keep a Changelog format) so users can see what changed between releases.',
      };
    },
  },
  {
    id: 'maintenance/release-automation',
    title: 'Release process is repeatable',
    category: 'maintenance',
    weight: 0.5,
    run(ctx) {
      const scripts = ctx.packageJson?.scripts ?? {};
      const releaseScript = Object.keys(scripts).find((name) =>
        /^(release|publish|version)(:.*)?$/i.test(name),
      );
      const configHit = ctx.find(RELEASE_CONFIG)[0];
      const workflowHit = workflowFiles(ctx).find((f) => {
        const text = ctx.read(f);
        return text !== undefined && RELEASE_COMMAND.test(text);
      });
      const found =
        workflowHit ?? configHit ?? (releaseScript ? `package.json script "${releaseScript}"` : undefined);
      if (found) return { status: 'pass', message: `Release automation detected: ${found}.` };
      return {
        status: 'warn',
        message: 'No release workflow or publish script detected.',
        hint: 'Add a release workflow (changesets, release-please, semantic-release, or `npm publish --provenance` on tag) so releases are repeatable.',
      };
    },
  },
];
