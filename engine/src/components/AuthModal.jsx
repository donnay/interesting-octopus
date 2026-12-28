import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, User, Shield } from 'lucide-react';
import AuthForm from './AuthForm';

export default function AuthModal({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const isRegistered = Boolean(user && !user.isAnonymous);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md bg-[#0f1422] border border-cyan-500/30 rounded-2xl p-6 shadow-2xl shadow-cyan-950/50">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close login modal"
          className="absolute top-4 right-4 text-slate-400 hover:text-white text-xl font-mono cursor-pointer"
        >
          ✕
        </button>

        <div className="text-center mb-6">
          <div className="inline-flex p-3 bg-cyan-950/60 border border-cyan-500/40 rounded-xl mb-3 text-cyan-400">
            <Shield className="w-8 h-8" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-bold font-['Orbitron'] tracking-wide text-white">
            {isRegistered ? 'AGENT IDENTITY' : 'TERMINAL LOGIN'}
          </h2>
          <p className="text-xs text-slate-400 mt-1 uppercase tracking-wider font-mono">
            {isRegistered
              ? 'Connected to Genesis Foundation Database'
              : 'Sign in or create an account to save characters, create squads & configure AI keys'}
          </p>
        </div>

        {isRegistered ? (
          <div className="space-y-4">
            <div className="p-4 bg-[#141b2d] border border-slate-700/60 rounded-xl flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-cyan-500/20 flex items-center justify-center text-cyan-400">
                <User className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="overflow-hidden" data-clarity-mask="true">
                <p className="text-sm font-semibold text-white truncate">
                  {user.displayName || user.email || (user.isAnonymous ? 'Guest Agent' : 'Authenticated User')}
                </p>
                <p className="text-xs text-slate-400 font-mono truncate">
                  {user.isAnonymous ? 'Temporary session' : user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => { logout(); onClose(); }}
              className="w-full py-2.5 px-4 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-700/50 rounded-xl font-mono text-sm flex items-center justify-center space-x-2 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>LOG OUT</span>
            </button>
          </div>
        ) : (
          <AuthForm onSuccess={() => onClose()} variant="modal" />
        )}
      </div>
    </div>
  );
}

