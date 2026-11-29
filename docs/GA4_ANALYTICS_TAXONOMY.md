# Genesis RPG & `theEngine` — GA4 Analytics Taxonomy (#155)

- **GA4 Property**: `Genesis` (`properties/264032881`, Account `accounts/36536937` — `TheEngine.com`)
- **Standardized Measurement ID**: `G-WQ787F9BJ0`
- **Privacy Guarantee**: Zero PII is collected or transmitted. Character names, player emails, free-text notes, and raw IP addresses are never sent to Google Analytics. Server-side Measurement Protocol events derive a daily-salted one-way SHA-256 numeric `client_id` (`<uint32>.<uint32>`).

---

## 1. Quick 60-Second GA4 Admin Setup Checklist

### Step A — Enable Server-Side `/mcp` & Share Unfurl Events (`GA4_MP_API_SECRET`)
1. Open [Google Analytics Admin](https://analytics.google.com/) for **Genesis** (`264032881`).
2. Go to **Admin &rarr; Data collection and modification &rarr; Data streams &rarr; Genesis (`G-WQ787F9BJ0`)**.
3. Click **Measurement Protocol API secrets &rarr; Create**, name it `genesis-cloud-functions`, and copy the **Secret value**.
4. Store the secret in GCP Secret Manager on `genesisrpg-site` (no redeploy needed—Cloud Functions pick up the latest version automatically on next invocation, or run a one-line update):
   ```bash
   printf '%s' "PASTE_SECRET_HERE" | gcloud secrets versions add GA4_MP_API_SECRET --data-file=- --project=genesisrpg-site
   ```

### Step B — Register Custom Dimensions (Event-Scoped)
In **Admin &rarr; Data display &rarr; Custom definitions &rarr; Create custom dimension** (Scope: **Event**), register:

| Dimension Name | Event Parameter | What It Unlocks in Reports & Explorations |
| :--- | :--- | :--- |
| **Engine Module** | `engine_module` | Breakdown across `generator`, `shop`, `adventure`, `life`, `combat`, `flight`, `teams`, `dice`, `mcp`, `mcp_server`, `sheet`, `share` |
| **Species** | `species` | Most-played Genesis species (`human`, `lowkaa`, `aracnian_blue`, `krane`, `vjespere`, etc.) |
| **Occupation** | `occupation` | Most-selected Chapter 1 careers |
| **Control Mode** | `control_mode` | Human `pc` vs. autonomous `aiPC` companion adoption |
| **AI Doctrine** | `ai_doctrine` | Popularity of the 5 Tactical Doctrines (`balanced`, `medic_support`, `cautious_recon`, `vanguard`, `bodyguard`) |
| **Procedure Level** | `procedure_level` | Complexity tier usage (`1`, `2`, `3`) across Combat, Life, and MCP |
| **MCP Tool** | `mcp_tool` | Which `/mcp` tools (`carakuss_start_encounter`, `carakuss_execute_action`, etc.) AI agents call most |
| **MCP Client** | `mcp_client` | AI client breakdown (`antigravity`, `gemini_cli`, `claude`, `cursor`, `mcp_remote`, `browser`, `social_crawler`) |
| **Scenario Preset** | `preset` | `carakuss` vs. `andromedian` encounter launches |
| **Surface** | `surface` | `portal`, `machina`, or `cloud_function` |

### Step C — Recommended Key Events (Conversions)
In **Admin &rarr; Data display &rarr; Key events**, mark these 5 high-value milestones as Key Events:
1. `character_save` — Saved a generated character to the Cloud Vault
2. `adventure_launch` — Launched an Adventure scene into Combat Wizard or Character Life
3. `mcp_tool_call` — Executed a deterministic tool on `https://genesisrpg.com/mcp`
4. `squad_create` — Created a persistent player/`aiPC` Squad
5. `contact_form_submit` — Submitted the Contact Us form

---

## 2. Complete Event Inventory

### Portal & Documentation (`src/`)
- `page_view` — Normalized `page_path` (`/index.html` merged into `/`, `/foo/index.html` merged into `/foo/`).
- `callout_click` (`engine_module`, `link_url`, `source_page`) — Clicked a `.machina-callout-btn` banner on rulebook/story pages.
- `search` (`search_term`, `results_count`, `surface: "portal"`) — Searched the 66-page archive index.
- `select_content` (`content_type: "search_result"`, `item_id`, `surface: "portal"`) — Clicked an archive search result.
- `mcp_snippet_copy` (`engine_module: "mcp"`, `snippet_id`, `surface: "portal"`) — Copied an MCP connection snippet on `/regulum/about/mcp/`.
- `theme_toggle` (`surface`, `theme_mode`) — Switched Light/Dark theme.
- `contact_form_submit` (`surface: "portal"`) — Submitted Contact Us form.

### `theEngine` SPA (`/machina/*`)
- `page_view` (`page_path`, `page_title`, `engine_module`) — Fired on every React Router route transition with per-module `document.title`.
- `character_generate` (`engine_module: "generator"`, `species`, `occupation`, `control_mode`)
- `portrait_generate` (`engine_module: "generator"`, `species`, `occupation`)
- `character_save` (`engine_module: "generator"`, `species`, `occupation`, `control_mode`, `ai_doctrine`, `is_anonymous`)
- `character_sheet_view` (`engine_module: "sheet"`, `species`, `control_mode`)
- `character_share` (`engine_module: "sheet"`, `species`, `share_method`)
- `shop_checkout` (`engine_module: "shop"`, `items_count`, `dits_spent`, `species`)
- `aipc_auto_outfit` (`engine_module: "shop"`, `ai_doctrine`, `items_count`, `dits_spent`)
- `squad_create` (`engine_module: "teams"`, `has_initial_character`)
- `squad_assign_member` (`engine_module: "teams"`, `control_mode`, `ai_doctrine`, `is_recruited_aipc`)
- `squad_member_control_update` (`engine_module: "teams"`, `control_mode`, `ai_doctrine`)
- `squad_share` (`engine_module: "teams"`)
- `adventure_launch` (`engine_module: "adventure"`, `adventure_id`, `scene_id`, `procedure_level`, `destination`, `party_size`)
- `life_check_resolve` (`engine_module: "life"`, `life_event_id`, `adventure_id`, `roll_mode`, `party_size`)
- `combat_preset_load` (`engine_module: "combat"`, `preset`, `procedure_level`)
- `combat_surprise_resolve` (`engine_module: "combat"`, `preset`, `procedure_level`, `roll_mode`)
- `combat_attack_resolve` (`engine_module: "combat"`, `preset`, `procedure_level`, `weapon_type`)
- `combat_triage_apply` (`engine_module: "combat"`, `triage_mode`, `applied`)
- `aipc_turn_execute` (`engine_module: "combat"`, `ai_doctrine`, `procedure_level`)
- `flight_route_select` (`engine_module: "flight"`, `origin_system`, `dest_system`, `ship_preset`)
- `astrogation_check_roll` (`engine_module: "flight"`, `procedure`, `route_tier`, `roll`)
- `dice_roll` (`engine_module: "dice" | "dice_tray" | "dice_popup" | "portal_dice_tray"`, `dice_notation`, `dice_count`, `dice_sides`, `has_target`, `synced_squad`)
- `dice_tray_popout` (`surface: "machina"`)
- `mcp_snippet_copy` (`engine_module: "mcp"`, `snippet_id`, `surface: "machina"`)

### Server-Side Cloud Functions (`functions/` via GA4 Measurement Protocol)
- `mcp_discovery` (`engine_module: "mcp_server"`, `mcp_method: "GET /mcp"`, `mcp_client`)
- `mcp_session_init` (`engine_module: "mcp_server"`, `mcp_method: "initialize"`, `mcp_client`)
- `mcp_tool_call` (`engine_module: "mcp_server"`, `mcp_tool`, `mcp_client`, `procedure_level`, `roll_mode`, `combat_action`)
- `mcp_resource_read` (`engine_module: "mcp_server"`, `mcp_method`, `mcp_tool`, `mcp_client`)
- `share_link_unfurl` (`engine_module: "share"`, `share_type: "character" | "team"`, `mcp_client`)
- `contact_form_submit` (`surface: "cloud_function"`)
