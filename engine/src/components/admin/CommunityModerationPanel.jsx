import React, { useState, useEffect, useCallback } from 'react';
import { collection, getDocs, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, RotateCcw, RefreshCw, ExternalLink } from 'lucide-react';
import { db } from '../../firebase';

export default function CommunityModerationPanel() {
  const [records, setRecords] = useState([]);
  const [filter, setFilter] = useState('pending_review');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [notesById, setNotesById] = useState({});
  const [statusMsg, setStatusMsg] = useState('');

  const loadRecords = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'community_adventures'));
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.updatedAtClient || '').localeCompare(String(a.updatedAtClient || '')));
      setRecords(list);
    } catch (err) {
      setStatusMsg(`Unable to load community submissions: ${err?.message || err}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleDecision = async (rec, nextVisibility) => {
    if (!db || !rec?.id) return;
    setBusyId(rec.id);
    setStatusMsg('');
    const reviewNote = String(notesById[rec.id] || '').trim().slice(0, 1000) || null;
    try {
      const updateFields = {
        visibility: nextVisibility,
        reviewNote,
        updatedAt: serverTimestamp()
      };
      // Avoid storing ownerEmail on publicly readable published records (PII hygiene)
      if (nextVisibility === 'published') {
        updateFields.ownerEmail = null;
      }
      await setDoc(doc(db, 'community_adventures', rec.id), updateFields, { merge: true });

      if (rec.format === 'digital_tape' && rec.tapeSlug) {
        const tapeUpdate = {
          visibility: nextVisibility,
          reviewNote,
          updatedAt: serverTimestamp()
        };
        if (nextVisibility === 'published') tapeUpdate.ownerEmail = null;
        await setDoc(doc(db, 'tapes_catalog', rec.tapeSlug), tapeUpdate, { merge: true });
      }
      setStatusMsg(
        nextVisibility === 'published'
          ? `Approved "${rec.title}" — now live on the Community Shelf.`
          : `Returned "${rec.title}" to private for author revisions.`
      );
      await loadRecords();
    } catch (err) {
      setStatusMsg(`Moderation action failed: ${err?.message || err}`);
    } finally {
      setBusyId('');
    }
  };

  const pendingCount = records.filter((r) => r.visibility === 'pending_review').length;
  const visible = records.filter((r) => filter === 'all' || r.visibility === filter);

  return (
    <div className="bg-[#0b0f19] border border-slate-800 rounded-xl p-4 space-y-4" data-testid="community-moderation-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'pending_review', label: `Pending Review (${pendingCount})` },
            { id: 'published', label: `Published (${records.filter((r) => r.visibility === 'published').length})` },
            { id: 'private', label: `Private / Returned (${records.filter((r) => r.visibility === 'private').length})` },
            { id: 'all', label: `All (${records.length})` }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer ${
                filter === tab.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#111726] text-slate-300 border border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={loadRecords}
          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 text-xs font-mono inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-cyan-500/40 bg-cyan-950/30 px-3 py-2 text-xs text-cyan-200">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <div className="text-xs font-mono text-slate-400 py-6">Loading community submissions...</div>
      ) : visible.length === 0 ? (
        <div className="text-xs font-mono text-slate-500 py-6 text-center">
          No community adventures in this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl border border-slate-800 bg-[#111726] p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono uppercase text-cyan-400">
                    {rec.format || 'standard'} • Author: {rec.ownerName || rec.ownerEmail || rec.ownerUid}
                  </div>
                  <div className="text-sm font-bold text-amber-200">{rec.title || rec.id}</div>
                  {rec.summary && <p className="text-xs text-slate-400 mt-0.5">{rec.summary}</p>}
                </div>
                {rec.format === 'digital_tape' && rec.tapeSlug && (
                  <a
                    href={`/tapes/${rec.tapeSlug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-300 hover:underline"
                  >
                    Playtest <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  placeholder="Optional reviewer note for GM..."
                  value={notesById[rec.id] ?? rec.reviewNote ?? ''}
                  onChange={(e) => setNotesById((prev) => ({ ...prev, [rec.id]: e.target.value }))}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
                />
                <div className="flex items-center gap-2">
                  {rec.visibility !== 'published' && (
                    <button
                      type="button"
                      disabled={busyId === rec.id}
                      onClick={() => handleDecision(rec, 'published')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold font-mono cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Approve
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === rec.id}
                    onClick={() => handleDecision(rec, 'private')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold font-mono cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Request Changes
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
