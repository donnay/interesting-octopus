import React, { useMemo, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from '@stripe/react-stripe-js';
import {
  CheckoutElementsProvider,
  PaymentElement,
  useCheckoutElements
} from '@stripe/react-stripe-js/checkout';
import { ArrowLeft, ShieldCheck, Tag, Lock, RefreshCw, AlertTriangle } from 'lucide-react';

const stripePromiseCache = new Map();

function getStripePromise(publishableKey) {
  const key = String(publishableKey || '').trim();
  if (!key) return null;
  if (!stripePromiseCache.has(key)) {
    stripePromiseCache.set(key, loadStripe(key));
  }
  return stripePromiseCache.get(key);
}

const GENESIS_STRIPE_APPEARANCE = {
  theme: 'night',
  variables: {
    colorPrimary: '#f59e0b',
    colorBackground: '#0d121d',
    colorText: '#f1f5f9',
    colorTextSecondary: '#94a3b8',
    colorTextPlaceholder: '#64748b',
    colorDanger: '#f87171',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    spacingUnit: '4px',
    borderRadius: '10px'
  },
  rules: {
    '.Input': {
      backgroundColor: '#070b14',
      border: '1px solid #334155',
      color: '#f8fafc',
      boxShadow: 'none'
    },
    '.Input:focus': {
      borderColor: '#f59e0b',
      boxShadow: '0 0 0 1px #f59e0b'
    },
    '.Label': {
      color: '#cbd5e1',
      fontSize: '12px',
      fontWeight: '600'
    },
    '.Tab': {
      backgroundColor: '#070b14',
      border: '1px solid #1e293b',
      color: '#94a3b8'
    },
    '.Tab:hover': {
      borderColor: '#475569',
      color: '#f8fafc'
    },
    '.Tab--selected': {
      backgroundColor: '#111827',
      borderColor: '#f59e0b',
      color: '#fde68a',
      boxShadow: '0 0 0 1px rgba(245, 158, 11, 0.35)'
    },
    '.AccordionItem': {
      backgroundColor: '#0d121d',
      borderColor: '#1e293b'
    }
  }
};

function CustomDarkCheckoutForm({ planLabel, onComplete }) {
  const checkoutState = useCheckoutElements();
  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState('');
  const [showPromo, setShowPromo] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoStatus, setPromoStatus] = useState('');

  if (checkoutState.type === 'loading') {
    return (
      <div
        role="status"
        data-testid="custom-checkout-loading"
        className="py-10 text-center text-xs text-amber-200 flex items-center justify-center gap-2.5"
      >
        <RefreshCw className="w-4 h-4 animate-spin text-amber-400 shrink-0" aria-hidden="true" />
        <span>Initializing encrypted payment terminal...</span>
      </div>
    );
  }

  if (checkoutState.type === 'error') {
    return (
      <div
        role="alert"
        data-testid="custom-checkout-load-error"
        className="rounded-xl border border-red-500/50 bg-red-950/40 p-4 text-xs text-red-200 flex items-start gap-2"
      >
        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{checkoutState.error?.message || 'Unable to load payment form.'}</span>
      </div>
    );
  }

  const { checkout } = checkoutState;
  const totalAmount = checkout.total?.total?.amount || '';
  const subtotalAmount = checkout.total?.subtotal?.amount || '';
  const taxAmount = checkout.total?.taxExclusive?.amount || '';
  const discountAmount = checkout.total?.discount?.amount || '';
  const hasDiscount = Number(checkout.total?.discount?.minorUnitsAmount || 0) > 0;
  const hasTax = Number(checkout.total?.taxExclusive?.minorUnitsAmount || 0) > 0;

  const handleApplyPromo = async (e) => {
    e.preventDefault();
    const trimmed = promoCode.trim();
    if (!trimmed) return;
    setPromoBusy(true);
    setPromoStatus('');
    try {
      const result = await checkout.applyPromotionCode(trimmed);
      if (result.type === 'error') {
        setPromoStatus(result.error?.message || 'Invalid promotion code.');
      } else {
        setPromoStatus('Promo code applied.');
        setPromoCode('');
      }
    } catch (err) {
      setPromoStatus(err?.message || 'Could not apply promo code.');
    } finally {
      setPromoBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setPayError('');
    try {
      const result = await checkout.confirm({ redirect: 'if_required' });
      if (result.type === 'error') {
        setPayError(result.error?.message || 'Payment could not be completed.');
        setSubmitting(false);
        return;
      }
      if (onComplete) onComplete();
    } catch (err) {
      setPayError(err?.message || 'Payment could not be completed.');
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" data-testid="custom-checkout-form">
      {/* Dark Genesis Order Summary */}
      <div className="rounded-xl border border-slate-800 bg-[#070b14] px-3.5 py-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-300 font-semibold truncate">{planLabel || 'Genesis RPG Unlock'}</span>
          <span className="font-bold text-amber-300 shrink-0">{totalAmount || subtotalAmount}</span>
        </div>
        {(hasTax || hasDiscount) && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
            <span>Subtotal {subtotalAmount}</span>
            <div className="flex items-center gap-3">
              {hasDiscount && <span className="text-emerald-300">Discount -{discountAmount}</span>}
              {hasTax && <span>Tax {taxAmount}</span>}
            </div>
          </div>
        )}
        <div className="pt-1">
          {!showPromo ? (
            <button
              type="button"
              onClick={() => setShowPromo(true)}
              className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 underline decoration-dotted cursor-pointer"
            >
              <Tag className="w-3 h-3" aria-hidden="true" />
              <span>Add promo code</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="PROMO CODE"
                aria-label="Promotion code"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-amber-100 text-xs uppercase tracking-wider"
              />
              <button
                type="button"
                disabled={promoBusy || !promoCode.trim()}
                onClick={handleApplyPromo}
                className="px-3 py-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                {promoBusy ? '...' : 'Apply'}
              </button>
            </div>
          )}
          {promoStatus && <p className="text-[11px] text-amber-300 mt-1">{promoStatus}</p>}
        </div>
      </div>

      {/* 100% Dark-Mode Stripe PaymentElement */}
      <div className="rounded-xl border border-slate-800 bg-[#0d121d] p-3 sm:p-4">
        <PaymentElement options={{ layout: 'tabs' }} />
      </div>

      {payError && (
        <div
          role="alert"
          data-testid="custom-checkout-pay-error"
          className="rounded-xl border border-red-500/50 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{payError}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        data-testid="custom-checkout-pay-btn"
        className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
      >
        {submitting ? (
          <>
            <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Authorizing...</span>
          </>
        ) : (
          <>
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>{totalAmount ? `Pay ${totalAmount}` : 'Complete Payment'}</span>
          </>
        )}
      </button>

      <p className="text-[10px] text-center text-slate-500 leading-relaxed">
        Encrypted by Stripe &bull; Instant Side B unlock on <span className="text-slate-400">theEngine</span>.
      </p>
    </form>
  );
}

export default function EmbeddedCheckoutPanel({
  publishableKey,
  clientSecret,
  mode = 'custom',
  planLabel,
  onComplete,
  onChangePlan
}) {
  const stripePromise = useMemo(() => getStripePromise(publishableKey), [publishableKey]);

  const embeddedOptions = useMemo(
    () => ({
      clientSecret,
      onComplete
    }),
    [clientSecret, onComplete]
  );

  const customOptions = useMemo(
    () => ({
      clientSecret,
      elementsOptions: {
        appearance: GENESIS_STRIPE_APPEARANCE
      }
    }),
    [clientSecret]
  );

  if (!stripePromise || !clientSecret) {
    return (
      <div
        role="alert"
        data-testid="embedded-checkout-error"
        className="rounded-xl border border-red-500/50 bg-red-950/40 p-4 text-xs text-red-200 space-y-3"
      >
        <p>Unable to initialize Stripe Checkout. Please choose a plan again.</p>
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

      <div className="p-3 sm:p-5 bg-[#0a0d14]" data-testid="embedded-checkout-frame">
        {mode === 'embedded_page' ? (
          <EmbeddedCheckoutProvider
            key={`${publishableKey}:${clientSecret}`}
            stripe={stripePromise}
            options={embeddedOptions}
          >
            <EmbeddedCheckout className="w-full min-h-[420px]" />
          </EmbeddedCheckoutProvider>
        ) : (
          <CheckoutElementsProvider
            key={`${publishableKey}:${clientSecret}`}
            stripe={stripePromise}
            options={customOptions}
          >
            <CustomDarkCheckoutForm planLabel={planLabel} onComplete={onComplete} />
          </CheckoutElementsProvider>
        )}
      </div>
    </div>
  );
}
