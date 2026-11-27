// Canonical aiPC (AI Game Master Squad Companion) Tactical Doctrines & Helpers

export const AIPC_DOCTRINES = [
  {
    id: 'balanced',
    label: 'Balanced Operative',
    shortLabel: 'Balanced',
    summary: 'Uses light cover, steady aimed fire, and emergency medkit support when teammates go critical.',
    preferredStance: 'coverQuarter',
    targetPriority: 'highest_threat'
  },
  {
    id: 'medic_support',
    label: 'Field Medic / Support',
    shortLabel: 'Medic / Support',
    summary: 'Prioritizes Grim Reaper / Medkit triage on injured squadmates, seeks half-cover, and favors stunners or defensive fire.',
    preferredStance: 'coverHalf',
    targetPriority: 'triage_first'
  },
  {
    id: 'cautious_recon',
    label: 'Cautious Recon / Marksman',
    shortLabel: 'Cautious Recon',
    summary: 'Maximizes cover, conserves ammunition, and lines up high-percentage shots on wounded or exposed targets.',
    preferredStance: 'coverHalf',
    targetPriority: 'weakest_foe'
  },
  {
    id: 'vanguard',
    label: 'Aggressive Vanguard',
    shortLabel: 'Vanguard',
    summary: 'Presses the initiative with steadied fire and targets the most dangerous hostile on the field.',
    preferredStance: 'steadied',
    targetPriority: 'strongest_foe'
  },
  {
    id: 'bodyguard',
    label: 'Protective Bodyguard',
    shortLabel: 'Bodyguard',
    summary: 'Screens human PCs from primary threats, engages nearest attackers, and stabilizes downed allies.',
    preferredStance: 'coverQuarter',
    targetPriority: 'protect_pc'
  }
];

export const AIPC_DOCTRINE_MAP = Object.fromEntries(
  AIPC_DOCTRINES.map((d) => [d.id, d])
);

export function normalizeControlMode(val) {
  if (typeof val === 'string' && val.trim().toLowerCase() === 'aipc') {
    return 'aiPC';
  }
  return val === 'aiPC' ? 'aiPC' : 'pc';
}

export function inferDefaultAiDoctrine(charOrOcc = null) {
  const rawOcc =
    typeof charOrOcc === 'string'
      ? charOrOcc
      : charOrOcc?.vitals?.occupationName ||
        charOrOcc?.vitals?.occupation ||
        charOrOcc?.occupationName ||
        charOrOcc?.occupation ||
        '';
  const lower = String(rawOcc).toLowerCase();

  if (lower.includes('medic') || lower.includes('doctor') || lower.includes('biological')) {
    return 'medic_support';
  }
  if (
    lower.includes('scout') ||
    lower.includes('explorer') ||
    lower.includes('investigator') ||
    lower.includes('tech') ||
    lower.includes('spacer') ||
    lower.includes('pilot')
  ) {
    return 'cautious_recon';
  }
  if (
    lower.includes('mercenary') ||
    lower.includes('bounty') ||
    lower.includes('assassin') ||
    lower.includes('pirate') ||
    lower.includes('smuggler')
  ) {
    return 'vanguard';
  }
  if (lower.includes('militia') || lower.includes('security') || lower.includes('escort')) {
    return 'bodyguard';
  }
  return 'balanced';
}

export function normalizeAiDoctrine(val, fallbackSource = null) {
  if (val && AIPC_DOCTRINE_MAP[val]) return val;
  return inferDefaultAiDoctrine(fallbackSource);
}
