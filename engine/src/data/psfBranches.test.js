import { describe, it, expect } from 'vitest';
import { PSF_BRANCH_PATCHES, resolveCharacterBranchPatch } from './psfBranches';

describe('PSF Branch Heraldry & Patch Resolver (#176)', () => {
  it('defines all 10 canonical PSF branches and sub-agencies with SVG and PNG URLs', () => {
    expect(PSF_BRANCH_PATCHES).toHaveLength(10);
    const ids = PSF_BRANCH_PATCHES.map((p) => p.id);
    expect(ids).toEqual([
      'psf',
      'itag',
      'mass',
      'mfc',
      'igal',
      'csep',
      'ccop',
      'igta',
      'igef',
      'squad42'
    ]);

    for (const patch of PSF_BRANCH_PATCHES) {
      expect(patch.svgUrl).toMatch(/^\/images\/patches\/.+\.svg$/);
      expect(patch.pngUrl).toMatch(/^\/images\/patches\/.+\.png$/);
    }
  });

  it('resolves canonical character affiliations and occupations to their PSF branch patches', () => {
    expect(
      resolveCharacterBranchPatch({
        vitals: { occupationName: 'First Secretariat of the PSF', affiliation: 'PolySolar Foundation' }
      })?.id
    ).toBe('psf');

    expect(
      resolveCharacterBranchPatch({
        vitals: { occupationName: 'Commander, PSF 42nd Contact Squad' }
      })?.id
    ).toBe('squad42');

    expect(
      resolveCharacterBranchPatch({
        vitals: { occupationId: 'investigator_ccop', occupationName: 'Senior Covert Operative (CCOP)' }
      })?.id
    ).toBe('ccop');

    expect(
      resolveCharacterBranchPatch({
        vitals: { affiliation: 'Military AeroSpace Security (M.A.S.S.)' }
      })?.id
    ).toBe('mass');

    expect(
      resolveCharacterBranchPatch({
        vitals: { occupationName: 'Chaendler (Stevin Guildsman)' }
      })
    ).toBeNull();
  });
});
