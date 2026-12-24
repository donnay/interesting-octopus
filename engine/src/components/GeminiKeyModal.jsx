import React, { useState } from 'react';
import { Key, AlertCircle, ExternalLink, LogIn } from 'lucide-react';
import { getStoredGeminiApiKey, setStoredGeminiApiKey, syncByokStatusToUserProfile } from '../services/geminiService';
import { setUserProperties, trackEvent } from '../utils/analytics';
import { useAuth } from '../context/AuthContext';

export default function GeminiKeyModal({ isOpen, onClose, onKeyChange, onOpenAuth }) {
  const { user } = useAuth() || {};
  const canConfigureKey = Boolean(user && !user.isAnonymous);
  const [apiKey, setApiKey] = useState(getStoredGeminiApiKey());

  if (!isOpen) return null;

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-end justify-center sm:justify-start p-3 sm:p-6 bg-black/80 backdrop-blur-sm animate-fadeIn cursor-pointer"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-[#0f1422] border-2 border-amber-500/50 rounded-2xl max-w-md w-full p-5 shadow-2xl shadow-amber-950/60 space-y-3.5 cursor-default sm:ml-6 sm:mb-2 animate-fadeIn"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center space-x-2">
            <Key className="w-5 h-5 text-amber-400" />
            <h4 className="font-['Orbitron'] font-bold text-xs sm:text-sm text-amber-300 uppercase tracking-wider">
              Gemini AI Key (BYOK)
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white font-mono text-xs px-2 py-1 rounded cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2.5 text-xs text-slate-300 font-mono">
          <p className="text-[11px] leading-relaxed">
            Configure your personal Google AI Studio API Key to power <span className="text-amber-400 font-bold">theEngine</span> AI features—including <strong>Digital Tapes (MOTHER AI narration)</strong>, custom <strong>character portraits</strong>, and GM co-pilot tools—directly under your own quota.
          </p>

          {!canConfigureKey && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2 text-[11px] text-amber-200">
              <div className="flex items-start space-x-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>Sign in or create an account (non-anonymous) to configure a Gemini API key.</span>
              </div>
              {onOpenAuth && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="w-full py-1.5 px-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] uppercase rounded-lg flex items-center justify-center space-x-1.5 transition cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In / Create Account</span>
                </button>
              )}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[10px] uppercase text-slate-400 font-bold block">
              Google Gemini API Key
            </label>
            <input
              type="password"
              data-clarity-mask="true"
              value={apiKey}
              disabled={!canConfigureKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIzaSy... or AQ.Ab8RN..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-400 disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>

          <div className="p-2.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-1 text-[10px] text-slate-400">
            <div className="text-amber-300 font-bold flex items-center space-x-1">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Google AI Studio Quota &amp; Billing</span>
            </div>
            <p className="leading-normal">
              Your key stays in local browser storage. Some Gemini image/text models require active billing or prepayment credits on Google AI Studio (HTTP 402 / 429). Check your project balance or keys here:
            </p>
            <a
              href="https://ai.studio/projects"
              target="_blank"
              rel="noreferrer"
              className="text-cyan-400 hover:underline flex items-center space-x-1 inline-flex mt-0.5"
            >
              <span>ai.studio/projects (Google AI Studio Billing)</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => {
              setApiKey('');
              setStoredGeminiApiKey('');
              syncByokStatusToUserProfile(user, false);
              if (onKeyChange) onKeyChange('');
              trackEvent('ai_key_configure', {
                engine_module: 'ai_key',
                action: 'clear',
                surface: 'modal'
              });
              setUserProperties({ has_gemini_key: false });
              onClose();
            }}
            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-mono text-slate-400 hover:text-white cursor-pointer"
          >
            Clear Key
          </button>
          <button
            type="button"
            disabled={!canConfigureKey}
            onClick={() => {
              if (!canConfigureKey) {
                if (onOpenAuth) {
                  onClose();
                  onOpenAuth();
                }
                return;
              }
              const trimmedKey = apiKey.trim();
              setStoredGeminiApiKey(trimmedKey);
              syncByokStatusToUserProfile(user, trimmedKey.length > 0);
              if (onKeyChange) onKeyChange(trimmedKey);
              trackEvent('ai_key_configure', {
                engine_module: 'ai_key',
                action: 'save',
                surface: 'modal'
              });
              setUserProperties({ has_gemini_key: Boolean(apiKey && apiKey.trim()) });
              onClose();
            }}
            className="px-4 py-1.5 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-mono font-bold text-xs uppercase rounded-xl transition shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Save & Apply
          </button>
        </div>
      </div>
    </div>
  );
}
