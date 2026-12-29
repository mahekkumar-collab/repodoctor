import type { CategoryDefinition, CategoryId, CheckDefinition } from '../types.js';
import { communityChecks } from './community.js';
import { docsChecks } from './docs.js';
import { legalChecks } from './legal.js';
import { maintenanceChecks } from './maintenance.js';
import { packagingChecks } from './packaging.js';
import { qualityChecks } from './quality.js';
import { securityChecks } from './security.js';

export const CATEGORIES: CategoryDefinition[] = [
  {
    id: 'docs',
    title: 'Documentation',
    weight: 1.2,
    description: 'Can a newcomer understand the project in ten seconds and start using it?',
  },
  {
    id: 'legal',
    title: 'Licensing',
    weight: 1.2,
    description: 'Is the code legally reusable, and do the license file and package metadata agree?',
  },
  {
    id: 'community',
    title: 'Community',
    weight: 1.0,
    description: 'Are the paths for asking questions, reporting issues, and contributing obvious?',
  },
  {
    id: 'quality',
    title: 'Engineering quality',
    weight: 1.3,
    description: 'Tests, CI, strict typing, reproducible installs, and consistent style.',
  },
  {
    id: 'packaging',
    title: 'Packaging',
    weight: 1.0,
    description: 'Is the published package discoverable, typed, and tidy?',
  },
  {
    id: 'security',
    title: 'Security',
    weight: 1.3,
    description: 'Vulnerability reporting, secret hygiene, and least-privilege automation.',
  },
  {
    id: 'maintenance',
    title: 'Maintenance',
    weight: 0.7,
    description: 'Can users follow what changed and can maintainers ship releases repeatably?',
  },
];

export const CATEGORY_MAP: ReadonlyMap<CategoryId, CategoryDefinition> = new Map(
  CATEGORIES.map((c) => [c.id, c]),
);

export const CHECKS: CheckDefinition[] = [
  ...docsChecks,
  ...legalChecks,
  ...communityChecks,
  ...qualityChecks,
  ...packagingChecks,
  ...securityChecks,
  ...maintenanceChecks,
];

export const CHECK_MAP: ReadonlyMap<string, CheckDefinition> = new Map(CHECKS.map((c) => [c.id, c]));
