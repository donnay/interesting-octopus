import React, { useEffect, useRef, useState } from 'react';
import { Download, Share2, Copy, Check, X, RotateCcw, ArrowRight } from 'lucide-react';
import { trackEvent } from '../../utils/analytics';

function drawDotMatrixObituary(canvas, session) {
  if (!canvas || !session) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 960;
  const H = 640;
  canvas.width = W;
  canvas.height = H;

  // 1988 green-bar tractor-feed paper background
  ctx.fillStyle = '#f4f6ee';
  ctx.fillRect(0, 0, W, H);
  for (let y = 32; y < H; y += 44) {
    ctx.fillStyle = '#e5eedf';
    ctx.fillRect(46, y, W - 92, 22);
  }

  // Tractor-feed sprocket holes on left & right margins
  ctx.fillStyle = '#cbd5c0';
  for (let y = 24; y < H; y += 32) {
    ctx.beginPath();
    ctx.arc(22, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W - 22, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Border frame
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 28, W - 104, H - 56);

  // Header
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('++ POLY SOLAR FOUNDATION // 1988 DOT-MATRIX MISSION LOG ++', 74, 68);

  const outcomeTitle =
    session.status === 'VICTORY'
      ? 'OUTCOME: MISSION COMPLETE — HOSTAGES RESCUED'
      : session.status === 'SURVIVED'
        ? 'OUTCOME: BLACK BOX DELIVERED — DELTA-WARP ESCAPE'
        : session.status === 'LOST'
          ? 'OUTCOME: SIGNAL LOST — CREW OBITUARY'
          : `OUTCOME: ACT ${session.currentAct} FIELD REPORT`;

  ctx.fillStyle = session.status === 'LOST' ? '#b91c1c' : '#0f766e';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(outcomeTitle, 74, 108);

  ctx.fillStyle = '#334155';
  ctx.font = '16px monospace';
  ctx.fillText(
    `TAPE 01: DEAD SIGNAL AT SEDNA   |   SHIP CODE: ${session.shipJoinCode || 'ICRS'}   |   TURNS: ${session.turnNumber || 0}   |   O₂: ${session.oxygenRemaining || 0}/${session.maxOxygenTicks || 24}`,
    74,
    140
  );

  ctx.strokeStyle = '#475569';
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(74, 160);
  ctx.lineTo(W - 74, 160);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crew Roster & 6-Zone Trauma Status
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('CREW MANIFEST & 1:10sd LIMB TELEMETRY:', 74, 192);

  const slots = ['krane', 'eebek', 'fenbin', 'human'];
  slots.forEach((slotId, idx) => {
    const member = session.crew?.[slotId];
    if (!member) return;
    const y = 232 + idx * 62;
    const injuries = Object.entries(member.limbs || {})
      .filter(([, st]) => st !== 'OK')
      .map(([z, st]) => `${z.toUpperCase()}:${st}`)
      .join(', ');
    const statusStr = member.isDown ? 'DOWN / KIA' : injuries || 'ALL SEGMENTS NOMINAL';

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`${member.callsign} (${member.species}) — ${member.role}`, 74, y);

    ctx.fillStyle = member.isDown ? '#b91c1c' : injuries ? '#b45309' : '#047857';
    ctx.font = '15px monospace';
    ctx.fillText(`   STATUS: ${statusStr.slice(0, 66)}`, 74, y + 22);
  });

  // Footer
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(74, 510);
  ctx.lineTo(W - 74, 510);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('CAN YOU SURVIVE 1988 HARD SCI-FI? PLAY FREE AT GENESISRPG.COM/TAPES', 74, 548);

  ctx.fillStyle = '#475569';
  ctx.font = '14px monospace';
  ctx.fillText('ZERO-FUDGE 1:100sd & 1:10sd BY theEngine // EST. CALGARY 1988', 74, 578);
}

