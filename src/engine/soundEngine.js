/**
 * Soft Editorial Web Audio Synthesizer for SUDO-VERSE
 * Zero external assets — calm, tactile acoustic-like tones.
 */

const SOFT_SCALE = [
  392.0,  // G4
  440.0,  // A4
  493.88, // B4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterEnabled = true;
    this.clickEnabled = true;
  }

  configure({ masterSound, clickSfx }) {
    if (typeof masterSound === 'boolean') this.masterEnabled = masterSound;
    if (typeof clickSfx === 'boolean') this.clickEnabled = clickSfx;
  }

  _ensureContext() {
    if (!this.masterEnabled || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone({ type = 'sine', freqStart = 440, freqEnd = null, duration = 0.1, gain = 0.05, delay = 0, filterFreq = 1800 }) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    if (!this.clickEnabled) return;
    this._tone({
      type: 'sine',
      freqStart: 420,
      freqEnd: 290,
      duration: 0.032,
      gain: 0.024,
      filterFreq: 1200,
    });
  }

  playNoteToggle(added = true) {
    if (!this.clickEnabled) return;
    this._tone({
      type: 'sine',
      freqStart: added ? 620 : 520,
      freqEnd: added ? 720 : 410,
      duration: 0.042,
      gain: 0.028,
      filterFreq: 1600,
    });
  }

  playErase() {
    if (!this.clickEnabled) return;
    this._tone({
      type: 'triangle',
      freqStart: 260,
      freqEnd: 170,
      duration: 0.055,
      gain: 0.028,
      filterFreq: 900,
    });
  }

  playUndo() {
    if (!this.clickEnabled) return;
    this._tone({
      type: 'sine',
      freqStart: 370,
      freqEnd: 295,
      duration: 0.06,
      gain: 0.028,
      filterFreq: 1100,
    });
  }

  playValidPlace(streak = 1) {
    const idx = Math.min(Math.max(0, streak - 1), SOFT_SCALE.length - 1);
    const freq = SOFT_SCALE[idx];
    this._tone({
      type: 'sine',
      freqStart: freq,
      duration: 0.16,
      gain: 0.052,
      filterFreq: 1900,
    });
    this._tone({
      type: 'triangle',
      freqStart: freq * 1.5,
      duration: 0.14,
      gain: 0.018,
      delay: 0.02,
      filterFreq: 1500,
    });
  }

  playUnitClear(unitCount = 1) {
    const notes = unitCount >= 2 ? [392, 493.88, 587.33, 783.99] : [392, 493.88, 587.33];
    notes.forEach((freq, i) => {
      this._tone({
        type: 'sine',
        freqStart: freq,
        duration: 0.28,
        gain: 0.048,
        delay: i * 0.06,
        filterFreq: 1800,
      });
    });
  }

  playMistake() {
    this._tone({
      type: 'triangle',
      freqStart: 165,
      freqEnd: 118,
      duration: 0.18,
      gain: 0.065,
      filterFreq: 420,
    });
  }

  playVictory() {
    const notes = [392.0, 493.88, 587.33, 783.99, 659.25, 783.99];
    notes.forEach((freq, i) => {
      this._tone({
        type: 'sine',
        freqStart: freq,
        duration: i === notes.length - 1 ? 0.55 : 0.18,
        gain: 0.055,
        delay: i * 0.1,
        filterFreq: 2100,
      });
    });
  }

  playGameOver() {
    [329.63, 293.66, 261.63].forEach((freq, i) => {
      this._tone({
        type: 'sine',
        freqStart: freq,
        duration: 0.28,
        gain: 0.048,
        delay: i * 0.14,
        filterFreq: 900,
      });
    });
  }
}

export const soundEngine = new SoundEngine();
