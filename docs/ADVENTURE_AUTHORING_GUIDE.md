# Genesis RPG Adventure & Digital Tape Authoring Guide

This guide documents how to create, validate, playtest, and contribute **Standard GM Modules**, **Mini-Adventure Cassette Zines**, and **Interactive Solo / Co-op Digital Tapes** for **Genesis RPG** and **`theEngine`** (`Caudex Machina`).

---

## 1. The Three Adventure Formats

| Format ID | Label | Best For | Where It Appears |
| --- | --- | --- | --- |
| `standard` | **Standard GM Module** | Full multi-scene tabletop adventures using the *Caudex Regulum* Formula Approach (Theme, Lure, Motivation, Disclosure, Conclusion + environmental & NPC combat specs). | `/machina/adventure` |
| `mini_zine` | **Mini-Adventure Zine** | Fast 20–45 minute kitchen-table one-shots with pre-gen crew, printable zine PDF, `/play/` QR Dice Deck aid, and an O₂ / lockdown survival clock. | `/machina/adventure`, `/regulum/adventures/` |
| `digital_tape` | **Solo / Co-op Digital Tape** | Playable 1988 CRT survival cartridges narrated live by **MOTHER** with zero-fudge `1:100sd` & `1:10sd` limb trauma math by `theEngine` (solo with `aiPC`s or 4-letter Co-op). | `/tapes`, `/tapes/<slug>`, `/machina/adventure` |

---

## 2. Creating an Adventure in the Admin CRUD Editor

1. Open **`/machina/admin` → Adventures → `+ New Record`**.
2. Pick a **Format** (`Standard GM Module`, `Mini-Adventure Zine`, or `Solo / Co-op Digital Tape`), or pick a starter from **Load Starter Template…** (*Blank Standard*, *Blank Mini-Zine*, or *Clone Tape 01*).
3. *(Optional, \$0 Server Cost)* Click **BYOK AI Draft**, enter a mission premise, sector, tone, and scene/node count, and click **Generate Draft**. This uses your own Gemini API key configured at `/machina/ai-key`.
4. Edit scenes (or Digital Tape Act/Node graphs & tactical actions) in the visual builder, or switch to the **Advanced Raw JSON** tab to customize hostile NPCs and crew skill tables.
5. Check the **Live Schema Validation Checklist** at the bottom — all pills must show green (`✓`) before saving or exporting.
6. Set **Visibility**:
   - `draft` — visible only to Engine Staff / owner.
   - `private` — playtestable directly via `/tapes/<slug>` and 4-letter Co-op ship code.
   - `pending_review` — queued for Community Shelf review (Phase 2 — see GitLab [#202](https://gitlab.com/theengine-public/interesting-octopus/-/work_items/202)).
   - `published` — live on `/machina/adventure` and `/tapes`.

> **Cost Protection on Custom Digital Tapes:** Official built-in tapes (`tape-01`) offer Act I free with zero login. Custom/community Digital Tapes saved to Firestore `tapes_catalog` require either a player's own **BYOK Gemini key (free)** or an active **Poly Solar Uplink subscription** so custom prompts never consume free anonymous Vertex quota.

---

## 3. Core Schema Reference

### Common Fields (All Formats)
- `id` *(required)*: Lowercase kebab-case slug (e.g. `tape-03-europa-drift`).
- `title` *(required)*: Display title (3+ characters).
- `subtitle`: Short tagline or playtime note.
- `summary` *(required)*: 1–2 sentence player/GM briefing (10+ characters).
- `format`: `'standard' | 'mini_zine' | 'digital_tape'`.
- `visibility`: `'draft' | 'private' | 'pending_review' | 'published'`.
- `isCanon`: `true` only for official 1988/canonical rulebook modules; `false` for zines, remixes, and community creations.
- `ownerUid` / `ownerEmail`: Author attribution (used in Phase 2 GM Studio).
- `themeThesis`, `lure`, `motivation`, `disclosureEpiphany`, `conclusion`: Formula Approach narrative anchors.

### Digital Tape Cartridge Fields (`tapeCartridge`)
- `tapeId`: Underscore identifier (e.g. `tape_03_europa_drift`).
- `code`: Short cassette label (e.g. `TAPE 03`).
- `maxOxygenTicks`: `6`–`48` (recommended `24`).
- `maxTurns`: `15`–`100` (recommended `60`–`75`).
- `initialNodeId`: Must match a key in `nodes`.
- `openingNarration`: Opening CRT readout printed when a session starts.
- `cachedSystemLore`: MOTHER AI director prompt (enforce 60–95 word CRT brevity, zero-fudge `immutableRollResult`, and strict JSON output).
- `crewTemplates`: 1–4 specialists keyed by `slotId`, each with `species`, `role`, `callsign`, `portraitUrl`, `alienEdgeName`, `alienEdgeSummary`, `agenda`, `skills` (`tech`, `orbital`, `sensors`, `stealth`, `aim`, `brawl`, `zerog`, `piloting`, `medicine`, `nerve`), and `inventory`.
- `nodes`: Map of `nodeId` → `{ nodeId, act (1–3), locationLabel, objectiveBrief, hazards, enemies, defaultActions, exitTriggers }`. Every `exitTrigger.nextNodeId` must exist in `nodes`; set `isVictory: true` on the winning exit trigger.

---

## 4. Contributing Your Adventure via a GitLab Commit / Merge Request

1. Inside the CRUD editor, once the **Live Schema Validation Checklist** is green, click **Export for Repo**.
   - Downloads `<slug>.json` (canonical schema), `<slug>.md` (for `mini_zine` modules), and `<slug>-CONTRIBUTE.txt`.
2. Fork or clone [`theengine-public/interesting-octopus`](https://gitlab.com/theengine-public/interesting-octopus):
   ```bash
   git checkout -b contrib/adventure-<slug>
   ```
3. Place the exported JSON into:
   - `shared/genesis-rules/tapes/<slug>.json` (for `digital_tape`), or
   - `shared/genesis-rules/adventures/<slug>.json` (for `standard` / `mini_zine`).
4. Run verification locally:
   ```bash
   npm test && npm run build && npm run test:portal
   ```
5. Commit and open a GitLab Merge Request targeting `master` with the `community-adventure` label.

*(Coming in Phase 2 — [#202](https://gitlab.com/theengine-public/interesting-octopus/-/work_items/202): registered GMs will be able to author in `/machina/adventure/studio` and open a GitLab Merge Request with a single click.)*
