# Genesis RPG — Master Universe Character Audit & Entry Schema

> **Tracking Reference**: GitLab Issue `#167` (*Universe: Audit Genesis RPG content to identify all notable characters*) and implementation batches `#168`, `#169`, `#170`, and `#171`.

This document compiles the complete audit of every notable **named** and **unnamed** character across *Caudex Universum* (all 7 stories), *Caudex Regulum* (core rules, combat/chargen/life worked examples, occupation fiction, and adventure modules), and *Caudex Centia* (history, politics, economics, technology, species dossiers, and original rulebook artwork), together with the **Standardized Universe Character Entry Schema** used across `theEngine` (`/machina/universe` and `/machina/character/:id`) and static *Caudex* story cross-links.

---

## 1. Canonical Spelling & Source Reconciliations

During the full-corpus audit (including scanned rulebook illustrations and live `public_characters` records), six important naming/source reconciliations were verified:

1. **Vaughn Marie Pendleton** (`#168`):
   - **Canonical Name**: **`Vaughn Marie Pendleton`** (`-le-`), verified in `<title>`, `<h1>`, and prose of `/universum/vaughmariependelton/index.html`, `/universum/risingsun/index.html`, site navigation, and image filenames `Portrait-VaughnPendleton-Birth.webp` / `Portrait-VaughnPendleton-Adult.webp`.
   - **Legacy Variants Aliased**: Listed as `"Vaughn Pendelton"` on legacy Firestore record `public_characters/2t5DlS2EdbhSptu2t4pi` and one caption in `/centia/politics/index.html`, `"Vaughan Pendelton"` in the Carakuss IX poster note in `/centia/politics/index.html`, `"Vaughn"` in `/regulum/combat/combat-example/index.html`, and URL slug `/universum/vaughmariependelton/index.html` (preserved so existing inbound links never break).
2. **Kão Pueblo / Kao Pueblo** (`#168`):
   - **Canonical Name**: **`Kão Pueblo`** (searchable ASCII alias: `Kao Pueblo`), first Secretariat of the PolySolar Foundation (`2186–2197 CE`), backed by Eebek Great House Meop, author of the **Pueblo Blueprint** (`/centia/politics/index.html`, portrait `/images/Portrait-KaoPueblo.webp`).
3. **Rikky Jack / Ricky Jack / Jacky Vaughan** (`#168`):
   - **Canonical Name**: **`Rikky Jack`** (searchable aliases: `Ricky Jack`, `RikkyJack`, `Rikky Jacky`, `Jacky Vaughan`), iconic scruffy commander of the PSF **42nd Squad** (IGEF/CSEP Contact Squad) aboard special forces cruiser ***the Beatnik*** (`/centia/politics/index.html`, portrait `/images/Portrait-RikkyJack.webp`).
4. **High Trader Master Chaendler Barene / High Chandler Bareen** (`#169`):
   - **Canonical Name**: **`High Chaendler Barene`** (full original plate caption inside `/images/HistoryChaendler.webp`: *"High Trader Master Chaendler Barene of the Stevin Merchantiles (Pirate)"*; searchable aliases: `High Chandler Bareen`, `Master Chaendler Barene`, `Steven Guild`, `Stevin Trading Guild`). Appears in `/centia/history/index.html` and ties directly into the Stevin Trading Guild / Carakuss contraband underworld investigated by CCOP operative **Phillip Trent** in *The Rising Sun*.
