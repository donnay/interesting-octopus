import React from 'react';
import { trackException } from '../utils/analytics';
import {
  isChunkLoadError,
  isFirestoreAssertionError,
  recoverFromFirestoreAssertion
} from '../utils/errorRecovery';

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      isChunkError: false,
      isFirestoreError: false
    };
    this.handleReset = this.handleReset.bind(this);
    this.handleReload = this.handleReload.bind(this);
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error,
      isChunkError: isChunkLoadError(error),
      isFirestoreError: isFirestoreAssertionError(error)
    };
  }

  componentDidCatch(error) {
    const isFirestoreError = isFirestoreAssertionError(error);
    const isChunkError = isChunkLoadError(error);
    const pagePath =
      typeof window !== 'undefined' ? window.location?.pathname || '/machina/' : '/machina/';

    trackException(error?.message || 'React render error', true, {
      surface: 'machina',
      error_name: error?.name || 'Error',
      page_path: pagePath,
      error_kind: isFirestoreError
        ? 'firestore_assertion'
        : isChunkError
          ? 'chunk_load'
          : 'render'
    });

    if (isFirestoreError) {
      recoverFromFirestoreAssertion(error);
    }
  }

  handleReset() {
    this.setState({
      hasError: false,
      error: null,
      isChunkError: false,
      isFirestoreError: false
    });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  }

  handleReload() {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { compact = false, title } = this.props;
    const { isChunkError, isFirestoreError } = this.state;

    const heading =
      title ||
      (isChunkError
        ? 'Module Update Detected'
        : isFirestoreError
          ? 'Session Sync Interrupted'
          : 'Something Went Wrong');

    const body = isChunkError
      ? 'A newer version of theEngine was deployed while this tab was open. Reload to load the latest module assets.'
      : isFirestoreError
        ? 'The local data connection encountered an unexpected browser state. Reloading resets the connection cleanly.'
        : 'This view hit an unexpected client error. You can retry, reload the page, or return to another Caudex Machina module.';

    if (compact) {
      return (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-slate-950/95 p-5 text-slate-100 shadow-lg space-y-3"
        >
          <p className="font-mono text-xs uppercase tracking-wider text-rose-300">{heading}</p>
          <p className="text-sm text-slate-300">{body}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition"
            >
              Reload Page
            </button>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-3 py-1.5 rounded border border-slate-600 hover:border-cyan-400 text-slate-200 text-xs transition"
            >
              Dismiss
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="flex-1 flex items-center justify-center py-16 px-4 min-h-[60vh]"
      >
        <div className="max-w-lg w-full rounded-2xl border border-cyan-500/30 bg-slate-950/90 p-6 sm:p-8 text-slate-100 shadow-2xl space-y-4 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-400">
            Caudex Machina Recovery
          </p>
          <h2 className="font-['Orbitron'] text-xl sm:text-2xl font-bold text-white">
            {heading}
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">{body}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition cursor-pointer"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 rounded-lg border border-slate-600 hover:border-cyan-400 text-slate-200 text-sm transition cursor-pointer"
            >
              Try Again
            </button>
          </div>
          <nav
            aria-label="Recovery navigation"
            className="flex flex-wrap items-center justify-center gap-4 pt-3 border-t border-slate-800 text-xs font-mono text-cyan-300"
          >
            <a href="/machina/generator" className="hover:text-cyan-200 underline">
              Character Generator
            </a>
            <a href="/machina/vault" className="hover:text-cyan-200 underline">
              Character Vault
            </a>
            <a href="/regulum/" className="hover:text-cyan-200 underline">
              Rulebooks
            </a>
          </nav>
        </div>
      </div>
    );
  }
}
