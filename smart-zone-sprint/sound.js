// Adaptive 4-layer comic-funk Web Audio music & rich SFX engine.
// Never uses kernel RNG; never autoplays before first trusted user gesture.

const STORAGE_KEY = 'smart-zone-sprint-audio-v1';

const NOTES = {
  D2: 73.42, F2: 87.31, G2: 98.00, A2: 110.00, B2: 123.47, C3: 130.81,
  D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94, C4: 261.63,
  D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25,
  D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00,
};

// 16-step D Dorian upbeat comic-workshop groove (2 bars = 32 sixteenth steps)
const BASS_SEQ = [
  'D2', 0, 0, 'D2', 0, 'F2', 'G2', 0,  'A2', 0, 'G2', 0, 'F2', 0, 'C3', 0,
  'D2', 0, 0, 'D2', 0, 'G2', 'A2', 0,  'C3', 0, 'B2', 0, 'A2', 'G2', 'F2', 0,
];
const LEAD_SEQ = [
  'D4', 0, 'F4', 'A4', 0, 'G4', 0, 'F4',   'E4', 0, 'C4', 'D4', 0, 0, 'A3', 0,
  'D4', 0, 'F4', 'A4', 'C5', 0, 'B4', 0,   'A4', 0, 'G4', 'F4', 'E4', 0, 'D4', 0,
];
const CHORD_STEPS = {
  0: ['D3', 'F3', 'A3', 'C4'],
  8: ['G3', 'B3', 'D4'],
  16: ['D3', 'F3', 'A3', 'C4'],
  24: ['C3', 'E3', 'G3', 'B3'],
};
const TENSION_ARP = ['D4', 'A4', 'C5', 'F5', 'A4', 'D5', 'C5', 'A4'];

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return { sfx: p.sfx !== false, music: p.music !== false };
    }
  } catch {}
  return { sfx: true, music: true };
}

function savePrefs(sfx, music) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sfx, music }));
  } catch {}
}

