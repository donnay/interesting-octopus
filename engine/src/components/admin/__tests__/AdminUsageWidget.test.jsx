import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AdminUsageWidget from '../AdminUsageWidget';
import * as adminService from '../../../services/adminService';

vi.mock('../../../services/adminService', () => ({
  getAdminUsageMetrics: vi.fn()
}));

const MOCK_METRICS = {
  projectId: 'genesisrpg-site',
  window: 'mtd',
  daysInWindow: 8,
  generatedAt: '2026-12-08T17:00:00.000Z',
  cached: false,
  pricingBasis: 'estimated_blaze',
  billingConsoleUrl: 'https://console.cloud.google.com/billing/linkedaccount?project=genesisrpg-site',
  agent: {
    serviceName: 'genesismcpdemo',
    requests: 420,
    okRequests: 410,
    clientErrors: 10,
    serverErrors: 0,
    errorRatePct: 2.4,
    billableSeconds: 180
  },
  functions: {
    totalInvocations: 95,
    errorInvocations: 1,
    byFunction: [
      { name: 'getAdminOverview', invocations: 60, errors: 0 },
      { name: 'sendTeamInviteEmail', invocations: 35, errors: 1 }
    ]
  },
  firestore: {
    reads: 12400,
    writes: 340,
    deletes: 18
  },
  storage: {
    totalBytes: 15 * 1024 * 1024,
    buckets: [{ name: 'genesisrpg-site.firebasestorage.app', bytes: 6 * 1024 * 1024 }]
  },
  cost: {
    totalEstimatedUsd: 0,
    breakdown: {
      agentAndFunctionsUsd: 0,
      firestoreUsd: 0,
      storageUsd: 0
    },
    quotas: {
      invocations: { used: 515, freeTier: 533333, pct: 0.1 },
      agentComputeSec: { used: 180, freeTier: 48000, pct: 0.4 },
      firestoreReads: { used: 12400, freeTier: 400000, pct: 3.1 },
      firestoreWrites: { used: 340, freeTier: 160000, pct: 0.2 },
      firestoreDeletes: { used: 18, freeTier: 160000, pct: 0 },
      storageBytes: { used: 15 * 1024 * 1024, freeTier: 5 * 1024 * 1024 * 1024, pct: 0.3 }
    }
  },
  digitalTapesAi: {
    today: { sessionsCreated: 5, hostedTurns: 12, byokTurns: 2, promptTokens: 4000, outputTokens: 800, estimatedCostUsd: 0.05 },
    mtd: { sessionsCreated: 20, hostedTurns: 90, byokTurns: 10, promptTokens: 32000, outputTokens: 5000, estimatedCostUsd: 0.42 },
    revenueToday: { grossUsd: 5.99, netUsd: 5.5, ordersCount: 1 },
    revenueMtd: { grossUsd: 23.96, netUsd: 21.5, ordersCount: 4 },
    funnelToday: { sideACliffhangers: 2, paywallViews: 2, checkoutStarts: 1, sources: { command_deck: 2 } },
    funnelMtd: {
      sideACliffhangers: 10,
      paywallViews: 8,
      checkoutStarts: 5,
      sources: { command_deck: 5, shelf_header: 2, shelf_card: 1, plans: 0, direct: 0 }
    },
    feedbackToday: { totalCount: 1, lovedCount: 1, okayCount: 0, roughCount: 0 },
    feedbackMtd: { totalCount: 3, lovedCount: 2, okayCount: 1, roughCount: 0 },
    recentFeedback: [
      {
        id: 'fb_1',
        tapeId: 'tape_01_sedna',
        placement: 'act3_obituary',
        rating: 'loved',
        reasonTag: 'want_more_tapes',
        comment: 'Loved the zero-G trauma rolls!',
        createdAtIso: '2026-12-08T16:30:00.000Z'
      }
    ]
  }
};

describe('AdminUsageWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminService.getAdminUsageMetrics.mockResolvedValue(MOCK_METRICS);
  });

  it('loads MTD usage metrics, switches windows, and toggles breakdown drawer', async () => {
    render(<AdminUsageWidget />);

    await waitFor(() => {
      expect(screen.getByText('420')).toBeInTheDocument();
    });

    expect(adminService.getAdminUsageMetrics).toHaveBeenCalledWith('mtd', { forceRefresh: false });
    expect(screen.getByText(/EST\. \$0\.00 \(MTD\)/i)).toBeInTheDocument();
    expect(screen.getByText(/15\.00 MiB/i)).toBeInTheDocument();

    // Conversion funnel rates & player feedback summary
    const funnelStrip = screen.getByTestId('digital-tapes-funnel-strip');
    expect(funnelStrip).toHaveTextContent('50%'); // 10/20 Session -> Side A
    expect(funnelStrip).toHaveTextContent('80%'); // 8/10 Side A -> Paywall & 4/5 Checkout -> Paid
    expect(funnelStrip).toHaveTextContent('62.5%'); // 5/8 Paywall -> Checkout
    expect(funnelStrip).toHaveTextContent('20% Session → Paid'); // 4/20 overall
    expect(funnelStrip).toHaveTextContent('shelf_header: 2');

    const fbPanel = screen.getByTestId('digital-tapes-feedback-panel');
    expect(fbPanel).toHaveTextContent('Loved 2');
    expect(fbPanel).toHaveTextContent('Okay 1');
    expect(fbPanel).toHaveTextContent('Loved the zero-G trauma rolls!');

    // Switch time window to 24H
    fireEvent.click(screen.getByRole('button', { name: '24H' }));
    await waitFor(() => {
      expect(adminService.getAdminUsageMetrics).toHaveBeenCalledWith('24h', { forceRefresh: false });
    });

    // Expand breakdown drawer
    fireEvent.click(screen.getByRole('button', { name: /BREAKDOWN/i }));
    expect(screen.getByText(/Blaze Free-Tier Headroom/i)).toBeInTheDocument();
    expect(screen.getByText('getAdminOverview')).toBeInTheDocument();
    expect(screen.getByText('genesisrpg-site.firebasestorage.app')).toBeInTheDocument();
  });

  it('displays an alert when usage metrics fail to load', async () => {
    adminService.getAdminUsageMetrics.mockRejectedValueOnce(new Error('Monitoring permission denied'));
    render(<AdminUsageWidget />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Monitoring permission denied');
    });
  });
});
