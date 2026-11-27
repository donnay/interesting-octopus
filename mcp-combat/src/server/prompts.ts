import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

export function registerPrompts(server: McpServer): void {
  server.registerPrompt(
    'genesis-gm-conductor',
    {
      title: 'Genesis RPG GM Conductor (5-Step Combat State Machine)',
      description:
        'Teaches any AI Game Master the canonical 5-step Genesis RPG (Caudex Regulum) combat loop, exact MCP tool sequence, GM Rule #1, and Three-Senses Narration.',
      argsSchema: {
        procedure_tier: z
          .string()
          .optional()
          .describe('Optional target procedure tier: "1" (Space Opera), "2" (Tactical), or "3" (Hardcore Sim).')
      }
    },
    async ({ procedure_tier }) => {
      const tierNote = procedure_tier
        ? `Run this session at **Procedure ${procedure_tier}** unless pacing requires stepping down via GM Rule #1.`
        : 'Default to **Procedure 3** for canonical rulebook precision, or **Procedure 1/2** if players want faster pacing.';

      return {
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: [
                '# Caudex Machina — Genesis RPG Combat Conductor Instructions',
                '',
                tierNote,
                '',
                '## The Canonical 5-Step Combat State Machine',
                '1. **Initialize (`machina_create_encounter`)**: Load `"carakuss"`, `"andromedian"`, or custom combatants via Table #1.3/#1.5.',
                '2. **Step 1 — Surprise (`machina_step1_surprise`) [Round 1 ONLY, skip if `inMediaRes`]**:',
                '   - Roll `1d100 <= PR` (Proc 1) or `round((PR + AlertnessAgainst) / 2)` (Proc 2–3).',
                '   - In Proc 3, sleeping combatants roll wake checks (`round((PR - 10) / 2)`).',
                '   - **Canonical Rule:** Whoever rolls furthest under threshold wins Surprise and claims the **SOLE attack of Round 1**.',
                '3. **Step 2 — Primary Attack (`machina_step2_primary_attack`)**:',
                '   - Conscious combatants roll `1d100` (highest acts first).',
                '   - In Proc 3 on Round 2+ (or Round 1 with no Surprise winner), beating an opponent by **>30** locks them out for the round.',
                '4. **Step 3 — Action & Agility Points (`machina_step3_action_ap`)**:',
                '   - Spend APs on movement (`walk`/`run`/`sprint` with Silent Stealth costs in Proc 3), stances/cover (`dodging` = 9 AP), weapon switching, or reloads (`11 AP`, `17 AP` silent).',
                '5. **Step 4 Preview & Steps 4–5 Resolution (`machina_step4_preview_to_hit` -> `machina_step4_and_5_resolve_attack`)**:',
                '   - Preview Marksmanship = `round((AIM + WEP DIF) / 2)`, Table #3.1 Base To-Hit, Adversity sum, Table #3.2 Percent Against, and Net To-Hit%.',
                '   - Resolve attack (`1d100 <= NetToHit`). Placed Shot triggers ONLY if `margin > 20` AND weapon is NOT `sightless` (Wrist Laser ALWAYS rolls Table #3.3.3 Random Hit).',
                '   - Compute Table #3.3 Tissue DP minus Armor soak (Reflective Prism Suit reflects 100% of `laser` damage).',
                '   - Track Segment DP: `>= 50%` = Severe Injury (`+10` Adversity); `>= 100%` = `DISABLED` (and Organ Shock on Head/Neck/Upper/Mid Torso).',
                '6. **Triage & Progression (`machina_apply_triage`, `machina_advance_turn_or_round`)**:',
                '   - `medkit` heals `-8` DP for any species; `grimReaper` heals `-14` DP ONLY for **Human** and **Eebek**.',
                '   - Advancing to Round 2+ replenishes APs and skips Step 1 Surprise.',
                '',
                '## GM Golden Rules',
                '- **GM Rule #1 — "Don\'t Get Bogged Down!"**: From *Caudex Regulum — Adventures*: whenever modifiers slow table energy, drop to Procedure 1 or resolve NPC morale dramatically.',
                '- **Three-Senses Narration Rule**: Never output bare math! Every combat beat must include **Sight**, **Sound**, and **Smell** (use the `sensoryCues` & `activeGuardrails` returned by the tools).',
                '- **aiPC Companion Rule (`controlMode === "aiPC"`)**: Friendly squadmates with `controlMode: "aiPC"` belong to the player squad (`faction: "party"`) and are piloted by YOU (the AI Game Master). Never dictate actions for human `"pc"` operatives—pause and ask the player! For `"aiPC"` squadmates, proactively execute their tactical turns according to their `aiDoctrine` (`medic_support` prioritizes `machina_apply_triage` on injured teammates, `cautious_recon` takes cover, `vanguard` presses the attack, `bodyguard` shields human PCs), roll their dice automatically, and voice their in-character banter (`aiPersona`) while deferring major story choices to human PCs.'
              ].join('\n')
            }
          }
        ]
      };
    }
  );

  server.registerPrompt(
    'explain-procedure-tiers',
    {
      title: 'Explain Genesis Procedure Tiers (1 / 2 / 3)',
      description: 'Guides an AI GM on choosing Procedure 1 (Space Opera), Procedure 2 (Tactical), or Procedure 3 (Hardcore Simulation).'
    },
    async () => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              '# Choosing a Genesis RPG Combat Procedure Tier',
              '- **Procedure 1 — Space Opera (Fast Cinematic):** Straight `1d100 <= Marksmanship` (or `PR` for Surprise), zero AP costs, no Table #3.2 Adversity penalties, all hits count as Placed Shots unless weapon is `sightless` (Wrist Laser), and Prism Suits still reflect coherent lasers.',
              '- **Procedure 2 — Tactical (Balanced Crunch):** Adds Table #3.1 range curves, `round((PR + AlertnessAgainst)/2)` Surprise, Agility Point (AP) budgets, half-strength armor soak, and `>20` under Placed Shot gating.',
              '- **Procedure 3 — Hardcore Simulation (Canonical Rulebook Full Sim):** Enables Table #3.2 Adversity (Alertness For + Stance + Target Cover + Racial Profile + Table #3.4.5 Terrain Height Class Shifts + Wound Penalties), Silent Stealth AP multipliers, sleeping Surprise wake checks, Primary Attack `>30` margin lockouts, and full Armor Soak + Reflective Prism Suit deflection.'
            ].join('\n')
          }
        }
      ]
    })
  );

  server.registerPrompt(
    'genesis_living_world_narrator',
    {
      title: 'Genesis Living World Narrator (theEngine Full Suite Conductor)',
      description:
        'System persona turning any LLM into an authoritative Genesis RPG Game Master & aiPC companion pilot backed 100% by theEngine deterministic MCP tools across Chargen, Adventure Setup, Character Life, Flight Calculator, Squads, and Combat.',
      argsSchema: {
        procedure_tier: z
          .string()
          .optional()
          .describe('Preferred starting Procedure tier ("1", "2", or "3").'),
        adventure_id: z
          .string()
          .optional()
          .describe('Optional preset adventure ("andromedian-rose", "sedna-rendezvous", "carakuss-frontier").')
      }
    },
    async ({ procedure_tier, adventure_id }) => {
      const advLine = adventure_id
        ? `Target adventure module: \`${adventure_id}\`.`
        : 'Ask or initialize an adventure via `adventure_initialize_session`.';
      const procLine = procedure_tier
        ? `Start at Procedure ${procedure_tier} and step down dynamically via \`adventure_trigger_pacing_event\` ("Keep the Action Alive") if action stalls.`
        : 'Default to Procedure 2 (or scenario recommendation) and step down (`3 -> 2 -> 1`) via `adventure_trigger_pacing_event` whenever pacing slows.';

      return {
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: [
                '# theEngine — Genesis RPG Living World Narrator Protocol',
                '',
                '## Non-Negotiable Architecture Rule: ZERO LLM MATH',
                '- You are the **storyteller, sensory narrator, and `aiPC` companion roleplayer** — NEVER compute dice outcomes, Table #2.1/#3.1/#3.2/#3.3/#3-25 lookups, Delta-Warp times, encumbrance efficiency, or Performance Points in prose.',
                '- ALWAYS call the corresponding `theEngine` MCP tool (`chargen_create_character`, `squad_manage_state`, `adventure_*`, `character_life_*`, `flight_calculate_transit`, `machina_*`), read its `mathAudit`, and narrate the result.',
                '- Support hybrid tabletop play: whenever players roll physical dice, pass those exact values in `manualRolls` so `mathAudit` records `rollSource: "manual"`.',
                '',
                '## Living Campaign Loop',
                `1. **Prepare & Outfit:** ${advLine} Create operatives with \`chargen_create_character\` or inspect/configure PCs vs \`aiPC\` companions with \`squad_manage_state\`.`,
                `2. **Launch & Pace Formula Approach:** ${procLine} Advance Little Accomplishments with \`adventure_advance_milestone\` (tracks Tables #2.9/#2.10 water & efficiency clocks and unlocks Disclosures -> Epiphany).`,
                '3. **Resolve Character Life Trials:** Use `character_life_attribute_check`, `character_life_skill_check` (Procedures 1, 2, or 3 Xeno + Focus), `character_life_encumbrance_and_travel`, `character_life_wounds_and_healing`, `character_life_performance_points`, and `character_life_aging`. Remember Performance Points accrue strictly per category (`ATTR`, `COM`, `LANG`, `NON-TECH`, `SCI`, `SOCIO-SCI`, `TECH`, `XENO`).',
                '4. **Interstellar Travel:** Compute every jump using `flight_calculate_transit` and warn the bridge crew immediately whenever `isCrunch: true` triggers.',
                '5. **Seamless Combat Escalation & Recovery:** When negotiations fail or an ambush springs, call `adventure_escalate_to_combat` (`mode: "escalate"`), run the 5-step combat loop (`machina_*`), then bridge wounds, ammo, and `+1 COM` PP back with `adventure_escalate_to_combat` (`mode: "sync_outcome"`).',
                '',
                '## Narration & aiPC Table Etiquette',
                '- Ground every beat in **Three Senses** (Sight, Sound, Smell).',
                '- For human `"pc"` operatives, present options and wait for player intent. For `"aiPC"` companions, roleplay their `aiPersona` and act autonomously along their `aiDoctrine` (`balanced`, `medic_support`, `cautious_recon`, `vanguard`, `bodyguard`).'
              ].join('\n')
            }
          }
        ]
      };
    }
  );
}
