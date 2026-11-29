import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcPatchesDir = path.join(rootDir, 'src/assets/images/patches');
const enginePatchesDir = path.join(rootDir, 'engine/public/images/patches');

fs.mkdirSync(srcPatchesDir, { recursive: true });
fs.mkdirSync(enginePatchesDir, { recursive: true });

function starPolygon(cx, cy, rOuter, rInner = rOuter * 0.42, points = 5, rotDeg = -90) {
  const pts = [];
  const step = Math.PI / points;
  const rot = (rotDeg * Math.PI) / 180;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = rot + i * step;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`);
  }
  return pts.join(' ');
}

function nineWorldArc(cx, cy, radius, startDeg, endDeg, color = '#fbbf24') {
  const count = 9;
  const items = [];
  for (let i = 0; i < count; i++) {
    const deg = startDeg + ((endDeg - startDeg) * i) / (count - 1);
    const rad = (deg * Math.PI) / 180;
    const x = cx + Math.cos(rad) * radius;
    const y = cy + Math.sin(rad) * radius;
    const isFounder = i >= 3 && i <= 5;
    const r = isFounder ? 7.5 : 5.2;
    items.push(`<polygon points="${starPolygon(x, y, r)}" fill="${color}" opacity="${isFounder ? 1 : 0.88}" />`);
  }
  return items.join('\n    ');
}

function degreeTicks(cx, cy, rInner, rOuter, count = 72, stroke = '#94a3b8') {
  const lines = [];
  for (let i = 0; i < count; i++) {
    const deg = (360 * i) / count;
    const rad = (deg * Math.PI) / 180;
    const major = i % 6 === 0;
    const r1 = major ? rInner - 5 : rInner;
    const x1 = cx + Math.cos(rad) * r1;
    const y1 = cy + Math.sin(rad) * r1;
    const x2 = cx + Math.cos(rad) * rOuter;
    const y2 = cy + Math.sin(rad) * rOuter;
    lines.push(
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${major ? 2.2 : 1}" stroke-opacity="${major ? 0.75 : 0.35}" />`
    );
  }
  return lines.join('\n    ');
}

function circularRimDefs(idPrefix, rText = 204) {
  // Top clockwise arc (left -> top -> right), bottom clockwise inner-upright arc (left -> bottom -> right)
  return `
    <path id="${idPrefix}-top-arc" d="M ${256 - rText},256 A ${rText},${rText} 0 1,1 ${256 + rText},256" fill="none" />
    <path id="${idPrefix}-bot-arc" d="M ${256 - (rText + 6)},256 A ${rText + 6},${rText + 6} 0 0,0 ${256 + (rText + 6)},256" fill="none" />
  `;
}

