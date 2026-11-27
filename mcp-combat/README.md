# theEngine (`mcp-combat/`) — Canonical Genesis RPG MCP & OpenAPI 3.1 Server

Zero-LLM-Math TypeScript Model Context Protocol (MCP) and REST/OpenAPI 3.1.0 server powering **theEngine** (*Caudex Machina*) across **23 deterministic tools**, **12 canonical resources** (`machina://*` and `genesis://*`), and **3 GM conductor prompts**.

Built atop the shared UI-agnostic rules single source of truth ([`../shared/genesis-rules/`](../shared/genesis-rules/)), so the `/machina/` React application and AI agents execute the exact same *Caudex Regulum* math and tables.

---

## Core Guarantees

1. **Zero LLM Math + `mathAudit`**: Every table lookup, modifier, dice roll, equation, and state transition runs in deterministic TypeScript and returns a `mathAudit` trace (`rollsUsed`, `rollSource`, `tablesConsulted`, `modifiers`, `formulas`, `effectiveTarget`).
2. **Hybrid Tabletop Dice (`manualRolls` / `rngSeed`)**: Pass physical dice rolled at your table via `manualRolls: [35, ...]` or supply `rngSeed: "session-42"` for repeatable PRNG rolls; omit both for canonical live rolls.
3. **Dual-Mode Execution (Zero Auth Required vs Live Firestore Sync)**:
   - **Stateless / Local Mode (Default):** Pass JSON state objects directly OR persist encounters, characters, squads, and adventure sessions in local memory / JSON disk (`CAUDEX_STATE_FILE`) with zero Firebase authentication required.
   - **Optional Cloud Firestore Sync:** Pass `firestore_sync: { enabled: true, userId, characterId, squadId, adventureId, idToken }` (or set `FIREBASE_ID_TOKEN` / HTTP `Authorization: Bearer <token>`) to sync mutations back to `/machina/` live.

---

## Quickstart: Build & Run

```bash
cd mcp-combat
npm install
npm run build
```

### 1. Run via `stdio` (Claude Desktop, Cursor, Antigravity IDE)

Point your MCP client configuration at the built stdio entrypoint (see [`mcp-config.json`](./mcp-config.json)):

```json
{
  "mcpServers": {
    "theEngine": {
      "command": "node",
      "args": ["/ABS/PATH/TO/interesting-octopus/mcp-combat/dist/mcp-combat/src/stdio.js"]
    }
  }
}
```

Or use the legacy wrapper entrypoint emitted on build: `mcp-combat/dist/stdio.js`:

```json
{
  "mcpServers": {
    "theEngine": {
      "command": "node",
      "args": ["/ABS/PATH/TO/interesting-octopus/mcp-combat/dist/stdio.js"]
    }
  }
}
```

### 2. Run via Streamable HTTP + OpenAPI 3.1.0 (ChatGPT Actions / Remote Agents)

```bash
cd mcp-combat
npm run start:http
# Listening on http://127.0.0.1:8787
```

Discovery & endpoints:
- `POST /mcp` (`GET /mcp`, `DELETE /mcp`) — MCP Streamable HTTP transport
- `GET /openapi.json` — OpenAPI 3.1.0 specification (import directly into ChatGPT Custom Actions)
- `GET /llms.txt` — Concise Markdown discovery index for AI agents
- `GET /api/resources` — Full dump of all 12 `machina://*` & `genesis://*` canonical rule & catalog resources
- `POST /api/tools/:toolName` — Direct JSON REST invocation of any of the 23 tools (supports `Authorization: Bearer <firebase-id-token>`)
- `GET /health` — Health & loaded session counter

---

## Tool Inventory (23 Tools)

