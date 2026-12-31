import { db, functions } from '../firebase';
import { httpsCallable } from 'firebase/functions';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
} from 'firebase/firestore';
import { createThumbnailForStorage } from '../utils/imageOptimizer';
import { sanitizeCharacterForFirestore, invalidateCharacterCaches, isSoftDeletedRecord } from './characterService';

const TEAM_CACHE_TTL_MS = 3 * 60 * 1000;
const teamMemoryCache = new Map();

function getCachedTeamEntry(key) {
  const entry = teamMemoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    teamMemoryCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedTeamEntry(key, value, ttlMs = TEAM_CACHE_TTL_MS) {
  teamMemoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs
  });
  return value;
}

export function invalidateTeamCaches(teamId = null, userId = null) {
  for (const key of Array.from(teamMemoryCache.keys())) {
    if (
      key.startsWith('public_teams_') ||
      key.startsWith('char_teams_') ||
      (teamId && key.includes(teamId)) ||
      (userId && key.includes(userId))
    ) {
      teamMemoryCache.delete(key);
    }
  }
}

function canUseCdnTeamsFeed() {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  if (import.meta.env?.MODE === 'test' || import.meta.env?.VITEST) return false;
  const host = window.location?.hostname || '';
  if (!host || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) {
    return false;
  }
  return true;
}

/**
 * Service for Genesis Character Teams
 * Supports team creation, membership, group portraits, invitations, and universal sharing.
 */

