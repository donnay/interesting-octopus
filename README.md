# ✨ Genesis RPG ([GenesisRPG.com](https://genesisrpg.com)) ✨

[![GitLab CI/CD Pipeline](https://gitlab.com/theengine-public/interesting-octopus/badges/master/pipeline.svg)](https://gitlab.com/theengine-public/interesting-octopus/-/pipelines)
[![Firebase Hosting](https://img.shields.io/badge/Firebase-Hosting-FFCA28?logo=firebase&logoColor=black)](https://genesisrpg.com)
[![theEngine](https://img.shields.io/badge/Caudex_Machina-theEngine-00E5FF?logo=react&logoColor=black)](https://genesisrpg.com/machina/)
[![MCP Server](https://img.shields.io/badge/MCP_&_OpenAPI_3.1-23_Tools-10B981)](https://genesisrpg.com/regulum/about/mcp/)
[![theEngine — Genesis RPG MCP connector – tool definition quality and endpoint health on Glama](https://glama.ai/mcp/connectors/com.genesisrpg/the-engine/badges/score.svg)](https://glama.ai/mcp/connectors/com.genesisrpg/the-engine)
[![Eleventy Jamstack](https://img.shields.io/badge/11ty-Jamstack-222222?logo=eleventy&logoColor=white)](https://www.11ty.dev/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-20_LTS-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License: CC BY-NC-ND 4.0](https://img.shields.io/badge/License-CC_BY--NC--ND_4.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-nd/4.0/)

> A hard science fiction tabletop role-playing game where adventures are limited only by your imagination! Originally created by high school students in Calgary, Alberta, Canada, remastered into a modern, accessible site, and published for all to enjoy.

<p align="center">
  <img src="public/GenesisScreenShot.png" width="600" alt="Genesis RPG Screenshot">
</p>

The rules and universe of Genesis are organized into books or "caudex":
- **Caudex Regulum**: The Book of Rules (Mechanics, Character Creation, Combat, Star Travel).
- **Caudex Centia**: The Book of Knowledge (Species, Technology, Star Systems, History, Politics).
- **Caudex Universum**: The Book of Stories (Canonical short fiction and historical vignettes).
- **Caudex Machina**: [**theEngine**](https://genesisrpg.com/machina/) (Interactive Character Generator, Outfitter & Shop, Adventure Setup, Character Life, 5-Step Combat Wizard, Flight Calculator, Personalities, Squads & `aiPC` Companions, Dice Roller Tray, and the 23-tool [MCP & Agent API Server](https://genesisrpg.com/regulum/about/mcp/)).

---

## 🚀 Recent Updates & Remaster Highlights

### Version 1.21.0 (2026-11-27) — Anonymous Record Auto-Cleanup, Public MCP & Agent API Guide, Crawler Static Shell & Bundle Trimming
- **Automatic Anonymous Record Lifecycle (`functions/cleanupAnonymous.js`, `functions/index.js`, `firestore.rules`, `AdminDashboard.jsx`)**: Scheduled 6-hour Cloud Function (`scheduledAnonymousRecordCleanup`) and on-demand Admin Console trigger (`runAnonymousRecordCleanup`) automatically mark anonymous-created records (`characters`, `public_characters`, `teams`, `adventures`) as `Status: 'Deleted'` after 48 hours and permanently remove them after 7 days while protecting upgraded accounts.
- **Public MCP & Agent API Guide (`/regulum/about/mcp/`)**: Dedicated developer and AI-agent connection guide covering `stdio` and Streamable HTTP (`/mcp`, `/openapi.json`) transports, 3-step `aiPC` companion integration, and all 23 deterministic tools, linked across global navigation, `sitemap.xml`, `search-index.json`, and `/llms.txt`.
- **Descriptive `/machina/` Static Shell & Mobile Entry Trimming (`engine/index.html`, `firebase.json`, `App.jsx`, `geminiService.js`)**: Added Schema.org `SoftwareApplication` JSON-LD, expanded social preview cards, a semantic `<noscript>` tool directory, explicit `Cache-Control: no-cache` HTML shell headers paired with `immutable` asset caching, and deferred `@google/genai` (`462 KB`) + chargen modules so the main entry bundle drops from `208 KB` to `53.8 KB` (`14.6 KB` gzip).

### Version 1.20.0 (2026-11-27) — 23-Tool Deterministic MCP Server, `aiPC` Squad Companions & CDN Cost Guardrails
- **Expanded Rules Core & 23-Tool MCP / OpenAPI 3.1 Server (`shared/genesis-rules/`, `mcp-combat/`)**: Shared UI-agnostic TypeScript rules core powering 23 zero-LLM-math tools across Character Generation, Character Life, Adventure Setup, Squads, Flight Calculator, and 5-Step Combat with `mathAudit` traces and optional Cloud Firestore sync.
- **AI Game Master Squad Companions (`aiPC`)**: Added `pc` / `aiPC` control modes, 5 canonical Tactical Doctrines, public `aiPC` recruitment, 1-click Auto-Outfit in Outfitter & Shop, and guided `aiPC` turns in Combat Wizard and Character Life.
- **Firebase Spike-Protection & Cost Guardrails**: Added Fastly CDN-cached `publicDirectoryFeed`, character portrait deduplication, 3-minute client TTL read caches, and Cloud Functions `maxInstances` caps.

### Version 1.19.0 (2026-11-25) — Caudex Machina Outfitter & Genesis Shopping Experience (`/machina/shop`)
- **605-Item Canonical Storefront**: Interactive equipment exchange across *Caudex Centia* Tables `#10.1`–`#10.25` with Dit-Disk wallets, currency conversion, supply/demand pricing formulas, and orbital ferry transit calculator.

### Version 1.18.0 (2026-11-24) — Character Life (`/machina/life`) & Adventure Setup (`/machina/adventure`)
- **Adventure Setup & Character Life Simulators**: Guided 3-step team/adventure/scene briefing wizard and Chapter 2 environmental hazard, encumbrance, healing, skill trial, and aging resolution with optional Gemini narration.

### Version 1.17.0 (2026-11-24) — Caudex Machina Combat Wizard, Canonical Combat Engine & MCP / OpenAPI Service
- **Caudex Machina Core Combat Engine (`mcp-combat/src/engine/`)**: Extracted canonical Genesis RPG combat tables, racial profiles, weapons/armors, and 5-step combat mechanics into a zero-dependency TypeScript single source of truth with a swappable `CombatTableProvider`.
- **Self-Discoverable MCP & REST/OpenAPI 3.1 Server (`mcp-combat/`)**: Added `@modelcontextprotocol/sdk` server over `stdio` and Streamable HTTP (`/mcp`) alongside `/openapi.json` (OpenAPI 3.1.0), `/api/tools/:toolName`, `/api/resources`, and `/llms.txt`, supporting both stateful (`encounter_id`) and stateless (`encounter_state`) sessions.
- **Interactive Combat Wizard UI (`/machina/combat`)**: Integrated the React Combat Wizard & Newbie GM Co-Pilot importing directly from `mcp-combat/src/engine/` and wired pre-rendered navigation across Caudex Machina and the Lore Portal.
- **CI Deploy Serialization**: Added `resource_group: production` in `.gitlab-ci.yml` to serialize concurrent branch and tag Firebase deployments cleanly.

### Version 1.16.0 (2026-11-24) — Site Administration Console, Top Utility User Menu, Printable Character Sheet PDF & Rulebook Table Polish
- **Foundation Administration Console & Discreet Footer Link**: Added a discreet *Admin Menu* link in the sub-footer routing to `/machina/admin`, enabling authorized administrators to inspect all registered and guest site users, authentication telemetry, and created character sheets and operative squads.
- **Top Utility Bar User Menu**: Added an interactive User Menu dropdown on the Login / User Name button in the top utility bar across both the Lore Portal and Caudex Machina (`/machina/`), housing *My Characters*, *My Teams*, *AI Key Configuration*, and *Log Out*.
- **Printable PDF Character Sheet Download**: Added the official 2-page printable *Genesis-Character-Sheet.pdf* download button at the top of the Character Sheet page (`/regulum/characters/character-sheet/`).
- **Mobile Hamburger Menu & Footer Refinements**: Unified mobile navigation drawer CSS in `site-chrome.css` across the entire portal and engine, restored responsive horizontal footer padding, and tightened vertical spacing between footer menu items.
- **Rulebook Table & Combat Example Polish**: Converted the *Economics & Commerce* currency conversion graphic into a semantic HTML table, aligned all `<pre>` calculation blocks on the *Combat Example* page, repaired *Table #10.5 - Miscellaneous* column alignment, and promoted *Tables #10.24 & #10.25* to top-level `<h2>` TOC headings.

### Version 1.14.0 (2026-11-21) — Character Generator Save Ergonomics, Light Theme Contrast, Search Tooltips & Hierarchical Equipment
- **Interactive Cloud Save Workflow**: Added a duplicate "Save to Cloud" button at the bottom of the Character Generator (after Generative AI portrait generation) and integrated a direct, interactive "Sign In" link inside unauthenticated save alerts to open the Foundation Database modal without losing rolled attributes.
- **Light Theme Contrast Hardening**: Fixed light mode text contrast on `#masthead` navigation links across Caudex Machina, corrected low-contrast badge and border styling on light-mode Character Sheets, and upgraded the 404 page for WCAG AAA compliance in both light and dark themes.
- **Search Shortcut Guidance Tooltip**: Added animated tooltip popups informing users of keyboard shortcuts (`Cmd + K`, `Ctrl + K`, `/`, and `Esc`) when search inputs are focused or invoked.
- **Hierarchical Equipment Subsections**: Reorganized the extensive Technology Equipment chapter into 5 logical categories with nested `<h3>` items, fitting the right-hand Table of Contents neatly on screen, moving Power Suits to Clothing, and placing Equipment Tables at the end of the section.
- **Reliable Share Links**: Resolved share URL routing with dedicated Cloud Function redirects preventing client-side loops while serving rich social crawler meta previews.

### Version 1.13.0 (2026-11-21) — Social Cards, Homepage Quickstart & Google Analytics 4 Auth Tracking
- **Social Media Metadata & Default Site Logo Fallback**: Configured high-resolution OpenGraph and Twitter card artwork across all 70 canonical dossiers with unified site logo fallbacks.
- **Homepage Quickstart Path**: Replaced the generic hero button with a high-contrast two-button quickstart callout (*Read the Introduction* & *Create a Character*).
- **Google Analytics 4 Auth Tracking**: Embedded privacy-conscious GA4 authentication event tracking across Google, Email/Password, and Anonymous guest logins in Caudex Machina.
- **Caudex Machina Unified Navigation**: Added the dedicated 'Caudex Machina' top-level navigation dropdown across both the main website and Genesis Engine, featuring deep links to the Character Generator, Universe Archive, Character Vault, Character Teams, Dice Roller Tray, and AI Key Configuration.
- **Portal & Engine Layout Parity**: Replicated the official Genesis portal header, mobile navigation drawer, responsive search, and footer across `engine.genesisrpg.com` with matched vertical menu positioning and identical logo dimensions.
- **AI Portrait Seed Consistency for Teams**: Operative portrait generation seeds are stored and reused during team portrait synthesis to ensure facial and racial visual consistency across squads.
- **Dedicated AI Key Configuration**: Converted Gemini Nano Banana API key management into a full dedicated page view with status indicators and direct Google AI Studio billing links.
- **High-Contrast Combat Table Readability**: Standardized category section headers across Caudex Regulum combat tables with high-contrast `#4f5153` styling for WCAG AAA compliance in both dark and light modes.

### Version 1.6.0 (2026-11-15) — Engine RBAC, Markdown Dossier, Standardized Rule Tables & Methods v5
- **Editable Character Dossier Narrative**: Players can write, format, and preview character backstories using full Markdown formatting with persistent synchronization to Cloud Firestore.
- **Engine Sub-domain Dark/Light Theme Control**: Added instant theme toggle to `engine.genesisrpg.com` sharing `localStorage` preferences with the main website.
- **Public Universe Directory & Role-Based Access Control**: Added universal character curation where editing Universal Characters is strictly restricted to authenticated `@theengine.com` accounts.
- **Rule Table Numbering Standardization**: Standardized all Caudex Regulum table headers and text cross-references across Chapter 1 (Character Generation), Chapter 2 (Character Life), and Chapter 3 (Combat) to uniform `Table #<Chapter>.<TableNum> - <Title>` formatting.
- **Methods Page Version 5 Documentation**: Documented Version 5 Jamstack & Genesis Engine architecture with live links to [engine.genesisrpg.com](https://engine.genesisrpg.com) and the [GitLab repository](https://gitlab.com/theengine-public/interesting-octopus).
- **Repository License & Copyright Alignment**: Updated `LICENSE.md` with explicit CC BY-NC-ND 4.0 terms, badges, and cross-references matching the website copyright documentation.
- **Safari Display & Theme Fixes**: Corrected logo aspect ratio constraints and theme persistence quirks on Safari.

### Version 1.5.0 (2026-11-14) — Dynamic Social Meta Previews, Engine Enhancements & Dark Theme
- **Serverless Dynamic Social Previews (`characterShareMeta`)**:
  - Implemented and deployed an HTTPS Cloud Function (`characterShareMeta`) with Firebase Hosting rewrites for `/share/:sheetId`.
  - Crawlers (Discord, Twitter/X, Facebook, iMessage, WhatsApp, Slack, LinkedIn) dynamically receive pre-rendered HTML with character-specific Open Graph, Twitter Card, and Schema.org `Person` JSON-LD metadata displaying name, species, occupation, primary attributes, and portraits.
- **Client-Side Dynamic SEO Meta**: Added `seoMeta.js` updating page title and social meta tags in real-time within the Single-Page Application as characters are created, loaded, or edited.
- **Main Website Dark Theme**: Added a responsive dark mode toggle in the site header with persistent user preferences in `localStorage` and customized dark styling for tables, navigation, and content.
- **Google API Key Guardrail**: Enforced mandatory Gemini API key configuration before triggering character portrait synthesis.
- **Foundation Database Rebranding**: Rebranded legacy "HoloNet" references across the Engine to canonical **Foundation Database**.
- **Interactive Character Customization**: Made generic language slots (#9–13) and additional skill slots (#61–69) editable with persistent synchronization to Cloud Firestore and local storage.
- **Deep-Linked Rule Tables**: Directly linked Primary Attributes and character generation tables on the character sheet to their exact anchors in Caudex Regulum (`char-gen-tables`).

### Version 1.4.0 (2026-11-14) — Genesis Gameplay Engine & WebP Modernization
- **Genesis Game-Play Engine (`engine.genesisrpg.com`)**: Standalone React/Vite web application featuring character generation, dice tray, authentication, and Cloud Vault.
- **Asset Modernization**: Converted diagrams and illustrations across Caudex Regulum and Centia to crisp, high-resolution WebP format.

### Version 1.3.0 (2026-11-07) — Crawler & Generative AI Optimization
- **AI & LLM Machine-Readability**: Added [`/llms.txt`](file:///src/llms.txt) and [`/llms-full.txt`](file:///src/llms-full.txt) following open standards, providing structured universe, rule, and species summaries for AI research agents (ChatGPT, Claude, Perplexity, Gemini).
- **Automated XML Sitemap**: Eleventy template generating dynamic [`/sitemap.xml`](file:///src/sitemap.xml.njk) covering all 67+ canonical documentation chapters and story pages with priorities and change frequencies.
- **Search Engine Guidance**: Added [`/robots.txt`](file:///src/robots.txt) allowing crawler access and pointing to the sitemap.
- **Semantic JSON-LD Structured Data**: Embedded Schema.org entities across all layouts:
  - `WebSite` & `Game` entities on the home and layout level.
  - `TechArticle` and 3-tier `BreadcrumbList` across all rules and documentation chapters.
  - `BlogPosting` and `BreadcrumbList` across all fiction stories.
- **Story Asset Fixes**: Restored missing hero background image (`Full_JungleCamp.webp`) and thumbnails for "Welcome to Taleneed".

### Version 1.2.0 (2026-11-07) — CI/CD Pipeline & Mobile Performance
- **GitLab CI/CD Automated Deployment**: Configured `.gitlab-ci.yml` pipeline with automated test, build, and deploy stages using Google Cloud Service Account authentication (`FIREBASE_SERVICE_ACCOUNT`) to deploy directly to Firebase Hosting on commits to `master`.
- **Mobile PageSpeed Optimization (Boosted to 91+)**:
  - Hero image preload (`<link rel="preload" as="image" fetchpriority="high">`).
  - Non-render-blocking Google Fonts loading (`media="print" onload="this.media='all'"`).
  - Explicit image dimension attributes (`width` and `height`) to prevent Layout Shifts (CLS).
  - Below-the-fold image lazy loading (`loading="lazy"`).
  - 1-year immutable caching headers (`max-age=31536000, immutable`) for images in `firebase.json`.
  - Fixed syntax error in `site.webmanifest`.

### Version 1.1.0 (2026-11-07) — Eleventy SSG Architecture & Navigation
- **Eleventy Architecture**: Converted the static site into a DRY Eleventy setup using Nunjucks layouts (`base.njk`, `doc.njk`, `blog.njk`) and modular partials (`header.njk`, `docs-sidebar.njk`, `footer.njk`).
- **Sidebar Navigation State**: Added auto-expansion for active parent/sub-menus based on URL path and `sessionStorage` persistence so manually expanded accordions stay open during page navigation.
- **Automated Link Verification**: Added `scripts/verify-links.js` (`npm test`) auditing all internal links, anchors, and media assets.
- **Blog Feed Restoration**: Restored story grid on `/blog/` and canonical hero images across story pages.

### Version 1.0.0 (2026-11-07) — URL & Asset Resolution
- Converted all links, body references, and image maps to root-relative paths, eliminating 404s caused by Firebase `cleanUrls` trailing slash behavior.
- Purged dead Gatsby runtime bundles, unneeded preloads, and unused third-party CDNs.

---

## 🛠 Tech Stack & Tooling

- **Documentation Portal**: [Eleventy (11ty)](https://www.11ty.dev/) v3 with Nunjucks (`.njk`)
- **Digital Engine (Caudex Machina)**: [Vite](https://vitejs.dev/) + [React](https://react.dev/) + [Tailwind CSS](https://tailwindcss.com/)
- **Backend & Cloud Services**: [Cloud Firestore](https://firebase.google.com/docs/firestore), [Firebase Authentication](https://firebase.google.com/docs/auth), [Cloud Functions for Firebase](https://firebase.google.com/docs/functions)
- **Generative AI Services**: [Google Gemini API](https://ai.google.dev/) (Nano Banana Character Portrait & Team Synthesis)
- **Hosting & Global CDN**: [Firebase Hosting](https://firebase.google.com/products/hosting) (`genesisrpg-site` / `genesisrpg.com` & `genesisrpg-engine` / `engine.genesisrpg.com`)
- **CI/CD**: GitLab CI (`.gitlab-ci.yml`)
- **Verification**: Node.js HTML and asset link auditor (`scripts/verify-links.js`)

---

## 💻 Development & Workflow

### 1. Install Dependencies
```bash
npm install
```

### 2. Local Preview
Start the local Eleventy development server with live reload:
```bash
npm run serve
```
Open `http://localhost:8080` in your browser.

### 3. Build & Test
Compile the static site to the `public/` directory and run internal link verification:
```bash
npm run build
npm test
```

### 4. Deployment
Commits pushed to the `master` branch automatically trigger the GitLab CI/CD pipeline, which tests, builds, and deploys the site to Firebase Hosting.

Manual deploy (with Firebase CLI):
```bash
firebase deploy --only hosting
```

---

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/CONTRIBUTING.md) for details on code of conduct, project architecture, development setup, commit conventions, and the process for submitting Merge Requests.

---

## 📜 License & Attribution

### COPYRIGHT & LICENSING — GENESIS: THE ROLE PLAYING GAME

Genesis is a Copyright © of **Inkeptum Ultra Visio**, 1985 (Canadian Copyright Registration REG 346387).

All foundational intellectual property, statutory copyright, and exclusive commercial compensation rights for all Genesis materials created prior to online publication — including the 1st Edition (1986), 2nd Edition (1990), and unpublished 3rd Edition manuscripts — are retained in full by Inkeptum Ultra Visio (Kevin D. Clarke & Noel W. Clarke) under the Canadian Copyright Act.

#### EDITION HISTORY
- **1st Edition**: 1986
- **2nd Edition**: 1990
- **3rd Edition**: Unpublished pre-online manuscript
- **3rd Edition (v3) Remastered**: Published online in 2021 at [https://genesisrpg.com](https://genesisrpg.com) and via GitLab ([https://gitlab.com/theengine-public/interesting-octopus](https://gitlab.com/theengine-public/interesting-octopus))

#### CREATIVE COMMONS & ORGANIC COMMUNITY CONTRIBUTIONS (CC BY-NC-SA 4.0)

To allow future modifications, errata fixes, homebrew expansions, and community contributions to happen organically, the online release of **Genesis – The Role Playing Game** by Inkeptum Ultra Visio (IUV) is licensed under the **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License (CC BY-NC-SA 4.0)**.

- **Personal & Community Use**: Digital versions may be freely used for personal play. You may fork, modify, and submit organic contributions via our official GitLab repository ([theEngine-public / GenesisRPG-site](https://gitlab.com/theengine-public/interesting-octopus)), provided you give appropriate attribution to Inkeptum Ultra Visio and distribute any adaptations under the same CC BY-NC-SA 4.0 license.
- **Contributor Grant**: By submitting a merge request or contribution to our official GitLab/GitHub repositories, you agree that your contribution is provided under CC BY-NC-SA 4.0 and may be incorporated by Inkeptum Ultra Visio into official digital and print releases of Genesis.
- **Print & Commercial Licensing Reserved**: Commercial reproduction or monetization in whole or in part without express written permission from Inkeptum Ultra Visio is a violation of the Canadian Copyright Act. For print or commercial licensing inquiries, please contact us via [https://genesisrpg.com/contact/](https://genesisrpg.com/contact/).

See [LICENSE.md](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/LICENSE.md) and [Copyright & Licensing](https://genesisrpg.com/regulum/about/copyright/) for complete terms.
