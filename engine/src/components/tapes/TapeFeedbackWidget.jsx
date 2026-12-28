import React, { useState } from 'react';
import { MessageSquare, X, CheckCircle2, BookOpen } from 'lucide-react';
import { auth } from '../../firebase';
import { trackEvent } from '../../utils/analytics';

const SENTIMENTS = [
  { id: 'loved', label: 'Loved it', tone: 'emerald' },
  { id: 'okay', label: 'Okay', tone: 'amber' },
  { id: 'rough', label: 'Rough edges', tone: 'rose' }
];

const REASON_LABELS = {
  cliffhanger: 'Cliffhanger',
  too_hard: 'Too hard',
  confusing: 'Confusing',
  bug: 'Hit a bug',
  price: 'Price',
  want_more_tapes: 'Want more tapes'
};

const REASONS_BY_PLACEMENT = {
  act3_obituary: ['want_more_tapes', 'too_hard', 'confusing', 'bug'],
  side_a_console: ['cliffhanger', 'price', 'want_more_tapes', 'confusing', 'bug'],
  unlock_page: ['price', 'cliffhanger', 'want_more_tapes', 'confusing', 'bug']
};

const ZINE_LINKS = {
  tape_01_sedna: {
    href: '/regulum/adventures/zines/dead-signal-at-sedna/',
    label: 'Free Printable Zine 01 (PDF)'
  },
  tape_02_rose: {
    href: '/regulum/adventures/zines/the-andromedian-rose/',
    label: 'Free Printable Zine 02 (PDF)'
  }
};

function getStorageKey(sessionId, placement) {
  const safeSession = String(sessionId || 'none').replace(/[^a-zA-Z0-9_-]/g, '');
  return `genesis_tape_feedback_${safeSession}_${placement}`;
}

function readStoredStatus(sessionId, placement) {
  try {
    return window.sessionStorage.getItem(getStorageKey(sessionId, placement)) || '';
  } catch {
    return '';
  }
}

function writeStoredStatus(sessionId, placement, status) {
  try {
    window.sessionStorage.setItem(getStorageKey(sessionId, placement), status);
  } catch {
    // Ignore storage errors (private browsing / restricted storage)
  }
}

