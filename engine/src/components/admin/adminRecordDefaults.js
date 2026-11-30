export const SPECIES_OPTIONS = [
  { value: 'human', label: 'Human' },
  { value: 'lowkaa', label: 'Low Kaa' },
  { value: 'eebek', label: 'Eebek' },
  { value: 'aracnian_blue', label: 'Blue Aracnian' },
  { value: 'aracnian_green', label: 'Green Aracnian' },
  { value: 'aracnian_brown', label: 'Brown Aracnian' },
  { value: 'vjespere', label: 'Vjesperé' },
  { value: 'krane', label: 'Krane' },
  { value: 'faborian', label: 'Faborian' },
  { value: 'fenbin', label: 'Fenbin' },
  { value: 'mahendoshi', label: 'Mahendoshi' },
  { value: 'sooaacoli', label: 'Sooaacoli' },
  { value: 'tanaian', label: 'Tanaian' }
];

export const DOCTRINE_OPTIONS = [
  'balanced',
  'medic_support',
  'cautious_recon',
  'vanguard',
  'bodyguard'
];

export function buildDefaultRecordForDomain(domain, currentUser = null) {
  const stamp = Date.now();
  switch (domain) {
    case 'characters':
      return {
        id: `char-${stamp}`,
        name: 'New Operative',
        sex: 'Female',
        raceKey: 'human',
        controlMode: 'pc',
        aiDoctrine: 'balanced',
        aiPersona: '',
        ownerUid: currentUser?.uid || '',
        ownerEmail: currentUser?.email || '',
        inVault: true,
        isPublic: false,
        status: 'Active',
        vitals: {
          occupationName: 'Explorer (Scout)',
          age: 24,
          wealth: 800
        },
        attributes: {
          ps: 50,
          ag: 50,
          co: 50,
          pr: 50,
          ws: 50,
          it: 50,
          mc: 50,
          in: 50
        },
        narrative: ''
      };
    case 'teams':
      return {
        id: `team-${stamp}`,
        name: 'New Operative Squad',
        purpose: 'Frontier reconnaissance and diplomatic escort',
        notes: '',
        formationDate: new Date().toISOString().split('T')[0],
        isPublic: false,
        ownerId: currentUser?.uid || '',
        ownerEmail: currentUser?.email || '',
        status: 'Active',
        members: [],
        memberIds: [],
        userIds: currentUser?.uid ? [currentUser.uid] : []
      };
    case 'equipment':
      return {
        id: `custom-gear-${stamp}`,
        tableId: '10.5',
        tableTitle: 'Table #10.5 - Miscellaneous',
        categoryGroup: 'gear_containers',
        subcategory: 'Custom Admin Issue',
        name: 'New Field Equipment',
        details: 'Standard PSF issue',
        massKg: 1.0,
        massDisplay: '1.0',
        availability: 'B',
        buyCostDits: 100,
        altBuyCostDits: null,
        rentCostDits: null,
        costDisplay: '100',
        isPersonalGear: true,
        combatWeaponId: null,
        combatArmorId: null
      };
    case 'adventures':
      return {
        id: `custom-adventure-${stamp}`,
        title: 'New Genesis Adventure',
        subtitle: 'Custom Caudex Regulum Mission Module',
        summary: 'Enter a concise briefing summary for Game Masters and Squad leaders.',
        moduleUrl: '/regulum/adventures/index.html',
        image: '/images/Genesislogo1.webp',
        imageAlt: 'Genesis Adventure Banner',
        difficulty: 'Standard',
        themeThesis: 'Core dramatic theme of the adventure.',
        lure: 'Initial hook drawing the squad into action.',
        motivation: 'Stakes keeping the operatives committed.',
        disclosureEpiphany: 'Key revelation unlocked mid-operation.',
        conclusion: 'Climactic resolution conditions.',
        scenarios: null,
        scenes: [
          {
            id: `scene-1-${stamp}`,
            title: 'Scene 1: Arrival & Reconnaissance',
            purpose: 'Establish perimeter and assess local conditions.',
            location: 'Frontier Outpost',
            rangeM: 18,
            terrainClass: 2,
            inMediaRes: false,
            recommendedProcedure: 2,
            ambient: 'Low wind across the landing pad',
            readAloud: 'Your shuttle settles onto the ferrocrete pad as sensors sweep the ridge.',
            coachTip: 'Start with a Perception or Recon check before advancing.',
            airTempC: 18,
            humidityPct: 45,
            windKmh: 12,
            localGravityG: 1.0,
            atmosphere: 'Standard breathable N2/O2',
            radiationIntensity: 0,
            disclosureClue: 'Encrypted transponder beacon log.',
            requiredChecks: [],
            hostiles: []
          }
        ]
      };
    case 'adventure_sessions':
      return {
        id: `adv-session-${stamp}`,
        title: 'New Cloud Adventure Session',
        adventureId: 'andromedian-rose',
        ownerId: currentUser?.uid || '',
        squadId: '',
        procedure: 2,
        currentMilestoneIndex: 0,
        elapsedHours: 0,
        status: 'active',
        isPublic: false
      };
    case 'stars':
      return {
        id: `star-custom-${stamp}`,
        name: 'New Star System',
        category: 'Custom Astrographic Entry',
        counterpart: 'Catalog Reference',
        constellation: 'Centaurus',
        quadrant: 'C27-2',
        quadrantLetter: 'C',
        spectralClass: 'G2 V',
        realSpectralClass: 'G2 V',
        distFromSolLy: 12.5,
        x: 5.0,
        y: -4.0,
        z: 10.7,
        raHours: 12.0,
        decDeg: -20.0,
        alignment: 'Independent Frontier',
        notes: 'Surveyed frontier system.',
        aliases: []
      };
    case 'dossiers':
      return {
        id: `planet-custom-${stamp}`,
        planet: 'New Colony World',
        system: 'Sol',
        counterpart: 'Sol',
        species: 'Humans / Colonists',
        gravityG: 1.0,
        distFromSolLy: 10.0,
        climate: 'Temperate Nitrogen-Oxygen',
        government: 'PSF Colonial Council',
        capital: 'Landing Port Alpha',
        summary: 'Frontier world dossier.'
      };
    case 'life_events':
      return {
        id: `life-event-${stamp}`,
        title: 'Custom Environmental Trial',
        shortLabel: 'Custom Trial',
        citation: 'Chapter 2 • Table #2.1 Resolution',
        description: 'Custom Character Life environmental or operational skill check.'
      };
    case 'weapons':
      return {
        id: `weaponCustom${stamp}`,
        name: 'Custom Laser Carbine',
        wepDif: 62,
        wepMod: 135,
        maxAmmo: 24,
        apCost: 3,
        type: 'laser',
        sightless: false,
        sensory: 'a focused cyan laser pulse',
        smell: 'ionized ozone'
      };
    case 'armors':
      return {
        id: `armorCustom${stamp}`,
        name: 'Custom Tactical Suit',
        soak: 8,
        laserReflect: false,
        covers: ['upperTorso', 'midTorso', 'lowerTorso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']
      };
    case 'doctrines':
      return {
        id: `doctrine_${stamp}`,
        label: 'Custom Tactical Doctrine',
        shortLabel: 'Custom',
        preferredStance: 'coverQuarter',
        targetPriority: 'highest_threat',
        summary: 'Custom autonomous aiPC squad behavior profile.'
      };
    case 'users':
    default:
      return {
        uid: `user-${stamp}`,
        displayName: 'Registered Agent',
        email: '',
        photoURL: '',
        isAnonymous: false,
        emailVerified: true,
        providerIds: ['password']
      };
  }
}
