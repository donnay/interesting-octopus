/**
 * Service for interfacing with Google's official Gemini Nano Banana model family
 * Supports gemini-nano-banana-2.1, gemini-2.5-flash-image, and gemini-3.1-flash-image.
 * Dynamically imports @google/genai on demand so non-AI routes avoid downloading the SDK upfront.
 */

async function createGenAIClient(apiKey) {
  const { GoogleGenAI } = await import('@google/genai');
  return new GoogleGenAI({ apiKey });
}

const LOCAL_STORAGE_KEY = 'genesis_gemini_api_key';

export function getStoredGeminiApiKey() {
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (stored) return stored;
  if (typeof window !== 'undefined' && window.__GENESIS_GEMINI_API_KEY__) {
    return window.__GENESIS_GEMINI_API_KEY__;
  }
  return '';
}

export function hasStoredGeminiApiKey() {
  return Boolean(getStoredGeminiApiKey().trim());
}

export function setStoredGeminiApiKey(key) {
  if (key) {
    localStorage.setItem(LOCAL_STORAGE_KEY, key.trim());
  } else {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  }
}

/**
 * Syncs a privacy-safe boolean flag (`hasByokKey`) to `users/{uid}` in Firestore
 * so the Admin Console can see which users have provided their own Gemini key.
 * The API key itself is NEVER sent to or stored in Firestore.
 */
export async function syncByokStatusToUserProfile(user, hasKey) {
  if (!user || !user.uid || user.isAnonymous) return;
  try {
    const [{ db }, { doc, setDoc }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore')
    ]);
    if (!db) return;
    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        hasByokKey: Boolean(hasKey),
        byokUpdatedAt: new Date().toISOString()
      },
      { merge: true }
    );
  } catch {
    // Non-fatal: local key still works even if Firestore profile sync fails
  }
}

/**
 * Generates a character portrait using Google's native Gemini Nano Banana model.
 * If an API key is provided or stored, it calls Google Generative Language API directly.
 * Returns { imageUrl: string, seed: number } where imageUrl is a base64 data URL: data:image/png;base64,...
 * Also supports passing customSeed to maintain visual consistency across generations.
 */
export async function generateGeminiNanoBananaPortrait(prompt, customApiKey = null, customSeed = null) {
  const apiKey = (customApiKey || getStoredGeminiApiKey()).trim();

  if (!apiKey) {
    throw new Error('MISSING_KEY: No Google Gemini API key configured. Please provide a key in settings.');
  }

  // Generate or use existing 32-bit positive integer seed
  const seed = (typeof customSeed === 'number' && Number.isFinite(customSeed))
    ? Math.abs(Math.floor(customSeed)) % 2147483647
    : Math.floor(Math.random() * 2147483647);

  const ai = await createGenAIClient(apiKey);

  // Official Google Generative Language image model candidates (Imagen 3 / Gemini vision family)
  const candidateModels = [
    'imagen-3.0-generate-002',
    'gemini-2.5-flash-image',
    'gemini-3.1-flash-image',
    'gemini-nano-banana-2.1',
    'nano-banana-pro-preview'
  ];

  let lastError = null;

  for (const model of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          seed
        }
      });

      // Extract image payload from candidates
      const candidates = response.candidates || [];
      for (const cand of candidates) {
        const parts = cand.content?.parts || [];
        for (const part of parts) {
          if (part.inlineData && part.inlineData.data) {
            const mimeType = part.inlineData.mimeType || 'image/png';
            const imageUrl = `data:${mimeType};base64,${part.inlineData.data}`;
            return {
              imageUrl,
              seed
            };
          }
        }
      }
    } catch (err) {
      lastError = err;
      const msg = err.message || '';
      // If billing error, break immediately rather than retry
      if (msg.includes('402') || msg.includes('credits are depleted') || msg.includes('prepayment') || msg.includes('RESOURCE_EXHAUSTED')) {
        throw new Error('BILLING_DEPLETED: Your Google AI Studio prepayment credits are depleted. Please check billing or top up credits at https://ai.studio/projects to use Gemini Nano Banana.', { cause: err });
      }
      if (msg.includes('API_KEY_INVALID') || msg.includes('403')) {
        throw new Error('INVALID_KEY: The provided Google Gemini API Key is invalid or unauthorized.', { cause: err });
      }
    }
  }

  throw lastError || new Error('No image returned from Gemini Nano Banana model.');
}

