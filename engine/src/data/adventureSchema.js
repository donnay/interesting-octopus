/**
 * Unified Genesis RPG Adventure & Digital Tape Schema, Starter Templates,
 * Live Validator, and Repo Export Pack Builder (GitLab #196).
 */

export const ADVENTURE_FORMATS = [
  {
    id: 'standard',
    label: 'Standard GM Module',
    shortLabel: 'STANDARD',
    description: 'Full Caudex Regulum Formula Approach module with multi-scene GM read-alouds, environmental specs, and hostile NPCs.'
  },
  {
    id: 'mini_zine',
    label: 'Mini-Adventure Zine',
    shortLabel: 'MINI-ZINE',
    description: 'Compact 20–45 minute kitchen-table cassette zine with printable PDF, /play QR aid, and O₂ / lockdown clock.'
  },
  {
    id: 'digital_tape',
    label: 'Solo / Co-op Digital Tape',
    shortLabel: 'DIGITAL TAPE',
    description: 'Interactive 1988 CRT survival cartridge playable solo or 4-letter co-op at /tapes/<slug> with MOTHER AI narration & zero-fudge 1:100sd math.'
  }
];

export const ADVENTURE_VISIBILITY_OPTIONS = [
  { id: 'draft', label: 'Draft (Admin/Owner Only)' },
  { id: 'private', label: 'Private (Playtest via Direct Link / Code)' },
  { id: 'pending_review', label: 'Pending Review (Community Shelf Queue)' },
  { id: 'published', label: 'Published (Live on Public Shelf)' }
];

export const TAPE_SKILL_KEYS = [
  'tech',
  'orbital',
  'sensors',
  'stealth',
  'aim',
  'brawl',
  'zerog',
  'piloting',
  'medicine',
  'nerve'
];

export const TAPE_LIMB_KEYS = ['head', 'torso', 'rArm', 'lArm', 'rLeg', 'lLeg'];

const KEBAB_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyAdventureId(raw) {
  return (
    String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `adventure-${Date.now()}`
  );
}

export function buildDefaultScene(index = 1) {
  const stamp = `${Date.now()}-${index}`;
  return {
    id: `scene-${index}-${stamp}`,
    title: `Scene ${index}: Arrival & Reconnaissance`,
    purpose: 'Establish perimeter and assess local conditions.',
    location: 'Frontier Outpost',
    rangeM: 18,
    terrainClass: 2,
    inMediaRes: false,
    recommendedProcedure: 2,
    ambient: 'Low wind across the landing pad',
    sight: 'Floodlights sweeping through drifting dust.',
    sound: 'Distant thruster whine and metallic clangs.',
    smell: 'Ozone and recycled filtration air.',
    readAloud: 'Describe the opening sensory beat for your players here.',
    airTempC: 20,
    humidityPct: 40,
    windKmh: 10,
    localGravityG: 1.0,
    atmosphere: 'Standard Breathable',
    radiationIntensity: 0,
    disclosureClue: 'Key clue or revelation available in this scene.',
    requiredChecks: [],
    hostiles: []
  };
}

export function buildBlankStandardAdventure(currentUser = null) {
  const stamp = Date.now();
  return {
    id: `custom-adventure-${stamp}`,
    title: 'New Genesis Adventure',
    subtitle: 'Custom Caudex Regulum Mission Module',
    summary: 'Enter a concise briefing summary for Game Masters and Squad leaders.',
    format: 'standard',
    isCanon: false,
    visibility: 'draft',
    ownerUid: currentUser?.uid || '',
    ownerEmail: currentUser?.email || '',
    tapeSlug: null,
    moduleUrl: '/regulum/adventures/',
    image: '/images/Genesislogo1.webp',
    imageAlt: 'Genesis Adventure Banner',
    difficulty: 'Standard',
    themeThesis: 'Core dramatic theme of the adventure.',
    lure: 'Initial hook drawing the squad into action.',
    motivation: 'Stakes keeping the operatives committed.',
    disclosureEpiphany: 'Key revelation unlocked mid-operation.',
    conclusion: 'Climactic resolution conditions.',
    scenarios: null,
    scenes: [buildDefaultScene(1)]
  };
}

