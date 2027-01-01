/**
 * Main JS file for theme behaviours
 */
document.addEventListener('DOMContentLoaded', function() {
  // Responsive video embeds
  let videoEmbeds = [
    'iframe[src*="youtube.com"]',
    'iframe[src*="vimeo.com"]'
  ];
  if(typeof window.reframe === 'function') {
    window.reframe(videoEmbeds.join(','));
  }

  // Handle main navigation menu toggling on small screens
  function menuToggleHandler(e) {
    e.preventDefault();
    const isOpened = document.body.classList.toggle('menu--opened');
    const menuOpenBtn = document.getElementById('menu-open');
    if (menuOpenBtn) {
      menuOpenBtn.setAttribute('aria-expanded', isOpened ? 'true' : 'false');
    }
    if (isOpened) {
      const closeBtn = document.getElementById('menu-close');
      if (closeBtn) closeBtn.focus();
    } else if (menuOpenBtn) {
      menuOpenBtn.focus();
    }
  }

  // Handle docs navigation menu toggling on small screens
  function docsNavToggleHandler(e) {
    e.preventDefault();
    const isOpened = document.body.classList.toggle('docs-menu--opened');
    const docsNavToggle = document.getElementById('docs-nav-toggle');
    if (docsNavToggle) {
      docsNavToggle.setAttribute('aria-expanded', isOpened ? 'true' : 'false');
    }
  }

  // Handle submenu toggling
  function submenuToggleHandler(e) {
    e.preventDefault();
    const parent = this.parentNode;
    const isActive = parent.classList.toggle('active');
    this.setAttribute('aria-expanded', isActive ? 'true' : 'false');

    // Defer sidebar DOM scan + storage persistence so toggle paints without blocking INP
    setTimeout(function() {
      try {
        const activeItems = [];
        document.querySelectorAll('#docs-menu .docs-menu-item.has-children').forEach(function(item, idx) {
          if (item.classList.contains('active')) {
            const link = item.querySelector(':scope > a');
            const href = link ? link.getAttribute('href') : String(idx);
            activeItems.push(href);
          }
        });
        sessionStorage.setItem('expandedDocsMenus', JSON.stringify(activeItems));
      } catch {}
    }, 0);
  }

  // Close mobile menus on Escape key for keyboard accessibility
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Escape') return;
    if (document.body.classList.contains('menu--opened')) {
      document.body.classList.remove('menu--opened');
      const menuOpenBtn = document.getElementById('menu-open');
      if (menuOpenBtn) {
        menuOpenBtn.setAttribute('aria-expanded', 'false');
        menuOpenBtn.focus();
      }
    }
    if (document.body.classList.contains('docs-menu--opened')) {
      document.body.classList.remove('docs-menu--opened');
      const docsNavToggle = document.getElementById('docs-nav-toggle');
      if (docsNavToggle) {
        docsNavToggle.setAttribute('aria-expanded', 'false');
        docsNavToggle.focus();
      }
    }
  });

  // Mark active sidebar link with aria-current="page" and sync aria-expanded on pre-expanded toggles
  (function syncSidebarAria() {
    const currentPath = window.location.pathname.replace(/\/index\.html$/, '/');
    document.querySelectorAll('#docs-menu a[href]').forEach(function(link) {
      const href = (link.getAttribute('href') || '').replace(/\/index\.html$/, '/');
      if (href && href === currentPath) {
        link.setAttribute('aria-current', 'page');
      }
    });
    document.querySelectorAll('#docs-menu .docs-menu-item.has-children').forEach(function(item) {
      const btn = item.querySelector(':scope > .docs-submenu-toggle');
      if (btn) {
        btn.setAttribute('aria-expanded', item.classList.contains('active') ? 'true' : 'false');
      }
    });
  })();

  window.addMainNavigationHandlers = function() {
    const menuToggle = document.querySelectorAll('.menu-toggle');
    if (menuToggle) {
      for (let i = 0; i < menuToggle.length; i++) {
        menuToggle[i].addEventListener('click', menuToggleHandler, false);
      }
    }

    const submenuToggle = document.querySelectorAll('.submenu-toggle');
    if (submenuToggle) {
      for (let i = 0; i < submenuToggle.length; i++) {
        submenuToggle[i].addEventListener('click', submenuToggleHandler, false);
      }
    }
  };

  window.removeMainNavigationHandlers = function() {
    // Remove nav related classes on page load
    document.body.classList.remove('menu--opened');

    const menuToggle = document.querySelectorAll('.menu-toggle');
    if (menuToggle) {
      for (let i = 0; i < menuToggle.length; i++) {
        menuToggle[i].removeEventListener('click', menuToggleHandler, false);
      }
    }

    const submenuToggle = document.querySelectorAll('.submenu-toggle');
    if (submenuToggle) {
      for (let i = 0; i < submenuToggle.length; i++) {
        submenuToggle[i].removeEventListener('click', submenuToggleHandler, false);
      }
    }
  };

  window.addDocsNavigationHandlers = function() {
    const docsNavToggle = document.getElementById('docs-nav-toggle');
    if (docsNavToggle) {
      docsNavToggle.addEventListener('click', docsNavToggleHandler, false);
    }

    const docsSubmenuToggle = document.querySelectorAll('.docs-submenu-toggle');
    if (docsSubmenuToggle) {
      for (let i = 0; i < docsSubmenuToggle.length; i++) {
        docsSubmenuToggle[i].addEventListener('click', submenuToggleHandler, false);
      }
    }
  };

  window.removeDocsNavigationHandlers = function() {
    // Remove docs nav related classes on page load
    document.body.classList.remove('docs-menu--opened');

    const docsNavToggle = document.getElementById('docs-nav-toggle');
    if (docsNavToggle) {
      docsNavToggle.removeEventListener('click', docsNavToggleHandler, false);
    }

    const docsSubmenuToggle = document.querySelectorAll('.docs-submenu-toggle');
    if (docsSubmenuToggle) {
      for (let i = 0; i < docsSubmenuToggle.length; i++) {
        docsSubmenuToggle[i].removeEventListener('click', submenuToggleHandler, false);
      }
    }
  };

  function closestFromTarget(event, selector) {
    if (!event || !event.target || typeof event.target.closest !== 'function') {
      return null;
    }
    return event.target.closest(selector);
  }

  function isBrowserExtensionSource(source) {
    const raw = String(source || '').trim();
    if (!raw) return false;
    return /(?:chrome|moz|safari|safari-web)-extension:\/\//i.test(raw);
  }

  function sanitizeSourceFile(rawSource) {
    const raw = String(rawSource || '').trim();
    if (!raw || isBrowserExtensionSource(raw)) return '';
    const withoutHash = raw.split('#')[0].split('?')[0];
    try {
      const parsed = new URL(withoutHash);
      if (window.location && window.location.origin && parsed.origin === window.location.origin) {
        return parsed.pathname.slice(0, 100);
      }
      return (parsed.origin + parsed.pathname).slice(0, 100);
    } catch {
      return withoutHash.slice(0, 100);
    }
  }

  window.addPageNavLinks = function() {
    const pageToc = document.getElementById('page-nav-inside');
    const pageTocContainer = document.getElementById('page-nav-link-container');

    if (pageToc && pageTocContainer) {
      const pageContent = document.querySelector('.type-docs .post-content');

      // If this is the Universum index with static story links, preserve them
      if (document.querySelector('.universum-nav')) {
        pageToc.classList.add('has-links');
        return;
      }

      // Create in-page navigation
      const headerLinks = getHeaderLinks({
        root: pageContent
      });
      if (headerLinks.length > 0) {
        pageToc.classList.add('has-links');
        const pageNavEl = document.getElementById('page-nav');
        if (pageNavEl) pageNavEl.classList.add('has-toc-links');
        renderHeaderLinks(pageTocContainer, headerLinks);

        const pageNavToggle = document.getElementById('page-nav-toggle');
        if (pageNavToggle && !pageNavToggle.dataset.bound) {
          pageNavToggle.dataset.bound = '1';
          pageNavToggle.addEventListener('click', function() {
            const expanded = pageToc.classList.toggle('is-expanded');
            pageNavToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
          });
          pageTocContainer.addEventListener('click', function(e) {
            if (closestFromTarget(e, 'a') && pageToc.classList.contains('is-expanded')) {
              pageToc.classList.remove('is-expanded');
              pageNavToggle.setAttribute('aria-expanded', 'false');
            }
          });
        }
      }

      // Scroll to anchors
      let scroll = typeof window.SmoothScroll === 'function' ? new window.SmoothScroll('[data-scroll]') : null;
      let hash = '';
      try {
        hash = window.decodeURI(location.hash.replace('#', ''));
      } catch {
        hash = '';
      }
      if (hash !== '' && scroll) {
        window.setTimeout( function(){
          let anchor = document.getElementById(hash);
          if (anchor) {
            scroll.animateScroll(anchor);
          }
        }, 0);
      }

      // Highlight current anchor
      let pageTocLinks = pageTocContainer.getElementsByTagName('a');
      if (pageTocLinks.length > 0 && typeof window.Gumshoe === 'function') {
        const hasValidTocTarget = Array.prototype.some.call(pageTocLinks, function(link) {
          if (!link.hash || link.hash.length <= 1) return false;
          try {
            return Boolean(document.getElementById(decodeURIComponent(link.hash.slice(1))));
          } catch {
            return false;
          }
        });
        if (hasValidTocTarget) {
          new window.Gumshoe('#page-nav-inside a', {
            nested: true,
            nestedClass: 'active-parent'
          });
        }
      }

      // Add link to page content headings
      let pageHeadings = getElementsByTagNames(pageContent, ["h2", "h3"]);
      for (let i = 0; i < pageHeadings.length; i++) {
        let heading = pageHeadings[i];
        if (typeof heading.id !== "undefined" && heading.id !== "") {
          heading.insertBefore(anchorForId(heading.id), heading.firstChild);
        }
      }

      // Copy link url
      if (typeof window.ClipboardJS === 'function') {
        new window.ClipboardJS('.hash-link', {
          text: function(trigger) {
            return window.location.href.replace(window.location.hash,"") + trigger.getAttribute('href');
          }
        });
      }
    }
  }

  window.removePageNavLinks = function() {
    const pageToc = document.getElementById('page-nav-inside');
    const pageTocContainer = document.getElementById('page-nav-link-container');

    if (pageToc && pageTocContainer) {
      pageToc.classList.remove('has-links');
      while (pageTocContainer.firstChild) {
        pageTocContainer.removeChild(pageTocContainer.firstChild);
      }
    }
  }

  function getElementsByTagNames(root, tagNames) {
    let elements = [];
    if (!root) return elements;
    for (let i = 0; i < root.children.length; i++) {
      let element = root.children[i];
      let tagName = element.nodeName.toLowerCase();
      if (tagNames.includes(tagName)) {
        elements.push(element);
      }
      elements = elements.concat(getElementsByTagNames(element, tagNames));
    }
    return elements;
  }

  function createLinksForHeaderElements(elements) {
    let result = [];
    let stack = [
      {
        level: 0,
        children: result
      }
    ];
    let re = /^h(\d)$/;
    for (let i = 0; i < elements.length; i++) {
      let element = elements[i];
      let tagName = element.nodeName.toLowerCase();
      let match = re.exec(tagName);
      if (!match) {
        console.warn("can not create links to non header element");
        continue;
      }
      let headerLevel = parseInt(match[1], 10);
      if (!element.id) {
        if (!element.textContent) {
          console.warn(
            "can not create link to element without id and without text content"
          );
          continue;
        }
        element.id = element.textContent
          .toLowerCase()
          .replace(/[^\w]+/g, "_")
          .replace(/^_/, "")
          .replace(/_$/, "");
      }
      let link = document.createElement("a");
      link.href = "#" + element.id;
      link.setAttribute('data-scroll', '');
      link.appendChild(document.createTextNode(element.textContent));
      let obj = {
        id: element.id,
        level: headerLevel,
        textContent: element.textContent,
        element: element,
        link: link,
        children: []
      };
      if (headerLevel > stack[stack.length - 1].level) {
        stack[stack.length - 1].children.push(obj);
        stack.push(obj);
      } else {
        while (headerLevel <= stack[stack.length - 1].level && stack.length > 1) {
          stack.pop();
        }
        stack[stack.length - 1].children.push(obj);
        stack.push(obj);
      }
    }
    return result;
  }

  function getHeaderLinks(options = {}) {
    let tagNames = options.tagNames || ["h2", "h3"];
    let root = options.root || document.body;
    let headerElements = getElementsByTagNames(root, tagNames);
    return createLinksForHeaderElements(headerElements);
  }

  function renderHeaderLinks(element, links) {
    if (links.length === 0) {
      return;
    }
    let ulElm = document.createElement("ul");
    for (let i = 0; i < links.length; i++) {
      let liElm = document.createElement("li");
      liElm.append(links[i].link);
      if (links[i].children.length > 0) {
        renderHeaderLinks(liElm, links[i].children);
      }
      ulElm.appendChild(liElm);
    }
    element.appendChild(ulElm);
  }

  function anchorForId(id) {
    let anchor = document.createElement("a");
    anchor.setAttribute("class", "hash-link");
    anchor.setAttribute("data-scroll", "");
    anchor.href = "#" + id;
    anchor.innerHTML = '<span class="screen-reader-text">Copy</span>';
    return anchor;
  }

  function initActiveNavState() {
    const currentPath = window.location.pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';

    // 1. Restore any previously user-expanded menus from sessionStorage
    try {
      const saved = sessionStorage.getItem('expandedDocsMenus');
      if (saved) {
        const expandedHrefs = JSON.parse(saved);
        if (Array.isArray(expandedHrefs)) {
          document.querySelectorAll('#docs-menu .docs-menu-item.has-children').forEach(function(item, idx) {
            const link = item.querySelector(':scope > a');
            const href = link ? link.getAttribute('href') : String(idx);
            if (expandedHrefs.includes(href)) {
              item.classList.add('active');
            }
          });
        }
      }
    } catch {}

    // 2. Highlight current link in docs sidebar and keep parent expanded
    const docsLinks = document.querySelectorAll('#docs-menu a');
    docsLinks.forEach(function(a) {
      const href = a.getAttribute('href');
      if (!href) return;
      const normalizedHref = href.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
      
      if (normalizedHref === currentPath) {
        const li = a.closest('.docs-menu-item');
        if (li) {
          li.classList.add('current');
          a.setAttribute('aria-current', 'page');

          // Walk up and ensure all parent submenus are marked active (expanded)
          let parentEl = li.parentElement;
          while (parentEl && parentEl.id !== 'docs-menu') {
            if (parentEl.classList.contains('docs-menu-item') && parentEl.classList.contains('has-children')) {
              parentEl.classList.add('active');
            }
            if (parentEl.classList.contains('docs-submenu')) {
              const parentLi = parentEl.closest('.docs-menu-item.has-children');
              if (parentLi) {
                parentLi.classList.add('active');
              }
            }
            parentEl = parentEl.parentElement;
          }
        }
      }
    });

    // 3. Highlight current link in header menu if present
    const headerLinks = document.querySelectorAll('#main-navigation .menu-item a, .site-navigation .menu-item a');
    let matchedParent = null;

    headerLinks.forEach(function(a) {
      const href = a.getAttribute('href');
      if (!href) return;
      const normalizedHref = href.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
      if (normalizedHref === currentPath) {
        const li = a.closest('.menu-item');
        if (li) {
          li.classList.add('current');
          a.setAttribute('aria-current', 'page');
          const parentItem = li.parentElement ? li.parentElement.closest('.menu-item.has-children') : null;
          if (parentItem) {
            parentItem.classList.add('current-parent');
            matchedParent = parentItem;
          }
        }
      }
    });

    // 4. Map sub-pages to their parent Caudex top-level menu item if not already matched
    if (!matchedParent) {
      const topMenuItems = document.querySelectorAll('#main-navigation .menu > .menu-item.has-children');
      let targetSection = null;

      if (currentPath === '/regulum' || currentPath.startsWith('/regulum/')) {
        targetSection = 'Caudex Regulum';
      } else if (currentPath === '/centia' || currentPath.startsWith('/centia/')) {
        targetSection = 'Caudex Centia';
      } else if (currentPath.startsWith('/universum')) {
        targetSection = 'Caudex Universum';
      }

      if (targetSection) {
        topMenuItems.forEach(function(item) {
          const directLink = item.querySelector(':scope > a');
          if (directLink && directLink.textContent.trim().includes(targetSection)) {
            item.classList.add('current-parent');
          }
        });
      }
    }
  }

  function initThemeToggle() {
    const themeToggleBtn = document.getElementById('theme-toggle');
    if (!themeToggleBtn) return;

    function getCurrentTheme() {
      if (document.documentElement.classList.contains('theme-dark')) {
        return 'theme-dark';
      }
      if (document.documentElement.classList.contains('theme-light')) {
        return 'theme-light';
      }
      return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'theme-dark' : 'theme-light';
    }

    function applyTheme(theme) {
      document.documentElement.classList.remove('theme-light', 'theme-dark');
      document.documentElement.classList.add(theme);
      if (document.body) {
        document.body.classList.remove('theme-light', 'theme-dark');
        document.body.classList.add(theme);
      }
      try {
        localStorage.setItem('genesis_theme', theme);
      } catch {}
      
      const isDark = theme === 'theme-dark';
      themeToggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      themeToggleBtn.setAttribute('title', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    }

    // Set initial button state
    const current = getCurrentTheme();
    themeToggleBtn.setAttribute('aria-pressed', current === 'theme-dark' ? 'true' : 'false');
    themeToggleBtn.setAttribute('title', current === 'theme-dark' ? 'Switch to light theme' : 'Switch to dark theme');

    function toggleThemeAction(e) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      const active = getCurrentTheme();
      const nextTheme = active === 'theme-dark' ? 'theme-light' : 'theme-dark';
      applyTheme(nextTheme);
    }

    themeToggleBtn.addEventListener('click', toggleThemeAction, false);

    // Listen for system theme changes if user hasn't set an explicit preference
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e) {
        try {
          if (!localStorage.getItem('genesis_theme')) {
            applyTheme(e.matches ? 'theme-dark' : 'theme-light');
          }
        } catch {}
      });
    }
  }

  function initBackToTop() {
    const btn = document.getElementById('back-to-top');
    if (!btn) return;

    function handleScroll() {
      if (window.scrollY > 400) {
        btn.classList.add('visible');
      } else {
        btn.classList.remove('visible');
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function isPortalAdminUser(parsed) {
    if (!parsed || parsed.emailVerified !== true || !parsed.email || typeof parsed.email !== 'string') {
      return false;
    }
    const lower = parsed.email.trim().toLowerCase();
    return lower.endsWith('@theengine.com') || lower === 'kevindclarke@gmail.com';
  }

  function initPortalUserMenu() {
    const wrapper = document.getElementById('portal-user-menu-wrapper');
    const btn = document.getElementById('portal-user-menu-btn');
    const label = document.getElementById('portal-user-menu-label');
    const dropdown = document.getElementById('portal-user-menu-dropdown');
    const headerBox = document.getElementById('portal-user-menu-header');
    const nameEl = document.getElementById('portal-user-menu-name');
    const emailEl = document.getElementById('portal-user-menu-email');
    const signInLink = document.getElementById('portal-user-signin-link');
    const logoutWrap = document.getElementById('portal-user-logout-wrap');
    const adminWrapper = document.getElementById('portal-admin-menu-wrapper');
    const adminBtn = document.getElementById('portal-admin-menu-btn');
    const adminDropdown = document.getElementById('portal-admin-menu-dropdown');

    if (!wrapper || !btn || !dropdown) return;

    function getUserInitials(parsed) {
      const displayName = typeof parsed.displayName === 'string' ? parsed.displayName.trim() : '';
      if (displayName) {
        const parts = displayName.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
          return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
        }
        return parts[0].slice(0, 2).toUpperCase();
      }
      const email = typeof parsed.email === 'string' ? parsed.email.trim() : '';
      if (email) {
        const local = email.split('@')[0] || '';
        const parts = local.split(/[._-]+/).filter(Boolean);
        if (parts.length >= 2) {
          return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
        }
        if (local.length >= 2) return local.slice(0, 2).toUpperCase();
        if (local.length === 1) return local.toUpperCase();
      }
      return parsed.isAnonymous ? 'GU' : 'AG';
    }

    function syncAuthUserFromStorage() {
      try {
        const raw = localStorage.getItem('genesis_auth_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.uid) {
            const fullName =
              parsed.displayName ||
              (parsed.email ? parsed.email.split('@')[0] : null) ||
              (parsed.isAnonymous ? 'Guest Agent' : 'Authenticated Agent');
            if (label) label.textContent = getUserInitials(parsed);
            if (btn) {
              btn.title = fullName;
              btn.setAttribute('aria-label', 'User Account Menu: ' + fullName);
            }
            if (headerBox) headerBox.style.display = 'block';
            if (nameEl) {
              nameEl.textContent =
                parsed.displayName || (parsed.isAnonymous ? 'Guest Agent' : 'Authenticated Agent');
            }
            if (emailEl) {
              emailEl.textContent = parsed.email || '';
              emailEl.style.display = parsed.email ? 'block' : 'none';
            }
            if (signInLink) signInLink.style.display = 'none';
            if (logoutWrap) logoutWrap.style.display = 'block';
            if (adminWrapper) {
              adminWrapper.style.display = isPortalAdminUser(parsed) ? 'block' : 'none';
            }
            return;
          }
        }
      } catch {}

      if (label) label.textContent = 'SIGN IN';
      if (headerBox) headerBox.style.display = 'none';
      if (signInLink) signInLink.style.display = 'flex';
      if (logoutWrap) logoutWrap.style.display = 'none';
      if (adminWrapper) adminWrapper.style.display = 'none';
      if (adminDropdown) adminDropdown.style.display = 'none';
    }

    syncAuthUserFromStorage();
    window.addEventListener('storage', syncAuthUserFromStorage);

    if (adminBtn && adminDropdown && adminWrapper) {
      adminBtn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        dropdown.style.display = 'none';
        btn.setAttribute('aria-expanded', 'false');
        const openNow = adminDropdown.style.display === 'block';
        adminDropdown.style.display = openNow ? 'none' : 'block';
        adminBtn.setAttribute('aria-expanded', openNow ? 'false' : 'true');
      });
    }

    btn.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      if (adminDropdown && adminBtn) {
        adminDropdown.style.display = 'none';
        adminBtn.setAttribute('aria-expanded', 'false');
      }
      const isOpen = dropdown.style.display === 'block';
      dropdown.style.display = isOpen ? 'none' : 'block';
      btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
    });

    document.addEventListener('click', function(e) {
      if (!wrapper.contains(e.target)) {
        dropdown.style.display = 'none';
        btn.setAttribute('aria-expanded', 'false');
      }
      if (adminWrapper && adminDropdown && adminBtn && !adminWrapper.contains(e.target)) {
        adminDropdown.style.display = 'none';
        adminBtn.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        dropdown.style.display = 'none';
        btn.setAttribute('aria-expanded', 'false');
        if (adminDropdown && adminBtn && adminDropdown.style.display === 'block') {
          adminDropdown.style.display = 'none';
          adminBtn.setAttribute('aria-expanded', 'false');
          adminBtn.focus();
        }
      }
    });
  }

  // Accessible Invoker Commands (--copy) + progressive-enhancement click fallback
  function initInvokerCopyButtons() {
    const timers = new WeakMap();
    let lastMessage = '';

    function legacyCopy(text) {
      const previousFocus = document.activeElement;
      const field = Object.assign(document.createElement('textarea'), { value: text });
      field.setAttribute('readonly', '');
      field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
      document.body.append(field);
      field.select();
      try {
        return document.execCommand('copy');
      } finally {
        field.remove();
        if (previousFocus && typeof previousFocus.focus === 'function') {
          previousFocus.focus({ preventScroll: true });
        }
      }
    }

    function report(button, ok) {
      const tip = button.nextElementSibling;
      clearTimeout(timers.get(button));
      let message = ok ? 'Copied' : 'Copy failed';
      if (message === lastMessage) message += '\u00A0';
      lastMessage = message;
      requestAnimationFrame(function() {
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
        if (tip) {
          tip.textContent = message;
        }
      });
      timers.set(
        button,
        setTimeout(function() {
          button.removeAttribute('data-copied');
          button.removeAttribute('data-failed');
          if (tip) tip.textContent = '';
        }, 2000)
      );
    }

    async function copy(button, target) {
      if (!button || !target) return;
      const text = target.matches('input, textarea')
        ? target.value.trim()
        : (target.innerText || target.textContent || '').trim();
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        report(button, true);
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'mcp_snippet_copy', {
            engine_module: 'mcp',
            snippet_id: String(target.id || 'snippet').slice(0, 80),
            surface: 'portal'
          });
        }
      } catch {
        try {
          if (!legacyCopy(text)) {
            report(button, false);
            return;
          }
          report(button, true);
          if (typeof window.gtag === 'function') {
            window.gtag('event', 'mcp_snippet_copy', {
              engine_module: 'mcp',
              snippet_id: String(target.id || 'snippet').slice(0, 80),
              surface: 'portal'
            });
          }
        } catch {
          report(button, false);
        }
      }
    }

    if ('CommandEvent' in window) {
      document.addEventListener(
        'command',
        function(event) {
          if (event.command && event.command.startsWith('--copy')) {
            copy(event.source, event.target);
          }
        },
        true
      );
    } else {
      document.addEventListener('click', function(event) {
        if (event.defaultPrevented) return;
        const button = closestFromTarget(event, 'button[command^="--copy"]');
        if (!button) return;
        const targetId = button.getAttribute('commandfor');
        const target = targetId ? document.getElementById(targetId) : null;
        if (target) copy(button, target);
      });
    }
  }

  // Track rulebook/lore -> theEngine (.machina-callout-btn) CTA clicks, homepage CTAs, reading progress, theme toggles, and runtime telemetry in GA4
  function initPortalGa4Events() {
    var normalizedPath = (window.location.pathname || '/').replace(/\/index\.html$/i, '/');
    var sectionMatch = normalizedPath.match(/^\/(universum|regulum|centia)(?:\/|$)/i);

    function syncPortalUserProperties() {
      var hasGtag = typeof window.gtag === 'function';
      var hasClarity = typeof window.clarity === 'function';
      if (!hasGtag && !hasClarity) return;
      var authState = 'guest';
      var isStaff = false;
      var preferredTheme = document.documentElement.classList.contains('theme-dark') ? 'dark' : 'light';
      var hasGeminiKey = false;
      var hasSavedCharacter = false;
      try {
        var rawUser = localStorage.getItem('genesis_auth_user');
        if (rawUser) {
          var parsedUser = JSON.parse(rawUser);
          if (parsedUser && parsedUser.uid) {
            authState = parsedUser.isAnonymous ? 'anonymous' : 'signed_in';
            isStaff = isPortalAdminUser(parsedUser);
          }
        }
        var storedTheme = localStorage.getItem('genesis_theme');
        if (storedTheme === 'theme-dark') preferredTheme = 'dark';
        else if (storedTheme === 'theme-light') preferredTheme = 'light';
        hasGeminiKey = Boolean(localStorage.getItem('genesis_gemini_api_key'));
        hasSavedCharacter = localStorage.getItem('genesis_has_saved_char') === '1';
      } catch {}

      var userProps = {
        auth_state: authState,
        preferred_theme: preferredTheme,
        has_gemini_key: hasGeminiKey ? 'true' : 'false',
        has_saved_character: hasSavedCharacter ? 'true' : 'false',
        is_staff: isStaff ? 'true' : 'false'
      };

      if (hasGtag) {
        window.gtag('set', 'user_properties', userProps);
      }
      if (hasClarity) {
        window.clarity('set', 'surface', 'portal');
        Object.keys(userProps).forEach(function(k) {
          window.clarity('set', k, userProps[k]);
        });
      }
    }

    syncPortalUserProperties();
    window.addEventListener('storage', syncPortalUserProperties);

    // Fire binder_page_turn/print before inline onclick="window.print()" blocks the browser
    document.addEventListener('click', function(event) {
      if (typeof window.gtag !== 'function') return;
      const printBtn = closestFromTarget(event, '.canon-print-btn');
      if (printBtn) {
        window.gtag('event', 'binder_page_print', {
          content_section: sectionMatch ? sectionMatch[1].toLowerCase() : 'portal',
          page_path: normalizedPath.slice(0, 100),
          surface: 'portal'
        });
      }
    }, true);

    document.addEventListener('click', function(event) {
      if (typeof window.gtag !== 'function') return;
      const binderLink = closestFromTarget(event, 'a.binder-pager-link');
      if (binderLink) {
        const pager = binderLink.closest('.binder-pager');
        const bookEl = pager ? pager.querySelector('.binder-pager-book') : null;
        window.gtag('event', 'binder_page_turn', {
          direction: binderLink.getAttribute('rel') === 'prev' ? 'prev' : 'next',
          book: bookEl ? bookEl.textContent.trim().slice(0, 60) : 'Caudex',
          link_url: (binderLink.getAttribute('href') || '').slice(0, 100),
          source_page: normalizedPath.slice(0, 100),
          surface: 'portal'
        });
        return;
      }
      const pdfLink = closestFromTarget(event, 'a[href]');
      if (pdfLink && /\.pdf(?:$|[?#])/i.test(pdfLink.getAttribute('href') || '')) {
        const href = pdfLink.getAttribute('href') || '';
        const fileName = href.split(/[?#]/)[0].split('/').pop() || 'document.pdf';
        window.gtag('event', 'canon_pdf_download', {
          file_name: fileName.slice(0, 100),
          link_url: href.slice(0, 100),
          source_page: normalizedPath.slice(0, 100),
          surface: 'portal'
        });
        return;
      }
      const calloutLink = closestFromTarget(event, 'a.machina-callout-btn');
      if (calloutLink) {
        const href = calloutLink.getAttribute('href') || '';
        const match = href.match(/\/machina\/([a-z0-9_-]+)/i);
        const targetModule = match ? match[1].toLowerCase() : (href.includes('/mcp') ? 'mcp' : 'machina');
        window.gtag('event', 'callout_click', {
          engine_module: targetModule,
          link_url: href.slice(0, 100),
          source_page: normalizedPath
        });
        return;
      }
      const ctaLink = closestFromTarget(event, '.block-hero a.button, .grid-item-buttons a, .block-text a.button, .block-cta a.button');
      if (ctaLink) {
        const href = ctaLink.getAttribute('href') || '';
        const sectionEl = ctaLink.closest('section[id]');
        const ctaSection = sectionEl ? sectionEl.id : 'page';
        const ctaLabel = (ctaLink.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        window.gtag('event', 'cta_click', {
          cta_section: ctaSection,
          cta_label: ctaLabel,
          link_url: href.slice(0, 100),
          source_page: normalizedPath,
          surface: 'portal'
        });
        return;
      }
      const themeBtn = closestFromTarget(event, '#theme-toggle');
      if (themeBtn) {
        const nextTheme = document.documentElement.classList.contains('theme-dark') ? 'light' : 'dark';
        window.gtag('event', 'theme_toggle', { surface: 'portal', theme_mode: nextTheme });
        window.gtag('set', 'user_properties', { preferred_theme: nextTheme });
        if (typeof window.clarity === 'function') {
          window.clarity('set', 'preferred_theme', nextTheme);
        }
      }
    });

    document.addEventListener('click', function(event) {
      if (typeof window.clarity !== 'function' || typeof window.gtag === 'function') return;
      if (closestFromTarget(event, '#theme-toggle')) {
        const nextTheme = document.documentElement.classList.contains('theme-dark') ? 'light' : 'dark';
        window.clarity('set', 'preferred_theme', nextTheme);
      }
    });

    // Reading progress milestones (25/50/75/100%) on long-form lore and rulebook pages
    if (sectionMatch) {
      var contentSection = sectionMatch[1].toLowerCase();
      var firedMilestones = {};
      var scrollTicking = false;
      var checkScrollMilestones = function() {
        scrollTicking = false;
        if (typeof window.gtag !== 'function') return;
        var docEl = document.documentElement;
        var scrollHeight = docEl.scrollHeight - window.innerHeight;
        if (scrollHeight <= 200) return;
        var pct = Math.min(100, Math.max(0, Math.round((window.scrollY / scrollHeight) * 100)));
        var milestones = [25, 50, 75, 100];
        for (var i = 0; i < milestones.length; i++) {
          var m = milestones[i];
          if (pct >= m && !firedMilestones[m]) {
            firedMilestones[m] = true;
            window.gtag('event', 'reading_progress', {
              percent_scrolled: m,
              content_section: contentSection,
              page_path: normalizedPath.slice(0, 100),
              surface: 'portal'
            });
          }
        }
      };
      window.addEventListener('scroll', function() {
        if (!scrollTicking) {
          scrollTicking = true;
          window.requestAnimationFrame(checkScrollMilestones);
        }
      }, { passive: true });
    }

    // Lightweight global error & Web Vitals telemetry (capped, zero-PII)
    var portalExceptionCount = 0;
    var sendPortalException = function(rawMsg, sourceFile, lineCol, errorName) {
      if (typeof window.clarity === 'function') {
        try {
          window.clarity('set', 'has_js_error', 'true');
        } catch {}
      }
      if (typeof window.gtag !== 'function' || portalExceptionCount >= 5) return;
      portalExceptionCount += 1;
      var clean = String(rawMsg || 'Unknown portal error')
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
        .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[key]')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 100);
      var payload = {
        description: clean,
        fatal: false,
        surface: 'portal',
        page_path: normalizedPath.slice(0, 100)
      };
      if (sourceFile) payload.source_file = sourceFile;
      if (lineCol) payload.line_col = lineCol;
      if (errorName) payload.error_name = String(errorName).slice(0, 60);
      window.gtag('event', 'exception', payload);
    };
    window.addEventListener('error', function(e) {
      var filename = e && (e.filename || (e.error && e.error.fileName)) || '';
      var stack = e && e.error && e.error.stack || '';
      if (isBrowserExtensionSource(filename) || isBrowserExtensionSource(stack)) return;
      var lineno = e ? Number(e.lineno) : NaN;
      var colno = e ? Number(e.colno) : NaN;
      var lineCol = Number.isFinite(lineno) && lineno > 0
        ? lineno + ':' + (Number.isFinite(colno) && colno > 0 ? colno : 0)
        : '';
      sendPortalException(
        e && (e.message || (e.error && e.error.message)),
        sanitizeSourceFile(filename),
        lineCol,
        e && e.error && e.error.name
      );
    });
    window.addEventListener('unhandledrejection', function(e) {
      var r = e && e.reason;
      var fileName = (r && r.fileName) || '';
      var stack = (r && r.stack) || '';
      if (isBrowserExtensionSource(fileName) || isBrowserExtensionSource(stack)) return;
      sendPortalException(
        (r && r.message) || (typeof r === 'string' ? r : 'Unhandled promise rejection'),
        sanitizeSourceFile(fileName),
        '',
        r && r.name
      );
    });

    if (typeof PerformanceObserver === 'function') {
      var portalVitals = { lcp: null, cls: 0, inp: 0 };
      var portalSentMetrics = {};
      var ratePortalVital = function(name, val) {
        if (name === 'LCP') return val <= 2500 ? 'good' : val <= 4000 ? 'needs_improvement' : 'poor';
        if (name === 'INP') return val <= 200 ? 'good' : val <= 500 ? 'needs_improvement' : 'poor';
        return val <= 0.1 ? 'good' : val <= 0.25 ? 'needs_improvement' : 'poor';
      };
      var flushPortalVitals = function() {
        if (typeof window.gtag !== 'function') return;
        if (portalVitals.lcp !== null && !portalSentMetrics.LCP) {
          portalSentMetrics.LCP = true;
          var lcpVal = Math.round(portalVitals.lcp);
          window.gtag('event', 'web_vitals', {
            metric_name: 'LCP',
            metric_value: lcpVal,
            metric_rating: ratePortalVital('LCP', lcpVal),
            surface: 'portal'
          });
        }
        if (portalVitals.cls > 0 && !portalSentMetrics.CLS) {
          portalSentMetrics.CLS = true;
          var clsVal = Math.round(portalVitals.cls * 1000) / 1000;
          window.gtag('event', 'web_vitals', {
            metric_name: 'CLS',
            metric_value: clsVal,
            metric_rating: ratePortalVital('CLS', clsVal),
            surface: 'portal'
          });
        }
        if (portalVitals.inp > 0 && !portalSentMetrics.INP) {
          portalSentMetrics.INP = true;
          var inpVal = Math.round(portalVitals.inp);
          window.gtag('event', 'web_vitals', {
            metric_name: 'INP',
            metric_value: inpVal,
            metric_rating: ratePortalVital('INP', inpVal),
            surface: 'portal'
          });
        }
      };
      try {
        new PerformanceObserver(function(list) {
          var entries = list.getEntries();
          var last = entries[entries.length - 1];
          if (last) portalVitals.lcp = last.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      } catch {}
      try {
        var clsWindowValue = 0;
        var clsWindowStart = 0;
        var clsLastShift = 0;
        new PerformanceObserver(function(list) {
          var entries = list.getEntries();
          for (var i = 0; i < entries.length; i++) {
            var entry = entries[i];
            if (entry.hadRecentInput) continue;
            var start = entry.startTime || 0;
            if (
              clsWindowValue === 0 ||
              start - clsLastShift > 1000 ||
              start - clsWindowStart > 5000
            ) {
              clsWindowStart = start;
              clsWindowValue = entry.value || 0;
            } else {
              clsWindowValue += entry.value || 0;
            }
            clsLastShift = start;
            if (clsWindowValue > portalVitals.cls) {
              portalVitals.cls = clsWindowValue;
            }
          }
        }).observe({ type: 'layout-shift', buffered: true });
      } catch {}
      try {
        new PerformanceObserver(function(list) {
          var entries = list.getEntries();
          for (var i = 0; i < entries.length; i++) {
            if (!entries[i].interactionId) continue;
            if ((entries[i].duration || 0) > portalVitals.inp) portalVitals.inp = entries[i].duration;
          }
        }).observe({ type: 'event', durationThreshold: 40, buffered: true });
      } catch {}
      document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'hidden') flushPortalVitals();
      });
      window.addEventListener('pagehide', flushPortalVitals);
    }
  }

  // Also actually call them on load!
  window.addMainNavigationHandlers();
  window.addDocsNavigationHandlers();
  window.addPageNavLinks();
  initActiveNavState();
  initThemeToggle();
  initBackToTop();
  initPortalUserMenu();
  initInvokerCopyButtons();
  initPortalGa4Events();
});
