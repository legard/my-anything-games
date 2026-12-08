// Adaptive procedural Web Audio music & SFX engine for «Скилл-Гриль» (Round 3A).
// Zero external audio files, zero kernel RNG usage, zero autoplay before first user gesture.
// Features: 8 distinct musical scenes (16-bar A-A'-B-C forms), bar-boundary transitions,
// swing/humanize/fills anti-fatigue, Rhodes + FM bass + stereo ping-pong delay, reading LPF,
// 2-stage master glue+limiter, micro-ducking under SFX, and iOS/Telegram WebView hardening.

export const AUDIO_STORAGE_KEY = 'skill-grill-audio-v1';
export const LEGACY_AUDIO_STORAGE_KEY = 'smart-zone-sprint-audio-v1';

// Full chromatic pitch table C2..C6 (supports Dorian, Mixolydian, Lydian, Phrygian & Phase 2 modulation)
const NOTES = (() => {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const aliases = { Db: 'C#', 'D#': 'Eb', Gb: 'F#', 'G#': 'Ab', 'A#': 'Bb' };
  const map = {};
  for (let oct = 2; oct <= 6; oct++) {
    for (let i = 0; i < 12; i++) {
      const midi = (oct + 1) * 12 + i;
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      const key = `${names[i]}${oct}`;
      map[key] = Number(freq.toFixed(2));
    }
  }
  for (const [alt, canon] of Object.entries(aliases)) {
    for (let oct = 2; oct <= 6; oct++) {
      map[`${alt}${oct}`] = map[`${canon}${oct}`];
    }
  }
  return map;
})();

export function loadAudioPrefs(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { sfx: true, music: true };
  try {
    const raw = storage.getItem(AUDIO_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return { sfx: p.sfx !== false, music: p.music !== false };
    }
  } catch {}
  try {
    const legacyRaw = storage.getItem(LEGACY_AUDIO_STORAGE_KEY);
    if (legacyRaw) {
      const p = JSON.parse(legacyRaw);
      const prefs = { sfx: p.sfx !== false, music: p.music !== false };
      saveAudioPrefs(prefs.sfx, prefs.music, storage);
      return prefs;
    }
  } catch {}
  return { sfx: true, music: true };
}

export function saveAudioPrefs(sfx, music, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return;
  try {
    storage.setItem(AUDIO_STORAGE_KEY, JSON.stringify({ sfx, music }));
  } catch {}
}

// =========================================================================
// DECLARATIVE 16-BAR & 8-BAR MUSICAL SCENES
// =========================================================================

// 16-bar D Dorian comic-funk workshop (A-A'-B-C = 16 bars = 256 sixteenth steps, ~33s @ 116 BPM)
const WORKSHOP_CHORDS = [
  // A (bars 0..3)
  ['D3', 'F3', 'A3', 'C4', 'E4'],
  ['G3', 'B3', 'D4', 'F4'],
  ['D3', 'F3', 'A3', 'C4'],
  ['C3', 'E3', 'G3', 'B3', 'D4'],
  // A' (bars 4..7)
  ['D3', 'F3', 'A3', 'C4', 'E4'],
  ['G3', 'B3', 'D4', 'F4'],
  ['Bb2', 'D3', 'F3', 'A3'],
  ['A2', 'D3', 'E3', 'G3'],
  // B (bars 8..11) — bright chorus lift
  ['F3', 'A3', 'C4', 'E4'],
  ['E3', 'G3', 'B3', 'D4'],
  ['D3', 'F3', 'A3', 'C4'],
  ['G3', 'B3', 'D4', 'E4'],
  // C (bars 12..15) — funky turnaround
  ['Bb2', 'D3', 'F3', 'A3'],
  ['C3', 'E3', 'G3', 'A3'],
  ['D3', 'F3', 'A3', 'C4'],
  ['A2', 'C#3', 'G3', 'C4'],
];

const WORKSHOP_LEAD_SECTIONS = {
  A: [
    'D4', 0, 'F4', 'A4', 0, 'G4', 0, 'F4',   'E4', 0, 'C4', 'D4', 0, 0, 'A3', 0,
    'G4', 0, 'F4', 'E4', 0, 'D4', 0, 0,      'B3', 0, 'D4', 'F4', 'E4', 0, 'D4', 0,
    'D4', 0, 'F4', 'A4', 'C5', 0, 'A4', 0,   'G4', 0, 'F4', 'E4', 'D4', 0, 0, 0,
    'E4', 0, 'G4', 'B4', 0, 'A4', 'G4', 0,   'E4', 0, 'D4', 0, 'C4', 0, 0, 0,
  ],
  Ap: [
    'D4', 0, 'F4', 'A4', 0, 'C5', 0, 'A4',   'G4', 0, 'F4', 'D4', 0, 0, 'C4', 0,
    'G4', 0, 'A4', 'B4', 0, 'A4', 'G4', 0,   'F4', 0, 'E4', 'D4', 0, 0, 0, 0,
    'F4', 0, 'A4', 'Bb4', 0, 'A4', 0, 'F4',  'D4', 0, 'F4', 0, 'A4', 0, 0, 0,
    'A4', 0, 'G4', 'E4', 0, 'D4', 'E4', 0,   'G4', 0, 'E4', 0, 0, 0, 0, 0,
  ],
  B: [
    'C5', 0, 'A4', 'F4', 0, 'G4', 'A4', 0,   'C5', 0, 'E5', 0, 'D5', 0, 'C5', 0,
    'B4', 0, 'G4', 'E4', 0, 'G4', 'B4', 0,   'D5', 0, 'B4', 0, 'A4', 0, 'G4', 0,
    'A4', 0, 'F4', 'D4', 0, 'F4', 'A4', 0,   'C5', 0, 'A4', 0, 'G4', 0, 'F4', 0,
    'G4', 0, 'B4', 'D5', 0, 'B4', 'A4', 0,   'G4', 0, 'F4', 'E4', 'D4', 0, 0, 0,
  ],
  C: [
    'Bb4', 0, 'A4', 'F4', 0, 'D4', 'F4', 0,  'A4', 0, 'F4', 0, 'D4', 0, 0, 0,
    'C5', 0, 'A4', 'G4', 0, 'E4', 'G4', 0,   'A4', 0, 'C5', 0, 'B4', 0, 'A4', 0,
    'D5', 0, 'C5', 'A4', 0, 'F4', 'G4', 0,   'A4', 0, 'F4', 0, 'D4', 0, 0, 0,
    'E4', 0, 'G4', 'A4', 'C5', 0, 'A4', 0,   'G4', 0, 'E4', 'C#4', 'D4', 0, 0, 0,
  ],
};

// Daily Grill: 16-bar G Dorian / Mixolydian upbeat arcade-funk
const DAILY_CHORDS = [
  ['G3', 'B3', 'D4', 'F4'],  ['C3', 'E3', 'G3', 'Bb3'], ['G3', 'B3', 'D4', 'F4'], ['F3', 'A3', 'C4', 'E4'],
  ['G3', 'B3', 'D4', 'F4'],  ['C3', 'E3', 'G3', 'Bb3'], ['Eb3', 'G3', 'Bb3', 'D4'], ['D3', 'F#3', 'A3', 'C4'],
  ['Bb3', 'D4', 'F4', 'A4'], ['A3', 'C4', 'E4', 'G4'],  ['G3', 'Bb3', 'D4', 'F4'], ['C3', 'E3', 'G3', 'D4'],
  ['Eb3', 'G3', 'Bb3', 'D4'],['F3', 'A3', 'C4', 'D4'],  ['G3', 'B3', 'D4', 'F4'],  ['D3', 'F#3', 'C4', 'E4'],
];

