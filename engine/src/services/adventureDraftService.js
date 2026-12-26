/**
 * BYOK-only Gemini AI Adventure & Digital Tape Draft Generator (GitLab #196).
 * Uses the author's own Gemini API key stored in localStorage — $0 server AI cost.
 */
import { getStoredGeminiApiKey } from './geminiService';
import {
  buildBlankStandardAdventure,
  buildBlankMiniZineAdventure,
  buildStarterDigitalTape,
  slugifyAdventureId,
  validateAdventureRecord,
  TAPE_SKILL_KEYS
} from '../data/adventureSchema';

const DRAFT_MODEL = 'gemini-3.5-flash-lite';

export async function generateAdventureDraftWithByok({
  format = 'standard',
  premise = '',
  setting = 'Milmoth Sector / Poly Solar Foundation Fringe',
  tone = '1988 Hard Sci-Fi Survival (Alien / Outland)',
  count = 3,
  currentUser = null,
  fetchFn = fetch
}) {
  const apiKey = getStoredGeminiApiKey();
  if (!apiKey || apiKey.trim().length < 10) {
    throw new Error('No BYOK Gemini API key configured. Add your key in AI Key Settings (/machina/ai-key) to generate drafts at $0 server cost.');
  }

  const trimmedPremise = String(premise || '').trim();
  if (trimmedPremise.length < 8) {
    throw new Error('Enter a short premise or hook (at least 8 characters) before generating a draft.');
  }

  const itemCount = Math.max(1, Math.min(6, Number(count) || 3));
  const baseTemplate =
    format === 'digital_tape'
      ? buildStarterDigitalTape(currentUser, { cloneTape01: false })
      : format === 'mini_zine'
      ? buildBlankMiniZineAdventure(currentUser)
      : buildBlankStandardAdventure(currentUser);

  const schemaHint =
    format === 'digital_tape'
      ? `Return STRICT JSON with keys:
{
  "id": "kebab-case-slug",
  "title": "Tape Title",
  "subtitle": "Short subtitle",
  "summary": "2-sentence player-facing summary",
  "difficulty": "Zero-Prep • Solo or Co-op",
  "themeThesis": "...",
  "lure": "...",
  "motivation": "...",
  "disclosureEpiphany": "...",
  "conclusion": "...",
  "tapeCartridge": {
    "code": "TAPE XX",
    "title": "UPPERCASE TITLE",
    "subtitle": "Poly Solar Foundation // Custom Archive Cartridge",
    "maxOxygenTicks": 24,
    "maxTurns": 60,
    "openingNarration": "2 punchy 1988 hard sci-fi paragraphs",
    "cachedSystemLore": "MOTHER system prompt (60-95 word CRT brevity, zero-fudge 1:100sd math)",
    "initialNodeId": "act1_opening",
    "sideACliffhangerNode": "act2_mid",
    "nodes": {
      "act1_opening": {
        "nodeId": "act1_opening",
        "act": 1,
        "locationLabel": "SHIP // ZONE",
        "objectiveBrief": "...",
        "hazards": ["ZERO_G"],
        "enemies": [],
        "defaultActions": [
          { "id": "a1", "label": "Fenbin: ...", "actorSlot": "fenbin", "skillKey": "sensors", "situationalMod": 0, "requiredLimbs": ["head"], "flagOnSuccess": "FLAG_1", "oxygenCost": 1, "narrativeCue": "..." }
        ],
        "exitTriggers": [{ "conditionFlag": "FLAG_1", "nextNodeId": "act2_mid" }]
      }
    }
  }
}
Generate ${itemCount} connected nodes across Acts 1-3 with 3 defaultActions each. Use ONLY actorSlots from ["eebek","fenbin","krane","human"] and skillKeys from ${JSON.stringify(TAPE_SKILL_KEYS)}. Ensure every exitTrigger.nextNodeId exists in nodes and the final act has an exitTrigger with "isVictory": true.`
      : `Return STRICT JSON with keys:
{
  "id": "kebab-case-slug",
  "title": "Adventure Title",
  "subtitle": "Short subtitle",
  "summary": "2-sentence GM briefing summary",
  "difficulty": "Standard",
  "themeThesis": "...",
  "lure": "...",
  "motivation": "...",
  "disclosureEpiphany": "...",
  "conclusion": "...",
  ${format === 'mini_zine' ? '"o2ClockNote": "20-tick survival/lockdown clock description",' : ''}
  "scenes": [
    {
      "id": "scene-1-slug",
      "title": "Scene 1: ...",
      "purpose": "...",
      "location": "...",
      "rangeM": 18,
      "terrainClass": 2,
      "inMediaRes": true,
      "recommendedProcedure": 2,
      "ambient": "...",
      "sight": "...",
      "sound": "...",
      "smell": "...",
      "readAloud": "2-3 evocative sentences for the GM to read aloud",
      "disclosureClue": "..."
    }
  ]
}
Generate exactly ${itemCount} sequential scenes following Genesis RPG's Caudex Regulum Formula Approach.`;

  const userPrompt = `Draft a Year 2239 Genesis RPG "${format}" adventure module.
Premise: ${trimmedPremise}
Setting / Sector: ${setting}
Tone: ${tone}
Canon notes: Use "theEngine" (camelCase) if referencing the rules engine. Keep it grounded hard sci-fi (no magic/fantasy).

${schemaHint}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${DRAFT_MODEL}:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const res = await fetchFn(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.75,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini BYOK draft failed (HTTP ${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = await res.json();
  const rawText = String(json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    throw new Error(`Gemini returned malformed JSON: ${err.message}`, { cause: err });
  }

  const slug = slugifyAdventureId(parsed.id || parsed.title || baseTemplate.id);
  const merged = {
    ...baseTemplate,
    ...parsed,
    id: slug,
    format,
    isCanon: false,
    visibility: 'draft',
    ownerUid: currentUser?.uid || baseTemplate.ownerUid || '',
    ownerEmail: currentUser?.email || baseTemplate.ownerEmail || '',
    tapeSlug: format === 'digital_tape' ? slug : null,
    moduleUrl: format === 'digital_tape' ? `/tapes/${slug}` : baseTemplate.moduleUrl
  };

  if (format === 'digital_tape') {
    const incomingCart = parsed.tapeCartridge || {};
    merged.tapeCartridge = {
      ...baseTemplate.tapeCartridge,
      ...incomingCart,
      tapeId: slug.replace(/-/g, '_'),
      slug,
      crewTemplates:
        incomingCart.crewTemplates && Object.keys(incomingCart.crewTemplates).length > 0
          ? incomingCart.crewTemplates
          : baseTemplate.tapeCartridge.crewTemplates,
      nodes:
        incomingCart.nodes && Object.keys(incomingCart.nodes).length > 0
          ? incomingCart.nodes
          : baseTemplate.tapeCartridge.nodes
    };
  } else if (Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
    merged.scenes = parsed.scenes.map((sc, idx) => ({
      ...baseTemplate.scenes[0],
      ...sc,
      id: sc.id || `scene-${idx + 1}-${Date.now()}`,
      recommendedProcedure: [1, 2, 3].includes(Number(sc.recommendedProcedure))
        ? Number(sc.recommendedProcedure)
        : 2,
      requiredChecks: Array.isArray(sc.requiredChecks) ? sc.requiredChecks : [],
      hostiles: Array.isArray(sc.hostiles) ? sc.hostiles : []
    }));
  }

  const validation = validateAdventureRecord(merged);
  return { draft: merged, validation };
}