export function buildBlankMiniZineAdventure(currentUser = null) {
  const stamp = Date.now();
  return {
    ...buildBlankStandardAdventure(currentUser),
    id: `tape-mini-${stamp}`,
    title: 'Tape XX: New Mini-Adventure (Zine)',
    subtitle: '20–45 Min Kitchen-Table Cassette Zine • Pre-Gen Crew + Survival Clock',
    summary: 'A fast-play one-shot cassette zine built for zero-prep kitchen-table sessions with /play QR support.',
    format: 'mini_zine',
    difficulty: 'Introductory • One-Shot Zine',
    zineUrl: '/regulum/adventures/',
    pdfUrl: '',
    qrAidUrl: '/play/',
    o2ClockNote: '20-tick Survival Clock; failed rolls or hazards drain 1–2 ticks.',
    scenes: [
      {
        ...buildDefaultScene(1),
        id: `zine-act1-${stamp}`,
        title: 'Act I: Signal & Approach',
        inMediaRes: true,
        recommendedProcedure: 1
      },
      {
        ...buildDefaultScene(2),
        id: `zine-act2-${stamp}`,
        title: 'Act II: Escalation & Breach',
        inMediaRes: true,
        recommendedProcedure: 2
      },
      {
        ...buildDefaultScene(3),
        id: `zine-act3-${stamp}`,
        title: 'Act III: Extraction Under Fire',
        inMediaRes: true,
        recommendedProcedure: 2
      }
    ]
  };
}

