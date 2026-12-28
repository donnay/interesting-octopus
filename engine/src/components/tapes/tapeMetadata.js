export const TAPE_METADATA_MAP = {
  'tape-01': {
    slug: 'tape-01',
    tapeId: 'tape_01_sedna',
    code: 'TAPE 01',
    shortLabel: 'Tape 01',
    title: 'Dead Signal at Sedna',
    directorName: 'MOTHER',
    headerLine: 'YEAR 2436 // FOUR LIGHT-WEEKS PAST BETA AQUILA:',
    headerLink: '/centia/star-systems/',
    briefingKey: 'tape-01'
  },
  'tape-02': {
    slug: 'tape-02',
    tapeId: 'tape_02_rose',
    code: 'TAPE 02',
    shortLabel: 'Tape 02',
    title: 'The Andromedian Rose',
    directorName: 'CONCIERGE',
    headerLine: 'ORBITAL HEIST // M.V. GOLDEN BOREALIS (SPIN-RING DECK A):',
    headerLink: '/regulum/adventures/andromedianrose/',
    briefingKey: 'tape-02'
  },
  'tape-03': {
    slug: 'tape-03',
    tapeId: 'tape_03_danderon5',
    code: 'TAPE 03',
    shortLabel: 'Tape 03',
    title: 'Cold Signal at Danderon 5',
    directorName: 'OVERSEER',
    headerLine: 'SUB-ZERO EXTRACTION // KOSSENAJAR CREVASSE (-40°C):',
    headerLink: '/regulum/adventures/zines/cold-signal-at-danderon-5/',
    briefingKey: 'tape-03'
  },
  'tape-04': {
    slug: 'tape-04',
    tapeId: 'tape_04_milmoth',
    code: 'TAPE 04',
    shortLabel: 'Tape 04',
    title: 'Claim Jump at Milmoth',
    directorName: 'DISPATCH',
    headerLine: 'ZERO-G BELT RUSH // MILMOTH ACCRETION DISK (ASTEROID "9-MIL"):',
    headerLink: '/regulum/adventures/zines/claim-jump-at-milmoth/',
    briefingKey: 'tape-04'
  },
  'tape-05': {
    slug: 'tape-05',
    tapeId: 'tape_05_carakuss',
    code: 'TAPE 05',
    shortLabel: 'Tape 05',
    title: 'Red Moons of Carakuss',
    directorName: 'HANDLER',
    headerLine: 'PRE-DAWN NOIR STING // CARAKUSS (C25-1 • 8°C RAIN):',
    headerLink: '/regulum/adventures/zines/red-moons-of-carakuss/',
    briefingKey: 'tape-05'
  },
  'tape-07': {
    slug: 'tape-07',
    tapeId: 'tape_07_talemeed',
    code: 'TAPE 07',
    shortLabel: 'Tape 07',
    title: 'Siege at Berland Sea',
    directorName: 'WATCH-COM',
    headerLine: 'COASTAL OUTPOST SIEGE // TALEMEED (HOUR 672):',
    headerLink: '/regulum/adventures/zines/siege-at-berland-sea/',
    briefingKey: 'tape-07'
  }
};

export const TAPE_ID_TO_SLUG = {
  tape_01_sedna: 'tape-01',
  tape_02_rose: 'tape-02',
  tape_03_danderon5: 'tape-03',
  tape_04_milmoth: 'tape-04',
  tape_05_carakuss: 'tape-05',
  tape_07_talemeed: 'tape-07'
};

export function resolveTapeMeta(tapeSlug, session) {
  const rawKey =
    (session?.tapeId && TAPE_ID_TO_SLUG[session.tapeId]) ||
    TAPE_ID_TO_SLUG[tapeSlug] ||
    tapeSlug ||
    'tape-01';
  if (TAPE_METADATA_MAP[rawKey]) return TAPE_METADATA_MAP[rawKey];
  const cleanSlug = String(rawKey).replace(/[^a-z0-9-_]/gi, '') || 'tape-01';
  const code = cleanSlug.toUpperCase().replace(/[-_]+/g, ' ');
  return {
    slug: cleanSlug,
    tapeId: session?.tapeId || cleanSlug,
    code,
    shortLabel: code,
    title: session?.tapeTitle || code,
    directorName: 'MOTHER',
    headerLine: `${(session?.currentLocationLabel || 'POLY SOLAR FOUNDATION // ACTIVE DISPATCH').toUpperCase()}:`,
    headerLink: '/regulum/adventures/',
    briefingKey: 'custom'
  };
}
