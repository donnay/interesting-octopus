import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Disc, Play, Users, ArrowLeft, Sparkles, ShieldCheck } from 'lucide-react';
import DigitalTapeConsole from './DigitalTapeConsole';
import { useAuth } from '../../context/AuthContext';

export default function TapeShelfView({ onOpenAuth, onOpenGeminiKey }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [joinCode, setJoinCode] = useState('');
  const [joinWarning, setJoinWarning] = useState('');
  const [customTapes, setCustomTapes] = useState([]);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const headers = {};
        if (user && typeof user.getIdToken === 'function') {
          const tok = await user.getIdToken().catch(() => '');
          if (tok) headers.Authorization = `Bearer ${tok}`;
        }
        const res = await fetch('/api/tape/catalog', { headers });
        if (!res.ok) return;
        const json = await res.json();
        if (active && Array.isArray(json?.tapes)) {
          setCustomTapes(json.tapes.filter((t) => !t.isOfficialBuiltIn));
        }
      } catch {
        // Ignore offline/local dev fetch errors
      }
    };
    loadCatalog();
    return () => {
      active = false;
    };
  }, [user]);

  // If someone landed on /tapes?join=ICRS directly, boot straight into the console
  const directJoin = (searchParams.get('join') || '').trim().toUpperCase();
  if (directJoin.length === 4) {
    return (
      <DigitalTapeConsole
        onOpenAuth={onOpenAuth}
        onOpenGeminiKey={onOpenGeminiKey}
      />
    );
  }

  const handleJoinChange = (raw) => {
    const trimmed = String(raw || '').trim();
    if (/^https?:\/\//i.test(trimmed) || /[/.:?]/.test(trimmed)) {
      setJoinWarning('URLs are not accepted — type only the 4-letter ship code (e.g. ICRS).');
      return;
    }
    setJoinWarning('');
    setJoinCode(trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4));
  };

  const handleBoardShip = (e) => {
    e.preventDefault();
    if (joinCode.length === 4) {
      navigate(`/tapes/tape-01?join=${joinCode}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-amber-100 font-mono flex flex-col overflow-x-hidden">
      {/* Top Bar */}
      <header className="border-b border-amber-500/30 bg-slate-950/95 px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <a
            href="/regulum/adventures/"
            className="shrink-0 inline-flex items-center gap-1 text-[11px] sm:text-xs px-2 sm:px-2.5 py-1 rounded border border-slate-700 text-slate-400 hover:text-amber-200 hover:border-amber-500/40 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            ADVENTURES
          </a>
          <div className="flex items-center gap-1.5 sm:gap-2 text-amber-300 font-bold text-xs sm:text-sm tracking-wider min-w-0">
            <Disc className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="sm:hidden truncate">DIGITAL TAPE DECK</span>
            <span className="hidden sm:inline truncate">POLY SOLAR FOUNDATION // DIGITAL TAPE DECK</span>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-auto">
          <button
            type="button"
            onClick={() => navigate('/tapes/plans?source=shelf_header')}
            data-testid="shelf-view-plans-link"
            className="text-[11px] font-bold text-amber-300 hover:text-amber-200 underline decoration-dotted cursor-pointer whitespace-nowrap"
          >
            View Plans
          </button>
          <a
            href="/machina/"
            className="text-[11px] text-cyan-400 hover:text-cyan-300 underline decoration-dotted whitespace-nowrap"
          >
            <span className="sm:hidden">theEngine &rarr;</span>
            <span className="hidden sm:inline">Full theEngine Suite &rarr;</span>
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 sm:py-12 space-y-8">
        {/* Hero */}
        <section className="text-center space-y-3 max-w-2xl mx-auto">
          <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/40 bg-cyan-950/40 text-cyan-300 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider sm:tracking-widest max-w-full">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Zero-Fudge 1:100sd &amp; 1:10sd by <span className="normal-case">theEngine</span> • Est. Calgary 1988</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-amber-200">
            1988 Hard Sci-Fi Survival Tapes
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Play all 3 Acts of <strong>Tape 01</strong> completely free with no login — solo with{' '}
            <strong>aiPC</strong> crew or drop in with up to 3 friends via a 4-letter ship code — narrated by{' '}
            <strong>MOTHER</strong> and resolved with zero-fudge 1988 Genesis percentile math.
          </p>
        </section>

        {/* Drop-In Co-op Join Strip */}
        <section className="rounded-xl border border-cyan-500/30 bg-slate-950/90 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Users className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                Joining a Friend&apos;s Ship? (Drop-In Co-op)
              </div>
              <p className="text-[11px] text-slate-400">
                Type the 4-letter ship code from your host&apos;s screen (e.g. ICRS). Do not paste a URL.
              </p>
              {joinWarning && <p className="text-[10px] text-amber-400 mt-1">{joinWarning}</p>}
            </div>
          </div>
          <form onSubmit={handleBoardShip} className="flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => handleJoinChange(e.target.value)}
              placeholder="CODE"
              aria-label="4-letter Co-op ship code"
              className="w-28 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-amber-200 text-xs uppercase tracking-widest text-center"
            />
            <button
              type="submit"
              disabled={joinCode.length !== 4}
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs uppercase cursor-pointer disabled:opacity-40"
            >
              BOARD SHIP
            </button>
          </form>
        </section>

        {/* Cassette Shelf Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* TAPE 01 — LIVE */}
          <article className="rounded-2xl border-2 border-amber-500/70 bg-slate-950 overflow-hidden shadow-2xl flex flex-col">
            <div className="relative h-44 bg-slate-900 overflow-hidden border-b border-amber-500/30">
              <img
                src="/images/tapes/tape-01-act1-bridge-sos.webp"
                alt="Bridge of Eclipse-class cruiser E.S. Icarus overlooking the wrecked L.C.M.S. Condor"
                className="w-full h-full object-cover opacity-90"
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-black text-[10px] uppercase tracking-wider">
                PLAY FULL TAPE FREE • NO LOGIN
              </div>
              <div className="absolute bottom-3 left-3 right-3 bg-slate-950/85 backdrop-blur px-3 py-1.5 rounded border border-amber-500/40">
                <div className="text-[10px] text-cyan-300 font-bold">ARCHIVE TAPE 01 // 3 ACTS • 20–45 MIN</div>
                <div className="text-base font-black text-amber-200">DEAD SIGNAL AT SEDNA</div>
              </div>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                <p>
                  Four light-weeks past Beta Aquila, your cruiser <em>E.S. Icarus</em> answers a Flash Override
                  for two missing ships. Board the dark derelict <em>E.S. Racine</em>, survive Aracnian pirate
                  scavengers in zero-G, and attempt the canonical 1988 Wreckage Meteor Gambit.
                </p>
                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                    Krane • Eebek • Fenbin • Human
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300">
                    1–4 Players (1 Host Unlocks Co-op)
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => navigate('/tapes/tape-01')}
                  data-testid="shelf-play-tape01-btn"
                  className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-widest inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  INSERT TAPE 01 — PLAY FREE
                </button>
                <div className="text-[10px] text-center text-slate-400">
                  All 3 Acts free — continue to Tape 02 ($5.99 • $1.50/player Co-op) or Poly Solar Uplink ($11.99/mo • $99/yr){' '}
                  <button
                    type="button"
                    onClick={() => navigate('/tapes/plans?source=shelf_card')}
                    className="text-amber-300 hover:text-amber-200 underline decoration-dotted cursor-pointer"
                  >
                    View Plans
                  </button>
                </div>
              </div>
            </div>
          </article>

          {/* TAPE 02 — LIVE (ACT I FREE • SIDE B PAYWALL) */}
          <article className="rounded-2xl border-2 border-cyan-500/70 bg-slate-950 overflow-hidden shadow-2xl flex flex-col">
            <div className="relative h-44 bg-slate-900 overflow-hidden border-b border-cyan-500/30">
              <img
                src="/images/tapes/tape-02-act1-promenade-gala.webp"
                alt="Deck A promenade aboard luxury liner M.V. Golden Borealis above a violet ringed gas giant"
                className="w-full h-full object-cover opacity-90"
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-black text-[10px] uppercase tracking-wider">
                PLAY ACT I FREE • NO LOGIN
              </div>
              <div className="absolute bottom-3 left-3 right-3 bg-slate-950/85 backdrop-blur px-3 py-1.5 rounded border border-cyan-500/40">
                <div className="text-[10px] text-cyan-300 font-bold">ARCHIVE TAPE 02 // 3 ACTS • 20–45 MIN</div>
                <div className="text-base font-black text-amber-200">THE ANDROMEDIAN ROSE</div>
              </div>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                <p>
                  An orbital luxury liner heist &amp; bio-spore containment thriller. Four new 1988 alien
                  specialists—Xeno-Botanist, Trade Broker, Deep-Suit Rigger, and Faborian Bodyguard—race
                  to swap a carnivorous alien bloom before quarantine seals the deck.
                </p>
                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                    Fenbin • Low Kaa • Vjesperé • Faborian
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300">
                    1–4 Players (1 Host Unlocks Co-op)
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => navigate('/tapes/tape-02')}
                  data-testid="shelf-play-tape02-btn"
                  className="w-full py-3 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase tracking-widest inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  INSERT TAPE 02 — PLAY ACT I FREE
                </button>
                <div className="text-[10px] text-center text-slate-400">
                  Act I Free • Side B: $5.99 ($1.50/player for 4 friends) or Uplink Pass ($11.99/mo • $99/yr){' '}
                  <button
                    type="button"
                    onClick={() => navigate('/tapes/plans?source=shelf_card')}
                    className="text-amber-300 hover:text-amber-200 underline decoration-dotted cursor-pointer"
                  >
                    View Plans
                  </button>
                </div>
                <div className="text-[10px] text-center text-slate-500">
                  Prefer physical paper zines?{' '}
                  <a
                    href="/regulum/adventures/zines/the-andromedian-rose/"
                    className="text-cyan-400 hover:underline"
                  >
                    Download Zine 02 (4-Page PDF) &rarr;
                  </a>
                </div>
              </div>
            </div>
          </article>

          {/* DYNAMIC CUSTOM / COMMUNITY TAPES FROM FIRESTORE */}
          {customTapes.map((tape) => (
            <article
              key={tape.slug}
              className="rounded-2xl border border-cyan-500/50 bg-slate-950 overflow-hidden shadow-xl flex flex-col"
            >
              <div className="relative h-44 bg-slate-900 overflow-hidden border-b border-cyan-500/30">
                <img
                  src={tape.image || '/images/ESIcarus.webp'}
                  alt={tape.title}
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-cyan-500 text-slate-950 font-black text-[10px] uppercase tracking-wider">
                  CUSTOM TAPE • BYOK OR UPLINK
                </div>
                {tape.visibility && tape.visibility !== 'published' && (
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-rose-950/90 border border-rose-500/60 text-rose-200 font-bold text-[10px] uppercase">
                    {tape.visibility}
                  </div>
                )}
                <div className="absolute bottom-3 left-3 right-3 bg-slate-950/85 backdrop-blur px-3 py-1.5 rounded border border-cyan-500/40">
                  <div className="text-[10px] text-cyan-300 font-bold">
                    {tape.code || 'CUSTOM TAPE'} // {tape.maxOxygenTicks || 24} O₂ TICKS
                  </div>
                  <div className="text-base font-black text-amber-200">{tape.title}</div>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <p className="text-xs text-slate-300 leading-relaxed line-clamp-4">{tape.summary}</p>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/tapes/${tape.slug}`)}
                    className="w-full py-3 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase tracking-widest inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    INSERT {tape.code || 'TAPE'} — LAUNCH CONSOLE
                  </button>
                  <div className="text-[10px] text-center text-slate-400">
                    Play free with your own BYOK Gemini key or an active Poly Solar Uplink Pass
                  </div>
                </div>
              </div>
            </article>
          ))}
        </section>

        {/* Subtle Uplink Pass Multi-Tape Callout */}
        <section
          data-testid="shelf-uplink-callout"
          className="rounded-xl border border-amber-500/35 bg-amber-950/15 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-2.5 text-xs">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div>
              <span className="font-bold text-amber-200">Poly Solar Uplink Pass:</span>{' '}
              <span className="text-slate-300">
                Tape 01 is free in full. Uplink unlocks <strong>Tape 02 &amp; every upcoming drop</strong> — 1 host unlocks Co-op for 3 friends ($11.99/mo or $99/yr).
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/tapes/plans?source=shelf_card')}
            data-testid="shelf-uplink-callout-btn"
            className="px-3.5 py-2 rounded-lg border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-bold text-[11px] uppercase tracking-wider shrink-0 cursor-pointer"
          >
            Compare Plans &rarr;
          </button>
        </section>
      </main>
    </div>
  );
}
