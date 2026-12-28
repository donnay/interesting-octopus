import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TapeFeedbackWidget from '../TapeFeedbackWidget';

vi.mock('../../../firebase', () => ({
  auth: { currentUser: null }
}));

describe('TapeFeedbackWidget', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.gtag = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('submits zero-PII 1-tap feedback with reason chip and comment, never leaking comment to GA4', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({ ok: true, feedbackId: 'fb_test_1' })
    }));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <TapeFeedbackWidget
        tapeId="tape_02_rose"
        sessionId="sess_rose_1"
        placement="unlock_page"
        showZineLink
      />
    );

    expect(screen.getByTestId('tape-feedback-widget-unlock_page')).toBeInTheDocument();
    expect(screen.getByText(/Free Printable Zine 02/i)).toBeInTheDocument();

    // Progressive disclosure: reason chips appear after picking sentiment
    expect(screen.queryByTestId('tape-feedback-reason-price')).toBeNull();
    fireEvent.click(screen.getByTestId('tape-feedback-rating-okay'));
    fireEvent.click(screen.getByTestId('tape-feedback-reason-price'));
    fireEvent.change(screen.getByTestId('tape-feedback-comment-unlock_page'), {
      target: { value: 'Secret private note please do not send to GA4' }
    });

    fireEvent.click(screen.getByTestId('tape-feedback-submit-unlock_page'));

    await waitFor(() => {
      expect(screen.getByTestId('tape-feedback-thanks-unlock_page')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/tape/feedback');
    expect(JSON.parse(opts.body)).toEqual({
      tapeId: 'tape_02_rose',
      sessionId: 'sess_rose_1',
      placement: 'unlock_page',
      rating: 'okay',
      reasonTag: 'price',
      comment: 'Secret private note please do not send to GA4'
    });

    expect(window.gtag).toHaveBeenCalledWith('event', 'tape_feedback_submit', {
      engine_module: 'tapes_unlock',
      tape_id: 'tape_02_rose',
      placement: 'unlock_page',
      rating: 'okay',
      reason_tag: 'price'
    });
    expect(JSON.stringify(window.gtag.mock.calls)).not.toContain('Secret private note');
    expect(window.sessionStorage.getItem('genesis_tape_feedback_sess_rose_1_unlock_page')).toBe(
      'submitted'
    );
  });

  it('persists dismissal in sessionStorage per (sessionId, placement)', () => {
    const { unmount } = render(
      <TapeFeedbackWidget
        tapeId="tape_01_sedna"
        sessionId="sess_abc"
        placement="side_a_console"
      />
    );

    fireEvent.click(screen.getByTestId('tape-feedback-dismiss-side_a_console'));
    expect(screen.queryByTestId('tape-feedback-widget-side_a_console')).toBeNull();
    unmount();

    // Re-mounting same (sessionId, placement) stays hidden
    render(
      <TapeFeedbackWidget
        tapeId="tape_01_sedna"
        sessionId="sess_abc"
        placement="side_a_console"
      />
    );
    expect(screen.queryByTestId('tape-feedback-widget-side_a_console')).toBeNull();

    // Different placement still renders cleanly
    render(
      <TapeFeedbackWidget
        tapeId="tape_01_sedna"
        sessionId="sess_abc"
        placement="act3_obituary"
      />
    );
    expect(screen.getByTestId('tape-feedback-widget-act3_obituary')).toBeInTheDocument();
  });
});