export default function TapeFeedbackWidget({
  tapeId = 'tape_01_sedna',
  sessionId = '',
  placement = 'act3_obituary',
  heading = '',
  zineMode = false,
  compact = false,
  showZineLink = false,
  apiBaseUrl = '/api/tape'
}) {
  const [storedStatus, setStoredStatus] = useState(() => readStoredStatus(sessionId, placement));
  const [rating, setRating] = useState('');
  const [reasonTag, setReasonTag] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (storedStatus === 'dismissed') return null;

  const defaultHeading =
    placement === 'unlock_page'
      ? 'Not flipping today? Quick 1-tap feedback'
      : placement === 'side_a_console'
        ? 'Pausing at the Side A cliffhanger? Quick 1-tap feedback'
        : 'How was this Tape run?';

  const titleText = heading || defaultHeading;
  const availableReasons = REASONS_BY_PLACEMENT[placement] || REASONS_BY_PLACEMENT.act3_obituary;
  const zineLink = ZINE_LINKS[tapeId] || ZINE_LINKS.tape_01_sedna;

  const handleDismiss = () => {
    writeStoredStatus(sessionId, placement, 'dismissed');
    setStoredStatus('dismissed');
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!rating || submitting) return;
    setSubmitting(true);
    setError('');

    const trimmedComment = comment.trim().slice(0, 500);

    try {
      const headers = { 'Content-Type': 'application/json' };
      let token = '';
      if (typeof window !== 'undefined' && window.__GENESIS_TAPE_E2E__?.token) {
        token = window.__GENESIS_TAPE_E2E__.token;
      } else if (auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
        token = await auth.currentUser.getIdToken().catch(() => '');
      }
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(`${apiBaseUrl}/feedback`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tapeId,
          ...(sessionId ? { sessionId } : {}),
          placement,
          rating,
          ...(reasonTag ? { reasonTag } : {}),
          ...(trimmedComment ? { comment: trimmedComment } : {})
        })
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not log feedback right now.');
      }

      // Zero-PII GA4 event: never transmit free-text comment
      trackEvent('tape_feedback_submit', {
        engine_module: placement === 'unlock_page' ? 'tapes_unlock' : 'tapes',
        tape_id: tapeId,
        placement,
        rating,
        ...(reasonTag ? { reason_tag: reasonTag } : {})
      });

      writeStoredStatus(sessionId, placement, 'submitted');
      setStoredStatus('submitted');
    } catch (err) {
      setError(err?.message || 'Unable to send feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  const containerCls = zineMode
    ? 'rounded-lg border border-stone-400 bg-stone-200/70 text-stone-900 font-mono'
    : compact
      ? 'rounded-lg border border-slate-800 bg-slate-950/80 text-slate-200 font-mono'
      : 'rounded-xl border border-slate-700/80 bg-slate-900/70 text-slate-100 font-mono';

  if (storedStatus === 'submitted') {
    return (
      <div
        data-testid={`tape-feedback-thanks-${placement}`}
        className={`${containerCls} px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]`}
      >
        <div className="flex items-center gap-2 text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className={zineMode ? 'text-emerald-800 font-bold' : 'text-emerald-300 font-bold'}>
            Transmission logged — thank you for helping tune theEngine!
          </span>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss feedback confirmation"
          className={`text-[10px] underline decoration-dotted cursor-pointer ${
            zineMode ? 'text-stone-600 hover:text-stone-900' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Dismiss
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-testid={`tape-feedback-widget-${placement}`}
      aria-label="Digital Tape feedback"
      className={`${containerCls} ${compact ? 'p-2.5 space-y-2' : 'p-3.5 space-y-2.5'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <MessageSquare
            className={`w-3.5 h-3.5 shrink-0 ${zineMode ? 'text-stone-700' : 'text-cyan-400'}`}
            aria-hidden="true"
          />
          <span
            className={`text-[11px] font-bold tracking-wide ${
              zineMode ? 'text-stone-900' : 'text-amber-200/90'
            }`}
          >
            {titleText}
          </span>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          data-testid={`tape-feedback-dismiss-${placement}`}
          aria-label="Dismiss feedback prompt"
          className={`shrink-0 p-0.5 rounded cursor-pointer ${
            zineMode
              ? 'text-stone-600 hover:text-stone-900'
              : 'text-slate-500 hover:text-slate-200'
          }`}
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* 1-tap Sentiment Buttons */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Rate your experience">
        {SENTIMENTS.map((opt) => {
          const isSelected = rating === opt.id;
          let activeCls;
          if (opt.tone === 'emerald') {
            activeCls = zineMode
              ? 'bg-emerald-700 text-white border-emerald-800'
              : 'bg-emerald-500/20 text-emerald-200 border-emerald-400';
          } else if (opt.tone === 'amber') {
            activeCls = zineMode
              ? 'bg-amber-600 text-white border-amber-700'
              : 'bg-amber-500/20 text-amber-200 border-amber-400';
          } else {
            activeCls = zineMode
              ? 'bg-rose-700 text-white border-rose-800'
              : 'bg-rose-500/20 text-rose-200 border-rose-400';
          }
          const idleCls = zineMode
            ? 'bg-white text-stone-800 border-stone-400 hover:bg-stone-100'
            : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500';
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRating(opt.id)}
              aria-pressed={isSelected}
              data-testid={`tape-feedback-rating-${opt.id}`}
              className={`px-2.5 py-1 rounded border text-[11px] font-bold transition-colors cursor-pointer ${
                isSelected ? activeCls : idleCls
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Progressive disclosure: reason chip + optional 1-line note appear once sentiment is picked */}
      {rating && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Optional reason">
            {availableReasons.map((tag) => {
              const selected = reasonTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setReasonTag(selected ? '' : tag)}
                  aria-pressed={selected}
                  data-testid={`tape-feedback-reason-${tag}`}
                  className={`px-2 py-0.5 rounded-full border text-[10px] transition-colors cursor-pointer ${
                    selected
                      ? zineMode
                        ? 'bg-stone-900 text-white border-stone-900 font-bold'
                        : 'bg-cyan-500/20 text-cyan-200 border-cyan-400 font-bold'
                      : zineMode
                        ? 'bg-stone-100 text-stone-700 border-stone-400 hover:border-stone-700'
                        : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {REASON_LABELS[tag] || tag}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 500))}
              maxLength={500}
              data-clarity-mask="true"
              data-testid={`tape-feedback-comment-${placement}`}
              aria-label="Optional feedback note"
              placeholder="Optional 1-line note (no email needed, max 500 chars)..."
              className={`flex-1 px-2.5 py-1.5 rounded border text-[11px] focus:outline-none ${
                zineMode
                  ? 'bg-white border-stone-400 text-stone-900 placeholder:text-stone-500'
                  : 'bg-slate-950 border-slate-700 text-amber-100 placeholder:text-slate-500 focus:border-cyan-400'
              }`}
            />
            <button
              type="submit"
              disabled={submitting}
              data-testid={`tape-feedback-submit-${placement}`}
              className={`px-3 py-1.5 rounded text-[11px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50 shrink-0 ${
                zineMode
                  ? 'bg-stone-900 hover:bg-stone-800 text-stone-100'
                  : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
              }`}
            >
              {submitting ? 'Sending...' : 'Send'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[10px] text-rose-400">
          {error}
        </p>
      )}

      {showZineLink && (
        <div
          className={`pt-1 flex items-center justify-between gap-2 text-[10px] border-t ${
            zineMode ? 'border-stone-300 text-stone-600' : 'border-slate-800/80 text-slate-400'
          }`}
        >
          <span>Prefer free paper zines?</span>
          <a
            href={zineLink.href}
            className={`inline-flex items-center gap-1 underline decoration-dotted font-bold ${
              zineMode ? 'text-cyan-800 hover:text-cyan-950' : 'text-cyan-400 hover:text-cyan-300'
            }`}
          >
            <BookOpen className="w-3 h-3" aria-hidden="true" />
            {zineLink.label}
          </a>
        </div>
      )}
    </form>
  );
}