const PATCH_SPECS = [
  // 1. PSF — PolySolar Foundation Great Seal
  {
    slug: 'psf-seal',
    title: 'PolySolar Foundation — Great Seal of the Secretariat',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Great Seal of the PolySolar Foundation">
  <defs>
    <radialGradient id="psf-bg" cx="50%" cy="44%" r="58%">
      <stop offset="0%" stop-color="#172554" />
      <stop offset="65%" stop-color="#0b132b" />
      <stop offset="100%" stop-color="#050814" />
    </radialGradient>
    <linearGradient id="psf-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="45%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#b45309" />
    </linearGradient>
    <linearGradient id="psf-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#a5f3fc" />
      <stop offset="55%" stop-color="#22d3ee" />
      <stop offset="100%" stop-color="#0284c7" />
    </linearGradient>
    ${circularRimDefs('psf', 203)}
  </defs>

  <!-- Outer Constitutional Medallion -->
  <circle cx="256" cy="256" r="242" fill="url(#psf-bg)" stroke="url(#psf-gold)" stroke-width="10" />
  <circle cx="256" cy="256" r="228" fill="none" stroke="#38bdf8" stroke-width="2" stroke-opacity="0.55" />
  <circle cx="256" cy="256" r="178" fill="#070d1f" stroke="url(#psf-gold)" stroke-width="4" />
  <g>${degreeTicks(256, 256, 170, 177, 72, '#fbbf24')}</g>

  <!-- Rim Inscriptions -->
  <text fill="#fef3c7" font-family="'Orbitron', 'Eurostile', 'Arial Black', sans-serif" font-size="20" font-weight="800" letter-spacing="4.5">
    <textPath href="#psf-top-arc" startOffset="50%" text-anchor="middle">POLYSOLAR FOUNDATION</textPath>
  </text>
  <text fill="#7dd3fc" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="15.5" font-weight="700" letter-spacing="3.2">
    <textPath href="#psf-bot-arc" startOffset="50%" text-anchor="middle">FIRST SPHERE ASSEMBLY • EST. 2186</textPath>
  </text>

  <!-- Delta-Warp Gravitic Horizon Grid -->
  <g stroke="#22d3ee" stroke-opacity="0.3" stroke-width="1.3" fill="none">
    <ellipse cx="256" cy="316" rx="138" ry="30" />
    <ellipse cx="256" cy="316" rx="96" ry="20" />
    <ellipse cx="256" cy="316" rx="52" ry="10" />
    <line x1="118" y1="316" x2="394" y2="316" />
    <line x1="156" y1="292" x2="356" y2="340" />
    <line x1="356" y1="292" x2="156" y2="340" />
  </g>

  <!-- 9-World Pueblo Blueprint Star Arc -->
  <g>${nineWorldArc(256, 248, 138, -152, -28, '#fde047')}</g>

  <!-- Twin Interlocking Binary Orbits (Earth / Sol & Awmonee / Tau Ceti) -->
  <g fill="none" stroke-width="3">
    <ellipse cx="232" cy="228" rx="74" ry="34" transform="rotate(-18 232 228)" stroke="url(#psf-gold)" />
    <ellipse cx="280" cy="228" rx="74" ry="34" transform="rotate(18 280 228)" stroke="url(#psf-cyan)" />
  </g>
  <!-- Binary Suns -->
  <circle cx="218" cy="222" r="24" fill="url(#psf-gold)" />
  <circle cx="218" cy="222" r="30" fill="none" stroke="#fef08a" stroke-width="1.5" stroke-dasharray="4 3" />
  <circle cx="294" cy="222" r="21" fill="url(#psf-cyan)" />
  <circle cx="294" cy="222" r="27" fill="none" stroke="#a5f3fc" stroke-width="1.5" stroke-dasharray="4 3" />

  <!-- Twin PolySolar Summit Houses Silhouette -->
  <path d="M 176,314 L 194,282 L 236,282 L 248,314 Z" fill="#1e293b" stroke="url(#psf-gold)" stroke-width="2" />
  <path d="M 264,314 L 276,282 L 318,282 L 336,314 Z" fill="#1e293b" stroke="url(#psf-cyan)" stroke-width="2" />

  <!-- Central Secretariat Plaque -->
  <rect x="166" y="324" width="180" height="44" rx="8" fill="#091024" stroke="url(#psf-gold)" stroke-width="3" />
  <text x="256" y="354" text-anchor="middle" fill="#ffffff" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="25" font-weight="900" letter-spacing="6">P • S • F</text>
</svg>`
  },

  // 2. ITAG — Intergalactic Treaty and Alliance Garrisons
  {
    slug: 'itag-patch',
    title: 'ITAG — Intergalactic Treaty and Alliance Garrisons Patch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Intergalactic Treaty and Alliance Garrisons Shield Patch">
  <defs>
    <linearGradient id="itag-bg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e3a8a" />
      <stop offset="50%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#070b16" />
    </linearGradient>
    <linearGradient id="itag-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="50%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#92400e" />
    </linearGradient>
  </defs>

  <!-- Outer Constitutional Heater Shield -->
  <path d="M 78,46 H 434 V 238 C 434,364 344,436 256,478 C 168,436 78,364 78,238 Z" fill="url(#itag-bg)" stroke="url(#itag-gold)" stroke-width="11" stroke-linejoin="round" />
  <path d="M 96,64 H 416 V 235 C 416,348 334,416 256,456 C 178,416 96,348 96,235 Z" fill="none" stroke="#60a5fa" stroke-width="2.2" stroke-opacity="0.65" />

  <!-- Top Garrison Header Bar -->
  <path d="M 98,66 H 414 V 122 H 98 Z" fill="#091126" stroke="url(#itag-gold)" stroke-width="3" />
  <text x="256" y="104" text-anchor="middle" fill="#fef08a" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="32" font-weight="900" letter-spacing="10">ITAG</text>

  <!-- Orbital Circuit Court Ring -->
  <circle cx="256" cy="256" r="102" fill="#091022" stroke="#3b82f6" stroke-width="2.5" stroke-dasharray="8 5" />
  <circle cx="256" cy="256" r="88" fill="none" stroke="url(#itag-gold)" stroke-width="2" stroke-opacity="0.7" />
  <g>${nineWorldArc(256, 256, 118, -148, -32, '#fbbf24')}</g>

  <!-- Central Garrison Sword + Scales of Interstellar Law -->
  <!-- Sword Blade & Hilt -->
  <polygon points="256,138 267,168 263,344 249,344 245,168" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.5" />
  <line x1="256" y1="150" x2="256" y2="338" stroke="#475569" stroke-width="2" />
  <rect x="212" y="202" width="88" height="10" rx="4" fill="url(#itag-gold)" />
  <rect x="249" y="344" width="14" height="28" rx="3" fill="url(#itag-gold)" />
  <circle cx="256" cy="378" r="9" fill="url(#itag-gold)" />

  <!-- Balance Beam & Scales -->
  <path d="M 148,214 Q 202,198 256,207 Q 310,198 364,214" fill="none" stroke="url(#itag-gold)" stroke-width="5" stroke-linecap="round" />
  <!-- Left Scale Pan -->
  <line x1="154" y1="214" x2="136" y2="274" stroke="#cbd5e1" stroke-width="2" />
  <line x1="154" y1="214" x2="172" y2="274" stroke="#cbd5e1" stroke-width="2" />
  <path d="M 126,274 Q 154,298 182,274 Z" fill="url(#itag-gold)" />
  <circle cx="154" cy="264" r="7" fill="#38bdf8" />
  <!-- Right Scale Pan -->
  <line x1="358" y1="214" x2="340" y2="274" stroke="#cbd5e1" stroke-width="2" />
  <line x1="358" y1="214" x2="376" y2="274" stroke="#cbd5e1" stroke-width="2" />
  <path d="M 330,274 Q 358,298 386,274 Z" fill="url(#itag-gold)" />
  <circle cx="358" cy="264" r="7" fill="#38bdf8" />

  <!-- Lower Inscription Ribbon -->
  <rect x="128" y="392" width="256" height="32" rx="6" fill="#091126" stroke="url(#itag-gold)" stroke-width="2.5" />
  <text x="256" y="413" text-anchor="middle" fill="#bfdbfe" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="13.5" font-weight="700" letter-spacing="2.2">TREATY &amp; GARRISONS • 2153</text>
</svg>`
  },

  // 3. M.A.S.S. — Military AeroSpace Security
  {
    slug: 'mass-patch',
    title: 'M.A.S.S. — Military AeroSpace Security Tactical Patch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Military AeroSpace Security Patch">
  <defs>
    <linearGradient id="mass-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="55%" stop-color="#091326" />
      <stop offset="100%" stop-color="#020617" />
    </linearGradient>
    <linearGradient id="mass-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#cffafe" />
      <stop offset="50%" stop-color="#22d3ee" />
      <stop offset="100%" stop-color="#0369a1" />
    </linearGradient>
    <linearGradient id="mass-steel" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc" />
      <stop offset="50%" stop-color="#94a3b8" />
      <stop offset="100%" stop-color="#334155" />
    </linearGradient>
  </defs>

  <!-- Angular Aerospace Winged Chevron Shield -->
  <polygon points="256,28 462,114 432,334 256,482 80,334 50,114" fill="url(#mass-bg)" stroke="url(#mass-cyan)" stroke-width="10" stroke-linejoin="round" />
  <polygon points="256,48 442,126 416,324 256,458 96,324 70,126" fill="none" stroke="#94a3b8" stroke-width="2" stroke-opacity="0.55" />

  <!-- Top Squadron Stencil Header -->
  <polygon points="104,116 408,116 394,164 118,164" fill="#050b18" stroke="url(#mass-cyan)" stroke-width="2.5" />
  <text x="256" y="150" text-anchor="middle" fill="#e0f2fe" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="30" font-weight="900" letter-spacing="7">M.A.S.S.</text>

  <!-- Dual Orbital Patrol Vectors -->
  <ellipse cx="256" cy="272" rx="142" ry="44" transform="rotate(-22 256 272)" fill="none" stroke="#38bdf8" stroke-width="3" stroke-opacity="0.8" />
  <ellipse cx="256" cy="272" rx="142" ry="44" transform="rotate(22 256 272)" fill="none" stroke="#fbbf24" stroke-width="2" stroke-dasharray="10 6" stroke-opacity="0.75" />

  <!-- Interceptor Wing Chevrons -->
  <path d="M 122,292 L 196,252 L 182,278 L 136,306 Z" fill="url(#mass-cyan)" opacity="0.85" />
  <path d="M 390,292 L 316,252 L 330,278 L 376,306 Z" fill="url(#mass-cyan)" opacity="0.85" />

  <!-- Central Aerospace Delta Spearhead -->
  <polygon points="256,172 318,342 256,306 194,342" fill="url(#mass-steel)" stroke="#e2e8f0" stroke-width="2.5" stroke-linejoin="round" />
  <polygon points="256,188 294,318 256,294" fill="#38bdf8" opacity="0.55" />
  <polygon points="${starPolygon(256, 170, 13, 5, 4, 0)}" fill="#fde047" />

  <!-- Lower Tactical Classification Plate -->
  <polygon points="108,354 404,354 382,388 130,388" fill="#050b18" stroke="#38bdf8" stroke-width="2" />
  <text x="256" y="376" text-anchor="middle" fill="#67e8f9" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="11.5" font-weight="700" letter-spacing="1.4">MILITARY AEROSPACE SECURITY</text>
  <rect x="174" y="396" width="164" height="24" rx="5" fill="#050b18" stroke="#fbbf24" stroke-width="1.5" />
  <text x="256" y="413" text-anchor="middle" fill="#fbbf24" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="11.5" font-weight="700" letter-spacing="2">ITAG • EST. 2146</text>
</svg>`
  },

  // 4. MFC — Marine Federation Corps (1st Brigade)
  {
    slug: 'mfc-patch',
    title: 'MFC — Marine Federation Corps 1st Brigade Crest',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Marine Federation Corps 1st Brigade Patch">
  <defs>
    <linearGradient id="mfc-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#450a0a" />
      <stop offset="55%" stop-color="#1c0910" />
      <stop offset="100%" stop-color="#090a12" />
    </linearGradient>
    <linearGradient id="mfc-brass" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="50%" stop-color="#eab308" />
      <stop offset="100%" stop-color="#854d0e" />
    </linearGradient>
  </defs>

  <!-- Octagonal Heavy Assault Armor Crest -->
  <polygon points="162,36 350,36 476,162 476,350 350,476 162,476 36,350 36,162" fill="url(#mfc-bg)" stroke="url(#mfc-brass)" stroke-width="11" stroke-linejoin="round" />
  <polygon points="172,56 340,56 456,172 456,340 340,456 172,456 56,340 56,172" fill="none" stroke="#fb7185" stroke-width="2.2" stroke-opacity="0.65" />

  <!-- Corner Armor Rivets -->
  <g fill="url(#mfc-brass)">
    <circle cx="170" cy="72" r="5" /><circle cx="342" cy="72" r="5" />
    <circle cx="440" cy="170" r="5" /><circle cx="440" cy="342" r="5" />
    <circle cx="342" cy="440" r="5" /><circle cx="170" cy="440" r="5" />
    <circle cx="72" cy="342" r="5" /><circle cx="72" cy="170" r="5" />
  </g>

  <!-- Crossed Planetary Boarding Blades / Rifles Behind Globe -->
  <g stroke="url(#mfc-brass)" stroke-width="9" stroke-linecap="round">
    <line x1="126" y1="348" x2="386" y2="152" />
    <line x1="386" y1="348" x2="126" y2="152" />
  </g>
  <polygon points="396,144 370,152 382,168" fill="#fef08a" />
  <polygon points="116,144 142,152 130,168" fill="#fef08a" />

  <!-- Planetary Theatre Wireframe Globe -->
  <circle cx="256" cy="252" r="92" fill="#130912" stroke="url(#mfc-brass)" stroke-width="4.5" />
  <g fill="none" stroke="#fb7185" stroke-width="2" stroke-opacity="0.75">
    <ellipse cx="256" cy="252" rx="46" ry="92" />
    <ellipse cx="256" cy="252" rx="92" ry="38" />
    <line x1="164" y1="252" x2="348" y2="252" />
    <line x1="256" y1="160" x2="256" y2="344" />
  </g>

  <!-- Orbital Drop Chevron -->
  <polygon points="256,294 214,218 236,218 256,256 276,218 298,218" fill="url(#mfc-brass)" />

  <!-- Top & Bottom Brigade Plates -->
  <rect x="164" y="88" width="184" height="44" rx="6" fill="#0d060a" stroke="url(#mfc-brass)" stroke-width="3" />
  <text x="256" y="119" text-anchor="middle" fill="#fef08a" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="29" font-weight="900" letter-spacing="9">M F C</text>

  <rect x="128" y="364" width="256" height="34" rx="6" fill="#0d060a" stroke="#f43f5e" stroke-width="2.2" />
  <text x="256" y="386" text-anchor="middle" fill="#fecdd3" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="13" font-weight="700" letter-spacing="2">MARINE FEDERATION CORPS</text>
  <text x="256" y="422" text-anchor="middle" fill="#fde047" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="11.5" font-weight="700" letter-spacing="1.8">1ST BRIGADE • EST. 2146</text>
</svg>`
  },

  // 5. IGAL — InterGalactic Academy of Learning
  {
    slug: 'igal-seal',
    title: 'IGAL — InterGalactic Academy of Learning Official Seal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="InterGalactic Academy of Learning Official Seal">
  <defs>
    <radialGradient id="igal-bg" cx="50%" cy="45%" r="58%">
      <stop offset="0%" stop-color="#064e3b" />
      <stop offset="65%" stop-color="#052e2b" />
      <stop offset="100%" stop-color="#04131a" />
    </radialGradient>
    <linearGradient id="igal-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="50%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#b45309" />
    </linearGradient>
    ${circularRimDefs('igal', 202)}
  </defs>

  <!-- Outer Academic Medallion -->
  <circle cx="256" cy="256" r="242" fill="url(#igal-bg)" stroke="url(#igal-gold)" stroke-width="10" />
  <circle cx="256" cy="256" r="228" fill="none" stroke="#34d399" stroke-width="2.2" stroke-opacity="0.65" />
  <circle cx="256" cy="256" r="176" fill="#04191e" stroke="url(#igal-gold)" stroke-width="4" />
  <g>${degreeTicks(256, 256, 168, 175, 60, '#34d399')}</g>

  <!-- Rim Inscriptions -->
  <text fill="#fef3c7" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="16" font-weight="800" letter-spacing="2.7">
    <textPath href="#igal-top-arc" startOffset="50%" text-anchor="middle">INTERGALACTIC ACADEMY OF LEARNING</textPath>
  </text>
  <text fill="#6ee7b7" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="15.5" font-weight="700" letter-spacing="3.5">
    <textPath href="#igal-bot-arc" startOffset="50%" text-anchor="middle">EARTH • AWMONEE • EST. 2189</textPath>
  </text>

  <!-- Atomic & Astrolabe Knowledge Rings -->
  <g fill="none" stroke-width="2.2">
    <ellipse cx="256" cy="222" rx="92" ry="32" transform="rotate(-30 256 222)" stroke="#34d399" stroke-opacity="0.85" />
    <ellipse cx="256" cy="222" rx="92" ry="32" transform="rotate(30 256 222)" stroke="#34d399" stroke-opacity="0.85" />
    <ellipse cx="256" cy="222" rx="92" ry="32" transform="rotate(90 256 222)" stroke="url(#igal-gold)" stroke-opacity="0.9" />
  </g>

  <!-- Torch / Flame of Universal Enlightenment -->
  <path d="M 256,144 C 276,170 280,194 256,214 C 232,194 236,170 256,144 Z" fill="#fde047" />
  <path d="M 256,162 C 266,178 268,192 256,206 C 244,192 246,178 256,162 Z" fill="#ffffff" opacity="0.85" />
  <rect x="249" y="214" width="14" height="58" rx="3" fill="url(#igal-gold)" />

  <!-- Open Illuminated Codex / Book at Base -->
  <path d="M 164,296 Q 210,276 256,294 Q 302,276 348,296 L 336,334 Q 296,318 256,334 Q 216,318 176,334 Z" fill="#ecfdf5" stroke="url(#igal-gold)" stroke-width="3" stroke-linejoin="round" />
  <line x1="256" y1="294" x2="256" y2="334" stroke="#b45309" stroke-width="3" />

  <!-- IGAL Plinth Banner -->
  <rect x="174" y="344" width="164" height="40" rx="8" fill="#052e2b" stroke="url(#igal-gold)" stroke-width="3" />
  <text x="256" y="371" text-anchor="middle" fill="#fef08a" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="25" font-weight="900" letter-spacing="8">IGAL</text>
</svg>`
  },

  // 6. CSEP — Council for Social, Economic, and Political Studies
  {
    slug: 'csep-seal',
    title: 'CSEP — Council for Social, Economic, and Political Studies Seal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Council for Social, Economic, and Political Studies Seal">
  <defs>
    <radialGradient id="csep-bg" cx="50%" cy="46%" r="58%">
      <stop offset="0%" stop-color="#134e4a" />
      <stop offset="65%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#060b16" />
    </radialGradient>
    <linearGradient id="csep-silver" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc" />
      <stop offset="50%" stop-color="#cbd5e1" />
      <stop offset="100%" stop-color="#64748b" />
    </linearGradient>
    ${circularRimDefs('csep', 202)}
  </defs>

  <!-- Outer Diplomatic Council Seal -->
  <circle cx="256" cy="256" r="242" fill="url(#csep-bg)" stroke="url(#csep-silver)" stroke-width="10" />
  <circle cx="256" cy="256" r="228" fill="none" stroke="#2dd4bf" stroke-width="2.2" stroke-opacity="0.65" />
  <circle cx="256" cy="256" r="176" fill="#07131c" stroke="#2dd4bf" stroke-width="3.5" />
  <g>${degreeTicks(256, 256, 168, 175, 48, '#99f6e4')}</g>

  <!-- Rim Inscriptions -->
  <text fill="#f1f5f9" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="13.5" font-weight="800" letter-spacing="1.8">
    <textPath href="#csep-top-arc" startOffset="50%" text-anchor="middle">SOCIAL • ECONOMIC • POLITICAL STUDIES</textPath>
  </text>
  <text fill="#5eead4" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="15" font-weight="700" letter-spacing="2.8">
    <textPath href="#csep-bot-arc" startOffset="50%" text-anchor="middle">DIPLOMACY &amp; HOMEWORLD PROTECTION</textPath>
  </text>

  <!-- Three Interlocking Triad Rings (Social, Economic, Political) -->
  <g fill="none" stroke-width="5">
    <circle cx="256" cy="204" r="52" stroke="#2dd4bf" />
    <circle cx="218" cy="268" r="52" stroke="#fbbf24" />
    <circle cx="294" cy="268" r="52" stroke="#60a5fa" />
  </g>
  <!-- Protected Homeworld Core -->
  <circle cx="256" cy="246" r="22" fill="#0f766e" stroke="#f8fafc" stroke-width="2.5" />
  <path d="M 244,238 Q 256,228 270,242" fill="none" stroke="#a7f3d0" stroke-width="2.5" stroke-linecap="round" />

  <!-- CSEP Diplomatic Title Plate -->
  <rect x="172" y="340" width="168" height="40" rx="8" fill="#091924" stroke="url(#csep-silver)" stroke-width="3" />
  <text x="256" y="367" text-anchor="middle" fill="#f8fafc" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="25" font-weight="900" letter-spacing="8">CSEP</text>
</svg>`
  },

  // 7. CCOP — Canonical Silver Anodized Equilateral Triangle Patch!
  {
    slug: 'ccop-patch',
    title: 'CCOP — Council for Clandestine Operations on Planets Silver Anodized Triangle Patch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="CCOP Silver Anodized Triangle Patch with Galactic Script">
  <defs>
    <linearGradient id="ccop-anodized" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc" />
      <stop offset="28%" stop-color="#cbd5e1" />
      <stop offset="52%" stop-color="#64748b" />
      <stop offset="78%" stop-color="#e2e8f0" />
      <stop offset="100%" stop-color="#475569" />
    </linearGradient>
    <linearGradient id="ccop-core" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e293b" />
      <stop offset="55%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#020617" />
    </linearGradient>
  </defs>

  <!-- Canonical Outer Brushed Silver Anodized Triangle -->
  <polygon points="256,34 476,442 36,442" fill="url(#ccop-anodized)" stroke="#f8fafc" stroke-width="5" stroke-linejoin="round" />
  <!-- Beveled Inner Recess -->
  <polygon points="256,66 448,424 64,424" fill="url(#ccop-core)" stroke="#94a3b8" stroke-width="4" stroke-linejoin="round" />
  <polygon points="256,90 426,410 86,410" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-opacity="0.55" stroke-linejoin="round" />

  <!-- Subtle Brushed Metallic Sheen Lines -->
  <g stroke="#e2e8f0" stroke-opacity="0.08" stroke-width="2">
    <line x1="160" y1="220" x2="310" y2="370" />
    <line x1="190" y1="180" x2="360" y2="350" />
    <line x1="130" y1="270" x2="270" y2="410" />
  </g>

  <!-- Shadowed Planet & Clandestine Overwatch Eye / Silenced Crosshair -->
  <circle cx="256" cy="264" r="50" fill="#090d16" stroke="#cbd5e1" stroke-width="3" />
  <!-- Eclipse Crescent -->
  <path d="M 241,217 A 48,48 0 1,0 241,311 A 38,44 0 1,1 241,217 Z" fill="#38bdf8" opacity="0.7" />
  <!-- Precision Reticle -->
  <line x1="192" y1="264" x2="320" y2="264" stroke="#e2e8f0" stroke-width="1.8" stroke-opacity="0.75" />
  <line x1="256" y1="200" x2="256" y2="328" stroke="#e2e8f0" stroke-width="1.8" stroke-opacity="0.75" />
  <circle cx="256" cy="264" r="13" fill="none" stroke="#f8fafc" stroke-width="2.5" />
  <circle cx="256" cy="264" r="4" fill="#38bdf8" />

  <!-- Geometric Galactic Script Glyphs Above -->
  <g stroke="#cbd5e1" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <!-- Galactic Script C-C-O-P Rune Sequence -->
    <path d="M 226,178 L 216,186 L 226,194" />
    <path d="M 244,178 L 234,186 L 244,194 M 239,186 H 247" />
    <polygon points="262,177 271,186 262,195 253,186" />
    <path d="M 281,194 V 178 H 292 L 287,186 H 281" />
  </g>

  <!-- Anodized Nameplate Emblazoned with CCOP -->
  <polygon points="132,334 380,334 398,382 114,382" fill="url(#ccop-anodized)" stroke="#0f172a" stroke-width="2.5" />
  <text x="256" y="369" text-anchor="middle" fill="#090d16" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="33" font-weight="900" letter-spacing="11">CCOP</text>

  <text x="256" y="403" text-anchor="middle" fill="#94a3b8" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="12" font-weight="700" letter-spacing="2.8">CLANDESTINE OPERATIONS • 2158</text>
</svg>`
  },

  // 8. IGTA — InterGalactic Trade Authority (Courant / Dit Hexagonal Seal)
  {
    slug: 'igta-seal',
    title: 'IGTA — InterGalactic Trade Authority Hexagonal Seal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="InterGalactic Trade Authority Hexagonal Seal">
  <defs>
    <linearGradient id="igta-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2e1065" />
      <stop offset="55%" stop-color="#14112f" />
      <stop offset="100%" stop-color="#070814" />
    </linearGradient>
    <linearGradient id="igta-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="50%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#b45309" />
    </linearGradient>
  </defs>

  <!-- Hexagonal Platinum/Gold Courant Slug Silhouette -->
  <polygon points="256,24 458,140 458,372 256,488 54,372 54,140" fill="url(#igta-bg)" stroke="url(#igta-gold)" stroke-width="11" stroke-linejoin="round" />
  <polygon points="256,48 436,152 436,360 256,464 76,360 76,152" fill="none" stroke="#c084fc" stroke-width="2.2" stroke-opacity="0.65" />

  <!-- Counter-Rotating Interstellar Trade Orbit Arrows -->
  <path d="M 142,240 A 114,114 0 0,1 362,198" fill="none" stroke="url(#igta-gold)" stroke-width="5" stroke-linecap="round" />
  <polygon points="370,210 348,198 366,184" fill="#fde047" />
  <path d="M 370,264 A 114,114 0 0,1 150,306" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round" />
  <polygon points="142,294 164,306 146,320" fill="#38bdf8" />

  <!-- Central Courant Crystal & Dit (Đ) Monogram -->
  <polygon points="256,152 316,204 316,292 256,344 196,292 196,204" fill="#0d0b21" stroke="url(#igta-gold)" stroke-width="4" />
  <text x="256" y="274" text-anchor="middle" fill="#fef08a" font-family="'Orbitron', 'Georgia', serif" font-size="78" font-weight="900">Đ</text>

  <!-- Top & Bottom IGTA Plates -->
  <rect x="170" y="84" width="172" height="42" rx="7" fill="#090818" stroke="url(#igta-gold)" stroke-width="3" />
  <text x="256" y="114" text-anchor="middle" fill="#fef08a" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="27" font-weight="900" letter-spacing="8">IGTA</text>

  <rect x="116" y="362" width="280" height="32" rx="6" fill="#090818" stroke="#c084fc" stroke-width="2" />
  <text x="256" y="383" text-anchor="middle" fill="#e9d5ff" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="11.5" font-weight="700" letter-spacing="1.4">INTERGALACTIC TRADE AUTHORITY</text>
  <text x="256" y="414" text-anchor="middle" fill="#fde047" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="11" font-weight="700" letter-spacing="1.8">COURANT • DIT EXCHANGE</text>
</svg>`
  },

  // 9. IGEF — Inter-Galactic Expeditionary Force
  {
    slug: 'igef-seal',
    title: 'IGEF — Inter-Galactic Expeditionary Force Crest',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Inter-Galactic Expeditionary Force Crest">
  <defs>
    <radialGradient id="igef-bg" cx="50%" cy="42%" r="60%">
      <stop offset="0%" stop-color="#1e1b4b" />
      <stop offset="60%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#030712" />
    </radialGradient>
    <linearGradient id="igef-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#e0f2fe" />
      <stop offset="50%" stop-color="#38bdf8" />
      <stop offset="100%" stop-color="#1d4ed8" />
    </linearGradient>
    ${circularRimDefs('igef', 202)}
  </defs>

  <!-- Outer Expeditionary Medallion -->
  <circle cx="256" cy="256" r="242" fill="url(#igef-bg)" stroke="url(#igef-cyan)" stroke-width="10" />
  <circle cx="256" cy="256" r="228" fill="none" stroke="#fbbf24" stroke-width="2" stroke-opacity="0.65" />
  <circle cx="256" cy="256" r="176" fill="#050918" stroke="url(#igef-cyan)" stroke-width="3.5" />
  <g>${degreeTicks(256, 256, 168, 175, 72, '#38bdf8')}</g>

  <!-- Rim Inscriptions -->
  <text fill="#e0f2fe" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="14.5" font-weight="800" letter-spacing="2">
    <textPath href="#igef-top-arc" startOffset="50%" text-anchor="middle">INTER-GALACTIC EXPEDITIONARY FORCE</textPath>
  </text>
  <text fill="#fde047" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="14.5" font-weight="700" letter-spacing="2.8">
    <textPath href="#igef-bot-arc" startOffset="50%" text-anchor="middle">EXPLORATION • RESEARCH • 40 VESSELS</textPath>
  </text>

  <!-- Deep-Space Horizon & Survey Arc -->
  <path d="M 102,298 Q 256,238 410,298" fill="none" stroke="#6366f1" stroke-width="3" />
  <path d="M 122,320 Q 256,268 390,320" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-opacity="0.6" />

  <!-- 8-Pointed Explorer Compass Rose -->
  <polygon points="${starPolygon(256, 226, 98, 22, 4, -90)}" fill="url(#igef-cyan)" stroke="#f8fafc" stroke-width="2" />
  <polygon points="${starPolygon(256, 226, 62, 16, 4, -45)}" fill="#fbbf24" opacity="0.92" />
  <circle cx="256" cy="226" r="14" fill="#050918" stroke="#fde047" stroke-width="3" />
  <circle cx="256" cy="226" r="5" fill="#38bdf8" />

  <!-- IGEF Nameplate -->
  <rect x="172" y="338" width="168" height="40" rx="8" fill="#091026" stroke="url(#igef-cyan)" stroke-width="3" />
  <text x="256" y="365" text-anchor="middle" fill="#ffffff" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="25" font-weight="900" letter-spacing="8">IGEF</text>
</svg>`
  },

  // 10. 42ND SQUAD — Contact Society / Joint IGEF & CSEP Special Forces
  {
    slug: 'squad42-patch',
    title: '42nd Contact Squad — Second Sphere Special Forces Patch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="PSF 42nd Contact Squad Special Forces Patch">
  <defs>
    <linearGradient id="sq42-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e1b4b" />
      <stop offset="50%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#3b0764" />
    </linearGradient>
    <linearGradient id="sq42-rim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#22d3ee" />
      <stop offset="50%" stop-color="#f472b6" />
      <stop offset="100%" stop-color="#fbbf24" />
    </linearGradient>
  </defs>

  <!-- Tactical Special-Forces Lozenge Shield -->
  <polygon points="256,22 466,148 424,386 256,490 88,386 46,148" fill="url(#sq42-bg)" stroke="url(#sq42-rim)" stroke-width="10" stroke-linejoin="round" />
  <polygon points="256,44 446,158 408,374 256,468 104,374 66,158" fill="none" stroke="#e2e8f0" stroke-width="2" stroke-opacity="0.45" />

  <!-- Top Unit Scroll -->
  <rect x="128" y="102" width="256" height="36" rx="6" fill="#070a18" stroke="#22d3ee" stroke-width="2.2" />
  <text x="256" y="126" text-anchor="middle" fill="#67e8f9" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="16" font-weight="700" letter-spacing="3.5">CONTACT SQUAD</text>

  <!-- Overlapping First Sphere (Cyan) & Second Sphere (Magenta/Gold) -->
  <circle cx="206" cy="256" r="72" fill="#082f49" fill-opacity="0.6" stroke="#22d3ee" stroke-width="4" />
  <circle cx="298" cy="256" r="88" fill="#4a044e" fill-opacity="0.55" stroke="#f472b6" stroke-width="4" stroke-dasharray="12 5" />

  <!-- Recon Lightning / Delta Vector Flash -->
  <polygon points="146,318 274,174 256,240 366,192 238,338 256,272" fill="#fde047" opacity="0.28" />

  <!-- Bold Stencil 42 Centerpiece -->
  <text x="256" y="286" text-anchor="middle" fill="#ffffff" stroke="#090d1a" stroke-width="4" paint-order="stroke" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="88" font-weight="900" letter-spacing="4">42</text>

  <!-- Lower IGEF / CSEP Joint Command Tab -->
  <rect x="132" y="366" width="248" height="36" rx="6" fill="#070a18" stroke="#f472b6" stroke-width="2.2" />
  <text x="256" y="389" text-anchor="middle" fill="#fbcfe8" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="14" font-weight="700" letter-spacing="2.8">IGEF • CSEP • EST. 2214</text>
</svg>`
  }
];

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 512, height: 512 },
    deviceScaleFactor: 2 // Renders 1024x1024 crisp retina PNGs with alpha channel
  });
  const page = await context.newPage();

  for (const spec of PATCH_SPECS) {
    const svgFile = `${spec.slug}.svg`;
    const pngFile = `${spec.slug}.png`;
    const srcSvgPath = path.join(srcPatchesDir, svgFile);
    const srcPngPath = path.join(srcPatchesDir, pngFile);

    fs.writeFileSync(srcSvgPath, spec.svg.trim() + '\n', 'utf8');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@700;800;900&family=Share+Tech+Mono&display=swap" rel="stylesheet">
  <style>
    html, body { margin: 0; padding: 0; width: 512px; height: 512px; background: transparent; overflow: hidden; }
    svg { display: block; width: 512px; height: 512px; }
  </style>
</head>
<body>${spec.svg}</body>
</html>`;

    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve()));
    await page.screenshot({
      path: srcPngPath,
      omitBackground: true
    });

    fs.copyFileSync(srcSvgPath, path.join(enginePatchesDir, svgFile));
    fs.copyFileSync(srcPngPath, path.join(enginePatchesDir, pngFile));
    console.log(`Generated ${svgFile} + transparent 1024x1024 ${pngFile}`);
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
