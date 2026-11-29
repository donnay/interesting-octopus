export const PSF_BRANCH_PATCHES = [
  {
    id: 'psf',
    code: 'PSF',
    name: 'PolySolar Foundation',
    subtitle: 'Great Seal of the Secretariat & First Sphere Assembly',
    founded: '2186 CE',
    svgUrl: '/images/patches/psf-seal.svg',
    pngUrl: '/images/patches/psf-seal.png',
    loreUrl: '/centia/politics/index.html#poly-solar-foundation'
  },
  {
    id: 'itag',
    code: 'ITAG',
    name: 'Intergalactic Treaty & Alliance Garrisons',
    subtitle: 'Interstellar Circuit Courts & Defense Command',
    founded: '2153 CE',
    svgUrl: '/images/patches/itag-patch.svg',
    pngUrl: '/images/patches/itag-patch.png',
    loreUrl: '/centia/politics/index.html#itag'
  },
  {
    id: 'mass',
    code: 'M.A.S.S.',
    name: 'Military AeroSpace Security',
    subtitle: 'ITAG Space-Jurisdiction Policing & Customs',
    founded: '2146 CE',
    svgUrl: '/images/patches/mass-patch.svg',
    pngUrl: '/images/patches/mass-patch.png',
    loreUrl: '/centia/politics/index.html#itag'
  },
  {
    id: 'mfc',
    code: 'MFC',
    name: 'Marine Federation Corps',
    subtitle: 'ITAG 1st Brigade Planetary Enforcement',
    founded: '2146 CE',
    svgUrl: '/images/patches/mfc-patch.svg',
    pngUrl: '/images/patches/mfc-patch.png',
    loreUrl: '/centia/politics/index.html#itag'
  },
  {
    id: 'igal',
    code: 'IGAL',
    name: 'InterGalactic Academy of Learning',
    subtitle: 'Universal First Sphere Higher Education (Earth & Awmonee)',
    founded: '2189 CE',
    svgUrl: '/images/patches/igal-seal.svg',
    pngUrl: '/images/patches/igal-seal.png',
    loreUrl: '/centia/politics/index.html#igal'
  },
  {
    id: 'csep',
    code: 'CSEP',
    name: 'Council for Social, Economic & Political Studies',
    subtitle: 'Diplomatic Corps & Homeworld Quota Protection',
    founded: '2186 CE',
    svgUrl: '/images/patches/csep-seal.svg',
    pngUrl: '/images/patches/csep-seal.png',
    loreUrl: '/centia/politics/index.html#csep'
  },
  {
    id: 'ccop',
    code: 'CCOP',
    name: 'Council for Clandestine Operations on Planets',
    subtitle: 'Covert Anti-Techno-Pollution & Special Operations',
    founded: '2158 CE',
    svgUrl: '/images/patches/ccop-patch.svg',
    pngUrl: '/images/patches/ccop-patch.png',
    loreUrl: '/centia/politics/index.html#csep'
  },
  {
    id: 'igta',
    code: 'IGTA',
    name: 'InterGalactic Trade Authority',
    subtitle: 'Fair-Market Brokerage & Courant-Dit Clearing',
    founded: '2186 CE',
    svgUrl: '/images/patches/igta-seal.svg',
    pngUrl: '/images/patches/igta-seal.png',
    loreUrl: '/centia/politics/index.html#igta'
  },
  {
    id: 'igef',
    code: 'IGEF',
    name: 'Inter-Galactic Expeditionary Force',
    subtitle: '40-Vessel Scientific Survey Fleet & Mars Museum',
    founded: '2189 CE',
    svgUrl: '/images/patches/igef-seal.svg',
    pngUrl: '/images/patches/igef-seal.png',
    loreUrl: '/centia/politics/index.html#igef'
  },
  {
    id: 'squad42',
    code: '42ND SQUAD',
    name: '42nd Contact Squad',
    subtitle: 'Joint IGEF & CSEP Second Sphere Special Forces',
    founded: '2214 CE',
    svgUrl: '/images/patches/squad42-patch.svg',
    pngUrl: '/images/patches/squad42-patch.png',
    loreUrl: '/centia/politics/index.html#psf-heraldry'
  }
];

const PATCH_BY_ID = new Map(PSF_BRANCH_PATCHES.map((p) => [p.id, p]));

export function resolveCharacterBranchPatch(character) {
  if (!character) return null;
  if (character.branchPatchId && PATCH_BY_ID.has(character.branchPatchId)) {
    return PATCH_BY_ID.get(character.branchPatchId);
  }
  const haystack = [
    character.vitals?.occupationId,
    character.vitals?.occupationName,
    character.vitals?.affiliation,
    character.occupationName,
    character.occupation
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (haystack.includes('42nd') || haystack.includes('contact squad')) return PATCH_BY_ID.get('squad42');
  if (haystack.includes('ccop') || haystack.includes('clandestine')) return PATCH_BY_ID.get('ccop');
  if (haystack.includes('m.a.s.s') || haystack.includes('aerospace security')) return PATCH_BY_ID.get('mass');
  if (haystack.includes('marine federation') || /\bmfc\b/.test(haystack)) return PATCH_BY_ID.get('mfc');
  if (haystack.includes('itag')) return PATCH_BY_ID.get('itag');
  if (haystack.includes('igal')) return PATCH_BY_ID.get('igal');
  if (haystack.includes('csep')) return PATCH_BY_ID.get('csep');
  if (haystack.includes('igta')) return PATCH_BY_ID.get('igta');
  if (haystack.includes('igef')) return PATCH_BY_ID.get('igef');
  if (haystack.includes('secretariat') || haystack.includes('polysolar foundation')) {
    return PATCH_BY_ID.get('psf');
  }
  return null;
}
