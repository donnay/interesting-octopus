import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcOccDir = path.join(rootDir, 'src/assets/images/occupations');
const engineOccDir = path.join(rootDir, 'engine/public/images/occupations');

fs.mkdirSync(srcOccDir, { recursive: true });
fs.mkdirSync(engineOccDir, { recursive: true });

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

function circularRimDefs(idPrefix, rText = 202) {
  return `
    <path id="${idPrefix}-top-arc" d="M ${256 - rText},256 A ${rText},${rText} 0 1,1 ${256 + rText},256" fill="none" />
    <path id="${idPrefix}-bot-arc" d="M ${256 - (rText + 6)},256 A ${rText + 6},${rText + 6} 0 0,0 ${256 + (rText + 6)},256" fill="none" />
  `;
}

function gearPolygon(cx, cy, teeth = 12, rOuter = 122, rRoot = 102) {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.68;
    const a4 = a0 + step * 0.82;
    pts.push(`${(cx + Math.cos(a0) * rRoot).toFixed(1)},${(cy + Math.sin(a0) * rRoot).toFixed(1)}`);
    pts.push(`${(cx + Math.cos(a1) * rOuter).toFixed(1)},${(cy + Math.sin(a1) * rOuter).toFixed(1)}`);
    pts.push(`${(cx + Math.cos(a2) * rOuter).toFixed(1)},${(cy + Math.sin(a2) * rOuter).toFixed(1)}`);
    pts.push(`${(cx + Math.cos(a3) * rRoot).toFixed(1)},${(cy + Math.sin(a3) * rRoot).toFixed(1)}`);
    pts.push(`${(cx + Math.cos(a4) * rRoot).toFixed(1)},${(cy + Math.sin(a4) * rRoot).toFixed(1)}`);
  }
  return pts.join(' ');
}

