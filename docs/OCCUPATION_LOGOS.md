# Genesis RPG — Occupations, Guilds & Factions Heraldry Specification (`#175`)

This document records the complete visual audit and vector heraldry specification for [Occupations](file:///Users/kevinclarke/code/GenesisRPG/interesting-octopus/src/regulum/characters/occupations/index.html) (`/regulum/characters/occupations/`) and `theEngine` (`OCCUPATION_VISUAL_PROFILES` and character affiliation badges).

## 1. Audit Summary of `/regulum/characters/occupations/`

| Section / Sub-Faction | Previous Asset State | Upgrade Action | Output Slug (`svg` / `png` / `webp`) |
| :--- | :--- | :--- | :--- |
| **Bounty Hunters** (`#bounty-hunters` — Ruthless, Professional, Adventurous Congregations) | **Missing** (no occupation/congregation emblem) | New vector & transparent high-DPI crest | `bounty-hunters` |
| **Chaendlers — The Stevin Trading Guild** (`#chaendlers`, inc. 2172 AD on Carakuss) | Low-DPI 1-bit white-box scan (`Stevin.webp`, `453×646`), **misplaced** at line 131 inside Bounty Hunters above `<h2>Chaendlers</h2>` | Remastered canonical swallowtail pennant (globe, crossed cup-hilt rapiers, twin wave-diamonds, `STEVIN`) on transparent canvas & moved to `<h3>The Stevin trading guild</h3>` | `stevin-guild` |
| **Chaendlers — Jjaro Chaendlers / Merchantiles** (`#chaendlers`, est. 2201 on Earth) | Low-DPI 1-bit white-box scan (`Jjaro.webp`, `487×613`) | Remastered canonical circular seal (Earth globe sinking into 3D Delta-Warp gravitic funnel grid, `JJARO`, `MERCHANTILES` scroll, `CHAENDLER` plate) | `jjaro-guild` |
| **Chaendlers — Ch'chien Wa Bow (`Chchen W'bow`) Guild** (`#chaendlers`, Second Sphere Mardasharu express cruisers) | **Missing** (only guild without a logo) | New Second Sphere guild crest (sleek Delta-Warp express dart, Anthrani astrolabe rings, Mardasharu glyphs) | `chchen-wbow-guild` |
| **Explorers — United Exploration League (`UEL`)** (`#explorers`, 32 survey vessels) | Low-DPI 1-bit white-box scan (`UEL.webp`, `668×333`) | Remastered canonical interlocking `A` star-delta hexagram with parabolic orbital trajectory swoosh & `UNITED EXPLORATION LEAGUE` | `uel-league` |
| **Investigators — Licensed Private / Freelance Investigators** (`#investigators`, paired with `CCOP` triangle patch) | **Missing** (`CCOP` added in `#176`; Freelance / Private Investigators lacked an emblem) | New Foundation Licensed Investigator shield (50% cybernetic sight-overlay optic reticle & Alliance 9-point star) | `private-investigators` |
| **Pirates — The Chock Pirate Faction** (`#pirates`, industrial & techno-pollution syndicate) | **Missing** | New industrial syndicate crest (heavy cogwheel, corrupted techno-pollution circuit traces & contraband cipher) | `chock-pirates` |
| **Pirates — The Merikann Pirate Faction** (`#pirates`, *"The mark of the Merikann"* on Tragador) | **Missing** | New Tragadorian gauntlet crest (ancient stone arch, seared molten stomach-brand sigil, striped Faborian claw marks & molly-wire barbs) | `merikann-pirates` |
| **Pirates — The Ganall Pirate Faction** (`#pirates`, ruthless gravity-well raiders) | **Missing** | New frontier raider crest (gravitic-mine detonation shockwave ripples tripping a warp ring over crossed boarding blades) | `ganall-pirates` |
| **Specialists — Technical & Medical Specialists** (`#specialists`, drive-core engineers & xenomedics) | **Missing** | New dual-specialty medallion (super-critical Delta-Warp drive core telemetry schematic intertwined with xenomedical double-helix caduceus) | `specialists-crest` |

## 2. Technical Output Standards

- **Vector Master (`.svg`)**: Clean `512×512` `viewBox` scalable vector graphics stored in `src/assets/images/occupations/` and `engine/public/images/occupations/`, using self-contained dark-field shields/medallions with high-contrast metallic rims (`>= 3:1` graphical contrast against both light `#f8fafc` and dark `#0b1120` page themes).
- **High-DPI Transparent Raster (`.png` & `.webp`)**: Rendered via headless Chromium (`deviceScaleFactor: 2`, `omitBackground: true`) at **`1024×1024` RGBA** with lossless/high-quality alpha-transparent `.webp` companions via `cwebp`.
- **Backwards Compatibility**: Legacy `/images/Stevin.webp`, `/images/Jjaro.webp`, and `/images/UEL.webp` remain preserved in `src/assets/images/` so external bookmarks never 404.
