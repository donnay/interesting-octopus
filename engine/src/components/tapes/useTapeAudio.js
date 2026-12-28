import { useRef, useState, useEffect, useCallback } from 'react';

/**
 * Hybrid Web Audio API engine for the 1988 CRT Digital Tape Console.
 * - Opt-in only (muted by default) so autoplay policies are never violated.
 * - Lazily fetches & decodes real 1988 analog Foley & sci-fi MP3 samples from /audio/tapes/
 *   only when the user enables SFX, playing them through the unlocked AudioContext
 *   for zero-lag, iOS Safari-safe playback and gapless ambient looping.
 * - Falls back seamlessly to zero-asset Web Audio synthesis if a sample is still loading or offline.
 */
const AUDIO_ASSETS = {
  ENABLE: { url: '/audio/tapes/cassette-flip.mp3', gain: 0.78 },
  FLIP: { url: '/audio/tapes/cassette-flip.mp3', gain: 0.85 },
  ROLL: { url: '/audio/tapes/dice-roll.mp3', gain: 0.85 },
  ALARM: { url: '/audio/tapes/alarm-short.mp3', gain: 0.72 },
  KLAXON: { url: '/audio/tapes/alarm-klaxon.mp3', gain: 0.72 },
  CRIT: { url: '/audio/tapes/crit-impact.mp3', gain: 0.8 },
  WARN: { url: '/audio/tapes/warning-chirp.mp3', gain: 0.75 },
  STATIC: { url: '/audio/tapes/warning-chirp.mp3', gain: 0.72 },
  DRONE: { url: '/audio/tapes/relay-click.mp3', gain: 0.65 },
  CLICK: { url: '/audio/tapes/relay-click.mp3', gain: 0.65 },
  AMBIENT_ACT1: { url: '/audio/tapes/hull-drone-loop.mp3', gain: 0.24 },
  AMBIENT_ACT2: { url: '/audio/tapes/hull-drone-alt.mp3', gain: 0.24 }
};

function configurePlaybackSession() {
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      navigator.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on browsers without AudioSession API
  }
}

