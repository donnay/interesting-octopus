import React from 'react';
import { ShieldAlert, User, Bot, Package, ExternalLink } from 'lucide-react';

const CANON_RACE_MAP = {
  eebek: { portrait: '/images/Eebek_grey.webp', loreUrl: '/centia/races/eebek/' },
  fenbin: { portrait: '/images/Fenbin_grey.webp', loreUrl: '/centia/races/fenbin/' },
  krane: { portrait: '/images/Krane_grey.webp', loreUrl: '/centia/races/krane/' },
  human: { portrait: '/images/Human_grey.webp', loreUrl: '/centia/races/human/' },
  'low kaa': { portrait: '/images/LowKaa_grey.webp', loreUrl: '/centia/races/lowkaa/' },
  lowkaa: { portrait: '/images/LowKaa_grey.webp', loreUrl: '/centia/races/lowkaa/' },
  vjesperé: { portrait: '/images/vjespere_grey.webp', loreUrl: '/centia/races/vjespere/' },
  vjespere: { portrait: '/images/vjespere_grey.webp', loreUrl: '/centia/races/vjespere/' },
  faborian: { portrait: '/images/Faborian_grey.webp', loreUrl: '/centia/races/faborian/' },
  aracnian: { portrait: '/images/Aracnian_grey.webp', loreUrl: '/centia/races/aracnian/' },
  mahendoshi: { portrait: '/images/Mahendoshi_grey.webp', loreUrl: '/centia/races/mahendoshi/' },
  tanaian: { portrait: '/images/Tanaian-grey.webp', loreUrl: '/centia/races/tanaian/' }
};

const PREFERRED_CREW_ORDER = ['krane', 'eebek', 'fenbin', 'human'];

const LIMB_META = [
  { key: 'head', label: 'HEAD / VISOR (1-2)', penalty: '-20%' },
  { key: 'torso', label: 'TORSO / RIG (3-4)', penalty: '-10% / O₂' },
  { key: 'rArm', label: 'R. ARM (5-6)', penalty: '-20%' },
  { key: 'lArm', label: 'L. ARM (7-8)', penalty: '-20%' },
  { key: 'rLeg', label: 'R. LEG (9)', penalty: '-20%' },
  { key: 'lLeg', label: 'L. LEG (0)', penalty: '-20%' }
];

function limbFill(status, zineMode) {
  if (status === 'CRIPPLED') return '#ef4444';
  if (status === 'GRAZED') return '#f59e0b';
  return zineMode ? '#cbd5e1' : '#1e293b';
}

function limbStroke(status, zineMode) {
  if (status === 'CRIPPLED') return '#fca5a5';
  if (status === 'GRAZED') return '#fde68a';
  return zineMode ? '#334155' : '#38bdf8';
}

