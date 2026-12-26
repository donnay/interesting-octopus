import {
  ARMORS,
  normalizeSpeciesName,
  RACES,
  spawnCombatant,
  WEAPONS
} from '../../mcp-combat/src/engine/index.js';
import type {
  AlertnessKey,
  ArmorId,
  CanonicalSpeciesName,
  Combatant,
  EncounterState,
  ProcedureTier,
  SegmentKey,
  StanceKey,
  WeaponId
} from '../../mcp-combat/src/engine/types.js';
import {
  awardOrSpendPerformancePoints,
  calcEncumbranceEfficiency,
  calcPerceivedHeatTempC,
  getCharacterMetrics,
  lookupTable2_10Heat
} from './characterLife.js';
import { chargenCreateCharacter, hydrateCharacter } from './chargen.js';
import { createDiceRoller } from './dice.js';
import { inferDefaultAiDoctrine, normalizeAiDoctrine, normalizeControlMode } from './doctrines.js';
import { RACIAL_AVERAGES } from './tables/chargenTables.js';
import type {
  AdventureFormulaMilestone,
  AdventureNpcSpec,
  AdventureSessionState,
  AiDoctrineId,
  CharacterRecord,
  ControlMode,
  MathAudit,
  SquadMemberRecord,
  SquadRecord
} from './types.js';

export const ADVENTURE_HANDOFF_STORAGE_KEY = 'caudex_adventure_handoff';
export const ACTIVE_ADVENTURE_CONTEXT_KEY = 'caudex_active_context';

/**
 * Built-in Canonical Squads so unauthenticated visitors or tables without saved teams
 * can immediately run Adventure Setup -> Scene Launch -> Combat Wizard & Character Life.
 */
export const STARTER_TEAMS: SquadRecord[] = [
  {
    id: 'starter-rose-escort',
    name: 'Andromedian Rose Escort Squad',
    purpose: 'Protect Princess Agina Jerado and uncover the Quito Skyhook kidnapping plot.',
    isStarter: true,
    isPublic: true,
    formationDate: '2219-06-14',
    members: [
      {
        characterId: 'starter-nixole',
        id: 'starter-nixole',
        name: 'Nixole',
        raceKey: 'lowkaa',
        sex: 'Female',
        controlMode: 'pc',
        occupationName: 'Investigator (CCOP Field Agent)',
        vitals: { age: 21, occupationName: 'Investigator (CCOP Field Agent)', wealth: 820 },
        attributes: { ps: 55, ag: 63, co: 43, pr: 49, ws: 55, it: 58, mc: 56, in: 52 },
        secondaryStats: { aim: 57, brawl: 52, move: 53 },
        defaultWeaponId: 'stingRay',
        defaultArmorId: 'vacSuit',
        defaultAlertness: 'Combat',
        weaponsNotes: 'CCOP Sting Ray Dissolving Dart Pistol (8 darts)'
      },
      {
        characterId: 'starter-alann',
        id: 'starter-alann',
        name: 'Alann',
        raceKey: 'human',
        sex: 'Male',
        controlMode: 'aiPC',
        aiDoctrine: 'vanguard',
        aiPersona: 'Bold frontier scout; lays down Storm SMG suppressive fire to shield Princess Agina and Nixole.',
        occupationName: 'Explorer (Scout)',
        vitals: { age: 23, occupationName: 'Explorer (Scout)', wealth: 740 },
        attributes: { ps: 58, ag: 58, co: 54, pr: 52, ws: 58, it: 67, mc: 67, in: 55 },
        secondaryStats: { aim: 64, brawl: 56, move: 57 },
        defaultWeaponId: 'stormHvlcmg',
        defaultArmorId: 'armoredVest',
        defaultAlertness: 'Combat',
        weaponsNotes: 'Storm HVLCMG ISO.CLN Caseless SMG'
      },
      {
        characterId: 'starter-jelan',
        id: 'starter-jelan',
        name: 'Dr. Jelan',
        raceKey: 'eebek',
        sex: 'Other',
        controlMode: 'aiPC',
        aiDoctrine: 'medic_support',
        aiPersona: 'Calm Eebek physician communicating via ULF transceiver; prioritizes immediate triage and non-lethal Screamer fire.',
        occupationName: 'Specialist (Medic)',
        vitals: { age: 44, occupationName: 'Specialist (Medic)', wealth: 1150 },
        attributes: { ps: 68, ag: 38, co: 280, pr: 40, ws: 62, it: 60, mc: 58, in: 60 },
        secondaryStats: { aim: 52, brawl: 96, move: 125 },
        defaultWeaponId: 'screamer',
        defaultArmorId: 'vacSuit',
        defaultAlertness: 'Focused',
        weaponsNotes: 'Screamer Sonic Stunner + Medkit & Grim Reaper Bio-Unit'
      }
    ]
  },
  {
    id: 'starter-icarus-away',
    name: 'E.S. Icarus Away Team',
    purpose: 'Poly Solar Foundation reconnaissance & rescue complement aboard Eclipse Cruiser E.S. Icarus.',
    isStarter: true,
    isPublic: true,
    formationDate: '2220-03-02',
    members: [
      {
        characterId: 'starter-ammondur',
        id: 'starter-ammondur',
        name: 'Ammon-dur',
        raceKey: 'eebek',
        sex: 'Male',
        controlMode: 'pc',
        occupationName: 'P.S.F. Security Officer',
        vitals: { age: 48, occupationName: 'P.S.F. Security Officer', wealth: 890 },
        attributes: { ps: 80, ag: 40, co: 292, pr: 40, ws: 78, it: 79, mc: 67, in: 50 },
        secondaryStats: { aim: 62, brawl: 137, move: 53 },
        defaultWeaponId: 'policeLaser',
        defaultArmorId: 'armoredVest',
        defaultAlertness: 'Alert',
        weaponsNotes: 'Laser Rifle / Police Laser Carbine & Knife'
      },
      {
        characterId: 'starter-yashiro',
        id: 'starter-yashiro',
        name: 'Akido Yashiro',
        raceKey: 'human',
        sex: 'Male',
        controlMode: 'aiPC',
        aiDoctrine: 'cautious_recon',
        aiPersona: 'Cool-headed P.S.F. pilot; calls vector angles and lines up disciplined Autolaser shots from cover.',
        occupationName: 'Explorer (Pilot)',
        vitals: { age: 27, occupationName: 'Explorer (Pilot)', wealth: 780 },
        attributes: { ps: 53, ag: 70, co: 75, pr: 75, ws: 76, it: 78, mc: 76, in: 56 },
        secondaryStats: { aim: 75, brawl: 66, move: 66 },
        defaultWeaponId: 'autolaser',
        defaultArmorId: 'vacSuit',
        defaultAlertness: 'Expecting',
        weaponsNotes: 'Autolaser Pistol & Standard P.S.F. VAC Suit'
      },
      {
        characterId: 'starter-kant',
        id: 'starter-kant',
        name: 'Shurru Kant',
        raceKey: 'eebek',
        sex: 'Female',
        controlMode: 'aiPC',
        aiDoctrine: 'medic_support',
        aiPersona: 'Eebek Medical Officer; keeps constant biometric watch on the away team and administers field triage.',
        occupationName: 'Medical Officer',
        vitals: { age: 39, occupationName: 'Medical Officer', wealth: 1080 },
        attributes: { ps: 67, ag: 45, co: 263, pr: 60, ws: 68, it: 90, mc: 90, in: 57 },
        secondaryStats: { aim: 75, brawl: 125, move: 57 },
        defaultWeaponId: 'autolaser',
        defaultArmorId: 'vacSuit',
        defaultAlertness: 'Focused',
        weaponsNotes: 'Laser Pistol & P.S.F. Trauma Kit'
      },
      {
        characterId: 'starter-villmoot',
        id: 'starter-villmoot',
        name: 'Prof. Villmoot',
        raceKey: 'vjespere',
        sex: 'Male',
        controlMode: 'aiPC',
        aiDoctrine: 'cautious_recon',
        aiPersona: 'Pacifist Vjesperé xenobiologist; abhors lethal violence, relies on Screamer stunners, and spots ecological hazards.',
        occupationName: 'Specialist (Biological / Ecological)',
        vitals: { age: 52, occupationName: 'Specialist (Biological / Ecological)', wealth: 960 },
        attributes: { ps: 92, ag: 107, co: 127, pr: 71, ws: 87, it: 90, mc: 91, in: 90 },
        secondaryStats: { aim: 96, brawl: 99, move: 90 },
        defaultWeaponId: 'screamer',
        defaultArmorId: 'vacSuit',
        defaultAlertness: 'Cautious',
        weaponsNotes: 'Non-lethal Sonic Conk / Screamer Stunner'
      }
    ]
  },
  {
    id: 'starter-carakuss-watch',
    name: 'Carakuss Camp Watch',
    purpose: 'Perimeter watch team on the frontier moon of Carakuss under three fading red moons.',
    isStarter: true,
    isPublic: true,
    formationDate: '2218-11-08',
    members: [
      {
        characterId: 'nixole',
        id: 'nixole',
        name: 'Nixole',
        raceKey: 'lowkaa',
        sex: 'Female',
        controlMode: 'pc',
        occupationName: 'Freelance / CCOP Investigator',
        vitals: { age: 21, occupationName: 'Freelance / CCOP Investigator', wealth: 820 },
        attributes: { ps: 55, ag: 63, co: 43, pr: 49, ws: 55, it: 54, mc: 54, in: 50 },
        secondaryStats: { aim: 57, brawl: 52, move: 53 },
        defaultWeaponId: 'stingRay',
        defaultArmorId: 'vacSuit',
        defaultAlertness: 'Focused',
        weaponsNotes: 'CCOP Sting Ray Pistol & Standard VAC Suit'
      },
      {
        characterId: 'ktchk',
        id: 'ktchk',
        name: "K'tchk",
        raceKey: 'aracnian_blue',
        sex: 'Male',
        controlMode: 'aiPC',
        aiDoctrine: 'cautious_recon',
        aiPersona: 'Blue Aracnian scout with 345 AG hyper-reflexes; flanks ambushers from cover with chittering precision.',
        occupationName: 'Explorer (Scout)',
        vitals: { age: 29, occupationName: 'Explorer (Scout)', wealth: 640 },
        attributes: { ps: 65, ag: 345, co: 145, pr: 170, ws: 60, it: 50, mc: 49, in: 55 },
        secondaryStats: { aim: 148, brawl: 182, move: 185 },
        defaultWeaponId: 'autolaser',
        defaultArmorId: 'none',
        defaultAlertness: 'Sleeping',
        weaponsNotes: 'Autolaser Pistol'
      }
    ]
  }
];

export interface AdventureSceneDefinition {
  id: string;
  title: string;
  purpose: string;
  location: string;
  schematicImage?: string;
  schematicCaption?: string;
  rangeM: number;
  terrainClass: number;
  inMediaRes: boolean;
  recommendedProcedure: 1 | 2 | 3;
  ambient: string;
  sight?: string;
  sound?: string;
  smell?: string;
  readAloud: string;
  coachTip?: string;
  airTempC: number;
  humidityPct: number;
  windKmh: number;
  localGravityG: number;
  atmosphere: string;
  radiationIntensity: number;
  disclosureClue: string;
  requiredChecks: Array<{
    type: 'attribute' | 'skill' | 'encumbrance' | 'heat' | 'aging' | 'combat';
    label: string;
    statOrSkill: string;
    category?: 'ATTR' | 'COM' | 'LANG' | 'NON-TECH' | 'SCI' | 'SOCIO-SCI' | 'TECH' | 'XENO';
    adversity?: number;
    procedure?: 1 | 2 | 3;
  }>;
  hostiles: AdventureNpcSpec[];
}

export interface AdventureScenarioDefinition {
  id: string;
  label: string;
  summary: string;
  recommendedProcedure: 1 | 2 | 3;
}

export type AdventureFormat = 'standard' | 'mini_zine' | 'digital_tape';
export type AdventureVisibility = 'draft' | 'private' | 'pending_review' | 'published';

export interface AdventureCatalogEntry {
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  format?: AdventureFormat;
  isCanon?: boolean;
  visibility?: AdventureVisibility;
  ownerUid?: string | null;
  ownerEmail?: string | null;
  tapeSlug?: string | null;
  zineUrl?: string | null;
  pdfUrl?: string | null;
  qrAidUrl?: string | null;
  o2ClockNote?: string | null;
  moduleUrl: string;
  image: string;
  imageAlt: string;
  difficulty: string;
  themeThesis: string;
  lure: string;
  motivation: string;
  disclosureEpiphany: string;
  conclusion: string;
  scenarios: AdventureScenarioDefinition[] | null;
  scenes: AdventureSceneDefinition[];
}

/**
 * Canonical Genesis Adventures & Formula Approach Milestones derived from Caudex Regulum modules.
 */