export const CHARACTER_LIFE_NARRATION_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash'
];

function extractReadableGeminiErrorMessage(err) {
  const raw = String(err?.message || err || '').trim();
  if (!raw) return 'Unable to generate narration from Gemini.';
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
  } catch {
    // Not raw JSON
  }
  return raw;
}

/**
 * Optional Gemini storytelling enhancement for Character Life roll readouts.
 * Formats a concise, evocative tabletop GM read-aloud weaving in canonical character
 * attributes, race, age, active adventure scene, and dice outcome.
 */
export async function generateCharacterLifeNarration({
  eventTitle,
  adventureTitle,
  sceneTitle,
  sceneAmbient,
  results = []
}) {
  const apiKey = getStoredGeminiApiKey().trim();
  if (!apiKey) {
    throw new Error('MISSING_KEY: No Google Gemini API key configured.');
  }

  const ai = await createGenAIClient(apiKey);
  const digest = results
    .map((r) => {
      const c = r.character;
      const roleTag =
        r.controlMode === 'aiPC' || c.controlMode === 'aiPC'
          ? `[aiPC Companion — AI GM Controlled${r.aiDoctrine ? `, Doctrine: ${r.aiDoctrine}` : ''}${r.aiPersona ? `, Persona: "${r.aiPersona}"` : ''}]`
          : '[Human PC]';
      return `- ${c.name} ${roleTag} (${c.speciesLabel}, Age ${c.age} [${c.ageBracket}], ${c.occupation}; PS ${c.stats.PS}, AG ${c.stats.AG}, CO ${c.stats.CO}, PR ${c.stats.PR}, MOVE ${c.stats.MOVE}; Armor: ${c.armorName}): Roll ${r.roll} vs ${r.targetPct}% -> ${r.outcomeLabel}. Key effects: ${r.metrics.map((m) => `${m.label}: ${m.value}`).join(', ')}.`;
    })
    .join('\n');

  const prompt = [
    'You are an atmospheric Genesis RPG Game Master reading out the consequences of a Character Life event at the table.',
    `Adventure: ${adventureTitle || 'Genesis Frontier'}`,
    `Scene: ${sceneTitle || 'Active Operations'} (${sceneAmbient || 'Frontier environment'})`,
    `Character Life Event: ${eventTitle}`,
    'Operatives & Exact Rulebook Outcomes:',
    digest,
    'Write a vivid 1-paragraph (3-5 sentence) read-aloud description naming each character and grounding how their species biology, age/life stage, attributes, and gear shape how they physically experience this result in the scene. For any operative marked [aiPC Companion], voice their in-character reaction or squad banter naturally as the AI Game Master without dictating choices for [Human PC] characters. Do not alter any numeric roll or rule outcome.'
  ].join('\n\n');

  let lastError = null;

  for (const model of CHARACTER_LIFE_NARRATION_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt
      });

      const text =
        response?.text ||
        response?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ||
        '';

      if (text.trim()) {
        return text.trim();
      }
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || '');
      if (
        msg.includes('402') ||
        msg.includes('credits are depleted') ||
        msg.includes('prepayment') ||
        msg.includes('RESOURCE_EXHAUSTED')
      ) {
        throw new Error(
          'BILLING_DEPLETED: Your Google AI Studio prepayment credits are depleted or quota was exhausted. Please check billing at https://ai.studio/projects.',
          { cause: err }
        );
      }
      if (msg.includes('API_KEY_INVALID') || msg.includes('401') || msg.includes('403')) {
        throw new Error(
          'INVALID_KEY: The provided Google Gemini API Key is invalid or unauthorized.',
          { cause: err }
        );
      }
    }
  }

  if (lastError) {
    throw new Error(extractReadableGeminiErrorMessage(lastError), { cause: lastError });
  }
  throw new Error('Gemini did not return narration text.');
}