class SoundEngine {
  constructor() {
    const prefs = loadPrefs();
    this.sfxEnabled = prefs.sfx;
    this.musicEnabled = prefs.music;
    this.unlocked = false;
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.duckGain = null;
    this.sfxBus = null;
    this.stingerBus = null;
    this.noiseBuffer = null;

    this.timer = null;
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.tempo = 116;

    // Adaptive state driven by public game state
    this.mood = {
      active: false,
      glossary: false,
      tension: 0, // 0..1 based on Smart Zone & low stability
      retro: false,
      stage: 0,
      paused: false,
      ended: false,
    };

    this._lastRecipeTime = new Map();
    this._boundVisibility = () => this._onVisibility();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._boundVisibility);
    }
  }

  _ensureGraph() {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    const ac = new Ctor({ latencyHint: 'interactive' });
    this.ctx = ac;

    // Master limiter -> destination
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.12;
    comp.connect(ac.destination);

    this.master = ac.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(comp);

    this.duckGain = ac.createGain();
    this.duckGain.gain.value = 1;
    this.duckGain.connect(this.master);

    this.musicBus = ac.createGain();
    this.musicBus.gain.value = this.musicEnabled ? 0.34 : 0;
    this.musicBus.connect(this.duckGain);

    this.sfxBus = ac.createGain();
    this.sfxBus.gain.value = this.sfxEnabled ? 0.85 : 0;
    this.sfxBus.connect(this.master);

    this.stingerBus = ac.createGain();
    this.stingerBus.gain.value = this.sfxEnabled ? 0.92 : 0;
    this.stingerBus.connect(this.master);

    // Pre-generate 0.5s white noise buffer for crisp percussion & whooshes
    const len = Math.floor(ac.sampleRate * 0.5);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    return ac;
  }

  unlock() {
    const ac = this._ensureGraph();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    if (!this.unlocked) {
      this.unlocked = true;
      this._syncBusGains();
      this._startScheduler();
    }
  }

  bindUnlock(target = document) {
    const handler = () => {
      this.unlock();
      target.removeEventListener('pointerdown', handler, true);
      target.removeEventListener('keydown', handler, true);
    };
    target.addEventListener('pointerdown', handler, true);
    target.addEventListener('keydown', handler, true);
  }

  _onVisibility() {
    if (!this.ctx) return;
    if (document.hidden) {
      this.ctx.suspend().catch(() => {});
    } else if (this.unlocked && (this.sfxEnabled || this.musicEnabled)) {
      this.ctx.resume().catch(() => {});
    }
  }

  _syncBusGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const targetMusic = this.musicEnabled && !this.mood.paused && !this.mood.ended ? 0.34 : 0;
    const targetSfx = this.sfxEnabled ? 0.85 : 0;
    const targetStinger = this.sfxEnabled ? 0.92 : 0;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now);
    this.musicBus.gain.linearRampToValueAtTime(targetMusic, now + 0.04);

    this.sfxBus.gain.cancelScheduledValues(now);
    this.sfxBus.gain.setValueAtTime(this.sfxBus.gain.value, now);
    this.sfxBus.gain.linearRampToValueAtTime(targetSfx, now + 0.02);

    this.stingerBus.gain.cancelScheduledValues(now);
    this.stingerBus.gain.setValueAtTime(this.stingerBus.gain.value, now);
    this.stingerBus.gain.linearRampToValueAtTime(targetStinger, now + 0.02);
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    savePrefs(this.sfxEnabled, this.musicEnabled);
    this.unlock();
    this._syncBusGains();
    if (this.sfxEnabled) this.playClick();
    return this.sfxEnabled;
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    savePrefs(this.sfxEnabled, this.musicEnabled);
    this.unlock();
    this._syncBusGains();
    return this.musicEnabled;
  }

  setMood({ active, glossary, tension, retro, stage, paused, ended }) {
    this.mood.active = Boolean(active);
    this.mood.glossary = Boolean(glossary);
    this.mood.tension = Math.max(0, Math.min(1, Number(tension) || 0));
    this.mood.retro = Boolean(retro);
    this.mood.stage = Number(stage) || 0;
    this.mood.paused = Boolean(paused);
    this.mood.ended = Boolean(ended);
    // Subtle tempo lift under high Smart Zone tension
    this.tempo = this.mood.retro ? 104 : Math.round(114 + this.mood.tension * 12);
    if (this.ctx) this._syncBusGains();
  }

  _duck(durSec = 0.55) {
    if (!this.ctx || !this.duckGain) return;
    const now = this.ctx.currentTime;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setValueAtTime(this.duckGain.gain.value, now);
    this.duckGain.gain.linearRampToValueAtTime(0.38, now + 0.03);
    this.duckGain.gain.linearRampToValueAtTime(1.0, now + durSec);
  }

  _startScheduler() {
    if (this.timer) return;
    const ac = this.ctx;
    if (!ac) return;
    this.nextNoteTime = ac.currentTime + 0.06;
    this.timer = setInterval(() => this._schedule(), 45);
  }

  _schedule() {
    const ac = this.ctx;
    if (!ac || ac.state !== 'running') return;
    if (!this.musicEnabled || this.mood.paused || this.mood.ended) {
      this.nextNoteTime = ac.currentTime + 0.08;
      return;
    }
    const lookahead = 0.16;
    const sixteenth = 60 / this.tempo / 4;
    // F17: skip expired backlog arithmetically after a stalled main thread instead of firing a burst
    if (this.nextNoteTime < ac.currentTime - 0.1) {
      const skipped = Math.floor((ac.currentTime - this.nextNoteTime) / sixteenth);
      this.stepIndex = (this.stepIndex + skipped) % 32;
      this.nextNoteTime = ac.currentTime + 0.04;
    }
    let guard = 0;
    while (this.nextNoteTime < ac.currentTime + lookahead && guard < 8) {
      this._scheduleStep(this.stepIndex, this.nextNoteTime);
      this.nextNoteTime += sixteenth;
      this.stepIndex = (this.stepIndex + 1) % 32;
      guard += 1;
    }
  }

  _scheduleStep(step, t) {
    const ac = this.ctx;
    const sixteenth = 60 / this.tempo / 4;

    // Layer 0: Warm chord pad on bar starts (stronger in retro chill window)
    if (CHORD_STEPS[step]) {
      const chordVol = this.mood.retro ? 0.13 : 0.065;
      const chordDur = sixteenth * (this.mood.retro ? 7.2 : 5.5);
      for (const n of CHORD_STEPS[step]) {
        this._musicNote(NOTES[n], t, chordDur, 'triangle', chordVol, 1100);
      }
    }

    // Layer 1: Bouncy funk-synth bassline
    const bassNote = BASS_SEQ[step];
    if (bassNote) {
      const vol = this.mood.retro ? 0.12 : 0.24;
      this._musicNote(NOTES[bassNote], t, sixteenth * 1.4, 'triangle', vol, 520);
    }

    if (this.mood.retro) return;

    // Layer 2: Crisp comic percussion (once repo configured / active)
    if (this.mood.active) {
      if (step % 8 === 0 || step === 10 || step === 26) {
        this._kick(t, 0.28);
      }
      if (step % 8 === 4) {
        this._snare(t, 0.13);
      }
      if (step % 2 === 0) {
        this._hat(t, step % 4 === 2 ? 0.055 : 0.028);
      }
    }

    // Layer 3: Catchy comic marimba/square lead motif (when glossary active or stage >= 1)
    if (this.mood.glossary || this.mood.stage >= 1) {
      const lead = LEAD_SEQ[step];
      if (lead) {
        this._musicNote(NOTES[lead], t, sixteenth * 1.25, 'square', 0.058, 1750);
      }
    }

    // Layer 4: Tension arpeggio pulse when Smart Zone >= 100k or low stability
    if (this.mood.tension > 0.25 && step % 2 === 0) {
      const arpNote = TENSION_ARP[(step / 2) % TENSION_ARP.length];
      const vol = 0.025 + this.mood.tension * 0.055;
      this._musicNote(NOTES[arpNote], t, sixteenth * 0.65, 'sawtooth', vol, 900 + this.mood.tension * 1400);
    }
  }

  _musicNote(freq, start, dur, type, peak, cutoff = 1600) {
    const ac = this.ctx;
    const osc = ac.createOscillator();
    const filt = ac.createBiquadFilter();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.musicBus);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  _kick(start, peak) {
    const ac = this.ctx;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, start);
    osc.frequency.exponentialRampToValueAtTime(42, start + 0.09);
    g.gain.setValueAtTime(peak, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(start);
    osc.stop(start + 0.12);
  }

  _snare(start, peak) {
    if (!this.noiseBuffer) return;
    const ac = this.ctx;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ac.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1750, start);
    const g = ac.createGain();
    g.gain.setValueAtTime(peak, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.085);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicBus);
    src.start(start);
    src.stop(start + 0.09);
  }

  _hat(start, peak) {
    if (!this.noiseBuffer) return;
    const ac = this.ctx;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ac.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(6500, start);
    const g = ac.createGain();
    g.gain.setValueAtTime(peak, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.032);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicBus);
    src.start(start);
    src.stop(start + 0.04);
  }

  _sfxTone(freq, delay, dur, type, peak, slideTo = null, bus = 'sfx', vary = true) {
    const ac = this.ctx;
    if (!ac || !this.sfxEnabled) return;
    const start = ac.currentTime + delay;
    const pitchMult = vary ? Math.pow(2, ((Math.random() * 90 - 45) / 1200)) : 1;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * pitchMult, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo * pitchMult, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(bus === 'stinger' ? this.stingerBus : this.sfxBus);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  _whoosh(delay, dur, fromHz, toHz, peak = 0.16) {
    const ac = this.ctx;
    if (!ac || !this.sfxEnabled || !this.noiseBuffer) return;
    const start = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ac.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 2.2;
    filt.frequency.setValueAtTime(fromHz, start);
    filt.frequency.exponentialRampToValueAtTime(toHz, start + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxBus);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  playClick() {
    this.unlock();
    if (!this.sfxEnabled) return;
    this._sfxTone(640, 0, 0.045, 'triangle', 0.1, 920);
  }

  playCue(kind) {
    this.unlock();
    if (!this.sfxEnabled) return;
    const now = performance.now();
    if (now - (this._lastRecipeTime.get(kind) || 0) < 30) return;
    this._lastRecipeTime.set(kind, now);

    switch (kind) {
      case 'setup':
        this._sfxTone(330, 0, 0.09, 'square', 0.08, 440);
        this._sfxTone(554, 0.07, 0.14, 'triangle', 0.14, 659);
        break;
      case 'glossary':
        this._duck(0.45);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this._sfxTone(f, i * 0.055, 0.14, 'triangle', 0.13, null, 'stinger', false));
        break;
      case 'handoff':
        this._whoosh(0, 0.18, 900, 2600, 0.18);
        this._sfxTone(490, 0.06, 0.1, 'triangle', 0.1, 740);
        break;
      case 'prototype':
        this._sfxTone(260, 0, 0.13, 'triangle', 0.14, 580);
        this._sfxTone(620, 0.08, 0.14, 'square', 0.07, 880);
        break;
      case 'tickets':
        [440, 523, 587, 698].forEach((f, i) =>
          this._sfxTone(f, i * 0.045, 0.08, 'triangle', 0.12));
        break;
      case 'clear':
        this._whoosh(0, 0.22, 2400, 320, 0.17);
        this._sfxTone(880, 0.09, 0.14, 'sine', 0.11, 520);
        break;
      case 'compact':
        this._sfxTone(620, 0, 0.12, 'sawtooth', 0.07, 260);
        this._sfxTone(420, 0.09, 0.1, 'triangle', 0.12, 540);
        break;
      case 'onramp':
        this._sfxTone(392, 0, 0.09, 'triangle', 0.13, 523);
        this._sfxTone(587, 0.08, 0.15, 'triangle', 0.13, 784);
        break;
      case 'cascade':
        this._duck(0.75);
        this._whoosh(0, 0.18, 700, 2400, 0.14);
        [392, 523.25, 659.25, 783.99].forEach((f, i) =>
          this._sfxTone(f, 0.05 + i * 0.075, 0.2, i === 3 ? 'square' : 'triangle', i === 3 ? 0.085 : 0.14, null, 'stinger', false));
        break;
      case 'retro':
        this._duck(0.7);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this._sfxTone(f, i * 0.07, 0.22, 'triangle', 0.15, null, 'stinger', false));
        break;
      case 'miss':
      case 'overflow':
        this._duck(0.45);
        this._sfxTone(220, 0, 0.16, 'sawtooth', 0.11, 118, 'stinger', false);
        this._sfxTone(155, 0.11, 0.22, 'sawtooth', 0.1, 88, 'stinger', false);
        this._whoosh(0, 0.16, 1200, 320, 0.12);
        break;
      case 'won':
        this._duck(1.1);
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
          this._sfxTone(f, i * 0.085, 0.28, i >= 3 ? 'triangle' : 'square', i >= 3 ? 0.15 : 0.075, null, 'stinger', false));
        break;
      case 'lost':
        this._duck(0.9);
        [330, 293.66, 246.94, 185].forEach((f, i) =>
          this._sfxTone(f, i * 0.11, 0.24, 'sawtooth', 0.08, null, 'stinger', false));
        break;
      case 'wait':
        this._sfxTone(360, 0, 0.07, 'sine', 0.08, 320);
        break;
      default:
        this._sfxTone(460, 0, 0.09, 'triangle', 0.12, 680);
        this._sfxTone(680, 0.06, 0.11, 'triangle', 0.1, 820);
    }
  }
}

export const soundEngine = new SoundEngine();
export function playCue(kind) {
  soundEngine.playCue(kind);
}
