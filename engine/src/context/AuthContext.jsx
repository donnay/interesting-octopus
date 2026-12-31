import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  getAdditionalUserInfo,
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInAnonymously,
  signOut as fbSignOut 
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { GA_MEASUREMENT_ID, syncStoredUserProperties, trackEvent } from '../utils/analytics';

const AuthContext = createContext(null);

const ADMIN_EMAILS = ['kevindclarke@gmail.com'];
export const PROFILE_SYNC_TTL_MS = 15 * 60 * 1000;
const inFlightProfileSyncs = new Set();

export function getProfileSyncStorageKey(uid) {
  return `genesis_profile_synced_at_${uid}`;
}

export function isRegisteredUser(user) {
  return Boolean(user && !user.isAnonymous);
}

export function isAdminUser(user) {
  if (!user || !user.email || user.emailVerified !== true) return false;
  const email = user.email.trim().toLowerCase();
  return email.endsWith('@theengine.com') || ADMIN_EMAILS.includes(email);
}

export async function syncUserProfileToFirestore(currentUser, options = {}) {
  if (!currentUser || !currentUser.uid) return false;
  const targetDb = options.db || db;
  if (!targetDb) return false;
  const uid = currentUser.uid;
  const now = typeof options.now === 'number' ? options.now : Date.now();
  const ttlMs = typeof options.ttlMs === 'number' ? options.ttlMs : PROFILE_SYNC_TTL_MS;
  const syncKey = getProfileSyncStorageKey(uid);
  const storage =
    options.storage !== undefined
      ? options.storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  if (inFlightProfileSyncs.has(uid)) {
    return false;
  }

  if (storage) {
    try {
      const rawTimestamp = storage.getItem(syncKey);
      const lastSyncedAt = rawTimestamp ? Number(rawTimestamp) : NaN;
      if (Number.isFinite(lastSyncedAt) && now - lastSyncedAt >= 0 && now - lastSyncedAt < ttlMs) {
        return false;
      }
    } catch {}
  }

  const claimValue = String(now);
  inFlightProfileSyncs.add(uid);
  if (storage) {
    try {
      storage.setItem(syncKey, claimValue);
    } catch {}
  }

  try {
    const userRef = doc(targetDb, 'users', uid);
    const providerIds = Array.isArray(currentUser.providerData)
      ? currentUser.providerData.map((p) => p?.providerId).filter(Boolean).slice(0, 20)
      : [];
    let hasByokKey = false;
    try {
      hasByokKey = Boolean(localStorage.getItem('genesis_gemini_api_key')?.trim());
    } catch {
      hasByokKey = false;
    }
    const existingSnap = await getDoc(userRef).catch(() => null);
    const payload = {
      uid,
      email: currentUser.email || null,
      displayName: currentUser.displayName ? currentUser.displayName.slice(0, 200) : null,
      photoURL: currentUser.photoURL ? currentUser.photoURL.slice(0, 2000) : null,
      isAnonymous: Boolean(currentUser.isAnonymous),
      emailVerified: Boolean(currentUser.emailVerified),
      providerIds,
      lastLoginAt: currentUser.metadata?.lastSignInTime || new Date(now).toISOString(),
      hasByokKey,
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap || !existingSnap.exists() || !existingSnap.data()?.createdAt) {
      payload.createdAt = currentUser.metadata?.creationTime || new Date(now).toISOString();
    }
    await setDoc(userRef, payload, { merge: true });
    if (storage) {
      try {
        storage.setItem(syncKey, String(now));
      } catch {}
    }
    return true;
  } catch (err) {
    if (storage) {
      try {
        if (storage.getItem(syncKey) === claimValue) {
          storage.removeItem(syncKey);
        }
      } catch {}
    }
    // Non-fatal if rules haven't propagated or offline
    console.debug('User profile sync skipped:', err?.message || err);
    return false;
  } finally {
    inFlightProfileSyncs.delete(uid);
  }
}

// Dispatch standard GA4 authentication events
function trackAuthEvent(eventName, method, userUid = null) {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    try {
      if (userUid) {
        window.gtag('config', GA_MEASUREMENT_ID, { user_id: userUid });
      }
      window.gtag('event', eventName, {
        method: method
      });
    } catch (err) {
      console.warn('Could not dispatch GA4 auth event:', err);
    }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      try {
        if (currentUser) {
          localStorage.setItem(
            'genesis_auth_user',
            JSON.stringify({
              uid: currentUser.uid,
              displayName: currentUser.displayName || null,
              email: currentUser.email || null,
              emailVerified: Boolean(currentUser.emailVerified),
              isAnonymous: Boolean(currentUser.isAnonymous)
            })
          );
        } else {
          localStorage.removeItem('genesis_auth_user');
        }
      } catch (e) {}
      if (currentUser) {
        syncUserProfileToFirestore(currentUser);
        if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
          try {
            window.gtag('config', GA_MEASUREMENT_ID, { user_id: currentUser.uid });
          } catch (e) {}
        }
      }
      syncStoredUserProperties(currentUser, isAdminUser(currentUser));
    });
    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    setAuthError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const isNewUser = typeof getAdditionalUserInfo === 'function'
        ? Boolean(getAdditionalUserInfo(result)?.isNewUser)
        : false;
      trackAuthEvent(isNewUser ? 'sign_up' : 'login', 'Google', result.user?.uid);
      return result;
    } catch (err) {
      console.error("Google sign in error:", err);
      trackEvent('auth_error', { method: 'Google', error_code: err?.code || 'unknown' });
      setAuthError(err.message);
      throw err;
    }
  };

  const loginWithEmail = async (email, password) => {
    setAuthError(null);
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      trackAuthEvent('login', 'Email/Password', result.user?.uid);
      return result;
    } catch (err) {
      console.error("Email sign in error:", err);
      trackEvent('auth_error', { method: 'Email/Password', error_code: err?.code || 'unknown' });
      setAuthError(err.message);
      throw err;
    }
  };

  const signupWithEmail = async (email, password) => {
    setAuthError(null);
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      trackAuthEvent('sign_up', 'Email/Password', result.user?.uid);
      return result;
    } catch (err) {
      console.error("Sign up error:", err);
      trackEvent('auth_error', { method: 'Email/Password', error_code: err?.code || 'unknown' });
      setAuthError(err.message);
      throw err;
    }
  };

  const loginAsGuest = async () => {
    setAuthError(null);
    try {
      const result = await signInAnonymously(auth);
      trackAuthEvent('login', 'Anonymous Guest', result.user?.uid);
      return result;
    } catch (err) {
      console.error("Guest login error:", err);
      trackEvent('auth_error', { method: 'Anonymous Guest', error_code: err?.code || 'unknown' });
      setAuthError(err.message);
      throw err;
    }
  };

  const logout = async () => {
    setAuthError(null);
    try {
      await fbSignOut(auth);
      trackEvent('logout', { surface: 'machina' });
      if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
        try {
          window.gtag('config', GA_MEASUREMENT_ID, { user_id: null });
        } catch {}
      }
    } catch (err) {
      console.error("Logout error:", err);
      setAuthError(err.message);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      isRegistered: isRegisteredUser(user),
      isAdmin: isAdminUser(user),
      loading,
      authError,
      loginWithGoogle,
      loginWithEmail,
      signupWithEmail,
      loginAsGuest,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
