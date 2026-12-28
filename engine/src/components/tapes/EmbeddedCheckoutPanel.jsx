import React, { useMemo } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from '@stripe/react-stripe-js';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

const stripePromiseCache = new Map();

function getStripePromise(publishableKey) {
  const key = String(publishableKey || '').trim();
  if (!key) return null;
  if (!stripePromiseCache.has(key)) {
    stripePromiseCache.set(key, loadStripe(key));
  }
  return stripePromiseCache.get(key);
}

export default function EmbeddedCheckoutPanel({
  publishableKey,
  clientSecret,
  planLabel,
  onComplete,
  onChangePlan
}) {
  const stripePromise = useMemo(() => getStripePromise(publishableKey), [publishableKey]);

  const options = useMemo(
    () => ({
      clientSecret,
      onComplete
    }),
    [clientSecret, onComplete]
  );

  if (!stripePromise || !clientSecret) {
    return (
      <div
        role="alert"
        data-testid="embedded-checkout-error"
        className="rounded-xl border border-red-500/50 bg-red-950/40 p-4 text-xs text-red-200 space-y-3"
      >
        <p>Unable to initialize embedded Stripe Checkout. Please choose a plan again.</p>
        {onChangePlan && (
          <button
            type="button"
            onClick={onChangePlan}
            data-testid="embedded-change-plan-btn"
            className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded border border-slate-700 text-slate-200 hover:text-amber-200 hover:border-amber-500/40 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Change plan</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="embedded-checkout-panel"
      className="rounded-2xl border border-amber-500/50 bg-[#0a0d14] shadow-2xl overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/90 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onChangePlan}
          data-testid="embedded-change-plan-btn"
          className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded border border-slate-700 text-slate-300 hover:text-amber-200 hover:border-amber-500/40 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Change plan</span>
        </button>

        <div className="flex items-center gap-2 min-w-0 text-[11px]">
          {planLabel && (
            <span className="font-bold text-amber-300 truncate" data-testid="embedded-plan-label">
              {planLabel}
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 text-emerald-300/90 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Secured by Stripe</span>
          </span>
        </div>
      </div>

      <div className="p-2 sm:p-4 bg-[#0a0d14]" data-testid="embedded-checkout-frame">
        <EmbeddedCheckoutProvider
          key={`${publishableKey}:${clientSecret}`}
          stripe={stripePromise}
          options={options}
        >
          <EmbeddedCheckout className="w-full min-h-[420px]" />
        </EmbeddedCheckoutProvider>
      </div>
    </div>
  );
}
