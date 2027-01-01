import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider } from 'firebase/app-check';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import { getStorage } from 'firebase/storage';
import { hasFirestoreMemoryFallback } from './utils/errorRecovery';

export function resolveFirestoreCache() {
  // Always use memoryLocalCache() across all browsers to eliminate IndexedDB
  // mutation-queue corruption (b7de/b815) and Safari/WebKit multi-tab lease crashes.
  return memoryLocalCache();
}

export function isUsingFirestoreMemoryFallback() {
  return hasFirestoreMemoryFallback();
}

const firebaseConfig = {
  apiKey: "AIzaSyCFtk69FaCrpnLLinOgYzTWXBk0Hwxott8",
  authDomain: "genesisrpg.com",
  projectId: "genesisrpg-site",
  storageBucket: "genesisrpg-site.firebasestorage.app",
  messagingSenderId: "1053533444020",
  appId: "1:1053533444020:web:08980b8f389078816dc4e1",
  measurementId: "G-WQ787F9BJ0",
};

export const app = initializeApp(firebaseConfig);

// Firebase App Check bot/abuse protection (Monitor-only until enforced in Firebase Console).
// Public reCAPTCHA Enterprise site key for genesisrpg.com; skipped on localhost/automated E2E.
const DEFAULT_APPCHECK_ENTERPRISE_KEY = '6Le6hVYuAAAAAMDUgRdv1z1CmquKW9Q997AWrQw6';
const appCheckEnterpriseKey =
  import.meta.env?.VITE_FIREBASE_APPCHECK_ENTERPRISE_KEY || DEFAULT_APPCHECK_ENTERPRISE_KEY;
const appCheckV3Key = import.meta.env?.VITE_FIREBASE_APPCHECK_KEY;
const isLocalOrAutomated =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    navigator.webdriver === true);

if (typeof window !== 'undefined' && !isLocalOrAutomated && (appCheckEnterpriseKey || appCheckV3Key)) {
  try {
    const provider = appCheckEnterpriseKey
      ? new ReCaptchaEnterpriseProvider(appCheckEnterpriseKey)
      : new ReCaptchaV3Provider(appCheckV3Key);
    initializeAppCheck(app, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn('Firebase App Check initialization skipped:', err?.message || err);
  }
}

export const auth = getAuth(app);
export const functions = getFunctions(app);
export const storage = getStorage(app);
export const db = initializeFirestore(app, {
  localCache: resolveFirestoreCache(),
  experimentalAutoDetectLongPolling: true,
});


