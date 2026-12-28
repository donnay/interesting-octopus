import React, { useId, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AlertCircle } from 'lucide-react';

/**
 * Reusable Google + Email/Password sign-in and account-creation form.
 * Preserves data-clarity-mask="true" on email inputs for session replay privacy.
 */
export default function AuthForm({
  onSuccess,
  defaultMode = 'signin',
  variant = 'modal',
  showGuestNote = true,
  guestNoteText = 'Guest sessions cannot save characters, create squads, or store API keys. Please sign in or create an account above.'
}) {
  const { user, loginWithGoogle, loginWithEmail, signupWithEmail, authError } = useAuth();
  const [isSignUp, setIsSignUp] = useState(defaultMode === 'signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  const emailId = useId();
  const passwordId = useId();
  const isInline = variant === 'inline';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setLocalError('');
    try {
      if (isSignUp) {
        const result = await signupWithEmail(email, password);
        onSuccess?.({ method: 'Email/Password', isNewUser: true, result });
      } else {
        const result = await loginWithEmail(email, password);
        onSuccess?.({ method: 'Email/Password', isNewUser: false, result });
      }
    } catch (err) {
      setLocalError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setSubmitting(true);
    setLocalError('');
    try {
      const result = await loginWithGoogle();
      const inferredNewUser = Boolean(
        result?._tokenResponse?.isNewUser ??
          (result?.user?.metadata?.creationTime &&
            result.user.metadata.creationTime === result.user.metadata.lastSignInTime)
      );
      onSuccess?.({ method: 'Google', isNewUser: inferredNewUser, result });
    } catch (err) {
      setLocalError(err?.message || 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const dividerBg = isInline ? 'bg-slate-950' : 'bg-[#0f1422]';
  const inputClass = isInline
    ? 'w-full px-3.5 py-2 bg-slate-900 border border-slate-700 focus:border-amber-400 rounded-lg text-sm text-amber-50 focus:outline-none transition'
    : 'w-full px-3.5 py-2 bg-[#141b2d] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white focus:outline-none transition';
  const submitClass = isInline
    ? 'w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs uppercase tracking-wider transition cursor-pointer disabled:opacity-50'
    : 'w-full py-2.5 px-4 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold rounded-xl text-sm transition shadow-lg shadow-cyan-950/40 cursor-pointer disabled:opacity-50';
  const toggleHoverClass = isInline ? 'hover:text-amber-300' : 'hover:text-cyan-400';

  return (
    <div className="space-y-4">
      {(localError || authError) && (
        <div
          role="alert"
          className="p-3 bg-red-950/40 border border-red-800/60 rounded-lg text-xs text-red-300 flex items-start space-x-2"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <span>{localError || authError}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogle}
        disabled={submitting}
        data-testid="auth-google-btn"
        className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 rounded-xl font-medium text-sm flex items-center justify-center space-x-2 transition cursor-pointer disabled:opacity-50"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
        </svg>
        <span>Continue with Google</span>
      </button>

      <div className="relative flex items-center justify-center">
        <div className="border-t border-slate-700 w-full"></div>
        <span className={`${dividerBg} px-3 text-[10px] tracking-widest text-slate-400 uppercase font-mono absolute`}>
          OR EMAIL
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 pt-1">
        <div>
          <label htmlFor={emailId} className="block text-xs font-mono uppercase text-slate-400 mb-1">
            Email
          </label>
          <input
            id={emailId}
            type="email"
            autoComplete="email"
            data-clarity-mask="true"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="agent@genesisrpg.com"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor={passwordId} className="block text-xs font-mono uppercase text-slate-400 mb-1">
            Passcode
          </label>
          <input
            id={passwordId}
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          data-testid="auth-submit-btn"
          className={submitClass}
        >
          {submitting ? 'AUTHENTICATING...' : isSignUp ? 'CREATE ACCOUNT' : 'SIGN IN'}
        </button>
      </form>

      <div className="pt-1 flex items-center justify-center text-xs text-slate-400">
        <button
          type="button"
          onClick={() => {
            setIsSignUp((prev) => !prev);
            setLocalError('');
          }}
          data-testid="auth-mode-toggle-btn"
          className={`${toggleHoverClass} transition cursor-pointer`}
        >
          {isSignUp ? 'Already have an ID? Sign in' : 'Need an account? Create one'}
        </button>
      </div>

      {showGuestNote && user?.isAnonymous && (
        <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-700/50 text-[11px] text-amber-200 font-mono text-center">
          {guestNoteText}
        </div>
      )}
    </div>
  );
}
