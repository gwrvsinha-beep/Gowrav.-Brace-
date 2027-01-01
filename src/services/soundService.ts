/**
 * Pure PCM waveform synthesizers + preloaded Web Audio playback for Brace habit ticks.
 * Uses Web Audio API with `navigator.audioSession.type = 'ambient'` (where supported)
 * so sounds respect the device silent switch and never pause or duck background music.
 */

export const SAMPLE_RATE = 44100;
export const HABIT_TICK_DURATION_SEC = 0.38;
export const ALL_HABITS_DURATION_SEC = 0.72;

function clampSample(v: number): number {
  if (v > 0.98) return 0.98;
  if (v < -0.98) return -0.98;
  return v;
}

function addToneBurst(
  out: Float32Array,
  sampleRate: number,
  options: {
    startSec: number;
    durationSec: number;
    freqStart: number;
    freqEnd?: number;
    gain: number;
    attackSec?: number;
    decayRate?: number;
    harmonicGain?: number;
  }
): void {
  const {
    startSec,
    durationSec,
    freqStart,
    freqEnd = freqStart,
    gain,
    attackSec = 0.004,
    decayRate = 8,
    harmonicGain = 0,
  } = options;

  const startIdx = Math.max(0, Math.floor(startSec * sampleRate));
  const length = Math.floor(durationSec * sampleRate);
  const endIdx = Math.min(out.length, startIdx + length);

  let phase = 0;
  for (let i = startIdx; i < endIdx; i += 1) {
    const localIdx = i - startIdx;
    const t = localIdx / sampleRate;
    const progress = length > 0 ? localIdx / length : 1;

    // Smooth exponential pitch glide for pop feel, steady pitch for chime
    const freq =
      freqEnd === freqStart
        ? freqStart
        : freqStart * Math.pow(freqEnd / freqStart, progress);

    phase += (2 * Math.PI * freq) / sampleRate;

    const attack = attackSec > 0 ? Math.min(1, t / attackSec) : 1;
    const decay = Math.exp(-decayRate * progress);
    // Gentle tail fade so the final samples always reach 0 cleanly with no click
    const tailFade = progress > 0.88 ? (1 - progress) / 0.12 : 1;
    const env = attack * decay * tailFade;

    let sample = Math.sin(phase);
    if (harmonicGain > 0) {
      sample += harmonicGain * Math.sin(phase * 2);
    }
    out[i] = clampSample(out[i] + sample * gain * env);
  }
}

/**
 * Generates a crisp, satisfying "pop + chime" PCM waveform (~0.38s).
 */
export function synthesizeHabitTickPcm(sampleRate = SAMPLE_RATE): Float32Array {
  const out = new Float32Array(Math.floor(HABIT_TICK_DURATION_SEC * sampleRate));

  // Soft warm tactile "pop"
  addToneBurst(out, sampleRate, {
    startSec: 0,
    durationSec: 0.065,
    freqStart: 260,
    freqEnd: 640,
    gain: 0.28,
    attackSec: 0.0025,
    decayRate: 4.5,
  });

  // Subtle bright click-body reinforcement
  addToneBurst(out, sampleRate, {
    startSec: 0.032,
    durationSec: 0.18,
    freqStart: 987.77, // B5
    gain: 0.12,
    attackSec: 0.003,
    decayRate: 6.5,
    harmonicGain: 0.18,
  });

  // Delicate bell chime
  addToneBurst(out, sampleRate, {
    startSec: 0.045,
    durationSec: 0.33,
    freqStart: 1318.51, // E6
    gain: 0.22,
    attackSec: 0.003,
    decayRate: 5.2,
    harmonicGain: 0.22,
  });

  return out;
}

/**
 * Generates a slightly bigger, warm success arpeggio PCM waveform (~0.72s)
 * for completing the last habit of the day.
 */
