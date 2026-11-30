export const OCCUPATION_LOGOS = [
  {
    id: 'bounty-hunters',
    code: 'BOUNTY HUNTERS',
    name: 'Bounty Hunter Congregations',
    subtitle: 'Dead or Alive Congregations (Ruthless, Professional & Adventurous)',
    svgUrl: '/images/occupations/bounty-hunters.svg',
    pngUrl: '/images/occupations/bounty-hunters.png',
    webpUrl: '/images/occupations/bounty-hunters.webp',
    loreUrl: '/regulum/characters/occupations/index.html#bounty-hunters'
  },
  {
    id: 'stevin-guild',
    code: 'STEVIN GUILD',
    name: 'The Stevin Trading Guild',
    subtitle: 'Bulk Chaendler Mercantile • Carakuss (est. 2172)',
    svgUrl: '/images/occupations/stevin-guild.svg',
    pngUrl: '/images/occupations/stevin-guild.png',
    webpUrl: '/images/occupations/stevin-guild.webp',
    loreUrl: '/regulum/characters/occupations/index.html#chaendlers'
  },
  {
    id: 'jjaro-guild',
    code: 'JJARO GUILD',
    name: 'Jjaro Chaendlers',
    subtitle: 'Low-Cost Merchantiles • Earth (est. 2201)',
    svgUrl: '/images/occupations/jjaro-guild.svg',
    pngUrl: '/images/occupations/jjaro-guild.png',
    webpUrl: '/images/occupations/jjaro-guild.webp',
    loreUrl: '/regulum/characters/occupations/index.html#chaendlers'
  },
  {
    id: 'chchen-wbow-guild',
    code: "CH'CHIEN WA BOW",
    name: "Ch'chien Wa Bow Guild",
    subtitle: 'Second Sphere Express Cruisers • Mardasharu',
    svgUrl: '/images/occupations/chchen-wbow-guild.svg',
    pngUrl: '/images/occupations/chchen-wbow-guild.png',
    webpUrl: '/images/occupations/chchen-wbow-guild.webp',
    loreUrl: '/regulum/characters/occupations/index.html#chaendlers'
  },
  {
    id: 'uel-league',
    code: 'UEL',
    name: 'United Exploration League',
    subtitle: 'Deep-Space Survey Fleet (32 Exploration Vessels)',
    svgUrl: '/images/occupations/uel-league.svg',
    pngUrl: '/images/occupations/uel-league.png',
    webpUrl: '/images/occupations/uel-league.webp',
    loreUrl: '/regulum/characters/occupations/index.html#explorers'
  },
  {
    id: 'private-investigators',
    code: 'PRIVATE INVESTIGATOR',
    name: 'Licensed Foundation Private Investigator',
    subtitle: 'Freelance Foundation Investigative License & Cerebral Sight HUD',
    svgUrl: '/images/occupations/private-investigators.svg',
    pngUrl: '/images/occupations/private-investigators.png',
    webpUrl: '/images/occupations/private-investigators.webp',
    loreUrl: '/regulum/characters/occupations/index.html#investigators'
  },
  {
    id: 'chock-pirates',
    code: 'CHOCK PIRATES',
    name: 'The Chock Pirate Syndicate',
    subtitle: 'Industrial Contraband & Techno-Pollution Syndicate',
    svgUrl: '/images/occupations/chock-pirates.svg',
    pngUrl: '/images/occupations/chock-pirates.png',
    webpUrl: '/images/occupations/chock-pirates.webp',
    loreUrl: '/regulum/characters/occupations/index.html#pirates'
  },
  {
    id: 'merikann-pirates',
    code: 'MERIKANN PIRATES',
    name: 'The Merikann Pirate Faction',
    subtitle: 'Tragadorian Gauntlet & Mark of the Merikann',
    svgUrl: '/images/occupations/merikann-pirates.svg',
    pngUrl: '/images/occupations/merikann-pirates.png',
    webpUrl: '/images/occupations/merikann-pirates.webp',
    loreUrl: '/regulum/characters/occupations/index.html#pirates'
  },
  {
    id: 'ganall-pirates',
    code: 'GANALL PIRATES',
    name: 'The Ganall Pirate Raiders',
    subtitle: 'Gravitic-Mine & Gravity-Well Frontier Raiders',
    svgUrl: '/images/occupations/ganall-pirates.svg',
    pngUrl: '/images/occupations/ganall-pirates.png',
    webpUrl: '/images/occupations/ganall-pirates.webp',
    loreUrl: '/regulum/characters/occupations/index.html#pirates'
  },
  {
    id: 'specialists-crest',
    code: 'SPECIALISTS',
    name: 'Technical & Medical Specialists',
    subtitle: 'Drive-Core Engineers & Xenomedical Practitioners',
    svgUrl: '/images/occupations/specialists-crest.svg',
    pngUrl: '/images/occupations/specialists-crest.png',
    webpUrl: '/images/occupations/specialists-crest.webp',
    loreUrl: '/regulum/characters/occupations/index.html#specialists'
  }
];

const LOGO_BY_ID = new Map(OCCUPATION_LOGOS.map((l) => [l.id, l]));

export function resolveCharacterOccupationLogo(character) {
  if (!character) return null;
  if (character.occupationLogoId && LOGO_BY_ID.has(character.occupationLogoId)) {
    return LOGO_BY_ID.get(character.occupationLogoId);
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

  if (haystack.includes('stevin')) return LOGO_BY_ID.get('stevin-guild');
  if (haystack.includes('jjaro')) return LOGO_BY_ID.get('jjaro-guild');
  if (haystack.includes('chchen') || haystack.includes("ch'chien") || haystack.includes('wa bow')) {
    return LOGO_BY_ID.get('chchen-wbow-guild');
  }
  if (haystack.includes('chock')) return LOGO_BY_ID.get('chock-pirates');
  if (haystack.includes('merikann') || haystack.includes('marikann')) return LOGO_BY_ID.get('merikann-pirates');
  if (haystack.includes('ganall') || haystack.includes('gannal')) return LOGO_BY_ID.get('ganall-pirates');
  if (haystack.includes('bounty') || haystack.includes('assassin')) return LOGO_BY_ID.get('bounty-hunters');
  if (haystack.includes('uel') || haystack.includes('explorer') || haystack.includes('scout') || haystack.includes('prospector')) {
    return LOGO_BY_ID.get('uel-league');
  }
  if (haystack.includes('investigator') && !haystack.includes('ccop')) {
    return LOGO_BY_ID.get('private-investigators');
  }
  if (haystack.includes('specialist') || haystack.includes('medic') || haystack.includes('tech')) {
    return LOGO_BY_ID.get('specialists-crest');
  }
  return null;
}
