import type { TapeCartridge } from './types.js';

export const TAPE_02_ROSE: TapeCartridge = {
  tapeId: 'tape_02_rose',
  code: 'TAPE 02',
  title: 'THE ANDROMEDIAN ROSE',
  subtitle: 'Poly Solar Foundation // Archive Tape 02',
  initialNodeId: 'act1_promenade_gala',
  sideACliffhangerNode: 'act2_arboretum_vault',
  maxOxygenTicks: 24,
  maxTurns: 60,
  openingNarration:
    "M.V. GOLDEN BOREALIS spins softly above a violet ringed gas giant. Under Deck A's crystal champagne fountain, your Milmoth Syndicate SYND-88 barter slate flickers: swap Lot #01—the carnivorous Andromedian Rose—before the midnight gavel for 40,000 Dits, without cracking its glass seal. Ahead, Security Chief Vance doubles biometric checks at the hub elevators.",
  cachedSystemLore:
    'You are CONCIERGE, the 1988 synth-noir shipboard AI and hard-sci-fi heist director for Genesis RPG (Poly Solar Foundation, Tape 02: The Andromedian Rose aboard M.V. Golden Borealis). Treat immutableRollResult from theEngine as settled physical fact. Keep narration between 60 and 95 words (2 punchy 1980s neon-noir hard sci-fi paragraphs). Return strict JSON: { "narration": string, "ambientCue": "DRONE"|"ALARM"|"STATIC"|"VICTORY", "suggestedActions": [3 valid EngineIntent objects for the current scene] }.',
  crewTemplates: {
    botanist: {
      slotId: 'botanist',
      species: 'Fenbin',
      role: 'Xeno-Botanist & Bio-Forger',
      callsign: 'BIO-FORGER',
      portraitUrl: '/images/Fenbin_grey.webp',
      alienEdgeName: 'Compound Spore-Sight & Chitin Lungs',
      alienEdgeSummary:
        'Compound eyes see airborne spore clouds invisible to mammals; chitinous lungs ignore hallucinogenic pollen.',
      agenda: 'Preserve a live cutting of the real Andromedian Rose for science—never destroy it.',
      skills: {
        tech: 70,
        orbital: 50,
        sensors: 78,
        stealth: 68,
        aim: 45,
        brawl: 40,
        zerog: 60,
        piloting: 42,
        medicine: 82,
        nerve: 65
      },
      inventory: ['Cryo-Canister w/ Cloned Rose', 'Neutralization Sprayer', 'Scalpel']
    },
    broker: {
      slotId: 'broker',
      species: 'Low Kaa',
      role: 'Trade Broker',
      callsign: 'SMOOTH TALKER',
      portraitUrl: '/images/LowKaa_grey.webp',
      alienEdgeName: 'Master of Genesis Barter',
      alienEdgeSummary:
        'Once per Act, fast-talk or bribe any greedy guard or VIP with the exact exotic off-world luxury they crave.',
      agenda: 'Walk off M.V. Golden Borealis richer than you boarded—swipe an extra VIP prize.',
      skills: {
        tech: 60,
        orbital: 52,
        sensors: 74,
        stealth: 82,
        aim: 50,
        brawl: 48,
        zerog: 55,
        piloting: 45,
        medicine: 45,
        nerve: 68
      },
      inventory: ['Forged VIP Gala Invitations', '500 Dits Uncut Gems', 'Sleep-Dart Cufflinks']
    },
    rigger: {
      slotId: 'rigger',
      species: 'Vjesperé',
      role: 'Deep-Suit Rigger',
      callsign: 'VAULT CRACKER',
      portraitUrl: '/images/vjespere_grey.webp',
      alienEdgeName: 'No Legs to Break',
      alienEdgeSummary:
        'Muscular tail anchors to hull plating in zero-G while dual-wielding hydraulic bypass rigs.',
      agenda: "Humiliate Liner Security Chief Vance by cracking his uncrackable Zero-G vault.",
      skills: {
        tech: 80,
        orbital: 72,
        sensors: 64,
        stealth: 58,
        aim: 55,
        brawl: 58,
        zerog: 75,
        piloting: 62,
        medicine: 48,
        nerve: 65
      },
      inventory: ['Twin Harmonic Drills', 'Gravity-Ring Override Key', 'Rebreather Hood']
    },
    muscle: {
      slotId: 'muscle',
      species: 'Faborian',
      role: 'Bodyguard',
      callsign: 'HONOR MUSCLE',
      portraitUrl: '/images/Faborian_grey.webp',
      alienEdgeName: 'Thermal Night-Vision & Silent Claws',
      alienEdgeSummary:
        'Automatically gain tactical edge sneaking or ambushing when ship lights go dark.',
      agenda: 'Keep this reckless crew of thieves breathing—nobody gets spaced tonight.',
      skills: {
        tech: 45,
        orbital: 42,
        sensors: 76,
        stealth: 74,
        aim: 65,
        brawl: 80,
        zerog: 62,
        piloting: 45,
        medicine: 45,
        nerve: 70
      },
      inventory: ['Diplomatic Shock-Staff', 'Acoustic Smoke Beads', 'Evening Tuxedo Harness']
    }
  },
  nodes: {
    act1_promenade_gala: {
      nodeId: 'act1_promenade_gala',
      act: 1,
      locationLabel: 'M.V. GOLDEN BOREALIS // DECK A PROMENADE',
      objectiveBrief:
        "Bypass Security Chief Vance's doubled biometric checks and lift his twin-key passcard before the midnight auction gavel.",
      hazards: ['BIOMETRIC_CHECKPOINT', 'AUCTION_CLOCK'],
      enemies: [],
      defaultActions: [
        {
          id: 't2_a1_bluff',
          label: 'Broker: Fast-talk Chief Vance for his twin-key passcard',
          actorSlot: 'broker',
          skillKey: 'stealth',
          situationalMod: 5,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'KEYCARD_LIFTED',
          oxygenCost: 1,
          narrativeCue: 'Offer Vance a rare Milmoth vintage while lifting his biometric pass.'
        },
        {
          id: 't2_a1_smoke',
          label: 'Muscle: Drop acoustic smoke beads near VIP elevator',
          actorSlot: 'muscle',
          skillKey: 'brawl',
          situationalMod: 0,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'KEYCARD_LIFTED',
          oxygenCost: 1,
          narrativeCue: 'Create a 10-second blind spot at the hub security checkpoint.'
        },
        {
          id: 't2_a1_bypass',
          label: 'Rigger: Spoof Deck B hub elevator biometrics',
          actorSlot: 'rigger',
          skillKey: 'tech',
          situationalMod: 0,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'KEYCARD_LIFTED',
          oxygenCost: 1,
          narrativeCue: 'Tap the concealed service panel behind the champagne fountain.'
        }
      ],
      exitTriggers: [
        {
          conditionFlag: 'KEYCARD_LIFTED',
          nextNodeId: 'act2_arboretum_vault',
          isSideBPaywall: true
        }
      ]
    },
    act2_arboretum_vault: {
      nodeId: 'act2_arboretum_vault',
      act: 2,
      locationLabel: 'M.V. GOLDEN BOREALIS // DECK B ARBORETUM VAULT',
      objectiveBrief:
        'A dead rival diver cracked the vault pedestal! Swap the snapping Rose into the cryo-canister and repel two rival Syndicate Divers before rage-spores flood the Ballroom.',
      hazards: ['ZERO_G', 'RAGE_SPORE_LEAK'],
      enemies: [
        {
          id: 'synd_diver_1',
          name: 'Syndicate Diver Alpha',
          species: 'Human',
          threatPct: 55,
          hp: 2,
          maxHp: 2,
          weapon: 'Zero-G Harpoon Carbine',
          status: 'ACTIVE'
        },
        {
          id: 'synd_diver_2',
          name: 'Syndicate Diver Beta',
          species: 'Human',
          threatPct: 55,
          hp: 2,
          maxHp: 2,
          weapon: 'Breaching Torch Pistol',
          status: 'ACTIVE'
        }
      ],
      defaultActions: [
        {
          id: 't2_a2_swap',
          label: 'Bio-Forger: Transfer carnivorous Rose into cryo-canister',
          actorSlot: 'botanist',
          skillKey: 'medicine',
          situationalMod: 5,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'ROSE_SWAPPED',
          oxygenCost: 1,
          narrativeCue: 'Neutralize pink rage-spores and swap in the cloned bloom without tearing seals.'
        },
        {
          id: 't2_a2_clamps',
          label: 'Rigger: Override vault blast shutters in zero-G',
          actorSlot: 'rigger',
          skillKey: 'tech',
          situationalMod: 0,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'ROSE_SWAPPED',
          oxygenCost: 1,
          narrativeCue: 'Anchor tail to the pedestal and drill the locking relays.'
        },
        {
          id: 't2_a2_divers',
          label: 'Muscle: Intercept Syndicate Divers at maintenance shaft',
          actorSlot: 'muscle',
          skillKey: 'brawl',
          situationalMod: 0,
          requiredLimbs: ['rArm', 'lArm'],
          enemyTargetId: 'synd_diver_1',
          flagOnSuccess: 'ROSE_SWAPPED',
          oxygenCost: 1,
          narrativeCue: 'Sweep the zero-G harpooners with your diplomatic shock-staff.'
        }
      ],
      exitTriggers: [{ conditionFlag: 'ROSE_SWAPPED', nextNodeId: 'act3_berth7_riot' }]
    },
    act3_berth7_riot: {
      nodeId: 'act3_berth7_riot',
      act: 3,
      locationLabel: 'M.V. GOLDEN BOREALIS // DECK C BERTH #7',
      objectiveBrief:
        'Red quarantine strobes! 200 guests are rioting in the Promenade and P.S.F. Patrol Cutters clamp the hull in 6 minutes. Bypass Chief Vance and launch from Berth #7.',
      hazards: ['BALLROOM_RIOT', 'QUARANTINE_CLAMP_6MIN'],
      enemies: [
        {
          id: 'chief_vance',
          name: 'Security Chief Vance',
          species: 'Human',
          threatPct: 62,
          hp: 3,
          maxHp: 3,
          weapon: 'Biometric Stun-Carbine',
          status: 'ACTIVE'
        }
      ],
      defaultActions: [
        {
          id: 't2_a3_neutralize',
          label: 'Bio-Forger: Dump cryo-neutralizer into main life support',
          actorSlot: 'botanist',
          skillKey: 'medicine',
          situationalMod: 0,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'ESCAPED_BERTH7',
          oxygenCost: 1,
          narrativeCue: 'Save 200 aristocratic passengers while sprinting for Deck C.'
        },
        {
          id: 't2_a3_clearance',
          label: "Broker: Flash forged P.S.F. clearance at Chief Vance's gate",
          actorSlot: 'broker',
          skillKey: 'nerve',
          situationalMod: 5,
          requiredLimbs: ['head'],
          flagOnSuccess: 'ESCAPED_BERTH7',
          oxygenCost: 1,
          narrativeCue: 'Bluff past the quarantine cordon onto the Berth #7 tugboat.'
        },
        {
          id: 't2_a3_launch',
          label: 'Rigger: Blow Berth #7 docking clamps before patrol lock',
          actorSlot: 'rigger',
          skillKey: 'piloting',
          situationalMod: 0,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'ESCAPED_BERTH7',
          oxygenCost: 1,
          narrativeCue: 'Override the customs iris and burn clear of the violet gas giant.'
        }
      ],
      exitTriggers: [{ conditionFlag: 'ESCAPED_BERTH7', nextNodeId: 'epilogue_victory' }]
    },
    epilogue_victory: {
      nodeId: 'epilogue_victory',
      act: 3,
      locationLabel: 'BERTH #7 TUG // CLEAR OF M.V. GOLDEN BOREALIS',
      objectiveBrief:
        'Heist Complete! The cryo-canister seals cleanly as the violet gas giant falls astern and the Milmoth Syndicate confirms 40,000 Dits on delivery.',
      hazards: [],
      enemies: [],
      defaultActions: [],
      exitTriggers: [],
      isEnding: true,
      endingOutcome: 'VICTORY'
    }
  }
};
