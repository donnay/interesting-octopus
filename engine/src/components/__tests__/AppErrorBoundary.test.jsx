import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AppErrorBoundary from '../AppErrorBoundary';
import { FIRESTORE_MEMORY_FALLBACK_KEY, FIRESTORE_RELOAD_GUARD_KEY } from '../../utils/errorRecovery';

function ThrowError({ error }) {
  throw error;
}

describe('AppErrorBoundary', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    window.sessionStorage.clear();
    window.gtag = vi.fn();
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('renders children normally when no error is thrown', () => {
    render(
      <AppErrorBoundary>
        <div>Healthy module</div>
      </AppErrorBoundary>
    );
    expect(screen.getByText('Healthy module')).toBeInTheDocument();
  });

  it('renders recovery UI with navigation links and reports fatal GA4 exception on render crash', () => {
    render(
      <AppErrorBoundary>
        <ThrowError error={new Error('Render explosion')} />
      </AppErrorBoundary>
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Character Generator' })).toHaveAttribute('href', '/machina/generator');
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'exception',
      expect.objectContaining({
        description: 'Render explosion',
        fatal: 'true',
        surface: 'machina',
        error_kind: 'render'
      })
    );
  });

  it('shows update copy for stale dynamic chunk load errors', () => {
    render(
      <AppErrorBoundary>
        <ThrowError error={new Error('Failed to fetch dynamically imported module')} />
      </AppErrorBoundary>
    );
    expect(screen.getByText('Module Update Detected')).toBeInTheDocument();
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'exception',
      expect.objectContaining({
        error_kind: 'chunk_load'
      })
    );
  });

  it('trips memory fallback circuit-breaker on Firestore assertion failure without reload loop', () => {
    // Pre-set reload guard so jsdom doesn't try to execute window.location.reload()
    window.sessionStorage.setItem(FIRESTORE_RELOAD_GUARD_KEY, '1');
    render(
      <AppErrorBoundary>
        <ThrowError
          error={new Error('FIRESTORE (13.4.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815)')}
        />
      </AppErrorBoundary>
    );
    expect(screen.getByText('Session Sync Interrupted')).toBeInTheDocument();
    expect(window.sessionStorage.getItem(FIRESTORE_MEMORY_FALLBACK_KEY)).toBe('1');
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'exception',
      expect.objectContaining({
        error_kind: 'firestore_assertion',
        fatal: 'true'
      })
    );
  });

  it('supports compact fallback mode and invokes onReset when dismissed', () => {
    const onReset = vi.fn();
    render(
      <AppErrorBoundary compact={true} onReset={onReset}>
        <ThrowError error={new Error('Modal crash')} />
      </AppErrorBoundary>
    );
    expect(screen.getByRole('button', { name: 'Reload Page' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
