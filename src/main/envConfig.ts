/**
 * Zero-dependency .env parser and startup configuration loader for Electron Main.
 * Reads optional local overrides (partner names, default split, demo seeding, custom DB path)
 * without ever exposing filesystem or environment access to the Renderer.
 */
import fs from 'node:fs';

export interface AppEnvConfig {
  readonly partnerAName: string;
  readonly partnerBName: string;
  readonly sharedSplitBps: number;
  readonly seedDemo: boolean;
  readonly customDbPath: string | null;
}

const DEFAULT_CONFIG: AppEnvConfig = {
  partnerAName: 'Partner A',
  partnerBName: 'Partner B',
  sharedSplitBps: 5000,
  seedDemo: true,
  customDbPath: null,
};

/**
 * Parses KEY=VALUE lines from a .env file, ignoring comments, blank lines, and surrounding quotes.
 */
export function parseEnvContent(content: string): Record<string, string> {
  const result: Record<string, string> = {};

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    // Strip matching single or double quotes around values.
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    result[key] = value;
  }

  return result;
}

/**
 * Resolves typed AppEnvConfig from a key-value map (process.env merged with .env file values).
 */
export function resolveAppEnvConfig(env: Record<string, string | undefined>): AppEnvConfig {
  const partnerAName = env['COUPLE_PARTNER_A_NAME']?.trim() || DEFAULT_CONFIG.partnerAName;
  const partnerBName = env['COUPLE_PARTNER_B_NAME']?.trim() || DEFAULT_CONFIG.partnerBName;

  const rawSplit = env['COUPLE_SHARED_SPLIT_BPS']?.trim();
  const parsedSplit = rawSplit !== undefined && rawSplit !== '' ? Number(rawSplit) : NaN;
  const sharedSplitBps =
    Number.isInteger(parsedSplit) && parsedSplit >= 1 && parsedSplit <= 9999
      ? parsedSplit
      : DEFAULT_CONFIG.sharedSplitBps;

  const rawSeed = env['COUPLE_SEED_DEMO']?.trim().toLowerCase();
  const seedDemo = rawSeed === 'false' ? false : DEFAULT_CONFIG.seedDemo;

  const customDbPath = env['COUPLE_DB_PATH']?.trim() || null;

  return {
    partnerAName,
    partnerBName,
    sharedSplitBps,
    seedDemo,
    customDbPath,
  };
}

/**
 * Loads the first existing .env file from candidatePaths, merges with process.env
 * (process.env takes precedence), and returns validated AppEnvConfig.
 */
export function loadAppEnvConfig(candidatePaths: readonly string[]): AppEnvConfig {
  let fileValues: Record<string, string> = {};

  for (const envPath of candidatePaths) {
    if (fs.existsSync(envPath)) {
      fileValues = parseEnvContent(fs.readFileSync(envPath, 'utf-8'));
      break;
    }
  }

  return resolveAppEnvConfig({ ...fileValues, ...process.env });
}
