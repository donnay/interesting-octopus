import { STATIC_RESOURCES } from './resources.js';
import { TOOL_DEFINITIONS } from './tools.js';

export function buildLlmsDiscoveryText(baseUrl = 'http://localhost:8787'): string {
  const toolLines = TOOL_DEFINITIONS.map(
    (t) => `- \`POST ${baseUrl}/api/tools/${t.name}\` (**${t.title}**): ${t.description}`
  );
  const resourceLines = STATIC_RESOURCES.map(
    (r) => `- \`${r.uri}\` (\`${r.mimeType}\`): ${r.description}`
  );

  return [
    '# theEngine (Caudex Machina) — Deterministic Genesis RPG MCP & OpenAPI Service',
    '',
    '> Zero-LLM-Math deterministic rules engine for Genesis RPG (Caudex Regulum & Caudex Machina). Exposes 23 MCP tools across Combat, Character Life, Adventure Setup, Squads & aiPC Companions, Character Generation, and Interstellar Delta-Warp Flight Calculator.',
    '',
    '## Transport & Discovery Endpoints',
    `- **MCP Streamable HTTP**: \`POST ${baseUrl}/mcp\` (\`GET /mcp\`, \`DELETE /mcp\`)`,
    `- **OpenAPI 3.1.0 Spec (ChatGPT Actions / REST)**: \`GET ${baseUrl}/openapi.json\``,
    `- **Canonical Catalog & Rules Dump**: \`GET ${baseUrl}/api/resources\``,
    `- **Health Check**: \`GET ${baseUrl}/health\``,
    '',
    '## Architecture & Execution Modes',
    '- **Zero LLM Math + `mathAudit`**: Every table lookup, roll, modifier, and equation executes deterministically in shared TypeScript (`shared/genesis-rules/` + `mcp-combat/src/engine/`) and returns a full `mathAudit` object.',
    '- **Hybrid Tabletop Dice**: Every roll-based tool accepts optional `manualRolls?: number[]` (exact physical dice) or `rngSeed?: string` (deterministic PRNG).',
    '- **Stateless / Local Mode (Default)**: Pass JSON objects or use local store IDs (`encounter_id`, `character_id`, `squad_id`, `session_id`) with zero Firebase authentication required.',
    '- **Optional Cloud Firestore Sync**: Supply `firestore_sync` with an authorized Firebase ID token to mirror live wounds, ammo, Performance Points, Squads, and Adventure progress to `/machina/`.',
    '',
    '## Canonical 5-Step Combat State Machine & Procedure Tiers',
    '- **Procedure 1 (Space Opera):** Straight `1d100 <= Marksmanship` (or `PR` for Surprise), zero AP cost, all non-sightless hits are Placed Shots.',
    '- **Procedure 2 (Tactical):** Adds Table #3.1 range curves, `round((PR + AlertnessAgainst)/2)` Surprise, AP budgets, and `>20` under Placed Shot gating.',
    '- **Procedure 3 (Hardcore Sim):** Adds Table #3.2 Adversity (Alertness For + Stance + Cover + Racial Profile + Table #3.4.5 Terrain Shifts + Wounds), Silent Stealth AP multipliers, sleeping wake checks, `>30` Primary Attack lockouts, and full Armor Soak.',
    '',
    '## MCP Prompts',
    '- `genesis_living_world_narrator`: Master Living-World AI GM & `aiPC` pilot protocol spanning Chargen, Adventure Setup, Character Life, Flight Calculator, Squads, and Combat.',
    '- `genesis-gm-conductor`: Focused 5-step Combat Conductor instructions, GM Rule #1 ("Don\'t Get Bogged Down!"), and Three-Senses Narration rule.',
    '- `explain-procedure-tiers`: Guidance on choosing Procedure 1, 2, or 3.',
    '',
    '## MCP Resources (`machina://` & `genesis://`)',
    ...resourceLines,
    '',
    `## REST / MCP Tools (${TOOL_DEFINITIONS.length} Total)`,
    ...toolLines,
    ''
  ].join('\n');
}
