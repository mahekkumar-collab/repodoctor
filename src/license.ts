/** License filenames recognized at the repository root (lowercased). */
export const LICENSE_BASENAMES = [
  'license',
  'license.md',
  'license.txt',
  'licence',
  'licence.md',
  'licence.txt',
  'copying',
  'copying.md',
  'copying.txt',
  'unlicense',
  'unlicense.md',
];

interface LicenseRule {
  spdx: string;
  test: (text: string) => boolean;
}

const RULES: LicenseRule[] = [
  {
    spdx: 'AGPL-3.0',
    test: (t) => /gnu affero general public license/i.test(t) && /version 3/i.test(t),
  },
  {
    spdx: 'LGPL-3.0',
    test: (t) => /gnu lesser general public license/i.test(t) && /version 3/i.test(t),
  },
  {
    spdx: 'LGPL-2.1',
    test: (t) => /gnu lesser general public license/i.test(t) && /version 2\.1/i.test(t),
  },
  {
    spdx: 'GPL-3.0',
    test: (t) => /gnu general public license/i.test(t) && /version 3/i.test(t),
  },
  {
    spdx: 'GPL-2.0',
    test: (t) => /gnu general public license/i.test(t) && /version 2/i.test(t) && !/version 3/i.test(t),
  },
  {
    spdx: 'Apache-2.0',
    test: (t) => /apache license/i.test(t) && /version 2\.0/i.test(t),
  },
  {
    spdx: 'MPL-2.0',
    test: (t) => /mozilla public license/i.test(t) && /2\.0/i.test(t),
  },
  {
    spdx: 'BSL-1.0',
    test: (t) => /boost software license/i.test(t) && /1\.0/i.test(t),
  },
  {
    spdx: 'CC0-1.0',
    test: (t) => /cc0 1\.0 universal/i.test(t),
  },
  {
    spdx: 'Unlicense',
    test: (t) => /this is free and unencumbered software released into the public domain/i.test(t),
  },
  {
    spdx: 'ISC',
    test: (t) => /permission to use, copy, modify, and\/or distribute this software for any purpose/i.test(t),
  },
  {
    spdx: 'BSD-3-Clause',
    test: (t) => /redistribution and use in source and binary forms/i.test(t) && /neither the name/i.test(t),
  },
  {
    spdx: 'BSD-2-Clause',
    test: (t) => /redistribution and use in source and binary forms/i.test(t) && !/neither the name/i.test(t),
  },
  {
    spdx: 'MIT',
    test: (t) =>
      /permission is hereby granted, free of charge, to any person obtaining a copy/i.test(t) ||
      /the mit license/i.test(t),
  },
];

/**
 * Identify an SPDX license identifier from license file text.
 * Returns undefined when the text does not match a well-known license.
 */
export function detectLicense(text: string): string | undefined {
  const normalized = text.replace(/\s+/g, ' ');
  for (const rule of RULES) {
    if (rule.test(normalized)) return rule.spdx;
  }
  return undefined;
}

/** Common SPDX identifiers accepted in package.json (expression-safe subset). */
const KNOWN_SPDX = new Set([
  'MIT',
  'MIT-0',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'GPL-2.0',
  'GPL-2.0-only',
  'GPL-2.0-or-later',
  'GPL-3.0',
  'GPL-3.0-only',
  'GPL-3.0-or-later',
  'LGPL-2.1',
  'LGPL-3.0',
  'AGPL-3.0',
  'MPL-2.0',
  'BSL-1.0',
  'Unlicense',
  'CC0-1.0',
  'CC-BY-4.0',
  'Zlib',
  '0BSD',
  'Elastic-2.0',
  'SSPL-1.0',
  'BlueOak-1.0.0',
  'Artistic-2.0',
  'EPL-2.0',
]);

export function isKnownSpdx(value: string): boolean {
  const cleaned = value.trim();
  if (!cleaned) return false;
  if (KNOWN_SPDX.has(cleaned)) return true;
  // Accept simple SPDX expressions like "MIT OR Apache-2.0" or
  // "Apache-2.0 WITH LLVM-exception". License exceptions are allowed as-is.
  const withoutExceptions = cleaned.replace(/\s+WITH\s+[A-Za-z0-9.-]+/gi, '');
  const tokens = withoutExceptions
    .replace(/[()]/g, ' ')
    .split(/\s+(?:OR|AND)\s+|\s+/i)
    .filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => KNOWN_SPDX.has(token));
}
