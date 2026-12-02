import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockGenerateContent = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: mockGenerateContent
    }
  }))
}));

import {
  CHARACTER_LIFE_NARRATION_MODELS,
  generateCharacterLifeNarration,
  setStoredGeminiApiKey
} from './geminiService';

const sampleParams = {
  eventTitle: 'Wounds & Healing',
  adventureTitle: 'Carakuss Dawn',
  sceneTitle: 'Camp Clearing',
  sceneAmbient: '8°C mist under three red moons',
  results: [
    {
      character: {
        name: 'Nixole',
        speciesLabel: 'Human',
        age: 28,
        ageBracket: 'Prime',
        occupation: 'Scout',
        armorName: 'Combat Vest',
        controlMode: 'pc',
        stats: { PS: 60, AG: 70, CO: 65, PR: 55, MOVE: 65 }
      },
      roll: 42,
      targetPct: 65,
      outcomeLabel: 'Success',
      metrics: [{ label: 'Recovery', value: '+2 DP' }]
    }
  ]
};

describe('geminiService generateCharacterLifeNarration', () => {
  beforeEach(() => {
    localStorage.clear();
    setStoredGeminiApiKey('AIzaSyTestKey12345');
    mockGenerateContent.mockReset();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('uses gemini-3.5-flash-lite first and returns trimmed narration', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: '  Nixole binds the wound under the red moons.  '
    });

    const out = await generateCharacterLifeNarration(sampleParams);
    expect(out).toBe('Nixole binds the wound under the red moons.');
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    expect(mockGenerateContent).toHaveBeenCalledWith(
      expect.objectContaining({ model: CHARACTER_LIFE_NARRATION_MODELS[0] })
    );
    expect(CHARACTER_LIFE_NARRATION_MODELS[0]).toBe('gemini-3.5-flash-lite');
  });

  it('falls back to the next candidate model when 404 NOT_FOUND occurs', async () => {
    mockGenerateContent
      .mockRejectedValueOnce(new Error('{"error":{"code":404,"message":"Model not found","status":"NOT_FOUND"}}'))
      .mockResolvedValueOnce({ text: 'Fallback narration succeeded.' });

    const out = await generateCharacterLifeNarration(sampleParams);
    expect(out).toBe('Fallback narration succeeded.');
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(mockGenerateContent.mock.calls[0][0].model).toBe(CHARACTER_LIFE_NARRATION_MODELS[0]);
    expect(mockGenerateContent.mock.calls[1][0].model).toBe(CHARACTER_LIFE_NARRATION_MODELS[1]);
  });

  it('fails fast on invalid API key (403) without retrying fallback models', async () => {
    mockGenerateContent.mockRejectedValueOnce(new Error('403 API_KEY_INVALID'));

    await expect(generateCharacterLifeNarration(sampleParams)).rejects.toThrow(/INVALID_KEY/);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it('fails fast on depleted credits / quota (402 / RESOURCE_EXHAUSTED) without retrying fallback models', async () => {
    mockGenerateContent.mockRejectedValueOnce(new Error('402 prepayment credits are depleted'));

    await expect(generateCharacterLifeNarration(sampleParams)).rejects.toThrow(/BILLING_DEPLETED/);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it('unwraps raw JSON error payloads when all candidate models fail', async () => {
    const jsonErr = new Error(
      '{"error":{"code":404,"message":"Readable upstream message","status":"NOT_FOUND"}}'
    );
    mockGenerateContent.mockRejectedValue(jsonErr);

    await expect(generateCharacterLifeNarration(sampleParams)).rejects.toThrow(
      'Readable upstream message'
    );
    expect(mockGenerateContent).toHaveBeenCalledTimes(CHARACTER_LIFE_NARRATION_MODELS.length);
  });
});
