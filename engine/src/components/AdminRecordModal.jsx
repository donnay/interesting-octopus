import React, { useState, useEffect, useRef, useId } from 'react';
import { X, Save, Code2, SlidersHorizontal, AlertCircle, Sparkles } from 'lucide-react';
import { SHOPPING_CATEGORY_GROUPS } from '../data/shoppingCatalogMeta';

const SPECIES_OPTIONS = [
  { value: 'human', label: 'Human' },
  { value: 'lowkaa', label: 'Low Kaa' },
  { value: 'eebek', label: 'Eebek' },
  { value: 'aracnian_blue', label: 'Blue Aracnian' },
  { value: 'aracnian_green', label: 'Green Aracnian' },
  { value: 'aracnian_brown', label: 'Brown Aracnian' },
  { value: 'vjespere', label: 'Vjesperé' },
  { value: 'krane', label: 'Krane' },
  { value: 'faborian', label: 'Faborian' },
  { value: 'fenbin', label: 'Fenbin' },
  { value: 'mahendoshi', label: 'Mahendoshi' },
  { value: 'sooaacoli', label: 'Sooaacoli' },
  { value: 'tanaian', label: 'Tanaian' }
];

const DOCTRINE_OPTIONS = [
  'balanced',
  'medic_support',
  'cautious_recon',
  'vanguard',
  'bodyguard'
];