// Overtime: 16-bar F Dorian high-energy synth-funk
const OVERTIME_CHORDS = [
  ['F3', 'Ab3', 'C4', 'Eb4'], ['Bb2', 'D3', 'F3', 'Ab3'], ['F3', 'Ab3', 'C4', 'Eb4'], ['Eb3', 'G3', 'Bb3', 'D4'],
  ['F3', 'Ab3', 'C4', 'Eb4'], ['Bb2', 'D3', 'F3', 'Ab3'], ['Db3', 'F3', 'Ab3', 'C4'], ['C3', 'E3', 'G3', 'Bb3'],
  ['Ab3', 'C4', 'Eb4', 'G4'], ['G3', 'Bb3', 'D4', 'F4'],  ['F3', 'Ab3', 'C4', 'Eb4'], ['Bb2', 'D3', 'F3', 'G3'],
  ['Db3', 'F3', 'Ab3', 'C4'], ['Eb3', 'G3', 'Bb3', 'C4'], ['F3', 'Ab3', 'C4', 'Eb4'], ['C3', 'E3', 'Bb3', 'Eb4'],
];

// Map / Planning table: 8-bar calm D Dorian lounge
const MAP_CHORDS = [
  ['D3', 'F3', 'A3', 'C4'], ['G3', 'B3', 'D4', 'E4'], ['Bb2', 'D3', 'F3', 'A3'], ['A2', 'C3', 'E3', 'G3'],
  ['F3', 'A3', 'C4', 'E4'], ['E3', 'G3', 'B3', 'D4'], ['D3', 'F3', 'A3', 'C4'],  ['C3', 'E3', 'G3', 'B3'],
];

// /retro Reward Lounge: 8-bar warm D Major 9
const RETRO_CHORDS = [
  ['D3', 'F#3', 'A3', 'C#4', 'E4'], ['G3', 'B3', 'D4', 'F#4'], ['E3', 'G3', 'B3', 'D4'], ['A2', 'C#3', 'G3', 'B3'],
  ['B2', 'D3', 'F#3', 'A3'],        ['G3', 'B3', 'D4', 'F#4'], ['E3', 'G3', 'B3', 'D4'], ['A2', 'D3', 'E3', 'G3'],
];

// Boss Phase 1: 16-bar E Phrygian / Minor 16-bit Arcade Fighting (142 BPM!)
const BOSS_P1_CHORDS = [
  ['E3', 'B3', 'E4'], ['F3', 'C4', 'F4'], ['E3', 'B3', 'E4'], ['D3', 'A3', 'D4'],
  ['E3', 'B3', 'E4'], ['G3', 'D4', 'G4'], ['F3', 'C4', 'F4'], ['B2', 'F#3', 'B3'],
  ['C3', 'G3', 'C4'], ['D3', 'A3', 'D4'], ['E3', 'B3', 'E4'], ['G3', 'D4', 'G4'],
  ['C3', 'G3', 'C4'], ['F3', 'C4', 'F4'], ['E3', 'B3', 'E4'], ['B2', 'F#3', 'B3'],
];

const BOSS_P1_LEAD = {
  A: [
    'E4', 0, 'E4', 'G4', 'A4', 0, 'G4', 'F4',   'E4', 0, 'B4', 0, 'A4', 0, 'G4', 0,
    'F4', 0, 'F4', 'A4', 'C5', 0, 'B4', 'A4',   'G4', 0, 'F4', 0, 'E4', 0, 0, 0,
    'E4', 0, 'G4', 'B4', 'E5', 0, 'D5', 'C5',   'B4', 0, 'A4', 0, 'G4', 0, 'F4', 0,
    'D4', 0, 'F4', 'A4', 'D5', 0, 'C5', 'B4',   'A4', 0, 'G4', 0, 'F#4', 0, 0, 0,
  ],
  Ap: [
    'E4', 0, 'E4', 'G4', 'B4', 0, 'A4', 'G4',   'F4', 0, 'E4', 'F4', 'G4', 0, 'A4', 0,
    'G4', 0, 'B4', 'D5', 'G5', 0, 'F5', 'E5',   'D5', 0, 'C5', 0, 'B4', 0, 0, 0,
    'F4', 0, 'A4', 'C5', 'F5', 0, 'E5', 'D5',   'C5', 0, 'B4', 0, 'A4', 0, 'G4', 0,
    'B4', 0, 'A4', 'G4', 'F#4', 0, 'A4', 'B4',  'D#5' in NOTES ? 'Eb5' : 'Eb5', 0, 'B4', 0, 0, 0, 0, 0,
  ],
  B: [
    'C5', 0, 'G4', 'C5', 'E5', 0, 'D5', 'C5',   'D5', 0, 'A4', 'D5', 'F5', 0, 'E5', 'D5',
    'E5', 0, 'B4', 'E5', 'G5', 0, 'F5', 'E5',   'D5', 0, 'C5', 'B4', 'A4', 0, 'G4', 0,
    'E5', 0, 'E5', 'D5', 'C5', 0, 'B4', 'A4',   'B4', 0, 'G4', 'A4', 'B4', 0, 'D5', 0,
    'G5', 0, 'F5', 'E5', 'D5', 0, 'C5', 'B4',   'A4', 0, 'G4', 0, 'F4', 0, 0, 0,
  ],
  C: [
    'C5', 0, 'E5', 'G5', 0, 'E5', 'D5', 'C5',   'F5', 0, 'C5', 'A4', 0, 'C5', 'F5', 0,
    'E5', 0, 'B4', 'G4', 'E4', 0, 'G4', 'B4',   'E5', 0, 'F5', 'E5', 'D5', 0, 'C5', 0,
    'B4', 0, 'C5', 'B4', 'A4', 0, 'G4', 'F4',   'E4', 0, 'F4', 'G4', 'A4', 0, 'B4', 0,
    'B4', 0, 'D5', 'Eb5', 'F#5', 0, 'Eb5', 'B4','E5', 0, 0, 0, 0, 0, 0, 0,
  ],
};

// Boss Phase 2 («never»): +1 semitone modulation to F Phrygian (152 BPM!)
const BOSS_P2_CHORDS = [
  ['F3', 'C4', 'F4'],  ['Gb3', 'Db4', 'Gb4'], ['F3', 'C4', 'F4'],  ['Eb3', 'Bb3', 'Eb4'],
  ['F3', 'C4', 'F4'],  ['Ab3', 'Eb4', 'Ab4'], ['Gb3', 'Db4', 'Gb4'],['C3', 'G3', 'C4'],
  ['Db3', 'Ab3', 'Db4'],['Eb3', 'Bb3', 'Eb4'],['F3', 'C4', 'F4'],  ['Ab3', 'Eb4', 'Ab4'],
  ['Db3', 'Ab3', 'Db4'],['Gb3', 'Db4', 'Gb4'],['F3', 'C4', 'F4'],  ['C3', 'G3', 'C4'],
];

