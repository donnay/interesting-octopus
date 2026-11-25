import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  ALERTNESS_STATES,
  ARMORS,
  GRIM_REAPER_COMPATIBLE_SPECIES,
  MELEE_MANEUVERS,
  RACES,
  SEGMENT_LABELS,
  STANCES,
  TERRAIN_CLASSES,
  WEAPONS
} from '../engine/index.js';

export interface StaticResourceEntry {
  name: string;
  uri: string;
  title: string;
  description: string;
  mimeType: 'text/markdown' | 'application/json';
  getText: () => string;
}

const COMBAT_STATE_MACHINE_MD = `# Genesis RPG (Caudex Machina) — 5-Step Combat State Machine

## Step Sequence
1. **Step 1 — Surprise (\`machina_step1_surprise\`) [Round 1 Only]**
   - **Skip** if starting *In Media Res* or on Round 2+.
   - **Proc 1:** Threshold = \`PR\`. **Proc 2–3:** Threshold = \`round((PR + AlertnessAgainst) / 2)\`.
   - **Proc 3 Sleeping Check:** Sleeping combatants roll \`1d100 <= round((PR - 10) / 2)\` to wake up (cannot steal Round 1 ambush).
   - **Sole Attack Rule:** Highest awake positive margin \`(threshold - roll)\` wins Surprise and gets the **ONE AND ONLY attack in Round 1**.

2. **Step 2 — Primary Attack (\`machina_step2_primary_attack\`)**
   - Every conscious combatant rolls \`1d100\` (descending order acts first).
   - **Proc 3 Lockout Rule:** If an opposing combatant beats your initiative roll by **more than 30**, you lose your attack this round. (Does not override an active Round 1 Surprise winner.)

3. **Step 3 — Action & Agility Points (\`machina_step3_action_ap\`)**
   - AP Budget = character \`AG\`. Actions in Proc 2–3 spend AP (free in Proc 1):
     - Walk 5m: \`1 AP\` (Proc 3 Silent: \`10 AP\`)
     - Run 5m: \`3 AP\` (Proc 3 Silent: \`16 AP\`)
     - Sprint 5m: \`4 AP\` (Proc 3 Silent: \`20 AP\`)
     - Reload Clip/Batt: \`11 AP\` (Proc 3 Silent: \`17 AP\`)
     - Dodge Stance: \`9 AP\`
     - Ranged Fire: weapon \`apCost\` (\`2–5 AP\`)

4. **Step 4 — Percent to Hit & Hit Location (\`machina_step4_preview_to_hit\` / \`machina_step4_and_5_resolve_attack\`)**
   - \`Marksmanship = round((AIM + WEP DIF) / 2)\`.
   - **Table #3.1:** Maps Marksmanship + Range (m) to Base To-Hit %.
   - **Table #3.2 (Proc 3):** Maps \`Adversity = AlertnessFor + AttackerStance + TargetCover + TargetProfile + TerrainClassMod(shifted) + Wounds\` + Range to Percent Against.
   - \`Net To-Hit = Table3_1 - Table3_2\`.
   - **Placed vs Random Hit:** Rolling **>20 points under** Net To-Hit hits the aimed segment—**UNLESS** the weapon is \`sightless\` (Diplomat Wrist Laser), which ALWAYS rolls Table #3.3.3 Random Hit (\`1d100\` + L/R \`1d10\` + F/B \`1d10\`).

5. **Step 5 — Damage, Armor & Segment Trauma (\`machina_step4_and_5_resolve_attack\`)**
   - **Table #3.3:** Decomposes \`WEP MOD\` across canonical power columns \`[500..1]\` at current range for Tissue DP.
   - **Armor:** Covered segments subtract armor soak (Proc 3 full soak, Proc 2 half soak). **Reflective Prism Suits reflect 100% of \`laser\` damage.**
   - **Trauma:** \`>= 50%\` DP = Severe Wound (\`+10\` Adversity per part, \`+20\` at 4+ parts); \`>= 100%\` DP = \`DISABLED\` (\`+30\` Organ Shock & unconsciousness on \`head\`, \`neck\`, \`upperTorso\`, \`midTorso\`).
`;

