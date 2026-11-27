const fs = require('fs');
const path = require('path');

const searchIndexPath = path.join(__dirname, '../src/assets/search-index.json');
const searchIndex = JSON.parse(fs.readFileSync(searchIndexPath, 'utf8'));

let doc = `# Genesis — The Role-Playing Game (Genesis RPG): Canonical Rules, Universe Lore & Mechanics Compendium

> This document is the comprehensive, machine-readable knowledge compendium for Genesis RPG. It contains the complete rules mechanics (*Caudex Regulum*), lore and world-building (*Caudex Centia*), short fiction (*Caudex Universum*), tactical combat resolution, species biology, star travel physics, technology rosters, and game master resources.
> Designed for direct consumption, retrieval-augmented generation (RAG), and autonomous agent execution.

Website: https://genesisrpg.com
Web App & Tools (theEngine): https://genesisrpg.com/machina/
MCP & Agent API Guide: https://genesisrpg.com/regulum/about/mcp/
Standard Index: https://genesisrpg.com/llms.txt
Full Search Index: https://genesisrpg.com/search-index.json

================================================================================
TABLE OF CONTENTS
================================================================================
1. CORE ARCHITECTURE & SYSTEM OVERVIEW
2. CANONICAL NOMENCLATURE & TERMINOLOGY
3. COMPLETE KNOWLEDGE BASE BY SECTION (CAUDEX REGULUM, CENTIA, UNIVERSUM)
4. AI AGENT REASONING GUIDELINES & MECHANICS REFERENCE

================================================================================
1. CORE ARCHITECTURE & SYSTEM OVERVIEW
================================================================================
Genesis RPG is a hard science-fiction tabletop role-playing game built on a d100 (percentile) resolution mechanic.
Unlike abstract or fantasy rule sets, Genesis adheres strictly to physical realism:
- **Ballistics & Armor**: Armor provides flat Kinetic Armor Ratings (KAR) or Energy Absorption against incoming penetration (PEN) and kinetic/thermal damage.
- **Wounds & Trauma**: Characters do not have generic abstracted hit point pools. Instead, combat damage is localized to specific anatomical hit locations (Head, Torso, Limbs, Sensory Organs) causing trauma levels (Minor, Moderate, Severe, Critical, Lethal), systemic shock, internal bleeding, arterial severance, and structural incapacitation.
- **Attributes**: Characters possess seven primary core attributes scored on percentile-adjacent scales:
  - PS: Physical Strength
  - AG: Agility
  - CO: Constitution
  - MD: Manual Dexterity
  - IN: Intelligence
  - RS: Resilience / Resistance
  - CH: Charisma
- **Occupations & Skill System**: Comprehensive occupational progressions (Explorers, Pirates, Traders, Technicians, Investigators, Combat Specialists) with explicit prerequisite attributes and percentile skill ratings (0-100+%).
- **Star Travel & High-DWarp**: Faster-than-light transit relies on DWarp (Dimensional Warp) engines warping spacetime. Space travel accounts for realistic orbital transfer vectors, delta-v calculations, life support limits, and navigational hazards near mass shadows.
- **Galactic Scope**: Set across Sol (Earth, Mars domes, Asteroid Belt, Outer Rim) and the First Sphere inhabited star systems (Milmoth/Vega, Zeflin, Talemeed, Berland Sea, etc.).
- **Sentient Species**: Eleven fully realized playable sentient species with distinct evolutionary biologies, sensory organs, gravity tolerances, and psychological structures.

================================================================================
2. CANONICAL NOMENCLATURE & TERMINOLOGY
================================================================================
- **Caudex Regulum**: The Master Book of Rules and Mechanics governing character generation, resolution checks, combat trauma, and starship operations.
- **Caudex Centia**: The Compendium of Knowledge, setting lore, civilizations, science, technology, species anatomies, and galactic history.
- **Caudex Universum**: The canonical literary anthology of narratives, fiction, transcripts, and historical memoirs set within the Genesis universe.
- **Foundation Database**: The interstellar galactic network of distributed archives, knowledge nodes, and public records (formerly colloquially termed 'holonet' in early drafts).
- **DWarp / High-DWarp**: The dimensional distortion propulsion technology enabling interstellar transit across light-years.
- **M.A.S.S. (Military Aero Space Security)**: The premier private interstellar paramilitary, security, and tactical enforcement conglomerate.
- **CCOP (Central Commission of Protected Planets)**: The overarching interstellar intergovernmental regulatory and treaty enforcement council.
- **Inkeptum Ultra Visio**: The governing design collective and publishing imprint of the Genesis RPG universe.

================================================================================
3. COMPLETE KNOWLEDGE BASE & CANONICAL CORPUS
================================================================================
The following sections contain the unabridged textual data extracted from the canonical source documentation of Genesis RPG.
`;

