import React, { useState, useEffect, useCallback } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  Disc,
  DollarSign,
  ExternalLink,
  HardDrive,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { db } from '../../firebase';
import { getAdminUsageMetrics } from '../../services/adminService';

const WINDOW_OPTIONS = [
  { id: '24h', label: '24H' },
  { id: '7d', label: '7D' },
  { id: 'mtd', label: 'MTD' }
];

export function formatCompactNumber(value) {
  const n = Number(value) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('en-US');
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024 * 1024) return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GiB`;
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MiB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KiB`;
  return `${n} B`;
}

export function formatUsd(amount) {
  const n = Number(amount) || 0;
  if (n === 0) return '$0.00';
  if (n < 0.01) return '<$0.01';
  return `$${n.toFixed(2)}`;
}

function QuotaBar({ pct }) {
  const clamped = Math.min(100, Math.max(0, Number(pct) || 0));
  const tone =
    clamped >= 85
      ? 'bg-rose-500'
      : clamped >= 50
        ? 'bg-amber-400'
        : 'bg-emerald-400';

  return (
    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1.5">
      <div
        className={`h-full rounded-full transition-all duration-300 ${tone}`}
        style={{ width: `${Math.max(clamped > 0 ? 2 : 0, clamped)}%` }}
      />
    </div>
  );
}

