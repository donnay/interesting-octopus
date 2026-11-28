import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import {
  getTeamById,
  getUserTeams,
  getPublicTeams,
  createTeam,
  updateTeamDetails,
  updateTeamImage,
  addCharacterToTeam,
  updateTeamMemberControl,
  removeCharacterFromTeam,
  inviteUserToTeam,
  cancelInvitation,
  transferTeamOwnership,
  deleteTeam,
  buildTeamGroupPhotoPrompt
} from '../services/teamService';
import { getCharacters, getUniverseCharacters, resolveFullCharacterById } from '../services/characterService';
import { hydrateCharacter } from '../data/chargenRules';
import { AIPC_DOCTRINES, AIPC_DOCTRINE_MAP } from '../data/aipcDoctrines';
import { trackEvent } from '../utils/analytics';
import { generateGeminiNanoBananaPortrait, getStoredGeminiApiKey } from '../services/geminiService';
import { optimizeImageForStorage } from '../utils/imageOptimizer';
import { MarkdownRenderer } from './MarkdownRenderer';
import GeminiKeyModal from './GeminiKeyModal';
import {
  Users,
  UserPlus,
  UserMinus,
  Bot,
  Camera,
  Upload,
  Calendar,
  FileText,
  Globe,
  Lock,
  Shield,
  Trash2,
  Edit3,
  RefreshCw,
  Eye,
  Sparkles,
  ExternalLink,
  Check,
  X,
  Target,
  Crown,
  Key,
  Plus,
  Share2,
  Copy,
  AlertCircle,
  Maximize2
} from 'lucide-react';

