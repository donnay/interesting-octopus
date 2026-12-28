# Genesis RPG & `theEngine` — GA4 Analytics Taxonomy (#155)

- **GA4 Property**: `Genesis` (`properties/264032881`, Account `accounts/36536937` — `TheEngine.com`)
- **Standardized Measurement ID**: `G-WQ787F9BJ0`
- **Environment Filtering**: `gtag.js` is suppressed on `localhost`, loopback (`127.0.0.1`, `::1`, `*.local`), `dev.*` / `devengine.*` / `staging.*`, Firebase preview channels (`*.web.app`, `*.firebaseapp.com`), and `navigator.webdriver` automation sessions so dev/E2E traffic never pollutes production GA4 reports.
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
| **Surface** | `surface` | `portal`, `machina`, `universe`, or `cloud_function` |
| **Error Category** | `error_category` | Portrait error breakdown (`missing_key`, `payment_required_402`, `rate_limit`, `api_error`) |
| **Edit Section** | `edit_section` | Sheet edits (`narrative`, `notes`, `skills`, `damage`, `ai_config`) |
| **Share Method** | `share_method` | Compare `reddit_markdown` vs. `cloud_link`, `local_link`, and `print` shares |
| **Is Anonymous** | `is_anonymous` | Distinguish Anonymous Guest vs. registered `character_save` conversions |
| **Direction** | `direction` | Track `prev` vs. `next` turns on the 3-ring binder page navigation |
| **Metric Name** | `metric_name` | Core Web Vitals (`LCP`, `INP`, `CLS`) |
| **Tape ID** | `tape_id` | Digital Tape cartridge identifier (`tape_01_sedna`, `tape_02_rose`, custom slugs) |
| **Funnel Source** | `source` | Paywall entry attribution (`command_deck`, `shelf_header`, `shelf_card`, `plans`, `direct`) |
| **Unlock Plan** | `plan` | Checkout plan selected (`tape_01`, `tape_02`, `uplink_monthly`, `uplink_annual`) |
| **Feedback Rating** | `rating` | Post-Tape 1-tap sentiment (`loved`, `okay`, `rough`) |
| **Feedback Reason** | `reason_tag` | Optional enum tag (`cliffhanger`, `too_hard`, `confusing`, `bug`, `price`, `want_more_tapes`) |

### Step B2 — Register User-Scoped Custom Dimensions (`gtag('set', 'user_properties', ...)`)
In **Admin &rarr; Data display &rarr; Custom definitions &rarr; Create custom dimension** with Scope set to **User**, register:

