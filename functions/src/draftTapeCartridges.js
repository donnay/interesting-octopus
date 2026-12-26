/**
 * Built-in Draft (Unpublished) Solo / Co-op Digital Tape Cartridges
 * Imported from NotebookLM ("Genesis: Role Playing Game" Studio zines):
 *   - tape-02: The Andromedian Rose (Director: CONCIERGE)
 *   - tape-03: Cold Signal at Danderon 5 (Director: OVERSEER)
 *   - tape-04: Claim Jump at Milmoth (Director: DISPATCH)
 *   - tape-05: Red Moons of Carakuss (Director: HANDLER)
 *   - tape-07: Siege at Berland Sea (Director: WATCH-COM)
 *
 * All start with visibility: "draft" (Engine Staff playtest only).
 * Editing or publishing a tape in /machina/admin saves an override to
 * Firestore `tapes_catalog/{slug}` which takes priority at runtime.
 */

const DRAFT_TAPE_CARTRIDGES = {
  "tape-02": {
    id: "tape-02",
    tapeSlug: "tape-02",
    title: "Digital Tape 02: The Andromedian Rose (Solo / Co-op)",
    subtitle: "Interactive 1988 CRT Orbital Casino Heist • Director: CONCIERGE",
    summary:
      "Infiltrate the spinning luxury star-liner M.V. Golden Borealis, swap the carnivorous Andromedian Rose in the Zero-G Arboretum Vault, and escape Berth #7 before psychoactive rage-spores trigger a quarantine clamp.",
    image: "/images/Uni-ARoseFlight-thumb.webp",
    visibility: "draft",
    isCanon: false,
    ownerEmail: "kevin@theengine.com",
    tapeCartridge: {
      tapeId: "tape_02_rose",
      slug: "tape-02",
      code: "TAPE 02",
      title: "THE ANDROMEDIAN ROSE",
      subtitle: "Poly Solar Foundation // Archive Tape 02 (Draft)",
      initialNodeId: "act1_promenade_gala",
      sideACliffhangerNode: "act2_arboretum_vault",
      maxOxygenTicks: 24,
      maxTurns: 60,
      openingNarration:
        "M.V. GOLDEN BOREALIS spins softly above a violet ringed gas giant. Under Deck A's crystal champagne fountain, your Milmoth Syndicate SYND-88 barter slate flickers: swap Lot #01—the carnivorous Andromedian Rose—before the midnight gavel for 40,000 Dits, without cracking its glass seal. Ahead, Security Chief Vance doubles biometric checks at the hub elevators.",
      cachedSystemLore:
        'You are CONCIERGE, the 1988 synth-noir shipboard AI and hard-sci-fi heist director for Genesis RPG (Poly Solar Foundation, Tape 02: The Andromedian Rose aboard M.V. Golden Borealis). Treat immutableRollResult from theEngine as settled physical fact. Keep narration between 60 and 95 words (2 punchy 1980s neon-noir hard sci-fi paragraphs). Return strict JSON: { "narration": string, "ambientCue": "DRONE"|"ALARM"|"STATIC"|"VICTORY", "suggestedActions": [3 valid EngineIntent objects for the current scene] }.',
      crewTemplates: {
        botanist: {
          slotId: "botanist",
          species: "Fenbin",
          role: "Xeno-Botanist & Bio-Forger",
          callsign: "BIO-FORGER",
          portraitUrl: "/images/Fenbin_grey.webp",
          alienEdgeName: "Compound Spore-Sight & Chitin Lungs",
          alienEdgeSummary: "Compound eyes see airborne spore clouds invisible to mammals; chitinous lungs ignore hallucinogenic pollen.",
          agenda: "Preserve a live cutting of the real Andromedian Rose for science—never destroy it.",
          skills: { tech: 70, orbital: 50, sensors: 78, stealth: 68, aim: 45, brawl: 40, zerog: 60, piloting: 42, medicine: 82, nerve: 65 },
          inventory: ["Cryo-Canister w/ Cloned Rose", "Neutralization Sprayer", "Scalpel"]
        },
        broker: {
          slotId: "broker",
          species: "Low Kaa",
          role: "Trade Broker",
          callsign: "SMOOTH TALKER",
          portraitUrl: "/images/LowKaa_grey.webp",
          alienEdgeName: "Master of Genesis Barter",
          alienEdgeSummary: "Once per Act, fast-talk or bribe any greedy guard or VIP with the exact exotic off-world luxury they crave.",
          agenda: "Walk off M.V. Golden Borealis richer than you boarded—swipe an extra VIP prize.",
          skills: { tech: 60, orbital: 52, sensors: 74, stealth: 82, aim: 50, brawl: 48, zerog: 55, piloting: 45, medicine: 45, nerve: 68 },
          inventory: ["Forged VIP Gala Invitations", "500 Dits Uncut Gems", "Sleep-Dart Cufflinks"]
        },
        rigger: {
          slotId: "rigger",
          species: "Vjesperé",
          role: "Deep-Suit Rigger",
          callsign: "VAULT CRACKER",
          portraitUrl: "/images/vjespere_grey.webp",
          alienEdgeName: "No Legs to Break",
          alienEdgeSummary: "Muscular tail anchors to hull plating in zero-G while dual-wielding hydraulic bypass rigs.",
          agenda: "Humiliate Liner Security Chief Vance by cracking his uncrackable Zero-G vault.",
          skills: { tech: 80, orbital: 72, sensors: 64, stealth: 58, aim: 55, brawl: 58, zerog: 75, piloting: 62, medicine: 48, nerve: 65 },
          inventory: ["Twin Harmonic Drills", "Gravity-Ring Override Key", "Rebreather Hood"]
        },
        muscle: {
          slotId: "muscle",
          species: "Faborian",
          role: "Bodyguard",
          callsign: "HONOR MUSCLE",
          portraitUrl: "/images/Faborian_grey.webp",
          alienEdgeName: "Thermal Night-Vision & Silent Claws",
          alienEdgeSummary: "Automatically gain tactical edge sneaking or ambushing when ship lights go dark.",
          agenda: "Keep this reckless crew of thieves breathing—nobody gets spaced tonight.",
          skills: { tech: 45, orbital: 42, sensors: 76, stealth: 74, aim: 65, brawl: 80, zerog: 62, piloting: 45, medicine: 45, nerve: 70 },
          inventory: ["Diplomatic Shock-Staff", "Acoustic Smoke Beads", "Evening Tuxedo Harness"]
        }
      },
      nodes: {
        act1_promenade_gala: {
          nodeId: "act1_promenade_gala",
          act: 1,
          locationLabel: "M.V. GOLDEN BOREALIS // DECK A PROMENADE",
          objectiveBrief: "Bypass Security Chief Vance's doubled biometric checks and lift his twin-key passcard before the midnight auction gavel.",
          hazards: ["BIOMETRIC_CHECKPOINT", "AUCTION_CLOCK"],
          enemies: [],
          defaultActions: [
            { id: "t2_a1_bluff", label: "Broker: Fast-talk Chief Vance for his twin-key passcard", actorSlot: "broker", skillKey: "stealth", situationalMod: 5, requiredLimbs: ["rArm"], flagOnSuccess: "KEYCARD_LIFTED", oxygenCost: 1, narrativeCue: "Offer Vance a rare Milmoth vintage while lifting his biometric pass." },
            { id: "t2_a1_smoke", label: "Muscle: Drop acoustic smoke beads near VIP elevator", actorSlot: "muscle", skillKey: "brawl", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "KEYCARD_LIFTED", oxygenCost: 1, narrativeCue: "Create a 10-second blind spot at the hub security checkpoint." },
            { id: "t2_a1_bypass", label: "Rigger: Spoof Deck B hub elevator biometrics", actorSlot: "rigger", skillKey: "tech", situationalMod: 0, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "KEYCARD_LIFTED", oxygenCost: 1, narrativeCue: "Tap the concealed service panel behind the champagne fountain." }
          ],
          exitTriggers: [{ conditionFlag: "KEYCARD_LIFTED", nextNodeId: "act2_arboretum_vault" }]
        },
        act2_arboretum_vault: {
          nodeId: "act2_arboretum_vault",
          act: 2,
          locationLabel: "M.V. GOLDEN BOREALIS // DECK B ARBORETUM VAULT",
          objectiveBrief: "A dead rival diver cracked the vault pedestal! Swap the snapping Rose into the cryo-canister and repel two rival Syndicate Divers before rage-spores flood the Ballroom.",
          hazards: ["ZERO_G", "RAGE_SPORE_LEAK"],
          enemies: [
            { id: "synd_diver_1", name: "Syndicate Diver Alpha", species: "Human", threatPct: 55, hp: 2 },
            { id: "synd_diver_2", name: "Syndicate Diver Beta", species: "Human", threatPct: 55, hp: 2 }
          ],
          defaultActions: [
            { id: "t2_a2_swap", label: "Bio-Forger: Transfer carnivorous Rose into cryo-canister", actorSlot: "botanist", skillKey: "medicine", situationalMod: 5, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "ROSE_SWAPPED", oxygenCost: 1, narrativeCue: "Neutralize pink rage-spores and swap in the cloned bloom without tearing seals." },
            { id: "t2_a2_clamps", label: "Rigger: Override vault blast shutters in zero-G", actorSlot: "rigger", skillKey: "tech", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "ROSE_SWAPPED", oxygenCost: 1, narrativeCue: "Anchor tail to the pedestal and drill the locking relays." },
            { id: "t2_a2_divers", label: "Muscle: Intercept Syndicate Divers at maintenance shaft", actorSlot: "muscle", skillKey: "brawl", situationalMod: 0, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "ROSE_SWAPPED", oxygenCost: 1, narrativeCue: "Sweep the zero-G harpooners with your diplomatic shock-staff." }
          ],
          exitTriggers: [{ conditionFlag: "ROSE_SWAPPED", nextNodeId: "act3_berth7_riot" }]
        },
        act3_berth7_riot: {
          nodeId: "act3_berth7_riot",
          act: 3,
          locationLabel: "M.V. GOLDEN BOREALIS // DECK C BERTH #7",
          objectiveBrief: "Red quarantine strobes! 200 guests are rioting in the Promenade and P.S.F. Patrol Cutters clamp the hull in 6 minutes. Bypass Chief Vance and launch from Berth #7.",
          hazards: ["BALLROOM_RIOT", "QUARANTINE_CLAMP_6MIN"],
          enemies: [{ id: "chief_vance", name: "Security Chief Vance", species: "Human", threatPct: 62, hp: 3 }],
          defaultActions: [
            { id: "t2_a3_neutralize", label: "Bio-Forger: Dump cryo-neutralizer into main life support", actorSlot: "botanist", skillKey: "medicine", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "ESCAPED_BERTH7", oxygenCost: 1, narrativeCue: "Save 200 aristocratic passengers while sprinting for Deck C." },
            { id: "t2_a3_clearance", label: "Broker: Flash forged P.S.F. clearance at Chief Vance's gate", actorSlot: "broker", skillKey: "nerve", situationalMod: 5, requiredLimbs: ["head"], flagOnSuccess: "ESCAPED_BERTH7", oxygenCost: 1, narrativeCue: "Bluff past the quarantine cordon onto the Berth #7 tugboat." },
            { id: "t2_a3_launch", label: "Rigger: Blow Berth #7 docking clamps before patrol lock", actorSlot: "rigger", skillKey: "piloting", situationalMod: 0, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "ESCAPED_BERTH7", oxygenCost: 1, narrativeCue: "Override the customs iris and burn clear of the violet gas giant." }
          ],
          exitTriggers: [{ conditionFlag: "ESCAPED_BERTH7", nextNodeId: "act3_berth7_riot", isVictory: true }]
        }
      }
    }
  },

  "tape-03": {
    id: "tape-03",
    tapeSlug: "tape-03",
    title: "Digital Tape 03: Cold Signal at Danderon 5 (Solo / Co-op)",
    subtitle: "Interactive 1988 CRT Sub-Zero Extraction • Director: OVERSEER",
    summary:
      "Drop into a -40°C sulfur-snow gale at Outpost Danderon 5 along the Kossenajar Crevasse to recover the Gulrus Crater seismic telemetry core before Faborian claim-jumpers and superheated steam seal the cavern.",
    image: "/images/Adventures.webp",
    visibility: "draft",
    isCanon: false,
    ownerEmail: "kevin@theengine.com",
    tapeCartridge: {
      tapeId: "tape_03_danderon5",
      slug: "tape-03",
      code: "TAPE 03",
      title: "COLD SIGNAL AT DANDERON 5",
      subtitle: "Poly Solar Foundation // Archive Tape 03 (Draft)",
      initialNodeId: "act1_whiteout_drop",
      sideACliffhangerNode: "act2_thermal_tunnels",
      maxOxygenTicks: 24,
      maxTurns: 60,
      openingNarration:
        "Your skiff grinds to a halt in a -40°C sulfur-snow gale along the Kossenajar Crevasse. Tanaian's Prime-Key slate clatters with a Danderon 7 relay: Gulrus Crater seismic spike +420%, Outpost Danderon 5 life-support offline, and unidentified landers near Pinnacles of Tirrax. Fresh boot tracks lead to the Garage airlock—and Krane hears an arc-welder sealing the inner hatch.",
      cachedSystemLore:
        'You are OVERSEER, the 1988 cold-outpost telemetry AI and hard-sci-fi director for Genesis RPG (Poly Solar Foundation, Tape 03: Cold Signal at Danderon 5). Treat immutableRollResult from theEngine as settled physical fact. Keep narration between 60 and 95 words (2 punchy 1980s sub-zero industrial survival paragraphs). Return strict JSON: { "narration": string, "ambientCue": "DRONE"|"ALARM"|"STATIC"|"VICTORY", "suggestedActions": [3 valid EngineIntent objects for the current scene] }.',
      crewTemplates: {
        krane: {
          slotId: "krane",
          species: "Krane",
          role: "Heavy Anchor & Acoustic Scout",
          callsign: "HEAVY KRANE",
          portraitUrl: "/images/Krane_grey.webp",
          alienEdgeName: "70m Acoustic Sense & Titan Bulk",
          alienEdgeSummary: "Automatically detect footsteps, drilling, or movement through rock/ice within 70m; wrench open jammed hatches without tools.",
          agenda: "Recover the Gulrus Crater seismic core intact (Sector B37-1 clan pays double).",
          skills: { tech: 76, orbital: 45, sensors: 72, stealth: 40, aim: 58, brawl: 82, zerog: 55, piloting: 48, medicine: 45, nerve: 68 },
          inventory: ["Reinforced Krane Pressure Rig", "Laser Torch", "Power Pry Bar", "Heavy Shock-Staff"]
        },
        vjespere: {
          slotId: "vjespere",
          species: "Vjesperé",
          role: "Cryo-Diver & Field Medic",
          callsign: "DIVER VJESPERÉ",
          portraitUrl: "/images/vjespere_grey.webp",
          alienEdgeName: "Sub-Glacial Amphibious Diver",
          alienEdgeSummary: "Breathe freely underwater and see through murky thermal pools with third eyelid.",
          agenda: "Prove the missing outpost staff were hit by claim-jumper interference, not a biological outbreak.",
          skills: { tech: 56, orbital: 48, sensors: 72, stealth: 84, aim: 60, brawl: 55, zerog: 70, piloting: 55, medicine: 78, nerve: 64 },
          inventory: ["Mineralized Hydration Pack", "Med-Scanner", "3 Stim-Injectors", "Sleep-Dart Launcher"]
        },
        mahendoshi: {
          slotId: "mahendoshi",
          species: "Mahendoshi",
          role: "Tunnel & Excavation Specialist",
          callsign: "TUNNEL MAHENDOSHI",
          portraitUrl: "/images/Mahendoshi_grey.webp",
          alienEdgeName: "0.6m Burrower & Mineral Filter",
          alienEdgeSummary: "Slip through collapsed 0.5m cave-in shafts; volcanic sulfur absorbed harmlessly by dark fur.",
          agenda: "Appraise and claim unlogged Courant veins beneath Danderon 5 before M.A.S.S. locks down the sector.",
          skills: { tech: 85, orbital: 52, sensors: 78, stealth: 76, aim: 58, brawl: 50, zerog: 58, piloting: 62, medicine: 45, nerve: 64 },
          inventory: ["Mahendoshi Lander Beacon", "Rotary Multi-Drill", "3 Thermal Flares", "Ionic Bonding Tape"]
        },
        tanaian: {
          slotId: "tanaian",
          species: "Tanaian",
          role: "Inorganic Archive Observer",
          callsign: "OBSERVER TANAIAN",
          portraitUrl: "/images/Tanaian-grey.webp",
          alienEdgeName: "Fluid-Chromium Morph & Cold Immunity",
          alienEdgeSummary: "Reshape upper chromium cone into a sealable hull plug, parabolic dish, or ram; immune to sub-zero blizzards and vacuum.",
          agenda: "Upload pre-collapse telemetry archive to Constella B without letting corporate salvagers wipe the drive.",
          skills: { tech: 86, orbital: 68, sensors: 88, stealth: 60, aim: 55, brawl: 52, zerog: 70, piloting: 50, medicine: 40, nerve: 90 },
          inventory: ["Pulse Emitter", "Optical Data-Spike", "Datashield", "Encrypted Prime-Key Slate"]
        }
      },
      nodes: {
        act1_whiteout_drop: {
          nodeId: "act1_whiteout_drop",
          act: 1,
          locationLabel: "OUTPOST DANDERON 5 // GARAGE SECTION (AREAS 22–26)",
          objectiveBrief: "Skiff halted in -40°C sulfur snow along Kossenajar Crevasse. Fresh boot tracks lead to the Garage airlock where a malfunctioning Old Droid is welding the inner hatch shut.",
          hazards: ["MINUS_40C_SULFUR_GALE", "SEISMIC_TREMORS"],
          enemies: [{ id: "old_droid", name: "Malfunctioning Old Droid", species: "Droid", threatPct: 48, hp: 2 }],
          defaultActions: [
            { id: "t3_a1_pry", label: "Krane: Wrench Garage airlock open against Old Droid weld", actorSlot: "krane", skillKey: "brawl", situationalMod: 5, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "GARAGE_BREACHED", oxygenCost: 1, narrativeCue: "Use Titan Bulk to pop the inner hatch before the droid finishes sealing it." },
            { id: "t3_a1_override", label: "Tanaian: Spike Danderon 7 Prime-Key into Garage terminal", actorSlot: "tanaian", skillKey: "tech", situationalMod: 0, requiredLimbs: ["head"], flagOnSuccess: "GARAGE_BREACHED", oxygenCost: 1, narrativeCue: "Override the malfunctioning Old Droid through the frozen keypad." },
            { id: "t3_a1_vent", label: "Mahendoshi: Drill bypass through sulfur-ice intake vent", actorSlot: "mahendoshi", skillKey: "tech", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "GARAGE_BREACHED", oxygenCost: 1, narrativeCue: "Slip 0.6m frame inside to cut the droid's weld power." }
          ],
          exitTriggers: [{ conditionFlag: "GARAGE_BREACHED", nextNodeId: "act2_thermal_tunnels" }]
        },
        act2_thermal_tunnels: {
          nodeId: "act2_thermal_tunnels",
          act: 2,
          locationLabel: "OUTPOST DANDERON 5 // HOT-SPRING CAVES & STATE ROOM",
          objectiveBrief: "Command corridor is crushed to a 0.5m gap while two Faborian Claim-Jumpers and a Sooaacoli Scout hold the State Room. Retrieve the Telemetry Core.",
          hazards: ["COMMAND_CAVE_IN", "THERMAL_STEAM"],
          enemies: [
            { id: "fab_jumper_1", name: "Faborian Claim-Jumper Alpha", species: "Faborian", threatPct: 58, hp: 2 },
            { id: "sooa_scout", name: "Sooaacoli Scout", species: "Sooaacoli", threatPct: 60, hp: 2 }
          ],
          defaultActions: [
            { id: "t3_a2_rubble", label: "Mahendoshi: Crawl 0.5m Command cave-in to pull Telemetry Core", actorSlot: "mahendoshi", skillKey: "tech", situationalMod: 5, requiredLimbs: ["rLeg", "lLeg"], flagOnSuccess: "CORE_SECURED", oxygenCost: 1, narrativeCue: "Absorb sulfur fumes and clear the collapsed latch from inside." },
            { id: "t3_a2_dive", label: "Vjesperé: Flank claim-jumpers underwater via Hot-Spring Caves", actorSlot: "vjespere", skillKey: "stealth", situationalMod: 5, requiredLimbs: ["rArm"], flagOnSuccess: "CORE_SECURED", oxygenCost: 1, narrativeCue: "Swim 40m through murky thermal pools and fire sleep-darts from behind." },
            { id: "t3_a2_charge", label: "Krane: Smash Faborian claim-jumper barricade in State Room", actorSlot: "krane", skillKey: "brawl", situationalMod: 0, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "CORE_SECURED", oxygenCost: 1, narrativeCue: "Advance with heavy shock-staff through sulfur steam." }
          ],
          exitTriggers: [{ conditionFlag: "CORE_SECURED", nextNodeId: "act3_geothermal_gambit" }]
        },
        act3_geothermal_gambit: {
          nodeId: "act3_geothermal_gambit",
          act: 3,
          locationLabel: "OUTPOST DANDERON 5 // AREA 15 VALVE & LANDER BAY 26",
          objectiveBrief: "A Corporate Loyalist bypassed the Area 15 geothermal regulator—10 minutes until superheated steam floods Danderon 5! Break past the Faborian Toovenar and launch from Area 26.",
          hazards: ["GEOTHERMAL_STEAM_10MIN", "GULRUS_ERUPTION"],
          enemies: [{ id: "fab_toovenar", name: "Faborian Toovenar", species: "Faborian", threatPct: 68, hp: 3 }],
          defaultActions: [
            { id: "t3_a3_morph", label: "Tanaian: Morph chromium cone into pressure-seal valve plug", actorSlot: "tanaian", skillKey: "nerve", situationalMod: 5, requiredLimbs: ["torso"], flagOnSuccess: "ESCAPED_DANDERON5", oxygenCost: 1, narrativeCue: "Buy the crew 90 seconds to sprint past the Toovenar into Area 26." },
            { id: "t3_a3_toovenar", label: "Krane: Break Faborian Toovenar blockade at Garage corridor", actorSlot: "krane", skillKey: "brawl", situationalMod: 0, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "ESCAPED_DANDERON5", oxygenCost: 1, narrativeCue: "Shrug off Latagrea mental daze and clear the path to the Lander." },
            { id: "t3_a3_lander", label: "Mahendoshi: Ignite Mahendoshi Lander across Kossenajar Crevasse", actorSlot: "mahendoshi", skillKey: "piloting", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "ESCAPED_DANDERON5", oxygenCost: 1, narrativeCue: "Lift off through rising volcanic ash plumes with the Courant telemetry." }
          ],
          exitTriggers: [{ conditionFlag: "ESCAPED_DANDERON5", nextNodeId: "act3_geothermal_gambit", isVictory: true }]
        }
      }
    }
  },

  "tape-04": {
    id: "tape-04",
    tapeSlug: "tape-04",
    title: "Digital Tape 04: Claim Jump at Milmoth (Solo / Co-op)",
    subtitle: "Interactive 1988 CRT Zero-G Asteroid Thriller • Director: DISPATCH",
    summary:
      'Race a 90-minute claim-line clock on rogue asteroid "9-Mil" in the Milmoth accretion disk aboard M.V. Kirkwood, fend off rival claim-jumpers, and stop a 5-minute drive-core implosion.',
    image: "/images/Adventures.webp",
    visibility: "draft",
    isCanon: false,
    ownerEmail: "kevin@theengine.com",
    tapeCartridge: {
      tapeId: "tape_04_milmoth",
      slug: "tape-04",
      code: "TAPE 04",
      title: "CLAIM JUMP AT MILMOTH",
      subtitle: "Poly Solar Foundation // Archive Tape 04 (Draft)",
      initialNodeId: "act1_kirkwood_drop",
      sideACliffhangerNode: "act2_claim_jumpers",
      maxOxygenTicks: 24,
      maxTurns: 60,
      openingNarration:
        'Battered mining tender M.V. KIRKWOOD shudders through the Milmoth accretion disk. Ahead tumbles rogue asteroid "9-Mil"—9,000,000 cubic meters of ore with 0.5% Courant glinting on its shadowed far side. Dispatch telemetry flashes: 90 minutes to the claim line, a rival syndicate cutter lurking beyond the boundary, and pod batteries already running hot.',
      cachedSystemLore:
        'You are DISPATCH, the 1988 belt-mining telemetry AI and hard-sci-fi director for Genesis RPG (Poly Solar Foundation, Tape 04: Claim Jump at Milmoth aboard M.V. Kirkwood). Treat immutableRollResult from theEngine as settled physical fact. Keep narration between 60 and 95 words (2 punchy 1980s blue-collar zero-G survival paragraphs). Return strict JSON: { "narration": string, "ambientCue": "DRONE"|"ALARM"|"STATIC"|"VICTORY", "suggestedActions": [3 valid EngineIntent objects for the current scene] }.',
      crewTemplates: {
        aracnian: {
          slotId: "aracnian",
          species: "Aracnian",
          role: "Zero-G Outrigger Boss",
          callsign: "BOSS ARACNIAN",
          portraitUrl: "/images/Aracnian_grey.webp",
          alienEdgeName: "0.7G Acrobatic Rigging & Book-Lung Surge",
          alienEdgeSummary: "Move across tumbling asteroids without mag-boots; auto-anchor self or drifting pod with one piton shot.",
          agenda: "Hit 100% dust extraction on the far-side Courant vein to pay off your clan's Tabell debt.",
          skills: { tech: 78, orbital: 70, sensors: 68, stealth: 65, aim: 64, brawl: 62, zerog: 85, piloting: 60, medicine: 45, nerve: 68 },
          inventory: ["Blue-Aracnian Vacc Rig", "Magnetic Piton Launcher", "50m High-Tensile Tether", "Sensor Slate"]
        },
        faborian: {
          slotId: "faborian",
          species: "Faborian",
          role: "Heavy Enforcer & Claim Guard",
          callsign: "GUARD FABORIAN",
          portraitUrl: "/images/Faborian_grey.webp",
          alienEdgeName: "Predator Reflexes & Acoustic/Scent Tracking",
          alienEdgeSummary: "Detect boarding thrusters or ambushers in dusty ore clouds before sensors lock on.",
          agenda: "Uphold Anclacha honor—never let a rival claim-jumper or M.A.S.S. inspector board Kirkwood unchallenged.",
          skills: { tech: 48, orbital: 48, sensors: 75, stealth: 58, aim: 62, brawl: 86, zerog: 66, piloting: 50, medicine: 42, nerve: 70 },
          inventory: ["Reinforced Faborian EVA Harness", "Wrist-Mounted Stunner", "Boarding Shield", "Heavy Utility Grapple"]
        },
        sooaacoli: {
          slotId: "sooaacoli",
          species: "Sooaacoli",
          role: "Plasma Cutter & Hull Specialist",
          callsign: "CUTTER SOOAACOLI",
          portraitUrl: "/images/Sooaacoli_grey.webp",
          alienEdgeName: "Curved-Bone Leverage & Plasma Doctrine",
          alienEdgeSummary: "Brace against 130% drill/plasma zero-G recoil without drifting; never drop a two-handed cutter on a first arm hit.",
          agenda: "Keep Kirkwood's pods intact—leave nobody adrift in the Milmoth belt.",
          skills: { tech: 82, orbital: 58, sensors: 64, stealth: 76, aim: 64, brawl: 60, zerog: 75, piloting: 62, medicine: 45, nerve: 66 },
          inventory: ["Heavy Industrial Plasma Cutter", "Moisture-Ration Pack", "Hull Patch Foam", "Compact Flare Gun"]
        },
        human: {
          slotId: "human",
          species: "Human",
          role: "Drive Specialist & Telemetry Tech",
          callsign: "DRIVE TECH HUMAN",
          portraitUrl: "/images/Human_grey.webp",
          alienEdgeName: "Jury-Rig Under Pressure",
          alienEdgeSummary: "Once per Act, bypass a severed command bus or failing battery bank by feeding raw telemetry directly into the drive computer.",
          agenda: "Get the crew paid and alive—trip emergency shutdown if the drive core fizzes.",
          skills: { tech: 84, orbital: 74, sensors: 78, stealth: 48, aim: 58, brawl: 52, zerog: 68, piloting: 72, medicine: 50, nerve: 65 },
          inventory: ["Diagnostic Voc-Slate", "Optical Data-Bridge Cable", "Thermal Welding Torch", "Emergency Vacc Suit"]
        }
      },
      nodes: {
        act1_kirkwood_drop: {
          nodeId: "act1_kirkwood_drop",
          act: 1,
          locationLabel: "ASTEROID 9-MIL // FAR-SIDE COURANT VEIN",
          objectiveBrief: "90 minutes until rogue asteroid 9-Mil crosses the claim line. Anchor the far-side 0.5% Courant vein and run Outrigger Pods 1–7 without blowing the batteries.",
          hazards: ["ZERO_G", "POD_OVERDRIVE_130PCT"],
          enemies: [],
          defaultActions: [
            { id: "t4_a1_anchor", label: "Blue Aracnian: Anchor far-side Courant piton line in zero-G", actorSlot: "aracnian", skillKey: "zerog", situationalMod: 5, requiredLimbs: ["rArm", "rLeg"], flagOnSuccess: "COURANT_ANCHORED", oxygenCost: 1, narrativeCue: "Leap across tumbling rock without mag-boots and lock the tether." },
            { id: "t4_a1_overdrive", label: "Sooaacoli: Push Outrigger Pods 1–7 to 130% plasma overdrive", actorSlot: "sooaacoli", skillKey: "tech", situationalMod: 0, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "COURANT_ANCHORED", oxygenCost: 1, narrativeCue: "Double Courant dust extraction while bracing against recoil." },
            { id: "t4_a1_vector", label: "Human: Thread M.V. Kirkwood into 9-Mil's shadowed lee", actorSlot: "human", skillKey: "piloting", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "COURANT_ANCHORED", oxygenCost: 1, narrativeCue: "Hold station within 90 minutes of the claim boundary." }
          ],
          exitTriggers: [{ conditionFlag: "COURANT_ANCHORED", nextNodeId: "act2_claim_jumpers" }]
        },
        act2_claim_jumpers: {
          nodeId: "act2_claim_jumpers",
          act: 2,
          locationLabel: "ASTEROID 9-MIL // ORE RIDGE & DRIFTING PODS",
          objectiveBrief: "At 83% dusted, Pods 3 & 7 lose main power and drift toward the claim line while a rival syndicate cutter launches two boarders onto the Courant ridge!",
          hazards: ["DRIFTING_PODS_3_7", "RIVAL_CUTTER_INTERCEPT"],
          enemies: [
            { id: "rival_boarder_1", name: "Rival Human Boarder", species: "Human", threatPct: 55, hp: 2 },
            { id: "rival_boarder_2", name: "Rival Sooaacoli Boarder", species: "Sooaacoli", threatPct: 60, hp: 2 }
          ],
          defaultActions: [
            { id: "t4_a2_snag", label: "Blue Aracnian: Piton-snag drifting Pods 3 & 7 before claim line", actorSlot: "aracnian", skillKey: "zerog", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "BOARDERS_REPELLED", oxygenCost: 1, narrativeCue: "Reel both dead pods back onto Kirkwood's tether." },
            { id: "t4_a2_ridge", label: "Faborian: Hold Courant ore ridge against rival boarders", actorSlot: "faborian", skillKey: "brawl", situationalMod: 5, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "BOARDERS_REPELLED", oxygenCost: 1, narrativeCue: "Intercept both syndicate claim-jumpers with boarding shield and wrist-stunner." },
            { id: "t4_a2_flare", label: "Sooaacoli: Slice rival grappling harpoons with plasma cutter", actorSlot: "sooaacoli", skillKey: "aim", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "BOARDERS_REPELLED", oxygenCost: 1, narrativeCue: "Sever the syndicate tow lines in zero-G ore dust." }
          ],
          exitTriggers: [{ conditionFlag: "BOARDERS_REPELLED", nextNodeId: "act3_drive_core_fizz" }]
        },
        act3_drive_core_fizz: {
          nodeId: "act3_drive_core_fizz",
          act: 3,
          locationLabel: "M.V. KIRKWOOD // MAIN DRIVE CORE & BRIDGE",
          objectiveBrief: "A micro-meteoroid sheared the drive command bus—5 minutes to drive-core implosion and a M.A.S.S. Patrol Corvette is 2 minutes out! Splice an optical bypass and burn clear with the Courant.",
          hazards: ["DRIVE_CORE_IMPLOSION_5MIN", "MASS_CORVETTE_2MIN"],
          enemies: [],
          defaultActions: [
            { id: "t4_a3_bypass", label: "Human: Splice optical data-bridge bypass into deaf ship computer", actorSlot: "human", skillKey: "tech", situationalMod: 5, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "ESCAPED_MILMOTH", oxygenCost: 1, narrativeCue: "Feed raw fizz-telemetry directly into the drive core to trip shutdown." },
            { id: "t4_a3_coolant", label: "Sooaacoli: Vent emergency plasma dampers on main drive core", actorSlot: "sooaacoli", skillKey: "tech", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "ESCAPED_MILMOTH", oxygenCost: 1, narrativeCue: "Stabilize the fizzing coils without dumping the 89% Courant hopper." },
            { id: "t4_a3_mass", label: "Faborian: Transmit claim telemetry to incoming M.A.S.S. Corvette", actorSlot: "faborian", skillKey: "nerve", situationalMod: 0, requiredLimbs: ["head"], flagOnSuccess: "ESCAPED_MILMOTH", oxygenCost: 1, narrativeCue: "Expose the rival cutter's ambush before M.A.S.S. impounds Kirkwood." }
          ],
          exitTriggers: [{ conditionFlag: "ESCAPED_MILMOTH", nextNodeId: "act3_drive_core_fizz", isVictory: true }]
        }
      }
    }
  },

  "tape-05": {
    id: "tape-05",
    tapeSlug: "tape-05",
    title: "Digital Tape 05: Red Moons of Carakuss (Solo / Co-op)",
    subtitle: "Interactive 1988 CRT Sci-Fi Noir Sting • Director: HANDLER",
    summary:
      'Under three red moons and an 8°C pre-dawn chill on Carakuss, lead four CCOP/CSEPS covert operatives to bust a Chock Pirate "Slash" ring and disarm an orbital gravitic-mine courier on Pad 9.',
    image: "/images/Adventures.webp",
    visibility: "draft",
    isCanon: false,
    ownerEmail: "kevin@theengine.com",
    tapeCartridge: {
      tapeId: "tape_05_carakuss",
      slug: "tape-05",
      code: "TAPE 05",
      title: "RED MOONS OF CARAKUSS",
      subtitle: "Poly Solar Foundation // Archive Tape 05 (Draft)",
      initialNodeId: "act1_kdit_market",
      sideACliffhangerNode: "act2_slash_clinic",
      maxOxygenTicks: 24,
      maxTurns: 60,
      openingNarration:
        "Three luminous red moons bleed through an 8°C pre-dawn rain on Carakuss. Your encrypted CCOP dispatch crackles: Case THE RISING SUN is blown, a Chock Pirate syndicate is trading banned cerebral implants for Slash debt, and an unmarked courier skiff on Pad 9 lifts off in 90 minutes. Across the steaming K'dit Market noodle stall, a nervous runner clutches a fresh bandaged hand.",
      cachedSystemLore:
        'You are HANDLER, the 1988 encrypted CCOP noir dispatch AI and hard-sci-fi espionage director for Genesis RPG (Poly Solar Foundation, Tape 05: Red Moons of Carakuss). Treat immutableRollResult from theEngine as settled physical fact. Keep narration between 60 and 95 words (2 punchy 1980s rain-slicked sci-fi noir paragraphs). Return strict JSON: { "narration": string, "ambientCue": "DRONE"|"ALARM"|"STATIC"|"VICTORY", "suggestedActions": [3 valid EngineIntent objects for the current scene] }.',
      crewTemplates: {
        eebek: {
          slotId: "eebek",
          species: "Eebek",
          role: "ULF Profiler & Covert Medic",
          callsign: "PROFILER EEBEK",
          portraitUrl: "/images/Eebek_grey.webp",
          alienEdgeName: "360° Stalk & ULF Wave Read",
          alienEdgeSummary: "Four-armed nitrogen-breather; spot tails without turning around and read surface panic pictures via ULF Transceiver.",
          agenda: "Track down the assassin who hit Jonathan Bishop's informant and keep teammates alive.",
          skills: { tech: 78, orbital: 55, sensors: 82, stealth: 58, aim: 52, brawl: 48, zerog: 50, piloting: 45, medicine: 78, nerve: 75 },
          inventory: ["Weather-Stained Trenchcoat", "ULF Wave Transceiver", "First-Aid Kit (Endbleed)", "Compact Tranquilizer Pistol"]
        },
        lowkaa: {
          slotId: "lowkaa",
          species: "Low Kaa",
          role: "Streetwise Translator & Informant",
          callsign: "INFORMANT LOW KAA",
          portraitUrl: "/images/LowKaa_grey.webp",
          alienEdgeName: "Sebutuik Fluency & Latagrea Extra Ear",
          alienEdgeSummary: "Speak smuggler dialects natively; project an invisible Latagrea Extra Ear through a locked door once per Act.",
          agenda: "Expose the off-world Chock boss flooding your neighborhood with banned cerebral implants and Slash debt.",
          skills: { tech: 55, orbital: 45, sensors: 85, stealth: 76, aim: 58, brawl: 54, zerog: 48, piloting: 48, medicine: 45, nerve: 80 },
          inventory: ["High-Calorie Ration Pack", "Chamaeleon Screen", "Forged Slash Ledger", "Concealed Stun-Baton"]
        },
        fenbin: {
          slotId: "fenbin",
          species: "Fenbin",
          role: "Chitinous Roof-Runner & Wiretapper",
          callsign: "WIRETAP FENBIN",
          portraitUrl: "/images/Fenbin_grey.webp",
          alienEdgeName: "Silk Rappel & 7-Finger Wiretap",
          alienEdgeSummary: "Rappel warehouse walls on spun silk and plant Micro Listeners inside 0.5m vents without tool marks.",
          agenda: "Retrieve the encrypted CSEPS cargo manifest before the Chock syndicate burns the warehouse server.",
          skills: { tech: 72, orbital: 52, sensors: 85, stealth: 82, aim: 65, brawl: 42, zerog: 62, piloting: 50, medicine: 45, nerve: 64 },
          inventory: ["3x Bug / Micro Listeners", "Hush Screen (3m)", "Lock-Picks", "Dark Thermal Cloak"]
        },
        aracnian: {
          slotId: "aracnian",
          species: "Aracnian",
          role: "UV Tracker & Urban Shadow",
          callsign: "SHADOW ARACNIAN",
          portraitUrl: "/images/Aracnian_grey.webp",
          alienEdgeName: "Antenna Scent Lock & UV Shadow",
          alienEdgeSummary: "Track chemicals/blood by olfactory antennae through rain/fog; blend into tropical forest edge (Stealth 90%).",
          agenda: "Neutralize the Chock courier's gravitic-mine trigger before they ambush the incoming M.A.S.S. patrol cutter.",
          skills: { tech: 52, orbital: 45, sensors: 75, stealth: 90, aim: 65, brawl: 80, zerog: 60, piloting: 48, medicine: 50, nerve: 72 },
          inventory: ["Matte-Black Utility Harness", "Radiation/Flash Visor", "Micro-Flare", "Curved Composite Blade"]
        }
      },
      nodes: {
        act1_kdit_market: {
          nodeId: "act1_kdit_market",
          act: 1,
          locationLabel: "CARAKUSS // K'DIT MARKET & NOODLE STALL",
          objectiveBrief: "Three red moons glow over 8°C mist. Identify the Slash-bandaged courier at K'dit Market and trace the Chock Pirate syndicate to the Customs Annex and The Rising Sun clinic.",
          hazards: ["EIGHT_DEGREE_CHILL", "LIFTOFF_90MIN"],
          enemies: [],
          defaultActions: [
            { id: "t5_a1_streetwise", label: "Low Kaa: Press Slash-bandaged courier in Sebutuik slang", actorSlot: "lowkaa", skillKey: "sensors", situationalMod: 5, requiredLimbs: ["head"], flagOnSuccess: "COURIER_TRACED", oxygenCost: 1, narrativeCue: "Corner the nervous runner over steaming brown soy-coffee." },
            { id: "t5_a1_ulf", label: "Eebek: Pull surface panic images via ULF Wave Transceiver", actorSlot: "eebek", skillKey: "sensors", situationalMod: 0, requiredLimbs: ["head"], flagOnSuccess: "COURIER_TRACED", oxygenCost: 1, narrativeCue: "Read flashes of Pad 9 and The Rising Sun clinic from across the stall." },
            { id: "t5_a1_track", label: "Green Aracnian: Lock antenna scent on courier's antiseptic trail", actorSlot: "aracnian", skillKey: "stealth", situationalMod: 5, requiredLimbs: ["rLeg", "lLeg"], flagOnSuccess: "COURIER_TRACED", oxygenCost: 1, narrativeCue: "Shadow the runner through 8°C neon mist toward the Customs Annex." }
          ],
          exitTriggers: [{ conditionFlag: "COURIER_TRACED", nextNodeId: "act2_slash_clinic" }]
        },
        act2_slash_clinic: {
          nodeId: "act2_slash_clinic",
          act: 2,
          locationLabel: "CARAKUSS // CUSTOMS ANNEX & THE RISING SUN CLINIC",
          objectiveBrief: "Wiretap the Abandoned CSEPS Customs Annex and rescue the wounded witness from two Chock Street Toughs at The Rising Sun chop-shop.",
          hazards: ["HUSH_SCREEN_INTERFERENCE", "CHOP_SHOP_AMBUSH"],
          enemies: [
            { id: "chock_tough_1", name: "Chock Street Tough Alpha", species: "Human", threatPct: 56, hp: 2 },
            { id: "chock_tough_2", name: "Chock Street Tough Beta", species: "Human", threatPct: 58, hp: 2 }
          ],
          defaultActions: [
            { id: "t5_a2_bug", label: "Fenbin: Silk-rappel Customs Annex skylights to plant Micro Listener", actorSlot: "fenbin", skillKey: "stealth", situationalMod: 5, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "WITNESS_SAVED", oxygenCost: 1, narrativeCue: "Record the Chock Lieutenant ordering Pad 9's gravitic mines armed." },
            { id: "t5_a2_ambush", label: "Green Aracnian: Drop from Rising Sun eaves onto street toughs", actorSlot: "aracnian", skillKey: "brawl", situationalMod: 5, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "WITNESS_SAVED", oxygenCost: 1, narrativeCue: "Strike silently out of UV shadow to free the cornered witness." },
            { id: "t5_a2_triage", label: "Eebek: Stabilize wounded witness with Endbleed & extract intel", actorSlot: "eebek", skillKey: "medicine", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "WITNESS_SAVED", oxygenCost: 1, narrativeCue: "Keep the informant alive long enough to reveal the dawn mine trigger." }
          ],
          exitTriggers: [{ conditionFlag: "WITNESS_SAVED", nextNodeId: "act3_dawn_pad9" }]
        },
        act3_dawn_pad9: {
          nodeId: "act3_dawn_pad9",
          act: 3,
          locationLabel: "CARAKUSS // TROPICAL FOREST EDGE & PAD 9",
          objectiveBrief: "5 minutes to liftoff! The Chock Lieutenant holds a dead-man's switch for an orbital gravitic mine timed for the dawn M.A.S.S. corvette arrival, while a Faborian Guard sweeps the treeline.",
          hazards: ["LIFTOFF_5MIN", "GRAVITIC_MINE_DEADMAN"],
          enemies: [
            { id: "chock_lt", name: "Chock Syndicate Lieutenant", species: "Human", threatPct: 65, hp: 2 },
            { id: "pad9_faborian", name: "Faborian Perimeter Guard", species: "Faborian", threatPct: 64, hp: 3 }
          ],
          defaultActions: [
            { id: "t5_a3_jam", label: "Eebek: Overload ULF/Commpac to jam orbital gravitic-mine relay", actorSlot: "eebek", skillKey: "tech", situationalMod: 5, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "PAD9_SECURED", oxygenCost: 1, narrativeCue: "Kill the Chock Lieutenant's dead-man switch before dawn liftoff." },
            { id: "t5_a3_ramp", label: "Green Aracnian: Vault forest treeline to cut off skiff boarding ramp", actorSlot: "aracnian", skillKey: "brawl", situationalMod: 0, requiredLimbs: ["rArm", "rLeg"], flagOnSuccess: "PAD9_SECURED", oxygenCost: 1, narrativeCue: "Disarm the Chock Lieutenant behind null-G cargo netting." },
            { id: "t5_a3_decoy", label: "Low Kaa: Trigger Chamaeleon Screen decoy & fast-talk Faborian Guard", actorSlot: "lowkaa", skillKey: "nerve", situationalMod: 5, requiredLimbs: ["head"], flagOnSuccess: "PAD9_SECURED", oxygenCost: 1, narrativeCue: "Draw the Faborian's stun-carbine off the ramp until M.A.S.S. drops in." }
          ],
          exitTriggers: [{ conditionFlag: "PAD9_SECURED", nextNodeId: "act3_dawn_pad9", isVictory: true }]
        }
      }
    }
  },

  "tape-07": {
    id: "tape-07",
    tapeSlug: "tape-07",
    title: "Digital Tape 07: Siege at Berland Sea (Solo / Co-op)",
    subtitle: "Interactive 1988 CRT Coastal Outpost Siege • Director: WATCH-COM",
    summary:
      "Defend the emptied coastal outpost on Talemeed against 4.5-meter Throw predators using CO3 combots, Sphere Guns, and a Dolphin submersible—and rescue 14 civilians aboard the disabled ferry Berland Queen.",
    image: "/images/universum/welcome-to-talemeed-outpost.webp",
    visibility: "draft",
    isCanon: false,
    ownerEmail: "kevin@theengine.com",
    tapeCartridge: {
      tapeId: "tape_07_talemeed",
      slug: "tape-07",
      code: "TAPE 07",
      title: "SIEGE AT BERLAND SEA",
      subtitle: "Poly Solar Foundation // Archive Tape 07 (Draft)",
      initialNodeId: "act1_hour672_pad2",
      sideACliffhangerNode: "act2_seawall_fog",
      maxOxygenTicks: 24,
      maxTurns: 60,
      openingNarration:
        "Hour 672 at the emptied 334-person coastal outpost on Talemeed. As the outgoing guard's shuttle disappears into the Berland Sea fog, a Zeflin Sector Intercept clatters out of WATCH-COM: carnivorous 4.5-meter Throw packs have overrun the moon outpost, the ferry Berland Queen is drifting offshore, and your relief shuttle is delayed 30 minutes. Down on Pad #2, Krane hears rhythmic 1-tonne footsteps in the mist.",
      cachedSystemLore:
        'You are WATCH-COM, the 1988 frontier garrison defense AI and hard-sci-fi siege director for Genesis RPG (Poly Solar Foundation, Tape 07: Siege at Berland Sea on Talemeed). Treat immutableRollResult from theEngine as settled physical fact. Keep narration between 60 and 95 words (2 punchy 1980s coastal fog-siege survival paragraphs). Return strict JSON: { "narration": string, "ambientCue": "DRONE"|"ALARM"|"STATIC"|"VICTORY", "suggestedActions": [3 valid EngineIntent objects for the current scene] }.',
      crewTemplates: {
        human: {
          slotId: "human",
          species: "Human",
          role: "Relief Garrison Guard",
          callsign: "GUARD HUMAN",
          portraitUrl: "/images/Human_grey.webp",
          alienEdgeName: "Garrison Override & Endurance Runner",
          alienEdgeSummary: "Carries the 9-digit Sphere Gun & CO3 Combot override slate; sprints the seawall without exhaustion.",
          agenda: "Keep Epsilon droids & CO3 combots online long enough to transmit Zeflin telemetry off-world and catch the relief shuttle.",
          skills: { tech: 80, orbital: 58, sensors: 75, stealth: 52, aim: 68, brawl: 58, zerog: 52, piloting: 60, medicine: 55, nerve: 72 },
          inventory: ["Laser Pistol (30 shots)", "9-Digit Perimeter Override Slate", "Long-Range Commpac", "Ablative Vest & First-Aid Kit"]
        },
        vjespere: {
          slotId: "vjespere",
          species: "Vjesperé",
          role: "Berland Sea Hydro-Scout",
          callsign: "HYDRO VJESPERÉ",
          portraitUrl: "/images/vjespere_grey.webp",
          alienEdgeName: "Berland Sea Gill-Diver & Dolphin Pilot",
          alienEdgeSummary: "Breathe underwater and pilot the 8-person Dolphin submersible through reefs and sea-caves.",
          agenda: "Verify whether Throw drop-pods contaminated the Berland Sea and rescue the Berland Queen civilians.",
          skills: { tech: 58, orbital: 52, sensors: 75, stealth: 76, aim: 62, brawl: 54, zerog: 72, piloting: 90, medicine: 72, nerve: 66 },
          inventory: ["Dolphin Submersible Key", "SCUB/Moisture Gear", "Conk Gun (4-shot)", "IR Visor & Waterpac"]
        },
        aracnian: {
          slotId: "aracnian",
          species: "Aracnian",
          role: "Frontier Tracker & Rigging Acrobat",
          callsign: "TRACKER ARACNIAN",
          portraitUrl: "/images/Aracnian_grey.webp",
          alienEdgeName: "Scent Lock & Gantry Leap",
          alienEdgeSummary: "Bound up comms towers/seawall cranes out of Throw reach; track alien musk via olfactory antennae (Gravity Pants stabilized).",
          agenda: "Your clanmate was one of 9 Aracnians on Zeflin's moon—capture Throw tissue or alien ship-hull scans.",
          skills: { tech: 52, orbital: 48, sensors: 85, stealth: 72, aim: 66, brawl: 82, zerog: 68, piloting: 48, medicine: 45, nerve: 70 },
          inventory: ["Fusion Rifle (5cm Beam)", "Gravity Pants (-1G)", "30m Climbing Rope & Pitons", "Visor"]
        },
        krane: {
          slotId: "krane",
          species: "Krane",
          role: "Heavy Perimeter Anchor & Droid Mechanic",
          callsign: "ANCHOR KRANE",
          portraitUrl: "/images/Krane_grey.webp",
          alienEdgeName: "70m Acoustic Early-Warning & Heavy Ordnance",
          alienEdgeSummary: "Hear Throw talons 70m away through fog; fire Grenade Launcher one-handed.",
          agenda: "Salvage an intact CO3 Combot core or Throw bony carapace plate for your Cosh.",
          skills: { tech: 72, orbital: 45, sensors: 68, stealth: 38, aim: 80, brawl: 78, zerog: 50, piloting: 45, medicine: 42, nerve: 66 },
          inventory: ["Reinforced Krane Combat Suit", "Grenade Launcher (Frag & Smoke)", "Power Pry Bar", "Laser Torch"]
        }
      },
      nodes: {
        act1_hour672_pad2: {
          nodeId: "act1_hour672_pad2",
          act: 1,
          locationLabel: "TALEMEED // COMMS BUNKER & LANDING PAD #2",
          objectiveBrief: "Hour-672 relief handover interrupted by Zeflin Sector Intercept. Investigate cooling Arqo-sized landing depressions on Pad #2 and arm the seawall defense grid.",
          hazards: ["COASTAL_FOG", "RELIEF_DELAYED_30MIN"],
          enemies: [],
          defaultActions: [
            { id: "t7_a1_acoustic", label: "Krane: Triangulate 1-tonne talon thuds through fog at 70m", actorSlot: "krane", skillKey: "sensors", situationalMod: 5, requiredLimbs: ["head"], flagOnSuccess: "PERIMETER_ALERTED", oxygenCost: 1, narrativeCue: "Pinpoint the Throw approach vector before they reach the townsite." },
            { id: "t7_a1_scent", label: "Brown Aracnian: Scan cooling Arqo-sized depressions on Pad #2", actorSlot: "aracnian", skillKey: "sensors", situationalMod: 5, requiredLimbs: ["head"], flagOnSuccess: "PERIMETER_ALERTED", oxygenCost: 1, narrativeCue: "Lock alien predator musk and capture hull-residue telemetry." },
            { id: "t7_a1_droids", label: "Human: Key 9-digit override to wake CO3 Combots & Sphere Guns", actorSlot: "human", skillKey: "tech", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "PERIMETER_ALERTED", oxygenCost: 1, narrativeCue: "Bring the coastal seawall defense grid to combat readiness." }
          ],
          exitTriggers: [{ conditionFlag: "PERIMETER_ALERTED", nextNodeId: "act2_seawall_fog" }]
        },
        act2_seawall_fog: {
          nodeId: "act2_seawall_fog",
          act: 2,
          locationLabel: "TALEMEED // SEAWALL, DROID BAY & BERLAND SEA JETTY",
          objectiveBrief: "Two 4.5m bony-carapaced Throw Scouts burst from the fog and sever the submerged Jetty power trunk! Hold the seawall and restore coastal radar.",
          hazards: ["SEVERED_SEAWALL_POWER", "THROW_PACK_BREACH"],
          enemies: [
            { id: "throw_scout_1", name: "Throw Scout Alpha (4.5m)", species: "Throw", threatPct: 64, hp: 3 },
            { id: "throw_scout_2", name: "Throw Scout Beta (4.5m)", species: "Throw", threatPct: 64, hp: 3 }
          ],
          defaultActions: [
            { id: "t7_a2_conduit", label: "Vjesperé: Dive Berland Sea Jetty to splice severed power trunk", actorSlot: "vjespere", skillKey: "piloting", situationalMod: 5, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "RADAR_RESTORED", oxygenCost: 1, narrativeCue: "Restore Sphere Guns and coastal radar beneath crashing surf." },
            { id: "t7_a2_gantry", label: "Brown Aracnian: Leap comms gantry & fire Fusion Rifle at Throw Scout", actorSlot: "aracnian", skillKey: "aim", situationalMod: 5, requiredLimbs: ["rArm", "rLeg"], flagOnSuccess: "RADAR_RESTORED", oxygenCost: 1, narrativeCue: "Punch a 5cm fusion beam straight through the bony carapace." },
            { id: "t7_a2_grenade", label: "Krane: Fire one-handed frag grenades to hold seawall breach", actorSlot: "krane", skillKey: "aim", situationalMod: 0, requiredLimbs: ["rArm"], flagOnSuccess: "RADAR_RESTORED", oxygenCost: 1, narrativeCue: "Keep both 4.5m Throw Scouts pinned back from the Droid Bay." }
          ],
          exitTriggers: [{ conditionFlag: "RADAR_RESTORED", nextNodeId: "act3_berland_breakout" }]
        },
        act3_berland_breakout: {
          nodeId: "act3_berland_breakout",
          act: 3,
          locationLabel: "TALEMEED // BERLAND SEA JETTY & TOWNSITE",
          objectiveBrief: "15 minutes to relief shuttle! Radar shows 14 civilians trapped on the disabled ferry Berland Queen 4 km offshore as a Throw Dropship descends—and a scarred Throw Alpha blocks the Jetty.",
          hazards: ["RELIEF_SHUTTLE_15MIN", "THROW_DROPSHIP_DESCENDING"],
          enemies: [{ id: "throw_alpha", name: "Scarred Throw Alpha (4.5m)", species: "Throw", threatPct: 72, hp: 4 }],
          defaultActions: [
            { id: "t7_a3_dolphin", label: "Vjesperé: Pilot Dolphin sub under Throw sensors to Berland Queen", actorSlot: "vjespere", skillKey: "piloting", situationalMod: 5, requiredLimbs: ["rArm", "lArm"], flagOnSuccess: "BERLAND_SAVED", oxygenCost: 1, narrativeCue: "Extract the 14 trapped civilians 4 km offshore before the Dropship lands." },
            { id: "t7_a3_hedpac", label: "Brown Aracnian: Lure Throw Alpha into townsite 20m HED Pac trap", actorSlot: "aracnian", skillKey: "stealth", situationalMod: 0, requiredLimbs: ["rLeg", "lLeg"], flagOnSuccess: "BERLAND_SAVED", oxygenCost: 1, narrativeCue: "Detonate the choke-point charge and snag a carapace scan." },
            { id: "t7_a3_combots", label: "Human: Direct final 2 CO3 Combots & Sphere Guns for shuttle landing", actorSlot: "human", skillKey: "tech", situationalMod: 5, requiredLimbs: ["rArm"], flagOnSuccess: "BERLAND_SAVED", oxygenCost: 1, narrativeCue: "Clear the pad for the incoming relief shuttle with 15 minutes left." }
          ],
          exitTriggers: [{ conditionFlag: "BERLAND_SAVED", nextNodeId: "act3_berland_breakout", isVictory: true }]
        }
      }
    }
  }
};

function findDraftTapeRecord(tapeIdOrSlug) {
  const lower = String(tapeIdOrSlug || "").trim().toLowerCase();
  if (!lower) return null;
  if (DRAFT_TAPE_CARTRIDGES[lower]) return DRAFT_TAPE_CARTRIDGES[lower];
  const dashed = lower.replace(/_/g, "-");
  if (DRAFT_TAPE_CARTRIDGES[dashed]) return DRAFT_TAPE_CARTRIDGES[dashed];
  return (
    Object.values(DRAFT_TAPE_CARTRIDGES).find(
      (entry) => entry.tapeCartridge?.tapeId?.toLowerCase() === lower
    ) || null
  );
}

module.exports = {
  DRAFT_TAPE_CARTRIDGES,
  findDraftTapeRecord
};
