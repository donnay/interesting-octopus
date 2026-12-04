import React from 'react';
import {
  AlertCircle,
  CheckCircle,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Key,
  RefreshCw,
  Upload,
  Wand2
} from 'lucide-react';
import { ATTRIBUTE_BASES } from '../../data/chargenRules';
import { OCCUPATION_VISUAL_PROFILES, RACE_VISUAL_PROFILES } from '../../data/raceVisuals';
import { getStoredGeminiApiKey } from '../../services/geminiService';

export default function CharacterPortraitPanel({
  name,
  narrative,
  setNarrative,
  selectedRaceKey,
  selectedOccupation,
  vitals,
  excludedOccPicUrls,
  toggleOccPicExclusion,
  handleGenerateAiPortrait,
  generatingImage,
  isUploadingCustomImage,
  fileInputRef,
  handleCustomImageFileSelect,
  imageUrl,
  setShowKeyModal,
  geminiApiKey,
  customImageUploadStatus,
  geminiError,
  generationSource
}) {
  const normRace = selectedRaceKey.toLowerCase().replace(/_.*$/, '');
  const raceProf = RACE_VISUAL_PROFILES[normRace];
  const occProf = OCCUPATION_VISUAL_PROFILES[selectedOccupation];
  const allRacePics = raceProf?.gallery || (raceProf ? [{ url: raceProf.image, label: raceProf.name }] : []);
  const allOccPics = occProf?.gallery || [];

  return (
    <div className="bg-[#111726] border border-cyan-500/30 rounded-2xl p-6 space-y-6 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider mb-1">
            <Wand2 className="w-4 h-4" />
            <span>AI Portrait Synthesis (Nano Banana) &amp; Narrative Archive</span>
          </div>
          <h3 className="text-xl font-bold font-['Orbitron'] text-white">
            CHARACTER NARRATIVE &amp; AI PORTRAIT
          </h3>
        </div>
        <div className="flex items-center space-x-2 text-xs font-mono">
          <span className="px-2.5 py-1 bg-amber-950/60 border border-amber-500/40 text-amber-300 rounded-lg flex items-center space-x-1">
            <span>🍌 Nano Banana AI</span>
          </span>
          <span className="text-slate-400 hidden sm:inline">
            Blends Canonical Race Visuals + Player Narrative
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div>
            <label className="flex items-center justify-between text-xs font-mono uppercase text-slate-300 mb-1.5">
              <span className="flex items-center space-x-1.5">
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                <span>Character Narrative / Backstory Notes</span>
              </span>
              <span className="text-[10px] text-slate-500">{narrative.length}/5000</span>
            </label>
            <textarea
              value={narrative}
              onChange={(e) => setNarrative(e.target.value)}
              placeholder="Describe your character's distinctive features, background, scars, cybernetics, armor markings, personality, or origins (e.g. 'A veteran frontier scout surviving the outer rim asteroid belts with custom HUD goggles and a weathered jacket...')."
              rows={5}
              maxLength={5000}
              className="w-full p-3 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-xl text-sm text-slate-200 placeholder-slate-600 focus:outline-none font-sans leading-relaxed resize-y"
            />
          </div>

          <div className="space-y-3">
            <div className="p-3 bg-[#0a0d14] border border-cyan-500/20 rounded-xl space-y-1.5 text-xs font-mono">
              <div className="flex items-center justify-between text-cyan-400 font-bold uppercase pb-1 border-b border-slate-800">
                <span>Synthesis Parameters (Sent to Nano Banana)</span>
                <span className="text-[10px] text-amber-400">Full-Color Spaceport World</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                <div><span className="text-slate-500">Height:</span> <span className="text-white font-bold">{vitals?.height || '1.75'}m</span></div>
                <div><span className="text-slate-500">Weight:</span> <span className="text-white font-bold">{vitals?.mass || '75'}kg</span></div>
                <div><span className="text-slate-500">Age:</span> <span className="text-white font-bold">{vitals?.age || '25'} yrs</span></div>
                <div><span className="text-slate-500">Role:</span> <span className="text-cyan-300 font-bold break-words leading-tight block">{vitals?.occupationName || 'Spacer'}</span></div>
              </div>
              <p className="text-[10px] text-slate-400 pt-1">
                Scene: Standing full-body character in a full-colour alien spaceport world with bustling background races, modular buildings, and starship landing pads.
              </p>
            </div>

            <div className="p-3.5 bg-[#0a0d14] border border-slate-800/90 rounded-xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs font-mono gap-1">
                <span className="text-cyan-400 font-bold uppercase">
                  Official Reference Images: {raceProf?.name} &amp; {occProf?.name || 'Occupation'}
                </span>
                <span className="text-slate-500 text-[10px]">
                  {allRacePics.length} Racial (Primary) • {allOccPics.length - excludedOccPicUrls.length}/{allOccPics.length} Clothing Gear Active
                </span>
              </div>

              <div className="space-y-2">
                <div>
                  <div className="text-[10px] font-mono text-cyan-300 font-bold mb-1 flex items-center justify-between">
                    <span>Primary Racial Morphology (Heavy Weight for Face &amp; Body):</span>
                    <span className="text-slate-500 text-[9px]">{raceProf?.name} Reference</span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {allRacePics.map((p, idx) => (
                      <div key={`race-${idx}`} className="group relative rounded-lg overflow-hidden border-2 border-cyan-500/60 bg-slate-950 aspect-square shadow-sm shadow-cyan-950">
                        <img src={p.url} alt={p.label} className="w-full h-full object-cover group-hover:scale-110 transition" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        <div className="absolute inset-x-0 bottom-0 bg-black/85 p-1 text-[8px] font-mono text-cyan-300 leading-tight break-words whitespace-normal" title={p.label}>
                          {p.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {allOccPics.length > 0 && (
                  <div className="pt-2 border-t border-slate-800/80">
                    <div className="text-[10px] font-mono text-amber-300 font-bold mb-1 flex items-center justify-between">
                      <span>Clothing &amp; Gear Only (Click photo to exclude/include):</span>
                      <span className="text-slate-500 text-[9px]">Toggle to Remove from AI</span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {allOccPics.map((p, idx) => {
                        const isExcluded = excludedOccPicUrls.includes(p.url);
                        return (
                          <div
                            key={`occ-${idx}`}
                            onClick={() => toggleOccPicExclusion(p.url)}
                            className={`group relative rounded-lg overflow-hidden border cursor-pointer aspect-square transition ${
                              isExcluded
                                ? 'border-red-900/60 bg-red-950/20 opacity-40 grayscale'
                                : 'border-amber-500/50 bg-slate-950 hover:border-amber-400'
                            }`}
                            title={isExcluded ? `Excluded from prompt. Click to include: ${p.label}` : `Included for clothing only. Click to remove: ${p.label}`}
                          >
                            <img src={p.url} alt={p.label} className="w-full h-full object-cover group-hover:scale-110 transition" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                            <div className={`absolute inset-x-0 bottom-0 p-1 text-[8px] font-mono leading-tight break-words whitespace-normal ${isExcluded ? 'bg-red-950/90 text-red-300 line-through' : 'bg-black/85 text-amber-300'}`} title={p.label}>
                              {p.label}
                            </div>
                            {isExcluded && (
                              <div className="absolute top-1 right-1 bg-red-900/90 text-white text-[9px] font-mono font-bold px-1 rounded">
                                OFF
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-400 leading-normal pt-1">
                <span className="text-cyan-300 font-bold">Anatomy:</span> {raceProf?.visualDescription} {occProf?.visualDescription ? <><br /><span className="text-amber-300 font-bold">Attire &amp; Gear:</span> {occProf.visualDescription}</> : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleGenerateAiPortrait}
              disabled={generatingImage || isUploadingCustomImage}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-black font-mono text-xs uppercase rounded-xl transition flex items-center space-x-2 shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
            >
              <Wand2 className="w-4 h-4" />
              <span>{generatingImage ? 'Synthesizing (Nano Banana)...' : 'Generate Portrait with Nano Banana 🍌'}</span>
            </button>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleCustomImageFileSelect}
              accept="image/png, image/jpeg, image/webp"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingCustomImage || generatingImage}
              className="px-4 py-2.5 bg-[#0a0d14] hover:bg-cyan-950/60 border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 font-mono text-xs font-bold uppercase rounded-xl transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50 shadow-md"
              title="Upload your own custom character portrait image (PNG, JPEG, WebP)"
            >
              <Upload className="w-4 h-4 text-cyan-400" />
              <span>{isUploadingCustomImage ? 'Optimizing...' : 'Upload Custom Image'}</span>
            </button>

            {imageUrl && (
              <button
                type="button"
                onClick={handleGenerateAiPortrait}
                disabled={generatingImage || isUploadingCustomImage}
                className="px-4 py-2.5 bg-[#0a0d14] hover:bg-slate-800 border border-slate-700 text-slate-300 font-mono text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Regenerate Variant</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowKeyModal(true)}
              className={`px-3.5 py-2.5 bg-[#0a0d14] hover:bg-slate-800 border font-mono text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer ml-auto ${
                (geminiApiKey || getStoredGeminiApiKey())
                  ? 'border-emerald-500/40 text-emerald-300 hover:border-emerald-400'
                  : 'border-amber-500/60 text-amber-300 hover:border-amber-400 animate-pulse'
              }`}
              title="Configure Google Gemini API Key"
            >
              <Key className="w-3.5 h-3.5 text-amber-400" />
              <span>{(geminiApiKey || getStoredGeminiApiKey()) ? 'Google API Key (Configured)' : 'Google API Key (Required)'}</span>
            </button>
          </div>

          {customImageUploadStatus && (
            <div className="p-2.5 bg-cyan-950/40 border border-cyan-500/40 rounded-xl text-left text-xs font-mono text-cyan-300 animate-fadeIn flex items-center space-x-2">
              <CheckCircle className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>{customImageUploadStatus}</span>
            </div>
          )}

          {!(geminiApiKey || getStoredGeminiApiKey()) && (
            <div className="p-3 bg-slate-900/80 border border-amber-500/30 rounded-xl text-left flex items-start space-x-2.5 text-xs font-mono text-slate-300">
              <Key className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-amber-300 font-bold">Google API Key Required</p>
                <p className="text-[11px] text-slate-400">
                  Portrait generation requires your personal Google AI Studio API Key. Click &quot;Google API Key (Required)&quot; above to configure your key.
                </p>
              </div>
            </div>
          )}

          {geminiError && (
            <div className="p-3 bg-amber-950/40 border border-amber-500/40 rounded-xl text-left space-y-1.5">
              <div className="flex items-start space-x-2 text-amber-300 text-xs font-mono">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-400" />
                <div>
                  <span className="font-bold">Google Gemini Notice: </span>
                  <span>{geminiError}</span>
                </div>
              </div>
              {geminiError.includes('BILLING_DEPLETED') && (
                <div className="pl-6 text-[11px] font-mono text-slate-400 flex items-center space-x-2">
                  <span>Manage billing or recharge credits:</span>
                  <a
                    href="https://ai.studio/projects"
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-400 hover:underline flex items-center space-x-1 inline-flex"
                  >
                    <span>Google AI Studio Projects</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#0a0d14] border border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center relative overflow-hidden min-h-[420px]">
          {imageUrl ? (
            <div className="w-full space-y-3">
              <div className="relative rounded-xl overflow-hidden border-2 border-cyan-500/50 shadow-xl shadow-cyan-950/40 aspect-[9/16] max-w-[280px] mx-auto bg-slate-950">
                <img
                  src={imageUrl}
                  alt={`${name} Portrait`}
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black/95 via-black/70 to-transparent text-left">
                  <span className="text-xs font-mono text-cyan-300 font-bold block truncate">
                    {name}
                  </span>
                  <span className="text-[10px] font-mono text-slate-300 block truncate">
                    {ATTRIBUTE_BASES[selectedRaceKey]?.name || selectedRaceKey} • {vitals?.occupationName || 'Spacer'}
                  </span>
                  <span className="text-[9px] font-mono text-amber-400 block mt-0.5">
                    Alien World &amp; Spaceport Scene • Nano Banana AI
                  </span>
                  {generationSource && (
                    <span className="text-[8px] font-mono text-slate-400 block mt-0.5 truncate" title={generationSource}>
                      Source: {generationSource}
                    </span>
                  )}
                </div>
              </div>

              {raceProf && (
                <div className="flex items-center justify-center space-x-2 text-[11px] font-mono text-slate-400">
                  <span>Racial Archetype:</span>
                  <img
                    src={raceProf.image}
                    alt="Racial Reference"
                    className="w-5 h-5 rounded-full object-cover border border-cyan-400/50"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                  <span className="text-white font-semibold">
                    {raceProf.name}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 px-4 space-y-3">
              <div className="relative mx-auto w-24 h-24 rounded-2xl border border-dashed border-slate-700 flex items-center justify-center bg-slate-900/50">
                {raceProf?.image ? (
                  <img
                    src={raceProf.image}
                    alt="Race Archetype"
                    className="w-full h-full object-cover rounded-2xl opacity-40"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <ImageIcon className="w-8 h-8 text-slate-600" />
                )}
                <Wand2 className="w-6 h-6 text-cyan-400 absolute inset-0 m-auto" />
              </div>
              <div>
                <h5 className="font-mono text-xs font-bold text-slate-300 uppercase">
                  No AI Portrait Generated Yet
                </h5>
                <p className="text-[11px] text-slate-500 max-w-xs mt-1">
                  Type a brief narrative and click &quot;Generate AI Character Portrait&quot; to synthesize an image based on official Genesis species traits and your character notes.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