function scheduleSynthFallback(ctx, cue) {
  const now = ctx.currentTime;

  if (cue === 'ALARM' || cue === 'KLAXON') {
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
  } else if (cue === 'ENABLE' || cue === 'CRIT') {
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

export function useTapeAudio(currentAct = 1) {
  const [enabled, setEnabled] = useState(false);
  const [briefingState, setBriefingState] = useState('idle'); // 'idle' | 'playing'
  const enabledRef = useRef(false);
  const actRef = useRef(currentAct);
  const ctxRef = useRef(null);
  const droneRef = useRef(null); // { source, gain, actKey }
  const bufferCacheRef = useRef(new Map());
  const pendingLoadsRef = useRef(new Map());
  const briefingAudioRef = useRef(null);
  const briefingStateRef = useRef('idle');

  actRef.current = currentAct;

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

  const loadAudioBuffer = useCallback(async (ctx, url) => {
    if (!ctx || !url || typeof fetch !== 'function') return null;
    if (bufferCacheRef.current.has(url)) {
      return bufferCacheRef.current.get(url);
    }
    if (pendingLoadsRef.current.has(url)) {
      return pendingLoadsRef.current.get(url);
    }
    const loadPromise = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
      .then((decoded) => {
        if (decoded) bufferCacheRef.current.set(url, decoded);
        pendingLoadsRef.current.delete(url);
        return decoded;
      })
      .catch(() => {
        pendingLoadsRef.current.delete(url);
        return null;
      });
    pendingLoadsRef.current.set(url, loadPromise);
    return loadPromise;
  }, []);

  const preloadAllSamples = useCallback(
    (ctx) => {
      if (!ctx) return;
      const uniqueUrls = new Set(Object.values(AUDIO_ASSETS).map((a) => a.url));
      uniqueUrls.forEach((url) => {
        loadAudioBuffer(ctx, url);
      });
    },
    [loadAudioBuffer]
  );

  const stopDrone = useCallback(() => {
    try {
      if (droneRef.current) {
        droneRef.current.source.stop();
        droneRef.current.source.disconnect();
        droneRef.current.gain.disconnect();
        droneRef.current = null;
      }
    } catch {
      droneRef.current = null;
    }
  }, []);

  const startSynthDroneFallback = useCallback((ctx, actKey) => {
    if (!ctx || !enabledRef.current || droneRef.current) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, ctx.currentTime);
      gain.gain.setValueAtTime(0.03, ctx.currentTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, ctx.currentTime);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      droneRef.current = { source: osc, gain, actKey, isSynth: true };
    } catch {
      // Ignore audio errors
    }
  }, []);

  const startAmbientDrone = useCallback(
    async (ctxArg, targetAct = actRef.current) => {
      const ctx = ctxArg || ensureContext();
      if (!ctx || !enabledRef.current) return;
      const actKey = targetAct >= 2 ? 'AMBIENT_ACT2' : 'AMBIENT_ACT1';
      if (droneRef.current && droneRef.current.actKey === actKey && !droneRef.current.isSynth) {
        return;
      }

      const asset = AUDIO_ASSETS[actKey];
      const buffer = await loadAudioBuffer(ctx, asset.url);
      if (!enabledRef.current) return;

      if (buffer) {
        stopDrone();
        try {
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.loop = true;

          const gain = ctx.createGain();
          const now = ctx.currentTime;
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(asset.gain, now + 1.1);

          source.connect(gain);
          gain.connect(ctx.destination);
          source.start(now);
          droneRef.current = { source, gain, actKey, isSynth: false };
          return;
        } catch {
          // Fall through to synth drone
        }
      }

      if (!droneRef.current) {
        startSynthDroneFallback(ctx, actKey);
      }
    },
    [ensureContext, loadAudioBuffer, startSynthDroneFallback, stopDrone]
  );

  const playSampleOrSynth = useCallback(
    (ctx, cue) => {
      const asset = AUDIO_ASSETS[cue] || AUDIO_ASSETS.CLICK;
      const cached = asset ? bufferCacheRef.current.get(asset.url) : null;

      if (cached) {
        try {
          const source = ctx.createBufferSource();
          source.buffer = cached;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(asset.gain, ctx.currentTime);
          source.connect(gain);
          gain.connect(ctx.destination);
          source.start(ctx.currentTime);
          return;
        } catch {
          // Fall back to synth
        }
      }

      // If sample isn't decoded yet, load it in parallel and play either it or synth immediately
      if (asset) {
        loadAudioBuffer(ctx, asset.url).then((decoded) => {
          if (!enabledRef.current || !decoded) return;
          if (cue === 'ENABLE') {
            try {
              const source = ctx.createBufferSource();
              source.buffer = decoded;
              const gain = ctx.createGain();
              gain.gain.setValueAtTime(asset.gain, ctx.currentTime);
              source.connect(gain);
              gain.connect(ctx.destination);
              source.start(ctx.currentTime);
            } catch {
              // Ignore
            }
          }
        });
      }
      scheduleSynthFallback(ctx, cue);
    },
    [loadAudioBuffer]
  );

  const toggleAudio = useCallback(() => {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);

    if (next) {
      const ctx = ensureContext();
      if (ctx) {
        preloadAllSamples(ctx);
        const startNow = () => {
          if (!enabledRef.current) return;
          playSampleOrSynth(ctx, 'ENABLE');
          startAmbientDrone(ctx, actRef.current);
        };
        try {
          if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
            ctx.resume().then(startNow).catch(() => {});
          } else {
            startNow();
          }
        } catch {
          // Ignore audio errors
        }
      }
    } else {
      stopDrone();
    }
  }, [ensureContext, playSampleOrSynth, preloadAllSamples, startAmbientDrone, stopDrone]);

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
              if (enabledRef.current) playSampleOrSynth(ctx, cue);
            })
            .catch(() => {});
        } else {
          playSampleOrSynth(ctx, cue);
        }
      } catch {
        // Ignore audio errors
      }
    },
    [ensureContext, playSampleOrSynth]
  );

  const duckDrone = useCallback((ducked) => {
    try {
      if (droneRef.current && ctxRef.current && !droneRef.current.isSynth) {
        const asset = AUDIO_ASSETS[droneRef.current.actKey] || AUDIO_ASSETS.AMBIENT_ACT1;
        const targetGain = ducked ? Math.min(0.08, asset.gain * 0.35) : asset.gain;
        droneRef.current.gain.gain.setTargetAtTime(targetGain, ctxRef.current.currentTime, 0.12);
      }
    } catch {
      // Ignore gain automation errors
    }
  }, []);

  const stopBriefing = useCallback(() => {
    if (briefingAudioRef.current) {
      try {
        briefingAudioRef.current.pause();
        briefingAudioRef.current.currentTime = 0;
      } catch {
        // Ignore audio stop errors
      }
      briefingAudioRef.current = null;
    }
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speechSynthesis cancel errors
    }
    briefingStateRef.current = 'idle';
    setBriefingState('idle');
    duckDrone(false);
  }, [duckDrone]);

  const speakBriefingFallback = useCallback(
    (fallbackText) => {
      if (
        !fallbackText ||
        typeof window === 'undefined' ||
        !window.speechSynthesis ||
        typeof SpeechSynthesisUtterance === 'undefined'
      ) {
        briefingStateRef.current = 'idle';
        setBriefingState('idle');
        duckDrone(false);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(fallbackText);
        utter.rate = 0.96;
        utter.pitch = 0.95;
        utter.onend = () => {
          briefingStateRef.current = 'idle';
          setBriefingState('idle');
          duckDrone(false);
        };
        utter.onerror = () => {
          briefingStateRef.current = 'idle';
          setBriefingState('idle');
          duckDrone(false);
        };
        briefingStateRef.current = 'playing';
        setBriefingState('playing');
        duckDrone(true);
        window.speechSynthesis.speak(utter);
      } catch {
        briefingStateRef.current = 'idle';
        setBriefingState('idle');
        duckDrone(false);
      }
    },
    [duckDrone]
  );

  const playBriefing = useCallback(
    (audioUrl, fallbackText = '') => {
      if (briefingStateRef.current === 'playing') {
        stopBriefing();
        return;
      }
      stopBriefing();
      configurePlaybackSession();

      if (!audioUrl || typeof Audio === 'undefined') {
        speakBriefingFallback(fallbackText);
        return;
      }

      try {
        const audioEl = new Audio(audioUrl);
        audioEl.preload = 'auto';
        briefingAudioRef.current = audioEl;
        briefingStateRef.current = 'playing';
        setBriefingState('playing');
        duckDrone(true);

        const handleDone = () => {
          if (briefingAudioRef.current !== audioEl) return;
          briefingAudioRef.current = null;
          briefingStateRef.current = 'idle';
          setBriefingState('idle');
          duckDrone(false);
        };

        const handleFail = () => {
          if (briefingAudioRef.current !== audioEl) return;
          briefingAudioRef.current = null;
          speakBriefingFallback(fallbackText);
        };

        audioEl.addEventListener('ended', handleDone, { once: true });
        audioEl.addEventListener('error', handleFail, { once: true });

        const playPromise = audioEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            handleFail();
          });
        }
      } catch {
        speakBriefingFallback(fallbackText);
      }
    },
    [duckDrone, speakBriefingFallback, stopBriefing]
  );

  // Smoothly switch ambient hull drone when progressing between Side A (Act 1) and Side B (Act 2+)
  useEffect(() => {
    if (enabledRef.current && ctxRef.current) {
      startAmbientDrone(ctxRef.current, currentAct);
    }
  }, [currentAct, startAmbientDrone]);

  useEffect(
    () => () => {
      stopDrone();
      stopBriefing();
    },
    [stopDrone, stopBriefing]
  );

  return { enabled, toggleAudio, playCue, briefingState, playBriefing, stopBriefing };
}