export default function CrewHudPanel({
  crew,
  selectedSlot,
  onSelectSlot,
  currentUid,
  zineMode = false
}) {
  if (!crew) return null;
  const crewKeys = Object.keys(crew);
  const slots = [
    ...PREFERRED_CREW_ORDER.filter((s) => crewKeys.includes(s)),
    ...crewKeys.filter((s) => !PREFERRED_CREW_ORDER.includes(s))
  ];
  const active = crew[selectedSlot] || crew[slots[0]];
  if (!active) return null;

  const cardBg = zineMode
    ? 'bg-stone-100 border-stone-400 text-stone-900'
    : 'bg-slate-950/90 border-amber-500/30 text-amber-100';
  const mutedText = zineMode ? 'text-stone-600' : 'text-amber-200/70';

  return (
    <div className={`rounded-xl border p-3.5 font-mono space-y-3 ${cardBg}`} data-testid="crew-hud-panel">
      {/* Crew Switcher Pills */}
      <div className="grid grid-cols-2 gap-1.5">
        {slots.map((slotId) => {
          const member = crew[slotId];
          const isSelected = slotId === active.slotId;
          const hasInjury = Object.values(member.limbs || {}).some((st) => st !== 'OK');
          const isHumanControlled = member.controlledByUid !== 'aiPC';
          const isMe = member.controlledByUid === currentUid;

          return (
            <button
              key={slotId}
              type="button"
              onClick={() => onSelectSlot(slotId)}
              className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                isSelected
                  ? zineMode
                    ? 'bg-stone-900 text-stone-100 border-stone-900'
                    : 'bg-amber-500/20 text-amber-200 border-amber-400'
                  : zineMode
                    ? 'bg-white text-stone-800 border-stone-300 hover:bg-stone-200'
                    : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-amber-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                <span className="truncate">{member.species.toUpperCase()}</span>
                <span className="flex items-center gap-0.5 shrink-0">
                  {isHumanControlled ? (
                    <User className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Bot className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                  )}
                  {hasInjury && <ShieldAlert className="w-3 h-3 text-amber-400" aria-hidden="true" />}
                </span>
              </div>
              <div className={`text-[9px] truncate ${isSelected ? 'opacity-90' : mutedText}`}>
                {isMe ? 'YOU' : member.playerDisplayName || 'aiPC'}
                {member.isDown ? ' • DOWN' : ''}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Specialist Header (links to Canonical Race Lore in new tab) */}
      {(() => {
        const speciesKey = String(active.species || '').trim().toLowerCase();
        const canonRace = CANON_RACE_MAP[active.slotId] || CANON_RACE_MAP[speciesKey] || {};
        const portraitSrc =
          active.portraitUrl && !active.portraitUrl.startsWith('/images/races/')
            ? active.portraitUrl
            : canonRace.portrait || active.portraitUrl;
        const loreUrl = canonRace.loreUrl || `/centia/races/${speciesKey || active.slotId}/`;
        return (
          <div className="flex items-start gap-3.5 pt-1">
            <a
              href={loreUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`Open canonical ${active.species} lore in a new tab`}
              className="shrink-0 group relative rounded-xl overflow-hidden"
            >
              <img
                src={portraitSrc}
                alt={`${active.species} ${active.role}`}
                className={`w-28 h-32 sm:w-32 sm:h-36 rounded-xl object-cover object-top border transition-transform group-hover:scale-105 ${
                  zineMode
                    ? 'border-stone-500 grayscale contrast-125'
                    : 'border-amber-500/40 bg-slate-900 group-hover:border-cyan-400'
                }`}
              />
            </a>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <div className="text-sm font-bold tracking-wide truncate">{active.callsign}</div>
                <a
                  href={loreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 text-[10px] font-bold shrink-0 px-1.5 py-0.5 rounded border transition-colors ${
                    zineMode
                      ? 'border-stone-400 text-stone-800 hover:bg-stone-200'
                      : 'border-cyan-500/40 text-cyan-300 bg-cyan-950/40 hover:bg-cyan-900/50'
                  }`}
                >
                  <span>{active.species} Lore</span>
                  <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                </a>
              </div>
              <div className={`text-[11px] ${mutedText}`}>{active.role}</div>
              <div className="text-[10px] text-cyan-400 mt-0.5">
                Edge: {active.alienEdgeName}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 6-Zone 1:10sd Body-Segment SVG Wireframe */}
      <div
        className={`rounded-lg border p-2.5 flex items-center gap-3 ${
          zineMode ? 'bg-white border-stone-300' : 'bg-slate-900/80 border-slate-800'
        }`}
      >
        <svg
          viewBox="0 0 120 175"
          className="w-24 h-36 shrink-0"
          role="img"
          aria-label="6-Zone Body Segment Wireframe"
          data-testid="limb-wireframe-svg"
        >
          {/* Head (1-2) */}
          <circle
            cx="60"
            cy="24"
            r="16"
            fill={limbFill(active.limbs.head, zineMode)}
            stroke={limbStroke(active.limbs.head, zineMode)}
            strokeWidth="2"
          />
          {/* Torso (3-4) */}
          <rect
            x="38"
            y="45"
            width="44"
            height="54"
            rx="6"
            fill={limbFill(active.limbs.torso, zineMode)}
            stroke={limbStroke(active.limbs.torso, zineMode)}
            strokeWidth="2"
          />
          {/* Right Arm (5-6) */}
          <rect
            x="16"
            y="48"
            width="16"
            height="50"
            rx="5"
            fill={limbFill(active.limbs.rArm, zineMode)}
            stroke={limbStroke(active.limbs.rArm, zineMode)}
            strokeWidth="2"
          />
          {/* Left Arm (7-8) */}
          <rect
            x="88"
            y="48"
            width="16"
            height="50"
            rx="5"
            fill={limbFill(active.limbs.lArm, zineMode)}
            stroke={limbStroke(active.limbs.lArm, zineMode)}
            strokeWidth="2"
          />
          {/* Right Leg (9) */}
          <rect
            x="40"
            y="104"
            width="17"
            height="58"
            rx="5"
            fill={limbFill(active.limbs.rLeg, zineMode)}
            stroke={limbStroke(active.limbs.rLeg, zineMode)}
            strokeWidth="2"
          />
          {/* Left Leg (0) */}
          <rect
            x="63"
            y="104"
            width="17"
            height="58"
            rx="5"
            fill={limbFill(active.limbs.lLeg, zineMode)}
            stroke={limbStroke(active.limbs.lLeg, zineMode)}
            strokeWidth="2"
          />
        </svg>

        <div className="flex-1 space-y-1 text-[10px]">
          <div className={`font-bold uppercase tracking-wider mb-1 ${mutedText}`}>
            1:10sd Trauma Grid
          </div>
          {LIMB_META.map((item) => {
            const st = active.limbs[item.key] || 'OK';
            const badgeCls =
              st === 'CRIPPLED'
                ? 'bg-red-500/20 text-red-400 border-red-500/40'
                : st === 'GRAZED'
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                  : zineMode
                    ? 'bg-stone-200 text-stone-700 border-stone-300'
                    : 'bg-slate-800 text-emerald-300 border-slate-700';
            return (
              <div key={item.key} className="flex items-center justify-between gap-1">
                <span className="truncate">{item.label}</span>
                <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${badgeCls}`}>
                  {st === 'GRAZED' ? `${st} ${item.penalty}` : st}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Alien Edge & Issued Gear */}
      <div className="space-y-1.5 text-[10px]">
        <div className={`p-2 rounded border ${zineMode ? 'bg-stone-200/70 border-stone-300' : 'bg-slate-900/60 border-slate-800'}`}>
          <span className="font-bold text-cyan-400">BIOLOGY EDGE: </span>
          <span>{active.alienEdgeSummary}</span>
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          <Package className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
          {(active.inventory || []).map((gear) => (
            <span
              key={gear}
              className={`px-1.5 py-0.5 rounded text-[9px] border ${
                zineMode
                  ? 'bg-white border-stone-300 text-stone-800'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {gear}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