export default function DotMatrixObituaryModal({ open, session, onClose, inline = false, zineMode = false }) {
  const canvasRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState('');

  useEffect(() => {
    if (open && session && canvasRef.current) {
      drawDotMatrixObituary(canvasRef.current, session);
    }
  }, [open, session]);

  if (!open || !session) return null;

  const shareUrl = `https://genesisrpg.com/share/tape/${encodeURIComponent(session.sessionId)}`;
  const outcomeWord =
    session.status === 'VICTORY'
      ? 'RESCUED THE HOSTAGES'
      : session.status === 'SURVIVED'
        ? 'ESCAPED WITH THE BLACK BOX'
        : session.status === 'LOST'
          ? 'LOST THE CREW'
          : `REACHED ACT ${session.currentAct}`;

  const shareText = `Ship ${session.shipJoinCode} ${outcomeWord} on Tape 01: Dead Signal at Sedna (${session.turnNumber} turns, O₂ ${session.oxygenRemaining}/${session.maxOxygenTicks}) in 1988 hard sci-fi Genesis RPG! Play free solo or Co-op:`;

  const trackObituaryShare = (channel) => {
    trackEvent('tape_obituary_share', {
      engine_module: 'tapes',
      tape_id: session.tapeId || 'tape_01_sedna',
      channel,
      outcome: session.status || 'ACTIVE'
    });
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `genesis-tape01-${session.shipJoinCode || 'log'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    trackObituaryShare('download_png');
  };

  const handleNativeShare = async () => {
    setShareNote('');
    const canvas = canvasRef.current;
    try {
      if (navigator?.share && canvas) {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        const file = blob ? new File([blob], `genesis-tape01-${session.shipJoinCode}.png`, { type: 'image/png' }) : null;
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'Genesis RPG — Tape 01 Mission Log',
            text: shareText,
            url: shareUrl,
            files: [file]
          });
          setShareNote('Shared PNG + link!');
          trackObituaryShare('native_share_png');
          return;
        }
        await navigator.share({
          title: 'Genesis RPG — Tape 01 Mission Log',
          text: shareText,
          url: shareUrl
        });
        setShareNote('Shared!');
        trackObituaryShare('native_share_link');
        return;
      }
      await handleCopyLink();
    } catch {
      // User cancelled share sheet
    }
  };

  const handleCopyLink = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        setCopied(true);
        setShareNote('Copied share post + OG card link!');
        trackObituaryShare('copy_link');
        setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      // Ignore clipboard errors
    }
  };

  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
  const bskyUrl = `https://bsky.app/intent/compose?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;
  const redditUrl = `https://www.reddit.com/submit?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(`My 1988 Genesis RPG Tape 01 Run: Ship ${session.shipJoinCode} ${outcomeWord}`)}`;

  const content = (
    <div
      className={
        inline
          ? `w-full rounded-xl border overflow-hidden flex flex-col font-mono ${
              zineMode
                ? 'bg-stone-100 border-stone-400 text-stone-900'
                : 'bg-slate-950 border-amber-500/40 text-amber-100'
            }`
          : 'w-full max-w-3xl rounded-2xl border border-amber-500/40 bg-slate-950 text-amber-100 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col'
      }
      data-testid={inline ? 'obituary-inline-view' : undefined}
    >
      <div
        className={`px-4 sm:px-5 py-3 border-b flex items-center justify-between ${
          inline && zineMode
            ? 'bg-stone-200 border-stone-400'
            : 'bg-slate-900 border-slate-800'
        }`}
      >
        <h2
          id="obituary-modal-title"
          className={`text-xs font-bold uppercase tracking-widest ${
            inline && zineMode ? 'text-stone-900' : 'text-amber-300'
          }`}
        >
          1988 Dot-Matrix Crew Obituary &amp; Social Share Card
        </h2>
        {!inline && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close obituary modal"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={`p-4 space-y-4 ${inline ? '' : 'overflow-y-auto'}`}>
        <div className="rounded-xl overflow-hidden border border-slate-700 bg-stone-100">
          <canvas ref={canvasRef} className="w-full h-auto block" data-testid="obituary-canvas" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download PNG
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            Share PNG / Link
          </button>

          <a
            href={xUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackObituaryShare('x')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-bold"
          >
            Post to X
          </a>

          <a
            href={bskyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackObituaryShare('bluesky')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-sky-500/40 bg-sky-950/40 hover:bg-sky-900/50 text-sky-300 text-xs font-bold"
          >
            Bluesky
          </a>

          <a
            href={redditUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackObituaryShare('reddit')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-orange-500/40 bg-orange-950/40 hover:bg-orange-900/50 text-orange-300 text-xs font-bold"
          >
            Reddit
          </a>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Card Link'}
          </button>
        </div>

        {shareNote && <p className="text-[11px] text-emerald-400">{shareNote}</p>}
        <p className={`text-[10px] ${inline && zineMode ? 'text-stone-600' : 'text-slate-400'}`}>
          Share URL includes an auto-generated 1200×630 OpenGraph preview card for X, Bluesky, Reddit, and Discord:{' '}
          <span className={inline && zineMode ? 'text-cyan-700 break-all' : 'text-cyan-400 break-all'}>{shareUrl}</span>
        </p>

        {/* Post-Game Retention & Funnel Loop */}
        <div
          className={`pt-3 border-t flex flex-wrap items-center justify-between gap-2.5 ${
            inline && zineMode ? 'border-stone-300' : 'border-slate-800'
          }`}
        >
          <a
            href="/tapes/tape-01"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-bold"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Replay Tape 01 (Try Another Act III Ending)
          </a>
          <a
            href="/machina/generator"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-500/40 bg-cyan-950/40 hover:bg-cyan-900/50 text-cyan-300 text-xs font-bold"
          >
            Roll a Full 1988 Genesis Operative
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );

  if (inline) return content;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-mono"
      role="dialog"
      aria-modal="true"
      aria-labelledby="obituary-modal-title"
      data-testid="obituary-modal"
    >
      {content}
    </div>
  );
}
