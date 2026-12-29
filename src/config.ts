import fs from 'node:fs';
import path from 'node:path';
import { stripJsonComments } from './scanner.js';

export const DEFAULT_MIN_SCORE = 70;

export interface RepoDoctorConfig {
  /** Minimum overall score (0–100) for the CLI to exit 0. 0 disables gating. */
  minScore: number;
  /** Check IDs to skip entirely. */
  ignore: string[];
  /** Per-check weight overrides. */
  weights: Record<string, number>;
  /** Path of the config file that was loaded, if any. */
  source?: string;
}

export interface LoadedConfig {
  config: RepoDoctorConfig;
  warnings: string[];
}

const CONFIG_FILENAMES = ['.repodoctorrc.json', '.repodoctorrc', 'repodoctor.config.json'];

function emptyConfig(): RepoDoctorConfig {
  return { minScore: DEFAULT_MIN_SCORE, ignore: [], weights: {} };
}

/** Find the config file in a directory, if one exists. */
export function findConfigFile(root: string): string | undefined {
  for (const name of CONFIG_FILENAMES) {
    const candidate = path.join(root, name);
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {
      // try next
    }
  }
  return undefined;
}

/**
 * Load and validate configuration. Invalid fields are ignored with a warning
 * rather than crashing the audit.
 */
export function loadConfig(root: string, explicitPath?: string): LoadedConfig {
  const warnings: string[] = [];
  const config = emptyConfig();
  const configPath = explicitPath ?? findConfigFile(root);
  if (!configPath) return { config, warnings };

  let raw: string;
  try {
    raw = fs.readFileSync(configPath, 'utf8');
  } catch (error) {
    warnings.push(
      `Could not read config file ${configPath}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { config, warnings };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonComments(raw));
  } catch (error) {
    warnings.push(
      `Ignoring invalid config file ${configPath}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { config, warnings };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    warnings.push(`Ignoring config file ${configPath}: expected a JSON object.`);
    return { config, warnings };
  }

  const record = parsed as Record<string, unknown>;
  config.source = configPath;

  if (record.minScore !== undefined) {
    if (
      typeof record.minScore === 'number' &&
      Number.isFinite(record.minScore) &&
      record.minScore >= 0 &&
      record.minScore <= 100
    ) {
      config.minScore = record.minScore;
    } else {
      warnings.push(`Ignoring config "minScore": expected a number between 0 and 100.`);
    }
  }

  if (record.ignore !== undefined) {
    if (Array.isArray(record.ignore) && record.ignore.every((item) => typeof item === 'string')) {
      config.ignore = record.ignore.map((item) => String(item).trim()).filter(Boolean);
    } else {
      warnings.push('Ignoring config "ignore": expected an array of check IDs.');
    }
  }

  if (record.weights !== undefined) {
    if (record.weights && typeof record.weights === 'object' && !Array.isArray(record.weights)) {
      for (const [id, value] of Object.entries(record.weights as Record<string, unknown>)) {
        if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
          config.weights[id] = value;
        } else {
          warnings.push(`Ignoring config weight for "${id}": expected a non-negative number.`);
        }
      }
    } else {
      warnings.push('Ignoring config "weights": expected an object mapping check IDs to numbers.');
    }
  }

  for (const key of Object.keys(record)) {
    if (!['minScore', 'ignore', 'weights', '$schema'].includes(key)) {
      warnings.push(`Unknown config key "${key}" in ${configPath}.`);
    }
  }

  return { config, warnings };
}
