(function() {
  let searchIndex = null;
  let searchIndexPromise = null;
  const searchInputId = 'search-input';
  const searchResultsId = 'search-results';

  async function yieldToMain() {
    if (window.scheduler && typeof window.scheduler.yield === 'function') {
      return await window.scheduler.yield();
    }
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(rawUrl) {
    const val = String(rawUrl || '').trim();
    if (!val) return '#';
    if (val.startsWith('/')) return val;
    try {
      const parsed = new URL(val);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch {}
    return '#';
  }

  function ensureSearchIndex() {
    if (searchIndex) return Promise.resolve(searchIndex);
    if (!searchIndexPromise) {
      searchIndexPromise = fetch('/search-index.json')
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Search index HTTP ${response.status}`);
          }
          return response.json();
        })
        .then((data) => {
          searchIndex = Array.isArray(data) ? data : [];
          return searchIndex;
        })
        .catch((e) => {
          console.error('Failed to load search index:', e);
          searchIndexPromise = null;
          return [];
        });
    }
    return searchIndexPromise;
  }

  function initSearch() {
    const input = document.getElementById(searchInputId);
    const resultsContainer = document.getElementById(searchResultsId);

    if (!input || !resultsContainer) return;

    // Search keyboard shortcut popup tooltip
    let hintPopup = document.getElementById('search-shortcut-hint');
    if (!hintPopup && input.parentElement) {
      hintPopup = document.createElement('div');
      hintPopup.id = 'search-shortcut-hint';
      hintPopup.className = 'search-shortcut-hint';
      hintPopup.innerHTML = `
        <span>Shortcut: press <kbd>/</kbd> or <kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd> to search anytime</span>
        <button type="button" class="hint-close" aria-label="Dismiss hint" title="Dismiss">×</button>
      `;
      input.parentElement.appendChild(hintPopup);

      const hintCloseBtn = hintPopup.querySelector('.hint-close');
      if (hintCloseBtn) {
        hintCloseBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          hideHint();
        });
      }
    }

    let hintTimer = null;
    function showHint() {
      if (!hintPopup) return;
      hintPopup.classList.add('is-visible');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => {
        hideHint();
      }, 4500);
    }

    function hideHint() {
      if (!hintPopup) return;
      hintPopup.classList.remove('is-visible');
      clearTimeout(hintTimer);
    }

    let searchDebounceTimer = null;
    let searchAnalyticsTimer = null;
    let latestQuery = '';

    input.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase().trim();
      latestQuery = query;
      clearTimeout(searchDebounceTimer);
      clearTimeout(searchAnalyticsTimer);

      if (query.length < 2) {
        resultsContainer.innerHTML = '';
        resultsContainer.style.display = 'none';
        return;
      }

      hideHint();

      searchDebounceTimer = setTimeout(async () => {
        const items = await ensureSearchIndex();
        if (latestQuery !== query) return;

        const results = [];
        let deadline = performance.now() + 50;
        for (let i = 0; i < items.length; i++) {
          const page = items[i];
          if (!page || typeof page !== 'object') continue;
          const titleMatch = typeof page.title === 'string' && page.title.toLowerCase().includes(query);
          const descMatch = typeof page.description === 'string' && page.description.toLowerCase().includes(query);
          const contentMatch = typeof page.content === 'string' && page.content.toLowerCase().includes(query);
          if (titleMatch || descMatch || contentMatch) {
            results.push(page);
            if (results.length >= 8) break;
          }
          if (performance.now() >= deadline) {
            await yieldToMain();
            if (latestQuery !== query) return;
            deadline = performance.now() + 50;
          }
        }

        if (latestQuery !== query) return;
        renderResults(results, resultsContainer, query);

        searchAnalyticsTimer = setTimeout(() => {
          if (typeof window.gtag === 'function' && query.length >= 2) {
            window.gtag('event', 'search', {
              search_term: query.slice(0, 80),
              results_count: results.length,
              surface: 'portal'
            });
          }
        }, 700);
      }, 120);
    });

    resultsContainer.addEventListener('click', (e) => {
      const item = e.target && typeof e.target.closest === 'function'
        ? e.target.closest('a.search-result-item')
        : null;
      if (item && typeof window.gtag === 'function') {
        window.gtag('event', 'select_content', {
          content_type: 'search_result',
          item_id: (item.getAttribute('href') || '').slice(0, 100),
          surface: 'portal'
        });
      }
    });

    // Close results and hint when clicking outside
    document.addEventListener('click', (e) => {
      if (!input.contains(e.target) && !resultsContainer.contains(e.target) && (!hintPopup || !hintPopup.contains(e.target))) {
        resultsContainer.style.display = 'none';
        hideHint();
      }
    });

    input.addEventListener('focus', () => {
      ensureSearchIndex();
      if (resultsContainer.children.length > 0) {
        resultsContainer.style.display = 'block';
      } else {
        showHint();
      }
    });

    const utilitySearchBtn = document.getElementById('utility-search-btn');
    if (utilitySearchBtn) {
      utilitySearchBtn.addEventListener('click', () => {
        ensureSearchIndex();
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus();
        input.select();
        showHint();
      });
    }

    // Global keyboard shortcut: '/' or 'Cmd/Ctrl + K' focuses search input
    document.addEventListener('keydown', (e) => {
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (activeTag === 'input' || activeTag === 'textarea' || (document.activeElement && document.activeElement.isContentEditable)) {
        if (e.key === 'Escape') {
          resultsContainer.style.display = 'none';
          hideHint();
          input.blur();
        }
        return;
      }

      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || e.key === '/') {
        e.preventDefault();
        input.focus();
        input.select();
        showHint();
      }
    });
  }

  function appendHighlightParam(rawUrl, query) {
    const cleanUrl = sanitizeUrl(rawUrl);
    if (!query || cleanUrl === '#') return cleanUrl;
    try {
      const parsed = new URL(cleanUrl, window.location.origin);
      parsed.searchParams.set('hl', query.slice(0, 80));
      return parsed.origin === window.location.origin
        ? `${parsed.pathname}${parsed.search}${parsed.hash}`
        : parsed.href;
    } catch {
      return cleanUrl;
    }
  }

  function renderResults(results, container, query) {
    if (results.length === 0) {
      container.innerHTML = '<div class="search-no-results">No matches found in the archives.</div>';
    } else {
      container.innerHTML = results.map((res) => {
        const safeUrl = escapeHtml(appendHighlightParam(res && res.url, query));
        const safeTitle = escapeHtml(res && res.title ? res.title : 'Untitled Entry');
        const snippetRaw =
          (res && typeof res.description === 'string' && res.description) ||
          (res && typeof res.content === 'string' && res.content
            ? `${res.content.substring(0, 100)}...`
            : '');
        return `
        <a href="${safeUrl}" class="search-result-item">
          <div class="search-result-title">${safeTitle}</div>
          <div class="search-result-snippet">${escapeHtml(snippetRaw)}</div>
        </a>
      `;
      }).join('');
    }
    container.style.display = 'block';
  }

  function initSearchParamHighlight() {
    let rawTerm;
    try {
      rawTerm = (new URLSearchParams(window.location.search).get('hl') || '').trim();
    } catch {
      return;
    }
    if (rawTerm.length < 2) return;

    const root =
      document.querySelector('.type-docs .post-content') ||
      document.querySelector('main article') ||
      document.querySelector('main') ||
      document.body;
    if (!root) return;

    const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'SVG', 'DIALOG']);
    const treeWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.closest('nav, footer, .docs-nav, .binder-pager, .search-hl-bar, [aria-hidden="true"]')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const allTextNodes = [];
    let currentNode = treeWalker.nextNode();
    while (currentNode) {
      allTextNodes.push(currentNode);
      currentNode = treeWalker.nextNode();
    }

    const lowerTerm = rawTerm.toLowerCase();
    const supportsCustomHighlight = typeof window.CSS !== 'undefined' && Boolean(window.CSS.highlights) && typeof window.Highlight === 'function';
    const matches = [];
    const fallbackMarks = [];

    if (supportsCustomHighlight) {
      for (const textNode of allTextNodes) {
        const lowerText = textNode.nodeValue.toLowerCase();
        let pos = lowerText.indexOf(lowerTerm);
        while (pos !== -1) {
          const range = new Range();
          range.setStart(textNode, pos);
          range.setEnd(textNode, pos + rawTerm.length);
          matches.push(range);
          pos = lowerText.indexOf(lowerTerm, pos + rawTerm.length);
        }
      }
    } else {
      for (const textNode of allTextNodes) {
        const text = textNode.nodeValue;
        const lowerText = text.toLowerCase();
        let pos = lowerText.indexOf(lowerTerm);
        if (pos === -1) continue;

        const frag = document.createDocumentFragment();
        let last = 0;
        while (pos !== -1) {
          if (pos > last) frag.append(text.slice(last, pos));
          const mark = document.createElement('mark');
          mark.className = 'search-hl-fallback';
          mark.textContent = text.slice(pos, pos + rawTerm.length);
          frag.append(mark);
          fallbackMarks.push(mark);
          matches.push(mark);
          last = pos + rawTerm.length;
          pos = lowerText.indexOf(lowerTerm, last);
        }
        if (last < text.length) frag.append(text.slice(last));
        textNode.replaceWith(frag);
      }
    }

    if (matches.length === 0) return;

    let activeIndex = 0;

    function applyHighlights() {
      if (supportsCustomHighlight) {
        window.CSS.highlights.clear();
        const allHighlight = new window.Highlight(...matches);
        allHighlight.priority = 0;
        const activeHighlight = new window.Highlight(matches[activeIndex]);
        activeHighlight.priority = 1;
        window.CSS.highlights.set('search-results', allHighlight);
        window.CSS.highlights.set('search-results-active', activeHighlight);
      } else {
        fallbackMarks.forEach((m, i) => {
          m.classList.toggle('is-active', i === activeIndex);
        });
      }
    }

    function scrollToMatch(index) {
      activeIndex = (index + matches.length) % matches.length;
      applyHighlights();
      const target = matches[activeIndex];
      try {
        const rect = target.getBoundingClientRect();
        const targetTop = rect.top + window.scrollY - Math.round(window.innerHeight * 0.32);
        window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      } catch {
        const el = target instanceof Element ? target : target.startContainer && target.startContainer.parentElement;
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      if (countEl) {
        countEl.textContent = `${activeIndex + 1} / ${matches.length}`;
      }
    }

    function clearHighlights() {
      if (supportsCustomHighlight) {
        window.CSS.highlights.delete('search-results');
        window.CSS.highlights.delete('search-results-active');
      } else {
        for (const mark of fallbackMarks) {
          if (mark.parentNode) {
            mark.replaceWith(document.createTextNode(mark.textContent || ''));
          }
        }
      }
      if (bar && bar.parentNode) bar.remove();
      try {
        const clean = new URL(window.location.href);
        clean.searchParams.delete('hl');
        window.history.replaceState(null, '', `${clean.pathname}${clean.search}${clean.hash}`);
      } catch {}
    }

    const bar = document.createElement('aside');
    bar.className = 'search-hl-bar';
    bar.setAttribute('aria-label', 'Search match navigation');
    bar.innerHTML = `
      <span class="search-hl-label">Match <strong class="search-hl-count">1 / ${matches.length}</strong> for &ldquo;<span class="search-hl-term">${escapeHtml(rawTerm)}</span>&rdquo;</span>
      <div class="search-hl-actions">
        <button type="button" class="search-hl-btn" data-hl-nav="-1" aria-label="Previous match">&uarr;</button>
        <button type="button" class="search-hl-btn" data-hl-nav="1" aria-label="Next match">&darr;</button>
        <button type="button" class="search-hl-btn search-hl-close" aria-label="Clear search highlights">&times;</button>
      </div>
    `;
    document.body.appendChild(bar);

    const countEl = bar.querySelector('.search-hl-count');
    bar.querySelectorAll('[data-hl-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        scrollToMatch(activeIndex + Number(btn.getAttribute('data-hl-nav')));
      });
    });
    const closeBtn = bar.querySelector('.search-hl-close');
    if (closeBtn) closeBtn.addEventListener('click', clearHighlights);

    scrollToMatch(0);
  }

  function boot() {
    initSearch();
    initSearchParamHighlight();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
