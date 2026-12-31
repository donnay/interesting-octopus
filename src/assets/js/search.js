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
    } catch (err) {}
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
        renderResults(results, resultsContainer);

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

  function renderResults(results, container) {
    if (results.length === 0) {
      container.innerHTML = '<div class="search-no-results">No matches found in the archives.</div>';
    } else {
      container.innerHTML = results.map((res) => {
        const safeUrl = escapeHtml(sanitizeUrl(res && res.url));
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSearch);
  } else {
    initSearch();
  }
})();
