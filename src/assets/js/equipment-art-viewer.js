/* =========================================================================
   Genesis RPG Equipment Art Viewer (Portal)
   Shared Canon-first Lightbox, Equipment Tables Row Hovercards,
   Collapsible Centia Lore Appendix, and Illustrated Equipment Compendium.
   ========================================================================= */
(() => {
  const manifestEl = document.getElementById('genesis-equipment-art-manifest');
  if (!manifestEl) return;

  let manifest;
  try {
    manifest = JSON.parse(manifestEl.textContent || '{}');
  } catch (_) {
    return;
  }

  const platesById = manifest.plates || {};
  const canonById = manifest.canon || {};

  function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeName(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function resolveItem(id) {
    const plate = platesById[id] || null;
    const canonEntry = canonById[id] || null;
    const canonViews = Array.isArray(canonEntry?.views) ? canonEntry.views : [];
    if (!plate && canonViews.length === 0) return null;
    const hasCanon = canonViews.length > 0;
    const hasPlate = Boolean(plate);
    const name = plate?.displayName || plate?.name || id;
    const tableId = plate?.tableId || '';
    const tableTitle = plate?.tableTitle || '';
    const centiaPage = plate?.centiaPage || canonEntry?.centiaPage || '';
    const categoryGroup = plate?.categoryGroup || '';
    const primary = hasCanon
      ? { src: canonViews[0].src, alt: canonViews[0].alt, provenance: '1988_canon', label: '1988 Canon' }
      : { src: plate.path, alt: plate.alt || name, provenance: 'year_2239_plate', label: 'Year 2239 Plate' };
    return {
      id,
      name,
      tableId,
      tableTitle,
      centiaPage,
      categoryGroup,
      hasCanon,
      hasPlate,
      hasBoth: hasCanon && hasPlate,
      primary,
      canon: canonViews,
      plate: plate ? { src: plate.path, alt: plate.alt || name } : null
    };
  }

  const allIds = Array.from(new Set([...Object.keys(canonById), ...Object.keys(platesById)]));
  const resolvedItems = allIds.map(resolveItem).filter(Boolean);
  // Canon items sort first, then by tableId & name
  resolvedItems.sort((a, b) => {
    if (a.hasCanon !== b.hasCanon) return a.hasCanon ? -1 : 1;
    if (a.tableId !== b.tableId) return a.tableId.localeCompare(b.tableId, undefined, { numeric: true });
    return a.name.localeCompare(b.name);
  });
  const byId = new Map(resolvedItems.map((it) => [it.id, it]));

  // --- Shared Lightbox <dialog> ---
  let dialogEl = document.getElementById('genesis-equip-lightbox');
  if (!dialogEl) {
    dialogEl = document.createElement('dialog');
    dialogEl.id = 'genesis-equip-lightbox';
    dialogEl.className = 'equip-lightbox';
    dialogEl.innerHTML = `
      <div class="equip-lightbox-inner">
        <div class="equip-lightbox-header">
          <div>
            <div class="equip-lightbox-badges"></div>
            <h3 class="equip-lightbox-title"></h3>
          </div>
          <button type="button" class="equip-lightbox-close" aria-label="Close preview">Close</button>
        </div>
        <div class="equip-lightbox-tabs" role="tablist" aria-label="Illustration provenance" hidden></div>
        <div class="equip-lightbox-stage"><img alt=""></div>
        <div class="equip-lightbox-views" hidden></div>
        <div class="equip-lightbox-footer">
          <span class="equip-lightbox-table"></span>
          <div class="equip-lightbox-links"></div>
        </div>
      </div>
    `;
    document.body.appendChild(dialogEl);
  }

  const badgesEl = dialogEl.querySelector('.equip-lightbox-badges');
  const titleEl = dialogEl.querySelector('.equip-lightbox-title');
  const tabsEl = dialogEl.querySelector('.equip-lightbox-tabs');
  const imgEl = dialogEl.querySelector('.equip-lightbox-stage img');
  const viewsEl = dialogEl.querySelector('.equip-lightbox-views');
  const tableEl = dialogEl.querySelector('.equip-lightbox-table');
  const linksEl = dialogEl.querySelector('.equip-lightbox-links');
  const closeBtn = dialogEl.querySelector('.equip-lightbox-close');

  let currentItem = null;
  let currentMode = '1988_canon';
  let currentViewIdx = 0;

  function renderLightbox() {
    if (!currentItem) return;
    const isCanon = currentMode === '1988_canon' && currentItem.hasCanon;
    const view = isCanon ? (currentItem.canon[currentViewIdx] || currentItem.canon[0]) : null;
    const src = isCanon ? view.src : currentItem.plate?.src;
    const alt = isCanon ? view.alt : currentItem.plate?.alt;

    badgesEl.innerHTML = isCanon
      ? '<span class="equip-badge equip-badge--canon">1988 Canon</span>'
      : '<span class="equip-badge equip-badge--plate">Year 2239 Plate</span>';
    titleEl.textContent = currentItem.name;
    imgEl.src = src || '';
    imgEl.alt = alt || currentItem.name;

    if (currentItem.hasBoth) {
      tabsEl.hidden = false;
      tabsEl.innerHTML = `
        <button type="button" role="tab" class="equip-lightbox-tab" data-mode="1988_canon" aria-selected="${isCanon}">1988 Canon</button>
        <button type="button" role="tab" class="equip-lightbox-tab" data-mode="year_2239_plate" aria-selected="${!isCanon}">Year 2239 Plate</button>
      `;
    } else {
      tabsEl.hidden = true;
      tabsEl.innerHTML = '';
    }

    if (isCanon && currentItem.canon.length > 1) {
      viewsEl.hidden = false;
      viewsEl.innerHTML = currentItem.canon
        .map(
          (v, idx) =>
            `<button type="button" class="equip-filter-pill" data-view-idx="${idx}" aria-pressed="${idx === currentViewIdx}">${escapeHtml(v.viewLabel || `View ${idx + 1}`)}</button>`
        )
        .join('');
    } else {
      viewsEl.hidden = true;
      viewsEl.innerHTML = '';
    }

    tableEl.textContent = currentItem.tableId ? `Table #${currentItem.tableId}` : '';
    const shopHref = `/machina/shop?search=${encodeURIComponent(currentItem.name)}`;
    const loreHref = currentItem.centiaPage
      ? `/centia/technology/${encodeURIComponent(currentItem.centiaPage)}/`
      : '';
    linksEl.innerHTML =
      `<a href="${escapeHtml(shopHref)}">Open in Shop</a>` +
      (loreHref ? `<a href="${escapeHtml(loreHref)}">Lore Page</a>` : '');
  }

  function openLightbox(item, preferredMode) {
    if (!item) return;
    currentItem = item;
    if (preferredMode === 'year_2239_plate' && item.hasPlate) {
      currentMode = 'year_2239_plate';
    } else if (preferredMode === '1988_canon' && item.hasCanon) {
      currentMode = '1988_canon';
    } else {
      currentMode = item.hasCanon ? '1988_canon' : 'year_2239_plate';
    }
    currentViewIdx = 0;
    renderLightbox();
    if (typeof dialogEl.showModal === 'function') {
      if (!dialogEl.open) dialogEl.showModal();
    } else {
      dialogEl.setAttribute('open', '');
    }
  }

  function closeLightbox() {
    if (typeof dialogEl.close === 'function' && dialogEl.open) {
      dialogEl.close();
    } else {
      dialogEl.removeAttribute('open');
    }
  }

  closeBtn.addEventListener('click', closeLightbox);
  dialogEl.addEventListener('click', (e) => {
    if (e.target === dialogEl) closeLightbox();
  });
  tabsEl.addEventListener('click', (e) => {
    const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-mode]') : null;
    if (!btn) return;
    currentMode = btn.getAttribute('data-mode');
    renderLightbox();
  });
  viewsEl.addEventListener('click', (e) => {
    const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-view-idx]') : null;
    if (!btn) return;
    currentViewIdx = Number(btn.getAttribute('data-view-idx')) || 0;
    renderLightbox();
  });

  // --- Shared Card Renderer (for Collapsible Appendix & Compendium) ---
  function createCardElement(item, provMode = 'all') {
    const forcePlate = provMode === 'plate' && item.hasPlate;
    const forceCanon = provMode === 'canon' && item.hasCanon;
    const showCanon = forceCanon || (!forcePlate && item.hasCanon);
    const activeMedia = showCanon
      ? { src: item.canon[0].src, alt: item.canon[0].alt, label: '1988 Canon', mode: '1988_canon' }
      : { src: item.plate.src, alt: item.plate.alt, label: 'Year 2239 Plate', mode: 'year_2239_plate' };

    const fig = document.createElement('figure');
    fig.className = `equip-card${showCanon ? ' equip-card--canon' : ''}`;
    fig.dataset.equipId = item.id;
    fig.dataset.equipProvenance = activeMedia.mode;
    const safeName = escapeHtml(item.name);
    const safeLabel = escapeHtml(activeMedia.label);
    const safeSrc = escapeHtml(activeMedia.src);
    const safeAlt = escapeHtml(activeMedia.alt);
    const safeTableId = escapeHtml(item.tableId);
    fig.innerHTML = `
      <button type="button" class="equip-card-trigger" aria-label="Inspect ${safeName} (${safeLabel})">
        <div class="equip-card-img-wrap">
          <img src="${safeSrc}" alt="${safeAlt}" width="512" height="512" loading="lazy" decoding="async">
        </div>
        <figcaption class="equip-card-caption">
          <strong>${safeName}</strong>
          <div class="equip-card-meta">
            <span class="equip-badge ${showCanon ? 'equip-badge--canon' : 'equip-badge--plate'}">${safeLabel}</span>
            ${item.tableId ? `<span>#${safeTableId}</span>` : ''}
          </div>
        </figcaption>
      </button>
    `;
    fig.querySelector('.equip-card-trigger').addEventListener('click', () => openLightbox(item, activeMedia.mode));
    return fig;
  }

  // --- Mode 1: Collapsible / Filterable Centia Lore Appendix ---
  const appendixRoot = document.querySelector('[data-equip-appendix]');
  if (appendixRoot) {
    const techSlug = appendixRoot.getAttribute('data-equip-appendix');
    const pageItems = resolvedItems.filter((it) => it.centiaPage === techSlug);
    const gridEl = appendixRoot.querySelector('[data-equip-grid]');
    const searchInput = appendixRoot.querySelector('[data-equip-search]');
    const pills = Array.from(appendixRoot.querySelectorAll('[data-equip-prov]'));
    const countEl = appendixRoot.querySelector('[data-equip-count]');
    const moreBtn = appendixRoot.querySelector('[data-equip-more]');

    let provFilter = 'all';
    let showAll = false;
    const INITIAL_LIMIT = 12;

    function renderAppendix() {
      if (!gridEl) return;
      const q = normalizeName(searchInput?.value || '');
      const filtered = pageItems.filter((it) => {
        if (provFilter === 'canon' && !it.hasCanon) return false;
        if (provFilter === 'plate' && !it.hasPlate) return false;
        if (q && !normalizeName(`${it.name} ${it.tableId}`).includes(q)) return false;
        return true;
      });
      const visible = showAll || q ? filtered : filtered.slice(0, INITIAL_LIMIT);
      gridEl.innerHTML = '';
      visible.forEach((it) => gridEl.appendChild(createCardElement(it, provFilter)));
      if (countEl) {
        countEl.textContent = `Showing ${visible.length} of ${filtered.length} illustrated items`;
      }
      if (moreBtn) {
        if (!showAll && !q && filtered.length > INITIAL_LIMIT) {
          moreBtn.hidden = false;
          moreBtn.textContent = `Show all ${filtered.length} plates`;
        } else {
          moreBtn.hidden = true;
        }
      }
    }

    searchInput?.addEventListener('input', renderAppendix);
    pills.forEach((p) => {
      p.addEventListener('click', () => {
        provFilter = p.getAttribute('data-equip-prov') || 'all';
        pills.forEach((x) => x.setAttribute('aria-pressed', String(x === p)));
        renderAppendix();
      });
    });
    moreBtn?.addEventListener('click', () => {
      showAll = true;
      renderAppendix();
    });
    renderAppendix();
  }

  // --- Mode 2: Dedicated Illustrated Equipment Compendium (/centia/technology/gallery/) ---
  const compendiumRoot = document.querySelector('[data-equip-compendium]');
  if (compendiumRoot) {
    const gridEl = compendiumRoot.querySelector('[data-equip-grid]');
    const searchInput = compendiumRoot.querySelector('[data-equip-search]');
    const catSelect = compendiumRoot.querySelector('[data-equip-category]');
    const tableSelect = compendiumRoot.querySelector('[data-equip-table]');
    const pills = Array.from(compendiumRoot.querySelectorAll('[data-equip-prov]'));
    const countEl = compendiumRoot.querySelector('[data-equip-count]');
    const moreBtn = compendiumRoot.querySelector('[data-equip-more]');

    const PAGE_SIZE = 36;
    let visibleCount = PAGE_SIZE;
    let provFilter = 'all';

    // Populate table dropdown dynamically (scoped to selected category)
    function populateTableDropdown(cat) {
      if (!tableSelect) return;
      const prevValue = tableSelect.value || 'all';
      const scoped = cat === 'all' ? resolvedItems : resolvedItems.filter((i) => i.centiaPage === cat);
      const tableMap = new Map();
      for (const it of scoped) {
        if (it.tableId && !tableMap.has(it.tableId)) {
          const shortTitle = (it.tableTitle || '').replace(/^Table\s*#?\d+\.\d+\s*[-–—:]\s*/i, '').trim();
          tableMap.set(it.tableId, shortTitle ? `Table #${it.tableId} — ${shortTitle}` : `Table #${it.tableId}`);
        }
      }
      const tables = Array.from(tableMap.keys()).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      tableSelect.innerHTML = '<option value="all">All Tables</option>';
      tables.forEach((tid) => {
        const opt = document.createElement('option');
        opt.value = tid;
        opt.textContent = tableMap.get(tid);
        tableSelect.appendChild(opt);
      });
      tableSelect.value = tables.includes(prevValue) ? prevValue : 'all';
    }
    populateTableDropdown('all');

    function renderCompendium() {
      if (!gridEl) return;
      const q = normalizeName(searchInput?.value || '');
      const cat = catSelect?.value || 'all';
      const tbl = tableSelect?.value || 'all';

      const filtered = resolvedItems.filter((it) => {
        if (provFilter === 'canon' && !it.hasCanon) return false;
        if (provFilter === 'plate' && !it.hasPlate) return false;
        if (cat !== 'all' && it.centiaPage !== cat) return false;
        if (tbl !== 'all' && it.tableId !== tbl) return false;
        if (q && !normalizeName(`${it.name} ${it.tableId} ${it.tableTitle} ${it.centiaPage}`).includes(q)) return false;
        return true;
      });

      const slice = filtered.slice(0, visibleCount);
      gridEl.innerHTML = '';
      slice.forEach((it) => gridEl.appendChild(createCardElement(it, provFilter)));

      if (countEl) {
        const canonTotal = filtered.filter((i) => i.hasCanon).length;
        if (provFilter === 'canon') {
          countEl.textContent = `Showing ${slice.length} of ${filtered.length} original 1988 Canon archival illustrations`;
        } else if (provFilter === 'plate') {
          countEl.textContent = `Showing ${slice.length} of ${filtered.length} Year 2239 technical plates`;
        } else {
          countEl.textContent = `Showing ${slice.length} of ${filtered.length} items (${canonTotal} with 1988 Canon art)`;
        }
      }
      if (moreBtn) {
        if (filtered.length > visibleCount) {
          moreBtn.hidden = false;
          moreBtn.textContent = `Load more (${filtered.length - visibleCount} remaining)`;
        } else {
          moreBtn.hidden = true;
        }
      }
    }

    const resetAndRender = () => {
      visibleCount = PAGE_SIZE;
      renderCompendium();
    };
    searchInput?.addEventListener('input', resetAndRender);
    catSelect?.addEventListener('change', () => {
      populateTableDropdown(catSelect.value || 'all');
      resetAndRender();
    });
    tableSelect?.addEventListener('change', resetAndRender);
    pills.forEach((p) => {
      p.addEventListener('click', () => {
        provFilter = p.getAttribute('data-equip-prov') || 'all';
        pills.forEach((x) => x.setAttribute('aria-pressed', String(x === p)));
        resetAndRender();
      });
    });
    moreBtn?.addEventListener('click', () => {
      visibleCount += PAGE_SIZE;
      renderCompendium();
    });
    renderCompendium();
  }

  // --- Mode 3: Equipment Tables Row Hovercards (/centia/technology/equipment-tables/) ---
  if (document.querySelector('[data-equip-tables-hover]')) {
    const lookupByTableAndName = new Map();
    const lookupByName = new Map();
    for (const item of resolvedItems) {
      const n = normalizeName(item.name);
      if (item.tableId && n) lookupByTableAndName.set(`${item.tableId}|${n}`, item);
      if (n && !lookupByName.has(n)) lookupByName.set(n, item);
    }

    const hoverCard = document.createElement('div');
    hoverCard.id = 'genesis-equip-hovercard';
    hoverCard.setAttribute('popover', 'hint');
    hoverCard.setAttribute('role', 'tooltip');
    hoverCard.className = 'equip-hovercard';
    hoverCard.innerHTML = `
      <img class="equip-hovercard-img" alt="">
      <div class="equip-hovercard-badge"></div>
      <p class="equip-hovercard-title"></p>
      <p class="equip-hovercard-hint"></p>
    `;
    document.body.appendChild(hoverCard);

    const hcImg = hoverCard.querySelector('.equip-hovercard-img');
    const hcBadge = hoverCard.querySelector('.equip-hovercard-badge');
    const hcTitle = hoverCard.querySelector('.equip-hovercard-title');
    const hcHint = hoverCard.querySelector('.equip-hovercard-hint');
    const hasNativePopover = Object.hasOwn(HTMLElement.prototype, 'popover');

    let activeRow = null;
    let openTimer = null;
    let closeTimer = null;

    function hideHover() {
      if (hasNativePopover) {
        try { if (hoverCard.matches(':popover-open')) hoverCard.hidePopover(); } catch (_) {}
      }
      hoverCard.classList.remove('is-open');
      if (activeRow) {
        activeRow.classList.remove('is-equip-hover-active');
        activeRow = null;
      }
    }

    function positionHover(row) {
      const r = row.getBoundingClientRect();
      const c = hoverCard.getBoundingClientRect();
      const pad = 12;
      let left = Math.min(Math.max(r.left + 24, pad), Math.max(pad, window.innerWidth - c.width - pad));
      let top = r.bottom + 8;
      if (top + c.height > window.innerHeight - pad && r.top - c.height - 8 >= pad) {
        top = r.top - c.height - 8;
      }
      hoverCard.style.left = `${Math.round(left)}px`;
      hoverCard.style.top = `${Math.round(Math.max(pad, top))}px`;
    }

    function showHover(row, item) {
      hcImg.src = item.primary.src;
      hcImg.alt = item.primary.alt;
      hcBadge.innerHTML = `<span class="equip-badge ${item.hasCanon ? 'equip-badge--canon' : 'equip-badge--plate'}">${escapeHtml(item.primary.label)}</span>`;
      hcTitle.textContent = item.name;
      hcHint.textContent = item.hasBoth
        ? 'Click to inspect & toggle 1988 Canon / Year 2239 Plate'
        : 'Click to inspect full technical plate';

      if (activeRow && activeRow !== row) activeRow.classList.remove('is-equip-hover-active');
      if (hasNativePopover) {
        try { if (!hoverCard.matches(':popover-open')) hoverCard.showPopover(); } catch (_) {}
      }
      hoverCard.classList.add('is-open');
      positionHover(row);
      row.classList.add('is-equip-hover-active');
      activeRow = row;
    }

    const scheduleOpen = (row, item) => {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      openTimer = setTimeout(() => showHover(row, item), activeRow ? 0 : 160);
    };
    const scheduleClose = () => {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      closeTimer = setTimeout(hideHover, 140);
    };

    hoverCard.addEventListener('pointerenter', () => clearTimeout(closeTimer));
    hoverCard.addEventListener('pointerleave', scheduleClose);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideHover(); });

    const content = document.querySelector('.post-content');
    if (content) {
      let currentTableId = '';
      const walker = document.createTreeWalker(content, NodeFilter.SHOW_ELEMENT);
      let node;
      while ((node = walker.nextNode())) {
        if (/^H[2-4]$/.test(node.tagName)) {
          const m = (node.textContent || '').match(/Table\s*#?\s*(\d+\.\d+)/i);
          if (m) currentTableId = m[1];
        } else if (node.tagName === 'TR' && node.parentElement?.tagName !== 'THEAD') {
          const firstCell = node.querySelector('td, th');
          if (!firstCell) continue;
          const cellNorm = normalizeName(firstCell.textContent || '');
          if (!cellNorm) continue;
          const matched =
            (currentTableId && lookupByTableAndName.get(`${currentTableId}|${cellNorm}`)) ||
            lookupByName.get(cellNorm);
          if (!matched) continue;

          node.classList.add('equip-row-has-art');
          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = `equip-row-pill ${matched.hasCanon ? 'equip-row-pill--canon' : 'equip-row-pill--plate'}`;
          pill.textContent = matched.hasCanon ? '1988 Canon' : 'Plate';
          pill.setAttribute('aria-label', `Inspect ${matched.name} (${matched.primary.label})`);
          pill.addEventListener('click', (e) => {
            e.stopPropagation();
            hideHover();
            openLightbox(matched);
          });
          firstCell.appendChild(pill);

          node.addEventListener('pointerenter', (e) => {
            if (e.pointerType === 'mouse' || e.pointerType === 'pen') scheduleOpen(node, matched);
          });
          node.addEventListener('pointerleave', (e) => {
            if (e.pointerType === 'mouse' || e.pointerType === 'pen') scheduleClose();
          });
          pill.addEventListener('focus', () => scheduleOpen(node, matched));
          pill.addEventListener('blur', scheduleClose);
        }
      }
    }
  }
})();
