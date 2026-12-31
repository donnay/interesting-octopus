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

export function isRegisteredUser(user) {
  return Boolean(user && !user.isAnonymous);
}

export function isAdminUser(user) {
  if (!user || !user.email || user.emailVerified !== true) return false;
  const email = user.email.trim().toLowerCase();
  return email.endsWith('@theengine.com') || ADMIN_EMAILS.includes(email);
}

async function syncUserProfileToFirestore(currentUser) {
  if (!currentUser || !currentUser.uid || !db) return;
  const sessionSyncKey = `genesis_profile_synced_${currentUser.uid}`;
  if (typeof window !== 'undefined') {
    try {
      if (window.sessionStorage?.getItem(sessionSyncKey) === '1') {
        return;
      }
    } catch {}
  }
  try {
    const userRef = doc(db, 'users', currentUser.uid);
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
      uid: currentUser.uid,
      email: currentUser.email || null,
      displayName: currentUser.displayName ? currentUser.displayName.slice(0, 200) : null,
      photoURL: currentUser.photoURL ? currentUser.photoURL.slice(0, 2000) : null,
      isAnonymous: Boolean(currentUser.isAnonymous),
      emailVerified: Boolean(currentUser.emailVerified),
      providerIds,
      lastLoginAt: currentUser.metadata?.lastSignInTime || new Date().toISOString(),
      hasByokKey,
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap || !existingSnap.exists() || !existingSnap.data()?.createdAt) {
      payload.createdAt = currentUser.metadata?.creationTime || new Date().toISOString();
    }
    await setDoc(userRef, payload, { merge: true });
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage?.setItem(sessionSyncKey, '1');
      } catch {}
    }
  } catch (err) {
    // Non-fatal if rules haven't propagated or offline
    console.debug('User profile sync skipped:', err?.message || err);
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
