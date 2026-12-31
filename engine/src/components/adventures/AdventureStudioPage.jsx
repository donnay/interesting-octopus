import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import {
  Sparkles,
  Plus,
  Trash2,
  Edit3,
  Send,
  Play,
  GitPullRequest,
  ArrowLeft,
  Lock,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Disc,
  BookOpen,
  FileText
} from 'lucide-react';
import { db, functions } from '../../firebase';
import { useAuth, isRegisteredUser } from '../../context/AuthContext';
import AdminAdventureEditor from '../admin/AdminAdventureEditor';
import {
  buildBlankStandardAdventure,
  buildBlankMiniZineAdventure,
  buildStarterDigitalTape,
  slugifyAdventureId,
  validateAdventureRecord
} from '../../data/adventureSchema';

const INPUT_CLS =
  'w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-cyan-400';
const LABEL_CLS = 'block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1';

const VISIBILITY_BADGE = {
  draft: 'bg-slate-800 text-slate-300 border-slate-600',
  private: 'bg-indigo-950/70 text-indigo-200 border-indigo-500/40',
  pending_review: 'bg-amber-950/70 text-amber-200 border-amber-500/50',
  published: 'bg-emerald-950/70 text-emerald-200 border-emerald-500/50'
};

export default function AdventureStudioPage({ onOpenAuth }) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const isRegistered = isRegisteredUser(user);

  const [myRecords, setMyRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [isCreate, setIsCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mrBusy, setMrBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [lastMrResult, setLastMrResult] = useState(null);

  const loadMyAdventures = useCallback(async () => {
    if (!user?.uid || !isRegistered || !db) {
      setMyRecords([]);
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      const q = query(collection(db, 'community_adventures'), where('ownerUid', '==', user.uid));
      const snap = await getDocs(q);
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.updatedAtClient || '').localeCompare(String(a.updatedAtClient || '')));
      setMyRecords(list);
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to load your studio adventures.');
    } finally {
      setLoading(false);
    }
  }, [user?.uid, isRegistered]);

  useEffect(() => {
    loadMyAdventures();
  }, [loadMyAdventures]);

  const validation = useMemo(
    () => (editingRecord ? validateAdventureRecord(editingRecord) : { valid: false, errors: [] }),
    [editingRecord]
  );

  const handleStartNew = (format) => {
    setErrorMessage('');
    setStatusMessage('');
    setLastMrResult(null);
    let starter;
    if (format === 'digital_tape') {
      starter = buildStarterDigitalTape(user, { cloneTape01: false });
    } else if (format === 'mini_zine') {
      starter = buildBlankMiniZineAdventure(user);
    } else {
      starter = buildBlankStandardAdventure(user);
    }
    const baseSlug = slugifyAdventureId(`${starter.id || 'gm-adventure'}-${Date.now().toString(36).slice(-4)}`);
    setEditingRecord({
      ...starter,
      id: baseSlug,
      tapeSlug: format === 'digital_tape' ? baseSlug : starter.tapeSlug || '',
      visibility: 'private',
      isCanon: false,
      ownerUid: user.uid,
      ownerEmail: user.email || null,
      ownerName: user.displayName || (user.email ? user.email.split('@')[0] : 'GM')
    });
    setIsCreate(true);
  };

  const handleSave = async (overrideVisibility = null) => {
    if (!editingRecord || !user?.uid || !isRegistered) return;
    const nextVisibility = overrideVisibility || editingRecord.visibility || 'private';
    if (!['draft', 'private', 'pending_review'].includes(nextVisibility)) {
      setErrorMessage('Only Foundation Staff can publish directly. Use "Submit for Community Shelf" for review.');
      return;
    }
    if (nextVisibility === 'pending_review' && !validation.valid) {
      setErrorMessage('Fix all schema validation errors before submitting for the Community Shelf.');
      return;
    }

    setSaving(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const slug = slugifyAdventureId(editingRecord.tapeSlug || editingRecord.id || editingRecord.title);
      const recordId = editingRecord.id ? slugifyAdventureId(editingRecord.id) : slug;
      const nowIso = new Date().toISOString();
      const ownerName = user.displayName || (user.email ? user.email.split('@')[0] : 'GM');

      const docPayload = {
        ...editingRecord,
        id: recordId,
        tapeSlug: editingRecord.format === 'digital_tape' ? slug : editingRecord.tapeSlug || '',
        visibility: nextVisibility,
        isCanon: false,
        ownerUid: user.uid,
        ownerEmail: user.email || null,
        ownerName,
        updatedAtClient: nowIso,
        updatedAt: serverTimestamp()
      };
      if (isCreate) {
        docPayload.createdAt = serverTimestamp();
      }
      // Never send reviewNote from non-staff create/update
      delete docPayload.reviewNote;

      await setDoc(doc(db, 'community_adventures', recordId), docPayload, { merge: true });

      // Sync Digital Tape cartridges to tapes_catalog so GM can immediately playtest at /tapes/<slug>
      if (editingRecord.format === 'digital_tape' && editingRecord.tapeCartridge) {
        const tapeDoc = {
          title: docPayload.title,
          subtitle: docPayload.subtitle || '',
          summary: docPayload.summary || '',
          image: docPayload.image || '/images/ESIcarus.webp',
          tapeSlug: slug,
          visibility: nextVisibility,
          isCanon: false,
          ownerUid: user.uid,
          ownerEmail: user.email || null,
          ownerName,
          tapeCartridge: {
            ...editingRecord.tapeCartridge,
            tapeId: editingRecord.tapeCartridge.tapeId || slug.replace(/-/g, '_'),
            slug
          },
          updatedAt: serverTimestamp()
        };
        await setDoc(doc(db, 'tapes_catalog', slug), tapeDoc, { merge: true });
      }

      setEditingRecord({ ...docPayload });
      setIsCreate(false);
      setStatusMessage(
        nextVisibility === 'pending_review'
          ? 'Submitted to Foundation Staff for Community Shelf review!'
          : 'Saved to your GM Studio.'
      );
      await loadMyAdventures();
    } catch (err) {
      setErrorMessage(err?.message || 'Failed to save adventure.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    if (!rec?.id || !user?.uid) return;
    if (rec.visibility === 'published') {
      setErrorMessage('Published Community Shelf adventures can only be archived by Foundation Staff.');
      return;
    }
    if (!window.confirm(`Delete "${rec.title}" from your Studio? This cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, 'community_adventures', rec.id));
      if (rec.format === 'digital_tape' && rec.tapeSlug) {
        await deleteDoc(doc(db, 'tapes_catalog', rec.tapeSlug)).catch(() => {});
      }
      if (editingRecord?.id === rec.id) setEditingRecord(null);
      await loadMyAdventures();
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to delete adventure.');
    }
  };

  const handleSubmitGitLabMr = async () => {
    if (!editingRecord || !validation.valid || mrBusy) return;
    setMrBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    setLastMrResult(null);
    try {
      const callable = httpsCallable(functions, 'submitAdventureMergeRequest');
      const res = await callable({ record: editingRecord });
      const data = res?.data || {};
      setLastMrResult(data);
      setStatusMessage(`GitLab Merge Request opened${data.iid ? ` (!${data.iid})` : ''}!`);
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to open GitLab Merge Request.');
    } finally {
      setMrBusy(false);
    }
  };

  if (authLoading) {
    return (
      <div className="py-16 text-center text-xs font-mono text-cyan-300">
        Initializing GM Adventure Studio...
      </div>
    );
  }

  if (!isRegistered) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <div className="rounded-2xl border border-amber-500/40 bg-slate-950/90 p-8 text-center space-y-4 shadow-2xl">
          <Lock className="w-10 h-10 text-amber-400 mx-auto" aria-hidden="true" />
          <h1 className="text-2xl font-black text-amber-200 tracking-wide">
            GM Adventure &amp; Digital Tape Studio
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Sign in with a free Google or Email account to author <strong>Standard GM Modules</strong>,{' '}
            <strong>Printable Mini-Zines</strong>, and <strong>Solo / Co-op Digital Tapes</strong> with BYOK Gemini AI drafting,
            private Co-op playtesting, Community Shelf submissions, and 1-click GitLab Merge Requests.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAuth}
              data-testid="studio-signin-btn"
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-widest cursor-pointer"
            >
              Sign In to Open Studio
            </button>
            <button
              type="button"
              onClick={() => navigate('/adventure')}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              &larr; Back to Adventures
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12" data-testid="gm-adventure-studio">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/adventure')}
            className="inline-flex items-center gap-1 text-xs font-mono text-cyan-400 hover:text-cyan-300 mb-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Adventures
          </button>
          <h1 className="text-2xl font-black text-amber-200 tracking-wide flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-amber-400" aria-hidden="true" />
            GM Adventure &amp; Digital Tape Studio
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Author private modules, playtest Digital Tapes with friends via BYOK or Solar Uplink, submit to the Community Shelf, or open a 1-click GitLab Merge Request.
          </p>
        </div>
        {!editingRecord && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleStartNew('digital_tape')}
              data-testid="studio-new-tape-btn"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
            >
              <Disc className="w-4 h-4" aria-hidden="true" />
              New Digital Tape
            </button>
            <button
              type="button"
              onClick={() => handleStartNew('mini_zine')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-200 font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              New Mini-Zine
            </button>
            <button
              type="button"
              onClick={() => handleStartNew('standard')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New GM Module
            </button>
          </div>
        )}
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            {statusMessage}
          </span>
          {lastMrResult?.mrUrl && (
            <a
              href={lastMrResult.mrUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-amber-300 underline"
            >
              Open GitLab MR <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-500/50 bg-red-950/35 px-4 py-3 text-xs text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {editingRecord ? (
        <div className="rounded-2xl border border-slate-700/80 bg-slate-950/90 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <h2 className="text-base font-black text-cyan-200">
              {isCreate ? 'New Studio Creation' : `Editing: ${editingRecord.title || editingRecord.id}`}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {editingRecord.format === 'digital_tape' && editingRecord.tapeSlug && !isCreate && (
                <button
                  type="button"
                  onClick={() => navigate(`/tapes/${editingRecord.tapeSlug}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs font-bold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Playtest Tape
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave()}
                data-testid="studio-save-btn"
                className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                disabled={saving || !validation.valid || editingRecord.visibility === 'published'}
                onClick={() => handleSave('pending_review')}
                data-testid="studio-submit-review-btn"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Submit for Community Shelf
              </button>
              <button
                type="button"
                disabled={mrBusy || !validation.valid}
                onClick={handleSubmitGitLabMr}
                data-testid="studio-submit-mr-btn"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-400/50 text-indigo-200 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-40"
              >
                <GitPullRequest className="w-3.5 h-3.5" aria-hidden="true" />
                {mrBusy ? 'Opening MR...' : 'Submit GitLab MR'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingRecord(null);
                  setErrorMessage('');
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>

          <AdminAdventureEditor
            mode="gm"
            draft={editingRecord}
            isCreate={isCreate}
            currentUser={user}
            onReplaceDraft={(next) => setEditingRecord({ ...next, isCanon: false, ownerUid: user.uid })}
            onUpdateField={(key, val) =>
              setEditingRecord((prev) => ({
                ...prev,
                [key]: key === 'isCanon' ? false : val
              }))
            }
            inputCls={INPUT_CLS}
            labelCls={LABEL_CLS}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-widest text-slate-300">
            Your Adventures &amp; Digital Tapes ({myRecords.length})
          </h2>
          {loading ? (
            <div className="text-xs font-mono text-slate-400 py-8">Loading your studio records...</div>
          ) : myRecords.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 p-8 text-center space-y-3">
              <BookOpen className="w-8 h-8 text-cyan-400 mx-auto" aria-hidden="true" />
              <p className="text-sm text-slate-300 font-semibold">
                Your GM Studio is empty — start your first Genesis RPG module or Digital Tape!
              </p>
              <p className="text-xs text-slate-400 max-w-lg mx-auto">
                Bring your own Gemini API key (BYOK) for free AI drafting, playtest private Digital Tapes with up to 3 friends via a 4-letter ship code, and submit finished work to the Community Shelf or GitLab.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myRecords.map((rec) => (
                <article
                  key={rec.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/90 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">
                        {rec.format || 'standard'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                          VISIBILITY_BADGE[rec.visibility] || VISIBILITY_BADGE.draft
                        }`}
                      >
                        {(rec.visibility || 'draft').replace('_', ' ')}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-amber-200">{rec.title || rec.id}</h3>
                    {rec.summary && <p className="text-xs text-slate-400 line-clamp-2">{rec.summary}</p>}
                    {rec.reviewNote && (
                      <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-200">
                        <strong>Staff Note:</strong> {rec.reviewNote}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                    {rec.visibility !== 'published' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecord(rec);
                          setIsCreate(false);
                          setErrorMessage('');
                          setStatusMessage('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    )}
                    {rec.format === 'digital_tape' && rec.tapeSlug && (
                      <button
                        type="button"
                        onClick={() => navigate(`/tapes/${rec.tapeSlug}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs font-bold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        Playtest
                      </button>
                    )}
                    {rec.visibility !== 'published' && (
                      <button
                        type="button"
                        onClick={() => handleDelete(rec)}
                        className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 border border-red-500/30 text-red-300 text-xs font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