| Dimension Name | User Property | What It Unlocks Across All Reports |
| :--- | :--- | :--- |
| **Auth State** | `auth_state` | Compare `guest` vs. `anonymous` vs. `signed_in` users across the entire site |
| **Has Saved Character** | `has_saved_character` | Segment returning character creators (`true` / `false`) |
| **Preferred Theme** | `preferred_theme` | Split `dark` vs. `light` reading & engine preference |
| **Has Gemini Key** | `has_gemini_key` | Track BYOK Gemini API adoption (`true` / `false`, key string never sent) |
| **Is Staff** | `is_staff` | Exclude verified `@theengine.com` / admin staff sessions across reports (`true` / `false`), even from mobile or changing IPs |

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
- `cta_click` (`cta_section`, `cta_label`, `link_url`, `source_page`, `surface: "portal"`) — Clicked homepage hero, feature grid, text, or banner CTA links.
- `binder_page_turn` (`direction: "prev"|"next"`, `book`, `link_url`, `source_page`, `surface: "portal"`) — Navigated between sequential Caudex binder pages using the bottom Previous / Next Page links.
- `binder_page_print` (`content_section`, `page_path`, `surface: "portal"`) — Clicked a Caudex **Print** button (`.canon-print-btn`) to print a binder page.
- `canon_pdf_download` (`file_name`, `link_url`, `source_page`, `surface: "portal"`) — Clicked a direct download link to the rulebook or blank character sheet PDF (`*.pdf`).
- `reading_progress` (`percent_scrolled: 25|50|75|100`, `content_section: "universum"|"regulum"|"centia"`, `page_path`, `surface: "portal"`) — Scrolled through long-form lore and rules pages.
- `search` (`search_term`, `results_count`, `surface: "portal"`) — Searched the 66-page archive index.
- `select_content` (`content_type: "search_result"`, `item_id`, `surface: "portal"`) — Clicked an archive search result.
- `mcp_snippet_copy` (`engine_module: "mcp"`, `snippet_id`, `surface: "portal"`) — Copied an MCP connection snippet on `/regulum/about/mcp/`.
- `mcp_client_tab_select` (`engine_module: "mcp"`, `mcp_client`, `surface: "portal"`) — Switched AI client setup tab on `/regulum/about/mcp/`.
- `mcp_live_demo_run` (`engine_module: "mcp"`, `mcp_tool`, `status: "success"|"error"`, `surface: "portal"`) — Executed a live in-browser `/mcp` turn from `/regulum/about/mcp/`.
- `dice_roll` (`engine_module: "portal_dice_tray"`, `dice_notation`, `dice_count`, `dice_sides`, `has_target`, `synced_squad`) — Rolled dice in the floating portal dice tray.
- `dice_tray_open` (`surface: "portal"`, `trigger: "utility_btn"|"link_intercept"|"hotkey"`) — Opened the portal dice tray.
- `theme_toggle` (`surface`, `theme_mode`) — Switched Light/Dark theme.
- `contact_form_submit` (`surface: "portal"`) — Submitted Contact Us form.
- `contact_form_error` (`surface: "portal"`, `error_code`) — Contact form submission failed client-side.
- `exception` (`description`, `fatal`, `surface: "portal"`) — Uncaught client errors/rejections (zero-PII sanitized, capped at 5/session).
- `web_vitals` (`metric_name: "LCP"|"INP"|"CLS"`, `metric_value`, `metric_rating`, `surface: "portal"`) — Core Web Vitals on page hide.