export function buildDefaultRecordForDomain(domain, currentUser = null) {
  const stamp = Date.now();
  switch (domain) {
    case 'characters':
      return {
        id: `char-${stamp}`,
        name: 'New Operative',
        sex: 'Female',
        raceKey: 'human',
        controlMode: 'pc',
        aiDoctrine: 'balanced',
        aiPersona: '',
        ownerUid: currentUser?.uid || '',
        ownerEmail: currentUser?.email || '',
        inVault: true,
        isPublic: false,
        status: 'Active',
        vitals: {
          occupationName: 'Explorer (Scout)',
          age: 24,
          wealth: 800
        },
        attributes: {
          ps: 50,
          ag: 50,
          co: 50,
          pr: 50,
          ws: 50,
          it: 50,
          mc: 50,
          in: 50
        },
        narrative: ''
      };
    case 'teams':
      return {
        id: `team-${stamp}`,
        name: 'New Operative Squad',
        purpose: 'Frontier reconnaissance and diplomatic escort',
        notes: '',
        formationDate: new Date().toISOString().split('T')[0],
        isPublic: false,
        ownerId: currentUser?.uid || '',
        ownerEmail: currentUser?.email || '',
        status: 'Active',
        members: [],
        memberIds: [],
        userIds: currentUser?.uid ? [currentUser.uid] : []
      };
    case 'equipment':
      return {
        id: `custom-gear-${stamp}`,
        tableId: '10.5',
        tableTitle: 'Table #10.5 - Miscellaneous',
        categoryGroup: 'gear_containers',
        subcategory: 'Custom Admin Issue',
        name: 'New Field Equipment',
        details: 'Standard PSF issue',
        massKg: 1.0,
        massDisplay: '1.0',
        availability: 'B',
        buyCostDits: 100,
        altBuyCostDits: null,
        rentCostDits: null,
        costDisplay: '100',
        isPersonalGear: true,
        combatWeaponId: null,
        combatArmorId: null
      };
    case 'adventures':
      return {
        id: `custom-adventure-${stamp}`,
        title: 'New Genesis Adventure',
        subtitle: 'Custom Caudex Regulum Mission Module',
        summary: 'Enter a concise briefing summary for Game Masters and Squad leaders.',
        moduleUrl: '/regulum/adventures/index.html',
        image: '/images/Genesislogo1.webp',
        imageAlt: 'Genesis Adventure Banner',
        difficulty: 'Standard',
        themeThesis: 'Core dramatic theme of the adventure.',
        lure: 'Initial hook drawing the squad into action.',
        motivation: 'Stakes keeping the operatives committed.',
        disclosureEpiphany: 'Key revelation unlocked mid-operation.',
        conclusion: 'Climactic resolution conditions.',
        scenarios: null,
        scenes: [
          {
            id: `scene-1-${stamp}`,
            title: 'Scene 1: Arrival & Reconnaissance',
            purpose: 'Establish perimeter and assess local conditions.',
            location: 'Frontier Outpost',
            rangeM: 18,
            terrainClass: 2,
            inMediaRes: false,
            recommendedProcedure: 2,
            ambient: 'Low wind across the landing pad',
            readAloud: 'Your shuttle settles onto the ferrocrete pad as sensors sweep the ridge.',
            coachTip: 'Start with a Perception or Recon check before advancing.',
            airTempC: 18,
            humidityPct: 45,
            windKmh: 12,
            localGravityG: 1.0,
            atmosphere: 'Standard breathable N2/O2',
            radiationIntensity: 0,
            disclosureClue: 'Encrypted transponder beacon log.',
            requiredChecks: [],
            hostiles: []
          }
        ]
      };
    case 'adventure_sessions':
      return {
        id: `adv-session-${stamp}`,
        title: 'New Cloud Adventure Session',
        adventureId: 'andromedian-rose',
        ownerId: currentUser?.uid || '',
        squadId: '',
        procedure: 2,
        currentMilestoneIndex: 0,
        elapsedHours: 0,
        status: 'active',
        isPublic: false
      };
    case 'stars':
      return {
        id: `star-custom-${stamp}`,
        name: 'New Star System',
        category: 'Custom Astrographic Entry',
        counterpart: 'Catalog Reference',
        constellation: 'Centaurus',
        quadrant: 'C27-2',
        quadrantLetter: 'C',
        spectralClass: 'G2 V',
        realSpectralClass: 'G2 V',
        distFromSolLy: 12.5,
        x: 5.0,
        y: -4.0,
        z: 10.7,
        raHours: 12.0,
        decDeg: -20.0,
        alignment: 'Independent Frontier',
        notes: 'Surveyed frontier system.',
        aliases: []
      };
    case 'dossiers':
      return {
        id: `planet-custom-${stamp}`,
        planet: 'New Colony World',
        system: 'Sol',
        counterpart: 'Sol',
        species: 'Humans / Colonists',
        gravityG: 1.0,
        distFromSolLy: 10.0,
        climate: 'Temperate Nitrogen-Oxygen',
        government: 'PSF Colonial Council',
        capital: 'Landing Port Alpha',
        summary: 'Frontier world dossier.'
      };
    case 'life_events':
      return {
        id: `life-event-${stamp}`,
        title: 'Custom Environmental Trial',
        shortLabel: 'Custom Trial',
        citation: 'Chapter 2 • Table #2.1 Resolution',
        description: 'Custom Character Life environmental or operational skill check.'
      };
    case 'weapons':
      return {
        id: `weaponCustom${stamp}`,
        name: 'Custom Laser Carbine',
        wepDif: 62,
        wepMod: 135,
        maxAmmo: 24,
        apCost: 3,
        type: 'laser',
        sightless: false,
        sensory: 'a focused cyan laser pulse',
        smell: 'ionized ozone'
      };
    case 'armors':
      return {
        id: `armorCustom${stamp}`,
        name: 'Custom Tactical Suit',
        soak: 8,
        laserReflect: false,
        covers: ['upperTorso', 'midTorso', 'lowerTorso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']
      };
    case 'doctrines':
      return {
        id: `doctrine_${stamp}`,
        label: 'Custom Tactical Doctrine',
        shortLabel: 'Custom',
        preferredStance: 'coverQuarter',
        targetPriority: 'highest_threat',
        summary: 'Custom autonomous aiPC squad behavior profile.'
      };
    case 'users':
    default:
      return {
        uid: `user-${stamp}`,
        displayName: 'Registered Agent',
        email: '',
        photoURL: '',
        isAnonymous: false,
        emailVerified: true,
        providerIds: ['password']
      };
  }
}

