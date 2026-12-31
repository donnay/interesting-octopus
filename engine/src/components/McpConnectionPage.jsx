import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Terminal, ShieldCheck, Swords, ExternalLink, Copy, Check } from 'lucide-react';
import { trackEvent } from '../utils/analytics';

const PUBLIC_MCP_URL = 'https://genesisrpg.com/mcp';

const SNIPPETS = [
  {
    id: 'machina-snip-antigravity',
    captionId: 'machina-cap-antigravity',
    title: 'Google Antigravity (~/.gemini/config/mcp_config.json)',
    ariaLabel: 'Copy Google Antigravity MCP configuration JSON',
    code: `{
  "mcpServers": {
    "theEngine-carakuss-demo": {
      "url": "https://genesisrpg.com/mcp"
    }
  }
}`
  },
  {
    id: 'machina-snip-gemini-cli',
    captionId: 'machina-cap-gemini-cli',
    title: 'Google Gemini CLI (Terminal One-Liner)',
    ariaLabel: 'Copy Google Gemini CLI MCP command',
    code: 'gemini mcp add --scope user --transport http theEngine-carakuss https://genesisrpg.com/mcp'
  },
  {
    id: 'machina-snip-claude-code',
    captionId: 'machina-cap-claude-code',
    title: 'Claude Code CLI & Claude Web',
    ariaLabel: 'Copy Claude Code MCP command',
    code: 'claude mcp add --transport http theEngine-carakuss https://genesisrpg.com/mcp'
  },
  {
    id: 'machina-snip-claude-desktop',
    captionId: 'machina-cap-claude-desktop',
    title: 'Claude Desktop (claude_desktop_config.json)',
    ariaLabel: 'Copy Claude Desktop configuration JSON',
    code: `{
  "mcpServers": {
    "theEngine-carakuss-demo": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://genesisrpg.com/mcp"]
    }
  }
}`
  },
  {
    id: 'machina-snip-cursor',
    captionId: 'machina-cap-cursor',
    title: 'Cursor (.cursor/mcp.json)',
    ariaLabel: 'Copy Cursor MCP configuration JSON',
    code: `{
  "mcpServers": {
    "theEngine-carakuss-demo": {
      "url": "https://genesisrpg.com/mcp"
    }
  }
}`
  },
  {
    id: 'machina-snip-streamable-http',
    captionId: 'machina-cap-streamable-http',
    title: 'Streamable HTTP (AgentAya, Windsurf, Inspector)',
    ariaLabel: 'Copy generic Streamable HTTP MCP configuration JSON',
    code: `{
  "mcpServers": {
    "theEngine-carakuss-demo": {
      "type": "streamable-http",
      "url": "https://genesisrpg.com/mcp"
    }
  }
}`
  }
];

const STARTER_PROMPT =
  'Use theEngine-carakuss-demo (prompt: play_carakuss_dawn) to run the Carakuss Dawn encounter with me playing Nixole at Procedure Level 3. Start the encounter, show the tactical situation at 5.5m range, and ask whether I want to roll physical d100 dice or let theEngine roll!';

function CopyControl({ commandFor, ariaLabel }) {
  return (
    <span className="copy relative inline-flex items-center shrink-0">
      <button
        type="button"
        className="copy-button min-w-[32px] min-h-[32px] px-2 py-1 rounded-md border border-slate-600 bg-slate-900/95 hover:bg-cyan-700 hover:border-cyan-400 text-slate-200 hover:text-white inline-flex items-center justify-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 cursor-pointer"
        command="--copy"
        commandfor={commandFor}
        aria-label={ariaLabel}
      >
        <span className="icon icon-copy-idle" aria-hidden="true">
          <Copy className="w-4 h-4" />
        </span>
        <span className="icon icon-copy-done" aria-hidden="true">
          <Check className="w-4 h-4 text-emerald-400" />
        </span>
      </button>
      <span className="tip" role="status"></span>
    </span>
  );
}

