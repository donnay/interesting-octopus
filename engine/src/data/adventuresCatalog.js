import { hydrateCharacter } from './chargenRules';
import {
  normalizeSpeciesName,
  spawnCombatant,
  WEAPONS,
  ARMORS
} from '../../../mcp-combat/src/engine/index.ts';

export const ADVENTURE_HANDOFF_STORAGE_KEY = 'caudex_adventure_handoff';
export const ACTIVE_ADVENTURE_CONTEXT_KEY = 'caudex_active_context';

/**
 * Built-in Canonical Squads so unauthenticated visitors or tables without saved teams
 * can immediately run Adventure Setup -> Scene Launch -> Combat Wizard & Character Life.
 */
export const STARTER_TEAMS = [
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
        characterId: 'nixole-watch',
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
        characterId: 'ktchk-watch',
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

/**
 * Canonical Genesis Adventures & Playable Scenes derived from Caudex Regulum modules.
 */
export const ADVENTURES_CATALOG = [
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
    scenarios: null,
    scenes: [
      {
        id: 'skyhook-tubecar',
        title: 'Scene 1: Quito Skyhook & Vacuum Tube Car',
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
        hostiles: [
          {
            id: 'loyalist-guard-1',
            name: 'Corporate Loyalist Guard Alpha',
            role: 'Kidnapping Enforcer',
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
        hostiles: [
          {
            id: 'hotel-raider-1',
            name: 'Syndicate Breacher',
            role: 'Arms-Dealer Hireling',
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
        location: 'Lower City Tavern • Dance Floor & VidScreen Lounge',
        schematicImage: '/images/ARose-BarPlan-Medium.webp',
        schematicCaption: 'Canonical floorplan of The Bar showing swinging entrance doors, dance floor, tables, and coat check',
        rangeM: 4.5,
        terrainClass: 2,
        inMediaRes: true,
        recommendedProcedure: 1,
        ambient: 'Thumping Bass • Spilled Spirits & Ozone Static from 3-D VidScreen',
        readAloud:
          'Bass vibrates through the tavern tables as a breaking 3-D news broadcast flashes doctored footage accusing your squad of kidnapping Princess Agina—followed by King P’han Jerado offering a 100,000-dit bounty. Across the dance floor, chairs scrape backward as three armed patrons reach for concealed sidearms.',
        coachTip:
          'Remember weapons were checked at the door unless smuggled! Procedure 1 (Space Opera) keeps a chaotic tavern brawl brisk and cinematic.',
        hostiles: [
          {
            id: 'bounty-patron-1',
            name: 'Bounty Patron (Table 3)',
            role: 'Greedy Opportunist',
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
        hostiles: [
          {
            id: 'ruffian-alpha',
            name: 'Syndicate Enforcer Alpha',
            role: 'Type I Syndicate Enforcer',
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
        location: 'Converted Spacecraft Shop • Room 2 & Shop Floor',
        schematicImage: '/images/ARose-Warehouse-plan-Medium.webp',
        schematicCaption: 'Warehouse layout showing Customer Waiting Area (#2), Offices (#1, #3–#6), and Shop Floor (#9)',
        rangeM: 9,
        terrainClass: 3,
        inMediaRes: false,
        recommendedProcedure: 3,
        ambient: 'Grease-Soaked Pits • Stale Machine Odor & Overhead Thermal Turret Hum',
        readAloud:
          'Across the converted repair shop floor, stacked crates of illicit Military Laser Rifles bear shipments meant for both the King and the Corporate Loyalists. Above the south-east corner of the waiting room ceiling, a red thermal-tracking lens pivots onto your heat signatures.',
        coachTip:
          'Hardcore Procedure 3 shines here: watch for the thermal Sphere Gun trigger (PR -30 / AG check) and crates giving 1/4–1/2 cover.',
        hostiles: [
          {
            id: 'warehouse-sphere',
            name: 'Ceiling Thermal Sphere Gun',
            role: 'Heat-Seeking Sentry Construct',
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
            role: 'Black-Market Mercenary',
            faction: 'hostile',
            race: 'Human',
            weaponId: 'fusionRifle',
            armorId: 'prismSuit',
            alertness: 'Expecting',
            stance: 'coverHalf'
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
        hostiles: [
          {
            id: 'aracnian-raider-1',
            name: "K'k'to'pok Boarding Raider",
            role: 'Aracnian Mining Corsair',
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
        location: "Spiaer-Class Scout Cruiser Chk'o'o'ka — Bridge & Command Deck",
        schematicImage: '/images/Chk_O_O_Ka.jpg',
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
        hostiles: [
          {
            id: 'aracnian-commander',
            name: "Chk'o'o'ka Bridge Watch",
            role: 'Aracnian Cruiser Officer',
            faction: 'hostile',
            race: 'Blue Aracnian',
            weaponId: 'policeLaser',
            armorId: 'prismSuit',
            alertness: 'Expecting',
            stance: 'coverHalf'
          },
          {
            id: 'aracnian-gunner',
            name: 'Gunnery Bay Trooper',
            role: 'Pirate Gunner',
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
        hostiles: [
          {
            id: 'polar-sentry-1',
            name: 'South Pole Sentry Alpha',
            role: 'Aracnian Perimeter Guard',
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
        hostiles: [
          {
            id: 'pirate-warden',
            name: 'Pirate Cellblock Warden',
            role: 'Aracnian Veteran',
            faction: 'hostile',
            race: 'Blue Aracnian',
            weaponId: 'stormHvlcmg',
            armorId: 'armoredVest',
            alertness: 'Combat',
            stance: 'coverHalf'
          },
          {
            id: 'base-sphere-sentry',
            name: 'Detention Sphere Turret',
            role: 'Automated Security Sphere',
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
    scenarios: null,
    scenes: [
      {
        id: 'camp-dawn-ambush',
        title: 'Scene 1: Pre-Dawn Camp Clearing Ambush',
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
        hostiles: [
          {
            id: 'vaughn',
            name: 'Vaughn',
            role: 'Stalking Mercenary',
            faction: 'hostile',
            race: 'Human',
            stats: { PS: 50, AG: 50, CO: 50, PR: 53, AIM: 67, BRAWL: 52, MOVE: 50 },
            weaponId: 'fusionRifle',
            armorId: 'armoredVest',
            alertness: 'Expecting',
            stance: 'standing'
          }
        ]
      },
      {
        id: 'deep-jungle-pursuit',
        title: 'Scene 2: Deep Carakuss Canopy Extraction',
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
        hostiles: [
          {
            id: 'jungle-tracker-1',
            name: 'Carakuss Flamer Specialist',
            role: 'Syndicate Pursuer',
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
  }
];

/**
 * Infers sensible Genesis combat weapon, armor, and alertness from character notes & race.
 */
export function inferDefaultLoadout(rawChar) {
  const char = hydrateCharacter(rawChar || {});
  const race = normalizeSpeciesName(char.raceKey || char.race || 'Human');
  const notes = `${char.weaponsNotes || ''} ${char.notes?.weapons || ''} ${char.equipmentNotes || ''}`.toLowerCase();
  const occ = `${char.occupationName || char.vitals?.occupationName || ''}`.toLowerCase();
  const inv = Array.isArray(char.vitals?.inventory) ? char.vitals.inventory : [];

  const invWeapon = inv.find((item) => item?.combatWeaponId && WEAPONS[item.combatWeaponId]);
  const invArmor = inv.find((item) => item?.combatArmorId && ARMORS[item.combatArmorId]);

  const equippedWeaponId =
    char.vitals?.equippedWeaponId && WEAPONS[char.vitals.equippedWeaponId]
      ? char.vitals.equippedWeaponId
      : invWeapon?.combatWeaponId || null;
  const equippedArmorId =
    char.vitals?.equippedArmorId && ARMORS[char.vitals.equippedArmorId]
      ? char.vitals.equippedArmorId
      : invArmor?.combatArmorId || null;

  let weaponId = equippedWeaponId || char.defaultWeaponId || 'autolaser';
  if (!equippedWeaponId && !char.defaultWeaponId) {
    if (notes.includes('fusion')) weaponId = 'fusionRifle';
    else if (notes.includes('sting')) weaponId = 'stingRay';
    else if (notes.includes('hvlcmg') || notes.includes('storm')) weaponId = 'stormHvlcmg';
    else if (notes.includes('flamer')) weaponId = 'ee99Flamer';
    else if (notes.includes('wrist')) weaponId = 'wristLaser';
    else if (notes.includes('screamer') || notes.includes('conk') || notes.includes('stun')) weaponId = 'screamer';
    else if (notes.includes('sword')) weaponId = 'laserSword';
    else if (notes.includes('carbine') || notes.includes('rifle') || occ.includes('mercenary') || occ.includes('militia')) weaponId = 'policeLaser';
    else if (race === 'Vjesperé' || occ.includes('medic')) weaponId = 'screamer';
  }

  let armorId = equippedArmorId || char.defaultArmorId || 'vacSuit';
  if (!equippedArmorId && !char.defaultArmorId) {
    if (notes.includes('prism')) armorId = 'prismSuit';
    else if (notes.includes('living')) armorId = 'livingArmor';
    else if (notes.includes('vest') || notes.includes('ablative') || notes.includes('ballistic')) armorId = 'armoredVest';
    else if (notes.includes('none') || notes.includes('street') || notes.includes('unarm')) armorId = 'none';
  }

  const alertness = char.defaultAlertness || 'Combat';
  const stance = 'standing';

  if (!WEAPONS[weaponId]) weaponId = 'autolaser';
  if (!ARMORS[armorId]) armorId = 'vacSuit';

  const controlMode = char.controlMode === 'aiPC' ? 'aiPC' : 'pc';
  const aiDoctrine = char.aiDoctrine || 'balanced';
  const aiPersona = char.aiPersona || '';

  return { weaponId, armorId, alertness, stance, controlMode, aiDoctrine, aiPersona };
}

/**
 * Converts a full/hydrated Vault/Public/Starter Genesis character into an engine Combatant.
 */
export function convertCharacterToCombatant(rawChar, overrideLoadout = {}) {
  const char = hydrateCharacter(rawChar || {});
  const race = normalizeSpeciesName(char.raceKey || char.race || 'Human');
  const attrs = char.attributes || {};
  const sec = char.secondaryStats || {};
  const defaults = inferDefaultLoadout(char);

  const ps = Number(attrs.ps ?? 50);
  const ag = Number(attrs.ag ?? 50);
  const co = Number(attrs.co ?? 50);
  const pr = Number(attrs.pr ?? 50);
  const aim = Number(sec.aim ?? 50);
  const brawl = Number(sec.brawl ?? 50);
  const move = Number(sec.move ?? 50);

  const alertness = overrideLoadout.alertness ?? defaults.alertness;
  const controlMode = (overrideLoadout.controlMode ?? defaults.controlMode) === 'aiPC' ? 'aiPC' : 'pc';
  const aiDoctrine = overrideLoadout.aiDoctrine ?? defaults.aiDoctrine;
  const aiPersona = overrideLoadout.aiPersona ?? defaults.aiPersona;
  const baseRole = char.occupationName || char.vitals?.occupationName || 'Player Operative';

  return spawnCombatant({
    id: char.characterId || char.id || `pc-${Date.now()}`,
    name: char.name || 'Unnamed Operative',
    role: controlMode === 'aiPC' && !baseRole.includes('aiPC') ? `${baseRole} (aiPC)` : baseRole,
    faction: 'party',
    controlMode,
    aiDoctrine,
    aiPersona: aiPersona || undefined,
    race,
    stats: {
      PS: ps,
      AG: ag,
      CO: co,
      PR: pr,
      AIM: aim,
      BRAWL: brawl,
      MOVE: move
    },
    weaponId: overrideLoadout.weaponId ?? defaults.weaponId,
    armorId: overrideLoadout.armorId ?? defaults.armorId,
    alertness,
    stance: overrideLoadout.stance ?? defaults.stance,
    awake: alertness !== 'Sleeping'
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
  procedure
}) {
  const chosenProcedure = procedure ?? scenario?.recommendedProcedure ?? scene.recommendedProcedure ?? 2;
  const partyCombatants = characters.map((char) => {
    const cid = char.characterId || char.id;
    return convertCharacterToCombatant(char, loadouts[cid] || {});
  });

  const hostileCombatants = (scene.hostiles || []).map((h, idx) =>
    spawnCombatant({
      id: h.id || `hostile-${idx + 1}`,
      name: h.name,
      role: h.role || 'Hostile Opponent',
      faction: 'hostile',
      race: h.race || 'Human',
      stats: h.stats,
      weaponId: h.weaponId || 'autolaser',
      armorId: h.armorId || 'none',
      alertness: h.alertness || 'Combat',
      stance: h.stance || 'standing'
    })
  );

  const allCombatants = [...partyCombatants, ...hostileCombatants];
  const inMediaRes = Boolean(scene.inMediaRes);
  const firstParty = partyCombatants[0];
  const firstHostile = hostileCombatants[0];

  const encounterTitle = scenario
    ? `${adventure.title} (${scenario.label}) — ${scene.title}`
    : `${adventure.title} — ${scene.title}`;

  const encounterState = {
    id: `adv-${adventure.id}-${scene.id}`,
    presetKey: 'custom',
    title: encounterTitle,
    ambient: scene.ambient,
    terrainClass: scene.terrainClass,
    rangeM: scene.rangeM,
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
        text: `Launched "${encounterTitle}" with team "${team?.name || 'Operative Squad'}" (${partyCombatants.filter((c) => c.controlMode !== 'aiPC').length} PC, ${partyCombatants.filter((c) => c.controlMode === 'aiPC').length} aiPC vs ${hostileCombatants.length} Hostiles, Range ${scene.rangeM}m, Terrain Class ${scene.terrainClass}).`
      }
    ]
  };

  const mcpCreateArgs = {
    preset: undefined,
    procedure: chosenProcedure,
    title: encounterTitle,
    ambient: scene.ambient,
    terrainClass: scene.terrainClass,
    rangeM: scene.rangeM,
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
    moduleUrl: adventure.moduleUrl,
    encounterState,
    mcpCreateArgs,
    defaultAttackerId: firstParty?.id || allCombatants[0]?.id,
    defaultTargetId: firstHostile?.id || allCombatants[allCombatants.length - 1]?.id,
    narration: {
      title: scene.title,
      text: scene.readAloud,
      coachTip: scene.coachTip
    }
  };
}

/**
 * Persists the live Adventure Setup selection state (Team, deployed characters with vitals/ages,
 * tactical loadouts, Adventure, Scenario, and Scene) so Character Life and Combat Wizard stay synced.
 */
export function saveActiveAdventureContext(contextPayload) {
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

/**
 * Loads the active Team / Characters / Adventure / Scene context stored by Adventure Setup,
 * falling back to session handoff if available.
 */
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
            .filter((c) => c.faction === 'party')
            .map((c) =>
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
