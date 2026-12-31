import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Download,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  Wand2,
  Copy,
  Disc,
  FileText,
  Compass,
  ExternalLink
} from 'lucide-react';
import {
  ADVENTURE_FORMATS,
  ADVENTURE_VISIBILITY_OPTIONS,
  TAPE_SKILL_KEYS,
  buildBlankStandardAdventure,
  buildBlankMiniZineAdventure,
  buildStarterDigitalTape,
  buildDefaultScene,
  slugifyAdventureId,
  validateAdventureRecord,
  buildRepoExportPack
} from '../../data/adventureSchema';
import { getStoredGeminiApiKey } from '../../services/geminiService';
import { generateAdventureDraftWithByok } from '../../services/adventureDraftService';

function triggerTextDownload(filename, content, mimeType = 'application/json') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AdminAdventureEditor({
  mode = 'admin',
  draft,
  isCreate,
  currentUser,
  onReplaceDraft,
  onUpdateField,
  inputCls,
  labelCls
}) {
  const isGmMode = mode === 'gm';
  const allowedVisibilityOptions = useMemo(
    () => (isGmMode ? ADVENTURE_VISIBILITY_OPTIONS.filter((v) => v.id !== 'published') : ADVENTURE_VISIBILITY_OPTIONS),
    [isGmMode]
  );
  const format = draft.format || 'standard';
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPremise, setAiPremise] = useState('');
  const [aiSetting, setAiSetting] = useState('Milmoth Sector / Poly Solar Foundation Fringe');
  const [aiTone, setAiTone] = useState('1988 Hard Sci-Fi Survival (Alien / Outland)');
  const [aiCount, setAiCount] = useState(3);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [exportNotice, setExportNotice] = useState('');

  const hasByokKey = useMemo(() => {
    const k = getStoredGeminiApiKey();
    return Boolean(k && k.trim().length > 10);
  }, [showAiPanel]);

  const validation = useMemo(() => validateAdventureRecord(draft), [draft]);

  const handleFormatChange = (nextFormat) => {
    if (nextFormat === format) return;
    if (nextFormat === 'digital_tape' && !draft.tapeCartridge) {
      const starter = buildStarterDigitalTape(currentUser, { cloneTape01: false });
      const slug = slugifyAdventureId(draft.id || draft.title);
      onReplaceDraft({
        ...draft,
        format: 'digital_tape',
        tapeSlug: slug,
        moduleUrl: `/tapes/${slug}`,
        tapeCartridge: {
          ...starter.tapeCartridge,
          tapeId: slug.replace(/-/g, '_'),
          slug,
          title: (draft.title || starter.tapeCartridge.title).toUpperCase()
        }
      });
    } else {
      onReplaceDraft({
        ...draft,
        format: nextFormat,
        tapeSlug: nextFormat === 'digital_tape' ? slugifyAdventureId(draft.id) : null
      });
    }
  };

  const handleLoadTemplate = (templateKey) => {
    if (templateKey === 'standard') {
      onReplaceDraft(buildBlankStandardAdventure(currentUser));
    } else if (templateKey === 'mini_zine') {
      onReplaceDraft(buildBlankMiniZineAdventure(currentUser));
    } else if (templateKey === 'tape01_clone') {
      onReplaceDraft(buildStarterDigitalTape(currentUser, { cloneTape01: true }));
    }
  };

  const handleGenerateByokDraft = async () => {
    setAiError('');
    setAiBusy(true);
    try {
      const { draft: generated } = await generateAdventureDraftWithByok({
        format,
        premise: aiPremise,
        setting: aiSetting,
        tone: aiTone,
        count: aiCount,
        currentUser
      });
      onReplaceDraft(generated);
      setShowAiPanel(false);
    } catch (err) {
      setAiError(err?.message || 'Failed to generate BYOK draft.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleExportRepoPack = () => {
    if (!validation.valid) return;
    const pack = buildRepoExportPack(draft);
    triggerTextDownload(pack.jsonFileName, pack.jsonContent, 'application/json');
    if (pack.markdownStub) {
      triggerTextDownload(`${pack.slug}.md`, pack.markdownStub, 'text/markdown');
    }
    triggerTextDownload(`${pack.slug}-CONTRIBUTE.txt`, pack.instructions, 'text/plain');
    setExportNotice(`Exported ${pack.jsonFileName} → commit to ${pack.jsonRepoPath}`);
    setTimeout(() => setExportNotice(''), 6000);
  };

  // --- Scene Helpers (Standard & Mini-Zine) ---
  const scenes = Array.isArray(draft.scenes) ? draft.scenes : [];
  const updateScene = (index, key, value) => {
    const next = scenes.map((sc, i) => (i === index ? { ...sc, [key]: value } : sc));
    onUpdateField('scenes', next);
  };
  const addScene = () => {
    onUpdateField('scenes', [...scenes, buildDefaultScene(scenes.length + 1)]);
  };
  const removeScene = (index) => {
    if (scenes.length <= 1) return;
    onUpdateField(
      'scenes',
      scenes.filter((_, i) => i !== index)
    );
  };

  // --- Digital Tape Cartridge Helpers ---
  const cartridge = draft.tapeCartridge || null;
  const updateCartridge = (key, value) => {
    if (!cartridge) return;
    onUpdateField('tapeCartridge', { ...cartridge, [key]: value });
  };

  const nodesEntries = cartridge?.nodes ? Object.entries(cartridge.nodes) : [];
  const crewEntries = cartridge?.crewTemplates ? Object.entries(cartridge.crewTemplates) : [];

  const updateTapeNode = (nodeId, key, value) => {
    if (!cartridge) return;
    onUpdateField('tapeCartridge', {
      ...cartridge,
      nodes: {
        ...cartridge.nodes,
        [nodeId]: {
          ...cartridge.nodes[nodeId],
          [key]: value
        }
      }
    });
  };

  const updateTapeAction = (nodeId, actionIdx, key, value) => {
    if (!cartridge) return;
    const node = cartridge.nodes[nodeId];
    const nextActions = (node.defaultActions || []).map((a, idx) =>
      idx === actionIdx ? { ...a, [key]: value } : a
    );
    updateTapeNode(nodeId, 'defaultActions', nextActions);
  };

  const addTapeNode = () => {
    if (!cartridge) return;
    const nextIdx = nodesEntries.length + 1;
    const newId = `act${Math.min(3, nextIdx)}_node_${Date.now().toString().slice(-3)}`;
    const firstSlot = crewEntries[0]?.[0] || 'krane';
    onUpdateField('tapeCartridge', {
      ...cartridge,
      nodes: {
        ...cartridge.nodes,
        [newId]: {
          nodeId: newId,
          act: Math.min(3, nextIdx),
          locationLabel: `SECTOR ZONE ${nextIdx}`,
          objectiveBrief: 'Describe the crew objective in this zone.',
          hazards: ['ZERO_G'],
          enemies: [],
          defaultActions: [
            {
              id: `${newId}_a1`,
              label: 'Inspect console telemetry',
              actorSlot: firstSlot,
              skillKey: 'sensors',
              situationalMod: 0,
              requiredLimbs: ['head'],
              flagOnSuccess: `${newId.toUpperCase()}_DONE`,
              oxygenCost: 1,
              narrativeCue: 'Scan for active hazards.'
            }
          ],
          exitTriggers: []
        }
      }
    });
  };

  const removeTapeNode = (nodeId) => {
    if (!cartridge || nodesEntries.length <= 1) return;
    const nextNodes = { ...cartridge.nodes };
    delete nextNodes[nodeId];
    const remainingIds = Object.keys(nextNodes);
    onUpdateField('tapeCartridge', {
      ...cartridge,
      initialNodeId: cartridge.initialNodeId === nodeId ? remainingIds[0] : cartridge.initialNodeId,
      nodes: nextNodes
    });
  };

  return (
    <div className="space-y-5">
      {/* Top Action & Format Bar */}
      <div className="rounded-xl border border-cyan-500/30 bg-[#0d1424] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Adventure format">
            {ADVENTURE_FORMATS.map((f) => {
              const active = format === f.id;
              const Icon = f.id === 'digital_tape' ? Disc : f.id === 'mini_zine' ? FileText : Compass;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleFormatChange(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border inline-flex items-center gap-1.5 cursor-pointer transition ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isCreate && (
              <select
                aria-label="Load starter template"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    handleLoadTemplate(e.target.value);
                    e.target.value = '';
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-mono text-amber-300"
              >
                <option value="">Load Starter Template…</option>
                <option value="standard">Blank Standard GM Module</option>
                <option value="mini_zine">Blank Tabletop Zine</option>
                <option value="tape01_clone">Clone Tape 01 (Solo / Co-op)</option>
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowAiPanel((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/50 text-fuchsia-200 text-[11px] font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>BYOK AI Draft</span>
            </button>

            <button
              type="button"
              disabled={!validation.valid}
              onClick={handleExportRepoPack}
              title={
                validation.valid
                  ? 'Download validated JSON + MR contribution instructions for GitLab'
                  : 'Fix validation errors below before exporting for repo commit'
              }
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export for Repo</span>
            </button>

            <a
              href="https://gitlab.com/theengine-public/interesting-octopus/-/blob/master/docs/ADVENTURE_AUTHORING_GUIDE.md"
              target="_blank"
              rel="noreferrer"
              className="px-2 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-cyan-300 text-[11px] font-mono inline-flex items-center gap-1"
            >
              <BookOpen className="w-3 h-3" aria-hidden="true" />
              <span>Guide</span>
              <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <p className="text-[11px] text-slate-400">
          {ADVENTURE_FORMATS.find((f) => f.id === format)?.description}
        </p>

        {exportNotice && (
          <div className="text-[11px] font-mono text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 rounded-lg px-3 py-1.5">
            ✓ {exportNotice}
          </div>
        )}
      </div>

      {/* Collapsible BYOK Gemini AI Draft Panel */}
      {showAiPanel && (
        <div className="rounded-xl border border-fuchsia-500/40 bg-fuchsia-950/20 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>BYOK AI Draft with Gemini ($0 Server Cost)</span>
            </div>
            {!hasByokKey && (
              <a
                href="/machina/ai-key"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-mono text-amber-300 underline"
              >
                Configure BYOK Gemini Key &rarr;
              </a>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3">
              <label className={labelCls}>Premise / Mission Hook *</label>
              <textarea
                rows={2}
                value={aiPremise}
                onChange={(e) => setAiPremise(e.target.value)}
                placeholder="e.g. A Poly Solar Foundation mining barge above Europa goes silent after drilling into a pre-human metallic vault..."
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Setting / Sector</label>
              <input
                type="text"
                value={aiSetting}
                onChange={(e) => setAiSetting(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Tone</label>
              <input
                type="text"
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                {format === 'digital_tape' ? 'Tape Nodes (1–6)' : 'Scenes (1–6)'}
              </label>
              <input
                type="number"
                min={1}
                max={6}
                value={aiCount}
                onChange={(e) => setAiCount(Number(e.target.value) || 3)}
                className={inputCls}
              />
            </div>
          </div>
          {aiError && (
            <div className="text-xs font-mono text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded-lg px-3 py-2">
              {aiError}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAiPanel(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-mono text-slate-300"
            >
              Close
            </button>
            <button
              type="button"
              disabled={aiBusy || !hasByokKey}
              onClick={handleGenerateByokDraft}
              className="px-4 py-1.5 rounded-lg bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950 font-mono font-bold text-xs cursor-pointer disabled:opacity-40"
            >
              {aiBusy ? 'Drafting with Gemini…' : `Generate ${format.replace('_', ' ')} Draft`}
            </button>
          </div>
        </div>
      )}

      {/* Core Metadata & Visibility */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className={labelCls}>Slug ID (kebab-case) *</label>
          <input
            type="text"
            required
            value={draft.id || ''}
            disabled={!isCreate}
            onChange={(e) => {
              const slug = e.target.value;
              onUpdateField('id', slug);
              if (format === 'digital_tape') {
                onUpdateField('tapeSlug', slug);
                onUpdateField('moduleUrl', `/tapes/${slug}`);
              }
            }}
            placeholder="tape-03-europa-drift"
            className={`${inputCls} disabled:opacity-60`}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Adventure Title *</label>
          <input
            type="text"
            required
            value={draft.title || ''}
            onChange={(e) => onUpdateField('title', e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Visibility</label>
          <select
            value={draft.visibility || (isGmMode ? 'private' : 'published')}
            onChange={(e) => onUpdateField('visibility', e.target.value)}
            className={inputCls}
          >
            {allowedVisibilityOptions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelCls}>Subtitle</label>
          <input
            type="text"
            value={draft.subtitle || ''}
            onChange={(e) => onUpdateField('subtitle', e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Difficulty / Playtime</label>
          <input
            type="text"
            value={draft.difficulty || ''}
            onChange={(e) => onUpdateField('difficulty', e.target.value)}
            className={inputCls}
          />
        </div>
        <div className="flex items-end gap-4 pb-2">
          {!isGmMode && (
            <label className="inline-flex items-center gap-2 text-xs font-mono text-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.isCanon)}
                onChange={(e) => onUpdateField('isCanon', e.target.checked)}
              />
              <span>Official Canon</span>
            </label>
          )}
          <span className="text-[10px] font-mono text-slate-500 truncate">
            Owner: {draft.ownerEmail || currentUser?.email || (isGmMode ? 'You' : 'Admin')}
          </span>
        </div>
      </div>

      <div>
        <label className={labelCls}>Player / GM Summary *</label>
        <textarea
          rows={2}
          required
          value={draft.summary || ''}
          onChange={(e) => onUpdateField('summary', e.target.value)}
          className={inputCls}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Theme / Thesis</label>
          <input
            type="text"
            value={draft.themeThesis || ''}
            onChange={(e) => onUpdateField('themeThesis', e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Lure (Initial Hook)</label>
          <input
            type="text"
            value={draft.lure || ''}
            onChange={(e) => onUpdateField('lure', e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Banner Image Path</label>
          <input
            type="text"
            value={draft.image || ''}
            onChange={(e) => onUpdateField('image', e.target.value)}
            placeholder="/images/ESIcarus.webp"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Module / Zine URL</label>
          <input
            type="text"
            value={draft.moduleUrl || ''}
            onChange={(e) => onUpdateField('moduleUrl', e.target.value)}
            className={inputCls}
          />
        </div>
      </div>

      {/* Mini-Zine Specific Fields */}
      {format === 'mini_zine' && (
        <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-950/10 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Printable PDF URL</label>
            <input
              type="text"
              value={draft.pdfUrl || ''}
              onChange={(e) => onUpdateField('pdfUrl', e.target.value)}
              placeholder="/downloads/GENESIS-Tape-XX.pdf"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>QR Tabletop Aid URL</label>
            <input
              type="text"
              value={draft.qrAidUrl || '/play/'}
              onChange={(e) => onUpdateField('qrAidUrl', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>O₂ / Survival Clock Note</label>
            <input
              type="text"
              value={draft.o2ClockNote || ''}
              onChange={(e) => onUpdateField('o2ClockNote', e.target.value)}
              placeholder="20-tick O₂ clock..."
              className={inputCls}
            />
          </div>
        </div>
      )}

      {/* Visual Scene Builder (Standard & Mini-Zine) */}
      {(format === 'standard' || format === 'mini_zine') && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-300">
              Scenes ({scenes.length})
            </h3>
            <button
              type="button"
              onClick={addScene}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-[11px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>Add Scene</span>
            </button>
          </div>

          {scenes.map((sc, idx) => (
            <div
              key={sc.id || idx}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold text-amber-300">
                  SCENE {idx + 1}
                </span>
                {scenes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeScene(idx)}
                    className="text-rose-400 hover:text-rose-300 text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Scene Title *</label>
                  <input
                    type="text"
                    value={sc.title || ''}
                    onChange={(e) => updateScene(idx, 'title', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Procedure (1–3)</label>
                  <select
                    value={sc.recommendedProcedure ?? 2}
                    onChange={(e) => updateScene(idx, 'recommendedProcedure', Number(e.target.value))}
                    className={inputCls}
                  >
                    <option value={1}>1 — Basic</option>
                    <option value={2}>2 — Standard</option>
                    <option value={3}>3 — Advanced</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className={labelCls}>Location</label>
                  <input
                    type="text"
                    value={sc.location || ''}
                    onChange={(e) => updateScene(idx, 'location', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Purpose / Objective</label>
                  <input
                    type="text"
                    value={sc.purpose || ''}
                    onChange={(e) => updateScene(idx, 'purpose', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>GM Read-Aloud Box</label>
                <textarea
                  rows={2}
                  value={sc.readAloud || ''}
                  onChange={(e) => updateScene(idx, 'readAloud', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Visual Digital Tape Cartridge Builder */}
      {format === 'digital_tape' && cartridge && (
        <div className="space-y-4 rounded-xl border border-amber-500/30 bg-amber-950/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Disc className="w-4 h-4" aria-hidden="true" />
              <span>Digital Tape Cartridge ({cartridge.code || 'CUSTOM'})</span>
            </h3>
            <span className="text-[10px] font-mono text-cyan-300">
              Live URL: /tapes/{draft.tapeSlug || draft.id} • Custom tapes enforce BYOK or Solar Uplink
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className={labelCls}>Tape Code</label>
              <input
                type="text"
                value={cartridge.code || ''}
                onChange={(e) => updateCartridge('code', e.target.value)}
                placeholder="TAPE 03"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Max O₂ Ticks (6–48)</label>
              <input
                type="number"
                min={6}
                max={48}
                value={cartridge.maxOxygenTicks ?? 24}
                onChange={(e) => updateCartridge('maxOxygenTicks', Number(e.target.value) || 24)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Max Turns (15–100)</label>
              <input
                type="number"
                min={15}
                max={100}
                value={cartridge.maxTurns ?? 60}
                onChange={(e) => updateCartridge('maxTurns', Number(e.target.value) || 60)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Initial Node ID</label>
              <select
                value={cartridge.initialNodeId || ''}
                onChange={(e) => updateCartridge('initialNodeId', e.target.value)}
                className={inputCls}
              >
                {nodesEntries.map(([nid]) => (
                  <option key={nid} value={nid}>
                    {nid}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Opening CRT Narration</label>
            <textarea
              rows={2}
              value={cartridge.openingNarration || ''}
              onChange={(e) => updateCartridge('openingNarration', e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>MOTHER AI System Prompt (cachedSystemLore)</label>
            <textarea
              rows={3}
              value={cartridge.cachedSystemLore || ''}
              onChange={(e) => updateCartridge('cachedSystemLore', e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Tape Node Graph Editor */}
          <div className="space-y-2.5 pt-2 border-t border-amber-500/20">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase text-cyan-300">
                Act / Node Graph ({nodesEntries.length} Nodes)
              </span>
              <button
                type="button"
                onClick={addTapeNode}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-[11px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Add Node</span>
              </button>
            </div>

            {nodesEntries.map(([nid, node]) => (
              <div
                key={nid}
                className="rounded-lg border border-slate-800 bg-slate-950/80 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                      ACT {node.act || 1}
                    </span>
                    <span className="text-cyan-300 font-bold">{nid}</span>
                  </div>
                  {nodesEntries.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTapeNode(nid)}
                      className="text-rose-400 hover:text-rose-300 text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <div>
                    <label className={labelCls}>Act (1–3)</label>
                    <input
                      type="number"
                      min={1}
                      max={3}
                      value={node.act ?? 1}
                      onChange={(e) => updateTapeNode(nid, 'act', Number(e.target.value) || 1)}
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className={labelCls}>Location Banner</label>
                    <input
                      type="text"
                      value={node.locationLabel || ''}
                      onChange={(e) => updateTapeNode(nid, 'locationLabel', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Objective Brief</label>
                  <input
                    type="text"
                    value={node.objectiveBrief || ''}
                    onChange={(e) => updateTapeNode(nid, 'objectiveBrief', e.target.value)}
                    className={inputCls}
                  />
                </div>

                {/* Default Actions */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-slate-400">
                    Tactical Actions ({(node.defaultActions || []).length})
                  </div>
                  {(node.defaultActions || []).map((act, aIdx) => (
                    <div key={act.id || aIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                      <input
                        type="text"
                        value={act.label || ''}
                        onChange={(e) => updateTapeAction(nid, aIdx, 'label', e.target.value)}
                        placeholder="Action label"
                        className={`${inputCls} sm:col-span-6`}
                      />
                      <select
                        value={act.actorSlot || 'krane'}
                        onChange={(e) => updateTapeAction(nid, aIdx, 'actorSlot', e.target.value)}
                        className={`${inputCls} sm:col-span-3`}
                      >
                        {crewEntries.map(([slotId, c]) => (
                          <option key={slotId} value={slotId}>
                            {c.species || slotId}
                          </option>
                        ))}
                      </select>
                      <select
                        value={act.skillKey || 'sensors'}
                        onChange={(e) => updateTapeAction(nid, aIdx, 'skillKey', e.target.value)}
                        className={`${inputCls} sm:col-span-3`}
                      >
                        {TAPE_SKILL_KEYS.map((sk) => (
                          <option key={sk} value={sk}>
                            {sk}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Schema Validation Checklist */}
      <div
        className={`rounded-xl border p-3.5 space-y-2 ${
          validation.valid
            ? 'border-emerald-500/40 bg-emerald-950/20'
            : 'border-amber-500/40 bg-amber-950/20'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-1.5">
            {validation.valid ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span className="text-emerald-300">Schema Valid — Ready to Save or Export</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span className="text-amber-300">
                  {validation.errors.length} Validation Issue(s) to Resolve
                </span>
              </>
            )}
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            Advanced Raw JSON tab remains available for custom NPCs &amp; crew skills
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {validation.checklist.map((item) => (
            <span
              key={item.label}
              className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                item.ok
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              {item.ok ? '✓' : '✕'} {item.label}
            </span>
          ))}
        </div>

        {validation.errors.length > 0 && (
          <ul className="list-disc pl-5 text-[11px] font-mono text-rose-300 space-y-0.5">
            {validation.errors.slice(0, 6).map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
