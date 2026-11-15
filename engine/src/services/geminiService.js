import { GoogleGenAI } from '@google/genai';

/**
 * Service for interfacing with Google's official Gemini Nano Banana model family
 * Supports gemini-nano-banana-2.1, gemini-2.5-flash-image, and gemini-3.1-flash-image.
 */

const LOCAL_STORAGE_KEY = 'genesis_gemini_api_key';

export function getStoredGeminiApiKey() {
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (stored) return stored;
  if (typeof window !== 'undefined' && window.__GENESIS_GEMINI_API_KEY__) {
    return window.__GENESIS_GEMINI_API_KEY__;
  }
  return '';
}

export function setStoredGeminiApiKey(key) {
  if (key) {
    localStorage.setItem(LOCAL_STORAGE_KEY, key.trim());
  } else {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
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

  const ai = new GoogleGenAI({ apiKey });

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
        throw new Error('BILLING_DEPLETED: Your Google AI Studio prepayment credits are depleted. Please check billing or top up credits at https://ai.studio/projects to use Gemini Nano Banana.');
      }
      if (msg.includes('API_KEY_INVALID') || msg.includes('403')) {
        throw new Error('INVALID_KEY: The provided Google Gemini API Key is invalid or unauthorized.');
      }
    }
  }

  throw lastError || new Error('No image returned from Gemini Nano Banana model.');
}
