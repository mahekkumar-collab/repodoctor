import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_MIN_SCORE, findConfigFile, loadConfig } from '../src/config.js';
import { cleanupRepos, makeRepo } from './helpers.js';

afterEach(cleanupRepos);

describe('loadConfig', () => {
  it('returns defaults when no config exists', () => {
    const root = makeRepo({});
    const { config, warnings } = loadConfig(root);
    expect(config).toEqual({ minScore: DEFAULT_MIN_SCORE, ignore: [], weights: {} });
    expect(warnings).toEqual([]);
    expect(findConfigFile(root)).toBeUndefined();
  });

  it('finds and loads .repodoctorrc.json', () => {
    const root = makeRepo({
      '.repodoctorrc.json': {
        minScore: 85,
        ignore: ['maintenance/changelog'],
        weights: { 'docs/readme': 3 },
      },
    });
    expect(findConfigFile(root)).toBe(path.join(root, '.repodoctorrc.json'));
    const { config, warnings } = loadConfig(root);
    expect(config.minScore).toBe(85);
    expect(config.ignore).toEqual(['maintenance/changelog']);
    expect(config.weights).toEqual({ 'docs/readme': 3 });
    expect(config.source).toBe(path.join(root, '.repodoctorrc.json'));
    expect(warnings).toEqual([]);
  });

  it('supports JSON with comments and repodoctor.config.json', () => {
    const root = makeRepo({
      'repodoctor.config.json': '{\n // comment\n "minScore": 90,\n}\n',
    });
    expect(loadConfig(root).config.minScore).toBe(90);
  });

  it('prefers .repodoctorrc.json and supports an explicit path', () => {
    const root = makeRepo({
      '.repodoctorrc.json': { minScore: 10 },
      'custom.json': { minScore: 99 },
    });
    expect(loadConfig(root).config.minScore).toBe(10);
    const explicit = path.join(root, 'custom.json');
    const loaded = loadConfig(root, explicit);
    expect(loaded.config.minScore).toBe(99);
    expect(loaded.config.source).toBe(explicit);
  });

  it('warns and keeps defaults for unreadable or invalid files', () => {
    const missing = loadConfig(makeRepo({}), '/definitely/not/here.json');
    expect(missing.warnings[0]).toContain('Could not read config file');
    expect(missing.config.minScore).toBe(DEFAULT_MIN_SCORE);

    const invalidJson = loadConfig(makeRepo({ '.repodoctorrc.json': '{ bad json' }));
    expect(invalidJson.warnings[0]).toContain('invalid config file');
    expect(invalidJson.config.minScore).toBe(DEFAULT_MIN_SCORE);

    const notObject = loadConfig(makeRepo({ '.repodoctorrc.json': '[1, 2, 3]' }));
    expect(notObject.warnings[0]).toContain('expected a JSON object');
  });

  it('validates each field and reports warnings', () => {
    const root = makeRepo({
      '.repodoctorrc.json': {
        minScore: 150,
        ignore: 'docs/readme',
        weights: { 'docs/readme': -1, 'quality/ci': 'high', 'docs/readme-title': 2 },
        unknownKey: true,
      },
    });
    const { config, warnings } = loadConfig(root);
    expect(config.minScore).toBe(DEFAULT_MIN_SCORE);
    expect(config.ignore).toEqual([]);
    expect(config.weights).toEqual({ 'docs/readme-title': 2 });
    expect(warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining('minScore'),
        expect.stringContaining('ignore'),
        expect.stringContaining('docs/readme'),
        expect.stringContaining('quality/ci'),
        expect.stringContaining('unknownKey'),
      ]),
    );
  });

  it('accepts minScore 0 to disable gating and empty ignore arrays', () => {
    const root = makeRepo({ '.repodoctorrc.json': { minScore: 0, ignore: [], weights: {} } });
    const { config, warnings } = loadConfig(root);
    expect(config.minScore).toBe(0);
    expect(warnings).toEqual([]);
  });
});