### `theEngine` SPA (`/machina/*`)
- `page_view` (`page_path`, `page_title`, `engine_module`) — Fired on every React Router route transition with per-module `document.title`.
- `login` / `sign_up` (`method: "Google"|"Email/Password"|"Anonymous Guest"`) — Sign-in and sign-up (including new Google user detection).
- `logout` (`surface: "machina"`) — User signed out (resets GA4 `user_id` to `null`).
- `auth_error` (`method`, `error_code`) — Firebase authentication failure (error code only).
- `search` (`search_term`, `results_count`, `surface: "machina"|"universe"`, `engine_module?`) — Header archive search inside `/machina/*` and Universe Directory search.
- `select_content` (`content_type: "search_result"|"story_appearance"`, `item_id`, `surface: "machina"`, `engine_module?`) — Clicked a header search result or Universe story appearance link.
- `universe_filter` (`engine_module: "universe"`, `filter_type: "origin"|"control_mode"|"species"`, `filter_value`) — Filtered the Genesis Universe directory.
- `character_generate` (`engine_module: "generator"`, `species`, `occupation`, `control_mode`)
- `portrait_generate` (`engine_module: "generator"|"manual_creator"|"sheet"`, `species`, `occupation`)
- `portrait_upload` (`engine_module: "generator"|"manual_creator"|"sheet"`, `species`)
- `portrait_generate_error` (`engine_module: "generator"|"manual_creator"|"sheet"|"teams"`, `error_category`, `species?`)
- `ai_key_configure` (`engine_module: "ai_key"`, `action: "save"|"clear"`, `surface: "page"|"modal"`) — Configured or cleared local Gemini API key (key value never sent).
- `character_save` (`engine_module: "generator"|"manual_creator"|"manual_editor"`, `species`, `occupation`, `control_mode`, `ai_doctrine`, `is_anonymous`)
- `character_save_auth_prompt` (`engine_module: "generator"|"manual_creator"|"manual_editor"`, `species`, `occupation`, `control_mode`) — Unauthenticated visitor clicked Save to Cloud and hit the Sign In gate (measures login-wall drop-off against `character_save`).
- `character_sheet_view` (`engine_module: "sheet"`, `species`, `control_mode`)
- `character_sheet_edit` (`engine_module: "sheet"`, `edit_section: "narrative"|"notes"|"skills"|"damage"|"ai_config"`, `species`, `control_mode?`, `ai_doctrine?`)
- `character_share` (`engine_module: "sheet"|"vault"|"universe"`, `species`, `share_method: "cloud_link"|"local_link"|"print"|"reddit_markdown"`, `is_canonical?`)
- `character_publish_toggle` (`engine_module: "vault"|"sheet"`, `species`, `control_mode`, `is_public`)
- `character_delete` (`engine_module: "vault"`, `species`, `control_mode`)
- `shop_draft_launch` (`engine_module: "generator"|"manual_creator"`, `species`, `control_mode`)
- `shop_checkout` (`engine_module: "shop"`, `items_count`, `dits_spent`, `species`)
- `shop_item_equip` (`engine_module: "shop"`, `item_category: "weapon"|"armor"|"gear"`, `species`)
- `shop_item_sell` (`engine_module: "shop"`, `dits_refunded`, `species`)
- `shop_dits_adjust` (`engine_module: "shop"`, `direction: "credit"|"debit"`, `amount_dits`)
- `aipc_auto_outfit` (`engine_module: "shop"`, `ai_doctrine`, `items_count`, `dits_spent`)
- `squad_create` (`engine_module: "teams"`, `has_initial_character`)
- `squad_assign_member` (`engine_module: "teams"|"sheet"`, `control_mode`, `ai_doctrine`, `is_recruited_aipc`)
- `squad_member_control_update` (`engine_module: "teams"`, `control_mode`, `ai_doctrine`)
- `squad_member_remove` (`engine_module: "teams"|"sheet"`, `is_self`)
- `squad_publish_toggle` (`engine_module: "teams"`, `is_public`)
- `squad_invite_send` / `squad_invite_cancel` (`engine_module: "teams"`)
- `squad_ownership_transfer` (`engine_module: "teams"`)
- `squad_delete` (`engine_module: "teams"`, `member_count`)
- `squad_portrait_generate` (`engine_module: "teams"`, `member_count`) / `squad_portrait_upload` (`engine_module: "teams"`)
- `squad_share` (`engine_module: "teams"`)
- `adventure_launch` (`engine_module: "adventure"`, `adventure_id`, `scene_id`, `procedure_level`, `destination`, `party_size`)
- `life_check_resolve` (`engine_module: "life"`, `life_event_id`, `adventure_id`, `roll_mode`, `party_size`)
- `life_ai_narration_generate` (`engine_module: "life"`, `life_event_id`, `status: "success"|"error"`)
- `life_tts_play` / `life_readout_copy` (`engine_module: "life"`, `life_event_id`, `has_ai_narration`)
- `life_escalate_to_combat` (`engine_module: "life"`, `adventure_id`, `scene_id`, `procedure_level`, `party_size`)
- `combat_preset_load` (`engine_module: "combat"`, `preset`, `procedure_level`)
- `combat_surprise_resolve` (`engine_module: "combat"`, `preset`, `procedure_level`, `roll_mode`)
- `combat_primary_attack_roll` (`engine_module: "combat"`, `preset`, `procedure_level`, `round`, `roll_mode`)
- `combat_action_move` (`engine_module: "combat"`, `preset`, `procedure_level`, `silent`)
- `combat_reload` (`engine_module: "combat"`, `preset`, `procedure_level`)
- `combat_attack_resolve` (`engine_module: "combat"`, `preset`, `procedure_level`, `weapon_type`)
- `combat_triage_apply` (`engine_module: "combat"`, `triage_mode`, `applied`)
- `combat_round_advance` (`engine_module: "combat"`, `preset`, `procedure_level`, `round`)
- `combat_encounter_complete` (`engine_module: "combat"`, `preset`, `procedure_level`, `rounds_played`, `outcome: "party_victory"|"party_defeat"`)
- `combat_log_share` (`engine_module: "combat"`, `preset`, `procedure_level`, `rounds_played`, `share_method: "reddit_markdown"`)
- `aipc_turn_execute` (`engine_module: "combat"`, `ai_doctrine`, `procedure_level`)
- `flight_route_select` (`engine_module: "flight"`, `origin_system`, `dest_system`, `ship_preset`)
- `flight_ship_preset_select` (`engine_module: "flight"`, `ship_preset`)
- `flight_hazard_toggle` (`engine_module: "flight"`, `hazard_id`, `enabled`)
- `astrogation_check_roll` (`engine_module: "flight"`, `procedure`, `route_tier`, `roll`)
- `dice_roll` (`engine_module: "dice" | "dice_tray" | "dice_popup" | "portal_dice_tray" | "sheet"`, `dice_notation`, `dice_count`, `dice_sides`, `has_target`, `synced_squad`)
- `dice_tray_popout` (`surface: "machina"`)
- `mcp_snippet_copy` (`engine_module: "mcp"`, `snippet_id`, `surface: "machina"`)
- `exception` (`description`, `fatal`, `surface: "machina"`) — Uncaught SPA errors/rejections (zero-PII sanitized, capped at 5/session).
- `web_vitals` (`metric_name: "LCP"|"INP"|"CLS"`, `metric_value`, `metric_rating`, `surface: "machina"`)

