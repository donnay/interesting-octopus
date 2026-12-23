import { useRef, useState, useEffect, useCallback } from 'react';

/**
 * Zero-asset Web Audio API synthesizer for the 1988 CRT Digital Tape Console.
 * Opt-in only (muted by default) so autoplay policies are never violated.
 *
 * iOS Safari notes:
 * - AudioContext creation, resume(), and initial playback MUST execute synchronously
 *   inside the user tap handler (never deferred inside a React setState updater).
 * - Setting navigator.audioSession.type = 'playback' (iOS 17+) lets SFX play even
 *   when the iPhone hardware Silent/Ringer switch is flipped on.
 */
function configurePlaybackSession() {
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      navigator.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on browsers without AudioSession API
  }
}

function scheduleCue(ctx, cue) {
  const now = ctx.currentTime;

  if (cue === 'ALARM') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.setValueAtTime(410, now + 0.14);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.37);
  } else if (cue === 'FLIP') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.2);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  } else if (cue === 'ROLL') {
    // Staggered 5-tap polyhedral d10 clatter settling over ~480ms
    const offsets = [0, 0.065, 0.145, 0.245, 0.37];
    const freqs = [960, 780, 1140, 700, 560];
    offsets.forEach((off, i) => {
      const tapOsc = ctx.createOscillator();
      const tapGain = ctx.createGain();
      tapOsc.type = 'triangle';
      tapOsc.frequency.setValueAtTime(freqs[i], now + off);
      tapOsc.frequency.exponentialRampToValueAtTime(260, now + off + 0.045);
      tapGain.gain.setValueAtTime(0.26 - i * 0.03, now + off);
      tapGain.gain.exponentialRampToValueAtTime(0.001, now + off + 0.055);
      tapOsc.connect(tapGain);
      tapGain.connect(ctx.destination);
      tapOsc.start(now + off);
      tapOsc.stop(now + off + 0.06);
    });
  } else if (cue === 'ENABLE') {
    // Crisp 2-tone CRT power-on confirmation chirp so mobile users immediately hear SFX is active
    [660, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startAt = now + i * 0.075;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.24, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.12);
    });
  } else {
    // Relay click / dot-matrix chirp
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.07);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}

export function useTapeAudio() {
  const [enabled, setEnabled] = useState(false);
  const enabledRef = useRef(false);
  const ctxRef = useRef(null);
  const droneRef = useRef(null);

  const ensureContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    configurePlaybackSession();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === 'suspended' || ctxRef.current.state === 'interrupted') {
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

  const startDrone = useCallback(
    (ctxArg) => {
      const ctx = ctxArg || ensureContext();
      if (!ctx || droneRef.current) return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        // 110Hz fundamental with 260Hz lowpass so subtle hull hum is audible on phone speakers too
        osc.frequency.setValueAtTime(110, ctx.currentTime);
        gain.gain.setValueAtTime(0.035, ctx.currentTime);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(260, ctx.currentTime);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        droneRef.current = { osc, gain };
      } catch {
        // Ignore audio errors in restricted environments
      }
    },
    [ensureContext]
  );

  const toggleAudio = useCallback(() => {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);

    if (next) {
      // Unlock AudioContext + play confirmation chime synchronously inside the tap gesture
      const ctx = ensureContext();
      if (ctx) {
        try {
          if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
            ctx
              .resume()
              .then(() => {
                if (!enabledRef.current) return;
                startDrone(ctx);
                scheduleCue(ctx, 'ENABLE');
              })
              .catch(() => {});
          } else {
            startDrone(ctx);
            scheduleCue(ctx, 'ENABLE');
          }
        } catch {
          // Ignore audio errors
        }
      }
    } else {
      stopDrone();
    }
  }, [ensureContext, startDrone, stopDrone]);

  const playCue = useCallback(
    (cue) => {
      if (!enabledRef.current) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
          ctx
            .resume()
            .then(() => {
              if (enabledRef.current) scheduleCue(ctx, cue);
            })
            .catch(() => {});
        } else {
          scheduleCue(ctx, cue);
        }
      } catch {
        // Ignore audio errors
      }
    },
    [ensureContext]
  );

  useEffect(() => () => stopDrone(), [stopDrone]);

  return { enabled, toggleAudio, playCue };
}
