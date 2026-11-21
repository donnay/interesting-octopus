import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInAnonymously,
  signOut as fbSignOut 
} from 'firebase/auth';
import { auth } from '../firebase';

const AuthContext = createContext(null);

// GA4 Measurement ID
const GA_MEASUREMENT_ID = 'G-WQ787F9BJ0';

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
      if (currentUser && typeof window !== 'undefined' && typeof window.gtag === 'function') {
        try {
          window.gtag('config', GA_MEASUREMENT_ID, { user_id: currentUser.uid });
        } catch (e) {}
      }
    });
    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    setAuthError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      trackAuthEvent('login', 'Google', result.user?.uid);
      return result;
    } catch (err) {
      console.error("Google sign in error:", err);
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
      setAuthError(err.message);
      throw err;
    }
  };

  const logout = async () => {
    setAuthError(null);
    try {
      await fbSignOut(auth);
    } catch (err) {
      console.error("Logout error:", err);
      setAuthError(err.message);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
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