### Digital Tapes & Conversion Funnel (`/tapes/*`)
- `tape_paywall_view` (`engine_module: "tapes_unlock"`, `tape_id`, `auth_state`, `has_session`, `source`) — Viewed `/tapes/:tapeSlug/unlock` or `/tapes/plans`.
- `tape_paywall_auth_complete` (`engine_module: "tapes_unlock"`, `tape_id`, `method`, `is_new_user`) — Completed inline sign-in/sign-up on unlock page.
- `tape_paywall_existing_unlock` (`engine_module: "tapes_unlock"`, `tape_id`, `tier`) — Auto-unlocked via existing entitlement or staff clearance.
- `tape_paywall_back_to_deck` (`engine_module: "tapes_unlock"`, `tape_id`, `has_session`) — Returned to Side A log from unlock page.
- `tape_checkout_start` (`engine_module: "tapes_unlock"`, `tape_id`, `plan`) — Clicked a Stripe Checkout unlock plan button.
- `tape_checkout_cancel` (`engine_module: "tapes_unlock"`, `tape_id`, `has_session`) — Returned from Stripe with `checkout=cancelled`.
- `tape_obituary_share` (`engine_module: "tapes"`, `tape_id`, `channel`, `outcome`) — Shared/downloaded Dot-Matrix mission log or readout export.
- `tape_feedback_submit` (`engine_module: "tapes"|"tapes_unlock"`, `tape_id`, `placement`, `rating`, `reason_tag?`) — Submitted 1-tap feedback. **Zero PII: free-text comments are never sent to GA4.**

**Recommended GA4 Funnel Exploration Steps (matches server-side `adminMetrics/tapeFunnel_*`):**
1. `tape_session_created` (server-side)
2. `tape_side_a_gate_hit` (server-side)
3. `tape_paywall_view` (client-side + deduplicated server beacon `POST /api/tape/event`)
4. `tape_checkout_start` (client-side + server-side `stripeBilling.js`)
5. `purchase` (server-side Stripe webhook on `checkout.session.completed`)

