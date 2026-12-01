import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ATTRIBUTE_BASES,
  BACKGROUND_SKILLS_TABLE_6,
  DAMAGE_POINTS_TABLE_5,
  HEIGHT_TABLE_12,
  MASS_TABLE_10,
  OCCUPATIONS_TABLE_14,
  RACE_CODE_MAP,
  RACIAL_AVERAGES,
  SHEET_SKILLS_MANIFEST,
  STARTING_AGE_TABLE_13,
  calculateSheetSkills,
  computeDamagePointsRecord,
  computeSecondaryStatsFromAttributes,
  getEnculturedSkills,
  getInfluenceMod
} from '../data/chargenRules';
import {
  OCCUPATION_VISUAL_PROFILES,
  RACE_VISUAL_PROFILES,
  buildCharacterPortraitPrompt
} from '../data/raceVisuals';
import {
  generateGeminiNanoBananaPortrait,
  getStoredGeminiApiKey
} from '../services/geminiService';
import { optimizeImageForStorage } from '../utils/imageOptimizer';
import { getCharacterById, saveCharacter } from '../services/characterService';
import { AIPC_DOCTRINES, inferDefaultAiDoctrine } from '../data/aipcDoctrines';
import { trackEvent } from '../utils/analytics';
import { useAuth } from '../context/AuthContext';
import GeminiKeyModal from './GeminiKeyModal';
import CharacterPortraitPanel from './chargen/CharacterPortraitPanel';
import {
  Award,
  BookOpen,
  Bot,
  Calculator,
  CheckCircle,
  Dices,
  FileEdit,
  HeartPulse,
  Layers,
  Package,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShoppingBag,
  User
} from 'lucide-react';

const SHOP_DRAFT_CHAR_KEY = 'genesis_shop_draft_character';
const MANUAL_DRAFT_STORAGE_KEY = 'genesis_manual_character_draft_v1';

const PHYSICAL_ATTR_META = [
  { key: 'ps', label: 'PS', full: 'Physical Strength' },
  { key: 'ag', label: 'AG', full: 'Agility' },
  { key: 'co', label: 'CO', full: 'Constitution' },
  { key: 'pr', label: 'PR', full: 'Perception' }
];

const MENTAL_ATTR_META = [
  { key: 'ws', label: 'WS', full: 'Wisdom / Willpower' },
  { key: 'it', label: 'IT', full: 'Intellect' },
  { key: 'mc', label: 'MC', full: 'Mental Control' },
  { key: 'in', label: 'IN', full: 'Influence' }
];

const SKILL_CATEGORIES = ['ALL', 'COM', 'LANG', 'NON-TECH', 'SCI', 'SOCIO-SCI', 'TECH', 'XENO', 'ADDITIONAL'];

function buildBlankDamagePoints(raceKey = 'human') {
  const raceCode = RACE_CODE_MAP[raceKey] || 'hu';
  const dmgObj = {};
  Object.entries(DAMAGE_POINTS_TABLE_5).forEach(([key, val]) => {
    const basePts = val[raceCode] ?? 0;
    dmgObj[key] = {
      name: val.name,
      base: basePts,
      current: '',
      max: ''
    };
  });
  return dmgObj;
}

function buildBlankSheetSkills() {
  return SHEET_SKILLS_MANIFEST.map((skill) => ({
    id: skill.id,
    name: skill.name,
    baseName: skill.name,
    category: skill.category,
    area: skill.area,
    hasSubSpecialties: skill.hasSubSpecialties,
    subSpecialty: skill.hasSubSpecialties ? '' : null,
    isEncultured: false,
    enculturedSkillName: null,
    aptitude: '',
    attributeAverage: null
  }));
}

