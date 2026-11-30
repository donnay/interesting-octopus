import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { OCCUPATION_LOGOS, resolveCharacterOccupationLogo } from './occupationLogos';

const sharedAssetsDir = path.resolve(process.cwd(), '../src/assets');

describe('Occupation, Guild & Faction Heraldry (#175)', () => {
  it('defines all 10 canonical occupation, guild, and faction emblems with SVG, PNG, and WebP assets on disk', () => {
    expect(OCCUPATION_LOGOS).toHaveLength(10);
    const ids = OCCUPATION_LOGOS.map((l) => l.id);
    expect(ids).toEqual([
      'bounty-hunters',
      'stevin-guild',
      'jjaro-guild',
      'chchen-wbow-guild',
      'uel-league',
      'private-investigators',
      'chock-pirates',
      'merikann-pirates',
      'ganall-pirates',
      'specialists-crest'
    ]);

    for (const logo of OCCUPATION_LOGOS) {
      expect(logo.svgUrl).toMatch(/^\/images\/occupations\/.+\.svg$/);
      expect(logo.pngUrl).toMatch(/^\/images\/occupations\/.+\.png$/);
      expect(logo.webpUrl).toMatch(/^\/images\/occupations\/.+\.webp$/);
      expect(fs.existsSync(path.join(sharedAssetsDir, logo.svgUrl))).toBe(true);
      expect(fs.existsSync(path.join(sharedAssetsDir, logo.pngUrl))).toBe(true);
      expect(fs.existsSync(path.join(sharedAssetsDir, logo.webpUrl))).toBe(true);
    }
  });

  it('resolves character occupations and guild/faction affiliations to their official logos', () => {
    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'chaendler_stevin', occupationName: 'Chaendler (Stevin Guildsman)' } })?.id
    ).toBe('stevin-guild');

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'chaendler_jjaro', occupationName: 'Chaendler (JJaro Guildsman)' } })?.id
    ).toBe('jjaro-guild');

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'chaendler_chchien', occupationName: "Chaendler (Ch'chien Wa Bow)" } })?.id
    ).toBe('chchen-wbow-guild');

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'bounty_hunter', occupationName: 'Bounty Hunter / Assassin' } })?.id
    ).toBe('bounty-hunters');

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'explorer_scout', occupationName: 'Explorer (Scout)' } })?.id
    ).toBe('uel-league');

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'investigator_free', occupationName: 'Investigator (Freelancer)' } })?.id
    ).toBe('private-investigators');

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'investigator_ccop', occupationName: 'Investigator (CCOP Field Agent)' } })
    ).toBeNull();

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'pirate_chock' } })?.id
    ).toBe('chock-pirates');

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'pirate_marikann' } })?.id
    ).toBe('merikann-pirates');

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'pirate_gannal' } })?.id
    ).toBe('ganall-pirates');

    expect(
      resolveCharacterOccupationLogo({ vitals: { occupationId: 'specialist_tech' } })?.id
    ).toBe('specialists-crest');
  });
});