export default function TeamsDirectory({ onSelectCharacter, initialTeamId, initialView }) {
  const { user } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState(initialView === 'my' ? 'my' : 'all'); // 'all' (Universe) or 'my' (User's teams)
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTeam, setSelectedTeam] = useState(null);

  useEffect(() => {
    if (initialView === 'my') {
      setActiveSubTab('my');
    } else if (initialView === 'all') {
      setActiveSubTab('all');
    }
  }, [initialView]);

  // Load team directly if initialTeamId or URL parameter ?teamId=... is provided
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const targetTeamId = initialTeamId || params.get('teamId');
    if (targetTeamId) {
      getTeamById(targetTeamId)
        .then((t) => {
          if (t) setSelectedTeam(t);
        })
        .catch((err) => console.error('Error fetching initial team:', err));
    }
  }, [initialTeamId]);

  // User's own characters for joining/forming teams
  const [userCharacters, setUserCharacters] = useState([]);

  // Create Team Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPurpose, setNewPurpose] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedInitialCharId, setSelectedInitialCharId] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Edit Team Details State
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPurpose, setEditPurpose] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [notesTab, setNotesTab] = useState('write'); // 'write' or 'preview'
  const [isSavingDetails, setIsSavingDetails] = useState(false);

  // Group Photo Regeneration / Upload State
  const fileInputRef = useRef(null);
  const [isRegeneratingPhoto, setIsRegeneratingPhoto] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoStatus, setPhotoStatus] = useState('');
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [isFullImageOpen, setIsFullImageOpen] = useState(false);

  // Add Member Modal / Selection
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [addMemberTab, setAddMemberTab] = useState('vault'); // 'vault' | 'recruit_aipc'
  const [memberCharToAdd, setMemberCharToAdd] = useState('');
  const [addMemberControlMode, setAddMemberControlMode] = useState('pc');
  const [addMemberDoctrine, setAddMemberDoctrine] = useState('balanced');
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [addMemberError, setAddMemberError] = useState('');
  const [publicAiPcPool, setPublicAiPcPool] = useState([]);
  const [loadingAiPcPool, setLoadingAiPcPool] = useState(false);
  const [aiPcSearchQuery, setAiPcSearchQuery] = useState('');

  // Invite User Modal
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteStatus, setInviteStatus] = useState('');

  // Transfer Ownership Modal
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferTargetEmail, setTransferTargetEmail] = useState('');
  const [transferTargetUid, setTransferTargetUid] = useState('');

  // Copy status
  const [copyStatus, setCopyStatus] = useState('');
  const [loadingOperativeId, setLoadingOperativeId] = useState(null);

  // Superuser / Admin Check (@theengine.com or kevindclarke@gmail.com)
  const isEngineAdmin = Boolean(
    user && user.email && (
      user.email.toLowerCase().endsWith('@theengine.com') ||
      user.email.toLowerCase() === 'kevindclarke@gmail.com'
    )
  );

  const isOwner = Boolean(
    selectedTeam && user && selectedTeam.ownerId === user.uid
  );

  const isMember = Boolean(
    selectedTeam && user && (selectedTeam.userIds || []).includes(user.uid)
  );

  // Permissions
  const canEditTeam = Boolean(isOwner || isEngineAdmin);
  const canManageMembers = Boolean(isOwner || isEngineAdmin);
  const canDeleteTeam = Boolean(isOwner || isEngineAdmin);
  const canTransferOwnership = Boolean(isOwner || isEngineAdmin);

  // Fetch teams based on active tab
  const fetchTeams = async () => {
    setLoading(true);
    setError('');
    try {
      if (activeSubTab === 'my') {
        if (user) {
          const userT = await getUserTeams(user.uid);
          setTeams(userT);
        } else {
          setTeams([]);
        }
      } else {
        const pubT = await getPublicTeams(50);
        setTeams(pubT);
      }
    } catch (err) {
      console.error('Failed to fetch teams:', err);
      setError('Unable to load teams at this time.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeams();
  }, [activeSubTab, user]);

  // Fetch user characters for adding to teams
  useEffect(() => {
    if (user) {
      getCharacters(user.uid)
        .then(chars => setUserCharacters(chars))
        .catch(err => console.error('Error fetching user characters for teams:', err));
    } else {
      setUserCharacters([]);
    }
  }, [user]);

  // Handle Form New Team
  const handleCreateTeam = async (e) => {
    e.preventDefault();
    if (!user) return;
    if (!newName.trim()) {
      alert('Please provide a team name.');
      return;
    }

    setIsCreating(true);
    try {
      const initialChar = userCharacters.find(c => c.id === selectedInitialCharId) || null;
      const created = await createTeam(user, {
        name: newName,
        purpose: newPurpose,
        notes: newNotes,
        formationDate: newDate,
        initialCharacter: initialChar
      });

      setTeams(prev => [created, ...prev]);
      setSelectedTeam(created);
      trackEvent('squad_create', {
        engine_module: 'teams',
        has_initial_character: Boolean(initialChar)
      });
      setIsCreateOpen(false);
      setNewName('');
      setNewPurpose('');
      setNewNotes('');
      setSelectedInitialCharId('');
    } catch (err) {
      console.error('Failed to create team:', err);
      alert(`Could not create team: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  // Open Edit Mode for Selected Team
  const handleStartEdit = () => {
    if (!selectedTeam) return;
    setEditName(selectedTeam.name || '');
    setEditPurpose(selectedTeam.purpose || '');
    setEditDate(selectedTeam.formationDate || '');
    setEditNotes(selectedTeam.notes || '');
    setIsEditingDetails(true);
  };

  // Save Team Details
  const handleSaveDetails = async () => {
    if (!selectedTeam) return;
    setIsSavingDetails(true);
    try {
      await updateTeamDetails(selectedTeam.id, {
        name: editName.trim(),
        purpose: editPurpose.trim(),
        formationDate: editDate.trim(),
        notes: editNotes.trim()
      });

      const updated = {
        ...selectedTeam,
        name: editName.trim(),
        purpose: editPurpose.trim(),
        formationDate: editDate.trim(),
        notes: editNotes.trim()
      };

      setSelectedTeam(updated);
      setTeams(prev => prev.map(t => t.id === updated.id ? updated : t));
      setIsEditingDetails(false);
    } catch (err) {
      console.error('Failed to update team details:', err);
      alert(`Could not save team details: ${err.message}`);
    } finally {
      setIsSavingDetails(false);
    }
  };

  // Toggle Team Public / Universal Visibility
  const handleToggleUniversal = async () => {
    if (!selectedTeam || !canEditTeam) return;
    const nextPublic = !selectedTeam.isPublic;
    try {
      await updateTeamDetails(selectedTeam.id, { isPublic: nextPublic });
      const updated = { ...selectedTeam, isPublic: nextPublic };
      setSelectedTeam(updated);
      setTeams(prev => prev.map(t => t.id === updated.id ? updated : t));
    } catch (err) {
      console.error('Failed to toggle team visibility:', err);
      alert(`Could not update team visibility: ${err.message}`);
    }
  };

  // Refresh Vault characters & public aiPC companions when Add/Recruit modal opens
  useEffect(() => {
    if (!isAddMemberOpen) return;
    setAddMemberError('');
    if (user?.uid) {
      getCharacters(user.uid, { forceRefresh: true })
        .then((chars) => setUserCharacters(chars))
        .catch((err) => console.warn('Could not refresh user characters:', err));
    }
    setLoadingAiPcPool(true);
    getUniverseCharacters(100)
      .then((chars) => {
        const eligible = (chars || [])
          .map((c) => hydrateCharacter(c))
          .filter((c) => c.controlMode === 'aiPC' && (!user || c.authorId !== user.uid));
        setPublicAiPcPool(eligible);
      })
      .catch((err) => console.warn('Could not load public aiPC pool:', err))
      .finally(() => setLoadingAiPcPool(false));
  }, [isAddMemberOpen, user?.uid]);

  // Add Character to Team (Vault character or Recruited Public aiPC)
  const handleAddMember = async (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (isAddingMember) return;
    setAddMemberError('');

    if (!selectedTeam || !user) {
      setAddMemberError('Please sign in and select a squad before assigning an operative.');
      return;
    }
    if (!memberCharToAdd) {
      setAddMemberError('Please choose an operative from the dropdown first.');
      return;
    }

    const isRecruitingPublic = addMemberTab === 'recruit_aipc';
    const targetId = String(memberCharToAdd);
    const char = isRecruitingPublic
      ? publicAiPcPool.find((c) => String(c.id || c.characterId) === targetId)
      : userCharacters.find((c) => String(c.id || c.characterId) === targetId);

    if (!char) {
      setAddMemberError('Selected operative could not be resolved. Please re-select from the list.');
      return;
    }

    setIsAddingMember(true);
    try {
      const charDoctrine = char.aiDoctrine || char.vitals?.aiDoctrine || 'balanced';
      const charPersona = char.aiPersona ?? char.vitals?.aiPersona ?? '';
      const updatedMembers = await addCharacterToTeam(selectedTeam.id, user, char, {
        currentTeam: selectedTeam,
        isRecruitedAiPc: isRecruitingPublic,
        controlMode: isRecruitingPublic ? 'aiPC' : addMemberControlMode,
        aiDoctrine: addMemberDoctrine || charDoctrine,
        aiPersona: charPersona
      });
      const updated = {
        ...selectedTeam,
        members: updatedMembers,
        memberIds: updatedMembers.map((m) => m.characterId),
        userIds: Array.from(new Set([...(selectedTeam.userIds || []), user.uid]))
      };
      setSelectedTeam(updated);
      setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      trackEvent('squad_assign_member', {
        engine_module: 'teams',
        control_mode: isRecruitingPublic ? 'aiPC' : addMemberControlMode,
        ai_doctrine: addMemberDoctrine || charDoctrine,
        is_recruited_aipc: Boolean(isRecruitingPublic)
      });
      setIsAddMemberOpen(false);
      setMemberCharToAdd('');
      setAddMemberError('');
    } catch (err) {
      console.error('Failed to add character to team:', err);
      setAddMemberError(err?.message || 'Unable to assign operative to squad.');
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleToggleMemberControlMode = async (member) => {
    if (!selectedTeam || !user || member.isRecruitedAiPc) return;
    const nextMode = member.controlMode === 'aiPC' ? 'pc' : 'aiPC';
    try {
      const updatedMembers = await updateTeamMemberControl(selectedTeam.id, member.characterId, {
        controlMode: nextMode,
        aiDoctrine: member.aiDoctrine || 'balanced',
        aiPersona: member.aiPersona || ''
      });
      const updated = { ...selectedTeam, members: updatedMembers };
      setSelectedTeam(updated);
      setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      trackEvent('squad_member_control_update', {
        engine_module: 'teams',
        control_mode: nextMode,
        ai_doctrine: member.aiDoctrine || 'balanced'
      });
    } catch (err) {
      console.error('Failed to toggle member control mode:', err);
      alert(err.message);
    }
  };

  const handleChangeMemberDoctrine = async (member, nextDoctrine) => {
    if (!selectedTeam || !user) return;
    try {
      const updatedMembers = await updateTeamMemberControl(selectedTeam.id, member.characterId, {
        controlMode: member.controlMode === 'aiPC' ? 'aiPC' : 'pc',
        aiDoctrine: nextDoctrine,
        aiPersona: member.aiPersona || ''
      });
      const updated = { ...selectedTeam, members: updatedMembers };
      setSelectedTeam(updated);
      setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      trackEvent('squad_member_control_update', {
        engine_module: 'teams',
        control_mode: member.controlMode === 'aiPC' ? 'aiPC' : 'pc',
        ai_doctrine: nextDoctrine
      });
    } catch (err) {
      console.error('Failed to update aiPC doctrine on squad:', err);
    }
  };

  // Remove Character from Team (Owner/Admin or self-leave)
  const handleRemoveMember = async (characterId, memberUserId) => {
    if (!selectedTeam || !user) return;
    const isSelf = memberUserId === user.uid;
    if (!isSelf && !canManageMembers) {
      alert('Only the Team Owner or an Admin can dismiss other operatives.');
      return;
    }

    const confirmMsg = isSelf
      ? 'Are you sure you want to withdraw this character from the team?'
      : 'Are you sure you want to remove this operative from the roster?';
    if (!confirm(confirmMsg)) return;

    try {
      const updatedMembers = await removeCharacterFromTeam(selectedTeam.id, characterId);
      const updated = {
        ...selectedTeam,
        members: updatedMembers,
        memberIds: updatedMembers.map(m => m.characterId)
      };
      setSelectedTeam(updated);
      setTeams(prev => prev.map(t => t.id === updated.id ? updated : t));
    } catch (err) {
      console.error('Failed to remove character from team:', err);
      alert(`Could not remove member: ${err.message}`);
    }
  };

  // Send Team Invitation
  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!selectedTeam || !user || !inviteEmail.trim()) return;

    setInviteStatus('Transmitting invitation...');
    try {
      const newInv = await inviteUserToTeam(selectedTeam.id, user, inviteEmail.trim());
      const updated = {
        ...selectedTeam,
        invitations: [...(selectedTeam.invitations || []), newInv]
      };
      setSelectedTeam(updated);
      setTeams(prev => prev.map(t => t.id === updated.id ? updated : t));
      setInviteStatus(`Invitation successfully transmitted to ${inviteEmail.trim()}!`);
      setInviteEmail('');
      setTimeout(() => {
        setIsInviteOpen(false);
        setInviteStatus('');
      }, 2000);
    } catch (err) {
      console.error('Invite error:', err);
      setInviteStatus(`Error: ${err.message}`);
    }
  };

  // Cancel Invitation
  const handleCancelInvite = async (invId) => {
    if (!selectedTeam || !canManageMembers) return;
    try {
      await cancelInvitation(selectedTeam.id, invId);
      const updated = {
        ...selectedTeam,
        invitations: (selectedTeam.invitations || []).filter(inv => inv.id !== invId)
      };
      setSelectedTeam(updated);
      setTeams(prev => prev.map(t => t.id === updated.id ? updated : t));
    } catch (err) {
      console.error('Failed to cancel invite:', err);
    }
  };

  // Transfer Ownership
  const handleTransferOwnership = async (e) => {
    e.preventDefault();
    if (!selectedTeam || !canTransferOwnership) return;
    if (!transferTargetUid.trim()) {
      alert('Please provide the User ID of the new owner.');
      return;
    }

    if (!confirm(`Confirm transferring team ownership to ${transferTargetEmail || transferTargetUid}?`)) return;

    try {
      await transferTeamOwnership(selectedTeam.id, user.uid, transferTargetUid.trim(), transferTargetEmail.trim());
      const updated = {
        ...selectedTeam,
        ownerId: transferTargetUid.trim(),
        ownerEmail: transferTargetEmail.trim()
      };
      setSelectedTeam(updated);
      setTeams(prev => prev.map(t => t.id === updated.id ? updated : t));
      setIsTransferOpen(false);
      alert('Ownership successfully transferred.');
    } catch (err) {
      console.error('Transfer failed:', err);
      alert(`Transfer failed: ${err.message}`);
    }
  };

  // Delete Team
  const handleDeleteTeam = async () => {
    if (!selectedTeam || !canDeleteTeam) return;
    if (!confirm(`Are you sure you want to permanently disband and delete the team "${selectedTeam.name}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await deleteTeam(selectedTeam.id);
      setTeams(prev => prev.filter(t => t.id !== selectedTeam.id));
      setSelectedTeam(null);
    } catch (err) {
      console.error('Failed to delete team:', err);
      alert(`Could not delete team: ${err.message}`);
    }
  };

  // AI Group Photo Generation (Gemini Nano Banana)
  const handleRegenGroupPhoto = async () => {
    if (!selectedTeam) return;
    const storedKey = getStoredGeminiApiKey();
    if (!storedKey) {
      setIsKeyModalOpen(true);
      return;
    }

    setIsRegeneratingPhoto(true);
    setPhotoStatus('Synthesizing cinematic group photo with Gemini Nano Banana...');

    try {
      const members = selectedTeam.members || [];
      const prompt = buildTeamGroupPhotoPrompt(selectedTeam, members);

      // Derive deterministic seed from member portrait seeds if available for group consistency
      const memberSeeds = members.map(m => m.portraitSeed).filter(s => typeof s === 'number');
      let teamSeed = null;
      if (memberSeeds.length > 0) {
        teamSeed = memberSeeds.reduce((acc, curr) => (acc ^ curr) >>> 0, 0) || memberSeeds[0];
      }

      const result = await generateGeminiNanoBananaPortrait(prompt, storedKey, teamSeed);
      const rawBase64 = typeof result === 'object' && result.imageUrl ? result.imageUrl : result;
      const optimized = await optimizeImageForStorage(rawBase64);

      await updateTeamImage(selectedTeam.id, optimized);
      const updated = { ...selectedTeam, imageUrl: optimized };
      setSelectedTeam(updated);
      setTeams(prev => prev.map(t => t.id === updated.id ? updated : t));
      setPhotoStatus('🍌 Group photo successfully synthesized and stored!');
    } catch (err) {
      console.error('Group photo regen failed:', err);
      if (err.message && (err.message.includes('402') || err.message.includes('Prepayment') || err.message.includes('credits') || err.message.includes('API key'))) {
        setPhotoStatus(`API Notice: ${err.message}`);
        setIsKeyModalOpen(true);
      } else {
        setPhotoStatus(`Notice: ${err.message || 'Error occurred'}`);
      }
    } finally {
      setIsRegeneratingPhoto(false);
      setTimeout(() => setPhotoStatus(''), 6000);
    }
  };

  // Upload Custom Group Image
  const handleCustomImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTeam) return;

    setIsUploadingPhoto(true);
    setPhotoStatus('Optimizing and uploading image...');
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const base64 = event.target.result;
          const optimized = await optimizeImageForStorage(base64);
          await updateTeamImage(selectedTeam.id, optimized);
          const updated = { ...selectedTeam, imageUrl: optimized };
          setSelectedTeam(updated);
          setTeams(prev => prev.map(t => t.id === updated.id ? updated : t));
          setPhotoStatus('Team image updated successfully!');
        } catch (err) {
          console.error('Failed to save uploaded image:', err);
          setPhotoStatus('Failed to optimize image.');
        } finally {
          setIsUploadingPhoto(false);
          setTimeout(() => setPhotoStatus(''), 4000);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error('File read error:', err);
      setIsUploadingPhoto(false);
    }
  };

  // Share Team URL
  const handleShareTeam = async () => {
    if (!selectedTeam) return;
    trackEvent('squad_share', { engine_module: 'teams' });
    const shareUrl = `${window.location.origin}/share/team/${selectedTeam.id}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopyStatus('Copied share link!');
      } else {
        window.prompt('Team URL:', shareUrl);
        setCopyStatus('Ready!');
      }
    } catch (err) {
      setCopyStatus('Link copied');
    } finally {
      setTimeout(() => setCopyStatus(''), 3000);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Banner */}
      <div className="bg-[#0b0f19] border border-cyan-500/40 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-widest mb-1.5">
              <Users className="w-4 h-4 text-cyan-400" />
              <span>Genesis TTRPG • Operative Taskforces & Squads</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black font-['Orbitron'] text-white tracking-wider flex items-center space-x-3">
              <span>CHARACTER TEAMS</span>
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-cyan-950/80 border border-cyan-500/40 text-cyan-300">
                Squad Registry
              </span>
            </h2>
            <p className="text-slate-400 text-sm mt-1 max-w-2xl">
              Assemble crews, bounty hunter taskforces, and exploration units. Form multi-character teams with shared dossiers, group AI portraits, and cooperative character sheet access.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            {user ? (
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="px-4 py-2.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-black font-bold font-mono text-xs uppercase rounded-xl transition flex items-center space-x-2 shadow-lg shadow-cyan-950/50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Form New Team</span>
              </button>
            ) : (
              <div className="text-xs font-mono text-slate-500 italic">
                Sign in to form or join teams
              </div>
            )}
          </div>
        </div>

        {/* Directory Sub-Tabs */}
        <div className="flex items-center space-x-2 mt-6 pt-4 border-t border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('all');
              setSelectedTeam(null);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold uppercase transition flex items-center space-x-1.5 cursor-pointer ${activeSubTab === 'all'
              ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/50'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
              }`}
          >
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
            <span>Universal Teams</span>
          </button>

          {user && (
            <button
              type="button"
              onClick={() => {
                setActiveSubTab('my');
                setSelectedTeam(null);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold uppercase transition flex items-center space-x-1.5 cursor-pointer ${activeSubTab === 'my'
                ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/50'
                : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                }`}
            >
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span>My Teams</span>
            </button>
          )}

          <button
            type="button"
            onClick={fetchTeams}
            disabled={loading}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition ml-auto"
            title="Refresh Teams List"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Layout: Selected Team View OR Team Cards Grid */}
      {selectedTeam ? (
        /* ===============================================================
           DETAIL VIEW: SELECTED TEAM
           =============================================================== */
        <div className="bg-[#0b0f19] border border-cyan-500/30 rounded-2xl p-6 sm:p-8 space-y-8 shadow-2xl relative animate-fadeIn">
          {/* Top Bar: Back, Share, Visibility & Admin Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <button
              type="button"
              onClick={() => setSelectedTeam(null)}
              className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center space-x-1.5 transition cursor-pointer self-start"
            >
              <span>← Back to Teams Roster</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {/* Copy Share Link */}
              <button
                type="button"
                onClick={handleShareTeam}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono rounded-lg transition flex items-center space-x-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>{copyStatus || 'Share Link'}</span>
              </button>

              {/* Universal Visibility Toggle (Owner / Admin) */}
              {canEditTeam && (
                <button
                  type="button"
                  onClick={handleToggleUniversal}
                  className={`px-3 py-1.5 border text-xs font-mono rounded-lg transition flex items-center space-x-1.5 cursor-pointer ${selectedTeam.isPublic
                    ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/80'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  title={selectedTeam.isPublic ? 'Publicly listed in Universal Teams' : 'Private Team (click to make Universal)'}
                >
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{selectedTeam.isPublic ? 'Universal Team' : 'Make Universal'}</span>
                </button>
              )}

              {/* Invite User to Team (Owner / Admin) */}
              {canManageMembers && (
                <button
                  type="button"
                  onClick={() => setIsInviteOpen(true)}
                  className="px-3 py-1.5 bg-[#121828] hover:bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 text-xs font-mono rounded-lg transition flex items-center space-x-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Invite Player</span>
                </button>
              )}

              {/* Transfer Ownership (Owner / Admin) */}
              {canTransferOwnership && (
                <button
                  type="button"
                  onClick={() => setIsTransferOpen(true)}
                  className="px-3 py-1.5 bg-[#121828] hover:bg-amber-950/80 border border-amber-500/40 text-amber-300 text-xs font-mono rounded-lg transition flex items-center space-x-1.5 cursor-pointer"
                  title="Transfer Team Ownership"
                >
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                  <span>Transfer Owner</span>
                </button>
              )}

              {/* Disband / Delete Team (Creator / Admin) */}
              {canDeleteTeam && (
                <button
                  type="button"
                  onClick={handleDeleteTeam}
                  className="px-3 py-1.5 bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-mono rounded-lg transition flex items-center space-x-1.5 cursor-pointer"
                  title="Disband Team"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>Disband</span>
                </button>
              )}
            </div>
          </div>

          {/* Team Profile Banner & Group Photo */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Group Picture & Synthesis Controls */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div
                onClick={() => setIsFullImageOpen(true)}
                className="w-full max-w-sm aspect-[4/3] rounded-2xl overflow-hidden bg-slate-950 border-2 border-cyan-500/50 hover:border-cyan-400 relative shadow-2xl group cursor-pointer transition-all duration-300 hover:scale-[1.02]"
                title="Click to view full size image"
              >
                <img
                  src={selectedTeam.imageUrl || '/images/Genesislogo1.webp'}
                  alt={selectedTeam.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  onError={(e) => {
                    e.target.src = '/images/Genesislogo1.webp';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

                {/* Hover Cue */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-cyan-300 font-mono text-xs backdrop-blur-[2px]">
                  <Maximize2 className="w-8 h-8 mb-1.5 drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
                  <span className="font-bold tracking-wider uppercase text-[11px] bg-black/70 px-2.5 py-1 rounded border border-cyan-500/40 shadow-lg">Click to Enlarge</span>
                </div>

                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-cyan-300 pointer-events-none">
                  <span className="bg-black/70 px-2 py-0.5 rounded border border-cyan-500/30">
                    {selectedTeam.imageUrl ? '🍌 Team Group Portrait' : 'Genesis Insignia'}
                  </span>
                  <span className="text-slate-400">
                    {selectedTeam.members?.length || 0} Operatives
                  </span>
                </div>
              </div>

              {/* Group Photo Action Buttons */}
              {canEditTeam && (
                <div className="w-full max-w-sm mt-3 space-y-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleCustomImageUpload}
                    accept="image/png, image/jpeg, image/webp"
                    className="hidden"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingPhoto || isRegeneratingPhoto}
                      className="px-3 py-2 bg-[#121828] hover:bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 rounded-xl text-xs font-mono font-bold uppercase transition flex items-center justify-center space-x-1.5 cursor-pointer shadow-md disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{isUploadingPhoto ? 'Uploading...' : 'Upload Art'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRegenGroupPhoto}
                      disabled={isUploadingPhoto || isRegeneratingPhoto}
                      className="px-3 py-2 bg-gradient-to-r from-amber-950/80 to-[#121828] hover:from-amber-900 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-mono font-bold uppercase transition flex items-center justify-center space-x-1.5 cursor-pointer shadow-md disabled:opacity-50"
                      title="Synthesize Group Photo via Google Gemini Nano Banana"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${isRegeneratingPhoto ? 'animate-spin' : ''}`} />
                      <span>{isRegeneratingPhoto ? 'Synthesizing...' : 'Group Pic 🍌'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between px-1 text-[10px] font-mono text-slate-400">
                    <span className="flex items-center space-x-1">
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <span>Nano Banana Operative Synthesis</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsKeyModalOpen(true)}
                      className="text-amber-400 hover:text-amber-300 underline flex items-center space-x-1 cursor-pointer"
                    >
                      <Key className="w-2.5 h-2.5" />
                      <span>API Key</span>
                    </button>
                  </div>

                  {photoStatus && (
                    <div className="text-[11px] font-mono text-center text-amber-300 animate-fadeIn bg-slate-950/90 p-2 rounded-lg border border-amber-500/40">
                      {photoStatus}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Column: Team Metadata, Purpose, & Notes */}
            <div className="lg:col-span-7 space-y-5">
              {!isEditingDetails ? (
                /* Static Display Mode */
                <div className="space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-2xl sm:text-3xl font-black font-['Orbitron'] text-white tracking-wide">
                        {selectedTeam.name}
                      </h3>
                      <div className="flex items-center space-x-4 text-xs font-mono text-slate-400 mt-1">
                        <span className="flex items-center space-x-1 text-cyan-400">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Formed: {selectedTeam.formationDate || 'Unknown'}</span>
                        </span>
                        <span>•</span>
                        <span className="text-slate-400">
                          Leader: <strong className="text-slate-200">{selectedTeam.ownerEmail || selectedTeam.ownerId}</strong>
                        </span>
                      </div>
                    </div>

                    {canEditTeam && (
                      <button
                        type="button"
                        onClick={handleStartEdit}
                        className="px-3 py-1.5 bg-[#121828] hover:bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 rounded-lg text-xs font-mono flex items-center space-x-1.5 transition cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Details</span>
                      </button>
                    )}
                  </div>

                  {/* Purpose Box */}
                  <div className="bg-[#111726]/80 border border-slate-800 rounded-xl p-4">
                    <div className="flex items-center space-x-1.5 text-xs font-mono text-amber-400 uppercase tracking-wider mb-1">
                      <Target className="w-3.5 h-3.5" />
                      <span>Mission Profile & Purpose</span>
                    </div>
                    <p className="text-slate-300 text-sm leading-relaxed">
                      {selectedTeam.purpose || 'No official mission profile designated.'}
                    </p>
                  </div>

                  {/* Notes / Dossier Box */}
                  <div className="bg-[#111726]/80 border border-slate-800 rounded-xl p-4">
                    <div className="flex items-center space-x-1.5 text-xs font-mono text-cyan-400 uppercase tracking-wider mb-2">
                      <FileText className="w-3.5 h-3.5" />
                      <span>Operational Notes & Team Dossier</span>
                    </div>
                    {selectedTeam.notes ? (
                      <MarkdownRenderer content={selectedTeam.notes} />
                    ) : (
                      <p className="text-slate-500 text-sm italic">
                        No operational notes recorded for this team.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                /* Edit Mode */
                <div className="space-y-4 bg-[#111726]/90 border border-cyan-500/40 rounded-xl p-4 animate-fadeIn">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-mono text-cyan-400 font-bold uppercase">
                      Edit Team Records
                    </span>
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={handleSaveDetails}
                        disabled={isSavingDetails}
                        className="px-3 py-1 bg-gradient-to-r from-cyan-600 to-blue-600 text-black font-bold text-xs font-mono rounded-lg transition"
                      >
                        {isSavingDetails ? 'Saving...' : 'Save Changes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingDetails(false)}
                        className="px-2.5 py-1 bg-slate-900 border border-slate-700 text-slate-400 text-xs font-mono rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-mono text-slate-400 block mb-1">Team Name</label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono text-sm focus:border-cyan-400"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-mono text-slate-400 block mb-1">Formation Date</label>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono text-sm focus:border-cyan-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-mono text-slate-400 block mb-1">Purpose / Mission</label>
                    <textarea
                      value={editPurpose}
                      onChange={(e) => setEditPurpose(e.target.value)}
                      rows={2}
                      className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono text-sm focus:border-cyan-400"
                      placeholder="Mission statement or squad purpose..."
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-mono text-slate-400">Team Dossier / Notes (Markdown supported)</label>
                      <div className="flex space-x-1 text-xs font-mono">
                        <button
                          type="button"
                          onClick={() => setNotesTab('write')}
                          className={`px-2 py-0.5 rounded ${notesTab === 'write' ? 'bg-cyan-950 text-cyan-300' : 'text-slate-500'}`}
                        >
                          Write
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotesTab('preview')}
                          className={`px-2 py-0.5 rounded ${notesTab === 'preview' ? 'bg-cyan-950 text-cyan-300' : 'text-slate-500'}`}
                        >
                          Preview
                        </button>
                      </div>
                    </div>
                    {notesTab === 'write' ? (
                      <textarea
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        rows={6}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono text-xs focus:border-cyan-400 leading-relaxed"
                        placeholder="Detailed squad history, protocols, starship assignments..."
                      />
                    ) : (
                      <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg min-h-[120px]">
                        <MarkdownRenderer content={editNotes || '*No content to preview*'} />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Operatives Roster Section */}
          <div className="space-y-4 pt-6 border-t border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-lg font-black font-['Orbitron'] text-white tracking-wider flex items-center space-x-2">
                  <Shield className="w-5 h-5 text-cyan-400" />
                  <span>OPERATIVE ROSTER</span>
                  <span className="text-xs font-mono text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded-full border border-cyan-500/40">
                    {selectedTeam.members?.length || 0}
                  </span>
                </h4>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  All team members can inspect and review fellow operatives' character sheets.
                </p>
              </div>

              {/* Add Operative & Recruit aiPC Buttons */}
              {user && (canManageMembers || isMember) && (
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setAddMemberTab('vault');
                      setMemberCharToAdd('');
                      setAddMemberError('');
                      setIsAddMemberOpen(true);
                    }}
                    className="px-3.5 py-1.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 text-black font-bold font-mono text-xs uppercase rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add My Character</span>
                  </button>
                  {canManageMembers && (
                    <button
                      type="button"
                      onClick={() => {
                        setAddMemberTab('recruit_aipc');
                        setMemberCharToAdd('');
                        setAddMemberError('');
                        setIsAddMemberOpen(true);
                      }}
                      className="px-3.5 py-1.5 bg-fuchsia-950/80 hover:bg-fuchsia-900/80 border border-fuchsia-500/50 text-fuchsia-200 font-bold font-mono text-xs uppercase rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
                      <span>Recruit aiPC</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Operatives Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(selectedTeam.members || []).map((m) => {
                const isUserChar = user && m.userId === user.uid && !m.isRecruitedAiPc;
                const canRemoveThis = Boolean(isUserChar || canManageMembers);
                const canToggleMode = Boolean((isUserChar || canManageMembers) && !m.isRecruitedAiPc);
                const isMemberAiPc = m.controlMode === 'aiPC' || m.isRecruitedAiPc;

                return (
                  <div
                    key={m.characterId}
                    className={`bg-[#111726]/90 border rounded-xl p-4 flex items-start space-x-3.5 transition group ${isMemberAiPc
                      ? 'border-fuchsia-500/40 hover:border-fuchsia-400/70'
                      : 'border-slate-800 hover:border-cyan-500/40'
                      }`}
                  >
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-950 border border-cyan-500/30 shrink-0">
                      <img
                        src={m.imageUrl || '/images/Genesislogo1.webp'}
                        alt={m.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.target.src = '/images/Genesislogo1.webp';
                        }}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h5 className="font-bold text-white text-sm truncate font-['Orbitron'] group-hover:text-cyan-300">
                          {m.name}
                        </h5>
                        {isMemberAiPc ? (
                          <span
                            className="px-1.5 py-0.5 text-[9px] font-mono font-bold rounded bg-fuchsia-950/90 text-fuchsia-300 border border-fuchsia-500/50 inline-flex items-center gap-1 shrink-0"
                            title={
                              m.isRecruitedAiPc
                                ? 'Recruited Public AI GM Companion (session-scoped state)'
                                : 'AI Game Master Controlled Squad Companion'
                            }
                          >
                            <Bot className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>aiPC</span>
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-cyan-950/80 text-cyan-300 border border-cyan-500/30 shrink-0">
                            PC
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-cyan-400 truncate">
                        {m.raceKey?.toUpperCase()} • {m.occupationName}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
                        {m.isRecruitedAiPc
                          ? `Recruited aiPC • ${AIPC_DOCTRINE_MAP[m.aiDoctrine]?.shortLabel || 'Balanced'}`
                          : `Joined: ${m.joinedAt ? m.joinedAt.split('T')[0] : 'Inception'}`}
                      </p>

                      {(canToggleMode || (isMemberAiPc && (isUserChar || canManageMembers))) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {canToggleMode && (
                            <button
                              type="button"
                              aria-pressed={isMemberAiPc}
                              onClick={() => handleToggleMemberControlMode(m)}
                              className={`px-2 py-0.5 rounded text-[10px] font-mono border transition cursor-pointer ${isMemberAiPc
                                ? 'bg-fuchsia-950/70 border-fuchsia-500/50 text-fuchsia-200 hover:bg-fuchsia-900/70'
                                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-fuchsia-500/40 hover:text-fuchsia-300'
                                }`}
                            >
                              {isMemberAiPc ? 'Switch to PC' : 'Set as aiPC'}
                              <span className="sr-only"> for {m.name}</span>
                            </button>
                          )}

                          {isMemberAiPc && (isUserChar || canManageMembers) && (
                            <div>
                              <label htmlFor={`squad-doc-${m.characterId}`} className="sr-only">
                                Tactical Doctrine for {m.name}
                              </label>
                              <select
                                id={`squad-doc-${m.characterId}`}
                                value={m.aiDoctrine || 'balanced'}
                                onChange={(e) => handleChangeMemberDoctrine(m, e.target.value)}
                                className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-950 border border-fuchsia-500/40 text-fuchsia-200"
                              >
                                {AIPC_DOCTRINES.map((doc) => (
                                  <option key={doc.id} value={doc.id}>
                                    {doc.shortLabel}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-end space-y-1.5 shrink-0">
                      {/* View Character Sheet */}
                      <button
                        type="button"
                        disabled={loadingOperativeId === m.characterId}
                        onClick={async () => {
                          if (loadingOperativeId) return;
                          setLoadingOperativeId(m.characterId);
                          try {
                            const fallbackStub = {
                              id: m.characterId,
                              name: m.name,
                              raceKey: m.raceKey || 'human',
                              sex: m.sex || 'M',
                              imageUrl: m.imageUrl || '',
                              vitals: {
                                occupationName: m.occupationName || 'Operative'
                              }
                            };

                            const charDoc = await resolveFullCharacterById(m.characterId, {
                              userUid: user?.uid,
                              ownerUid: m.userId,
                              fallbackStub
                            });

                            const hydrated = hydrateCharacter(charDoc || fallbackStub);

                            if (onSelectCharacter) {
                              onSelectCharacter(hydrated);
                            } else {
                              window.open(`/share/${m.characterId}`, '_blank');
                            }
                          } catch (err) {
                            console.error('Failed to load operative character sheet:', err);
                            // Fallback to minimal data
                            if (onSelectCharacter) {
                              onSelectCharacter(hydrateCharacter({
                                id: m.characterId,
                                name: m.name,
                                raceKey: m.raceKey || 'human',
                                sex: m.sex || 'M',
                                imageUrl: m.imageUrl || '',
                                vitals: { occupationName: m.occupationName || 'Operative' }
                              }));
                            } else {
                              window.open(`/share/${m.characterId}`, '_blank');
                            }
                          } finally {
                            setLoadingOperativeId(null);
                          }
                        }}
                        className="p-1.5 bg-slate-900 hover:bg-cyan-950 border border-slate-700 text-cyan-400 rounded-lg transition disabled:opacity-50"
                        title="View Operative Character Sheet"
                      >
                        {loadingOperativeId === m.characterId ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {/* Remove / Leave Team */}
                      {canRemoveThis && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(m.characterId, m.userId)}
                          className="p-1.5 bg-slate-900 hover:bg-rose-950 border border-slate-700 hover:border-rose-500 text-slate-400 hover:text-rose-400 rounded-lg transition"
                          title={isUserChar ? 'Leave Team' : 'Dismiss Operative'}
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pending Invitations Tray (Visible to Owner/Admin) */}
            {canManageMembers && (selectedTeam.invitations || []).length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-800/80">
                <span className="text-xs font-mono text-amber-400 uppercase tracking-wider block mb-2">
                  Pending Invitations ({selectedTeam.invitations.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {selectedTeam.invitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="px-3 py-1.5 bg-amber-950/40 border border-amber-500/30 rounded-lg text-xs font-mono text-amber-300 flex items-center space-x-2"
                    >
                      <span>{inv.targetEmail}</span>
                      <button
                        type="button"
                        onClick={() => handleCancelInvite(inv.id)}
                        className="text-amber-400 hover:text-rose-400 transition"
                        title="Cancel Invitation"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ===============================================================
           CARD GRID VIEW: ALL / MY TEAMS
           =============================================================== */
        <div>
          {loading ? (
            <div className="p-12 text-center text-slate-400 font-mono text-sm animate-pulse">
              Querying Genesis squad registry...
            </div>
          ) : error ? (
            <div className="p-8 text-center text-rose-400 font-mono text-sm bg-rose-950/20 border border-rose-500/30 rounded-xl">
              {error}
            </div>
          ) : teams.length === 0 ? (
            <div className="p-12 text-center bg-[#0b0f19] border border-slate-800 rounded-2xl space-y-3">
              <Users className="w-12 h-12 text-slate-600 mx-auto" />
              <h4 className="text-lg font-bold font-['Orbitron'] text-white">
                {activeSubTab === 'my' ? 'No Teams Found in Your Vault' : 'No Universal Teams Registered'}
              </h4>
              <p className="text-xs font-mono text-slate-400 max-w-md mx-auto">
                {activeSubTab === 'my'
                  ? 'You have not formed or joined any character teams yet. Click "Form New Team" above to begin.'
                  : 'Be the first crew to publish a squad into the Genesis Universe directory!'}
              </p>
              {user && (
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(true)}
                  className="mt-2 px-4 py-2 bg-cyan-950 border border-cyan-500/50 text-cyan-300 font-mono text-xs font-bold uppercase rounded-xl hover:bg-cyan-900 transition"
                >
                  Form Team Now
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {teams.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTeam(t)}
                  className="bg-[#0b0f19] border border-cyan-500/20 hover:border-cyan-500/60 rounded-2xl overflow-hidden shadow-xl transition-all duration-300 hover:-translate-y-1 cursor-pointer flex flex-col group"
                >
                  {/* Team Card Header Photo */}
                  <div className="w-full aspect-[16/9] bg-slate-950 relative overflow-hidden">
                    <img
                      src={t.imageUrl || '/images/Genesislogo1.webp'}
                      alt={t.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      onError={(e) => {
                        e.target.src = '/images/Genesislogo1.webp';
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f19] via-transparent to-transparent" />

                    <div className="absolute top-2.5 right-2.5 flex items-center space-x-1.5">
                      {t.isPublic && (
                        <span className="px-2 py-0.5 bg-emerald-950/90 text-emerald-300 border border-emerald-500/50 rounded-md text-[10px] font-mono uppercase font-bold flex items-center space-x-1">
                          <Globe className="w-3 h-3 text-emerald-400" />
                          <span>Universal</span>
                        </span>
                      )}
                    </div>

                    <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-cyan-300">
                      <span className="flex items-center space-x-1">
                        <Users className="w-3 h-3 text-cyan-400" />
                        <span>{t.members?.length || 0} Operatives</span>
                      </span>
                      <span className="text-slate-400 text-[10px]">
                        {t.formationDate ? `Est. ${t.formationDate}` : ''}
                      </span>
                    </div>
                  </div>

                  {/* Team Info */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h4 className="text-lg font-bold font-['Orbitron'] text-white group-hover:text-cyan-300 transition truncate">
                        {t.name}
                      </h4>
                      <p className="text-xs text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                        {t.purpose || 'No designated mission profile.'}
                      </p>
                    </div>

                    {/* Member Avatars Preview */}
                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                      <div className="flex -space-x-2 overflow-hidden">
                        {(t.members || []).slice(0, 4).map((m, idx) => (
                          <div
                            key={idx}
                            className="inline-block h-7 w-7 rounded-full ring-2 ring-[#0b0f19] bg-slate-900 overflow-hidden"
                            title={`${m.name} (${m.raceKey})`}
                          >
                            <img
                              src={m.imageUrl || '/images/Genesislogo1.webp'}
                              alt={m.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ))}
                      </div>

                      <span className="text-xs font-mono text-cyan-400 flex items-center space-x-1 group-hover:translate-x-1 transition-transform">
                        <span>Inspect Squad</span>
                        <span>→</span>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===============================================================
          MODAL: FORM NEW TEAM
          =============================================================== */}
      {isCreateOpen && (
        <div
          onClick={() => setIsCreateOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0a0f1d] border-2 border-cyan-500/60 rounded-3xl p-6 shadow-2xl relative space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2 text-cyan-400">
                <Users className="w-5 h-5" />
                <h3 className="font-['Orbitron'] font-bold text-base text-white tracking-wider">
                  FORM OPERATIVE SQUAD
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="space-y-4">
              <div>
                <label className="text-xs font-mono text-slate-300 block mb-1">
                  Team / Squad Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Aegis Taskforce, Orion Chaendlers"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-sm focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-xs font-mono text-slate-300 block mb-1">
                  Mission Purpose & Profile
                </label>
                <textarea
                  value={newPurpose}
                  onChange={(e) => setNewPurpose(e.target.value)}
                  rows={2}
                  placeholder="Primary directive or unit mandate..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-sm focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-mono text-slate-300 block mb-1">
                    Formation Date
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-sm focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="text-xs font-mono text-slate-300 block mb-1">
                    Assign First Operative
                  </label>
                  <select
                    value={selectedInitialCharId}
                    onChange={(e) => setSelectedInitialCharId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs focus:border-cyan-400"
                  >
                    <option value="">-- None (Form Empty) --</option>
                    {userCharacters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.raceKey?.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-mono text-slate-300 block mb-1">
                  Team Dossier / Protocols (Optional)
                </label>
                <textarea
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  rows={3}
                  placeholder="Markdown operational notes..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs focus:border-cyan-400"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-700 text-slate-400 text-xs font-mono rounded-xl hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-5 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 text-black font-bold font-mono text-xs uppercase rounded-xl transition"
                >
                  {isCreating ? 'Creating...' : 'Form Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===============================================================
          MODAL: ADD VAULT CHARACTER OR RECRUIT PUBLIC aiPC TO SQUAD
          =============================================================== */}
      {isAddMemberOpen && (
        <div
          onClick={() => !isAddingMember && setIsAddMemberOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-squad-operative-title"
            onSubmit={handleAddMember}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0a0f1d] border-2 border-cyan-500/60 rounded-3xl p-6 shadow-2xl relative space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h4 id="add-squad-operative-title" className="font-['Orbitron'] font-bold text-sm text-white">
                ASSIGN OR RECRUIT SQUAD OPERATIVE
              </h4>
              <button
                type="button"
                disabled={isAddingMember}
                onClick={() => setIsAddMemberOpen(false)}
                className="text-slate-400 hover:text-white disabled:opacity-50"
              >
                <span className="sr-only">Close dialog</span>
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {canManageMembers && (
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <button
                  type="button"
                  aria-pressed={addMemberTab === 'vault'}
                  onClick={() => {
                    setAddMemberTab('vault');
                    setMemberCharToAdd('');
                    setAddMemberError('');
                  }}
                  className={`py-2 px-3 rounded-xl border font-bold transition cursor-pointer ${addMemberTab === 'vault'
                    ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                >
                  My Vault Characters
                </button>
                <button
                  type="button"
                  aria-pressed={addMemberTab === 'recruit_aipc'}
                  onClick={() => {
                    setAddMemberTab('recruit_aipc');
                    setMemberCharToAdd('');
                    setAddMemberError('');
                  }}
                  className={`py-2 px-3 rounded-xl border font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${addMemberTab === 'recruit_aipc'
                    ? 'bg-fuchsia-950/80 border-fuchsia-400 text-fuchsia-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-fuchsia-300'
                    }`}
                >
                  <Bot className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
                  <span>Recruit Public aiPC</span>
                </button>
              </div>
            )}

            {addMemberTab === 'vault' ? (
              <div className="space-y-3">
                <p className="text-xs font-mono text-slate-400">
                  Select one of your saved Vault characters to attach to <strong>{selectedTeam?.name}</strong>:
                </p>

                <div>
                  <label htmlFor="vault-operative-select" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                    Vault Operative
                  </label>
                  <select
                    id="vault-operative-select"
                    value={memberCharToAdd}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setMemberCharToAdd(nextId);
                      setAddMemberError('');
                      const chosen = userCharacters.find((c) => String(c.id || c.characterId) === String(nextId));
                      if (chosen) {
                        const mode = (chosen.controlMode ?? chosen.vitals?.controlMode) === 'aiPC' ? 'aiPC' : 'pc';
                        setAddMemberControlMode(mode);
                        setAddMemberDoctrine(chosen.aiDoctrine || chosen.vitals?.aiDoctrine || 'balanced');
                      }
                    }}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs focus:border-cyan-400"
                  >
                    <option value="">-- Choose Operative --</option>
                    {userCharacters
                      .filter((c) => {
                        const cid = String(c.id || c.characterId || '');
                        if (!cid) return false;
                        const inMemberIds = (selectedTeam?.memberIds || []).some((id) => String(id) === cid);
                        const inMembers = (selectedTeam?.members || []).some((m) => String(m.characterId) === cid);
                        return !inMemberIds && !inMembers;
                      })
                      .map((c) => {
                        const cid = String(c.id || c.characterId);
                        const isAi = (c.controlMode ?? c.vitals?.controlMode) === 'aiPC';
                        return (
                          <option key={cid} value={cid}>
                            {c.name} ({c.raceKey?.toUpperCase()} • {c.vitals?.occupationName || 'Operative'}
                            {isAi ? ' • aiPC' : ''})
                          </option>
                        );
                      })}
                  </select>
                </div>

                {memberCharToAdd && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label htmlFor="vault-member-mode" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                        Squad Control Mode
                      </label>
                      <select
                        id="vault-member-mode"
                        value={addMemberControlMode}
                        onChange={(e) => setAddMemberControlMode(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs"
                      >
                        <option value="pc">Human Player (PC)</option>
                        <option value="aiPC">AI Game Master (aiPC)</option>
                      </select>
                    </div>
                    {addMemberControlMode === 'aiPC' && (
                      <div>
                        <label htmlFor="vault-member-doctrine" className="block text-[11px] font-mono uppercase text-fuchsia-300 mb-1">
                          Tactical Doctrine
                        </label>
                        <select
                          id="vault-member-doctrine"
                          value={addMemberDoctrine}
                          onChange={(e) => setAddMemberDoctrine(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-950 border border-fuchsia-500/40 rounded-xl text-fuchsia-200 font-mono text-xs"
                        >
                          {AIPC_DOCTRINES.map((doc) => (
                            <option key={doc.id} value={doc.id}>
                              {doc.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-mono text-slate-400">
                  Recruit a public operative from <strong>Personalities</strong> whose creator designated them as an <strong className="text-fuchsia-300">aiPC</strong> companion. Their original Character Sheet stays untouched while session wounds &amp; gear apply to your Squad.
                </p>

                <div>
                  <label htmlFor="aipc-pool-search" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                    Filter Eligible Public aiPCs
                  </label>
                  <input
                    id="aipc-pool-search"
                    type="text"
                    value={aiPcSearchQuery}
                    onChange={(e) => setAiPcSearchQuery(e.target.value)}
                    placeholder="Search name, species, occupation, doctrine..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs"
                  />
                </div>

                {loadingAiPcPool ? (
                  <div className="py-4 text-center text-xs font-mono text-fuchsia-300">
                    Scanning Personalities archive for aiPC-designated companions...
                  </div>
                ) : (
                  <div>
                    <label htmlFor="public-aipc-select" className="block text-[11px] font-mono uppercase text-fuchsia-300 mb-1">
                      Available Public aiPC Companions
                    </label>
                    <select
                      id="public-aipc-select"
                      value={memberCharToAdd}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setMemberCharToAdd(nextId);
                        setAddMemberError('');
                        const chosen = publicAiPcPool.find((c) => String(c.id || c.characterId) === String(nextId));
                        if (chosen) setAddMemberDoctrine(chosen.aiDoctrine || chosen.vitals?.aiDoctrine || 'balanced');
                      }}
                      className="w-full px-3 py-2 bg-slate-950 border border-fuchsia-500/40 rounded-xl text-white font-mono text-xs"
                    >
                      <option value="">-- Choose Public aiPC Companion --</option>
                      {publicAiPcPool
                        .filter((c) => {
                          const cid = String(c.id || c.characterId || '');
                          if (!cid) return false;
                          const inMemberIds = (selectedTeam?.memberIds || []).some((id) => String(id) === cid);
                          const inMembers = (selectedTeam?.members || []).some((m) => String(m.characterId) === cid);
                          return !inMemberIds && !inMembers;
                        })
                        .filter((c) => {
                          const q = aiPcSearchQuery.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            c.name?.toLowerCase().includes(q) ||
                            c.raceKey?.toLowerCase().includes(q) ||
                            c.vitals?.occupationName?.toLowerCase().includes(q) ||
                            c.aiPersona?.toLowerCase().includes(q)
                          );
                        })
                        .map((c) => {
                          const cid = String(c.id || c.characterId);
                          return (
                            <option key={cid} value={cid}>
                              {c.name} ({c.raceKey?.toUpperCase()} • {c.vitals?.occupationName || 'Operative'} •{' '}
                              {AIPC_DOCTRINE_MAP[c.aiDoctrine]?.shortLabel || 'Balanced'})
                            </option>
                          );
                        })}
                    </select>
                    {publicAiPcPool.filter((c) => {
                      const cid = String(c.id || c.characterId || '');
                      return cid && !(selectedTeam?.memberIds || []).some((id) => String(id) === cid);
                    }).length === 0 && (
                        <p className="text-[11px] font-mono text-slate-500 mt-2">
                          No external public aiPCs found yet. Any player can publish a character and mark them as <strong>aiPC</strong> on their Character Sheet to list them here!
                        </p>
                      )}
                  </div>
                )}

                {memberCharToAdd && (
                  <div>
                    <label htmlFor="recruit-aipc-doctrine" className="block text-[11px] font-mono uppercase text-fuchsia-300 mb-1">
                      Squad Tactical Doctrine Override
                    </label>
                    <select
                      id="recruit-aipc-doctrine"
                      value={addMemberDoctrine}
                      onChange={(e) => setAddMemberDoctrine(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-fuchsia-500/40 rounded-xl text-fuchsia-200 font-mono text-xs"
                    >
                      {AIPC_DOCTRINES.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {addMemberError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs font-mono flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{addMemberError}</span>
              </div>
            )}

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                disabled={isAddingMember}
                onClick={() => setIsAddMemberOpen(false)}
                className="px-4 py-2 bg-slate-900 border border-slate-700 text-slate-400 text-xs font-mono rounded-xl hover:text-white disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!memberCharToAdd || isAddingMember}
                className={`px-4 py-2 font-bold font-mono text-xs uppercase rounded-xl disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5 ${addMemberTab === 'recruit_aipc'
                  ? 'bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950'
                  : 'bg-gradient-to-r from-cyan-600 to-blue-600 text-black'
                  }`}
              >
                {isAddingMember && <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>
                  {isAddingMember
                    ? (addMemberTab === 'recruit_aipc' ? 'Recruiting...' : 'Assigning...')
                    : (addMemberTab === 'recruit_aipc' ? 'Recruit aiPC' : 'Confirm Assignment')}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===============================================================
          MODAL: INVITE PLAYER TO TEAM
          =============================================================== */}
      {isInviteOpen && (
        <div
          onClick={() => setIsInviteOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0a0f1d] border-2 border-cyan-500/60 rounded-3xl p-6 shadow-2xl relative space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h4 className="font-['Orbitron'] font-bold text-sm text-white flex items-center space-x-2">
                <UserPlus className="w-4 h-4 text-cyan-400" />
                <span>INVITE OPERATIVE TO SQUAD</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsInviteOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs font-mono text-slate-400 leading-relaxed">
              Transmit an official squadron invitation to another Genesis player by email. When they sign in, they will be able to enlist their characters into <strong>{selectedTeam?.name}</strong>.
            </p>

            <form onSubmit={handleSendInvite} className="space-y-3">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">
                  Recipient Email Address
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="player@genesisrpg.com"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-sm focus:border-cyan-400"
                />
              </div>

              {inviteStatus && (
                <div className="p-2 bg-slate-950 border border-cyan-500/40 rounded-lg text-xs font-mono text-cyan-300">
                  {inviteStatus}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsInviteOpen(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-700 text-slate-400 text-xs font-mono rounded-xl hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 text-black font-bold font-mono text-xs uppercase rounded-xl"
                >
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===============================================================
          MODAL: TRANSFER TEAM OWNERSHIP
          =============================================================== */}
      {isTransferOpen && (
        <div
          onClick={() => setIsTransferOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0a0f1d] border-2 border-amber-500/60 rounded-3xl p-6 shadow-2xl relative space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h4 className="font-['Orbitron'] font-bold text-sm text-white flex items-center space-x-2">
                <Crown className="w-4 h-4 text-amber-400" />
                <span>TRANSFER SQUAD OWNERSHIP</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsTransferOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs font-mono text-slate-400 leading-relaxed">
              Transfer permanent ownership of <strong>{selectedTeam?.name}</strong> to another user. Only the new owner will be permitted to disband or re-transfer this squadron.
            </p>

            <form onSubmit={handleTransferOwnership} className="space-y-3">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">
                  New Owner Firebase User ID (UID) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={transferTargetUid}
                  onChange={(e) => setTransferTargetUid(e.target.value)}
                  placeholder="e.g. 5xG8... user uid"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-sm focus:border-amber-400"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">
                  New Owner Email (Optional)
                </label>
                <input
                  type="email"
                  value={transferTargetEmail}
                  onChange={(e) => setTransferTargetEmail(e.target.value)}
                  placeholder="newowner@genesisrpg.com"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-sm focus:border-amber-400"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTransferOpen(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-700 text-slate-400 text-xs font-mono rounded-xl hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-amber-600 to-yellow-600 text-black font-bold font-mono text-xs uppercase rounded-xl"
                >
                  Confirm Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Gemini API Key Configuration Modal */}
      <GeminiKeyModal
        isOpen={isKeyModalOpen}
        onClose={() => setIsKeyModalOpen(false)}
      />

      {/* Full-Screen Team Group Image Modal */}
      {isFullImageOpen && selectedTeam && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-hidden animate-fade-in"
          onClick={() => setIsFullImageOpen(false)}
        >
          <div
            className="relative max-w-5xl w-full max-h-[92vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIsFullImageOpen(false)}
              className="absolute -top-10 sm:-top-12 right-0 sm:right-2 p-2 text-slate-400 hover:text-white bg-slate-900/80 border border-slate-700/80 rounded-full transition-colors z-20 cursor-pointer shadow-lg"
              title="Close image view"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <div className="relative rounded-2xl overflow-hidden border-2 border-cyan-500/60 shadow-[0_0_50px_rgba(6,182,212,0.25)] bg-slate-950 flex flex-col items-center">
              <img
                src={selectedTeam.imageUrl || '/images/Genesislogo1.webp'}
                alt={selectedTeam.name}
                className="max-h-[80vh] w-auto max-w-full object-contain select-none"
                onError={(e) => {
                  e.target.src = '/images/Genesislogo1.webp';
                }}
              />
              <div className="w-full bg-slate-950/95 border-t border-slate-800/80 px-4 py-2.5 flex items-center justify-between text-xs font-mono text-cyan-300">
                <span className="font-bold tracking-wide truncate max-w-[70%]">
                  {selectedTeam.name}
                </span>
                <span className="text-slate-400 text-[11px] shrink-0">
                  {selectedTeam.members?.length || 0} Operatives
                </span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
