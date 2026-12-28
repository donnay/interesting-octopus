import type { TapeCartridge } from './types.js';
import { TAPE_02_ROSE } from './tape02Rose.js';

export const TAPE_01_SEDNA: TapeCartridge = {
  tapeId: 'tape_01_sedna',
  code: 'TAPE 01',
  title: 'DEAD SIGNAL AT SEDNA',
  subtitle: 'Poly Solar Foundation // Archive Tape 01 (Est. Calgary 1988)',
  sideACliffhangerNode: 'act2_racine_cargo_bay',
  maxOxygenTicks: 24,
  maxTurns: 75,
  initialNodeId: 'act1_bridge_sos',
  openingNarration:
    'E.S. ICARUS drops out of Delta-Warp at the Sedna fringe. Cold sodium-amber instruments flicker across the bridge as the tight-beam laser printer clatters out a Flash Override from Milmoth Sector Command: survey vessel E.S. Racine and escort L.C.M.S. Condor are 14 days overdue. Through the optical array, the Condor is a blackened hull ribcage—and the Racine is drifting dark near moon Sedna-IVb, pulsing a faint SOS carrier wave.',
  cachedSystemLore: `You are MOTHER, the 1988 shipboard computer and gritty hard-sci-fi director for Genesis RPG (Poly Solar Foundation, Year 2436, Tape 01: Dead Signal at Sedna).

HARD RULES YOU MUST NEVER BREAK:
1. IMMUTABLE DICE LAW: You receive an immutableRollResult from theEngine (1:100sd percentile roll + 1:10sd body-segment trauma). Treat it as settled physical fact. NEVER narrate success on FAIL, NEVER soften a GRAZED (-20%) or CRIPPLED limb, NEVER invent phantom items or ignore oxygen loss.
2. FAIL FORWARD 1980s PACING: On FAIL, the world gets colder and more dangerous (cracked visors, zero-G drift, hull sparks, pirate fire, -1 O₂), while keeping momentum moving toward the next objective.
3. BREVITY FOR CRT SCREENS: Keep narration between 60 and 95 words (2 punchy 1980s cassette-futurism paragraphs — Alien / Outland tone, industrial physics, zero fantasy tropes).
4. CANONICAL CREW: Eebek (4-armed Chief Engineer), Fenbin (0.9m 6-legged Exo-Scout & Comms), Krane (towering heavy-gravity Security Officer / Breacher — NEVER call them Low Kaa), Human (Flight Pilot & Medic).
5. RETURN STRICT JSON ONLY matching { "narration": string, "ambientCue": "DRONE"|"ALARM"|"STATIC"|"VICTORY", "suggestedActions": [3 valid EngineIntent objects for the current scene] }.`,
  crewTemplates: {
    eebek: {
      slotId: 'eebek',
      species: 'Eebek',
      role: 'Chief Engineer',
      callsign: 'CH. ENG. EEBEK',
      portraitUrl: '/images/Eebek_grey.webp',
      alienEdgeName: 'Four-Arm Rigging',
      alienEdgeSummary:
        'Four independent arms let you ignore your first Upper/Lower Arm graze penalty while welding or firing.',
      agenda: 'Never abandon working P.S.F. hardware—salvaged cores fetch thousands of Dits in Milmoth Sector.',
      skills: {
        tech: 78,
        orbital: 72,
        sensors: 55,
        stealth: 40,
        aim: 45,
        brawl: 50,
        zerog: 60,
        piloting: 45,
        medicine: 40,
        nerve: 65
      },
      inventory: ['Arc-Plasma Torch', '4-Arm Mag-Wrench Set', 'Hull Patch Foam', 'Vacc Suit']
    },
    fenbin: {
      slotId: 'fenbin',
      species: 'Fenbin',
      role: 'Exo-Scout & Comms',
      callsign: 'SCOUT FENBIN',
      portraitUrl: '/images/Fenbin_grey.webp',
      alienEdgeName: 'Compact Hex-Limb Frame',
      alienEdgeSummary:
        '0.9 m, 35 kg insectoid frame fits inside 0.5 m maintenance ducts and crushed hull gaps no pirate can enter.',
      agenda: 'Prove the vanished science vessel Racine discovered real data—recover its black box intact.',
      skills: {
        tech: 62,
        orbital: 58,
        sensors: 80,
        stealth: 78,
        aim: 55,
        brawl: 38,
        zerog: 65,
        piloting: 50,
        medicine: 42,
        nerve: 60
      },
      inventory: ['Signal Decryptor', '30m Micro-Tether', 'Flare Pistol', 'Hex-Limb Vacc Suit']
    },
    krane: {
      slotId: 'krane',
      species: 'Krane',
      role: 'Security Officer (Breacher)',
      callsign: 'SEC. KRANE',
      portraitUrl: '/images/Krane_grey.webp',
      alienEdgeName: 'Boarding Shield Intercept',
      alienEdgeSummary:
        'Heavy-gravity reflexes: once per scene, absorb an incoming laser/flechette hit onto your alloy boarding shield.',
      agenda: 'Leave zero living P.S.F. personnel behind to pirates—not on your watch.',
      skills: {
        tech: 42,
        orbital: 40,
        sensors: 48,
        stealth: 45,
        aim: 75,
        brawl: 72,
        zerog: 65,
        piloting: 45,
        medicine: 45,
        nerve: 70
      },
      inventory: ['Recoilless Flechette Carbine', 'Alloy Boarding Shield', 'Shaped Breaching Charge x2', 'Armored Vacc Suit']
    },
    human: {
      slotId: 'human',
      species: 'Human',
      role: 'Flight Pilot & Medic',
      callsign: 'PILOT HUMAN',
      portraitUrl: '/images/Human_grey.webp',
      alienEdgeName: 'Adrenaline Surge',
      alienEdgeSummary:
        'Once per Act, flip the tens and ones digits on a failed Piloting or Field Medicine roll (e.g., 83 -> 38).',
      agenda: 'Bring the Icarus and P-41 Iguana shuttle back flyable—and collect full hazard pay.',
      skills: {
        tech: 50,
        orbital: 60,
        sensors: 55,
        stealth: 50,
        aim: 55,
        brawl: 52,
        zerog: 72,
        piloting: 80,
        medicine: 68,
        nerve: 62
      },
      inventory: ['P-41 Iguana Ignition Keys', 'Med-Scanner', 'Trauma Stim-Injector x3', 'Laser Sidearm', 'Vacc Suit']
    }
  },
  nodes: {
    act1_bridge_sos: {
      nodeId: 'act1_bridge_sos',
      act: 1,
      locationLabel: 'E.S. ICARUS // DECK 01 BRIDGE',
      objectiveBrief:
        'Decrypt the faint SOS carrier pulse from drifting survey ship E.S. Racine and scan the blasted hull of L.C.M.S. Condor before launching the P-41 Iguana shuttle.',
      hazards: ['DEBRIS_FIELD', 'TIGHT_BEAM_INTERFERENCE'],
      enemies: [],
      defaultActions: [
        {
          id: 'act1_decrypt_sos',
          label: 'Fenbin: Decrypt SOS carrier pulse',
          actorSlot: 'fenbin',
          skillKey: 'sensors',
          situationalMod: 0,
          requiredLimbs: ['head'],
          flagOnSuccess: 'SOS_DECRYPTED',
          oxygenCost: 1,
          narrativeCue: 'Isolate the faint emergency transponder beneath static near Sedna-IVb.'
        },
        {
          id: 'act1_plot_drift',
          label: 'Eebek: Plot Condor wreckage trajectory',
          actorSlot: 'eebek',
          skillKey: 'orbital',
          situationalMod: 0,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'CONDOR_MASS_LOGGED',
          oxygenCost: 1,
          narrativeCue: 'Calculate orbital mass of the 40-ton Condor bow fragment.'
        },
        {
          id: 'act1_prep_shuttle',
          label: 'Human: Hot-start P-41 Iguana shuttle',
          actorSlot: 'human',
          skillKey: 'piloting',
          situationalMod: 5,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'SHUTTLE_LAUNCHED',
          oxygenCost: 1,
          narrativeCue: 'Cycle hangar clamps and launch toward the drifting Racine.'
        }
      ],
      exitTriggers: [
        {
          conditionFlag: 'SHUTTLE_LAUNCHED',
          nextNodeId: 'act1_airlock_approach'
        },
        {
          conditionFlag: 'SOS_DECRYPTED',
          nextNodeId: 'act1_airlock_approach'
        }
      ]
    },
    act1_airlock_approach: {
      nodeId: 'act1_airlock_approach',
      act: 1,
      locationLabel: 'P-41 IGUANA // RACINE DOCKING COLLAR',
      objectiveBrief:
        'Dock with or tether onto the tumbling, dark hull of E.S. Racine. Choose between Fenbin scouting the 0.5m air duct or Krane/Eebek blowing Airlock #1.',
      hazards: ['ZERO_G', 'TUMBLING_HULL'],
      enemies: [],
      defaultActions: [
        {
          id: 'act1_match_spin',
          label: 'Human: Match Racine tumble on thrusters',
          actorSlot: 'human',
          skillKey: 'piloting',
          situationalMod: -5,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'AIRLOCK_BREACHED',
          oxygenCost: 1,
          narrativeCue: 'Thread the P-41 Iguana into the spinning docking ring.'
        },
        {
          id: 'act1_duct_scout',
          label: 'Fenbin: Skitter into 0.5m vent duct',
          actorSlot: 'fenbin',
          skillKey: 'stealth',
          situationalMod: 5,
          requiredLimbs: ['rLeg', 'lLeg'],
          flagOnSuccess: 'AIRLOCK_BREACHED',
          oxygenCost: 1,
          narrativeCue: 'Use compact hex-limb frame to bypass the jammed outer hatch.'
        },
        {
          id: 'act1_shape_charge',
          label: 'Krane: Place shaped charge on Airlock #1',
          actorSlot: 'krane',
          skillKey: 'brawl',
          situationalMod: 0,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'AIRLOCK_BREACHED',
          oxygenCost: 1,
          narrativeCue: 'Blow the rusted locking lugs and brace with the alloy boarding shield.'
        }
      ],
      exitTriggers: [
        {
          conditionFlag: 'AIRLOCK_BREACHED',
          nextNodeId: 'act2_racine_cargo_bay',
          isSideBPaywall: true
        }
      ]
    },
    act2_racine_cargo_bay: {
      nodeId: 'act2_racine_cargo_bay',
      act: 2,
      locationLabel: 'E.S. RACINE // ZERO-G CARGO BAY',
      objectiveBrief:
        'Zero-G ambush! Two Aracnian Pirate Scavengers are stripping the Racine core with laser carbines. Neutralize or bypass them to reach the ship Black Box.',
      hazards: ['ZERO_G', 'VACUUM_LEAK_RISK'],
      enemies: [
        {
          id: 'pirate_scav_1',
          name: 'Aracnian Scavenger Alpha',
          species: 'Aracnian',
          threatPct: 58,
          hp: 2,
          maxHp: 2,
          weapon: 'Salvaged Laser Carbine',
          status: 'ACTIVE'
        },
        {
          id: 'pirate_scav_2',
          name: 'Aracnian Scavenger Beta',
          species: 'Aracnian',
          threatPct: 52,
          hp: 2,
          maxHp: 2,
          weapon: 'Flechette Pistol',
          status: 'ACTIVE'
        }
      ],
      defaultActions: [
        {
          id: 'act2_krane_burst',
          label: 'Krane: Fire recoilless carbine burst',
          actorSlot: 'krane',
          skillKey: 'aim',
          situationalMod: 0,
          requiredLimbs: ['rArm', 'lArm'],
          enemyTargetId: 'pirate_scav_1',
          oxygenCost: 1,
          narrativeCue: 'Anchor magnetic boots and rake the floating cargo pallets.'
        },
        {
          id: 'act2_fenbin_flank',
          label: 'Fenbin: Flank via overhead cableway',
          actorSlot: 'fenbin',
          skillKey: 'stealth',
          situationalMod: 5,
          requiredLimbs: ['rLeg', 'lLeg'],
          enemyTargetId: 'pirate_scav_2',
          oxygenCost: 1,
          narrativeCue: 'Drop behind Scavenger Beta and fire a blinding flare shot.'
        },
        {
          id: 'act2_eebek_vent',
          label: 'Eebek: Vent coolant conduit to blind pirates',
          actorSlot: 'eebek',
          skillKey: 'tech',
          situationalMod: 5,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'CARGO_BAY_CLEARED',
          oxygenCost: 1,
          narrativeCue: 'Slice the cryogenic manifold with the arc-plasma torch.'
        }
      ],
      exitTriggers: [
        {
          conditionFlag: 'CARGO_BAY_CLEARED',
          nextNodeId: 'act2_racine_black_box'
        }
      ]
    },
    act2_racine_black_box: {
      nodeId: 'act2_racine_black_box',
      act: 2,
      locationLabel: 'E.S. RACINE // TELEMETRY CORE',
      objectiveBrief:
        'Splice the charred Black Box flight recorder. Telemetry reveals 6 living Racine scientists trapped in pressurized Life Bubbles at an Aracnian Pirate Base on moon Sedna-IVb, guarded by a Surface-to-Orbit Heavy Laser Battery.',
      hazards: ['RADIATION_LEAK', 'LOW_OXYGEN'],
      enemies: [],
      defaultActions: [
        {
          id: 'act2_splice_core',
          label: 'Eebek: Splice Racine Black Box telemetry',
          actorSlot: 'eebek',
          skillKey: 'tech',
          situationalMod: 0,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'BLACK_BOX_SPLICED',
          oxygenCost: 1,
          narrativeCue: 'Bridge live power leads to extract the encrypted last 60 seconds.'
        },
        {
          id: 'act2_decode_coords',
          label: 'Fenbin: Triangulate Sedna-IVb hostage signal',
          actorSlot: 'fenbin',
          skillKey: 'sensors',
          situationalMod: 5,
          requiredLimbs: ['head'],
          flagOnSuccess: 'BLACK_BOX_SPLICED',
          oxygenCost: 1,
          narrativeCue: 'Lock onto the six Life Bubble transponders inside the crater.'
        },
        {
          id: 'act2_field_triage',
          label: 'Human: Field-patch grazed suits & stims',
          actorSlot: 'human',
          skillKey: 'medicine',
          situationalMod: 5,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'CREW_STABILIZED',
          oxygenCost: 1,
          narrativeCue: 'Seal cracked visors and stabilize bruised crew before the moon run.'
        }
      ],
      exitTriggers: [
        {
          conditionFlag: 'BLACK_BOX_SPLICED',
          nextNodeId: 'act3_sedna_ivb_gambit'
        }
      ]
    },
    act3_sedna_ivb_gambit: {
      nodeId: 'act3_sedna_ivb_gambit',
      act: 3,
      locationLabel: 'MOON SEDNA-IVB // ORBITAL APPROACH',
      objectiveBrief:
        'Final Act! The Aracnian Surface-to-Orbit Heavy Laser Battery locks onto E.S. Icarus. Execute the canonical 1988 Wreckage Meteor Gambit (slingshot the 40-ton Condor hull into the battery), run a low-altitude canyon rescue, or report & jump out.',
      hazards: ['SURFACE_TO_ORBIT_LASER', 'GRAVITY_WELL'],
      enemies: [
        {
          id: 'sedna_laser_battery',
          name: 'Aracnian Heavy Laser Battery',
          species: 'Fortification',
          threatPct: 68,
          hp: 2,
          maxHp: 2,
          weapon: 'Surface-to-Orbit Mega-Laser',
          status: 'ACTIVE'
        }
      ],
      defaultActions: [
        {
          id: 'act3_meteor_gambit',
          label: 'Eebek: Slingshot 40t Condor hull into laser',
          actorSlot: 'eebek',
          skillKey: 'orbital',
          situationalMod: 0,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'METEOR_GAMBIT_SUCCESS',
          enemyTargetId: 'sedna_laser_battery',
          oxygenCost: 2,
          narrativeCue: 'Compute the ballistic drop of the Condor wreckage onto the pirate dome.'
        },
        {
          id: 'act3_canyon_run',
          label: 'Human: Low-altitude canyon rescue in Iguana',
          actorSlot: 'human',
          skillKey: 'piloting',
          situationalMod: -5,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'HOSTAGES_EXTRACTED',
          oxygenCost: 2,
          narrativeCue: 'Skim 12 meters above jagged basalt ridges beneath laser tracking.'
        },
        {
          id: 'act3_report_and_run',
          label: 'Fenbin: Transmit telemetry & engage Delta-Warp',
          actorSlot: 'fenbin',
          skillKey: 'sensors',
          situationalMod: 10,
          requiredLimbs: ['head'],
          flagOnSuccess: 'WARP_ESCAPE_COMPLETE',
          oxygenCost: 1,
          narrativeCue: 'Save E.S. Icarus and deliver the Black Box to Milmoth Sector.'
        }
      ],
      exitTriggers: [
        {
          conditionFlag: 'METEOR_GAMBIT_SUCCESS',
          nextNodeId: 'epilogue_victory'
        },
        {
          conditionFlag: 'HOSTAGES_EXTRACTED',
          nextNodeId: 'epilogue_victory'
        },
        {
          conditionFlag: 'WARP_ESCAPE_COMPLETE',
          nextNodeId: 'epilogue_survived'
        }
      ]
    },
    epilogue_victory: {
      nodeId: 'epilogue_victory',
      act: 3,
      locationLabel: 'E.S. ICARUS // DELTA-WARP TRANSIT',
      objectiveBrief:
        'Mission Complete! The Aracnian Heavy Laser is rubble, all 6 Racine scientists are sealed aboard Sickbay, and E.S. Icarus jumps back to Milmoth Sector.',
      hazards: [],
      enemies: [],
      defaultActions: [],
      exitTriggers: [],
      isEnding: true,
      endingOutcome: 'VICTORY'
    },
    epilogue_survived: {
      nodeId: 'epilogue_survived',
      act: 3,
      locationLabel: 'E.S. ICARUS // MILMOTH RELAY',
      objectiveBrief:
        'Icarus survived with the Racine Black Box intact, though the Sedna-IVb hostages await a fleet rescue.',
      hazards: [],
      enemies: [],
      defaultActions: [],
      exitTriggers: [],
      isEnding: true,
      endingOutcome: 'SURVIVED'
    }
  }
};

export const TAPE_CARTRIDGES: Record<string, TapeCartridge> = {
  [TAPE_01_SEDNA.tapeId]: TAPE_01_SEDNA,
  'tape-01': TAPE_01_SEDNA,
  [TAPE_02_ROSE.tapeId]: TAPE_02_ROSE,
  'tape-02': TAPE_02_ROSE
};

export function getTapeCartridge(tapeId: string): TapeCartridge {
  return TAPE_CARTRIDGES[tapeId] || TAPE_01_SEDNA;
}
