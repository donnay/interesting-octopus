# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

## [1.50.0] - 2027-01-01

### Added
- **Unified Site & `theEngine` Navigation Overhaul** (`src/_data/navigation.json`, `src/_includes/partials/header.njk`, `src/_includes/partials/footer.njk`, `engine/src/components/SiteHeader.jsx`, `engine/src/components/SiteFooter.jsx`, `src/assets/js/main.js`, `src/assets/css/site-chrome.css`):
  - Consolidated all four navigation surfaces (static header/footer + `theEngine` SPA header/footer) onto one shared `navigation.json` manifest to prevent menu drift.
  - Surfaced a highlighted **`▶ Play Tapes`** entry in the top bar and added **Free Zines (Issues 01–06)**, **3D Star Catalog**, **Equipment Compendium**, **GM Adventure Studio**, **Manual Character**, and **Rulebook PDF (19 MB)** across headers and footers.
  - Flipped top-level labels to plain-English primary with subtle Caudex hints (`Rules (Regulum)`, `Lore & Gear (Centia)`, `Stories (Universum)`, `theEngine (Machina)`), removed the duplicate utility-bar search button, and hid the redundant desktop `Home` link.
  - Improved keyboard & mobile accessibility: fixed swapped mobile menu screen-reader labels, synced `aria-expanded` & `aria-current="page"`, added `Escape` dismissal for mobile drawers, and enlarged mobile submenu chevron tap targets to `44×44px`.
- **Automated Unified Search Index Generator** (`scripts/generate-search-index.mjs`, `package.json`, `src/assets/search-index.json`, `engine/public/search-index.json`):
  - Replaced the manual Ruby script with a zero-dependency Node generator hooked into `npm run build`, indexing **100 entries** (81 static pages including all Free Zines, Equipment Compendium, Updates, and Version 2 Binder archive + 13 `theEngine` tools + 6 Digital Tapes).