// Group pages by category
const docsCombat = [];
const docsChars = [];
const docsLife = [];
const docsRaces = [];
const docsTech = [];
const docsSystems = [];
const docsSetting = [];
const docsAdventures = [];
const stories = [];
const other = [];

searchIndex.forEach(item => {
  const url = item.url;
  if (url.includes('/regulum/combat/')) docsCombat.push(item);
  else if (url.includes('/regulum/characters/')) docsChars.push(item);
  else if (url.includes('/regulum/character-life/')) docsLife.push(item);
  else if (url.includes('/centia/races/') || url.includes('/centia/player-races/') || url.includes('/centia/non-player-races/')) docsRaces.push(item);
  else if (url.includes('/centia/technology/')) docsTech.push(item);
  else if (url.includes('/centia/star-systems/')) docsSystems.push(item);
  else if (url.includes('/centia/history/') || url.includes('/centia/economics/') || url.includes('/centia/politics/') || url.includes('/regulum/about/') || url === '/regulum/index.html' || url === '/centia/index.html') docsSetting.push(item);
  else if (url.includes('/regulum/adventures/')) docsAdventures.push(item);
  else if (url.includes('/universum/')) stories.push(item);
  else other.push(item);
});

const renderSection = (title, items) => {
  let out = `\n--------------------------------------------------------------------------------\n`;
  out += `### ${title}\n`;
  out += `--------------------------------------------------------------------------------\n\n`;
  items.forEach(p => {
    const cleanUrl = 'https://genesisrpg.com' + p.url.replace('/index.html', '/');
    out += `#### [DOCUMENT] ${p.title}\n`;
    out += `- Canonical URL: ${cleanUrl}\n`;
    if (p.description) out += `- Summary: ${p.description}\n`;
    out += `\n${p.content.trim()}\n\n`;
    out += `----------------------------------------\n\n`;
  });
  return out;
};

doc += renderSection('RULES & CHARACTER CREATION (CAUDEX REGULUM)', docsChars);
doc += renderSection('TACTICAL COMBAT & TRAUMA MECHANICS (CAUDEX REGULUM)', docsCombat);
doc += renderSection('CHARACTER LIFE, CAREER & STAR TRAVEL (CAUDEX REGULUM)', docsLife);
doc += renderSection('SPECIES BIOLOGY & ANATOMY (CAUDEX CENTIA)', docsRaces);
doc += renderSection('TECHNOLOGY, WEAPONS & EQUIPMENT (CAUDEX CENTIA)', docsTech);
doc += renderSection('STAR SYSTEMS & ASTROGRAPHY (CAUDEX CENTIA)', docsSystems);
doc += renderSection('HISTORY, POLITICS & ECONOMICS (CAUDEX CENTIA)', docsSetting);
doc += renderSection('ADVENTURES & SCENARIOS (CAUDEX REGULUM / CENTIA)', docsAdventures);
doc += renderSection('STORIES & LITERARY UNIVERSE (CAUDEX UNIVERSUM)', stories);

if (other.length > 0) {
  doc += renderSection('SUPPLEMENTARY MATERIAL', other);
}

doc += `
================================================================================
4. AI AGENT REASONING GUIDELINES & MECHANICS REFERENCE
================================================================================
When an autonomous AI agent, game master assistant, or LLM processes inquiries about Genesis RPG:
1. **Resolution Checks**:
   - Primary test: Roll 1d100 against target skill or attribute rating.
   - Standard success: Roll <= Target Rating.
   - Degree of success/failure is measured by the differential or critical thresholds.
2. **Combat & Damage Mechanics**:
   - Never substitute generic HP. In combat calculations, look up Hit Location (d100), check armor penetration against target KAR (Kinetic Armor Rating), calculate net kinetic/energy transfer, and assess resulting Trauma Level (Minor, Moderate, Severe, Critical, Lethal).
   - Account for shock, blood loss rates per combat turn, and limb impairment.
3. **Star Travel Physics**:
   - Ships operating under High-DWarp require navigational plotting away from steep gravitational wells.
   - Real-space propulsion uses reaction drives requiring reaction mass and delta-v conservation.
4. **Species Attributes & Interactions**:
   - Respect racial physiology: Krane have extreme mass and strength; Aracnians require low gravity or mechanical assistance in 1.0G+ environments; Vjesperé possess active echolocation and aquatic adaptation; Eebek possess multiaxial manipulation limbs.
5. **Canonical Naming**:
   - Reference the galactic information archive as the **Foundation Database**.
   - Reference the ruling and security bodies as **CCOP** and **M.A.S.S.**.
`;

fs.writeFileSync(path.join(__dirname, '../src/llms-full.txt'), doc, 'utf8');
console.log('Successfully generated comprehensive src/llms-full.txt');
console.log('File size:', (fs.statSync(path.join(__dirname, '../src/llms-full.txt')).size / 1024).toFixed(1), 'KB');