export function buildStarterDigitalTape(currentUser = null, { cloneTape01 = false } = {}) {
  const stamp = Date.now();
  const slug = cloneTape01 ? `tape-01-remix-${String(stamp).slice(-4)}` : `tape-custom-${String(stamp).slice(-4)}`;
  const tapeId = slug.replace(/-/g, '_');

  const crewTemplates = {
    eebek: {
      slotId: 'eebek',
      species: 'Eebek',
      role: 'Chief Engineer',
      callsign: 'CH. ENG. EEBEK',
      portraitUrl: '/images/Eebek_grey.webp',
      alienEdgeName: 'Four-Arm Rigging',
      alienEdgeSummary: 'Ignore your first Upper/Lower Arm graze penalty while welding or firing.',
      agenda: 'Never abandon working P.S.F. hardware.',
      skills: { tech: 78, orbital: 72, sensors: 55, stealth: 40, aim: 45, brawl: 50, zerog: 60, piloting: 45, medicine: 40, nerve: 65 },
      inventory: ['Arc-Plasma Torch', '4-Arm Mag-Wrench Set', 'Hull Patch Foam', 'Vacc Suit']
    },
    fenbin: {
      slotId: 'fenbin',
      species: 'Fenbin',
      role: 'Exo-Scout & Comms',
      callsign: 'SCOUT FENBIN',
      portraitUrl: '/images/Fenbin_grey.webp',
      alienEdgeName: 'Compact Hex-Limb Frame',
      alienEdgeSummary: '0.9 m, 35 kg frame fits inside 0.5 m maintenance ducts and crushed hull gaps.',
      agenda: 'Recover the mission telemetry intact.',
      skills: { tech: 62, orbital: 58, sensors: 80, stealth: 78, aim: 55, brawl: 38, zerog: 65, piloting: 50, medicine: 42, nerve: 60 },
      inventory: ['Signal Decryptor', '30m Micro-Tether', 'Flare Pistol', 'Hex-Limb Vacc Suit']
    },
    krane: {
      slotId: 'krane',
      species: 'Krane',
      role: 'Security Officer (Breacher)',
      callsign: 'SEC. KRANE',
      portraitUrl: '/images/Krane_grey.webp',
      alienEdgeName: 'Boarding Shield Intercept',
      alienEdgeSummary: 'Once per scene, absorb an incoming laser/flechette hit onto your alloy boarding shield.',
      agenda: 'Leave zero living P.S.F. personnel behind.',
      skills: { tech: 42, orbital: 40, sensors: 48, stealth: 45, aim: 75, brawl: 72, zerog: 65, piloting: 45, medicine: 45, nerve: 70 },
      inventory: ['Recoilless Flechette Carbine', 'Alloy Boarding Shield', 'Shaped Breaching Charge x2', 'Armored Vacc Suit']
    },
    human: {
      slotId: 'human',
      species: 'Human',
      role: 'Flight Pilot & Medic',
      callsign: 'PILOT HUMAN',
      portraitUrl: '/images/Human_grey.webp',
      alienEdgeName: 'Adrenaline Surge',
      alienEdgeSummary: 'Once per Act, flip the tens and ones digits on a failed Piloting or Medicine roll.',
      agenda: 'Bring the shuttle back flyable and collect hazard pay.',
      skills: { tech: 50, orbital: 60, sensors: 55, stealth: 50, aim: 55, brawl: 52, zerog: 72, piloting: 80, medicine: 68, nerve: 62 },
      inventory: ['Shuttle Ignition Keys', 'Med-Scanner', 'Trauma Stim-Injector x3', 'Laser Sidearm', 'Vacc Suit']
    }
  };

  const nodes = {
    act1_opening: {
      nodeId: 'act1_opening',
      act: 1,
      locationLabel: cloneTape01 ? 'E.S. ICARUS // DECK 01 BRIDGE' : 'SURVEY VESSEL // BRIDGE',
      objectiveBrief: cloneTape01
        ? 'Decrypt the faint SOS carrier pulse from E.S. Racine and launch the P-41 Iguana shuttle.'
        : 'Scan the anomaly, plot an approach vector, and prep the landing shuttle.',
      hazards: ['DEBRIS_FIELD'],
      enemies: [],
      defaultActions: [
        {
          id: 'act1_scan',
          label: 'Fenbin: Decrypt distress carrier pulse',
          actorSlot: 'fenbin',
          skillKey: 'sensors',
          situationalMod: 0,
          requiredLimbs: ['head'],
          flagOnSuccess: 'SIGNAL_LOCKED',
          oxygenCost: 1,
          narrativeCue: 'Isolate the encrypted carrier wave through sector static.'
        },
        {
          id: 'act1_plot',
          label: 'Eebek: Plot approach trajectory',
          actorSlot: 'eebek',
          skillKey: 'orbital',
          situationalMod: 0,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'VECTOR_PLOTTED',
          oxygenCost: 1,
          narrativeCue: 'Calculate safe docking clearance through tumbling debris.'
        },
        {
          id: 'act1_launch',
          label: 'Human: Hot-start shuttle thrusters',
          actorSlot: 'human',
          skillKey: 'piloting',
          situationalMod: 5,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'SHUTTLE_LAUNCHED',
          oxygenCost: 1,
          narrativeCue: 'Release hangar clamps and burn toward the derelict.'
        }
      ],
      exitTriggers: [
        { conditionFlag: 'SHUTTLE_LAUNCHED', nextNodeId: 'act2_breach' },
        { conditionFlag: 'SIGNAL_LOCKED', nextNodeId: 'act2_breach' }
      ]
    },
    act2_breach: {
      nodeId: 'act2_breach',
      act: 2,
      locationLabel: cloneTape01 ? 'E.S. RACINE // ZERO-G CARGO BAY' : 'DERELICT HULL // ZERO-G CARGO BAY',
      objectiveBrief: 'Clear the zero-G boarding ambush and secure the core vault.',
      hazards: ['ZERO_G', 'VACUUM_LEAK_RISK'],
      enemies: [
        {
          id: 'scav_alpha',
          name: 'Aracnian Scavenger Alpha',
          species: 'Aracnian',
          threatPct: 56,
          hp: 2
        }
      ],
      defaultActions: [
        {
          id: 'act2_suppress',
          label: 'Krane: Suppress scavenger with flechette carbine',
          actorSlot: 'krane',
          skillKey: 'aim',
          situationalMod: 0,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'BAY_CLEARED',
          oxygenCost: 1,
          narrativeCue: 'Brace behind the boarding shield and fire a tight burst.'
        },
        {
          id: 'act2_bypass',
          label: 'Eebek: Hotwire bulkhead mag-locks',
          actorSlot: 'eebek',
          skillKey: 'tech',
          situationalMod: 0,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'BAY_CLEARED',
          oxygenCost: 1,
          narrativeCue: 'Seal off the pirate flanking corridor and pop the vault latch.'
        },
        {
          id: 'act2_flank',
          label: 'Fenbin: Flank through zero-G vent duct',
          actorSlot: 'fenbin',
          skillKey: 'stealth',
          situationalMod: 5,
          requiredLimbs: ['rLeg', 'lLeg'],
          flagOnSuccess: 'BAY_CLEARED',
          oxygenCost: 1,
          narrativeCue: 'Slip unseen behind the cargo struts to grab the flight recorder.'
        }
      ],
      exitTriggers: [{ conditionFlag: 'BAY_CLEARED', nextNodeId: 'act3_extraction' }]
    },
    act3_extraction: {
      nodeId: 'act3_extraction',
      act: 3,
      locationLabel: 'DERELICT SPINE // EXTRACTION AIRLOCK',
      objectiveBrief: 'Pull the black box and burn clear before O₂ hits zero.',
      hazards: ['DEPRESSURIZATION'],
      enemies: [],
      defaultActions: [
        {
          id: 'act3_extract',
          label: 'Human: Execute emergency shuttle burn',
          actorSlot: 'human',
          skillKey: 'piloting',
          situationalMod: 0,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'ESCAPED_WITH_BLACK_BOX',
          oxygenCost: 1,
          narrativeCue: 'Kick the shuttle off the docking collar on full thrusters.'
        },
        {
          id: 'act3_seal',
          label: 'Eebek: Overload reactor dampers to cover escape',
          actorSlot: 'eebek',
          skillKey: 'tech',
          situationalMod: 0,
          requiredLimbs: ['rArm'],
          flagOnSuccess: 'ESCAPED_WITH_BLACK_BOX',
          oxygenCost: 1,
          narrativeCue: 'Dump thermal chaff across the pursuing sensors.'
        },
        {
          id: 'act3_cover',
          label: 'Krane: Hold the airlock hatch until boarding completes',
          actorSlot: 'krane',
          skillKey: 'nerve',
          situationalMod: 5,
          requiredLimbs: ['rArm', 'lArm'],
          flagOnSuccess: 'ESCAPED_WITH_BLACK_BOX',
          oxygenCost: 1,
          narrativeCue: 'Stand fast in vacuum while the crew cycles the inner hatch.'
        }
      ],
      exitTriggers: [{ conditionFlag: 'ESCAPED_WITH_BLACK_BOX', nextNodeId: 'act3_extraction', isVictory: true }]
    }
  };

  return {
    id: slug,
    title: cloneTape01 ? 'Tape 01 Remix: Dead Signal at Sedna' : 'New Solo / Co-op Digital Tape',
    subtitle: 'Interactive AI-Narrated 1988 CRT Survival Cartridge • Solo + Co-op',
    summary: cloneTape01
      ? 'A customizable remix of Tape 01: Dead Signal at Sedna ready for your own twists, crew, or hazards.'
      : 'Custom interactive 1988 survival tape playable solo with aiPCs or co-op via 4-letter ship code.',
    format: 'digital_tape',
    isCanon: false,
    visibility: 'draft',
    ownerUid: currentUser?.uid || '',
    ownerEmail: currentUser?.email || '',
    tapeSlug: slug,
    o2ClockNote: '24 O₂ ticks / 60 turn cap • Requires BYOK or Solar Uplink for custom tapes',
    moduleUrl: `/tapes/${slug}`,
    image: '/images/ESIcarus.webp',
    imageAlt: 'Digital Tape Cartridge Banner',
    difficulty: 'Zero-Prep • Solo or Co-op',
    themeThesis: 'Hard-sci-fi survival where every percentile roll and oxygen tick matters.',
    lure: 'An overdue Poly Solar Foundation distress beacon pulses from the outer system.',
    motivation: 'Recover the mission black box before oxygen runs dry.',
    disclosureEpiphany: 'The distress call hides a deadly salvage ambush.',
    conclusion: 'Escape aboard the shuttle with the data intact.',
    scenarios: null,
    scenes: [
      {
        ...buildDefaultScene(1),
        id: `${slug}-launch`,
        title: 'Launch Digital Tape Console',
        location: 'Poly Solar Foundation // Digital Tape Deck'
      }
    ],
    tapeCartridge: {
      tapeId,
      slug,
      code: cloneTape01 ? 'TAPE 01X' : 'CUSTOM TAPE',
      title: cloneTape01 ? 'DEAD SIGNAL REMIX' : 'UNTITLED SURVIVAL TAPE',
      subtitle: 'Poly Solar Foundation // Custom Archive Cartridge',
      initialNodeId: 'act1_opening',
      sideACliffhangerNode: 'act2_breach',
      maxOxygenTicks: 24,
      maxTurns: 60,
      openingNarration:
        'Cold sodium-amber CRT instruments flicker across the bridge as the tight-beam laser printer clatters out a Flash Override from Sector Command. A drifting hull pulses a faint SOS on the edge of optical range.',
      cachedSystemLore:
        'You are MOTHER, the 1988 shipboard computer and gritty hard-sci-fi director for Genesis RPG. Treat immutableRollResult from theEngine as settled physical fact. Keep narration between 60 and 95 words (Alien / Outland tone, zero fantasy tropes). Return strict JSON: { "narration": string, "ambientCue": "DRONE"|"ALARM"|"STATIC"|"VICTORY", "suggestedActions": [...] }.',
      crewTemplates,
      nodes
    }
  };
}

