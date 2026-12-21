import { useRef, useState, useEffect, useCallback } from 'react';

/**
 * Zero-asset Web Audio API synthesizer for the 1988 CRT Digital Tape Console.
 * Opt-in only (muted by default) so autoplay policies are never violated.
 */
export function useTapeAudio() {
  const [enabled, setEnabled] = useState(false);
  const ctxRef = useRef(null);
  const droneRef = useRef(null);

  const ensureContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  const stopDrone = useCallback(() => {
    try {
      if (droneRef.current) {
        droneRef.current.osc.stop();
        droneRef.current.osc.disconnect();
        droneRef.current.gain.disconnect();
        droneRef.current = null;
      }
    } catch {
      droneRef.current = null;
    }
  }, []);

  const startDrone = useCallback(() => {
    const ctx = ensureContext();
    if (!ctx || droneRef.current) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(58, ctx.currentTime);
      gain.gain.setValueAtTime(0.015, ctx.currentTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(140, ctx.currentTime);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      droneRef.current = { osc, gain };
    } catch {
      // Ignore audio errors in restricted environments
    }
  }, [ensureContext]);

  const toggleAudio = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      if (next) {
        startDrone();
      } else {
        stopDrone();
      }
      return next;
    });
  }, [startDrone, stopDrone]);

  const playCue = useCallback(
    (cue) => {
      if (!enabled) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const now = ctx.currentTime;

        if (cue === 'ALARM') {
          osc.type = 'square';
          osc.frequency.setValueAtTime(540, now);
          osc.frequency.setValueAtTime(380, now + 0.14);
          gain.gain.setValueAtTime(0.06, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.35);
        } else if (cue === 'FLIP') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(70, now + 0.18);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.23);
        } else if (cue === 'ROLL') {
          // Staggered 5-tap polyhedral d10 clatter settling over ~480ms
          const offsets = [0, 0.065, 0.145, 0.245, 0.37];
          const freqs = [920, 740, 1080, 660, 520];
          offsets.forEach((off, i) => {
            const tapOsc = ctx.createOscillator();
            const tapGain = ctx.createGain();
            tapOsc.type = 'triangle';
            tapOsc.frequency.setValueAtTime(freqs[i], now + off);
            tapOsc.frequency.exponentialRampToValueAtTime(220, now + off + 0.035);
            tapGain.gain.setValueAtTime(0.055 - i * 0.007, now + off);
            tapGain.gain.exponentialRampToValueAtTime(0.001, now + off + 0.04);
            tapOsc.connect(tapGain);
            tapGain.connect(ctx.destination);
            tapOsc.start(now + off);
            tapOsc.stop(now + off + 0.045);
          });
          osc.disconnect();
          gain.disconnect();
        } else {
          // Relay click / dot-matrix chirp
          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.exponentialRampToValueAtTime(440, now + 0.06);
          gain.gain.setValueAtTime(0.04, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.08);
        }
      } catch {
        // Ignore audio errors
      }
    },
    [enabled, ensureContext]
  );

  useEffect(() => () => stopDrone(), [stopDrone]);

  return { enabled, toggleAudio, playCue };
}