export function synthesizeAllHabitsCompletePcm(sampleRate = SAMPLE_RATE): Float32Array {
  const out = new Float32Array(Math.floor(ALL_HABITS_DURATION_SEC * sampleRate));

  // Initial pop
  addToneBurst(out, sampleRate, {
    startSec: 0,
    durationSec: 0.06,
    freqStart: 280,
    freqEnd: 660,
    gain: 0.24,
    attackSec: 0.0025,
    decayRate: 4.5,
  });

  // Warm ascending major chord chime (C5 -> E5 -> G5 -> C6)
  const notes: Array<{ start: number; dur: number; freq: number; gain: number }> = [
    { start: 0.03, dur: 0.36, freq: 523.25, gain: 0.16 }, // C5
    { start: 0.095, dur: 0.38, freq: 659.25, gain: 0.17 }, // E5
    { start: 0.16, dur: 0.42, freq: 783.99, gain: 0.19 }, // G5
    { start: 0.23, dur: 0.48, freq: 1046.5, gain: 0.24 }, // C6
    { start: 0.235, dur: 0.46, freq: 1567.98, gain: 0.08 }, // G6 sparkle
  ];

  for (const note of notes) {
    addToneBurst(out, sampleRate, {
      startSec: note.start,
      durationSec: note.dur,
      freqStart: note.freq,
      gain: note.gain,
      attackSec: 0.004,
      decayRate: 4.4,
      harmonicGain: 0.18,
    });
  }

  return out;
}

type AudioSessionLike = {
  type?: string;
};

let audioCtx: AudioContext | null = null;
let tickPcm: Float32Array | null = null;
let completePcm: Float32Array | null = null;
let tickBuffer: AudioBuffer | null = null;
let completeBuffer: AudioBuffer | null = null;
let unlockListenerBound = false;

function configureAmbientAudioSession(): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & { audioSession?: AudioSessionLike };
  if (nav.audioSession) {
    try {
      // 'ambient' respects hardware silent/mute mode and mixes with user music
      nav.audioSession.type = 'ambient';
    } catch {
      // Ignore unsupported audioSession assignment
    }
  }
}

function ensurePcmSynthesized(): void {
  if (!tickPcm) {
    tickPcm = synthesizeHabitTickPcm(SAMPLE_RATE);
  }
  if (!completePcm) {
    completePcm = synthesizeAllHabitsCompletePcm(SAMPLE_RATE);
  }
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioCtx) return audioCtx;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    configureAmbientAudioSession();
    audioCtx = new Ctor({ latencyHint: 'interactive' });
  } catch {
    try {
      audioCtx = new Ctor();
    } catch {
      audioCtx = null;
    }
  }
  return audioCtx;
}

function ensureAudioBuffers(ctx: AudioContext): void {
  ensurePcmSynthesized();
  if (!tickBuffer && tickPcm) {
    const buf = ctx.createBuffer(1, tickPcm.length, SAMPLE_RATE);
    buf.getChannelData(0).set(tickPcm);
    tickBuffer = buf;
  }
  if (!completeBuffer && completePcm) {
    const buf = ctx.createBuffer(1, completePcm.length, SAMPLE_RATE);
    buf.getChannelData(0).set(completePcm);
    completeBuffer = buf;
  }
}

function unlockAudioOnFirstGesture(): void {
  if (typeof window === 'undefined' || unlockListenerBound) return;
  unlockListenerBound = true;

  const unlock = () => {
    configureAmbientAudioSession();
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      ensureAudioBuffers(ctx);
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    }
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('touchstart', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };

  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('touchstart', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true, passive: true });
}

/**
 * Preloads PCM waveforms immediately and primes AudioContext on the first user gesture
 * so habit tick sounds play with zero delay.
 */
export function preloadSounds(): void {
  ensurePcmSynthesized();
  if (typeof window === 'undefined') return;
  configureAmbientAudioSession();
  const ctx = getOrCreateAudioContext();
  if (ctx) {
    ensureAudioBuffers(ctx);
  }
  unlockAudioOnFirstGesture();
}

function playBuffer(kind: 'tick' | 'complete'): void {
  if (typeof window === 'undefined') return;
  configureAmbientAudioSession();
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  ensureAudioBuffers(ctx);
  const buffer = kind === 'complete' ? completeBuffer : tickBuffer;
  if (!buffer) return;

  const startPlayback = () => {
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gainNode = ctx.createGain();
      gainNode.gain.value = 1;
      source.connect(gainNode);
      gainNode.connect(ctx.destination);
      source.start(0);
    } catch {
      // Ignore playback errors in restricted environments
    }
  };

  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(startPlayback)
      .catch(() => {});
  } else {
    startPlayback();
  }
}

export function playHabitTickSound(enabled = true): void {
  if (!enabled) return;
  playBuffer('tick');
}

export function playAllHabitsCompleteSound(enabled = true): void {
  if (!enabled) return;
  playBuffer('complete');
}

export function triggerHabitHaptic(isAllComplete = false): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(isAllComplete ? [14, 40, 22] : 12);
    } catch {
      // Ignore unsupported vibration
    }
  }
}
