import React, { useState } from 'react';
import { Key, AlertCircle, ExternalLink, CheckCircle2, ShieldCheck, Trash2, Save, LogIn } from 'lucide-react';
import { getStoredGeminiApiKey, setStoredGeminiApiKey, syncByokStatusToUserProfile } from '../services/geminiService';
import { setUserProperties, trackEvent } from '../utils/analytics';
import { useAuth } from '../context/AuthContext';

export default function GeminiKeyPage({ onKeyChange, onOpenAuth }) {
  const { user } = useAuth() || {};
  const canConfigureKey = Boolean(user && !user.isAnonymous);
  const [apiKey, setApiKey] = useState(getStoredGeminiApiKey());
  const [savedStatus, setSavedStatus] = useState('');
  const [showKey, setShowKey] = useState(false);

  const isConfigured = Boolean(apiKey && apiKey.trim().length > 0);

  const handleSave = (e) => {
    if (e) e.preventDefault();
    if (!canConfigureKey) {
      if (onOpenAuth) onOpenAuth();
      return;
    }
    const cleanKey = apiKey.trim();
    setStoredGeminiApiKey(cleanKey);
    syncByokStatusToUserProfile(user, cleanKey.length > 0);
    setApiKey(cleanKey);
    if (onKeyChange) onKeyChange(cleanKey);
    trackEvent('ai_key_configure', {
      engine_module: 'ai_key',
      action: 'save',
      surface: 'page'
    });
    setUserProperties({ has_gemini_key: cleanKey.length > 0 });
    setSavedStatus('Key saved successfully! Engine modules will use this API key.');
    setTimeout(() => setSavedStatus(''), 4000);
  };

  const handleClear = () => {
    if (window.confirm('Are you sure you want to clear your stored Gemini API key from this browser?')) {
      setApiKey('');
      setStoredGeminiApiKey('');
      syncByokStatusToUserProfile(user, false);
      if (onKeyChange) onKeyChange('');
      trackEvent('ai_key_configure', {
        engine_module: 'ai_key',
        action: 'clear',
        surface: 'page'
      });
      setUserProperties({ has_gemini_key: false });
      setSavedStatus('API key cleared from local storage.');
      setTimeout(() => setSavedStatus(''), 4000);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-4xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
              <Key className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold font-['Orbitron'] text-white">AI KEY CONFIGURATION</h2>
              <p className="text-xs text-slate-400 font-mono">
                BRING YOUR OWN GEMINI KEY &middot; DIGITAL TAPES, PORTRAITS &amp; theEngine AI
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {isConfigured ? (
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>KEY ACTIVE</span>
            </span>
          ) : (
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-mono bg-amber-500/15 border border-amber-500/30 text-amber-300">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>NO KEY STORED</span>
            </span>
          )}
        </div>
      </div>

      {savedStatus && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-mono text-xs flex items-center space-x-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{savedStatus}</span>
        </div>
      )}

      {/* Main Settings Card */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
        <div>
          <h3 className="text-base font-bold font-['Orbitron'] text-slate-100 flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span>Local Browser Storage &amp; Privacy</span>
          </h3>
          <p className="text-xs text-slate-300 font-mono mt-1.5 leading-relaxed">
            Configure your personal Google AI Studio API Key to power <span className="text-amber-400 font-semibold">theEngine</span> AI modules—including <strong>Digital Tapes (MOTHER AI narration)</strong>, custom <strong>character portraits</strong>, and tactical GM tools—using your own Gemini quota. Your API key is stored locally in your browser&apos;s localStorage and is only sent directly when you run an AI action.
          </p>
        </div>

        {!canConfigureKey && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start space-x-2.5 text-xs font-mono text-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                You must sign in or create an account (non-anonymous) to add or save a Gemini API key.
              </span>
            </div>
            {onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold text-xs uppercase rounded-xl flex items-center space-x-1.5 shrink-0 transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / Create Account</span>
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="gemini-key-input" className="text-xs uppercase text-slate-300 font-bold font-mono">
                Google Gemini API Key
              </label>
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 transition"
              >
                {showKey ? 'Hide Secret' : 'Reveal Key'}
              </button>
            </div>

            <div className="relative">
              <input
                id="gemini-key-input"
                type={showKey ? 'text' : 'password'}
                data-clarity-mask="true"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSy... or AQ.Ab8RN..."
                disabled={!canConfigureKey}
                className="w-full bg-[#090d16] border border-slate-700 focus:border-amber-400 rounded-xl px-4 py-3 text-sm font-mono text-white placeholder-slate-600 focus:outline-none transition shadow-inner disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              Get an API key directly from Google at{' '}
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-amber-400 hover:underline inline-flex items-center space-x-1"
              >
                <span>Google AI Studio</span>
                <ExternalLink className="w-3 h-3 inline ml-0.5" />
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            {apiKey && (
              <button
                type="button"
                onClick={handleClear}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-red-500/50 rounded-xl text-xs font-mono text-slate-400 hover:text-red-300 flex items-center space-x-1.5 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Stored Key</span>
              </button>
            )}

            <button
              type="submit"
              disabled={!canConfigureKey}
              className="px-5 py-2 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-mono font-bold text-xs uppercase tracking-wider rounded-xl transition shadow-lg shadow-amber-500/20 flex items-center space-x-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save &amp; Apply Key</span>
            </button>
          </div>
        </form>
      </div>

      {/* Information / Prepayment credits callout */}
      <div className="bg-[#0b101c] border border-amber-500/30 rounded-2xl p-6 space-y-4">
        <div className="flex items-center space-x-2 text-amber-300 font-bold font-['Orbitron'] text-sm">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Google AI Studio Quota &amp; Billing</span>
        </div>

        <div className="space-y-3 text-xs text-slate-300 font-mono leading-relaxed">
          <p>
            Gemini text models (used for Digital Tapes MOTHER narration) and Gemini image models (used for character portraits) draw from your Google AI Studio project quota. Image generation endpoints and high-volume text runs require an active Google AI Studio project with billing or prepayment credits enabled.
          </p>
          <p className="text-slate-400">
            If an AI action returns an <strong className="text-amber-300">HTTP 402 / Prepayment Required</strong> or <strong className="text-amber-300">HTTP 429 / Quota Exceeded</strong> error, check your Google AI Studio billing balance or project settings:
          </p>

          <div className="pt-1">
            <a
              href="https://ai.studio/projects"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center space-x-2 px-3.5 py-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-300 hover:text-amber-200 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Google AI Studio Projects &amp; Billing (ai.studio/projects)</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
