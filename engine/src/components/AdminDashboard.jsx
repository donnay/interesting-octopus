import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, isAdminUser } from '../context/AuthContext';
import {
  getAdminSiteOverview,
  adminSaveUserProfile,
  adminSaveCharacterRecord,
  adminDeleteCharacterRecord,
  adminSaveTeamRecord,
  adminDeleteTeamRecord,
  adminSaveAdventureSession,
  adminDeleteAdventureSession,
  adminRunAnonymousCleanup,
  isRecordSoftDeleted,
  EXPORTABLE_DOMAINS,
  buildAdminExportPayload,
  downloadJsonFile,
  previewAdminJsonImport,
  executeAdminJsonImport
} from '../services/adminService';
import {
  CATALOG_DOMAIN_META,
  fetchAllCatalogOverlays,
  getAdminCatalogRecords,
  saveCatalogItemOverride,
  hideOrDeleteCatalogItem,
  restoreHiddenCatalogItem,
  revertCatalogItemToCanon,
  resetCatalogDomainToCanon
} from '../services/catalogOverlayService';
import { SHOPPING_CATEGORY_GROUPS } from '../data/shoppingCatalogMeta';
import { RACE_VISUAL_PROFILES } from '../data/raceVisuals';
import AdminRecordModal, { buildDefaultRecordForDomain } from './AdminRecordModal';
import {
  Shield,
  Users,
  User,
  Database,
  Globe,
  Lock,
  Search,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Trash2,
  Copy,
  Check,
  Calendar,
  Mail,
  Key,
  Award,
  Layers,
  AlertTriangle,
  Sparkles,
  FileText,
  Plus,
  Edit3,
  RotateCcw,
  EyeOff,
  Eye,
  Package,
  BookOpen,
  Download,
  Upload,
  FileJson
} from 'lucide-react';

const VALID_ADMIN_TABS = new Set([
  'users',
  'characters',
  'teams',
  'equipment',
  'adventures',
  'stars',
  'reference',
  'io'
]);

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return String(iso);
  }
}