export default function AdminRecordModal({
  isOpen,
  domain,
  domainLabel,
  initialRecord,
  isCreate = false,
  onClose,
  onSave
}) {
  const titleId = useId();
  const dialogRef = useRef(null);

  const [editorTab, setEditorTab] = useState('form'); // 'form' | 'json'
  const [draft, setDraft] = useState(() => initialRecord || {});
  const [rawJson, setRawJson] = useState(() => JSON.stringify(initialRecord || {}, null, 2));
  const [jsonError, setJsonError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (isOpen) {
      const next = initialRecord || {};
      setDraft(next);
      setRawJson(JSON.stringify(next, null, 2));
      setJsonError('');
      setSaveError('');
      setEditorTab('form');
    }
  }, [isOpen, initialRecord]);

  // Open/close native modal <dialog> via showModal()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          try {
            dialog.showModal();
          } catch {
            dialog.setAttribute('open', '');
          }
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const updateField = (key, value) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      setRawJson(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const updateNested = (parentKey, childKey, value) => {
    setDraft((prev) => {
      const next = {
        ...prev,
        [parentKey]: {
          ...(prev[parentKey] || {}),
          [childKey]: value
        }
      };
      setRawJson(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const handleSwitchTab = (nextTab) => {
    if (nextTab === 'form' && editorTab === 'json') {
      try {
        const parsed = JSON.parse(rawJson);
        setDraft(parsed);
        setJsonError('');
      } catch (err) {
        setJsonError(`Invalid JSON syntax: ${err.message}`);
        return;
      }
    } else if (nextTab === 'json' && editorTab === 'form') {
      setRawJson(JSON.stringify(draft, null, 2));
      setJsonError('');
    }
    setEditorTab(nextTab);
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(rawJson);
      setRawJson(JSON.stringify(parsed, null, 2));
      setDraft(parsed);
      setJsonError('');
    } catch (err) {
      setJsonError(`Invalid JSON syntax: ${err.message}`);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveError('');
    let finalPayload = draft;
    if (editorTab === 'json') {
      try {
        finalPayload = JSON.parse(rawJson);
        setJsonError('');
      } catch (err) {
        setJsonError(`Invalid JSON syntax: ${err.message}`);
        return;
      }
    }
    setSaving(true);
    try {
      await onSave(finalPayload);
      onClose();
    } catch (err) {
      setSaveError(err?.message || 'Failed to save record.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 bg-[#070a12] border border-slate-700 focus:border-cyan-400 rounded-lg text-xs sm:text-sm text-white font-mono focus:outline-none';
  const labelCls = 'block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="w-[min(860px,calc(100vw-24px))] max-h-[90vh] bg-[#0b0f19] text-slate-100 border border-cyan-500/40 rounded-2xl p-0 shadow-2xl overflow-hidden"
    >
      <form onSubmit={handleSubmit} className="flex flex-col max-h-[90vh]">
        {/* Modal Header (level-1 heading per modern-web-guidance dialog spec) */}
        <div className="px-5 py-4 bg-[#111726] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" />
              <span>Foundation Data Admin • {domainLabel}</span>
            </div>
            <h1 id={titleId} className="text-lg sm:text-xl font-bold font-['Orbitron'] text-white m-0 mt-0.5">
              {isCreate ? `Create ${domainLabel} Record` : `Edit ${domainLabel} Record`}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-[#070a12] border border-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => handleSwitchTab('form')}
                className={`px-2.5 py-1 rounded-md text-xs font-mono flex items-center gap-1.5 transition ${
                  editorTab === 'form'
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Guided Form</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchTab('json')}
                className={`px-2.5 py-1 rounded-md text-xs font-mono flex items-center gap-1.5 transition ${
                  editorTab === 'json'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Code2 className="w-3 h-3" />
                <span>Advanced Raw JSON</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close record editor"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {(saveError || jsonError) && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/50 text-xs font-mono text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{jsonError || saveError}</span>
            </div>
          )}

          {editorTab === 'json' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="admin-raw-json-textarea" className={labelCls}>
                  Raw JSON Document Payload (Full Schema Access)
                </label>
                <button
                  type="button"
                  onClick={handleFormatJson}
                  className="text-[11px] font-mono px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300"
                >
                  Format / Validate JSON
                </button>
              </div>
              <textarea
                id="admin-raw-json-textarea"
                rows={18}
                value={rawJson}
                onChange={(e) => {
                  setRawJson(e.target.value);
                  if (jsonError) setJsonError('');
                }}
                className="w-full p-3 bg-[#050811] border border-slate-700 focus:border-amber-400 rounded-xl text-xs font-mono text-emerald-300 leading-relaxed focus:outline-none"
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* CHARACTERS FORM */}
              {domain === 'characters' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Character ID</label>
                      <input
                        type="text"
                        value={draft.id || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('id', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Operative Name *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.name || ''}
                        onChange={(e) => updateField('name', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Species</label>
                      <select
                        value={draft.raceKey || 'human'}
                        onChange={(e) => updateField('raceKey', e.target.value)}
                        className={inputCls}
                      >
                        {SPECIES_OPTIONS.map((sp) => (
                          <option key={sp.value} value={sp.value}>
                            {sp.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className={labelCls}>Sex</label>
                      <input
                        type="text"
                        value={draft.sex || ''}
                        onChange={(e) => updateField('sex', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Occupation</label>
                      <input
                        type="text"
                        value={draft.vitals?.occupationName ?? draft.occupationName ?? ''}
                        onChange={(e) => updateNested('vitals', 'occupationName', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Age (Years)</label>
                      <input
                        type="number"
                        value={draft.vitals?.age ?? 24}
                        onChange={(e) => updateNested('vitals', 'age', Number(e.target.value) || 20)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Wealth (Dits)</label>
                      <input
                        type="number"
                        value={draft.vitals?.wealth ?? 0}
                        onChange={(e) => updateNested('vitals', 'wealth', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <span className={labelCls}>Primary Attributes (PS / AG / CO / PR / WS / IT / MC / IN)</span>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                      {['ps', 'ag', 'co', 'pr', 'ws', 'it', 'mc', 'in'].map((stat) => (
                        <div key={stat}>
                          <label className="block text-[10px] font-mono uppercase text-cyan-400 mb-0.5">
                            {stat}
                          </label>
                          <input
                            type="number"
                            value={draft.attributes?.[stat] ?? 50}
                            onChange={(e) =>
                              updateNested('attributes', stat, Number(e.target.value) || 1)
                            }
                            className={inputCls}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Owner UID</label>
                      <input
                        type="text"
                        value={draft.ownerUid || draft.userId || ''}
                        onChange={(e) => updateField('ownerUid', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Control Mode</label>
                      <select
                        value={draft.controlMode || 'pc'}
                        onChange={(e) => updateField('controlMode', e.target.value)}
                        className={inputCls}
                      >
                        <option value="pc">Human PC</option>
                        <option value="aiPC">Autonomous aiPC</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>AI Doctrine</label>
                      <select
                        value={draft.aiDoctrine || 'balanced'}
                        onChange={(e) => updateField('aiDoctrine', e.target.value)}
                        className={inputCls}
                      >
                        {DOCTRINE_OPTIONS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-mono text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.inVault !== false}
                        onChange={(e) => updateField('inVault', e.target.checked)}
                      />
                      <span>Store in User Vault</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.isPublic ?? draft.inPublic)}
                        onChange={(e) => {
                          updateField('isPublic', e.target.checked);
                          updateField('inPublic', e.target.checked);
                        }}
                      />
                      <span>Publish to Public Universe</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-mono text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.status === 'Deleted'}
                        onChange={(e) => updateField('status', e.target.checked ? 'Deleted' : 'Active')}
                      />
                      <span>Soft-Deleted (Hidden)</span>
                    </label>
                  </div>
                </>
              )}

              {/* TEAMS FORM */}
              {domain === 'teams' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Team ID</label>
                      <input
                        type="text"
                        value={draft.id || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('id', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Squad / Team Name *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.name || ''}
                        onChange={(e) => updateField('name', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Mission Purpose</label>
                    <input
                      type="text"
                      value={draft.purpose || ''}
                      onChange={(e) => updateField('purpose', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Owner UID *</label>
                      <input
                        type="text"
                        required
                        value={draft.ownerId || ''}
                        onChange={(e) => updateField('ownerId', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Owner Email</label>
                      <input
                        type="text"
                        value={draft.ownerEmail || ''}
                        onChange={(e) => updateField('ownerEmail', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Formation Date</label>
                      <input
                        type="text"
                        value={draft.formationDate || ''}
                        onChange={(e) => updateField('formationDate', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Squad Notes</label>
                    <textarea
                      rows={3}
                      value={draft.notes || ''}
                      onChange={(e) => updateField('notes', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-6">
                    <label className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.isPublic)}
                        onChange={(e) => updateField('isPublic', e.target.checked)}
                      />
                      <span>Public Squad</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-mono text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.status === 'Deleted'}
                        onChange={(e) => updateField('status', e.target.checked ? 'Deleted' : 'Active')}
                      />
                      <span>Soft-Deleted</span>
                    </label>
                  </div>
                </>
              )}

              {/* EQUIPMENT FORM */}
              {domain === 'equipment' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Item ID</label>
                      <input
                        type="text"
                        value={draft.id || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('id', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Item Name *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.name || ''}
                        onChange={(e) => updateField('name', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Category Group</label>
                      <select
                        value={draft.categoryGroup || 'gear_containers'}
                        onChange={(e) => updateField('categoryGroup', e.target.value)}
                        className={inputCls}
                      >
                        {SHOPPING_CATEGORY_GROUPS.filter((g) => g.id !== 'all').map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Table ID (e.g. 10.5)</label>
                      <input
                        type="text"
                        value={draft.tableId || ''}
                        onChange={(e) => updateField('tableId', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Availability (A–F, X)</label>
                      <input
                        type="text"
                        value={draft.availability || 'A'}
                        onChange={(e) => updateField('availability', e.target.value.toUpperCase())}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Buy Cost (Dits)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.buyCostDits ?? ''}
                        onChange={(e) => {
                          const num = e.target.value === '' ? null : Number(e.target.value);
                          updateField('buyCostDits', num);
                          updateField('costDisplay', num != null ? String(num) : '—');
                        }}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Rent Cost (Dits)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.rentCostDits ?? ''}
                        onChange={(e) =>
                          updateField('rentCostDits', e.target.value === '' ? null : Number(e.target.value))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Mass (kg)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.massKg ?? ''}
                        onChange={(e) => {
                          const num = e.target.value === '' ? null : Number(e.target.value);
                          updateField('massKg', num);
                          updateField('massDisplay', num != null ? String(num) : '—');
                        }}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Subcategory</label>
                      <input
                        type="text"
                        value={draft.subcategory || ''}
                        onChange={(e) => updateField('subcategory', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Details / Specs</label>
                      <input
                        type="text"
                        value={draft.details || ''}
                        onChange={(e) => updateField('details', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* ADVENTURE TEMPLATES FORM */}
              {domain === 'adventures' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Module ID</label>
                      <input
                        type="text"
                        value={draft.id || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('id', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Adventure Title *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.title || ''}
                        onChange={(e) => updateField('title', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Subtitle</label>
                      <input
                        type="text"
                        value={draft.subtitle || ''}
                        onChange={(e) => updateField('subtitle', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Difficulty</label>
                      <input
                        type="text"
                        value={draft.difficulty || ''}
                        onChange={(e) => updateField('difficulty', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Summary</label>
                    <textarea
                      rows={2}
                      value={draft.summary || ''}
                      onChange={(e) => updateField('summary', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Theme / Thesis</label>
                      <textarea
                        rows={2}
                        value={draft.themeThesis || ''}
                        onChange={(e) => updateField('themeThesis', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Lure (Initial Hook)</label>
                      <textarea
                        rows={2}
                        value={draft.lure || ''}
                        onChange={(e) => updateField('lure', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <p className="text-[11px] font-mono text-cyan-300">
                    Scenes ({Array.isArray(draft.scenes) ? draft.scenes.length : 0}) &amp; Hostile NPC specs can be edited in full under the &quot;Advanced Raw JSON&quot; tab.
                  </p>
                </>
              )}

              {/* CLOUD ADVENTURE SESSIONS FORM */}
              {domain === 'adventure_sessions' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Session ID</label>
                      <input
                        type="text"
                        value={draft.id || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('id', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Session Title *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.title || ''}
                        onChange={(e) => updateField('title', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Template Slug (adventureId)</label>
                      <input
                        type="text"
                        value={draft.adventureId || ''}
                        onChange={(e) => updateField('adventureId', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Owner UID *</label>
                      <input
                        type="text"
                        required
                        value={draft.ownerId || ''}
                        onChange={(e) => updateField('ownerId', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Procedure (1–3)</label>
                      <input
                        type="number"
                        min={1}
                        max={3}
                        value={draft.procedure ?? 2}
                        onChange={(e) => updateField('procedure', Number(e.target.value) || 2)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Status</label>
                      <select
                        value={draft.status || 'active'}
                        onChange={(e) => updateField('status', e.target.value)}
                        className={inputCls}
                      >
                        <option value="active">active</option>
                        <option value="combat">combat</option>
                        <option value="concluded">concluded</option>
                        <option value="Deleted">Deleted</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Squad ID</label>
                      <input
                        type="text"
                        value={draft.squadId || ''}
                        onChange={(e) => updateField('squadId', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.isPublic)}
                          onChange={(e) => updateField('isPublic', e.target.checked)}
                        />
                        <span>Public Session</span>
                      </label>
                    </div>
                  </div>
                </>
              )}

              {/* STARS FORM */}
              {domain === 'stars' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Star System Name *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.name || ''}
                        onChange={(e) => updateField('name', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Sector Code (e.g. C27-2)</label>
                      <input
                        type="text"
                        value={draft.quadrant || ''}
                        onChange={(e) => updateField('quadrant', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Quadrant</label>
                      <select
                        value={draft.quadrantLetter || 'C'}
                        onChange={(e) => updateField('quadrantLetter', e.target.value)}
                        className={inputCls}
                      >
                        <option value="A">Quadrant A (Alpha)</option>
                        <option value="B">Quadrant B (Beta)</option>
                        <option value="C">Quadrant C (Gamma)</option>
                        <option value="D">Quadrant D (Delta)</option>
                        <option value="Nexus">Nexus (ABCD00=0)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className={labelCls}>X (ly)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.x ?? 0}
                        onChange={(e) => updateField('x', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Y (ly)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.y ?? 0}
                        onChange={(e) => updateField('y', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Z (ly)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.z ?? 0}
                        onChange={(e) => updateField('z', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Dist from Sol (ly)</label>
                      <input
                        type="number"
                        step="0.001"
                        value={draft.distFromSolLy ?? 0}
                        onChange={(e) => updateField('distFromSolLy', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Spectral Class</label>
                      <input
                        type="text"
                        value={draft.spectralClass || ''}
                        onChange={(e) => updateField('spectralClass', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Real Counterpart</label>
                      <input
                        type="text"
                        value={draft.counterpart || ''}
                        onChange={(e) => updateField('counterpart', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Political Alignment</label>
                      <input
                        type="text"
                        value={draft.alignment || ''}
                        onChange={(e) => updateField('alignment', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Astrographic Notes &amp; Colonies</label>
                    <textarea
                      rows={2}
                      value={draft.notes || ''}
                      onChange={(e) => updateField('notes', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </>
              )}

              {/* PLANETARY DOSSIERS FORM */}
              {domain === 'dossiers' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Planet / World Name *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.planet || ''}
                        onChange={(e) => updateField('planet', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Parent Star System</label>
                      <input
                        type="text"
                        value={draft.system || ''}
                        onChange={(e) => updateField('system', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Dominant Species</label>
                      <input
                        type="text"
                        value={draft.species || ''}
                        onChange={(e) => updateField('species', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className={labelCls}>Gravity (G)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.gravityG ?? 1.0}
                        onChange={(e) => updateField('gravityG', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Dist from Sol (ly)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.distFromSolLy ?? 0}
                        onChange={(e) => updateField('distFromSolLy', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Government</label>
                      <input
                        type="text"
                        value={draft.government || ''}
                        onChange={(e) => updateField('government', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Capital / Starport</label>
                      <input
                        type="text"
                        value={draft.capital || ''}
                        onChange={(e) => updateField('capital', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Climate</label>
                    <input
                      type="text"
                      value={draft.climate || ''}
                      onChange={(e) => updateField('climate', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>World Summary</label>
                    <textarea
                      rows={2}
                      value={draft.summary || ''}
                      onChange={(e) => updateField('summary', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </>
              )}

              {/* REFERENCE DOMAINS: LIFE EVENTS, WEAPONS, ARMORS, DOCTRINES, USERS */}
              {domain === 'life_events' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Event ID</label>
                      <input
                        type="text"
                        value={draft.id || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('id', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Event Title *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.title || ''}
                        onChange={(e) => updateField('title', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Short Label</label>
                      <input
                        type="text"
                        value={draft.shortLabel || ''}
                        onChange={(e) => updateField('shortLabel', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Rulebook Citation</label>
                      <input
                        type="text"
                        value={draft.citation || ''}
                        onChange={(e) => updateField('citation', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Description</label>
                    <textarea
                      rows={3}
                      value={draft.description || ''}
                      onChange={(e) => updateField('description', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </>
              )}

              {domain === 'weapons' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Weapon ID</label>
                      <input
                        type="text"
                        value={draft.id || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('id', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Weapon Name *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.name || ''}
                        onChange={(e) => updateField('name', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Damage Type</label>
                      <input
                        type="text"
                        value={draft.type || 'laser'}
                        onChange={(e) => updateField('type', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className={labelCls}>Wep Dif</label>
                      <input
                        type="number"
                        value={draft.wepDif ?? 60}
                        onChange={(e) => updateField('wepDif', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Wep Mod (Table #3.3)</label>
                      <input
                        type="number"
                        value={draft.wepMod ?? 115}
                        onChange={(e) => updateField('wepMod', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Max Ammo</label>
                      <input
                        type="number"
                        value={draft.maxAmmo ?? 20}
                        onChange={(e) => updateField('maxAmmo', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>AP Cost</label>
                      <input
                        type="number"
                        value={draft.apCost ?? 3}
                        onChange={(e) => updateField('apCost', Number(e.target.value) || 1)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Sensory Phrase</label>
                      <input
                        type="text"
                        value={draft.sensory || ''}
                        onChange={(e) => updateField('sensory', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Ozone / Smell Phrase</label>
                      <input
                        type="text"
                        value={draft.smell || ''}
                        onChange={(e) => updateField('smell', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </>
              )}

              {domain === 'armors' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Armour ID</label>
                      <input
                        type="text"
                        value={draft.id || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('id', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Armour Name *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.name || ''}
                        onChange={(e) => updateField('name', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Soak (DP Absorbed)</label>
                      <input
                        type="number"
                        value={draft.soak ?? 4}
                        onChange={(e) => updateField('soak', Number(e.target.value) || 0)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Covered Segments (comma-separated)</label>
                    <input
                      type="text"
                      value={Array.isArray(draft.covers) ? draft.covers.join(', ') : ''}
                      onChange={(e) =>
                        updateField(
                          'covers',
                          e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        )
                      }
                      className={inputCls}
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-mono text-cyan-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.laserReflect)}
                      onChange={(e) => updateField('laserReflect', e.target.checked)}
                    />
                    <span>Reflects Coherent Laser Beams (Prism Suit)</span>
                  </label>
                </>
              )}

              {domain === 'doctrines' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Doctrine ID</label>
                      <input
                        type="text"
                        value={draft.id || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('id', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Label *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={draft.label || ''}
                        onChange={(e) => updateField('label', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Short Label</label>
                      <input
                        type="text"
                        value={draft.shortLabel || ''}
                        onChange={(e) => updateField('shortLabel', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Preferred Stance</label>
                      <input
                        type="text"
                        value={draft.preferredStance || 'coverQuarter'}
                        onChange={(e) => updateField('preferredStance', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Target Priority</label>
                      <input
                        type="text"
                        value={draft.targetPriority || 'highest_threat'}
                        onChange={(e) => updateField('targetPriority', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Summary</label>
                    <textarea
                      rows={2}
                      value={draft.summary || ''}
                      onChange={(e) => updateField('summary', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </>
              )}

              {domain === 'users' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>User UID *</label>
                      <input
                        type="text"
                        required
                        value={draft.uid || ''}
                        disabled={!isCreate}
                        onChange={(e) => updateField('uid', e.target.value)}
                        className={`${inputCls} disabled:opacity-60`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Display Name</label>
                      <input
                        type="text"
                        autoFocus
                        value={draft.displayName || ''}
                        onChange={(e) => updateField('displayName', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Email Address</label>
                      <input
                        type="email"
                        value={draft.email || ''}
                        onChange={(e) => updateField('email', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Avatar Photo URL</label>
                      <input
                        type="text"
                        value={draft.photoURL || ''}
                        onChange={(e) => updateField('photoURL', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-6">
                    <label className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.emailVerified)}
                        onChange={(e) => updateField('emailVerified', e.target.checked)}
                      />
                      <span>Email Verified</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-mono text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.isAnonymous)}
                        onChange={(e) => updateField('isAnonymous', e.target.checked)}
                      />
                      <span>Anonymous Session</span>
                    </label>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#111726] border-t border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'SAVING...' : 'SAVE RECORD'}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