const LORE_GUARDRAILS_MD = `# Genesis RPG Canonical Lore & Edge-Case Guardrails

1. **Diplomat Wrist Laser (\`sightless: true\`):**
   - Fired by clenching a fist inside a coat sleeve; possesses NO aiming sights.
   - Never qualifies for Placed Shots—even rolling 50+ under Net To-Hit still forces a Table #3.3.3 Random Hit.

2. **Reflective Prism Suit (\`laserReflect: true\`):**
   - Mirrored holographic weave reflects **100%** of coherent \`laser\` weapon damage on covered segments (\`upperTorso\`, \`midTorso\`, \`lowerTorso\`, arms, legs). Does NOT reflect plasma/fusion (\`energy\`), kinetic (\`caseless\`/\`projectile\`), sonic, or flamers.

3. **Grim Reaper vs Medkit Xenobiology Rule:**
   - **Grim Reaper Bio-Organism** (\`-14 DP\` across segments) is calibrated strictly for **Human** and **Eebek** vascular chemistry. Using it on Low Kaa, Blue Aracnian, Krane, Vjesperé, etc. risks lethal tissue rejection and MUST be rejected by triage tools!
   - **Standard Medkit** (Endbleed + Bioxin + Sprayskin, \`-8 DP\`) works across biological species.

4. **Vjesperé Lethal-Force Trauma:**
   - Vjesperé possess a deep biological/cultural aversion to taking sentient life; lethal weapons inflict severe psychological distress—prefer Screamer sonic stunners when possible.

5. **Eebek 360° Eyestalk & ULF Waves:**
   - Four-armed nitrogen breathers with a 360° central eyestalk (virtually immune to rear flanking blind-spots) and ULF wave speech.

6. **Blue Aracnian Light-World Reflexes & Height:**
   - \`AG 345\` / \`PR 170\` and \`-1\` Terrain Class height shift. Even when \`Sleeping\`, \`Avg(170, -10) = 80%\` wake chance in Procedure 3!
`;

export const STATIC_RESOURCES: StaticResourceEntry[] = [
  {
    name: 'combat-state-machine',
    uri: 'machina://rules/combat-state-machine',
    title: 'Genesis Combat State Machine (5-Step Loop)',
    description: 'Complete Markdown guide to the 5-step Genesis RPG combat state machine, Procedure 1-3 differences, and edge cases.',
    mimeType: 'text/markdown',
    getText: () => COMBAT_STATE_MACHINE_MD
  },
  {
    name: 'species-catalog',
    uri: 'machina://catalog/species',
    title: 'Genesis Species Catalog (Tables #1.3, #1.5, #3.4.5)',
    description: 'Canonical racial averages, Table #1.5 Base DP per anatomical segment, height terrain shifts, profile modifiers, and traits.',
    mimeType: 'application/json',
    getText: () => JSON.stringify({ RACES, SEGMENT_LABELS }, null, 2)
  },
  {
    name: 'weapons-catalog',
    uri: 'machina://catalog/weapons',
    title: 'Genesis Weapons & Maneuvers Catalog',
    description: 'Canonical WEP DIF, WEP MOD, AP cost, ammo capacity, sensory cues, sightless flag, and Table #3.5.1 melee maneuvers.',
    mimeType: 'application/json',
    getText: () => JSON.stringify({ WEAPONS, MELEE_MANEUVERS }, null, 2)
  },
  {
    name: 'armors-and-triage',
    uri: 'machina://catalog/armors-and-triage',
    title: 'Armors, Terrain, Stances, Alertness & Triage Rules',
    description: 'Armor soak/coverage/Prism reflection, Alertness Tables #3.4.1/#3.4.2, Terrain Class #3.4.5, Stances, and Grim Reaper species compatibility.',
    mimeType: 'application/json',
    getText: () =>
      JSON.stringify(
        {
          ARMORS,
          ALERTNESS_STATES,
          TERRAIN_CLASSES,
          STANCES,
          TRIAGE: {
            medkit: { healDP: 8, compatibleSpecies: 'ALL_BIOLOGICAL' },
            grimReaper: {
              healDP: 14,
              compatibleSpecies: GRIM_REAPER_COMPATIBLE_SPECIES
            }
          }
        },
        null,
        2
      )
  },
  {
    name: 'lore-guardrails',
    uri: 'machina://guardrails/lore',
    title: 'Canonical Genesis Lore & Edge-Case Guardrails',
    description: 'Edge-case reference cards: Wrist Laser sightless rule, Prism Suit reflection, Vjesperé trauma, Eebek 360° vision, Aracnian sleep wake checks.',
    mimeType: 'text/markdown',
    getText: () => LORE_GUARDRAILS_MD
  }
];

export function registerResources(server: McpServer): void {
  for (const res of STATIC_RESOURCES) {
    server.registerResource(
      res.name,
      res.uri,
      {
        title: res.title,
        description: res.description,
        mimeType: res.mimeType
      },
      async (uri) => ({
        contents: [
          {
            uri: uri.toString(),
            mimeType: res.mimeType,
            text: res.getText()
          }
        ]
      })
    );
  }
}