### Character Generation & Star Travel (2)
- `chargen_create_character` — Full Steps 1–15 character creation (`rolled` or `racial_average`, Table `#1.4` Appearance, Table `#1.5` CO-scaled DP, Encultured skills w/ Krane sex split, Table `#1.8` I.G.A.L. courses, Xeno check, `aiPC` doctrine)
- `flight_calculate_transit` — 3D star-system distance, DeltaRatio drive calculation, DWarp transit duration, G-dampener acceleration/deceleration, and Micro-Singularity Crunch Hazard detection (`> 1.39e-8`)

### Character Life (6)
- `character_life_attribute_check` — Single or opposed Attribute checks, Encumbrance Efficiency & Limb Ability Percentage (`AP`), `+1 ATTR` Performance Point tick
- `character_life_skill_check` — Procedures 1 (Simple), 2 (Table `#2.1`), and 3 (Xeno-Disciplines + mandatory Focus roll), canonical turn durations, heat/AP modifiers, strict Category PP tick
- `character_life_encumbrance_and_travel` — Equipment/gear mass vs endurance limits, `D=V*T` velocity/travel solver, continuous inverse proportional Efficiency (`2x weight = 0.5x`)
- `character_life_wounds_and_healing` — Tables `#3-25`/`#3-25.1` healing & attribute recovery, Pharmaceuticals (`endbleed`, `bioxin`, `instacast`, `grim_reaper` enforcing Human/Eebek check), unconsciousness & shock thresholds
- `character_life_performance_points` — Inspect, award, or spend Performance Points at `1:1` Category Experience, `5:1` Skill Aptitude, `10:1` Attribute with strict category isolation
- `character_life_aging` — Table `#2.8` lifespan milestones, Youth/Adult/Middle-Aged/Senior/Ancient/Reaching End deltas, CO disease resistance check

### Adventure Setup & Squads / aiPC Companions (6)
- `adventure_initialize_session` — Formula Approach modules (`andromedian-rose`, `sedna-rendezvous`, `carakuss-frontier`, or custom)
- `adventure_get_state` — Inspect milestones, Disclosures/Epiphany progress, environmental water & efficiency clock
- `adventure_advance_milestone` — Complete Little Accomplishments, deduct Table `#2.10` perceived-heat water, update Table `#2.9` efficiency, unlock Disclosures & Epiphany
- `adventure_escalate_to_combat` — Escalate milestone scenes into `EncounterStore` combat (Type I Static / Type II Dynamic NPCs + party wounds/ammo) OR `mode: "sync_outcome"` back into Character Life & `+1 COM` PP
- `adventure_trigger_pacing_event` — *Keep the Action Alive*: rolls hazard clock, narrows choices to 2 options, steps down Procedure (`3 -> 2 -> 1`)
- `squad_manage_state` — Manage Squad rosters, `pc` / `aiPC` control modes, Tactical Doctrines, `aiPersona`, and default loadouts

### Tactical Combat State Machine (9)
- `machina_create_encounter` — Carakuss preset, Andromedian Rose preset, or custom combatant roster
- `machina_get_encounter_state` — Inspect live encounter, AP, ammo, stances, and wound penalties
- `machina_step1_surprise` — Step 1 Surprise & sleeping Aracnian/operative wake checks
- `machina_step2_primary_attack` — Step 2 Initiative & Proc 3 `>30` margin lockouts
- `machina_step3_action_ap` — Step 3 movement (with Proc 3 Silent stealth), stance/cover, weapon swap, reload, pass
- `machina_step4_preview_to_hit` — Deterministic Marksmanship, Table `#3.1`, Table `#3.2` Adversity, Net To-Hit%, and Lore Guardrails
- `machina_step4_and_5_resolve_attack` — To-Hit, Placed vs Random Hit (`sightless` Wrist Laser rule), Table `#3.3` Tissue DP, Armor Soak / Prism Suit laser reflection, Segment Trauma
- `machina_apply_triage` — Field Medkit (`-8` DP) vs Grim Reaper (`-14` DP, Human/Eebek xenobiology gated)
- `machina_advance_turn_or_round` — Next combatant turn or next round AP replenishment
