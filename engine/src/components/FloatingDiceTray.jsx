import React, { useState, useEffect, useRef, useId, useCallback } from 'react';
import {
  Dices,
  GripHorizontal,
  Minus,
  X,
  ExternalLink,
  CornerDownRight,
  HelpCircle,
  Maximize2
} from 'lucide-react';
import { DiceRollerPanel } from './DiceRoller';
import {
  getTrayUiState,
  setTrayUiState,
  closeFloatingDiceTray,
  toggleFloatingDiceTray,
  getRollLog,
  subscribeToDiceBus
} from '../services/rollLogService';
import { trackEvent } from '../utils/analytics';

const DOCK_ORDER = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];
const DOCK_LABELS = {
  'bottom-right': 'docked bottom right',
  'bottom-left': 'docked bottom left',
  'top-right': 'docked top right',
  'top-left': 'docked top left'
};

export default function FloatingDiceTray({ suppressed = false }) {
  const headingId = useId();
  const dialogRef = useRef(null);
  const handleRef = useRef(null);
  const dragStateRef = useRef({
    active: false,
    dragging: false,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0
  });
  const announceTimerRef = useRef(null);

  const [uiState, setUiState] = useState(() => getTrayUiState());
  const [latestRoll, setLatestRoll] = useState(() => getRollLog()[0] || null);
  const [isDragging, setIsDragging] = useState(false);
  const [showKeyHelp, setShowKeyHelp] = useState(false);
  const [liveMessage, setLiveMessage] = useState('');

  const announce = useCallback((msg) => {
    setLiveMessage(msg);
    if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    announceTimerRef.current = setTimeout(() => {
      setLiveMessage('');
    }, 1200);
  }, []);

  // Subscribe to shared dice bus
  useEffect(() => {
    setUiState(getTrayUiState());
    setLatestRoll(getRollLog()[0] || null);
    return subscribeToDiceBus((msg) => {
      if (msg.type === 'TRAY_STATE_UPDATED') {
        setUiState(msg.state || getTrayUiState());
      } else if (msg.type === 'ROLL_LOG_UPDATED') {
        const list = msg.entries || getRollLog();
        setLatestRoll(list[0] || null);
      }
    });
  }, []);

  // Global Alt+D shortcut to toggle Floating Dice Tray
  useEffect(() => {
    if (suppressed) return () => {};
    const onKeyDown = (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyD') {
        e.preventDefault();
        const next = toggleFloatingDiceTray();
        announce(next.isOpen ? 'Dice Roll tray opened' : 'Dice Roll tray closed');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [suppressed, announce]);

  const computeClampedPosition = useCallback((rawLeft, rawTop) => {
    const el = dialogRef.current;
    const width = el?.offsetWidth || 384;
    const height = el?.offsetHeight || 520;
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const maxTop = Math.max(8, window.innerHeight - height - 8);
    return {
      left: Math.round(Math.max(8, Math.min(rawLeft, maxLeft))),
      top: Math.round(Math.max(8, Math.min(rawTop, maxTop)))
    };
  }, []);

  const computeDockCoordinates = useCallback((preset) => {
    const el = dialogRef.current;
    const width = el?.offsetWidth || 384;
    const height = el?.offsetHeight || 520;
    const pad = 16;
    const topBarOffset = 48;
    switch (preset) {
      case 'bottom-left':
        return { left: pad, top: Math.max(topBarOffset, window.innerHeight - height - pad) };
      case 'top-right':
        return { left: Math.max(pad, window.innerWidth - width - pad), top: topBarOffset };
      case 'top-left':
        return { left: pad, top: topBarOffset };
      case 'bottom-right':
      default:
        return {
          left: Math.max(pad, window.innerWidth - width - pad),
          top: Math.max(topBarOffset, window.innerHeight - height - pad)
        };
    }
  }, []);

  // Sync non-modal native <dialog> open/close & position clamping
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const shouldShowDialog = !suppressed && uiState.isOpen && !uiState.isMinimized;
    if (shouldShowDialog) {
      if (!dialog.open && typeof dialog.show === 'function') {
        dialog.show();
      } else if (!dialog.open) {
        dialog.setAttribute('open', '');
      }
      const coords =
        typeof uiState.x === 'number' && typeof uiState.y === 'number'
          ? computeClampedPosition(uiState.x, uiState.y)
          : computeDockCoordinates(uiState.dockPreset || 'bottom-right');
      dialog.style.left = `${coords.left}px`;
      dialog.style.top = `${coords.top}px`;
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [suppressed, uiState.isOpen, uiState.isMinimized, uiState.x, uiState.y, uiState.dockPreset, computeClampedPosition, computeDockCoordinates]);

  // Re-clamp on viewport resize so panel stays reachable
  useEffect(() => {
    if (suppressed || !uiState.isOpen || uiState.isMinimized) return () => {};
    const handleResize = () => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      const coords =
        typeof uiState.x === 'number' && typeof uiState.y === 'number'
          ? computeClampedPosition(uiState.x, uiState.y)
          : computeDockCoordinates(uiState.dockPreset || 'bottom-right');
      dialog.style.left = `${coords.left}px`;
      dialog.style.top = `${coords.top}px`;
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [suppressed, uiState.isOpen, uiState.isMinimized, uiState.x, uiState.y, uiState.dockPreset, computeClampedPosition, computeDockCoordinates]);

  const handlePointerDown = (event) => {
    if (event.button !== 0) return;
    const dialog = dialogRef.current;
    const handle = handleRef.current;
    if (!dialog || !handle) return;

    const rect = dialog.getBoundingClientRect();
    dragStateRef.current = {
      active: true,
      dragging: false,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top
    };
    if (typeof handle.setPointerCapture === 'function') {
      try {
        handle.setPointerCapture(event.pointerId);
      } catch {
        // Ignore synthetic test events without active pointerId
      }
    }
  };

  const handlePointerMove = (event) => {
    const ds = dragStateRef.current;
    const handle = handleRef.current;
    const dialog = dialogRef.current;
    if (!ds.active || !dialog || !handle) return;
    if (typeof handle.hasPointerCapture === 'function') {
      try {
        if (!handle.hasPointerCapture(event.pointerId) && event.buttons !== 1) return;
      } catch {
        // Allow synthetic pointermove in tests
      }
    }

    const dist = Math.hypot(event.clientX - ds.startX, event.clientY - ds.startY);
    if (!ds.dragging && dist < 4) return;
    if (!ds.dragging) {
      ds.dragging = true;
      setIsDragging(true);
    }

    const next = computeClampedPosition(event.clientX - ds.offsetX, event.clientY - ds.offsetY);
    dialog.style.left = `${next.left}px`;
    dialog.style.top = `${next.top}px`;
  };

  const finishPointerDrag = () => {
    const ds = dragStateRef.current;
    const dialog = dialogRef.current;
    if (!ds.active) return;
    const wasDragging = ds.dragging;
    ds.active = false;
    ds.dragging = false;
    setIsDragging(false);

    if (wasDragging && dialog) {
      const left = parseInt(dialog.style.left, 10);
      const top = parseInt(dialog.style.top, 10);
      if (!Number.isNaN(left) && !Number.isNaN(top)) {
        setTrayUiState({ x: left, y: top });
        announce('Dice Roll tray moved');
      }
    }
  };

  const handleGripKeyDown = (event) => {
    const step = 15;
    let dx = 0;
    let dy = 0;
    let directionLabel = '';

    if (event.key === 'ArrowLeft') {
      dx = -step;
      directionLabel = 'moved left';
    } else if (event.key === 'ArrowRight') {
      dx = step;
      directionLabel = 'moved right';
    } else if (event.key === 'ArrowUp') {
      dy = -step;
      directionLabel = 'moved up';
    } else if (event.key === 'ArrowDown') {
      dy = step;
      directionLabel = 'moved down';
    } else {
      return;
    }

    event.preventDefault();
    const dialog = dialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    const currentLeft = parseInt(dialog.style.left, 10) || rect.left;
    const currentTop = parseInt(dialog.style.top, 10) || rect.top;
    const next = computeClampedPosition(currentLeft + dx, currentTop + dy);
    dialog.style.left = `${next.left}px`;
    dialog.style.top = `${next.top}px`;
    setTrayUiState({ x: next.left, y: next.top });
    announce(`Dice Roll tray ${directionLabel}`);
  };

  const handleCycleDock = () => {
    const currentIdx = DOCK_ORDER.indexOf(uiState.dockPreset || 'bottom-right');
    const nextPreset = DOCK_ORDER[(currentIdx + 1) % DOCK_ORDER.length];
    setTrayUiState({ dockPreset: nextPreset, x: null, y: null });
    announce(`Dice Roll tray ${DOCK_LABELS[nextPreset]}`);
  };

  const handlePopOut = () => {
    trackEvent('dice_tray_popout', { surface: 'machina' });
    const win = window.open(
      '/machina/dice?popup=1',
      'genesisDiceTrayPopup',
      'popup=yes,width=430,height=680,resizable=yes,scrollbars=yes'
    );
    if (win) {
      setTrayUiState({ isMinimized: true });
      announce('Dice Roll tray popped out into separate window');
    }
  };

  const handleClose = () => {
    closeFloatingDiceTray();
    announce('Dice Roll tray closed');
    const trigger = document.getElementById('utility-dice-tray-toggle');
    if (trigger && typeof trigger.focus === 'function') {
      trigger.focus();
    }
  };

  const handleDialogKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      handleClose();
    }
  };

  if (suppressed) return null;

  return (
    <>
      {/* Registered polite live region for accessible drag/dock feedback */}
      <div className="screen-reader-text" aria-live="polite">
        {liveMessage}
      </div>

      {/* Minimized Corner Pill */}
      {uiState.isOpen && uiState.isMinimized && (
        <div
          data-testid="dice-tray-minimized-pill"
          className="genesis-dice-minimized-pill"
        >
          <button
            type="button"
            onClick={() => {
              setTrayUiState({ isMinimized: false });
              announce('Dice Roll tray expanded');
            }}
            className="genesis-dice-pill-expand"
            title="Expand Dice Roll Tray (Alt+D)"
          >
            <Dices className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="font-['Orbitron'] font-bold text-xs">DICE TRAY</span>
            {latestRoll && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-mono text-[11px]">
                {latestRoll.notation}: {latestRoll.sum}
                {latestRoll.outcomeLabel ? ` ${latestRoll.outcomeLabel}` : ''}
              </span>
            )}
            <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close minimized Dice Roll tray"
            className="genesis-dice-pill-close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Non-modal Draggable <dialog> */}
      <dialog
        ref={dialogRef}
        data-testid="floating-dice-tray-dialog"
        className="genesis-dice-tray-dialog"
        aria-labelledby={headingId}
        onKeyDown={handleDialogKeyDown}
      >
        <div className="genesis-dice-tray-header">
          <div className="flex items-center gap-2 min-w-0">
            <button
              ref={handleRef}
              type="button"
              aria-label="Dice Roll tray handle. Use arrow keys to move."
              title="Drag to move or use Arrow keys"
              className={`genesis-dice-drag-handle${isDragging ? ' dragging' : ''}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishPointerDrag}
              onLostPointerCapture={finishPointerDrag}
              onKeyDown={handleGripKeyDown}
            >
              <GripHorizontal className="w-4 h-4" />
            </button>
            <Dices className="w-4 h-4 text-cyan-400 shrink-0" />
            <h2 id={headingId} className="genesis-dice-tray-title">
              Dice Roll Tray
            </h2>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCycleDock}
              aria-label="Snap Dice Roll tray to next screen corner"
              title="Snap to screen corner"
              className="genesis-dice-icon-btn"
            >
              <CornerDownRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowKeyHelp((prev) => !prev)}
              aria-label="Keyboard shortcuts for Dice Roll tray"
              aria-expanded={showKeyHelp ? 'true' : 'false'}
              title="Keyboard shortcuts"
              className="genesis-dice-icon-btn"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handlePopOut}
              aria-label="Pop out Dice Roll tray into separate window"
              title="Pop out into separate window"
              className="genesis-dice-icon-btn"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setTrayUiState({ isMinimized: true });
                announce('Dice Roll tray minimized');
              }}
              aria-label="Minimize Dice Roll tray"
              title="Minimize to corner pill"
              className="genesis-dice-icon-btn"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Dice Roll tray"
              title="Close (Esc)"
              className="genesis-dice-icon-btn genesis-dice-close-btn"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {showKeyHelp && (
          <div className="px-3.5 py-2 bg-cyan-950/40 border-b border-cyan-500/30 text-[11px] font-mono text-cyan-200 space-y-0.5">
            <div>
              <kbd className="px-1 py-0.5 rounded bg-slate-900 border border-slate-700">Alt+D</kbd>{' '}
              Toggle tray anywhere •{' '}
              <kbd className="px-1 py-0.5 rounded bg-slate-900 border border-slate-700">Esc</kbd>{' '}
              Dismiss
            </div>
            <div>
              Focus grip handle +{' '}
              <kbd className="px-1 py-0.5 rounded bg-slate-900 border border-slate-700">← ↑ ↓ →</kbd>{' '}
              Move 15px, or click Corner button to dock.
            </div>
          </div>
        )}

        <div className="genesis-dice-tray-body">
          <DiceRollerPanel compact={true} onPopOut={handlePopOut} />
        </div>
      </dialog>
    </>
  );
}
