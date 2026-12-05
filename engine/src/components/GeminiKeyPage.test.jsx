import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const mockUseAuth = vi.fn();
vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
  isRegisteredUser: (u) => Boolean(u && !u.isAnonymous)
}));

import GeminiKeyPage from './GeminiKeyPage';

describe('GeminiKeyPage Component', () => {
  beforeEach(() => {
    localStorage.clear();
    mockUseAuth.mockReturnValue({
      user: { uid: 'user-1', email: 'agent@genesisrpg.com', isAnonymous: false }
    });
    vi.spyOn(window, 'confirm').mockImplementation(() => true);
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('blocks unauthenticated and anonymous users from saving a Gemini API key', () => {
    const onOpenAuth = vi.fn();
    mockUseAuth.mockReturnValue({ user: { uid: 'anon-1', isAnonymous: true } });
    render(<GeminiKeyPage onOpenAuth={onOpenAuth} />);

    expect(screen.getByText(/non-anonymous/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/AIzaSy\.\.\./i)).toBeDisabled();
    expect(screen.getByRole('button', { name: /Save & Apply Key/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Sign In \/ Create Account/i }));
    expect(onOpenAuth).toHaveBeenCalledTimes(1);
  });

  it('renders unconfigured state when no API key is in localStorage', () => {
    render(<GeminiKeyPage />);
    expect(screen.getByText(/NO KEY STORED/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/AIzaSy\.\.\./i)).toBeInTheDocument();
  });

  it('saves an API key to localStorage when submitted', () => {
    window.gtag = vi.fn();
    render(<GeminiKeyPage />);
    const input = screen.getByPlaceholderText(/AIzaSy\.\.\./i);
    const saveButton = screen.getByRole('button', { name: /Save & Apply Key/i });

    fireEvent.change(input, { target: { value: 'AIzaSyFakeKeyTest123456789' } });
    fireEvent.click(saveButton);

    expect(localStorage.getItem('genesis_gemini_api_key')).toBe('AIzaSyFakeKeyTest123456789');
    expect(screen.getByText(/KEY ACTIVE/i)).toBeInTheDocument();
    expect(window.gtag).toHaveBeenCalledWith('event', 'ai_key_configure', {
      engine_module: 'ai_key',
      action: 'save',
      surface: 'page'
    });
  });

  it('clears stored API key when Clear Stored Key button is clicked', () => {
    window.gtag = vi.fn();
    localStorage.setItem('genesis_gemini_api_key', 'AIzaSyFakeKeyTest123456789');
    render(<GeminiKeyPage />);
    
    expect(screen.getByText(/KEY ACTIVE/i)).toBeInTheDocument();
    const clearButton = screen.getByRole('button', { name: /Clear Stored Key/i });
    fireEvent.click(clearButton);

    expect(localStorage.getItem('genesis_gemini_api_key')).toBeNull();
    expect(screen.getByText(/NO KEY STORED/i)).toBeInTheDocument();
    expect(window.gtag).toHaveBeenCalledWith('event', 'ai_key_configure', {
      engine_module: 'ai_key',
      action: 'clear',
      surface: 'page'
    });
  });
});
