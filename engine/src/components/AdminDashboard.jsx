import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, isAdminUser } from '../context/AuthContext';
import {
  getAdminSiteOverview,
  adminDeleteCharacterRecord,
  adminDeleteTeamRecord,
  adminRunAnonymousCleanup,
  isRecordSoftDeleted
} from '../services/adminService';
import { RACE_VISUAL_PROFILES } from '../data/raceVisuals';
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
  FileText
} from 'lucide-react';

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
  } catch (e) {
    return String(iso);
  }
}

export default function AdminDashboard({ onSelectCharacter, onOpenAuth }) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeView, setActiveView] = useState('users'); // 'users' | 'characters' | 'teams'
  const [searchQuery, setSearchQuery] = useState('');
  const [userFilter, setUserFilter] = useState('ALL'); // 'ALL' | 'WITH_RECORDS' | 'REGISTERED' | 'GUESTS' | 'ADMINS'
  const [expandedUserIds, setExpandedUserIds] = useState({});
  const [copiedId, setCopiedId] = useState('');
  const [cleaningAnon, setCleaningAnon] = useState(false);
  const [cleanupNotice, setCleanupNotice] = useState('');

  const isAdmin = isAdminUser(user);

  const loadAdminOverview = async () => {
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await getAdminSiteOverview(user);
      setOverview(data);
      // Automatically expand the first user with records if none expanded yet
      if (data.users.length > 0 && Object.keys(expandedUserIds).length === 0) {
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

  useEffect(() => {
    if (!authLoading) {
      loadAdminOverview();
    }
  }, [user, authLoading, isAdmin]);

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
    } catch (e) {}
  };

  const handleDeleteCharacter = async (char, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Permanently delete character "${char.name}" (${char.id})?`)) return;
    try {
      await adminDeleteCharacterRecord(char);
      await loadAdminOverview();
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
    } catch (err) {
      alert(`Failed to delete team: ${err.message}`);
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

  if (authLoading) {
    return (
      <div className="p-12 text-center font-mono text-cyan-400 animate-pulse">
        VERIFYING FOUNDATION ADMINISTRATOR CREDENTIALS...
      </div>
    );
  }

  // 1. Unauthenticated Gate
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
          Administrator authentication is required to inspect site users, account telemetry, and database records.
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

  // 2. Non-Admin Gate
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

  // Filtered Users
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

  // Filtered Characters (for All Characters tab)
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

  // Filtered Teams (for All Teams tab)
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

  return (
    <div className="space-y-6 animate-fadeIn pb-12" data-testid="admin-dashboard">
      {/* Header Banner */}
      <div className="bg-[#0b0f19] border border-cyan-500/40 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-widest mb-1.5">
              <Shield className="w-4 h-4 text-cyan-400" />
              <span>Foundation Database • Site Administration Menu</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black font-['Orbitron'] text-white tracking-wide">
              ADMINISTRATION CONSOLE
            </h1>
            <p className="text-xs sm:text-sm font-mono text-slate-400 mt-1 max-w-3xl">
              Inspect all registered &amp; guest site users, authentication metadata, and created character sheets and operative squads.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto shrink-0">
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

        {cleanupNotice && (
          <div
            aria-live="polite"
            className="mt-4 px-4 py-2.5 bg-emerald-950/40 border border-emerald-600/50 rounded-xl text-xs font-mono text-emerald-300"
          >
            {cleanupNotice}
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
              <span>ACTIVE CREATORS</span>
              <Award className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black font-['Orbitron'] text-white mt-1">
              {stats.usersWithRecords}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-1">
              Users with saved records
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
        </div>

        {/* Navigation Sub-Tabs & Search Bar */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('users')}
              className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center space-x-2 transition cursor-pointer ${
                activeView === 'users'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-[#111726] text-slate-300 hover:text-cyan-300 border border-slate-800'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>USERS &amp; RECORDS ({users.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('characters')}
              className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center space-x-2 transition cursor-pointer ${
                activeView === 'characters'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-[#111726] text-slate-300 hover:text-cyan-300 border border-slate-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>ALL CHARACTERS ({characters.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('teams')}
              className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center space-x-2 transition cursor-pointer ${
                activeView === 'teams'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-[#111726] text-slate-300 hover:text-cyan-300 border border-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>ALL TEAMS ({teams.length})</span>
            </button>
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search users, emails, UIDs, characters, or teams..."
              className="w-full bg-[#070a12] border border-slate-800 focus:border-cyan-500/60 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none font-mono"
            />
          </div>
        </div>
      </div>

      {/* Loading & Error Indicators */}
      {loading && (
        <div className="p-12 text-center font-mono text-cyan-400 animate-pulse bg-[#0f1422] border border-cyan-500/20 rounded-2xl">
          SYNCHRONIZING SITE USER DIRECTORY &amp; CLOUD RECORDS...
        </div>
      )}

      {error && (
        <div className="p-6 text-center font-mono text-rose-400 bg-rose-950/20 border border-rose-800/50 rounded-2xl text-xs">
          {error}
        </div>
      )}

      {/* VIEW 1: USERS & THEIR CREATED RECORDS */}
      {!loading && activeView === 'users' && (
        <div className="space-y-4">
          {/* Filter Bar */}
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

            <div className="flex items-center space-x-2 text-xs font-mono">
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
                const displayLabel = u.displayName || (u.email ? u.email.split('@')[0] : null) || (u.isGuest ? 'Anonymous Guest' : `Agent ${u.uid.slice(0, 8)}`);

                return (
                  <div
                    key={u.uid}
                    className="bg-[#0b0f19] border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden transition shadow-lg"
                  >
                    {/* User Summary Header Row */}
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

                        {/* User Avatar */}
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
                            {u.providerIds?.map((prov) => (
                              <span
                                key={prov}
                                className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-slate-900 text-slate-400 border border-slate-800"
                              >
                                {prov.replace('.com', '')}
                              </span>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-400 mt-1">
                            {u.email && (
                              <span className="flex items-center space-x-1 text-cyan-300">
                                <Mail className="w-3 h-3" />
                                <span>{u.email}</span>
                              </span>
                            )}
                            <span className="flex items-center space-x-1 text-slate-400" title="Firebase User UID">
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

                      {/* Record Count Badges */}
                      <div className="flex flex-wrap items-center gap-2 pl-8 md:pl-0 shrink-0">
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

                    {/* Expanded User Details & Created Records */}
                    {isExpanded && (
                      <div className="border-t border-slate-800/90 bg-[#070a12] p-4 sm:p-6 space-y-6">
                        {/* User Info Metadata Grid */}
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
                              <span className="text-slate-500 block text-[10px]">AUTH PROVIDERS</span>
                              <span className="text-slate-200">
                                {u.providerIds?.length > 0
                                  ? u.providerIds.join(', ')
                                  : u.isGuest
                                  ? 'anonymous'
                                  : 'firestore-record'}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[10px]">ACCOUNT CREATED / FIRST SEEN</span>
                              <span className="text-slate-200">{formatDateTime(u.createdAt)}</span>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[10px]">LAST SIGN-IN / ACTIVITY</span>
                              <span className="text-slate-200">{formatDateTime(u.lastActiveAt)}</span>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[10px]">EMAIL VERIFIED</span>
                              <span className="text-slate-200">{u.emailVerified ? 'Yes' : 'No'}</span>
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

                                      {/* Stat mini-row */}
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

                        {/* Created / Joined Teams */}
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
                                        <span className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-slate-900 text-slate-400 border border-slate-800 uppercase">
                                          {team.isPublic ? 'PUBLIC' : 'PRIVATE'}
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
                                      <p className="text-[10px] font-mono text-slate-500 mt-1">
                                        {(team.members || []).length} Operative{(team.members || []).length === 1 ? '' : 's'} • Formed: {team.formationDate || formatDateTime(team.createdAtIso)}
                                      </p>
                                    </div>

                                    <div className="flex items-center space-x-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          navigate(`/teams/${team.id}`);
                                        }}
                                        className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center space-x-1"
                                      >
                                        <span>Open</span>
                                        <ExternalLink className="w-3 h-3" />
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

      {/* VIEW 2: ALL CHARACTERS MASTER LIST */}
      {!loading && activeView === 'characters' && (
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
      )}

      {/* VIEW 3: ALL TEAMS MASTER LIST */}
      {!loading && activeView === 'teams' && (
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
      )}
    </div>
  );
}
