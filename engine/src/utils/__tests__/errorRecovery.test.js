import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  FIRESTORE_MEMORY_FALLBACK_KEY,
  FIRESTORE_RELOAD_GUARD_KEY,
  CHUNK_RELOAD_GUARD_KEY,
  isBrowserExtensionSource,
  isFirestoreAssertionError,
  isChunkLoadError,
  hasFirestoreMemoryFallback,
  tripFirestoreMemoryFallback,
  attemptSingleReload,
  recoverFromFirestoreAssertion,
  lazyWithRetry
} from '../errorRecovery';

describe('errorRecovery utilities', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('detects Firestore b815/b7de internal assertion failures and ignores ordinary errors', () => {
    const clarityTrace =
      'FIRESTORE (13.4.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815) CONTEXT: {"VE":"FIRESTORE (13.4.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b7de) CONTEXT: {\\"batchId\\":1}"}';
    expect(isFirestoreAssertionError(clarityTrace)).toBe(true);
    expect(isFirestoreAssertionError(new Error('INTERNAL ASSERTION FAILED: Unexpected state (ID: b7de)'))).toBe(true);
    expect(isFirestoreAssertionError(new Error('Network request failed'))).toBe(false);
    expect(isFirestoreAssertionError('')).toBe(false);
  });

  it('detects dynamic import chunk load errors accurately', () => {
    expect(isChunkLoadError({ name: 'ChunkLoadError', message: 'Loading chunk 12 failed.' })).toBe(true);
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://genesisrpg.com/machina/assets/foo.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
  });

  it('identifies browser extension error sources', () => {
    expect(isBrowserExtensionSource('chrome-extension://abcdef/content.js')).toBe(true);
    expect(isBrowserExtensionSource('moz-extension://12345/inject.js')).toBe(true);
    expect(isBrowserExtensionSource('safari-extension://abc/script.js')).toBe(true);
    expect(isBrowserExtensionSource('safari-web-extension://abc/script.js')).toBe(true);
    expect(isBrowserExtensionSource('https://genesisrpg.com/machina/assets/index.js')).toBe(false);
    expect(isBrowserExtensionSource('')).toBe(false);
  });

  it('trips and reads the Firestore memory cache fallback flag in sessionStorage', () => {
    expect(hasFirestoreMemoryFallback()).toBe(false);
    expect(tripFirestoreMemoryFallback()).toBe(true);
    expect(window.sessionStorage.getItem(FIRESTORE_MEMORY_FALLBACK_KEY)).toBe('1');
    expect(hasFirestoreMemoryFallback()).toBe(true);
  });

  it('guards reload attempts with sessionStorage so recovery never loops', () => {
    const reload = vi.fn();
    expect(attemptSingleReload(CHUNK_RELOAD_GUARD_KEY, reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(attemptSingleReload(CHUNK_RELOAD_GUARD_KEY, reload)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('trips memory fallback and performs a single reload on Firestore assertion errors', () => {
    const reload = vi.fn();
    expect(recoverFromFirestoreAssertion(new Error('Regular failure'), { reload })).toEqual({
      matched: false,
      reloaded: false
    });
    expect(hasFirestoreMemoryFallback()).toBe(false);

    const fatalErr = new Error('FIRESTORE (13.4.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815)');
    expect(recoverFromFirestoreAssertion(fatalErr, { reload })).toEqual({
      matched: true,
      reloaded: true
    });
    expect(hasFirestoreMemoryFallback()).toBe(true);
    expect(window.sessionStorage.getItem(FIRESTORE_RELOAD_GUARD_KEY)).toBe('1');
    expect(reload).toHaveBeenCalledTimes(1);

    // Second occurrence in same session does not loop
    expect(recoverFromFirestoreAssertion(fatalErr, { reload })).toEqual({
      matched: true,
      reloaded: false
    });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('lazyWithRetry triggers one guarded reload for chunk failures and rethrows on repeat or non-chunk errors', async () => {
    const reload = vi.fn();
    const chunkErr = new TypeError('Failed to fetch dynamically imported module');

    const firstLazy = lazyWithRetry(() => Promise.reject(chunkErr), { reload });
    const firstResult = firstLazy._payload._result();
    let settled = false;
    firstResult.then(
      () => { settled = true; },
      () => { settled = true; }
    );
    await new Promise((r) => setTimeout(r, 10));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(settled).toBe(false);

    // Repeat chunk failure after guard is set must reject so ErrorBoundary displays fallback UI
    const secondLazy = lazyWithRetry(() => Promise.reject(chunkErr), { reload });
    await expect(secondLazy._payload._result()).rejects.toThrow('Failed to fetch dynamically imported module');
    expect(reload).toHaveBeenCalledTimes(1);

    // Non-chunk error rejects immediately without reloading
    window.sessionStorage.clear();
    const otherLazy = lazyWithRetry(() => Promise.reject(new Error('Syntax boom')), { reload });
    await expect(otherLazy._payload._result()).rejects.toThrow('Syntax boom');
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
