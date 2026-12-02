/**
 * Genesis RPG — Portal Draggable Floating Dice Roll Tray (#150)
 * Synchronizes seamlessly with theEngine (/machina/*) and pop-out windows via
 * shared localStorage keys and BroadcastChannel('genesis_dice_channel').
 */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  // Skip if running inside theEngine React SPA (which mounts <FloatingDiceTray />)
  if (document.getElementById('root') && window.location.pathname.indexOf('/machina') === 0) {
    return;
  }

  var ROLL_LOG_KEY = 'genesis_dice_roll_log_v1';
  var TRAY_UI_KEY = 'genesis_dice_tray_ui_v1';
  var AUTH_CACHE_KEY = 'genesis_auth_user';
  var CHANNEL_NAME = 'genesis_dice_channel';
  var MAX_LOCAL_ROLLS = 150;
  var DOCK_ORDER = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];
  var DOCK_LABELS = {
    'bottom-right': 'docked bottom right',
    'bottom-left': 'docked bottom left',
    'top-right': 'docked top right',
    'top-left': 'docked top left'
  };

  var channel = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
    } catch (e) {
      channel = null;
    }
  }

  function getDefaultUiState() {
    return {
      isOpen: false,
      isMinimized: false,
      x: null,
      y: null,
      dockPreset: 'bottom-right',
      rollerName: '',
      checkLabel: '',
      targetPct: '',
      filterRoller: 'ALL',
      filterSource: 'ALL',
      activeTeamId: ''
    };
  }

  function getAuthIdentity() {
    try {
      var raw = localStorage.getItem(AUTH_CACHE_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return null;
      return {
        uid: p.uid || 'local',
        name:
          p.displayName ||
          (p.email ? String(p.email).split('@')[0] : '') ||
          (p.isAnonymous ? 'Guest Operative' : 'Operative')
      };
    } catch (e) {
      return null;
    }
  }

  function getUiState() {
    var base = getDefaultUiState();
    try {
      var raw = localStorage.getItem(TRAY_UI_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (var k in parsed) {
          if (Object.prototype.hasOwnProperty.call(parsed, k)) {
            base[k] = parsed[k];
          }
        }
      }
    } catch (e) {}
    return base;
  }

  function saveUiState(patch, shouldBroadcast) {
    var curr = getUiState();
    for (var k in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, k)) {
        curr[k] = patch[k];
      }
    }
    try {
      localStorage.setItem(TRAY_UI_KEY, JSON.stringify(curr));
    } catch (e) {}
    if (shouldBroadcast !== false && channel) {
      try {
        channel.postMessage({ type: 'TRAY_STATE_UPDATED', state: curr });
      } catch (e) {}
    }
    return curr;
  }

  function getRollLog() {
    try {
      var raw = localStorage.getItem(ROLL_LOG_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveRollLog(entries, shouldBroadcast) {
    var trimmed = entries.slice(0, MAX_LOCAL_ROLLS);
    try {
      localStorage.setItem(ROLL_LOG_KEY, JSON.stringify(trimmed));
    } catch (e) {}
    if (shouldBroadcast !== false && channel) {
      try {
        channel.postMessage({ type: 'ROLL_LOG_UPDATED', entries: trimmed });
      } catch (e) {}
    }
    return trimmed;
  }

  function rollDie(sides) {
    return Math.floor(Math.random() * sides) + 1;
  }

  function evaluateCheck(sum, targetRaw, notation) {
    if (targetRaw === '' || targetRaw === null || targetRaw === undefined) {
      return { target: null, passed: null, margin: null, critical: null, outcomeLabel: null };
    }
    var num = Number(targetRaw);
    if (!isFinite(num)) {
      return { target: null, passed: null, margin: null, critical: null, outcomeLabel: null };
    }
    var t = Math.round(num);
    var passed = sum <= t;
    var margin = t - sum;
    var critical = null;
    if (notation === '1:100sd') {
      if (sum <= 5) critical = 'Critical Success';
      else if (sum >= 96) critical = 'Critical Failure';
    }
    var label = passed ? 'PASS' : 'FAIL';
    if (critical === 'Critical Success') label = 'CRIT PASS';
    else if (critical === 'Critical Failure') label = 'CRIT FAIL';
    return { target: t, passed: passed, margin: margin, critical: critical, outcomeLabel: label };
  }

  function getRollerDisplay(entry) {
    if (!entry) return 'Operative';
    if (entry.characterName) {
      if (entry.playerName && entry.playerName !== entry.characterName && entry.playerName !== 'Operative') {
        return entry.characterName + ' (' + entry.playerName + ')';
      }
      return entry.characterName;
    }
    return entry.playerName || 'Operative';
  }

  function getRollerKey(entry) {
    if (!entry) return 'Operative';
    return entry.characterName || entry.playerName || 'Operative';
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeCsv(val) {
    if (val === null || val === undefined) return '';
    var s = String(val);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function downloadExport(format, list) {
    var content = '';
    var mime = 'application/json;charset=utf-8';
    var ext = 'json';
    if (format === 'csv') {
      mime = 'text/csv;charset=utf-8';
      ext = 'csv';
      var headers = [
        'Timestamp',
        'Roller',
        'Player',
        'Character',
        'Source',
        'Notation',
        'Rolls',
        'Total',
        'Check Label',
        'Target %',
        'Outcome',
        'Margin',
        'Squad ID'
      ];
      var lines = [headers.map(escapeCsv).join(',')];
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        lines.push(
          [
            e.timestampIso,
            getRollerDisplay(e),
            e.playerName || '',
            e.characterName || '',
            e.source || 'portal',
            e.notation || '',
            Array.isArray(e.rolls) ? e.rolls.join('+') : String(e.sum || ''),
            e.sum,
            e.label || '',
            e.target !== null && e.target !== undefined ? e.target : '',
            e.outcomeLabel || '',
            e.margin !== null && e.margin !== undefined ? e.margin : '',
            e.teamId || ''
          ]
            .map(escapeCsv)
            .join(',')
        );
      }
      content = lines.join('\n');
    } else {
      content = JSON.stringify(list, null, 2);
    }
    var stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'genesis-dice-rolls-' + stamp + '.' + ext;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function initPortalDiceTray() {
    // 1. Live polite region included on page load for accessible movement announcements
    var liveRegion = document.createElement('div');
    liveRegion.className = 'screen-reader-text';
    liveRegion.setAttribute('aria-live', 'polite');
    document.body.appendChild(liveRegion);

    var announceTimer = null;
    function announce(msg) {
      liveRegion.textContent = msg;
      if (announceTimer) clearTimeout(announceTimer);
      announceTimer = setTimeout(function () {
        liveRegion.textContent = '';
      }, 1200);
    }

    // 2. Minimized pill
    var pill = document.createElement('div');
    pill.id = 'portal-dice-minimized-pill';
    pill.className = 'genesis-dice-minimized-pill';
    pill.style.display = 'none';
    pill.innerHTML =
      '<button type="button" class="genesis-dice-pill-expand" id="portal-dice-pill-expand" title="Expand Dice Roll Tray (Alt+D)">' +
      '<span style="color:#22d3ee;font-weight:800;">&#9861;</span>' +
      '<span style="font-weight:700;">DICE TRAY</span>' +
      '<span id="portal-dice-pill-latest" style="font-size:11px;color:#22d3ee;"></span>' +
      '</button>' +
      '<button type="button" class="genesis-dice-pill-close" id="portal-dice-pill-close" aria-label="Close minimized Dice Roll tray">&times;</button>';
    document.body.appendChild(pill);

    // 3. Non-modal <dialog>
    var dialog = document.createElement('dialog');
    dialog.id = 'portal-floating-dice-tray';
    dialog.className = 'genesis-dice-tray-dialog';
    dialog.setAttribute('aria-labelledby', 'portal-dice-tray-title');

    var diceCount = 1;
    var diceSides = 100;
    var showHelp = false;

    dialog.innerHTML =
      '<div class="genesis-dice-tray-header">' +
      '  <div style="display:flex;align-items:center;gap:8px;min-width:0;">' +
      '    <button type="button" id="portal-dice-drag-handle" class="genesis-dice-drag-handle" aria-label="Dice Roll tray handle. Use arrow keys to move." title="Drag to move or use Arrow keys">&#8942;&#8942;</button>' +
      '    <h2 id="portal-dice-tray-title" class="genesis-dice-tray-title">Dice Roll Tray</h2>' +
      '  </div>' +
      '  <div style="display:flex;align-items:center;gap:4px;">' +
      '    <button type="button" id="portal-dice-dock-btn" class="genesis-dice-icon-btn" aria-label="Snap Dice Roll tray to next screen corner" title="Snap to screen corner">&#8600;</button>' +
      '    <button type="button" id="portal-dice-help-btn" class="genesis-dice-icon-btn" aria-label="Keyboard shortcuts for Dice Roll tray" aria-expanded="false" title="Keyboard shortcuts">?</button>' +
      '    <button type="button" id="portal-dice-popout-btn" class="genesis-dice-icon-btn" aria-label="Pop out Dice Roll tray into separate window" title="Pop out into separate window">&#8599;</button>' +
      '    <button type="button" id="portal-dice-min-btn" class="genesis-dice-icon-btn" aria-label="Minimize Dice Roll tray" title="Minimize to corner pill">&minus;</button>' +
      '    <button type="button" id="portal-dice-close-btn" class="genesis-dice-icon-btn genesis-dice-close-btn" aria-label="Close Dice Roll tray" title="Close (Esc)">&times;</button>' +
      '  </div>' +
      '</div>' +
      '<div id="portal-dice-help-box" class="portal-dice-help" style="display:none;">' +
      '  <div><strong>Alt+D</strong> Toggle tray &bull; <strong>Esc</strong> Close</div>' +
      '  <div>Focus grip + <strong>Arrow keys</strong> move 15px, or click <strong>&#8600;</strong> to snap corner.</div>' +
      '</div>' +
      '<div class="genesis-dice-tray-body">' +
      '  <div class="portal-dice-wrap">' +
      '    <div class="portal-dice-grid-2">' +
      '      <div class="portal-dice-field">' +
      '        <label for="portal-roller-name">Rolling As</label>' +
      '        <input id="portal-roller-name" type="text" maxlength="60" class="portal-dice-input" placeholder="Operative">' +
      '      </div>' +
      '      <div class="portal-dice-field">' +
      '        <label for="portal-check-label">Check Label</label>' +
      '        <input id="portal-check-label" type="text" maxlength="80" class="portal-dice-input" placeholder="e.g. Aim, Stealth">' +
      '      </div>' +
      '    </div>' +
      '    <div class="portal-dice-presets">' +
      '      <button type="button" class="portal-dice-preset-btn" data-preset="1:100">1:100sd (Percentile)</button>' +
      '      <button type="button" class="portal-dice-preset-btn" data-preset="1:10">1:10sd</button>' +
      '      <button type="button" class="portal-dice-preset-btn" data-preset="3:10">3:10sd</button>' +
      '      <button type="button" class="portal-dice-preset-btn" data-preset="5:10">5:10sd</button>' +
      '      <button type="button" class="portal-dice-preset-btn" data-preset="1:1000">1:1000sd</button>' +
      '    </div>' +
      '    <div class="portal-dice-grid-3">' +
      '      <div class="portal-dice-field">' +
      '        <label for="portal-dice-count">Dice</label>' +
      '        <input id="portal-dice-count" type="number" min="1" max="20" value="1" class="portal-dice-input">' +
      '      </div>' +
      '      <div class="portal-dice-field">' +
      '        <label for="portal-dice-sides">Sides</label>' +
      '        <input id="portal-dice-sides" type="number" min="2" max="1000" value="100" class="portal-dice-input">' +
      '      </div>' +
      '      <div class="portal-dice-field">' +
      '        <label for="portal-target-pct">Target %</label>' +
      '        <input id="portal-target-pct" type="number" min="1" max="1000" placeholder="Opt." class="portal-dice-input">' +
      '      </div>' +
      '    </div>' +
      '    <button type="button" id="portal-dice-exec-btn" class="portal-dice-exec-btn">EXECUTE ROLL</button>' +
      '    <div id="portal-dice-spotlight-wrap"></div>' +
      '    <div id="portal-dice-log-section" style="display:none;border-top:1px solid rgba(148,163,184,0.2);padding-top:8px;">' +
      '      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">' +
      '        <span id="portal-dice-log-heading" style="font-size:10px;text-transform:uppercase;color:#94a3b8;font-weight:700;">ROLL TELEMETRY LOG</span>' +
      '        <div style="display:flex;align-items:center;gap:5px;">' +
      '          <button type="button" id="portal-dice-exp-json" class="portal-dice-preset-btn" style="padding:2px 6px;font-size:10px;">JSON</button>' +
      '          <button type="button" id="portal-dice-exp-csv" class="portal-dice-preset-btn" style="padding:2px 6px;font-size:10px;">CSV</button>' +
      '          <button type="button" id="portal-dice-clear-btn" class="portal-dice-preset-btn" style="padding:2px 6px;font-size:10px;">Clear</button>' +
      '        </div>' +
      '      </div>' +
      '      <div class="portal-dice-grid-2" style="margin-bottom:6px;">' +
      '        <select id="portal-filter-roller" aria-label="Filter by Roller" class="portal-dice-select"><option value="ALL">All Rollers</option></select>' +
      '        <select id="portal-filter-source" aria-label="Filter by Source" class="portal-dice-select">' +
      '          <option value="ALL">All Sources</option>' +
      '          <option value="portal">Rulebook Tray</option>' +
      '          <option value="tray">Engine Tray</option>' +
      '          <option value="combat">Combat Wizard</option>' +
      '          <option value="life">Character Life</option>' +
      '          <option value="flight">Flight Astrogation</option>' +
      '          <option value="sheet">Character Sheet</option>' +
      '        </select>' +
      '      </div>' +
      '      <div id="portal-dice-log-list" class="portal-dice-log-list"></div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    document.body.appendChild(dialog);

    var handle = document.getElementById('portal-dice-drag-handle');
    var rollerInput = document.getElementById('portal-roller-name');
    var labelInput = document.getElementById('portal-check-label');
    var countInput = document.getElementById('portal-dice-count');
    var sidesInput = document.getElementById('portal-dice-sides');
    var targetInput = document.getElementById('portal-target-pct');
    var filterRollerSel = document.getElementById('portal-filter-roller');
    var filterSourceSel = document.getElementById('portal-filter-source');
    var spotlightWrap = document.getElementById('portal-dice-spotlight-wrap');
    var logSection = document.getElementById('portal-dice-log-section');
    var logHeading = document.getElementById('portal-dice-log-heading');
    var logList = document.getElementById('portal-dice-log-list');
    var pillLatest = document.getElementById('portal-dice-pill-latest');

    function clampPosition(left, top) {
      var w = dialog.offsetWidth || 384;
      var h = dialog.offsetHeight || 500;
      var maxL = Math.max(8, window.innerWidth - w - 8);
      var maxT = Math.max(8, window.innerHeight - h - 8);
      return {
        left: Math.round(Math.max(8, Math.min(left, maxL))),
        top: Math.round(Math.max(8, Math.min(top, maxT)))
      };
    }

    function dockCoordinates(preset) {
      var w = dialog.offsetWidth || 384;
      var h = dialog.offsetHeight || 500;
      var pad = 16;
      var topPad = 48;
      if (preset === 'bottom-left') return { left: pad, top: Math.max(topPad, window.innerHeight - h - pad) };
      if (preset === 'top-right') return { left: Math.max(pad, window.innerWidth - w - pad), top: topPad };
      if (preset === 'top-left') return { left: pad, top: topPad };
      return {
        left: Math.max(pad, window.innerWidth - w - pad),
        top: Math.max(topPad, window.innerHeight - h - pad)
      };
    }

    function applyPosition(state) {
      if (!dialog.open) return;
      var pos =
        typeof state.x === 'number' && typeof state.y === 'number'
          ? clampPosition(state.x, state.y)
          : dockCoordinates(state.dockPreset || 'bottom-right');
      dialog.style.left = pos.left + 'px';
      dialog.style.top = pos.top + 'px';
    }

    function renderAll() {
      var state = getUiState();
      var entries = getRollLog();
      var auth = getAuthIdentity();
      var fallbackRoller = (auth && auth.name) || 'Operative';

      if (document.activeElement !== rollerInput) {
        rollerInput.value = state.rollerName || '';
        rollerInput.placeholder = fallbackRoller;
      }
      if (document.activeElement !== labelInput) {
        labelInput.value = state.checkLabel || '';
      }
      if (document.activeElement !== targetInput) {
        targetInput.value = state.targetPct || '';
      }

      // Open / Minimized state
      if (state.isOpen && state.isMinimized) {
        if (dialog.open) dialog.close();
        pill.style.display = 'inline-flex';
        var topRoll = entries[0];
        pillLatest.textContent = topRoll
          ? topRoll.notation + ': ' + topRoll.sum + (topRoll.outcomeLabel ? ' ' + topRoll.outcomeLabel : '')
          : '';
      } else if (state.isOpen && !state.isMinimized) {
        pill.style.display = 'none';
        if (!dialog.open) {
          if (typeof dialog.show === 'function') dialog.show();
          else dialog.setAttribute('open', '');
        }
        applyPosition(state);
      } else {
        pill.style.display = 'none';
        if (dialog.open) {
          if (typeof dialog.close === 'function') dialog.close();
          else dialog.removeAttribute('open');
        }
      }

      // Spotlight
      var latest = entries[0];
      if (latest) {
        var outBadge = '';
        if (latest.outcomeLabel) {
          var badgeCls =
            latest.passed === true
              ? 'portal-dice-badge portal-dice-badge-pass'
              : latest.passed === false
                ? 'portal-dice-badge portal-dice-badge-fail'
                : 'portal-dice-badge';
          var mTxt =
            latest.margin !== null && latest.margin !== undefined
              ? ' (' + (latest.margin >= 0 ? '+' + latest.margin : latest.margin) + ')'
              : '';
          outBadge = '<span class="' + badgeCls + '">' + escapeHtml(latest.outcomeLabel + mTxt) + '</span>';
        }
        spotlightWrap.innerHTML =
          '<div class="portal-dice-spotlight" data-testid="latest-roll-banner">' +
          '  <div style="min-width:0;">' +
          '    <div style="font-weight:700;color:#22d3ee;">' +
          escapeHtml(latest.notation) +
          ' <span style="font-weight:400;opacity:0.85;">&bull; ' +
          escapeHtml(getRollerDisplay(latest)) +
          '</span></div>' +
          '    <div style="font-size:11px;opacity:0.8;">' +
          (latest.label ? escapeHtml(latest.label) + ' &bull; ' : '') +
          '[ ' +
          escapeHtml((latest.rolls || [latest.sum]).join(' + ')) +
          ' ]' +
          (latest.target !== null && latest.target !== undefined ? ' vs ' + escapeHtml(latest.target) + '%' : '') +
          '</div>' +
          '  </div>' +
          '  <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
          outBadge +
          '    <span style="font-size:20px;font-weight:800;">' +
          escapeHtml(latest.sum) +
          '</span>' +
          '  </div>' +
          '</div>';
      } else {
        spotlightWrap.innerHTML = '';
      }

      // Filter options & Log list
      if (entries.length === 0) {
        logSection.style.display = 'none';
        return;
      }
      logSection.style.display = 'block';

      var seenRollers = {};
      var rollerOpts = '<option value="ALL">All Rollers</option>';
      for (var i = 0; i < entries.length; i++) {
        var rk = getRollerKey(entries[i]);
        if (!seenRollers[rk]) {
          seenRollers[rk] = true;
          rollerOpts +=
            '<option value="' +
            escapeHtml(rk) +
            '"' +
            (state.filterRoller === rk ? ' selected' : '') +
            '>' +
            escapeHtml(rk) +
            '</option>';
        }
      }
      filterRollerSel.innerHTML = rollerOpts;
      filterSourceSel.value = state.filterSource || 'ALL';

      var filtered = [];
      for (var j = 0; j < entries.length; j++) {
        var item = entries[j];
        if (state.filterRoller && state.filterRoller !== 'ALL' && getRollerKey(item) !== state.filterRoller) {
          continue;
        }
        if (state.filterSource && state.filterSource !== 'ALL' && (item.source || 'portal') !== state.filterSource) {
          continue;
        }
        filtered.push(item);
      }

      logHeading.textContent = 'ROLL TELEMETRY LOG (' + filtered.length + ')';
      var rowsHtml = '';
      for (var m = 0; m < filtered.length; m++) {
        var h = filtered[m];
        var bHtml = '';
        if (h.outcomeLabel) {
          var bCls =
            h.passed === true
              ? 'portal-dice-badge portal-dice-badge-pass'
              : h.passed === false
                ? 'portal-dice-badge portal-dice-badge-fail'
                : 'portal-dice-badge';
          var marg =
            h.margin !== null && h.margin !== undefined
              ? ' ' + (h.margin >= 0 ? '+' + h.margin : h.margin)
              : '';
          bHtml = '<span class="' + bCls + '">' + escapeHtml(h.outcomeLabel + marg) + '</span>';
        }
        rowsHtml +=
          '<div class="portal-dice-log-row">' +
          '  <div style="min-width:0;flex:1;">' +
          '    <div><strong style="color:#22d3ee;">' +
          escapeHtml(h.notation) +
          '</strong> <span style="font-size:10px;opacity:0.8;">' +
          escapeHtml(getRollerDisplay(h)) +
          ' [' +
          escapeHtml(String(h.source || 'portal').toUpperCase()) +
          ']</span></div>' +
          '    <div style="font-size:11px;opacity:0.78;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
          (h.label ? escapeHtml(h.label) + ' &bull; ' : '') +
          '[ ' +
          escapeHtml((h.rolls || [h.sum]).join(' + ')) +
          ' ]' +
          (h.target !== null && h.target !== undefined ? ' vs ' + escapeHtml(h.target) + '%' : '') +
          '</div>' +
          '  </div>' +
          '  <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
          bHtml +
          '    <strong style="font-size:15px;">' +
          escapeHtml(h.sum) +
          '</strong>' +
          '  </div>' +
          '</div>';
      }
      logList.innerHTML = rowsHtml;
    }

    function doRoll(c, s) {
      var safeCount = Math.max(1, Math.min(20, parseInt(c, 10) || 1));
      var safeSides = Math.max(2, Math.min(1000, parseInt(s, 10) || 100));
      var rolls = [];
      var sum = 0;
      for (var i = 0; i < safeCount; i++) {
        var r = rollDie(safeSides);
        rolls.push(r);
        sum += r;
      }
      var notation = safeCount + ':' + safeSides + 'sd';
      var state = getUiState();
      var auth = getAuthIdentity();
      var check = evaluateCheck(sum, state.targetPct, notation);
      var now = new Date();
      var entry = {
        id: 'roll_' + now.getTime() + '_' + Math.random().toString(36).slice(2, 8),
        timestampIso: now.toISOString(),
        timeLabel: now.toLocaleTimeString(),
        userId: (auth && auth.uid) || 'local',
        playerName: (state.rollerName && state.rollerName.trim()) || (auth && auth.name) || 'Operative',
        characterName: null,
        source: 'portal',
        notation: notation,
        count: safeCount,
        sides: safeSides,
        rolls: rolls,
        sum: sum,
        label: (state.checkLabel && state.checkLabel.trim()) || '',
        target: check.target,
        passed: check.passed,
        margin: check.margin,
        critical: check.critical,
        outcomeLabel: check.outcomeLabel,
        teamId: state.activeTeamId || null
      };

      var existing = getRollLog();
      saveRollLog([entry].concat(existing), true);
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'dice_roll', {
          engine_module: 'portal_dice_tray',
          dice_notation: notation,
          dice_count: safeCount,
          dice_sides: safeSides,
          has_target: check.target !== null && check.target !== undefined ? 'true' : 'false',
          synced_squad: state.activeTeamId ? 'true' : 'false'
        });
      }
      renderAll();
    }

    // Dragging via Pointer Capture on dedicated button handle
    var drag = { active: false, moved: false, startX: 0, startY: 0, offX: 0, offY: 0 };
    handle.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var rect = dialog.getBoundingClientRect();
      drag.active = true;
      drag.moved = false;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      drag.offX = e.clientX - rect.left;
      drag.offY = e.clientY - rect.top;
      if (typeof handle.setPointerCapture === 'function') {
        try {
          handle.setPointerCapture(e.pointerId);
        } catch (err) {}
      }
    });

    handle.addEventListener('pointermove', function (e) {
      if (!drag.active) return;
      if (typeof handle.hasPointerCapture === 'function') {
        try {
          if (!handle.hasPointerCapture(e.pointerId) && e.buttons !== 1) return;
        } catch (err) {}
      }
      var dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.moved && dist < 4) return;
      if (!drag.moved) {
        drag.moved = true;
        handle.classList.add('dragging');
      }
      var next = clampPosition(e.clientX - drag.offX, e.clientY - drag.offY);
      dialog.style.left = next.left + 'px';
      dialog.style.top = next.top + 'px';
    });

    function endDrag() {
      if (!drag.active) return;
      var didMove = drag.moved;
      drag.active = false;
      drag.moved = false;
      handle.classList.remove('dragging');
      if (didMove) {
        var l = parseInt(dialog.style.left, 10);
        var t = parseInt(dialog.style.top, 10);
        if (!isNaN(l) && !isNaN(t)) {
          saveUiState({ x: l, y: t }, true);
          announce('Dice Roll tray moved');
        }
      }
    }
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('lostpointercapture', endDrag);

    // Keyboard movement on handle
    handle.addEventListener('keydown', function (e) {
      var step = 15;
      var dx = 0;
      var dy = 0;
      var dir = '';
      if (e.key === 'ArrowLeft') {
        dx = -step;
        dir = 'moved left';
      } else if (e.key === 'ArrowRight') {
        dx = step;
        dir = 'moved right';
      } else if (e.key === 'ArrowUp') {
        dy = -step;
        dir = 'moved up';
      } else if (e.key === 'ArrowDown') {
        dy = step;
        dir = 'moved down';
      } else {
        return;
      }
      e.preventDefault();
      var rect = dialog.getBoundingClientRect();
      var curL = parseInt(dialog.style.left, 10) || rect.left;
      var curT = parseInt(dialog.style.top, 10) || rect.top;
      var next = clampPosition(curL + dx, curT + dy);
      dialog.style.left = next.left + 'px';
      dialog.style.top = next.top + 'px';
      saveUiState({ x: next.left, y: next.top }, true);
      announce('Dice Roll tray ' + dir);
    });

    // Header actions
    document.getElementById('portal-dice-dock-btn').addEventListener('click', function () {
      var st = getUiState();
      var idx = DOCK_ORDER.indexOf(st.dockPreset || 'bottom-right');
      var nextPreset = DOCK_ORDER[(idx + 1) % DOCK_ORDER.length];
      saveUiState({ dockPreset: nextPreset, x: null, y: null }, true);
      renderAll();
      announce('Dice Roll tray ' + DOCK_LABELS[nextPreset]);
    });

    var helpBtn = document.getElementById('portal-dice-help-btn');
    var helpBox = document.getElementById('portal-dice-help-box');
    helpBtn.addEventListener('click', function () {
      showHelp = !showHelp;
      helpBtn.setAttribute('aria-expanded', showHelp ? 'true' : 'false');
      helpBox.style.display = showHelp ? 'block' : 'none';
    });

    document.getElementById('portal-dice-popout-btn').addEventListener('click', function () {
      var win = window.open(
        '/machina/dice?popup=1',
        'genesisDiceTrayPopup',
        'popup=yes,width=430,height=680,resizable=yes,scrollbars=yes'
      );
      if (win) {
        saveUiState({ isMinimized: true }, true);
        renderAll();
      }
    });

    document.getElementById('portal-dice-min-btn').addEventListener('click', function () {
      saveUiState({ isMinimized: true }, true);
      renderAll();
      announce('Dice Roll tray minimized');
    });

    function closeTray() {
      saveUiState({ isOpen: false, isMinimized: false }, true);
      renderAll();
      announce('Dice Roll tray closed');
      var trig = document.getElementById('utility-dice-tray-toggle');
      if (trig) trig.focus();
    }

    document.getElementById('portal-dice-close-btn').addEventListener('click', closeTray);
    document.getElementById('portal-dice-pill-close').addEventListener('click', closeTray);
    document.getElementById('portal-dice-pill-expand').addEventListener('click', function () {
      saveUiState({ isMinimized: false }, true);
      renderAll();
      announce('Dice Roll tray expanded');
    });

    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeTray();
      }
    });

    // Inputs & buttons
    rollerInput.addEventListener('input', function (e) {
      saveUiState({ rollerName: e.target.value }, true);
    });
    labelInput.addEventListener('input', function (e) {
      saveUiState({ checkLabel: e.target.value }, true);
    });
    targetInput.addEventListener('input', function (e) {
      saveUiState({ targetPct: e.target.value }, true);
    });
    countInput.addEventListener('input', function (e) {
      diceCount = Math.max(1, parseInt(e.target.value, 10) || 1);
    });
    sidesInput.addEventListener('input', function (e) {
      diceSides = Math.max(2, parseInt(e.target.value, 10) || 100);
    });

    var presetBtns = dialog.querySelectorAll('[data-preset]');
    for (var p = 0; p < presetBtns.length; p++) {
      presetBtns[p].addEventListener('click', function () {
        var parts = this.getAttribute('data-preset').split(':');
        diceCount = parseInt(parts[0], 10) || 1;
        diceSides = parseInt(parts[1], 10) || 100;
        countInput.value = String(diceCount);
        sidesInput.value = String(diceSides);
        doRoll(diceCount, diceSides);
      });
    }

    document.getElementById('portal-dice-exec-btn').addEventListener('click', function () {
      doRoll(countInput.value, sidesInput.value);
    });

    document.getElementById('portal-dice-clear-btn').addEventListener('click', function () {
      saveRollLog([], true);
      renderAll();
    });

    document.getElementById('portal-dice-exp-json').addEventListener('click', function () {
      downloadExport('json', getRollLog());
    });
    document.getElementById('portal-dice-exp-csv').addEventListener('click', function () {
      downloadExport('csv', getRollLog());
    });

    filterRollerSel.addEventListener('change', function (e) {
      saveUiState({ filterRoller: e.target.value }, true);
      renderAll();
    });
    filterSourceSel.addEventListener('change', function (e) {
      saveUiState({ filterSource: e.target.value }, true);
      renderAll();
    });

    // Utility Bar Toggle + Alt+D + /machina/dice link interception
    function trackTrayOpen(trigger) {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'dice_tray_open', {
          surface: 'portal',
          trigger: trigger
        });
      }
    }

    var utilBtn = document.getElementById('utility-dice-tray-toggle');
    if (utilBtn) {
      utilBtn.addEventListener('click', function () {
        var st = getUiState();
        if (!st.isOpen) {
          saveUiState({ isOpen: true, isMinimized: false }, true);
          announce('Dice Roll tray opened');
          trackTrayOpen('utility_btn');
        } else if (st.isMinimized) {
          saveUiState({ isMinimized: false }, true);
          announce('Dice Roll tray expanded');
          trackTrayOpen('utility_btn');
        } else {
          saveUiState({ isOpen: false, isMinimized: false }, true);
          announce('Dice Roll tray closed');
        }
        renderAll();
      });
    }

    document.addEventListener('click', function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var anchor = e.target && e.target.closest ? e.target.closest('a[href*="/machina/dice"]') : null;
      if (!anchor) return;
      var href = anchor.getAttribute('href') || '';
      if (href.indexOf('popup=1') !== -1) return;
      e.preventDefault();
      document.body.classList.remove('menu--opened');
      saveUiState({ isOpen: true, isMinimized: false }, true);
      renderAll();
      announce('Dice Roll tray opened');
      trackTrayOpen('link_intercept');
    });

    window.addEventListener('keydown', function (e) {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyD') {
        e.preventDefault();
        var st = getUiState();
        var nextOpen = !st.isOpen || st.isMinimized;
        saveUiState({ isOpen: nextOpen, isMinimized: false }, true);
        renderAll();
        announce(nextOpen ? 'Dice Roll tray opened' : 'Dice Roll tray closed');
        if (nextOpen) trackTrayOpen('hotkey');
      }
    });

    window.addEventListener('resize', function () {
      var st = getUiState();
      if (st.isOpen && !st.isMinimized) applyPosition(st);
    });

    window.addEventListener('storage', function (e) {
      if (e.key === ROLL_LOG_KEY || e.key === TRAY_UI_KEY || e.key === AUTH_CACHE_KEY) {
        renderAll();
      }
    });

    if (channel) {
      channel.addEventListener('message', function () {
        renderAll();
      });
    }

    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPortalDiceTray);
  } else {
    initPortalDiceTray();
  }
})();
