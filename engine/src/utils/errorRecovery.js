import { lazy } from 'react';

export const FIRESTORE_MEMORY_FALLBACK_KEY = 'genesis_firestore_memory_fallback';
export const FIRESTORE_RELOAD_GUARD_KEY = 'genesis_firestore_assertion_reloaded';
export const CHUNK_RELOAD_GUARD_KEY = 'genesis_chunk_reload_attempted';

const EXTENSION_SOURCE_RE = /^(?:chrome|moz|safari|safari-web)-extension:\/\//i;
const CHUNK_ERROR_RE =
  /(?:ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module)/i;
const FIRESTORE_ASSERTION_RE = /INTERNAL ASSERTION FAILED/i;
const FIRESTORE_SIGNATURE_RE = /FIRESTORE|\bb815\b|\bb7de\b/i;

function extractErrorText(input) {
  if (!input) return '';
  if (typeof input === 'string') return input;
  const parts = [];
  if (input.name) parts.push(String(input.name));
  if (input.message) parts.push(String(input.message));
  if (input.stack) parts.push(String(input.stack));
  return parts.join(' ');
}

export function isBrowserExtensionSource(source = '') {
  const raw = String(source || '').trim();
  if (!raw) return false;
  if (EXTENSION_SOURCE_RE.test(raw)) return true;
  return /(?:chrome|moz|safari|safari-web)-extension:\/\//i.test(raw);
}

export function isFirestoreAssertionError(input) {
  const text = extractErrorText(input);
  if (!text) return false;
  return FIRESTORE_ASSERTION_RE.test(text) && FIRESTORE_SIGNATURE_RE.test(text);
}

export function isChunkLoadError(input) {
  const text = extractErrorText(input);
  if (!text) return false;
  return CHUNK_ERROR_RE.test(text);
}

export function hasFirestoreMemoryFallback() {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage?.getItem(FIRESTORE_MEMORY_FALLBACK_KEY) === '1';
  } catch {
    return false;
  }
}

export function tripFirestoreMemoryFallback() {
  if (typeof window === 'undefined') return false;
  try {
    window.sessionStorage?.setItem(FIRESTORE_MEMORY_FALLBACK_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export function attemptSingleReload(guardKey, reloadFn) {
  if (typeof window === 'undefined' || !guardKey) return false;
  try {
    if (!window.sessionStorage) return false;
    if (window.sessionStorage.getItem(guardKey) === '1') {
      return false;
    }
    window.sessionStorage.setItem(guardKey, '1');
  } catch {
    // Without sessionStorage we cannot guarantee loop safety; surface fallback UI instead.
    return false;
  }

  const doReload =
    typeof reloadFn === 'function' ? reloadFn : () => window.location.reload();
  try {
    doReload();
    return true;
  } catch {
    return false;
  }
}

export function recoverFromFirestoreAssertion(input, options = {}) {
  if (!isFirestoreAssertionError(input)) {
    return { matched: false, reloaded: false };
  }
  tripFirestoreMemoryFallback();
  const reloaded = attemptSingleReload(FIRESTORE_RELOAD_GUARD_KEY, options.reload);
  return { matched: true, reloaded };
}

export function lazyWithRetry(importFn, options = {}) {
  const guardKey = options.guardKey || CHUNK_RELOAD_GUARD_KEY;
  return lazy(() =>
    importFn().catch((err) => {
      if (isChunkLoadError(err) && attemptSingleReload(guardKey, options.reload)) {
        // Keep Suspense fallback visible while the browser completes the single recovery reload.
        return new Promise(() => {});
      }
      throw err;
    })
  );
}
