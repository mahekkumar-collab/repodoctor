import { isKnownSpdx } from '../license.js';
import type { CheckDefinition, PackageJson } from '../types.js';

function normalizeSpdx(value: string): string {
  return value.trim().replace(/-(only|or-later|plus)$/i, '');
}

function packageLicense(pkg: PackageJson | undefined): string | undefined {
  if (!pkg) return undefined;
  const raw = pkg.license;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  // Legacy npm format: { "type": "MIT" }
  if (raw && typeof raw === 'object' && typeof (raw as { type?: unknown }).type === 'string') {
    return ((raw as { type: string }).type || '').trim() || undefined;
  }
  return undefined;
}

export const legalChecks: CheckDefinition[] = [
  {
    id: 'legal/license',
    title: 'LICENSE file present',
    category: 'legal',
    weight: 2,
    run(ctx) {
      if (!ctx.licensePath) {
        return {
          status: 'fail',
          message: 'No LICENSE file found at the repository root.',
          hint: 'Add a LICENSE file (MIT, Apache-2.0, BSD-3-Clause, …). Without one, others cannot legally reuse your code.',
        };
      }
      return { status: 'pass', message: `Found ${ctx.licensePath}.` };
    },
  },
  {
    id: 'legal/license-recognized',
    title: 'License text is a standard license',
    category: 'legal',
    weight: 1,
    run(ctx) {
      if (!ctx.licensePath) {
        return { status: 'skip', message: 'No license file to inspect.' };
      }
      const text = (ctx.read(ctx.licensePath) ?? '').trim();
      if (!text) {
        return {
          status: 'fail',
          message: `${ctx.licensePath} is empty.`,
          hint: 'Replace it with the full text of a standard license from choosealicense.com.',
        };
      }
      if (ctx.licenseSpdx) {
        return {
          status: 'pass',
          message: `Recognized standard license text (SPDX: ${ctx.licenseSpdx}).`,
        };
      }
      return {
        status: 'warn',
        message: 'License file is present, but its text is not a recognized standard license.',
        hint: 'Use an unmodified license text from choosealicense.com so GitHub and license scanners can identify it.',
      };
    },
  },
  {
    id: 'legal/package-license',
    title: 'package.json declares the license',
    category: 'legal',
    weight: 1,
    run(ctx) {
      if (!ctx.hasPackageJson || !ctx.packageJson) {
        return { status: 'skip', message: 'No readable package.json.' };
      }
      const value = packageLicense(ctx.packageJson);
      if (!value || value.toUpperCase() === 'UNLICENSED') {
        return {
          status: ctx.isPrivatePackage ? 'warn' : 'fail',
          message: ctx.isPrivatePackage
            ? 'Private package has no "license" field.'
            : 'package.json has no "license" field.',
          hint: 'Add a "license" field using an SPDX identifier, e.g. "license": "MIT".',
        };
      }
      if (!isKnownSpdx(value)) {
        return {
          status: 'warn',
          message: `package.json license “${value}” is not a recognized SPDX identifier.`,
          hint: 'Use a valid SPDX identifier such as MIT, Apache-2.0, or BSD-3-Clause.',
        };
      }
      if (ctx.licenseSpdx && normalizeSpdx(value) !== normalizeSpdx(ctx.licenseSpdx)) {
        return {
          status: 'warn',
          message: `package.json declares ${value}, but the LICENSE file reads as ${ctx.licenseSpdx}.`,
          hint: 'Make the package.json "license" field and the LICENSE file agree.',
        };
      }
      return {
        status: 'pass',
        message: `package.json declares ${value}${ctx.licenseSpdx ? ', matching the license file' : ''}.`,
      };
    },
  },
];
