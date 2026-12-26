import React, { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import AdminAdventureEditor from '../AdminAdventureEditor';
import { buildBlankStandardAdventure } from '../../../data/adventureSchema';

function Harness({ isCreate = true }) {
  const [draft, setDraft] = useState(() =>
    buildBlankStandardAdventure({ uid: 'staff-1', email: 'kevin@theengine.com' })
  );
  return (
    <AdminAdventureEditor
      draft={draft}
      isCreate={isCreate}
      currentUser={{ uid: 'staff-1', email: 'kevin@theengine.com' }}
      onReplaceDraft={setDraft}
      onUpdateField={(k, v) => setDraft((prev) => ({ ...prev, [k]: v }))}
      inputCls="input"
      labelCls="label"
    />
  );
}

describe('AdminAdventureEditor', () => {
  it('switches between Standard, Mini-Zine, and Digital Tape formats and shows live validation', () => {
    render(<Harness />);
    expect(screen.getByText(/Schema Valid — Ready to Save or Export/i)).toBeInTheDocument();

    // Switch to Mini-Adventure Zine
    fireEvent.click(screen.getByRole('button', { name: /Mini-Adventure Zine/i }));
    expect(screen.getByText(/Printable PDF URL/i)).toBeInTheDocument();

    // Switch to Solo / Co-op Digital Tape
    fireEvent.click(screen.getByRole('button', { name: /Solo \/ Co-op Digital Tape/i }));
    expect(screen.getByRole('heading', { name: /Digital Tape Cartridge/i })).toBeInTheDocument();
    expect(screen.getByText(/Act \/ Node Graph/i)).toBeInTheDocument();
    expect(screen.getByText(/Schema Valid — Ready to Save or Export/i)).toBeInTheDocument();
  });

  it('adds a scene in Standard mode and toggles the BYOK AI Draft panel', () => {
    render(<Harness />);
    expect(screen.getByText(/Scenes \(1\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add Scene/i }));
    expect(screen.getByText(/Scenes \(2\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /BYOK AI Draft/i }));
    expect(screen.getByText(/BYOK AI Draft with Gemini \(\$0 Server Cost\)/i)).toBeInTheDocument();
  });
});
