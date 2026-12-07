import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MachinaTutorial from '../MachinaTutorial';
import {
  TUTORIAL_STOPS,
  TUTORIAL_STORAGE_KEY,
  loadTutorialState,
  saveTutorialState,
  resetTutorialState,
  resolveTutorialToolId
} from '../../data/machinaTutorial';

describe('machinaTutorial data & persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('resolves canonical routes and aliases to tutorial tool IDs', () => {
    expect(resolveTutorialToolId('/machina/generator')).toBe('generator');
    expect(resolveTutorialToolId('/create')).toBe('manual');
    expect(resolveTutorialToolId('/outfitter')).toBe('shop');
    expect(resolveTutorialToolId('/character-life')).toBe('life');
    expect(resolveTutorialToolId('/wizard')).toBe('combat');
    expect(resolveTutorialToolId('/navigation')).toBe('flight');
    expect(resolveTutorialToolId('/personalities')).toBe('universe');
    expect(resolveTutorialToolId('/squads')).toBe('teams');
    expect(resolveTutorialToolId('/ai-key')).toBe('mcp');
    expect(resolveTutorialToolId('/share/abc')).toBeNull();
  });

  it('persists and resets tutorial state in localStorage', () => {
    expect(loadTutorialState()).toEqual({
      hasSeenWelcome: false,
      jitEnabled: true,
      seenTools: []
    });

    saveTutorialState({
      hasSeenWelcome: true,
      jitEnabled: true,
      seenTools: ['generator', 'shop']
    });
    expect(JSON.parse(window.localStorage.getItem(TUTORIAL_STORAGE_KEY)).seenTools).toEqual([
      'generator',
      'shop'
    ]);

    const reset = resetTutorialState();
    expect(reset).toEqual({
      hasSeenWelcome: true,
      jitEnabled: true,
      seenTools: []
    });
    expect(loadTutorialState().seenTools).toEqual([]);
  });
});

describe('MachinaTutorial UI', () => {
  it('renders first-visit Welcome Modal with all three actions', () => {
    const onEnableJit = vi.fn();
    const onStartTour = vi.fn();
    const onSkipWelcome = vi.fn();

    render(
      <MachinaTutorial
        mode="welcome"
        activeToolId="generator"
        tutorialState={{ hasSeenWelcome: false, jitEnabled: true, seenTools: [] }}
        onEnableJit={onEnableJit}
        onStartTour={onStartTour}
        onSkipWelcome={onSkipWelcome}
      />
    );

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Welcome to theEngine')).toBeTruthy();

    fireEvent.click(screen.getByText(/Just-in-Time Tips as I Explore/i));
    expect(onEnableJit).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText(/Start 2-Minute Guided Tour/i));
    expect(onStartTour).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText(/Skip for now/i));
    expect(onSkipWelcome).toHaveBeenCalledTimes(1);
  });

  it('renders non-blocking Just-in-Time coach card for the active tool', () => {
    const onDismissCard = vi.fn();
    const onOpenHub = vi.fn();

    render(
      <MachinaTutorial
        mode="jit"
        activeToolId="combat"
        tutorialState={{ hasSeenWelcome: true, jitEnabled: true, seenTools: ['generator'] }}
        onDismissCard={onDismissCard}
        onOpenHub={onOpenHub}
      />
    );

    expect(screen.getByText('Just-in-Time Tip')).toBeTruthy();
    expect(screen.getByText('Combat Wizard')).toBeTruthy();

    fireEvent.click(screen.getByText('Got it'));
    expect(onDismissCard).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('All Tools'));
    expect(onOpenHub).toHaveBeenCalledTimes(1);
  });

  it('steps through Guided Tour and shows Finish Tour on final stop', () => {
    const onTourStep = vi.fn();
    const onDismissCard = vi.fn();

    const { rerender } = render(
      <MachinaTutorial
        mode="tour"
        activeToolId="generator"
        tourIndex={0}
        tutorialState={{ hasSeenWelcome: true, jitEnabled: true, seenTools: ['generator'] }}
        onTourStep={onTourStep}
        onDismissCard={onDismissCard}
      />
    );

    expect(screen.getByText(`Guided Tour • Step 1 of ${TUTORIAL_STOPS.length}`)).toBeTruthy();
    expect(screen.getByText('Back').closest('button').disabled).toBe(true);

    fireEvent.click(screen.getByText('Next'));
    expect(onTourStep).toHaveBeenCalledWith(1);

    rerender(
      <MachinaTutorial
        mode="tour"
        activeToolId="mcp"
        tourIndex={TUTORIAL_STOPS.length - 1}
        tutorialState={{ hasSeenWelcome: true, jitEnabled: true, seenTools: [] }}
        onTourStep={onTourStep}
        onDismissCard={onDismissCard}
      />
    );

    fireEvent.click(screen.getByText('Finish Tour'));
    expect(onDismissCard).toHaveBeenCalledTimes(1);
  });

  it('renders Tutorial Hub with progress, reset, and tool jump', () => {
    const onJumpToTool = vi.fn();
    const onResetTips = vi.fn();
    const onToggleJit = vi.fn();

    render(
      <MachinaTutorial
        mode="hub"
        activeToolId="shop"
        tutorialState={{ hasSeenWelcome: true, jitEnabled: true, seenTools: ['generator', 'shop'] }}
        onJumpToTool={onJumpToTool}
        onResetTips={onResetTips}
        onToggleJit={onToggleJit}
      />
    );

    expect(screen.getByText(`2 of ${TUTORIAL_STOPS.length} tools explored (17%)`)).toBeTruthy();

    fireEvent.click(screen.getByText('Flight Calculator'));
    expect(onJumpToTool).toHaveBeenCalledWith(expect.objectContaining({ id: 'flight' }));

    fireEvent.click(screen.getByText('Reset All Tips'));
    expect(onResetTips).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggleJit).toHaveBeenCalledWith(false);
  });
});