export default function AdminUsageWidget() {
  const [windowKey, setWindowKey] = useState('mtd');
  const [data, setData] = useState(null);
  const [liveTapeAi, setLiveTapeAi] = useState({ today: null, mtd: null, revToday: null, revMtd: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const loadMetrics = useCallback(
    async (targetWindow = windowKey, forceRefresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const result = await getAdminUsageMetrics(targetWindow, { forceRefresh });
        setData(result);
      } catch (err) {
        setError(err?.message || 'Unable to load Firebase usage metrics.');
      } finally {
        setLoading(false);
      }
    },
    [windowKey]
  );

  useEffect(() => {
    loadMetrics(windowKey, false);
  }, [windowKey, loadMetrics]);

  // Near real-time Firestore listener on adminMetrics/tapeUsage_* so AI spend updates live
  useEffect(() => {
    if (!db) return undefined;
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');

    let unsubDay = () => {};
    let unsubMonth = () => {};
    let unsubRevDay = () => {};
    let unsubRevMonth = () => {};
    try {
      unsubDay = onSnapshot(
        doc(db, 'adminMetrics', `tapeUsage_${yyyy}-${mm}-${dd}`),
        (snap) => {
          if (snap.exists()) {
            setLiveTapeAi((prev) => ({ ...prev, today: snap.data() }));
          }
        },
        () => {}
      );
      unsubMonth = onSnapshot(
        doc(db, 'adminMetrics', `tapeUsage_${yyyy}-${mm}`),
        (snap) => {
          if (snap.exists()) {
            setLiveTapeAi((prev) => ({ ...prev, mtd: snap.data() }));
          }
        },
        () => {}
      );
      unsubRevDay = onSnapshot(
        doc(db, 'adminMetrics', `tapeRevenue_${yyyy}-${mm}-${dd}`),
        (snap) => {
          if (snap.exists()) {
            setLiveTapeAi((prev) => ({ ...prev, revToday: snap.data() }));
          }
        },
        () => {}
      );
      unsubRevMonth = onSnapshot(
        doc(db, 'adminMetrics', `tapeRevenue_${yyyy}-${mm}`),
        (snap) => {
          if (snap.exists()) {
            setLiveTapeAi((prev) => ({ ...prev, revMtd: snap.data() }));
          }
        },
        () => {}
      );
    } catch {
      // Ignore in unit tests where db is stubbed
    }
    return () => {
      unsubDay();
      unsubMonth();
      unsubRevDay();
      unsubRevMonth();
    };
  }, []);

  const quotas = data?.cost?.quotas || {};
  const highestFirestorePct = Math.max(
    quotas.firestoreReads?.pct || 0,
    quotas.firestoreWrites?.pct || 0,
    quotas.firestoreDeletes?.pct || 0
  );

  const billingUrl =
    data?.billingConsoleUrl ||
    'https://console.cloud.google.com/billing/linkedaccount?project=genesisrpg-site';

  return (
    <section
      aria-label="Firebase Usage and Agent Cost"
      className="mt-5 bg-[#0e1422] border border-slate-800 rounded-xl p-4"
    >
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center flex-wrap gap-2">
          <div className="flex items-center space-x-2">
            <Activity className="w-4 h-4 text-cyan-400" aria-hidden="true" />
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-200">
              FIREBASE USAGE &amp; AGENT COST
            </h2>
          </div>

          {data && (
            <span
              className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded border ${
                (data.cost?.totalEstimatedUsd || 0) > 0
                  ? 'bg-amber-950/70 text-amber-300 border-amber-500/50'
                  : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
              }`}
            >
              EST. {formatUsd(data.cost?.totalEstimatedUsd)} ({data.window?.toUpperCase()})
            </span>
          )}

          {data?.cached && (
            <span className="text-[10px] font-mono text-slate-500">5m cache</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 24h / 7d / MTD Switcher */}
          <div
            role="group"
            aria-label="Usage time window"
            className="inline-flex bg-[#111726] border border-slate-800 rounded-lg p-0.5"
          >
            {WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWindowKey(opt.id)}
                className={`px-2.5 py-1 text-[10px] font-mono font-bold rounded-md transition cursor-pointer ${
                  windowKey === opt.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-cyan-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => loadMetrics(windowKey, true)}
            disabled={loading}
            title="Refresh live Cloud Monitoring metrics"
            className="px-2.5 py-1.5 bg-[#111726] hover:bg-cyan-950/60 border border-slate-700 text-slate-300 hover:text-cyan-300 rounded-lg text-[10px] font-mono flex items-center space-x-1 transition cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-cyan-400' : ''}`} aria-hidden="true" />
            <span>REFRESH</span>
          </button>

          <a
            href={billingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1.5 bg-[#111726] hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white rounded-lg text-[10px] font-mono flex items-center space-x-1 transition"
          >
            <span>GCP BILLING</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>

          <a
            href="https://docs.google.com/document/d/1M_UY2okjCuSMT-uMkC5ZJfPE9inkM1rLc7YmaA-Ul8A/edit"
            target="_blank"
            rel="noopener noreferrer"
            title="Plain-English Guide to Our Google Analytics — Genesis RPG & theEngine"
            className="px-2.5 py-1.5 bg-[#111726] hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-cyan-300 rounded-lg text-[10px] font-mono flex items-center space-x-1 transition"
          >
            <span>GA4 GUIDE</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="px-2.5 py-1.5 bg-[#111726] hover:bg-slate-800 border border-slate-700 text-cyan-300 rounded-lg text-[10px] font-mono font-bold flex items-center space-x-1 transition cursor-pointer"
          >
            <span>{expanded ? 'HIDE BREAKDOWN' : 'BREAKDOWN'}</span>
            {expanded ? (
              <ChevronUp className="w-3 h-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3 h-3" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="mt-3 px-3 py-2 bg-rose-950/40 border border-rose-500/40 rounded-lg text-xs font-mono text-rose-300 flex items-center space-x-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !data && !error && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="bg-[#111726] border border-slate-800/80 rounded-lg p-3 animate-pulse h-20"
            />
          ))}
        </div>
      )}

      {/* Compact 4-Tile Strip */}
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
          {/* 1. Agent / MCP Usage */}
          <div className="bg-[#111726] border border-slate-800 rounded-lg p-3">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>AGENT / MCP</span>
              <Bot className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            </div>
            <div className="text-lg sm:text-xl font-black font-['Orbitron'] text-white mt-0.5">
              {formatCompactNumber(data.agent?.requests)}
              <span className="text-[10px] font-mono font-normal text-slate-400 ml-1">reqs</span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
              {data.agent?.errorRatePct || 0}% err • {formatCompactNumber(data.agent?.billableSeconds)}s compute
            </div>
            <QuotaBar pct={quotas.agentComputeSec?.pct} />
          </div>

          {/* 2. Cloud Functions */}
          <div className="bg-[#111726] border border-slate-800 rounded-lg p-3">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>CLOUD FUNCTIONS</span>
              <Cpu className="w-3.5 h-3.5 text-purple-400" aria-hidden="true" />
            </div>
            <div className="text-lg sm:text-xl font-black font-['Orbitron'] text-white mt-0.5">
              {formatCompactNumber(data.functions?.totalInvocations)}
              <span className="text-[10px] font-mono font-normal text-slate-400 ml-1">calls</span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
              {data.functions?.errorInvocations || 0} errors • {quotas.invocations?.pct || 0}% free tier
            </div>
            <QuotaBar pct={quotas.invocations?.pct} />
          </div>

          {/* 3. Firestore Ops */}
          <div className="bg-[#111726] border border-slate-800 rounded-lg p-3">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>FIRESTORE OPS</span>
              <Database className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            </div>
            <div className="text-lg sm:text-xl font-black font-['Orbitron'] text-white mt-0.5">
              {formatCompactNumber(data.firestore?.reads)}
              <span className="text-[10px] font-mono font-normal text-slate-400 ml-1">reads</span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
              {formatCompactNumber(data.firestore?.writes)} W • {formatCompactNumber(data.firestore?.deletes)} D
            </div>
            <QuotaBar pct={highestFirestorePct} />
          </div>

          {/* 4. Storage & Est Cost */}
          <div className="bg-[#111726] border border-slate-800 rounded-lg p-3">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>STORAGE &amp; EST. COST</span>
              <DollarSign className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            </div>
            <div className="text-lg sm:text-xl font-black font-['Orbitron'] text-white mt-0.5">
              {formatUsd(data.cost?.totalEstimatedUsd)}
              <span className="text-[10px] font-mono font-normal text-slate-400 ml-1.5">
                {formatBytes(data.storage?.totalBytes)}
              </span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
              {quotas.storageBytes?.pct || 0}% of 5 GiB free tier
            </div>
            <QuotaBar pct={quotas.storageBytes?.pct} />
          </div>
        </div>
      )}

      {/* Near Real-Time Digital Tapes Revenue vs. AI Cost Strip */}
      {data &&
        (() => {
          const todayBucket = liveTapeAi.today || data.digitalTapesAi?.today || {};
          const mtdBucket = liveTapeAi.mtd || data.digitalTapesAi?.mtd || {};
          const revToday = liveTapeAi.revToday || data.digitalTapesAi?.revenueToday || {};
          const revMtd = liveTapeAi.revMtd || data.digitalTapesAi?.revenueMtd || {};
          const activeBucket = windowKey === '24h' ? todayBucket : mtdBucket;
          const activeRev = windowKey === '24h' ? revToday : revMtd;
          const totalTokens =
            (Number(activeBucket.promptTokens) || 0) + (Number(activeBucket.outputTokens) || 0);
          const mtdNetMargin =
            (Number(revMtd.netUsd) || 0) - (Number(mtdBucket.estimatedCostUsd) || 0);
          return (
            <div
              className="mt-3 bg-[#111726] border border-amber-500/30 rounded-lg p-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5"
              data-testid="digital-tapes-ai-cost-strip"
            >
              <div className="flex items-center gap-2.5">
                <Disc className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-[11px] font-mono font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span>Digital Tapes AI (Gemini 3 Flash) &amp; Stripe Revenue</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[9px] border border-emerald-500/30">
                      LIVE
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                    {formatCompactNumber(activeBucket.hostedTurns)} hosted •{' '}
                    {formatCompactNumber(activeBucket.byokTurns)} BYOK turns •{' '}
                    {formatCompactNumber(totalTokens)} tokens •{' '}
                    {formatCompactNumber(activeRev.ordersCount)} paid orders •{' '}
                    {formatCompactNumber(activeBucket.sessionsCreated)} sessions
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 font-mono text-right flex-wrap">
                <div>
                  <div className="text-[9px] text-slate-400 uppercase">AI Spend (Today / MTD)</div>
                  <div className="text-xs font-bold text-amber-300">
                    {formatUsd(todayBucket.estimatedCostUsd)} / {formatUsd(mtdBucket.estimatedCostUsd)}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-400 uppercase">Stripe Gross (MTD)</div>
                  <div className="text-xs font-bold text-cyan-300">
                    {formatUsd(revMtd.grossUsd)}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-400 uppercase">Net Margin (MTD)</div>
                  <div
                    className={`text-sm font-bold ${
                      mtdNetMargin >= 0 ? 'text-emerald-300' : 'text-rose-400'
                    }`}
                  >
                    {mtdNetMargin < 0 ? `-${formatUsd(Math.abs(mtdNetMargin))}` : formatUsd(mtdNetMargin)}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Expandable Breakdown Drawer */}
      {expanded && data && (
        <div className="mt-4 pt-4 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs font-mono">
          {/* Column 1: Free-Tier Quota Breakdown */}
          <div className="bg-[#111726] border border-slate-800 rounded-lg p-3 space-y-2">
            <div className="text-[11px] font-bold text-slate-300 uppercase">
              Blaze Free-Tier Headroom ({data.window?.toUpperCase()})
            </div>
            {[
              {
                label: 'Invocations (MCP + CF)',
                used: formatCompactNumber(quotas.invocations?.used),
                limit: formatCompactNumber(quotas.invocations?.freeTier),
                pct: quotas.invocations?.pct || 0
              },
              {
                label: 'Agent Compute (vCPU-s)',
                used: formatCompactNumber(quotas.agentComputeSec?.used),
                limit: formatCompactNumber(quotas.agentComputeSec?.freeTier),
                pct: quotas.agentComputeSec?.pct || 0
              },
              {
                label: 'Firestore Reads',
                used: formatCompactNumber(quotas.firestoreReads?.used),
                limit: formatCompactNumber(quotas.firestoreReads?.freeTier),
                pct: quotas.firestoreReads?.pct || 0
              },
              {
                label: 'Firestore Writes',
                used: formatCompactNumber(quotas.firestoreWrites?.used),
                limit: formatCompactNumber(quotas.firestoreWrites?.freeTier),
                pct: quotas.firestoreWrites?.pct || 0
              },
              {
                label: 'Storage (All Buckets)',
                used: formatBytes(quotas.storageBytes?.used),
                limit: formatBytes(quotas.storageBytes?.freeTier),
                pct: quotas.storageBytes?.pct || 0
              }
            ].map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">{row.label}</span>
                  <span className="text-slate-200">
                    {row.used} / {row.limit} ({row.pct}%)
                  </span>
                </div>
                <QuotaBar pct={row.pct} />
              </div>
            ))}
          </div>

          {/* Column 2: Top Cloud Functions */}
          <div className="bg-[#111726] border border-slate-800 rounded-lg p-3">
            <div className="text-[11px] font-bold text-slate-300 uppercase mb-2">
              Function &amp; Agent Activity
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              <div className="flex items-center justify-between text-[11px] py-1 border-b border-slate-800/70">
                <span className="text-cyan-300 truncate pr-2">genesismcpdemo (MCP)</span>
                <span className="text-slate-200 shrink-0">
                  {formatCompactNumber(data.agent?.requests)} reqs
                  {(data.agent?.clientErrors || 0) + (data.agent?.serverErrors || 0) > 0 && (
                    <span className="text-amber-400 ml-1">
                      ({(data.agent?.clientErrors || 0) + (data.agent?.serverErrors || 0)} err)
                    </span>
                  )}
                </span>
              </div>
              {(data.functions?.byFunction || []).length === 0 ? (
                <div className="text-[11px] text-slate-500 py-1">No v1 function executions in window.</div>
              ) : (
                data.functions.byFunction.slice(0, 8).map((fn) => (
                  <div
                    key={fn.name}
                    className="flex items-center justify-between text-[11px] py-1 border-b border-slate-800/50 last:border-0"
                  >
                    <span className="text-slate-300 truncate pr-2">{fn.name}</span>
                    <span className="text-slate-200 shrink-0">
                      {formatCompactNumber(fn.invocations)}
                      {fn.errors > 0 && (
                        <span className="text-rose-400 ml-1">({fn.errors} err)</span>
                      )}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Column 3: GCS Buckets & Cost Breakdown */}
          <div className="bg-[#111726] border border-slate-800 rounded-lg p-3 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center space-x-1.5 text-[11px] font-bold text-slate-300 uppercase mb-2">
                <HardDrive className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                <span>GCS Buckets</span>
              </div>
              <div className="space-y-1.5">
                {(data.storage?.buckets || []).length === 0 ? (
                  <div className="text-[11px] text-slate-500">No bucket telemetry available.</div>
                ) : (
                  data.storage.buckets.map((b) => (
                    <div key={b.name} className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 truncate pr-2" title={b.name}>
                        {b.name}
                      </span>
                      <span className="text-slate-200 shrink-0">{formatBytes(b.bytes)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800/80 space-y-1 text-[11px]">
              <div className="flex justify-between text-slate-400">
                <span>Est. Agent &amp; Functions</span>
                <span className="text-slate-200">{formatUsd(data.cost?.breakdown?.agentAndFunctionsUsd)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Est. Firestore</span>
                <span className="text-slate-200">{formatUsd(data.cost?.breakdown?.firestoreUsd)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Est. Cloud Storage</span>
                <span className="text-slate-200">{formatUsd(data.cost?.breakdown?.storageUsd)}</span>
              </div>
              <p className="text-[10px] text-slate-500 pt-1 leading-relaxed">
                Estimated from Cloud Monitoring usage vs. Blaze free tier. Check GCP Billing for exact invoiced spend.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