const LOGO_SPECS = [
  // 1. Bounty Hunters — Bounty Hunter Congregations
  {
    slug: 'bounty-hunters',
    title: 'Bounty Hunter Congregations — Dead or Alive Crest',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Bounty Hunter Congregations Crest">
  <defs>
    <linearGradient id="bh-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#27121b" />
      <stop offset="55%" stop-color="#111827" />
      <stop offset="100%" stop-color="#050811" />
    </linearGradient>
    <linearGradient id="bh-amber" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="50%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#9a3412" />
    </linearGradient>
  </defs>

  <!-- Angular Tracker Shield -->
  <polygon points="256,22 456,112 430,356 256,490 82,356 56,112" fill="url(#bh-bg)" stroke="url(#bh-amber)" stroke-width="10" stroke-linejoin="round" />
  <polygon points="256,44 436,125 412,344 256,466 100,344 76,125" fill="none" stroke="#f43f5e" stroke-width="2.2" stroke-opacity="0.7" />

  <!-- Top Header Plate -->
  <polygon points="100,108 412,108 398,152 114,152" fill="#090d16" stroke="url(#bh-amber)" stroke-width="2.5" />
  <text x="256" y="137" text-anchor="middle" fill="#fef08a" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="18" font-weight="900" letter-spacing="3">BOUNTY HUNTERS</text>

  <!-- Precision Target Reticle -->
  <circle cx="256" cy="258" r="94" fill="#090d16" stroke="#f43f5e" stroke-width="4" />
  <circle cx="256" cy="258" r="68" fill="none" stroke="#fbbf24" stroke-width="2" stroke-dasharray="10 6" />
  <circle cx="256" cy="258" r="34" fill="none" stroke="#f43f5e" stroke-width="2.5" />
  <g stroke="#f8fafc" stroke-width="3" stroke-linecap="round">
    <line x1="146" y1="258" x2="210" y2="258" />
    <line x1="302" y1="258" x2="366" y2="258" />
    <line x1="256" y1="150" x2="256" y2="212" />
    <line x1="256" y1="304" x2="256" y2="366" />
  </g>

  <!-- Diagonal Stun-Rifle Barrel & Dit Bounty Mark -->
  <g transform="rotate(-32 256 258)">
    <rect x="138" y="250" width="236" height="14" rx="4" fill="#cbd5e1" stroke="#0f172a" stroke-width="2" />
    <rect x="164" y="242" width="56" height="8" rx="2" fill="#38bdf8" />
    <rect x="334" y="247" width="32" height="20" rx="3" fill="url(#bh-amber)" />
  </g>
  <circle cx="256" cy="258" r="22" fill="#1f121d" stroke="url(#bh-amber)" stroke-width="3" />
  <text x="256" y="269" text-anchor="middle" fill="#fef08a" font-family="'Orbitron', serif" font-size="30" font-weight="900">Đ</text>

  <!-- Three Congregation Chevrons (Ruthless • Professional • Adventurous) -->
  <g fill="none" stroke="url(#bh-amber)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="220,374 256,392 292,374" />
    <polyline points="232,390 256,404 280,390" stroke="#f43f5e" />
  </g>

  <rect x="120" y="408" width="272" height="28" rx="5" fill="#090d16" stroke="#f43f5e" stroke-width="1.8" />
  <text x="256" y="426" text-anchor="middle" fill="#fecdd3" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="10.5" font-weight="700" letter-spacing="1.4">DEAD OR ALIVE • CONGREGATIONS</text>
</svg>`
  },

  // 2. Stevin Trading Guild — Remastered Canonical Swallowtail Pennant (from Stevin.webp)
  {
    slug: 'stevin-guild',
    title: 'The Stevin Trading Guild — Remastered Canonical Pennant (Est. 2172)',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Logo of the Stevin Trading Guild">
  <defs>
    <linearGradient id="stevin-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef3c7" />
      <stop offset="50%" stop-color="#eab308" />
      <stop offset="100%" stop-color="#92400e" />
    </linearGradient>
    <linearGradient id="stevin-blade" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#f8fafc" />
      <stop offset="50%" stop-color="#cbd5e1" />
      <stop offset="100%" stop-color="#64748b" />
    </linearGradient>
    <clipPath id="stevin-pennant-clip">
      <polygon points="62,48 450,48 370,486 256,368 142,486" />
    </clipPath>
  </defs>

  <!-- Canonical Backing Frame Accent -->
  <rect x="116" y="18" width="280" height="472" rx="6" fill="#090d16" fill-opacity="0.88" stroke="#475569" stroke-width="3" />

  <!-- Canonical Banded Swallowtail Pennant Field -->
  <g clip-path="url(#stevin-pennant-clip)">
    <rect x="50" y="48" width="412" height="74" fill="#f1f5f9" />
    <rect x="50" y="122" width="412" height="44" fill="#cbd5e1" />
    <rect x="50" y="166" width="412" height="44" fill="#94a3b8" />
    <rect x="50" y="210" width="412" height="44" fill="#64748b" />
    <rect x="50" y="254" width="412" height="44" fill="#334155" />
    <rect x="50" y="298" width="412" height="52" fill="#1e293b" />
    <rect x="50" y="350" width="412" height="150" fill="#090d16" />
  </g>

  <!-- Crisp Metallic Pennant Border -->
  <polygon points="62,48 450,48 370,486 256,368 142,486" fill="none" stroke="url(#stevin-gold)" stroke-width="9" stroke-linejoin="round" />
  <polygon points="74,58 438,58 363,466 256,354 149,466" fill="none" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round" />

  <!-- Canonical Bold Serif STEVIN Banner Header -->
  <text x="256" y="112" text-anchor="middle" fill="#090d16" font-family="'Georgia', 'Times New Roman', serif" font-size="64" font-weight="900" letter-spacing="4">STEVIN</text>

  <!-- Canonical Carakuss World Globe (Upper-Left of Center) -->
  <circle cx="218" cy="196" r="46" fill="#f8fafc" stroke="#0f172a" stroke-width="4.5" />
  <path d="M 194,162 C 208,168 214,180 202,192 C 190,202 198,218 214,224 C 228,230 242,216 248,202 C 254,188 242,172 228,166 Z" fill="#1e293b" />
  <path d="M 178,192 C 186,196 190,208 184,216 C 178,210 175,200 178,192 Z" fill="#1e293b" />
  <circle cx="218" cy="196" r="46" fill="none" stroke="url(#stevin-gold)" stroke-width="2" />

  <!-- Canonical Crossed Cup-Hilt Rapiers -->
  <!-- Rapier 1: Bottom-Left Hilt to Upper-Right Tip -->
  <g stroke-linecap="round">
    <polygon points="208,274 396,136 215,282" fill="url(#stevin-blade)" stroke="#0f172a" stroke-width="2" />
    <path d="M 184,262 A 28,28 0 0,1 226,300 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="3.5" />
    <line x1="178" y1="292" x2="218" y2="256" stroke="url(#stevin-gold)" stroke-width="5" />
    <line x1="196" y1="286" x2="170" y2="306" stroke="#f8fafc" stroke-width="8" />
    <circle cx="167" cy="308" r="6" fill="url(#stevin-gold)" stroke="#0f172a" stroke-width="2" />
  </g>

  <!-- Rapier 2: Bottom-Right Hilt to Upper-Center-Left Tip -->
  <g stroke-linecap="round">
    <polygon points="306,294 234,116 297,298" fill="url(#stevin-blade)" stroke="#0f172a" stroke-width="2" />
    <path d="M 276,308 A 28,28 0 0,1 332,292 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="3.5" />
    <line x1="274" y1="308" x2="334" y2="290" stroke="url(#stevin-gold)" stroke-width="5" />
    <line x1="306" y1="302" x2="320" y2="338" stroke="#f8fafc" stroke-width="8" />
    <circle cx="322" cy="342" r="6" fill="url(#stevin-gold)" stroke="#0f172a" stroke-width="2" />
  </g>

  <!-- Canonical Twin Wave-Ribbons & Stacked Central Diamonds -->
  <path d="M 156,356 C 184,312 224,312 248,348 C 224,332 190,334 156,356 Z" fill="#f8fafc" />
  <path d="M 264,348 C 292,384 332,382 362,342 C 334,362 296,362 264,348 Z" fill="#f8fafc" />
  <polygon points="256,316 266,334 256,352 246,334" fill="url(#stevin-gold)" />
  <polygon points="256,354 265,370 256,386 247,370" fill="#f8fafc" />

  <!-- Subtle Guild Charter Stamp -->
  <rect x="162" y="458" width="188" height="24" rx="4" fill="#090d16" stroke="url(#stevin-gold)" stroke-width="2" />
  <text x="256" y="474" text-anchor="middle" fill="#fde047" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="10.5" font-weight="700" letter-spacing="1.4">CARAKUSS • EST. 2172</text>
</svg>`
  },

  // 3. Jjaro Chaendlers / Merchantiles — Remastered Canonical Gravity-Well Seal (from Jjaro.webp)
  {
    slug: 'jjaro-guild',
    title: 'Jjaro Merchantiles Chaendler Seal (Est. 2201)',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Logo of the Jjaro Chaendlers Guild">
  <defs>
    <radialGradient id="jjaro-bg" cx="50%" cy="42%" r="58%">
      <stop offset="0%" stop-color="#172554" />
      <stop offset="65%" stop-color="#0b132b" />
      <stop offset="100%" stop-color="#050814" />
    </radialGradient>
    <linearGradient id="jjaro-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="50%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#b45309" />
    </linearGradient>
    <path id="jjaro-arc" d="M 126,184 A 144,144 0 0,1 386,184" fill="none" />
  </defs>

  <!-- Canonical Outer Circular Medallion with Side Notched Flanges -->
  <circle cx="256" cy="232" r="206" fill="#050814" stroke="url(#jjaro-gold)" stroke-width="9" />
  <circle cx="256" cy="232" r="188" fill="url(#jjaro-bg)" stroke="#38bdf8" stroke-width="2.5" stroke-opacity="0.7" />
  <!-- Canonical Left & Right Bold Flanges -->
  <path d="M 68,148 L 96,174 V 290 L 68,316 A 196,196 0 0,1 68,148 Z" fill="url(#jjaro-gold)" opacity="0.9" />
  <path d="M 444,148 L 416,174 V 290 L 444,316 A 196,196 0 0,0 444,148 Z" fill="url(#jjaro-gold)" opacity="0.9" />

  <!-- Canonical Arched JJARO Title -->
  <text fill="#f8fafc" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="48" font-weight="900" letter-spacing="10">
    <textPath href="#jjaro-arc" startOffset="50%" text-anchor="middle">JJARO</textPath>
  </text>

  <!-- Canonical Perspective 3D Delta-Warp Gravitic Grid & Funnel -->
  <g stroke="#38bdf8" stroke-width="1.8" fill="none">
    <!-- Trapezoid Warp Grid Plane -->
    <polygon points="154,196 358,196 404,316 108,316" fill="#071026" fill-opacity="0.9" stroke="#67e8f9" stroke-width="2.5" />
    <!-- Grid Latitude Curves Warping Downward -->
    <path d="M 144,222 Q 256,238 368,222" />
    <path d="M 132,250 Q 256,282 380,250" />
    <path d="M 120,282 Q 256,314 392,282" />
    <!-- Grid Longitude Rays Converging Toward Gravity Well -->
    <line x1="188" y1="196" x2="146" y2="316" />
    <line x1="222" y1="196" x2="202" y2="316" />
    <line x1="256" y1="196" x2="256" y2="348" />
    <line x1="290" y1="196" x2="310" y2="316" />
    <line x1="324" y1="196" x2="366" y2="316" />
    <!-- Concentric Gravity-Well Rings & Lower Funnel Stem -->
    <ellipse cx="256" cy="264" rx="92" ry="30" stroke="#7dd3fc" />
    <ellipse cx="256" cy="266" rx="58" ry="20" fill="#020617" stroke="#fde047" stroke-width="2.2" />
    <path d="M 226,316 L 236,348 H 276 L 286,316" fill="#071026" stroke="#38bdf8" stroke-width="2" />
    <line x1="246" y1="316" x2="248" y2="348" />
    <line x1="266" y1="316" x2="264" y2="348" />
  </g>

  <!-- Canonical Earth Globe Hovering Over the Delta-Warp Well -->
  <circle cx="256" cy="198" r="56" fill="#e0f2fe" stroke="#0f172a" stroke-width="4" />
  <path d="M 222,160 C 242,156 254,172 246,188 C 238,204 248,216 234,234 C 216,226 206,204 210,182 Z" fill="#0f172a" />
  <path d="M 268,158 C 288,164 300,184 294,206 C 286,218 272,212 266,198 C 260,184 260,168 268,158 Z" fill="#0f172a" />
  <circle cx="274" cy="224" r="7" fill="#0f172a" />
  <circle cx="256" cy="198" r="56" fill="none" stroke="url(#jjaro-gold)" stroke-width="2.5" />

  <!-- Canonical Curved MERCHANTILES Scroll Ribbon -->
  <path d="M 134,352 Q 256,326 378,352 L 368,388 Q 256,364 144,388 Z" fill="#fef3c7" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round" />
  <rect x="118" y="356" width="24" height="36" rx="6" fill="#fde68a" stroke="#0f172a" stroke-width="3" />
  <rect x="370" y="356" width="24" height="36" rx="6" fill="#fde68a" stroke="#0f172a" stroke-width="3" />
  <text x="256" y="372" text-anchor="middle" fill="#090d16" font-family="'Share Tech Mono', 'Arial Narrow', sans-serif" font-size="22" font-weight="900" letter-spacing="2.5">MERCHANTILES</text>

  <!-- Canonical Lower CHAENDLER Rectangular Plaque -->
  <rect x="110" y="394" width="292" height="88" rx="6" fill="#050814" stroke="url(#jjaro-gold)" stroke-width="4" />
  <rect x="122" y="406" width="268" height="48" rx="3" fill="#f8fafc" />
  <text x="256" y="439" text-anchor="middle" fill="#050814" font-family="'Orbitron', 'Arial Narrow', sans-serif" font-size="25" font-weight="900" letter-spacing="2.5">CHAENDLER</text>
  <text x="256" y="471" text-anchor="middle" fill="#7dd3fc" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="9.8" font-weight="700" letter-spacing="1.1">EARTH • EST. 2201 • ON TIME OR FREE</text>
</svg>`
  },

  // 4. Ch'chien Wa Bow Guild — Second Sphere Mardasharu Express Cruiser Guild
  {
    slug: 'chchen-wbow-guild',
    title: "Ch'chien Wa Bow Guild — Second Sphere Express Cruisers Crest",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Logo of the Ch'chien Wa Bow Trading Guild">
  <defs>
    <radialGradient id="cwb-bg" cx="50%" cy="45%" r="58%">
      <stop offset="0%" stop-color="#4c0519" />
      <stop offset="62%" stop-color="#1e1b4b" />
      <stop offset="100%" stop-color="#070614" />
    </radialGradient>
    <linearGradient id="cwb-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="48%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#92400e" />
    </linearGradient>
    <linearGradient id="cwb-ship" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="55%" stop-color="#bae6fd" />
      <stop offset="100%" stop-color="#0284c7" />
    </linearGradient>
    ${circularRimDefs('cwb', 202)}
  </defs>

  <!-- Outer Aristocratic Second Sphere Medallion -->
  <circle cx="256" cy="256" r="242" fill="url(#cwb-bg)" stroke="url(#cwb-gold)" stroke-width="10" />
  <circle cx="256" cy="256" r="228" fill="none" stroke="#fb7185" stroke-width="2.2" stroke-opacity="0.7" />
  <circle cx="256" cy="256" r="176" fill="#090718" stroke="url(#cwb-gold)" stroke-width="4" />
  <g>${degreeTicks(256, 256, 168, 175, 72, '#fde047')}</g>

  <!-- Rim Inscriptions -->
  <text fill="#fef3c7" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="18.5" font-weight="800" letter-spacing="3.6">
    <textPath href="#cwb-top-arc" startOffset="50%" text-anchor="middle">CH'CHIEN WA BOW GUILD</textPath>
  </text>
  <text fill="#fda4af" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="14.5" font-weight="700" letter-spacing="2.8">
    <textPath href="#cwb-bot-arc" startOffset="50%" text-anchor="middle">MARDASHARU • SECOND SPHERE EXPRESS</textPath>
  </text>

  <!-- Anthrani Precision Astrolabe Navigation Rings -->
  <g fill="none" stroke-width="2.4">
    <ellipse cx="256" cy="248" rx="134" ry="44" transform="rotate(-28 256 248)" stroke="#38bdf8" stroke-opacity="0.85" />
    <ellipse cx="256" cy="248" rx="134" ry="44" transform="rotate(28 256 248)" stroke="url(#cwb-gold)" stroke-opacity="0.9" />
    <circle cx="256" cy="248" r="96" stroke="#fb7185" stroke-width="1.6" stroke-dasharray="6 5" />
  </g>

  <!-- Sleek High-Velocity Express Cruiser Dart -->
  <polygon points="256,112 312,306 256,272 200,306" fill="url(#cwb-ship)" stroke="#f8fafc" stroke-width="2.5" stroke-linejoin="round" />
  <polygon points="256,128 286,286 256,264" fill="#38bdf8" opacity="0.65" />
  <!--Swept Forward Canards -->
  <polygon points="222,232 162,276 210,268" fill="url(#cwb-gold)" />
  <polygon points="290,232 350,276 302,268" fill="url(#cwb-gold)" />
  <!-- Delta-Warp Thruster Plume -->
  <polygon points="244,278 256,338 268,278" fill="#38bdf8" />

  <!-- Guild Honour Plaque -->
  <rect x="138" y="340" width="236" height="36" rx="7" fill="#16091d" stroke="url(#cwb-gold)" stroke-width="2.8" />
  <text x="256" y="363" text-anchor="middle" fill="#fef08a" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="12.5" font-weight="700" letter-spacing="1.6">ANTHRANI NAV • D-WARP</text>
</svg>`
  },

  // 5. United Exploration League (UEL) — Remastered Canonical Star-Delta & Orbital Swoosh (from UEL.webp)
  {
    slug: 'uel-league',
    title: 'United Exploration League (UEL) — Remastered Canonical Emblem',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Logo of the United Exploration League">
  <defs>
    <radialGradient id="uel-bg" cx="50%" cy="44%" r="60%">
      <stop offset="0%" stop-color="#0f2942" />
      <stop offset="65%" stop-color="#091426" />
      <stop offset="100%" stop-color="#030712" />
    </radialGradient>
    <linearGradient id="uel-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#e0f2fe" />
      <stop offset="50%" stop-color="#38bdf8" />
      <stop offset="100%" stop-color="#0284c7" />
    </linearGradient>
    <linearGradient id="uel-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef9c3" />
      <stop offset="50%" stop-color="#facc15" />
      <stop offset="100%" stop-color="#ca8a04" />
    </linearGradient>
  </defs>

  <!-- Rounded Expeditionary Survey Crest -->
  <rect x="26" y="26" width="460" height="460" rx="64" fill="url(#uel-bg)" stroke="url(#uel-cyan)" stroke-width="10" />
  <rect x="44" y="44" width="424" height="424" rx="50" fill="none" stroke="#fbbf24" stroke-width="2" stroke-opacity="0.6" />

  <!-- Subtle Starfield Survey Grid -->
  <g fill="#e0f2fe" opacity="0.75">
    <circle cx="96" cy="108" r="2.5" /><circle cx="408" cy="96" r="3" />
    <circle cx="384" cy="164" r="2" /><circle cx="88" cy="284" r="2.2" />
    <circle cx="422" cy="276" r="2.5" /><circle cx="342" cy="112" r="1.8" />
  </g>

  <!-- Canonical Interlocking Tall 'A' Delta + Inverted Star Triangle (from UEL.webp) -->
  <!-- Wide Lower Star Wing Base -->
  <polygon points="84,352 256,226 428,352 256,314" fill="url(#uel-cyan)" stroke="#f8fafc" stroke-width="2.5" stroke-linejoin="round" />
  <!-- Inverted Horizontal Star Crossbar Triangle -->
  <polygon points="146,232 366,232 256,364" fill="none" stroke="url(#uel-gold)" stroke-width="16" stroke-linejoin="round" />
  <!-- Tall Central Explorer 'A' Apex -->
  <polygon points="256,88 334,344 298,334 256,174 214,334 178,344" fill="#f8fafc" stroke="#091426" stroke-width="3" stroke-linejoin="round" />

  <!-- Canonical Parabolic Orbital Trajectory Swoosh Arcing Around Apex -->
  <path d="M 398,344 C 244,236 142,140 166,102 C 188,68 278,96 322,132 L 414,336 C 354,234 294,146 266,124 C 232,98 196,102 204,128 C 214,158 296,244 398,344 Z" fill="url(#uel-gold)" stroke="#091426" stroke-width="2.5" stroke-linejoin="round" />

  <!-- Canonical UNITED EXPLORATION LEAGUE Typography -->
  <rect x="66" y="376" width="380" height="72" rx="10" fill="#050b16" stroke="url(#uel-cyan)" stroke-width="2.5" />
  <text x="256" y="405" text-anchor="middle" fill="#ffffff" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="18.5" font-weight="900" letter-spacing="2.5">UNITED EXPLORATION</text>
  <text x="256" y="434" text-anchor="middle" fill="#67e8f9" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="18.5" font-weight="900" letter-spacing="5">LEAGUE • 32 VESSELS</text>
</svg>`
  },

  // 6. Private / Freelance Investigators — Licensed Foundation Investigator Shield
  {
    slug: 'private-investigators',
    title: 'Licensed Foundation Private Investigator Shield',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Licensed Foundation Private Investigator Shield">
  <defs>
    <linearGradient id="pi-bg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e293b" />
      <stop offset="55%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#050811" />
    </linearGradient>
    <linearGradient id="pi-brass" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef3c7" />
      <stop offset="48%" stop-color="#d97706" />
      <stop offset="100%" stop-color="#78350f" />
    </linearGradient>
  </defs>

  <!-- Classic Detective / Marshal Heater-Badge Silhouette -->
  <path d="M 256,28 L 434,88 C 442,244 388,388 256,484 C 124,388 70,244 78,88 Z" fill="url(#pi-bg)" stroke="url(#pi-brass)" stroke-width="11" stroke-linejoin="round" />
  <path d="M 256,50 L 414,102 C 420,238 372,368 256,458 C 140,368 92,238 98,102 Z" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-opacity="0.65" />

  <!-- Top License Scroll -->
  <rect x="104" y="96" width="304" height="38" rx="6" fill="#070c18" stroke="url(#pi-brass)" stroke-width="2.5" />
  <text x="256" y="120" text-anchor="middle" fill="#fef3c7" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="14.5" font-weight="900" letter-spacing="2">PRIVATE INVESTIGATOR</text>

  <!-- 9-Pointed Alliance Star Behind Optic Lens -->
  <polygon points="${starPolygon(256, 258, 108, 52, 9, -90)}" fill="url(#pi-brass)" opacity="0.88" />

  <!-- 50% Cerebral Computer/Sight Overlay Optic Lens -->
  <circle cx="256" cy="258" r="70" fill="#06101f" stroke="#e2e8f0" stroke-width="6" />
  <!-- Left Half: Warm Amber Human Sight / Right Half: Cyan 50% Computer HUD Overlay -->
  <path d="M 256,194 A 64,64 0 0,1 256,322 Z" fill="#0891b2" opacity="0.45" />
  <g stroke="#67e8f9" stroke-width="2">
    <line x1="256" y1="194" x2="256" y2="322" />
    <line x1="192" y1="258" x2="320" y2="258" />
    <circle cx="256" cy="258" r="28" fill="none" />
  </g>
  <circle cx="256" cy="258" r="9" fill="#fde047" />
  <!-- Magnifier Handle -->
  <line x1="306" y1="308" x2="354" y2="356" stroke="url(#pi-brass)" stroke-width="14" stroke-linecap="round" />

  <!-- Lower License Plate -->
  <rect x="136" y="376" width="240" height="32" rx="6" fill="#070c18" stroke="#38bdf8" stroke-width="2" />
  <text x="256" y="397" text-anchor="middle" fill="#7dd3fc" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="12.5" font-weight="700" letter-spacing="2">LICENSED • FOUNDATION</text>
</svg>`
  },

  // 7. Chock Pirate Faction — Industrial Syndicate & Techno-Pollution Crest
  {
    slug: 'chock-pirates',
    title: 'The Chock Pirate Faction — Industrial Contraband Syndicate Emblem',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Emblem of the Chock Pirate Faction">
  <defs>
    <radialGradient id="chock-bg" cx="50%" cy="50%" r="58%">
      <stop offset="0%" stop-color="#064e3b" />
      <stop offset="58%" stop-color="#111827" />
      <stop offset="100%" stop-color="#030712" />
    </radialGradient>
    <linearGradient id="chock-steel" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#e2e8f0" />
      <stop offset="50%" stop-color="#94a3b8" />
      <stop offset="100%" stop-color="#334155" />
    </linearGradient>
    ${circularRimDefs('chock', 202)}
  </defs>

  <!-- Outer Syndicate Medallion -->
  <circle cx="256" cy="256" r="242" fill="url(#chock-bg)" stroke="url(#chock-steel)" stroke-width="10" />
  <circle cx="256" cy="256" r="228" fill="none" stroke="#10b981" stroke-width="2.5" stroke-opacity="0.75" />
  <circle cx="256" cy="256" r="176" fill="#060b14" stroke="#10b981" stroke-width="3.5" />

  <!-- Rim Inscriptions -->
  <text fill="#ecfdf5" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="20" font-weight="900" letter-spacing="4.2">
    <textPath href="#chock-top-arc" startOffset="50%" text-anchor="middle">CHOCK PIRATE SYNDICATE</textPath>
  </text>
  <text fill="#6ee7b7" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="14.5" font-weight="700" letter-spacing="2.8">
    <textPath href="#chock-bot-arc" startOffset="50%" text-anchor="middle">INDUSTRY • TECHNO-POLLUTION</textPath>
  </text>

  <!-- Heavy Industrial Syndicate Gear -->
  <polygon points="${gearPolygon(256, 246, 12, 128, 104)}" fill="url(#chock-steel)" stroke="#0f172a" stroke-width="3" stroke-linejoin="round" />
  <circle cx="256" cy="246" r="82" fill="#050b12" stroke="#10b981" stroke-width="3.5" />

  <!-- Corrupted Techno-Pollution Circuit Traces & Cyber-Skull Core -->
  <g stroke="#34d399" stroke-width="3" fill="none" stroke-linecap="round">
    <polyline points="186,246 212,246 224,226" />
    <polyline points="326,246 300,246 288,226" />
    <polyline points="256,172 256,198" />
    <circle cx="184" cy="246" r="4" fill="#fde047" />
    <circle cx="328" cy="246" r="4" fill="#fde047" />
    <circle cx="256" cy="170" r="4" fill="#fde047" />
  </g>
  <!-- Stylized Cybernetic Syndicate Mask -->
  <path d="M 222,224 C 222,196 290,196 290,224 L 284,264 L 268,284 H 244 L 228,264 Z" fill="#1e293b" stroke="#6ee7b7" stroke-width="2.8" />
  <polygon points="234,234 250,240 236,248" fill="#fde047" />
  <polygon points="278,234 262,240 276,248" fill="#10b981" />
  <line x1="246" y1="268" x2="246" y2="282" stroke="#6ee7b7" stroke-width="2.5" />
  <line x1="256" y1="268" x2="256" y2="282" stroke="#6ee7b7" stroke-width="2.5" />
  <line x1="266" y1="268" x2="266" y2="282" stroke="#6ee7b7" stroke-width="2.5" />

  <!-- Syndicate Plate -->
  <rect x="168" y="344" width="176" height="36" rx="6" fill="#071512" stroke="#10b981" stroke-width="2.5" />
  <text x="256" y="368" text-anchor="middle" fill="#a7f3d0" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="21" font-weight="900" letter-spacing="6">CHOCK</text>
</svg>`
  },

  // 8. Merikann Pirate Faction — "The Mark of the Merikann" (Tragadorian Arch & Seared Brand)
  {
    slug: 'merikann-pirates',
    title: 'The Merikann Pirate Faction — The Mark of the Merikann',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="The Mark of the Merikann Pirate Faction">
  <defs>
    <radialGradient id="mer-bg" cx="50%" cy="48%" r="58%">
      <stop offset="0%" stop-color="#7c2d12" />
      <stop offset="58%" stop-color="#27090d" />
      <stop offset="100%" stop-color="#09060a" />
    </radialGradient>
    <linearGradient id="mer-ember" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="48%" stop-color="#f97316" />
      <stop offset="100%" stop-color="#b91c1c" />
    </linearGradient>
  </defs>

  <!-- Brutal Barbed Octagonal Gauntlet Shield -->
  <polygon points="158,30 354,30 482,158 482,354 354,482 158,482 30,354 30,158" fill="url(#mer-bg)" stroke="url(#mer-ember)" stroke-width="11" stroke-linejoin="round" />
  <!-- Molly-Wire Inner Perimeter -->
  <polygon points="170,52 342,52 460,170 460,342 342,460 170,460 52,342 52,170" fill="none" stroke="#cbd5e1" stroke-width="2.5" stroke-dasharray="14 6" />

  <!-- Ancient Tragadorian Stone Arch -->
  <path d="M 148,354 V 206 A 108,108 0 0,1 364,206 V 354 H 324 V 210 A 68,68 0 0,0 188,210 V 354 Z" fill="#334155" stroke="#94a3b8" stroke-width="3.5" stroke-linejoin="round" />
  <!-- Keystone -->
  <polygon points="236,96 276,96 268,142 244,142" fill="#475569" stroke="url(#mer-ember)" stroke-width="2.5" />

  <!-- Seared Molten Stomach-Brand Sigil ("The Mark of the Merikann") -->
  <path d="M 206,298 L 224,204 L 256,256 L 288,204 L 306,298" fill="none" stroke="url(#mer-ember)" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
  <!-- Faborian Cram Triple Claw Slash -->
  <g stroke="#fef08a" stroke-width="4" stroke-linecap="round" opacity="0.9">
    <line x1="214" y1="184" x2="282" y2="318" />
    <line x1="230" y1="178" x2="298" y2="312" />
    <line x1="198" y1="190" x2="266" y2="324" />
  </g>

  <!-- Title Banners -->
  <rect x="148" y="366" width="216" height="40" rx="6" fill="#140608" stroke="url(#mer-ember)" stroke-width="3" />
  <text x="256" y="394" text-anchor="middle" fill="#fef08a" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="24" font-weight="900" letter-spacing="5">MERIKANN</text>
  <text x="256" y="427" text-anchor="middle" fill="#fdba74" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="10.5" font-weight="700" letter-spacing="1.3">MARK OF TRAGADOR • GAUNTLET</text>
</svg>`
  },

  // 9. Ganall Pirate Faction — Gravitic-Mine & Gravity-Well Ambush Crest
  {
    slug: 'ganall-pirates',
    title: 'The Ganall Pirate Faction — Gravitic Mine Raiders Crest',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Emblem of the Ganall Pirate Faction">
  <defs>
    <radialGradient id="gan-bg" cx="50%" cy="50%" r="58%">
      <stop offset="0%" stop-color="#4c1d95" />
      <stop offset="58%" stop-color="#1e1b4b" />
      <stop offset="100%" stop-color="#060714" />
    </radialGradient>
    <linearGradient id="gan-violet" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f5d0fe" />
      <stop offset="50%" stop-color="#c084fc" />
      <stop offset="100%" stop-color="#7e22ce" />
    </linearGradient>
    ${circularRimDefs('gan', 202)}
  </defs>

  <!-- Outer Raider Medallion -->
  <circle cx="256" cy="256" r="242" fill="url(#gan-bg)" stroke="url(#gan-violet)" stroke-width="10" />
  <circle cx="256" cy="256" r="228" fill="none" stroke="#f43f5e" stroke-width="2.5" stroke-opacity="0.75" />
  <circle cx="256" cy="256" r="176" fill="#080717" stroke="url(#gan-violet)" stroke-width="3.5" />

  <!-- Rim Inscriptions -->
  <text fill="#fae8ff" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="20.5" font-weight="900" letter-spacing="4.5">
    <textPath href="#gan-top-arc" startOffset="50%" text-anchor="middle">GANALL PIRATE RAIDERS</textPath>
  </text>
  <text fill="#fda4af" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="14.5" font-weight="700" letter-spacing="2.8">
    <textPath href="#gan-bot-arc" startOffset="50%" text-anchor="middle">GRAVITIC MINE • WELL AMBUSH</textPath>
  </text>

  <!-- Crossed Boarding Cutlasses Behind Gravitic Mine -->
  <g stroke="#e2e8f0" stroke-width="8" stroke-linecap="round">
    <line x1="142" y1="336" x2="370" y2="156" />
    <line x1="370" y1="336" x2="142" y2="156" />
  </g>

  <!-- Gravitic-Mine Shockwave Ripples Tripping Warp Field -->
  <circle cx="256" cy="244" r="118" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-dasharray="14 8" />
  <circle cx="256" cy="244" r="90" fill="none" stroke="#e879f9" stroke-width="3" stroke-dasharray="18 6" />
  <circle cx="256" cy="244" r="64" fill="none" stroke="#f43f5e" stroke-width="3.5" />

  <!-- Spiked Naval Gravitic Mine Core -->
  <polygon points="${starPolygon(256, 244, 62, 34, 8, -22.5)}" fill="#1e1b4b" stroke="url(#gan-violet)" stroke-width="3.5" />
  <circle cx="256" cy="244" r="28" fill="#090718" stroke="#f43f5e" stroke-width="3" />
  <circle cx="256" cy="244" r="11" fill="#fde047" />

  <!-- Ganall Nameplate -->
  <rect x="168" y="344" width="176" height="36" rx="6" fill="#120924" stroke="url(#gan-violet)" stroke-width="2.5" />
  <text x="256" y="368" text-anchor="middle" fill="#f5d0fe" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="21" font-weight="900" letter-spacing="6">GANALL</text>
</svg>`
  },

  // 10. Specialists — Technical & Xenomedical Specialists Crest
  {
    slug: 'specialists-crest',
    title: 'Technical & Medical Specialists — Drive Core & Xenomedical Crest',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Emblem of Technical and Medical Specialists">
  <defs>
    <radialGradient id="spec-bg" cx="50%" cy="46%" r="58%">
      <stop offset="0%" stop-color="#0f3d4c" />
      <stop offset="62%" stop-color="#0b172a" />
      <stop offset="100%" stop-color="#040812" />
    </radialGradient>
    <linearGradient id="spec-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#a7f3d0" />
      <stop offset="50%" stop-color="#22d3ee" />
      <stop offset="100%" stop-color="#0284c7" />
    </linearGradient>
    <linearGradient id="spec-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a" />
      <stop offset="50%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#b45309" />
    </linearGradient>
    ${circularRimDefs('spec', 202)}
  </defs>

  <!-- Outer Specialist Medallion -->
  <circle cx="256" cy="256" r="242" fill="url(#spec-bg)" stroke="url(#spec-cyan)" stroke-width="10" />
  <circle cx="256" cy="256" r="228" fill="none" stroke="url(#spec-gold)" stroke-width="2.2" stroke-opacity="0.75" />
  <circle cx="256" cy="256" r="176" fill="#050d1a" stroke="url(#spec-cyan)" stroke-width="3.5" />
  <g>${degreeTicks(256, 256, 168, 175, 60, '#34d399')}</g>

  <!-- Rim Inscriptions -->
  <text fill="#ecfeff" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="19.5" font-weight="900" letter-spacing="4">
    <textPath href="#spec-top-arc" startOffset="50%" text-anchor="middle">FOUNDATION SPECIALISTS</textPath>
  </text>
  <text fill="#fde047" font-family="'Share Tech Mono', 'Consolas', monospace" font-size="14.5" font-weight="700" letter-spacing="2.8">
    <textPath href="#spec-bot-arc" startOffset="50%" text-anchor="middle">TECHNICAL DRIVE • XENOMEDICAL</textPath>
  </text>

  <!-- Hexagonal Delta-Warp Drive Core Containment Ring -->
  <polygon points="256,142 346,194 346,298 256,350 166,298 166,194" fill="#081629" stroke="#38bdf8" stroke-width="3.5" />
  <!-- Telemetry Pulse Waveform -->
  <polyline points="122,246 184,246 202,216 220,278 238,196 256,288 274,218 292,262 310,246 390,246" fill="none" stroke="#34d399" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />

  <!-- Central Xenomedical Caduceus Staff & Double Helix -->
  <rect x="253" y="152" width="6" height="182" rx="3" fill="url(#spec-gold)" />
  <circle cx="256" cy="148" r="10" fill="url(#spec-gold)" />
  <path d="M 232,174 C 280,196 232,224 280,248 C 232,272 280,298 238,318" fill="none" stroke="#fef08a" stroke-width="4" stroke-linecap="round" />
  <path d="M 280,174 C 232,196 280,224 232,248 C 280,272 232,298 274,318" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round" />

  <!-- Specialists Nameplate -->
  <rect x="140" y="344" width="232" height="36" rx="6" fill="#071322" stroke="url(#spec-gold)" stroke-width="2.5" />
  <text x="256" y="368" text-anchor="middle" fill="#ffffff" font-family="'Orbitron', 'Arial Black', sans-serif" font-size="17.5" font-weight="900" letter-spacing="3.2">SPECIALISTS</text>
</svg>`
  }
];

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 512, height: 512 },
    deviceScaleFactor: 2 // 1024x1024 crisp retina PNGs with alpha channel
  });
  const page = await context.newPage();

  for (const spec of LOGO_SPECS) {
    const svgFile = `${spec.slug}.svg`;
    const pngFile = `${spec.slug}.png`;
    const webpFile = `${spec.slug}.webp`;
    const srcSvgPath = path.join(srcOccDir, svgFile);
    const srcPngPath = path.join(srcOccDir, pngFile);
    const srcWebpPath = path.join(srcOccDir, webpFile);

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

    try {
      execFileSync('cwebp', ['-q', '92', '-alpha_q', '100', srcPngPath, '-o', srcWebpPath], {
        stdio: 'ignore'
      });
    } catch {
      // Optional WebP generation if cwebp is unavailable
    }

    fs.copyFileSync(srcSvgPath, path.join(engineOccDir, svgFile));
    fs.copyFileSync(srcPngPath, path.join(engineOccDir, pngFile));
    if (fs.existsSync(srcWebpPath)) {
      fs.copyFileSync(srcWebpPath, path.join(engineOccDir, webpFile));
    }
    console.log(`Generated ${svgFile} + 1024x1024 transparent ${pngFile} & ${webpFile}`);
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