### Server-Side Cloud Functions (`functions/` via GA4 Measurement Protocol)
- `mcp_discovery` (`engine_module: "mcp_server"`, `mcp_method: "GET /mcp"|"tools/list"|"resources/list"|"prompts/list"`, `mcp_client`, `http_status`, `is_error`, `duration_ms`)
- `mcp_session_init` (`engine_module: "mcp_server"`, `mcp_method: "initialize"`, `mcp_client`, `http_status`, `is_error`, `duration_ms`)
- `mcp_tool_call` (`engine_module: "mcp_server"`, `mcp_tool`, `mcp_client`, `procedure_level`, `roll_mode`, `combat_action`, `http_status`, `is_error`, `duration_ms`)
- `mcp_resource_read` (`engine_module: "mcp_server"`, `mcp_method`, `mcp_tool`, `mcp_client`, `http_status`, `is_error`, `duration_ms`)
- `share_link_unfurl` (`engine_module: "share"`, `share_type: "character" | "team"`, `record_found: "true"|"false"`, `mcp_client`)
- `directory_feed_fetch` (`engine_module: "directory_api"`, `feed_type: "characters"|"character"|"teams"`, `http_status`, `mcp_client`)
- `contact_form_submit` (`surface: "cloud_function"`)
- `contact_form_error` (`surface: "cloud_function"`, `http_status`)
- `tape_session_created` (`tape_id`, `is_anonymous`) — New Digital Tape session created.
- `tape_turn_executed` (`tape_id`, `act`, `outcome`, `is_byok`, `triggered_paywall`) — Resolved a deterministic turn.
- `tape_side_a_gate_hit` (`tape_id`, `turn_number`, `is_anonymous`) — Reached the Side A cliffhanger paywall gate.
- `tape_side_b_unlocked` (`tier`, `tape_id`) — Unlocked Side B via entitlement or staff clearance.
- `purchase` (`currency: "USD"`, `value`, `transaction_id`, `plan`) — Stripe `checkout.session.completed` revenue event.

### Automated Noise Filtering & CWV Reporting Alignment
- **Server-side MCP probe filtering (`functions/ga4MeasurementProtocol.js`)**: Synthetic directory verification probes (`__mcp_index_*`, `__verifymcp_*`), known indexers/scrapers (`glama`, `verifymcp`, `smithery`, `Go-http-client`, `python-httpx`), `/.well-known/glama.json` checks, and unrecognized handshake-only polling (`GET /mcp`, `initialize`, `*/list` from `other`/`unknown`/`social_crawler`) are excluded before sending Measurement Protocol events, while genuine `tools/call` and `resources/read` events remain tracked.
- **Core Web Vitals (`web_vitals`)**: Both portal (`src/assets/js/main.js`) and engine (`engine/src/utils/analytics.js`) observers measure CLS using the standard session-window maximum (1s gap / 5s cap) and filter INP to entries with a nonzero `interactionId`.

---

## 3. Microsoft Clarity Heatmaps & Session Replay (`zo23rnn2be`)
- **Production-Only Guard**: Clarity loads via `src/_includes/layouts/base.njk` and `engine/index.html` inside the exact same `isExcluded` check as GA4 (`localhost`, `127.0.0.1`, `::1`, `*.local`, `dev.*` / `devengine.*` / `staging.*`, `*.web.app`, `*.firebaseapp.com`, and `navigator.webdriver`).
- **Mirrored Zero-PII Custom Tags**: `window.clarity('set', key, value)` receives `auth_state`, `preferred_theme`, `has_gemini_key`, `has_saved_character`, `is_staff`, `engine_module`, and `surface` so replays and heatmaps can be segmented or filtered to exclude staff sessions without sending PII.
- **Privacy Masking (`data-clarity-mask="true"`)**: Applied to Gemini API key inputs (`GeminiKeyPage.jsx`, `GeminiKeyModal.jsx`), email inputs and signed-in user headers (`AuthModal.jsx`, `header.njk`), and the `AdminDashboard.jsx` root container so secrets and user emails are never recorded in replays.
