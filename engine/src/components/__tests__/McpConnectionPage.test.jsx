import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import McpConnectionPage from '../McpConnectionPage';

describe('McpConnectionPage (/machina/mcp)', () => {
  it('renders public https://genesisrpg.com/mcp endpoint, client snippets, and copies via click fallback', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    });

    render(
      <MemoryRouter>
        <McpConnectionPage />
      </MemoryRouter>
    );

    expect(screen.getByText('https://genesisrpg.com/mcp')).toBeInTheDocument();
    expect(screen.getByText('Claude Desktop (claude_desktop_config.json)')).toBeInTheDocument();
    expect(screen.getByText('Cursor (.cursor/mcp.json)')).toBeInTheDocument();

    const copyBtn = screen.getByRole('button', { name: 'Copy public MCP endpoint URL' });
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('https://genesisrpg.com/mcp');
    });
  });
});