export const ADVENTURES_CATALOG: AdventureCatalogEntry[] = [
  {
    id: 'andromedian-rose',
    title: 'The Andromedian Rose',
    subtitle: 'Kidnapping, High-DWarp Intrigue & Corporate Conspiracies (Quito -> Minarus)',
    summary:
      'Princess Agina Jerado dives into your vacuum tube car at Quito Skyhook to escape Corporate Loyalist kidnappers. Protect her across street ambushes, a 100,000-Dit bounty tavern brawl, Docking Bay 7, and an arms dealer warehouse before the Two Moons Joining ceremony.',
    moduleUrl: '/regulum/adventures/andromedianrose/index.html',
    image: '/images/Uni-ARoseFlight-thumb.webp',
    imageAlt: 'The High-DWarp luxury yacht Andromedian Rose in flight',
    difficulty: 'Introductory -> Standard',
    themeThesis:
      'Power politics mask corporate treason: ordinary travelers become the decisive fulcrum between royal succession and an interstellar kidnapping plot.',
    lure:
      'A royal fugitive and her droid tumble straight into your closed vacuum tube car at Quito Skyhook milliseconds before Corporate Loyalist gunfire.',
    motivation:
      'Clear your squad from a 100,000-dit false kidnapping frame, safeguard Princess Agina, and trace the black-market weapons funding the conspiracy.',
    disclosureEpiphany:
      'Arms Dealer manifests prove both King P’han Jerado’s palace guard and Corporate Loyalist raiders are drawing serialized Military Laser Rifles from the same Minarus warehouse.',
    conclusion:
      'Present the decoded shipping manifests and Sphere Sentry 9-digit override logs to the Two Moons Joining convocation, restoring Princess Agina’s freedom and clearing the bounty.',
    scenarios: null,
    scenes: [
      {
        id: 'skyhook-tubecar',
        title: 'Scene 1: Quito Skyhook & Vacuum Tube Car',
        purpose: 'Little Accomplishment #1: Survive the sudden Tube-Car breach In Media Res and spirit Princess Agina clear of Quito Skyhook.',
        location: 'Quito Skyhook Concourse -> Sub-Mountain Tube Terminal',
        schematicImage: '/images/Uni-ARoseFlight-thumb.webp',
        schematicCaption: 'Quito Skyhook upper concourse & departing Andromedian Rose flight profile',
        rangeM: 6,
        terrainClass: 0,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Quito Skyhook Concourse • Hissing Airlocks & Vacuum-Tube Hum',
        readAloud:
          'Tube-car doors slide shut across the Quito Skyhook concourse just as a woman in a flowing golden gown and her companion droid dive through the gap. Outside the tinted canopy, two towering Corporate Loyalist bodyguards hammer against the depressurizing hull—then cut through the emergency override lock.',
        coachTip:
          'Starts In Media Res at close deck range (Terrain Class 0). Skip Surprise and go straight to Step 2 Primary Attack!',
        airTempC: 21,
        humidityPct: 40,
        windKmh: 0,
        localGravityG: 1.0,
        atmosphere: 'Pressurized Concourse (0.98 atm O2/N2)',
        radiationIntensity: 0,
        disclosureClue:
          'Guard Alpha carries an encrypted Quito Skyhook Mag-Tube override key stamped with a Minarus Arms Guild crest.',
        requiredChecks: [
          {
            type: 'combat',
            label: 'Repel Corporate Loyalist Breach',
            statOrSkill: 'AIM / Autolaser',
            category: 'COM',
            adversity: 0,
            procedure: 2
          },
          {
            type: 'skill',
            label: 'Seal Tube-Car Mag-Lock Override',
            statOrSkill: 'Electronic Circuits',
            category: 'TECH',
            adversity: 15,
            procedure: 2
          }
        ],
        hostiles: [
          {
            id: 'loyalist-guard-1',
            name: 'Corporate Loyalist Guard Alpha',
            role: 'Kidnapping Enforcer',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'autolaser',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'standing'
          },
          {
            id: 'loyalist-guard-2',
            name: 'Corporate Loyalist Guard Beta',
            role: 'Kidnapping Enforcer',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Krane',
            weaponId: 'policeLaser',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'standing'
          }
        ]
      },
      {
        id: 'majestic-hotel',
        title: 'Scene 2: Hotel The Majestic — Room Ambush',
        purpose: 'Little Accomplishment #2: Hold the safehouse suite and decipher why mercenaries know Agina’s orbital transponder code.',
        location: 'Seedy Quito District • Fourth-Floor Suite',
        schematicImage: '/images/Uni-ARoseFlight-thumb.webp',
        schematicCaption: 'Princess Agina sanctuary route from The Majestic toward Quito Bay',
        rangeM: 5,
        terrainClass: 1,
        inMediaRes: false,
        recommendedProcedure: 2,
        ambient: 'Flickering Neon • Stale Disinfectant & Rain on Shuttered Windows',
        readAloud:
          'Peeling paint and stained wallpaper crowd the dimly lit 10-dit suite at The Majestic while neon glare bleeds through shuttered slats. Faint footfalls pause outside the stairwell door as a laser cutter begins chewing through the lock bolt.',
        coachTip:
          'Run Step 1 Surprise to see if your squad spots the breachers before they storm the doorway!',
        airTempC: 24,
        humidityPct: 75,
        windKmh: 8,
        localGravityG: 1.0,
        atmosphere: 'Standard Terran Colony Air',
        radiationIntensity: 0,
        disclosureClue:
          'The Syndicate Flanker carries a Minarus VidScreen broadcast cue-sheet timed 20 minutes before King P’han Jerado goes on air.',
        requiredChecks: [
          {
            type: 'attribute',
            label: 'Detect Corridor Laser Cutter Over Hum',
            statOrSkill: 'PR',
            category: 'ATTR',
            adversity: 10,
            procedure: 2
          }
        ],
        hostiles: [
          {
            id: 'hotel-raider-1',
            name: 'Syndicate Breacher',
            role: 'Arms-Dealer Hireling',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'policeLaser',
            armorId: 'armoredVest',
            alertness: 'Expecting',
            stance: 'coverQuarter'
          },
          {
            id: 'hotel-raider-2',
            name: 'Syndicate Flanker',
            role: 'Sleeves-Up Enforcer',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'wristLaser',
            armorId: 'none',
            alertness: 'Expecting',
            stance: 'standing'
          }
        ]
      },
      {
        id: 'minarus-bar',
        title: 'Scene 3: The Bar — 100,000 Dit Bounty Brawl',
        purpose: 'Little Accomplishment #3: Escape The Bar after the 3-D VidScreen frames the party for a 100,000-dit bounty.',
        location: 'Lower City Tavern • Dance Floor & VidScreen Lounge',
        schematicImage: '/images/ARose-BarPlan-Medium.webp',
        schematicCaption:
          'Canonical floorplan of The Bar showing swinging entrance doors, dance floor, tables, and coat check',
        rangeM: 4.5,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: 'Thumping Bass • Spilled Spirits & Ozone Static from 3-D VidScreen',
        readAloud:
          'Bass vibrates through the tavern tables as a breaking 3-D news broadcast flashes doctored footage accusing your squad of kidnapping Princess Agina—followed by King P’han Jerado offering a 100,000-dit bounty. Across the dance floor, chairs scrape backward as three armed patrons reach for concealed sidearms.',
        coachTip:
          'Remember weapons were checked at the door unless smuggled! Procedure 1 (Space Opera) keeps a chaotic tavern brawl brisk and cinematic.',
        airTempC: 27,
        humidityPct: 68,
        windKmh: 0,
        localGravityG: 1.0,
        atmosphere: 'Stale Tavern Interior (Elevated CO2 / Haze)',
        radiationIntensity: 0,
        disclosureClue:
          'Tavern Sharpshooter drops a Docking Bay 7 clearance chit naming “Arms Dealer Warehouse #9”.',
        requiredChecks: [
          {
            type: 'skill',
            label: 'Fast-Talk Coat Check or Brawl Through Bar Crowd',
            statOrSkill: 'Persuasion / Diplomacy',
            category: 'SOCIO-SCI',
            adversity: 20,
            procedure: 1
          }
        ],
        hostiles: [
          {
            id: 'bounty-patron-1',
            name: 'Bounty Patron (Table 3)',
            role: 'Greedy Opportunist',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'wristLaser',
            armorId: 'none',
            alertness: 'Combat',
            stance: 'coverQuarter'
          },
          {
            id: 'bounty-patron-2',
            name: 'Dockside Brawler',
            role: 'Barfly Tough',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Faborian',
            weaponId: 'laserSword',
            armorId: 'none',
            alertness: 'Combat',
            stance: 'standing'
          },
          {
            id: 'bounty-patron-3',
            name: 'Tavern Sharpshooter',
            role: 'Smuggled-Pistol Merc',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'autolaser',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'coverHalf'
          }
        ]
      },
      {
        id: 'docking-bay-rose',
        title: 'Scene 4: Docking Bay & The Andromedian Rose',
        purpose: 'Little Accomplishment #4: Breach Docking Bay 7 blockade and seize the High-DWarp luxury yacht.',
        location: 'Quito / Minarus Docking Bay 7 Ramp',
        schematicImage: '/images/ARose-floorplan-Small.webp',
        schematicCaption: 'Deck plan of the High-DWarp luxury starship Andromedian Rose',
        rangeM: 12,
        terrainClass: 3,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Wailing Klaxons • Cooling Fuel Vapor & Mag-Lift Crates',
        readAloud:
          'Warning klaxons wail across Docking Bay 7 as the luxury airlock of the Andromedian Rose cycles open! Cargo crates offer scattered cover 12 meters from the boarding ramp while Syndicate gunmen and an automated bio-sensor Sphere Sentry converge to block takeoff.',
        coachTip:
          'Floating Sphere Sentries have no legs or head segments (Table #3.3.3 targets Upper/Mid Torso only) and obey a 9-digit deactivation code.',
        airTempC: 19,
        humidityPct: 35,
        windKmh: 15,
        localGravityG: 1.0,
        atmosphere: 'Open Starport Apron',
        radiationIntensity: 1,
        disclosureClue:
          'Boarding logs on the Andromedian Rose bridge link its High-DWarp telemetry to the Minarus Converted Spacecraft Shop.',
        requiredChecks: [
          {
            type: 'skill',
            label: 'Override Sphere Sentry 9-Digit Code / Spool DWarp Core',
            statOrSkill: 'Computer Programming / Tech',
            category: 'TECH',
            adversity: 25,
            procedure: 2
          }
        ],
        hostiles: [
          {
            id: 'ruffian-alpha',
            name: 'Syndicate Enforcer Alpha',
            role: 'Type I Syndicate Enforcer',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'policeLaser',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'coverQuarter'
          },
          {
            id: 'sphere-bay7',
            name: 'Floating Sphere Sentry',
            role: '12cm Bio-Sensor Turret (9-Digit Code)',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Sentry Construct',
            weaponId: 'sphereBeam',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'standing'
          }
        ]
      },
      {
        id: 'arms-warehouse',
        title: "Scene 5: The Arms Dealer's Warehouse",
        purpose: 'Climax & Epiphany: Infiltrate the converted spacecraft shop and uncover the dual-faction weapons ledger.',
        location: 'Converted Spacecraft Shop • Room 2 & Shop Floor',
        schematicImage: '/images/ARose-Warehouse-plan-Medium.webp',
        schematicCaption:
          'Warehouse layout showing Customer Waiting Area (#2), Offices (#1, #3–#6), and Shop Floor (#9)',
        rangeM: 9,
        terrainClass: 3,
        inMediaRes: false,
        recommendedProcedure: 3,
        ambient: 'Grease-Soaked Pits • Stale Machine Odor & Overhead Thermal Turret Hum',
        readAloud:
          'Across the converted repair shop floor, stacked crates of illicit Military Laser Rifles bear shipments meant for both the King and the Corporate Loyalists. Above the south-east corner of the waiting room ceiling, a red thermal-tracking lens pivots onto your heat signatures.',
        coachTip:
          'Hardcore Procedure 3 shines here: watch for the thermal Sphere Gun trigger (PR -30 / AG check) and crates giving 1/4–1/2 cover.',
        airTempC: 26,
        humidityPct: 45,
        windKmh: 0,
        localGravityG: 1.0,
        atmosphere: 'Enclosed Machine Shop (Grease & Ozone)',
        radiationIntensity: 0,
        disclosureClue:
          'Office #4 safe contains signed dual invoices from both Royal Palace agents and Corporate Loyalists.',
        requiredChecks: [
          {
            type: 'attribute',
            label: 'Evade Thermal Sphere Gun Trigger',
            statOrSkill: 'AG',
            category: 'ATTR',
            adversity: 30,
            procedure: 3
          }
        ],
        hostiles: [
          {
            id: 'warehouse-sphere',
            name: 'Ceiling Thermal Sphere Gun',
            role: 'Heat-Seeking Sentry Construct',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Sentry Construct',
            weaponId: 'sphereBeam',
            armorId: 'armoredVest',
            alertness: 'Alert',
            stance: 'coverQuarter'
          },
          {
            id: 'arms-dealer-heavy',
            name: 'Arms Dealer Guard Chief',
            role: 'Type II Black-Market Mercenary Chief',
            npcType: 'type2_dynamic',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'fusionRifle',
            armorId: 'prismSuit',
            alertness: 'Expecting',
            stance: 'coverHalf',
            attributeOverrides: { ps: 62, ag: 58, co: 65, pr: 60 },
            persona: 'Calculating black-market captain defending the conspiracy ledger inside Prism Suit.'
          }
        ]
      }
    ]
  },
  {
    id: 'sedna-rendezvous',
    title: 'Sedna Rendezvous',
    subtitle: 'Missing Survey Vessel S.S. Racine & Aracnian Pirate Base (Beta Aquila)',
    summary:
      'Board the Eclipse-class Scout Cruiser E.S. Icarus under Captain Vandervekken and Prof. Villmoot to investigate the disappearance of S.S. Racine and L.C.M.S. Candor amid an interfering accretion disk and Aracnian pirate ambushes.',
    moduleUrl: '/regulum/adventures/sednarendezvous/index.html',
    image: '/images/ESIcarus.webp',
    imageAlt: 'Floor plan of the Eclipse-class Scout Cruiser E.S. Icarus',
    difficulty: 'Scalable (3 Canonical Scenarios)',
    themeThesis:
      'In deep frontier space, sensor blindness and resource endurance test discipline as fiercely as enemy laser fire.',
    lure:
      'Two Poly Solar Foundation vessels — S.S. Racine and L.C.M.S. Candor — vanish inside Beta Aquila’s accretion interference belt.',
    motivation:
      'Navigate the accretion anomaly aboard E.S. Icarus, fend off Aracnian corsairs, and determine the fate of the missing crews.',
    disclosureEpiphany:
      'Captured telemetry aboard Chk’o’o’ka confirms the 45-strong Aracnian garrison holds surviving S.S. Racine officers inside a shielded South Pole installation on Sedna Prime.',
    conclusion:
      'Extract surviving P.S.F. personnel and flight recorders back to Milmoth HQ before the Pirate Base garrison seals the polar shafts.',
    scenarios: [
      {
        id: 'report-run',
        label: 'Scenario 1: Report & Run',
        summary: 'Beginner reconnaissance: gather scanner telemetry on Racine & Candor and escape to Milmoth HQ.',
        recommendedProcedure: 1
      },
      {
        id: 'search-destroy',
        label: 'Scenario 2: Search & Destroy',
        summary: 'Tactical combat sanction: hunt down and neutralize the hostile Aracnian pirate ships and polar base.',
        recommendedProcedure: 2
      },
      {
        id: 'search-rescue',
        label: 'Scenario 3: Search & Rescue',
        summary: 'Hardcore rescue op: board enemy vessels & storm the South Pole Pirate Base for surviving crew.',
        recommendedProcedure: 3
      }
    ],
    scenes: [
      {
        id: 'heliopause-intercept',
        title: "Scene 1: Sedna Heliopause — K'k'to'pok Grapnel Breach",
        purpose: "Little Accomplishment #1: Repel K'k'to'pok boarding party and clear Forward Airlock #1.",
        location: 'E.S. Icarus Airlock #1 & Main Corridor',
        schematicImage: '/images/ESIcarus.webp',
        schematicCaption: 'Deck schematic of E.S. Icarus showing Bridge, Hangar, Airlocks #1/#2, and Sickbay',
        rangeM: 8,
        terrainClass: 0,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Accretion-Disk Static • Venting Corridor Air & Metallic Grapnel Clangs',
        readAloud:
          'Turbulence rocks the deck plates of E.S. Icarus as Franco DeGierres calls out from Comms that scanner clarity has dropped 75%! Heavy fusion-mining grapnel claws punch toward Forward Airlock #1 as hyperspeed Aracnian raiders prepare to storm the hull.',
        coachTip:
          'Aracnians carry colossal AG (345) and PR (170), giving huge Agility Point pools—hold tight choke points inside Icarus corridors!',
        airTempC: 12,
        humidityPct: 25,
        windKmh: 20,
        localGravityG: 0.9,
        atmosphere: 'Depressurizing Artificial Gravity Corridor',
        radiationIntensity: 3,
        disclosureClue:
          'Grapnel telemetry links the raid directly to the light cruiser Chk’o’o’ka orbiting Sedna Prime.',
        requiredChecks: [
          {
            type: 'combat',
            label: 'Defend Forward Airlock #1 Choke Point',
            statOrSkill: 'AIM / Police Laser',
            category: 'COM',
            adversity: 10,
            procedure: 2
          }
        ],
        hostiles: [
          {
            id: 'aracnian-raider-1',
            name: "K'k'to'pok Boarding Raider",
            role: 'Aracnian Mining Corsair',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Blue Aracnian',
            weaponId: 'autolaser',
            armorId: 'vacSuit',
            alertness: 'Combat',
            stance: 'coverQuarter'
          },
          {
            id: 'aracnian-raider-2',
            name: 'Aracnian Laser Cutter',
            role: 'Hull Breacher',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Blue Aracnian',
            weaponId: 'policeLaser',
            armorId: 'vacSuit',
            alertness: 'Combat',
            stance: 'standing'
          }
        ]
      },
      {
        id: 'chkoooka-boarding',
        title: "Scene 2: Boarding the Cruiser Chk'o'o'ka",
        purpose: "Little Accomplishment #2: Capture Chk'o'o'ka bridge logs revealing S.S. Racine’s landing coordinates.",
        location: "Spiaer-Class Scout Cruiser Chk'o'o'ka — Bridge & Command Deck",
        schematicImage: '/images/Chk_O_O_Ka.webp',
        schematicCaption: "Floorplan of the Aracnian Light Cruiser Chk'o'o'ka (Locations 1–10)",
        rangeM: 7,
        terrainClass: 1,
        inMediaRes: false,
        recommendedProcedure: 3,
        ambient: 'Flickering Emergency Amber • Residual Battle Smoke & Ionized Air',
        readAloud:
          "After battering the Chk'o'o'ka with laser fire, your P-41 Iguana docks against her scarred hull. Four or five surviving Aracnian bridge and gunnery crew remain entrenched behind command consoles in the dimmed control deck.",
        coachTip:
          'Reminder: If the mining ship was blown up on hit #1, bridge officers on Icarus took shrapnel—make sure injured operatives are healed via Medkit or Sickbay!',
        airTempC: 16,
        humidityPct: 20,
        windKmh: 0,
        localGravityG: 0.7,
        atmosphere: 'Smoke-Tainted Shipboard Atmosphere',
        radiationIntensity: 2,
        disclosureClue:
          "Chk'o'o'ka nav-core holds cryo-vector coordinates to the South Pole Pirate Base on Sedna Prime.",
        requiredChecks: [
          {
            type: 'skill',
            label: 'Extract Aracnian Astrogation Core',
            statOrSkill: 'Astrogation / Computer',
            category: 'TECH',
            adversity: 20,
            procedure: 3
          }
        ],
        hostiles: [
          {
            id: 'aracnian-commander',
            name: "Chk'o'o'ka Bridge Watch",
            role: 'Type II Aracnian Cruiser Officer',
            npcType: 'type2_dynamic',
            faction: 'hostile',
            race: 'Blue Aracnian',
            weaponId: 'policeLaser',
            armorId: 'prismSuit',
            alertness: 'Expecting',
            stance: 'coverHalf',
            persona: 'Disciplined Aracnian cruiser watch officer protecting navigation codes.'
          },
          {
            id: 'aracnian-gunner',
            name: 'Gunnery Bay Trooper',
            role: 'Pirate Gunner',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Blue Aracnian',
            weaponId: 'autolaser',
            armorId: 'vacSuit',
            alertness: 'Alert',
            stance: 'coverQuarter'
          }
        ]
      },
      {
        id: 'sedna-perimeter',
        title: 'Scene 3: Sedna Prime South Pole — Frozen Approach',
        purpose: 'Little Accomplishment #3: Traverse sub-zero polar terrain under light gravity and neutralize perimeter sentries.',
        location: 'Ice Ridge outside Aracnian Polar Compound',
        schematicImage: '/images/Sedna-PSF-Info.webp',
        schematicCaption: 'P.S.F. Initial Telescopic Survey & orbital parameters for the Sedna system',
        rangeM: 18,
        terrainClass: 2,
        inMediaRes: false,
        recommendedProcedure: 2,
        ambient: 'Cryogenic Wind • Ice Crystals Chiming Against VAC Helmets',
        readAloud:
          'Sub-zero frost crusts your visors across the South Polar cap of Sedna Prime. Eighteen meters ahead across wind-carved ice hummocks, the thermal vents of the buried Aracnian pirate installation vent pale steam beside two watchful sentries.',
        coachTip:
          'Open icy terrain is Class 2 (+3 mod), but 18m engagement distance makes Table #3.1 Range drop-off very noticeable—spend AP walking closer if needed!',
        airTempC: -32,
        humidityPct: 15,
        windKmh: 38,
        localGravityG: 0.72,
        atmosphere: 'Cryogenic Thin N2/Ar Exterior (VAC Suit Recommended)',
        radiationIntensity: 4,
        disclosureClue:
          'Thermal vent schematics indicate an unguarded secondary airlock shaft 40m below the ice ridge.',
        requiredChecks: [
          {
            type: 'encumbrance',
            label: 'Endure Cryogenic Polar March & Light-G Pace',
            statOrSkill: 'PS / Endurance',
            category: 'ATTR',
            adversity: 15,
            procedure: 2
          }
        ],
        hostiles: [
          {
            id: 'polar-sentry-1',
            name: 'South Pole Sentry Alpha',
            role: 'Aracnian Perimeter Guard',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Blue Aracnian',
            weaponId: 'policeLaser',
            armorId: 'vacSuit',
            alertness: 'Alert',
            stance: 'coverQuarter'
          },
          {
            id: 'polar-sentry-2',
            name: 'South Pole Sentry Beta',
            role: 'Aracnian Patrol Scout',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Blue Aracnian',
            weaponId: 'autolaser',
            armorId: 'vacSuit',
            alertness: 'Focused',
            stance: 'standing'
          }
        ]
      },
      {
        id: 'pirate-base-rescue',
        title: 'Scene 4: Aracnian Pirate Base — Detention Raid',
        purpose: 'Climax & Epiphany: Storm the subterranean cellblock and rescue surviving S.S. Racine and L.C.M.S. Candor crew.',
        location: 'Subterranean Polar Complex • Survivor Cellblock',
        schematicImage: '/images/AracnianPirateBase.webp',
        schematicCaption: 'Tactical floor plan of the Aracnian South Pole Pirate Base (45 total garrison)',
        rangeM: 10,
        terrainClass: 3,
        inMediaRes: true,
        recommendedProcedure: 3,
        ambient: 'Sub-Floor Generator Thrum • Harsher Metallic Echoes & Laser Burn',
        readAloud:
          'Bulkhead doors hiss aside inside the Aracnian Polar Base! Captured officers from the S.S. Racine and L.C.M.S. Candor crouch behind supply pallets while pirate support guards and an automated bio-laser Sphere Sentry sweep the intersection.',
        coachTip:
          'Notice Table #3.4.5 height shifts: tall Blue Aracnians (-1 Class) shoot cleanly over waist-high crates while short Mahendoshi (+3 Class, +18 profile) are very hard to hit!',
        airTempC: 10,
        humidityPct: 30,
        windKmh: 0,
        localGravityG: 0.72,
        atmosphere: 'Pressurized Subterranean Base',
        radiationIntensity: 2,
        disclosureClue:
          'Recovered P.S.F. flight logs confirm Aracnian raiders were tracking a pre-collapse survey beacon beneath Beta Aquila.',
        requiredChecks: [
          {
            type: 'combat',
            label: 'Clear Detention Intersection & Unlock Holding Cells',
            statOrSkill: 'AIM / Police Laser',
            category: 'COM',
            adversity: 20,
            procedure: 3
          }
        ],
        hostiles: [
          {
            id: 'pirate-warden',
            name: 'Pirate Cellblock Warden',
            role: 'Type II Aracnian Veteran',
            npcType: 'type2_dynamic',
            faction: 'hostile',
            race: 'Blue Aracnian',
            weaponId: 'stormHvlcmg',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'coverHalf',
            persona: 'Hardened Aracnian base warden prioritizing detention lockdown.'
          },
          {
            id: 'base-sphere-sentry',
            name: 'Detention Sphere Turret',
            role: 'Automated Security Sphere',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Sentry Construct',
            weaponId: 'sphereBeam',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'standing'
          }
        ]
      }
    ]
  },
  {
    id: 'carakuss-frontier',
    title: 'Carakuss Frontier: Dawn Ambush',
    subtitle: 'Canonical Caudex Regulum Combat Example & Jungle Extraction',
    summary:
      'Relive or test your own squad inside the signature Carakuss clearing ambush against stalking mercenary Vaughn (Fusion Rifle, AIM 67), or fight a running withdrawal through the impenetrable Class 9 Carakuss deep jungle.',
    moduleUrl: '/regulum/combat/combat-example/index.html',
    image: '/images/Adventures2.webp',
    imageAlt: 'Frontier alien vista under rising twin moons',
    difficulty: 'Canonical Rulebook Benchmark',
    themeThesis:
      'Frontier survival hinges on situational awareness before the first Fusion Rifle shot cuts through morning mist.',
    lure:
      'Cold pre-dawn mist settles over Carakuss under three fading red moons as a stalker moves inside 5.5 meters of your thermal-unit camp.',
    motivation:
      'Awaken sleeping scouts in time, survive Vaughn’s ambushing Fusion Rifle, and break through the Class 9 jungle ravine to the lander beacon.',
    disclosureEpiphany:
      'Vaughn’s encrypted contract identifies the off-world Syndicate cell shadowing every Low Kaa survey team on Carakuss.',
    conclusion:
      'Reach the ridge lander beacon with surviving squad members and intact contract telemetry.',
    scenarios: null,
    scenes: [
      {
        id: 'camp-dawn-ambush',
        title: 'Scene 1: Pre-Dawn Camp Clearing Ambush',
        purpose: 'Little Accomplishment #1: Survive Vaughn’s Surprise volley and wake sleeping watchmates at 5.5m range.',
        location: 'Carakuss Edge Clearing (5.5m, Class 3)',
        schematicImage: '/images/Adventures2.webp',
        schematicCaption: 'Carakuss camp perimeter under three sinking red moons',
        rangeM: 5.5,
        terrainClass: 3,
        inMediaRes: false,
        recommendedProcedure: 3,
        ambient: 'Carakuss Clearing • Pre-Dawn 8°C Mist • Three Red Moons Fading',
        readAloud:
          'Cold pre-dawn mist clings to the Carakuss clearing at 8°C as the planet’s three red moons sink behind the canopy. At the edge of the camp thermal-unit, silent foliage shifts 5.5 meters away as a stalking mercenary levels a Fusion Rifle.',
        coachTip:
          'Canonical benchmark scene! With a Low Kaa in 1/4 Cover (Focused) vs Vaughn (Standing, Expecting), Procedure 3 reproduces Marksmanship 61 -> 78% Base -> 15% Against -> 63% Net To-Hit.',
        airTempC: 8,
        humidityPct: 80,
        windKmh: 5,
        localGravityG: 1.0,
        atmosphere: 'Standard Oxygenated Frontier Clearing',
        radiationIntensity: 0,
        disclosureClue:
          'Vaughn’s wrist-comm holds coordinates of the Syndicate Extraction Pursuers blocking the ravine trail.',
        requiredChecks: [
          {
            type: 'combat',
            label: 'Resolve Step 1 Surprise & Counter Vaughn’s Fusion Rifle',
            statOrSkill: 'PR / AIM',
            category: 'COM',
            adversity: 15,
            procedure: 3
          }
        ],
        hostiles: [
          {
            id: 'vaughn',
            name: 'Vaughn',
            role: 'Stalking Mercenary',
            npcType: 'type2_dynamic',
            faction: 'hostile',
            race: 'Human',
            attributeOverrides: { ps: 50, ag: 50, co: 50, pr: 53 },
            weaponId: 'fusionRifle',
            armorId: 'armoredVest',
            alertness: 'Expecting',
            stance: 'standing',
            persona: 'Patient frontier mercenary who relies on pre-dawn mist and Fusion Rifle punch.'
          }
        ]
      },
      {
        id: 'deep-jungle-pursuit',
        title: 'Scene 2: Deep Carakuss Canopy Extraction',
        purpose: 'Climax & Epiphany: Break through Class 9 jungle canopy under thermal purge and reach the lander.',
        location: 'Dense Carakuss Rainforest (14m, Class 9 Terrain)',
        schematicImage: '/images/Adventures.webp',
        schematicCaption: 'Deep Carakuss jungle ravine along the extraction trail',
        rangeM: 14,
        terrainClass: 9,
        inMediaRes: true,
        recommendedProcedure: 3,
        ambient: 'Bioluminescent Spores • Sticky Foliage & Distant Predator Calls',
        readAloud:
          'Thick alien ferns whip past your shoulders as your team sprints down a misty ravine toward the lander beacon. Fourteen meters uphill, rival Syndicate jungle trackers burst out of the canopy with EE-99 Flamer and Autolaser fire.',
        coachTip:
          'Class 9 Deep Jungle adds +26 Adversity! Use Walk/Run (-5m per 1/3 AP) or Aiming from Steadied cover to cut down the penalty.',
        airTempC: 33,
        humidityPct: 92,
        windKmh: 2,
        localGravityG: 1.0,
        atmosphere: 'Dense Spore-Rich Jungle Canopy',
        radiationIntensity: 0,
        disclosureClue:
          'Tracking transponders aboard the Faborian scout confirm the Syndicate blockade around Carakuss Port.',
        requiredChecks: [
          {
            type: 'encumbrance',
            label: 'Sprint Through Class 9 Jungle Under Heat Strain',
            statOrSkill: 'MOVE / Endurance',
            category: 'ATTR',
            adversity: 26,
            procedure: 3
          }
        ],
        hostiles: [
          {
            id: 'jungle-tracker-1',
            name: 'Carakuss Flamer Specialist',
            role: 'Syndicate Pursuer',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'ee99Flamer',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'standing'
          },
          {
            id: 'jungle-tracker-2',
            name: 'Faborian Canopy Stalker',
            role: 'Syndicate Tracker',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Faborian',
            weaponId: 'autolaser',
            armorId: 'vacSuit',
            alertness: 'Combat',
            stance: 'coverQuarter'
          }
        ]
      }
    ]
  },
  {
    id: 'tape-01-zine',
    title: 'Zine 01: Dead Signal at Sedna',
    subtitle: '2.5-Hr Printable 4-Page US Letter Zine • 4 Pre-Gen Crew + O₂ Clock',
    summary:
      'Printable 4-page tabletop zine set aboard E.S. Icarus at the Sedna fringe. Investigate the blackened wreckage of L.C.M.S. Condor, board the drifting survey vessel E.S. Racine under a 24-tick O₂ clock, and extract its black box before pirate scavengers seal the airlock.',
    format: 'mini_zine',
    isCanon: false,
    visibility: 'published',
    zineUrl: '/regulum/adventures/zines/dead-signal-at-sedna/',
    pdfUrl: '/downloads/zines/genesis_zine_01_dead_signal_at_sedna.pdf',
    qrAidUrl: '/play/',
    o2ClockNote: '24-tick O₂ survival clock; every failed roll or hull breach costs 1–2 ticks.',
    moduleUrl: '/regulum/adventures/zines/dead-signal-at-sedna/',
    image: '/images/ESIcarus.webp',
    imageAlt: 'Eclipse-class cruiser E.S. Icarus schematic for Zine 01',
    difficulty: 'Introductory • One-Shot Zine',
    themeThesis: 'Hard-vacuum industrial survival where every roll and breath counts.',
    lure: 'Flash Override from Milmoth Sector Command: E.S. Racine and L.C.M.S. Condor are 14 days overdue at Sedna.',
    motivation: 'Recover the Racine black box before oxygen runs dry or pirate boarders strip the core.',
    disclosureEpiphany: 'The Condor was ambushed by precision pirate railguns—and the Racine SOS is an active salvage trap.',
    conclusion: 'Escape via the P-41 Iguana shuttle with the black box intact and outrun the pirate pursuit.',
    scenarios: null,
    scenes: [
      {
        id: 'tape01-act1-bridge',
        title: 'Act I: Bridge SOS & Condor Wreckage',
        purpose: 'Decrypt the Racine SOS carrier wave and plot a clean docking vector through Condor debris.',
        location: 'E.S. Icarus Bridge / Sedna-IVb Orbit',
        rangeM: 25,
        terrainClass: 1,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: 'Sodium-amber CRT hum and clattering tight-beam printer',
        sight: 'The blackened ribcage of L.C.M.S. Condor tumbling past the viewport.',
        sound: 'Faint repeating SOS carrier pulse crackling over the comm speaker.',
        smell: 'Warm ozone and recycled cabin air.',
        readAloud:
          'E.S. Icarus drops out of Delta-Warp at the Sedna fringe. Through the optical array, the Condor is a blackened hull ribcage—and the Racine drifts dark near Sedna-IVb, pulsing a faint SOS.',
        airTempC: 20,
        humidityPct: 35,
        windKmh: 0,
        localGravityG: 1.0,
        atmosphere: 'Standard Shipboard N2/O2',
        radiationIntensity: 0,
        disclosureClue: 'Signal decryption reveals manual override timestamps from 36 hours ago.',
        requiredChecks: [
          { type: 'skill', label: 'Decrypt SOS Carrier Pulse', statOrSkill: 'Sensors', category: 'TECH', adversity: 0 }
        ],
        hostiles: []
      },
      {
        id: 'tape01-act2-cargo',
        title: 'Act II: Zero-G Cargo Bay Breach',
        purpose: 'Cut into the Racine zero-G cargo bay and survive the pirate scavenger ambush.',
        location: 'E.S. Racine — Zero-G Cargo Bay',
        rangeM: 14,
        terrainClass: 3,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Mag-boot thuds and frozen condensation drifting in zero-G',
        sight: 'Floating cargo crates and two pirate scavengers bracing behind bulkheads.',
        sound: 'Hissing nitrogen vents and crackling laser fire through suit comms.',
        smell: 'Burnt insulation inside your helmet seal.',
        readAloud:
          'The mag-lock seals pop with a dull thud. Beyond the airlock, the Racine cargo bay is dark, freezing, and zero-G—and red targeting pips flare from behind the strapped ore canisters.',
        airTempC: -40,
        humidityPct: 0,
        windKmh: 0,
        localGravityG: 0.0,
        atmosphere: 'Hard Vacuum (Vacc Suit Required)',
        radiationIntensity: 1,
        disclosureClue: 'Pirate comm chatter confirms a second boarding team cutting into the bridge.',
        requiredChecks: [
          { type: 'combat', label: 'Clear Zero-G Cargo Bay', statOrSkill: 'Combat', procedure: 2 }
        ],
        hostiles: [
          {
            id: 'tape01-pirate-1',
            name: 'Sedna Pirate Scavenger',
            role: 'Zero-G Boarder',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'autolaser',
            armorId: 'vacSuit',
            alertness: 'Combat',
            stance: 'coverQuarter'
          }
        ]
      },
      {
        id: 'tape01-act3-extraction',
        title: 'Act III: Black Box Extraction & Shuttle Burn',
        purpose: 'Pull the Racine flight recorder from the reactor spine and burn clear aboard the P-41 Iguana.',
        location: 'E.S. Racine Bridge & P-41 Iguana Airlock',
        rangeM: 12,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Klaxon pulses and failing reactor coolant pumps',
        sight: 'Amber emergency strobes reflecting off the black-box housing as bulkheads buckle.',
        sound: 'Groaning titanium ribs and pirate plasma cutters chewing through the aft hatch.',
        smell: 'Acrid suit scrubber exhaust as O₂ ticks drop into the red.',
        readAloud:
          'The black box is locked into the forward console—and the Racine’s backup batteries are dying. Behind you, plasma sparks spit through the aft bulkhead as the pirate cutter closes in.',
        airTempC: -20,
        humidityPct: 0,
        windKmh: 0,
        localGravityG: 0.0,
        atmosphere: 'Depressurizing Hull',
        radiationIntensity: 2,
        disclosureClue: 'The flight recorder contains the pirate fleet’s hidden Delta-Warp relay coordinates.',
        requiredChecks: [
          { type: 'skill', label: 'Hot-Start P-41 Iguana Shuttle', statOrSkill: 'Piloting', category: 'TECH', adversity: 10 }
        ],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-02-zine',
    title: 'Zine 02: The Andromedian Rose',
    subtitle: '2.5-Hr Printable 4-Page US Letter Zine • Quito Skyhook Extraction',
    summary:
      'Printable 4-page tabletop zine adaptation of The Andromedian Rose. Escort Princess Agina Jerado from the Quito Skyhook vacuum tube ambush through the 100,000-Dit bounty tavern brawl to Docking Bay 7 before Corporate Loyalists lock down the orbital lift.',
    format: 'mini_zine',
    isCanon: false,
    visibility: 'published',
    zineUrl: '/regulum/adventures/zines/the-andromedian-rose/',
    pdfUrl: '/downloads/zines/genesis_zine_02_the_andromedian_rose.pdf',
    qrAidUrl: '/play/',
    o2ClockNote: '18-tick Lockdown Clock until Corporate Loyalists seal Quito Docking Bay 7.',
    moduleUrl: '/regulum/adventures/zines/the-andromedian-rose/',
    image: '/images/Uni-ARoseFlight-thumb.webp',
    imageAlt: 'The Andromedian Rose luxury yacht for Zine 02',
    difficulty: 'Introductory • One-Shot Zine',
    themeThesis: 'High-velocity urban extraction and corporate espionage under a ticking lockdown clock.',
    lure: 'A fugitive royal dives into your Quito Skyhook tube car seconds before armed kidnappers open fire.',
    motivation: 'Keep Princess Agina alive and clear the planetary customs cordon before the Two Moons Joining.',
    disclosureEpiphany: 'The local syndicate Boss is bankrolling pirate raids to sabotage the royal treaty.',
    conclusion: 'Breach Docking Bay 7, launch aboard the Andromedian Rose, and jump to Minarus.',
    scenarios: null,
    scenes: [
      {
        id: 'tape02-act1-tube',
        title: 'Act I: Quito Skyhook Tube Ambush',
        purpose: 'Shield Princess Agina and break clear of the Corporate Loyalist hit team.',
        location: 'Quito Skyhook Vacuum Tube Platform',
        rangeM: 16,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Pneumatic mag-train whine and panicked commuter shouts',
        sight: 'Shattered glass partitions and three Loyalist gunmen fanning across the concourse.',
        sound: 'Crackling stun-bolts and screeching platform security shutters.',
        smell: 'Ozone and hot brake dust.',
        readAloud:
          'The vacuum tube doors hiss open and a breathless woman in torn royal silk dives behind your luggage—just as three suited Corporate Loyalists level autolasers down the concourse.',
        airTempC: 22,
        humidityPct: 50,
        windKmh: 5,
        localGravityG: 1.0,
        atmosphere: 'Standard Earth Breathable',
        radiationIntensity: 0,
        disclosureClue: 'A dropped Loyalist comm-slate bears Docking Bay 7 clearance codes.',
        requiredChecks: [
          { type: 'combat', label: 'Repel Platform Hit Team', statOrSkill: 'Combat', procedure: 2 }
        ],
        hostiles: [
          {
            id: 'tape02-loyalist-1',
            name: 'Corporate Loyalist Enforcer',
            role: 'Extraction Squad',
            npcType: 'type1_static',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'autolaser',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'standing'
          }
        ]
      },
      {
        id: 'tape02-act2-bay7',
        title: 'Act II: Docking Bay 7 Launch Dash',
        purpose: 'Override the gantry lockdown and lift off aboard the Andromedian Rose.',
        location: 'Quito Orbital Port — Docking Bay 7',
        rangeM: 22,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Thruster pre-heat rumble and customs alarm sirens',
        sight: 'Blast doors descending over the launch pit while security skiffs converge.',
        sound: 'Roaring pre-ignition turbines and laser bolts ricocheting off the boarding ramp.',
        smell: 'Kerosene-grade thruster exhaust and hot steel.',
        readAloud:
          'The Andromedian Rose sits gleaming on Pad 7 with her ramp halfway up. Overhead, the blast iris begins to grind shut as armored port security rushes the gantry.',
        airTempC: 26,
        humidityPct: 45,
        windKmh: 15,
        localGravityG: 1.0,
        atmosphere: 'Standard Earth Breathable',
        radiationIntensity: 0,
        disclosureClue: 'The customs transponder was overridden from the Boss’s private penthouse.',
        requiredChecks: [
          { type: 'skill', label: 'Override Gantry Blast Iris', statOrSkill: 'Tech', category: 'TECH', adversity: 10 }
        ],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-01-digital',
    title: 'Digital Tape 01: Dead Signal at Sedna (Solo / Co-op)',
    subtitle: 'Interactive AI-Narrated 1988 CRT Survival Console • Solo + 4-Letter Co-op',
    summary:
      'Play Act I free with zero login! Command the E.S. Icarus crew (Eebek, Fenbin, Krane, Human) solo with aiPCs or invite up to 3 friends via a 4-letter ship code. Narrated live by MOTHER with zero-fudge 1:100sd & 1:10sd limb trauma math by theEngine.',
    format: 'digital_tape',
    isCanon: false,
    visibility: 'published',
    tapeSlug: 'tape-01',
    o2ClockNote: '24 O₂ ticks / 75 turn hard cap • 3 Acts • Shareable 1988 Dot-Matrix Mission Log',
    moduleUrl: '/tapes/tape-01',
    image: '/images/ESIcarus.webp',
    imageAlt: 'Digital Tape 01: Dead Signal at Sedna interactive CRT console',
    difficulty: 'Zero-Prep • Solo or Co-op',
    themeThesis: 'Playable 1988 cassette-futurism survival powered by deterministic Genesis math.',
    lure: 'E.S. Icarus drops out of Delta-Warp to find L.C.M.S. Condor gutted and E.S. Racine pulsing an SOS.',
    motivation: 'Keep your 4 specialists alive, conserve 24 O₂ ticks, and extract the Racine black box.',
    disclosureEpiphany: 'Uncover the pirate salvage ambush and survive Act II & III aboard the derelict hull.',
    conclusion: 'Escape with the black box to print and share your 1988 Dot-Matrix Crew Obituary / Victory Strip.',
    scenarios: null,
    scenes: [
      {
        id: 'digital-tape01-launch',
        title: 'Launch Interactive Digital Tape 01 Console',
        purpose: 'Open the full-bleed 1988 CRT Console at /tapes/tape-01 for Solo or Drop-In Co-op play.',
        location: 'E.S. Icarus // Poly Solar Foundation Tape Deck',
        rangeM: 15,
        terrainClass: 1,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: 'Analog cassette deck clack and low hull drone',
        sight: 'Amber CRT telemetry readout showing 24/24 O₂ and 4 specialist status bars.',
        sound: 'Two plastic 10-sided dice rattling before MOTHER prints the outcome.',
        smell: 'Warm 1988 phosphor and vacuum-sealed bulkhead steel.',
        readAloud:
          'Insert Tape 01 into the Poly Solar Foundation Digital Tape Deck to begin Dead Signal at Sedna immediately—solo or with up to 3 drop-in co-op crewmates.',
        airTempC: 20,
        humidityPct: 35,
        windKmh: 0,
        localGravityG: 1.0,
        atmosphere: 'Standard Shipboard N2/O2',
        radiationIntensity: 0,
        disclosureClue: 'Click Launch Digital Tape Console below to boot straight into /tapes/tape-01.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-03-zine',
    title: 'Zine 03: Cold Signal at Danderon 5',
    subtitle: '2.5-Hr Sub-Zero Outpost Extraction • Kossenajar Crevasse • Director: OVERSEER',
    summary:
      'Printable 4-page tabletop zine. Drop into a -40°C sulfur-snow gale at Outpost Danderon 5 to recover the Gulrus Crater seismic telemetry core before Faborian claim-jumpers and a bypassed geothermal regulator flood the cavern.',
    format: 'mini_zine',
    isCanon: false,
    visibility: 'published',
    zineUrl: '/regulum/adventures/zines/cold-signal-at-danderon-5/',
    pdfUrl: '/downloads/zines/genesis_zine_03_cold_signal_at_danderon_5.pdf',
    qrAidUrl: '/play/',
    o2ClockNote: 'Gulrus Crater +420% seismic spike & 10-minute Act III geothermal pressure countdown.',
    moduleUrl: '/regulum/adventures/zines/cold-signal-at-danderon-5/',
    image: '/images/Adventures.webp',
    imageAlt: 'Outpost Danderon 5 sub-zero extraction banner',
    difficulty: 'Introductory • One-Shot Zine',
    themeThesis: 'Sub-zero claustrophobic extraction under imminent volcanic-geothermal collapse.',
    lure: 'Prime-Key Telex from Danderon 7: Gulrus Crater seismic spike +420% and Danderon 5 life-support offline.',
    motivation: 'Recover the Telemetry Core & survivors before rival landers strip the outpost or superheated steam seals it.',
    disclosureEpiphany: 'A Corporate Loyalist bypassed the Area 15 geothermal regulator to conceal an unlogged Courant vein.',
    conclusion: 'Escape via High-Gravity Skiff or Mahendoshi Lander across Kossenajar Crevasse as Gulrus Crater erupts.',
    scenarios: null,
    scenes: [
      {
        id: 'tape03-act1-whiteout',
        title: 'Act I: The Whiteout Drop',
        purpose: 'Breach the Garage airlock past a malfunctioning Old Droid welding the inner hatch shut.',
        location: 'Kossenajar Crevasse & Garage Section (Areas 22–26)',
        rangeM: 18,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: '-40°C sulfur-snow gale howling across Kossenajar Crevasse',
        sight: 'Fresh boot tracks vanishing into drifting sulfur snow outside the Garage airlock.',
        sound: 'Krane 70m acoustic sense picks up an arc-welder sealing the inner hatch.',
        smell: 'Volcanic sulfur biting around helmet seals.',
        readAloud:
          'Your skiff halts in a -40°C sulfur-snow gale outside Outpost Danderon 5. Fresh boot tracks lead straight to the Garage airlock—and deep through the rock, something is welding the inner hatch shut.',
        airTempC: -40,
        humidityPct: 10,
        windKmh: 55,
        localGravityG: 1.0,
        atmosphere: 'Thin Volcanic Sulfur-Tainted',
        radiationIntensity: 0,
        disclosureClue: 'Danderon 7 Telex warns of 3–4 rival claim-jumpers near Pinnacles of Tirrax.',
        requiredChecks: [],
        hostiles: []
      },
      {
        id: 'tape03-act2-tunnels',
        title: 'Act II: Cave-In & Thermal Tunnels',
        purpose: 'Crawl through the 0.5m Command cave-in and flank claim-jumpers guarding the State Room.',
        location: 'Command Section (1–11), Hot-Spring Caves (12–13) & State Room',
        rangeM: 14,
        terrainClass: 3,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Hissing geothermal vents and murky mineral pools',
        sight: 'Two Faborian Claim-Jumpers and a Sooaacoli Scout holding the State Room junction.',
        sound: 'Distant volcanic tremors rattling loose ice from the cavern roof.',
        smell: 'Warm mineral steam and scorched wiring.',
        readAloud:
          'The corridor to Command is crushed to a half-meter crawlspace—while beyond the steamy Hot-Spring Caves, Faborian claim-jumpers have locked down the State Room.',
        airTempC: 12,
        humidityPct: 85,
        windKmh: 0,
        localGravityG: 1.0,
        atmosphere: 'Humid Geothermal Steam',
        radiationIntensity: 0,
        disclosureClue: 'Area 15 geothermal tap valves have been deliberately tampered with.',
        requiredChecks: [],
        hostiles: []
      },
      {
        id: 'tape03-act3-geothermal',
        title: 'Act III: The Geothermal Gambit',
        purpose: 'Survive the 10-minute pressure countdown, get past the Faborian Toovenar, and evacuate.',
        location: 'State Room (Area 15) → Garage Bay (Area 26)',
        rangeM: 12,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Screaming pressure valves and Gulrus Crater tremors',
        sight: 'Superheated steam flooding the junction while a Faborian Toovenar blocks the Garage corridor.',
        sound: 'Groaning blast doors and emergency telemetry klaxons.',
        smell: 'Acrid steam and ozone.',
        readAloud:
          'Ten minutes until Danderon 5 floods with superheated steam. Between your crew and the Mahendoshi Lander stands a Faborian Toovenar—and the mountain is waking up.',
        airTempC: 48,
        humidityPct: 95,
        windKmh: 0,
        localGravityG: 1.0,
        atmosphere: 'Superheated Steam Hazard',
        radiationIntensity: 0,
        disclosureClue: 'Telemetry Core logs an unlogged Courant vein beneath Danderon 5.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-04-zine',
    title: 'Zine 04: Claim Jump at Milmoth',
    subtitle: '2.5-Hr Zero-G Asteroid Rush & Drive-Core Thriller • M.V. Kirkwood • Director: DISPATCH',
    summary:
      'Printable 4-page tabletop zine. Race a 90-minute claim-line clock on rogue asteroid "9-Mil" in the Milmoth accretion disk, fend off rival claim-jumpers, and stop a 5-minute drive-core implosion before M.A.S.S. arrives.',
    format: 'mini_zine',
    isCanon: false,
    visibility: 'published',
    zineUrl: '/regulum/adventures/zines/claim-jump-at-milmoth/',
    pdfUrl: '/downloads/zines/genesis_zine_04_claim_jump_at_milmoth.pdf',
    qrAidUrl: '/play/',
    o2ClockNote: '90-min claim boundary clock + 130% pod overdrive risk + 5-min Act III drive-core implosion.',
    moduleUrl: '/regulum/adventures/zines/claim-jump-at-milmoth/',
    image: '/images/Adventures.webp',
    imageAlt: 'M.V. Kirkwood asteroid salvage banner',
    difficulty: 'Introductory • One-Shot Zine',
    themeThesis: 'Blue-collar zero-G greed vs. survival when hardware fails at 130% overdrive.',
    lure: 'Rogue asteroid "9-Mil" carries 0.5% Courant on its shadowed far side—90 minutes from the claim line.',
    motivation: 'Fill the hopper, keep Pods 1–7 from drifting off-claim, and survive rival boarders.',
    disclosureEpiphany: 'A micro-meteoroid severs the drive command bus, leaving the ship computer deaf to a fizzing core.',
    conclusion: 'Splice an optical bypass, outmaneuver M.A.S.S. & rival cutters, and burn clear with the Courant.',
    scenarios: null,
    scenes: [
      {
        id: 'tape04-act1-drop',
        title: 'Act I: Fast and Dirty Drop',
        purpose: 'Anchor the far-side Courant tether and run Outrigger Pods 1–7 at 130% overdrive.',
        location: 'M.V. Kirkwood Pod Bay → Asteroid "9-Mil" Far Side',
        rangeM: 25,
        terrainClass: 3,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: 'Zero-G piton thuds and vibrating plasma dust-extractors',
        sight: 'Glittering Courant dust plumes drifting off the shadowed face of 9-Mil.',
        sound: 'Static-laced comm clicks through zero line-of-sight rock.',
        smell: 'Recycled EVA suit air.',
        readAloud:
          'Ninety minutes until 9-Mil crosses the claim line. The shadowed far side glitters with 0.5% Courant—and the pod batteries are already running hot at 130% overdrive.',
        airTempC: -120,
        humidityPct: 0,
        windKmh: 0,
        localGravityG: 0.0,
        atmosphere: 'Hard Vacuum',
        radiationIntensity: 1,
        disclosureClue: 'Rival syndicate cutter detected lurking beyond the claim boundary.',
        requiredChecks: [],
        hostiles: []
      },
      {
        id: 'tape04-act2-jumpers',
        title: 'Act II: Power Loss & Claim-Jumpers',
        purpose: 'Snag drifting Pods 3 & 7 and repel rival syndicate boarders on the ore ridge.',
        location: 'Asteroid "9-Mil" Ore Ridge & Drifting Pods 3/7',
        rangeM: 18,
        terrainClass: 3,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Failing pod thrusters and rival boarding harpoons',
        sight: 'Pods 3 and 7 tumbling toward the claim line as two rival boarders drop from the dust cloud.',
        sound: 'Screaming plasma cutters and warning chirps on suit HUDs.',
        smell: 'Burnt battery electrolyte.',
        readAloud:
          'At 83% dusted, Pods 3 and 7 lose main power and drift—just as a rival cutter drops out of the ore cloud screaming claim-jump.',
        airTempC: -120,
        humidityPct: 0,
        windKmh: 0,
        localGravityG: 0.0,
        atmosphere: 'Hard Vacuum',
        radiationIntensity: 1,
        disclosureClue: 'Micro-meteoroid strike impacts near Kirkwood’s drive command bus.',
        requiredChecks: [],
        hostiles: []
      },
      {
        id: 'tape04-act3-fizz',
        title: 'Act III: Drive Core Fizzing!',
        purpose: 'Splice an optical bypass during the 5-minute implosion countdown while M.A.S.S. closes in.',
        location: 'M.V. Kirkwood Bridge & Main Drive Core',
        rangeM: 10,
        terrainClass: 1,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Deafening core fizz harmonic and M.A.S.S. hail tones',
        sight: 'Red containment bars climbing while M.A.S.S. corvette lights flare two minutes out.',
        sound: 'Sizzling drive coils and sparking optical jumpers.',
        smell: 'Hot copper and ionized coolant.',
        readAloud:
          'Five minutes to drive-core implosion. The command bus is sheared clean—the computer thinks the core is fine—and a M.A.S.S. corvette is two minutes out.',
        airTempC: 35,
        humidityPct: 25,
        windKmh: 0,
        localGravityG: 0.2,
        atmosphere: 'Shipboard N2/O2',
        radiationIntensity: 2,
        disclosureClue: 'Feeding raw fizz-telemetry via optical bypass unlocks emergency shutdown.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-05-zine',
    title: 'Zine 05: Red Moons of Carakuss',
    subtitle: '2.5-Hr Sci-Fi Noir Espionage Sting • Carakuss (C25-1) • Director: HANDLER',
    summary:
      'Printable 4-page tabletop zine. Under three red moons and an 8°C pre-dawn chill on Carakuss, four CCOP/CSEPS operatives have 90 minutes to bust a Chock Pirate "Slash" ring and disarm an orbital gravitic-mine courier on Pad 9.',
    format: 'mini_zine',
    isCanon: false,
    visibility: 'published',
    zineUrl: '/regulum/adventures/zines/red-moons-of-carakuss/',
    pdfUrl: '/downloads/zines/genesis_zine_05_red_moons_of_carakuss.pdf',
    qrAidUrl: '/play/',
    o2ClockNote: '90-min Pad 9 liftoff clock & 8°C chill → 5-min Act III gravitic-mine dead-man switch.',
    moduleUrl: '/regulum/adventures/zines/red-moons-of-carakuss/',
    image: '/images/Adventures.webp',
    imageAlt: 'Red Moons of Carakuss noir sting banner',
    difficulty: 'Introductory • One-Shot Zine',
    themeThesis: 'Rain-slicked 1980s cyberpunk noir and covert alien teamwork against corporate-pirate rot.',
    lure: 'CCOP Dispatch: Case "THE RISING SUN" compromised at K’dit Market; Chock courier skiff on Pad 9.',
    motivation: 'Save the wounded witness, seize the CSEPS manifest, and stop the Pad 9 gravitic-mine ambush.',
    disclosureEpiphany: 'The Chock Lieutenant rigged an orbital gravitic mine to destroy the incoming M.A.S.S. corvette at dawn.',
    conclusion: 'Jam the dead-man switch on Pad 9 and hand the Chock syndicate to arriving M.A.S.S. patrol.',
    scenarios: null,
    scenes: [
      {
        id: 'tape05-act1-market',
        title: 'Act I: Three Red Moons & Cold Coffee',
        purpose: 'Spot the "Slash"-bandaged courier at K’dit Market and pull Pad 9 intel via ULF.',
        location: 'K’dit Market & Noodle Stall (Carakuss)',
        rangeM: 15,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: '8°C pre-dawn mist, sizzling noodle woks, and neon rain reflections',
        sight: 'Three luminous red moons above wet market tarps and a courier clutching a bandaged hand.',
        sound: 'Sebutuik street chatter and distant orbital port thrusters.',
        smell: 'Steaming brown soy-coffee and wet asphalt.',
        readAloud:
          'Three red moons bleed through the 8°C Carakuss mist. Across the K’dit Market noodle stall, a courier with a fresh "Slash" bandage checks his chrono and glances toward the back alley.',
        airTempC: 8,
        humidityPct: 80,
        windKmh: 12,
        localGravityG: 1.0,
        atmosphere: 'Standard Breathable (Humid)',
        radiationIntensity: 0,
        disclosureClue: 'ULF panic read points to the Abandoned CSEPS Customs Annex and "The Rising Sun" clinic.',
        requiredChecks: [],
        hostiles: []
      },
      {
        id: 'tape05-act2-clinic',
        title: 'Act II: Wiretaps & The Slash Clinic',
        purpose: 'Bug the Customs Annex skylights and rescue the wounded witness at The Rising Sun chop-shop.',
        location: 'Abandoned CSEPS Customs Annex & The Rising Sun Clinic',
        rangeM: 14,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Dripping skylights and muffled Hush Screen static',
        sight: 'Two street toughs cornering a bleeding informant beneath buzzing surgical lamps.',
        sound: 'Silk rappel whisper and muted stun-baton hum.',
        smell: 'Antiseptic, rain, and cheap tobacco.',
        readAloud:
          'Your Micro Listener catches the order: arm the Pad 9 gravitic mines before dawn. Two blocks away in The Rising Sun alley, Chock toughs are closing in on the last witness.',
        airTempC: 8,
        humidityPct: 85,
        windKmh: 8,
        localGravityG: 1.0,
        atmosphere: 'Standard Breathable',
        radiationIntensity: 0,
        disclosureClue: 'Witness reveals the orbital gravitic mine is synced to the M.A.S.S. corvette arrival.',
        requiredChecks: [],
        hostiles: []
      },
      {
        id: 'tape05-act3-pad9',
        title: 'Act III: Dawn Over Pad 9',
        purpose: 'Jam the dead-man switch, neutralize the Faborian guard, and stop the courier liftoff.',
        location: 'Tropical Forest Edge → Pad 9 Courier Skiff',
        rangeM: 20,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Pre-ignition skiff turbines and dripping jungle treeline',
        sight: 'The Chock Lieutenant behind null-G cargo netting with a dead-man switch while a Faborian sweeps the perimeter.',
        sound: 'Spooling gravitic drives and rain hammering the tarmac.',
        smell: 'Wet foliage and thruster ozone.',
        readAloud:
          'Five minutes to liftoff. Dawn is breaking over Pad 9, the Chock Lieutenant’s thumb rests on the dead-man switch, and a Faborian guard’s stun-carbine sweeps the treeline.',
        airTempC: 9,
        humidityPct: 90,
        windKmh: 15,
        localGravityG: 1.0,
        atmosphere: 'Standard Breathable',
        radiationIntensity: 0,
        disclosureClue: 'ULF/Commpac overload jams the mine relay long enough to storm the ramp.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-07-zine',
    title: 'Zine 06: Siege at Berland Sea',
    subtitle: '2.5-Hr Coastal Outpost Siege • Talemeed • Director: WATCHER',
    summary:
      'Printable 4-page tabletop zine. Defend the emptied coastal outpost on Talemeed against 4.5-meter Throw predators using CO3 combots, Sphere Guns, and a Dolphin submersible—and rescue 14 civilians aboard the disabled ferry Berland Queen.',
    format: 'mini_zine',
    isCanon: false,
    visibility: 'published',
    zineUrl: '/regulum/adventures/zines/siege-at-berland-sea/',
    pdfUrl: '/downloads/zines/genesis_zine_06_siege_at_berland_sea.pdf',
    qrAidUrl: '/play/',
    o2ClockNote: '30-min delayed relief shuttle → 15-min Act III Berland Queen & seawall countdown.',
    moduleUrl: '/regulum/adventures/zines/siege-at-berland-sea/',
    image: '/images/universum/welcome-to-talemeed-outpost.webp',
    imageAlt: 'Talemeed coastal outpost on the Berland Sea',
    difficulty: 'Introductory • One-Shot Zine',
    themeThesis: 'Holding a fog-shrouded frontier seawall against apex alien predators until relief arrives.',
    lure: 'Hour-672 relief handover interrupted by a Zeflin Sector Intercept: Throw packs are on the move.',
    motivation: 'Keep the seawall droids online, save 14 civilians on the Berland Queen, and reach the relief shuttle.',
    disclosureEpiphany: 'Throw travel in alien vessels they didn’t build—and a Dropship is descending on the Berland Queen.',
    conclusion: 'Rescue the ferry by Dolphin sub, defeat or trap the Throw Alpha, and evacuate on the relief shuttle.',
    scenarios: null,
    scenes: [
      {
        id: 'tape07-act1-hour672',
        title: 'Act I: Hour 672 — The Empty Town',
        purpose: 'Investigate cooling Arqo-sized landing depressions on Landing Pad #2 through coastal fog.',
        location: 'Communications Bunker → Landing Pad #2 (Talemeed)',
        rangeM: 22,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: 'Rolling Berland Sea surf and flickering amber townsite lamps',
        sight: 'Fresh Arqo-sized scorched depressions on Pad #2 vanishing into thick sea mist.',
        sound: 'Krane 70m acoustic sense catches rhythmic 1-tonne talon thuds.',
        smell: 'Salt spray and sharp metallic alien predator musk.',
        readAloud:
          'The outgoing guard’s shuttle fades into the mist just as the Zeflin Intercept clatters out. Down on Landing Pad #2, the tarmac is still warm—and something heavy is moving in the fog.',
        airTempC: 14,
        humidityPct: 92,
        windKmh: 20,
        localGravityG: 1.0,
        atmosphere: 'Coastal Marine N2/O2',
        radiationIntensity: 0,
        disclosureClue: 'Throw scouts have already bypassed the outer townsite perimeter.',
        requiredChecks: [],
        hostiles: []
      },
      {
        id: 'tape07-act2-seawall',
        title: 'Act II: Fog on the Seawall',
        purpose: 'Repel two 4.5m Throw Scouts with CO3 Combots and splice the severed underwater Jetty power trunk.',
        location: 'Seawall, Droid Bay & Berland Sea Jetty',
        rangeM: 18,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Crashing waves, Sphere Gun discharge, and dying floodlights',
        sight: 'Two 4.5-meter bony-carapaced Throw Scouts lunging out of the fog as seawall lights go black.',
        sound: 'Heavy CO3 Combot autocannons and arcing submerged conduit.',
        smell: 'Cordite, wet concrete, and ozone.',
        readAloud:
          'Two four-and-a-half-meter Throw Scouts burst from the mist! A wild volley severs the seawall power trunk beneath the Jetty, killing the Sphere Guns.',
        airTempC: 13,
        humidityPct: 95,
        windKmh: 25,
        localGravityG: 1.0,
        atmosphere: 'Coastal Marine N2/O2',
        radiationIntensity: 0,
        disclosureClue: 'Restoring the Jetty trunk brings coastal radar back online.',
        requiredChecks: [],
        hostiles: []
      },
      {
        id: 'tape07-act3-breakout',
        title: 'Act III: Breakout Across the Berland Sea',
        purpose: 'Rescue 14 civilians on the Berland Queen via Dolphin sub and survive the Throw Alpha until relief arrives.',
        location: 'Berland Sea Jetty, Abandoned Townsite & Relief Pad',
        rangeM: 20,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 2,
        ambient: 'Descending Throw Dropship roar and relief shuttle beacon',
        sight: 'A scarred Throw Alpha blocking the Jetty while a Dropship descends toward the disabled ferry 4 km out.',
        sound: 'Dolphin ballast vents and CO3 Combot warning sirens.',
        smell: 'Salt mist and scorching plasma.',
        readAloud:
          'Fifteen minutes until the relief shuttle touches down. Four kilometers offshore, fourteen civilians are trapped on the Berland Queen—and a scarred Throw Alpha owns the Jetty.',
        airTempC: 13,
        humidityPct: 95,
        windKmh: 28,
        localGravityG: 1.0,
        atmosphere: 'Coastal Marine N2/O2',
        radiationIntensity: 0,
        disclosureClue: 'The abandoned townsite holds a rigged 20m HED Pac ambush choke-point.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-02-digital',
    title: 'Digital Tape 02: The Andromedian Rose (Solo / Co-op)',
    subtitle: 'Interactive 1988 CRT Orbital Casino Heist • Director: CONCIERGE • Draft',
    summary:
      'Unpublished draft Digital Tape. Infiltrate the spinning luxury star-liner M.V. Golden Borealis, swap the carnivorous Andromedian Rose in the Zero-G Arboretum Vault, and escape Berth #7 before psychoactive rage-spores trigger a quarantine clamp.',
    format: 'digital_tape',
    isCanon: false,
    visibility: 'draft',
    tapeSlug: 'tape-02',
    o2ClockNote: '24 Auction/Quarantine ticks / 60 turn cap • Director AI: CONCIERGE',
    moduleUrl: '/tapes/tape-02',
    image: '/images/Uni-ARoseFlight-thumb.webp',
    imageAlt: 'Digital Tape 02: The Andromedian Rose orbital heist console',
    difficulty: 'Zero-Prep • Solo or Co-op',
    themeThesis: 'Synth-noir zero-G heist turned bio-containment thriller.',
    lure: 'Milmoth Syndicate contract SYND-88: swap Lot #01 (The Andromedian Rose) before the midnight gavel for 40,000 Dits.',
    motivation: 'Pull the swap without shattering the glass—warm cabin air unleashes euphoric rage-spores.',
    disclosureEpiphany: 'A dead rival diver already cracked the vault pedestal, venting pink spores into the Promenade.',
    conclusion: 'Escape via Berth #7 tugboat (and optionally dump cryo-neutralizer to save 200 passengers).',
    scenarios: null,
    scenes: [
      {
        id: 'digital-tape02-launch',
        title: 'Launch Digital Tape 02 Console (Draft)',
        purpose: 'Playtest /tapes/tape-02 solo or co-op (Engine Staff / BYOK / Solar Uplink).',
        location: 'M.V. Golden Borealis // Deck A Promenade',
        rangeM: 15,
        terrainClass: 1,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: 'Champagne chatter, synth-noir lounge hum, and hidden security scanners',
        readAloud: 'Boot Digital Tape 02 at /tapes/tape-02 to begin the M.V. Golden Borealis heist.',
        airTempC: 21,
        humidityPct: 45,
        windKmh: 0,
        localGravityG: 1.0,
        atmosphere: 'Luxury Liner N2/O2',
        radiationIntensity: 0,
        disclosureClue: 'Staff can playtest immediately at /tapes/tape-02 and publish from /machina/admin.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-03-digital',
    title: 'Digital Tape 03: Cold Signal at Danderon 5 (Solo / Co-op)',
    subtitle: 'Interactive 1988 CRT Sub-Zero Extraction • Director: OVERSEER • Draft',
    summary:
      'Unpublished draft Digital Tape. Command Krane, Vjesperé, Mahendoshi, and Tanaian in a -40°C sulfur-snow extraction at Outpost Danderon 5 before Gulrus Crater erupts.',
    format: 'digital_tape',
    isCanon: false,
    visibility: 'draft',
    tapeSlug: 'tape-03',
    o2ClockNote: '24 Thermal/Pressure ticks / 60 turn cap • Director AI: OVERSEER',
    moduleUrl: '/tapes/tape-03',
    image: '/images/Adventures.webp',
    imageAlt: 'Digital Tape 03: Cold Signal at Danderon 5 console',
    difficulty: 'Zero-Prep • Solo or Co-op',
    themeThesis: 'Sub-zero claustrophobic extraction under geothermal collapse.',
    lure: 'Danderon 7 Prime-Key Telex: Gulrus Crater +420% seismic spike, Danderon 5 life-support offline.',
    motivation: 'Recover the Telemetry Core before Faborian claim-jumpers and superheated steam seal the cavern.',
    disclosureEpiphany: 'A Corporate Loyalist bypassed the Area 15 geothermal regulator to hide an unlogged Courant vein.',
    conclusion: 'Defeat the Faborian Toovenar and launch aboard the Mahendoshi Lander across Kossenajar Crevasse.',
    scenarios: null,
    scenes: [
      {
        id: 'digital-tape03-launch',
        title: 'Launch Digital Tape 03 Console (Draft)',
        purpose: 'Playtest /tapes/tape-03 solo or co-op (Engine Staff / BYOK / Solar Uplink).',
        location: 'Outpost Danderon 5 // Kossenajar Crevasse',
        rangeM: 15,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: '-40°C sulfur-snow gale and seismic rumble',
        readAloud: 'Boot Digital Tape 03 at /tapes/tape-03 to begin the Danderon 5 extraction.',
        airTempC: -40,
        humidityPct: 10,
        windKmh: 55,
        localGravityG: 1.0,
        atmosphere: 'Thin Volcanic Sulfur-Tainted',
        radiationIntensity: 0,
        disclosureClue: 'Staff can playtest immediately at /tapes/tape-03 and publish from /machina/admin.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-04-digital',
    title: 'Digital Tape 04: Claim Jump at Milmoth (Solo / Co-op)',
    subtitle: 'Interactive 1988 CRT Zero-G Asteroid Thriller • Director: DISPATCH • Draft',
    summary:
      'Unpublished draft Digital Tape. Command Blue Aracnian, Faborian, Sooaacoli, and Human aboard M.V. Kirkwood to mine 0.5% Courant on asteroid "9-Mil" and survive a 5-minute drive-core fizz.',
    format: 'digital_tape',
    isCanon: false,
    visibility: 'draft',
    tapeSlug: 'tape-04',
    o2ClockNote: '24 Claim/Core ticks / 60 turn cap • Director AI: DISPATCH',
    moduleUrl: '/tapes/tape-04',
    image: '/images/Adventures.webp',
    imageAlt: 'Digital Tape 04: Claim Jump at Milmoth console',
    difficulty: 'Zero-Prep • Solo or Co-op',
    themeThesis: 'Zero-G asteroid rush and hardware failure at 130% overdrive.',
    lure: '90 minutes until rogue asteroid "9-Mil" crosses the Milmoth claim boundary.',
    motivation: 'Mine the far-side Courant vein, snag drifting Pods 3 & 7, and repel rival boarders.',
    disclosureEpiphany: 'A micro-meteoroid severs the command bus—the ship computer is deaf to the fizzing core.',
    conclusion: 'Splice an optical bypass, handle the M.A.S.S. corvette, and burn clear with the Courant.',
    scenarios: null,
    scenes: [
      {
        id: 'digital-tape04-launch',
        title: 'Launch Digital Tape 04 Console (Draft)',
        purpose: 'Playtest /tapes/tape-04 solo or co-op (Engine Staff / BYOK / Solar Uplink).',
        location: 'M.V. Kirkwood // Milmoth Accretion Disk',
        rangeM: 20,
        terrainClass: 3,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: 'Zero-G drill hum and belt telemetry static',
        readAloud: 'Boot Digital Tape 04 at /tapes/tape-04 to begin the Milmoth claim rush.',
        airTempC: -120,
        humidityPct: 0,
        windKmh: 0,
        localGravityG: 0.0,
        atmosphere: 'Hard Vacuum',
        radiationIntensity: 1,
        disclosureClue: 'Staff can playtest immediately at /tapes/tape-04 and publish from /machina/admin.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-05-digital',
    title: 'Digital Tape 05: Red Moons of Carakuss (Solo / Co-op)',
    subtitle: 'Interactive 1988 CRT Sci-Fi Noir Sting • Director: HANDLER • Draft',
    summary:
      'Unpublished draft Digital Tape. Command Eebek, Low Kaa, Fenbin, and Green Aracnian through a rain-slicked Carakuss night to stop a Chock Pirate gravitic-mine courier on Pad 9.',
    format: 'digital_tape',
    isCanon: false,
    visibility: 'draft',
    tapeSlug: 'tape-05',
    o2ClockNote: '24 Dawn/Liftoff ticks / 60 turn cap • Director AI: HANDLER',
    moduleUrl: '/tapes/tape-05',
    image: '/images/Adventures.webp',
    imageAlt: 'Digital Tape 05: Red Moons of Carakuss console',
    difficulty: 'Zero-Prep • Solo or Co-op',
    themeThesis: '1980s cyberpunk noir espionage under three red moons.',
    lure: 'CCOP Dispatch: "The Rising Sun" informant compromised at K’dit Market.',
    motivation: 'Bug the Customs Annex, rescue the chop-shop witness, and stop the Pad 9 courier.',
    disclosureEpiphany: 'The Pad 9 skiff carries an orbital gravitic mine timed for the dawn M.A.S.S. corvette arrival.',
    conclusion: 'Jam the dead-man switch, secure the CSEPS manifest, and lock down Pad 9 at dawn.',
    scenarios: null,
    scenes: [
      {
        id: 'digital-tape05-launch',
        title: 'Launch Digital Tape 05 Console (Draft)',
        purpose: 'Playtest /tapes/tape-05 solo or co-op (Engine Staff / BYOK / Solar Uplink).',
        location: 'Carakuss // K’dit Market & Pad 9',
        rangeM: 15,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: '8°C neon rain and ULF transceiver hum',
        readAloud: 'Boot Digital Tape 05 at /tapes/tape-05 to begin the Carakuss noir sting.',
        airTempC: 8,
        humidityPct: 85,
        windKmh: 12,
        localGravityG: 1.0,
        atmosphere: 'Standard Breathable',
        radiationIntensity: 0,
        disclosureClue: 'Staff can playtest immediately at /tapes/tape-05 and publish from /machina/admin.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  },
  {
    id: 'tape-07-digital',
    title: 'Digital Tape 07: Siege at Berland Sea (Solo / Co-op)',
    subtitle: 'Interactive 1988 CRT Coastal Outpost Siege • Director: WATCH-COM • Draft',
    summary:
      'Unpublished draft Digital Tape. Command Human, Vjesperé, Brown Aracnian, and Krane on Talemeed to hold the fog-bound seawall against 4.5m Throw predators and rescue the Berland Queen.',
    format: 'digital_tape',
    isCanon: false,
    visibility: 'draft',
    tapeSlug: 'tape-07',
    o2ClockNote: '24 Relief-Shuttle ticks / 60 turn cap • Director AI: WATCH-COM',
    moduleUrl: '/tapes/tape-07',
    image: '/images/universum/welcome-to-talemeed-outpost.webp',
    imageAlt: 'Digital Tape 07: Siege at Berland Sea console',
    difficulty: 'Zero-Prep • Solo or Co-op',
    themeThesis: 'Coastal frontier siege against apex alien predators until relief arrives.',
    lure: 'Hour-672 relief handover disrupted by Zeflin Sector Intercept and fresh Arqo-sized landing tracks.',
    motivation: 'Hold the seawall with CO3 Combots, restore Jetty power, and rescue 14 civilians offshore.',
    disclosureEpiphany: 'A Throw Dropship is descending on the disabled ferry Berland Queen 4 km offshore.',
    conclusion: 'Complete the Dolphin sub rescue, defeat or trap the Throw Alpha, and evacuate on the relief shuttle.',
    scenarios: null,
    scenes: [
      {
        id: 'digital-tape07-launch',
        title: 'Launch Digital Tape 07 Console (Draft)',
        purpose: 'Playtest /tapes/tape-07 solo or co-op (Engine Staff / BYOK / Solar Uplink).',
        location: 'Talemeed // Berland Sea Seawall',
        rangeM: 20,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: 'Berland Sea foghorn, rolling surf, and CO3 Combot servos',
        readAloud: 'Boot Digital Tape 07 at /tapes/tape-07 to begin the Siege at Berland Sea.',
        airTempC: 14,
        humidityPct: 92,
        windKmh: 20,
        localGravityG: 1.0,
        atmosphere: 'Coastal Marine N2/O2',
        radiationIntensity: 0,
        disclosureClue: 'Staff can playtest immediately at /tapes/tape-07 and publish from /machina/admin.',
        requiredChecks: [],
        hostiles: []
      }
    ]
  }
];

/**
 * Infers sensible Genesis combat weapon, armor, and alertness from character notes & race.
 */
export function inferDefaultLoadout(rawChar: Record<string, any> | null | undefined) {
  const char = hydrateCharacter((rawChar || {}) as CharacterRecord);
  const race = normalizeSpeciesName(String(char.raceKey || char.race || 'Human'));
  const notes = `${char.weaponsNotes || ''} ${(char as Record<string, any>).notes?.weapons || ''} ${
    char.equipmentNotes || ''
  }`.toLowerCase();
  const occ = `${char.occupationName || char.vitals?.occupationName || ''}`.toLowerCase();
  const inv = Array.isArray(char.vitals?.inventory) ? char.vitals.inventory : [];

  const invWeapon = inv.find((item: any) => item?.combatWeaponId && (WEAPONS as any)[item.combatWeaponId]);
  const invArmor = inv.find((item: any) => item?.combatArmorId && (ARMORS as any)[item.combatArmorId]);

  const equippedWeaponId =
    char.vitals?.equippedWeaponId && (WEAPONS as any)[char.vitals.equippedWeaponId]
      ? char.vitals.equippedWeaponId
      : (invWeapon as any)?.combatWeaponId || null;
  const equippedArmorId =
    char.vitals?.equippedArmorId && (ARMORS as any)[char.vitals.equippedArmorId]
      ? char.vitals.equippedArmorId
      : (invArmor as any)?.combatArmorId || null;

  let weaponId: string = equippedWeaponId || char.defaultWeaponId || 'autolaser';
  if (!equippedWeaponId && !char.defaultWeaponId) {
    if (notes.includes('fusion')) weaponId = 'fusionRifle';
    else if (notes.includes('sting')) weaponId = 'stingRay';
    else if (notes.includes('hvlcmg') || notes.includes('storm')) weaponId = 'stormHvlcmg';
    else if (notes.includes('flamer')) weaponId = 'ee99Flamer';
    else if (notes.includes('wrist')) weaponId = 'wristLaser';
    else if (notes.includes('screamer') || notes.includes('conk') || notes.includes('stun')) weaponId = 'screamer';
    else if (notes.includes('sword')) weaponId = 'laserSword';
    else if (notes.includes('carbine') || notes.includes('rifle') || occ.includes('mercenary') || occ.includes('militia')) {
      weaponId = 'policeLaser';
    } else if (race === 'Vjesperé' || occ.includes('medic')) {
      weaponId = 'screamer';
    }
  }

  let armorId: string = equippedArmorId || char.defaultArmorId || 'vacSuit';
  if (!equippedArmorId && !char.defaultArmorId) {
    if (notes.includes('prism')) armorId = 'prismSuit';
    else if (notes.includes('living')) armorId = 'livingArmor';
    else if (notes.includes('vest') || notes.includes('ablative') || notes.includes('ballistic')) armorId = 'armoredVest';
    else if (notes.includes('none') || notes.includes('street') || notes.includes('unarm')) armorId = 'none';
  }

  const alertness = (char.defaultAlertness || 'Combat') as AlertnessKey;
  const stance: StanceKey = 'standing';

  if (!(WEAPONS as Record<string, unknown>)[weaponId]) weaponId = 'autolaser';
  if (!(ARMORS as Record<string, unknown>)[armorId]) armorId = 'vacSuit';

  const controlMode: ControlMode = normalizeControlMode(char.controlMode) === 'aiPC' ? 'aiPC' : 'pc';
  const aiDoctrine: AiDoctrineId = normalizeAiDoctrine(char.aiDoctrine, char);
  const aiPersona = char.aiPersona || '';

  return {
    weaponId: weaponId as WeaponId,
    armorId: armorId as ArmorId,
    alertness,
    stance,
    controlMode,
    aiDoctrine,
    aiPersona
  };
}

/**
 * Maps CharacterRecord `damagePoints` (Chargen granular anatomy) onto Combatant `segments` (`taken`).
 */
function applyCharacterDamageToCombatantSegments(char: CharacterRecord, combatant: Combatant): Combatant {
  const dp = char.damagePoints || {};
  const savedCombatSegments = (char.vitals as Record<string, any> | undefined)?.combatSegments as
    | Record<string, { taken: number; max: number }>
    | undefined;

  if (savedCombatSegments && typeof savedCombatSegments === 'object') {
    for (const [k, segVal] of Object.entries(savedCombatSegments)) {
      const targetSeg = combatant.segments[k as SegmentKey];
      if (targetSeg && segVal && Number.isFinite(Number(segVal.taken))) {
        targetSeg.taken = Math.max(0, Math.min(targetSeg.max, Number(segVal.taken)));
      }
    }
    return combatant;
  }

  const pairTaken = (k1: string, k2?: string): number => {
    const s1 = dp[k1];
    const s2 = k2 ? dp[k2] : undefined;
    const t1 = s1 ? Math.max(0, Number(s1.max ?? 0) - Number(s1.current ?? s1.max ?? 0)) : 0;
    const t2 = s2 ? Math.max(0, Number(s2.max ?? 0) - Number(s2.current ?? s2.max ?? 0)) : 0;
    return t1 + t2;
  };

  const map: Partial<Record<SegmentKey, number>> = {
    head: pairTaken('upperHead', 'lowerHead'),
    neck: pairTaken('upperNeck', 'lowerNeck'),
    upperTorso: pairTaken('upperTorso'),
    midTorso: pairTaken('middleTorso'),
    lowerTorso: pairTaken('lowerTorso'),
    tail: pairTaken('tail')
  };

  for (const [segKey, taken] of Object.entries(map) as Array<[SegmentKey, number]>) {
    const seg = combatant.segments[segKey];
    if (seg && taken > 0) {
      seg.taken = Math.min(seg.max, taken);
    }
  }
  return combatant;
}

/**
 * Converts a full/hydrated Vault/Public/Starter Genesis character into an engine Combatant.
 */
export function convertCharacterToCombatant(
  rawChar: Record<string, any>,
  overrideLoadout: Record<string, any> = {}
): Combatant {
  const char = hydrateCharacter((rawChar || {}) as CharacterRecord);
  const race = normalizeSpeciesName(String(char.raceKey || char.race || 'Human')) as CanonicalSpeciesName;
  const attrs = char.attributes || { ps: 50, ag: 50, co: 50, pr: 50 };
  const sec = char.secondaryStats || { aim: 50, brawl: 50, move: 50 };
  const defaults = inferDefaultLoadout(char);

  const ps = Number(attrs.ps ?? 50);
  const ag = Number(attrs.ag ?? 50);
  const co = Number(attrs.co ?? 50);
  const pr = Number(attrs.pr ?? 50);
  const aim = Number(sec.aim ?? 50);
  const brawl = Number(sec.brawl ?? 50);
  const move = Number(sec.move ?? 50);

  const weaponId = (overrideLoadout.weaponId ?? defaults.weaponId) as WeaponId;
  const alertness = (overrideLoadout.alertness ?? defaults.alertness) as AlertnessKey;
  const controlMode: ControlMode = (overrideLoadout.controlMode ?? defaults.controlMode) === 'aiPC' ? 'aiPC' : 'pc';
  const aiDoctrine = normalizeAiDoctrine(overrideLoadout.aiDoctrine ?? defaults.aiDoctrine, char);
  const aiPersona = String(overrideLoadout.aiPersona ?? defaults.aiPersona ?? '');
  const baseRole = char.occupationName || char.vitals?.occupationName || 'Player Operative';

  const savedAmmo = char.vitals?.ammo && Number.isFinite(Number(char.vitals.ammo[weaponId]))
    ? Number(char.vitals.ammo[weaponId])
    : undefined;

  const combatant = spawnCombatant({
    id: char.characterId || char.id || `pc-${Date.now()}`,
    name: char.name || 'Unnamed Operative',
    role: controlMode === 'aiPC' && !baseRole.includes('aiPC') ? `${baseRole} (aiPC)` : baseRole,
    faction: 'party',
    controlMode,
    aiDoctrine,
    aiPersona: aiPersona || undefined,
    race,
    stats: { PS: ps, AG: ag, CO: co, PR: pr, AIM: aim, BRAWL: brawl, MOVE: move },
    weaponId,
    ammo: overrideLoadout.ammo ?? savedAmmo,
    armorId: (overrideLoadout.armorId ?? defaults.armorId) as ArmorId,
    alertness,
    stance: (overrideLoadout.stance ?? defaults.stance) as StanceKey,
    awake: alertness !== 'Sleeping'
  });

  return applyCharacterDamageToCombatantSegments(char, combatant);
}

/**
 * Type I (Static — Table #1.3 averages + Table #1.5 base DP) vs Type II (Dynamic — full attributes & persona)
 * NPC Combatant constructor for Caudex Regulum encounters.
 */
export function buildAdventureNpcCombatant(
  spec: AdventureNpcSpec,
  rngOptions?: { manualRolls?: number[]; rngSeed?: string }
): Combatant {
  const canonicalRace = normalizeSpeciesName(spec.race || spec.raceKey || 'Human');
  const raceEngineSpec = RACES[canonicalRace] || RACES.Human;

  if (spec.npcType === 'type2_dynamic') {
    let dynamicStats: Record<string, number> | undefined;
    if (spec.attributeOverrides && Object.keys(spec.attributeOverrides).length > 0) {
      const ov = spec.attributeOverrides as Record<string, number | undefined>;
      const ps = Number(ov.ps ?? ov.PS ?? raceEngineSpec.avg.PS);
      const ag = Number(ov.ag ?? ov.AG ?? raceEngineSpec.avg.AG);
      const co = Number(ov.co ?? ov.CO ?? raceEngineSpec.avg.CO);
      const pr = Number(ov.pr ?? ov.PR ?? raceEngineSpec.avg.PR);
      // Vaughn canonical override preserves AIM 67 / BRAWL 52 / MOVE 50 if provided explicitly
      const aim =
        spec.id === 'vaughn'
          ? 67
          : Math.round((ag + pr) / 2);
      const brawl =
        spec.id === 'vaughn'
          ? 52
          : Math.round((ps + ag + co) / 3);
      const move =
        spec.id === 'vaughn'
          ? 50
          : Math.round((ps + ag + co) / 3);
      dynamicStats = { PS: ps, AG: ag, CO: co, PR: pr, AIM: aim, BRAWL: brawl, MOVE: move };
    } else if (rngOptions?.manualRolls || rngOptions?.rngSeed) {
      const generated = chargenCreateCharacter({
        raceKey: spec.raceKey || canonicalRace.toLowerCase().replace(/\s+/g, ''),
        sex: 'Male',
        name: spec.name,
        manualRolls: rngOptions.manualRolls,
        rngSeed: rngOptions.rngSeed
      });
      const a = generated.character.attributes!;
      const s = generated.character.secondaryStats!;
      dynamicStats = {
        PS: a.ps,
        AG: a.ag,
        CO: a.co,
        PR: a.pr,
        AIM: s.aim,
        BRAWL: s.brawl,
        MOVE: s.move
      };
    }

    return spawnCombatant({
      id: spec.id,
      name: spec.name,
      role: spec.role || 'Type II Dynamic NPC',
      faction: spec.faction === 'party' ? 'party' : 'hostile',
      controlMode: 'npc',
      aiPersona: spec.persona,
      race: canonicalRace,
      stats: dynamicStats,
      weaponId: (spec.weaponId || 'autolaser') as WeaponId,
      armorId: (spec.armorId || 'none') as ArmorId,
      alertness: (spec.alertness || 'Combat') as AlertnessKey,
      stance: (spec.stance || 'standing') as StanceKey
    });
  }

  // Type I Static NPC: Table #1.3 racial averages & Table #1.5 base DP
  return spawnCombatant({
    id: spec.id,
    name: spec.name,
    role: spec.role || 'Type I Static NPC',
    faction: spec.faction === 'party' ? 'party' : 'hostile',
    controlMode: 'npc',
    aiPersona: spec.persona,
    race: canonicalRace,
    stats: spec.attributeOverrides
      ? {
          PS: spec.attributeOverrides.ps ?? raceEngineSpec.avg.PS,
          AG: spec.attributeOverrides.ag ?? raceEngineSpec.avg.AG,
          CO: spec.attributeOverrides.co ?? raceEngineSpec.avg.CO,
          PR: spec.attributeOverrides.pr ?? raceEngineSpec.avg.PR
        }
      : undefined,
    weaponId: (spec.weaponId || 'autolaser') as WeaponId,
    armorId: (spec.armorId || 'none') as ArmorId,
    alertness: (spec.alertness || 'Combat') as AlertnessKey,
    stance: (spec.stance || 'standing') as StanceKey
  });
}

/**
 * Builds both the CombatWizard EncounterState handoff and clean MCP machina_create_encounter JSON.
 */
export function buildAdventureEncounterPayload({
  team,
  characters,
  loadouts = {},
  adventure,
  scenario = null,
  scene,
  procedure,
  manualRolls,
  rngSeed
}: {
  team?: Partial<SquadRecord> | null;
  characters: Array<Record<string, any>>;
  loadouts?: Record<string, any>;
  adventure: Partial<AdventureCatalogEntry> & { id: string; title: string; moduleUrl?: string };
  scenario?: Partial<AdventureScenarioDefinition> | null;
  scene: Partial<AdventureSceneDefinition> & {
    id: string;
    title: string;
    ambient?: string;
    terrainClass?: number;
    rangeM?: number;
    inMediaRes?: boolean;
    recommendedProcedure?: ProcedureTier;
    readAloud?: string;
    coachTip?: string;
    hostiles?: Array<Record<string, any>>;
  };
  procedure?: ProcedureTier;
  manualRolls?: number[];
  rngSeed?: string;
}) {
  const chosenProcedure: ProcedureTier =
    procedure ?? scenario?.recommendedProcedure ?? scene.recommendedProcedure ?? 2;

  const partyCombatants = characters.map((char) => {
    const cid = String(char.characterId || char.id || '');
    return convertCharacterToCombatant(char, loadouts[cid] || {});
  });

  const hostileCombatants = (scene.hostiles || []).map((h, idx) =>
    buildAdventureNpcCombatant(
      {
        id: String(h.id || `hostile-${idx + 1}`),
        name: String(h.name || `Hostile ${idx + 1}`),
        role: String(h.role || (h.npcType === 'type2_dynamic' ? 'Type II Dynamic NPC' : 'Type I Static NPC')),
        npcType: h.npcType === 'type2_dynamic' ? 'type2_dynamic' : 'type1_static',
        faction: h.faction === 'party' ? 'party' : 'hostile',
        race: String(h.race || 'Human'),
        raceKey: h.raceKey,
        weaponId: String(h.weaponId || 'autolaser'),
        armorId: String(h.armorId || 'none'),
        alertness: String(h.alertness || 'Combat'),
        stance: String(h.stance || 'standing'),
        attributeOverrides: (h as any).stats
          ? {
              ps: (h as any).stats.PS ?? (h as any).stats.ps,
              ag: (h as any).stats.AG ?? (h as any).stats.ag,
              co: (h as any).stats.CO ?? (h as any).stats.co,
              pr: (h as any).stats.PR ?? (h as any).stats.pr
            }
          : h.attributeOverrides,
        persona: h.persona
      },
      { manualRolls, rngSeed }
    )
  );

  const allCombatants = [...partyCombatants, ...hostileCombatants];
  const inMediaRes = Boolean(scene.inMediaRes);
  const firstParty = partyCombatants[0];
  const firstHostile = hostileCombatants[0];

  const encounterTitle = scenario?.label
    ? `${adventure.title} (${scenario.label}) — ${scene.title}`
    : `${adventure.title} — ${scene.title}`;

  const rangeM = Number(scene.rangeM ?? 8);
  const terrainClass = Number(scene.terrainClass ?? 0);

  const encounterState: EncounterState = {
    id: `adv-${adventure.id}-${scene.id}`,
    presetKey: 'custom',
    title: encounterTitle,
    ambient: scene.ambient || scene.location || 'Frontier Encounter Zone',
    terrainClass,
    rangeM,
    inMediaRes,
    procedure: chosenProcedure,
    round: 1,
    step: inMediaRes ? 2 : 1,
    surpriseResolved: inMediaRes,
    surpriseWinnerId: null,
    surpriseResults: null,
    initiativeOrder: [],
    initiativeRolls: null,
    activeCombatantId: firstParty?.id || firstHostile?.id || null,
    combatants: allCombatants,
    combatLog: [
      {
        id: `adv-init-${Date.now()}`,
        round: 1,
        tag: 'ADVENTURE',
        text: `Launched "${encounterTitle}" with team "${team?.name || 'Operative Squad'}" (${
          partyCombatants.filter((c) => c.controlMode !== 'aiPC').length
        } PC, ${partyCombatants.filter((c) => c.controlMode === 'aiPC').length} aiPC vs ${
          hostileCombatants.length
        } Hostiles, Range ${rangeM}m, Terrain Class ${terrainClass}).`
      }
    ]
  };

  const mcpCreateArgs = {
    preset: undefined,
    procedure: chosenProcedure,
    title: encounterTitle,
    ambient: encounterState.ambient,
    terrainClass,
    rangeM,
    inMediaRes,
    combatants: allCombatants.map((c) => ({
      id: c.id,
      name: c.name,
      role: c.role,
      faction: c.faction,
      controlMode: c.controlMode,
      ...(c.aiDoctrine ? { aiDoctrine: c.aiDoctrine } : {}),
      ...(c.aiPersona ? { aiPersona: c.aiPersona } : {}),
      race: c.race,
      stats: c.stats,
      weaponId: c.weaponId,
      armorId: c.armorId,
      alertness: c.alertness,
      stance: c.stance,
      awake: c.awake
    }))
  };

  return {
    active: true,
    teamName: team?.name || 'Operative Squad',
    adventureId: adventure.id,
    adventureTitle: adventure.title,
    scenarioLabel: scenario?.label || null,
    sceneId: scene.id,
    sceneTitle: scene.title,
    moduleUrl: adventure.moduleUrl || null,
    encounterState,
    mcpCreateArgs,
    defaultAttackerId: firstParty?.id || allCombatants[0]?.id,
    defaultTargetId: firstHostile?.id || allCombatants[allCombatants.length - 1]?.id,
    narration: {
      title: scene.title,
      text: scene.readAloud || '',
      coachTip: scene.coachTip || ''
    }
  };
}

/**
 * Browser storage persistence helper (no-op in Node MCP environment).
 */
export function saveActiveAdventureContext(contextPayload: Record<string, any>) {
  if (!contextPayload || typeof window === 'undefined') return;
  const serialized = JSON.stringify({
    ...contextPayload,
    updatedAt: Date.now()
  });
  try {
    window.sessionStorage?.setItem(ACTIVE_ADVENTURE_CONTEXT_KEY, serialized);
  } catch (err) {
    console.warn('Could not persist active adventure context in sessionStorage:', err);
  }
  try {
    window.localStorage?.setItem(ACTIVE_ADVENTURE_CONTEXT_KEY, serialized);
  } catch (err) {
    console.warn('Could not persist active adventure context in localStorage:', err);
  }
}

export function loadActiveAdventureContext() {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.sessionStorage?.getItem(ACTIVE_ADVENTURE_CONTEXT_KEY) ||
      window.localStorage?.getItem(ACTIVE_ADVENTURE_CONTEXT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.team || parsed.adventureId || parsed.sceneId)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not read active adventure context:', err);
  }

  try {
    const handoffRaw = window.sessionStorage?.getItem(ADVENTURE_HANDOFF_STORAGE_KEY);
    if (handoffRaw) {
      const handoff = JSON.parse(handoffRaw);
      if (handoff?.adventureId) {
        return {
          team: { id: 'handoff-team', name: handoff.teamName || 'Operative Squad', members: [] },
          characters: (handoff.encounterState?.combatants || [])
            .filter((c: any) => c.faction === 'party')
            .map((c: any) =>
              hydrateCharacter({
                id: c.id,
                characterId: c.id,
                name: c.name,
                raceKey: c.raceKey || 'human',
                occupationName: c.role || 'Operative',
                controlMode: c.controlMode === 'aiPC' ? 'aiPC' : 'pc',
                aiDoctrine: c.aiDoctrine || 'balanced',
                aiPersona: c.aiPersona || '',
                attributes: {
                  ps: c.stats?.PS ?? 50,
                  ag: c.stats?.AG ?? 50,
                  co: c.stats?.CO ?? 50,
                  pr: c.stats?.PR ?? 50
                },
                secondaryStats: {
                  aim: c.stats?.AIM ?? 50,
                  brawl: c.stats?.BRAWL ?? 50,
                  move: c.stats?.MOVE ?? 50
                },
                defaultWeaponId: c.weaponId,
                defaultArmorId: c.armorId,
                defaultAlertness: c.alertness
              })
            ),
          includedCharIds: [],
          loadouts: {},
          adventureId: handoff.adventureId,
          scenarioId: '',
          sceneId: handoff.sceneId || ''
        };
      }
    }
  } catch (err) {
    console.warn('Could not reconstruct active context from adventure handoff:', err);
  }

  return null;
}

// ============================================================================
// DETERMINISTIC ADVENTURE SESSION & SQUAD MANAGEMENT (THEENGINE / MCP PHASE 2)
// ============================================================================

function normalizeMemberRecord(
  member: Partial<SquadMemberRecord> & { id?: string; name?: string },
  fallbackIndex = 0
): { member: SquadMemberRecord; character: CharacterRecord } {
  const rawChar = (member.character || member) as Partial<CharacterRecord>;
  const charId = String(member.characterId || member.id || rawChar.characterId || rawChar.id || `op-${fallbackIndex + 1}`);
  const hydrated = hydrateCharacter({
    ...rawChar,
    id: charId,
    characterId: charId,
    name: member.name || rawChar.name || `Operative ${fallbackIndex + 1}`,
    raceKey: member.raceKey || rawChar.raceKey || 'human',
    sex: member.sex || rawChar.sex || 'Male',
    occupationName: member.occupationName || rawChar.occupationName || rawChar.vitals?.occupationName || 'Explorer (Scout)',
    controlMode: normalizeControlMode(member.controlMode ?? rawChar.controlMode),
    aiDoctrine: normalizeAiDoctrine(member.aiDoctrine ?? rawChar.aiDoctrine, rawChar),
    aiPersona: member.aiPersona ?? rawChar.aiPersona ?? '',
    defaultWeaponId: member.defaultWeaponId || rawChar.defaultWeaponId,
    defaultArmorId: member.defaultArmorId || rawChar.defaultArmorId,
    defaultAlertness: member.defaultAlertness || rawChar.defaultAlertness
  });

  const normalizedMember: SquadMemberRecord = {
    characterId: charId,
    ...(member.userId ? { userId: member.userId } : {}),
    name: hydrated.name,
    raceKey: hydrated.raceKey,
    sex: hydrated.sex,
    occupationName: hydrated.occupationName,
    controlMode: hydrated.controlMode || 'pc',
    aiDoctrine: hydrated.aiDoctrine || 'balanced',
    ...(hydrated.aiPersona ? { aiPersona: hydrated.aiPersona } : {}),
    isRecruitedAiPc: member.isRecruitedAiPc ?? hydrated.controlMode === 'aiPC',
    ...(hydrated.defaultWeaponId ? { defaultWeaponId: hydrated.defaultWeaponId } : {}),
    ...(hydrated.defaultArmorId ? { defaultArmorId: hydrated.defaultArmorId } : {}),
    ...(hydrated.defaultAlertness ? { defaultAlertness: hydrated.defaultAlertness } : {}),
    character: hydrated,
    joinedAt: member.joinedAt || new Date().toISOString()
  };

  return { member: normalizedMember, character: hydrated };
}

export interface InitializeAdventureInput {
  sessionId?: string;
  adventureId?: string;
  scenarioId?: string;
  squadId?: string;
  squad?: Partial<SquadRecord>;
  characters?: Array<Partial<CharacterRecord>>;
  procedure?: 1 | 2 | 3;
  waterReserveLiters?: number;
  customAdventure?: {
    title: string;
    subtitle?: string;
    themeThesis: string;
    lure: string;
    motivation: string;
    disclosureEpiphany: string;
    conclusion: string;
    inMediaRes?: boolean;
    littleAccomplishments: Array<Partial<AdventureFormulaMilestone> & { id: string; title: string; location: string; readAloud: string }>;
  };
}

function sceneToMilestone(scene: AdventureSceneDefinition): AdventureFormulaMilestone {
  return {
    id: scene.id,
    title: scene.title,
    purpose: scene.purpose,
    location: scene.location,
    ambient: scene.ambient,
    readAloud: scene.readAloud,
    coachTip: scene.coachTip,
    terrainClass: scene.terrainClass,
    rangeM: scene.rangeM,
    recommendedProcedure: scene.recommendedProcedure,
    inMediaRes: scene.inMediaRes,
    airTempC: scene.airTempC,
    humidityPct: scene.humidityPct,
    windKmh: scene.windKmh,
    localGravityG: scene.localGravityG,
    atmosphere: scene.atmosphere,
    radiationIntensity: scene.radiationIntensity,
    requiredChecks: scene.requiredChecks.map((c) => ({ ...c })),
    disclosureClue: scene.disclosureClue,
    npcs: scene.hostiles.map((h) => ({ ...h })),
    completed: false,
    outcomeNotes: []
  };
}

export function initializeAdventureSession(input: InitializeAdventureInput): {
  session: AdventureSessionState;
  mathAudit: MathAudit;
} {
  const starterMatch = input.squadId
    ? STARTER_TEAMS.find((t) => t.id === input.squadId)
    : undefined;

  const baseSquad: SquadRecord = input.squad
    ? {
        id: input.squad.id || input.squadId || 'custom-squad',
        name: input.squad.name || 'Operative Squad',
        purpose: input.squad.purpose || 'Caudex Regulum Expedition',
        members: (input.squad.members || []).map((m, i) => normalizeMemberRecord(m, i).member),
        ownerId: input.squad.ownerId,
        isStarter: input.squad.isStarter,
        isPublic: input.squad.isPublic,
        notes: input.squad.notes
      }
    : starterMatch
      ? structuredClone(starterMatch)
      : structuredClone(STARTER_TEAMS[0]);

  const roster: CharacterRecord[] =
    input.characters && input.characters.length > 0
      ? input.characters.map((c, idx) => normalizeMemberRecord(c as any, idx).character)
      : baseSquad.members.map((m, idx) => normalizeMemberRecord(m, idx).character);

  if (baseSquad.members.length === 0 && roster.length > 0) {
    baseSquad.members = roster.map((c, idx) => normalizeMemberRecord({ ...c, character: c }, idx).member);
  }
  baseSquad.memberIds = roster.map((c) => String(c.characterId || c.id));

  let milestones: AdventureFormulaMilestone[];
  let advId = input.adventureId || 'andromedian-rose';
  let title = '';
  let subtitle = '';
  let moduleUrl = '';
  let themeThesis = '';
  let lure = '';
  let motivation = '';
  let disclosureEpiphany = '';
  let conclusion = '';
  let inMediaRes = false;
  let recommendedProcedure: 1 | 2 | 3 = 2;

  if (input.customAdventure) {
    advId = input.adventureId || 'custom-adventure';
    const c = input.customAdventure;
    title = c.title;
    subtitle = c.subtitle || 'Custom Formula Approach Campaign';
    themeThesis = c.themeThesis;
    lure = c.lure;
    motivation = c.motivation;
    disclosureEpiphany = c.disclosureEpiphany;
    conclusion = c.conclusion;
    inMediaRes = Boolean(c.inMediaRes);
    milestones = c.littleAccomplishments.map((m, idx) => ({
      id: m.id || `milestone-${idx + 1}`,
      title: m.title,
      purpose: m.purpose || m.title,
      location: m.location,
      ambient: m.ambient || m.location,
      readAloud: m.readAloud,
      coachTip: m.coachTip,
      terrainClass: Number(m.terrainClass ?? 0),
      rangeM: Number(m.rangeM ?? 8),
      recommendedProcedure: m.recommendedProcedure ?? 2,
      inMediaRes: Boolean(m.inMediaRes),
      airTempC: Number(m.airTempC ?? 20),
      humidityPct: Number(m.humidityPct ?? 45),
      windKmh: Number(m.windKmh ?? 5),
      localGravityG: Number(m.localGravityG ?? 1.0),
      atmosphere: m.atmosphere || 'Standard 1.0 atm',
      radiationIntensity: Number(m.radiationIntensity ?? 0),
      requiredChecks: Array.isArray(m.requiredChecks) ? m.requiredChecks : [],
      disclosureClue: m.disclosureClue,
      npcs: Array.isArray(m.npcs) ? m.npcs : [],
      completed: false,
      outcomeNotes: []
    }));
    recommendedProcedure = input.procedure ?? milestones[0]?.recommendedProcedure ?? 2;
  } else {
    const entry = ADVENTURES_CATALOG.find((a) => a.id === advId) || ADVENTURES_CATALOG[0];
    advId = entry.id;
    title = entry.title;
    subtitle = entry.subtitle;
    moduleUrl = entry.moduleUrl;
    themeThesis = entry.themeThesis;
    lure = entry.lure;
    motivation = entry.motivation;
    disclosureEpiphany = entry.disclosureEpiphany;
    conclusion = entry.conclusion;
    milestones = entry.scenes.map(sceneToMilestone);
    const matchedScenario =
      input.scenarioId && entry.scenarios
        ? entry.scenarios.find((s) => s.id === input.scenarioId)
        : undefined;
    inMediaRes = Boolean(milestones[0]?.inMediaRes);
    recommendedProcedure =
      input.procedure ?? matchedScenario?.recommendedProcedure ?? milestones[0]?.recommendedProcedure ?? 2;
  }

  const defaultWaterReserve = Number((roster.length * 4).toFixed(2));
  const waterReserve =
    input.waterReserveLiters !== undefined ? Number(input.waterReserveLiters) : defaultWaterReserve;

  const avgEfficiency =
    roster.length > 0
      ? Number(
          (
            roster.reduce((sum, ch) => {
              const eff = calcEncumbranceEfficiency({
                ps: Number(ch.attributes?.ps ?? 50),
                move: Number(ch.secondaryStats?.move ?? 50),
                loadKg: Number(ch.vitals?.activeLoadKg ?? 12),
                durationHours: 0
              });
              return sum + eff.efficiencyPct / 100;
            }, 0) / roster.length
          ).toFixed(2)
        )
      : 1;

  const session: AdventureSessionState = {
    id: input.sessionId || `adv-${advId}-${Date.now()}`,
    adventureId: advId,
    title,
    subtitle,
    ...(moduleUrl ? { moduleUrl } : {}),
    themeThesis,
    lure,
    motivation,
    disclosureEpiphany,
    conclusion,
    inMediaRes,
    procedure: recommendedProcedure,
    currentMilestoneIndex: 0,
    completedMilestoneIds: [],
    unlockedDisclosures: [],
    epiphanyUnlocked: false,
    elapsedHours: 0,
    partyWaterConsumedLiters: 0,
    partyWaterReserveLiters: waterReserve,
    partyEfficiency: avgEfficiency,
    pacingPressure: 0,
    pacingLog: [
      {
        timestamp: new Date().toISOString(),
        action: 'INITIALIZE',
        summary: `Initialized "${title}" (${milestones.length} Little Accomplishments, Procedure ${recommendedProcedure}, In Media Res: ${inMediaRes ? 'YES' : 'NO'}).`
      }
    ],
    squad: baseSquad,
    partyRoster: roster,
    littleAccomplishments: milestones,
    activeEncounterId: null,
    status: 'active'
  };

  const mathAudit = createDiceRoller().buildMathAudit({
    tablesConsulted: ['Caudex Regulum Formula Approach Architecture', 'Table #1.3 Racial Averages', 'Table #2.9 Encumbrance'],
    modifiers: [
      { label: 'Party Operatives', value: roster.length },
      { label: 'Milestones', value: milestones.length },
      { label: 'Initial Water Reserve (L)', value: waterReserve },
      { label: 'Procedure Tier', value: recommendedProcedure }
    ],
    formulas: [
      `WaterReserve = Operatives (${roster.length}) * 4L = ${defaultWaterReserve}L`,
      `Formula Sequence: Thesis -> Lure -> Motivation -> ${milestones.length} Little Accomplishments -> Disclosure/Epiphany -> Conclusion`
    ]
  });

  return { session, mathAudit };
}

export function getAdventureState(session: AdventureSessionState): {
  summary: Record<string, unknown>;
  currentMilestone: AdventureFormulaMilestone | null;
  mathAudit: MathAudit;
} {
  const currentMilestone = session.littleAccomplishments[session.currentMilestoneIndex] || null;
  const totalMilestones = session.littleAccomplishments.length;
  const completedCount = session.completedMilestoneIds.length;
  const completionPct = totalMilestones > 0 ? Math.round((completedCount / totalMilestones) * 100) : 0;

  return {
    summary: {
      sessionId: session.id,
      adventureId: session.adventureId,
      title: session.title,
      status: session.status,
      procedure: session.procedure,
      inMediaRes: session.inMediaRes,
      progress: `${completedCount}/${totalMilestones} Little Accomplishments (${completionPct}%)`,
      currentMilestoneIndex: session.currentMilestoneIndex,
      epiphanyUnlocked: session.epiphanyUnlocked,
      unlockedDisclosures: session.unlockedDisclosures,
      elapsedHours: session.elapsedHours,
      partyWaterConsumedLiters: session.partyWaterConsumedLiters,
      partyWaterReserveLiters: session.partyWaterReserveLiters,
      partyEfficiency: session.partyEfficiency,
      pacingPressure: session.pacingPressure,
      partySummary: session.partyRoster.map((c) => ({
        id: c.characterId || c.id,
        name: c.name,
        raceKey: c.raceKey,
        controlMode: c.controlMode,
        aiDoctrine: c.aiDoctrine,
        performancePoints: c.vitals?.performancePoints
      }))
    },
    currentMilestone,
    mathAudit: createDiceRoller().buildMathAudit({
      tablesConsulted: ['Formula Approach State Tracker'],
      modifiers: [
        { label: 'Completed Milestones', value: `${completedCount}/${totalMilestones}` },
        { label: 'Elapsed Hours', value: session.elapsedHours },
        { label: 'Water Remaining (L)', value: session.partyWaterReserveLiters }
      ],
      formulas: [`CompletionPct = round((${completedCount} / ${Math.max(1, totalMilestones)}) * 100) = ${completionPct}%`]
    })
  };
}

export function advanceAdventureMilestone(
  rawSession: AdventureSessionState,
  input: {
    milestoneId?: string;
    hoursElapsed?: number;
    outcomeNote?: string;
    unlockEpiphany?: boolean;
    averageLoadKg?: number;
  } = {}
): {
  session: AdventureSessionState;
  completedMilestone: AdventureFormulaMilestone | null;
  nextMilestone: AdventureFormulaMilestone | null;
  environmentalClock: {
    hoursAdded: number;
    totalElapsedHours: number;
    waterUsedThisStepLiters: number;
    waterRemainingLiters: number;
    partyEfficiencyAfter: number;
    dehydrationWarning: boolean;
  };
  mathAudit: MathAudit;
} {
  const session = structuredClone(rawSession);
  const targetIdx = input.milestoneId
    ? session.littleAccomplishments.findIndex((m) => m.id === input.milestoneId)
    : session.currentMilestoneIndex;

  if (targetIdx < 0 || targetIdx >= session.littleAccomplishments.length) {
    throw new Error(`Milestone "${input.milestoneId ?? session.currentMilestoneIndex}" not found.`);
  }

  const milestone = session.littleAccomplishments[targetIdx];
  const hoursAdded = Math.max(0.25, Number(input.hoursElapsed ?? 2));

  // Environmental Water & Efficiency Clock via Table #2.10 Heat & Encumbrance rules
  let waterUsedThisStepLiters = 0;
  let effSum = 0;
  const partyCount = Math.max(1, session.partyRoster.length);
  const newTotalHours = Number((session.elapsedHours + hoursAdded).toFixed(2));

  session.partyRoster = session.partyRoster.map((char) => {
    const loadKg = Number(input.averageLoadKg ?? char.vitals?.activeLoadKg ?? 12);
    const raceAvg = RACIAL_AVERAGES[char.raceKey] || RACIAL_AVERAGES.human;
    const metrics = getCharacterMetrics(char, { armorId: char.defaultArmorId });
    const perceived = calcPerceivedHeatTempC(
      {
        airTempC: milestone.airTempC,
        humidityPct: milestone.humidityPct,
        windKmh: milestone.windKmh,
        loadKg,
        shade: milestone.windKmh > 0 && milestone.airTempC > 15 ? 'none' : 'indoor'
      },
      metrics,
      char.defaultArmorId || null
    );
    const heatRow = lookupTable2_10Heat(perceived.perceivedTempC);
    const baseLitersPerHour = 0.15; // 3.6L/day baseline
    const charWater = baseLitersPerHour * heatRow.h2oMultiplier * hoursAdded;
    waterUsedThisStepLiters += charWater;

    const eff = calcEncumbranceEfficiency({
      ps: Number(char.attributes?.ps ?? raceAvg.ps),
      move: Number(char.secondaryStats?.move ?? raceAvg.move),
      loadKg,
      durationHours: newTotalHours
    });
    const effFrac = Number((eff.efficiencyPct / 100).toFixed(2));
    effSum += effFrac;
    return {
      ...char,
      vitals: {
        ...char.vitals,
        activeEfficiency: effFrac
      }
    };
  });

  waterUsedThisStepLiters = Number(waterUsedThisStepLiters.toFixed(2));
  const partyEfficiencyAfter = Number((effSum / partyCount).toFixed(2));

  milestone.completed = true;
  if (input.outcomeNote) {
    milestone.outcomeNotes = [...(milestone.outcomeNotes || []), input.outcomeNote];
  }
  if (!session.completedMilestoneIds.includes(milestone.id)) {
    session.completedMilestoneIds.push(milestone.id);
  }
  if (milestone.disclosureClue && !session.unlockedDisclosures.includes(milestone.disclosureClue)) {
    session.unlockedDisclosures.push(milestone.disclosureClue);
  }

  session.elapsedHours = newTotalHours;
  session.partyWaterConsumedLiters = Number((session.partyWaterConsumedLiters + waterUsedThisStepLiters).toFixed(2));
  session.partyWaterReserveLiters = Number(
    Math.max(0, session.partyWaterReserveLiters - waterUsedThisStepLiters).toFixed(2)
  );
  session.partyEfficiency = partyEfficiencyAfter;

  const nextIdx = session.littleAccomplishments.findIndex((m) => !m.completed);
  const allDone = nextIdx === -1;
  session.currentMilestoneIndex = allDone ? session.littleAccomplishments.length - 1 : nextIdx;

  if (
    input.unlockEpiphany ||
    allDone ||
    session.completedMilestoneIds.length >= Math.max(1, session.littleAccomplishments.length - 1)
  ) {
    session.epiphanyUnlocked = true;
  }
  if (allDone) {
    session.status = 'concluded';
  }

  session.pacingLog.push({
    timestamp: new Date().toISOString(),
    action: 'ADVANCE_MILESTONE',
    summary: `Completed "${milestone.title}" (+${hoursAdded}h, water used ${waterUsedThisStepLiters}L, eff ${(
      partyEfficiencyAfter * 100
    ).toFixed(0)}%).`
  });

  const nextMilestone = allDone ? null : session.littleAccomplishments[session.currentMilestoneIndex];

  const mathAudit = createDiceRoller().buildMathAudit({
    tablesConsulted: ['Table #2.9 Encumbrance Endurance', 'Table #2.10 Heat & Hydration Multiplier'],
    modifiers: [
      { label: 'Milestone Ambient Temp (°C)', value: milestone.airTempC },
      { label: 'Hours Added', value: hoursAdded },
      { label: 'Water Used (L)', value: waterUsedThisStepLiters },
      { label: 'Party Efficiency', value: partyEfficiencyAfter }
    ],
    formulas: [
      `TotalHours = ${rawSession.elapsedHours} + ${hoursAdded} = ${newTotalHours}`,
      `WaterRemaining = max(0, ${rawSession.partyWaterReserveLiters} - ${waterUsedThisStepLiters}) = ${session.partyWaterReserveLiters}L`
    ]
  });

  return {
    session,
    completedMilestone: milestone,
    nextMilestone,
    environmentalClock: {
      hoursAdded,
      totalElapsedHours: newTotalHours,
      waterUsedThisStepLiters,
      waterRemainingLiters: session.partyWaterReserveLiters,
      partyEfficiencyAfter,
      dehydrationWarning: session.partyWaterReserveLiters <= 0
    },
    mathAudit
  };
}

export function escalateAdventureToCombat(
  rawSession: AdventureSessionState,
  input: {
    milestoneId?: string;
    procedure?: 1 | 2 | 3;
    manualRolls?: number[];
    rngSeed?: string;
  } = {}
): {
  session: AdventureSessionState;
  encounterState: EncounterState;
  payload: ReturnType<typeof buildAdventureEncounterPayload>;
  mathAudit: MathAudit;
} {
  const session = structuredClone(rawSession);
  const milestone = input.milestoneId
    ? session.littleAccomplishments.find((m) => m.id === input.milestoneId)
    : session.littleAccomplishments[session.currentMilestoneIndex];

  if (!milestone) {
    throw new Error('No active milestone found to escalate into combat.');
  }

  const chosenProc: 1 | 2 | 3 = input.procedure ?? milestone.recommendedProcedure ?? session.procedure;

  const payload = buildAdventureEncounterPayload({
    team: session.squad,
    characters: session.partyRoster,
    adventure: {
      id: session.adventureId,
      title: session.title,
      moduleUrl: session.moduleUrl
    },
    scene: {
      id: milestone.id,
      title: milestone.title,
      ambient: milestone.ambient,
      terrainClass: milestone.terrainClass,
      rangeM: milestone.rangeM,
      inMediaRes: milestone.inMediaRes,
      recommendedProcedure: chosenProc,
      readAloud: milestone.readAloud,
      coachTip: milestone.coachTip,
      hostiles: milestone.npcs
    },
    procedure: chosenProc,
    manualRolls: input.manualRolls,
    rngSeed: input.rngSeed
  });

  session.status = 'combat';
  session.activeEncounterId = payload.encounterState.id;
  session.pacingLog.push({
    timestamp: new Date().toISOString(),
    action: 'ESCALATE_COMBAT',
    summary: `Escalated "${milestone.title}" to Combat (Encounter "${payload.encounterState.id}", Procedure ${chosenProc}).`
  });

  const mathAudit = createDiceRoller({
    manualRolls: input.manualRolls,
    rngSeed: input.rngSeed
  }).buildMathAudit({
    tablesConsulted: ['Table #1.3 Racial Averages', 'Table #1.5 Damage Points', 'Combat Catalog'],
    modifiers: [
      { label: 'Procedure Tier', value: chosenProc },
      { label: 'Range (m)', value: milestone.rangeM },
      { label: 'Terrain Class', value: milestone.terrainClass },
      { label: 'In Media Res', value: String(milestone.inMediaRes) },
      { label: 'Party Combatants', value: session.partyRoster.length },
      { label: 'Hostiles', value: milestone.npcs.length }
    ],
    formulas: [
      `CombatantsSpawned = ${session.partyRoster.length} party + ${milestone.npcs.length} hostiles = ${payload.encounterState.combatants.length}`,
      `InitialStep = ${milestone.inMediaRes ? '2 (In Media Res — skip Surprise)' : '1 (Resolve Surprise)'}`
    ]
  });

  return { session, encounterState: payload.encounterState, payload, mathAudit };
}

export function syncAdventureFromCombat(
  rawSession: AdventureSessionState,
  encounterState: EncounterState,
  options: { recordCombatPerformance?: boolean } = {}
): {
  session: AdventureSessionState;
  syncedCharacters: Array<{ id: string; name: string; totalTaken: number; ammoRemaining: number; comPerformanceAdded: number }>;
  mathAudit: MathAudit;
} {
  const session = structuredClone(rawSession);
  const syncedCharacters: Array<{
    id: string;
    name: string;
    totalTaken: number;
    ammoRemaining: number;
    comPerformanceAdded: number;
  }> = [];

  session.partyRoster = session.partyRoster.map((char) => {
    const cid = String(char.characterId || char.id || '');
    const combatant = encounterState.combatants.find(
      (c) => c.faction === 'party' && (c.id === cid || c.name === char.name)
    );
    if (!combatant) return char;

    let updated = structuredClone(char);
    let totalTaken = 0;

    // Preserve granular Combat segments snapshot so subsequent escalations preserve left/right limbs
    const combatSegments: Record<string, { taken: number; max: number }> = {};
    for (const [k, seg] of Object.entries(combatant.segments)) {
      if (seg) {
        combatSegments[k] = { taken: seg.taken, max: seg.max };
        totalTaken += seg.taken;
      }
    }

    // Mirror primary torso/head/neck/tail damage to Chargen damagePoints too
    const nextDp = structuredClone(updated.damagePoints || {});
    const mirror = (dpKey: string, taken: number) => {
      if (nextDp[dpKey]) {
        nextDp[dpKey].current = Math.max(0, nextDp[dpKey].max - taken);
      }
    };
    if (combatant.segments.upperTorso) mirror('upperTorso', combatant.segments.upperTorso.taken);
    if (combatant.segments.midTorso) mirror('middleTorso', combatant.segments.midTorso.taken);
    if (combatant.segments.lowerTorso) mirror('lowerTorso', combatant.segments.lowerTorso.taken);
    if (combatant.segments.tail) mirror('tail', combatant.segments.tail.taken);

    updated.damagePoints = nextDp;
    updated.vitals = {
      ...updated.vitals,
      combatSegments,
      ammo: {
        ...(updated.vitals?.ammo || {}),
        [combatant.weaponId]: combatant.ammo
      }
    };

    let comPerformanceAdded = 0;
    if (options.recordCombatPerformance !== false) {
      const ppRes = awardOrSpendPerformancePoints({
        character: updated,
        action: 'award',
        category: 'COM',
        points: 1
      });
      updated = ppRes.updatedCharacter;
      comPerformanceAdded = 1;
    }

    syncedCharacters.push({
      id: cid,
      name: updated.name,
      totalTaken,
      ammoRemaining: combatant.ammo,
      comPerformanceAdded
    });
    return updated;
  });

  // Sync updated characters back into squad members
  session.squad.members = session.squad.members.map((m) => {
    const matched = session.partyRoster.find((c) => (c.characterId || c.id) === m.characterId);
    return matched ? { ...m, character: matched } : m;
  });

  session.status = 'active';
  session.activeEncounterId = null;
  session.pacingLog.push({
    timestamp: new Date().toISOString(),
    action: 'SYNC_FROM_COMBAT',
    summary: `Synced ${syncedCharacters.length} operatives from Encounter "${encounterState.id}" (Round ${encounterState.round}).`
  });

  const mathAudit = createDiceRoller().buildMathAudit({
    tablesConsulted: ['Combat-to-Character-Life State Bridge', 'Performance Point Ledger'],
    modifiers: syncedCharacters.map((sc) => ({
      label: `${sc.name} (DP Taken / Ammo)`,
      value: `${sc.totalTaken} DP / ${sc.ammoRemaining} shots`
    })),
    formulas: [`SyncedPartyCount = ${syncedCharacters.length}`]
  });

  return { session, syncedCharacters, mathAudit };
}

export function triggerAdventurePacingEvent(
  rawSession: AdventureSessionState,
  input: {
    reason?: string;
    stepDownProcedure?: boolean;
    hoursAdvanced?: number;
    pressureDelta?: number;
    manualRolls?: number[];
    rngSeed?: string;
  } = {}
): {
  session: AdventureSessionState;
  previousProcedure: 1 | 2 | 3;
  newProcedure: 1 | 2 | 3;
  pacingEvent: {
    pressureLevel: number;
    hazardTick: string;
    narrowedOptions: string[];
    procedureSteppedDown: boolean;
  };
  mathAudit: MathAudit;
} {
  const session = structuredClone(rawSession);
  const roller = createDiceRoller({ manualRolls: input.manualRolls, rngSeed: input.rngSeed });
  const clockRollValue = roller.rollD10('Pacing Clock Hazard Die (1:10sd)');

  const previousProcedure = session.procedure;
  const shouldStepDown = input.stepDownProcedure !== false;
  const newProcedure: 1 | 2 | 3 = shouldStepDown
    ? (Math.max(1, previousProcedure - 1) as 1 | 2 | 3)
    : previousProcedure;

  const pressureDelta = Math.max(1, Number(input.pressureDelta ?? 1));
  session.pacingPressure += pressureDelta;
  session.procedure = newProcedure;

  const hoursAdvanced = Math.max(0.25, Number(input.hoursAdvanced ?? 0.5));
  session.elapsedHours = Number((session.elapsedHours + hoursAdvanced).toFixed(2));

  const currentMilestone = session.littleAccomplishments[session.currentMilestoneIndex];
  const sceneName = currentMilestone?.title || session.title;

  const hazardTable: Record<number, string> = {
    1: `Immediate patrol sweep closes exit vector in ${sceneName}.`,
    2: `Enemy comms intercept tightens hostile alertness by one tier.`,
    3: `Environmental shift (heat/visibility/gravity surge) forces immediate movement.`,
    4: `Reinforcement ETA halves — stalling longer triggers direct breach.`,
    5: `Target/objective relocation clock ticks closer to extraction cutoff.`
  };
  const hazardIdx = ((clockRollValue - 1) % 5) + 1;
  const hazardTick = hazardTable[hazardIdx];

  const narrowedOptions = [
    `Option A (Direct Action): Force decisive resolution at "${sceneName}" using Procedure ${newProcedure}.`,
    `Option B (Tactical Pivot): Trade time/position for a Disclosure clue (${currentMilestone?.disclosureClue || 'Primary Lead'}).`
  ];

  const summary = `${input.reason ? `${input.reason}: ` : ''}${hazardTick} Pacing Pressure -> ${
    session.pacingPressure
  }. Procedure ${previousProcedure} -> ${newProcedure}.`;

  session.pacingLog.push({
    timestamp: new Date().toISOString(),
    action: 'KEEP_ACTION_ALIVE',
    summary
  });

  const mathAudit = roller.buildMathAudit({
    tablesConsulted: ['Caudex Regulum — Keeping the Action Alive', 'Procedure Step-Down Rule (3 -> 2 -> 1)'],
    modifiers: [
      { label: 'Previous Procedure', value: previousProcedure },
      { label: 'New Procedure', value: newProcedure },
      { label: 'Pacing Pressure', value: session.pacingPressure },
      { label: 'Elapsed Hours Added', value: hoursAdvanced }
    ],
    formulas: [
      `Procedure = max(1, ${previousProcedure} - ${shouldStepDown ? 1 : 0}) = ${newProcedure}`,
      `HazardIndex = ((${clockRollValue} - 1) % 5) + 1 = ${hazardIdx}`
    ]
  });

  return {
    session,
    previousProcedure,
    newProcedure,
    pacingEvent: {
      pressureLevel: session.pacingPressure,
      hazardTick,
      narrowedOptions,
      procedureSteppedDown: newProcedure < previousProcedure
    },
    mathAudit
  };
}

export interface ManageSquadInput {
  action: 'get' | 'create_or_update' | 'upsert_member' | 'remove_member' | 'set_doctrine' | 'set_loadout';
  starterPresetId?: string;
  squad?: Partial<SquadRecord>;
  member?: Partial<SquadMemberRecord> & { characterId?: string; id?: string };
  characterId?: string;
  controlMode?: ControlMode;
  aiDoctrine?: AiDoctrineId;
  aiPersona?: string;
  weaponId?: WeaponId;
  armorId?: ArmorId;
  alertness?: AlertnessKey;
}

export function manageSquadState(
  existingSquad: SquadRecord | undefined,
  input: ManageSquadInput
): {
  squad: SquadRecord;
  mathAudit: MathAudit;
} {
  let squad: SquadRecord;

  if (input.squad) {
    const members = (input.squad.members || existingSquad?.members || []).map((m, i) =>
      normalizeMemberRecord(m, i).member
    );
    squad = {
      id: input.squad.id || existingSquad?.id || `squad-${Date.now()}`,
      name: input.squad.name || existingSquad?.name || 'Custom Operative Squad',
      purpose: input.squad.purpose || existingSquad?.purpose || 'Frontier Operations',
      notes: input.squad.notes ?? existingSquad?.notes,
      ownerId: input.squad.ownerId ?? existingSquad?.ownerId,
      isStarter: input.squad.isStarter ?? existingSquad?.isStarter,
      isPublic: input.squad.isPublic ?? existingSquad?.isPublic,
      formationDate: input.squad.formationDate ?? existingSquad?.formationDate ?? new Date().toISOString().slice(0, 10),
      members,
      memberIds: members.map((m) => m.characterId)
    };
  } else if (existingSquad) {
    squad = structuredClone(existingSquad);
  } else {
    const preset = STARTER_TEAMS.find((t) => t.id === input.starterPresetId) || STARTER_TEAMS[0];
    squad = structuredClone(preset);
  }

  if (input.action === 'upsert_member' && input.member) {
    const normalized = normalizeMemberRecord(input.member, squad.members.length).member;
    const idx = squad.members.findIndex((m) => m.characterId === normalized.characterId);
    if (idx >= 0) {
      squad.members[idx] = { ...squad.members[idx], ...normalized };
    } else {
      squad.members.push(normalized);
    }
  } else if (input.action === 'remove_member' && input.characterId) {
    squad.members = squad.members.filter((m) => m.characterId !== input.characterId);
  } else if ((input.action === 'set_doctrine' || input.action === 'set_loadout') && input.characterId) {
    const idx = squad.members.findIndex((m) => m.characterId === input.characterId);
    if (idx < 0) {
      throw new Error(`Member "${input.characterId}" not found in squad "${squad.id}".`);
    }
    const target = squad.members[idx];
    const nextControlMode = input.controlMode ? normalizeControlMode(input.controlMode) : target.controlMode;
    const nextDoctrine = input.aiDoctrine
      ? normalizeAiDoctrine(input.aiDoctrine, target)
      : target.aiDoctrine || inferDefaultAiDoctrine(target);

    const updatedChar: CharacterRecord | undefined = target.character
      ? {
          ...target.character,
          controlMode: nextControlMode,
          aiDoctrine: nextDoctrine,
          ...(input.aiPersona !== undefined ? { aiPersona: input.aiPersona } : {}),
          ...(input.weaponId ? { defaultWeaponId: input.weaponId } : {}),
          ...(input.armorId ? { defaultArmorId: input.armorId } : {}),
          ...(input.alertness ? { defaultAlertness: input.alertness } : {})
        }
      : undefined;

    squad.members[idx] = {
      ...target,
      controlMode: nextControlMode,
      aiDoctrine: nextDoctrine,
      ...(input.aiPersona !== undefined ? { aiPersona: input.aiPersona } : {}),
      isRecruitedAiPc: nextControlMode === 'aiPC',
      ...(input.weaponId ? { defaultWeaponId: input.weaponId } : {}),
      ...(input.armorId ? { defaultArmorId: input.armorId } : {}),
      ...(input.alertness ? { defaultAlertness: input.alertness } : {}),
      ...(updatedChar ? { character: updatedChar } : {})
    };
  }

  squad.memberIds = squad.members.map((m) => m.characterId);

  const mathAudit = createDiceRoller().buildMathAudit({
    tablesConsulted: ['aiPC Tactical Doctrines', 'Squad Control Mode Matrix'],
    modifiers: [
      { label: 'Squad Action', value: input.action },
      { label: 'Total Members', value: squad.members.length },
      { label: 'PCs', value: squad.members.filter((m) => m.controlMode === 'pc').length },
      { label: 'aiPCs', value: squad.members.filter((m) => m.controlMode === 'aiPC').length }
    ],
    formulas: [`MemberCount = ${squad.members.length}`]
  });

  return { squad, mathAudit };
}
