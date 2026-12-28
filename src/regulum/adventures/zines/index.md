---
layout: layouts/regulum.njk
title: "Free Zines (Issues 01–06)"
description: "Printable 4-page US Letter tabletop zines for Genesis: The Role Playing Game — 2.5-hour standalone 1980s hard sci-fi sessions for 3–5 friends with zero XP or rulebooks required."
permalink: "/regulum/adventures/zines/"
tags:
  - zines
  - adventures
eleventyNavigation:
  key: "Free Zines"
  parent: "Adventures"
  order: 3
---

# GENESIS: Free Tabletop Zines (Issues 01–06)

**POLY SOLAR FOUNDATION // FREE ZINE ARCHIVE • EST. CALGARY 1988 • CC BY-NC-SA 4.0**

*Six Standalone 2.5-Hour Hard Sci-Fi Sessions for 3–5 Friends • Printable 4-Page US Letter Handouts • Zero Rulebooks Required*

> **Play Tonight with `theEngine`:** Print any 4-page PDF below (double-sided on US Letter `8.5" × 11"`), stack the phones in the center of the table, and use two 10-sided dice (`1:100sd`) or launch the [Online `1:100sd` Dice Roller](/machina/dice) in **Caudex Machina (`theEngine`)**.

**Quick Jump**
* [1. How to Host a Free Zine Night](#how_to_host)
* [2. Complete Zine Catalog (Issues 01–06)](#zine_catalog)
* [3. Core `1:100sd` Rules at a Glance](#quick_rules)
* [4. Continue in Caudex Regulum & `theEngine`](#continue_universe)

---

## 1. How to Host {#how_to_host}

*How to Host a Free Zine Night*

Each Free Zine is formatted as a **4-page US Letter (`8.5" × 11"`) table handout** designed for effortless home printing:

| Pages | Table Role | What's Inside |
| :--- | :--- | :--- |
| **Pages 1–2 (Guest Handout)** | **All Players** | Tonight's 1988 Table Ritual, the 60-Second `1:100sd` Rule, a 2×2 grid of 4 Pre-Generated Alien Crew Dossiers, Sector Directory, and Cut-Out Dispatch Prop. |
| **Pages 3–4 (Director Log)** | **Host / Director** | Timed 2.5-hour pacing (`Minutes 15–140`), read-aloud opening box, Act I–III obstacles, hostile stats, and Freeze-Frame Credits. Keep behind a screen or folded face-down! |

1. **Print:** Print the PDF double-sided (or single-sided) on `8.5" × 11"` paper. Hand Pages 1–2 to your guests and keep Pages 3–4 for the Director.
2. **Dim the Lights & Stack the Phones:** Cue 1980s synthwave or sci-fi ambient audio and place phones face-down in the center of the table.
3. **Roll `1:100sd`:** Put two 10-sided dice in the middle (designating Tens and Ones), or open [`/machina/dice`](/machina/dice) on one shared tablet.

---

## 2. Zine Catalog {#zine_catalog}

*Complete Zine Catalog (Issues 01–06) — Hover or focus any row to preview the Pre-Gen Crew, Director Role & session dossier.*

<style>
.zine-catalog-wrapper {
  overflow-x: auto;
  max-inline-size: 100%;
  container-type: inline-size;
  margin: 1rem 0 1.5rem;
}
.zine-catalog-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  margin: 0;
}
.zine-catalog-table thead th {
  position: sticky;
  inset-block-start: 0;
  z-index: 1;
  text-align: left;
}
.zine-catalog-table tbody tr[data-zine-card] {
  transition: background-color 0.15s ease;
}
.zine-catalog-table tbody tr[data-zine-card]:hover,
.zine-catalog-table tbody tr[data-zine-card]:focus-within,
.zine-catalog-table tbody tr[data-zine-card].is-card-active {
  background: rgba(253, 199, 28, 0.1);
}
html.theme-light .zine-catalog-table tbody tr[data-zine-card]:hover,
html.light .zine-catalog-table tbody tr[data-zine-card]:hover,
html.theme-light .zine-catalog-table tbody tr[data-zine-card]:focus-within,
html.light .zine-catalog-table tbody tr[data-zine-card]:focus-within,
html.theme-light .zine-catalog-table tbody tr[data-zine-card].is-card-active,
html.light .zine-catalog-table tbody tr[data-zine-card].is-card-active {
  background: rgba(217, 119, 6, 0.08);
}
.zine-catalog-table [interestfor] {
  --interest-delay-start: 0.18s;
  interest-delay-start: var(--interest-delay-start);
  --interest-delay-end: 0.12s;
  interest-delay-end: var(--interest-delay-end);
}
.zine-catalog-table:has([interestfor]:is(:interest-source, .interest-source)) [interestfor] {
  --interest-delay-start: 0s;
}
.zine-row-hint {
  display: inline-block;
  margin-left: 0.4rem;
  padding: 0.05rem 0.35rem;
  border-radius: 4px;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  vertical-align: middle;
  color: #fdc71c;
  border: 1px solid rgba(253, 199, 28, 0.35);
  background: rgba(253, 199, 28, 0.08);
}
html.theme-light .zine-row-hint,
html.light .zine-row-hint {
  color: #92400e;
  border-color: rgba(180, 83, 9, 0.35);
  background: rgba(251, 191, 36, 0.15);
}
@container (width < 600px) {
  .zine-catalog-table,
  .zine-catalog-table thead,
  .zine-catalog-table tbody,
  .zine-catalog-table tr,
  .zine-catalog-table th,
  .zine-catalog-table td {
    display: block;
  }
  .zine-catalog-table thead {
    display: none;
  }
  .zine-catalog-table tbody tr {
    margin-block-end: 1rem;
    padding: 0.75rem;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 8px;
  }
  .zine-catalog-table tbody td {
    border: none;
    padding: 0.25rem 0;
  }
  .zine-catalog-table tbody td::before {
    content: attr(data-label) ": ";
    font-weight: 700;
    opacity: 0.75;
  }
}
[popover].zine-hovercard {
  box-sizing: border-box;
  width: min(390px, calc(100vw - 24px));
  padding: 0.95rem 1.05rem;
  border-radius: 10px;
  border: 1px solid rgba(253, 199, 28, 0.45);
  background: #0d121d;
  color: #e2e8f0;
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.05) inset;
  font-size: 0.875rem;
  line-height: 1.45;
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
  transform-origin: top left;
}
html.theme-light [popover].zine-hovercard,
html.light [popover].zine-hovercard {
  background: #ffffff;
  color: #1e293b;
  border-color: rgba(180, 83, 9, 0.35);
  box-shadow: 0 16px 36px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(15, 23, 42, 0.06) inset;
}
@supports not selector(:popover-open) {
  [popover].zine-hovercard:not(.is-open) {
    display: none;
  }
  [popover].zine-hovercard.is-open {
    display: block;
    position: fixed;
    z-index: 9999;
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
[popover].zine-hovercard:is(:popover-open, .is-open) {
  opacity: 1;
  transform: translateY(0) scale(1);
}
@supports (position-area: block-end) {
  [popover].zine-hovercard:not([data-js-positioned="true"]) {
    inset: auto;
    margin: 6px 0 0;
    position-area: block-end span-inline-end;
    position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
  }
}
[popover].zine-hovercard[data-js-positioned="true"] {
  position: fixed;
  margin: 0;
}
@starting-style {
  [popover].zine-hovercard:popover-open {
    opacity: 0;
    transform: translateY(-6px) scale(0.98);
  }
}
@media (prefers-reduced-motion: no-preference) {
  [popover].zine-hovercard {
    transition: opacity 0.2s ease, transform 0.2s ease, display 0.2s ease, overlay 0.2s ease;
    transition-behavior: allow-discrete;
  }
}
.zine-hovercard-eyebrow {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fdc71c;
  margin: 0 0 0.25rem;
}
html.theme-light .zine-hovercard-eyebrow,
html.light .zine-hovercard-eyebrow {
  color: #b45309;
}
.zine-hovercard-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: #f8fafc;
  margin: 0 0 0.35rem;
  line-height: 1.25;
}
html.theme-light .zine-hovercard-title,
html.light .zine-hovercard-title {
  color: #0f172a;
}
.zine-hovercard-hook {
  margin: 0 0 0.7rem;
  color: #cbd5e1;
  font-size: 0.84rem;
}
html.theme-light .zine-hovercard-hook,
html.light .zine-hovercard-hook {
  color: #475569;
}
.zine-hovercard-meta {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.35rem 0.75rem;
  margin: 0;
  padding-top: 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}
html.theme-light .zine-hovercard-meta,
html.light .zine-hovercard-meta {
  border-top-color: rgba(15, 23, 42, 0.1);
}
.zine-hovercard-meta dt {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #94a3b8;
  margin: 0;
  white-space: nowrap;
}
html.theme-light .zine-hovercard-meta dt,
html.light .zine-hovercard-meta dt {
  color: #64748b;
}
.zine-hovercard-meta dd {
  margin: 0;
  font-size: 0.83rem;
  color: #f1f5f9;
}
html.theme-light .zine-hovercard-meta dd,
html.light .zine-hovercard-meta dd {
  color: #1e293b;
}
.zine-director-badge {
  display: inline-block;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.08rem 0.42rem;
  border-radius: 4px;
  background: rgba(6, 182, 212, 0.16);
  border: 1px solid rgba(6, 182, 212, 0.4);
  color: #67e8f9;
}
html.theme-light .zine-director-badge,
html.light .zine-director-badge {
  background: rgba(8, 145, 178, 0.1);
  border-color: rgba(8, 145, 178, 0.35);
  color: #0e7490;
}
</style>

<div tabindex="0" role="region" aria-labelledby="zine_catalog" class="zine-catalog-wrapper">
  <table class="zine-catalog-table">
    <thead>
      <tr>
        <th scope="col">#</th>
        <th scope="col">Zine Title</th>
        <th scope="col">Setting &amp; Genre</th>
        <th scope="col">Web &amp; Print</th>
      </tr>
    </thead>
    <tbody>
      <tr data-zine-card="zine-card-01">
        <td data-label="#"><strong>01</strong></td>
        <td data-label="Zine Title"><a href="/regulum/adventures/zines/dead-signal-at-sedna/" interestfor="zine-card-01" aria-describedby="zine-card-01"><strong>Dead Signal at Sedna</strong></a> <span class="zine-row-hint" aria-hidden="true">Dossier</span></td>
        <td data-label="Setting &amp; Genre">Beta Aquila / Sedna Orbit &bull; <em>Orbital Rescue</em></td>
        <td data-label="Web &amp; Print"><a href="/regulum/adventures/zines/dead-signal-at-sedna/">Read Online</a> &bull; <a href="/downloads/zines/genesis_zine_01_dead_signal_at_sedna.pdf">4-Page PDF</a></td>
      </tr>
      <tr data-zine-card="zine-card-02">
        <td data-label="#"><strong>02</strong></td>
        <td data-label="Zine Title"><a href="/regulum/adventures/zines/the-andromedian-rose/" interestfor="zine-card-02" aria-describedby="zine-card-02"><strong>The Andromedian Rose</strong></a> <span class="zine-row-hint" aria-hidden="true">Dossier</span></td>
        <td data-label="Setting &amp; Genre">Quito Skyhook &amp; High-DWarp Liner &bull; <em>Zero-G Heist</em></td>
        <td data-label="Web &amp; Print"><a href="/regulum/adventures/zines/the-andromedian-rose/">Read Online</a> &bull; <a href="/downloads/zines/genesis_zine_02_the_andromedian_rose.pdf">4-Page PDF</a></td>
      </tr>
      <tr data-zine-card="zine-card-03">
        <td data-label="#"><strong>03</strong></td>
        <td data-label="Zine Title"><a href="/regulum/adventures/zines/cold-signal-at-danderon-5/" interestfor="zine-card-03" aria-describedby="zine-card-03"><strong>Cold Signal at Danderon 5</strong></a> <span class="zine-row-hint" aria-hidden="true">Dossier</span></td>
        <td data-label="Setting &amp; Genre">Outpost Danderon 5 &bull; <em>Sub-Zero Extraction</em></td>
        <td data-label="Web &amp; Print"><a href="/regulum/adventures/zines/cold-signal-at-danderon-5/">Read Online</a> &bull; <a href="/downloads/zines/genesis_zine_03_cold_signal_at_danderon_5.pdf">4-Page PDF</a></td>
      </tr>
      <tr data-zine-card="zine-card-04">
        <td data-label="#"><strong>04</strong></td>
        <td data-label="Zine Title"><a href="/regulum/adventures/zines/claim-jump-at-milmoth/" interestfor="zine-card-04" aria-describedby="zine-card-04"><strong>Claim Jump at Milmoth</strong></a> <span class="zine-row-hint" aria-hidden="true">Dossier</span></td>
        <td data-label="Setting &amp; Genre">Milmoth (Vega) Belt &bull; <em>Zero-G Asteroid Rush</em></td>
        <td data-label="Web &amp; Print"><a href="/regulum/adventures/zines/claim-jump-at-milmoth/">Read Online</a> &bull; <a href="/downloads/zines/genesis_zine_04_claim_jump_at_milmoth.pdf">4-Page PDF</a></td>
      </tr>
      <tr data-zine-card="zine-card-05">
        <td data-label="#"><strong>05</strong></td>
        <td data-label="Zine Title"><a href="/regulum/adventures/zines/red-moons-of-carakuss/" interestfor="zine-card-05" aria-describedby="zine-card-05"><strong>Red Moons of Carakuss</strong></a> <span class="zine-row-hint" aria-hidden="true">Dossier</span></td>
        <td data-label="Setting &amp; Genre">Carakuss (Constella B) &bull; <em>Sci-Fi Noir Sting</em></td>
        <td data-label="Web &amp; Print"><a href="/regulum/adventures/zines/red-moons-of-carakuss/">Read Online</a> &bull; <a href="/downloads/zines/genesis_zine_05_red_moons_of_carakuss.pdf">4-Page PDF</a></td>
      </tr>
      <tr data-zine-card="zine-card-06">
        <td data-label="#"><strong>06</strong></td>
        <td data-label="Zine Title"><a href="/regulum/adventures/zines/siege-at-berland-sea/" interestfor="zine-card-06" aria-describedby="zine-card-06"><strong>Siege at Berland Sea</strong></a> <span class="zine-row-hint" aria-hidden="true">Dossier</span></td>
        <td data-label="Setting &amp; Genre">Talemeed Outpost / Berland Sea &bull; <em>Coastal Siege</em></td>
        <td data-label="Web &amp; Print"><a href="/regulum/adventures/zines/siege-at-berland-sea/">Read Online</a> &bull; <a href="/downloads/zines/genesis_zine_06_siege_at_berland_sea.pdf">4-Page PDF</a></td>
      </tr>
    </tbody>
  </table>
</div>

<div id="zine-card-01" popover="hint" role="tooltip" class="zine-hovercard">
  <p class="zine-hovercard-eyebrow">Free Zine 01 &bull; 3&ndash;5 Players &bull; 2.5 Hours</p>
  <p class="zine-hovercard-title">Dead Signal at Sedna</p>
  <p class="zine-hovercard-hook">An analog 1980s hard sci-fi orbital rescue in Beta Aquila / Sedna Orbit &mdash; zero XP or rulebooks required.</p>
  <dl class="zine-hovercard-meta">
    <dt>Pre-Gen Crew</dt><dd>Krane, Eebek, Fenbin, Human</dd>
    <dt>Director Role</dt><dd><span class="zine-director-badge">MOTHER</span></dd>
    <dt>Table Format</dt><dd>4-Page US Letter PDF &bull; <code>1:100sd</code> percentile dice</dd>
  </dl>
</div>
<div id="zine-card-02" popover="hint" role="tooltip" class="zine-hovercard">
  <p class="zine-hovercard-eyebrow">Free Zine 02 &bull; 3&ndash;5 Players &bull; 2.5 Hours</p>
  <p class="zine-hovercard-title">The Andromedian Rose</p>
  <p class="zine-hovercard-hook">A zero-G heist &amp; bio-thriller aboard the Quito Skyhook and a High-DWarp luxury liner &mdash; zero XP required.</p>
  <dl class="zine-hovercard-meta">
    <dt>Pre-Gen Crew</dt><dd>Eebek, Low Kaa, Human, Mahendoshi</dd>
    <dt>Director Role</dt><dd><span class="zine-director-badge">DIRECTOR</span></dd>
    <dt>Table Format</dt><dd>4-Page US Letter PDF &bull; <code>1:100sd</code> percentile dice</dd>
  </dl>
</div>
<div id="zine-card-03" popover="hint" role="tooltip" class="zine-hovercard">
  <p class="zine-hovercard-eyebrow">Free Zine 03 &bull; 3&ndash;5 Players &bull; 2.5 Hours</p>
  <p class="zine-hovercard-title">Cold Signal at Danderon 5</p>
  <p class="zine-hovercard-hook">A sub-zero outpost extraction at Outpost Danderon 5 where alien physiology is your lifeline.</p>
  <dl class="zine-hovercard-meta">
    <dt>Pre-Gen Crew</dt><dd>Krane, Vjesper&eacute;, Mahendoshi, Tanaian</dd>
    <dt>Director Role</dt><dd><span class="zine-director-badge">OVERSEER</span></dd>
    <dt>Table Format</dt><dd>4-Page US Letter PDF &bull; <code>1:100sd</code> percentile dice</dd>
  </dl>
</div>
<div id="zine-card-04" popover="hint" role="tooltip" class="zine-hovercard">
  <p class="zine-hovercard-eyebrow">Free Zine 04 &bull; 3&ndash;5 Players &bull; 2.5 Hours</p>
  <p class="zine-hovercard-title">Claim Jump at Milmoth</p>
  <p class="zine-hovercard-hook">A zero-G asteroid rush &amp; drive-core thriller across the Milmoth (Vega) Belt.</p>
  <dl class="zine-hovercard-meta">
    <dt>Pre-Gen Crew</dt><dd>Aracnian (Blue), Faborian, Sooaacoli, Human</dd>
    <dt>Director Role</dt><dd><span class="zine-director-badge">DISPATCH</span></dd>
    <dt>Table Format</dt><dd>4-Page US Letter PDF &bull; <code>1:100sd</code> percentile dice</dd>
  </dl>
</div>
<div id="zine-card-05" popover="hint" role="tooltip" class="zine-hovercard">
  <p class="zine-hovercard-eyebrow">Free Zine 05 &bull; 3&ndash;5 Players &bull; 2.5 Hours</p>
  <p class="zine-hovercard-title">Red Moons of Carakuss</p>
  <p class="zine-hovercard-hook">A sci-fi noir espionage &amp; techno-pollution sting under the twin red moons of Carakuss (Constella B).</p>
  <dl class="zine-hovercard-meta">
    <dt>Pre-Gen Crew</dt><dd>Eebek, Low Kaa, Fenbin, Aracnian (Green)</dd>
    <dt>Director Role</dt><dd><span class="zine-director-badge">HANDLER</span></dd>
    <dt>Table Format</dt><dd>4-Page US Letter PDF &bull; <code>1:100sd</code> percentile dice</dd>
  </dl>
</div>
<div id="zine-card-06" popover="hint" role="tooltip" class="zine-hovercard">
  <p class="zine-hovercard-eyebrow">Free Zine 06 &bull; 3&ndash;5 Players &bull; 2.5 Hours</p>
  <p class="zine-hovercard-title">Siege at Berland Sea</p>
  <p class="zine-hovercard-hook">A coastal outpost survival &amp; alien-predator siege at Talemeed Outpost on the Berland Sea.</p>
  <dl class="zine-hovercard-meta">
    <dt>Pre-Gen Crew</dt><dd>Human, Vjesper&eacute;, Faborian, Sooaacoli</dd>
    <dt>Director Role</dt><dd><span class="zine-director-badge">WATCHER</span></dd>
    <dt>Table Format</dt><dd>4-Page US Letter PDF &bull; <code>1:100sd</code> percentile dice</dd>
  </dl>
</div>

<script>
(() => {
  const rows = Array.from(document.querySelectorAll('.zine-catalog-table tbody tr[data-zine-card]'));
  if (!rows.length) return;
  const hasNativePopover = Object.hasOwn(HTMLElement.prototype, 'popover');
  let activeCard = null;
  let activeRow = null;
  let openTimer = null;
  let closeTimer = null;

  const clearTimers = () => {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
  };

  const hideCard = (card) => {
    if (!card) return;
    if (hasNativePopover) {
      try { if (card.matches(':popover-open')) card.hidePopover(); } catch (_) {}
    }
    card.classList.remove('is-open');
    card.removeAttribute('data-js-positioned');
    if (activeCard === card) activeCard = null;
    if (activeRow) {
      activeRow.classList.remove('is-card-active');
      activeRow = null;
    }
  };

  const positionCardToRow = (card, row) => {
    card.setAttribute('data-js-positioned', 'true');
    const rowRect = row.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const pad = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = Math.min(Math.max(rowRect.left + 24, pad), Math.max(pad, vw - cardRect.width - pad));
    let top = rowRect.bottom + 8;
    if (top + cardRect.height > vh - pad && rowRect.top - cardRect.height - 8 >= pad) {
      top = rowRect.top - cardRect.height - 8;
    }
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(Math.max(pad, top))}px`;
  };

  const showCard = (row) => {
    const id = row.getAttribute('data-zine-card');
    const card = id && document.getElementById(id);
    if (!card) return;
    if (activeCard && activeCard !== card) hideCard(activeCard);
    if (hasNativePopover) {
      try { if (!card.matches(':popover-open')) card.showPopover(); } catch (_) {}
    }
    card.classList.add('is-open');
    positionCardToRow(card, row);
    row.classList.add('is-card-active');
    activeCard = card;
    activeRow = row;
  };

  const scheduleOpen = (row) => {
    clearTimers();
    const delay = activeCard ? 0 : 160;
    openTimer = setTimeout(() => showCard(row), delay);
  };

  const scheduleClose = () => {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => hideCard(activeCard), 140);
  };

  rows.forEach((row) => {
    const id = row.getAttribute('data-zine-card');
    const card = id && document.getElementById(id);
    row.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') scheduleOpen(row);
    });
    row.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') scheduleClose();
    });
    row.addEventListener('focusin', () => scheduleOpen(row));
    row.addEventListener('focusout', (e) => {
      if (!row.contains(e.relatedTarget) && (!card || !card.contains(e.relatedTarget))) {
        scheduleClose();
      }
    });
    if (card) {
      card.addEventListener('pointerenter', () => clearTimeout(closeTimer));
      card.addEventListener('pointerleave', () => scheduleClose());
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeCard) hideCard(activeCard);
  });
  window.addEventListener('scroll', () => {
    if (activeCard && activeRow) positionCardToRow(activeCard, activeRow);
  }, { passive: true });
})();
</script>

---

## 3. Core Rules {#quick_rules}

*Core `1:100sd` Rules at a Glance*

* **Percentile Check:** Designate one 10-sided die as **Tens** and one as **Ones** (`0 + 0 = 100`). Roll **equal to or under** your Skill % to succeed; rolling **over** triggers alarms, suit leaks, or hostile pressure.
* **No Hit Points:** In combat, rolling **`> 20` under** your Aim % scores a **Direct Hit** (choose the target's body segment). Rolling **`≤ 20` under** rolls `1:10sd` on the **Body-Segment Table** (`1–2` Head, `3–4` Torso, `5–6` Upper/R. Arm, `7–8` Lower/L. Arm, `9/0` R./L. Leg). **1st Hit** = Grazed / Suit Leak; **2nd Hit** = Crippled / Down.
* **Biology Matters:** Every crew pairs four distinct *Caudex Centia* species whose real physiology—book-lungs, curved bones, *Latagrea* mental static, nitrogen-breathing manes, or sub-glacial gills—solves obstacles directly.

---

## 4. Continue Playing {#continue_universe}

*Continue in Caudex Regulum & `theEngine`*

* **Roll Custom Operatives:** Launch the [Character Generator](/machina/generator) in **Caudex Machina (`theEngine`)** to create permanent characters across all 11 canonical species.
* **Full Campaign Modules:** Explore [Caudex Regulum: Adventures](/regulum/adventures/), including [Sedna Rendezvous](/regulum/adventures/sednarendezvous/) and [The Andromedian Rose](/regulum/adventures/andromedianrose/).
* **Stories & Lore:** Read [Caudex Universum](/universum/) ([Between the Rocks!](/universum/betweentherocks/), [The Rising Sun](/universum/risingsun/), [Welcome to Talemeed](/universum/welcometotalemeed/)) and [Caudex Centia](/centia/).
* **License:** All 3rd Edition (v3) Remastered zines and rules are released under **CC BY-NC-SA 4.0** by **Inkeptum Ultra Visio**.
