/**
 * Unit tests for Electron Main .env parser and configuration resolver.
 */
import { describe, expect, it } from 'vitest';
import { parseEnvContent, resolveAppEnvConfig } from '../../src/main/envConfig';

describe('envConfig', () => {
  it('parses KEY=VALUE pairs while ignoring comments, blank lines, and quotes', () => {
    const parsed = parseEnvContent(`
      # Household names
      COUPLE_PARTNER_A_NAME="Gabriel"
      COUPLE_PARTNER_B_NAME='Ana'
      COUPLE_SHARED_SPLIT_BPS=6000
      COUPLE_SEED_DEMO=false
      COUPLE_DB_PATH=
    `);

    expect(parsed).toEqual({
      COUPLE_PARTNER_A_NAME: 'Gabriel',
      COUPLE_PARTNER_B_NAME: 'Ana',
      COUPLE_SHARED_SPLIT_BPS: '6000',
      COUPLE_SEED_DEMO: 'false',
      COUPLE_DB_PATH: '',
    });
  });

  it('resolves valid overrides and falls back safely on missing or invalid values', () => {
    expect(
      resolveAppEnvConfig({
        COUPLE_PARTNER_A_NAME: 'Gabriel',
        COUPLE_PARTNER_B_NAME: 'Wife',
        COUPLE_SHARED_SPLIT_BPS: '6000',
        COUPLE_SEED_DEMO: 'false',
        COUPLE_DB_PATH: 'D:/Data/my-ledger.db',
      }),
    ).toEqual({
      partnerAName: 'Gabriel',
      partnerBName: 'Wife',
      sharedSplitBps: 6000,
      seedDemo: false,
      customDbPath: 'D:/Data/my-ledger.db',
    });

    // Invalid basis points and empty strings fall back to safe defaults.
    expect(
      resolveAppEnvConfig({
        COUPLE_PARTNER_A_NAME: '   ',
        COUPLE_SHARED_SPLIT_BPS: '99999',
        COUPLE_SEED_DEMO: 'invalid',
        COUPLE_DB_PATH: '  ',
      }),
    ).toEqual({
      partnerAName: 'Partner A',
      partnerBName: 'Partner B',
      sharedSplitBps: 5000,
      seedDemo: true,
      customDbPath: null,
    });
  });
});