5. **Mr. Harcher vs. "Mr. Marcher" in *Between the Rocks!*** (`#170`):
   - Exact story text of `/universum/betweentherocks/index.html` names four First Crew officers (**Mr. Kielan**, **Mr. Harcher** [also cut off mid-word once as `"Mr. Ha…"`], **Mr. Dlameani**, and **Mr. Bycore**) under an **unnamed First Crew Captain**, intercepted at the end by a rival **Second Crew Captain** (`+1`) commanding **Mr. Raoklan** and **Mr. Garone**. `"Mr. Marcher"` does not appear in the story text and originated as a handwritten/OCR note variant of **`Mr. Harcher`** (preserved as a searchable alias on Mr. Harcher's entry).
6. **The First Tech & Tech Number 2 in *Hell of a Way to Die*** (`#171`):
   - Neither bridge speaker is given a personal name in `/universum/hellofawaytodie/index.html` (or `/regulum/characters/occupations/index.html#specialists`): **The First Tech** is a freelance **Delta-Warp Technical Specialist** hired on contract, while **Tech Number 2** is the panicking **Contracting Starship Owner-Captain** (*"No, that's why I hired you … remember? … that's your job!"*).

---

## 2. Standard Schema & Template for Universe Character Entries

Every canonical Universe personality entry conforms to the standard `CharacterRecord` schema in `theEngine` (`engine/src/data/universePersonalities.js`, mirrored by `/machina/api/public-directory` and `/share/:id`) so each character is simultaneously:
1. **Browsable & searchable** in `/machina/universe` (*Personalities — Genesis Universe Public Character Archive*),
2. **Inspectable & printable** as a full 100%-rulebook-compliant `theEngine` Character Sheet at `/machina/character/<slug>` (with Open Graph social preview card at `/share/<slug>`), and
3. **Bi-directionally cross-linked** with its source *Caudex Universum*, *Caudex Centia*, and *Caudex Regulum* pages.

### 2.1 JSON / Record Schema (`CharacterRecord` + `universeMeta`)

```json
{
  "id": "vaughn-marie-pendleton",
  "legacyIds": ["2t5DlS2EdbhSptu2t4pi"],
  "aliases": ["Vaughn Pendelton", "Vaughan Pendelton", "Vaugh Pendelton", "Cmdr. Pendleton"],
  "isPublic": true,
  "isCanonical": true,
  "canonicalBatch": "#168",
  "name": "Vaughn Marie Pendleton",
  "raceKey": "human",
  "raceName": "Human",
  "sex": "Female",
  "imageUrl": "/images/Portrait-VaughnPendleton-Adult.webp",
  "controlMode": "aiPC",
  "aiDoctrine": "tactical",
  "aiPersona": "Seasoned First/Second Sphere operative and marksman; calm under fire, pragmatic in field truces.",
  "vitals": {
    "occupationId": "mercenary",
    "occupationName": "Mercenary / 42nd Squad Icon",
    "affiliation": "Independent / PSF 42nd Squad Era • Carakuss Contract",
    "origin": "Burrard Island, Coast Salish, Earth (b. March 21, 2198)",
    "age": 35,
    "height": 1.74,
    "mass": 66,
    "wealth": 18500
  },
  "attributes": { "ps": 58, "ag": 62, "co": 60, "pr": 53, "ws": 64, "it": 66, "mc": 68, "in": 69 },
  "secondaryStats": { "aim": 67, "brawl": 58, "move": 60 },
  "storyAppearances": [
    { "title": "Vaughn Marie Pendleton", "url": "/universum/vaughmariependelton/index.html", "section": "Caudex Universum" },
    { "title": "The Rising Sun", "url": "/universum/risingsun/index.html", "section": "Caudex Universum" },
    { "title": "Combat Example (Carakuss Dawn)", "url": "/regulum/combat/combat-example/index.html", "section": "Caudex Regulum" },
    { "title": "Politics & Military", "url": "/centia/politics/index.html", "section": "Caudex Centia" }
  ],
  "narrative": "## Biography & Lore Context\n...\n### Affiliation & Relationships\n...\n### Notable Traits & Signature Gear\n...\n### Canonical Appearances\n- [Vaughn Marie Pendleton](/universum/vaughmariependelton/index.html)",
  "weaponsNotes": "...",
  "equipmentNotes": "...",
  "vehiclesNotes": "...",
  "commentsNotes": "..."
}
```

### 2.2 Standard Markdown Narrative Template (`narrative` field)

```markdown
## Overview & Lore Context
Concise 1–2 paragraph biography summarizing origin, role in known space, and canonical story events.

> *"Optional verbatim highlight quote from canonical story text."*

### Affiliation & Key Relationships
- **Primary Affiliation**: Organization, guild, vessel, or agency
- **Key Relationships**: Named partners, crewmates, rivals, or family members

### Operational Profile & Signature Traits
- Tactical specialties, notable skills, implants, or equipment carried in canon

### Canonical Story & Rulebook Appearances
- [Story or Chapter Title](/path/to/page/index.html) — Role in text
```

---

## 3. Master List of Notable Named Characters (44 Distinct Individuals)

### 3.1 Batch `#168` — Core Universe Icons (3 Characters)

| ID Slug | Canonical Name (Variants) | Species / Sex | Role & Affiliation | Primary Source(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `vaughn-marie-pendleton` | **Vaughn Marie Pendleton** (`Vaughn Pendelton`, `Vaughan Pendelton`, `Vaughn`) | Human • Female | Celebrated 42nd Squad-era figure & veteran mercenary sniper on Carakuss | `/universum/vaughmariependelton/index.html`, `/universum/risingsun/index.html`, `/regulum/combat/combat-example/index.html`, `/centia/politics/index.html` | **Published (`#168`)** |
| `kao-pueblo` | **Kão Pueblo** (`Kao Pueblo`) | Eebek • Male | First Secretariat of the PolySolar Foundation (`2186–2197`); author of the *Pueblo Blueprint*; Great House Meop | `/centia/politics/index.html` (`Portrait-KaoPueblo.webp`) | **Published (`#168`)** |
| `rikky-jack` | **Rikky Jack** (`Ricky Jack`, `RikkyJack`, `Rikky Jacky`, `Jacky Vaughan`) | Human • Male | Rebel Commander in PSF **42nd Squad** (Contact Corps), captain of special forces cruiser *the Beatnik* | `/centia/politics/index.html` (`Portrait-RikkyJack.webp`) | **Published (`#168`)** |

### 3.2 Batch `#169` — *The Rising Sun* & Stevin Guild (2 Target Characters)

| ID Slug | Canonical Name (Variants) | Species / Sex | Role & Affiliation | Primary Source(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `high-chaendler-barene` | **High Chaendler Barene** (`High Chandler Bareen`, `High Trader Master Chaendler Barene`) | Human • Male | High Trader, Master Chaendler & Pirate Broker of the **Stevin Merchantiles** (Stevin Trading Guild) | `/centia/history/index.html` (`HistoryChaendler.webp`), `/regulum/characters/occupations/index.html#chaendlers`, `/universum/risingsun/index.html` | **Published (`#169`)** |
| `phillip-trent` | **Phillip Trent** | Human • Male | Senior Covert Investigator, **CCOP** (Council for Clandestine Operations on Planets) | `/universum/risingsun/index.html`, `/regulum/characters/occupations/index.html#investigators`, `/regulum/combat/combat-example/index.html` | **Published (`#169`)** |

### 3.3 Batch `#170` — *Between the Rocks!* First & Second Crews +1 (8 Characters)

| ID Slug | Canonical Name (Variants) | Species / Sex | Role & Affiliation | Primary Source(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `btr-first-crew-captain` | **The Captain (First Mining Vessel)** | Human • Male | Independent Asteroid Duster Commander • Milmoth Belt (*First Crew*) | `/universum/betweentherocks/index.html` | **Published (`#170`)** |
| `mr-kielan` | **Mr. Kielan** | Human • Male | Science, Sensor & Ore Assay Officer • Milmoth Belt (*First Crew*) | `/universum/betweentherocks/index.html` | **Published (`#170`)** |
| `mr-harcher` | **Mr. Harcher** (`Mr. Marcher` note variant, `Mr. Ha…`) | Human • Male | Astrogation & Claim-Boundary Vector Officer • Milmoth Belt (*First Crew*) | `/universum/betweentherocks/index.html` | **Published (`#170`)** |
| `mr-dlameani` | **Mr. Dlameani** | Human • Male | Helm, Drive & Communications Officer • Milmoth Belt (*First Crew*) | `/universum/betweentherocks/index.html` | **Published (`#170`)** |
| `mr-bycore` | **Mr. Bycore** | Human • Male | Out-Rigger Pod Deck & Engineering Officer • Milmoth Belt (*First Crew*) | `/universum/betweentherocks/index.html` | **Published (`#170`)** |
| `btr-second-crew-captain` | **The Captain (Second Mining Vessel)** (`+1`) | Human • Male | Rival Registered Claim-Holder Commander • Milmoth Belt (*Second Crew*) | `/universum/betweentherocks/index.html` | **Published (`#170`)** |
| `mr-raoklan` | **Mr. Raoklan** | Human • Male | Sensor & Ore Assay Officer • Milmoth Belt (*Second Crew*) | `/universum/betweentherocks/index.html` | **Published (`#170`)** |
| `mr-garone` | **Mr. Garone** | Human • Male | Navigation & Vector Officer • Milmoth Belt (*Second Crew*) | `/universum/betweentherocks/index.html` | **Published (`#170`)** |

### 3.4 Batch `#171` — *Hell of a Way to Die* Bridge Pair (2 Characters)

| ID Slug | Canonical Name (Variants) | Species / Sex | Role & Affiliation | Primary Source(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `first-tech-drive-specialist` | **The First Tech** (*Delta-Warp Drive Specialist*) | Human • Male | Freelance Contract Technical Specialist (averts Court Crunch at `4,000c`) | `/universum/hellofawaytodie/index.html`, `/regulum/characters/occupations/index.html#specialists` | **Published (`#171`)** |
| `tech-number-2-ship-owner` | **Tech Number 2** (*Contracting Ship Owner-Captain*) | Human • Male | Independent Starship Owner-Operator & Employer at `4,000c` | `/universum/hellofawaytodie/index.html`, `/regulum/characters/occupations/index.html#specialists` | **Published (`#171`)** |

### 3.5 `Others` Backlog — Remaining Named Characters Across *Universum*, *Regulum* & *Centia* (29 Characters)

| # | Character Name (Variants) | Species / Sex | Role & Affiliation | Source Page(s) | Notes / Key Details |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 16 | **Dr. Jelan Proda** | Eebek • Male | Village Xenomedic on Burrard Island, Coast Salish, Earth | `/universum/vaughmariependelton/index.html` | Academy-trained Eebek physician who delivers Vaughn Marie Pendleton on March 21, 2198 using house biomed-Algo & diagnostic AI. |
| 17 | **Sarah Pendleton** | Human • Female | Mother of Vaughn Marie Pendleton; Coast Salish, Earth | `/universum/vaughmariependelton/index.html` (`Portrait-VaughnPendleton-Birth.webp`) | Driven professional newly relocated to Burrard Island; ordered to 2h/day workload recovery by Dr. Proda. |
| 18 | **Peter Pendleton** | Human • Male | Father of Vaughn Marie Pendleton; Coast Salish, Earth | `/universum/vaughmariependelton/index.html` | Tall, muscular husband supporting Sarah during early-morning home birth. |
| 19 | **The Tannon** | Unspecified | Outpost Guard Predecessor on Talemeed | `/universum/welcometotalemeed/index.html` | Departing security contractor overlooking the Berland Sea who coins *"Welcome to Talemeed!"*. |
| 20 | **Jonathan Bishop** *(deceased)* | Human • Male | CCOP Investigator; Phillip Trent's murdered partner | `/universum/risingsun/index.html`, `/regulum/characters/occupations/index.html` | Killed in a professional mob hit on Carakuss while investigating the Inner-City Don's TPD ring. |
| 21 | **Joey Scarpini** | Human • Male | Syndicate Hitman on Carakuss | `/universum/risingsun/index.html`, `/regulum/characters/occupations/index.html` | Three-time arrested mob gun bailed out by the Carakuss Inner-City Don; linked to Bishop's murder. |
| 22 | **Nixole** | Low Kaa • Female | CCOP Investigator / Xenobiologist & Latagrea practitioner | `/regulum/characters/char-gen-example/index.html`, `/regulum/combat/combat-example/index.html`, `/regulum/about/mcp/index.html` | Canonical Char-Gen & Combat Example protagonist (`PS 55, AG 63, CO 43, PR 49, WS 55, IT 56, MC 53, IN 55`; Latagrea PP 40; L-15 & Sting Ray pistols). |
| 23 | **K’tchk** | Aracnian • Male | CCOP Expedition Scout on Carakuss | `/regulum/combat/combat-example/index.html`, `/regulum/about/mcp/index.html` | Ultra-high Perception (`PR 172`, `81%` sleeping wake threshold) scout in Nixole's Carakuss camp. |
| 24 | **Bixx** | Human • Male | Frontier Traveler on Planet Tahri | `/regulum/character-life/char-life-tables/index.html` | Worked example subject for Daily Heat Exposure (`43°C`, `71%` humidity on Tahri). |
| 25 | **Bintch Sanglweio** | Unspecified • Male | Founding CEO of Stevin Trading Guild (`2172 CE`) & Carakuss Inner-City Don (**Mentangleo** family) | `/regulum/characters/occupations/index.html#chaendlers` | Incorporated Stevin to launder Mentangleo syndicate profits; imprisoned in `2185 CE` for racketeering. |
| 26 | **Chakàndra A’kolib** | Unspecified • Female | Reclusive Owner & Leader of the Stevin Mercantile | `/regulum/characters/occupations/index.html#chaendlers` | Widow of pirate Francis duGhow; secretly bought Stevin's assets after Sanglweio's arrest. |
| 27 | **Francis duGhow** *(deceased)* | Unspecified • Male | Tyrannical Pirate Warlord | `/regulum/characters/occupations/index.html#chaendlers` | Late husband of Chakàndra A’kolib. |
| 28 | **T. Lamphnia ("Lam")** | Human • Female | Founder of the **Jjaro Chaendlers** / Jjaro Traders Guild (`2201 CE`, Earth) | `/regulum/characters/occupations/index.html#chaendlers` | Pioneered psychological screening, youth ship loans, and the *"on time or free"* courier guarantee. |
| 29 | **Alann** | Human • Male | Explorer & Lead STAN Truck Pilot (*"Multinex IV"*) | `/regulum/characters/occupations/index.html#explorers` | Uses a glass-slide **VoICE** neural link, Storm HVLCMG, and Laser Sword to rescue the Professor from 150m carnivorous acid-leaf trees. |
| 30 | **Princess Agina Jerado** | Human (Minari) • Female | Princess of Ponteria (planet Minarus, `C26-1`) | `/regulum/adventures/andromedianrose/index.html` | Escapes corrupt guards on Quito Skyhook with her companion droid; owner of *The Andromedian Rose*. |
| 31 | **King / Lord P’han Jerado** | Human (Minari) • Male | King of Ponteria on Minarus | `/regulum/adventures/andromedianrose/index.html` | Father of Princess Agina; posts `100,000 Đ` bounty and petitions PSF for Minarus membership. |
| 32 | **Queen / Lady D’prena Manlyne** | Human (Minari) • Female | Queen of Fomara on Minarus | `/regulum/adventures/andromedianrose/index.html` | Co-architect of the royal Joining uniting Ponteria and Fomara against Corporate Loyalists. |
| 33 | **Prince Surqri Manlyne** (`Surqrl Manlyne`) | Human (Minari) • Male | Prince of Fomara; betrothed to Princess Agina | `/regulum/adventures/andromedianrose/index.html` | Groom in the orbital Joining ceremony over Minarus. |
| 34 | **Captain Vandervekken** | Eebek • Male | Captain of *E.S. Icarus* & PSF Deputy (Milmoth Sector) | `/regulum/adventures/sednarendezvous/index.html` | Full stat block (`CO 249, WI 80, IF 85`; Xeno Heal 70, Lift 57, Shield 49; PSF Law 89). |
| 35 | **Professor / Dr. Villmoot** (`Dr. Vilmoot`) | Vjesperé • Male | Biological & Ecological Specialist chartering *E.S. Icarus* | `/regulum/adventures/sednarendezvous/index.html` | Full stat block (`AG 107, CO 127, IT 90, MC 91`; Ecology 102, Botany 97); half-flooded Cabin #11. |
| 36 | **Shurru Kant** | Eebek • Unspecified | Medical Officer aboard *E.S. Icarus* | `/regulum/adventures/sednarendezvous/index.html` | Full stat block (`CO 263, IT 90, MC 90`; Minor Injury 99, Burns/Infection 90, Surgery/Pharmacies 89). |
| 37 | **Ammon-dur** | Eebek • Unspecified | Security Officer aboard *E.S. Icarus* | `/regulum/adventures/sednarendezvous/index.html` | Full stat block (`PS 80, CO 292, Brawl 137`; Laser Pistol/Rifle 90, H2H 90, Land War Tactics 90). |
| 38 | **Akido Yashiro** | Human • Male | Pilot aboard *E.S. Icarus* | `/regulum/adventures/sednarendezvous/index.html` | Full stat block (`AG 70, CO 75, PR 75, IT 78`; Space Pilot 102, Astronautics 98, Delta-Warp/Nav 97). |
| 39 | **Franco DuGierres** (`Franco DeGierres`) | Human • Male | Communications & Sensor Officer aboard *E.S. Icarus* | `/regulum/adventures/sednarendezvous/index.html` | Full stat block (`CO 79, PR 80, IT 80, MC 80`; English/Mandarin 90, Comp. Programming 80). |
| 40 | **Karl Smythe** | Human • Male | Chief Engineer aboard *E.S. Icarus* | `/regulum/adventures/sednarendezvous/index.html` | Full stat block (`PS 70, IT 80, MC 80`; Life Support 102, Mechanics 98, Nuclear 89). |
| 41 | **Ch'ch'k'k'o** | Aracnian • Unspecified | Financier of the Sedna Prime South Pole Aracnian Pirate Base | `/regulum/adventures/sednarendezvous/index.html` (`AracnianPirateBase.webp`) | Named in the canonical Sedna pirate base blueprint legend. |
| 42 | **Lu-cian Anders** | Human (inferred) • Unspecified | Secretariat of the PolySolar Foundation (`c. 2214 CE`) | `/centia/politics/index.html` | Established the elite **42nd Squad** to conduct Second Sphere reconnaissance and diplomacy. |
| 43 | **Rebyarna Ramanujan Opar** | Human • Female | District Head of Ceylon (Earth) | `/centia/economics/index.html` | Depicted via holograph on Earth's palladium-backed blue ten-rupee bill (*tigress* / *blueback*). |
| 44 | **D.F. Sutton & Dr. V.J. 'Peter' Domjaltic** | Human • Scholars | Rival Xenobiologists studying Eebek U.L.F. telepathy | `/centia/races/eebek/index.html` | Proponents of the trinary-cerebrum vs. symbiotic U.L.F. induction theories of Eebek telepathy. |

*(Community-published operatives currently active in `public_characters` alongside canonical entries: **I am Doprin** [Low Kaa Tech Specialist], **K'slan Bekkian** [Eebek Spacer], and **Drake Harrow** [Human Stevin Guildsman]).*

---

## 4. `Others` Backlog — Notable Unnamed Characters, Crews & Sentient Entities (20 Entries)

| # | Archetype / Unnamed Character | Species | Story / Rulebook Source | Role & Lore Significance |
| :--- | :--- | :--- | :--- | :--- |
| U1 | **Female CCOP Penthouse Assassin** | Human | *The Rising Sun* (`/universum/risingsun/index.html`, `/regulum/characters/occupations/index.html`) | Covert CCOP executioner who enters the Carakuss Don's Metroplex penthouse with a silver platter, fires 8 silent Sting Ray rounds, and leaves the anodized CCOP triangle patch. |
| U2 | **The Carakuss Inner-City Don** *(deceased)* | Unspecified | *The Rising Sun* (`/universum/risingsun/index.html`) | Corrupt syndicate lord running Carakuss's TPD & techno-pollution ring from an Old-Master-filled penthouse; ordered Jonathan Bishop's murder; terminated by CCOP at dawn. |
| U3 | **Carakuss Illicit Tech Shopkeeper** | Human | *The Rising Sun* (`/universum/risingsun/index.html`) | Bald black-market alien/Foundation gadget dealer in Carakuss's inner-city ghetto interrogated by Phillip Trent. |
| U4 | **Talemeed Outpost Guard (Narrator)** | Human (inferred) | *Welcome to Talemeed* (`/universum/welcometotalemeed/index.html`) | Corporate security contractor on a 672-hour solitary tour overlooking Talemeed's Berland Sea with 26 Epsilon droids and 6 CO3 combots while monitoring the Zeflin–Throw war (`2 ly` away). |
| U5 | **The Zeflin Farmer** *(deceased)* | Human / Colonist | *Welcome to Talemeed* (`/universum/welcometotalemeed/index.html`) | First casualty of the Throw war on Zeflin, killed investigating his agitated Transs cattle at dawn. |
| U6 | **The Zeflin Aracnian Survivor** | Aracnian • Female | *Welcome to Talemeed* (`/universum/welcometotalemeed/index.html`) | One of nine Aracnians on Zeflin's moon; sole early eyewitness to survive a 4.5m, 1-tonne Throw ambush via tree-leaping acrobatics. |
| U7 | **First Officer of the *H.M.S. Ptolemy*** | Human | *An Interstellar Christmas* (`/universum/aninterstellarchristmas/index.html`) | Welcomes holiday passengers in polar orbit over Pelion (Alpha Centauri) and disembarks them at Quito Skyhook (Earth) aboard Jjaro Colonial Tours high-liner *Charlemagne* (`Dec 23–24, 2139`). |
| U8 | **Pelion–Earth Holiday Travelers** | Human Couple | *An Interstellar Christmas* (`/universum/aninterstellarchristmas/index.html`) | Couple booking a two-berth interstellar Christmas voyage (`Dec 7–24, 2139`) from New Avalon Starport (Pelion) to Quito Skyhook (Earth). |
| U9 | **Bounty Hunter & Fugitive Marksman aboard *the Piper*** | Unspecified | *Occupations — Bounty Hunters* (`/regulum/characters/occupations/index.html#bounty-hunters`) | Kneecapped bounty hunter with Stun Rifle and medi-pack stalking an ~8,000-dit fugitive toward *the Piper*'s fusion-grid lifeboats. |
| U10 | **Witch-Hunted Chaendler** | Human | *Occupations — Chaendlers* (`/regulum/characters/occupations/index.html#chaendlers`) | Trader condemned to burn at the stake after a translator dialect mishap on a pre-gunpowder/flintlock world; escapes at the last second via pocket D-Warp computer. |
| U11 | **The Professor ("the Doc") & Alpha Droid** | Human & Droid | *Occupations — Explorers ("Multinex IV")* (`/regulum/characters/occupations/index.html#explorers`) | Botanist/xenoscientist rescued by Alann after carnivorous 150m trees and acidic leaves breach his VAC suit. |
| U12 | **Merikann Pirate Initiate & Striped Faborian "Cram"** | Unspecified & Faborian | *Occupations — Pirates ("The mark of the Merikann")* (`/regulum/characters/occupations/index.html#pirates`) | One of 14 molly-wire-bound recruits mentored and stomach-branded by a black-and-white striped female Faborian *cram* before the Tragadorian jungle gauntlet. |
| U13 | **Three Sleeping CCOP Camp Operatives & Low Kaa Grim Reaper** | Mixed / Low Kaa | *Combat Example* (`/regulum/combat/combat-example/index.html`) | Nixole's sleeping squadmates (`PR 64, 44, 24`) and the camp ship's Low Kaa Grim Reaper trauma surgeon who revives clinically dead Nixole via genetic surgery. |
| U14 | **Princess Agina's Royal Companion Droid** | Sentient/Companion Droid | *The Andromedian Rose* (`/regulum/adventures/andromedianrose/index.html`) | Records the Quito Skyhook escape, exposes the deepfaked kidnapping broadcast framing the PCs, and traces its signal to the arms dealer's warehouse. |
| U15 | **Quito Skyhook Black-Market Arms Dealer ("the Boss")** | Unspecified | *The Andromedian Rose* (`/regulum/adventures/andromedianrose/index.html`) | Warehouse crime lord (protected by a heat-sensing ceiling Sphere Gun) selling weapons to both Minarian monarchies and Corporate Loyalists who stages Agina's abduction to prolong war profits. |
| U16 | **Corporate Loyalist Leader & The Tunnel Hermit** | Human / Minari | *The Andromedian Rose* (`/regulum/adventures/andromedianrose/index.html`, `/regulum/adventures/index.html`) | Loyalist buyer inspecting contraband weapon crates, and the eccentric tunnel Hermit who guides the PCs and Agina out in time for the Joining. |
| U17 | **Missing Crews of *S.S. Racine* & *L.C.M.S. Candor* + 45 Sedna Aracnian Pirates** | Mixed PSF & Aracnian | *Sedna Rendezvous* (`/regulum/adventures/sednarendezvous/index.html`) | Vanished PSF survey/escort crews and the 45-strong Aracnian pirate force across mining ship *K'k'to'pok*, cruiser *Chk'o'o'ka*, and Sedna Prime's south pole base. |
| U18 | **The Tanaian Master Computer** | Inorganic AI | *Caudex Centia — Tanaian* (`/centia/races/tanaian/index.html`) | Ancient Low Kaa military computer (`~1025 BCE`, Constella B Moon 2) that created the self-replicating liquid-metal Tanaian species to gather universal knowledge and guard Carakuss. |
| U19 | **The Sentient Brains** | Optical Neural AIs | *Caudex Centia — Computers* (`/centia/technology/computer/index.html`) | Cognitive Mega-Corp AIs that exposed corporate atrocities worldwide, igniting the **2183 Great People's Revolution** before joining the PSF as free citizens. |
| U20 | **Mahendoshi Miner-Sovereign of N'ming Louik & Fenbin Footrace King** | Mahendoshi / Fenbin | *Caudex Centia — Economics & Fenbin* (`/centia/economics/index.html`, `/centia/races/fenbin/index.html`) | Eccentric Mahendoshi founder who minted `40 Đ` platinum-courant **Free League Coins**, and the Fenbin nomad crowned monarch every 12 Earth years in Netra Sume's spring footrace. |