export async function createTeam(user, { name, purpose, notes, formationDate, initialCharacter }) {
  if (!user || user.isAnonymous) {
    throw new Error('A registered account (non-anonymous) is required to form a squad.');
  }
  if (!name || !name.trim()) throw new Error('Team Name is required.');

  const teamsRef = collection(db, 'teams');
  const teamDoc = doc(teamsRef);

  const initialMembers = [];
  const memberIds = [];
  const userIds = [user.uid];

  if (initialCharacter) {
    const rawCharImg = initialCharacter.imageUrl || initialCharacter.aiPortrait || '';
    const thumbImg = await createThumbnailForStorage(rawCharImg, 160, 0.75);

    initialMembers.push({
      characterId: initialCharacter.id,
      userId: user.uid,
      userEmail: user.email || '',
      name: initialCharacter.name || 'Unnamed Operative',
      raceKey: initialCharacter.raceKey || 'human',
      sex: initialCharacter.sex || 'M',
      occupationName: initialCharacter.vitals?.occupationName || initialCharacter.occupationName || 'Operative',
      imageUrl: thumbImg,
      portraitSeed: initialCharacter.portraitSeed || null,
      controlMode: (initialCharacter.controlMode ?? initialCharacter.vitals?.controlMode) === 'aiPC' ? 'aiPC' : 'pc',
      aiDoctrine: initialCharacter.aiDoctrine || initialCharacter.vitals?.aiDoctrine || 'balanced',
      aiPersona: initialCharacter.aiPersona ?? initialCharacter.vitals?.aiPersona ?? '',
      isRecruitedAiPc: false,
      joinedAt: new Date().toISOString()
    });
    memberIds.push(initialCharacter.id);

    // Auto-publish to public_characters so teammates and public roster viewers can inspect full faithful record
    try {
      const publicRef = doc(db, 'public_characters', initialCharacter.id);
      const publicSnap = await getDoc(publicRef);
      if (!publicSnap.exists()) {
        const cleanChar = sanitizeCharacterForFirestore(initialCharacter);
        await setDoc(publicRef, {
          ...cleanChar,
          id: initialCharacter.id,
          authorId: user.uid,
          isPublic: true,
          status: cleanChar.status || 'Active',
          createdByAnonymous: Boolean(cleanChar.createdByAnonymous ?? user.isAnonymous),
          createdAt: cleanChar.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp()
        }, { merge: true });
        invalidateCharacterCaches(initialCharacter.id, user.uid);
      }
    } catch (pubErr) {
      console.warn('Could not mirror initial operative to public_characters:', pubErr);
    }
  }

  const teamData = {
    id: teamDoc.id,
    name: name.trim(),
    purpose: purpose?.trim() || '',
    notes: notes?.trim() || '',
    formationDate: formationDate?.trim() || new Date().toISOString().split('T')[0],
    imageUrl: '',
    isPublic: false,
    status: 'Active',
    createdByAnonymous: Boolean(user.isAnonymous),
    ownerId: user.uid,
    ownerEmail: user.email || '',
    members: initialMembers,
    memberIds,
    userIds,
    invitations: [], // [{ id, targetEmail, targetUserId, invitedBy, invitedAt, status: 'pending' }]
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(teamDoc, teamData);
  invalidateTeamCaches(teamDoc.id, user.uid);
  return { ...teamData, id: teamDoc.id };
}

export async function getTeamById(teamId, { forceRefresh = false } = {}) {
  if (!teamId) return null;
  const cacheKey = `team_${teamId}`;
  if (!forceRefresh) {
    const cached = getCachedTeamEntry(cacheKey);
    if (cached) return cached;
  }
  const docRef = doc(db, 'teams', teamId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  const data = snap.data();
  if (isSoftDeletedRecord(data)) return null;
  return setCachedTeamEntry(cacheKey, { id: snap.id, ...data });
}

export async function getUserTeams(userId, { forceRefresh = false } = {}) {
  if (!userId) return [];
  const cacheKey = `user_teams_${userId}`;
  if (!forceRefresh) {
    const cached = getCachedTeamEntry(cacheKey);
    if (cached) return cached;
  }
  const teamsRef = collection(db, 'teams');

  // Query teams where user is owner or a member
  try {
    const q1 = query(teamsRef, where('userIds', 'array-contains', userId), limit(100));
    const snap1 = await getDocs(q1);
    const teams = snap1.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(t => !isSoftDeletedRecord(t));

    // Also get teams where user is owner (in case members array was empty)
    const q2 = query(teamsRef, where('ownerId', '==', userId), limit(100));
    const snap2 = await getDocs(q2);
    snap2.docs.forEach(d => {
      const data = d.data();
      if (!isSoftDeletedRecord(data) && !teams.some(t => t.id === d.id)) {
        teams.push({ id: d.id, ...data });
      }
    });

    const sorted = teams.sort((a, b) => {
      const timeA = a.updatedAt?.seconds || 0;
      const timeB = b.updatedAt?.seconds || 0;
      return timeB - timeA;
    });
    return setCachedTeamEntry(cacheKey, sorted);
  } catch (err) {
    console.error('Error fetching user teams:', err);
    return [];
  }
}

export async function getPublicTeams(maxCount = 50, { forceRefresh = false } = {}) {
  const safeLimit = Math.min(Math.max(Number(maxCount) || 50, 1), 60);
  const cacheKey = `public_teams_${safeLimit}`;
  if (!forceRefresh) {
    const cached = getCachedTeamEntry(cacheKey);
    if (cached) return cached;
  }

  if (canUseCdnTeamsFeed()) {
    try {
      const res = await fetch(`/machina/api/public-directory?type=teams&limit=${safeLimit}`);
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = await res.json();
        if (Array.isArray(json?.teams)) {
          return setCachedTeamEntry(
            cacheKey,
            json.teams.filter((t) => !isSoftDeletedRecord(t))
          );
        }
      }
    } catch {
      // Fall back seamlessly to direct Firestore query
    }
  }

  const teamsRef = collection(db, 'teams');
  try {
    const q = query(
      teamsRef,
      where('isPublic', '==', true),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    return setCachedTeamEntry(
      cacheKey,
      snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(t => !isSoftDeletedRecord(t))
    );
  } catch (err) {
    console.error('Error fetching public teams:', err);
    return [];
  }
}

export async function updateTeamDetails(teamId, details) {
  if (!teamId) throw new Error('Team ID required.');
  const docRef = doc(db, 'teams', teamId);
  const payload = {
    ...details,
    updatedAt: serverTimestamp()
  };
  await updateDoc(docRef, payload);
  invalidateTeamCaches(teamId);
  return true;
}

export async function updateTeamImage(teamId, imageUrl) {
  if (!teamId) throw new Error('Team ID required.');
  const docRef = doc(db, 'teams', teamId);
  await updateDoc(docRef, {
    imageUrl: imageUrl || '',
    updatedAt: serverTimestamp()
  });
  invalidateTeamCaches(teamId);
  return true;
}

export async function addCharacterToTeam(teamId, user, character, options = {}) {
  if (!teamId || !user || !character) throw new Error('Team, User, and Character are required.');
  const charId = String(character.id || character.characterId || '').trim();
  if (!charId) throw new Error('Selected character is missing a valid Operative ID.');

  const docRef = doc(db, 'teams', teamId);
  let team = options.currentTeam && options.currentTeam.id === teamId ? options.currentTeam : null;
  if (!team) {
    const snap = await getDoc(docRef);
    if (!snap.exists()) throw new Error('Team not found.');
    team = snap.data();
  }

  const callerEmail = (user.email || '').trim().toLowerCase();
  const isStaff =
    user.emailVerified === true &&
    (callerEmail.endsWith('@theengine.com') || callerEmail === 'kevindclarke@gmail.com');
  const existingMembers = team.members || [];
  const existingMemberIds = team.memberIds || [];
  const existingUserIds = team.userIds || [];

  if (team.ownerId !== user.uid && !existingUserIds.includes(user.uid) && !isStaff) {
    throw new Error('Only the Squad Leader or invited squad members can assign operatives to this team.');
  }

  const alreadyInTeam =
    existingMemberIds.some((id) => String(id) === charId) ||
    existingMembers.some((m) => String(m.characterId) === charId);
  if (alreadyInTeam) {
    throw new Error('This character is already a member of this team.');
  }

  const charControlMode = character.controlMode ?? character.vitals?.controlMode;
  const isRecruitedAiPc = Boolean(options.isRecruitedAiPc);
  if (isRecruitedAiPc && charControlMode !== 'aiPC') {
    throw new Error('Only public operatives designated as aiPC by their creator can be recruited into external squads.');
  }

  const rawCharImg = character.imageUrl || character.aiPortrait || '';
  const thumbImg = await createThumbnailForStorage(rawCharImg, 160, 0.75);

  const resolvedControlMode = isRecruitedAiPc
    ? 'aiPC'
    : (options.controlMode || (charControlMode === 'aiPC' ? 'aiPC' : 'pc'));

  const parsedSeed =
    character.portraitSeed != null && !Number.isNaN(Number(character.portraitSeed))
      ? Math.abs(Math.floor(Number(character.portraitSeed)))
      : null;

  const newMember = {
    characterId: charId,
    userId: isRecruitedAiPc ? (character.authorId || character.userId || user.uid) : user.uid,
    userEmail: isRecruitedAiPc ? (character.authorEmail || '') : (user.email || ''),
    recruitedByUid: isRecruitedAiPc ? user.uid : null,
    isRecruitedAiPc,
    controlMode: resolvedControlMode === 'aiPC' ? 'aiPC' : 'pc',
    aiDoctrine: options.aiDoctrine || character.aiDoctrine || character.vitals?.aiDoctrine || 'balanced',
    aiPersona: typeof (options.aiPersona ?? character.aiPersona ?? character.vitals?.aiPersona) === 'string'
      ? String(options.aiPersona ?? character.aiPersona ?? character.vitals?.aiPersona).slice(0, 1000)
      : '',
    name: character.name || 'Unnamed Operative',
    raceKey: character.raceKey || 'human',
    sex: character.sex || 'M',
    occupationName: character.vitals?.occupationName || character.occupationName || 'Operative',
    imageUrl: thumbImg || '',
    portraitSeed: parsedSeed,
    joinedAt: new Date().toISOString()
  };

  const updatedMembers = [...existingMembers, newMember];
  const updatedMemberIds = Array.from(new Set([...existingMemberIds.map(String), charId]));
  const updatedUserIds = Array.from(new Set([...existingUserIds, user.uid]));
  const userIdsChanged =
    updatedUserIds.length !== existingUserIds.length ||
    updatedUserIds.some((uid, i) => uid !== existingUserIds[i]);

  // Firestore persistentLocalCache queues the write locally right away; guard against stalled long-polling streams
  const updatePayload = {
    members: updatedMembers,
    memberIds: updatedMemberIds,
    updatedAt: serverTimestamp()
  };
  if (userIdsChanged) {
    updatePayload.userIds = updatedUserIds;
  }
  const updatePromise = updateDoc(docRef, updatePayload);

  await Promise.race([
    updatePromise,
    new Promise((resolve) => setTimeout(resolve, 6000))
  ]);
  updatePromise.catch((err) => console.error('Background squad sync error:', err));

  // Mirror owned character to public_characters asynchronously in the background so UI closes immediately
  if (!isRecruitedAiPc) {
    void (async () => {
      try {
        const publicRef = doc(db, 'public_characters', charId);
        const publicSnap = await getDoc(publicRef);
        if (!publicSnap.exists()) {
          const cleanChar = sanitizeCharacterForFirestore(character);
          await setDoc(
            publicRef,
            {
              ...cleanChar,
              id: charId,
              authorId: user.uid,
              isPublic: true,
              status: cleanChar.status || 'Active',
              createdByAnonymous: Boolean(cleanChar.createdByAnonymous ?? user.isAnonymous),
              createdAt: cleanChar.createdAt || serverTimestamp(),
              updatedAt: serverTimestamp()
            },
            { merge: true }
          );
          invalidateCharacterCaches(charId, user.uid);
        }
      } catch (pubErr) {
        console.warn('Could not mirror team operative to public_characters:', pubErr);
      }
    })();
  }

  invalidateTeamCaches(teamId, user.uid);
  return updatedMembers;
}

export async function updateTeamMemberControl(teamId, characterId, { controlMode, aiDoctrine, aiPersona }) {
  if (!teamId || !characterId) throw new Error('Team ID and Character ID required.');
  const docRef = doc(db, 'teams', teamId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) throw new Error('Team not found.');

  const team = snap.data();
  const updatedMembers = (team.members || []).map((m) => {
    if (m.characterId !== characterId) return m;
    // Recruited external aiPCs always stay in aiPC mode; their doctrine/persona can still be tuned for this squad
    const nextControlMode = m.isRecruitedAiPc
      ? 'aiPC'
      : (controlMode === 'aiPC' ? 'aiPC' : 'pc');
    return {
      ...m,
      controlMode: nextControlMode,
      ...(aiDoctrine !== undefined ? { aiDoctrine } : {}),
      ...(aiPersona !== undefined ? { aiPersona: String(aiPersona || '').slice(0, 1000) } : {})
    };
  });

  await updateDoc(docRef, {
    members: updatedMembers,
    updatedAt: serverTimestamp()
  });

  invalidateTeamCaches(teamId);
  return updatedMembers;
}

export async function removeCharacterFromTeam(teamId, characterId) {
  if (!teamId || !characterId) throw new Error('Team ID and Character ID required.');
  const docRef = doc(db, 'teams', teamId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) throw new Error('Team not found.');

  const team = snap.data();
  const updatedMembers = (team.members || []).filter(m => m.characterId !== characterId);
  const updatedMemberIds = (team.memberIds || []).filter(id => id !== characterId);
  
  const existingUserIds = Array.isArray(team.userIds) ? team.userIds : [];
  // Recompute userIds remaining on team (always retain ownerId)
  const remainingUserIds = Array.from(
    new Set([team.ownerId, ...updatedMembers.map(m => m.userId)].filter(Boolean))
  );
  const userIdsChanged =
    remainingUserIds.length !== existingUserIds.length ||
    remainingUserIds.some((uid) => !existingUserIds.includes(uid));

  const updatePayload = {
    members: updatedMembers,
    memberIds: updatedMemberIds,
    updatedAt: serverTimestamp()
  };
  if (userIdsChanged) {
    updatePayload.userIds = remainingUserIds;
  }

  await updateDoc(docRef, updatePayload);

  invalidateTeamCaches(teamId);
  return updatedMembers;
}

/**
 * Team Owner/Admin Action: Invite a User/Email to Join the Team
 */
export async function inviteUserToTeam(teamId, inviterUser, targetEmail) {
  if (!teamId || !inviterUser || !targetEmail) throw new Error('Team ID, Inviter, and Target Email are required.');
  const normalizedEmail = targetEmail.trim().toLowerCase();
  
  const docRef = doc(db, 'teams', teamId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) throw new Error('Team not found.');

  const team = snap.data();
  const invitations = team.invitations || [];

  // Check if invitation already exists
  const existing = invitations.find(inv => inv.targetEmail?.toLowerCase() === normalizedEmail && inv.status === 'pending');
  if (existing) {
    throw new Error(`An active pending invitation for ${normalizedEmail} already exists.`);
  }

  const newInvitation = {
    id: `inv_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    targetEmail: normalizedEmail,
    invitedBy: inviterUser.email || inviterUser.uid,
    invitedAt: new Date().toISOString(),
    status: 'pending'
  };

  const updatedInvitations = [...invitations, newInvitation];

  await updateDoc(docRef, {
    invitations: updatedInvitations,
    updatedAt: serverTimestamp()
  });

  invalidateTeamCaches(teamId);

  // Trigger Mailgun email notification via authenticated Cloud Function
  let emailSent = false;
  let emailError = null;
  try {
    const callSendInvite = httpsCallable(functions, 'sendTeamInviteEmail');
    await callSendInvite({ teamId, targetEmail: normalizedEmail });
    emailSent = true;
  } catch (err) {
    console.warn('Team invite saved in Firestore, but email delivery failed:', err);
    emailError = err?.message || 'Email delivery failed.';
  }

  return { ...newInvitation, emailSent, emailError };
}

export async function cancelInvitation(teamId, invitationId) {
  if (!teamId || !invitationId) throw new Error('Team ID and Invitation ID required.');
  const docRef = doc(db, 'teams', teamId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) throw new Error('Team not found.');

  const team = snap.data();
  const updatedInvitations = (team.invitations || []).filter(inv => inv.id !== invitationId);

  await updateDoc(docRef, {
    invitations: updatedInvitations,
    updatedAt: serverTimestamp()
  });

  invalidateTeamCaches(teamId);
  return true;
}

export async function transferTeamOwnership(teamId, currentOwnerUid, newOwnerUid, newOwnerEmail) {
  if (!teamId || !currentOwnerUid || !newOwnerUid) throw new Error('Missing parameters for ownership transfer.');
  const docRef = doc(db, 'teams', teamId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) throw new Error('Team not found.');

  const team = snap.data();
  const updatedUserIds = Array.from(new Set([...(team.userIds || []), newOwnerUid]));

  await updateDoc(docRef, {
    ownerId: newOwnerUid,
    ownerEmail: newOwnerEmail || '',
    userIds: updatedUserIds,
    updatedAt: serverTimestamp()
  });

  invalidateTeamCaches(teamId, currentOwnerUid);
  invalidateTeamCaches(teamId, newOwnerUid);
  return true;
}

export async function deleteTeam(teamId) {
  if (!teamId) throw new Error('Team ID required.');
  const docRef = doc(db, 'teams', teamId);
  await deleteDoc(docRef);
  invalidateTeamCaches(teamId);
  return true;
}

/**
 * Returns all teams that a given character belongs to (rule-compliant: queries public squads
 * with isPublic == true and merges the signed-in user's own squads so non-staff callers never
 * hit Firestore PERMISSION_DENIED).
 */
export async function getTeamsForCharacter(characterId, userId = null) {
  if (!characterId) return [];
  const charIdStr = String(characterId);
  const cacheKey = `char_teams_${charIdStr}_${userId || 'anon'}`;
  const cached = getCachedTeamEntry(cacheKey);
  if (cached) return cached;

  const teamsMap = new Map();
  const teamsRef = collection(db, 'teams');

  // 1. Public squads containing this character (allowed for all visitors by firestore.rules)
  try {
    const q = query(
      teamsRef,
      where('isPublic', '==', true),
      where('memberIds', 'array-contains', charIdStr),
      limit(50)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) => {
      const data = { id: d.id, ...d.data() };
      if (!isSoftDeletedRecord(data)) teamsMap.set(d.id, data);
    });
  } catch (err) {
    console.warn('Public squad lookup for character skipped:', err?.message || err);
  }

  // 2. Signed-in user's own private/public squads containing this character
  if (userId) {
    try {
      const userTeams = await getUserTeams(userId);
      userTeams.forEach((t) => {
        const hasChar =
          (Array.isArray(t.memberIds) && t.memberIds.map(String).includes(charIdStr)) ||
          (Array.isArray(t.members) && t.members.some((m) => String(m.characterId) === charIdStr));
        if (hasChar && !isSoftDeletedRecord(t)) {
          teamsMap.set(t.id, t);
        }
      });
    } catch (err) {
      console.warn('User squad lookup for character skipped:', err?.message || err);
    }
  }

  return setCachedTeamEntry(cacheKey, Array.from(teamsMap.values()));
}

import { CAUDEX_RACE_LORE } from '../data/raceVisuals';

/**
 * Builds a prompt for Gemini Nano Banana to generate a cinematic group team photo
 */
export function buildTeamGroupPhotoPrompt(team, members = []) {
  const memberCount = members.length;
  const teamName = team.name || 'Starfarer Unit';
  const purpose = team.purpose ? `Mission Profile: ${team.purpose}.` : '';

  if (memberCount === 0) {
    return `Cinematic sci-fi team insignia and group headquarters portrait for "${teamName}", futuristic military cyberpunk space opera style, holographic ambient lighting, ultra-detailed 8k resolution.`;
  }

  const descriptions = members.slice(0, 6).map((m, idx) => {
    const rawRace = (m.raceKey || 'Human').toLowerCase().replace(/_.*$/, '');
    const raceName = (m.raceName || m.raceKey || 'Human');
    const sex = m.sex === 'F' ? 'female' : 'male';
    const occ = m.occupationName || 'Operative';
    const lore = CAUDEX_RACE_LORE[rawRace];
    const physSummary = lore?.summary ? ` (${lore.summary})` : '';
    const seedInfo = m.portraitSeed ? ` [visual character reference seed: ${m.portraitSeed}]` : '';
    return `Operative #${idx + 1}: a ${sex} ${raceName} ${occ}${physSummary}${seedInfo}`;
  }).join('; ');

  return `Cinematic photorealistic sci-fi group portrait of a ${memberCount}-person operative team called "${teamName}". Standing together in heroic dynamic formation inside a starship hangar bay with atmospheric volumetric lighting and holographic tactical displays. Members include: ${descriptions}. ${purpose} Grounded retro-futuristic aesthetic inspired by 1980s hard sci-fi, detailed textures, cohesive equipment, canonical species anatomy, 8k resolution.`;
}