/**
 * Validates any Standard, Mini-Zine, or Digital Tape adventure record.
 * Returns { valid, errors, warnings, checklist }.
 */
export function validateAdventureRecord(record) {
  const errors = [];
  const warnings = [];
  const checklist = [];

  if (!record || typeof record !== 'object') {
    return {
      valid: false,
      errors: ['Adventure record must be an object.'],
      warnings: [],
      checklist: [{ label: 'Valid adventure object', ok: false }]
    };
  }

  const idOk = typeof record.id === 'string' && KEBAB_ID_RE.test(record.id.trim());
  checklist.push({ label: 'Valid kebab-case slug ID', ok: idOk });
  if (!idOk) errors.push('ID must be lowercase kebab-case (e.g. "tape-03-europa-drift").');

  const titleOk = typeof record.title === 'string' && record.title.trim().length >= 3;
  checklist.push({ label: 'Title provided (3+ chars)', ok: titleOk });
  if (!titleOk) errors.push('Adventure title must be at least 3 characters.');

  const summaryOk = typeof record.summary === 'string' && record.summary.trim().length >= 10;
  checklist.push({ label: 'Briefing summary provided', ok: summaryOk });
  if (!summaryOk) errors.push('Summary must be at least 10 characters.');

  const format = record.format || 'standard';
  const validFormat = ADVENTURE_FORMATS.some((f) => f.id === format);
  checklist.push({ label: 'Valid adventure format', ok: validFormat });
  if (!validFormat) errors.push(`Unsupported format "${format}".`);

  if (format === 'standard' || format === 'mini_zine') {
    const scenes = Array.isArray(record.scenes) ? record.scenes : [];
    const hasScenes = scenes.length >= 1;
    checklist.push({ label: 'At least 1 structured scene', ok: hasScenes });
    if (!hasScenes) errors.push('Standard and Mini-Zine adventures require at least 1 scene.');

    let allScenesValid = true;
    scenes.forEach((sc, idx) => {
      if (!sc?.id || !sc?.title?.trim()) {
        allScenesValid = false;
        errors.push(`Scene #${idx + 1} is missing an id or title.`);
      }
      if (!sc?.readAloud?.trim()) {
        warnings.push(`Scene #${idx + 1} ("${sc?.title || idx + 1}") has an empty read-aloud box.`);
      }
      const proc = Number(sc?.recommendedProcedure ?? 2);
      if (![1, 2, 3].includes(proc)) {
        allScenesValid = false;
        errors.push(`Scene #${idx + 1} recommendedProcedure must be 1, 2, or 3.`);
      }
    });
    checklist.push({ label: 'All scenes have valid titles & procedures', ok: hasScenes && allScenesValid });
  }

  if (format === 'digital_tape') {
    const cart = record.tapeCartridge;
    const hasCart = Boolean(cart && typeof cart === 'object');
    checklist.push({ label: 'Digital Tape cartridge attached', ok: hasCart });
    if (!hasCart) {
      errors.push('Digital Tape adventures must include a tapeCartridge object.');
    } else {
      const o2 = Number(cart.maxOxygenTicks);
      const turns = Number(cart.maxTurns);
      const boundsOk = Number.isFinite(o2) && o2 >= 6 && o2 <= 48 && Number.isFinite(turns) && turns >= 15 && turns <= 100;
      checklist.push({ label: 'O₂ (6–48) & turn cap (15–100) within guardrails', ok: boundsOk });
      if (!boundsOk) errors.push('maxOxygenTicks must be 6–48 and maxTurns must be 15–100.');

      const loreOk = typeof cart.cachedSystemLore === 'string' && cart.cachedSystemLore.trim().length >= 20;
      checklist.push({ label: 'MOTHER AI system prompt configured', ok: loreOk });
      if (!loreOk) errors.push('tapeCartridge.cachedSystemLore must be at least 20 characters.');

      const crew = cart.crewTemplates && typeof cart.crewTemplates === 'object' ? Object.values(cart.crewTemplates) : [];
      const crewOk = crew.length >= 1 && crew.length <= 4;
      checklist.push({ label: '1–4 crew specialists configured', ok: crewOk });
      if (!crewOk) errors.push('Digital Tape cartridge requires 1 to 4 crew specialists.');

      const nodesObj = cart.nodes && typeof cart.nodes === 'object' ? cart.nodes : {};
      const nodeIds = Object.keys(nodesObj);
      const initialOk = Boolean(cart.initialNodeId && nodesObj[cart.initialNodeId]);
      checklist.push({ label: 'Initial node exists in node graph', ok: initialOk });
      if (!initialOk) errors.push(`initialNodeId "${cart.initialNodeId || ''}" does not exist in nodes.`);

      let graphOk = nodeIds.length >= 1;
      const crewSlotIds = new Set(crew.map((c) => c.slotId));

      nodeIds.forEach((nid) => {
        const node = nodesObj[nid];
        const actions = Array.isArray(node?.defaultActions) ? node.defaultActions : [];
        if (actions.length === 0) {
          warnings.push(`Node "${nid}" has no defaultActions.`);
        }
        actions.forEach((act, idx) => {
          if (!TAPE_SKILL_KEYS.includes(act.skillKey)) {
            graphOk = false;
            errors.push(`Node "${nid}" action #${idx + 1} uses unknown skillKey "${act.skillKey}".`);
          }
          if (crewSlotIds.size > 0 && act.actorSlot && !crewSlotIds.has(act.actorSlot)) {
            graphOk = false;
            errors.push(`Node "${nid}" action #${idx + 1} references unknown actorSlot "${act.actorSlot}".`);
          }
        });
        const exits = Array.isArray(node?.exitTriggers) ? node.exitTriggers : [];
        exits.forEach((ex, idx) => {
          if (ex.nextNodeId && !nodesObj[ex.nextNodeId]) {
            graphOk = false;
            errors.push(`Node "${nid}" exit #${idx + 1} points to missing node "${ex.nextNodeId}".`);
          }
        });
      });

      checklist.push({ label: 'All node transitions & action skills valid', ok: graphOk });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    checklist
  };
}

/**
 * Generates a repo-ready contribution export pack (canonical JSON + optional Markdown stub + MR instructions).
 */
export function buildRepoExportPack(record) {
  const slug = slugifyAdventureId(record?.id || record?.title);
  const format = record?.format || 'standard';
  const targetDir = format === 'digital_tape' ? 'shared/genesis-rules/tapes' : 'shared/genesis-rules/adventures';
  const jsonFileName = `${slug}.json`;
  const jsonRepoPath = `${targetDir}/${jsonFileName}`;
  const cleanRecord = {
    ...record,
    id: slug,
    format,
    exportedAt: new Date().toISOString()
  };

  const jsonContent = JSON.stringify(cleanRecord, null, 2);

  let markdownStub = null;
  if (format === 'mini_zine') {
    const scenesMd = (record.scenes || [])
      .map(
        (sc, idx) =>
          `### ${idx + 1}. ${sc.title}\n- **Location:** ${sc.location || 'TBD'}\n- **Purpose:** ${sc.purpose || ''}\n\n> ${sc.readAloud || ''}\n`
      )
      .join('\n');
    markdownStub = `---\nlayout: layouts/regulum.njk\ntitle: "${record.title || slug}"\ndescription: "${(record.summary || '').replace(/"/g, "'")}"\nhideCanonPrintBar: true\n---\n\n# ${record.title || slug}\n\n${record.summary || ''}\n\n${record.o2ClockNote ? `**Survival Clock:** ${record.o2ClockNote}\n\n` : ''}## Scenes\n\n${scenesMd}`;
  }

  const instructions = [
    `# Contributing "${record.title || slug}" to Genesis RPG (theEngine)`,
    '',
    '1. Fork or clone https://gitlab.com/theengine-public/interesting-octopus',
    `2. Create a branch: git checkout -b contrib/adventure-${slug}`,
    `3. Save ${jsonFileName} to ${jsonRepoPath}`,
    ...(markdownStub
      ? [`4. (Optional) Save the companion zine page to src/regulum/adventures/${slug}/index.md`]
      : []),
    '5. Run: npm test && npm run build && npm run test:portal',
    '6. Commit and open a GitLab Merge Request targeting `master` with label `community-adventure`.'
  ].join('\n');

  return {
    slug,
    format,
    jsonFileName,
    jsonRepoPath,
    jsonContent,
    markdownStub,
    instructions
  };
}
