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
    '# Caudex Machina — Genesis RPG Combat MCP & OpenAPI Service',
    '',
    '> Canonical Genesis RPG 5-step tactical combat conductor (`1. Surprise -> 2. Primary Attack -> 3. Action & APs -> 4. Percent to Hit -> 5. Damage`) backed by Table #1.3, #1.5, #3.1, #3.2, #3.3, #3.3.3, #3.4.x, and #3.5.x.',
    '',
    '## Transport & Discovery Endpoints',
    `- **MCP Streamable HTTP**: \`POST ${baseUrl}/mcp\` (\`GET /mcp\`, \`DELETE /mcp\`)`,
    `- **OpenAPI 3.1.0 Spec (ChatGPT Actions / REST)**: \`GET ${baseUrl}/openapi.json\``,
    `- **Canonical Catalog & Rules Dump**: \`GET ${baseUrl}/api/resources\``,
    `- **Health Check**: \`GET ${baseUrl}/health\``,
    '',
    '## Canonical 5-Step State Machine & Procedure Tiers',
    '- **Procedure 1 (Space Opera):** Straight `1d100 <= Marksmanship` (or `PR` for Surprise), zero AP cost, all non-sightless hits are Placed Shots.',
    '- **Procedure 2 (Tactical):** Adds Table #3.1 range curves, `round((PR + AlertnessAgainst)/2)` Surprise, AP budgets, and `>20` under Placed Shot gating.',
    '- **Procedure 3 (Hardcore Sim):** Adds Table #3.2 Adversity (Alertness For + Stance + Cover + Racial Profile + Table #3.4.5 Terrain Shifts + Wounds), Silent Stealth AP multipliers, sleeping wake checks, `>30` Primary Attack lockouts, and full Armor Soak.',
    '',
    '## State Modes',
    '- **Stateful:** Call `machina_create_encounter`, keep `encounter_id`, and pass `encounter_id` into subsequent steps.',
    '- **Stateless:** Pass the full `encounter_state` JSON object in/out of any step.',
    '',
    '## MCP Prompts',
    '- `genesis-gm-conductor`: Complete GM instructions, 5-step sequence, GM Rule #1 ("Don\'t Get Bogged Down!"), and Three-Senses Narration rule.',
    '- `explain-procedure-tiers`: Guidance on choosing Procedure 1, 2, or 3.',
    '',
    '## MCP Resources',
    ...resourceLines,
    '',
    '## REST / MCP Tools',
    ...toolLines,
    ''
  ].join('\n');
}
