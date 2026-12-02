(function () {
  'use strict';

  var MCP_ENDPOINT = 'https://genesisrpg.com/mcp';
  var liveStateToken = null;

  function initClientTabs() {
    var root = document.getElementById('mcp-client-tabs');
    if (!root) return;

    var tablist = root.querySelector('[role="tablist"]');
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(root.querySelectorAll('[role="tabpanel"]'));
    if (!tablist || tabs.length === 0 || panels.length === 0) return;

    function activateTab(tab, opts) {
      if (!tab) return;
      var targetId = tab.id;
      var matchedPanel = null;

      for (var i = 0; i < tabs.length; i++) {
        var t = tabs[i];
        var selected = t === tab;
        t.setAttribute('aria-selected', selected ? 'true' : 'false');
        t.tabIndex = selected ? 0 : -1;
        if (selected) {
          t.setAttribute('focusgroupstart', '');
        } else {
          t.removeAttribute('focusgroupstart');
        }
      }

      for (var j = 0; j < panels.length; j++) {
        var p = panels[j];
        var isMatch = p.getAttribute('aria-labelledby') === targetId;
        if (isMatch) {
          matchedPanel = p;
          p.removeAttribute('hidden');
          p.tabIndex = 0;
        } else {
          p.hidden = 'until-found';
          p.removeAttribute('tabindex');
        }
      }

      if (opts && opts.scrollIntoView && typeof tab.scrollIntoView === 'function') {
        try {
          tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        } catch (err) {}
      }

      if (opts && opts.track && typeof window.gtag === 'function') {
        window.gtag('event', 'mcp_client_tab_select', {
          engine_module: 'mcp',
          mcp_client: tab.getAttribute('data-client') || 'unknown',
          surface: 'portal'
        });
      }

      return matchedPanel;
    }

    tablist.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[role="tab"]') : null;
      if (!btn || !tablist.contains(btn)) return;
      activateTab(btn, { scrollIntoView: true, track: true });
    });

    tablist.addEventListener('keydown', function (e) {
      var current = document.activeElement;
      var idx = tabs.indexOf(current);
      if (idx === -1) return;

      var nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activateTab(current, { scrollIntoView: true, track: true });
        return;
      }

      if (nextIdx !== null) {
        e.preventDefault();
        tabs[nextIdx].focus();
      }
    });

    root.addEventListener('beforematch', function (e) {
      var panel = e.target && e.target.closest ? e.target.closest('[role="tabpanel"]') : null;
      if (!panel) return;
      var labelId = panel.getAttribute('aria-labelledby');
      var matchingTab = labelId ? document.getElementById(labelId) : null;
      if (matchingTab) {
        activateTab(matchingTab, { scrollIntoView: true, track: false });
      }
    });
  }

  function parseMcpToolResult(rpcJson) {
    if (rpcJson && rpcJson.error) {
      throw new Error(rpcJson.error.message || 'MCP server returned an error.');
    }
    var result = rpcJson && rpcJson.result ? rpcJson.result : rpcJson;
    if (!result) {
      throw new Error('Empty response from /mcp endpoint.');
    }
    if (result.structuredContent && typeof result.structuredContent === 'object') {
      return result.structuredContent;
    }
    var content = Array.isArray(result.content) ? result.content : [];
    for (var i = 0; i < content.length; i++) {
      if (content[i] && content[i].type === 'text' && typeof content[i].text === 'string') {
        try {
          return JSON.parse(content[i].text);
        } catch (err) {
          return { text: content[i].text };
        }
      }
    }
    return result;
  }

  function initLiveSandbox() {
    var startBtn = document.getElementById('mcp-live-start-btn');
    var surpriseBtn = document.getElementById('mcp-live-surprise-btn');
    var procSelect = document.getElementById('mcp-live-proc');
    var outputBox = document.getElementById('mcp-live-output');
    var statusEl = document.getElementById('mcp-live-status');
    var tokenEl = document.getElementById('mcp-live-token');
    var summaryEl = document.getElementById('mcp-live-summary');
    var mathEl = document.getElementById('mcp-live-math');
    var jsonEl = document.getElementById('mcp-live-json');

    if (!startBtn || !outputBox) return;

    function callMcpTool(toolName, args) {
      var startedAt = Date.now();
      startBtn.disabled = true;
      if (surpriseBtn) surpriseBtn.disabled = true;
      outputBox.hidden = false;
      statusEl.textContent = 'Calling ' + toolName + ' on genesisrpg.com/mcp...';
      statusEl.removeAttribute('data-state');
      tokenEl.textContent = '';

      return fetch(MCP_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: {
            name: toolName,
            arguments: args
          }
        })
      })
        .then(function (res) {
          var elapsed = Date.now() - startedAt;
          return res.json().then(function (data) {
            return { ok: res.ok, status: res.status, elapsed: elapsed, data: data };
          });
        })
        .then(function (resp) {
          if (!resp.ok) {
            var errMsg =
              (resp.data && resp.data.error && resp.data.error.message) ||
              'HTTP ' + resp.status;
            throw new Error(errMsg);
          }

          var payload = parseMcpToolResult(resp.data);
          statusEl.textContent =
            'HTTP ' + resp.status + ' OK · ' + resp.elapsed + ' ms · zeroLlmMath: true';
          statusEl.setAttribute('data-state', 'ok');

          if (payload.stateToken) {
            liveStateToken = payload.stateToken;
            tokenEl.textContent =
              'HMAC stateToken: ' + String(payload.stateToken).slice(0, 18) + '…';
            if (surpriseBtn) surpriseBtn.hidden = false;
          }

          if (payload.sensoryBriefing && payload.sensoryBriefing.sight) {
            summaryEl.textContent =
              payload.sensoryBriefing.sight +
              ' ' +
              (payload.sensoryBriefing.narrationCue || '');
          } else if (payload.narrativeSummary || payload.summary) {
            summaryEl.textContent = payload.narrativeSummary || payload.summary;
          } else {
            summaryEl.textContent =
              'Live encounter state updated via deterministic TypeScript rules engine.';
          }

          if (
            payload.toHitPreview &&
            payload.toHitPreview.vaughnVsNixole
          ) {
            var p = payload.toHitPreview.vaughnVsNixole;
            mathEl.textContent =
              'Deterministic Preview — ' +
              p.weapon +
              ' vs ' +
              p.aimedTarget +
              ': Marksmanship ' +
              p.marksmanship +
              '%, Base To-Hit ' +
              p.baseToHitPct +
              '%, Percent Against ' +
              p.percentAgainst +
              '% -> Net To-Hit ' +
              p.netToHitPct +
              '%.';
          } else if (Array.isArray(payload.legalNextActions) && payload.legalNextActions.length) {
            mathEl.textContent = 'Next Legal Action: ' + payload.legalNextActions[0];
          } else {
            mathEl.textContent = '';
          }

          jsonEl.textContent = JSON.stringify(
            {
              tool: toolName,
              mathAudit: payload.mathAudit || null,
              toHitPreview: payload.toHitPreview || null,
              initiativeOrder: payload.initiativeOrder || null,
              surpriseResults: payload.surpriseResults || null
            },
            null,
            2
          );

          if (typeof window.gtag === 'function') {
            window.gtag('event', 'mcp_live_demo_run', {
              engine_module: 'mcp',
              mcp_tool: toolName,
              status: 'success',
              surface: 'portal'
            });
          }
        })
        .catch(function (err) {
          statusEl.textContent = 'Request failed';
          statusEl.setAttribute('data-state', 'error');
          summaryEl.textContent =
            (err && err.message) || 'Could not reach https://genesisrpg.com/mcp.';
          mathEl.textContent =
            'Tip: You can copy a client snippet below or launch the visual Combat Wizard in your browser.';
          jsonEl.textContent = '';

          if (typeof window.gtag === 'function') {
            window.gtag('event', 'mcp_live_demo_run', {
              engine_module: 'mcp',
              mcp_tool: toolName,
              status: 'error',
              surface: 'portal'
            });
          }
        })
        .finally(function () {
          startBtn.disabled = false;
          if (surpriseBtn) surpriseBtn.disabled = false;
        });
    }

    startBtn.addEventListener('click', function () {
      var proc = procSelect ? Number(procSelect.value) || 3 : 3;
      callMcpTool('carakuss_start_encounter', {
        playerRole: 'nixole',
        procedureLevel: proc,
        mode: 'live_dice'
      });
    });

    if (surpriseBtn) {
      surpriseBtn.addEventListener('click', function () {
        if (!liveStateToken) return;
        callMcpTool('carakuss_resolve_surprise_and_initiative', {
          stateToken: liveStateToken
        });
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initClientTabs();
    initLiveSandbox();
  });
})();