- **Version 2 Original Black Binder Archival Gallery & Restyled Rulebook PDF Cover** (`src/assets/images/archive/*.webp`, `src/regulum/about/methods/index.html`, `src/assets/css/site-chrome.css`, `scripts/build-rulebook-pdf.mjs`, `src/assets/downloads/Genesis-RPG-Original-Rulebook.pdf`):
  - Archived 5 photos of the original 1990 black vinyl three-ring binder and interior print spreads on `/regulum/about/methods/#version-2` with an accessible native `<dialog closedby="any">` lightbox.
  - Restyled the Rulebook PDF cover (`291 pages`, `19.00 MB`) as a full-bleed matte black & gold-foil homage to the original Inkeptum Ultra Visio (`IUV`) binder, and added Rulebook PDF download links across Methods and Regulum nav (#213).
- **Digital Tapes 03–07 Published, Mobile Turn 1 Quick-Bar & One-Time SFX Hint** (`engine/src/components/tapes/`, `functions/src/tapeOrchestrator.js`):
  - Published Tapes 03–07 (*Cold Signal at Danderon 5*, *Claim Jump at Milmoth*, *Red Moons of Carakuss*, *Siege at Berland Sea*) with Free Act I and Uplink/BYOK Side B unlock.
  - Increased `/tapes` card hero height for unobscured artwork, added mobile Turn 1 quick-action buttons + `tape_turn_1`/`tape_audio_play` GA4 telemetry, and added a one-time `"Enable SFX in Settings for full effect >>"` launch hint.
- **Public GM Adventure Studio, Community Shelf & 1-Click GitLab MR Submission (#202)** (`engine/src/components/adventures/AdventureStudioPage.jsx`, `engine/src/components/admin/CommunityModerationPanel.jsx`, `functions/src/submitAdventureMergeRequest.js`, `firestore.rules`):
  - Opened `/machina/adventure/studio` for public community authoring, added the Community Shelf and Admin Moderation Queue, scoped Firestore rules per author, and bound `GITLAB_CONTRIBUTION_TOKEN` for 1-click GitLab merge request submissions.
- **Canonical History Eras, MathAudit Addendum & Methods Page Upgrades (#214, #216, #218)** (`src/centia/history/index.html`, `src/regulum/index.html`, `src/regulum/about/methods/index.html`):
  - Segmented `/centia/history/` into 7 chronological eras (#216), added the non-canonical `theEngine` MathAudit & Target Clamping `.machina-callout` addendum to `#dice_rolls` (excluded from printed PDF), added canonical vs. non-canonical guidance (#218), and added V4/V5 tool links (#214).

### Fixed
- **Firestore Client Stability, Permissions & Script Errors (#217)** (`engine/src/firebase.js`, `engine/src/context/AuthContext.jsx`, `engine/src/services/teamService.js`, `firestore.rules`, `firestore.indexes.json`, `engine/package.json`):
  - Switched Firestore to `memoryLocalCache()` and bumped `firebase` to `^13.5.1` to eliminate IndexedDB `b7de`/`b815` internal assertion crashes.
  - Fixed 4 client Firestore errors (Squads composite index, `getTeamsForCharacter` permission guard, non-owner Squad self-removal rule, and `users/{uid}` `createdAt` immutability conflict).
- **Visual Equipment Compendium Category & Era Toggle** (`scripts/equipment-art-queue.mjs`, `src/_data/equipmentImages.json`, `src/assets/js/equipment-art-viewer.js`, `src/centia/technology/gallery/index.njk`):
  - Fixed 199 mis-mapped `centiaPage` category entries and wired the `1988 Canon Art Only` vs `2239 Plates Only` toggle to switch card artwork directly.
- **Feature Updates SemVer Alignment & Graduation (#215)** (`src/_data/featureUpdates.json`): Aligned badges to semver and graduated Issue #202 from Coming Soon to What's New.

## [1.49.0] - 2026-12-29

### Added
- **Complete Year 2239 Equipment & Vehicle Illustration Catalog (572 / 572 Plates) & Canon-First 5-Surface Integration (#173)** (`src/assets/images/equipment/*.webp`, `src/_data/equipmentImages.json`, `engine/src/data/equipmentImages.json`, `src/_data/canonEquipmentArt.json`, `engine/src/data/canonEquipmentArt.json`, `engine/src/utils/equipmentArt.js`, `engine/src/components/shop/EquipmentArtLightbox.jsx`, `engine/src/components/GenesisShop.jsx`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/components/CharacterVault.jsx`, `engine/src/components/CombatWizard.tsx`, `src/assets/css/equipment-art.css`, `src/assets/js/equipment-art-viewer.js`, `src/centia/technology/gallery/index.njk`):
  - Completed all **572 / 572 (100%)** Year 2239 equipment, weapon, armor, tech, medical, vehicle, starship, animal, and foodstuff plates in consistent photorealistic 3D studio style (`weapons_ammo` 139, `vehicles_space` 70, `clothing_armor` 76, `tech_medical` 107, `gear_containers` 141, `living_animals` 39).
  - Integrated Canon-first illustration thumbnails and a shared `1988 Canon` ↔ `Year 2239 Plate` lightbox across `/machina/shop`, Character Sheet, Character Vault, and Combat Wizard (all `print:hidden`), plus Equipment Tables row hovercards, collapsible Centia technology appendices, and the new **Visual Equipment Compendium** at `/centia/technology/gallery/`.
- **ElevenLabs Neural Voice Mission Briefings for Digital Tapes** (`src/assets/audio/tapes/briefing-tape-0{1,2,3,4,5,7}.mp3`): Mastered all 6 Tape opening mission briefings with ElevenLabs neural voices (`44.1 kHz / 128 kbps`, `-6 dB` relay-click intro, warm analog console EQ, `-16 LUFS` loudness).
- **Digital Tapes Scene Art, Conversion Funnel, Post-Tape Feedback & Tape 02 Paywall (#203, #205)** (`engine/src/components/tapes/`, `functions/src/tapeOrchestrator.js`): Added Tape scene illustrations, opening briefing audio playback, Tape 01 free funnel with cost routing, post-Tape player feedback collection, conversion funnel counters, and the Tape 02 paywall.
- **Free Zines Row Hovercard Dossiers** (`src/regulum/adventures/zines/index.md`, `src/assets/css/site-chrome.css`): Simplified the Section #2 Zines catalog table by removing the Pre-Gen Crew and Director Role columns and moving those details into accessible dark/light-theme row hovercards (`popover="hint"`, `interestfor`, and cross-browser fallback).
- **Google Crawl & SEO Improvements (#209)**: Added structured crawl metadata and sitemap/indexability enhancements across the portal.

### Changed
- **Animated One-Shot Mission Briefing Auto-Collapse on Digital Tapes (#207)** (`engine/src/components/tapes/DigitalTapeConsole.jsx`, `engine/src/index.css`, `engine/src/components/tapes/__tests__/DigitalTapeConsole.test.jsx`, `e2e/tapes-coop.spec.js`):
  - Replaced instant Mission Briefing unmounting with a smooth `400ms` CSS `grid-template-rows` + opacity fold, rotating chevron, brief `900ms` cyan/amber header pulse, and compact `Show` hint label (respecting `prefers-reduced-motion`).
  - Collapsed the briefing immediately on the player's own first tactical action or custom stunt submission (rather than waiting for `/api/tape/turn` or auto-hiding on mid-game Co-op joins), fired auto-collapse only once per session so manual re-expands persist across subsequent turns, and reset it when switching to a different ship session.
  - Added accessible toggle/body linkage (`aria-controls`, `aria-hidden`, and `inert` synchronization so collapsed links cannot trap keyboard focus) and switched story-feed auto-scrolling from `scrollIntoView` to the inner MOTHER OS readout container (`max-h-[60vh]` unchanged) to prevent mobile layout jumps during collapse.
- **Onsite Stripe Embedded Checkout & Genesis Branding (#208)** (`functions/src/stripeBilling.js`, `functions/index.js`, `functions/test/stripeBilling.test.js`, `engine/package.json`, `engine/src/components/tapes/EmbeddedCheckoutPanel.jsx`, `engine/src/components/tapes/SideFlipUnlockPage.jsx`, `engine/src/components/tapes/__tests__/SideFlipUnlockPage.test.jsx`, `firebase.json`, `docs/STRIPE_CHECKOUT_SETUP.md`):
  - Switched `POST /api/stripe/checkout` to default to Stripe Embedded Checkout (`ui_mode: 'embedded_page'`, `redirect_on_completion: 'if_required'`) with Genesis `branding_settings` (`#0a0d14` background, amber `#f59e0b` button, `rounded` borders, `chakra_petch` font, `Genesis RPG — theEngine` display name), keeping `automatic_tax` and `allow_promotion_codes` enabled.
  - Supplied `STRIPE_PUBLISHABLE_KEY` via Cloud Functions env (`functions/.env.genesisrpg-site`) alongside `clientSecret` and retained a `STRIPE_CHECKOUT_UI_MODE=hosted_page` rollback path (plus safe fallback to branded Hosted Checkout if `STRIPE_PUBLISHABLE_KEY` is unset).
  - Added lazy-loaded `EmbeddedCheckoutPanel.jsx` (`@stripe/stripe-js` + `@stripe/react-stripe-js`) inside `SideFlipUnlockPage.jsx` with a **Change plan** button, Step 1 signed-in strip persistence, `onComplete` / `checkout_session_id` fulfillment handoff into Side B (and active-plan banner on `/tapes/plans`), and updated inline promo-code copy.
  - Updated `firebase.json` `Permissions-Policy` and `Content-Security-Policy-Report-Only` headers to allow Stripe origins for Embedded Checkout and Apple Pay / Google Pay wallets.
  - Documented one-time Stripe Dashboard Branding, `STRIPE_PUBLISHABLE_KEY`, and Apple Pay domain setup in `docs/STRIPE_CHECKOUT_SETUP.md`.
- **Refactored Digital Tapes Conversion Screen into Dedicated Tracked Page (#206)** (`engine/src/components/AuthForm.jsx`, `engine/src/components/AuthModal.jsx`, `engine/src/components/tapes/tapeMetadata.js`, `engine/src/components/tapes/SideFlipUnlockPage.jsx`, `engine/src/components/tapes/DigitalTapeConsole.jsx`, `engine/src/components/tapes/TapeShelfView.jsx`, `engine/src/App.jsx`, `engine/src/utils/analytics.js`, `engine/scripts/prerender-routes.js`, `functions/src/stripeBilling.js`):
  - Replaced the `SideFlipPaywallModal` popover with dedicated mobile-first conversion routes (`/tapes/:tapeSlug/unlock` and `/tapes/plans` browse alias) plus a **View Plans** link on `/tapes`.
  - Extracted reusable `AuthForm` (shared with `AuthModal`) and rendered Google + Email/Password sign-in / create-account inline in Step 1 **above** visibly dimmed/locked Step 2 plan cards; Step 1 collapses into a compact masked status strip once signed in.
  - Added automatic `POST /api/tape/unlock` entitlement / Engine Staff check after sign-in, fixed the misleading `"UNLOCK ACT II & III FREE"` button copy in `DigitalTapeConsole.jsx`, prevented redirect loops when returning to Side A, and added zero-PII GA4 tracking (`tapes_unlock` module, `tape_paywall_view`, `tape_paywall_auth_complete`, `tape_checkout_cancel`, `tape_paywall_existing_unlock`, `tape_paywall_back_to_deck`).
  - Parameterized `tapeSlug` (strict allowlist/regex, default `tape-01`) in `functions/src/stripeBilling.js` so `cancel_url` returns to `/tapes/:tapeSlug/unlock?session=...&checkout=cancelled`, `success_url` returns to `/tapes/:tapeSlug?session=...&checkout=success`, and Billing Portal `return_url` returns to `/tapes/:tapeSlug`.
  - Added `noindex` pre-rendered HTML shells for `/tapes/tape-01/unlock` and `/tapes/plans` in `prerender-routes.js`.
- **Digital Tapes Shelf Layout & Navigation (#204)** (`engine/src/components/tapes/DigitalTapeConsole.jsx`, `engine/src/components/tapes/TapeShelfView.jsx`):
  - Updated the Digital Tape Console upper-left back link to return to `/tapes` with a compact `TAPES` label, pointed the `/tapes` shelf upper-left back link to `/regulum/adventures/`, moved the **Drop-In Co-op** join bar to the top of `/tapes`, and made the `/machina/tapes` header & hero badge wrap cleanly on mobile.
- **Standardized Zine vs. Tape Terminology & Zine Page Polish** (`src/regulum/adventures/zines/`, `src/_includes/partials/regulum-sidebar.njk`, `src/_data/binderPages.js`, `firebase.json`, `engine/src/components/AdventureSetup.jsx`):
  - Unified all printable tabletop adventures under **Zine** (`Zine 01`–`Zine 06` at `/regulum/adventures/zines/` and `/downloads/zines/`) while reserving **Tape** strictly for interactive Solo / Co-op Digital Tapes (`/tapes`), removing 6 legacy zine pages and adding `301` redirects.
  - Shortened Zine section headings for a readable Jump-to-Section TOC (moving subtitles below headings) and removed the browser print button on Zine pages in favor of the downloadable 4-page PDFs.

### Fixed
- **Stripe Managed Payments & Embedded Checkout Error Handling (#212)** (`functions/src/stripeBilling.js`, `functions/.env.genesisrpg-site`): Omitted `branding_settings.icon` on `embedded_page`, sanitized Stripe error responses, and kept default `ui_mode: 'embedded_page'` for Stripe Managed Payments compatibility.
- **Per-Tape Mission Briefings & Share Links** (`engine/src/components/tapes/DigitalTapeConsole.jsx`, `functions/src/tapeOrchestrator.js`): Rendered each tape's own Mission Briefing, header, director boot text, and share link for Tapes 02–07 and custom tapes instead of reusing Tape 01's Sedna briefing.
- **`/tapes/` Redirect Loop** (`firebase.json`): Changed `/tapes` and `/tapes/tape-01` redirects from globs to exact regexes (`^/tapes$`, `^/tapes/tape-01$`) to eliminate `ERR_TOO_MANY_REDIRECTS`.
- **Navigation & Link Integrity (#211)** (`src/_includes/partials/header.njk`, `engine/src/components/SiteHeader.jsx`, `src/assets/css/site-chrome.css`, `src/assets/llms-full.txt`, `src/assets/search-index.json`): Aligned mobile hamburger menu subtitles with the homepage, scoped `.docs-submenu` expansion to direct children so the nested Free Zines chevron toggles cleanly, added 5 missing heading anchor IDs, and updated 6 legacy slug URLs.

## [1.48.0] - 2026-12-26

### Added
- **Free Tabletop Zines Archive (Issues 01–06)** (`src/regulum/adventures/zines/`, `src/assets/downloads/zines/`, `src/regulum/adventures/index.html`, `src/_includes/partials/regulum-sidebar.njk`, `src/_includes/layouts/regulum.njk`, `src/_data/binderPages.js`, `.eleventy.js`):
  - Published the new **Free Zines (Issues 01–06)** index (`/regulum/adventures/zines/`) and all 6 standalone 2.5-hour printable US Letter zines (*Dead Signal at Sedna*, *The Andromedian Rose*, *Cold Signal at Danderon 5*, *Claim Jump at Milmoth*, *Red Moons of Carakuss*, and *Siege at Berland Sea*) alongside their 6 downloadable 4-page PDFs under `/downloads/zines/`.
  - Added prominent **Free Zines (Issues 01–06)** callout & catalog links on `/regulum/adventures/`, wired the full submenu into `regulum-sidebar.njk` and `binderPages.js` (breadcrumbs + prev/next binder pager), wired `pdf_download` into `layouts/regulum.njk`'s top-right PDF button, and added a `{#id}` Markdown heading-anchor transform in `.eleventy.js`.
- **Digital Tapes Solo & 4-Player Co-op Playwright E2E Suite & GitLab CI Integration (#200, #201)** (`e2e/tapes-coop.spec.js`, `scripts/tapes-e2e-server.cjs`, `playwright.tapes.config.js`, `docs/TAPES_E2E_TESTING.md`, `package.json`, `.gitlab-ci.yml`, `engine/src/components/tapes/DigitalTapeConsole.jsx`):
  - Added an isolated local/CI E2E harness (`npm run test:e2e:tapes`) running the real `tapeOrchestrator.js` + `theEngine` deterministic `1:100sd`/`1:10sd` engine over in-memory Firestore and live SSE push (zero production Firebase or Gemini API calls), covering all 7 critical journeys (Solo Act I free, Host 4-letter ship code, 4-player Co-op real-time sync across isolated `BrowserContext`s, 5th-player capacity cap, invalid code handling, mid-session guest reload reconnect, and Side B gate + Function-call hygiene).
  - Fixed mid-session reload reconnect in `DigitalTapeConsole.jsx` via per-tab `sessionStorage` ship persistence so manual-code and `?join=` guests reconnect cleanly without duplicating slots or spawning stray sessions.
  - Wired `npm run test:e2e:tapes` into the GitLab CI `e2e` stage (`.gitlab-ci.yml`).
- **NotebookLM Mini-Adventure Zines & Draft Solo/Co-op Digital Tapes (Tapes 02, 03, 04, 05, 07)** (`src/regulum/adventures/danderon5/tape-03-cold-signal/index.md`, `src/regulum/adventures/milmoth/tape-04-claim-jump/index.md`, `src/regulum/adventures/carakuss/tape-05-red-moons/index.md`, `src/regulum/adventures/talemeed/tape-07-berland-sea/index.md`, `src/_includes/layouts/base.njk`, `shared/genesis-rules/adventures.ts`, `functions/src/draftTapeCartridges.js`, `functions/src/tapeOrchestrator.js`):
  - Imported **Tape 03 (*Cold Signal at Danderon 5*)**, **Tape 04 (*Claim Jump at Milmoth*)**, **Tape 05 (*Red Moons of Carakuss*)**, and **Tape 07 (*Siege at Berland Sea*)** as unpublished (`draft`, `noindex`, excluded from `sitemap.xml` and public nav) zine preview pages under `/regulum/adventures/` and draft `mini_zine` modules in `/machina/adventure`.
  - Generated 5 non-duplicate draft Solo/Co-op Digital Tape cartridges (`tape-02` *The Andromedian Rose* / `CONCIERGE`, `tape-03` / `OVERSEER`, `tape-04` / `DISPATCH`, `tape-05` / `HANDLER`, and `tape-07` / `WATCH-COM`) playtestable immediately by Engine Staff at `/tapes/tape-02`..`07` and ready to edit/publish from `/machina/admin`.
- **Unified Adventures & Digital Tapes CRUD, BYOK AI Drafting & Adventures Section Integration (#196)** (`shared/genesis-rules/adventures.ts`, `src/regulum/adventures/index.html`, `src/_includes/partials/regulum-sidebar.njk`, `engine/src/components/AdventureSetup.jsx`, `engine/src/data/adventureSchema.js`, `engine/src/services/adventureDraftService.js`, `engine/src/components/admin/AdminAdventureEditor.jsx`, `engine/src/components/AdminRecordModal.jsx`, `engine/src/components/AdminDashboard.jsx`, `engine/src/components/tapes/TapeShelfView.jsx`, `functions/src/tapeOrchestrator.js`, `firestore.rules`, `docs/ADVENTURE_AUTHORING_GUIDE.md`):
  - Added **Tape 01 Zine**, **Tape 02 Zine**, and **Digital Tape 01: Dead Signal at Sedna (Solo / Co-op)** to `/machina/adventure` (with format filter pills & direct Tape launch links) and added a prominent **Digital Tapes (`/tapes`)** callout + sidebar entry on `/regulum/adventures/`.
  - Upgraded Admin Adventures CRUD into a unified 3-format visual editor (`Standard GM Module`, `Mini-Adventure Zine`, `Solo / Co-op Digital Tape`) with 3 cloneable starter templates, visual Scene & Act/Node Graph builders, live schema validation checklist, BYOK Gemini AI drafting ($0 server cost), and validated **Export for Repo** contribution packs.
  - Added Hybrid Repo + Firestore `tapes_catalog` runtime loading and `GET /api/tape/catalog` in `tapeOrchestrator.js` (with mandatory BYOK or Poly Solar Uplink cost protection on custom tapes) plus Firestore security rules and `docs/ADVENTURE_AUTHORING_GUIDE.md`.
- **Digital Tapes AI Solo/Co-op CRT Console (`/tapes`, `/tapes/tape-01`) & Stripe Billing (`stripeBilling`, `tapeOrchestrator`)**:
  - Launched the 1988 CRT **Digital Tape Console** for *Tape 01: Dead Signal at Sedna* powered by in-process deterministic `theEngine` (`1:100sd` percentile checks, `1:10sd` 6-zone body-segment limb trauma, Krane/Eebek/Fenbin/Human Alien Edges, and `MathAuditPanel` telemetry) + low-latency Gemini 3 Flash **MOTHER** narration (`thinkingLevel: "MINIMAL"`).
  - Added `/tapes` Cassette Shelf storefront (Tape 01 Play Act I Free + Tape 02 Uplink Preview + 4-letter Drop-In Co-op), homepage & `/play/` funnel CTAs, canonical `/centia/races/` lore links, live spinning `1:100sd` dice & Web Audio `d10` rattle, and downloadable + social-shareable **1988 Dot-Matrix Crew Obituary PNG / OG Card** (`/share/tape/:sessionId`).
  - Integrated **Stripe Checkout, Webhooks & Customer Billing Portal** (`$5.99` Tape 01 one-time, `$11.99/mo` & `$99/yr` Poly Solar Uplink Pass with Automatic Tax & Promo Codes), 1-paid-host Co-op sharing, Engine Staff bypass, server-only `stripeEvents` idempotency, and a live **AI Spend vs. Stripe Gross vs. Net Margin** strip in `/machina/admin`.
  - Generalized the BYOK Gemini API Key modal and page copy (`GeminiKeyModal.jsx`, `GeminiKeyPage.jsx`) to cover Digital Tapes, character portraits, and all `theEngine` AI tools.
- **Universal `mathAudit` Telemetry Across MCP Combat Tools & `/machina/` Dice UI** (`mcp-combat/src/engine/mathAudit.ts`, `mcp-combat/src/engine/index.ts`, `mcp-combat/src/server/tools.ts`, `mcp-combat/tests/server.integration.test.ts`, `engine/src/components/MathAuditPanel.jsx`, `engine/src/components/__tests__/MathAuditPanel.test.jsx`, `engine/src/components/CharacterGenerator.jsx`, `engine/src/components/CharacterLife.jsx`, `engine/src/components/FlightCalculator.jsx`, `engine/src/components/CombatWizard.tsx`, `engine/src/components/DiceRoller.jsx`, `engine/src/services/rollLogService.js`):
  - Added canonical `mathAudit` payloads (`engine: 'theEngine'`, `ruleset: 'Caudex Regulum'`, `rollSource`, `rollsUsed`, `tablesConsulted`, `modifiers`, `formulas`, `effectiveTarget`) to all 6 `machina_*` combat resolution MCP tools (`machina_step1_surprise`, `machina_step2_primary_attack`, `machina_step3_action_ap`, `machina_step4_preview_to_hit`, `machina_step4_and_5_resolve_attack`, and `machina_apply_triage`), matching `shared/genesis-rules/` parity.
  - Created a reusable collapsible `MathAuditPanel` inspector (with raw dice rolls, table citations, modifiers, step-by-step formulas, and one-click `Copy JSON`) and wired it into **Character Generator**, **Character Life**, **Flight Calculator**, **Combat Wizard** (Steps 1, 2, 4, and 5), and **Dice Roller / Floating Dice Tray**.
- **Feature Updates & Caudex Machina Tool Guides Hub (#195)** (`src/regulum/about/updates/index.njk`, `src/_data/featureUpdates.json`, `scripts/sync-feature-updates.mjs`, `package.json`, `src/regulum/about/index.html`, `src/_includes/partials/regulum-sidebar.njk`, `src/_data/binderPages.js`, `src/_includes/partials/footer.njk`, `engine/src/components/SiteFooter.jsx`, `src/assets/css/site-chrome.css`):
  - Launched `/regulum/about/updates/` (*Feature Updates & Tool Guides*) featuring **Coming Soon & In Development** roadmap items, a **What's New (Shipped to Production)** news feed, and **How to Use Caudex Machina** quick-start guides for all 12 `theEngine` tools with direct launch links.
  - Added `npm run updates:sync` (`scripts/sync-feature-updates.mjs`) to keep the 12 tool guides automatically synced with `engine/src/data/machinaTutorial.js` and scaffold new update posts.
  - Linked **What's New & Guides** from the portal & `/machina/` footers, About index, and Regulum sidebar.
- **Firebase Usage, Agent Activity & Estimated Blaze Cost Widget on `/machina/admin`** (`functions/src/adminUsage.js`, `functions/index.js`, `functions/test/functions.test.js`, `engine/src/services/adminService.js`, `engine/src/components/admin/AdminUsageWidget.jsx`, `engine/src/components/admin/__tests__/AdminUsageWidget.test.jsx`, `engine/src/components/AdminDashboard.jsx`):
  - Added the staff-only callable Cloud Function `getAdminUsageMetrics` (5-minute per-window cache, `roles/monitoring.viewer` on `genesisrpg-site@appspot.gserviceaccount.com`) querying Cloud Monitoring for `24h`, `7d`, and `mtd` Agent/MCP (`genesismcpdemo`) requests & billable compute seconds, Cloud Functions invocations, Firestore reads/writes/deletes, and GCS bucket storage bytes, plus estimated Firebase Blaze overage costs and free-tier headroom percentages.
  - Added a compact `AdminUsageWidget` summary card at the top of `/machina/admin` with `24H` / `7D` / `MTD` switching, manual refresh, GCP Billing Console link, and an expandable breakdown drawer (free-tier progress bars, per-function invocations, per-bucket storage, and cost subtotals).
- **Mobile Bottom Navigation Bar for `/machina/`** (`engine/src/components/MachinaMobileNav.jsx`, `engine/src/App.jsx`): Added a sticky `md:hidden` bottom thumb-bar with 5 core tabletop actions (*Create*, *Vault*, *Shop*, *Combat*, *Dice*) and iPhone safe-area inset support (`env(safe-area-inset-bottom)`).
- **Offline Rulebook Caching in Service Worker** (`src/sw.js`, `src/_includes/layouts/base.njk`): Upgraded the Service Worker (`genesis-offline-v2`) to cache visited rulebook pages (`/regulum/`, `/centia/`, `/universum/`, `/css/`, `/js/`) with a network-first offline fallback alongside stale-while-revalidate for `/play/` and `/uplink/`, and registered `/sw.js` across portal pages.
- **Squad Invitation Email Delivery via Mailgun** (`functions/src/teamInviteEmail.js`, `functions/index.js`, `functions/test/functions.test.js`, `engine/src/services/teamService.js`, `engine/src/components/TeamsDirectory.jsx`):
  - Added the authenticated callable Cloud Function `sendTeamInviteEmail` verifying registered (non-anonymous) team-owner or staff clearance plus a matching pending invitation in Firestore before dispatching a branded HTML + plain-text Mailgun invitation email with a direct link to `/machina/teams`.
  - Updated `inviteUserToTeam()` and `TeamsDirectory` to invoke `sendTeamInviteEmail` and accurately report email delivery vs. in-app fallback status.

### Changed
- **Expanded Edition of *Writers' Guide to Genesis*** (`src/universum/writersguidetogenesis/index.html`): Replaced the 1990 7-bullet stub with the full 6-section Expanded Edition covering 2239 canonical setting pillars, expanded campaign fronts (including the Throw border war), TTRPG story types & plot twists, Formula Approach + modern non-linear scenario design recipes, 11-species biological guardrails, `1:100sd` lethality, and `theEngine` (`Caudex Machina`) / MCP integration.
- **Revised Radiation Burns & Bixx Heat Exposure Example (#183)** (`src/regulum/character-life/char-life-tables/index.html`, `src/_data/featureUpdates.json`):
  - Cleaned up OCR typos (`EXSO-SKELETON`, `Out character`, `hinded plain`, `«(71)`, `maxium`, malformed `<p></p>`) and clarified the radiation burn intensity scaling formula, healing time (5 days Earth Standard per severity), and Bixx's step-by-step Tahri heat-exposure calculation (`58.5°C` base → `28.5°C` after cooling → `33.5°C` final → Table `#2.10` `35°C` row).
- **Caudex Universum Story Illustrations (*Welcome to Talemeed*, *Hell of a Way to Die*, & *Between the Rocks!*)** (`src/assets/images/universum/welcome-to-talemeed-outpost.webp`, `src/assets/images/universum/hell-of-a-way-to-die-*.webp`, `src/assets/images/universum/between-the-rocks-*.webp`, `src/universum/welcometotalemeed/index.html`, `src/universum/hellofawaytodie/index.html`, `src/universum/betweentherocks/index.html`, `src/universum/index.html`):
  - Added bespoke Berland Sea outpost artwork to *Welcome to Talemeed* (inline story figure, hero banner, social image, and Universum index thumbnail).
  - Added 4 sequential scene illustrations in chronological narrative order to *Hell of a Way to Die* (5-minute bridge alert, smashed command hardware, 50-second supercritical simulation injection, and post-shutdown viewport).
  - Added 4 sequential scene illustrations in chronological narrative order to *Between the Rocks!* (bridge ore scan, pod bay out-rigger deployment, 130% overdrive dusting with drifting pods, and rival armed cruiser intercept).
- **Admin Utility Button & Footer Cleanup (#193) & Repo Descriptions (#194)** (`src/_includes/partials/header.njk`, `engine/src/components/SiteHeader.jsx`, `src/_includes/partials/footer.njk`, `engine/src/components/SiteFooter.jsx`):
  - Renamed the utility bar button from `ADMIN MENU` to `ADMIN` and removed the `Admin Menu` link from both portal and `/machina/` footers.
  - Updated both GitLab (`theengine-public/interesting-octopus`) and GitHub (`donnay/interesting-octopus`) project descriptions to reflect Genesis RPG + `theEngine` (`Caudex Machina`) + deterministic MCP server positioning.
- **iOS Home Screen Bookmark (PWA) Utility Bar & Admin Dropdown Fixes** (`src/assets/css/site-chrome.css`, `src/_includes/layouts/base.njk`, `engine/index.html`):
  - Added `padding-top: env(safe-area-inset-top, 0px)` to `.site-utility-bar` and set `apple-mobile-web-app-status-bar-style="black"` + `theme-color="#000000"` so iOS Home Screen bookmarks no longer overlap or blur the utility bar behind the status bar / Dynamic Island.
  - Left-aligned `.admin-menu-dropdown` (`left: 0; right: auto; max-width: calc(100vw - 24px)`) on mobile viewports so Admin Menu items are never clipped off the left edge.
- **High-Contrast Dark-Mode Print Output Fix** (`src/assets/css/main.css`, `e2e/universe-personalities.spec.js`):
  - Added a universal `@media print` high-contrast reset at the end of `main.css` so all 70+ `html.theme-dark` text rules and inline light-text styles (such as `th` subheaders) always render as crisp `#111111` / `#000000` ink on white/light-gray paper when printing from dark mode.
- **Uniform Utility Bar Heights & Compact User Initials Badge** (`src/assets/css/site-chrome.css`, `src/_includes/partials/header.njk`, `src/assets/js/main.js`, `engine/src/components/SiteHeader.jsx`):
  - Standardized vertical height across all top utility bar buttons (`ADMIN MENU`, `Search`, `DICE`, theme toggle, and User Login) to `24px` on desktop and `30px` inside a `40px` bar on mobile/coarse pointers (fixing the `44px` Search button height mismatch).
  - Replaced the signed-in user's full name in the utility bar pill with compact 2-letter First+Last initials (e.g. `KC`), while preserving the full name and email in the dropdown header and hover tooltip.
- **Print Header/Footer Cleanup & Upper-Left Genesis Logo (#192)** (`src/assets/css/main.css`, `src/assets/css/site-chrome.css`, `src/_includes/layouts/base.njk`, `e2e/universe-personalities.spec.js`):
  - Removed the conflicting legacy `@media print` block from `main.css` (which loaded after `site-chrome.css` and forced dark header/footer styling and grayscale filters).
  - Hid `.site-utility-bar`, `#masthead`, and `#colophon` completely in print preview and added a clean print-only upper-left yellow-and-black `Genesislogo1.webp` header (`max-height: 84px`).
- **Accreditation by Version on Foreword (#188)** (`src/regulum/about/foreword/index.html`):
  - Added an **Accreditation by Version** (v1–v5) section crediting v1 (Kevin D. Clarke, Noel W. Clarke, Reese Etheridge, Chris Bretz), v2 (adding Mike Helms), v3 (adding Adrian Kleinbergen & Mark Holmes), v4 (web publication at `genesis.theengine.com` / `genesisrpg.com`), and v5 (Kevin D. Clarke with Google, Google Gemini, and Google Antigravity).
- **Print Preview & Print Output Format Polish (#191)** (`src/assets/css/site-chrome.css`, `engine/src/index.css`, `engine/src/components/MachinaTutorial.jsx`, `e2e/universe-personalities.spec.js`):
  - Consolidated `@media print` overrides to hide remaining web-only overlays (`#back-to-top`, mobile bottom nav, tutorial coach cards, search/user/admin menus, catalog search bars), suppress legacy raw URL suffixes (`a[href^="http"]:after`), normalize dark hero banners and section-index cards to black-on-white, and unclip `.responsive-table` tables (`overflow: visible`, `background: none`, `position: static`, `page-break-inside: auto`, `8.25pt` wrapping cells).
- **Demystifying the Caudex Navigation Hints (#190)** (`src/_includes/partials/header.njk`, `engine/src/components/SiteHeader.jsx`, `src/assets/css/site-chrome.css`):
  - Added plain-English parenthetical labels — **Caudex Regulum `(Rules)`**, **Caudex Centia `(World)`**, **Caudex Universum `(Stories)`**, and **Caudex Machina `(Tools)`** — visible inside the mobile hamburger drawer (`<= 800px`) and as hover tooltips on desktop.
- **Terminology Update: Teams → Squads (#187)** (`src/_includes/partials/header.njk`, `engine/src/components/SiteHeader.jsx`, `engine/src/components/TeamsDirectory.jsx`, `engine/src/components/AdventureSetup.jsx`, `engine/src/components/CharacterLife.jsx`, `engine/src/components/life/CharacterLifeRosterPanel.jsx`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/components/AdminDashboard.jsx`, `engine/src/components/AdminRecordModal.jsx`):
  - Updated all user-facing UI labels from *Team / Teams* to *Squad / Squads* while preserving `/machina/teams` routes and Firestore `teams` collections for backwards compatibility.
- **Mobile UX Polish Across Portal & `/machina/`** (`src/assets/css/site-chrome.css`, `src/_includes/layouts/base.njk`, `engine/index.html`, `src/assets/qr/play/index.html`, `src/assets/qr/uplink/index.html`, `engine/src/components/MachinaContextBar.jsx`, `engine/src/components/MachinaTutorial.jsx`):
  - Set `font-size: 16px` on form inputs (`input`, `select`, `textarea`) on viewports `<= 768px` to prevent iOS Safari auto-zoom on focus.
  - Made the first column of `.responsive-table` sticky on mobile (`position: sticky; left: 0;`) across light and dark themes so species, weapon, and skill labels remain visible during horizontal scroll.
  - Enforced `44×44px` minimum touch targets on coarse-pointer devices (`@media (pointer: coarse)`) for `.machina-rulebook-link`, `.utility-search-btn`, `.canon-print-btn`, `.canon-pdf-link`, and `.docs-submenu-toggle`.
  - Added `viewport-fit=cover` across portal, `/machina/`, `/play/`, and `/uplink/` and offset `MachinaTutorial` floating coach cards (`bottom-[5.25rem] md:bottom-4` + `env(safe-area-inset-bottom)`) to prevent bottom-bar and home-indicator collisions.
  - Compacted the `MachinaContextBar` Rulebook pill to `Rulebook →` on `< 640px` (`sm:hidden`) so `/machina/` tools start above the fold on mobile.

### Fixed
- **Google Search Console Indexing & SEO Cleanup (#199)** (`firebase.json`, `engine/index.html`, `engine/scripts/prerender-routes.js`, `src/_includes/layouts/base.njk`, `src/sitemap.xml.njk`, `scripts/verify-links.js`, `src/`, `engine/src/`):
  - Added single-hop `301` redirects for all 3 GSC `404` legacy paths (`/adventures`, `/characters/characters`, `/technology/equipment-tables`), collapsed the 2-hop `/docs/star-systems/firstshpere` redirect chain to 1 hop, fixed 4 legacy `/index.html` redirect targets, and added `X-Robots-Tag: noindex, nofollow` on `/mcp` and `/mcp/**`.
  - Added self-referencing `<link rel="canonical">` tags across `theEngine` SPA routes (`engine/index.html` + `prerender-routes.js`), canonicalized alias routes (`outfitter` → `shop`, `navigation` → `flight`), and injected `<meta name="robots" content="noindex, nofollow">` on private routes (`/machina/admin`, `/machina/vault`, `/machina/ai-key`) as well as non-production hosts (`dev.genesisrpg.com`, Firebase preview domains).
  - Removed legacy `src/_downloads.html`, rewrote 735+ internal `.../index.html` links across 75 files to clean trailing-slash URLs, added `/tapes` and `/tapes/tape-01` to `sitemap.xml`, and added a permanent `/index.html` link regression check in `scripts/verify-links.js`.

## [1.47.0] - 2026-12-07

### Added
- **Just-in-Time Caudex Machina Tutorial & Guided Tour** (`engine/src/data/machinaTutorial.js`, `engine/src/components/MachinaTutorial.jsx`, `engine/src/components/MachinaContextBar.jsx`, `engine/src/components/SiteFooter.jsx`, `engine/src/App.jsx`, `engine/src/components/__tests__/MachinaTutorial.test.jsx`):
  - Added a first-visit Welcome Modal on `/machina/` (suppressed on `?popup=1` dice tray pop-outs, `/share/`, `/character/`, and `/admin`) offering **Just-in-Time Tips as I Explore**, a **2-Minute Guided Tour**, or **Skip for now**.
  - Added non-blocking floating bottom-right coach cards covering all 12 `/machina/` tools (*Character Generator*, *Manual Creator*, *Vault*, *Outfitter & Shop*, *Squads*, *Personalities*, *Adventure Setup*, *Character Life*, *Combat Wizard*, *Flight Calculator*, *Dice Tray*, and *AI Key & MCP Agent API*) with `localStorage` persistence.
  - Added a **`? Tour`** button in `MachinaContextBar` and **`Machina Tutorial & Tour`** link in `SiteFooter` to open the Tutorial Hub anytime, track explored tools, restart the Guided Tour, or reset all tips.
  - Instrumented all tutorial screens and actions with zero-PII GA4 telemetry (`tutorial_begin`, `tutorial_complete`, `machina_tutorial_welcome_view`, `machina_tutorial_step`, `machina_tutorial_hub_open`, `machina_tutorial_jit_toggle`, and `machina_tutorial_reset`).
- **Non-Canon QR Mini-Adventure Aids (`/play/` & `/uplink/`) and Cassette Zine Mini-Adventures** (`src/assets/qr/play/index.html`, `src/assets/qr/uplink/index.html`, `src/regulum/adventures/sednarendezvous/tape-01-dead-signal/index.md`, `src/regulum/adventures/andromedianrose/tape-02-andromedian-rose/index.md`, `src/assets/downloads/GENESIS-Tape-*.pdf`, `.eleventy.js`, `src/regulum/adventures/index.html`, `src/regulum/adventures/sednarendezvous/index.html`, `src/regulum/adventures/andromedianrose/index.html`, `src/_includes/partials/regulum-sidebar.njk`, `src/_data/binderPages.js`, `src/sitemap.xml.njk`):
  - Hosted two standalone, mobile-first non-canon QR-code tabletop aids via Eleventy passthrough at `https://genesisrpg.com/play/` (*MOTHER OS v3.88 Tabletop QR Terminal & Dice Deck*) and `https://genesisrpg.com/uplink/` (*UPLINK: Welcome to Caudex Machina*).
  - Added two non-canon cassette-zine mini-adventure pages under `Caudex Regulum → Adventures` (`hideCanonPrintBar: true`, excluded from the Original Canon Rulebook PDF): **GENESIS Tape 01 — Dead Signal at Sedna Zine & Crew Kit** (nested under *Sedna Rendezvous*, with printable Zine PDF & Retail Cassette J-Card PDF) and **GENESIS Tape 02 — The Andromedian Rose Zine & Crew Kit** (nested under *The Andromedian Rose*, with printable Zine PDF).
  - Extended `getBreadcrumbs()` in `src/_data/binderPages.js` to support 4-level nested pages (`Home › Caudex Regulum › Adventures › <Adventure> › <Tape Zine>`).
- **Privacy Policy & Terms of Service under About (#186)** (`src/regulum/about/privacy/index.md`, `src/regulum/about/terms/index.md`, `src/regulum/about/index.html`, `src/_includes/partials/regulum-sidebar.njk`, `src/_data/binderPages.js`, `src/_includes/partials/footer.njk`, `engine/src/components/SiteFooter.jsx`, `firebase.json`): Moved Privacy Policy and Terms of Service into `Caudex Regulum → About` (`layouts/regulum.njk` with breadcrumbs & sidebar) while keeping `https://genesisrpg.com/privacy` and `https://genesisrpg.com/terms` served as HTTP 200 via Firebase Hosting rewrites for OAuth branding.
- **Donate Page under About** (`src/regulum/about/donate/index.html`, `src/regulum/about/index.html`, `src/_includes/partials/regulum-sidebar.njk`, `src/_data/binderPages.js`): Added a discrete `Donate` page under `Caudex Regulum → About` with a PayPal link to `kevin@theengine.com`.

### Changed
- **Performance, Security & Slow-Connection UX Pass** (`.eleventy.js`, `firebase.json`, `src/sw.js`, `src/assets/qr/play/index.html`, `src/assets/qr/uplink/index.html`, `src/assets/css/site-chrome.css`, `src/assets/images/*.webp`, `src/_includes/`, `engine/src/components/SiteFooter.jsx`):
  - Replaced `cdn.tailwindcss.com` runtime (~400+ KB JS) on `/play/` and `/uplink/` with pre-compiled minimal inline CSS (~11 KB each), made Google Fonts non-blocking, removed `user-scalable=no` from `/play/` for pinch-to-zoom accessibility, and added an offline-capable Service Worker (`src/sw.js`) for both QR tabletop aids.
  - Re-encoded 26 oversized WebP illustrations (>220 KB) at `q=80` / max 1400px, saving **3.94 MB** (`9.03 MB → 5.09 MB`).
  - Added automatic `loading="lazy"` + `decoding="async"` HTML transform and `esbuild` CSS/JS minification in `.eleventy.js` for all Eleventy portal assets.
  - Added `Strict-Transport-Security`, `Permissions-Policy`, and `Content-Security-Policy-Report-Only` headers in `firebase.json`.
  - Labeled Original Rulebook PDF download links with `(18 MB)` and added horizontal scroll-edge shadow cues on `.responsive-table` for mobile screens.
- **1988 Two-Column Print Layout for Original Canon Rulebook PDF** (`scripts/build-rulebook-pdf.mjs`, `src/assets/downloads/Genesis-RPG-Original-Rulebook.pdf`, `package.json`):
  - Rebuilt the Original Canon Rulebook PDF generator (`278 pages`, `58 canon chapters`) to match the classic 1988 print page layout: full-width 10%-overhang Genesis v3 SVG running header, stepped solid-black left-edge thumb-index tabs (`1 About` through `10 Stories`) stamped per Part via `pdf-lib`, 2-column justified serif prose with first-line paragraph indents and thin top-ruled sans-serif subheadings, smart table pagination (single-page tables kept intact with their headings/subtitles; multi-page tables repeating `<thead>`; compact worked-example tables kept in-column), and authentic bottom-left `Part-Page` numbering.
  - Placed each race's Hero portrait full-height in the right-hand column of Page 1, scaled all secondary race illustrations smaller than the Hero, rendered the front & back Character Sheets as clean headerless full-page Letter sheets, expanded *Thermozine (-)* (`Wehavethebiotechnology.webp`) and *Combat Example* (`Noel.webp`) to full page width, stripped `"Here are the sections of this book:"` and `"Dramatis Personae"` web artifacts, excluded the 2021 web-only Race Showcase pages, removed the non-canon `PLAZMA.webp` image from *Fusion Rifle*, and fixed `regulum/about/forward/index.html` → `foreword/index.html`.
- **Require Registered Account (Non-Anonymous) for Saving Characters, Creating Squads & Configuring Gemini API Keys** (`engine/src/context/AuthContext.jsx`, `engine/src/components/AuthModal.jsx`, `engine/src/components/CharacterGenerator.jsx`, `engine/src/components/ManualCharacterCreator.jsx`, `engine/src/components/TeamsDirectory.jsx`, `engine/src/components/GeminiKeyPage.jsx`, `engine/src/components/GeminiKeyModal.jsx`, `engine/src/App.jsx`, `engine/src/services/teamService.js`, `firestore.rules`, `storage.rules`):
  - Removed the anonymous **Continue as Guest** sign-in option from `AuthModal` and added `isRegisteredUser(user)` gating across character saves, squad creation, and Gemini API key configuration (page & modal).
  - Hardened `firestore.rules` (`isNonAnonymousAuth()`) and `storage.rules` (`sign_in_provider != 'anonymous'`) so anonymous Firebase sessions are also rejected server-side for character/team writes and portrait uploads.
- **Updated Favicon Bundle & Web App Manifest** (`src/assets/images/favicon/`, `engine/public/favicon.ico`, `.eleventy.js`, `src/_includes/layouts/base.njk`, `engine/index.html`): Installed the new Genesis RPG favicon set (`favicon.ico` also served at site root, `16x16`, `32x32`, `48x48`, `120x120`, `apple-touch-icon.png`, `android-chrome-192x192.png`, `android-chrome-512x512.png`, and updated `site.webmanifest` with `#0b132b` theme color).
- **Same-Origin Firebase Auth Domain (`genesisrpg.com`)** (`engine/src/firebase.js`): Switched Firebase `authDomain` from `genesisrpg-site.firebaseapp.com` to `genesisrpg.com` so Google Sign-In displays `genesisrpg.com` and runs same-origin via `https://genesisrpg.com/__/auth/handler` on mobile Safari.

### Fixed
- **Tape 01 Breacher Species Correction** (`src/regulum/adventures/sednarendezvous/tape-01-dead-signal/index.md`, `src/assets/qr/play/index.html`): Corrected the Tape 01 Security Officer / Breacher species from *Low Kaa* to *Krane* on both the zine web page and the `/play/` MOTHER OS QR Dice Deck preset.

## [1.46.0] - 2026-12-05

### Added
- **Canonical Universe Personalities: Nixole & K'tchk (The Sleeping Aracnian)** (`functions/canonicalPersonalities.json`, `engine/src/data/universePersonalities.test.js`):
  - Added **Nixole** (`id: "nixole"`, Low Kaa CCOP Investigator/Officer, `PR 49`, Carakuss Dawn guard & Grim Reaper survivor) and **K'tchk** (`id: "ktchk"`, aliased as *Sleeping Aracnian*, Blue Aracnian Explorer/Scout with `345 AG` / `170 PR`) to the shared canonical personalities catalog (`17` canonical entries total).
- **Illustrated Scenes for *An Interstellar Christmas*** (`src/universum/aninterstellarchristmas/index.html`, `src/assets/images/universum/interstellar-christmas-*.webp`):
  - Converted 5 new widescreen story illustrations to WebP (31–52 KB each) and integrated them chronologically across the Dec 23–24, 2139 voyage timeline (New Avalon Starport check-in, orbital shuttle docking with *H.M.S. Ptolemy*, holiday cabin welcome aboard, *Charlemagne* Delta-Warp engagement, and arrival at Earth & Quito Skyhook Station).
- **Caudex Centia — Interstellar Communications & Sublight Maneuver Propulsion** (`src/centia/technology/communications/index.html`, `src/centia/technology/starships/index.html`, `src/assets/search-index.json`, `src/llms-full.txt`):
  - Added **Interstellar Communications: Direct-Link Wormhole Architecture** (counterpoise single-hole warp transceivers, 30 ly range, relay routing, 1st/2nd/3rd-class queue latency, TL 12 encryption, warp blackouts, and colonial autonomy) to `/centia/technology/communications/`.
  - Added **Sublight & Maneuver Propulsion** (Chemical TL 8–9 Hydrogen & Synthechem, Ion TL 10, Nuclear Fission & Fusion TL 10 with mass-fraction velocity table, Tanaian Reactionless TL 13 with cryogenic thermal-heating multiplier table and radiation thresholds, plus the Comparative Propulsion, Logistics, and Tactical Signature Matrix) to `/centia/technology/starships/` and removed the `Work In Progress` heading.

### Fixed
- **Broken Root Redirect on `https://engine.genesisrpg.com/` (#185)** (`firebase.json`): Static `index.html` files in `engine/dist` shadowed Firebase Hosting's 301 redirect rules on `genesisrpg-engine`, causing `https://engine.genesisrpg.com/` (and trailing-slash routes) to serve a broken HTML shell referencing `/machina/assets/*`. Added `index.html` and `**/index.html` to `genesisrpg-engine.ignore` plus explicit `/` and `/index.html` 301 redirects to `https://genesisrpg.com/machina/`.
- **Cloud Functions crashing on `firebase-admin` v14** (`functions/index.js`): v14 removed the namespaced `admin.firestore()` / `admin.auth()` API, so `publicDirectoryFeed`, the character/team share meta & image functions, and the admin cleanup functions threw `TypeError: admin.firestore is not a function` (HTTP 500). Added a modular-SDK facade (`getFirestore`, `getAuth`, `FieldValue`, `Timestamp`) injected into all handlers.

### Changed
- **Caudex Centia — Sol System Canonical Data Record** (`src/centia/star-systems/sol/index.html`, `src/assets/search-index.json`, `src/llms-full.txt`):
  - Replaced the bare `Empty Map` placeholder with the full Sol System Astrography (`C27-2`, `G2 V / S9 VII`), Sol System Population Centers table (`7,047.201M`), Earth (`Sol III`) Planetary Data Record, Notable Sol System Worlds & Assets, and the downloadable Blank Planetary Projection Map template (WebP preview + printable PDF, transparent PNG, and white-background JPG downloads).
  - Added the `Caudex Machina • Sol System Transit & Route Planner` callout banner linking to `/machina/flight` and `/centia/star-systems/`, plus all 5 `Jump to Section` anchors (`#sol_system`, `#sol_population_centers`, `#earth_planetary_record`, `#notable_sol_worlds`, `#sol_maps`).
- **Unified Navigation, Wayfinding, Breadcrumbs & Canonical Spelling Pass** (`src/_includes/partials/breadcrumbs.njk`, `src/_includes/partials/universum-sidebar.njk`, `src/_includes/layouts/universum-story.njk`, `src/_includes/partials/header.njk`, `src/_includes/partials/footer.njk`, `src/_data/binderPages.js`, `src/assets/css/site-chrome.css`, `src/assets/js/main.js`, `src/assets/js/search.js`, `engine/src/components/MachinaContextBar.jsx`, `engine/src/components/SiteHeader.jsx`, `engine/src/components/SiteFooter.jsx`, `engine/src/App.jsx`, `firebase.json`):
  - Added a persistent **`Search (/ or ⌘K)`** trigger button to the top utility bar across all Eleventy pages and `theEngine` SPA, plus footer parity (`Print-Ready Rulebook (PDF)` and `Squads`/`Personalities` labels).
  - Added visible `<nav aria-label="Breadcrumb">` trails on all 2- and 3-level Regulum, Centia, and Universum pages, plus a `MachinaContextBar` in `/machina/` with matching breadcrumbs and contextual **`Rulebook Reference`** links back to `Caudex Regulum` and `Caudex Centia`.
  - Added `Navigate Universum` sidebar navigation to all 7 story pages (`layouts/universum-story.njk`) and a collapsible top `Jump to Section` TOC dropdown on tablet/mobile (`<= 1099px`).
  - Cleaned up canonical spellings (`theEngine`, `Eebek`, `Vjesperé`, `Low Kaa`, `Starships`, `Welcome to Talemeed`, `Hell of a Way to Die`), moved legacy slugs to `/regulum/about/foreword/`, `/centia/star-systems/first-sphere/`, and `/universum/vaughn-marie-pendleton/` with 301 redirects in `firebase.json`, and regenerated `sitemap.xml`, `search-index.json`, and `llms-full.txt`.
- **WebP Portrait Compression Pipeline & Existing Asset Migration** (`engine/src/utils/imageOptimizer.js`, `engine/src/services/portraitStorageService.js`, `engine/src/services/portraitStorageService.test.js`, `scripts/compress-cloud-portraits.mjs`, `src/assets/images/`, `shared/genesis-rules/adventures.ts`):
  - All AI-generated portraits (`data:image/*`) and uploaded PNG/JPEG/oversized portrait files are now resized (max 1024 px) and compressed to WebP (with automatic JPEG fallback) before uploading to Firebase Cloud Storage; already-compact WebP files (≤ 350 KB) pass through directly.
  - Added `scripts/compress-cloud-portraits.mjs` and migrated 37 existing Cloud Storage PNGs and inline base64 portraits across 49 Firestore documents (`public_characters`, `users/*/characters`, `teams`) to immutable WebP objects (38.89 MB → 5.84 MB, -85.0%).
  - Converted the 3 remaining referenced static site JPEGs (`Chk_O_O_Ka`, `noel-kevin-57-birthday`, `spacer-cabin-sketch`) to WebP.
- **International Edge Caching & Latency Tuning** (`firebase.json`, `functions/src/shareMeta.js`, `functions/src/shared.js`, `engine/index.html`):
  - Versioned (`?v=` hashed) site JS/CSS now served `public, max-age=31536000, immutable`; `images/**` raised to `max-age=604800, stale-while-revalidate=2592000`.
  - Character/team share meta pages now CDN-cached for 1 hour (`s-maxage=3600, stale-while-revalidate=86400`); share-image 302 redirects to Cloud Storage are now cacheable (`s-maxage=86400`).
  - Added `preconnect` to `https://firestore.googleapis.com` in theEngine shell.

## [1.45.0] - 2026-12-04

### Added
- **`Regulum+` Non-Canonical Expansion: Table #2.10+ & #2.11+ Cold & Cryogenic Exposure** (`shared/genesis-rules/tables/lifeTables.ts`, `shared/genesis-rules/characterLife.ts`, `mcp-combat/src/server/lifeTools.ts`, `mcp-combat/src/server/resources.ts`, `engine/src/components/CharacterLife.jsx`, `src/assets/css/site-chrome.css`, `src/regulum/character-life/char-life-tables/index.html`, `scripts/build-rulebook-pdf.mjs`, `mcp-combat/tests/phase1.characterLife.test.ts`, `engine/src/components/__tests__/CharacterLife.test.jsx`):
  - Established the **`Regulum+`** (`data-canon="regulum-plus"`, `.regulum-plus-block`) visual differentiation standard for optional v5 rules outside the original print *Caudex Regulum*, with a dashed cyan rail, `REGULUM+ · NON-CANONICAL EXPANSION` badge, print-ready addendum styling, and automatic exclusion from `Genesis-RPG-Original-Rulebook.pdf`.
  - Added **Table #2.10+ (Cold & Cryogenic Exposure)** (`0°C` down to `–100°C` perceived temperature, scaling **AG / AIM**, **MOVE**, **PER**, **BRAWL**, and hourly **Frostbite Risk**) and **Table #2.11+ (Daily Cold Exposure)** inline directly beneath Bixx's Heat example in *Caudex Regulum* Chapter 2.
  - Wired deterministic parity across `shared/genesis-rules`, `theEngine` (`/machina/life` with `REGULUM+` badge and Cold Attire / Windbreak / Wet / Motionless controls), and the Caudex Machina MCP server (`character_life_skill_check`, `character_life_encumbrance_and_travel`, and `genesis://tables/character-life` `REGULUM_PLUS_EXPANSIONS`).
- **Firebase Cloud Storage Portrait Hosting (`storage.rules`, `portraitStorageService`)** (`storage.rules`, `firebase.json`, `.gitlab-ci.yml`, `engine/src/firebase.js`, `engine/src/services/portraitStorageService.js`, `engine/src/services/portraitStorageService.test.js`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/components/CharacterGenerator.jsx`, `engine/src/components/ManualCharacterCreator.jsx`, `engine/src/components/TeamsDirectory.jsx`):
  - Migrated custom and AI-generated portrait uploads to Firebase Cloud Storage (`portraits/canonical/*`, `portraits/users/*`, `portraits/teams/*`) and stored only short HTTPS download URLs in Firestore `imageUrl`, eliminating the 500 KB / 1 MiB document size ceiling (with graceful fallback to inline compression if unauthenticated or offline).
  - Added `storage.rules` (up to 10 MB `image/*` validation, staff gating on canonical portraits, owner gating on user portraits) and wired `storage` into `firebase.json` and `.gitlab-ci.yml` production deploys.

### Fixed
- **Canonical Personality Portrait & Sheet Cloud Persistence (`vaughn-marie-pendleton`, etc.)** (`engine/src/services/characterService.js`, `engine/src/services/characterService.test.js`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/utils/imageOptimizer.js`):
  - Removed static-only canonical metadata keys (`isCanonical`, `canonicalBatch`, `canonicalGroup`, `aliases`, `legacyIds`, `storyAppearances`) from `ALLOWED_CHARACTER_FIRESTORE_KEYS` so sanitized character payloads match `firestore.rules` (`baseCharacterFields()`), while `mergeSingleCanonicalPersonality()` continues re-attaching them on read.
  - Updated `upsertCharacterPatch()` and `syncUpdateToPublicMirror()` across `updateCharacterImage`, `updateCharacterNotes`, `updateCharacterNarrative`, `updateCharacterAiConfig`, `updateCharacterSkills`, and `updateCharacterDamage` to seed missing vault and `public_characters` documents for canonical/public characters with full required fields (`name`, `sex`, `raceKey`, `attributes`, `authorId`) instead of sending invalid partial merge payloads or silently skipping missing `public_characters` docs.
  - Hardened `optimizeImageForStorage()` with a multi-step resize/quality loop so uploaded JPEG portraits stay strictly under Firestore's 500,000-character field limit when inline fallback is used.

## [1.44.0] - 2026-12-04

### Added
- **GA4 Save-Wall Drop-Off, Print/PDF Engagement & Staff Session Filtering** (`engine/src/utils/analytics.js`, `engine/src/utils/__tests__/analytics.test.js`, `engine/src/context/AuthContext.jsx`, `engine/src/components/CharacterGenerator.jsx`, `engine/src/components/CharacterGenerator.test.jsx`, `engine/src/components/ManualCharacterCreator.jsx`, `engine/src/components/ManualCharacterCreator.test.jsx`, `src/assets/js/main.js`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Added `character_save_auth_prompt` (`engine_module`, `species`, `occupation`, `control_mode`) when an unauthenticated visitor clicks Save to Cloud in `CharacterGenerator` or `ManualCharacterCreator` so conversion funnels can measure login-wall drop-off against `character_save`.
  - Added portal capture-phase `binder_page_print` tracking on `.canon-print-btn` clicks and `canon_pdf_download` tracking on `.pdf` rulebook/character-sheet download links.
  - Added zero-PII `is_staff` (`'true'` / `'false'`) GA4 user property syncing verified staff sessions across both `theEngine` and the Eleventy portal so admin traffic can be excluded from reports across devices and changing IPs.
- **Microsoft Clarity Heatmaps & Session Replays (`zo23rnn2be`)** (`src/_includes/layouts/base.njk`, `engine/index.html`, `engine/src/utils/analytics.js`, `engine/src/utils/__tests__/analytics.test.js`, `src/assets/js/main.js`, `engine/src/components/GeminiKeyPage.jsx`, `engine/src/components/GeminiKeyModal.jsx`, `engine/src/components/AuthModal.jsx`, `engine/src/components/AdminDashboard.jsx`, `src/_includes/partials/header.njk`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Installed Microsoft Clarity (`zo23rnn2be`) across both the Eleventy portal and `theEngine` SPA inside the production-only `isExcluded` host/WebDriver guard.
  - Mirrored zero-PII session tags (`is_staff`, `auth_state`, `preferred_theme`, `has_gemini_key`, `has_saved_character`, `engine_module`, `surface`) to Clarity and masked API key fields, auth identity headers, and `AdminDashboard` with `data-clarity-mask="true"`.

## [1.43.0] - 2026-12-04

### Added
- **GA4 User-Scoped Properties & Binder Page-Turn Telemetry** (`engine/src/utils/analytics.js`, `engine/src/utils/__tests__/analytics.test.js`, `engine/src/context/AuthContext.jsx`, `engine/src/components/CharacterGenerator.jsx`, `engine/src/components/ManualCharacterCreator.jsx`, `engine/src/components/GeminiKeyPage.jsx`, `engine/src/components/GeminiKeyModal.jsx`, `engine/src/App.jsx`, `src/assets/js/main.js`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Added zero-PII user-scoped `gtag('set', 'user_properties', ...)` syncing (`auth_state`, `has_saved_character`, `preferred_theme`, `has_gemini_key`) across both `theEngine` and the static Eleventy portal so reports can segment guests, anonymous players, registered users, character creators, and BYOK Gemini adopters.
  - Added `binder_page_turn` (`direction: "prev"|"next"`, `book`, `link_url`, `source_page`) telemetry for sequential 3-ring binder page clicks across *Caudex Regulum*, *Caudex Centia*, and *Caudex Universum*.

## [1.42.1] - 2026-12-04

### Fixed
- **Mobile Viewport Wrapping & Off-Screen Overflow Prevention Across Portal and `theEngine`** (`src/assets/css/site-chrome.css`, `engine/src/index.css`, `engine/src/components/McpConnectionPage.jsx`, `engine/src/components/CombatWizard.tsx`, `engine/src/components/UniverseDirectory.jsx`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/components/chargen/CharacterPortraitPanel.jsx`, `engine/src/components/ManualCharacterCreator.jsx`, `engine/src/components/AdventureSetup.jsx`, `engine/src/components/GenesisShop.jsx`, `e2e/mobile-navigation.spec.js`):
  - Added `overflow-wrap: anywhere` to inline `:not(pre) > code` tokens, wrapped `.post-header-row` (so long titles like *Communications* no longer push `.canon-print-bar` off-screen on 320px viewports), wrapped `.mcp-snippet-bar figcaption` and `.mcp-endpoint-pill code`, and enabled break-word wrapping in `.post-content`.
  - Replaced cramped mobile `grid-cols-5` / `truncate` / `whitespace-nowrap` layouts in `CombatWizard.tsx` (responsive `grid-cols-2 sm:grid-cols-3 md:grid-cols-5` combat stepper), `UniverseDirectory.jsx`, `CharacterSheetView.jsx`, `CharacterPortraitPanel.jsx`, `ManualCharacterCreator.jsx`, `AdventureSetup.jsx`, `GenesisShop.jsx`, and `McpConnectionPage.jsx` so every heading, badge, URL, and action wraps cleanly on narrow mobile viewports.

## [1.42.0] - 2026-12-04

### Added
- **3-Ring Binder Sequential Previous / Next Page Navigation Across All 67 Caudex Pages** (`src/_data/binderPages.js`, `src/_includes/partials/binder-pager.njk`, `.eleventy.js`, `src/_includes/layouts/base.njk`, `src/_includes/layouts/regulum.njk`, `src/_includes/layouts/centia.njk`, `src/_includes/layouts/universum.njk`, `src/assets/css/site-chrome.css`, `e2e/mobile-navigation.spec.js`):
  - Added a bottom-of-page **Previous Page** / **Next Page** binder pager (`<nav class="binder-pager" aria-label="Binder pages">`) with page counters (`Page X of 67`), book labels, cross-book transition callouts, and semantic `<link rel="prev">` / `<link rel="next">` metadata across every chapter in *Caudex Regulum* (pages 1–25), *Caudex Centia* (pages 26–59), and *Caudex Universum* (pages 60–67).
  - Styled `.binder-pager` with accessible light/dark contrast, responsive mobile stacking, `:focus-visible` outlines, forced-colors support, and `@media print` suppression so printouts remain uncluttered.

## [1.41.6] - 2026-12-04

### Security
- **Verified Email Requirement for Client-Side Admin & Staff Checks** (`engine/src/context/AuthContext.jsx`, `src/assets/js/main.js`, `engine/src/components/TeamsDirectory.jsx`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/services/teamService.js`, `engine/src/components/AdminDashboard.test.jsx`, `e2e/mobile-navigation.spec.js`):
  - Enforced `emailVerified === true` in `isAdminUser()` and synced `emailVerified` into `genesis_auth_user` localStorage state so unverified accounts matching `@theengine.com` or `kevindclarke@gmail.com` cannot view the Admin Menu dropdown, Admin Dashboard shell, or client-side staff edit controls—aligning client-side UI gates with Firestore Rules (`isEngineStaff()`) and Cloud Functions (`assertStaffAuth()`).

## [1.41.5] - 2026-12-03

### Changed
- **Mobile View on `/regulum/about/mcp/`** (`src/regulum/about/mcp/index.html`, `src/assets/css/site-chrome.css`, `e2e/universe-personalities.spec.js`):
  - Hid the `.mcp-live-sandbox` interactive turn runner on viewports `<= 800px` (`max-width: 800px`) and replaced its mobile prompt with a referral to open the page in a desktop browser or launch Carakuss Dawn visually (`/machina/combat?preset=carakuss`).

### Fixed
- **Desktop `/mcp` Live Demo Stuck on Step 1 Surprise & Initiative** (`src/assets/js/mcp-demo.js`, `src/regulum/about/mcp/index.html`, `e2e/universe-personalities.spec.js`):
  - Replaced the static `#mcp-live-surprise-btn` handler with a state-driven `computeNextStep()` progression so clicking advances sequentially from Step 1–2 (`carakuss_resolve_surprise_and_initiative`) into Step 3–5 combat actions (`carakuss_execute_action` for firing, reloading, Grim Reaper triage) and subsequent rounds.
  - Updated live output rendering to display `step1Surprise`, `step2PrimaryAttack`, `sensoryNarrationCue`, `sensoryCues.readAloud`, `actionSummary`, `shots`, and `turnTransition` cleanly in the summary and `mathAudit` JSON viewer.

## [1.41.4] - 2026-12-03

### Fixed
- **Safari Stale CSS `@import` Cache & Unsized Callout SVG Rendering** (`.eleventy.js`, `src/_includes/layouts/base.njk`, `src/assets/css/main.css`, `src/regulum/about/mcp/index.html`, `src/**/*.html`, `e2e/mobile-navigation.spec.js`):
  - Eliminated the unversioned `@import "./site-chrome.css";` waterfall from `src/assets/css/main.css` so Safari no longer pairs fresh HTML (`max-age=0`) with a stale cached `site-chrome.css` (`max-age=3600, stale-while-revalidate=86400`), which caused `.machina-callout` and `.canon-print-bar` styling to disappear on returning visits.
  - Added a deterministic SHA-256 `assetUrl` Nunjucks filter in `.eleventy.js` appending `?v=<hash>` to `/css/site-chrome.css`, `/css/main.css` (linked directly in cascade order), and portal JS bundles (`/js/plugins.js`, `/js/main.js`, `/js/search.js`, `/js/dice-tray.js`, `/js/mcp-demo.js`).
  - Added explicit `width="18" height="18"` intrinsic HTML dimensions to all 34 `.machina-callout-icon` inline `<svg>` elements across 33 portal HTML pages and added a Playwright regression test verifying ordered versioned stylesheets and styled callout/print-bar rendering.

## [1.41.3] - 2026-12-03

### Fixed
- **GA4 Automated MCP Probe Filtering** (`functions/ga4MeasurementProtocol.js`, `functions/test/functions.test.js`, `mcp-combat/tests/ga4MeasurementProtocol.test.ts`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Filtered synthetic MCP directory verification probes (`__mcp_index_*`, `__verifymcp_*`), known indexers/scrapers, and unrecognized handshake-only polling (`GET /mcp`, `initialize`, `*/list` from `other`/`unknown`/`social_crawler`) out of GA4 Measurement Protocol telemetry while keeping genuine `tools/call` and `resources/read` events tracked.
- **Core Web Vitals — CLS, LCP & INP** (`engine/src/App.jsx`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/utils/analytics.js`, `src/assets/js/search.js`, `src/assets/js/main.js`, `src/assets/css/site-chrome.css`):
  - Eliminated `/machina/character/:id` CLS and LCP blocking by reserving `min-h-[80vh]`/`min-h-[85vh]` fallback space, hydrating canonical Universe personalities immediately without waiting on Firebase Auth, and setting explicit dimensions and `loading="lazy"`/`decoding="async"` on non-hero sheet images.
  - Lazy-loaded `/search-index.json` on search interaction with `120ms` debounce and `scheduler.yield()` task yielding, removed synchronous `offsetWidth` forced reflow in copy buttons, deferred sidebar `sessionStorage` serialization, and added CSS `contain: layout style` on `/regulum/about/mcp/` sandbox/workbench blocks.
  - Aligned both portal and engine Web Vitals observers to standard session-window max CLS (1s gap / 5s cap) and interaction-only INP (`interactionId` > 0).

## [1.41.2] - 2026-12-02

### Added
- **Glama Connector Domain Verification Route** (`mcp-combat/src/demo/httpHandler.ts`, `mcp-combat/tests/carakussDemo.mcp.test.ts`, `functions/ga4MeasurementProtocol.js`):
  - Added a public, non-redirecting `GET /mcp/.well-known/glama.json` handler returning Glama's connector claim JSON (`https://glama.ai/mcp/schemas/connector.json`) before rate limiting and Streamable HTTP dispatch, and excluded it from GA4 `mcp_discovery` telemetry.

### Changed
- **Stacked `/mcp` Client Setup & Starter Prompt Layout** (`src/assets/css/site-chrome.css`):
  - Stacked the Step 1 client configuration tabs and Step 2 Starter Prompt card vertically one after the other across all viewport widths on `/regulum/about/mcp/`.

## [1.41.1] - 2026-12-02

### Added
- **Official MCP Registry Manifest & Domain Verification** (`server.json`, `src/.well-known/mcp-registry-auth`, `.eleventy.js`, `firebase.json`):
  - Added `server.json` (`com.genesisrpg/the-engine`) for publication to the official Model Context Protocol Registry pointing to the public Streamable HTTP endpoint (`https://genesisrpg.com/mcp`) and GitLab source repository (`mcp-combat/`).
  - Configured Eleventy passthrough copy and Firebase Hosting explicit dotfile rules (`Content-Type: text/plain; charset=utf-8`) to serve `/.well-known/mcp-registry-auth` for Ed25519 HTTP domain verification.

### Fixed
- **PROD `/mcp` Cloud Function Bundle Artifact** (`.gitlab-ci.yml`):
  - Added `functions/generated/` to `test.artifacts.paths` so the esbuild-bundled `carakussDemoHandler.cjs` produced by `mcp-combat` is passed into the `deploy` job, resolving HTTP 500 errors on `genesisMcpDemo` (`https://genesisrpg.com/mcp`).

## [1.41.0] - 2026-12-02

### Added
- **1-Click Copy Reddit Markdown for Character Sheets & Combat Logs** (`engine/src/utils/redditMarkdown.js`, `engine/src/utils/__tests__/redditMarkdown.test.js`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/components/CharacterSheetView.test.jsx`, `engine/src/components/CombatWizard.tsx`, `engine/src/components/__tests__/CombatWizard.test.jsx`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Added **Copy Reddit MD** on Character Sheets (producing a Reddit-safe Markdown statblock linking back to `/share/<id>`) and **Reddit MD** on Combat Wizard session logs (producing a combatant status table and chronological recap linking back to `/machina/combat` and `/regulum/about/mcp/`), tracked via `character_share` (`share_method: "reddit_markdown"`) and `combat_log_share`.

### Changed
- **Homepage Hero Conversion CTAs** (`src/index.html`, `src/assets/css/site-chrome.css`):
  - Updated the homepage hero and bottom CTA buttons to route directly into **Roll a Character** (`/machina/generator`) and **Play via AI / MCP** (`/regulum/about/mcp/`), while preserving a secondary **Read the Introduction** link right below the hero buttons.
- **Interactive `/mcp` Guide & Live In-Browser Sandbox** (`src/regulum/about/mcp/index.html`, `src/assets/js/mcp-demo.js`, `src/assets/css/site-chrome.css`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Added a zero-setup **Run a Live `/mcp` Turn Now** sandbox calling `https://genesisrpg.com/mcp` (`carakuss_start_encounter` and `carakuss_resolve_surprise_and_initiative`) with a collapsible deterministic `mathAudit` JSON inspector, a side-by-side AI narration vs. `mathAudit` transcript preview, a mobile Visual Combat Wizard escape hatch, and an accessible tabbed client setup (`hidden="until-found"` + `beforematch`) paired next to the Starter Prompt.

## [1.40.1] - 2026-12-02

### Fixed
- **GA4 Environment Guard for Localhost, Dev, Preview & WebDriver Sessions** (`src/_includes/layouts/base.njk`, `engine/index.html`, `engine/src/utils/analytics.js`, `engine/src/utils/__tests__/analytics.test.js`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Suppressed `gtag.js` script loading and `window.gtag` initialization on `localhost`, loopback addresses (`127.0.0.1`, `::1`, `*.local`), `dev.*` / `devengine.*` / `staging.*` subdomains, `*.web.app` / `*.firebaseapp.com` preview hosts, and `navigator.webdriver` automation runs so local previews and Playwright E2E tests do not inflate production GA4 metrics.

## [1.40.0] - 2026-12-01

### Added
- **Comprehensive GA4 Analytics Coverage Across Portal, `theEngine`, and Cloud Functions** (`engine/src/utils/analytics.js`, `engine/src/context/AuthContext.jsx`, `engine/src/components/`, `src/assets/js/`, `functions/`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Closed SPA parity gaps across Auth (`sign_up` for new Google users, `logout` with `user_id` reset, `auth_error` codes), Character Vault (`character_publish_toggle`, `character_share`, `character_delete`), Universe Directory (`universe_filter`, debounced `search`, `character_share`, story-link `select_content`), `theEngine` header search (`search`, `select_content`), and Character Sheet (`dice_roll`, `character_sheet_edit`, `character_publish_toggle`, squad join/leave).
  - Instrumented end-to-end gameplay and creation funnels across Combat Wizard (`combat_primary_attack_roll`, `combat_action_move`, `combat_reload`, `combat_round_advance`, `combat_encounter_complete`), Character Life (`life_ai_narration_generate`, `life_tts_play`, `life_readout_copy`, `life_escalate_to_combat`), Outfitter & Shop (`shop_draft_launch`, `shop_item_equip`, `shop_item_sell`, `shop_dits_adjust`), Squads (`squad_invite_send`, `squad_invite_cancel`, `squad_publish_toggle`, `squad_member_remove`, `squad_ownership_transfer`, `squad_delete`, `squad_portrait_generate`, `squad_portrait_upload`), Flight Calculator (`flight_ship_preset_select`, `flight_hazard_toggle`), and AI portrait/key flows (`ai_key_configure`, `portrait_upload`, `portrait_generate_error`).
  - Added portal homepage/section `cta_click` tracking, `reading_progress` milestones (`25/50/75/100%`) on lore and rulebook pages, portal dice tray parity (`dice_tray_open`, `has_target`, `synced_squad`), `contact_form_error`, zero-PII `exception` capture, and Core Web Vitals (`web_vitals`).
  - Enriched server-side Measurement Protocol events with `/mcp` `tools/list` / `resources/list` / `prompts/list` discovery and `http_status` / `is_error` / `duration_ms` latency, `share_link_unfurl` `record_found` status, `directory_feed_fetch` on `publicDirectoryFeed`, and `contact_form_error` in `sendContactEmail`.

### Fixed
- **Character Life AI Storyteller Readout Model (`404 NOT_FOUND`)** (`engine/src/services/geminiService.js`, `engine/src/services/geminiService.test.js`):
  - Updated `generateCharacterLifeNarration` from deprecated `gemini-2.5-flash` to `gemini-3.5-flash-lite` (with ordered fallback through `CHARACTER_LIFE_NARRATION_MODELS`), fail-fast billing/auth error classification, and clean unwrapping of raw JSON API error messages.

### Added
- **Comprehensive GA4 Analytics Coverage Across Portal, `theEngine`, and Cloud Functions** (`engine/src/utils/analytics.js`, `engine/src/context/AuthContext.jsx`, `engine/src/components/`, `src/assets/js/`, `functions/`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Closed SPA parity gaps across Auth (`sign_up` for new Google users, `logout` with `user_id` reset, `auth_error` codes), Character Vault (`character_publish_toggle`, `character_share`, `character_delete`), Universe Directory (`universe_filter`, debounced `search`, `character_share`, story-link `select_content`), `theEngine` header search (`search`, `select_content`), and Character Sheet (`dice_roll`, `character_sheet_edit`, `character_publish_toggle`, squad join/leave).
  - Instrumented end-to-end gameplay and creation funnels across Combat Wizard (`combat_primary_attack_roll`, `combat_action_move`, `combat_reload`, `combat_round_advance`, `combat_encounter_complete`), Character Life (`life_ai_narration_generate`, `life_tts_play`, `life_readout_copy`, `life_escalate_to_combat`), Outfitter & Shop (`shop_draft_launch`, `shop_item_equip`, `shop_item_sell`, `shop_dits_adjust`), Squads (`squad_invite_send`, `squad_invite_cancel`, `squad_publish_toggle`, `squad_member_remove`, `squad_ownership_transfer`, `squad_delete`, `squad_portrait_generate`, `squad_portrait_upload`), Flight Calculator (`flight_ship_preset_select`, `flight_hazard_toggle`), and AI portrait/key flows (`ai_key_configure`, `portrait_upload`, `portrait_generate_error`).
  - Added portal homepage/section `cta_click` tracking, `reading_progress` milestones (`25/50/75/100%`) on lore and rulebook pages, portal dice tray parity (`dice_tray_open`, `has_target`, `synced_squad`), `contact_form_error`, zero-PII `exception` capture, and Core Web Vitals (`web_vitals`).
  - Enriched server-side Measurement Protocol events with `/mcp` `tools/list` / `resources/list` / `prompts/list` discovery and `http_status` / `is_error` / `duration_ms` latency, `share_link_unfurl` `record_found` status, `directory_feed_fetch` on `publicDirectoryFeed`, and `contact_form_error` in `sendContactEmail`.

### Fixed
- **Character Life AI Storyteller Readout Model (`404 NOT_FOUND`)** (`engine/src/services/geminiService.js`, `engine/src/services/geminiService.test.js`):
  - Updated `generateCharacterLifeNarration` from deprecated `gemini-2.5-flash` to `gemini-3.5-flash-lite` (with ordered fallback through `CHARACTER_LIFE_NARRATION_MODELS`), fail-fast billing/auth error classification, and clean unwrapping of raw JSON API error messages.

## [1.39.0] - 2026-11-30

### Added
- **Manual Character Creator Screen (`/machina/manual`), Autosave Drafts & In-Place Edit Mode** (`engine/src/components/ManualCharacterCreator.jsx`, `engine/src/components/chargen/ManualSkillsSection.jsx`, `engine/src/components/ManualCharacterCreator.test.jsx`, `engine/src/App.jsx`, `engine/src/components/SiteHeader.jsx`, `engine/src/components/CharacterGenerator.jsx`, `engine/src/components/CharacterVault.jsx`, `engine/scripts/prerender-routes.js`, `src/_includes/partials/header.njk`, `src/sitemap.xml.njk`, `src/llms.txt`):
  - Added a dedicated manual character creation screen at `/machina/manual` (aliased at `/machina/create`) for directly transcribing tabletop Genesis RPG sheets or authoring custom PC/`aiPC` operatives with editable identity, vitals, primary/secondary attributes, anatomical Damage Points, searchable 69-skill sheet editor, equipment/weapons/vehicles notes, Outfitter & Shop handoff, and shared narrative/portrait synthesis.
  - Defaults to purely manual entry with an optional **Calculate Derived Stats** button that computes Aim/Brawl/Move, Table `#1-4` Influence modifier, Table `#1-5` Damage Points, Encultured Skills, and all 69 Sheet Skills on demand while keeping every field editable.
  - Added debounced `localStorage` draft autosave/restore (with one-click Clear Draft) and in-place Vault editing via `/machina/manual?edit=<id>` (automatically syncing `public_characters` when published).
  - Linked **Manual Character** in the *Caudex Machina* menu across both the static portal and `theEngine`, added quick-switch/Edit buttons in **Character Generator** and **Character Vault**, and registered `/machina/*` routes in `sitemap.xml` and `llms.txt`.
- **Flat ESLint Quality Gate, Cloud Functions Tests & CI Playwright E2E** (`eslint.config.mjs`, `.gitlab-ci.yml`, `functions/test/functions.test.js`, `engine/src/components/CharacterGenerator.test.jsx`, `engine/src/components/CharacterVault.test.jsx`, `engine/src/components/CharacterSheetView.test.jsx`, `engine/src/components/TeamsDirectory.test.jsx`):
  - Added a bug-focused flat ESLint configuration (`npm run lint`) gated in GitLab CI (`0` errors across `engine/src`, `functions`, and `scripts`).
  - Added a dedicated Playwright E2E CI job (`mcr.microsoft.com/playwright:v1.65.1-noble`), a `node:test` unit suite for Cloud Functions (`7/7` tests), and 4 new `theEngine` component test suites (`CharacterGenerator`, `CharacterVault`, `CharacterSheetView`, `TeamsDirectory`).

### Changed
- **Cloud Functions Modularization & Zero-Downtime Runtime Upgrade** (`functions/index.js`, `functions/src/shared.js`, `functions/src/contact.js`, `functions/src/shareMeta.js`, `functions/src/directoryFeed.js`, `functions/src/adminCleanup.js`):
  - Split `functions/index.js` (`965` → `83` lines) into 5 focused CommonJS modules while preserving all 10 existing Cloud Function exports and v1/v2 triggers for zero-downtime deployment.
- **`theEngine` Component Modularization (Wave 2)** (`engine/src/components/admin/AdminStarsTab.jsx`, `engine/src/components/admin/AdminReferenceTab.jsx`, `engine/src/components/chargen/ManualSkillsSection.jsx`, `engine/src/components/AdminDashboard.jsx`, `engine/src/components/ManualCharacterCreator.jsx`):
  - Extracted `AdminStarsTab` and `AdminReferenceTab` from `AdminDashboard.jsx` (`-307` lines) and `ManualSkillsSection` from `ManualCharacterCreator.jsx` (`-94` lines).
- **Oversized Image Compression** (`src/assets/images/`):
  - Re-encoded 8 oversized WebP/PNG assets (`BusinessWoman.webp`, `Genesis-Scan-164.webp`, `Krane_bw.webp`, `FROG.webp`, `VjespereUpright.webp`, `Sedna-PSF-Info.webp`, `antigravity_icon.png`, `gemini_icon.png`), reducing payload from `6.19 MB` to `3.43 MB` (`-2.75 MB`).

### Security
- **Zero Production Vulnerabilities Across All Packages** (`engine/package.json`, `functions/package.json`):
  - Upgraded `react-router-dom` (`^7.18.7`), `firebase` (`^13.4.0`) with `@grpc/grpc-js` override (`^1.14.7`), `firebase-admin` (`^14.5.1`), `firebase-functions` (`^7.4.0`), and `mailgun.js` (`^14.1.1`), resolving all 33 production `npm audit` vulnerabilities (`27` in `functions/`, `6` in `engine/`).
  - Enforced `email_verified === true` inside Cloud Functions staff auth checks (`assertStaffAuth`) to match `firestore.rules`.

## [1.38.1] - 2026-11-29

### Fixed
- **GitLab CI Hosting Artifact** (`.gitlab-ci.yml`):
  - Included `engine/dist/` in `test.artifacts.paths` alongside `public/` and `mcp-combat/dist/` so the `deploy` job cleanly publishes both `genesisrpg-site` and `genesisrpg-engine` Firebase Hosting targets.

## [1.38.0] - 2026-11-29

### Added
- **Photorealistic Translucent d10 Dice Illustration** (`src/assets/images/three-d10-dice.webp`, `src/regulum/index.html`):
  - Generated and embedded a photorealistic translucent blue/red/green d10 dice illustration (with unique `0–9` digits) into the `#dice_rolls` section of *Caudex Regulum*.
- **Mazer Rifle & Empty Mercator Planetary Survey Grid Technical Plates** (`src/assets/images/PLAZMA.webp`, `src/assets/images/MercatorEmpty.webp`, `src/centia/technology/weapons/index.html`, `src/centia/star-systems/sol/index.html`):
  - Generated high-resolution monochrome ink-and-graphite technical plates (`54 KB` and `58 KB` WebP) to replace missing legacy `PLAZMA.jpg` and `MercatorEmpty.png` placeholders.

### Changed
- **`theEngine` Component Modularization** (`engine/src/components/character-sheet/CharacterSheetModals.jsx`, `engine/src/components/admin/AdminExportImportTab.jsx`, `engine/src/components/admin/adminRecordDefaults.js`, `engine/src/components/shop/ShopMarketModal.jsx`, `engine/src/components/teams/TeamsDirectoryModals.jsx`, `engine/src/components/life/CharacterLifeRosterPanel.jsx`, `engine/src/components/chargen/CharacterPortraitPanel.jsx`):
  - Extracted 7 focused modules out of the largest `theEngine` views: `CharacterSheetModals` (`-292` lines), `AdminExportImportTab` (`-217` lines), `ShopMarketModal` (`-214` lines), `adminRecordDefaults` (`-227` lines), `TeamsDirectoryModals` (`-174` lines), `CharacterLifeRosterPanel` (`-197` lines), and `CharacterPortraitPanel` (`-302` lines).
- **`theEngine` Bundle Splitting (`shoppingCatalog` Lazy Chunk)** (`engine/src/services/catalogOverlayService.js`, `engine/src/data/shoppingCatalogMeta.js`, `engine/src/components/GenesisShop.jsx`, `engine/src/components/AdminDashboard.jsx`, `engine/src/components/AdminRecordModal.jsx`, `engine/vite.config.js`):
  - Extracted `SHOPPING_CATEGORY_GROUPS` metadata and converted `catalogOverlayService.js` to dynamically `import('../data/shoppingCatalog')` into a dedicated `shopping-catalog` lazy chunk (`239 KB`), slashing `catalogOverlayService` from `318 KB` to `79 KB` (`-75%`) across non-Shop routes (*Flight Calculator*, *Character Life*, *Adventure Setup*, *Combat Wizard*, and *Universe*).
- **Asset Deduplication, Repository Hygiene & GitLab CI Optimization** (`.gitignore`, `.gitlab-ci.yml`, `engine/vite.config.js`, `src/assets/images/`, `engine/public/images/`):
  - Removed the duplicated `engine/public/images/` tree (`32 MB`) and configured Vite dev middleware to serve `/images/*` directly from `src/assets/images/`.
  - Deleted 145 unreferenced legacy `.jpg`/`.png` raster twins (`47.45 MB`) that already had `.webp` replacements, and untracked generated `public/` build output (`135 MB`) via `.gitignore`.
  - Updated `.gitlab-ci.yml` to pass `public/` and `mcp-combat/dist/` as CI artifacts from `test` → `deploy`, eliminating redundant double-builds.

### Fixed
- **Broken Hero Backgrounds & Self-URL Link Auditing** (`src/contact/index.html`, `src/success/index.html`, `src/centia/player-races/index.html`, `src/centia/non-player-races/index.html`, `scripts/verify-links.js`):
  - Replaced 4 broken `https://genesisrpg.com/images/5.jpg` hero backgrounds with `/images/cyber-punk.webp` and upgraded `scripts/verify-links.js` to validate self-referential `https://genesisrpg.com/...` URLs and CSS `background-image: url(...)` paths.
- **Firebase Hosting Cache-Control & Baseline Security Headers** (`firebase.json`):
  - Removed 1-year `immutable` caching from unhashed `**/*.@(js|css)` and `images/**` (reserving `immutable` strictly for hashed `machina/assets/**`), pruned obsolete Gatsby rules, and added `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: SAMEORIGIN`.

### Security
- **Firestore Security Rules Hardening** (`firestore.rules`):
  - Required `'email' in request.auth.token && request.auth.token.email is string && request.auth.token.email_verified == true` inside `isEngineStaff()`, preventing unverified-email privilege escalation and runtime errors on anonymous JWTs.
  - Removed the exploitable legacy `public_characters` vault-existence fallback (restricting `authorId`-less updates/deletes to `isEngineStaff()`), guarded optional `isPublic` on `teams` reads, locked `userIds`/`invitations` mutations to owners/staff on `teams` and `adventures`, enforced `createdByAnonymous == true` on anonymous creates, and preserved `createdAt` immutability on `users/{userId}` updates.

## [1.37.0] - 2026-11-29

### Added
- **Print-Ready Original Canon Rulebook PDF & Individual Page Print Mode (#182)** (`src/assets/downloads/Genesis-RPG-Original-Rulebook.pdf`, `scripts/build-rulebook-pdf.mjs`, `src/assets/css/site-chrome.css`, `src/_includes/layouts/regulum.njk`, `src/_includes/layouts/centia.njk`, `src/_includes/layouts/universum.njk`, `src/_includes/partials/footer.njk`, `src/_downloads.html`, `.eleventy.js`, `package.json`):
  - Built a full old-school paper-tabletop `@media print` stylesheet and discreet tooltip icon buttons (**Print Canon Page** and **Download Original Rulebook PDF**) across *Caudex Regulum*, *Caudex Centia*, and *Caudex Universum* (omitted on `/machina/`-specific pages like `mcp/` and `star-systems/catalog/`) that strip all web chrome, sidebars, dice trays, and `/machina/` widgets when printing.
  - Added reproducible `npm run build:pdf` generator (`scripts/build-rulebook-pdf.mjs`) compiling all 61 original canon chapters from the `[2026-05-23]` baseline (keeping every subsequent OCR fix, typo correction, and remastered race anatomical plate) into a print-ready US Letter PDF (`Genesis-RPG-Original-Rulebook.pdf`, `~11.9 MB`, 173 embedded images, clickable Table of Contents, running headers, and page numbers).
- **High-Resolution Race Anatomical Reference Plates (#172)** (`src/assets/images/*Anatomical*.webp`, `engine/public/images/*Anatomical*.webp`, `docs/RACE_ANATOMICAL_ART_SPEC.md`, `src/centia/races/*/index.html`, `engine/src/data/raceVisuals.js`):
  - Documented the complete 11-species anatomical art specification, proportion matrix, and visual benchmark (`EebekAnatomical.webp`) in `docs/RACE_ANATOMICAL_ART_SPEC.md`.
  - Generated, visually verified, and web-optimized (`768×1152` `2:3` WebP, `62–101 KB`) monochrome ink-and-graphite scientific anatomical plates on warm cream vellum with Galactic blueprint framing for all 10 remaining Genesis RPG species (**Aracnian**, **Faborian**, **Fenbin**, **Human**, **Krane**, **Low Kaa**, **Mahendoshi**, **Sooaacoli**, **Tanaian**, and **Vjesperé**), preserving 100% of each species' canonical 1991 morphology.
  - Mirrored all upgraded WebP plates to `engine/public/images/`, upgraded `TanaianAnatomical.webp` references in *Caudex Centia* and `RACE_VISUAL_PROFILES` (preserving `TanaianAnatomical-small.webp` as an upgraded alias), and fixed copy-paste `alt="Eebeck"` attributes on the Fenbin, Mahendoshi, and Eebek race pages.
- **Occupations, Guilds & Factions Vector Heraldry & High-DPI Transparent Logos (#175)** (`src/assets/images/occupations/*.svg`, `src/assets/images/occupations/*.png`, `src/assets/images/occupations/*.webp`, `engine/public/images/occupations/*`, `scripts/generate-occupation-logos.mjs`, `docs/OCCUPATION_LOGOS.md`, `src/regulum/characters/occupations/index.html`, `engine/src/data/occupationLogos.js`, `engine/src/data/occupationLogos.test.js`, `engine/src/data/raceVisuals.js`, `engine/src/components/CharacterSheetView.jsx`, `e2e/universe-personalities.spec.js`):
  - Audited `/regulum/characters/occupations/` and documented all 10 canonical occupation, trading guild, exploration league, and pirate faction emblems in `docs/OCCUPATION_LOGOS.md`.
  - Generated cohesive `512×512` vector `.svg` masters and `1024×1024` alpha-transparent `.png` and `.webp` exports covering **Bounty Hunters**, **The Stevin Trading Guild** (remastered swallowtail pennant, relocated from the end of Bounty Hunters to its proper Chaendlers subsection), **Jjaro Chaendlers** (remastered Delta-Warp gravity-well seal), **Ch'chien Wa Bow Guild**, **United Exploration League (UEL)** (remastered interlocking star-delta emblem), **Licensed Private Investigators**, **Chock Pirates**, **Merikann Pirates**, **Ganall Pirates**, and **Technical & Medical Specialists**.
  - Embedded inline emblems, sub-faction strips, and a 10-logo SVG/PNG/WebP heraldry gallery on the Occupations page, and integrated `OCCUPATION_LOGOS` + `resolveCharacterOccupationLogo` into `theEngine` (`OCCUPATION_VISUAL_PROFILES` and `CharacterSheetView.jsx`).
- **Generated Media Archive & Foreword Credit Portraits** (`src/assets/images/Generated/*.jpg`, `engine/public/images/Generated/*.jpg`, `src/regulum/about/forward/index.html`):
  - Added 13 generated Genesis RPG race and creator illustrations under `/images/Generated/` and linked **Kevin D. Clarke**, **Noel W. Clarke**, and **Donnay Winterford** on the *Foreword* page to their respective portraits.

## [1.36.0] - 2026-11-29

### Added
- **Official PolySolar Foundation (PSF) Branch Seals & Tactical Patches (#176)** (`src/assets/images/patches/*.svg`, `src/assets/images/patches/*.png`, `engine/public/images/patches/*`, `scripts/generate-psf-patches.mjs`, `docs/PSF_BRANCH_HERALDRY.md`, `engine/src/data/psfBranches.js`, `src/centia/politics/index.html`, `src/centia/economics/index.html`, `src/regulum/characters/character-generation/index.html`, `src/regulum/characters/occupations/index.html`, `src/universum/risingsun/index.html`, `src/universum/betweentherocks/index.html`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/components/UniverseDirectory.jsx`):
  - Cataloged all 10 canonical PSF branches and sub-agencies (**PSF Great Seal**, **ITAG**, **M.A.S.S.**, **MFC**, **IGAL**, **CSEP**, **CCOP**, **IGTA**, **IGEF**, and the **42nd Contact Squad**) along with affiliated commands and academies in `docs/PSF_BRANCH_HERALDRY.md`.
  - Designed a unified vector heraldic emblem suite (`.svg`) with pixel-matched `1024×1024` alpha-transparent raster exports (`.png`), including the canonical brushed silver anodized equilateral triangle patch with Galactic script for **CCOP**, binary Earth–Awmonee and 9-star *Pueblo Blueprint* motifs for **PSF**, open codex & astrolabe seal for **IGAL**, hexagonal `Courant`/Dit (`Đ`) seal for **IGTA**, and twin-sphere special-forces patch for the **42nd Squad**.
  - Embedded inline branch emblems and a 10-emblem SVG/PNG download gallery on *Politics & Military*, added **IGAL**, **CCOP**, **M.A.S.S.**, **CSEP**, and **IGTA** insignia callouts across *Character Generation*, *Occupations*, *Economics & Commerce*, *The Rising Sun*, and *Between the Rocks!*, and surfaced automatic PSF branch insignia badges in `/machina/universe` and `/machina/character/:id`.

## [1.35.0] - 2026-11-29

### Added
- **Master Universe Character Audit & Standardized Entry Schema (#167)** (`docs/UNIVERSE_CHARACTER_AUDIT.md`):
  - Cataloged 44 distinct named characters and 20 notable unnamed characters, crews, and sentient entities across *Caudex Universum*, *Caudex Regulum*, and *Caudex Centia* (including archival rulebook plates and `Others` backlog references), reconciled historical name/spelling variants, and documented the canonical `CharacterRecord` + `storyAppearances` dossier schema.
- **15 Canonical Universe Character Dossiers & Bi-Directional *Caudex* Story Cross-Links (#168, #169, #170, #171)** (`functions/canonicalPersonalities.js`, `engine/src/data/universePersonalities.js`, `engine/src/services/characterService.js`, `engine/src/services/adminService.js`, `functions/index.js`, `engine/src/components/UniverseDirectory.jsx`, `engine/src/components/CharacterSheetView.jsx`, `engine/scripts/prerender-routes.js`, `src/universum/**`, `src/centia/politics/index.html`, `src/centia/history/index.html`, `src/assets/css/site-chrome.css`):
  - Published full `theEngine` character dossiers (d100 attributes, CO-scaled trauma records, 69-skill occupational/encultured sheets, portraits, biographies, relationships, and Open Graph `/share/:id` + pre-rendered `/machina/character/:id` cards) for:
    - **Core Universe Icons (#168)**: **Vaughn Marie Pendleton** (`vaughn-marie-pendleton`), **Kão Pueblo** (`kao-pueblo`), and **Rikky Jack** (`rikky-jack`).
    - ***The Rising Sun* & Stevin Guild (#169)**: **High Chaendler Barene** (`high-chaendler-barene`, from the canonical *"High Trader Master Chaendler Barene of the Stevin Merchantiles (Pirate)"* plate) and **Phillip Trent** (`phillip-trent`).
    - ***Between the Rocks!* First & Second Crews (#170)**: **The Captain (First Mining Vessel)**, **Mr. Kielan**, **Mr. Harcher** (aliasing archival note variant *Mr. Marcher*), **Mr. Dlameani**, and **Mr. Bycore**, plus rival Second Crew **The Captain (Second Mining Vessel)** (`+1`), **Mr. Raoklan**, and **Mr. Garone**.
    - ***Hell of a Way to Die* Bridge Pair (#171)**: **The First Tech (Delta-Warp Specialist)** (`first-tech-drive-specialist`) and **Tech Number 2 (Contracting Ship Owner)** (`tech-number-2-ship-owner`).
  - Added archive origin filtering (`ALL ARCHIVES`, `CANONICAL LORE`, `COMMUNITY OPERATIVES`), alias/story search, and semantic `<article>` stretched-link dossier cards in `/machina/universe`, **Canonical Story & Caudex Appearances** cards on standalone character sheets, and responsive **Dramatis Personae** cross-link cards across *Caudex Universum*, *Politics & Military*, and *History*.

### Fixed
- **Canonical Spelling Standardization & Legacy Stub Deduplication for Vaughn Marie Pendleton (#168)** (`functions/canonicalPersonalities.js`, `engine/src/data/universePersonalities.js`, `src/centia/politics/index.html`, `src/llms.txt`):
  - Standardized display text to **Vaughn Marie Pendleton** across captions and LLM indexes (preserving `/universum/vaughmariependelton/` URL compatibility) and deduplicated legacy Firestore stub `2t5DlS2EdbhSptu2t4pi` (*"Vaughn Pendelton"*) so both `/machina/character/vaughn-marie-pendleton` and existing squad links to `2t5DlS2EdbhSptu2t4pi` resolve to the complete canonical dossier.

## [1.34.0] - 2026-11-29

### Added
- **Upper-Right Administrator Menu, Live Catalog CRUD & `.json` Data Export/Import Workbench (#149)** (`engine/src/components/AdminDashboard.jsx`, `engine/src/components/AdminRecordModal.jsx`, `engine/src/services/adminService.js`, `engine/src/services/catalogOverlayService.js`, `engine/src/components/SiteHeader.jsx`, `src/_includes/partials/header.njk`, `src/assets/js/main.js`, `src/assets/css/site-chrome.css`, `firestore.rules`):
  - Added a conditional **Admin Menu** dropdown in the upper-right `.site-utility-bar` (to the left of Dice, Theme, and Sign-In controls) across both static Eleventy pages and `theEngine` (`/machina/*`) when signed in as an administrator, deep-linking directly to each `/machina/admin?tab=<section>` workspace while preserving the discreet sub-footer fallback link.
  - Built full Data Admin CRUD workspaces with a dual **Guided Form + Advanced Raw JSON** native modal `<dialog>` editor covering **Users**, **Characters** (Vault & Public Universe), **Teams / Squads**, **Equipment** (`400+` Outfitter items across Tables `#10.1`–`#10.23`), **Adventures** (Adventure Module templates + active Cloud Sessions), **3D Stars & Planetary Dossiers**, and **Reference Catalogs** (*Character Life Events*, *Combat Weapons*, *Combat Armours*, and *AI Doctrines*).
  - Implemented live Firestore catalog overlays (`system_catalogs/{domain}` with memory + `localStorage` caching, 1-click **Revert to Canon**, and `isEngineStaff()` rules in `firestore.rules`) wired directly into `GenesisShop.jsx`, `AdventureSetup.jsx`, `FlightCalculator.jsx`, and `CharacterLife.jsx`.
  - Added a **Data Export & Data Import (`.json`)** workbench supporting per-domain and Full-Site Bundle exports, automatic **Dry-Run Diff Previews** (*Create*, *Update*, *Skip*, *Remove*), schema validation, and selectable **Merge / Upsert by ID**, **Skip Existing IDs**, or confirmation-gated **Replace Domain** modes.

## [1.33.0] - 2026-11-29

### Added
- **Site-Wide Draggable Floating Dice Roll Tray, Unified Session Roll Log & Optional Squad Live Sync (#150)** (`engine/src/services/rollLogService.js`, `engine/src/components/FloatingDiceTray.jsx`, `engine/src/components/DiceRoller.jsx`, `src/assets/js/dice-tray.js`, `src/assets/css/site-chrome.css`, `src/_includes/partials/header.njk`, `src/_includes/layouts/base.njk`, `engine/src/App.jsx`, `firestore.rules`):
  - Added a non-modal draggable `<dialog>` **Floating Dice Roll Tray** across both static Eleventy rulebook/lore pages and `theEngine` (`/machina/*`), accessible via the top utility bar **DICE** button and `Alt+D` keyboard shortcut, with pointer-captured drag grip, `Arrow` key 15px repositioning, single-click screen-corner snapping, minimize-to-corner pill, `Esc` dismissal, and a dedicated chromeless **Pop Out Window** (`/machina/dice?popup=1`) synced in real time via `BroadcastChannel('genesis_dice_channel')`.
  - Built a unified persistent session roll log (`genesis_dice_roll_log_v1`) recording manual preset/custom rolls (`1:100sd`, `1:10sd`, `3:10sd`, `5:10sd`, `1:1000sd`, `N:Ssd`) alongside gameplay checks from `CombatWizard.tsx`, `CharacterLife.jsx`, `FlightCalculator.jsx`, and `CharacterSheetView.jsx`, with editable **Rolling As** identity, optional **Check Label** + **Target %** automatic `PASS`/`FAIL`/`CRIT PASS`/`CRIT FAIL` and signed-margin scoring, roller/source filters, and `.json`/`.csv` export.
  - Added optional real-time **Party Channel** Firestore synchronization (`recentRolls` bounded to 50 entries on `teams/{teamId}` with RBAC and immutable-field protections in `firestore.rules`) so signed-in Squad members and Game Masters see shared party rolls live across devices.

### Changed
- **In-Place Floating Tray Launch for `/machina/dice` Menu & Rulebook Callout Links (#150)** (`engine/src/components/SiteHeader.jsx`, `engine/src/components/SiteFooter.jsx`, `src/assets/js/dice-tray.js`):
  - Updated normal left-clicks on **Dice Roller Tray** links in the site header, footer, and rulebook `.machina-callout` cards to open or expand the Floating Dice Tray in-place without losing scroll position or active wizard state, while preserving `/machina/dice` for direct navigation and modifier-clicks.

## [1.32.0] - 2026-11-29

### Added
- **Master 3D Star Catalog, Flight Matrix & Planetary Dossiers (`/centia/star-systems/catalog/`) (#160)** (`src/centia/star-systems/catalog/index.html`, `shared/genesis-rules/tables/starCatalog.ts`, `src/assets/css/main.css`, `src/_includes/partials/centia-sidebar.njk`, `src/_includes/partials/docs-sidebar.njk`, `src/centia/index.html`, `src/centia/star-systems/index.html`):
  - Added a dedicated *Caudex Centia* **Master 3D Star Catalog** page containing all 55 harmonized Sol-centered `(X, Y, Z)` light-year systems across Quadrants Alpha, Beta, Gamma, Delta, and The Commons (`ABCD00=0`), progressive Invoker Commands column sorting, `<search>` + quadrant filtering, one-click **Plot &rarr;** deep links into `/machina/flight`, the 12&times;12 Core Worlds Distance Matrix, and 15 Planetary & Species Homeworld Dossiers.
- **Astro-Navigation Mechanics, Searchable Catalog & Table #2.1 Plotting Resolver (#160)** (`src/regulum/character-life/star-travel/index.html`, `shared/genesis-rules/flight.ts`, `engine/src/components/FlightCalculator.jsx`, `mcp-combat/src/server/phase3Tools.ts`, `mcp-combat/src/server/resources.ts`):
  - Documented Galactic Quadrant & Sector Code notation, Procedure 1 & Procedure 2 (`Table #2.1`) Astrogation course-plotting checks, route/hazard adversity modifiers, Counterpoise gravity-well limits, Drive Core Fizzing, Court Crunch, and In-Warp Comms Isolation in *Star Travel & Astro-Navigation*.
  - Loaded all 55 3D star systems and 15 planetary dossiers into `theEngine` Flight Calculator (`/machina/flight`), `flight_calculate_transit`, and `genesis://tables/star-travel`, with an interactive searchable catalog browser and live Table #2.1 `1:100sd` Astrogation plotting check resolver.

### Fixed
- **Delta-Warp Transit Duration 1,000&times; Inflation, `DeltaRatio` Reference Calibration & Inverted Court Crunch Alert (#160)** (`shared/genesis-rules/flight.ts`, `src/regulum/character-life/star-travel/index.html`, `engine/src/components/FlightCalculator.jsx`):
  - Replaced the `9.46073 × 10¹⁵ m/ly` conversion in `calculateStellarTransit` with the canonical `9.46073 × 10¹² km/ly` factor from *Caudex Regulum*, restoring Sol &rarr; Alpha Centauri on an *Andromedian*-class explorer from 222 days back to **8.66 hours** (`5.33h` warp + `3.33h` accel/decel; **8.9 hours** at `4.6 ly`, and ~21.5 hours on a commercial transport matching *An Interstellar Christmas*).
  - Calibrated `DeltaRatio` reference denominators to `P₀ = 120 MW` and `M₀ = 20 kg` so an average vessel (`60 MW`, `10 kg`) produces the canonical `1.39 × 10⁻⁵`, fixed the inverted supercritical Court Crunch check (`<= 1.39 × 10⁻⁸` instead of `> 1.39 × 10⁻⁸`) that previously flagged every standard ship as supercritical, and aligned the sub-light acceleration MathML formula to `(4 × V_max) / (G + 1)`.

## [1.31.1] - 2026-11-28

### Added
- **Table #1.16 — Occupation Prerequisite Skills (`char-gen-tables`) (#159, #165)** (`src/regulum/characters/char-gen-tables/index.html`, `src/regulum/characters/character-generation/index.html`):
  - Added canonical **Table #1.16 - Occupation Prerequisite Skills** to *Character Generation Tables* covering all 20 occupational paths and guild branches (`OCCUPATIONS_TABLE_14` / `SHEET_SKILLS_MANIFEST`) and linked the occupation prerequisite reference in *Character Generation Rules* directly to `#16_occupation_prerequisites`.

### Changed
- **Type I (Static) & Type II (Dynamic) Character Creation Procedure Numbering (#159)** (`src/regulum/characters/character-generation/index.html`, `src/assets/css/main.css`):
  - Reconciled the chapter introduction and procedure lists (*Choosing a Race*, *Primary Attributes*, *Secondary Attributes*, and *Damage Record*) to use upper-Roman **Type (I)** (quick racial-average rules for static NPCs & quick PCs) and **Type (II)** (detailed rolled/calculated rules for PCs & dynamic NPCs) in consistent **I &rarr; II** order matching `theEngine`, and standardized `PCs`/`NPCs` pluralization.

### Fixed
- **Rulebook `<pre>` Block Spacing, Formula Card Light/Dark Contrast & Documentation Table QA (#164, #165)** (`src/assets/css/main.css`, `src/regulum/**`, `src/centia/**`, `src/universum/aninterstellarchristmas/index.html`, `docs/GA4_ANALYTICS_TAXONOMY.md`):
  - Refined `<pre>` vertical margins, mobile/desktop padding, dark `color-scheme` scrollbars, trailing whitespace, and keyboard-focusable `role="region"` + `tabindex="0"` attributes across *Combat Example*, *Combat*, *Weapons*, *Economics*, and *Star Systems*.
  - Replaced hardcoded dark inline styles on all 10 MathML `.formula-card` blocks (*Character Generation Examples*, *Character Life*, *Star Travel*, *Combat*, and *Economics*) with theme-aware stylesheet classes so equations render with full contrast in both Light Mode and Dark Mode, and corrected the *Power Points* example formula (`(1:100sd + Attr Avg) / 3 + Xeno Exp = 40`).
  - Removed the legacy `:not(.responsive-table) > table { display: block }` and `td { min-width: 7em }` rules that distorted unwrapped tables, wrapped all documentation tables in accessible `<div class="responsive-table" tabindex="0" role="region">` containers with sticky `<thead>` headers and `tabular-nums` alignment, and fixed empty `<th>` headers, trailing empty columns, nested `<h2>`-in-`<td>` system rows (*First Sphere* Constella B total `14,146.036`), displaced OCR sentences, and table typos (*Character Generation Examples*, *Combat Damage Tables #3.22.3*, *Star Systems*, and *An Interstellar Christmas*).

## [1.31.0] - 2026-11-28

### Added
- **Full-Stack GA4 Function & Module Visibility Across Portal, `theEngine` & `/mcp` (#155)** (`engine/src/utils/analytics.js`, `functions/ga4MeasurementProtocol.js`, `docs/GA4_ANALYTICS_TAXONOMY.md`, `src/_includes/layouts/base.njk`, `src/assets/js/main.js`, `src/assets/js/search.js`, `src/contact/index.html`, `engine/index.html`, `engine/src/firebase.js`, `engine/src/App.jsx`, `engine/src/components/*`, `functions/index.js`):
  - Standardized all portal, `theEngine`, and Firebase configurations onto GA4 Property `264032881` (`G-WQ787F9BJ0`), normalized `page_path` values so `/index.html` and clean URLs merge into single rows, and wired React Router SPA `page_view` + per-module `document.title` updates across all `/machina/*` routes.
  - Added zero-PII milestone telemetry across every `theEngine` and portal feature (`character_generate`, `portrait_generate`, `character_save`, `character_sheet_view`, `character_share`, `shop_checkout`, `aipc_auto_outfit`, `squad_create`, `squad_assign_member`, `squad_member_control_update`, `squad_share`, `adventure_launch`, `life_check_resolve`, `combat_preset_load`, `combat_surprise_resolve`, `combat_attack_resolve`, `combat_triage_apply`, `aipc_turn_execute`, `flight_route_select`, `dice_roll`, `mcp_snippet_copy`, `callout_click`, `search`, `select_content`, `theme_toggle`, and `contact_form_submit`).
  - Added a privacy-preserving GA4 Measurement Protocol sender (`functions/ga4MeasurementProtocol.js`, backed by `GA4_MP_API_SECRET` in Secret Manager with zero-latency fallback when unconfigured) to track server-side `/mcp` interactions (`mcp_discovery`, `mcp_session_init`, `mcp_tool_call`, `mcp_resource_read` with AI client classification) and social share unfurls (`share_link_unfurl`).

## [1.30.1] - 2026-11-28

### Added
- **Google Antigravity & Google Gemini CLI One-Click MCP Connection Snippets** (`engine/src/components/McpConnectionPage.jsx`, `src/regulum/about/mcp/index.html`, `mcp-combat/src/demo/httpHandler.ts`, `src/llms.txt`):
  - Added dedicated one-click copy configurations for **Google Antigravity** (`~/.gemini/config/mcp_config.json` with Streamable HTTP `"url"`) and **Google Gemini CLI** (`gemini mcp add --scope user --transport http` + `~/.gemini/settings.json` `"httpUrl"` guidance) across `/machina/mcp`, `/regulum/about/mcp/`, `llms.txt`, and the `GET /mcp` JSON discovery payload.

## [1.30.0] - 2026-11-28

### Added
- **Public Zero-Auth "The First Taste Is Free" MCP Endpoint (`https://genesisrpg.com/mcp`) (#178)** (`mcp-combat/src/demo/stateToken.ts`, `mcp-combat/src/demo/carakussDemoServer.ts`, `mcp-combat/src/demo/httpHandler.ts`, `mcp-combat/scripts/bundle-functions-demo.mjs`, `mcp-combat/src/engine/`, `mcp-combat/tests/carakussDemo.mcp.test.ts`, `functions/index.js`, `firebase.json`, `src/regulum/about/mcp/index.html`, `engine/src/components/McpConnectionPage.jsx`, `src/llms.txt`):
  - Launched the public stateless **Streamable HTTP** MCP server **`theEngine-carakuss-demo`** at `https://genesisrpg.com/mcp` (`genesisMcpDemo` Firebase Functions v2 HTTPS endpoint with Hosting rewrite `/mcp` & `/mcp/**`) with zero LLM calls and zero Firestore reads/writes.
  - Added 4 deterministic *Carakuss Dawn* combat tools (`carakuss_start_encounter`, `carakuss_resolve_surprise_and_initiative`, `carakuss_execute_action`, `carakuss_switch_procedure`), the `genesis://demo/carakuss-dawn` lore/rules resource, and the `play_carakuss_dawn` Living World GM & autonomous `aiPC` conductor prompt, backed by compact HMAC-SHA256 signed `stateToken`s (`MCP_STATE_SECRET`, `crypto.timingSafeEqual`, 24-hour TTL).
  - Aligned the shared *Caudex Regulum* `carakuss` preset and `mechanics.ts` with 100% rulebook benchmark parity: Nixole's 40-shot Auto Pistol and unarmored `22 DP` shoulder (`61` Marksmanship &rarr; `78% - 15% = 63%` Net To-Hit &rarr; roll `35` Placed Hit &rarr; `27 DP = 123%` tissue damage &rarr; Table `#3.3.1` Organ Systems `308%` circulatory, `246%` respiratory, `185%` nervous/endocrine, `123%` digestive/excretory; `clinicallyDead: true`, `deathInHours: 4` unless stabilized by the camp ship's Low Kaa-calibrated Grim Reaper), plus sleeping Aracnian K'tchk's `81%` wake threshold from `PR: 172`.
  - Enforced bill-shock guardrails (`maxInstances: 2`, `memory: "256MiB"`, `timeoutSeconds: 15`, `concurrency: 80`, 30 req/min/IP rate limiter, 32KB JSON body cap, CORS exposing `Mcp-Session-Id`, and a JSON discovery card on browser `GET /mcp`).
  - Added accessible Invoker Commands (`command="--copy"`) one-click connection snippets for Claude Desktop, Claude Code/Web, Cursor, and generic Streamable HTTP clients on `/regulum/about/mcp/` and the new `/machina/mcp` route.
- **Canon Story-to-Engine Tie-In: *The Rising Sun* &rarr; *Carakuss Dawn* (#179)** (`src/universum/risingsun/index.html`, `src/regulum/combat/combat-example/index.html`, `src/assets/css/site-chrome.css`, `engine/src/components/CombatWizard.tsx`, `engine/src/components/FlightCalculator.jsx`, `shared/genesis-rules/flight.ts`):
  - Appended **Epilogue: Fifteen Kilometers West** and a 3-card **Step Into Carakuss Dawn — Powered by theEngine** interactive grid (*Combat Wizard*, *MCP & Agent API*, and *Flight Calculator*) to *The Rising Sun*, preserving the original vintage story prose intact and standardizing CCOP operative **Phillip Trent**'s spelling across *Caudex Universum* and *Caudex Regulum*.
  - Added a bi-directional **Connected Lore: What Happens Next?** callout on the *Combat Example* walkthrough, a **Read Backstory: The Rising Sun** link and `?preset=carakuss` URL deep-linking in `CombatWizard.tsx`, and separate `Constella B`, `Carakuss` (~1 AU), and `Constella B - High Orbit` presets (`C25-1`) with **Departure Location** / **Arrival Location** labels and `?origin=carakuss&dest=constella-b-high-orbit` deep-linking in `FlightCalculator.jsx`.
- **`TheEngine.com` Footer Links Across Portal & Engine (#180)** (`src/_includes/partials/footer.njk`, `engine/src/components/SiteFooter.jsx`):
  - Added external `TheEngine.com` links (`https://theengine.com`) under the **Home** footer navigation column and in the sub-footer copyright/hosting credit line across all Eleventy portal pages and `/machina/*` routes.
- **Table #1.11 `1:10sd` Height Variation Formulas Across Docs, `theEngine` & MCP (#156)** (`src/regulum/characters/char-gen-tables/index.html`, `src/regulum/characters/character-generation/index.html`, `shared/genesis-rules/tables/chargenTables.ts`, `shared/genesis-rules/chargen.ts`, `engine/src/data/chargenRules.js`, `engine/src/components/CharacterGenerator.jsx`, `mcp-combat/src/server/resources.ts`):
  - Expanded **Table #1.11 - Height** with per-species Male and Female `Base + (1:10sd × step)` roll formulas (~±10% variation around each racial mean), accessible `scope` headers, and `Short` / `Average` / `Tall` roll guidance tied to **Table #1.13 Mass Adjustment**.
  - Updated `CharacterGenerator.jsx`, `chargenCreateCharacter` (`mode: 'rolled'`), and the `genesis://tables/chargen` MCP resource (`HEIGHT_VARIATION_TABLE_11`) to roll `1:10sd` height variations while keeping flat averages for `racial_average` mode.
- **Contextual `theEngine` (*Caudex Machina*) Cross-Links Across Rulebooks & Lore (#166)** (`src/assets/css/site-chrome.css`, `src/regulum/**`, `src/centia/**`):
  - Added accessible `.machina-callout` wizard launch banners across 29 *Caudex Regulum* and *Caudex Centia* pages (Introduction, Characters & Generation/Tables/Example/Sheet/Occupations, Character Life/Tables/Star Travel, Combat/Tables/Damage Tables/Example, Adventures & modules, Centia hub, Races & Player Races, Economics, Star Systems, and Technology/Tables/Weapons/Defense/Medical/Starships), linking readers directly to the matching interactive tools in `/machina/*` (`/machina/generator`, `/machina/life`, `/machina/combat`, `/machina/adventure`, `/machina/flight`, `/machina/shop`, `/machina/universe`, `/machina/teams`, `/machina/vault`, and `/machina/dice`).
  - Styled `.machina-callout` in `site-chrome.css` with WCAG AA Light/Dark contrast, `@media (forced-colors: active)` system-color borders/buttons, and `@media print` suppression so printed rulebooks stay clean.

### Fixed
- **Homepage Feature Card Copy & Typography Fixes (#177)** (`src/index.html`, `engine/src/components/SiteFooter.jsx`):
  - Corrected typos across the lower homepage feature cards (*Knowledge*, *Character Races*, *Trading - A Respectable Occupation*, and *Politics*) while preserving the *theEngine* feature card, and aligned *Caudex Universum* story titles in `SiteFooter.jsx`.

### Changed
- **Seamless Portal ↔ `theEngine` Navigation & Clean-URL Cache Headers (#166)** (`engine/src/components/SiteHeader.jsx`, `firebase.json`, `src/regulum/character-life/star-travel/index.html`):
  - Converted hardcoded `https://genesisrpg.com/...` portal menu links in `engine/src/components/SiteHeader.jsx` to root-relative paths (matching `SiteFooter.jsx`) so transitions between documentation and `/machina/*` stay on the active origin across local dev, preview channels, and production.
  - Replaced the legacy `/machina/#flight` inline callout on *Star Travel* with a clean `/machina/flight` `.machina-callout` card, and expanded `firebase.json` `Cache-Control: no-cache` headers to match clean `/machina` and `/machina/**` routes while keeping `/machina/assets/**` and `/machina/images/**` `immutable`.

## [1.21.0] - 2026-11-27

### Added
- **Automatic Anonymous User Record Cleanup (48h Soft-Delete & 7d Purge)** (`functions/cleanupAnonymous.js`, `functions/index.js`, `firestore.rules`, `engine/src/services/characterService.js`, `engine/src/services/teamService.js`, `engine/src/services/adminService.js`, `engine/src/components/CharacterGenerator.jsx`, `engine/src/components/AdminDashboard.jsx`):
  - Added the 6-hour scheduled Cloud Function `scheduledAnonymousRecordCleanup` (plus on-demand admin callable `runAnonymousRecordCleanup` and `[ CLEAN ANONYMOUS ]` Admin Console action) to automatically mark records created by Anonymous users (`users/{uid}/characters`, `public_characters`, `teams`, `adventures`) as `status: 'Deleted'` 48 hours after creation and permanently delete them from Cloud Firestore after 1 week (168 hours), while protecting accounts upgraded to registered providers.
  - Filtered soft-deleted (`status: 'Deleted'`) records out of Personalities, Squads, Vault, Share SSR previews, and the CDN directory feed while surfacing `DELETED` status badges in the Administration Console during the 48h–7d retention window.
- **Public MCP & Agent API Connection Guide (`/regulum/about/mcp/`)** (`src/regulum/about/mcp/index.html`, `src/_includes/partials/header.njk`, `src/_includes/partials/footer.njk`, `src/_includes/partials/regulum-sidebar.njk`, `src/_includes/partials/docs-sidebar.njk`, `src/regulum/about/index.html`, `src/regulum/about/methods/index.html`, `engine/src/components/SiteHeader.jsx`, `engine/src/components/SiteFooter.jsx`, `src/llms.txt`):
  - Added a dedicated developer and agent documentation page covering `theEngine`'s `stdio` and Streamable HTTP (`/mcp`, `/openapi.json`, `/api/tools/:toolName`) transports, 3-step `aiPC` companion integration workflow, and full 23-tool / 12-resource reference, surfaced directly in the *Caudex Machina* header/footer menus, *Caudex Regulum — About* navigation, *Methods & Version History*, `sitemap.xml`, `search-index.json`, `llms.txt`, and `llms-full.txt`.
- **Descriptive Static Shell, `SoftwareApplication` JSON-LD & `<noscript>` Directory for `/machina/`** (`engine/index.html`, `engine/scripts/prerender-routes.js`):
  - Added Schema.org `SoftwareApplication` JSON-LD metadata, `/llms.txt` & `/llms-full.txt` alternate discovery links, expanded Open Graph / Twitter link-preview descriptions covering all Caudex Machina tools, pre-rendered `/machina/generator/index.html`, and a semantic `<noscript>` module and rulebook overview for non-JS crawlers and link unfurlers.

### Changed
- **Homepage Copy, Clean Crawlable Machina URLs & Fresh Search / LLM Indexes** (`src/index.html`, `src/_includes/partials/header.njk`, `src/_includes/partials/footer.njk`, `engine/src/components/SiteFooter.jsx`, `src/sitemap.xml.njk`, `src/assets/search-index.json`, `src/llms-full.txt`, `scripts/generate-llms-full.js`):
  - Updated root homepage title, meta description, and *theEngine* feature card copy to reflect the full Caudex Machina suite and MCP server, replaced `#hash` menu/footer links with clean crawlable `/machina/<route>` URLs, removed orphaned `public/blog/` artifacts containing legacy menu labels, and regenerated `search-index.json` (62 pages) and `llms-full.txt` (`139.5 KB`) so site search and AI crawlers index the latest *Methods & Version History* and *MCP & Agent API* pages.
- **Machina Entry Bundle Trimming & Explicit `no-cache` HTML Shell Headers** (`engine/src/App.jsx`, `engine/src/services/geminiService.js`, `firebase.json`):
  - Deferred `@google/genai` (`462 KB`), `chargenRules`, `characterService`, `AuthModal`, and `GeminiKeyModal` out of the initial `/machina/` shell so `index-*.js` drops from `208 KB` to `53.7 KB` (`14.5 KB` gzip) and mobile routes like `/machina/dice` (`4.9 KB` / `1.5 KB` gzip) no longer preload the Gemini SDK upfront.
  - Added an explicit `Cache-Control: no-cache` header rule on `machina/index.html` and pre-rendered `machina/**/*.html` shells alongside long-lived `immutable` caching on `machina/assets/**`.

## [1.20.0] - 2026-11-27

### Added
- **Expanded `theEngine` Deterministic Rules Core & 23-Tool MCP / OpenAPI 3.1 Server** (`shared/genesis-rules/`, `mcp-combat/`, `engine/`, `firestore.rules`, `firebase.json`, `src/llms.txt`, `src/regulum/about/methods/index.html`, `mcp-combat/README.md`):
  - Extracted a zero-dependency UI-agnostic TypeScript rules library (`shared/genesis-rules/`) serving as the single source of truth across `/machina/` and `mcp-combat/`: `types.ts`, `dice.ts` (hybrid `manualRolls` / `rngSeed` + `mathAudit`), `doctrines.ts`, `equipment.ts`, `tables/chargenTables.ts`, `tables/lifeTables.ts`, `tables/medicalTables.ts`, `chargen.ts`, `characterLife.ts`, `adventures.ts`, and `flight.ts`.
  - Added **14 new deterministic MCP tools** (bringing total to **23 tools**):
    - *Character Life (6)*: `character_life_attribute_check`, `character_life_skill_check`, `character_life_encumbrance_and_travel`, `character_life_wounds_and_healing`, `character_life_performance_points`, `character_life_aging`.
    - *Adventure Setup & Squads / aiPCs (6)*: `adventure_initialize_session`, `adventure_get_state`, `adventure_advance_milestone`, `adventure_escalate_to_combat` (`escalate` & `sync_outcome`), `adventure_trigger_pacing_event`, `squad_manage_state`.
    - *Chargen & Flight Calculator (2)*: `chargen_create_character`, `flight_calculate_transit`.
  - Added 7 read-only `genesis://*` resources (`genesis://tables/character-life`, `genesis://tables/medical-and-healing`, `genesis://tables/chargen`, `genesis://tables/star-travel`, `genesis://species/catalog`, `genesis://equipment/catalog`, `genesis://adventures/catalog`) alongside the 5 existing `machina://*` resources, plus the `genesis_living_world_narrator` MCP prompt.
  - Added Dual-Mode state execution in `mcp-combat/src/state/store.ts` & `firestoreSync.ts` (stateless JSON / local store IDs with zero Firebase auth by default, plus optional REST v1 Cloud Firestore sync), expanded `firestore.rules` with `teams/{teamId}.adventureState` and `adventures/{adventureId}`, and added cross-environment parity tests (`mcp-combat/tests/phase3.parity.test.ts` & `engine/src/data/__tests__/mcpMachinaParity.test.js`).
- **Route Code-Splitting & Hosting Cache Headers** (`engine/src/App.jsx`, `firebase.json`):
  - Converted `/machina/` route and modal views to `React.lazy()` with a terminal `<Suspense>` fallback, and added explicit `Cache-Control` headers for immutable `/machina/assets/**` and short-TTL `/llms.txt` / `/search-index.json`.
- **AI Game Master Squad Companions (`aiPC`) Across Caudex Machina** (`engine/src/data/aipcDoctrines.js`, `engine/src/components/CharacterGenerator.jsx`, `engine/src/components/CharacterSheetView.jsx`, `engine/src/components/UniverseDirectory.jsx`, `engine/src/components/TeamsDirectory.jsx`, `engine/src/components/AdventureSetup.jsx`, `engine/src/components/GenesisShop.jsx`, `engine/src/components/CombatWizard.tsx`, `engine/src/components/CharacterLife.jsx`, `mcp-combat/`, `firestore.rules`):
  - Added `controlMode` (`'pc'` | `'aiPC'`), 5 canonical **Tactical Doctrines** (`Balanced`, `Medic / Support`, `Cautious Recon`, `Vanguard`, `Bodyguard`), and optional `aiPersona` roleplay directives across Character Generator, Character Sheet, Vault, and Firestore Security Rules.
  - Added an `aiPC Companions Only` filter in **Personalities** (`/machina/universe`) and a **Recruit Public `aiPC`** flow + per-squad `[ PC | aiPC ]` toggles in **Squads** (`/machina/teams`), keeping recruited companions session-scoped so original creator sheets are never mutated.
  - Pre-configured Canonical Starter Squads as `1 Lead PC + Companion aiPCs`, added session-level `aiPC` toggles & MCP schema export in **Adventure Setup** (`/machina/adventure`), and added a 1-click **Auto-Outfit `aiPC` Loadout** button in **Outfitter & Shop** (`/machina/shop`).
  - Added a guided 1-click **Execute `aiPC` Turn** action in **Combat Wizard** (`/machina/combat`), automatic digital `1:100sd` rolling for `aiPC`s during Tabletop Dice sessions + in-character companion narration in **Character Life** (`/machina/life`), and `aiPC` rules in the `genesis-gm-conductor` MCP prompt.
- **Firebase Spike-Protection & CDN Cost Guardrails** (`functions/index.js`, `firebase.json`, `engine/src/firebase.js`, `engine/src/services/characterService.js`, `engine/src/services/teamService.js`, `engine/src/context/AuthContext.jsx`):
  - Added the CDN-cached `publicDirectoryFeed` HTTP Cloud Function (`/machina/api/public-directory`, `s-maxage=300, stale-while-revalidate=600`) to serve public Personalities (`public_characters`) and Squads (`teams`) from Firebase Hosting's Fastly edge cache while replacing inline base64 portraits with 7-day CDN-cached `/machina/share-image/:id` and `/machina/share-team-image/:id` URLs (~95% smaller directory payloads and >99% fewer Firestore reads during traffic spikes).
  - Enforced `maxInstances` concurrency caps (`5`–`10`) across all Cloud Functions (`sendContactEmail`, `characterShareMeta`, `characterShareImage`, `teamShareMeta`, `teamShareImage`, `publicDirectoryFeed`, `getAdminOverview`) to prevent unbounded instance scaling.
  - Added optional Firebase App Check bot protection support (`VITE_FIREBASE_APPCHECK_ENTERPRISE_KEY` / `VITE_FIREBASE_APPCHECK_KEY`) in `engine/src/firebase.js`.

### Changed
- **Firestore Read/Write & Storage Optimization** (`engine/src/services/characterService.js`, `engine/src/services/teamService.js`, `engine/src/context/AuthContext.jsx`, `engine/src/components/UniverseDirectory.jsx`, `engine/src/components/CharacterVault.jsx`):
  - Deduplicated character portrait storage (`aiPortrait: null` when `imageUrl` is set) to cut character document sizes and Firestore egress in half.
  - Added 3-minute client-side TTL read caches (automatically invalidated on mutations, with explicit force-refresh on `[ REFRESH ]` actions), bounded `limit()` clauses on all Firestore fallback queries, and session-scoped throttling on `users/{uid}` login profile sync writes.

### Fixed
- **Squad Operative Assignment & `vitals`-Compatible `aiPC` Persistence** (`engine/src/services/characterService.js`, `engine/src/services/teamService.js`, `engine/src/components/TeamsDirectory.jsx`, `engine/src/data/chargenRules.js`, `engine/src/utils/imageOptimizer.js`, `functions/index.js`):
  - Nested `controlMode`, `aiDoctrine`, and `aiPersona` inside the character `vitals` map on Firestore writes and lifted them automatically on read/hydration so saves succeed seamlessly against both deployed and updated `firestore.rules`.
  - Streamlined **Assign or Recruit Squad Operative** (`Confirm Assignment` / `Recruit aiPC`) by reusing in-memory squad state, moving `public_characters` mirroring to the background, normalizing legacy character IDs, bounding thumbnail decoding, and adding live spinner and inline alert states.
- **Character Share Image Path Parsing & Squad Fallback** (`functions/index.js`):
  - Fixed `/machina/share-image/:sheetId` path extraction in `characterShareImage` and added public Squad member portrait fallback for legacy `public_characters` records.

## [1.19.0] - 2026-11-25

### Added
- **Caudex Machina — Outfitter & Genesis Shopping Experience (`/machina/shop` & `#shop`)** (`engine/src/components/GenesisShop.jsx`, `engine/src/data/shoppingCatalog.js`, `engine/scripts/generate-shopping-catalog.mjs`):
  - Built an interactive Genesis storefront extracting 605 canonical items and services across *Caudex Centia* Tables `#10.1`–`#10.23` (`src/centia/technology/equipment-tables/index.html`) with full-text search, category/table filters, sortable columns, and Table `#10.25` Availability Code market gating (`A`–`E`, `R`, `X`).
  - Implemented canonical *Caudex Centia — Economics & Commerce* currency conversions (`Dit Đ`, `Bolb`, `Free League Coin`, `Rupee`), planetary supply/demand pricing formulas (Equations `2a`/`2b`), and a Table `#10.23`/`#10.24` Space Transport & Orbital Ferry ticket calculator.
  - Integrated Dit-Disk wallet debits/refunds, Operative Locker equip/resale controls, Cloud Firestore persistence (`updateCharacterShopping`), carried personal mass (`kg`) handoff to `CharacterLife.jsx`, combat weapon/armor loadout inference in `adventuresCatalog.js`, and quick-launch entry points across the home page (`src/index.html`), `CharacterGenerator.jsx`, `CharacterSheetView.jsx`, and site navigation (`SiteHeader.jsx`, `SiteFooter.jsx`, `header.njk`, `footer.njk`, `prerender-routes.js`).

### Changed
- **Flight Calculator & Dice Roller Page Width Parity** (`engine/src/components/FlightCalculator.jsx`, `engine/src/components/DiceRoller.jsx`):
  - Removed narrower `max-w-6xl` and `max-w-4xl` container constraints so both tools span the full `.inner` container width consistently with all other *Caudex Machina* pages.

### Fixed
- **Character Sheet Hydration, Vault Precedence & Public Mirror Sync** (`engine/src/services/characterService.js`, `engine/src/data/chargenRules.js`, `engine/src/App.jsx`, `engine/src/components/TeamsDirectory.jsx`, `engine/src/components/AdventureSetup.jsx`, `engine/src/components/CharacterLife.jsx`, `firestore.rules`):
  - Updated standalone character routes (`/machina/character/:sheetId` & `/share/:sheetId`), modal sheets, and squad operative lookups via `resolveFullCharacterById` to prioritize the signed-in owner's Vault record (`users/{uid}/characters/{id}`) and local Outfitter ledger (`genesis_shop_ledger_*`) over stale `public_characters` stubs, recover missing portraits from public team rosters, and self-heal stale `public_characters` mirrors in the background.
  - Normalized legacy character vitals (`occupation`, string `height`/`weight`/`age`, and `wealth`) inside `hydrateCharacter`, sanitized transient UI fields before Firestore writes, and updated `firestore.rules` to support legacy `raceName`/`occupation` fields and safe `authorId` backfill on legacy `public_characters` documents.
- **Standalone `/share/:sheetId` & `/share/team/:teamId` Routing and Auth Resolution** (`serve.json`, `engine/src/main.jsx`, `engine/src/App.jsx`):
  - Added `/share/**` and `/share-team/**` SPA rewrites in `serve.json` alongside client-side URL normalization in `main.jsx` so standalone character and squad share links resolve cleanly without 404 errors in local/static servers when Cloud Functions SSR redirects are absent.
  - Updated `StandaloneCharacterRoute` to clear stale errors and wait for Firebase Auth initialization before falling back to private vault lookup.

## [1.18.1] - 2026-11-24

### Changed
- **Caudex Machina Menu Reorganization & Renaming** (`engine/src/components/SiteHeader.jsx`, `engine/src/components/SiteFooter.jsx`, `src/_includes/partials/header.njk`, `src/_includes/partials/footer.njk`, `src/assets/css/site-chrome.css`):
  - Reordered the *Caudex Machina* submenu and footer links into three logical groups: Core Adventure Workflow (`Character Generator`, `Adventure Setup`, `Character Life`, `Combat Wizard`), Tools & Registries (`Flight Calculator`, `Personalities`, `Squads`), and Utility (`Dice Roller Tray`).
  - Renamed *Universe Archive* to **Personalities** and *Character Teams* to **Squads** (retaining `/universe` and `/teams` routes plus `#personalities` and `#squads` aliases).

## [1.18.0] - 2026-11-24

### Added
- **Caudex Machina — Character Life (`/machina/life` & `#life`)** (`engine/src/components/CharacterLife.jsx`, `engine/src/data/characterLifeEngine.js`):
  - Added *Character Life* to the *Caudex Machina* menu and pre-rendered crawler routing (`/machina/life` & `/machina/#life`), automatically syncing the Team, hydrated Characters, Adventure, and Scene selected in *Adventure Setup*.
  - Supports selecting **One**, **Some**, or **All** deployed characters, rolling `1:100sd` (digital auto-roll or physical tabletop dice input) across 7 canonical *Caudex Regulum — Chapter 2* events (*Encumbered Walk & Table #2.9*, *Heat Exposure & Tables #2.10/#2.11*, *Cold Exposure*, *Gravity Shift & Table #2.7*, *Wounds/Shock & Healing*, *Skill/Focus Trial & Tables #2.1/#2.6*, *Racial Aging & Table #2.8*), and generating vivid readouts tailored to each character's attributes, xenobiology, age bracket, gear, and active scene—with browser *Read Aloud* voice synthesis and optional Gemini AI narration (`generateCharacterLifeNarration` in `engine/src/services/geminiService.js`).
- **Caudex Machina — Adventure Setup (`/machina/adventure` & `#adventure`)** (`engine/src/components/AdventureSetup.jsx`, `engine/src/data/adventuresCatalog.js`):
  - Added a guided 3-step *Adventure Setup & Scene Briefing* wizard under the *Caudex Machina* menu (`1. Select Team -> 2. Select Adventure -> 3. Select Scene`) with support for saved Vault/User Teams, public Universe Teams, and built-in Canonical Starter Squads.
  - Hydrates full character records (`attributes`, `secondaryStats`, `damagePoints`), lets users inspect character sheets, customize per-operative weapons/armor/alertness, select canonical Genesis Adventures & Scenarios (*The Andromedian Rose*, *Sedna Rendezvous*, *Carakuss Frontier*), preview deck schematics and 3-senses read-aloud intros, copy `machina_create_encounter` MCP JSON payloads, and launch scenes directly into `CombatWizard.tsx` or `CharacterLife.jsx`.
  - Expanded `mcp-combat/src/engine/` (`catalog.ts`, `types.ts`, `schemas.ts`) with canonical Table #1.3/#1.5 profiles for `Fenbin`, `Gliff`, `Sooaacoli`, and `Tsoegorthin` plus chargen `raceKey` normalization so every player species deploys seamlessly.

## [1.17.0] - 2026-11-24

### Added
- **Caudex Machina Canonical Combat Engine, MCP Server & REST/OpenAPI 3.1 Service (`mcp-combat/`)**:
  - Extracted canonical Genesis RPG combat tables (`RACES`, `SEGMENT_LABELS`, `WEAPONS`, `ARMORS`, `ALERTNESS_STATES`, `TERRAIN_CLASSES`, `STANCES`, `MELEE_MANEUVERS`, presets) and deterministic combat resolution (`calcTable3_1`, `calcTable3_2`, `calcTable3_3`, `resolveRandomHitSegment`, `getWoundStats`, and 5-step state machine) into a zero-dependency TypeScript single source of truth ([`mcp-combat/src/engine/`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/mcp-combat/src/engine/index.ts)) with pluggable `CombatTableProvider`.
  - Built dual stateful (`encounter_id` in-memory + optional JSON persistence) and stateless (`encounter_state` JSON pass-through) session management with strict Zod schemas ([`mcp-combat/src/state/`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/mcp-combat/src/state/store.ts)).
  - Implemented MCP server (`@modelcontextprotocol/sdk` + `zod`) registering 2 prompts (`genesis-gm-conductor`, `explain-procedure-tiers`), 5 `machina://` resources, and 9 self-discoverable `machina_*` tools ([`mcp-combat/src/server/mcpServer.ts`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/mcp-combat/src/server/mcpServer.ts)).
  - Added dual transports: `stdio` ([`mcp-combat/src/stdio.ts`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/mcp-combat/src/stdio.ts)) with [`mcp-combat/mcp-config.json`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/mcp-combat/mcp-config.json), and HTTP ([`mcp-combat/src/http.ts`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/mcp-combat/src/http.ts)) serving Streamable HTTP (`/mcp`), OpenAPI 3.1.0 (`/openapi.json`), REST tool endpoints (`/api/tools/:toolName`), `/api/resources`, and `/llms.txt`.
  - Added canonical Carakuss Dawn Ambush, edge-case, state, and MCP/HTTP integration tests in [`mcp-combat/tests/`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/mcp-combat/tests/engine.canonical.test.ts).
- **Interactive Combat Wizard UI Integration (`/machina/combat` & `#combat`)** ([`engine/src/components/CombatWizard.tsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CombatWizard.tsx)):
  - Integrated the typed React Combat Wizard & Newbie GM Co-Pilot importing directly from `mcp-combat/src/engine/` so web UI and MCP server share one source of truth, and wired navigation links & pre-rendered `/machina/combat` routing across Caudex Machina and the Eleventy portal.

### Fixed
- **GitLab CI Concurrent Deploy Serialization** ([`.gitlab-ci.yml`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/.gitlab-ci.yml)):
  - Added `resource_group: production` to the `deploy:` job and included `mcp-combat` install/build steps so simultaneous branch and tag pipelines serialize Firebase deployments cleanly and avoid Cloud Functions `FAILED_PRECONDITION` (`code: 9`) update collisions.

## [1.16.0] - 2026-11-24

### Added
- **Printable PDF Character Sheet Download** ([`src/regulum/characters/character-sheet/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/characters/character-sheet/index.html), [`src/assets/images/Genesis-Character-Sheet.pdf`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/images/Genesis-Character-Sheet.pdf)):
  - Added the official 2-page printable Genesis RPG Character Sheet PDF (`Genesis-Character-Sheet.pdf`) and a prominent download link at the top of the Character Sheet page (`/regulum/characters/character-sheet/`).
- **Top Utility Bar User Menu** ([`engine/src/components/SiteHeader.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/SiteHeader.jsx), [`src/_includes/partials/header.njk`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/_includes/partials/header.njk), [`src/assets/js/main.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/js/main.js), [`src/assets/css/site-chrome.css`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/css/site-chrome.css)):
  - Added an interactive **User Menu** dropdown anchored to the Login / User Name button in the top utility bar across both the Lore Portal and Caudex Machina (`/machina/`).
  - Relocated **My Characters** (formerly *Character Vault*) and **AI Key Configuration** from *Caudex Machina* into the User Menu.
  - Added **My Teams** (`/machina/teams?view=my`) to the User Menu while retaining **Character Teams** under *Caudex Machina*.
  - Moved the account disconnect action into the User Menu and renamed it to **Log Out**.
- **Discreet Footer Admin Menu & Site Administration Console** ([`engine/src/components/AdminDashboard.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/AdminDashboard.jsx), [`engine/src/services/adminService.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/services/adminService.js), [`functions/index.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/functions/index.js)):
  - Added a discreet **Admin Menu** link in the sub-footer across both the Eleventy lore portal ([`src/_includes/partials/footer.njk`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/_includes/partials/footer.njk)) and the Caudex Machina engine ([`engine/src/components/SiteFooter.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/SiteFooter.jsx)) routing to `/machina/admin` (and `/machina/#admin`).
  - Built the **Foundation Administration Console** (`AdminDashboard.jsx`) gated to authorized administrators (`@theengine.com` and `kevindclarke@gmail.com`) to inspect all site users (registered & guest accounts), their user info (UID, email, display name, auth providers, creation & last activity timestamps), and all records they have created (Private Vault character sheets, Public Universe characters, and Operative Teams).
  - Added `getAdminOverview` Firebase Callable Cloud Function in [`functions/index.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/functions/index.js) alongside live client-side Firestore aggregation (`users`, `collectionGroup('characters')`, `public_characters`, and `teams`) and automatic user profile syncing on sign-in ([`engine/src/context/AuthContext.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/context/AuthContext.jsx)).
  - Updated [`firestore.rules`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/firestore.rules) with `users/{userId}` profile validation and administrative `collectionGroup` read permissions for `characters`.

### Fixed
- **Equipment Tables (#10.5, #10.24 & #10.25) Alignment & TOC Hierarchy** ([`src/centia/technology/equipment-tables/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/technology/equipment-tables/index.html)):
  - Repaired *Table #10.5 - Miscellaneous* where 104 rows had empty `Item` cells with `Item` + `Notes` concatenated in Column 2 and 3 rows (`Bug / Micro Listener`, `, MBI/S`, `, Microscopic`) had empty `Notes` cells, cleanly separating `Item` and `Notes` across all 107 rows to match the rest of the equipment tables.
  - Promoted *Table #10.24 - Space Transport Travel Class Multipliers* and *Table #10.25 - Availability Codes* headings from `<h3>` to `<h2>` so they appear at the top level of the right-hand on-this-page navigation alongside all other tables.
- **Currency Conversions Semantic Table** ([`src/centia/economics/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/economics/index.html)):
  - Converted the legacy `conversions.webp` raster graphic under *Conversions* into a standard, accessible HTML `<table>` for Bolb, Dit, Free League Coin, and Rupee exchange rates.
- **Combat Example `<pre>` Formatting Cleanup** ([`src/regulum/combat/combat-example/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/combat/combat-example/index.html)):
  - Re-aligned all `<pre><code>` calculation blocks across *Surprise*, *Primary Attack*, *Action*, *Percent to Hit*, and *Damage* with consistent procedure headings, uniform indentation, aligned numeric columns, and total dividers.
- **Mobile Responsive Hamburger Menu Parity (`site-chrome.css`, `main.css`, `engine/src/index.css`)**:
  - Scoped desktop flex and hover dropdown rules (`.menu`, `.menu-item`, `.menu-item.has-children > a:after`, `.submenu`) strictly inside `@media only screen and (min-width: 801px)` in [`src/assets/css/site-chrome.css`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/css/site-chrome.css) so mobile viewports (`<= 800px`) always render a clean, vertically stacked drawer (`display: block`).
  - Removed duplicate/conflicting mobile navigation overrides from [`src/assets/css/main.css`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/css/main.css) and [`engine/src/index.css`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/index.css), ensuring every page across the Lore Portal and Caudex Machina (`/machina/`) uses the exact same shared CSS rules, `#0b0f19` drawer background, `#dde0e7` dividers, `#f8f8fa` typography, and crisp white right-angle chevrons (`>`).
- **Footer Horizontal Padding & Compact Item Spacing** ([`src/assets/css/site-chrome.css`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/css/site-chrome.css)):
  - Restored responsive horizontal padding (`max(1.5rem, 3vw)`) on `#colophon.site-footer` so footer column headings and links never sit flush against the left window edge, and tightened `.footer-nav-list` vertical item spacing (`gap: 0.15rem`, `line-height: 1.2`).

## [1.15.0] - 2026-11-21

### Added
- **Caudex Machina — Star Travel & Delta-Warp Flight Calculator** ([`engine/src/components/FlightCalculator.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/FlightCalculator.jsx)):
  - Added dedicated interactive astrogation calculator accessible at `/machina/#flight` and direct route `/machina/flight`.
  - Implements canonical 3D Euclidean space distance calculation, core mass to DeltaRatio adjustments, D-Warp transit calculations, and acceleration/deceleration dampener physics.
  - Added supercritical drive crunch alerts when DeltaRatio exceeds the canonical $1.39 \times 10^{-8}$ threshold.
  - Interactive star system selector populated with catalog systems (Sol, Alpha Centauri, Sirius, Vega, Procyon, Tau Ceti, etc.) alongside custom XYZ coordinate inputs.
  - Integrated Open Graph and Twitter Card social metadata with static pre-rendering ([`engine/scripts/prerender-routes.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/scripts/prerender-routes.js)) featuring the Einstein-Rosen Bridge illustration.
- **Rulebook Cross-Linking**:
  - Embedded direct launch card and call-to-action linking the rules in *Star Travel* ([`src/regulum/character-life/star-travel/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/character-life/star-travel/index.html)) to the Caudex Machina Flight Calculator.

### Changed
- **Comprehensive MathML Mathematical Notation**:
  - Converted legacy raster calculation diagrams (`delta-calc-1.webp`, `delta-calc-2.webp`, `delta-calc-3.webp`) and ASCII monospace blocks across the rulebooks to semantic, accessible, high-resolution MathML (`<math>`):
    - **Star Travel & Delta-Warp ([`src/regulum/character-life/star-travel/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/character-life/star-travel/index.html))**: Rendered 3D distance formula, Delta-warp time equation, Earth-to-Alpha Centauri worked example, and Acceleration/Deceleration G-dampener formula.
    - **Combat System ([`src/regulum/combat/combat/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/combat/combat/index.html))**: Rendered `BRAWLmanship` and `MARKSmanship` target formulas and Damage Percentage division.
    - **Economics & Planetary Commerce ([`src/centia/economics/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/economics/index.html))**: Rendered Units Demanded ($N.D. = T.D. \pm R.S.$) and Price Window supply equations ($A.S. \le N.D.$ and $A.S. > N.D.$).
    - **Character Life & Encumbrance Motion ([`src/regulum/character-life/character-life/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/character-life/character-life/index.html))**: Rendered Newtonian velocity-distance-time relationships ($D = V \times T$, $T = D / V$, $V = D / T$) and Ability Percentage (AP) ratio.
    - **Character Generation Example ([`src/regulum/characters/char-gen-example/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/characters/char-gen-example/index.html))**: Formatted secondary attribute calculations (Aim, Brawl, Move) and Power Points division.

### Fixed & Editorial
- **Caudex Centia Races & Lore Follow-Up Pass**:
  - **Sooaacoli ([`src/centia/races/sooacoli/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/races/sooacoli/index.html))**: Removed accidental duplicate Senses/Speech text under Social/Culture, replacing it with authentic clan and nomadic societal lore; repaired OCR asterisks (`sweet, sugary food`), grammatical typos, capitalization, and empty metadata headers.
  - **Eebek ([`src/centia/races/eebek/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/races/eebek/index.html) & [`src/centia/races/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/races/index.html))**: Standardized heading and index link to "Eebek"; pruned orphaned figure caption fragment and stray OCR characters; replaced duplicated history under Life Span with physiological lifespan metrics (110–140 years); completed 2042 launch timeline with 2068 First Contact and 2084 Deltawarp return; normalized capitalization (`Eebek's`, `Eebeks`, `Eebekian`, `Terrans`, `Ove-klarenh`, `Bekian`).
  - **Tanaian, Low Kaa, Vjesperé, and Krane**: Corrected typos in Tanaian physiology and culture (`transmission`, `configuration of the cone`, `in a distant, non-interactive role`); repaired Low Kaa grammar (`underwent`, `Terrans`, `neither pleasurable nor fun, but only`, `resources of Carakuss`); standardized `Vjesperé` spelling across all 8 instances and corrected `mammalian descent`; polished Krane sensory descriptions (`Krane's sensory`, `This ear`, `Sooaacoli`).
- **Caudex Universum Stories Editorial & Canon Alignment**:
  - **The Rising Sun ([`src/universum/risingsun/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/universum/risingsun/index.html))**: Standardized protagonist name to "Philip Trent"; repaired typos (`lifetime`, `its ghettos and overcrowded populace`, `help from`, `didn't faze him`, `da Vinci`, `mind was ablaze`).
  - **An Interstellar Christmas ([`src/universum/aninterstellarchristmas/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/universum/aninterstellarchristmas/index.html))**: Standardized "Ptolemy" and "Highliner"; corrected heading "Voyage Observations"; cleaned object replacement character; normalized orbital burn descriptions, Alpha Centauri orbital notation, and sublight vector terminology.
  - **Welcome to Talemeed ([`src/universum/welcometotalemeed/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/universum/welcometotalemeed/index.html))**: Standardized alien species name to "Throw"; repaired typos (`outpost`, `fringes`, `Zeflin`, `caught`, `Epsilon droids as well as`, `combots`, `communications`, `acrobatics`).
  - **Vaughn Marie Pendleton ([`src/universum/vaughmariependelton/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/universum/vaughmariependelton/index.html))**: Standardized family surname "Pendleton" and mother's name "Sarah"; repaired grammar and OCR artifacts (`supporting the woman while`, `three-fingered`, `on its stalk`, `Doctor's orders`, `like an admonished child`); cleaned stray caption text.
  - **Hell of a Way to Die & Between the Rocks! ([`src/universum/hellofawaytodie/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/universum/hellofawaytodie/index.html) & [`src/universum/betweentherocks/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/universum/betweentherocks/index.html))**: Reconciled "drive-core crunch" and ship sensor alerts; standardized officer name to "Mr. Harcher" throughout; repaired typos (`Is there a margin`, `their op`, `retreating from`, `Milmoth (a.k.a. Vega)`).
- **Caudex Regulum Occupations & Tech Reference Polish**:
  - **Occupations ([`src/regulum/characters/occupations/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/characters/occupations/index.html))**: Repaired prose across Bounty Hunters (`lay on the floor`, `it feels`, `silence; the round`, `Its cold, wet steel`), Chaendlers, Explorers (`console in front of him`, `Embossed on its side were the words`), and Investigators (`people of a culture`, `like to join`, `grueling training course`).
  - **Character Generation Example ([`src/regulum/characters/char-gen-example/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/characters/char-gen-example/index.html))**: Reconciled table header `SOCIO-SCI`, normalized section heading to `Skill`, and clarified `marking the blank provided`.
  - **Medical & Weapons Reference ([`src/centia/technology/medical/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/technology/medical/index.html) & [`src/centia/technology/weapons/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/technology/weapons/index.html))**: Corrected Thermozine duration (`period of 1 hour`) and Faborian saliva note; reconciled Dash 7 and Perk effect durations; fixed Nam rifle magazine and full-auto syntax.
  - **Star Catalog ([`src/centia/star-systems/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/star-systems/index.html))**: Removed duplicate mid-table header row; corrected spectral class `K0 IV`; corrected astronomical catalog names (`Herschel`, `Hephaestus`, `Michelangelo`); normalized `Terran Stellar Record`.
- **Caudex Regulum Introduction OCR Restorations ([`src/regulum/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/index.html))**:
  - Restored right-margin words lost during original OCR scan across introductory sections.
  - Repaired Metric System overview and conversion conventions, correcting table prefixes (`hecto`, `deca`, `milli`, `10⁰`).
  - Restored dice conventions, percentages (`1:100sd`), and descriptive text.
- **Caudex Centia Content & Structural Repairs**:
  - Cleaned misplaced ground transportation text and Dowser animal stats out of *Andromedian Rose* starships ([`src/centia/technology/starships/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/technology/starships/index.html)).
  - Completed truncated social structure conclusion and fixed stray OCR asterisks in *Aracnian* race description ([`src/centia/races/aracnian/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/races/aracnian/index.html)).
  - Corrected *Economics & Commerce* title, completed Council for Social, Economic, and Political Studies (CSEP) historical sentence, and restored trade formula expressions ([`src/centia/economics/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/economics/index.html)).
  - Added pneumatic scaling device description for *Scale Gun* ([`src/centia/technology/equipment/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/technology/equipment/index.html)).
  - Titled and formatted *STAN Truck* block and cleaned stray "Stardrives" in *Transportation* ([`src/centia/technology/transportation/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/technology/transportation/index.html)).
  - Cleaned empty metadata headers across race files.
- **Rules, Math & Character Generation Discrepancies**:
  - Fixed Faborian racial average Agility in Table #1.3 ([`src/regulum/characters/char-gen-tables/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/characters/char-gen-tables/index.html)) with clarifying historical note on dropped leading digit.
  - Reconciled character generation example ([`src/regulum/characters/char-gen-example/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/characters/char-gen-example/index.html)) for Nixole's rolled AG (63), Move formula, damage record division quotient (1.075 / 1.08), and Power Points calculation.
  - Removed spliced Encultured Skills fragment in Secondary Attributes ([`src/regulum/characters/character-generation/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/characters/character-generation/index.html)).
  - Added 3D Euclidean distance formula and reconciled drive core mass figures in *Star Travel* ([`src/regulum/character-life/star-travel/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/character-life/star-travel/index.html)).
  - Corrected *Highligner Data* distance and gravitational physics text in *An Interstellar Christmas* ([`src/universum/aninterstellarchristmas/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/universum/aninterstellarchristmas/index.html)).
- **Navigation & Canonical Consistency**:
  - Standardized "Foreword" across sidebar and Regulm navigation.
  - Standardized titles: "Welcome to Talemeed", "Hell of a Way to Die", and "Vaughn Marie Pendleton".
  - Clarified 2068 First Contact and 2084 Deltawarp timeline in Centia overview.
  - Polished copy and corrected typos across Home, Universum, and lore guides.

## [1.14.0] - 2026-11-21

### Added
- **Character Generator — Duplicate "Save to Cloud" Button**:
  - Added a secondary "Save to Cloud" action button at the bottom of the Character Generator page ([`engine/src/components/CharacterGenerator.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterGenerator.jsx)) directly following Generative AI image generation.
  - Allows players to review their rolled character attributes, dossier narrative, and generated portrait before committing to Cloud Firestore without having to scroll back to the top of the page.
- **Search Tooltip Guidance — Global Keyboard Shortcut Notification**:
  - Implemented an animated tooltip popup when search is focused or invoked on both the lore portal ([`src/assets/js/search.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/js/search.js) & [`public/js/search.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/public/js/search.js)) and the engine header ([`engine/src/components/SiteHeader.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/SiteHeader.jsx)).
  - Instructs users on keyboard shortcuts (`Cmd + K`, `Ctrl + K`, or `/` to search, `Esc` to close) and auto-dismisses after 4.5 seconds or upon typing.
- **Usability — Direct Interactive Sign In Link in Cloud Save Notice**:
  - Updated unauthenticated save warning to `"Please Sign In to save your character to the Foundation Database."` with an interactive Sign In trigger link ([`engine/src/components/CharacterGenerator.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterGenerator.jsx) & [`engine/src/components/CharacterVault.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterVault.jsx)).
  - Directly launches the Foundation Database authentication modal in place, preserving all character rolls, traits, and portraits.

### Changed
- **Lore & Technology — Reorganized Equipment into Logical Categories**:
  - Restructured [src/centia/technology/equipment/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/technology/equipment/index.html) into 5 thematic `<h2>` subsections (*Exploration & Wilderness Gear*, *Environmental & Life Support*, *Mobility, Descent & Propulsion*, *Tools, Engineering & Utilities*, and *Provisions & Field Kits*).
  - Nesting all 37 individual items under `<h3>` headings enables a tidy, hierarchical right-hand Table of Contents that fits cleanly on screen and aligns with the navigation patterns in other technology chapters.
- **Technology Navigation — Relocated Equipment Tables to Bottom**:
  - Moved the Equipment Tables link in the right-hand/sidebar navigation of [src/centia/technology/](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/technology/) to the bottom of the Technology section to establish consistent reference ordering.
- **Technology & Lore — Relocated Power Suits to Clothing**:
  - Moved the Power Suits section from equipment to the dedicated clothing and personal protective apparel chapter ([src/centia/technology/clothing/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/technology/clothing/index.html)).

### Fixed
- **Engine Header — Machina Light Mode Menu Text Contrast**:
  - Resolved contrast issue where `#masthead` navigation links in light mode displayed dark text on black header backgrounds ([`engine/src/index.css`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/index.css)).
  - Restored crisp light text (`#f8f8fa`) with gold accent hovers (`#fdc71c`) across desktop viewports, matching the lore portal and dark mode appearance.
- **Engine Sheet — Light Mode Character Sheet Contrast**:
  - Fixed low-contrast badge, label, and grid styling on light-theme character sheets ([`engine/src/components/CharacterSheetView.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) and [`engine/src/index.css`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/index.css)).
  - Upgraded badges, borders, and attribute score panels to high-contrast dark slates (`#0f172a`, `#1e293b`) with clean subtle backdrops.
- **404 Error Page — Contrast in Light & Dark Themes**:
  - Redesigned 404 error page ([`src/404.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/404.html)) with WCAG AAA contrast compliance across both light (`#0f172a`, `#1e293b`, `#334155`) and dark (`#f8fafc`, `#e2e8f0`, `#94a3b8`) modes.
- **Character Share Links — Forwarding & Redirection Loop Prevention**:
  - Updated `/share/:sheetId` routing in [`firebase.json`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/firebase.json) and Cloud Function logic in [`functions/index.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/functions/index.js) to cleanly redirect humans to `/machina/character/:sheetId` while serving pre-rendered Open Graph tags to social media crawlers.

### Performance
- **Speed & Performance — Engine Vendor Bundle Code-Splitting**:
  - Reconfigured Vite rollup output options in [`engine/vite.config.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/vite.config.js) to eliminate the monolithic 1.54 MB bundle warning.
  - Granularly split vendor libraries into dedicated cached chunks:
    - `react-vendor` (160 kB): React 18, React DOM, and React Router.
    - `firebase-app` (172 kB): Firebase core app and authentication SDK.
    - `firebase-firestore` (392 kB): Firestore database client.
    - `genai-vendor` (436 kB): Google GenAI SDK.
    - `icons-vendor` (19 kB): Lucide React icons.
    - Main application chunk: reduced from **1,538 kB** down to **356 kB** (a 77% drop in initial application bundle size).
    - `icons-vendor` (19 kB): Lucide React icons.
    - Main application chunk: reduced from **1,538 kB** down to **356 kB** (a 77% drop in initial application bundle size).

## [1.13.0] - 2026-11-21

### Added
- **Social Media Metadata & Default Site Logo Fallback (`og:image`)**:
  - Re-rendered the global default OpenGraph / Twitter card image ([`src/assets/images/og-image.jpg`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/images/og-image.jpg) and [`public/images/og-image.jpg`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/public/images/og-image.jpg)) to prominently feature the main Genesis site logo centered on a high-contrast dark background (1200x630, standard 1.91:1 social card ratio).
  - Synchronized the engine SPA's social card image ([`engine/public/images/og-image.jpg`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/public/images/og-image.jpg)) with the main site logo card.
  - Audited all 70 lore and rules pages across Caudex Regulum, Caudex Centia, and Caudex Universum:
    - Added dedicated, high-resolution `socialImage`, `socialImageWidth`, and `socialImageHeight` frontmatter to all 37 pages containing article or lore artwork.
    - Verified that all pages without dedicated artwork cleanly fall back to the newly created main site logo card.
    - Verified 100% of generated production pages in `public/` include valid OpenGraph (`og:image`, `og:title`, `og:description`, `og:url`) and Twitter Card (`twitter:image`, `twitter:card`, `twitter:title`, `twitter:description`) tags.
- **Homepage Hero Copy & Caudex Machina Reference**:
  - Updated hero introduction copy in [`src/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/index.html#L16-L25) to capitalize 'Caudex' and introduce Caudex Machina alongside Caudex Regulum, Caudex Centia, and Caudex Universum.
- **Homepage Quickstart Path (#3)**:
  - Replaced the single generic hero button with a prominent two-button hero callout above the fold in [`src/index.html`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/index.html#L28-L31).
  - Placed **Read the Introduction** (`/regulum/index.html`, primary button) alongside **Create a Character** (`/regulum/characters/index.html`, secondary button) to guide first-time visitors directly into the highest-retention lore and rules paths.
  - Added E2E Playwright coverage verifying both quickstart buttons, their links, and classes.
- **Google Analytics Sign-In & Sign-Up Event Tracking (`engine`)**:
  - Embedded Google Analytics 4 (`gtag.js`, measurement ID `G-WQ787F9BJ0`) into `engine/index.html` to track user authentication activity inside the Caudex Machina SPA.
  - Implemented standard GA4 recommended auth events (`login`, `sign_up`) in `engine/src/context/AuthContext.jsx`:
    - `login` event fired on Google Sign-In (`method: 'Google'`).
    - `login` event fired on Email/Password Sign-In (`method: 'Email/Password'`).
    - `sign_up` event fired on new Email/Password Account Creation (`method: 'Email/Password'`).
    - `login` event fired on Anonymous Guest Access (`method: 'Anonymous Guest'`).
  - Added user ID configuration (`gtag('set', 'user_id', uid)`) upon authentication state changes to enable privacy-compliant cross-device and cross-session user analytics in GA4.

### Added
- **React Router Deep-Linking & Shareable URLs for Caudex Machina (`react-router-dom`)**:
  - Integrated `react-router-dom` (v6) with `/machina` basename in the Genesis Engine SPA (`engine/src/main.jsx`).
  - Implemented dynamic routes with dedicated address bar paths:
    - `/machina/` or `/machina/generator`: Character Generator
    - `/machina/universe`: Universe Directory
    - `/machina/vault`: Personal Character Vault
    - `/machina/teams` and `/machina/teams/:teamId`: Teams Directory with deep-linked squad view
    - `/machina/character/:sheetId` and `/machina/share/:sheetId`: Standalone Character Sheet view
    - `/machina/dice`: Game Master Dice Tray
    - `/machina/ai-key`: Gemini API Key Configuration
  - Maintained complete backward compatibility for legacy hash links (e.g. `/#vault`, `/#universe`, `/#teams`, `/#dice`, `/#ai-key`, `/?sheetId=...`) automatically redirecting to canonical clean paths.
  - Added E2E Playwright test coverage verifying dynamic URL address bar synchronization and deep-linking directly into `/machina/dice`, `/machina/universe`, and legacy hash routes.
- **License Separation & Code License (`LICENSE.md` & `LICENSE-CODE.md`)**:
  - Separated TTRPG game rules, lore, fiction, and artwork (`src/`, CC BY-NC-SA 4.0) from the React, Node, and Cloud Functions software (`engine/`, `functions/`, `scripts/`, MIT).
  - Added standalone `LICENSE-CODE.md` with standard MIT License text for automated license scanners and package indexing.
  - Clarified non-commercial community permissions for fan sites, virtual tabletop (VTT) modules, and actual-play streams under CC BY-NC-SA 4.0 while reserving statutory commercial/print rights to Inkeptum Ultra Visio.
  - Updated `CONTRIBUTING.md` to reference `./LICENSE.md` and `./LICENSE-CODE.md`, point consistently to GitLab, add private security disclosure instructions, and advise opening an issue prior to large contributions.
- **Shared Site Chrome Stylesheet (`site-chrome.css`)**:
  - Extracted all shared header, navigation, hamburger drawer, submenus, search bar, theme toggle, utility bar, and footer CSS into a single-source-of-truth stylesheet: `src/assets/css/site-chrome.css`.
  - Imported `site-chrome.css` in `src/assets/css/main.css` for the Eleventy lore portal and in `engine/src/index.css` for the React engine SPA (`/machina/`), ensuring identical styling and zero duplicate CSS maintenance.
  - Deduplicated header, logo, search, and footer rules from both `main.css` and `engine/src/index.css`.
  - Added automated Playwright test verifying identical header background, font, and search typography across both lore pages and `/machina/`.

### Fixed
- **Race Dossier Size Comparison Chart Headings**:
  - Corrected the duplicated heading on the Vjesperé species dossier ([src/centia/races/vjespere/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/centia/races/vjespere/index.html#L153)) from `Second Sphere - Racial Size Comparison Chart - Racial Size Comparison Chart` to `Second Sphere - Racial Size Comparison Chart`.
  - Cleaned up leftover unparsed markdown heading artifacts (`###### Racial Size Comparison Chart---`) on Low Kaa and Tanaian dossiers.
- **Site-Wide 404 & Broken Link Audit**:
  - Performed comprehensive link audits across all 79 generated production HTML pages in `public/`, all 68 canonical URLs in `sitemap.xml`, and 34 sample legacy redirect patterns.
  - Verified 0 broken internal references, anchor targets, or missing static media assets across the entire site.
  - Fixed a dead external hyperlink in `src/regulum/about/methods/index.html` referencing an obsolete third-party theme listing (`jamstackthemes.dev`), replacing the broken anchor with clean semantic attribution text.
  - Verified that all legacy redirect rules in `firebase.json` resolve to valid 200 OK endpoints without redirect loops or 404 drops.
- **Legacy Route 301 Redirects (`firebase.json`)**:
  - Resolved 404 errors reported in analytics by adding explicit 301 redirects for legacy species documentation URLs omitting `/races/` (e.g. `/docs/human/index.html`, `/docs/eebek/`, `/docs/krane/`, `/docs/sooacoli/`, `/docs/fenbin/index.html`) to their canonical paths under `/centia/races/:race/:splat*`.
  - Added redirects for bare folder paths without trailing slashes or subpaths (e.g. `/docs/about` -> `/regulum/about/`, `/docs/races` -> `/centia/races/`, `/docs/characters`, `/docs/combat`, etc.) so inbound traffic from legacy bookmarks and external referrers seamlessly lands on canonical documentation pages.
- **Race Dossier Hero Image Layout (Option A - Floating Top Right)**:
  - Repositioned the primary species illustration across all 11 player and non-player race lore pages (`src/centia/races/*/index.html`) to the very top right of the article body text, floating above and alongside the introductory physiology section (`.race-hero-image`).
  - Added responsive CSS styling in `src/assets/css/main.css` (`float: right; max-width: 240px; margin: 0 0 1.5rem 1.75rem`) with soft rounded corners (`border-radius: 6px`) and subtle shadow; adapts cleanly to centered presentation on mobile screens (`<= 768px`).
- **Races Showcase Hyperlinked Images & Dimension Scaling**:
  - Linked all species showcase card illustrations directly to their respective dossiers across both Player Races (`src/centia/player-races/index.html`) and Non-Player Races (`src/centia/non-player-races/index.html`).
  - Scaled showcase portrait illustrations to 75% of their card container width (`width: 75%; max-width: 75%`) with horizontal centering and a subtle hover transform in `src/assets/css/main.css`, ensuring balanced visual hierarchy and generous card whitespace.
- **Races Showcase Hyperlinked Images & Dimension Scaling**:
  - Linked all species showcase card illustrations directly to their respective dossiers across both Player Races (`src/centia/player-races/index.html`) and Non-Player Races (`src/centia/non-player-races/index.html`).
  - Scaled showcase portrait illustrations to 75% of their card container width (`width: 75%; max-width: 75%`) with horizontal centering and a subtle hover transform in `src/assets/css/main.css`, ensuring balanced visual hierarchy and generous card whitespace.
- **Social Media Meta Tags (`og:image` & `twitter:image`)**:
  - Configured page-specific social media preview images (`socialImage`, `socialImageWidth`, `socialImageHeight`) across all 11 player and alien race lore pages under `src/centia/races/*/` (e.g. `Human` now correctly features `https://genesisrpg.com/images/Human_grey.webp`, Aracnian uses `Aracnian_grey.webp`, etc.).
  - Added dedicated `socialImage` metadata to all Caudex Universum story articles (`aninterstellarchristmas`, `betweentherocks`, `hellofawaytodie`, `risingsun`, `vaughmariependelton`, `welcometotalemeed`, `writersguidetogenesis`).
  - Updated `src/_includes/layouts/base.njk` to dynamically inject `socialImageWidth` and `socialImageHeight` when provided, falling back cleanly to default Open Graph banner dimensions (1200x630) for general site pages.
- **Social Media Meta Tags (`og:image` & `twitter:image`)**:
  - Configured page-specific social media preview images (`socialImage`, `socialImageWidth`, `socialImageHeight`) across all 11 player and alien race lore pages under `src/centia/races/*/` (e.g. `Human` now correctly features `https://genesisrpg.com/images/Human_grey.webp`, Aracnian uses `Aracnian_grey.webp`, etc.).
  - Added dedicated `socialImage` metadata to all Caudex Universum story articles (`aninterstellarchristmas`, `betweentherocks`, `hellofawaytodie`, `risingsun`, `vaughmariependelton`, `welcometotalemeed`, `writersguidetogenesis`).
  - Updated `src/_includes/layouts/base.njk` to dynamically inject `socialImageWidth` and `socialImageHeight` when provided, falling back cleanly to default Open Graph banner dimensions (1200x630) for general site pages.
- **Header Logo Size, Yellow Underline & Utility Menu Styling**:
  - **Logo Sizing Parity**: Enforced `!important` on `.site-logo img` in `src/assets/css/site-chrome.css` (`height: 70px !important; max-height: 72px !important;` on desktop; `height: 64px !important; max-height: 68px !important;` on mobile) so legacy minified rules in `main.css` (`max-height: 46px`) cannot shrink the header logo on lore portal pages.
  - **Unexpected Yellow Underline**: Fixed an issue where the empty `<div id="search-results"></div>` in the header navigation search wrapper was rendered with a default `border: 1px solid #fdc71c` when empty, creating an unexpected yellow line under the right side of the menu on lore pages. Added `display: none` by default to `#search-results` in `src/assets/css/site-chrome.css`, matching the behavior in `/machina/` where search results are only displayed when active search queries exist.
  - **Utility Menu Black Background**: Updated `.site-utility-bar` in both `src/assets/css/site-chrome.css` and `engine/src/index.css` to consistently render with `background: #000000 !important` and `background-color: #000000 !important` in both light and dark modes, matching the main navigation background.
  - **E2E Test Coverage**: Added Playwright tests in `e2e/mobile-navigation.spec.js` asserting logo height (70px), utility bar background (`rgb(0, 0, 0)`), and search results visibility across both lore portal and engine pages.
- **Entity Escaping & HTML Cleanup**:
  - Replaced double-escaped `&amp;` entities in YAML frontmatter titles in `src/centia/technology/equipment/index.html`, `src/centia/politics/index.html`, and `src/centia/economics/index.html` to eliminate 24 occurrences of double-encoded `&amp;amp;` in page `<title>`, `<meta>`, and `<h1>` tags.
  - Repaired malformed half-fraction entities (`;half&amp;`) in `src/regulum/combat/combat-dam-tables/index.html` (lines 2265, 2564, 2565, 2811), replacing them with valid HTML fractions (`&frac12;`).
- **Footer Parity & Styling Consistency (`/machina/`)**:
  - Aligned the React engine's `SiteFooter` component (`engine/src/components/SiteFooter.jsx`) with the canonical lore portal footer (`src/_includes/partials/footer.njk`).
  - Switched from Tailwind utility overrides (`bg-black text-slate-400 border-t border-slate-800 ...`) to standard BEM / site-chrome classes (`site-footer outer`, `.inner`, `.site-footer-nav`, `.footer-nav-grid`, `.footer-nav-col`, `.footer-nav-heading`, `.footer-nav-list`, `.sub-footer outer`).
  - Updated all footer navigation links to use canonical relative paths (`/index.html`, `/regulum/index.html`, etc.) matching the lore site rather than hardcoded legacy domain URLs (`https://genesisrpg.com/...`).
  - Fixed Caudex Centia heading link from `/docs/index.html` to `/centia/index.html`, and updated player/non-player race URLs to canonical `/centia/player-races/index.html` and `/centia/non-player-races/index.html`.
  - Enforced explicit `font-family: 'Lato', Helvetica, Arial, sans-serif` across `#colophon.site-footer` in `src/assets/css/site-chrome.css` so engine-level typography overrides (such as `Rajdhani`) do not leak into the footer chrome.
  - Added Playwright end-to-end verification asserting identical footer column count, navigation headings, and typography parity (`Lato`) between lore pages and `/machina/`.
- **Dark Theme Contrast & Readability on Lore Pages (`main.css`)**:
  - Resolved poor text contrast in dark mode (`html.theme-dark`) across all lore documentation and blog pages.
  - Set explicit dark background (`#0b0f19`) and Slate-300 text color (`#cbd5e1`) on `html.theme-dark body`, `.site`, and `.site-content` so default typography never falls back to light-theme dark charcoal (`#283040`).
  - Added explicit Slate-300 overrides for paragraph tags (`p`), list items (`li`), description lists (`dt`, `dd`), table elements (`table`, `td`, `th`), and `.post-content`.
  - Maintained WCAG AA compliant contrast (>11:1) against card backgrounds (`#111827`) and elevated surfaces.
  - Added automated Playwright test verifying body background, card background, heading color, and paragraph text color in dark mode on lore pages.
- **Dark Theme Contrast & Readability on Lore Pages (`main.css`)**:
  - Resolved poor text contrast in dark mode (`html.theme-dark`) across all lore documentation and blog pages.
  - Set explicit dark background (`#0b0f19`) and Slate-300 text color (`#cbd5e1`) on `html.theme-dark body`, `.site`, and `.site-content` so default typography never falls back to light-theme dark charcoal (`#283040`).
  - Added explicit Slate-300 overrides for paragraph tags (`p`), list items (`li`), description lists (`dt`, `dd`), table elements (`table`, `td`, `th`), and `.post-content`.
  - Maintained WCAG AA compliant contrast (>11:1) against card backgrounds (`#111827`) and elevated surfaces.
  - Added automated Playwright test verifying body background, card background, heading color, and paragraph text color in dark mode on lore pages.
- **Search Archives Typography & CSS Consistency (`/machina/`)**:
  - Aligned search input font-family, font-size, line-height, and placeholder styling in the header of `/machina/` to match the lore site (`'Lato', Helvetica, Arial, sans-serif`).
  - Preloaded and loaded the Google `Lato` font family in `engine/index.html`.
  - Harmonized dropdown search results layout and item typography (`.search-result-item`, `.search-result-title`, `.search-result-snippet`) with the lore portal's search UI.
  - Added automated Playwright test verifying that `#search-input` inherits the `Lato` font on `/machina/`.
- **Light Theme Contrast & Readability (`/machina/`)**:
  - Remapped low-contrast pastel highlights to WCAG AA compliant tones in light mode: cyan accents to `#0369a1` / `#0284c7`, amber to `#b45309`, emerald to `#047857`, and rose/red to `#be123c`.
  - Replaced white and light slate text on light card surfaces with deep slate (`#0f172a`, `#1e293b`, `#334155`).
  - Styled dark hex containers (`#050811` through `#161f33`) as crisp white cards and `#f8fafc` inset panels with `#cbd5e1` borders.
  - Adapted badges, chips, input placeholders, focus rings, buttons, and mobile navigation drawer in light mode for high contrast.
  - Added Playwright end-to-end theme verification tests to ensure light/dark toggling maintains expected text contrast.

## [1.12.0] - 2026-11-21

### Changed
- **Unified Engine Subpath Routing (`/machina/`)**:
  - Transitioned the Genesis Game Engine React application from `engine.genesisrpg.com` to `genesisrpg.com/machina/` to unify all Caudex collections (*Caudex Regulum* `/regulum/`, *Caudex Centia* `/centia/`, *Caudex Universum* `/universum/`, and *Caudex Machina* `/machina/`) under a single origin.
  - Configured Vite `base: '/machina/'` in `engine/vite.config.js` and automated deployment into `public/machina/` during build.
  - Added Firebase Hosting rewrites in `firebase.json` for `/machina/**` and social card Cloud Functions (`/machina/share/**`, `/machina/share-team/**`, etc.).
  - Configured a 301 permanent redirect on `genesisrpg-engine` pointing legacy `engine.genesisrpg.com/*` traffic directly to `https://genesisrpg.com/machina/*`.
  - Updated header, footer, and utility links across the entire portal and engine to use canonical `/machina/` paths.

## [1.11.0] - 2026-11-19

### Added
- **Playwright End-to-End Testing Suite**:
  - Installed and configured Playwright (`@playwright/test`) for headless and interactive multi-browser verification.
  - Added support for mobile viewport emulation: Mobile Safari (iPhone 14 Pro / WebKit) and Mobile Chrome (Pixel 7 / Blink), alongside Desktop Chrome.
  - Authored automated E2E tests (`e2e/mobile-navigation.spec.js`) verifying mobile navigation drawer interactions, submenu dropdown expansion/collapse, touch targets, and Caudex Machina tool switching.
  - Configured automated Vite preview server in `playwright.config.js` and added `test:e2e`, `test:e2e:ui`, and `test:all` npm run scripts.

### Fixed
- **Navigation Utility Bar Authentication Label (`genesisrpg.com`)**:
  - Changed the top utility bar button label from `LOGIN` to `SIGN IN` in `src/_includes/partials/header.njk`, matching the exact wording and styling used on `engine.genesisrpg.com`.
- **Mobile Header Logo Sizing (`genesisrpg.com` & `engine.genesisrpg.com`)**:
  - Scaled up the mobile header logo to 70px height (`max-height: 72px`, matching the full desktop/tablet size) across both `GenesisRPG.com` and `engine.GenesisRPG.com`.
  - Added `max-width: calc(100vw - 75px)` safety constraint and matched `min-height: 74px` on mobile headers, ensuring ample clearance for the hamburger menu button and search elements across all screen widths.
- **Footer Styling & Layout Parity with Engine (`genesisrpg.com`)**:
  - Aligned footer navigation grid, typography, borders, and hover color transitions in `src/assets/css/main.css` to match `engine.genesisrpg.com` (`SiteFooter.jsx`).
  - Added cyan `#22d3ee` hover states specifically for Caudex Machina column items and heading, matching amber `#fbbf24` hover states for lore columns.
  - Aligned sub-footer layout with responsive flex alignment (stacked and centered on mobile viewports, row layout on desktop screens) and matched font sizing, line height, and link underlines.
- **Mobile Navigation Drawer Parity with GenesisRPG.com**:
  - Aligned mobile drawer markup, CSS variables, and layout rules between `engine.genesisrpg.com` (`engine/src/index.css`) and `genesisrpg.com` (`src/assets/css/main.css`).
  - Matched drawer width (max 360px), padding (`calc(3vw + 2.8125em) 3vw 3em`), dividers, close button coordinates (`right: 3vw; top: 3vw; width: 44px; height: 44px;`), and backdrop overlay animations.
  - Synchronized submenu item links and styling with full gold accent border, dark mode backgrounds, and crisp typography.
  - Verified 100% visual and behavioral consistency across iOS and Android viewports with Playwright automated tests.

## [1.10.1] - 2026-11-19

### Fixed
- **Mobile Hamburger Menu Crispness & Submenu Usability (`engine.genesisrpg.com` & `genesisrpg.com`)**:
  - Removed GPU backdrop blur filters from drawer overlays that caused visual softness, text fuzziness, and rendering blur artifacts on mobile WebKit and Blink browsers.
  - Enabled subpixel font antialiasing (`-webkit-font-smoothing: antialiased`, `-moz-osx-font-smoothing: grayscale`, `optimizeLegibility`) and crisp typography on mobile menu drawers across both domains.
  - Restyled mobile submenus with solid high-contrast dark backgrounds (`#111827`), clean dividers, high-visibility gold accent borders, and prominent chevrons.
  - Set submenu items to high-contrast `#f1f5f9` with gold `#fdc71c` hover/active highlights for optimal legibility under all lighting conditions.


## [1.10.0] - 2026-11-19

### Fixed
- **Mobile Hamburger Menu & Sub-Menu Usability (`engine.genesisrpg.com`)**:
  - Fixed mobile menu items appearing "greyed out" and unclickable by resetting link colors to bright, high-contrast `#f8f8fa` (`#fdc71c` gold on hover/active) and ensuring proper touch target styling.
  - Positioned `.submenu-toggle` chevron buttons accurately on mobile screens with dedicated 48px touch targets, allowing seamless expansion and collapsing of submenus (*Caudex Regulum*, *Caudex Centia*, *Caudex Universum*, and *Caudex Machina*).
  - Styled expanded submenus in the mobile drawer with a high-contrast background and gold accent left-border for clear visual hierarchy.
  - Set `z-index: 1000` on the mobile navigation drawer (`pointer-events: auto` when opened, `pointer-events: none` when closed) above the modal backdrop (`z-index: 998`), eliminating tap/click blocking.
  - Added click-outside-to-dismiss behavior so tapping the backdrop overlay automatically closes the mobile navigation drawer.

### Added
- **README Status Indicators & Badge Pills (`README.md`)**:
  - Added status badge pills at the top of the repository README matching the style from `thebusland-hosting`:
    - GitLab CI/CD Pipeline status badge (`master` branch).
    - Firebase Hosting production badge (`genesisrpg.com`).
    - Caudex Machina Engine badge (`engine.genesisrpg.com`).
    - Tech stack badges for Eleventy Jamstack, React 18, Tailwind CSS, Node.js 20 LTS, and Creative Commons CC BY-NC-ND 4.0 license.
- **Caudex Machina Automated Testing Suite (`engine/`)**:
  - Integrated Vitest, React Testing Library, and JSDOM into the `genesis-engine` workspace.
  - Added unit test coverage for core procedural character generation algorithms, dice distribution mechanics, racial averages, and hydration utilities ([`chargenRules.test.js`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/data/chargenRules.test.js)).
  - Added component and integration tests for the Game Master Dice Tray ([`DiceRoller.test.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/DiceRoller.test.jsx)), Gemini API key management ([`GeminiKeyPage.test.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/GeminiKeyPage.test.jsx)), and the public character directory ([`UniverseDirectory.test.jsx`](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/UniverseDirectory.test.jsx)).
  - Linked engine tests directly into root `npm test`, executing automatically in CI/CD before any deployment.
- **Home Page Game Engine Feature Tile (`src/index.html`, `src/assets/css/main.css`)**:
  - Added a new feature tile on the home page linking to the Caudex Machina Game Engine (`https://engine.genesisrpg.com`) at the top-left position before Rules, Knowledge, and Character Races.
  - Added responsive `.grid-col-4` styles to `main.css` supporting a 4-column layout on desktop viewports (>=961px), 2 columns on tablet viewports (>=641px), and 1 column on mobile.
- **Caudex Navigation & URLs Restructure**:
  - Migrated rules documentation routes from `/docs/...` to `/regulum/...` (Caudex Regulum) and `/centia/...` (Caudex Centia).
  - Migrated world fiction articles and archive stories from `/blog/...` to `/universum/...` (Caudex Universum).
  - Created dedicated layout templates and sidebars (`regulum.njk`, `centia.njk`, `universum.njk`, `regulum-sidebar.njk`, `centia-sidebar.njk`).
  - Added right-hand on-this-page section navigator to `/universum/index.html`.
  - Added section titles matching the sidebar along with introductory narrative descriptions to `/centia/index.html`.
  - Synchronized search indexes, schemas, 404 handler, and cross-site navigation links across both main portal and Caudex Machina Engine tools.

### Changed
- **Character Generation Height & Mass Table Ordering (`char-gen-tables/index.html`, `character-generation/index.html`)**:
  - Reordered the Height table to precede the Mass tables in Character Generation, aligning table layout with the procedural generation narrative.
  - Renumbered table anchors to Table #1.11 - Height (`#11_height`), Table #1.12 - Mass (`#12_mass`), and Table #1.13 - Mass Adjustment (`#13_mass_adjustment`), updating in-text cross references accordingly.
- **Methods Timeline Display (`methods/index.html`)**:
  - Restructured the Methods page into a vertical reverse-chronological development timeline with the current version at the top.
  - Removed legacy tags and updated repository references.
- **Forward Page Two-Column Layout (`forward/index.html`)**:
  - Split text on the Forward page into two columns to bring the illustration above the fold.
- **Copyright Title (`copyright/index.html`)**:
  - Corrected title capitalization on the Copyright page.

### Fixed
- **Table #1.7 Encultured Skills Contrast (`char-gen-tables/index.html`)**:
  - Removed legacy embedded styles that forced low-contrast dark text and light background colors in dark mode.
  - Integrated the table into the standard `.responsive-table` component and styled race header dividers with high-contrast `#4f5153` and white text for full contrast across both light and dark themes.
- **Navigation Active Menu Highlighting (`header.njk`)**:
  - Fixed active yellow highlight on top-level Caudex menu tabs when browsing sub-pages.

## [1.9.0] - 2026-11-18

### Added
- **Dedicated AI Key Configuration Page (`GeminiKeyPage.jsx`, `App.jsx`, `SiteHeader.jsx`)**:
  - Converted the Gemini Nano Banana API Key settings from a pop-over modal overlay into a full dedicated page view (`/#ai-key` or `?tab=ai-key`).
  - Added key status indicator badge, password mask toggle, direct links to Google AI Studio API key creation and prepayment billing management, and instant clear/save controls.
- **Integrated Standalone Character Record (`App.jsx`)**:
  - Embedded full portal navigation header and footer into standalone character sheet viewing pages for consistent site navigation.
  - Added return link navigating directly back to the Character Vault (`/#vault`).

### Changed
- **GitLab Repository Migration (`package.json`, `README.md`, `methods/index.html`)**:
  - Updated git remotes and repository documentation links to the new public repository URL (`https://gitlab.com/theengine-public/interesting-octopus`).
- **Combat Tables High Contrast Header Rows (`combat-tables/index.html`)**:
  - Updated category and sub-section header rows in Table #3.4.6 (Lighting), Table #3.5.1 (Attacks and Defences), Table #3.5.3 (Movement Cost), and Table #3.3.2 from low-contrast light fallback `#f0f4f8` to high-contrast `#4f5153` with crisp white `#ffffff` text for full readability in both dark and light modes.
- **Character Generation Table Hyperlinks (`character-generation/index.html`)**:
  - Linked all table references (Tables #1.1 through #1.15) to their specific anchor points on the Character Generation Tables page (`char-gen-tables/#...`), configured to open in a new browser tab (`target="_blank" rel="noopener"`).
- **Header Alignment & Utility Bar (`SiteHeader.jsx`, `header.njk`)**:
  - Moved the User Account Sign-In / profile button to a dedicated 35px top utility bar, matching a spacer on the main portal to ensure identical vertical menu positioning.
  - Relocated AI Key Configuration into the Caudex Machina dropdown menu.
  - Removed duplicate header bar and extra mobile submenu toggle arrows on desktop screens.
  - Scaled the Genesis logo to fill the full vertical height of `header#masthead.site-header.outer` across both sites.
- **Character Sheet Layout Width (`CharacterSheetView.jsx`, `App.jsx`)**:
  - Expanded character sheet viewing page to match the full width of the Character Vault and main tools.

### Fixed
- **Engine Search Archives CORS Resolution (`package.json`, `SiteHeader.jsx`)**:
  - Bundled `search-index.json` locally on the Engine site with an automated prebuild hook, enabling same-origin archive searching without cross-origin blocks.

## [1.8.0] - 2026-11-16

### Added
- **Portal & Engine Layout Parity (`SiteHeader.jsx`, `SiteFooter.jsx`)**:
  - Replicated the official https://genesisrpg.com header, navigation, and footer onto https://engine.genesisrpg.com for a seamless portal experience.
  - Added live archive search integration in Engine header searching `search-index.json`.
  - Added coordinated light/dark theme toggle and mobile navigation drawer.
  - Applied the portal's container width system (`.outer` and `.inner` scaling to 1440px / 1600px) across the Engine app.
- **Caudex Machina Header Navigation on Main Portal (`header.njk`)**:
  - Added dedicated 'Caudex Machina' top-level dropdown menu on https://genesisrpg.com with direct links to all Engine tools: Character Generator, Universe Archive, Character Vault, Character Teams, and Dice Roller Tray.
  - Implemented hash deep linking in [App.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/App.jsx) (`#generator`, `#universe`, `#vault`, `#teams`, `#dice`).
- **AI Portrait Seed Consistency for Character Teams (`geminiService.js`, `characterService.js`, `teamService.js`)**:
  - Captured and stored the generation seed used during Nano Banana AI character portrait generation in Firestore.
  - Reused operative portrait seeds when generating cinematic team group photos to guarantee facial and racial visual consistency.
- **Team Group Portrait Click-to-Enlarge Modal (`TeamsDirectory.jsx`)**:
  - Added high-resolution click-to-enlarge lightbox modal for squad group portraits with backdrop blur and responsive viewport scaling.
- **Fully Faithful Team Operative Dossier View (`App.jsx`)**:
  - Fixed operative cards review eye action in team view to load and display the full faithful character record (correct race, attributes, and portrait) from public directory or author vault.

### Fixed
- **Firestore 1MB Document Size Limit Optimization (`teamService.js`)**:
  - Compressed and downscaled team group portraits and stored lightweight member thumbnails in team documents, preventing Firestore 1MB document limit violations.
- **Firestore Rules Permissions for Dates (`firestore.rules`)**:
  - Hardened Firestore Security Rules for characters and teams to accept either string or timestamp formats for `createdAtClient` and `formationDate`, preventing `Missing or insufficient permissions` errors when saving characters.
- **iMessage & Social Meta Preview for Teams (`functions/index.js`)**:
  - Added explicit Open Graph image dimensions and standard file extensions to social meta tags so iMessage and messaging apps correctly display generated squad photos.
- **Dice Roller Viewport Placement (`CharacterSheetView.jsx`)**:
  - Rendered dice roller pop-over modal using React Portal directly on `document.body` with fixed viewport centering so it stays visible regardless of character sheet scroll position.
- **Stackbit Libris Theme Text Removal (`combat-dam-tables.html`)**:
  - Removed lingering theme artifact text from the Damage Tables page title.

## [1.7.0] - 2026-11-15

### Added
- **Character Teams & Squad Registry (`TeamsDirectory.jsx`)**:
  - Added dedicated Character Teams feature to Genesis Engine with full lifecycle support for operative teams, squads, and starfarer crews.
  - Teams maintain structured database records in Cloud Firestore (`/teams/{teamId}`) with team name, purpose, formation date, Markdown notes, group portrait, roster of operative characters, member UIDs, and pending invitations.
  - Integrated Gemini Nano Banana AI to generate photorealistic cinematic group portraits of the team in formation, with custom user image file upload and client-side optimization.
  - Implemented team membership controls allowing users to add their saved characters to teams or voluntarily leave teams.
  - Added team roster transparency allowing all team members to view character sheets of fellow operatives.
  - Added 'Universal' public team sharing switch to list teams publicly in the Genesis Universe or share via direct link.
  - Added Team Owner and Admin invitation action to invite other players to join a team by email.
  - Added ownership transfer capability enabling team creators to hand over leadership to another operative.
- **SSR Meta & Binary Image Endpoints for Squads (`functions/index.js`)**:
  - Added `teamShareMeta` Cloud Function generating dynamic Open Graph tags, Twitter Cards (`summary_large_image`), and Schema.org `SportsTeam` / `Organization` JSON-LD for rich link previews across Discord, iMessage, Threads, Slack, and X.
  - Added `teamShareImage` Cloud Function to decode and stream raw image bytes for AI-generated and custom-uploaded base64 squad group portraits.
  - Configured Firebase Hosting rewrites in [firebase.json](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/firebase.json) for `/share/team/**` and `/share-team-image/**`.
- **Character Sheet Tactical Squad Affiliation Card (`CharacterSheetView.jsx`)**:
  - Integrated a dedicated "Tactical Squad Affiliation" dossier card on character sheets displaying all squads an operative belongs to with quick links to squad dossiers.
  - Provided 1-click squad assignment dropdown and detachment controls directly from the character view.
- **Strict Role-Based Access Control (RBAC) for Teams in `firestore.rules`**:
  - Enforced strict security rules for `/teams/{teamId}`:
    - Creation restricted to authenticated users.
    - Public read allowed for universal teams; private teams restricted to team owner, roster members, or `@theengine.com` staff.
    - Updates permitted by owners, roster members, or `@theengine.com` staff, with team ownership (`ownerId`) and public visibility (`isPublic`) strictly protected so only existing owners or `@theengine.com` staff can alter them.
    - Deletion strictly restricted to team creators or `@theengine.com` staff.
- **Engine Navigation & Deep Linking**:
  - Added `TEAMS` tab in desktop and mobile header navigation in [App.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/App.jsx).
  - Integrated team registry deep links and squad badges in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx).
- **GitLab CI/CD Automated Deployments (`.gitlab-ci.yml`)**:
  - Updated deploy pipeline step to package Cloud Functions (`cd functions && npm ci && cd ..`) and deploy hosting, Firestore rules, and Cloud Functions (`npx firebase-tools deploy --only hosting,firestore:rules,functions`).
- **Canonical Caudex Centia Physiology for Nano Banana AI Portraits (`raceVisuals.js`, `caudexRaceLore.js`)**:
  - Extracted and compiled the official *Caudex Centia* sourcebook texts (`src/docs/races/*/index.html`) for all 11 canonical species into [caudexRaceLore.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/data/caudexRaceLore.js).
  - Injected complete racial physiology and sensory organ specifications into Gemini Nano Banana's prompt generation in [raceVisuals.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/data/raceVisuals.js) to maximize anatomical accuracy.
  - Enhanced team squad group photo prompts in [teamService.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/services/teamService.js) with canonical species anatomy.

### Fixed
- **Dice Roller Modal Viewport Positioning (`CharacterSheetView.jsx`)**:
  - Fixed an issue where the GENESIS TTRPG ROLLER pop-up displayed off-screen at the bottom of the window when rolling from a Character Sheet.
  - Constrained roller modal height with dynamic viewport bounds (`max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)]`) and internal `overflow-y-auto`, ensuring all controls, quick dice checks, and roll results fit completely within the visible screen without requiring page scrolling.

## [1.6.0] - 2026-11-15

### Added
- **Editable Character Dossier Narrative with Markdown Formatting**:
  - Made the Character Dossier narrative / backstory section in the Character Sheet ([CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx)) editable by players.
  - Added support for Markdown formatting with live preview, syntax guidance, and automatic synchronization to Cloud Firestore (`users/{userId}/characters/{characterId}` and `public_characters/{characterId}`).
- **Theme Mode Control for Engine Sub-domain (`engine.genesisrpg.com`)**:
  - Added a dedicated Dark/Light theme mode toggle control to the Genesis Engine navigation header in [App.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/App.jsx).
  - Synchronizes user theme preferences seamlessly with the main site using `genesis_theme` in `localStorage`.
- **Public Universe Character Directory & Universal Character RBAC**:
  - Added a curated Public Universe characters directory in the Engine.
  - Enforced strict role-based access control (RBAC): Universal Characters can only be edited or published by authenticated authors with email addresses ending in `@theengine.com`. Standard characters remain exclusively editable by their creator.
- **Methods Page Documentation for Version 5**:
  - Updated the website [Methods](https://genesisrpg.com/docs/about/methods/) page ([methods/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/about/methods/index.html)) with a comprehensive Version 5 section.
  - Added direct links to the Genesis Engine web application ([engine.genesisrpg.com](https://engine.genesisrpg.com)) and public GitLab repository ([gitlab.com/theEngine/interesting-octopus](https://gitlab.com/theEngine/interesting-octopus)), detailing automated character generation, Cloud Vault, interactive dice tray, and social preview cards.

### Changed
- **Standardized Table Numbering across Chapters 1, 2, and 3**:
  - Standardized all table headers across Caudex Regulum into canonical `Table #<Chapter>.<TableNum> - <Title>` format:
    - **Chapter 1 (Character Generation)** ([char-gen-tables](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/characters/char-gen-tables/index.html)): `Table #1.1 - Random Race` through `Table #1.15 - Starting Wealth`.
    - **Chapter 2 (Character Life)** ([char-life-tables](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/character-life/char-life-tables/index.html)): `Table #2.1 - Skill Resolution` through `Table #2.11 - Daily Heat Exposure`.
    - **Chapter 3 (Combat)** ([combat-tables](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/combat/combat-tables/index.html) & [combat-dam-tables](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/combat/combat-dam-tables/index.html)): `Table #3.1 - Percent To Hit` through `Table #3.9 - Grenade Bounce`, weapon damage tables `Table #3.8` through `Table #3.15` (with organ damage `Table #3.15.1` to `#3.15.4`), and damage procedures `Table #3.16` through `Table #3.23`.
  - Updated in-text cross-references across rules and example chapters ([character-generation](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/characters/character-generation/index.html), [char-gen-example](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/characters/char-gen-example/index.html), [combat](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/combat/combat/index.html), and [combat-example](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/combat/combat-example/index.html)) to maintain consistent notation.
- **Repository License & Copyright Alignment**:
  - Updated [LICENSE.md](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/LICENSE.md) in the repository to explicitly align with the website copyright page ([genesisrpg.com/docs/about/copyright](https://genesisrpg.com/docs/about/copyright/index.html)).
  - Documented Creative Commons Attribution-NonCommercial-NoDerivatives 4.0 International (CC BY-NC-ND 4.0) terms, shields badges, and code licensing notes.
- **Character Record Header Cleanup**:
  - Replaced legacy text "Genesis Tabletop RPG Official Character Record • Pages 1 & 2" with "Genesis Tabletop RPG Official Character Record".
- **Dynamic Social Share Metadata (`characterShareMeta`)**:
  - Refined `/share-image/:sheetId` and `/share/:sheetId` routes so Open Graph metadata and page titles display the character name instead of raw Firestore document IDs.

### Fixed
- **Safari Logo Sizing & Dark/Light Theme Switching**:
  - Corrected Genesis logo dimensions in the top right header under Safari (`flex-shrink: 0`, explicit height/width constraints).
  - Fixed Safari color scheme / theme toggle persistence and rendering behavior.

## [1.5.0] - 2026-11-14

### Added
- **Dynamic Server-Rendered Social Meta Preview Cards (`characterShareMeta`)**:
  - Implemented and deployed an HTTPS Cloud Function (`characterShareMeta`) in [functions/index.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/functions/index.js) handling `/share/:sheetId` routes.
  - Automatically queries the character's record from Firestore (`public_characters`), extracting and rendering tailored Open Graph tags (`og:title`, `og:description`, `og:image`, `og:url`, `og:type="profile"`), Twitter Cards (`summary_large_image`), and Schema.org `Person` JSON-LD data.
  - Generates rich card summaries displaying character name, race, occupation, sex, age, primary attributes (`[PS | AG | CO | PR | WS]`), and portraits (or canonical race profile art fallback) when links are pasted in Discord, Twitter/X, Facebook, iMessage, WhatsApp, Slack, and LinkedIn.
  - Configured Firebase Hosting rewrites in [firebase.json](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/firebase.json) routing `/share/**` directly to the `characterShareMeta` function while allowing Vite/React client-side hydration for in-browser visitors.
  - Configured Cloud Build and Runtime IAM service permissions (`roles/storage.objectViewer`, `roles/artifactregistry.writer`, `roles/logging.logWriter`, `roles/datastore.user`) and granted public invoker rights (`roles/cloudfunctions.invoker`) for instant unauthenticated social scraper indexing.
- **Client-Side Dynamic SEO & Social Meta Updates**:
  - Added [seoMeta.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/utils/seoMeta.js) to dynamically update `<title>`, Open Graph, Twitter Cards, and Schema.org JSON-LD in real-time as users browse or edit characters in the Genesis Engine.
  - Integrated dynamic meta updates across [App.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/App.jsx), [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx), and [CharacterVault.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterVault.jsx).
- **Dark Theme Mode for Main Website**:
  - Added interactive dark mode toggle to the main website header in [header.njk](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/_includes/partials/header.njk) with sun/moon icons and `localStorage` theme preference persistence (`genesis_theme`).
  - Added comprehensive dark mode CSS styling in [main.css](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/css/main.css) for navigation headers, sidebars, typography, responsive data tables, callouts, and story feeds.
- **Google API Key Requirement for Character Portrait Generation**:
  - Enforced mandatory user-supplied Google Gemini API key requirement before portrait generation can be triggered in [CharacterGenerator.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterGenerator.jsx).
  - Prompts users with a direct configuration modal and AI Studio link if no key is detected.
- **Deep-Linked Primary Attributes Table Citations**:
  - Updated the Character Sheet view in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) so that "PRIMARY ATTRIBUTES (TABLES #1-2 & #1-4)" links directly to both Table #1-2 ([#2_attributes](https://genesisrpg.com/docs/characters/char-gen-tables#2_attributes)) and Table #1-4 ([#4_influence_adjustment](https://genesisrpg.com/docs/characters/char-gen-tables#4_influence_adjustment)) in Caudex Regulum.

### Changed
- **Foundation Database Terminology**:
  - Replaced legacy "HoloNet" references across the Genesis Engine with **Foundation Database** (authentication modals, cloud save status messages, Character Vault loader, and race visual profiles).
- **Interactive Language Skills (#9–13) & Additional Skills (#61–69)**:
  - Made Language slots (#9–13, e.g. Language 2, Language 3, etc.) and Additional Skills (#61–69) fully interactive and customizable on the character sheet with persistence to Firestore and local storage.
- **Clean Digital Taxonomy Headers**:
  - Removed outdated physical paper labels ("Page 1" and "Page 2") across the interactive Character Sheet and Character Generator in favor of clean digital taxonomy headers ("SKILL TAXONOMY" and "SKILLS ROSTER").

## [1.4.0] - 2026-11-14

### Changed
- **Asset Modernization & WebP Replacements**:
  - Converted and updated high-resolution images to WebP format across the site and character engine:
    - Replaced [GrenadeBounce.webp](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/images/GrenadeBounce.webp) in Combat Tables (`docs/combat/combat-tables`) with the updated crisp hex grenade scatter diagram.
    - Restored [HistoryChaendler.webp](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/images/HistoryChaendler.webp) and replaced [Genesis-v2-Scan-178.webp](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/images/Genesis-v2-Scan-178.webp) (Explorer / Man with EyePatch in `docs/characters/character-generation` and `docs/star-systems`) with the updated high-resolution eyepatch explorer illustration.
    - Restored [TanaianAnatomical-small.webp](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/images/TanaianAnatomical-small.webp) and replaced [EebekAnatomical.webp](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/images/EebekAnatomical.webp) in the Eebek race dossier (`docs/races/eebek`) and Character Generator with the clean anatomical figure.
- **Wide Center Content & Table Scrollbars**:
  - Expanded document container and content widths in [main.css](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/css/main.css): increased `.inner` max-width from `1200px` to `1440px` (and up to `1600px` on screens >= 1441px) and `.post.type-docs` max-width from `800px` to `1100px` (and up to `1250px` on wide screens).
  - Reduced content side padding (`padding-left/right: 4%` on mobile and `2.5rem` on desktop) to give broad rule tables significantly more horizontal viewing space.
  - Added visible, styled horizontal scrollbars (`scrollbar-width: thin`, webkit scrollbar track and thumb) along the bottom of `.responsive-table` elements so tables that exceed the viewport are immediately obvious and easy to scroll horizontally.
- **Technology Equipment Tables Human-Readable Formatting**:
  - Converted all 22 raw ASCII `<pre><code>` blocks across [equipment-tables/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/technology/equipment-tables/index.html) into structured, mobile-responsive HTML tables wrapped in `.responsive-table`.
  - Formatted Clothing, Personal Armour, Foodstuffs, Containers, Miscellaneous gear (95 items with CP437 symbols restored to `m²` and `½`), Computer Devices & Programs, Robotics (Alpha–Kappa droids), Medical Equipment, Pharmaceuticals, Weaponry (10 weapon categories with multi-shot modes and ammo feeds), Weapon Add-ons, Ammunition, Shelter (camping, hotels, permanent buildings), Animals, Land Vehicles, Air Vehicles, Sea Vehicles, Spacecraft, Deltawarp Units & Sensors, and Typical Duties/Fees/Taxes with a dedicated Space Transport Travel Class Multipliers table.
  - Aligned all prices, mass, capacity, lengths, and quantities to the right, centered availability codes and complexity ratings, and preserved all heading IDs and footnotes.
- **Technology Equipment Tables Human-Readable Formatting**:
  - Converted all 22 raw ASCII `<pre><code>` blocks across [equipment-tables/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/technology/equipment-tables/index.html) into structured, mobile-responsive HTML tables wrapped in `.responsive-table`.
  - Formatted Clothing, Personal Armour, Foodstuffs, Containers, Miscellaneous gear (95 items with CP437 symbols restored to `m²` and `½`), Computer Devices & Programs, Robotics (Alpha–Kappa droids), Medical Equipment, Pharmaceuticals, Weaponry (10 weapon categories with multi-shot modes and ammo feeds), Weapon Add-ons, Ammunition, Shelter (camping, hotels, permanent buildings), Animals, Land Vehicles, Air Vehicles, Sea Vehicles, Spacecraft, Deltawarp Units & Sensors, and Typical Duties/Fees/Taxes with a dedicated Space Transport Travel Class Multipliers table.
  - Aligned all prices, mass, capacity, lengths, and quantities to the right, centered availability codes and complexity ratings, and preserved all heading IDs and footnotes.
- **Character Life & Combat Tables Human-Readable Formatting**:
  - Converted all 12 raw ASCII `<pre><code>` tables in [char-life-tables/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/character-life/char-life-tables/index.html) into structured, responsive HTML tables (`.responsive-table > table`), including Skill Resolution (with multi-tier headers), Xeno-discipline Focus, Casting Time matrix, Spells & Definitions, Life Generation Decision Flow, Time Divisors, Gravity Modifiers, Racial Age Variance across 13 species, Encumbrance Level durations, Heat exposure, and Burns.
  - Converted all 19 raw ASCII `<pre><code>` tables and unwrapped blocks in [combat-tables/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/combat/combat-tables/index.html) into structured, responsive HTML tables, including Range vs Marksmanship/Brawlsmanship Percent To Hit (48 rows), Adversity Modifiers Percent Against, Tissues Damage Done (19 columns), Organ multipliers, Round Type/Material/Shape Hardness Modifiers, Multi-limbed Random Hit locations for 13 races, Exoskeleton penetration thresholds, Weather precipitation & obscuration, Movement stances, Lighting conditions, Martial Arts attacks & defenses, Movement point costs, Hardness factors, Explosive Weapon Modifiers, Throwing Distances, and Grenade Bounces.
  - Resolved corrupt vertical text formatting in Section 3.4 (Exoskeletons).
- **Character Generation Tables Human-Readable Formatting**:
  - Converted ASCII `<pre><code>` blocks across all tables in [char-gen-tables/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/characters/char-gen-tables/index.html) into structured, mobile-responsive HTML tables wrapped in `.responsive-table`.
  - Aligned numbers and values cleanly into rows and columns (e.g. Attributes `#2_attributes`, Attribute Averages, Influence Adjustment, Damage Points by hit location, Background Skills, IGAL Courses, Languages, Xeno-Discipline matrix, Mass & Adjustments, Height, Starting Age, and Starting Wealth).
  - Preserved all header anchors and deep-links (`#2_attributes`, `#1_random_race`, etc.) for seamless table-of-contents navigation.

### Added
- **Foundation Database Rebranding**:
  - Replaced all legacy "HoloNet" references across the Genesis Engine with **Foundation Database** (in authentication modals, cloud save status messages, Character Vault loader, and race visual profiles).
- **Editable & Saveable Language Skills (#9–13) & Additional Skills (#61–69)**:
  - Made Language slots (#9–13, e.g. Language 2, Language 3, etc.) and Additional Skills (#61–69) fully interactive and customizable in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx):
    - Players can customize the language name (e.g., entering "Bekian Script", "Draelsik", or trade pidgins) and rating directly on the character sheet.
    - Added input clamping (0–100%) and persistence via `updateCharacterSkills` to Firestore, public shared records, and local storage.
- **Clean Taxonomy Headers on Character Sheet & Generator**:
  - Removed outdated physical paper labels ("Page 1" and "Page 2") across the interactive Character Sheet and Character Generator in favor of clean digital taxonomy headers ("SKILL TAXONOMY" and "SKILLS ROSTER").
- **Editable & Saveable Additional Skills (#61–69) on Character Sheet**:
  - Made skills #61 through #69 fully interactive and customizable in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx):
    - Players can edit both the custom skill name (text input with placeholder) and skill aptitude rating (0–100% number input).
    - Added an immediate visual cue ("Skills #61–69 are custom editable" indicator and dedicated save button when dirty).
    - Integrated with `updateCharacterSkills` in [characterService.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/services/characterService.js) to persist edits directly to Cloud Firestore (`users/{userId}/characters/{characterId}` and synced to `public_characters/{characterId}`), as well as local storage and component state.
    - Also bundled skill changes automatically into the primary "Save Notes" action.
- **Caudex Regulum Sourcebook Links for Character Sheet Tables**:
  - Linked all table citations on the character record view and generator directly to their canonical sections in Caudex Regulum ([char-gen-tables](https://genesisrpg.com/docs/characters/char-gen-tables/index.html)):
    - **Table #1-1 (Race Determination)**: Deep-linked to `#1_random_race`.
    - **Table #1-5 (Damage Points)**: Deep-linked to `#5_damage_points`.
    - **Table #1-6 (Background Skills)**: Deep-linked to `#6_background_skills`.
    - **Table #1-7 (Encultured Skills)**: Deep-linked to `#7_encultured_skills`.
  - Added clean IDs and table labels (`#1_random_race`, `#2_attributes`, ..., `#15_starting_wealth`) across all 15 tables in [char-gen-tables/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/characters/char-gen-tables/index.html).
- **Social Media Meta Data & Rich Open Graph Previews**:
  - Generated and deployed a standardized 1200x630 social preview card (`og-image.jpg`) across both the main site and the Genesis Engine.
  - Added comprehensive Open Graph (`og:title`, `og:description`, `og:image`, `og:url`, `og:site_name`, `og:type`) and Twitter Cards (`twitter:card="summary_large_image"`, `twitter:title`, `twitter:description`, `twitter:image`) to [base.njk](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/_includes/layouts/base.njk) and [engine/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/index.html).
  - Ensured that sharing Genesis links across Discord, Twitter / X, iMessage, WhatsApp, Slack, Facebook, and LinkedIn generates rich, attractive link cards with custom titles, descriptions, and full-bleed artwork.
- **Public Character Record URL Sharing**:
  - Implemented universal public URL sharing for character sheets (`https://engine.genesisrpg.com/?sheetId=<characterId>#sheet`).
  - Added a prominent **"Share Record"** button in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) and quick-action **"Share Link"** button in [CharacterVault.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterVault.jsx) with instant clipboard copying and status feedback.
  - Published read-only character records into a new top-level `public_characters/{characterId}` collection in Cloud Firestore, allowing anyone (including unauthenticated guests and GM players on other devices) to view the full character sheet.
  - Hardened [firestore.rules](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/firestore.rules) to grant public read access to `public_characters` while strictly enforcing that only the authenticated author can create, update, or retire their shared record, with full schema, type, and size validation.
  - Enhanced [App.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/App.jsx) standalone sheet loader to check `public_characters` first, seamlessly rendering full standalone sheets across all devices.
- **Caudex Centia Cross-Reference Links in Character Record**:
  - Linked the character's **Species / Race** name in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) directly to its canonical lore and physiological sourcebook page in the Caudex Centia (e.g. `https://genesisrpg.com/docs/races/<race>/index.html`).
  - Linked the character's **Occupation / Role** in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) directly to the corresponding career section in the Caudex Centia Occupations dossier (e.g. `https://genesisrpg.com/docs/characters/occupations/index.html#<occupation>`).
  - Added anchor IDs (`#bounty-hunters`, `#chaendlers`, `#explorers`, `#investigators`, `#pirates`, `#specialists`) in [occupations/index.html](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/docs/characters/occupations/index.html) to smoothly deep-link to the relevant occupation guide.
  - Linked the "Canonical Physiology" section header directly to the race's Caudex Centia guide.
- **Interactive Non-Race Photo Exclusion for Nano Banana**:
  - Added interactive image toggling in [CharacterGenerator.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterGenerator.jsx): players can now click any occupation/gear photo to exclude it from being sent to Gemini Nano Banana, with clear visual feedback (`border-red-900/60`, grayscale, `OFF` badge, line-through label).
- **Gemini API Key Config in Mobile Navigation Drawer**:
  - Added a dedicated "Gemini API Key Config" option to the mobile hamburger drawer menu in [App.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/App.jsx), allowing mobile users to access their API key settings from any screen.
- **Dedicated Bottom-Anchored Key Configuration Component**:
  - Extracted [GeminiKeyModal.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/GeminiKeyModal.jsx) as a reusable modal that opens conveniently anchored down near the bottom of the viewport close to the trigger buttons.

### Fixed
- **Cloud Firestore Persistence & Mobile Transport Hardening**:
  - Configured Firestore with `experimentalAutoDetectLongPolling: true` and `persistentLocalCache` with `persistentMultipleTabManager` in [firebase.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/firebase.js) to resolve mobile WebSocket and proxy stream blocking (which led to database operation timeouts).
  - Extended the save operation timeout safeguard from 10s to 30s in [characterService.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/services/characterService.js) to accommodate high-latency mobile uplinks.
- **Header Logo Sizing Optimization**:
  - Restricted the site logo size in [main.css](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/css/main.css) so it is no longer too wide on the main site header. Constrained width to `max-width: 135px; max-height: 36px;` on mobile and `max-width: 155px; max-height: 40px;` on larger viewports while maintaining aspect ratio and visual crispness.
- **Heavy Emphasis on Race-Name Images in AI Prompts**:
  - Updated [raceVisuals.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/data/raceVisuals.js) to enforce strict prompt separation:
    - Primary morphology, racial anatomy, head/facial features, skin texture, and species structure are strictly anchored to images containing the race's name.
    - Non-race photos are strictly constrained to provide clothing, armor, work gear, and tools only, preventing non-race images from diluting or distorting the character's species anatomy.

## [1.14.0] - 2026-11-14

### Added
- **Interactive Non-Race Photo Exclusion for Nano Banana**:
  - Added interactive image toggling in [CharacterGenerator.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterGenerator.jsx): players can now click any occupation/gear photo to exclude it from being sent to Gemini Nano Banana, with clear visual feedback (`border-red-900/60`, grayscale, `OFF` badge, line-through label).
- **Gemini API Key Config in Mobile Navigation Drawer**:
  - Added a dedicated "Gemini API Key Config" option to the mobile hamburger drawer menu in [App.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/App.jsx), allowing mobile users to access their API key settings from any screen.
- **Dedicated Bottom-Anchored Key Configuration Component**:
  - Extracted [GeminiKeyModal.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/GeminiKeyModal.jsx) as a reusable modal that opens conveniently anchored down near the bottom of the viewport close to the trigger buttons.

### Fixed
- **Cloud Firestore Persistence & Mobile Transport Hardening**:
  - Configured Firestore with `experimentalAutoDetectLongPolling: true` and `persistentLocalCache` with `persistentMultipleTabManager` in [firebase.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/firebase.js) to resolve mobile WebSocket and proxy stream blocking (which led to database operation timeouts).
  - Extended the save operation timeout safeguard from 10s to 30s in [characterService.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/services/characterService.js) to accommodate high-latency mobile uplinks.
- **Header Logo Sizing Optimization**:
  - Restricted the site logo size in [main.css](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/assets/css/main.css) so it is no longer too wide on the main site header. Constrained width to `max-width: 135px; max-height: 36px;` on mobile and `max-width: 155px; max-height: 40px;` on larger viewports while maintaining aspect ratio and visual crispness.
- **Heavy Emphasis on Race-Name Images in AI Prompts**:
  - Updated [raceVisuals.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/data/raceVisuals.js) to enforce strict prompt separation:
    - Primary morphology, racial anatomy, head/facial features, skin texture, and species structure are strictly anchored to images containing the race's name.
    - Non-race photos are strictly constrained to provide clothing, armor, work gear, and tools only, preventing non-race images from diluting or distorting the character's species anatomy.

## [1.13.0] - 2026-11-14

### Added
- **High-Contrast White Background Print Theme**:
  - Implemented `@media print` rules in [index.css](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/index.css) to automatically switch the dark futuristic sci-fi terminal theme to a clean, crisp, high-contrast black-and-white theme when printing:
    - Pure white page background (`#ffffff`) and solid black typography (`#000000` / `#111827`).
    - Hides non-printable interactive elements (navigation bar, footer, buttons, tab switchers, and upload widgets).
    - Renders tables, skill grids, attributes, and note cards with clean slate borders (`#475569`) and white card fills.
    - Preserves character portrait images with crisp outlines and optimal physical page-break margins.
- **Custom Character Portrait Upload in Character Sheet View**:
  - Added an **"Upload Custom Image"** button with file picker in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx), allowing players to upload their own custom art or photos directly from their device.
  - Automatically optimizes and compresses custom uploads via [imageOptimizer.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/utils/imageOptimizer.js) into lightweight, web-ready JPEG format fitting comfortably under Firestore document limits.
  - Added `updateCharacterImage()` in [characterService.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/services/characterService.js) to sync newly uploaded portraits directly to Cloud Firestore HoloNet accounts and local storage.
  - Added a "Replace Image" action inside the enlarged image viewer for quick one-click art replacement.

### Changed
- **Top-Aligned Preview Pop-up Window**:
  - Adjusted the full-size image viewer modal in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) to align to the **top of the screen** (`items-start pt-4 sm:pt-6`) with smooth scroll containment.
  - Ensures the modal opens immediately visible at eye level near the top of the viewport on both desktop and mobile devices without requiring vertical centering offsets.

## [1.12.0] - 2026-11-14

### Added
- **Official Google Gemini Nano Banana Image Model Integration**:
  - Implemented [geminiService.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/services/geminiService.js) using the official `@google/genai` SDK to interface directly with Google's native Gemini image models (`gemini-nano-banana-2.1`, `gemini-2.5-flash-image`, etc.).
  - Added in-app **API Key Config** modal in [CharacterGenerator.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterGenerator.jsx) allowing users to inspect, update, or clear their Google Gemini API key at any time.
  - Added structured handling and user-facing notifications for Google AI Studio HTTP 402 ("Prepayment credits depleted") linking directly to [ai.studio/projects](https://ai.studio/projects).
- **Client-Side Image Compression for Firestore Character Vault**:
  - Implemented [imageOptimizer.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/utils/imageOptimizer.js) to automatically compress generated high-resolution base64 portrait images down to lightweight JPEG data URLs (~100-250 KB).
  - Eliminates Firestore error `"The value of property 'aiPortrait' is longer than 1048487 bytes"` caused by uncompressed raw base64 strings exceeding Firestore's 1,048,487 byte document property limit.

### Changed
- **Mobile Header Two-Line Brand Stacking**:
  - Stacked the Genesis RPG Logo and `ENGINE v1.0` branding vertically onto two distinct lines on mobile devices in [App.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/App.jsx).
  - Prevents horizontal overflow, text clipping, and cramped headers on narrow mobile phone screens.

## [1.11.0] - 2026-11-14

### Changed
- **Mobile Responsive Navigation & Header Optimization**:
  - Implemented a dedicated mobile navigation drawer in [App.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/App.jsx) with a touch-friendly hamburger toggle (`Menu` / `X`).
  - Streamlined the mobile top header bar to prevent horizontal overflow and button squishing on small phone viewports:
    - Retained compact logo and title branding.
    - Added user identity/guest sign-in pill with text truncation.
    - Moved navigation tabs (`CHAR-GEN`, `VAULT`, `DICE TRAY`) into a full-width sliding drawer on viewports under `md` (768px).
    - Added quick links to the main Genesis RPG portal (`genesisrpg.com`) inside the mobile drawer.

## [1.10.0] - 2026-11-14

### Added
- **Alien World Spaceport Environment & Canonical Art Synthesis**:
  - Enhanced Nano Banana character visualization pipeline in [raceVisuals.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/data/raceVisuals.js) to always place the character in a vibrant, full-colour alien world landscape with strange skies and atmospheric moons.
  - Generates a bustling intergalactic spaceport background with modular futuristic buildings, starship landing pads, docked space vessels, and diverse background alien species/traders.
  - Bundles character height, weight, age, occupation, and gear profile directly into the synthesis prompt alongside the user narrative.
  - Added comprehensive canonical reference art galleries for all 13 playable species and all 20 occupations from Table #1-14, incorporating official Genesis field sketches, anatomical plates, and occupation equipment illustrations.
  - Added full-body vertical aspect ratio (`width=512&height=1024`) for standing full-length character visualization.
- **Visual Grounding Preview in Character Generator**:
  - Added real-time synthesis parameters card and canonical reference thumbnails grid in [CharacterGenerator.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterGenerator.jsx) showing all reference artwork found for the selected race and occupation.

## [1.9.0] - 2026-11-14

### Added
- **Comprehensive Full-Page Character Sheet View**:
  - Enhanced standalone character sheet view in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) displaying every official character sheet attribute and section:
    - Identity, physical description, species, and vital characteristics.
    - All 8 Primary Attributes (PS, AG, CO, PR, WS, IT, MC, IN) with base and adjusted scores.
    - Combat specs: Aim, Brawl, and Movement ratings.
    - Table #1-5 Damage Points segment records and health breakdown.
    - Table #1-6 Background Skill Points allocation and category breakdown.
    - Table #1-7 Encultured cultural skills breakdown and aptitude percentages.
    - Complete 69-skill Page 2 canonical grid organized across Combat, Language, Science, Non-Technical, Social Science, and Technical disciplines.
- **Editable Player Notes & Campaign Logs**:
  - Added dedicated editable note sections in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) for:
    - **Equipment & Inventory** (`equipmentNotes`)
    - **Weapons & Armaments** (`weaponsNotes`)
    - **Vehicles & Starships** (`vehiclesNotes`)
    - **Comments & Campaign Notes** (`commentsNotes`)
  - Real-time tabbed editing interface with instant character count tracking (up to 5,000 characters per section).
  - Integrated "Save Notes" action with automatic sync to Cloud Firestore via `updateCharacterNotes()` in [characterService.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/services/characterService.js) and local cache persistence.
- **Enlarged Character Portrait & Full-Resolution Modal**:
  - Upgraded character portrait presentation on the sheet with a prominent 320px high-resolution preview and hover-to-enlarge indicator.
  - Interactive click-to-enlarge full-screen modal showing the high-resolution character concept art, species details, and close controls.

### Changed
- **Removed Vault Inspection Modal in Favor of Full-Page View**:
  - Removed in-app modal pop-up from [CharacterVault.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterVault.jsx).
  - Clicking any character card or the "View Character Sheet" button now routes directly to the full-page view in a separate tab or window.

### Security
- **Cloud Firestore Security Rules**:
  - Updated [firestore.rules](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/firestore.rules) via specialist rules author to permit `equipmentNotes`, `weaponsNotes`, `vehiclesNotes`, `commentsNotes`, `generalNotes`, and `notes`.
  - Added type and length bounds enforcing up to 5,000 characters per note field, and deployed rules to Firebase project `genesisrpg-site`.

## [1.9.0] - 2026-11-14

### Added
- **Comprehensive Full-Page Character Sheet View**:
  - Enhanced standalone character sheet view in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) displaying every official character sheet attribute and section:
    - Identity, physical description, species, and vital characteristics.
    - All 8 Primary Attributes (PS, AG, CO, PR, WS, IT, MC, IN) with base and adjusted scores.
    - Combat specs: Aim, Brawl, and Movement ratings.
    - Table #1-5 Damage Points segment records and health breakdown.
    - Table #1-6 Background Skill Points allocation and category breakdown.
    - Table #1-7 Encultured cultural skills breakdown and aptitude percentages.
    - Complete 69-skill Page 2 canonical grid organized across Combat, Language, Science, Non-Technical, Social Science, and Technical disciplines.
- **Editable Player Notes & Campaign Logs**:
  - Added dedicated editable note sections in [CharacterSheetView.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterSheetView.jsx) for:
    - **Equipment & Inventory** (`equipmentNotes`)
    - **Weapons & Armaments** (`weaponsNotes`)
    - **Vehicles & Starships** (`vehiclesNotes`)
    - **Comments & Campaign Notes** (`commentsNotes`)
  - Real-time tabbed editing interface with instant character count tracking (up to 5,000 characters per section).
  - Integrated "Save Notes" action with automatic sync to Cloud Firestore via `updateCharacterNotes()` in [characterService.js](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/services/characterService.js) and local cache persistence.
- **Enlarged Character Portrait & Full-Resolution Modal**:
  - Upgraded character portrait presentation on the sheet with a prominent 320px high-resolution preview and hover-to-enlarge indicator.
  - Interactive click-to-enlarge full-screen modal showing the high-resolution character concept art, species details, and close controls.

### Changed
- **Removed Vault Inspection Modal in Favor of Full-Page View**:
  - Removed in-app modal pop-up from [CharacterVault.jsx](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/engine/src/components/CharacterVault.jsx).
  - Clicking any character card or the "View Character Sheet" button now routes directly to the full-page view in a separate tab or window.

### Security
- **Cloud Firestore Security Rules**:
  - Updated [firestore.rules](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/firestore.rules) via specialist rules author to permit `equipmentNotes`, `weaponsNotes`, `vehiclesNotes`, `commentsNotes`, `generalNotes`, and `notes`.
  - Added type and length bounds enforcing up to 5,000 characters per note field, and deployed rules to Firebase project `genesisrpg-site`.

## [1.8.0] - 2026-11-14

### Changed
- **Nano Banana Character Visualization**:
  - Configured AI Portrait generation in `engine/src/data/raceVisuals.js` to utilize the **Nano Banana** model architecture (`nano-banana`) for high-fidelity character concept rendering.
  - Updated Character Generator UI in `CharacterGenerator.jsx` with dedicated Nano Banana branding badge, synthesis state indicators, and model attribution.
  - Blends canonical Genesis species anatomical reference art and player narrative backstory notes into the Nano Banana rendering pipeline.

## [1.7.0] - 2026-11-14

### Added
- **Standalone Character Sheet New-Tab Viewer**:
  - Clicking "View Character Sheet" in the Character Vault (`CharacterVault.jsx`) now opens the complete character sheet in a dedicated browser tab via `window.open(..., '_blank')`.
  - Added standalone routing support in `App.jsx` responding to `#sheet`, `sheetId`, and `storageKey` query parameters.
  - Automatically loads the character snapshot from local storage for instant opening without auth roundtrip delays, falling back to Firestore query by ID when opened from saved links.
  - Extracted modular `CharacterSheetView.jsx` component supporting both standalone full-page view and in-app modal inspection, complete with print and export controls.

## [1.6.0] - 2026-11-14

### Added
- **Character Narrative & AI Portrait Synthesis**:
  - Implemented character backstory and physical appearance narrative collection in `CharacterGenerator.jsx` (up to 5,000 characters).
  - Grounded AI portrait prompt generation in `raceVisuals.js` with canonical species reference art and anatomical descriptions from official Genesis sourcebooks (Aracnian, Eebek, Faborian, Fenbin, Human, Krane, Low Kaa, Mahendoshi, Sooaacoli, Tanaian, Vjesperé).
  - Added one-click AI Portrait generation combining canonical racial traits, anatomical descriptions, gender, physical stats, occupation, and user narrative notes.
  - Linked canonical race visual thumbnails and generated character portraits directly into the Cloud Character Vault cards and Character Sheet modal inspector (`CharacterVault.jsx`).
  - Added race reference imagery to `engine/public/images/`.

### Fixed
- **Cloud Firestore Security Rules & Permissions**:
  - Updated `allowedCharacterFields()` in `firestore.rules` to include `narrative`, `imageUrl`, `aiPortrait`, and `portraitPrompt`.
  - Added length and type validators in `isValidCharacter()` allowing optional narrative strings (up to 5,000 chars), image URLs or data URIs (up to 500,000 chars), and portrait prompts (up to 2,000 chars).
  - Added graceful `null` handling across optional generator tables and skills, resolving `"Error saving character: Missing or insufficient permissions"`.
  - Released and deployed updated rules to Firebase project `genesisrpg-site`.

## [1.5.0] - 2026-11-14

### Added
- **Character Sheet Page 2 Skills Manifest & Encultured Aptitudes (Table #1-7)**:
  - Extracted and codified the full canonical 69-skill taxonomy from Page 2 of the Genesis Character Sheet across 7 major areas: Combat (1–7), Language (8–13), Non-Technical (14–19), Science (20–35), Social Science (36–50), Technical (51–60), and Additional General Slots (61–69).
  - Implemented Table #1-7 Encultured Skills for all 13 Genesis playable species and variants (including Aracnian color variations and Krane gender-distinct cultural skills), automatically calculating starting aptitude scores (40% to 100%).
  - Added baseline aptitude calculation defaulting un-encultured skills to the character's general Attribute Average ($\text{Round}(\frac{\sum \text{Attributes}}{8})$).
  - Integrated interactive Skills roster into Character Generator (`CharacterGenerator.jsx`) with area filters, encultured indicators, and sub-specialty tags.
  - Added complete Character Sheet modal inspector in Character Vault (`CharacterVault.jsx`) displaying all primary/secondary attributes, encultured skills, and 69-skill ratings for saved characters.
  - Updated Cloud Firestore security rules (`firestore.rules`) with schema support for `enculturedSkills` and `sheetSkills`.

## [1.4.0] - 2026-11-14

### Added
- **Genesis Game-Play Engine Sub-Domain Application (`engine.genesisrpg.com`)**:
  - Scaffolded modern React + Vite + Tailwind CSS single page web application under `engine/` targeting the dedicated Firebase Hosting sub-domain `genesisrpg-engine`.
  - **Comprehensive Character Generation Module**:
    - **Table #1-1 (Race Selection)**: Supports random percentile roll (1:100sd) with Aracnian sub-variant rolls, or manual selection across all 13 Genesis sentient species.
    - **Table #1-2 (Primary Attributes)**: Implemented exact racial base ratings and dice variance (Physical: PS, AG, CO, PR; Mental: WS, IT, MC, IN base 30 + 5:10sd).
    - **Table #1-4 (Appearance & Influence)**: Percentile roll calculating physical appearance tier and influence modifications (-25 to +25) with Tanaian immunity.
    - **Secondary Attributes (Combat Specs)**: Computes Aim (AM), Brawl (BR), and Move (MV).
    - **Table #1-5 (Damage Record)**: Generates complete anatomical body segment hit points scaled proportionally by Constitution racial quotient $(CO / \text{RacialAverage})$.
    - **Table #1-6 (Background Skills)**: Auto-populates starting points across Combat, Languages, Non-Tech, Science, Socio-Sci, and Technology.
    - **Tables #1-10 to #1-14 (Vitals & Starting Wealth)**: Implements starting age, height (m), mass (kg), and occupation starting wealth in Dits (Đ).
  - **Interactive Game Master Dice Tray**:
    - Quick-roll presets for `1:100sd` (percentile), `1:10sd`, `3:10sd` (variance), `5:10sd` (mental), `1:1000sd` (wealth), and custom multi-die roll distributions with live telemetry logs.
  - **Firebase Authentication & Cloud Character Vault**:
    - Integrated Firebase Auth supporting Google Sign-In, Email/Password, and Anonymous Guest access.
    - Cloud Firestore persistence under `/users/{userId}/characters/{characterId}` enabling Game Masters and players to store, browse, inspect, and delete characters across sessions.
  - **Firestore Security Rules**: Authored strict production security rules (`firestore.rules`) enforcing user-scoped read/write ownership and character document schema validation.
  - **Multi-Site Firebase Hosting**: Configured `firebase.json` and `.firebaserc` with dual hosting targets: `site` (`genesisrpg.com`) and `engine` (`engine.genesisrpg.com`).
  - **CI/CD Integration**: Updated `.gitlab-ci.yml` pipeline to build, test, and package both the main documentation site and the engine web app.

### Fixed
- **Cloud Firestore Persistence & Rules Compatibility**:
  - Hardened `firestore.rules` validation to permit both numeric and map representations for appearance rolls.
  - Added non-blocking merge tolerance for immutable character identifiers and creation timestamps during Firestore document updates.
  - Added a 10-second timeout safeguard to character cloud persistence preventing indefinite pending UI states.

## [1.3.1] - 2026-11-07

### Fixed
- **404 Not Found Page Content**: Restored the thematic "Lost in Deep Space" custom 404 hero layout, background imagery (`404-bg.webp`), glassmorphism card styling, and direct action buttons ("Return to Base", "Open Rules Manifest") into `src/404.html`.

## [1.3.0] - 2026-11-07

### Added
- **LLM Machine-Readability Index (`/llms.txt` and `/llms-full.txt`)**: Implemented open standard LLM context index files summarizing the Genesis RPG universe, rules framework, combat trauma systems, playable species, and direct canonical documentation links for AI retrieval systems (ChatGPT, Claude, Perplexity, Gemini, etc.).
- **Automated XML Sitemap (`/sitemap.xml`)**: Added Eleventy template generating dynamic XML sitemap with `<loc>`, `<lastmod>`, `<changefreq>`, and `<priority>` across all 67+ canonical documentation and blog pages.
- **Search Engine Guidance (`/robots.txt`)**: Added crawler directive allowing indexing and pointing explicitly to `https://genesisrpg.com/sitemap.xml`.
- **JSON-LD Schema.org Structured Data**:
  - Embedded `WebSite` and `Game` entities at site level.
  - Injected `TechArticle` and `BreadcrumbList` schemas across all rulebook and documentation pages.
  - Injected `BlogPosting` and `BreadcrumbList` schemas across all fiction and world-building story posts.

### Fixed
- **Welcome to Taleneed Story Assets**: Restored hero background image (`Full_JungleCamp.webp`), updated description, and fixed broken thumbnail on `/blog/index.html`.

## [1.2.0] - 2026-11-07

### Added
- **GitLab CI/CD Automated Deployment**: Configured `.gitlab-ci.yml` pipeline with automated `test` and `deploy` stages using Google Cloud Service Account credentials (`FIREBASE_SERVICE_ACCOUNT`) to deploy to Firebase Hosting on commits to `master`.

### Performance
- **Mobile PageSpeed Optimizations**:
  - **Hero Image Preload & Fetch Priority**: Added `<link rel="preload" as="image" fetchpriority="high">` for the hero banner (`JungleCampCropped.webp`), slashing Largest Contentful Paint (LCP) time.
  - **Explicit Image Dimensions & Lazy Loading**: Specified explicit `width` and `height` attributes on header logo and homepage images to eliminate layout shifts (CLS), and applied `loading="lazy"` on below-the-fold artwork.
  - **Non-Render-Blocking Google Fonts**: Loaded Google Fonts asynchronously using the `media="print" onload="this.media='all'"` pattern with `fonts.gstatic.com` preconnect to eliminate First Contentful Paint render-blocking delay.
  - **Script Deferral**: Added `defer` attribute to non-critical layout JavaScript bundles.
  - **Immutable Asset Caching**: Added 1-year immutable cache headers (`public, max-age=31536000, immutable`) in `firebase.json` for static images.

### Fixed
- **Favicon Manifest Syntax**: Corrected smart quote encoding error in `site.webmanifest` that triggered JSON parsing failures on mobile browsers.

## [1.1.0] - 2026-11-07

### Added
- **Eleventy (11ty) Static Site Generator Architecture**: Converted the static site into a DRY Eleventy architecture with Nunjucks layouts (`base.njk`, `doc.njk`, `blog.njk`) and reusable partials (`header.njk`, `docs-sidebar.njk`, `footer.njk`), dramatically improving maintainability and eliminating repetitive markup.
- **Active Navigation Auto-Expansion**: Implemented automatic detection and expansion of active parent menus and sub-menus in the documentation sidebar based on current URL path.
- **Accordion State Persistence**: Added `sessionStorage` persistence so manually expanded/collapsed documentation navigation sections remain intact as users navigate across documentation pages.
- **Automated Link & Asset Verification**: Added `scripts/verify-links.js` run via `npm test` to validate all internal links and asset references across all compiled HTML pages.

### Fixed
- **Blog Feed Index (`/blog/`)**: Restored the full article grid of stories, excerpts, and thumbnail images on the main blog index page.
- **Blog Hero Images (`/blog/*`)**: Restored hero headers and background images for all blog story posts with standardized root-relative image links.
- **Missing Navigation Highlights**: Ensured current page and active menu items receive `aria-current="page"` and appropriate active theme styling across documentation and main navigation.

## [1.0.0] - 2026-11-07 - Site-wide 404 and Asset Resolution Fixes

### Fixed
- **Site-Wide Root-Relative Links & Image Maps**: Converted all remaining relative links, page body links, section indexes, and `<area>` image maps (296 links across 68 HTML files) to root-relative paths (`/docs/races/fenbin/index.html`, etc.), resolving 404s on section landing pages like `/docs/races` and `/docs/technology`.
- **Documentation & Sidebar Navigation Links**: Converted all navigation and docs menu links across 67 HTML pages to root-relative paths (`/docs/races/...`, `/docs/...`), resolving 404 errors caused by relative URLs resolving incorrectly when trailing slashes were omitted by Firebase `cleanUrls`.
- **Favicon Resource Paths**: Corrected malformed absolute and relative favicon URLs across 67 HTML pages to root-relative `/images/favicon/...` paths, fixing 404 asset errors across race and documentation subpages.
- **Sedna Rendezvous Floorplan Image**: Updated image source link in `public/docs/adventures/sednarendezvous/index.html` to reference `Chk_O_O_Ka.jpg` matching the normalized file name.
- **Obsolete Gatsby JS Bundle Preloads**: Purged leftover references and preload tags for `0f7106e4636c39179bdca46b0242ae73d2d832f3-*.js` from all blog pages.

## [2026-05-23] - Usability and Performance Remaster

### Fixed
- **Malformed Search Input Tag**: Resolved a major HTML syntax error globally across all static pages where a trailing slash was trapped inside the search `<input>` tag, breaking modern browser compliance.
- **Obsolete WCAG scripts**: Corrected the regex replacement in `scripts/apply-wcag.js` and `scripts/apply-wcag.py` to prevent reintroducing the search input syntax bug.

### Performance
- **Framework Overhead Elimination**: Removed references to all obsolete Gatsby JS runtime bundles (`commons`, `framework`, `webpack-runtime`, `app`, and template-specific scripts) from every HTML document, saving ~600KB on initial page load.
- **Obsolete Preloads**: Pruned obsolete link preloads for script chunks and `page-data` JSON files across the entire site.
- **Bootstrap JS Pruning**: Stripped the unused 130KB Bootstrap JS bundle loaded via CDN.
- **Directory Sanitization**: Safely deleted all dead Gatsby JS chunk assets and the obsolete `public/page-data` directory from the repository, reducing deployment sizes.
- **LCP Image Preload Priority**: Injected critical above-the-fold image preloads on the homepage (with `fetchpriority="high"`) and template-level logo priorities to optimize Core Web Vitals (LCP/FCP).

## [2026-04-13] - WCAG 2.2 Accessibility Enhancements

### Added
- **Global Contrast Focus Rings**: Inserted high-contrast, 3px solid focus indicators globally via `main.css`, overriding low-contrast `.palette-gold` links with a distinct dark background.
- **Form Identifiers**: Added `type="search"`, `autocomplete="off"`, and `aria-label="Search site"` to `#search-input` across all `.html` pages.
- **Menu Target Sizes**: Expanded `.menu-toggle` and `.submenu-toggle` to maintain a rigid minimum `44px x 44px` target size for reliable touch interactions.
- **ARIA States**: Enforced `aria-expanded="false"` specifically on all `.submenu-toggle` instances structure.
- **Scroll Padding**: Prevented the fixed glass-nav header from obscuring keyboard-focused anchors via `scroll-padding-top: 100px;` applied to the HTML root.

### Changed
- **Image Accessibility**: Crawled all `public/` files and systematically parsed `<img>` paths missing an `alt=` attribute to inject meaningful semantic labels extracted from the base filename.

## [2026-03-28] - SEO & Social Media Metadata Enhancements

### Added
- **Node Scripts**: Created `scripts/update-seo.js` using `cheerio` to reliably parse and update static HTML files globally.
- **HTML Language**: Appended `<html lang="en-CA">` uniformly across all 69 static files.
- **Canonical URLs**: Added `<link rel="canonical" href="...">` tags to all documents to establish exact search indexing targeting `https://genesisrpg.com/`.
- **OpenGraph Identity Tags**: Inserted `<meta property="og:url" content="...">` and `<meta property="og:site_name" content="Genesis - The Role Playing Game">` to improve contextual social snippets.

### Changed
- **Absolute Social Media Assets**: Upgraded `og:image` and `twitter:image` tags from relative paths to structurally compliant absolute URLs (`https://genesisrpg.com/images/...`).
- **Formatting**: Auto-formatted all modified HTML files using Prettier for clean syntax maintenance.

## [2026-03-22] - Navigation & 404 Page Fixes

### Changed
- **Navigation Update**: Updated the "Caudex Universum" menu item across all HTML files to link correctly to the blog posts.
- **Typo Fix**: Corrected the spelling in the menu from "Caudex Universium" to "Caudex Universum".
- **404 Menu Consistency**: Replaced the truncated navigation menu on the 404 error page with the complete, responsive site header, ensuring all links use absolute paths to prevent resolution errors on nested paths.
- **Copyright Page**: Update the Published section to include the link to this site.

## [2026-03-19] - Mobile Navigation & Analytics Fixes

### Added
- **Google Analytics**: Verified that the GA tracking code (`G-WQ787F9BJ0`) is present on all 71 HTML pages, including injecting it into the missing `404.html` and `_downloads.html`.

### Fixed
- **Mobile Hamburger Menu (JavaScript)**: Stripped the Gatsby-specific `window.onGatsbyInitialClientRender` wrapper from the menu toggling functions in `public/js/main.js` and reattached the click listeners using a standard `DOMContentLoaded` event, ensuring the mobile toggle works natively on the static site.
- **Mobile Hamburger Menu (CSS Layout)**: Added `flex-wrap: wrap` to the header and `order: 3` to the search bar so it elegantly drops to a new line on mobile devices. This prevents the search input from squishing the menu toggle button.
- **Viewport Scaling**: Fixed an invalid HTML meta tag where `initialScale=1.0` was causing mobile browsers to ignore scaling. Replaced it with `initial-scale=1.0` across 71 files.

## [2026-03-18] - Site Optimization & Maintenance

### Added
- Custom "Lost in Space" 404 page.
- Lightning-fast Docs Search (client-side).
- Professional Print-Friendly Styles (Refined Header for clean printouts).
- "Made with Google Antigravity, Gemini, and Firebase" branding with text links.

### Changed
- Optimized CSS by moving inline styles to external file (`public/css/main.css`).
- Beautified all HTML files with Prettier.
- Optimized all images to WebP format for faster loading.
- Finalized conversion to 100% static site (removed Gatsby source/branches).
- Converted all internal links to relative paths for portability.
- Updated Google Antigravity URL to `https://antigravity.google/`.
- **Static Integrity**: Cleaned up the repository to be purely static by deleting Gatsby source code and development branches (`Genesis-dev`, `IPad2`, etc.).
- **Relative Linking**: Converted 69 absolute internal links (pointing to `theengine.com`) to relative paths, ensuring complete site portability across any hosting environment.
- **File Cleanup**: Removed redundant `static/` directory and synchronized the `master` branch as the primary production source.

### Fixed
- Mailgun 401 Unauthorized error (Domain and Secret formatting).

### Removed
- Stackbit branding and scripts from footer.
- All images and icons from footer links.
- **Stackbit Branding**: Completely removed "This Jamstack site was created with Stackbit" text and the Stackbit widget script from all production files.

## [2026-03-12] - Mailgun Integration & Performance Optimization

### Added
- **Mailgun Cloud Function**: Deployed a secure Node.js 22 backend function to handle contact form submissions via Mailgun API.
- **Global Stylesheet**: Created `/css/main.css`.
- **Custom 404 Page**: Implemented a "Lost in Space" thematic error page.
- **WebP Optimization**: Converted 153 images to WebP format.
- **Docs Search**: Implemented lightning-fast client-side search.
- **Print Optimization**: Added professional `@media print` rules; refined the printed header to be ultra-simple and space-efficient for tabletop play.
- **Code Beautification**: Formatted all HTML files with Prettier. Securely managed `MAILGUN_KEY`, `MAILGUN_DOMAIN`, and `MAILGUN_REGION` via Firebase CLI.

### Changed
- **CSS Performance**: Extracted redundant inline CSS from 68 HTML files into the global stylesheet, reducing page sizes by ~30KB each.
- **README Updates**: Cleaned up the README (removed Gitpod badge) and updated the screenshot link.
- **Screenshot Location**: Moved `GenesisScreenShot.png` to the repository root for better cross-platform support.
- **Git Sync**: Synchronized all branches across GitHub and GitLab remotes.

### Fixed
- **Mailgun 401 Errors**: Resolved authentication issues caused by domain mismatches between Firebase Secrets and Mailgun configuration.
- **Broken Image Links**: Fixed relative paths for the README screenshot on the live site.

## [Previous] - Static Hosting Migration

### Changed
- **Codebase Cleanup**: Removed Gatsby source files and build tools to leave a 100% static project structure.
- **Firebase Deployment**: Initial setup and deployment to Firebase Hosting.
- **Multi-Remote Support**: Configured concurrent synchronization with GitHub and GitLab.

[unreleased]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.50.0...HEAD
[1.50.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.49.0...v1.50.0
[1.49.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.48.0...v1.49.0
[1.48.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.47.0...v1.48.0
[1.47.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.46.0...v1.47.0
[1.46.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.42.0...v1.46.0
[1.41.3]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.41.2...v1.41.3
[1.41.2]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.41.1...v1.41.2
[1.41.1]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.41.0...v1.41.1
[1.41.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.40.1...v1.41.0
[1.40.1]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.40.0...v1.40.1
[1.40.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.39.0...v1.40.0
[1.39.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.38.1...v1.39.0
[1.38.1]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.38.0...v1.38.1
[1.38.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.37.0...v1.38.0
[1.37.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.36.0...v1.37.0
[1.36.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.35.0...v1.36.0
[1.35.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.34.0...v1.35.0
[1.34.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.33.0...v1.34.0
[1.33.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.32.0...v1.33.0
[1.32.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.31.1...v1.32.0
[1.31.1]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.31.0...v1.31.1
[1.31.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.30.1...v1.31.0
[1.30.1]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.30.0...v1.30.1
[1.30.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.21.0...v1.30.0
[1.21.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.20.0...v1.21.0
[1.20.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.19.0...v1.20.0
[1.19.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.18.1...v1.19.0
[1.18.1]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.18.0...v1.18.1
[1.18.0]: https://gitlab.com/theengine-public/interesting-octopus/-/compare/v1.17.0...v1.18.0