function StatusPill({ status }) {
  const styles = {
    canon: 'bg-slate-800 text-slate-300 border-slate-700',
    modified: 'bg-amber-950/80 text-amber-300 border-amber-500/50',
    custom: 'bg-cyan-950/80 text-cyan-300 border-cyan-500/50',
    hidden: 'bg-rose-950/80 text-rose-300 border-rose-500/50'
  };
  return (
    <span
      className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded border uppercase ${
        styles[status] || styles.canon
      }`}
    >
      {status}
    </span>
  );
}

export default function AdminDashboard({ onSelectCharacter, onOpenAuth }) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get('tab');
  const [activeView, setActiveViewState] = useState(() =>
    VALID_ADMIN_TABS.has(requestedTab) ? requestedTab : 'users'
  );

  // Sync URL ?tab= param with activeView
  useEffect(() => {
    if (requestedTab && VALID_ADMIN_TABS.has(requestedTab) && requestedTab !== activeView) {
      setActiveViewState(requestedTab);
    }
  }, [requestedTab]);

  const setActiveView = (nextTab) => {
    setActiveViewState(nextTab);
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const [overview, setOverview] = useState(null);
  const [overlays, setOverlays] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBanner, setActionBanner] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [userFilter, setUserFilter] = useState('ALL');
  const [expandedUserIds, setExpandedUserIds] = useState({});
  const [copiedId, setCopiedId] = useState('');
  const [cleaningAnon, setCleaningAnon] = useState(false);
  const [cleanupNotice, setCleanupNotice] = useState('');

  // Catalog sub-filters
  const [equipGroupFilter, setEquipGroupFilter] = useState('all');
  const [catalogStatusFilter, setCatalogStatusFilter] = useState('ALL'); // ALL | OVERRIDDEN | HIDDEN
  const [adventureSubTab, setAdventureSubTab] = useState('templates'); // templates | sessions
  const [starSubTab, setStarSubTab] = useState('stars'); // stars | dossiers
  const [referenceSubTab, setReferenceSubTab] = useState('life_events'); // life_events | weapons | armors | doctrines

  // Modal state
  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    domain: 'characters',
    domainLabel: 'Character',
    initialRecord: null,
    isCreate: false
  });

  // Export / Import state
  const [exportDomain, setExportDomain] = useState('all');
  const [exportCatalogScope, setExportCatalogScope] = useState('merged');
  const [exportPreviewText, setExportPreviewText] = useState('');
  const [importTargetDomain, setImportTargetDomain] = useState('equipment');
  const [importMode, setImportMode] = useState('merge'); // merge | skip_existing | replace
  const [importJsonText, setImportJsonText] = useState('');
  const [importPreview, setImportPreview] = useState(null);
  const [importParseError, setImportParseError] = useState('');
  const [confirmReplaceDomain, setConfirmReplaceDomain] = useState(false);
  const [importing, setImporting] = useState(false);

  const isAdmin = isAdminUser(user);

  const notifyAction = (msg) => {
    setActionBanner(msg);
    setTimeout(() => setActionBanner(''), 4500);
  };

  const loadAdminOverview = async () => {
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [data, fetchedOverlays] = await Promise.all([
        getAdminSiteOverview(user),
        fetchAllCatalogOverlays({ forceRefresh: true }).catch(() => ({}))
      ]);
      setOverview(data);
      setOverlays(fetchedOverlays || {});
      if (data?.users?.length > 0 && Object.keys(expandedUserIds).length === 0) {
        const firstWithRecords = data.users.find((u) => u.totalRecords > 0) || data.users[0];
        if (firstWithRecords) {
          setExpandedUserIds({ [firstWithRecords.uid]: true });
        }
      }
    } catch (err) {
      console.error('Error loading Admin Overview:', err);
      setError(err.message || 'Failed to load site administration data.');
    } finally {
      setLoading(false);
    }
  };

  const refreshOverlaysOnly = async () => {
    const latest = await fetchAllCatalogOverlays({ forceRefresh: true }).catch(() => ({}));
    setOverlays(latest || {});
  };

  useEffect(() => {
    if (!authLoading) {
      loadAdminOverview();
    }
  }, [user, authLoading, isAdmin]);

  // Recompute dry-run import preview whenever importJsonText, importTargetDomain, or importMode changes
  useEffect(() => {
    setConfirmReplaceDomain(false);
    if (!importJsonText.trim()) {
      setImportPreview(null);
      setImportParseError('');
      return;
    }
    try {
      const summary = previewAdminJsonImport(importJsonText, {
        targetDomain: importTargetDomain,
        importMode,
        overview
      });
      setImportPreview(summary);
      setImportParseError('');
    } catch (err) {
      setImportPreview(null);
      setImportParseError(err.message || 'Invalid JSON input.');
    }
  }, [importJsonText, importTargetDomain, importMode, overview]);

  const openEditor = (domain, domainLabel, record = null, isCreate = false) => {
    setModalConfig({
      isOpen: true,
      domain,
      domainLabel,
      initialRecord: isCreate ? buildDefaultRecordForDomain(domain, user) : record,
      isCreate
    });
  };

  const handleSaveModalRecord = async (payload) => {
    const { domain } = modalConfig;
    if (domain === 'characters') {
      await adminSaveCharacterRecord(payload, user);
      await loadAdminOverview();
      notifyAction(`Saved character "${payload.name || payload.id}".`);
    } else if (domain === 'teams') {
      await adminSaveTeamRecord(payload, user);
      await loadAdminOverview();
      notifyAction(`Saved squad "${payload.name || payload.id}".`);
    } else if (domain === 'adventure_sessions') {
      await adminSaveAdventureSession(payload, user);
      await loadAdminOverview();
      notifyAction(`Saved cloud adventure session "${payload.title || payload.id}".`);
    } else if (domain === 'users') {
      await adminSaveUserProfile(payload);
      await loadAdminOverview();
      notifyAction(`Saved user profile "${payload.displayName || payload.uid}".`);
    } else if (CATALOG_DOMAIN_META[domain]) {
      const saved = await saveCatalogItemOverride(domain, payload, user);
      await refreshOverlaysOnly();
      notifyAction(
        `Saved ${CATALOG_DOMAIN_META[domain].shortLabel} override "${
          saved.name || saved.title || saved.planet || saved.label || saved.id
        }".`
      );
    }
  };

  const handleHideCatalogRow = async (domain, row) => {
    await hideOrDeleteCatalogItem(domain, row.id, { hardDeleteCustom: !row.isCanon, user });
    await refreshOverlaysOnly();
    notifyAction(
      row.isCanon
        ? `Hidden canonical ${domain} entry "${row.id}" from live players.`
        : `Deleted custom ${domain} entry "${row.id}".`
    );
  };

  const handleRestoreCatalogRow = async (domain, row) => {
    await restoreHiddenCatalogItem(domain, row.id, user);
    await refreshOverlaysOnly();
    notifyAction(`Restored "${row.id}" to live catalog.`);
  };

  const handleRevertCatalogRow = async (domain, row) => {
    await revertCatalogItemToCanon(domain, row.id, user);
    await refreshOverlaysOnly();
    notifyAction(`Reverted "${row.id}" to canonical rulebook baseline.`);
  };

  const handleResetDomain = async (domain) => {
    const label = CATALOG_DOMAIN_META[domain]?.label || domain;
    if (!window.confirm(`Reset ALL custom additions and edits in "${label}" back to canonical rulebook defaults?`)) {
      return;
    }
    await resetCatalogDomainToCanon(domain, user);
    await refreshOverlaysOnly();
    notifyAction(`Reset "${label}" to canonical baseline.`);
  };

  const toggleUserExpand = (uid) => {
    setExpandedUserIds((prev) => ({
      ...prev,
      [uid]: !prev[uid]
    }));
  };

  const expandAllUsers = (usersList) => {
    const next = {};
    usersList.forEach((u) => {
      next[u.uid] = true;
    });
    setExpandedUserIds(next);
  };

  const collapseAllUsers = () => {
    setExpandedUserIds({});
  };

  const handleCopyText = async (text, labelKey) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedId(labelKey);
        setTimeout(() => setCopiedId(''), 2000);
      }
    } catch {}
  };

  const handleDeleteCharacter = async (char, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Permanently delete character "${char.name}" (${char.id})?`)) return;
    try {
      await adminDeleteCharacterRecord(char);
      await loadAdminOverview();
      notifyAction(`Deleted character "${char.name}".`);
    } catch (err) {
      alert(`Failed to delete character: ${err.message}`);
    }
  };

  const handleDeleteTeam = async (team, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Permanently delete operative squad "${team.name}" (${team.id})?`)) return;
    try {
      await adminDeleteTeamRecord(team.id);
      await loadAdminOverview();
      notifyAction(`Deleted team "${team.name}".`);
    } catch (err) {
      alert(`Failed to delete team: ${err.message}`);
    }
  };

  const handleDeleteAdventureSession = async (sess) => {
    if (!window.confirm(`Permanently delete adventure session "${sess.title}" (${sess.id})?`)) return;
    try {
      await adminDeleteAdventureSession(sess.id);
      await loadAdminOverview();
      notifyAction(`Deleted adventure session "${sess.title}".`);
    } catch (err) {
      alert(`Failed to delete session: ${err.message}`);
    }
  };

  const handleRunAnonymousCleanup = async () => {
    setCleaningAnon(true);
    setCleanupNotice('');
    try {
      const summary = await adminRunAnonymousCleanup(user);
      const softCount = summary?.softDeletedCount ?? 0;
      const hardCount = summary?.hardDeletedCount ?? 0;
      setCleanupNotice(
        `Anonymous cleanup complete: ${softCount} record${softCount === 1 ? '' : 's'} marked Deleted (>48h), ${hardCount} record${hardCount === 1 ? '' : 's'} permanently removed (>7d).`
      );
      await loadAdminOverview();
    } catch (err) {
      setError(`Anonymous record cleanup failed: ${err.message}`);
    } finally {
      setCleaningAnon(false);
    }
  };

  const handleGenerateExportPreview = async (shouldDownload = false) => {
    try {
      const payload = await buildAdminExportPayload({
        domain: exportDomain,
        overview,
        catalogScope: exportCatalogScope,
        currentUser: user
      });
      setExportPreviewText(JSON.stringify(payload, null, 2));
      if (shouldDownload) {
        const prefix =
          exportDomain === 'all' ? 'genesis-full-site-bundle' : `genesis-${exportDomain}`;
        downloadJsonFile(payload, prefix);
        notifyAction(`Exported ${exportDomain === 'all' ? 'Full-Site Bundle' : exportDomain} (.json).`);
      }
    } catch (err) {
      setError(`Export failed: ${err.message}`);
    }
  };

  const handleImportFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImportJsonText(String(ev.target?.result || ''));
    };
    reader.readAsText(file);
  };

  const handleExecuteImport = async () => {
    if (!importPreview?.valid) return;
    if (importMode === 'replace' && !confirmReplaceDomain) return;
    setImporting(true);
    setError('');
    try {
      const outcome = await executeAdminJsonImport(importJsonText, {
        targetDomain: importTargetDomain,
        importMode,
        overview,
        currentUser: user
      });
      await loadAdminOverview();
      const summaryLine = outcome.results
        .map(
          (r) =>
            `${r.domain}: +${r.created} created, ${r.updated} updated${
              r.skipped ? `, ${r.skipped} skipped` : ''
            }${r.removed ? `, -${r.removed} removed` : ''}`
        )
        .join(' • ');
      notifyAction(`Import complete (${summaryLine}).`);
      setImportJsonText('');
      setImportPreview(null);
    } catch (err) {
      setError(`Import execution failed: ${err.message}`);
    } finally {
      setImporting(false);
    }
  };

  // Catalog record lists (memoized before early auth returns? Wait: hooks must run unconditionally!)
  const equipmentRows = useMemo(
    () => getAdminCatalogRecords('equipment', overlays.equipment),
    [overlays.equipment]
  );
  const adventureTemplateRows = useMemo(
    () => getAdminCatalogRecords('adventures', overlays.adventures),
    [overlays.adventures]
  );
  const starRows = useMemo(
    () => getAdminCatalogRecords('stars', overlays.stars),
    [overlays.stars]
  );
  const dossierRows = useMemo(
    () => getAdminCatalogRecords('dossiers', overlays.dossiers),
    [overlays.dossiers]
  );
  const referenceRows = useMemo(
    () => getAdminCatalogRecords(referenceSubTab, overlays[referenceSubTab]),
    [referenceSubTab, overlays]
  );

  if (authLoading) {
    return (
      <div className="p-12 text-center font-mono text-cyan-400 animate-pulse">
        VERIFYING FOUNDATION ADMINISTRATOR CREDENTIALS...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 sm:p-10 text-center bg-[#0b0f19] border border-cyan-500/30 rounded-2xl shadow-2xl">
        <Shield className="w-12 h-12 text-cyan-400 mx-auto mb-4" />
        <div className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-1">
          Foundation Central Command
        </div>
        <h1 className="text-2xl font-black font-['Orbitron'] text-white">
          ADMINISTRATION CONSOLE
        </h1>
        <p className="text-sm text-slate-400 mt-3 leading-relaxed">
          Administrator authentication is required to inspect site users, manage game catalogs, and execute JSON data imports/exports.
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-6 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold font-mono text-xs rounded-xl transition cursor-pointer shadow-lg shadow-cyan-950/50"
          >
            SIGN IN WITH ADMIN ACCOUNT
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 sm:p-10 text-center bg-[#0b0f19] border border-rose-500/40 rounded-2xl shadow-2xl">
        <AlertTriangle className="w-12 h-12 text-rose-400 mx-auto mb-4" />
        <div className="text-xs font-mono uppercase tracking-widest text-rose-400 mb-1">
          Clearance Level Insufficient
        </div>
        <h1 className="text-2xl font-black font-['Orbitron'] text-white">
          ACCESS RESTRICTED
        </h1>
        <p className="text-sm text-slate-400 mt-3 leading-relaxed">
          Your current session (<span className="text-slate-200 font-mono">{user.email || (user.isAnonymous ? 'Anonymous Guest' : user.uid)}</span>) does not have Foundation Administrator privileges.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-300 font-mono text-xs rounded-xl transition cursor-pointer"
          >
            SWITCH ACCOUNT
          </button>
          <button
            type="button"
            onClick={() => navigate('/generator')}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-mono text-xs rounded-xl transition cursor-pointer"
          >
            RETURN TO ENGINE
          </button>
        </div>
      </div>
    );
  }

  const users = overview?.users || [];
  const characters = overview?.characters || [];
  const teams = overview?.teams || [];
  const adventureSessions = overview?.adventureSessions || [];
  const stats = overview?.stats || {
    totalUsers: 0,
    registeredUsers: 0,
    guestUsers: 0,
    usersWithRecords: 0,
    totalCharacters: 0,
    totalVaultCharacters: 0,
    totalPublicCharacters: 0,
    totalTeams: 0,
    publicTeams: 0
  };

  const q = searchQuery.trim().toLowerCase();

  const matchesStatusFilter = (row) => {
    if (catalogStatusFilter === 'OVERRIDDEN') return row.status === 'modified' || row.status === 'custom';
    if (catalogStatusFilter === 'HIDDEN') return row.status === 'hidden';
    return true;
  };

  const filteredUsers = users.filter((u) => {
    if (userFilter === 'WITH_RECORDS' && u.totalRecords === 0) return false;
    if (userFilter === 'REGISTERED' && u.isGuest) return false;
    if (userFilter === 'GUESTS' && !u.isGuest) return false;
    if (userFilter === 'ADMINS' && !u.isAdmin) return false;
    if (!q) return true;
    const matchUser =
      u.uid?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.displayName?.toLowerCase().includes(q);
    const matchChars = u.characters?.some(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.raceKey?.toLowerCase().includes(q) ||
        c.vitals?.occupationName?.toLowerCase().includes(q) ||
        c.id?.toLowerCase().includes(q)
    );
    const matchTeams =
      u.ownedTeams?.some((t) => t.name?.toLowerCase().includes(q) || t.id?.toLowerCase().includes(q)) ||
      u.memberTeams?.some((t) => t.name?.toLowerCase().includes(q) || t.id?.toLowerCase().includes(q));
    return matchUser || matchChars || matchTeams;
  });

  const filteredCharacters = characters.filter((c) => {
    if (!q) return true;
    return (
      c.name?.toLowerCase().includes(q) ||
      c.raceKey?.toLowerCase().includes(q) ||
      c.vitals?.occupationName?.toLowerCase().includes(q) ||
      c.ownerEmail?.toLowerCase().includes(q) ||
      c.ownerDisplayName?.toLowerCase().includes(q) ||
      c.ownerUid?.toLowerCase().includes(q) ||
      c.id?.toLowerCase().includes(q)
    );
  });

  const filteredTeams = teams.filter((t) => {
    if (!q) return true;
    return (
      t.name?.toLowerCase().includes(q) ||
      t.purpose?.toLowerCase().includes(q) ||
      t.ownerEmail?.toLowerCase().includes(q) ||
      t.ownerId?.toLowerCase().includes(q) ||
      t.id?.toLowerCase().includes(q)
    );
  });

  const filteredEquipment = equipmentRows.filter((row) => {
    if (!matchesStatusFilter(row)) return false;
    if (equipGroupFilter !== 'all' && row.item.categoryGroup !== equipGroupFilter) return false;
    if (!q) return true;
    const it = row.item;
    return `${it.id} ${it.name} ${it.tableId} ${it.subcategory || ''} ${it.details || ''}`
      .toLowerCase()
      .includes(q);
  });

  const filteredAdventureTemplates = adventureTemplateRows.filter((row) => {
    if (!matchesStatusFilter(row)) return false;
    if (!q) return true;
    const it = row.item;
    return `${it.id} ${it.title} ${it.subtitle || ''} ${it.summary || ''}`.toLowerCase().includes(q);
  });

  const filteredAdventureSessions = adventureSessions.filter((s) => {
    if (!q) return true;
    return `${s.id} ${s.title || ''} ${s.adventureId || ''} ${s.ownerId || ''}`.toLowerCase().includes(q);
  });

  const filteredStars = starRows.filter((row) => {
    if (!matchesStatusFilter(row)) return false;
    if (!q) return true;
    const it = row.item;
    return `${it.name} ${it.quadrant || ''} ${it.counterpart || ''} ${it.spectralClass || ''} ${it.notes || ''}`
      .toLowerCase()
      .includes(q);
  });

  const filteredDossiers = dossierRows.filter((row) => {
    if (!matchesStatusFilter(row)) return false;
    if (!q) return true;
    const it = row.item;
    return `${it.planet} ${it.system || ''} ${it.species || ''} ${it.government || ''} ${it.summary || ''}`
      .toLowerCase()
      .includes(q);
  });

  const filteredReference = referenceRows.filter((row) => {
    if (!matchesStatusFilter(row)) return false;
    if (!q) return true;
    return JSON.stringify(row.item).toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6 animate-fadeIn pb-12" data-testid="admin-dashboard">
      {/* Header Banner */}
      <div className="bg-[#0b0f19] border border-cyan-500/40 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-widest mb-1.5">
              <Shield className="w-4 h-4 text-cyan-400" />
              <span>Foundation Database • Site Administration &amp; Catalog CRUD</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black font-['Orbitron'] text-white tracking-wide">
              ADMINISTRATION CONSOLE
            </h1>
            <p className="text-xs sm:text-sm font-mono text-slate-400 mt-1 max-w-3xl">
              Manage users, characters, operative squads, live game catalogs (Equipment, Adventures, 3D Stars, Reference), and `.json` Data Export / Import.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('io')}
              className="px-3.5 py-2 bg-[#121828] hover:bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs font-mono flex items-center space-x-2 transition cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>[ EXPORT / IMPORT JSON ]</span>
            </button>

            <button
              type="button"
              onClick={handleRunAnonymousCleanup}
              disabled={cleaningAnon || loading}
              className="px-3.5 py-2 bg-[#121828] hover:bg-amber-950/60 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-mono flex items-center space-x-2 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>{cleaningAnon ? '[ CLEANING ANON... ]' : '[ CLEAN ANONYMOUS ]'}</span>
            </button>

            <button
              type="button"
              onClick={loadAdminOverview}
              disabled={loading}
              className="px-3.5 py-2 bg-[#121828] hover:bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 rounded-xl text-xs font-mono flex items-center space-x-2 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} aria-hidden="true" />
              <span>[ REFRESH TELEMETRY ]</span>
            </button>
          </div>
        </div>

        {(cleanupNotice || actionBanner) && (
          <div
            aria-live="polite"
            className="mt-4 px-4 py-2.5 bg-emerald-950/40 border border-emerald-600/50 rounded-xl text-xs font-mono text-emerald-300"
          >
            {actionBanner || cleanupNotice}
          </div>
        )}

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-800/80">
          <div className="bg-[#111726] border border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>SITE USERS</span>
              <Users className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black font-['Orbitron'] text-white mt-1">
              {stats.totalUsers}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-1">
              {stats.registeredUsers} registered • {stats.guestUsers} guest
            </div>
          </div>

          <div className="bg-[#111726] border border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>CHARACTER RECORDS</span>
              <Database className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black font-['Orbitron'] text-white mt-1">
              {stats.totalCharacters}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-1">
              {stats.totalVaultCharacters} vault • {stats.totalPublicCharacters} public
            </div>
          </div>

          <div className="bg-[#111726] border border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>OPERATIVE TEAMS</span>
              <Layers className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black font-['Orbitron'] text-white mt-1">
              {stats.totalTeams}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-1">
              {stats.publicTeams} public • {stats.totalTeams - stats.publicTeams} private
            </div>
          </div>

          <div className="bg-[#111726] border border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>GAME CATALOGS</span>
              <Award className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black font-['Orbitron'] text-white mt-1">
              {equipmentRows.length + starRows.length + dossierRows.length}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-1">
              {equipmentRows.length} gear • {starRows.length} stars • {adventureTemplateRows.length} modules
            </div>
          </div>
        </div>

        {/* Navigation Sub-Tabs & Search Bar */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'users', label: `USERS & RECORDS (${users.length})`, icon: Users },
              { id: 'characters', label: `ALL CHARACTERS (${characters.length})`, icon: FileText },
              { id: 'teams', label: `ALL TEAMS (${teams.length})`, icon: Layers },
              { id: 'equipment', label: `EQUIPMENT (${equipmentRows.length})`, icon: Package },
              { id: 'adventures', label: `ADVENTURES (${adventureTemplateRows.length})`, icon: BookOpen },
              { id: 'stars', label: `STARS (${starRows.length})`, icon: Globe },
              { id: 'reference', label: 'REFERENCE / ETC.', icon: Database },
              { id: 'io', label: 'EXPORT / IMPORT', icon: FileJson }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveView(tab.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-mono font-bold flex items-center space-x-1.5 transition cursor-pointer ${
                    activeView === tab.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-[#111726] text-slate-300 hover:text-cyan-300 border border-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeView !== 'io' && (
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search active admin table..."
                className="w-full bg-[#070a12] border border-slate-800 focus:border-cyan-500/60 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none font-mono"
              />
            </div>
          )}
        </div>
      </div>

      {loading && (
        <div className="p-12 text-center font-mono text-cyan-400 animate-pulse bg-[#0f1422] border border-cyan-500/20 rounded-2xl">
          SYNCHRONIZING SITE USER DIRECTORY &amp; CLOUD CATALOGS...
        </div>
      )}

      {error && (
        <div className="p-6 text-center font-mono text-rose-400 bg-rose-950/20 border border-rose-800/50 rounded-2xl text-xs">
          {error}
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 1: USERS & THEIR CREATED RECORDS                               */}
      {/* =================================================================== */}
      {!loading && activeView === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0f19] border border-slate-800/80 rounded-xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'ALL', label: `ALL USERS (${users.length})` },
                { id: 'WITH_RECORDS', label: `WITH RECORDS (${stats.usersWithRecords})` },
                { id: 'REGISTERED', label: `REGISTERED (${stats.registeredUsers})` },
                { id: 'GUESTS', label: `GUESTS (${stats.guestUsers})` },
                { id: 'ADMINS', label: `ADMINS (${users.filter((u) => u.isAdmin).length})` }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition cursor-pointer ${
                    userFilter === f.id
                      ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/50 font-bold'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs font-mono">
              <button
                type="button"
                onClick={() => openEditor('users', 'User Profile', null, true)}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add User Profile</span>
              </button>
              <button
                type="button"
                onClick={() => expandAllUsers(filteredUsers)}
                className="text-cyan-400 hover:text-cyan-300 underline cursor-pointer"
              >
                Expand All
              </button>
              <span className="text-slate-600">|</span>
              <button
                type="button"
                onClick={collapseAllUsers}
                className="text-slate-400 hover:text-slate-200 underline cursor-pointer"
              >
                Collapse All
              </button>
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="p-12 text-center bg-[#111726]/40 border border-dashed border-slate-800 rounded-2xl">
              <Users className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-sm text-slate-400">No site users match your filter criteria.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map((u) => {
                const isExpanded = Boolean(expandedUserIds[u.uid]);
                const displayLabel =
                  u.displayName ||
                  (u.email ? u.email.split('@')[0] : null) ||
                  (u.isGuest ? 'Anonymous Guest' : `Agent ${u.uid.slice(0, 8)}`);

                return (
                  <div
                    key={u.uid}
                    className="bg-[#0b0f19] border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden transition shadow-lg"
                  >
                    <div
                      onClick={() => toggleUserExpand(u.uid)}
                      className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-[#111726]/60 transition"
                    >
                      <div className="flex items-start sm:items-center space-x-3.5 min-w-0">
                        <button
                          type="button"
                          className="mt-1 sm:mt-0 text-cyan-400 shrink-0"
                          aria-label={isExpanded ? 'Collapse user records' : 'Expand user records'}
                        >
                          {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                        </button>

                        <div className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt={displayLabel}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            <User className="w-5 h-5 text-cyan-400" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-['Orbitron'] font-bold text-base sm:text-lg text-white truncate">
                              {displayLabel}
                            </span>
                            {u.isAdmin && (
                              <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded bg-amber-950/80 text-amber-300 border border-amber-600/50 uppercase">
                                ADMIN
                              </span>
                            )}
                            {u.isGuest ? (
                              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-slate-800 text-slate-300 border border-slate-700 uppercase">
                                GUEST
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-cyan-950/70 text-cyan-300 border border-cyan-800/60 uppercase">
                                REGISTERED
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-400 mt-1">
                            {u.email && (
                              <span className="flex items-center space-x-1 text-cyan-300">
                                <Mail className="w-3 h-3" />
                                <span>{u.email}</span>
                              </span>
                            )}
                            <span className="flex items-center space-x-1 text-slate-400">
                              <Key className="w-3 h-3" />
                              <span>UID: {u.uid}</span>
                            </span>
                            {u.lastActiveAt && (
                              <span className="flex items-center space-x-1 text-slate-400">
                                <Calendar className="w-3 h-3" />
                                <span>Active: {formatDateTime(u.lastActiveAt)}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pl-8 md:pl-0 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditor('users', 'User Profile', u, false);
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-mono bg-slate-900 border border-slate-700 hover:border-cyan-400 text-cyan-300 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono border ${
                            u.characters.length > 0
                              ? 'bg-emerald-950/50 border-emerald-600/50 text-emerald-300 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-500'
                          }`}
                        >
                          {u.characters.length} Character{u.characters.length === 1 ? '' : 's'}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono border ${
                            u.ownedTeams.length + u.memberTeams.length > 0
                              ? 'bg-purple-950/50 border-purple-600/50 text-purple-300 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-500'
                          }`}
                        >
                          {u.ownedTeams.length} Team{u.ownedTeams.length === 1 ? '' : 's'}
                          {u.memberTeams.length > 0 ? ` (+${u.memberTeams.length} joined)` : ''}
                        </span>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-800/90 bg-[#070a12] p-4 sm:p-6 space-y-6">
                        <div className="bg-[#111726] border border-slate-800 rounded-xl p-4">
                          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800">
                            <span className="text-xs font-mono uppercase tracking-wider text-cyan-400 font-bold">
                              User Account Information
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyText(u.uid, `uid-${u.uid}`)}
                              className="text-[11px] font-mono text-slate-400 hover:text-cyan-300 flex items-center space-x-1 cursor-pointer"
                            >
                              {copiedId === `uid-${u.uid}` ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" />
                                  <span className="text-emerald-400">UID Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy UID</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
                            <div>
                              <span className="text-slate-500 block text-[10px]">USER UID</span>
                              <span className="text-slate-200 break-all">{u.uid}</span>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[10px]">EMAIL ADDRESS</span>
                              <span className="text-slate-200 break-all">{u.email || 'None (Anonymous / Unlinked)'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[10px]">DISPLAY NAME</span>
                              <span className="text-slate-200">{u.displayName || '—'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[10px]">RECORD SUMMARY</span>
                              <span className="text-cyan-300">
                                {u.vaultCount} Vault • {u.publicCount} Universe • {u.ownedTeams.length} Teams
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Created Character Sheets */}
                        <div>
                          <h4 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-3 flex items-center space-x-2">
                            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Created Character Sheets ({u.characters.length})</span>
                          </h4>

                          {u.characters.length === 0 ? (
                            <div className="p-4 bg-[#111726]/40 border border-dashed border-slate-800 rounded-xl text-xs font-mono text-slate-500">
                              No character records created by this user.
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {u.characters.map((char) => {
                                const normRace = (char.raceKey || 'human').toLowerCase().replace(/_.*$/, '');
                                const fallbackImg = RACE_VISUAL_PROFILES[normRace]?.image || '/images/Genesislogo1.webp';
                                const portrait = char.imageUrl || char.aiPortrait || fallbackImg;

                                return (
                                  <div
                                    key={char.id}
                                    onClick={() => onSelectCharacter && onSelectCharacter(char)}
                                    className="bg-[#111726] border border-slate-800 hover:border-cyan-500/50 rounded-xl p-4 cursor-pointer transition flex flex-col justify-between group"
                                  >
                                    <div>
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center space-x-3 min-w-0">
                                          <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-700 overflow-hidden shrink-0">
                                            <img
                                              src={portrait}
                                              alt={char.name}
                                              className="w-full h-full object-cover"
                                              onError={(e) => {
                                                e.currentTarget.src = '/images/Genesislogo1.webp';
                                              }}
                                            />
                                          </div>
                                          <div className="min-w-0">
                                            <div className="font-['Orbitron'] font-bold text-sm text-white group-hover:text-cyan-400 transition truncate">
                                              {char.name || 'Unnamed Operative'}
                                            </div>
                                            <div className="text-[11px] font-mono text-slate-400 truncate">
                                              {char.raceKey?.toUpperCase()} • {char.sex} • {char.vitals?.occupationName || 'Operative'}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex flex-col items-end gap-1 shrink-0">
                                          {isRecordSoftDeleted(char) && (
                                            <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold rounded bg-rose-950/90 text-rose-300 border border-rose-600/60 uppercase">
                                              DELETED
                                            </span>
                                          )}
                                          {char.inPublic && (
                                            <span className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-emerald-950/80 text-emerald-300 border border-emerald-700/60 flex items-center space-x-1">
                                              <Globe className="w-2.5 h-2.5" />
                                              <span>PUBLIC</span>
                                            </span>
                                          )}
                                          {char.inVault && (
                                            <span className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-slate-800 text-slate-300 border border-slate-700 flex items-center space-x-1">
                                              <Lock className="w-2.5 h-2.5" />
                                              <span>VAULT</span>
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-4 gap-1.5 mt-3 pt-2.5 border-t border-slate-800/80 text-center font-mono text-[10px]">
                                        <div className="bg-[#0a0d14] py-1 rounded">
                                          <span className="text-slate-500 block">PS</span>
                                          <span className="text-white font-bold">{char.attributes?.ps ?? '—'}</span>
                                        </div>
                                        <div className="bg-[#0a0d14] py-1 rounded">
                                          <span className="text-slate-500 block">AG</span>
                                          <span className="text-white font-bold">{char.attributes?.ag ?? '—'}</span>
                                        </div>
                                        <div className="bg-[#0a0d14] py-1 rounded">
                                          <span className="text-slate-500 block">CO</span>
                                          <span className="text-white font-bold">{char.attributes?.co ?? '—'}</span>
                                        </div>
                                        <div className="bg-[#0a0d14] py-1 rounded">
                                          <span className="text-slate-500 block">AIM</span>
                                          <span className="text-cyan-400 font-bold">{char.secondaryStats?.aim ?? '—'}</span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="mt-3 pt-2.5 border-t border-slate-800/60 flex items-center justify-between text-[10px] font-mono text-slate-400">
                                      <span className="truncate">
                                        {formatDateTime(char.updatedAtIso || char.createdAtIso)}
                                      </span>
                                      <div className="flex items-center space-x-2 shrink-0">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openEditor('characters', 'Character', char, false);
                                          }}
                                          className="text-amber-300 hover:text-amber-200 font-bold cursor-pointer"
                                        >
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (onSelectCharacter) onSelectCharacter(char);
                                          }}
                                          className="text-cyan-400 hover:text-cyan-300 font-bold flex items-center space-x-1 cursor-pointer"
                                        >
                                          <span>Inspect</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => handleDeleteCharacter(char, e)}
                                          className="text-slate-500 hover:text-rose-400 transition cursor-pointer"
                                          title="Delete Character Record"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {(u.ownedTeams.length > 0 || u.memberTeams.length > 0) && (
                          <div>
                            <h4 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-3 flex items-center space-x-2">
                              <Layers className="w-3.5 h-3.5 text-purple-400" />
                              <span>
                                Operative Teams ({u.ownedTeams.length} Created, {u.memberTeams.length} Joined)
                              </span>
                            </h4>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {[...u.ownedTeams, ...u.memberTeams].map((team) => {
                                const isOwner = team.ownerId === u.uid;
                                return (
                                  <div
                                    key={team.id}
                                    onClick={() => navigate(`/teams/${team.id}`)}
                                    className="bg-[#111726] border border-slate-800 hover:border-purple-500/50 rounded-xl p-4 cursor-pointer transition flex items-center justify-between gap-4"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center space-x-2">
                                        <span className="font-['Orbitron'] font-bold text-sm text-white truncate">
                                          {team.name}
                                        </span>
                                        <span
                                          className={`px-1.5 py-0.5 text-[9px] font-mono rounded uppercase ${
                                            isOwner
                                              ? 'bg-purple-950/80 text-purple-300 border border-purple-700/60'
                                              : 'bg-slate-800 text-slate-300 border border-slate-700'
                                          }`}
                                        >
                                          {isOwner ? 'OWNER' : 'MEMBER'}
                                        </span>
                                        {isRecordSoftDeleted(team) && (
                                          <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold rounded bg-rose-950/90 text-rose-300 border border-rose-600/60 uppercase">
                                            DELETED
                                          </span>
                                        )}
                                      </div>
                                      {team.purpose && (
                                        <p className="text-xs font-mono text-slate-400 truncate mt-1">
                                          {team.purpose}
                                        </p>
                                      )}
                                    </div>

                                    <div className="flex items-center space-x-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openEditor('teams', 'Team / Squad', team, false);
                                        }}
                                        className="text-xs font-mono text-amber-300 hover:text-amber-200"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => handleDeleteTeam(team, e)}
                                        className="p-1 text-slate-500 hover:text-rose-400 transition"
                                        title="Delete Team"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 2: ALL CHARACTERS CRUD                                         */}
      {/* =================================================================== */}
      {!loading && activeView === 'characters' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0f19] border border-slate-800 rounded-xl px-4 py-3">
            <span className="text-xs font-mono text-slate-300">
              Showing <strong>{filteredCharacters.length}</strong> of {characters.length} Character Records
            </span>
            <button
              type="button"
              onClick={() => openEditor('characters', 'Character', null, true)}
              className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Character</span>
            </button>
          </div>

          <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                    <th className="py-3.5 px-4">Character</th>
                    <th className="py-3.5 px-4">Species &amp; Occupation</th>
                    <th className="py-3.5 px-4">Created By (User)</th>
                    <th className="py-3.5 px-4">Visibility</th>
                    <th className="py-3.5 px-4">Updated</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredCharacters.map((char) => (
                    <tr
                      key={`${char.ownerUid}-${char.id}`}
                      onClick={() => onSelectCharacter && onSelectCharacter(char)}
                      className="hover:bg-[#111726]/60 cursor-pointer transition"
                    >
                      <td className="py-3 px-4 font-bold text-white">
                        {char.name || 'Unnamed Operative'}
                        <span className="block text-[10px] text-slate-500 font-normal">ID: {char.id}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {char.raceKey?.toUpperCase()} • {char.sex}
                        <span className="block text-[10px] text-slate-400">{char.vitals?.occupationName || 'Operative'}</span>
                      </td>
                      <td className="py-3 px-4 text-cyan-300">
                        {char.ownerEmail || char.ownerDisplayName || 'Anonymous / Unlinked'}
                        <span className="block text-[10px] text-slate-500">UID: {char.ownerUid}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {isRecordSoftDeleted(char) && (
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-rose-950/90 text-rose-300 border border-rose-600/60">
                              DELETED
                            </span>
                          )}
                          {char.inPublic && (
                            <span className="px-2 py-0.5 text-[10px] rounded bg-emerald-950/80 text-emerald-300 border border-emerald-700/60">
                              PUBLIC
                            </span>
                          )}
                          {char.inVault && (
                            <span className="px-2 py-0.5 text-[10px] rounded bg-slate-800 text-slate-300 border border-slate-700">
                              VAULT
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-400">
                        {formatDateTime(char.updatedAtIso || char.createdAtIso)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center space-x-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditor('characters', 'Character', char, false);
                            }}
                            className="text-amber-300 hover:text-amber-200 font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onSelectCharacter) onSelectCharacter(char);
                            }}
                            className="text-cyan-400 hover:text-cyan-300 font-bold"
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteCharacter(char, e)}
                            className="text-slate-500 hover:text-rose-400"
                            title="Delete Character"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredCharacters.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No character records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 3: ALL TEAMS CRUD                                              */}
      {/* =================================================================== */}
      {!loading && activeView === 'teams' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0f19] border border-slate-800 rounded-xl px-4 py-3">
            <span className="text-xs font-mono text-slate-300">
              Showing <strong>{filteredTeams.length}</strong> of {teams.length} Operative Squads
            </span>
            <button
              type="button"
              onClick={() => openEditor('teams', 'Team / Squad', null, true)}
              className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Squad</span>
            </button>
          </div>

          <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                    <th className="py-3.5 px-4">Squad / Team Name</th>
                    <th className="py-3.5 px-4">Mission Profile</th>
                    <th className="py-3.5 px-4">Owner</th>
                    <th className="py-3.5 px-4">Operatives</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredTeams.map((team) => (
                    <tr
                      key={team.id}
                      onClick={() => navigate(`/teams/${team.id}`)}
                      className="hover:bg-[#111726]/60 cursor-pointer transition"
                    >
                      <td className="py-3 px-4 font-bold text-white">
                        {team.name}
                        <span className="block text-[10px] text-slate-500 font-normal">ID: {team.id}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                        {team.purpose || '—'}
                      </td>
                      <td className="py-3 px-4 text-cyan-300">
                        {team.ownerEmail || '—'}
                        <span className="block text-[10px] text-slate-500">UID: {team.ownerId}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {(team.members || []).length} Operative{(team.members || []).length === 1 ? '' : 's'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {isRecordSoftDeleted(team) && (
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-rose-950/90 text-rose-300 border border-rose-600/60">
                              DELETED
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 text-[10px] rounded ${
                              team.isPublic
                                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/60'
                                : 'bg-slate-800 text-slate-300 border border-slate-700'
                            }`}
                          >
                            {team.isPublic ? 'PUBLIC' : 'PRIVATE'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center space-x-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditor('teams', 'Team / Squad', team, false);
                            }}
                            className="text-amber-300 hover:text-amber-200 font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/teams/${team.id}`);
                            }}
                            className="text-cyan-400 hover:text-cyan-300 font-bold"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteTeam(team, e)}
                            className="text-slate-500 hover:text-rose-400"
                            title="Delete Team"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredTeams.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No team records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 4: EQUIPMENT & OUTFITTER CATALOG CRUD                          */}
      {/* =================================================================== */}
      {!loading && activeView === 'equipment' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0f19] border border-slate-800 rounded-xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter Equipment Category"
                value={equipGroupFilter}
                onChange={(e) => setEquipGroupFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#111726] border border-slate-700 text-xs font-mono text-slate-200"
              >
                {SHOPPING_CATEGORY_GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter Override Status"
                value={catalogStatusFilter}
                onChange={(e) => setCatalogStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#111726] border border-slate-700 text-xs font-mono text-slate-200"
              >
                <option value="ALL">All Items ({equipmentRows.length})</option>
                <option value="OVERRIDDEN">Modified / Custom Only</option>
                <option value="HIDDEN">Hidden Only</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleResetDomain('equipment')}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Domain to Canon</span>
              </button>
              <button
                type="button"
                onClick={() => openEditor('equipment', 'Equipment Item', null, true)}
                className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Equipment</span>
              </button>
            </div>
          </div>

          <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto max-h-[620px]">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                    <th className="py-3 px-4">Item Name</th>
                    <th className="py-3 px-4">Table</th>
                    <th className="py-3 px-4">Cost (Dits)</th>
                    <th className="py-3 px-4">Mass (kg)</th>
                    <th className="py-3 px-4">Avail</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredEquipment.slice(0, 150).map((row) => (
                    <tr key={row.id} className="hover:bg-[#111726]/60 transition">
                      <td className="py-2.5 px-4 font-bold text-white">
                        {row.item.name}
                        <span className="block text-[10px] text-slate-500 font-normal">
                          {row.item.details || row.id}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-cyan-300">#{row.item.tableId}</td>
                      <td className="py-2.5 px-4 text-emerald-300">{row.item.buyCostDits ?? '—'}</td>
                      <td className="py-2.5 px-4 text-slate-300">{row.item.massKg ?? '—'}</td>
                      <td className="py-2.5 px-4 text-slate-300">{row.item.availability || '—'}</td>
                      <td className="py-2.5 px-4">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => openEditor('equipment', 'Equipment Item', row.item, false)}
                            className="text-amber-300 hover:text-amber-200 font-bold"
                          >
                            Edit
                          </button>
                          {row.hasOverride && row.isCanon && (
                            <button
                              type="button"
                              onClick={() => handleRevertCatalogRow('equipment', row)}
                              title="Revert to Canon"
                              className="text-cyan-400 hover:text-cyan-300"
                            >
                              Revert
                            </button>
                          )}
                          {row.isHidden ? (
                            <button
                              type="button"
                              onClick={() => handleRestoreCatalogRow('equipment', row)}
                              className="text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Restore</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleHideCatalogRow('equipment', row)}
                              title={row.isCanon ? 'Hide from Outfitter' : 'Delete Custom Item'}
                              className="text-slate-500 hover:text-rose-400"
                            >
                              {row.isCanon ? <EyeOff className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredEquipment.length > 150 && (
              <div className="px-4 py-2 bg-[#111726] border-t border-slate-800 text-[11px] font-mono text-slate-400">
                Showing first 150 of {filteredEquipment.length} matching items — use search or category filter above to narrow further.
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 5: ADVENTURE TEMPLATES & CLOUD SESSIONS CRUD                   */}
      {/* =================================================================== */}
      {!loading && activeView === 'adventures' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0f19] border border-slate-800 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAdventureSubTab('templates')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                  adventureSubTab === 'templates'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-[#111726] text-slate-300 border border-slate-800'
                }`}
              >
                Module Templates ({adventureTemplateRows.length})
              </button>
              <button
                type="button"
                onClick={() => setAdventureSubTab('sessions')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                  adventureSubTab === 'sessions'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-[#111726] text-slate-300 border border-slate-800'
                }`}
              >
                Active Cloud Sessions ({adventureSessions.length})
              </button>
            </div>

            {adventureSubTab === 'templates' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleResetDomain('adventures')}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-xs font-mono inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Canon</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditor('adventures', 'Adventure Module', null, true)}
                  className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Adventure Module</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openEditor('adventure_sessions', 'Adventure Session', null, true)}
                className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Cloud Session</span>
              </button>
            )}
          </div>

          {adventureSubTab === 'templates' ? (
            <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                    <th className="py-3 px-4">Adventure Module</th>
                    <th className="py-3 px-4">Difficulty</th>
                    <th className="py-3 px-4">Scenes</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredAdventureTemplates.map((row) => (
                    <tr key={row.id} className="hover:bg-[#111726]/60 transition">
                      <td className="py-3 px-4 font-bold text-white">
                        {row.item.title}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {row.item.subtitle || row.id}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-cyan-300">{row.item.difficulty || 'Standard'}</td>
                      <td className="py-3 px-4 text-slate-300">
                        {Array.isArray(row.item.scenes) ? row.item.scenes.length : 0} Scenes
                      </td>
                      <td className="py-3 px-4">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openEditor('adventures', 'Adventure Module', row.item, false)}
                            className="text-amber-300 hover:text-amber-200 font-bold"
                          >
                            Edit
                          </button>
                          {row.hasOverride && row.isCanon && (
                            <button
                              type="button"
                              onClick={() => handleRevertCatalogRow('adventures', row)}
                              className="text-cyan-400 hover:text-cyan-300"
                            >
                              Revert
                            </button>
                          )}
                          {row.isHidden ? (
                            <button
                              type="button"
                              onClick={() => handleRestoreCatalogRow('adventures', row)}
                              className="text-emerald-400 hover:text-emerald-300"
                            >
                              Restore
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleHideCatalogRow('adventures', row)}
                              className="text-slate-500 hover:text-rose-400"
                            >
                              {row.isCanon ? <EyeOff className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                    <th className="py-3 px-4">Session Title</th>
                    <th className="py-3 px-4">Template</th>
                    <th className="py-3 px-4">Owner UID</th>
                    <th className="py-3 px-4">Proc / Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredAdventureSessions.map((sess) => (
                    <tr key={sess.id} className="hover:bg-[#111726]/60 transition">
                      <td className="py-3 px-4 font-bold text-white">
                        {sess.title}
                        <span className="block text-[10px] text-slate-500 font-normal">ID: {sess.id}</span>
                      </td>
                      <td className="py-3 px-4 text-cyan-300">{sess.adventureId || '—'}</td>
                      <td className="py-3 px-4 text-slate-300">{sess.ownerId || '—'}</td>
                      <td className="py-3 px-4 text-slate-300">
                        Proc {sess.procedure || 2} • {sess.status || 'active'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              openEditor('adventure_sessions', 'Adventure Session', sess, false)
                            }
                            className="text-amber-300 hover:text-amber-200 font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAdventureSession(sess)}
                            className="text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredAdventureSessions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        No cloud adventure sessions saved yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 6: 3D STARS & PLANETARY DOSSIERS CRUD                          */}
      {/* =================================================================== */}
      {!loading && activeView === 'stars' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0f19] border border-slate-800 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStarSubTab('stars')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                  starSubTab === 'stars'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-[#111726] text-slate-300 border border-slate-800'
                }`}
              >
                3D Star Systems ({starRows.length})
              </button>
              <button
                type="button"
                onClick={() => setStarSubTab('dossiers')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                  starSubTab === 'dossiers'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-[#111726] text-slate-300 border border-slate-800'
                }`}
              >
                Planetary Dossiers ({dossierRows.length})
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleResetDomain(starSubTab)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-xs font-mono inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Canon</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openEditor(
                    starSubTab,
                    starSubTab === 'stars' ? 'Star System' : 'Planetary Dossier',
                    null,
                    true
                  )
                }
                className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{starSubTab === 'stars' ? 'Add Star System' : 'Add Dossier'}</span>
              </button>
            </div>
          </div>

          {starSubTab === 'stars' ? (
            <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto max-h-[620px]">
                <table className="w-full text-left border-collapse font-mono text-xs">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                      <th className="py-3 px-4">Star System</th>
                      <th className="py-3 px-4">Sector</th>
                      <th className="py-3 px-4">Coords (X, Y, Z ly)</th>
                      <th className="py-3 px-4">Spectral</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredStars.map((row) => (
                      <tr key={row.id} className="hover:bg-[#111726]/60 transition">
                        <td className="py-2.5 px-4 font-bold text-white">
                          {row.item.name}
                          <span className="block text-[10px] text-slate-400 font-normal">
                            {row.item.notes || row.item.counterpart}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-cyan-300">{row.item.quadrant}</td>
                        <td className="py-2.5 px-4 text-slate-300">
                          ({row.item.x}, {row.item.y}, {row.item.z})
                        </td>
                        <td className="py-2.5 px-4 text-slate-300">{row.item.spectralClass}</td>
                        <td className="py-2.5 px-4">
                          <StatusPill status={row.status} />
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => openEditor('stars', 'Star System', row.item, false)}
                              className="text-amber-300 hover:text-amber-200 font-bold"
                            >
                              Edit
                            </button>
                            {row.hasOverride && row.isCanon && (
                              <button
                                type="button"
                                onClick={() => handleRevertCatalogRow('stars', row)}
                                className="text-cyan-400 hover:text-cyan-300"
                              >
                                Revert
                              </button>
                            )}
                            {row.isHidden ? (
                              <button
                                type="button"
                                onClick={() => handleRestoreCatalogRow('stars', row)}
                                className="text-emerald-400 hover:text-emerald-300"
                              >
                                Restore
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleHideCatalogRow('stars', row)}
                                className="text-slate-500 hover:text-rose-400"
                              >
                                {row.isCanon ? <EyeOff className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                    <th className="py-3 px-4">Planet / World</th>
                    <th className="py-3 px-4">System</th>
                    <th className="py-3 px-4">Species &amp; Gravity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredDossiers.map((row) => (
                    <tr key={row.id} className="hover:bg-[#111726]/60 transition">
                      <td className="py-2.5 px-4 font-bold text-white">
                        {row.item.planet}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {row.item.summary}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-cyan-300">{row.item.system}</td>
                      <td className="py-2.5 px-4 text-slate-300">
                        {row.item.species} • {row.item.gravityG} G
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => openEditor('dossiers', 'Planetary Dossier', row.item, false)}
                            className="text-amber-300 hover:text-amber-200 font-bold"
                          >
                            Edit
                          </button>
                          {row.hasOverride && row.isCanon && (
                            <button
                              type="button"
                              onClick={() => handleRevertCatalogRow('dossiers', row)}
                              className="text-cyan-400 hover:text-cyan-300"
                            >
                              Revert
                            </button>
                          )}
                          {row.isHidden ? (
                            <button
                              type="button"
                              onClick={() => handleRestoreCatalogRow('dossiers', row)}
                              className="text-emerald-400 hover:text-emerald-300"
                            >
                              Restore
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleHideCatalogRow('dossiers', row)}
                              className="text-slate-500 hover:text-rose-400"
                            >
                              {row.isCanon ? <EyeOff className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 7: REFERENCE CATALOGS (ETC.: LIFE, WEAPONS, ARMORS, DOCTRINES) */}
      {/* =================================================================== */}
      {!loading && activeView === 'reference' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0f19] border border-slate-800 rounded-xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              {['life_events', 'weapons', 'armors', 'doctrines'].map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setReferenceSubTab(dom)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                    referenceSubTab === dom
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-[#111726] text-slate-300 border border-slate-800'
                  }`}
                >
                  {CATALOG_DOMAIN_META[dom].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleResetDomain(referenceSubTab)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-xs font-mono inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Canon</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openEditor(
                    referenceSubTab,
                    CATALOG_DOMAIN_META[referenceSubTab].shortLabel,
                    null,
                    true
                  )
                }
                className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add {CATALOG_DOMAIN_META[referenceSubTab].shortLabel}</span>
              </button>
            </div>
          </div>

          <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                  <th className="py-3 px-4">Record</th>
                  <th className="py-3 px-4">Key Parameters</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredReference.map((row) => {
                  const it = row.item;
                  const title = it.name || it.title || it.label || row.id;
                  const desc =
                    it.description ||
                    it.summary ||
                    (it.wepMod !== undefined
                      ? `Type: ${it.type} • Dif ${it.wepDif} • Mod ${it.wepMod} • AP ${it.apCost}`
                      : it.soak !== undefined
                        ? `Soak: ${it.soak} DP • Covers ${(it.covers || []).length} segments`
                        : '');
                  return (
                    <tr key={row.id} className="hover:bg-[#111726]/60 transition">
                      <td className="py-2.5 px-4 font-bold text-white">
                        {title}
                        <span className="block text-[10px] text-slate-500 font-normal">ID: {row.id}</span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-300 max-w-md truncate">{desc}</td>
                      <td className="py-2.5 px-4">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              openEditor(
                                referenceSubTab,
                                CATALOG_DOMAIN_META[referenceSubTab].shortLabel,
                                it,
                                false
                              )
                            }
                            className="text-amber-300 hover:text-amber-200 font-bold"
                          >
                            Edit
                          </button>
                          {row.hasOverride && row.isCanon && (
                            <button
                              type="button"
                              onClick={() => handleRevertCatalogRow(referenceSubTab, row)}
                              className="text-cyan-400 hover:text-cyan-300"
                            >
                              Revert
                            </button>
                          )}
                          {row.isHidden ? (
                            <button
                              type="button"
                              onClick={() => handleRestoreCatalogRow(referenceSubTab, row)}
                              className="text-emerald-400 hover:text-emerald-300"
                            >
                              Restore
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleHideCatalogRow(referenceSubTab, row)}
                              className="text-slate-500 hover:text-rose-400"
                            >
                              {row.isCanon ? <EyeOff className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 8: JSON DATA EXPORT & DATA IMPORT WORKBENCH                    */}
      {/* =================================================================== */}
      {!loading && activeView === 'io' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" data-testid="admin-io-workbench">
          {/* EXPORT PANEL */}
          <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
              <Download className="w-4 h-4" />
              <span>Data Export (.json)</span>
            </div>
            <h2 className="text-xl font-bold font-['Orbitron'] text-white">
              EXPORT COLLECTIONS &amp; CATALOGS
            </h2>
            <p className="text-xs font-mono text-slate-400">
              Download structured `.json` backups for any individual collection/catalog or a single Full-Site Admin Bundle.
            </p>

            <div className="space-y-3">
              <div>
                <label htmlFor="admin-export-domain" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                  Dataset / Scope to Export
                </label>
                <select
                  id="admin-export-domain"
                  value={exportDomain}
                  onChange={(e) => setExportDomain(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070a12] border border-slate-700 rounded-xl text-xs font-mono text-white"
                >
                  {EXPORTABLE_DOMAINS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="admin-export-catalog-mode" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                  Catalog Export Mode
                </label>
                <select
                  id="admin-export-catalog-mode"
                  value={exportCatalogScope}
                  onChange={(e) => setExportCatalogScope(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070a12] border border-slate-700 rounded-xl text-xs font-mono text-white"
                >
                  <option value="merged">Full Merged Catalog (Canon + Admin Overrides)</option>
                  <option value="overrides_only">Admin Overrides &amp; Custom Additions Only</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleGenerateExportPreview(true)}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>DOWNLOAD .JSON EXPORT</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerateExportPreview(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#111726] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono cursor-pointer"
                >
                  Preview JSON
                </button>
              </div>

              {exportPreviewText && (
                <textarea
                  readOnly
                  aria-label="Export JSON Preview"
                  rows={11}
                  value={exportPreviewText}
                  className="w-full p-3 bg-[#050811] border border-slate-800 rounded-xl text-[11px] font-mono text-cyan-200"
                />
              )}
            </div>
          </section>

          {/* IMPORT PANEL */}
          <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs uppercase tracking-wider">
              <Upload className="w-4 h-4" />
              <span>Data Import (.json) + Dry-Run Diff</span>
            </div>
            <h2 className="text-xl font-bold font-['Orbitron'] text-white">
              IMPORT &amp; VALIDATE .JSON DATA
            </h2>
            <p className="text-xs font-mono text-slate-400">
              Upload a `.json` bundle or paste a JSON array/object. Inspect the automatic Dry-Run Diff Preview before committing changes.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="admin-import-domain" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                  Target Domain (for raw arrays)
                </label>
                <select
                  id="admin-import-domain"
                  value={importTargetDomain}
                  onChange={(e) => setImportTargetDomain(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070a12] border border-slate-700 rounded-xl text-xs font-mono text-white"
                >
                  {EXPORTABLE_DOMAINS.filter((d) => d.id !== 'all').map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="admin-import-mode" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                  Conflict Resolution Mode
                </label>
                <select
                  id="admin-import-mode"
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070a12] border border-slate-700 rounded-xl text-xs font-mono text-white"
                >
                  <option value="merge">Merge / Upsert by ID (Recommended)</option>
                  <option value="skip_existing">Skip Existing IDs (Insert New Only)</option>
                  <option value="replace">Replace Domain (Remove Unlisted Records)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="admin-import-file" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                Upload `.json` File
              </label>
              <input
                id="admin-import-file"
                type="file"
                accept=".json,application/json"
                onChange={handleImportFileUpload}
                className="w-full text-xs font-mono text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-cyan-300 hover:file:bg-slate-700"
              />
            </div>

            <div>
              <label htmlFor="admin-import-textarea" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                Or Paste `.json` Payload
              </label>
              <textarea
                id="admin-import-textarea"
                rows={7}
                placeholder='{"domain":"stars","items":[{"name":"New Eden","quadrant":"C27-2","x":4.2,"y":1.1,"z":-2.5}]}'
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                className="w-full p-3 bg-[#050811] border border-slate-700 focus:border-emerald-400 rounded-xl text-xs font-mono text-emerald-200 focus:outline-none"
              />
            </div>

            {importParseError && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/50 text-xs font-mono text-rose-300">
                JSON Parse Error: {importParseError}
              </div>
            )}

            {importPreview && (
              <div
                data-testid="admin-import-dryrun"
                className="p-4 rounded-xl bg-[#111726] border border-slate-700 space-y-2.5 text-xs font-mono"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white uppercase">Dry-Run Diff Summary</span>
                  <span className={importPreview.valid ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    {importPreview.valid ? 'VALIDATED' : 'ERRORS FOUND'}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2 rounded bg-[#070a12] border border-slate-800">
                    <span className="block text-[10px] text-slate-400">CREATE</span>
                    <span className="text-emerald-400 font-bold text-sm">+{importPreview.totalCreates}</span>
                  </div>
                  <div className="p-2 rounded bg-[#070a12] border border-slate-800">
                    <span className="block text-[10px] text-slate-400">UPDATE</span>
                    <span className="text-amber-300 font-bold text-sm">{importPreview.totalUpdates}</span>
                  </div>
                  <div className="p-2 rounded bg-[#070a12] border border-slate-800">
                    <span className="block text-[10px] text-slate-400">SKIP</span>
                    <span className="text-slate-300 font-bold text-sm">{importPreview.totalSkips}</span>
                  </div>
                  <div className="p-2 rounded bg-[#070a12] border border-slate-800">
                    <span className="block text-[10px] text-slate-400">REMOVE</span>
                    <span className="text-rose-400 font-bold text-sm">{importPreview.totalRemovals}</span>
                  </div>
                </div>

                {importPreview.domainSummaries.map((ds) => (
                  <div key={ds.domain} className="text-[11px] text-slate-300">
                    <strong className="text-cyan-300">{ds.label}:</strong> {ds.incomingCount} incoming (+{ds.toCreate} new, {ds.toUpdate} update
                    {ds.toSkip ? `, ${ds.toSkip} skip` : ''}
                    {ds.toRemove ? `, -${ds.toRemove} remove` : ''})
                  </div>
                ))}

                {importPreview.validationErrors.length > 0 && (
                  <div className="text-[11px] text-rose-300 space-y-0.5 pt-1">
                    {importPreview.validationErrors.slice(0, 5).map((errMsg, idx) => (
                      <div key={idx}>• {errMsg}</div>
                    ))}
                  </div>
                )}

                {importMode === 'replace' && (
                  <label className="flex items-start gap-2 pt-2 text-[11px] text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmReplaceDomain}
                      onChange={(e) => setConfirmReplaceDomain(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      I confirm replacing the target domain and removing/hiding {importPreview.totalRemovals} unlisted record(s).
                    </span>
                  </label>
                )}

                <div className="pt-1">
                  <button
                    type="button"
                    disabled={
                      !importPreview.valid ||
                      importing ||
                      (importMode === 'replace' && !confirmReplaceDomain)
                    }
                    onClick={handleExecuteImport}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs font-mono cursor-pointer disabled:opacity-50"
                  >
                    {importing ? 'IMPORTING DATA...' : 'EXECUTE JSON IMPORT'}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Dual-Mode Guided Form + Raw JSON Record Modal */}
      <AdminRecordModal
        isOpen={modalConfig.isOpen}
        domain={modalConfig.domain}
        domainLabel={modalConfig.domainLabel}
        initialRecord={modalConfig.initialRecord}
        isCreate={modalConfig.isCreate}
        onClose={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onSave={handleSaveModalRecord}
      />
    </div>
  );
}