// Helper to transpose any note name by semitones
const CHROMATIC_ORDER = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
function transposeNote(note, semis) {
  if (!note || !semis) return note;
  const m = /^([A-G][#b]?)(\d)$/.exec(note);
  if (!m) return note;
  const aliases = { Db: 'C#', 'D#': 'Eb', Gb: 'F#', 'G#': 'Ab', 'A#': 'Bb' };
  const base = aliases[m[1]] || m[1];
  const idx = CHROMATIC_ORDER.indexOf(base);
  if (idx < 0) return note;
  const midi = (Number(m[2]) + 1) * 12 + idx + semis;
  const oct = Math.floor(midi / 12) - 1;
  const nm = CHROMATIC_ORDER[((midi % 12) + 12) % 12];
  return `${nm}${Math.max(2, Math.min(6, oct))}`;
}

// Twist Comic: 8-bar A Lydian sci-fi synth-chill -> bright D Major on panel 3
const TWIST_CHORDS = [
  ['A3', 'C#4', 'E4', 'G#4' in NOTES ? 'Ab4' : 'Ab4'],
  ['B3', 'Eb4', 'F#4', 'A4'],
  ['A3', 'C#4', 'E4', 'B4'],
  ['E3', 'Ab3', 'B3', 'F#4'],
  ['D3', 'F#3', 'A3', 'C#4'],
  ['E3', 'Ab3', 'B3', 'D4'],
  ['F#3', 'A3', 'C#4', 'E4'],
  ['E3', 'Ab3', 'B3', 'E4'],
];

const TWIST_CROWN_CHORDS = [
  ['D3', 'F#3', 'A3', 'C#4'], ['G3', 'B3', 'D4', 'F#4'],
  ['A3', 'C#4', 'E4', 'G4'],  ['D3', 'F#3', 'A3', 'D4'],
  ['B2', 'D3', 'F#3', 'A3'],  ['G3', 'B3', 'D4', 'F#4'],
  ['E3', 'G3', 'B3', 'D4'],   ['A2', 'C#3', 'E3', 'A3'],
];

const THEMES = {
  workshop: { id: 'workshop', bars: 16, bpm: 114, swing: 0.14, chords: WORKSHOP_CHORDS, transpose: 0, style: 'workshop' },
  daily:    { id: 'daily',    bars: 16, bpm: 120, swing: 0.12, chords: DAILY_CHORDS,    transpose: 5, style: 'daily' },
  overtime: { id: 'overtime', bars: 16, bpm: 126, swing: 0.04, chords: OVERTIME_CHORDS, transpose: 3, style: 'overtime' },
  map:      { id: 'map',      bars: 8,  bpm: 106, swing: 0.14, chords: MAP_CHORDS,      transpose: 0, style: 'map' },
  retro:    { id: 'retro',    bars: 8,  bpm: 102, swing: 0.16, chords: RETRO_CHORDS,    transpose: 0, style: 'retro' },
  boss_p1:  { id: 'boss_p1',  bars: 16, bpm: 142, swing: 0.0,  chords: BOSS_P1_CHORDS,  transpose: 0, style: 'boss_p1' },
  boss_p2:  { id: 'boss_p2',  bars: 16, bpm: 152, swing: 0.0,  chords: BOSS_P2_CHORDS,  transpose: 1, style: 'boss_p2' },
  twist:    { id: 'twist',    bars: 8,  bpm: 108, swing: 0.06, chords: TWIST_CHORDS,    transpose: 0, style: 'twist' },
};

const TENSION_STABS = [
  ['D4', 'F4', 'Ab4'],
  ['G4', 'Bb4', 'C#5'],
  ['F4', 'Ab4', 'B4'],
  ['A4', 'C5', 'Eb5'],
];

class SoundEngine {
  constructor() {
    const prefs = loadAudioPrefs();
    this.sfxEnabled = prefs.sfx;
    this.musicEnabled = prefs.music;
    this.unlocked = false;
    this.ctx = null;

    // Audio bus nodes
    this.master = null;
    this.musicDry = null;
    this.musicDelaySend = null;
    this.musicFilter = null;
    this.musicBus = null;
    this.stingerDuckGain = null;
    this.sfxMicroDuckGain = null;
    this.sfxBus = null;
    this.stingerBus = null;
    this.noiseBuffer = null;

    // Sequencer state
    this.timer = null;
    this.stepIndex = 0;
    this.cycleCount = 0;
    this.nextNoteTime = 0;
    this.currentScene = 'workshop';
    this.pendingScene = null;
    this.tempo = 114;
    this.targetTempo = 114;
    this.activeVoices = 0;
    this._hardStopped = false;

    // Adaptive state driven by public game state
    this.mood = {
      mode: 'campaign', // 'campaign' | 'run' | 'daily' | 'boss'
      act: 1,
      stage: 0,
      shift: 'day',     // 'day' | 'night'
      zone: 'smart',    // 'smart' | 'risk' | 'dumb'
      tension: 0,       // 0..1
      active: false,
      glossary: false,
      retro: false,
      runPhase: 'stage',
      runDay: 0,
      overtimeDay: 0,
      bossPhase: 0,
      bossSuperReady: false,
      bossHpRatio: 1,
      twistComic: false,
      twistPanel: 0,
      reading: false,
      paused: false,
      ended: false,
      outcome: 'playing',
    };

    this._lastRecipeTime = new Map();
    this._unlockBound = false;
    this._boundVisibility = () => this._onVisibility();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._boundVisibility);
    }
  }

  _ensureGraph() {
    if (this.ctx) return this.ctx;
    const Ctor = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!Ctor) return null;
    const ac = new Ctor({ latencyHint: 'interactive' });
    this.ctx = ac;

    // 2-stage master dynamics: gentle glue compressor -> brick-wall limiter -> output trim (<= -1 dBTP)
    const outputTrim = ac.createGain();
    outputTrim.gain.value = 0.85;
    outputTrim.connect(ac.destination);

    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.09;
    limiter.connect(outputTrim);

    const glueComp = ac.createDynamicsCompressor();
    glueComp.threshold.value = -12;
    glueComp.knee.value = 6;
    glueComp.ratio.value = 4;
    glueComp.attack.value = 0.003;
    glueComp.release.value = 0.15;
    glueComp.connect(limiter);

    this.master = ac.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(glueComp);

    // Dual ducking stages for music: stingers (-8 dB) & active SFX micro-duck (-3 dB)
    this.sfxMicroDuckGain = ac.createGain();
    this.sfxMicroDuckGain.gain.value = 1;
    this.sfxMicroDuckGain.connect(this.master);

    this.stingerDuckGain = ac.createGain();
    this.stingerDuckGain.gain.value = 1;
    this.stingerDuckGain.connect(this.sfxMicroDuckGain);

    this.musicBus = ac.createGain();
    this.musicBus.gain.value = this.musicEnabled ? 0.36 : 0;
    this.musicBus.connect(this.stingerDuckGain);

    // Master music low-pass filter (opens to 18kHz in play, drops to 820Hz in reading overlays!)
    this.musicFilter = ac.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.Q.value = 0.7;
    this.musicFilter.frequency.value = 18000;
    this.musicFilter.connect(this.musicBus);

    this.musicDry = ac.createGain();
    this.musicDry.gain.value = 1;
    this.musicDry.connect(this.musicFilter);

    // Lightweight stereo ping-pong / slapback delay send for Rhodes, Lead & Twist chimes
    this.musicDelaySend = ac.createGain();
    this.musicDelaySend.gain.value = 0.16;

    const delayL = ac.createDelay(0.6);
    delayL.delayTime.value = 0.165;
    const delayR = ac.createDelay(0.6);
    delayR.delayTime.value = 0.25;
    const delayFilt = ac.createBiquadFilter();
    delayFilt.type = 'lowpass';
    delayFilt.frequency.value = 2100;
    const delayFb = ac.createGain();
    delayFb.gain.value = 0.22;

    this.musicDelaySend.connect(delayL);
    delayL.connect(delayFilt);
    delayFilt.connect(delayR);
    delayR.connect(delayFb);
    delayFb.connect(delayL);

    if (typeof ac.createStereoPanner === 'function') {
      const panL = ac.createStereoPanner();
      panL.pan.value = -0.45;
      const panR = ac.createStereoPanner();
      panR.pan.value = 0.45;
      delayL.connect(panL);
      delayR.connect(panR);
      panL.connect(this.musicFilter);
      panR.connect(this.musicFilter);
    } else {
      delayL.connect(this.musicFilter);
      delayR.connect(this.musicFilter);
    }

    this.sfxBus = ac.createGain();
    this.sfxBus.gain.value = this.sfxEnabled ? 0.86 : 0;
    this.sfxBus.connect(this.master);

    this.stingerBus = ac.createGain();
    this.stingerBus.gain.value = this.sfxEnabled ? 0.94 : 0;
    this.stingerBus.connect(this.master);

    // Pre-generate 0.6s white noise buffer for drums, brushes & whooshes
    const len = Math.floor(ac.sampleRate * 0.6);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    return ac;
  }

  unlock() {
    const ac = this._ensureGraph();
    if (!ac) return;
    if (ac.state === 'suspended' || ac.state === 'interrupted') {
      ac.resume().catch(() => {});
    }
    if (!this.unlocked) {
      this.unlocked = true;
      this._syncBusGains();
      this._startScheduler();
    }
  }

  bindUnlock(target = document) {
    if (this._unlockBound || !target) return;
    this._unlockBound = true;
    const events = ['pointerdown', 'touchstart', 'keydown', 'click'];
    const handler = () => {
      this.unlock();
      if (this.ctx && this.ctx.state === 'running') {
        for (const ev of events) target.removeEventListener(ev, handler, true);
      }
    };
    for (const ev of events) target.addEventListener(ev, handler, true);
  }

  _onVisibility() {
    if (!this.ctx) return;
    if (document.hidden) {
      this.ctx.suspend().catch(() => {});
    } else if (this.unlocked && (this.sfxEnabled || this.musicEnabled)) {
      this.ctx.resume().catch(() => {});
    }
  }

  _resolveTargetScene() {
    const m = this.mood;
    if (m.twistComic) return 'twist';
    if (m.mode === 'boss') return m.bossPhase >= 2 ? 'boss_p2' : 'boss_p1';
    if (m.retro) return 'retro';
    if (m.mode === 'run') {
      if (m.runPhase && m.runPhase !== 'stage') return 'map';
      if (m.overtimeDay > 0) return 'overtime';
      return 'workshop';
    }
    if (m.mode === 'daily') return 'daily';
    return 'workshop';
  }

  _resolveTargetTempo(sceneId) {
    const m = this.mood;
    const base = (THEMES[sceneId] || THEMES.workshop).bpm;
    if (sceneId === 'boss_p1' || sceneId === 'boss_p2' || sceneId === 'retro' || sceneId === 'map' || sceneId === 'twist') {
      return base;
    }
    let bpm = base;
    if (sceneId === 'workshop') {
      const actLift = m.act >= 3 ? 8 : (m.act === 2 ? 4 : 0);
      const runLift = m.mode === 'run' ? Math.min(8, Math.max(0, (m.runDay - 1) * 2)) : 0;
      bpm += Math.max(actLift, runLift);
    }
    if (m.shift === 'night') bpm += 2;
    if (m.zone === 'dumb') bpm += 8;
    else if (m.zone === 'risk') bpm += 4;
    else bpm += Math.round(m.tension * 4);
    return Math.min(134, bpm);
  }

  _syncBusGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const m = this.mood;
    const playMusic = this.musicEnabled && !m.paused && (!m.ended || m.twistComic) && !this._hardStopped;

    let targetMusic = 0;
    let targetCutoff = 18000;
    if (playMusic) {
      if (m.reading) {
        targetMusic = 0.16;
        targetCutoff = 820;
      } else if (this.currentScene === 'map' || this.currentScene === 'retro') {
        targetMusic = 0.30;
        targetCutoff = 2600;
      } else if (this.currentScene === 'twist') {
        targetMusic = 0.28;
        targetCutoff = 5200;
      } else {
        targetMusic = 0.36;
        targetCutoff = 18000;
      }
    } else if (this.musicEnabled && m.paused) {
      targetCutoff = 420;
    }

    const rampMusic = m.reading || playMusic ? 0.32 : 0.08;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now);
    this.musicBus.gain.linearRampToValueAtTime(targetMusic, now + rampMusic);

    if (this.musicFilter) {
      const curHz = Math.max(200, this.musicFilter.frequency.value || 18000);
      this.musicFilter.frequency.cancelScheduledValues(now);
      this.musicFilter.frequency.setValueAtTime(curHz, now);
      this.musicFilter.frequency.exponentialRampToValueAtTime(Math.max(200, targetCutoff), now + 0.35);
    }

    const targetSfx = this.sfxEnabled ? 0.86 : 0;
    const targetStinger = this.sfxEnabled ? 0.94 : 0;
    this.sfxBus.gain.cancelScheduledValues(now);
    this.sfxBus.gain.setValueAtTime(this.sfxBus.gain.value, now);
    this.sfxBus.gain.linearRampToValueAtTime(targetSfx, now + 0.02);

    this.stingerBus.gain.cancelScheduledValues(now);
    this.stingerBus.gain.setValueAtTime(this.stingerBus.gain.value, now);
    this.stingerBus.gain.linearRampToValueAtTime(targetStinger, now + 0.02);
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    saveAudioPrefs(this.sfxEnabled, this.musicEnabled);
    this.unlock();
    this._syncBusGains();
    if (this.sfxEnabled) this.playClick();
    return this.sfxEnabled;
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    saveAudioPrefs(this.sfxEnabled, this.musicEnabled);
    this.unlock();
    this._syncBusGains();
    return this.musicEnabled;
  }

  setMood(patch = {}) {
    const prevMode = this.mood.mode;
    const prevTwist = this.mood.twistComic;
    Object.assign(this.mood, {
      mode: patch.mode || this.mood.mode || 'campaign',
      act: Number(patch.act ?? this.mood.act) || 1,
      stage: Number(patch.stage ?? this.mood.stage) || 0,
      shift: patch.shift || this.mood.shift || 'day',
      zone: patch.zone || this.mood.zone || 'smart',
      tension: Math.max(0, Math.min(1, Number(patch.tension ?? this.mood.tension) || 0)),
      active: Boolean(patch.active ?? this.mood.active),
      glossary: Boolean(patch.glossary ?? this.mood.glossary),
      retro: Boolean(patch.retro ?? this.mood.retro),
      runPhase: patch.runPhase || 'stage',
      runDay: Number(patch.runDay) || 0,
      overtimeDay: Number(patch.overtimeDay) || 0,
      bossPhase: Number(patch.bossPhase) || 0,
      bossSuperReady: Boolean(patch.bossSuperReady),
      bossHpRatio: Number(patch.bossHpRatio ?? 1),
      twistComic: Boolean(patch.twistComic),
      twistPanel: Number(patch.twistPanel) || 0,
      reading: Boolean(patch.reading),
      paused: Boolean(patch.paused),
      ended: Boolean(patch.ended),
      outcome: patch.outcome || 'playing',
    });

    if (!this.mood.ended || this.mood.twistComic) {
      this._hardStopped = false;
    }

    const nextScene = this._resolveTargetScene();
    this.targetTempo = this._resolveTargetTempo(nextScene);

    // Immediate reset when entering Boss Fight or Twist Comic; otherwise queue for clean bar boundary!
    const urgentSwap = (prevMode !== 'boss' && this.mood.mode === 'boss')
      || (!prevTwist && this.mood.twistComic)
      || (prevMode === 'boss' && this.mood.mode !== 'boss');

    if (nextScene !== this.currentScene) {
      if (urgentSwap || !this.unlocked) {
        this.currentScene = nextScene;
        this.pendingScene = null;
        this.tempo = this.targetTempo;
        this.stepIndex = 0;
        this.cycleCount = 0;
      } else {
        this.pendingScene = nextScene;
      }
    }

    if (this.ctx) this._syncBusGains();
  }

  _duck(durSec = 0.55, level = 0.38) {
    if (!this.ctx || !this.stingerDuckGain) return;
    const now = this.ctx.currentTime;
    this.stingerDuckGain.gain.cancelScheduledValues(now);
    this.stingerDuckGain.gain.setValueAtTime(this.stingerDuckGain.gain.value, now);
    this.stingerDuckGain.gain.linearRampToValueAtTime(level, now + 0.03);
    this.stingerDuckGain.gain.linearRampToValueAtTime(1.0, now + durSec);
  }

  _microDuck(durSec = 0.20, level = 0.72) {
    if (!this.ctx || !this.sfxMicroDuckGain) return;
    const now = this.ctx.currentTime;
    this.sfxMicroDuckGain.gain.cancelScheduledValues(now);
    this.sfxMicroDuckGain.gain.setValueAtTime(this.sfxMicroDuckGain.gain.value, now);
    this.sfxMicroDuckGain.gain.linearRampToValueAtTime(level, now + 0.015);
    this.sfxMicroDuckGain.gain.linearRampToValueAtTime(1.0, now + durSec);
  }

  _startScheduler() {
    if (this.timer) return;
    const ac = this.ctx;
    if (!ac) return;
    this.nextNoteTime = ac.currentTime + 0.06;
    this.timer = setInterval(() => this._schedule(), 40);
  }

  _schedule() {
    const ac = this.ctx;
    if (!ac) return;
    if (ac.state === 'interrupted') {
      ac.resume().catch(() => {});
      return;
    }
    if (ac.state !== 'running') return;

    const shouldPlay = this.musicEnabled && !this.mood.paused && (!this.mood.ended || this.mood.twistComic) && !this._hardStopped;
    if (!shouldPlay) {
      this.nextNoteTime = ac.currentTime + 0.08;
      return;
    }

    const lookahead = 0.16;
    const theme = THEMES[this.currentScene] || THEMES.workshop;
    const totalSteps = theme.bars * 16;
    const sixteenth = 60 / this.tempo / 4;

    // Skip expired backlog arithmetically after a stalled main thread
    if (this.nextNoteTime < ac.currentTime - 0.12) {
      const skipped = Math.floor((ac.currentTime - this.nextNoteTime) / sixteenth);
      this.stepIndex = (this.stepIndex + skipped) % totalSteps;
      this.nextNoteTime = ac.currentTime + 0.04;
    }

    let guard = 0;
    while (this.nextNoteTime < ac.currentTime + lookahead && guard < 8) {
      // Bar boundary: cleanly apply pending scene & tempo transitions (ga-audio A9)
      if (this.stepIndex % 16 === 0) {
        if (this.pendingScene && THEMES[this.pendingScene]) {
          this.currentScene = this.pendingScene;
          this.pendingScene = null;
          this.stepIndex = 0;
          this.cycleCount = 0;
        }
        this.tempo = this.targetTempo;
      }

      const activeTheme = THEMES[this.currentScene] || THEMES.workshop;
      const activeTotal = activeTheme.bars * 16;
      const activeSixteenth = 60 / this.tempo / 4;
      const useSwing = (this.mood.shift === 'night' && activeTheme.style === 'workshop') ? 0.02 : activeTheme.swing;
      const swingOffset = (this.stepIndex % 2 === 1) ? useSwing * activeSixteenth : 0;

      this._scheduleStep(activeTheme, this.stepIndex, this.nextNoteTime + swingOffset, activeSixteenth);

      this.nextNoteTime += activeSixteenth;
      this.stepIndex = (this.stepIndex + 1) % activeTotal;
      if (this.stepIndex === 0) this.cycleCount += 1;
      guard += 1;
    }
  }

  _trackVoice(durSec) {
    if (this.activeVoices >= 28) return false;
    this.activeVoices += 1;
    setTimeout(() => { this.activeVoices = Math.max(0, this.activeVoices - 1); }, Math.ceil((durSec + 0.08) * 1000));
    return true;
  }

  _hum(base, pct = 0.09) {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  _scheduleStep(theme, step, t, sixteenth) {
    const bar = Math.floor(step / 16);
    const inBar = step % 16;
    const sectionIdx = Math.floor(bar / 4); // 0=A, 1=A', 2=B, 3=C
    const inSection = step % 64;
    const isBoss = theme.style === 'boss_p1' || theme.style === 'boss_p2';
    const isChill = theme.style === 'retro' || theme.style === 'map' || theme.style === 'twist';
    const m = this.mood;

    // Select chord for this bar
    const chordList = (theme.style === 'twist' && m.twistPanel >= 2) ? TWIST_CROWN_CHORDS : theme.chords;
    const chord = chordList[bar % chordList.length] || WORKSHOP_CHORDS[0];
    const rootNote = chord[0];

    // -----------------------------------------------------------------
    // 1. HARMONY / PAD LAYER (Warm Rhodes or Boss Power-Chords)
    // -----------------------------------------------------------------
    if (isBoss) {
      // Rhythmic power-chord chugs on beats 1, 2.5, 4
      if (inBar === 0 || inBar === 6 || inBar === 12) {
        const dur = sixteenth * (inBar === 0 ? 3.5 : 2.2);
        const vol = this._hum(inBar === 0 ? 0.052 : 0.036);
        for (const n of chord) {
          const f = NOTES[n];
          if (f) this._leadVoice(f, t, dur, vol, 'sawtooth', 1650, false);
        }
      }
    } else if (theme.style === 'twist') {
      if (inBar === 0 || inBar === 8) {
        const dur = sixteenth * 7.2;
        for (const n of chord) {
          const f = NOTES[n];
          if (f) this._rhodesVoice(f, t, dur, this._hum(0.055), 1850);
        }
      }
      // Subtle sci-fi matrix chimes in ping-pong delay
      if (inBar === 2 || inBar === 6 || inBar === 10 || inBar === 14) {
        const chimeNote = chord[(inBar / 2 + bar) % chord.length];
        const hi = transposeNote(chimeNote, 12);
        const f = NOTES[hi];
        if (f && (m.twistPanel < 2 || inBar % 4 === 2)) {
          this._rhodesVoice(f, t, sixteenth * 2.1, this._hum(0.038), 3200);
        }
      }
    } else {
      // Warm Rhodes chords on bar downbeat + light funky comping on step 10 in Act 2+ / Daily / Overtime
      if (inBar === 0) {
        const dur = sixteenth * (isChill ? 13.5 : 7.5);
        const baseVol = isChill ? 0.068 : 0.048;
        for (const n of chord) {
          const f = NOTES[n];
          if (f) this._rhodesVoice(f, t, dur, this._hum(baseVol), isChill ? 1450 : 1950);
        }
      } else if (!isChill && !m.reading && (m.act >= 2 || theme.style === 'daily' || theme.style === 'overtime') && (inBar === 10 || (bar % 2 === 1 && inBar === 14))) {
        const dur = sixteenth * 1.4;
        for (const n of chord.slice(1, 4)) {
          const f = NOTES[n];
          if (f) this._rhodesVoice(f, t, dur, this._hum(0.032), 2300);
        }
      }
    }

    // -----------------------------------------------------------------
    // 2. BASSLINE (Funk Pluck vs Arcade 2-op FM Bass)
    // -----------------------------------------------------------------
    const bassRoot = transposeNote(rootNote, -12);
    const bassFifth = transposeNote(bassRoot, 7);
    const bassOct = rootNote;
    const bassSeventh = transposeNote(bassRoot, 10);

    if (isBoss) {
      // Driving 8th / 16th fighting game FM bass!
      const p2 = theme.style === 'boss_p2';
      const hits = p2
        ? [0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15]
        : [0, 2, 4, 6, 8, 10, 12, 14];
      if (hits.includes(inBar)) {
        let note = bassRoot;
        if (inBar === 6 || inBar === 14) note = bassOct;
        else if (inBar === 10 || inBar === 11) note = p2 ? transposeNote(bassRoot, 1) : bassFifth;
        else if (inBar === 15) note = transposeNote(bassRoot, 1); // Phrygian b2 tension pull!
        const f = NOTES[note] || NOTES[bassRoot];
        if (f) this._fmBassVoice(f, t, sixteenth * (p2 ? 1.05 : 1.45), this._hum(0.19), p2 ? 2100 : 1550);
      }
    } else if (isChill) {
      if (inBar === 0 || inBar === 6 || inBar === 10) {
        const note = inBar === 10 ? bassFifth : bassRoot;
        const f = NOTES[note];
        if (f) this._pluckBassVoice(f, t, sixteenth * (inBar === 0 ? 5.2 : 2.8), this._hum(0.14), 720);
      }
    } else {
      // Bouncy funk bass with subtle bar-4 turnaround variation
      const isTurn = (bar % 4 === 3);
      const pattern = (m.shift === 'night' || theme.style === 'overtime')
        ? [0, 3, 6, 8, 10, 12, 14]
        : [0, 3, 6, 8, 10, 12, isTurn ? 14 : 15];
      if (pattern.includes(inBar)) {
        let note = bassRoot;
        if (inBar === 6) note = bassFifth;
        else if (inBar === 10) note = (m.zone === 'risk' || theme.style === 'overtime') ? bassOct : bassSeventh;
        else if (inBar === 12) note = bassFifth;
        else if (inBar >= 14) note = isTurn ? transposeNote(bassRoot, (this.cycleCount % 2 === 0) ? 5 : 10) : bassOct;
        const f = NOTES[note];
        if (f) this._pluckBassVoice(f, t, sixteenth * 1.45, this._hum(inBar === 0 ? 0.22 : 0.17), m.shift === 'night' ? 1450 : 1200);
      }
    }

    // -----------------------------------------------------------------
    // 3. PERCUSSION, GHOST-NOTES & 4/8/16-BAR FILLS
    // -----------------------------------------------------------------
    const playDrums = isBoss || theme.style === 'daily' || theme.style === 'overtime' || (theme.style === 'workshop' && (m.active || m.stage >= 1));
    const isSmallFill = (bar % 4 === 3 && bar % 8 !== 7 && inBar >= 12);
    const isBigFill = ((bar === 7 || bar === 15) && inBar >= 10);

    if (theme.style === 'map' || theme.style === 'retro' || theme.style === 'twist') {
      // Soft brushes / pulse so lounge feels alive without intruding
      if (inBar % 4 === 2) this._brushHat(t, this._hum(0.022));
      if (theme.style === 'map' && inBar === 0) this._kick(t, 0.12);
    } else if (playDrums && !m.reading) {
      // Crash on section starts (bars 0, 8)
      if ((bar === 0 || bar === 8) && inBar === 0) {
        this._crash(t, isBoss ? 0.085 : 0.05);
      }

      if (isBoss) {
        const p2 = theme.style === 'boss_p2';
        if (isBigFill) {
          // Energetic arcade drum fill into next section
          if (inBar === 10 || inBar === 11) this._snare(t, 0.15);
          if (inBar === 12) this._tom(t, 240, 130, 0.18);
          if (inBar === 13) this._tom(t, 185, 95, 0.18);
          if (inBar === 14) this._tom(t, 140, 72, 0.20);
          if (inBar === 15) { this._snare(t, 0.18); this._kick(t, 0.24); }
        } else {
          // Double kick in Phase 2, punchy rock kick in Phase 1
          if (inBar === 0 || inBar === 8 || inBar === 10 || (p2 && (inBar === 2 || inBar === 14))) {
            this._kick(t, this._hum(0.28));
          }
          if (inBar === 4 || inBar === 12 || (isSmallFill && inBar === 15)) {
            this._snare(t, this._hum(0.18));
          }
          if (inBar % 2 === 0 || (p2 && inBar % 2 === 1 && inBar > 8)) {
            this._hat(t, inBar % 4 === 2 ? 0.055 : 0.032, inBar === 14);
          }
        }
      } else {
        // Comic-funk drums (Workshop / Daily / Overtime)
        if (isBigFill) {
          const fillVariant = (this.cycleCount + bar) % 3;
          if (fillVariant === 0) {
            if (inBar === 12) this._tom(t, 230, 125, 0.14);
            if (inBar === 13) this._tom(t, 175, 92, 0.15);
            if (inBar === 14) this._snare(t, 0.14);
            if (inBar === 15) this._snare(t, 0.16);
          } else if (fillVariant === 1) {
            if (inBar === 10 || inBar === 12 || inBar === 14 || inBar === 15) this._snare(t, 0.11 + (inBar - 10) * 0.012);
          } else {
            if (inBar === 12 || inBar === 14) this._kick(t, 0.22);
            if (inBar === 13) this._tom(t, 180, 95, 0.14);
            if (inBar === 15) this._tom(t, 135, 70, 0.16);
          }
        } else {
          if (inBar === 0 || inBar === 10 || (m.shift === 'night' && inBar === 8)) {
            this._kick(t, this._hum(0.24));
          }
          if (inBar === 4 || inBar === 12) {
            this._snare(t, this._hum(0.14));
          } else if ((inBar === 7 || inBar === 15) && Math.random() < 0.35) {
            // Human ghost-note on snare!
            this._snare(t, 0.038);
          } else if (isSmallFill && (inBar === 14 || inBar === 15)) {
            this._tom(t, inBar === 14 ? 210 : 155, inBar === 14 ? 115 : 85, 0.12);
          }

          // Hi-hat density responds to zone & shift
          const denseHat = m.zone === 'risk' || m.zone === 'dumb' || m.shift === 'night' || theme.style === 'daily' || theme.style === 'overtime';
          if (inBar % 2 === 0 || (denseHat && inBar % 4 === 3)) {
            this._hat(t, inBar % 4 === 2 ? 0.05 : 0.025, inBar === 14 && bar % 2 === 1);
          }
        }
      }
    }

    // -----------------------------------------------------------------
    // 4. MELODIC LEAD WITH CYCLE BREATHING (Anti-Fatigue)
    // -----------------------------------------------------------------
    if (!isChill && !m.reading) {
      // Every odd cycle, let the lead rest during section A (bars 0..3) so the groove breathes!
      const leadResting = !isBoss && (this.cycleCount % 2 === 1) && sectionIdx === 0;
      const leadUnlocked = isBoss || theme.style === 'daily' || theme.style === 'overtime' || m.glossary || m.stage >= 1;

      if (leadUnlocked && !leadResting) {
        const secKey = ['A', 'Ap', 'B', 'C'][sectionIdx] || 'A';
        const seq = isBoss ? BOSS_P1_LEAD[secKey] : WORKSHOP_LEAD_SECTIONS[secKey];
        let leadNote = seq ? seq[inSection] : 0;
        if (leadNote) {
          let semis = theme.transpose;
          // Subtle octave lift on B-section during even cycles for extra freshness
          if (!isBoss && sectionIdx === 2 && this.cycleCount % 2 === 1) semis += 12;
          leadNote = transposeNote(leadNote, semis);
          const f = NOTES[leadNote];
          if (f) {
            const wave = isBoss ? 'square' : (this.cycleCount % 2 === 0 ? 'square' : 'triangle');
            const cutoff = isBoss ? (theme.style === 'boss_p2' ? 3200 : 2500) : 2100;
            const vol = isBoss ? 0.068 : 0.052;
            this._leadVoice(f, t, sixteenth * (isBoss ? 1.35 : 1.25), this._hum(vol), wave, cutoff, true);
          }
        }
      }
    }

    // -----------------------------------------------------------------
    // 5. OVERLAYS: NIGHT SUBAGENT PULSE, TORNADO STABS, BOSS SUPER SHIMMER
    // -----------------------------------------------------------------
    if (!m.reading) {
      // Night shift gentle electronic subagent pulse
      if (!isBoss && !isChill && m.shift === 'night' && inBar % 2 === 1) {
        const pulseNote = transposeNote(chord[(inBar + bar) % chord.length], 12);
        const f = NOTES[pulseNote];
        if (f) this._leadVoice(f, t, sixteenth * 0.5, 0.022, 'triangle', 2200, true);
      }

      // Risk / Tornado tension stabs (musical syncopation instead of harsh raw sawtooth!)
      if (!isBoss && !isChill && (m.zone === 'dumb' || m.tension > 0.55) && (inBar === 3 || inBar === 9 || inBar === 14)) {
        const stab = TENSION_STABS[bar % TENSION_STABS.length];
        const vol = 0.022 + m.tension * 0.024;
        for (const n of stab) {
          const f = NOTES[transposeNote(n, theme.transpose)];
          if (f) this._leadVoice(f, t, sixteenth * 0.75, vol, 'triangle', 1500 + m.tension * 900, false);
        }
      }

      // Boss Super Ready (100%): sparkling high shimmer arpeggio overlay!
      if (isBoss && m.bossSuperReady && inBar % 2 === 1) {
        const arp = theme.style === 'boss_p2'
          ? ['F5', 'Ab5', 'C6', 'F6']
          : ['E5', 'G5', 'B5', 'E6'];
        const f = NOTES[arp[((inBar - 1) / 2) % arp.length]];
        if (f) this._rhodesVoice(f, t, sixteenth * 0.7, 0.032, 4200);
      }
    }
  }

  // =========================================================================
  // EXPRESSIVE INSTRUMENT SYNTHESIS (0 BYTES SAMPLES, STUDIO FILTERING)
  // =========================================================================

  _rhodesVoice(freq, start, dur, peak, cutoff = 1800) {
    if (!this._trackVoice(dur)) return;
    const ac = this.ctx;
    const osc = ac.createOscillator();
    const tine = ac.createOscillator();
    const tineGain = ac.createGain();
    const filt = ac.createBiquadFilter();
    const g = ac.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    osc.detune.setValueAtTime((Math.random() * 6 - 3), start);

    tine.type = 'triangle';
    tine.frequency.setValueAtTime(freq * 2, start);
    tineGain.gain.setValueAtTime(peak * 0.36, start);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.085, dur * 0.4));

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(Math.min(4800, cutoff * 1.4), start);
    filt.frequency.exponentialRampToValueAtTime(Math.max(450, cutoff * 0.65), start + Math.min(0.45, dur));

    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filt);
    tine.connect(tineGain);
    tineGain.connect(filt);
    filt.connect(g);
    g.connect(this.musicDry);
    g.connect(this.musicDelaySend);

    osc.start(start);
    tine.start(start);
    osc.stop(start + dur + 0.03);
    tine.stop(start + Math.min(0.11, dur + 0.02));
  }

  _pluckBassVoice(freq, start, dur, peak, cutoff = 1250) {
    if (!this._trackVoice(dur)) return;
    const ac = this.ctx;
    const sub = ac.createOscillator();
    const body = ac.createOscillator();
    const filt = ac.createBiquadFilter();
    const g = ac.createGain();

    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq, start);
    body.type = 'sawtooth';
    body.frequency.setValueAtTime(freq, start);

    filt.type = 'lowpass';
    filt.Q.value = 3.0;
    filt.frequency.setValueAtTime(cutoff, start);
    filt.frequency.exponentialRampToValueAtTime(240, start + Math.min(0.12, dur));

    const bodyMix = ac.createGain();
    bodyMix.gain.value = 0.45;

    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    sub.connect(filt);
    body.connect(bodyMix);
    bodyMix.connect(filt);
    filt.connect(g);
    g.connect(this.musicDry); // Bass stays dry & centered!

    sub.start(start);
    body.start(start);
    sub.stop(start + dur + 0.02);
    body.stop(start + dur + 0.02);
  }

  _fmBassVoice(freq, start, dur, peak, cutoff = 1800) {
    if (!this._trackVoice(dur)) return;
    const ac = this.ctx;
    const carrier = ac.createOscillator();
    const mod = ac.createOscillator();
    const modGain = ac.createGain();
    const filt = ac.createBiquadFilter();
    const g = ac.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(freq, start);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2, start);
    modGain.gain.setValueAtTime(freq * 1.4, start);
    modGain.gain.exponentialRampToValueAtTime(0.1, start + Math.min(0.095, dur));

    filt.type = 'lowpass';
    filt.Q.value = 2.4;
    filt.frequency.setValueAtTime(cutoff, start);
    filt.frequency.exponentialRampToValueAtTime(340, start + Math.min(0.14, dur));

    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(filt);
    filt.connect(g);
    g.connect(this.musicDry);

    carrier.start(start);
    mod.start(start);
    carrier.stop(start + dur + 0.02);
    mod.stop(start + dur + 0.02);
  }

  _leadVoice(freq, start, dur, peak, type = 'square', cutoff = 2100, withDelay = true) {
    if (!this._trackVoice(dur)) return;
    const ac = this.ctx;
    const osc = ac.createOscillator();
    const filt = ac.createBiquadFilter();
    const g = ac.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    osc.detune.setValueAtTime((Math.random() * 8 - 4), start);

    filt.type = 'lowpass';
    filt.Q.value = 1.4;
    filt.frequency.setValueAtTime(Math.min(5200, cutoff * 1.45), start);
    filt.frequency.exponentialRampToValueAtTime(Math.max(480, cutoff * 0.55), start + Math.min(0.11, dur));

    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filt);
    filt.connect(g);
    g.connect(this.musicDry);
    if (withDelay) g.connect(this.musicDelaySend);

    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  // Phone-readable percussion (click-free 3ms attack!)
  _kick(start, peak) {
    if (!this._trackVoice(0.14)) return;
    const ac = this.ctx;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, start);
    osc.frequency.exponentialRampToValueAtTime(44, start + 0.095);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
    osc.connect(g);
    g.connect(this.musicDry);
    osc.start(start);
    osc.stop(start + 0.13);

    // Subtle 1.9 kHz beater click so kick cuts through smartphone speakers
    if (this.noiseBuffer) {
      const click = ac.createBufferSource();
      click.buffer = this.noiseBuffer;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, start);
      bp.Q.value = 1.5;
      const cg = ac.createGain();
      cg.gain.setValueAtTime(0.0001, start);
      cg.gain.linearRampToValueAtTime(peak * 0.24, start + 0.002);
      cg.gain.exponentialRampToValueAtTime(0.0001, start + 0.015);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(this.musicDry);
      click.start(start);
      click.stop(start + 0.02);
    }
  }

  _snare(start, peak) {
    if (!this.noiseBuffer || !this._trackVoice(0.12)) return;
    const ac = this.ctx;
    // Tonal body (215 -> 135 Hz)
    const body = ac.createOscillator();
    const bg = ac.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215, start);
    body.frequency.exponentialRampToValueAtTime(135, start + 0.06);
    bg.gain.setValueAtTime(0.0001, start);
    bg.gain.linearRampToValueAtTime(peak * 0.55, start + 0.003);
    bg.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
    body.connect(bg);
    bg.connect(this.musicDry);
    body.start(start);
    body.stop(start + 0.08);

    // Crisp snare wires
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ac.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(2400, start);
    filt.Q.value = 1.1;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.105);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicDry);
    src.start(start);
    src.stop(start + 0.115);
  }

  _hat(start, peak, open = false) {
    if (!this.noiseBuffer || !this._trackVoice(open ? 0.14 : 0.05)) return;
    const ac = this.ctx;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ac.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(7600, start);
    const g = ac.createGain();
    const dur = open ? 0.115 : 0.034;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicDry);
    src.start(start);
    src.stop(start + dur + 0.015);
  }

  _brushHat(start, peak) {
    if (!this.noiseBuffer || !this._trackVoice(0.09)) return;
    const ac = this.ctx;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ac.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(6200, start);
    filt.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.075);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicDry);
    src.start(start);
    src.stop(start + 0.085);
  }

  _tom(start, fromHz, toHz, peak) {
    if (!this._trackVoice(0.16)) return;
    const ac = this.ctx;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(fromHz, start);
    osc.frequency.exponentialRampToValueAtTime(toHz, start + 0.12);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
    osc.connect(g);
    g.connect(this.musicDry);
    osc.start(start);
    osc.stop(start + 0.15);
  }

  _crash(start, peak) {
    if (!this.noiseBuffer || !this._trackVoice(0.45)) return;
    const ac = this.ctx;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ac.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(5200, start);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicDry);
    src.start(start);
    src.stop(start + 0.44);
  }

  // =========================================================================
  // SFX & STINGER RECIPES
  // =========================================================================

  _sfxTone(freq, delay, dur, type, peak, slideTo = null, bus = 'sfx', vary = true) {
    const ac = this.ctx;
    if (!ac || !this.sfxEnabled) return;
    const start = ac.currentTime + delay;
    const pitchMult = vary ? Math.pow(2, ((Math.random() * 80 - 40) / 1200)) : 1;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * pitchMult, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo * pitchMult, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.01);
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
    this._sfxTone(640, 0, 0.042, 'triangle', 0.095, 920);
  }

  playCue(kind) {
    this.unlock();
    if (!this.sfxEnabled) return;
    const now = performance.now();
    if (now - (this._lastRecipeTime.get(kind) || 0) < 30) return;
    this._lastRecipeTime.set(kind, now);

    switch (kind) {
      case 'setup':
        this._microDuck();
        this._sfxTone(330, 0, 0.09, 'square', 0.08, 440);
        this._sfxTone(554, 0.07, 0.14, 'triangle', 0.14, 659);
        break;
      case 'glossary':
        this._duck(0.45);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this._sfxTone(f, i * 0.055, 0.14, 'triangle', 0.13, null, 'stinger', false));
        break;
      case 'handoff':
        this._microDuck();
        this._whoosh(0, 0.18, 900, 2600, 0.18);
        this._sfxTone(490, 0.06, 0.1, 'triangle', 0.1, 740);
        break;
      case 'prototype':
        this._microDuck();
        this._sfxTone(260, 0, 0.13, 'triangle', 0.14, 580);
        this._sfxTone(620, 0.08, 0.14, 'square', 0.07, 880);
        break;
      case 'tickets':
        this._microDuck();
        [440, 523, 587, 698].forEach((f, i) =>
          this._sfxTone(f, i * 0.045, 0.08, 'triangle', 0.12));
        break;
      case 'clear':
        this._microDuck();
        this._whoosh(0, 0.22, 2400, 320, 0.17);
        this._sfxTone(880, 0.09, 0.14, 'sine', 0.11, 520);
        break;
      case 'compact':
        this._microDuck();
        this._sfxTone(620, 0, 0.12, 'sawtooth', 0.07, 260);
        this._sfxTone(420, 0.09, 0.1, 'triangle', 0.12, 540);
        break;
      case 'subagent':
        this._microDuck();
        this._whoosh(0, 0.14, 1400, 3200, 0.14);
        this._sfxTone(587, 0.03, 0.09, 'triangle', 0.11, 880);
        this._sfxTone(880, 0.09, 0.11, 'sine', 0.09, 1046);
        break;
      case 'comic':
        this._whoosh(0, 0.11, 600, 1800, 0.09);
        this._sfxTone(523, 0.04, 0.08, 'triangle', 0.095, 659);
        break;
      case 'shift_night':
        this._microDuck(0.24);
        this._sfxTone(440, 0, 0.1, 'sine', 0.1, 587);
        this._sfxTone(659, 0.08, 0.16, 'triangle', 0.11, 880);
        break;
      case 'overtime':
        this._duck(0.65);
        [349.23, 440, 523.25, 698.46].forEach((f, i) =>
          this._sfxTone(f, i * 0.06, 0.2, 'square', 0.09, null, 'stinger', false));
        break;
      case 'bounce':
        this._duck(0.4);
        this._sfxTone(310, 0, 0.11, 'square', 0.07, 196);
        this._sfxTone(220, 0.09, 0.16, 'sawtooth', 0.09, 146);
        break;
      case 'tornado':
        this._duck(0.65);
        this._whoosh(0, 0.32, 320, 2200, 0.22);
        this._sfxTone(196, 0, 0.18, 'sawtooth', 0.12, 92, 'stinger', false);
        this._sfxTone(146, 0.14, 0.24, 'sawtooth', 0.11, 78, 'stinger', false);
        break;
      case 'onramp':
        this._microDuck();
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
      case 'boss_round':
        this._duck(0.5);
        this._sfxTone(196, 0, 0.25, 'sawtooth', 0.14, 146, 'stinger', false);
        this._sfxTone(392, 0.14, 0.28, 'square', 0.11, 523, 'stinger', false);
        break;
      case 'boss_phase2':
        this._duck(0.85, 0.25);
        this._whoosh(0, 0.3, 240, 2800, 0.22);
        [82.41, 87.31, 123.47, 174.61].forEach((f, i) =>
          this._sfxTone(f, i * 0.08, 0.24, 'sawtooth', 0.14, null, 'stinger', false));
        break;
      case 'boss_super_ready':
        this._microDuck(0.32, 0.65);
        [659.25, 783.99, 987.77, 1318.5].forEach((f, i) =>
          this._sfxTone(f, i * 0.045, 0.14, 'triangle', 0.12, null, 'stinger', false));
        break;
      case 'boss_guard':
        this._microDuck();
        this._sfxTone(240, 0, 0.09, 'triangle', 0.14, 180);
        this._sfxTone(480, 0.03, 0.08, 'sine', 0.1, 420);
        break;
      case 'boss_hit':
        this._microDuck(0.22);
        this._whoosh(0, 0.1, 1800, 420, 0.2);
        this._sfxTone(150, 0, 0.12, 'sawtooth', 0.18, 65, 'stinger', false);
        this._sfxTone(620, 0.03, 0.09, 'square', 0.11, 880, 'stinger', false);
        break;
      case 'boss_super':
        this._duck(0.85, 0.28);
        this._whoosh(0, 0.28, 300, 3200, 0.24);
        [261.63, 392, 523.25, 783.99, 1046.5].forEach((f, i) =>
          this._sfxTone(f, i * 0.045, 0.24, 'square', 0.12, null, 'stinger', false));
        break;
      case 'boss_hurt':
        this._duck(0.45);
        this._sfxTone(170, 0, 0.18, 'sawtooth', 0.16, 72, 'stinger', false);
        this._sfxTone(125, 0.08, 0.2, 'square', 0.11, 64, 'stinger', false);
        break;
      case 'boss_ko':
        // Hard stop fighting beat immediately before KO fanfare!
        this._hardStopped = true;
        this._syncBusGains();
        this._whoosh(0, 0.35, 2200, 180, 0.26);
        [130.81, 261.63, 329.63, 392, 523.25, 659.25, 1046.5].forEach((f, i) =>
          this._sfxTone(f, 0.1 + i * 0.065, 0.32, i % 2 === 0 ? 'square' : 'triangle', 0.13, null, 'stinger', false));
        break;
      case 'twist_crown':
        this._duck(0.8);
        [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((f, i) =>
          this._sfxTone(f, i * 0.07, 0.28, 'triangle', 0.14, null, 'stinger', false));
        break;
      case 'wait':
        this._sfxTone(360, 0, 0.07, 'sine', 0.08, 320);
        break;
      case 'good':
      default:
        this._microDuck(0.16, 0.8);
        this._sfxTone(460, 0, 0.085, 'triangle', 0.115, 680);
        this._sfxTone(680, 0.055, 0.105, 'triangle', 0.095, 820);
    }
  }
}

export const soundEngine = new SoundEngine();
export function playCue(kind) {
  soundEngine.playCue(kind);
}
