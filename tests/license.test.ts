import { describe, expect, it } from 'vitest';
import { detectLicense, isKnownSpdx } from '../src/license.js';
import { MIT_LICENSE } from './helpers.js';

describe('detectLicense', () => {
  it('recognizes MIT', () => {
    expect(detectLicense(MIT_LICENSE)).toBe('MIT');
  });

  it('recognizes Apache-2.0', () => {
    expect(detectLicense('Apache License\nVersion 2.0, January 2004')).toBe('Apache-2.0');
  });

  it('recognizes GPL-3.0 and AGPL-3.0 separately', () => {
    expect(detectLicense('GNU GENERAL PUBLIC LICENSE\nVersion 3, 29 June 2007')).toBe('GPL-3.0');
    expect(detectLicense('GNU AFFERO GENERAL PUBLIC LICENSE\nVersion 3, 19 November 2007')).toBe('AGPL-3.0');
  });

  it('does not treat GPL-3.0 text as GPL-2.0', () => {
    expect(detectLicense('GNU GENERAL PUBLIC LICENSE Version 3')).not.toBe('GPL-2.0');
    expect(detectLicense('GNU GENERAL PUBLIC LICENSE Version 2, June 1991')).toBe('GPL-2.0');
  });

  it('recognizes LGPL versions', () => {
    expect(detectLicense('GNU LESSER GENERAL PUBLIC LICENSE Version 3')).toBe('LGPL-3.0');
    expect(detectLicense('GNU LESSER GENERAL PUBLIC LICENSE Version 2.1')).toBe('LGPL-2.1');
  });

  it('distinguishes BSD-3-Clause from BSD-2-Clause', () => {
    const base =
      'Redistribution and use in source and binary forms, with or without modification, are permitted.';
    expect(
      detectLicense(`${base} Neither the name of the copyright holder nor the names of its contributors`),
    ).toBe('BSD-3-Clause');
    expect(detectLicense(base)).toBe('BSD-2-Clause');
  });

  it('recognizes ISC, MPL-2.0, Unlicense, CC0-1.0, and BSL-1.0', () => {
    expect(
      detectLicense('Permission to use, copy, modify, and/or distribute this software for any purpose'),
    ).toBe('ISC');
    expect(detectLicense('Mozilla Public License Version 2.0')).toBe('MPL-2.0');
    expect(detectLicense('This is free and unencumbered software released into the public domain.')).toBe(
      'Unlicense',
    );
    expect(detectLicense('CC0 1.0 Universal')).toBe('CC0-1.0');
    expect(detectLicense('Boost Software License - Version 1.0')).toBe('BSL-1.0');
  });

  it('tolerates unusual whitespace', () => {
    expect(detectLicense('The   MIT\n\nLicense')).toBe('MIT');
  });

  it('returns undefined for custom or empty text', () => {
    expect(detectLicense('All rights reserved. Do not copy.')).toBeUndefined();
    expect(detectLicense('')).toBeUndefined();
  });
});

describe('isKnownSpdx', () => {
  it('accepts common identifiers', () => {
    expect(isKnownSpdx('MIT')).toBe(true);
    expect(isKnownSpdx('Apache-2.0')).toBe(true);
    expect(isKnownSpdx('BSD-3-Clause')).toBe(true);
    expect(isKnownSpdx('GPL-3.0-only')).toBe(true);
  });

  it('accepts SPDX expressions', () => {
    expect(isKnownSpdx('MIT OR Apache-2.0')).toBe(true);
    expect(isKnownSpdx('(MIT AND ISC)')).toBe(true);
    expect(isKnownSpdx('MIT OR Apache-2.0 WITH LLVM-exception')).toBe(true);
  });

  it('rejects unknown identifiers and junk', () => {
    expect(isKnownSpdx('UNLICENSED')).toBe(false);
    expect(isKnownSpdx('SEE LICENSE IN LICENSE.md')).toBe(false);
    expect(isKnownSpdx('My Custom License')).toBe(false);
    expect(isKnownSpdx('')).toBe(false);
  });
});
