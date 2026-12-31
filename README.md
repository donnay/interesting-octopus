# Genesis RPG ([GenesisRPG.com](https://genesisrpg.com))

[![GitLab CI/CD Pipeline](https://gitlab.com/theengine-public/interesting-octopus/badges/master/pipeline.svg)](https://gitlab.com/theengine-public/interesting-octopus/-/pipelines)
[![Firebase Hosting](https://img.shields.io/badge/Firebase-Hosting-FFCA28?logo=firebase&logoColor=black)](https://genesisrpg.com)
[![theEngine](https://img.shields.io/badge/Caudex_Machina-theEngine-00E5FF?logo=react&logoColor=black)](https://genesisrpg.com/machina/)
[![MCP Server](https://img.shields.io/badge/MCP_%26_OpenAPI_3.1-23_Tools_%2B_Public_Demo-10B981)](https://genesisrpg.com/regulum/about/mcp/)
[![theEngine — Genesis RPG MCP connector – tool definition quality and endpoint health on Glama](https://glama.ai/mcp/connectors/com.genesisrpg/the-engine/badges/score.svg)](https://glama.ai/mcp/connectors/com.genesisrpg/the-engine)
[![Eleventy Jamstack](https://img.shields.io/badge/11ty-Jamstack_v3-222222?logo=eleventy&logoColor=white)](https://www.11ty.dev/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Dual License: CC BY-NC-SA 4.0 + MIT](https://img.shields.io/badge/License-CC_BY--NC--SA_4.0_%2B_MIT-lightgrey.svg)](./LICENSE.md)

> A hard science-fiction tabletop role-playing game where adventures are limited only by your imagination! Originally created by high school students in Calgary, Alberta, Canada in 1985, remastered into an accessible Jamstack portal, interactive React web engine (**theEngine**), and deterministic Model Context Protocol (MCP) server.

<p align="center">
  <img src="src/assets/GenesisScreenShot.png" width="600" alt="Genesis RPG Screenshot">
</p>

---

## Table of Contents

- [The Four Caudex Books & Live Endpoints](#the-four-caudex-books--live-endpoints)
- [Quick Start — Connect an AI Client via MCP](#quick-start--connect-an-ai-client-via-mcp)
- [Monorepo Structure](#monorepo-structure)
- [Tech Stack & Architecture](#tech-stack--architecture)
- [Local Development, Testing & Deployment](#local-development-testing--deployment)
- [Security, Authentication & Privacy](#security-authentication--privacy)
- [Changelog Summary (`v1.0.0` – `v1.49.0`)](#changelog-summary-v100--v1490)
- [Contributing & Issue Tracking](#contributing--issue-tracking)
- [Copyright & Dual License](#copyright--dual-license)

---

## The Four Caudex Books & Live Endpoints

Genesis is organized into four interconnected books ("caudex") unified under `https://genesisrpg.com`:

| Surface | Live URL | Description |
| :--- | :--- | :--- |
| **Caudex Regulum** | [genesisrpg.com/regulum](https://genesisrpg.com/regulum/) | The Book of Rules: core percentile mechanics, character generation, Character Life, 5-step trauma combat across Procedures 1–3, Star Travel, adventures, and print-ready Paper Mode + downloadable Canon PDF. |
| **Caudex Centia** | [genesisrpg.com/centia](https://genesisrpg.com/centia/) | The Book of Knowledge: 11 player species with anatomical reference plates, PSF branch seals, economics & 605 equipment items, technology, and the 55-system 3D Star Catalog. |
| **Caudex Universum** | [genesisrpg.com/universum](https://genesisrpg.com/universum/) | The Book of Stories: canonical sci-fi short fiction and historical vignettes cross-linked directly to interactive operative dossiers and combat scenarios. |
| **Caudex Machina (`theEngine`)** | [genesisrpg.com/machina](https://genesisrpg.com/machina/) | Interactive React SPA suite with Just-in-Time Tutorial & Guided Tour (`? Tour`): Character Generator, Manual Character Creator (`/machina/manual`), Outfitter & Shop, Adventure Setup, Character Life, 5-Step Combat Wizard, Flight Calculator, Universe Personalities, Squads (`pc` & `aiPC`), Floating Dice Tray, and Admin Console. |
| **Digital Survival Tapes** | [genesisrpg.com/tapes](https://genesisrpg.com/tapes) | 1988 CRT solo & 4-player drop-in Co-op survival console powered by deterministic `theEngine` `1:100sd` math, live Gemini **MOTHER** narration, `MathAudit` telemetry, and Stripe Poly Solar Uplink billing. |
| **Free Zines (Issues 01–06)** | [`/regulum/adventures/zines/`](https://genesisrpg.com/regulum/adventures/zines/) | Six standalone 2.5-hour printable 4-page US Letter tabletop zines (*Dead Signal at Sedna* through *Siege at Berland Sea*) with downloadable PDFs under `/downloads/zines/` and zero rulebooks required. |
| **QR Tabletop Aids (Non-Canon)** | [`/play/`](https://genesisrpg.com/play/) & [`/uplink/`](https://genesisrpg.com/uplink/) | Offline-ready, mobile-first cassette mini-adventure companion aids (*MOTHER OS v3.88 QR Dice Deck* & *New Player Uplink*) paired with the cassette zines under *Caudex Regulum → Adventures*. |
| **Public MCP Endpoint** | [genesisrpg.com/mcp](https://genesisrpg.com/mcp) | Zero-auth Streamable HTTP MCP endpoint running the *Carakuss Dawn* combat showcase with HMAC-signed stateless `stateToken` continuity (`com.genesisrpg/the-engine`). Guide at [`/regulum/about/mcp/`](https://genesisrpg.com/regulum/about/mcp/). |
| **Print & LLM Indexes** | [`/downloads/Genesis-RPG-Original-Rulebook.pdf`](https://genesisrpg.com/downloads/Genesis-RPG-Original-Rulebook.pdf) | Print-ready 1988 two-column Original Canon Rulebook PDF (`18 MB`), plus machine-readable [`/llms.txt`](https://genesisrpg.com/llms.txt), [`/llms-full.txt`](https://genesisrpg.com/llms-full.txt), and [`/search-index.json`](https://genesisrpg.com/search-index.json). |

---

## Quick Start — Connect an AI Client via MCP

You can attach any Streamable HTTP MCP client (Google Antigravity, Gemini CLI, Claude Code/Desktop, Cursor) to the free, zero-auth **Carakuss Dawn** demo server without cloning the repo. Listed in the official MCP Registry (`com.genesisrpg/the-engine`) and verified on [Glama](https://glama.ai/mcp/connectors/com.genesisrpg/the-engine).

```json
{
  "mcpServers": {
    "theEngine-carakuss-demo": {
      "url": "https://genesisrpg.com/mcp"
    }
  }
}
```

- **Full 23-Tool Self-Hosted Suite (`mcp-combat/`):** Build locally from source to unlock all 23 deterministic TypeScript tools (character creation, Character Life hazards, 3D Delta-Warp flight, adventures, squad management, and 5-step combat with `mathAudit`), OpenAPI 3.1.0 (`/openapi.json`), REST endpoints (`/api/tools/:toolName`), `stdio` transport, and optional Cloud Firestore sync:
  ```bash
  cd mcp-combat
  npm install && npm run build
  npm run start:stdio   # or: PORT=8787 npm run start:http
  ```

---

## Monorepo Structure

```text
interesting-octopus/
├── src/                        # Static Lore & Rules Portal (Eleventy v3 + Nunjucks)
│   ├── regulum/                # Caudex Regulum rules, tables, combat example & /about/mcp/
│   ├── centia/                 # Caudex Centia species, tech, 3D star catalog & heraldry
│   ├── universum/              # Caudex Universum canonical short fiction
│   ├── assets/                 # Versioned CSS/JS, WebP art, occupation/PSF badges & Canon PDF
│   ├── .well-known/            # MCP Registry domain verification (mcp-registry-auth)
│   └── _includes/              # Base/section Nunjucks layouts and shared header/sidebar/footer
├── engine/                     # Caudex Machina SPA (React 18 + Vite 5 + Tailwind CSS 3.4)
│   ├── src/                    # Components, contexts, services, data modules & Vitest tests
│   └── scripts/                # Pre-rendered /machina/* social meta route generator
├── mcp-combat/                 # Deterministic MCP Server, OpenAPI 3.1 HTTP API & Carakuss demo
│   ├── src/demo/               # Stateless Streamable HTTP handler, HMAC tokens & Glama route
│   └── scripts/                # Entrypoint emitters & Cloud Function esbuild bundler
├── shared/genesis-rules/       # Shared UI-agnostic TypeScript rules core (charGen, flight, tables)
├── functions/                  # Firebase Cloud Functions v2 (GA4 MP, /mcp demo, share meta, cleanup)
├── e2e/                        # Playwright E2E suites (Mobile Safari, Mobile Chrome, Desktop Chrome)
├── scripts/                    # Link/asset verifier (verify-links.js) & PDF/badge generators
├── docs/                       # Architecture specs, GA4 analytics taxonomy & heraldry manifests
├── firestore.rules             # Cloud Firestore security & schema validation rules
├── firebase.json               # Hosting rewrites (/machina/**, /mcp, /share/*) & cache headers
├── server.json                 # Official MCP Registry manifest (com.genesisrpg/the-engine)
├── .eleventy.js                # Eleventy config + SHA-256 assetUrl cache-busting filter
├── eslint.config.mjs           # Root flat ESLint config across engine, functions & scripts
├── .gitlab-ci.yml              # Primary GitLab CI/CD pipeline (test -> e2e -> deploy -> release)
├── CHANGELOG.md                # Full release history (Keep a Changelog)
└── package.json                # Root workspace scripts (build:all, lint, test, test:e2e, build:pdf)
```

---

## Tech Stack & Architecture

- **Lore & Rulebook Portal:** [Eleventy (11ty)](https://www.11ty.dev/) v3 with Nunjucks templates, semantic `<div class="responsive-table">` tables, MathML formulas, Schema.org JSON-LD (`WebSite`, `Game`, `TechArticle`, `BlogPosting`, `BreadcrumbList`), print stylesheets, and SHA-256 `assetUrl` cache busting.
- **Interactive Game Engine (`engine/`):** [React 18](https://react.dev/) + [Vite 5](https://vitejs.dev/) + [Tailwind CSS 3.4](https://tailwindcss.com/) + React Router v7, mounted under `/machina/` on `https://genesisrpg.com/machina/`.
- **Rules Core & MCP Server (`shared/genesis-rules/`, `mcp-combat/`):** Pure TypeScript deterministic rules modules paired with [`@modelcontextprotocol/sdk`](https://modelcontextprotocol.io/) (`stdio` and Streamable HTTP), Zod schemas, and OpenAPI 3.1.0 REST endpoints.
- **Cloud Backend & Hosting (`functions/`, `firebase.json`, `firestore.rules`):** Firebase Hosting (`genesisrpg-site`), Firebase Auth, Cloud Firestore, and Cloud Functions v2 (`node:22`) for `genesisMcpDemo`, `characterShareMeta`, `publicDirectoryFeed`, `sendContactEmail`, and scheduled/manual cleanup.
- **Generative AI & Telemetry:** Client-side Bring-Your-Own-Key (BYOK) [Google Gemini API](https://ai.google.dev/) integration for character/squad portraits and Character Life narration; GA4 (`G-WQ787F9BJ0`) + server-side Measurement Protocol tracking with automated probe and localhost filtering.
- **Quality & CI/CD:** ESLint v9 flat config, internal link/asset audit (`scripts/verify-links.js`), Vitest (`engine` + `mcp-combat`), Node native `node:test` (`functions`), and Playwright (`Mobile Safari`, `Mobile Chrome`, `Desktop Chrome`), orchestrated by GitLab CI ([`.gitlab-ci.yml`](./.gitlab-ci.yml)).

---

## Local Development, Testing & Deployment

### Prerequisites
- **Node.js**: `22.x` LTS (matches GitLab CI & Cloud Functions)
- **npm**: `10.x` or later
- **Git**

### 1. Install Dependencies
Install dependencies in the root portal and each workspace package:

```bash
npm install
(cd engine && npm install)
(cd mcp-combat && npm install)
(cd functions && npm install)
```

### 2. Local Development Servers
Run only the service(s) you are working on:

```bash
# Eleventy rulebook & lore portal (http://localhost:8080)
npm run serve

# Caudex Machina React SPA dev server (engine/)
cd engine && npm run dev

# Full 23-tool self-hosted MCP & OpenAPI server (http://localhost:8787)
cd mcp-combat && PORT=8787 npm run dev:http
```

### 3. Build, Lint & Verify
```bash
# Build Eleventy portal -> public/, engine SPA -> public/machina/, and mcp-combat + demo bundle
npm run build:all

# Regenerate printable Canon PDF (public/ / src/assets/downloads/)
npm run build:pdf

# Run ESLint across engine/src, functions, and scripts
npm run lint -- --quiet

# Run link verifier + Vitest (engine & mcp-combat) + node:test (functions)
npm test

# Run Playwright cross-browser & mobile Safari E2E tests against public/
npm run test:e2e

# Run isolated 7-scenario Digital Tapes Solo & 4-player Co-op E2E suite
npm run test:e2e:tapes
```

### 4. CI/CD & Remotes
- **Primary Origin (`origin` — GitLab):** Pushes to `master` trigger [`.gitlab-ci.yml`](./.gitlab-ci.yml), running `test` (builds + lint + unit suites), `e2e` (Playwright in `mcr.microsoft.com/playwright:v1.65.1-noble`), Firebase Hosting & Cloud Functions `deploy` to `genesisrpg-site`, and tagged GitLab releases.
- **Public Mirror (`github`):** Mirrors public history at `https://github.com/donnay/interesting-octopus.git`.

---

## Security, Authentication & Privacy

- **Staff & Admin RBAC:** Administrative privileges (Admin Dashboard `/machina/admin`, upper-right Admin Menu, `system_catalogs` writes, anonymous record cleanup) require both a staff email (`*@theengine.com` or `kevindclarke@gmail.com`) **and** `emailVerified === true`, enforced server-side in [`firestore.rules`](./firestore.rules) (`isEngineStaff()`) and [`functions/src/shared.js`](./functions/src/shared.js) (`assertStaffAuth()`), and mirrored client-side in [`engine/src/context/AuthContext.jsx`](./engine/src/context/AuthContext.jsx) and [`src/assets/js/main.js`](./src/assets/js/main.js).
- **BYOK Gemini Keys & Rate Limits:** Gemini API keys remain user-supplied in browser storage; public `/mcp` requests use stateless HMAC-SHA256 `stateToken`s (`timingSafeEqual`, 24h TTL) with per-IP rate limiting and capped Cloud Function concurrency.
- **Registered Accounts & Transport Security:** Saving characters, creating squads, and configuring Gemini API keys require a registered (non-anonymous) Firebase account on same-origin `genesisrpg.com` (`isNonAnonymousAuth()` in `firestore.rules` and `storage.rules`); Firebase Hosting serves `Strict-Transport-Security`, `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Content-Security-Policy-Report-Only` headers.
- **Anonymous Session Lifecycle:** Legacy temporary guest records (`createdByAnonymous: true`) are soft-deleted after 48 hours and purged after 7 days by scheduled Cloud Functions while leaving signed-in/upgraded accounts untouched.

---

## Changelog Summary (`v1.0.0` – `v1.49.0`)

Currently at **v1.49.0** (2026-12-29). See [CHANGELOG.md](./CHANGELOG.md) for file-by-file details across every release.

- **`v1.49.0` (2026-12-29) — Complete 572/572 Equipment & Vehicle Illustration Catalog, ElevenLabs Voice Briefings, Onsite Stripe Embedded Checkout & Free Zines Polish:**
  - Completed all **572 / 572 (100%)** Year 2239 equipment, weapon, armor, tech, medical, vehicle, starship, creature, and foodstuff studio plates with Canon-first `1988 Canon` ↔ `Year 2239 Plate` lightbox integration across `/machina/shop`, Character Sheet, Character Vault, Combat Wizard, Equipment Tables row hovercards, and the new **Visual Equipment Compendium** at [`/centia/technology/gallery/`](https://genesisrpg.com/centia/technology/gallery/) (`#173`).
  - Mastered **ElevenLabs neural voice mission briefings** for all 6 Digital Tapes, launched **onsite Stripe Embedded Checkout** (`#208`) with dedicated tracked conversion routes (`/tapes/:tapeSlug/unlock`, `/tapes/plans`, `#206`), animated one-shot Mission Briefing auto-collapse (`#207`), Tape 02 paywall & post-Tape feedback (`#203`, `#205`), and Stripe Managed Payments error handling (`#212`).
  - Standardized **Zine vs. Tape** terminology (`Zine 01`–`Zine 06`), added accessible **Free Zines row hovercard dossiers**, streamlined **Digital Tapes shelf navigation** (`#204`), fixed `/tapes/` redirect loops, and completed **Google crawl/SEO** (`#209`) and **navigation/link integrity** (`#211`) fixes.

- **`v1.48.0` (2026-12-26) — Digital Survival Tapes (`/tapes`), Free Tabletop Zines (Issues 01–06), Unified Adventures CRUD, Universal `mathAudit`, & SEO/Mobile Polish:**
  - Published the **Free Zines (Issues 01–06)** archive at [`/regulum/adventures/zines/`](https://genesisrpg.com/regulum/adventures/zines/) with 6 standalone 2.5-hour printable 4-page US Letter PDFs (`/downloads/zines/`), sidebar & breadcrumb integration, and Markdown `{#id}` heading anchors.
  - Launched **Digital Survival Tapes (`/tapes`, `/tapes/tape-01`)** with deterministic `theEngine` `1:100sd`/`1:10sd` combat & trauma math, live Gemini **MOTHER** narration, 4-player drop-in Co-op via 4-letter ship codes, Stripe Checkout/Billing Portal, and an isolated 7-scenario Playwright E2E suite (`npm run test:e2e:tapes`) wired into GitLab CI (`#200`, `#201`).
  - Shipped the **Unified 3-Format Admin Adventures & Digital Tapes CRUD** (`#196`) with BYOK Gemini drafting (`gemini-3.5-flash-lite`) & Export-for-Repo packs, **Universal `mathAudit` Telemetry** across MCP tools & `/machina/`, **Feature Updates & Tool Guides Hub** (`/regulum/about/updates/`, `#195`), **Admin Firebase Usage & Blaze Cost Widget**, expanded **Writers' Guide to Genesis**, bespoke *Caudex Universum* story illustrations, mobile bottom nav + offline rulebook SW caching, Mailgun squad invites, print/iOS PWA polish, and **GSC SEO & Indexing Cleanup** (`#199`).

- **`v1.47.0` (2026-12-07) — Just-in-Time Machina Tutorial, 1988 Two-Column Canon PDF, Cassette Mini-Adventures & QR Aids, and Performance/Security Hardening:**
  - Shipped the **Just-in-Time Caudex Machina Tutorial & Guided Tour** (`MachinaTutorial`) with first-visit Welcome Modal, non-blocking bottom-right coach cards across all 12 tools, **`? Tour`** Hub, and zero-PII GA4 telemetry (`tutorial_begin`, `tutorial_complete`, `machina_tutorial_step`).
  - Rebuilt the **Original Canon Rulebook PDF** (`278 pages`, `58 canon chapters`) in the classic 1988 two-column print layout with the Genesis v3 SVG running header, stepped black left-edge thumb-index tabs (`1 About`–`10 Stories`), full-column race hero portraits, headerless full-page Character Sheets, and smart table pagination.
  - Added two non-canon cassette-zine mini-adventures under *Caudex Regulum → Adventures* (**Tape 01: Dead Signal at Sedna** & **Tape 02: The Andromedian Rose**) plus offline-capable QR tabletop aids at **`/play/`** and **`/uplink/`** (pre-compiled ~11 KB Tailwind + `sw.js`).
  - Compressed 26 oversized WebP illustrations (`-3.94 MB`), enabled Eleventy `esbuild` CSS/JS minification + automatic `loading="lazy"`, added HSTS/`Permissions-Policy`/CSP-Report-Only headers, enforced registered accounts in `firestore.rules`/`storage.rules`, moved Privacy/Terms/Donate under *About*, and switched Firebase Auth to same-origin `genesisrpg.com`.

- **`v1.42.0` – `v1.46.0` (2026-12-04 to 2026-12-05) — Navigation & Wayfinding Upgrade, WebP Portrait Pipeline, `Regulum+` Cold Tables, Sol & Propulsion Lore, and Carakuss Dawn Personalities:**
  - Added unified global navigation, persistent header **`Search (/ or ⌘K)`**, visible breadcrumbs across all 2-/3-level pages and `theEngine` (`MachinaContextBar` with contextual **Rulebook Reference** links), `Navigate Universum` story sidebar, collapsible mobile `Jump to Section` TOC, canonical spelling cleanup, and 301 redirects for legacy slugs & `https://engine.genesisrpg.com/` (`v1.46.0`).
  - Built client-side WebP portrait compression (`imageOptimizer` + `portraitStorageService`) and migrated 37 existing Cloud Storage/inline portraits across 49 Firestore documents (`38.89 MB → 5.84 MB`, `-85%`), alongside long-lived edge caching, Firestore `preconnect`, and `firebase-admin` v14 modular SDK fixes (`v1.46.0`).
  - Expanded *Caudex Centia* with the canonical **Sol System** data record + downloadable Blank Planetary Projection Map (PDF/PNG/JPG/WebP), **Interstellar Direct-Link Wormhole Communications**, and **Sublight & Maneuver Propulsion** (Chemical TL 8–9, Ion TL 10, Nuclear Fusion TL 10, Tanaian Reactionless TL 13), added 5 WebP illustrations to *An Interstellar Christmas*, and added **Nixole** and **K'tchk** (*Sleeping Aracnian*) to the 17 canonical Universe personalities (`v1.46.0`).
  - Shipped **`Regulum+`** Cold & Cryogenic Exposure Tables (`#2.10+` & `#2.11+`), Firebase Cloud Storage portrait hosting (`storage.rules`), GA4 save-wall/print/PDF/staff tracking, Microsoft Clarity, and sequential binder pagination (`v1.42.0–v1.45.0`).

- **`v1.41.0` – `v1.41.6` (2026-12-02 to 2026-12-04) — Live `/mcp` Launch, Registry Publishing, CWV & Browser Hardening:**
  - Launched 1-click **Copy Reddit MD** statblocks & combat recaps, homepage hero CTAs, and the interactive `/regulum/about/mcp/` live sandbox (`v1.41.0`), later upgraded with stateful Step 1–5 progression and mobile sandbox hiding (`v1.41.5`).
  - Published `com.genesisrpg/the-engine` to the official MCP Registry (`server.json` + `.well-known/mcp-registry-auth`, `v1.41.1`) and added Glama domain verification (`/mcp/.well-known/glama.json`, `v1.41.2`).
  - Tuned Core Web Vitals (CLS/LCP/INP) and filtered automated directory probes out of GA4 telemetry (`v1.41.3`), eliminated Safari stale CSS `@import` caching via SHA-256 `assetUrl` hashes and explicit SVG sizing (`v1.41.4`), and enforced `emailVerified === true` across all client-side admin/staff UI gates (`v1.41.6`).
- **`v1.39.0` – `v1.40.1` (2026-11-30 to 2026-12-02) — Manual Character Creator, Quality Gates & GA4 Parity:**
  - Built `/machina/manual` with autosave drafts and Vault edit mode alongside flat ESLint gating, Playwright E2E CI, and modularized Node 22 Cloud Functions (`v1.39.0`).
  - Instrumented full-stack GA4 funnel telemetry across the portal, `theEngine`, and `/mcp` (`v1.40.0`), suppressed analytics on local/preview/WebDriver sessions (`v1.40.1`), and updated Character Life narration models (`gemini-3.5-flash-lite`).
- **`v1.33.0` – `v1.38.1` (2026-11-29) — Canonical Universe, Admin CRUD, Print Mode & Media Heraldry:**
  - Launched the site-wide draggable Floating Dice Tray (`v1.33.0`), Upper-Right Admin Menu + live catalog CRUD/JSON import-export (`v1.34.0`), 15 canonical Universe character dossiers cross-linked to stories (`v1.35.0`), official PolySolar Foundation (PSF) seals (`v1.36.0`), Occupation emblems, high-res anatomical plates, and Printable Paper Mode + Canon PDF (`v1.37.0`), plus unified `genesisrpg.com/machina/` hosting, image deduplication, and hardened `firestore.rules` (`v1.38.0–v1.38.1`).
- **`v1.30.0` – `v1.32.0` (2026-11-28 to 2026-11-29) — Public `/mcp` Endpoint, Rulebook Tie-Ins & 3D Star Catalog:**
  - Shipped the stateless public `/mcp` showcase (`Carakuss Dawn`, 100% benchmark parity), *The Rising Sun* epilogue tie-in, Table `#1.11` height formulas, and contextual `.machina-callout` banners (`v1.30.0–v1.30.1`), followed by GA4 Measurement Protocol (`v1.31.0`), Table `#1.16` + formula/table accessibility QA (`v1.31.1`), and the 55-system 3D Star Catalog with calibrated `DeltaRatio` flight math (`v1.32.0`).
- **`v1.16.0` – `v1.21.0` (2026-11-24 to 2026-11-27) — `theEngine` Full Gameplay Modules & 23-Tool MCP Core:**
  - Added the Admin Dashboard (`v1.16.0`), TypeScript Combat Engine + 5-Step Combat Wizard + initial MCP/OpenAPI server (`v1.17.0`), Adventure Setup & Character Life (`v1.18.0`), 605-item Outfitter & Shop (`v1.19.0`), expanded 23-tool `shared/genesis-rules/` + `aiPC` squad companions + CDN cost guardrails (`v1.20.0`), and 48h/7d anonymous cleanup + `/regulum/about/mcp/` (`v1.21.0`).
- **`v1.0.0` – `v1.15.0` (2026-11-07 to 2026-11-24) — Jamstack Foundation & Portal Remaster:**
  - Migrated to root-relative Eleventy SSG templates (`v1.0–v1.1`), automated GitLab CI deploys & mobile PageSpeed tuning (`v1.2`), `/llms.txt` + Schema.org + `sitemap.xml` (`v1.3`), initial React/Vite Engine + WebP conversion (`v1.4`), `characterShareMeta` + dark theme (`v1.5–v1.6`), and unified header/navigation/search shortcuts (`v1.13–v1.15`).

---

## Contributing & Issue Tracking

- **Issue Tracker:** Issues, milestones, and CI pipelines are tracked on GitLab at [theengine-public/interesting-octopus/-/issues](https://gitlab.com/theengine-public/interesting-octopus/-/issues).
- **Contributor Guide:** Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a Merge Request.

---

## Copyright & Dual License

### COPYRIGHT — GENESIS: THE ROLE PLAYING GAME

Genesis is Copyright © of **Inkeptum Ultra Visio**, 1985 (Canadian Copyright Registration REG 346387).

All foundational intellectual property, statutory copyright, and exclusive commercial compensation rights for all Genesis materials created prior to online publication — including the 1st Edition (1986), 2nd Edition (1990), and unpublished 3rd Edition manuscripts — are retained in full by **Inkeptum Ultra Visio** (Kevin D. Clarke & Noel W. Clarke) under the Canadian Copyright Act.

#### EDITION HISTORY
- **1st Edition**: 1986
- **2nd Edition**: 1990
- **3rd Edition**: Unpublished pre-online manuscript
- **3rd Edition (v3) Remastered**: Published online at [genesisrpg.com](https://genesisrpg.com) and maintained on [GitLab](https://gitlab.com/theengine-public/interesting-octopus)

#### DUAL LICENSING (`CC BY-NC-SA 4.0` + `MIT`)
- **Rules, Lore, Fiction & Artwork (`src/`) — [CC BY-NC-SA 4.0](./LICENSE.md):** Freely usable and adaptable for personal play and non-commercial community projects with attribution to **Inkeptum Ultra Visio** and ShareAlike under **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International**.
- **Portal Templates, Engine & Server Code (`engine/`, `mcp-combat/`, `shared/`, `functions/`, `scripts/`) — [MIT License](./LICENSE-CODE.md):** Open-source MIT terms for software tooling and web application code (excluding Genesis game text, lore, data manifests, and brand artwork).
- **Contributor Grant & Commercial Rights:** By submitting a contribution, you agree your contribution is provided under the applicable license above. Commercial reproduction or print distribution in whole or in part without express written permission from Inkeptum Ultra Visio is reserved; contact [genesisrpg.com/contact](https://genesisrpg.com/contact/) for inquiries.
