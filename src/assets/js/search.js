(function() {
  let searchIndex = null;
  const searchInputId = 'search-input';
  const searchResultsId = 'search-results';

  async function initSearch() {
    try {
      const response = await fetch('/search-index.json');
      searchIndex = await response.json();
    } catch (e) {
      console.error('Failed to load search index:', e);
    }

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

      hintPopup.querySelector('.hint-close').addEventListener('click', (e) => {
        e.stopPropagation();
        hideHint();
      });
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

    let searchAnalyticsTimer = null;

    input.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase().trim();
      if (query.length < 2) {
        resultsContainer.innerHTML = '';
        resultsContainer.style.display = 'none';
        clearTimeout(searchAnalyticsTimer);
        return;
      }

      hideHint();

      const results = (searchIndex || []).filter(page => {
        return page.title.toLowerCase().includes(query) || 
               page.description.toLowerCase().includes(query) ||
               page.content.toLowerCase().includes(query);
      }).slice(0, 8); // Limit to top 8 results

      renderResults(results, resultsContainer);

      clearTimeout(searchAnalyticsTimer);
      searchAnalyticsTimer = setTimeout(() => {
        if (typeof window.gtag === 'function' && query.length >= 2) {
          window.gtag('event', 'search', {
            search_term: query.slice(0, 80),
            results_count: results.length,
            surface: 'portal'
          });
        }
      }, 700);
    });

    resultsContainer.addEventListener('click', (e) => {
      const item = e.target.closest('a.search-result-item');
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
      if (resultsContainer.children.length > 0) {
        resultsContainer.style.display = 'block';
      } else {
        showHint();
      }
    });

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
      container.innerHTML = results.map(res => `
        <a href="${res.url}" class="search-result-item">
          <div class="search-result-title">${res.title}</div>
          <div class="search-result-snippet">${res.description || res.content.substring(0, 100) + '...'}</div>
        </a>
      `).join('');
    }
    container.style.display = 'block';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSearch);
  } else {
    initSearch();
  }
})();