export default function McpConnectionPage() {
  const rootRef = useRef(null);

  useEffect(() => {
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
        previousFocus?.focus?.({ preventScroll: true });
      }
    }

    function report(button, ok) {
      const tip = button.nextElementSibling;
      clearTimeout(timers.get(button));
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      let message = ok ? 'Copied' : 'Copy failed';
      if (message === lastMessage) message += '\u00A0';
      lastMessage = message;
      if (tip) tip.textContent = '';
      void button.offsetWidth;
      button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
      if (tip) {
        requestAnimationFrame(() => {
          tip.textContent = message;
        });
      }
      timers.set(
        button,
        setTimeout(() => {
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
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(text);
        report(button, true);
        trackEvent('mcp_snippet_copy', {
          engine_module: 'mcp',
          snippet_id: target.id || 'snippet',
          surface: 'machina'
        });
      } catch {
        try {
          if (!legacyCopy(text)) throw new Error('Copy failed');
          report(button, true);
          trackEvent('mcp_snippet_copy', {
            engine_module: 'mcp',
            snippet_id: target.id || 'snippet',
            surface: 'machina'
          });
        } catch {
          report(button, false);
        }
      }
    }

    const rootEl = rootRef.current;
    if (!rootEl) return undefined;

    if ('CommandEvent' in window) {
      const onCommand = (event) => {
        if (!rootEl.contains(event.source)) return;
        if (event.command && event.command.startsWith('--copy')) {
          copy(event.source, event.target);
        }
      };
      document.addEventListener('command', onCommand, true);
      return () => document.removeEventListener('command', onCommand, true);
    }

    const onClick = (event) => {
      if (event.defaultPrevented) return;
      const button =
        event.target && typeof event.target.closest === 'function'
          ? event.target.closest('button[command^="--copy"]')
          : null;
      if (!button || !rootEl.contains(button)) return;
      const targetId = button.getAttribute('commandfor');
      const target = targetId ? document.getElementById(targetId) : null;
      if (target) copy(button, target);
    };
    rootEl.addEventListener('click', onClick);
    return () => rootEl.removeEventListener('click', onClick);
  }, []);

  return (
    <div ref={rootRef} className="space-y-6 animate-fadeIn max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center">
            <Terminal className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-['Orbitron'] text-white">
              MCP &amp; AGENT API &middot; <span className="brand-case text-cyan-400">theEngine</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              FREE PUBLIC STREAMABLE HTTP DEMO &middot; ZERO LLM MATH &middot; HMAC STATELESS CONTINUITY
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/combat?preset=carakuss"
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-mono font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition"
          >
            <Swords className="w-3.5 h-3.5" />
            <span>Launch Combat Wizard</span>
          </Link>
          <a
            href="/regulum/about/mcp/"
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-mono border border-slate-700 hover:border-cyan-400 text-slate-200 hover:text-cyan-300 transition"
          >
            <span>Full 23-Tool Docs</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Endpoint Hero Card */}
      <section className="bg-[#111726] border border-cyan-500/40 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
            LIVE PUBLIC ENDPOINT
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
            NO SIGN-IN OR API KEY
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
            HMAC-SHA256 STATE TOKENS
          </span>
        </div>

        <h2 className="text-lg font-bold font-['Orbitron'] text-slate-100">
          The First Taste Is Free: Play <em>Carakuss Dawn</em> From Your AI Client
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Connect <strong>Google Antigravity</strong>, <strong>Google Gemini CLI</strong>, Claude Desktop, Claude Code/Web, Cursor, or any Streamable HTTP MCP client directly to{' '}
          <span className="brand-case font-semibold text-cyan-300">theEngine</span>. Step into the boots of Low Kaa xenobiologist{' '}
          <strong>Nixole</strong>, Human operative <strong>Vaughn</strong>, or Aracnian scout <strong>K&apos;tchk</strong> at 5.5 meters range. Every d100 roll, Table <code className="text-cyan-300">#3.1/#3.2/#3.3.1</code> multiplier, and Action Point cost is computed deterministically in TypeScript with zero LLM math hallucinations.
        </p>

        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#090d16] border border-slate-700 font-mono text-sm">
          <code id="machina-mcp-url" className="text-cyan-300 min-w-0 break-all sm:whitespace-nowrap sm:overflow-x-auto">
            {PUBLIC_MCP_URL}
          </code>
          <CopyControl commandFor="machina-mcp-url" ariaLabel="Copy public MCP endpoint URL" />
        </div>
      </section>

      {/* One-Click Client Snippets */}
      <section className="space-y-3" aria-labelledby="machina-snippets-heading">
        <h2 id="machina-snippets-heading" className="text-base font-bold font-['Orbitron'] text-slate-100">
          One-Click Client Configurations
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SNIPPETS.map((snip) => (
            <figure
              key={snip.id}
              className="bg-[#0d1322] border border-slate-800 rounded-xl overflow-hidden flex flex-col m-0"
            >
              <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-slate-900/90 border-b border-slate-800">
                <figcaption id={snip.captionId} className="text-xs font-mono font-bold text-slate-200 min-w-0 [overflow-wrap:anywhere]">
                  {snip.title}
                </figcaption>
                <CopyControl commandFor={snip.id} ariaLabel={snip.ariaLabel} />
              </div>
              <pre
                role="region"
                aria-labelledby={snip.captionId}
                tabIndex={0}
                className="p-3.5 text-xs font-mono text-slate-200 overflow-x-auto flex-1 m-0"
              >
                <code id={snip.id}>{snip.code}</code>
              </pre>
            </figure>
          ))}
        </div>

        <p className="text-xs font-mono text-slate-400 leading-relaxed pt-1">
          <strong className="text-cyan-300">Google Antigravity &amp; Gemini Notes:</strong> In Google Antigravity, you can also inspect or add servers in the UI under{' '}
          <code className="text-slate-200">Additional Options (...) &rarr; MCP Servers</code>. If editing{' '}
          <code className="text-slate-200">~/.gemini/settings.json</code> manually for Gemini CLI, use{' '}
          <code className="text-cyan-300">&quot;httpUrl&quot;: &quot;https://genesisrpg.com/mcp&quot;</code> (rather than <code className="text-slate-200">&quot;url&quot;</code>) and run{' '}
          <code className="text-slate-200">/mcp</code> to verify. Consumer <code className="text-slate-200">gemini.google.com</code> web chat does not attach custom MCP URLs directly&mdash;use Antigravity, Gemini CLI, or the Google GenAI SDK (<code className="text-slate-200">@google/genai</code>).
        </p>
      </section>

      {/* Starter Prompt */}
      <figure className="bg-[#0d1322] border border-slate-800 rounded-xl overflow-hidden flex flex-col m-0">
        <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-slate-900/90 border-b border-slate-800">
          <figcaption id="machina-cap-prompt" className="text-xs font-mono font-bold text-amber-300">
            Starter Prompt (Paste into Google Antigravity, Gemini CLI, Claude, or Cursor)
          </figcaption>
          <CopyControl commandFor="machina-snip-prompt" ariaLabel="Copy Carakuss Dawn starter prompt" />
        </div>
        <pre
          role="region"
          aria-labelledby="machina-cap-prompt"
          tabIndex={0}
          className="p-3.5 text-xs font-mono text-slate-200 whitespace-pre-wrap m-0"
        >
          <code id="machina-snip-prompt">{STARTER_PROMPT}</code>
        </pre>
      </figure>

      {/* 4 Public Demo Tools Summary */}
      <section className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-3">
        <div className="flex items-center space-x-2 text-cyan-300 font-bold font-['Orbitron'] text-sm">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Exposed Public Tools, Resource &amp; Prompt (theEngine-carakuss-demo)</span>
        </div>
        <ul className="space-y-2 text-xs font-mono text-slate-300 leading-relaxed list-disc pl-5">
          <li>
            <code className="text-cyan-300">carakuss_start_encounter</code> — Select <code>nixole</code>, <code>vaughn</code>, or <code>ktchk</code>, choose Procedure <code>1 | 2 | 3</code>, and run in <code>live_dice</code> or deterministic <code>rulebook_benchmark</code> mode.
          </li>
          <li>
            <code className="text-cyan-300">carakuss_resolve_surprise_and_initiative</code> — Resolve Step 1 Surprise (including K&apos;tchk&apos;s <code>81%</code> sleep wake check from <code>PR: 172</code>) and Step 2 Primary Attack / Initiative.
          </li>
          <li>
            <code className="text-cyan-300">carakuss_execute_action</code> — Execute placed/random actions, movement, cover, stabilization, and turn progression with full <code>mathAudit</code> traces and Table <code>#3.3.1</code> system multipliers.
          </li>
          <li>
            <code className="text-cyan-300">carakuss_switch_procedure</code> — Hot-swap between Procedure 1, 2, and 3 mid-encounter while preserving status, ammo, and AP.
          </li>
          <li>
            <code className="text-amber-300">genesis://demo/carakuss-dawn</code> &amp; <code className="text-amber-300">play_carakuss_dawn</code> — Canonical backstory resource + Living World GM conductor prompt.
          </li>
        </ul>
      </section>
    </div>
  );
}