function parseNumericInput(value, fallback = 0) {
  if (value === '' || value === null || value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export default function ManualCharacterCreator({ onSaveSuccess, onOpenAuth, onOpenShop }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editCharId = searchParams.get('edit') || null;
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editCharId));
  const [draftRestored, setDraftRestored] = useState(false);
  const draftHydratedRef = useRef(false);

  // Section 1: Identity & Vitals
  const [name, setName] = useState('');
  const [sex, setSex] = useState('Female');
  const [selectedRaceKey, setSelectedRaceKey] = useState('human');
  const [selectedOccupation, setSelectedOccupation] = useState(OCCUPATIONS_TABLE_14[0].id);
  const [customOccupationName, setCustomOccupationName] = useState('');

  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [mass, setMass] = useState('');
  const [credits, setCredits] = useState('');

  // Operative control mode (PC vs aiPC)
  const [controlMode, setControlMode] = useState('pc');
  const [aiDoctrine, setAiDoctrine] = useState('vanguard');
  const [aiPersona, setAiPersona] = useState('');

  // Section 2: Primary Attributes & Appearance (blank strings for pure manual entry)
  const [attrInputs, setAttrInputs] = useState({
    ps: '',
    ag: '',
    co: '',
    pr: '',
    ws: '',
    it: '',
    mc: '',
    in: '',
    appearance: ''
  });

  // Section 3: Secondary Stats & Damage Points
  const [secondaryInputs, setSecondaryInputs] = useState({
    aim: '',
    brawl: '',
    move: ''
  });
  const [damagePoints, setDamagePoints] = useState(() => buildBlankDamagePoints('human'));

  // Section 4: Skills
  const [sheetSkills, setSheetSkills] = useState(() => buildBlankSheetSkills());
  const [enculturedSkills, setEnculturedSkills] = useState([]);
  const [activeSkillCategory, setActiveSkillCategory] = useState('ALL');
  const [skillSearch, setSkillSearch] = useState('');
  const [onlyEnteredSkills, setOnlyEnteredSkills] = useState(false);

  // Section 5: Equipment, Weapons, Vehicles & Notes
  const [equipmentNotes, setEquipmentNotes] = useState('');
  const [weaponsNotes, setWeaponsNotes] = useState('');
  const [vehiclesNotes, setVehiclesNotes] = useState('');
  const [commentsNotes, setCommentsNotes] = useState('');

  // Section 6: Narrative & Portrait
  const [narrative, setNarrative] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [portraitPrompt, setPortraitPrompt] = useState('');
  const [portraitSeed, setPortraitSeed] = useState(null);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState(getStoredGeminiApiKey());
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [geminiError, setGeminiError] = useState('');
  const [generationSource, setGenerationSource] = useState('');
  const [excludedOccPicUrls, setExcludedOccPicUrls] = useState([]);

  const fileInputRef = useRef(null);
  const [isUploadingCustomImage, setIsUploadingCustomImage] = useState(false);
  const [customImageUploadStatus, setCustomImageUploadStatus] = useState('');

  // UI feedback
  const [calcNotice, setCalcNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');

  // Load existing character when opened in edit mode (/machina/manual?edit=<id>)
  const userUid = user?.uid || null;
  useEffect(() => {
    if (!editCharId) {
      setLoadingEdit(false);
      return;
    }
    if (!userUid) {
      setLoadingEdit(false);
      setSaveStatus('auth_required');
      return;
    }

    let cancelled = false;
    setLoadingEdit(true);
    getCharacterById(userUid, editCharId)
      .then((char) => {
        if (cancelled) return;
        if (!char) {
          setSaveStatus('Could not find that character in your Vault.');
          setLoadingEdit(false);
          return;
        }
        setName(char.name || '');
        setSex(char.sex || 'Female');
        const rKey = char.raceKey || 'human';
        setSelectedRaceKey(rKey);
        const occId = char.vitals?.occupationId || char.occupation || OCCUPATIONS_TABLE_14[0].id;
        setSelectedOccupation(
          OCCUPATIONS_TABLE_14.some((o) => o.id === occId) ? occId : OCCUPATIONS_TABLE_14[0].id
        );
        const occName = char.vitals?.occupationName || char.occupationName || '';
        const matchedOcc = OCCUPATIONS_TABLE_14.find((o) => o.id === occId);
        setCustomOccupationName(matchedOcc && occName === matchedOcc.name ? '' : occName);

        setAge(char.vitals?.age != null ? String(char.vitals.age) : '');
        setHeight(char.vitals?.height != null ? String(char.vitals.height) : '');
        setMass(char.vitals?.mass != null ? String(char.vitals.mass) : '');
        setCredits(char.vitals?.credits != null ? String(char.vitals.credits) : '');

        setControlMode(char.controlMode === 'aiPC' ? 'aiPC' : 'pc');
        setAiDoctrine(char.aiDoctrine || 'vanguard');
        setAiPersona(char.aiPersona || '');

        const a = char.attributes || {};
        setAttrInputs({
          ps: a.ps != null ? String(a.ps) : '',
          ag: a.ag != null ? String(a.ag) : '',
          co: a.co != null ? String(a.co) : '',
          pr: a.pr != null ? String(a.pr) : '',
          ws: a.ws != null ? String(a.ws) : '',
          it: a.it != null ? String(a.it) : '',
          mc: a.mc != null ? String(a.mc) : '',
          in: a.in != null ? String(a.in) : '',
          appearance: (char.appearance ?? a.appearance) != null ? String(char.appearance ?? a.appearance) : ''
        });

        const sec = char.secondaryStats || {};
        setSecondaryInputs({
          aim: sec.aim != null ? String(sec.aim) : '',
          brawl: sec.brawl != null ? String(sec.brawl) : '',
          move: sec.move != null ? String(sec.move) : ''
        });

        if (char.damagePoints && typeof char.damagePoints === 'object') {
          const baseDmg = buildBlankDamagePoints(rKey);
          Object.entries(char.damagePoints).forEach(([k, seg]) => {
            if (baseDmg[k] && seg) {
              baseDmg[k] = {
                ...baseDmg[k],
                current: seg.current != null ? String(seg.current) : '',
                max: seg.max != null ? String(seg.max) : ''
              };
            }
          });
          setDamagePoints(baseDmg);
        } else {
          setDamagePoints(buildBlankDamagePoints(rKey));
        }

        if (Array.isArray(char.sheetSkills) && char.sheetSkills.length > 0) {
          const byId = new Map(char.sheetSkills.map((s) => [s.id, s]));
          setSheetSkills(
            buildBlankSheetSkills().map((blank) => {
              const found = byId.get(blank.id);
              if (!found) return blank;
              return {
                ...blank,
                ...found,
                aptitude: found.aptitude != null ? String(found.aptitude) : ''
              };
            })
          );
        }
        if (Array.isArray(char.enculturedSkills)) setEnculturedSkills(char.enculturedSkills);

        setEquipmentNotes(char.equipmentNotes || '');
        setWeaponsNotes(char.weaponsNotes || '');
        setVehiclesNotes(char.vehiclesNotes || '');
        setCommentsNotes(char.commentsNotes || '');
        setNarrative(char.narrative || '');
        setImageUrl(char.imageUrl || '');
        setPortraitPrompt(char.portraitPrompt || '');
        setPortraitSeed(char.portraitSeed ?? null);
        setLoadingEdit(false);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load character for manual editing:', err);
          setSaveStatus(`Could not load character: ${err.message}`);
          setLoadingEdit(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [editCharId, userUid]);

  // Restore localStorage draft on mount when creating a new manual character
  useEffect(() => {
    if (editCharId || draftHydratedRef.current) return;
    draftHydratedRef.current = true;
    try {
      const raw = localStorage.getItem(MANUAL_DRAFT_STORAGE_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!draft || typeof draft !== 'object') return;
      if (draft.name) setName(draft.name);
      if (draft.sex) setSex(draft.sex);
      if (draft.selectedRaceKey) setSelectedRaceKey(draft.selectedRaceKey);
      if (draft.selectedOccupation) setSelectedOccupation(draft.selectedOccupation);
      if (draft.customOccupationName) setCustomOccupationName(draft.customOccupationName);
      if (draft.age != null) setAge(String(draft.age));
      if (draft.height != null) setHeight(String(draft.height));
      if (draft.mass != null) setMass(String(draft.mass));
      if (draft.credits != null) setCredits(String(draft.credits));
      if (draft.controlMode) setControlMode(draft.controlMode);
      if (draft.aiDoctrine) setAiDoctrine(draft.aiDoctrine);
      if (draft.aiPersona) setAiPersona(draft.aiPersona);
      if (draft.attrInputs) setAttrInputs((prev) => ({ ...prev, ...draft.attrInputs }));
      if (draft.secondaryInputs) setSecondaryInputs((prev) => ({ ...prev, ...draft.secondaryInputs }));
      if (draft.damagePoints) setDamagePoints(draft.damagePoints);
      if (Array.isArray(draft.sheetSkills) && draft.sheetSkills.length > 0) setSheetSkills(draft.sheetSkills);
      if (Array.isArray(draft.enculturedSkills)) setEnculturedSkills(draft.enculturedSkills);
      if (draft.equipmentNotes) setEquipmentNotes(draft.equipmentNotes);
      if (draft.weaponsNotes) setWeaponsNotes(draft.weaponsNotes);
      if (draft.vehiclesNotes) setVehiclesNotes(draft.vehiclesNotes);
      if (draft.commentsNotes) setCommentsNotes(draft.commentsNotes);
      if (draft.narrative) setNarrative(draft.narrative);
      setDraftRestored(true);
    } catch (err) {
      console.warn('Could not restore manual character draft:', err);
    }
  }, [editCharId]);

  // Autosave draft to localStorage while creating a new character (debounced)
  useEffect(() => {
    if (editCharId) return;
    const hasMeaningfulInput =
      Boolean(name.trim()) ||
      Object.values(attrInputs).some((v) => v !== '') ||
      Boolean(narrative.trim()) ||
      Boolean(equipmentNotes.trim()) ||
      Boolean(weaponsNotes.trim());
    if (!hasMeaningfulInput) return;

    const timer = setTimeout(() => {
      try {
        const draft = {
          name,
          sex,
          selectedRaceKey,
          selectedOccupation,
          customOccupationName,
          age,
          height,
          mass,
          credits,
          controlMode,
          aiDoctrine,
          aiPersona,
          attrInputs,
          secondaryInputs,
          damagePoints,
          sheetSkills,
          enculturedSkills,
          equipmentNotes,
          weaponsNotes,
          vehiclesNotes,
          commentsNotes,
          narrative
        };
        localStorage.setItem(MANUAL_DRAFT_STORAGE_KEY, JSON.stringify(draft));
      } catch (err) {
        console.warn('Could not autosave manual character draft:', err);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [
    editCharId,
    name,
    sex,
    selectedRaceKey,
    selectedOccupation,
    customOccupationName,
    age,
    height,
    mass,
    credits,
    controlMode,
    aiDoctrine,
    aiPersona,
    attrInputs,
    secondaryInputs,
    damagePoints,
    sheetSkills,
    enculturedSkills,
    equipmentNotes,
    weaponsNotes,
    vehiclesNotes,
    commentsNotes,
    narrative
  ]);

  const raceAvg = RACIAL_AVERAGES[selectedRaceKey] || RACIAL_AVERAGES.human;
  const raceBase = ATTRIBUTE_BASES[selectedRaceKey] || ATTRIBUTE_BASES.human;
  const occEntry = useMemo(
    () => OCCUPATIONS_TABLE_14.find((o) => o.id === selectedOccupation) || OCCUPATIONS_TABLE_14[0],
    [selectedOccupation]
  );
  const resolvedOccupationName = customOccupationName.trim() || occEntry.name;

  const appearanceNum = attrInputs.appearance !== '' ? Number(attrInputs.appearance) : null;
  const liveAppearanceInfo = useMemo(() => {
    if (appearanceNum === null || !Number.isFinite(appearanceNum)) return null;
    const clamped = Math.max(1, Math.min(100, Math.round(appearanceNum)));
    return getInfluenceMod(clamped);
  }, [appearanceNum]);

  const handleRaceChange = (nextRaceKey) => {
    setSelectedRaceKey(nextRaceKey);
    const raceCode = RACE_CODE_MAP[nextRaceKey] || 'hu';
    setDamagePoints((prev) => {
      const next = {};
      Object.entries(DAMAGE_POINTS_TABLE_5).forEach(([key, val]) => {
        const basePts = val[raceCode] ?? 0;
        const existing = prev[key];
        next[key] = {
          name: val.name,
          base: basePts,
          current: basePts === 0 ? 0 : (existing?.current ?? ''),
          max: basePts === 0 ? 0 : (existing?.max ?? '')
        };
      });
      return next;
    });
  };

  const handleAttrChange = (key, value) => {
    setAttrInputs((prev) => ({ ...prev, [key]: value }));
  };

  const handleSecondaryChange = (key, value) => {
    setSecondaryInputs((prev) => ({ ...prev, [key]: value }));
  };

  const handleDamageChange = (segKey, field, value) => {
    setDamagePoints((prev) => {
      const seg = prev[segKey];
      if (!seg) return prev;
      if (field === 'max') {
        const syncCurrent = seg.current === '' || String(seg.current) === String(seg.max);
        return {
          ...prev,
          [segKey]: {
            ...seg,
            max: value,
            current: syncCurrent ? value : seg.current
          }
        };
      }
      return {
        ...prev,
        [segKey]: {
          ...seg,
          [field]: value
        }
      };
    });
  };

  const handleSkillChange = (skillId, field, value) => {
    setSheetSkills((prev) =>
      prev.map((skill) => {
        if (skill.id !== skillId) return skill;
        if (field === 'subSpecialty') {
          const cleanSub = value;
          return {
            ...skill,
            subSpecialty: cleanSub,
            name: cleanSub.trim() ? `${skill.baseName}: ${cleanSub.trim()}` : skill.baseName
          };
        }
        return { ...skill, [field]: value };
      })
    );
  };

  // Optional on-demand calculation of derived stats from entered Primary Attributes
  const handleCalculateDerivedStats = () => {
    const ps = parseNumericInput(attrInputs.ps, raceAvg.ps || 50);
    const ag = parseNumericInput(attrInputs.ag, raceAvg.ag || 50);
    const co = parseNumericInput(attrInputs.co, raceAvg.co || 50);
    const pr = parseNumericInput(attrInputs.pr, raceAvg.pr || 50);
    const ws = parseNumericInput(attrInputs.ws, 55);
    const it = parseNumericInput(attrInputs.it, 55);
    const mc = parseNumericInput(attrInputs.mc, 55);
    const baseIn = parseNumericInput(attrInputs.in, 55);
    const appVal = parseNumericInput(attrInputs.appearance, 50);

    const infMod = getInfluenceMod(Math.max(1, Math.min(100, Math.round(appVal))));
    const effectiveIn = selectedRaceKey.includes('tanaian') ? baseIn : baseIn + infMod.mod;

    const computedAttrs = {
      ps,
      ag,
      co,
      pr,
      ws,
      it,
      mc,
      in: effectiveIn,
      baseIn,
      appearance: appVal
    };

    // Fill any blank primary attributes with the values used, keeping user-entered values intact
    setAttrInputs((prev) => ({
      ps: prev.ps === '' ? String(ps) : prev.ps,
      ag: prev.ag === '' ? String(ag) : prev.ag,
      co: prev.co === '' ? String(co) : prev.co,
      pr: prev.pr === '' ? String(pr) : prev.pr,
      ws: prev.ws === '' ? String(ws) : prev.ws,
      it: prev.it === '' ? String(it) : prev.it,
      mc: prev.mc === '' ? String(mc) : prev.mc,
      in: prev.in === '' ? String(baseIn) : prev.in,
      appearance: prev.appearance === '' ? String(appVal) : prev.appearance
    }));

    const sec = computeSecondaryStatsFromAttributes(computedAttrs, selectedRaceKey);
    setSecondaryInputs({
      aim: String(sec.aim),
      brawl: String(sec.brawl),
      move: String(sec.move)
    });

    const computedDmg = computeDamagePointsRecord(selectedRaceKey, co);
    setDamagePoints(computedDmg);

    const enc = getEnculturedSkills(selectedRaceKey, sex);
    setEnculturedSkills(enc);

    const computedSkills = calculateSheetSkills(computedAttrs, selectedRaceKey, sex);
    setSheetSkills(
      computedSkills.map((sk) => ({
        ...sk,
        aptitude: String(sk.aptitude)
      }))
    );

    // Populate blank vitals with racial baseline defaults if empty
    const genderKey = sex.toLowerCase() === 'female' ? 'female' : 'male';
    const ageRule = STARTING_AGE_TABLE_13[selectedRaceKey] || STARTING_AGE_TABLE_13.human;
    const defaultHeight = HEIGHT_TABLE_12[selectedRaceKey]?.[genderKey] ?? 1.75;
    const defaultMass = MASS_TABLE_10[selectedRaceKey]?.[genderKey] ?? 75;

    if (age === '') setAge(String(ageRule.base + Math.round((ageRule.dice * (ageRule.sides + 1)) / 2)));
    if (height === '') setHeight(String(defaultHeight));
    if (mass === '') setMass(String(defaultMass));
    if (credits === '') setCredits(String(occEntry.startingCredits ?? 1500));

    setCalcNotice(
      'Derived stats (Aim/Brawl/Move, Damage Points, Encultured & 69 Sheet Skills) calculated from your attributes. Every field remains editable.'
    );
    setTimeout(() => setCalcNotice(''), 6000);
  };

  const handleResetForm = () => {
    setName('');
    setSex('Female');
    setSelectedRaceKey('human');
    setSelectedOccupation(OCCUPATIONS_TABLE_14[0].id);
    setCustomOccupationName('');
    setAge('');
    setHeight('');
    setMass('');
    setCredits('');
    setControlMode('pc');
    setAiDoctrine('vanguard');
    setAiPersona('');
    setAttrInputs({
      ps: '',
      ag: '',
      co: '',
      pr: '',
      ws: '',
      it: '',
      mc: '',
      in: '',
      appearance: ''
    });
    setSecondaryInputs({ aim: '', brawl: '', move: '' });
    setDamagePoints(buildBlankDamagePoints('human'));
    setSheetSkills(buildBlankSheetSkills());
    setEnculturedSkills([]);
    setEquipmentNotes('');
    setWeaponsNotes('');
    setVehiclesNotes('');
    setCommentsNotes('');
    setNarrative('');
    setImageUrl('');
    setPortraitPrompt('');
    setPortraitSeed(null);
    setGenerationSource('');
    setCalcNotice('');
    setSaveStatus('');
    setDraftRestored(false);
    try {
      localStorage.removeItem(MANUAL_DRAFT_STORAGE_KEY);
    } catch {}
  };

  const toggleOccPicExclusion = (url) => {
    setExcludedOccPicUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleCustomImageFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCustomImageUploadStatus('Please select a valid image file (PNG, JPEG, WebP).');
      return;
    }

    setIsUploadingCustomImage(true);
    setCustomImageUploadStatus('Optimizing image...');
    try {
      const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const optimized = await optimizeImageForStorage(rawDataUrl, 1024, 0.84);
      setImageUrl(optimized);
      setGenerationSource('User Upload');
      setCustomImageUploadStatus('Custom image attached successfully!');
    } catch (err) {
      console.error('Custom image upload error:', err);
      setCustomImageUploadStatus(`Upload failed: ${err.message}`);
    } finally {
      setIsUploadingCustomImage(false);
      setTimeout(() => setCustomImageUploadStatus(''), 4000);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const vitalsPreview = useMemo(
    () => ({
      age: parseNumericInput(age, 25),
      height: parseNumericInput(height, 1.75),
      mass: parseNumericInput(mass, 75),
      credits: parseNumericInput(credits, 0),
      occupationId: selectedOccupation,
      occupationName: resolvedOccupationName
    }),
    [age, height, mass, credits, selectedOccupation, resolvedOccupationName]
  );

  const handleGenerateAiPortrait = async () => {
    const currentKey = geminiApiKey || getStoredGeminiApiKey();
    if (!currentKey) {
      setShowKeyModal(true);
      return;
    }

    setGeneratingImage(true);
    setGeminiError('');
    setGenerationSource('');
    const seed = Math.floor(Math.random() * 999999);
    setPortraitSeed(seed);

    const promptText = buildCharacterPortraitPrompt({
      raceKey: selectedRaceKey,
      name: name.trim() || 'Traveler',
      sex,
      occupationId: selectedOccupation,
      occupationName: resolvedOccupationName,
      vitals: vitalsPreview,
      narrative
    });
    setPortraitPrompt(promptText);

    const normRace = selectedRaceKey.toLowerCase().replace(/_.*$/, '');
    const raceProf = RACE_VISUAL_PROFILES[normRace];
    const occProf = OCCUPATION_VISUAL_PROFILES[selectedOccupation];

    const racePics = raceProf?.gallery || (raceProf?.image ? [{ url: raceProf.image, label: raceProf.name }] : []);
    const occPics = (occProf?.gallery || []).filter((p) => !excludedOccPicUrls.includes(p.url));

    try {
      const generatedDataUrl = await generateGeminiNanoBananaPortrait({
        apiKey: currentKey,
        prompt: promptText,
        raceReferenceUrls: racePics.map((p) => p.url),
        occupationReferenceUrls: occPics.map((p) => p.url)
      });
      setImageUrl(generatedDataUrl);
      setGenerationSource('Google Gemini Nano Banana (Official Native API)');
      trackEvent('portrait_generate', {
        engine_module: 'manual_creator',
        species: selectedRaceKey,
        occupation: selectedOccupation
      });
    } catch (err) {
      console.error('Failed to generate portrait:', err);
      setGeminiError(err.message || 'Error generating portrait with Google Gemini');
    } finally {
      setGeneratingImage(false);
    }
  };

  const buildCharacterPayload = () => {
    const ps = parseNumericInput(attrInputs.ps, 0);
    const ag = parseNumericInput(attrInputs.ag, 0);
    const co = parseNumericInput(attrInputs.co, 0);
    const pr = parseNumericInput(attrInputs.pr, 0);
    const ws = parseNumericInput(attrInputs.ws, 0);
    const it = parseNumericInput(attrInputs.it, 0);
    const mc = parseNumericInput(attrInputs.mc, 0);
    const inVal = parseNumericInput(attrInputs.in, 0);
    const appVal = parseNumericInput(attrInputs.appearance, 50);
    const clampedApp = Math.max(1, Math.min(100, Math.round(appVal)));
    const infMod = getInfluenceMod(clampedApp);

    const attributes = {
      ps,
      ag,
      co,
      pr,
      ws,
      it,
      mc,
      in: inVal,
      baseIn: inVal,
      appearance: clampedApp
    };

    const secondaryStats = {
      aim: parseNumericInput(secondaryInputs.aim, 0),
      brawl: parseNumericInput(secondaryInputs.brawl, 0),
      move: parseNumericInput(secondaryInputs.move, 0)
    };

    const normalizedDmg = {};
    Object.entries(damagePoints).forEach(([key, seg]) => {
      const maxVal = parseNumericInput(seg.max, 0);
      const curVal = seg.current === '' ? maxVal : parseNumericInput(seg.current, maxVal);
      normalizedDmg[key] = {
        name: seg.name,
        base: seg.base ?? 0,
        current: curVal,
        max: maxVal
      };
    });

    const attrAvg = Math.round((ps + ag + co + pr + ws + it + mc + inVal) / 8);
    const normalizedSkills = sheetSkills.map((sk) => ({
      ...sk,
      aptitude: sk.aptitude === '' ? 0 : parseNumericInput(sk.aptitude, 0),
      attributeAverage: sk.attributeAverage ?? attrAvg
    }));

    const bgSkills = BACKGROUND_SKILLS_TABLE_6[selectedRaceKey] || BACKGROUND_SKILLS_TABLE_6.human;

    return {
      name: name.trim() ? name.trim().slice(0, 100) : 'Unnamed Traveler',
      sex: sex.trim() ? sex.trim().slice(0, 20) : 'Female',
      raceKey: selectedRaceKey,
      raceName: raceBase.name,
      occupation: selectedOccupation,
      occupationName: resolvedOccupationName,
      attributes,
      appearance: clampedApp,
      appearanceInfo: infMod,
      secondaryStats,
      damagePoints: normalizedDmg,
      bgSkills,
      enculturedSkills,
      sheetSkills: normalizedSkills,
      vitals: vitalsPreview,
      equipmentNotes: equipmentNotes.trim() || undefined,
      weaponsNotes: weaponsNotes.trim() || undefined,
      vehiclesNotes: vehiclesNotes.trim() || undefined,
      commentsNotes: commentsNotes.trim() || undefined,
      narrative: narrative ? narrative.slice(0, 5000) : '',
      controlMode,
      aiDoctrine,
      aiPersona: aiPersona ? aiPersona.slice(0, 1000) : ''
    };
  };

  const handleOpenDraftShop = () => {
    const draftPayload = {
      id: 'draft-character',
      ...buildCharacterPayload()
    };
    try {
      sessionStorage.setItem(SHOP_DRAFT_CHAR_KEY, JSON.stringify(draftPayload));
    } catch (err) {
      console.warn('Could not cache draft character for shop:', err);
    }
    if (onOpenShop) {
      onOpenShop(draftPayload);
    } else {
      navigate('/shop?source=draft');
    }
  };

  const handleSaveToCloud = async () => {
    if (!user) {
      setSaveStatus('auth_required');
      return;
    }
    if (!name.trim()) {
      setSaveStatus('Please enter a Character Name before saving.');
      return;
    }

    setSaving(true);
    setSaveStatus('');
    try {
      const optimizedImageUrl = await optimizeImageForStorage(imageUrl);
      const parsedSeed =
        portraitSeed != null && !isNaN(Number(portraitSeed))
          ? Math.abs(Math.floor(Number(portraitSeed)))
          : null;

      const charData = {
        ...buildCharacterPayload(),
        imageUrl: optimizedImageUrl || '',
        aiPortrait: null,
        portraitPrompt: portraitPrompt ? portraitPrompt.slice(0, 2000) : '',
        portraitSeed: parsedSeed,
        authorId: user.uid,
        authorEmail: user.email ? user.email.slice(0, 255) : null,
        authorName: user.displayName ? user.displayName.slice(0, 200) : null,
        status: 'Active',
        createdByAnonymous: Boolean(user.isAnonymous),
        createdAtClient: new Date().toISOString()
      };

      await saveCharacter(user.uid, charData, editCharId || null);
      if (!editCharId) {
        try {
          localStorage.removeItem(MANUAL_DRAFT_STORAGE_KEY);
        } catch {}
        setDraftRestored(false);
      }
      trackEvent('character_save', {
        engine_module: editCharId ? 'manual_editor' : 'manual_creator',
        species: selectedRaceKey,
        occupation: selectedOccupation,
        control_mode: controlMode,
        ai_doctrine: controlMode === 'aiPC' ? aiDoctrine : undefined,
        is_anonymous: Boolean(user.isAnonymous)
      });
      setSaveStatus(
        editCharId
          ? 'Character changes saved to your Cloud Foundation Database!'
          : 'Character successfully stored in your Cloud Foundation Database!'
      );
      if (onSaveSuccess) onSaveSuccess();
    } catch (err) {
      console.error(err);
      setSaveStatus(`Error saving character: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const filteredSkills = useMemo(() => {
    const q = skillSearch.trim().toLowerCase();
    return sheetSkills.filter((sk) => {
      if (activeSkillCategory !== 'ALL' && sk.category !== activeSkillCategory) return false;
      if (onlyEnteredSkills && sk.aptitude === '' && !sk.isEncultured) return false;
      if (q && !sk.name.toLowerCase().includes(q) && !sk.baseName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [sheetSkills, activeSkillCategory, skillSearch, onlyEnteredSkills]);

  const activeSegments = useMemo(
    () => Object.entries(damagePoints).filter(([, seg]) => (seg.base ?? 0) > 0 || seg.max !== ''),
    [damagePoints]
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Top Banner */}
      <div className="bg-[#0f1422] border border-cyan-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider mb-1">
              <FileEdit className="w-4 h-4" />
              <span>
                {editCharId
                  ? 'Editing Saved Vault Operative'
                  : 'Direct Sheet Entry & Custom Operative Builder'}
              </span>
            </div>
            <h2 className="text-3xl font-black font-['Orbitron'] tracking-wider text-white">
              {editCharId ? 'EDIT CHARACTER SHEET' : 'MANUAL CHARACTER CREATOR'}
            </h2>
            <p className="text-sm text-slate-400 mt-1 max-w-2xl">
              Transcribe an existing tabletop Genesis RPG character sheet or author a custom operative from scratch. Leave fields purely manual, or click{' '}
              <strong className="text-cyan-300">Calculate Derived Stats</strong> at any time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCalculateDerivedStats}
              className="px-4 py-2.5 bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-slate-950 font-bold rounded-xl text-xs sm:text-sm flex items-center space-x-2 shadow-lg shadow-cyan-900/30 transition cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              <span>Calculate Derived Stats</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/generator')}
              className="px-3.5 py-2.5 bg-[#0a0d14] hover:bg-slate-800 border border-slate-700 hover:border-cyan-500/50 text-slate-200 font-mono text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
            >
              <Dices className="w-4 h-4 text-cyan-400" />
              <span>Dice Generator</span>
            </button>

            <button
              type="button"
              onClick={handleResetForm}
              className="px-3.5 py-2.5 bg-[#0a0d14] hover:bg-slate-800 border border-slate-700 text-slate-300 font-mono text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
              title="Clear all form fields"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={handleSaveToCloud}
              disabled={saving}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold rounded-xl text-xs sm:text-sm flex items-center space-x-2 shadow-lg shadow-emerald-950/30 transition disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save to Cloud'}</span>
            </button>
          </div>
        </div>

        {loadingEdit && (
          <div className="mt-4 p-3 rounded-xl bg-slate-900/80 border border-cyan-500/40 text-xs font-mono text-cyan-300 animate-pulse">
            Loading operative dossier from your Vault...
          </div>
        )}

        {draftRestored && !editCharId && (
          <div className="mt-4 p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs font-mono text-amber-200 flex items-center justify-between gap-2">
            <span>Unsaved draft restored from browser storage (auto-saves as you type).</span>
            <button
              type="button"
              onClick={handleResetForm}
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-500/40 text-amber-300 hover:text-white cursor-pointer shrink-0"
            >
              Clear Draft
            </button>
          </div>
        )}

        {calcNotice && (
          <div className="mt-4 p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/40 text-xs font-mono text-cyan-200 flex items-center space-x-2">
            <CheckCircle className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>{calcNotice}</span>
          </div>
        )}
      </div>

      {/* Section 1: Identity, Species, Vitals & Operative Control */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider pb-2 border-b border-slate-800">
            <User className="w-4 h-4" />
            <span>1. Identity, Species &amp; Occupation</span>
          </div>

          <div>
            <label htmlFor="manual-char-name" className="block text-xs font-mono uppercase text-slate-400 mb-1">
              Character Name <span className="text-rose-400">*</span>
            </label>
            <input
              id="manual-char-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Captain Nixole"
              maxLength={100}
              className="w-full px-3 py-2 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="manual-char-race" className="block text-xs font-mono uppercase text-slate-400 mb-1">
                Species / Race
              </label>
              <select
                id="manual-char-race"
                value={selectedRaceKey}
                onChange={(e) => handleRaceChange(e.target.value)}
                className="w-full px-3 py-2 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white focus:outline-none"
              >
                {Object.entries(ATTRIBUTE_BASES).map(([key, info]) => (
                  <option key={key} value={key}>
                    {info.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="manual-char-sex" className="block text-xs font-mono uppercase text-slate-400 mb-1">
                Sex
              </label>
              <select
                id="manual-char-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value)}
                className="w-full px-3 py-2 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white focus:outline-none"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Neuter">Neuter / Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="manual-char-occ" className="block text-xs font-mono uppercase text-slate-400 mb-1">
                Canonical Occupation
              </label>
              <select
                id="manual-char-occ"
                value={selectedOccupation}
                onChange={(e) => {
                  const nextOccId = e.target.value;
                  setSelectedOccupation(nextOccId);
                  const found = OCCUPATIONS_TABLE_14.find((o) => o.id === nextOccId);
                  if (found) setAiDoctrine(inferDefaultAiDoctrine(found.name));
                }}
                className="w-full px-3 py-2 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white focus:outline-none"
              >
                {OCCUPATIONS_TABLE_14.map((occ) => (
                  <option key={occ.id} value={occ.id}>
                    {occ.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="manual-char-custom-occ" className="block text-xs font-mono uppercase text-slate-400 mb-1">
                Custom Title / Role (Optional)
              </label>
              <input
                id="manual-char-custom-occ"
                type="text"
                value={customOccupationName}
                onChange={(e) => setCustomOccupationName(e.target.value)}
                placeholder={occEntry.name}
                maxLength={80}
                className="w-full px-3 py-2 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white focus:outline-none"
              />
            </div>
          </div>

          {/* Operative Control Mode */}
          <fieldset className="pt-2 border-t border-slate-800 space-y-2.5">
            <legend className="text-xs font-mono uppercase text-slate-400 mb-1 flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
              <span>Operative Control Mode</span>
            </legend>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              <div className="flex items-center gap-2 p-2 rounded-lg bg-[#0a0d14] border border-slate-700">
                <input
                  type="radio"
                  id="manual-mode-pc"
                  name="manual-control-mode"
                  value="pc"
                  checked={controlMode === 'pc'}
                  onChange={() => setControlMode('pc')}
                  className="accent-cyan-400"
                />
                <label htmlFor="manual-mode-pc" className="text-slate-200 cursor-pointer">
                  Player (PC)
                </label>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-[#0a0d14] border border-fuchsia-500/40">
                <input
                  type="radio"
                  id="manual-mode-aipc"
                  name="manual-control-mode"
                  value="aiPC"
                  checked={controlMode === 'aiPC'}
                  onChange={() => setControlMode('aiPC')}
                  className="accent-fuchsia-400"
                />
                <label htmlFor="manual-mode-aipc" className="text-fuchsia-300 cursor-pointer">
                  AI Companion (aiPC)
                </label>
              </div>
            </div>

            {controlMode === 'aiPC' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div>
                  <label htmlFor="manual-ai-doctrine" className="block text-[11px] font-mono text-fuchsia-300 mb-1">
                    Tactical Doctrine
                  </label>
                  <select
                    id="manual-ai-doctrine"
                    value={aiDoctrine}
                    onChange={(e) => setAiDoctrine(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[#0a0d14] border border-fuchsia-500/40 rounded-lg text-xs text-white"
                  >
                    {AIPC_DOCTRINES.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="manual-ai-persona" className="block text-[11px] font-mono text-fuchsia-300 mb-1">
                    AI Persona Notes
                  </label>
                  <input
                    id="manual-ai-persona"
                    type="text"
                    value={aiPersona}
                    onChange={(e) => setAiPersona(e.target.value)}
                    placeholder="e.g. Cautious medic, terse comms..."
                    maxLength={1000}
                    className="w-full px-2.5 py-1.5 bg-[#0a0d14] border border-fuchsia-500/40 rounded-lg text-xs text-white"
                  />
                </div>
              </div>
            )}
          </fieldset>
        </div>

        {/* Vitals & Wealth */}
        <div className="lg:col-span-6 bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider pb-2 border-b border-slate-800">
            <Award className="w-4 h-4" />
            <span>2. Vitals &amp; Starting Resources</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="manual-age" className="block text-xs font-mono uppercase text-slate-400 mb-1">
                Age (Years)
              </label>
              <input
                id="manual-age"
                type="number"
                min="0"
                step="1"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g. 26"
                className="w-full px-3 py-2 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm font-mono text-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="manual-credits" className="block text-xs font-mono uppercase text-slate-400 mb-1">
                Credits / Wealth (Dits)
              </label>
              <input
                id="manual-credits"
                type="number"
                min="0"
                step="1"
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                placeholder="e.g. 2500"
                className="w-full px-3 py-2 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm font-mono text-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="manual-height" className="block text-xs font-mono uppercase text-slate-400 mb-1">
                Height (Meters)
              </label>
              <input
                id="manual-height"
                type="number"
                min="0"
                step="0.01"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                placeholder="e.g. 1.75"
                className="w-full px-3 py-2 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm font-mono text-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="manual-mass" className="block text-xs font-mono uppercase text-slate-400 mb-1">
                Weight / Mass (kg)
              </label>
              <input
                id="manual-mass"
                type="number"
                min="0"
                step="0.5"
                value={mass}
                onChange={(e) => setMass(e.target.value)}
                placeholder="e.g. 75"
                className="w-full px-3 py-2 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm font-mono text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0a0d14] border border-slate-800 text-xs font-mono text-slate-400 space-y-1.5">
            <div className="text-cyan-300 font-bold uppercase">
              {raceBase.name} Reference Averages
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <span>PS avg: <strong className="text-slate-200">{raceAvg.ps}</strong></span>
              <span>AG avg: <strong className="text-slate-200">{raceAvg.ag}</strong></span>
              <span>CO avg: <strong className="text-slate-200">{raceAvg.co}</strong></span>
              <span>PR avg: <strong className="text-slate-200">{raceAvg.pr}</strong></span>
            </div>
            <div className="text-[11px] text-slate-500">
              All sentient mental attributes average 55 (30 + 5d10). Clicking <span className="text-cyan-300">Calculate Derived Stats</span> fills any blank fields and computes Aim, Brawl, Move, Damage Points, and 69 Sheet Skills.
            </div>
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={handleOpenDraftShop}
              className="px-4 py-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold uppercase rounded-xl transition flex items-center space-x-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Outfit in Genesis Shop</span>
            </button>
          </div>
        </div>
      </div>

      {/* Section 3: Primary Attributes & Appearance */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
            <Layers className="w-4 h-4" />
            <span>3. Primary Attributes &amp; Appearance</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Enter exact values from your paper sheet (typically 1–100+)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Physical */}
          <div className="space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 font-bold">
              Physical Attributes
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PHYSICAL_ATTR_META.map((attr) => (
                <div key={attr.key} className="bg-[#0a0d14] border border-slate-800 rounded-xl p-3 space-y-1.5">
                  <label
                    htmlFor={`manual-attr-${attr.key}`}
                    className="block text-xs font-mono font-bold text-cyan-300"
                    title={attr.full}
                  >
                    {attr.label}
                  </label>
                  <input
                    id={`manual-attr-${attr.key}`}
                    type="number"
                    min="0"
                    max="300"
                    value={attrInputs[attr.key]}
                    onChange={(e) => handleAttrChange(attr.key, e.target.value)}
                    placeholder={String(raceAvg[attr.key] || 50)}
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg text-base font-mono font-bold text-white text-center focus:outline-none"
                  />
                  <div className="text-[10px] font-mono text-slate-500 truncate">{attr.full}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Mental */}
          <div className="space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 font-bold">
              Mental Attributes
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {MENTAL_ATTR_META.map((attr) => (
                <div key={attr.key} className="bg-[#0a0d14] border border-slate-800 rounded-xl p-3 space-y-1.5">
                  <label
                    htmlFor={`manual-attr-${attr.key}`}
                    className="block text-xs font-mono font-bold text-emerald-300"
                    title={attr.full}
                  >
                    {attr.label}
                  </label>
                  <input
                    id={`manual-attr-${attr.key}`}
                    type="number"
                    min="0"
                    max="300"
                    value={attrInputs[attr.key]}
                    onChange={(e) => handleAttrChange(attr.key, e.target.value)}
                    placeholder="55"
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-lg text-base font-mono font-bold text-white text-center focus:outline-none"
                  />
                  <div className="text-[10px] font-mono text-slate-500 truncate">{attr.full}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Appearance & Secondary Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-800">
          <div className="bg-[#0a0d14] border border-amber-500/30 rounded-xl p-3 space-y-1.5">
            <label htmlFor="manual-attr-appearance" className="block text-xs font-mono font-bold text-amber-300">
              Appearance (1–100)
            </label>
            <input
              id="manual-attr-appearance"
              type="number"
              min="1"
              max="100"
              value={attrInputs.appearance}
              onChange={(e) => handleAttrChange('appearance', e.target.value)}
              placeholder="50"
              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-lg text-base font-mono font-bold text-white text-center focus:outline-none"
            />
            <div className="text-[10px] font-mono text-slate-400">
              {liveAppearanceInfo
                ? `${liveAppearanceInfo.label} (${liveAppearanceInfo.mod >= 0 ? '+' : ''}${liveAppearanceInfo.mod} IN)`
                : 'Table #1-4 Influence Mod'}
            </div>
          </div>

          <div className="bg-[#0a0d14] border border-slate-800 rounded-xl p-3 space-y-1.5">
            <label htmlFor="manual-sec-aim" className="block text-xs font-mono font-bold text-cyan-300">
              Aim (AM)
            </label>
            <input
              id="manual-sec-aim"
              type="number"
              min="0"
              max="300"
              value={secondaryInputs.aim}
              onChange={(e) => handleSecondaryChange('aim', e.target.value)}
              placeholder={String(raceAvg.aim || 50)}
              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg text-base font-mono font-bold text-white text-center focus:outline-none"
            />
            <div className="text-[10px] font-mono text-slate-500">Avg(AG, IT, MC)</div>
          </div>

          <div className="bg-[#0a0d14] border border-slate-800 rounded-xl p-3 space-y-1.5">
            <label htmlFor="manual-sec-brawl" className="block text-xs font-mono font-bold text-cyan-300">
              Brawl (BR)
            </label>
            <input
              id="manual-sec-brawl"
              type="number"
              min="0"
              max="300"
              value={secondaryInputs.brawl}
              onChange={(e) => handleSecondaryChange('brawl', e.target.value)}
              placeholder={String(raceAvg.brawl || 50)}
              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg text-base font-mono font-bold text-white text-center focus:outline-none"
            />
            <div className="text-[10px] font-mono text-slate-500">Avg(PS, AG, CO, PR)</div>
          </div>

          <div className="bg-[#0a0d14] border border-slate-800 rounded-xl p-3 space-y-1.5">
            <label htmlFor="manual-sec-move" className="block text-xs font-mono font-bold text-cyan-300">
              Move (MV)
            </label>
            <input
              id="manual-sec-move"
              type="number"
              min="0"
              max="300"
              value={secondaryInputs.move}
              onChange={(e) => handleSecondaryChange('move', e.target.value)}
              placeholder={String(raceAvg.move || 50)}
              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg text-base font-mono font-bold text-white text-center focus:outline-none"
            />
            <div className="text-[10px] font-mono text-slate-500">Avg(PS, AG, CO)</div>
          </div>
        </div>
      </div>

      {/* Section 4: Damage Points / Trauma Segments */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2 text-rose-400 font-mono text-xs uppercase tracking-wider">
            <HeartPulse className="w-4 h-4" />
            <span>4. Damage Points / Anatomical Segments ({raceBase.name})</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Enter Max and Current DP per hit location, or use Calculate Derived Stats
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {activeSegments.map(([segKey, seg]) => (
            <div key={segKey} className="bg-[#0a0d14] border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="text-xs font-mono font-bold text-slate-200 truncate" title={seg.name}>
                {seg.name}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label htmlFor={`dp-cur-${segKey}`} className="block text-[10px] font-mono text-slate-500 mb-0.5">
                    Cur
                  </label>
                  <input
                    id={`dp-cur-${segKey}`}
                    type="number"
                    min="0"
                    value={seg.current}
                    onChange={(e) => handleDamageChange(segKey, 'current', e.target.value)}
                    placeholder={String(seg.base)}
                    className="w-full px-1.5 py-1 bg-slate-950 border border-slate-700 focus:border-rose-400 rounded text-xs font-mono text-white text-center focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor={`dp-max-${segKey}`} className="block text-[10px] font-mono text-slate-500 mb-0.5">
                    Max
                  </label>
                  <input
                    id={`dp-max-${segKey}`}
                    type="number"
                    min="0"
                    value={seg.max}
                    onChange={(e) => handleDamageChange(segKey, 'max', e.target.value)}
                    placeholder={String(seg.base)}
                    className="w-full px-1.5 py-1 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded text-xs font-mono text-white text-center focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 5: 69 Sheet Skills */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
            <BookOpen className="w-4 h-4" />
            <span>5. Character Sheet Skills ({sheetSkills.length} Canonical Skills)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={skillSearch}
                onChange={(e) => setSkillSearch(e.target.value)}
                placeholder="Search skills..."
                aria-label="Search skills"
                className="pl-8 pr-3 py-1.5 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-xs font-mono text-white focus:outline-none"
              />
            </div>

            <label className="flex items-center space-x-1.5 text-xs font-mono text-slate-300 cursor-pointer px-2.5 py-1.5 bg-[#0a0d14] border border-slate-700 rounded-lg">
              <input
                type="checkbox"
                checked={onlyEnteredSkills}
                onChange={(e) => setOnlyEnteredSkills(e.target.checked)}
                className="accent-cyan-400"
              />
              <span>Entered / Encultured Only</span>
            </label>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {SKILL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveSkillCategory(cat)}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition cursor-pointer ${
                activeSkillCategory === cat
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-[#0a0d14] text-slate-400 border border-slate-800 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Skills Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
          {filteredSkills.map((sk) => (
            <div
              key={sk.id}
              className={`p-2.5 rounded-xl border flex flex-col gap-2 ${
                sk.isEncultured
                  ? 'bg-cyan-950/20 border-cyan-500/40'
                  : 'bg-[#0a0d14] border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-mono font-bold text-slate-200 truncate" title={sk.name}>
                    {sk.baseName}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">{sk.category}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label className="flex items-center space-x-1 text-[10px] font-mono text-cyan-300 cursor-pointer" title="Mark as Encultured Skill">
                    <input
                      type="checkbox"
                      checked={Boolean(sk.isEncultured)}
                      onChange={(e) => handleSkillChange(sk.id, 'isEncultured', e.target.checked)}
                      className="accent-cyan-400"
                    />
                    <span>Enc</span>
                  </label>

                  <input
                    type="number"
                    min="0"
                    max="200"
                    aria-label={`${sk.baseName} aptitude`}
                    value={sk.aptitude}
                    onChange={(e) => handleSkillChange(sk.id, 'aptitude', e.target.value)}
                    placeholder="—"
                    className="w-16 px-2 py-1 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded text-xs font-mono font-bold text-white text-center focus:outline-none"
                  />
                </div>
              </div>

              {sk.hasSubSpecialties && (
                <input
                  type="text"
                  value={sk.subSpecialty || ''}
                  onChange={(e) => handleSkillChange(sk.id, 'subSpecialty', e.target.value)}
                  placeholder="Sub-specialty (optional)..."
                  className="w-full px-2 py-1 bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded text-[11px] font-mono text-slate-300 focus:outline-none"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Section 6: Equipment, Weapons, Vehicles & General Notes */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center space-x-2 text-amber-400 font-mono text-xs uppercase tracking-wider pb-2 border-b border-slate-800">
          <Package className="w-4 h-4" />
          <span>6. Equipment, Weapons, Vehicles &amp; Sheet Notes</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="manual-weapons-notes" className="block text-xs font-mono uppercase text-slate-400 mb-1">
              Weapons &amp; Armour
            </label>
            <textarea
              id="manual-weapons-notes"
              rows={4}
              value={weaponsNotes}
              onChange={(e) => setWeaponsNotes(e.target.value)}
              placeholder="e.g. Mazer Pistol, Combat Knife, Light Flak Vest..."
              className="w-full p-3 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-xl text-xs font-mono text-slate-200 focus:outline-none resize-y"
            />
          </div>

          <div>
            <label htmlFor="manual-equipment-notes" className="block text-xs font-mono uppercase text-slate-400 mb-1">
              Gear &amp; Equipment
            </label>
            <textarea
              id="manual-equipment-notes"
              rows={4}
              value={equipmentNotes}
              onChange={(e) => setEquipmentNotes(e.target.value)}
              placeholder="e.g. Personal Com-Link, Med-Kit, Enviro-Suit, Dit-Disk..."
              className="w-full p-3 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-xl text-xs font-mono text-slate-200 focus:outline-none resize-y"
            />
          </div>

          <div>
            <label htmlFor="manual-vehicles-notes" className="block text-xs font-mono uppercase text-slate-400 mb-1">
              Vehicles &amp; Starships
            </label>
            <textarea
              id="manual-vehicles-notes"
              rows={3}
              value={vehiclesNotes}
              onChange={(e) => setVehiclesNotes(e.target.value)}
              placeholder="e.g. Hover-Skiff, Courier Shuttle..."
              className="w-full p-3 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-xl text-xs font-mono text-slate-200 focus:outline-none resize-y"
            />
          </div>

          <div>
            <label htmlFor="manual-comments-notes" className="block text-xs font-mono uppercase text-slate-400 mb-1">
              General Sheet Notes &amp; Languages
            </label>
            <textarea
              id="manual-comments-notes"
              rows={3}
              value={commentsNotes}
              onChange={(e) => setCommentsNotes(e.target.value)}
              placeholder="e.g. Fluent in Standard, Low Kaa trade pidgin, I.G.A.L. honors..."
              className="w-full p-3 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-xl text-xs font-mono text-slate-200 focus:outline-none resize-y"
            />
          </div>
        </div>
      </div>

      {/* Section 7: Narrative & Portrait (Shared Panel) */}
      <CharacterPortraitPanel
        name={name.trim() || 'New Operative'}
        narrative={narrative}
        setNarrative={setNarrative}
        selectedRaceKey={selectedRaceKey}
        selectedOccupation={selectedOccupation}
        vitals={vitalsPreview}
        excludedOccPicUrls={excludedOccPicUrls}
        toggleOccPicExclusion={toggleOccPicExclusion}
        handleGenerateAiPortrait={handleGenerateAiPortrait}
        generatingImage={generatingImage}
        isUploadingCustomImage={isUploadingCustomImage}
        fileInputRef={fileInputRef}
        handleCustomImageFileSelect={handleCustomImageFileSelect}
        imageUrl={imageUrl}
        setShowKeyModal={setShowKeyModal}
        geminiApiKey={geminiApiKey}
        customImageUploadStatus={customImageUploadStatus}
        geminiError={geminiError}
        generationSource={generationSource}
      />

      {/* Bottom Save Action Bar */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-center sm:text-left">
          <h4 className="text-sm font-bold font-mono text-slate-200">
            Save Manual Operative to Vault
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Stores your completed character sheet in your Foundation Database cloud account for play, teams, combat, and printing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {saveStatus === 'auth_required' && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2.5 bg-amber-500/20 border border-amber-500/50 text-amber-300 font-mono text-xs font-bold rounded-xl hover:bg-amber-500/30 transition cursor-pointer"
            >
              Sign In to Save Character
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveToCloud}
            disabled={saving}
            className="px-6 py-3 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black font-mono text-xs uppercase rounded-xl transition flex items-center space-x-2 shadow-lg shadow-emerald-950/30 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Character to Cloud'}</span>
          </button>
        </div>
      </div>

      {saveStatus && saveStatus !== 'auth_required' && (
        <div
          className={`p-3 rounded-xl border text-xs font-mono flex items-center space-x-2 ${
            saveStatus.startsWith('Character successfully')
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
          }`}
        >
          {saveStatus.startsWith('Character successfully') ? (
            <CheckCircle className="w-4 h-4 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          )}
          <span>{saveStatus}</span>
        </div>
      )}

      <GeminiKeyModal
        isOpen={showKeyModal}
        onClose={() => {
          setShowKeyModal(false);
          setGeminiApiKey(getStoredGeminiApiKey());
        }}
      />
    </div>
  );
}
