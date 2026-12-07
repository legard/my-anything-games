import { soundEngine } from './sound.js';

const $ = (sel) => document.querySelector(sel);
const ui = {
  stage: $('#stage'),
  canvas: $('#world-canvas'),
  mast: $('#mast'),
  stageBadge: $('#stage-badge'),
  stats: $('#stats'),
  missionBox: $('#mission-callout'),
  missionKicker: $('#mission-kicker'),
  missionText: $('#mission-text'),
  news: $('#news'),
  objects: $('#objects'),
  hintBtn: $('#hint-btn'),
  guideBtn: $('#guide-btn'),
  guide: $('#guide'),
  guideClose: $('#guide-close'),
  tabRules: $('#tab-rules'),
  tabSkills: $('#tab-skills'),
  panelRules: $('#panel-rules'),
  panelSkills: $('#panel-skills'),
  musicBtn: $('#music'),
  soundBtn: $('#sound'),
  pauseBtn: $('#pause'),
  menu: $('#menu'),
  resumeBtn: $('#resume'),
  resetBtn: $('#reset'),
  end: $('#end'),
  endSeal: $('#end-seal'),
  endTitle: $('#end-title'),
  endCause: $('#end-cause'),
  tally: $('#tally'),
  levelsModal: $('#levels-modal'),
  levelsGrid: $('#levels-grid'),
  levelsClose: $('#levels-close'),
  menuLevelsBtn: $('#menu-levels'),
  nextLevelBtn: $('#next-level'),
  retryLevelBtn: $('#retry-level'),
  restartBtn: $('#restart'),
};

const ctx = ui.canvas.getContext('2d', { alpha: false });
const kernel = window.GAKernel(window.GAME_RULES);
const G = kernel.api;
const query = new URLSearchParams(location.search);
const initialSeed = (Number(query.get('seed')) >>> 0) || 1;
const fastMode = query.has('fast');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

window.__GA__ = G;
window.__GA_READY__ = false;

let dict = {};
let activeModal = null; // null | 'pause' | 'guide' | 'levels' (F11: strictly exclusive)
let lastFocusedEl = null;
let levelEntrySnapshot = null; // F2: preserves real campaign snapshot on each level entry
let hintActive = false;
let hintsUsed = 0;
let hintCountedThisTurn = false;
let dirty = true;
let layout = null;
let palette = null;
let cardRects = [];

const CLEARED_KEY = 'smart-zone-sprint-cleared-v1';
let clearedLevels = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]');
  if (Array.isArray(saved)) clearedLevels = new Set(saved.map(Number));
} catch (_) { /* ignore storage errors */ }

function markLevelCleared(levelNum) {
  if (!levelNum || clearedLevels.has(levelNum)) return;
  clearedLevels.add(levelNum);
  try {
    localStorage.setItem(CLEARED_KEY, JSON.stringify([...clearedLevels]));
  } catch (_) { /* ignore storage errors */ }
}

function setModal(next) {
  const prev = activeModal;
  if (prev === next) return;
  if (!prev && next && document.activeElement instanceof HTMLElement) {
    lastFocusedEl = document.activeElement;
  }
  activeModal = next;
  if (activeModal === 'guide') setGuideTab('rules');
  syncDOM();
  if (activeModal) {
    const host = activeModal === 'pause' ? ui.menu : activeModal === 'guide' ? ui.guide : ui.levelsModal;
    const target = host.querySelector('button:not([hidden]):not(:disabled)');
    if (target) target.focus();
  } else if (lastFocusedEl && lastFocusedEl.isConnected) {
    lastFocusedEl.focus();
    lastFocusedEl = null;
  }
}

function jumpToLevel(levelIndex, customSeed = null) {
  const levels = window.GAME_RULES.config.levels || [];
  const idx = Math.max(0, Math.min(levels.length - 1, levelIndex));
  const seed = ((customSeed ?? (kernel.S ? kernel.S.seed : initialSeed)) >>> 0) || 1;
  let rng = Math.imul(seed, 2654435761) >>> 0;
  const rand = () => {
    rng = (rng + 0x6d2b79f5) >>> 0;
    let x = Math.imul(rng ^ (rng >>> 15), rng | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const next = {
    _rng: rng,
    seed,
    turn: 0,
    log: [],
    ...window.GAME_RULES.makeLevelState(seed, idx, { rand }),
  };
  next._rng = rng;
  activeModal = null;
  G.restore(next);
  levelEntrySnapshot = G.snapshot();
}

// Rich animation & VFX state (strictly visual — never touches kernel RNG or rules state)
const anim = {
  t: 0,
  lastTs: 0,
  robotX: 160,
  robotY: 320,
  robotFromX: 160,
  robotFromY: 320,
  robotToX: 160,
  robotToY: 320,
  moveElapsed: 9999,
  moveDur: 360,
  landElapsed: 9999,
  happyElapsed: 9999,
  trail: [],
  stampText: '',
  stampOk: true,
  stampElapsed: 9999,
  shakeElapsed: 9999,
  cascadeElapsed: 9999,
  cascadeCount: 0,
  popNodeId: '',
  popElapsed: 9999,
  clearWaveElapsed: 9999,
  compactElapsed: 9999,
  handoffElapsed: 9999,
  retroFlyElapsed: 9999,
  glossaryBurstElapsed: 9999,
  projectile: null, // { fromX, fromY, toX, toY, elapsed, dur, color, label }
  shockwaves: [],   // { x, y, elapsed, dur, maxR, color }
  popups: [],       // { x, y, text, color, bg, elapsed, dur, rot }
  particles: [],    // { x, y, vx, vy, size, color, life, maxLife, rot, vrot, shape }
  steamTimer: 0,
  confettiTimer: 0,
};

const ROLES = ['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground'];
const BOUNDARY_IDS = new Set(['clear', 'compact', 'handoff', 'wait']);

function t(key, vars = {}) {
  const raw = dict[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
}

function readPalette() {
  const style = getComputedStyle(document.documentElement);
  const p = {};
  for (const role of ROLES) {
    p[role] = style.getPropertyValue('--ga-' + role).trim();
  }
  p.cream = p['on-accent'];
  p.creamBand = p.surface;
  return p;
}

function recommendedAction(S, legal) {
  const m = S.mission;
  const has = (id) => legal.some((a) => a.id === id);
  const cost = (id) => window.GAME_RULES.tokenCost(S, id);
  const safeOrCompact = (id) => (S.tokens + cost(id) > S.smartZoneLimit && has('compact') ? 'compact' : id);

  if (m.retroWindow) return has('retro') ? 'retro' : 'clear';
  if (!S.repo.configured) {
    if (S.tokens + cost('setup') > S.smartZoneLimit && has('clear')) return 'clear';
    return 'setup';
  }
  if (m.jargonFog && !m.jargonCleared) return 'wait-what';
  if (m.backlogChaos && !m.triaged) return safeOrCompact('triage');
  if (m.mudDebt && !m.archCleaned) return safeOrCompact('arch');
  if (m.bugActive && !m.redLoopBuilt) return safeOrCompact('diagnose');
  if (m.externalUnknown && !m.researched) return safeOrCompact('research');
  if (m.stakeholderBlocked && !m.questionnaireDone) return safeOrCompact('questionnaire');
  if (m.epicScale && !m.wayfound) return safeOrCompact('wayfinder');
  if (!m.grilled) return safeOrCompact('grill');
  if (m.uiFog && !m.prototyped) {
    if (!m.handoffReady) return 'handoff';
    return safeOrCompact('prototype');
  }
  if (m.uiFog && !m.prototypeReturned) return 'handoff';
  if (m.multiTicket && !m.specDone) return safeOrCompact('to-spec');
  if (m.multiTicket && !m.ticketsDone) return safeOrCompact('to-tickets');
  if (m.humanWall && !m.wizardDone) {
    if (S.tokens + cost('wizard') > S.smartZoneLimit && has('clear') && (m.ticketsDone || !m.multiTicket)) {
      return 'clear';
    }
    return safeOrCompact('wizard');
  }
  if (m.multiTicket) {
    if (m.planningInWindow && has('clear')) return 'clear';
    if (S.tokens + cost('implement-spec') > S.smartZoneLimit && has('clear')) return 'clear';
    return 'implement-spec';
  }
  if (S.tokens + cost('implement') > S.smartZoneLimit && has('clear')) return 'clear';
  return 'implement';
}

function getStageObstacles(S) {
  const m = S.mission;
  // F5: show symptoms (no command spoilers) on unresolved red obstacles; reveal command only once cleared or when Hint is active
  const all = [
    { id: 'obs-jargon', flag: m.jargonFog, done: m.jargonCleared, symptom: 'Жаргонный ступор', shortSymptom: 'Жаргон', doneLabel: '/wait-what', shortDone: '/wait-what' },
    { id: 'obs-triage', flag: m.backlogChaos, done: m.triaged, symptom: 'Завал входящих', shortSymptom: 'Завал', doneLabel: '/triage', shortDone: '/triage' },
    { id: 'obs-arch', flag: m.mudDebt, done: m.archCleaned, symptom: 'Ком грязи (долг)', shortSymptom: 'Грязь', doneLabel: '/improve-arch', shortDone: '/arch' },
    { id: 'obs-bug', flag: m.bugActive, done: m.redLoopBuilt, symptom: 'Плавающий баг', shortSymptom: 'Баг', doneLabel: '/diagnosing-bugs', shortDone: '/diagnose' },
    { id: 'obs-research', flag: m.externalUnknown, done: m.researched, symptom: 'Незнакомый API', shortSymptom: 'API ?', doneLabel: '/research', shortDone: '/research' },
    { id: 'obs-questionnaire', flag: m.stakeholderBlocked, done: m.questionnaireDone, symptom: 'Ждёт стейкхолдер', shortSymptom: 'Коллега', doneLabel: '/to-questionnaire', shortDone: '/quest.' },
    { id: 'obs-wayfinder', flag: m.epicScale, done: m.wayfound, symptom: 'Мега-эпик', shortSymptom: 'Эпик', doneLabel: '/wayfinder', shortDone: '/wayfinder' },
    { id: 'obs-wizard', flag: m.humanWall, done: m.wizardDone, symptom: 'Ручной шаг', shortSymptom: 'Ручн. шаг', doneLabel: '/wizard', shortDone: '/wizard' },
  ];
  const present = all.filter((o) => o.flag);
  if (present.length > 0) return present;
  return [
    { id: 'obs-triage', flag: false, done: false, symptom: 'Завал входящих', shortSymptom: 'Завал', doneLabel: 'Завал входящих', shortDone: 'Завал' },
    { id: 'obs-bug', flag: false, done: false, symptom: 'Плавающий баг', shortSymptom: 'Баг', doneLabel: 'Плавающий баг', shortDone: 'Баг' },
    { id: 'obs-arch', flag: false, done: false, symptom: 'Ком грязи (долг)', shortSymptom: 'Грязь', doneLabel: 'Ком грязи', shortDone: 'Грязь' },
  ];
}

function getObstacleSlots(S) {
  if (!layout) computeLayout();
  const list = getStageObstacles(S);
  const { stageBox, phone } = layout;
  const padX = phone ? 8 : 16;
  const gap = phone ? 6 : 10;
  const availW = stageBox.w - padX * 2;
  const count = list.length;
  const y = stageBox.y + stageBox.h * (phone ? 0.905 : 0.885);
  const h = phone ? 26 : 32;
  const maxW = phone ? Math.floor((availW - gap * (count - 1)) / count) : Math.min(220, Math.floor((availW - gap * (count - 1)) / count));
  const totalW = count * maxW + (count - 1) * gap;
  const startX = stageBox.x + (stageBox.w - totalW) / 2;
  const map = {};
  const slots = list.map((item, idx) => {
    const x = startX + idx * (maxW + gap) + maxW / 2;
    const slot = { ...item, x, y, w: maxW, h };
    map[item.id] = slot;
    return slot;
  });
  return { slots, map };
}

function resolveNode(S, nodeId) {
  if (!layout) computeLayout();
  if (layout.nodes[nodeId]) return layout.nodes[nodeId];
  const { map } = getObstacleSlots(S);
  if (map[nodeId]) return map[nodeId];
  return layout.nodes.glossary || layout.nodes.setup;
}

function currentRobotNode(S) {
  const m = S.mission;
  if (m.retroWindow) return 'build';
  if (!S.repo.configured) return 'setup';
  if (m.jargonFog && !m.jargonCleared) return 'obs-jargon';
  if (m.backlogChaos && !m.triaged) return 'obs-triage';
  if (m.mudDebt && !m.archCleaned) return 'obs-arch';
  if (m.bugActive && !m.redLoopBuilt) return 'obs-bug';
  if (m.externalUnknown && !m.researched) return 'obs-research';
  if (m.stakeholderBlocked && !m.questionnaireDone) return 'obs-questionnaire';
  if (m.epicScale && !m.wayfound) return 'obs-wayfinder';
  if (!m.grilled) return 'setup';
  if (m.uiFog && !m.prototyped) return m.handoffReady ? 'prototype' : 'glossary';
  if (m.uiFog && !m.prototypeReturned) return 'prototype';
  if (m.multiTicket && !m.specDone) return m.uiFog ? 'prototype' : 'glossary';
  if (m.multiTicket && !m.ticketsDone) return 'spec';
  if (m.humanWall && !m.wizardDone) return 'obs-wizard';
  if (m.multiTicket && m.ticketsDone) return 'tickets';
  return 'build';
}

function targetNodeForAction(actId) {
  switch (actId) {
    case 'setup': return 'setup';
    case 'grill':
    case 'grill-me': return 'glossary';
    case 'handoff':
    case 'prototype': return 'prototype';
    case 'to-spec': return 'spec';
    case 'to-tickets': return 'tickets';
    case 'implement':
    case 'implement-spec': return 'build';
    case 'retro': return 'retro';
    case 'wait-what': return 'obs-jargon';
    case 'triage': return 'obs-triage';
    case 'diagnose': return 'obs-bug';
    case 'arch': return 'obs-arch';
    case 'research': return 'obs-research';
    case 'questionnaire': return 'obs-questionnaire';
    case 'wayfinder': return 'obs-wayfinder';
    case 'wizard': return 'obs-wizard';
    default: return 'build';
  }
}

function computeLayout() {
  const w = Math.round(document.documentElement.clientWidth || window.innerWidth);
  const viewH = Math.round(
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tg-vh')) || window.innerHeight
  );
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const phone = w <= 720;
  const compactPhone = phone && viewH <= 640;
  const shortScreen = !phone && viewH <= 520;

  const pad = phone ? 6 : 12;
  const mastH = Math.max(phone ? 96 : 60, Math.ceil(ui.mast.offsetHeight || 0));
  const topBarH = (phone ? 6 : 10) + mastH;

  let stageY;
  let stageH;
  let cardsBox;
  let phaseBox;
  let totalH = viewH;

  if (phone) {
    // Stack #mission-callout and #news cleanly ABOVE the pipeline canvas box so they never cover nodes!
    let cursorY = topBarH + 6;
    if (!ui.missionBox.hidden) {
      ui.missionBox.style.top = `${cursorY}px`;
      cursorY += Math.ceil(ui.missionBox.offsetHeight || 52) + 5;
    }
    if (!ui.news.hidden) {
      ui.news.style.top = `${cursorY}px`;
      cursorY += Math.ceil(ui.news.offsetHeight || 34) + 6;
    }
    stageY = cursorY;

    const legal = G.status() === 'playing' ? G.legalActions() : [];
    const skillCount = Math.max(1, legal.filter((a) => !BOUNDARY_IDS.has(a.id)).length);
    const phaseCount = Math.max(1, legal.filter((a) => BOUNDARY_IDS.has(a.id)).length);
    const skillRows = Math.ceil(skillCount / 2);
    const phaseRows = Math.ceil(phaseCount / 2);

    const headH = 20;
    const innerPad = 6;
    const gap = 8;
    const cardH = compactPhone ? 76 : 96;
    const phaseBtnH = 46;

    const cardsH = headH + innerPad * 2 + skillRows * cardH + Math.max(0, skillRows - 1) * gap;
    const phaseH = headH + innerPad * 2 + phaseRows * phaseBtnH + Math.max(0, phaseRows - 1) * gap;
    const deckGap = 8;
    const deckH = cardsH + phaseH + deckGap;

    const minStageH = compactPhone ? 156 : 178;
    const availStageH = viewH - stageY - deckH - pad * 2;
    stageH = Math.max(minStageH, availStageH);

    const deckY = stageY + stageH + pad;
    cardsBox = { x: pad, y: deckY, w: w - pad * 2, h: cardsH };
    phaseBox = { x: pad, y: deckY + cardsH + deckGap, w: w - pad * 2, h: phaseH };
    totalH = Math.max(viewH, phaseBox.y + phaseBox.h + pad + 4);

    ui.stage.style.height = `${totalH}px`;
    ui.canvas.style.height = `${totalH}px`;
  } else {
    ui.stage.style.height = '';
    ui.canvas.style.height = '';
    const deckH = shortScreen
      ? Math.max(150, Math.round(viewH * 0.42))
      : Math.max(216, Math.min(246, Math.round(viewH * 0.30)));
    stageY = topBarH + 10;
    stageH = Math.max(170, viewH - stageY - deckH - pad * 2);
    ui.missionBox.style.top = `${stageY + 12}px`;
    ui.news.style.top = `${stageY + 12}px`;

    const deckY = stageY + stageH + pad;
    const phaseW = shortScreen
      ? Math.min(310, Math.round(w * 0.34))
      : Math.min(276, Math.max(228, Math.round(w * 0.22)));
    cardsBox = { x: pad, y: deckY, w: w - pad * 3 - phaseW, h: deckH };
    phaseBox = { x: cardsBox.x + cardsBox.w + pad, y: deckY, w: phaseW, h: deckH };
    totalH = viewH;
  }

  const h = totalH;
  if (!layout || layout.w !== w || layout.h !== h || layout.dpr !== dpr) {
    ui.canvas.width = Math.round(w * dpr);
    ui.canvas.height = Math.round(h * dpr);
    palette = readPalette();
  }

  const stageBox = { x: pad, y: stageY, w: w - pad * 2, h: stageH };
  const sx = stageBox.x;
  const sy = stageBox.y;
  const sw = stageBox.w;
  const sh = stageBox.h;
  const nodes = {};

  if (phone) {
    const row1Y = sy + Math.round(sh * 0.23);
    const row2Y = sy + Math.round(sh * 0.57);
    const nw = Math.min(116, Math.round(sw * 0.295));
    const nh = compactPhone ? 40 : 46;
    nodes.setup = { x: sx + sw * 0.18, y: row1Y, w: nw, h: nh, label: 'НАСТРОЙКА', sub: 'docs/agents' };
    nodes.glossary = { x: sx + sw * 0.50, y: row1Y, w: nw, h: nh, label: 'ГЛОССАРИЙ', sub: 'GLOSSARY' };
    nodes.prototype = { x: sx + sw * 0.82, y: row1Y, w: nw, h: nh, label: 'ПРОТОТИП', sub: 'prototype/' };
    nodes.spec = { x: sx + sw * 0.18, y: row2Y, w: nw, h: nh, label: 'СПЕКА+ШВЫ', sub: 'SPEC' };
    nodes.tickets = { x: sx + sw * 0.50, y: row2Y, w: nw, h: nh, label: 'ТИКЕТЫ', sub: 'граф срезов' };
    nodes.build = { x: sx + sw * 0.82, y: row2Y, w: nw, h: nh, label: 'СБОРКА+PR', sub: 'TDD·Ревью' };
    nodes.retro = { x: sx + sw * 0.82, y: row2Y, w: nw, h: nh, label: '/retro', sub: 'до /clear' };
  } else {
    const midY = sy + Math.round(sh * 0.58);
    const detourY = sy + Math.round(sh * 0.30);
    const nw = Math.min(132, Math.round(sw * 0.108));
    const nh = 68;
    nodes.setup = { x: sx + sw * 0.085, y: midY, w: nw * 0.92, h: nh, label: 'НАСТРОЙКА', sub: 'docs/agents' };
    nodes.glossary = { x: sx + sw * 0.27, y: midY, w: nw * 1.04, h: nh + 4, label: 'ГЛОССАРИЙ', sub: 'GLOSSARY+ADR' };
    nodes.prototype = { x: sx + sw * 0.41, y: detourY, w: nw * 1.02, h: nh, label: 'ПРОТОТИП', sub: 'prototype/' };
    nodes.spec = { x: sx + sw * 0.50, y: midY, w: nw, h: nh, label: 'СПЕКА + ШВЫ', sub: 'SPEC · seams' };
    nodes.tickets = { x: sx + sw * 0.68, y: midY, w: nw * 1.04, h: nh, label: 'ГРАФ ТИКЕТОВ', sub: 'tracer-bullet' };
    nodes.build = { x: sx + sw * 0.84, y: midY, w: nw * 0.96, h: nh + 24, label: 'СБОРКА + PR', sub: 'TDD · Ревью' };
    nodes.retro = { x: sx + sw * 0.945, y: midY, w: nw * 0.58, h: nh, label: '/retro', sub: 'до /clear' };
  }

  layout = { w, h, viewH, dpr, phone, compactPhone, shortScreen, stageBox, cardsBox, phaseBox, nodes };
  return layout;
}

function syncAudioMood() {
  const S = kernel.S;
  if (!S) return;
  const st = G.status();
  const smartTension = Math.max(0, (S.tokens - 85) / 65);
  const stabTension = Math.max(0, (45 - S.stability) / 45);
  soundEngine.setMood({
    active: S.repo.configured,
    glossary: S.repo.glossary,
    tension: Math.min(1, Math.max(smartTension, stabTension)),
    retro: Boolean(S.mission && S.mission.retroWindow),
    stage: S.stage,
    paused: activeModal !== null,
    ended: st !== 'playing',
  });
}

function spawnParticles(x, y, colors, count = 16, shape = 'square') {
  if (reducedMotion.matches || fastMode) return;
  const list = Array.isArray(colors) ? colors : [colors];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const speed = 85 + Math.random() * 145;
    anim.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 65,
      size: 5 + Math.random() * 6,
      color: list[i % list.length],
      life: 0,
      maxLife: 480 + Math.random() * 340,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 10,
      shape: i % 3 === 0 ? 'star' : shape,
    });
  }
}

function addPopup(x, y, text, bg, color = palette['on-accent']) {
  if (reducedMotion.matches || fastMode) return;
  anim.popups.push({
    x, y, text, bg, color,
    elapsed: 0, dur: 920,
    rot: (Math.random() - 0.5) * 0.22,
  });
}

function addShockwave(x, y, color, maxR = 96) {
  if (reducedMotion.matches || fastMode) return;
  anim.shockwaves.push({ x, y, elapsed: 0, dur: 420, maxR, color });
}

function comicSFXWord(actId, ok, notice) {
  if (!ok) {
    if (notice === 'smartZoneOverflow') return 'ПЕРЕГРЕВ!';
    return 'БЗЗЗ!';
  }
  switch (actId) {
    case 'setup': return 'ЩЁЛК!';
    case 'grill': return 'ЭВРИКА!';
    case 'handoff': return 'ВЖУХ!';
    case 'prototype': return 'БОИНГ!';
    case 'to-spec': return 'КЛАЦ!';
    case 'to-tickets': return 'ЧЁТКО!';
    case 'clear': return 'СВЕЖО 0k!';
    case 'compact': return 'СЖАТО!';
    case 'implement':
    case 'implement-spec': return 'БАМ! PR!';
    case 'retro': return 'АПГРЕЙД!';
    case 'triage':
    case 'diagnose':
    case 'arch': return 'ЧИСТО!';
    case 'wait-what': return 'ЯСНО −18k!';
    case 'research': return 'ФАКТЫ 8k!';
    case 'questionnaire': return 'АНКЕТА!';
    case 'wayfinder': return 'МАРШРУТ!';
    case 'wizard': return 'МАСТЕР.SH!';
    default: return '';
  }
}

function cueKindForOutcome(S, actId) {
  if (G.status() === 'won') return 'won';
  if (G.status() === 'lost') return 'lost';
  if (!S.ok) return S.lastNotice === 'smartZoneOverflow' ? 'overflow' : 'miss';
  if (actId === 'setup') return 'setup';
  if (actId === 'grill' || actId === 'wayfinder') return 'glossary';
  if (actId === 'handoff' || actId === 'research') return 'handoff';
  if (actId === 'prototype' || actId === 'wizard') return 'prototype';
  if (actId === 'to-spec' || actId === 'to-tickets' || actId === 'questionnaire') return 'tickets';
  if (actId === 'clear' || actId === 'wait-what') return 'clear';
  if (actId === 'compact') return 'compact';
  if (actId === 'triage' || actId === 'diagnose' || actId === 'arch') return 'onramp';
  if (actId === 'retro') return 'retro';
  if (actId === 'wait') return 'wait';
  if (S.lastCascade && S.lastCascade.length >= 3) return 'cascade';
  return 'good';
}

function robotAnchorForNode(node) {
  const isObstacle = node && typeof node.id === 'string' && node.id.startsWith('obs-');
  const offset = layout.phone ? 18 : 26;
  return {
    x: node.x,
    y: isObstacle ? (node.y - node.h * 0.5 - offset - 8) : (node.y + node.h * 0.5 + offset),
  };
}

function triggerMoveVisuals(S, actId, prevStab, sourceEl) {
  if (!layout) computeLayout();
  const nodeId = targetNodeForAction(actId);
  const node = resolveNode(S, nodeId);
  const anchor = robotAnchorForNode(node);

  // Launch flying card projectile from clicked button to target node!
  if (!reducedMotion.matches && !fastMode && sourceEl) {
    const r = sourceEl.getBoundingClientRect();
    anim.projectile = {
      fromX: r.left + r.width / 2,
      fromY: r.top + r.height / 2,
      toX: node.x,
      toY: node.y,
      elapsed: 0,
      dur: 210,
      color: S.ok ? palette.accent : palette.danger,
      label: t(`act_${actId}_cmd`),
    };
  }

  anim.robotFromX = anim.robotX;
  anim.robotFromY = anim.robotY;
  anim.robotToX = anchor.x;
  anim.robotToY = anchor.y;
  anim.moveElapsed = fastMode || reducedMotion.matches ? anim.moveDur : 0;
  anim.landElapsed = fastMode || reducedMotion.matches ? 999 : 0;
  anim.trail = [];
  if (fastMode || reducedMotion.matches) {
    anim.robotX = anim.robotToX;
    anim.robotY = anim.robotToY;
  }

  anim.popNodeId = nodeId;
  anim.popElapsed = 0;
  anim.stampText = S.lastStamp || '';
  anim.stampOk = Boolean(S.ok);
  anim.stampElapsed = 0;

  const sfxWord = comicSFXWord(actId, S.ok, S.lastNotice);
  const stabDelta = S.stability - prevStab;

  if (!S.ok) {
    anim.shakeElapsed = 0;
    addShockwave(node.x, node.y, palette.danger, 108);
    spawnParticles(anim.robotToX, anim.robotToY - 12, [palette.danger, palette.ink, palette.surface], 20);
    if (sfxWord) addPopup(node.x + 28, node.y - 36, sfxWord, palette.danger);
    if (stabDelta < 0) addPopup(node.x - 32, node.y - 14, `${stabDelta}% Глубина`, palette.ink, palette.surface);
  } else {
    anim.happyElapsed = 0;
    addShockwave(node.x, node.y, S.lastCascade.length ? palette.success : palette.accent, 96);
    spawnParticles(node.x, node.y, [palette.success, palette.surface, palette.accent, palette['on-accent']], 18);
    if (sfxWord) addPopup(node.x + 26, node.y - 36, sfxWord, palette.accent);
    if (stabDelta > 0) addPopup(node.x - 36, node.y - 16, `+${stabDelta}% Глубина`, palette.success);
  }

  // Dedicated signature ceremonies!
  if (S.ok && (actId === 'clear' || actId === 'wait-what')) anim.clearWaveElapsed = 0;
  if (S.ok && actId === 'compact') anim.compactElapsed = 0;
  if (S.ok && actId === 'handoff') anim.handoffElapsed = 0;
  if (S.ok && actId === 'retro') anim.retroFlyElapsed = 0;
  if (S.ok && actId === 'grill') anim.glossaryBurstElapsed = 0;
  if (S.lastCascade && S.lastCascade.length >= 3) {
    anim.cascadeElapsed = 0;
    anim.cascadeCount = actId === 'implement-spec' ? 3 : 1;
    spawnParticles(layout.nodes.build.x, layout.nodes.build.y, [palette.success, palette.surface, palette.accent, palette.ground], 28, 'star');
  }
}

function stepAction(id, sourceEl = null) {
  if (activeModal !== null || G.status() !== 'playing') return;
  const prevStab = kernel.S.stability;
  const prevStage = kernel.S.stage;
  const prevCleared = kernel.S.stagesCleared;
  const prevLevelNum = kernel.S.mission ? kernel.S.mission.num : 1;
  soundEngine.playClick();
  if (!G.step(id)) return;
  hintActive = false;
  hintCountedThisTurn = false;
  const S = kernel.S;
  const st = G.status();
  // F1: only mark level cleared when status is not lost
  if (st !== 'lost' && (S.stagesCleared > prevCleared || (S.mission && S.mission.prMerged))) {
    markLevelCleared(prevLevelNum);
  }
  // F2: capture exact campaign snapshot whenever advancing onto a new level
  if (!S.practiceMode && S.stage !== prevStage && st === 'playing') {
    levelEntrySnapshot = G.snapshot();
  }
  triggerMoveVisuals(S, id, prevStab, sourceEl);
  soundEngine.playCue(cueKindForOutcome(S, id));
  syncAudioMood();
  dirty = true;
  syncDOM();
}

function setNode(parent, tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}

function buildMeters(S) {
  ui.stats.replaceChildren();
  const overWarn = S.tokens >= 110;
  const stabWarn = S.stability <= 35;
  const turnWarn = S.turnsLeft <= 5;

  const mTok = setNode(ui.stats, 'div', 'measure');
  mTok.setAttribute('data-ga-meter', 'tokens');
  mTok.setAttribute('data-ga-min', '0');
  mTok.setAttribute('data-ga-max', String(S.smartZoneLimit));
  mTok.setAttribute('data-ga-threshold', String(S.smartZoneLimit));
  mTok.setAttribute('data-ga-fail', 'above');
  mTok.setAttribute('data-ga-meter-label', t('meterSmartZone'));
  mTok.setAttribute('data-ga-level', overWarn ? 'danger' : 'ok');
  const hTok = setNode(mTok, 'div', 'measure-head');
  setNode(hTok, 'span', '', layout.phone ? 'Зона' : 'Smart Zone');
  const vTok = setNode(hTok, 'span', 'measure-val', `${S.tokens}k/${S.smartZoneLimit}k`);
  if (overWarn) setNode(vTok, 'b', '', layout.phone ? '!' : t('warnLowStab')).setAttribute('data-ga-warning', '');
  const barTok = setNode(mTok, 'div', 'measure-bar');
  const fillTok = setNode(barTok, 'div', 'measure-fill' + (overWarn ? ' warn' : ''));
  fillTok.style.width = `${Math.min(100, Math.round((S.tokens / S.smartZoneLimit) * 100))}%`;

  const mStab = setNode(ui.stats, 'div', 'measure');
  mStab.setAttribute('data-ga-meter', 'stability');
  mStab.setAttribute('data-ga-min', '0');
  mStab.setAttribute('data-ga-max', '100');
  mStab.setAttribute('data-ga-threshold', '0');
  mStab.setAttribute('data-ga-fail', 'below');
  mStab.setAttribute('data-ga-meter-label', t('meterStability'));
  mStab.setAttribute('data-ga-level', stabWarn ? 'danger' : 'ok');
  const hStab = setNode(mStab, 'div', 'measure-head');
  setNode(hStab, 'span', '', layout.phone ? 'Глубина' : 'Глубина модулей');
  const vStab = setNode(hStab, 'span', 'measure-val', `${S.stability}%`);
  if (stabWarn) setNode(vStab, 'b', '', layout.phone ? '!' : t('warnLowStab')).setAttribute('data-ga-warning', '');
  const barStab = setNode(mStab, 'div', 'measure-bar');
  const fillStab = setNode(barStab, 'div', 'measure-fill' + (stabWarn ? ' warn' : ''));
  fillStab.style.width = `${S.stability}%`;

  const mTurn = setNode(ui.stats, 'div', 'measure measure-pill');
  mTurn.setAttribute('data-ga-meter', 'turnsLeft');
  mTurn.setAttribute('data-ga-min', '0');
  mTurn.setAttribute('data-ga-max', String(S.turnLimit));
  mTurn.setAttribute('data-ga-threshold', '0');
  mTurn.setAttribute('data-ga-fail', 'below');
  mTurn.setAttribute('data-ga-meter-label', t('meterTurns'));
  mTurn.setAttribute('data-ga-level', turnWarn ? 'danger' : 'ok');
  mTurn.textContent = `Ходы: ${S.turnsLeft}`;
  if (turnWarn) setNode(mTurn, 'b', '', layout.phone ? '!' : t('warnDeadline')).setAttribute('data-ga-warning', '');

  if (S.repo.retroChips.length > 0 && !layout.phone) {
    setNode(ui.stats, 'div', 'measure measure-retro', `/retro×${S.repo.retroChips.length}`);
  }
}

function cardFooterInfo(S, actId, recId) {
  const cost = window.GAME_RULES.tokenCost(S, actId);
  if (hintActive && actId === recId) {
    return { text: 'СОВЕТ МЭТТА!', tone: 'go' };
  }
  if (cost > 0 && S.tokens + cost > S.smartZoneLimit) {
    return { text: '⚠ >150k!', tone: 'warn' };
  }
  if (actId === 'implement' || actId === 'implement-spec') {
    return { text: '▸ /tdd·ревью·/pr', tone: 'neutral' };
  }
  if (actId === 'wait-what') {
    return { text: '−18k шума', tone: 'neutral' };
  }
  if (actId === 'research') {
    return { text: 'Субагент (8k)', tone: 'neutral' };
  }
  if (actId === 'questionnaire' || actId === 'wizard') {
    return { text: 'Человек-в-цикле', tone: 'neutral' };
  }
  if (actId === 'wayfinder') {
    return { text: 'Карта эпика', tone: 'neutral' };
  }
  if (actId === 'triage' || actId === 'diagnose' || actId === 'arch') {
    return { text: 'Онрамп', tone: 'neutral' };
  }
  if (actId === 'retro') {
    return { text: 'Среда', tone: 'neutral' };
  }
  return { text: 'Скилл', tone: 'neutral' };
}

function renderLevelsModal(S) {
  if (activeModal !== 'levels') return;
  ui.levelsGrid.replaceChildren();
  const levels = window.GAME_RULES.config.levels || [];
  levels.forEach((lvl, idx) => {
    const isCurrent = S.stage === idx;
    // F3: only mark levels genuinely cleared by the player (never fabricate clears on jump)
    const isCleared = clearedLevels.has(lvl.num);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ga-button lvl-card' + (isCurrent ? ' current' : '') + (isCleared ? ' cleared' : '');
    btn.setAttribute('data-level-index', String(idx));

    const left = setNode(btn, 'div', 'lvl-left');
    setNode(left, 'span', 'lvl-num', String(lvl.num).padStart(2, '0'));
    const info = setNode(left, 'div', 'lvl-info');
    setNode(info, 'div', 'lvl-name', t(`lvl_${lvl.id}_short`));
    setNode(info, 'div', 'lvl-tags', t(`lvl_${lvl.id}_tags`));

    const right = setNode(btn, 'div', 'lvl-right');
    setNode(right, 'span', 'lvl-stars', '★'.repeat(lvl.difficulty));
    setNode(right, 'span', 'lvl-badge', isCurrent ? 'ТЕКУЩИЙ' : isCleared ? '✓ ПРОЙДЕН' : 'ИГРАТЬ');

    btn.addEventListener('click', () => {
      soundEngine.playClick();
      jumpToLevel(idx);
    });
    ui.levelsGrid.append(btn);
  });
}

function syncDOM() {
  if (!layout) computeLayout();
  const S = kernel.S;
  const m = S.mission;
  const st = G.status();
  const legal = G.legalActions();
  const recId = st === 'playing' ? recommendedAction(S, legal) : '';

  const totalCamp = S.campaignTotal || (window.GAME_RULES.config.levels || []).length || 10;
  ui.stageBadge.textContent = `УР. ${m.num}/${totalCamp} ▾`;
  ui.hintBtn.textContent = layout.phone
    ? (hintActive ? '★' : 'Совет')
    : (hintActive ? t('hintActiveBtn') : t('hintBtn'));
  ui.hintBtn.setAttribute('aria-pressed', String(hintActive));
  ui.hintBtn.setAttribute('aria-label', t('hintBtn'));
  ui.musicBtn.textContent = layout.phone
    ? (soundEngine.musicEnabled ? '♪' : '♪×')
    : (soundEngine.musicEnabled ? t('musicOn') : t('musicOff'));
  ui.musicBtn.setAttribute('aria-pressed', String(soundEngine.musicEnabled));
  ui.musicBtn.setAttribute('aria-label', soundEngine.musicEnabled ? t('musicOn') : t('musicOff'));

  ui.soundBtn.textContent = layout.phone
    ? (soundEngine.sfxEnabled ? 'Звук' : 'Тихо')
    : (soundEngine.sfxEnabled ? t('soundOn') : t('soundOff'));
  ui.soundBtn.setAttribute('aria-pressed', String(soundEngine.sfxEnabled));
  ui.soundBtn.setAttribute('aria-label', soundEngine.sfxEnabled ? t('soundOn') : t('soundOff'));

  ui.pauseBtn.textContent = layout.phone ? 'II' : t('pause');
  ui.pauseBtn.setAttribute('aria-label', t('pause'));
  ui.guideBtn.textContent = layout.phone ? '?' : t('guideBtn');
  ui.guideBtn.setAttribute('aria-label', t('guideBtn'));

  buildMeters(S);

  ui.missionBox.hidden = st !== 'playing';
  ui.news.hidden = st !== 'playing';
  ui.missionBox.classList.toggle('retro-mode', Boolean(m.retroWindow));
  if (m.retroWindow) {
    ui.missionKicker.textContent = t('mission_retro_title');
    ui.missionText.textContent = t('mission_retro_hint');
  } else {
    ui.missionKicker.textContent = t(`mission_${m.kind}_title`, { n: m.num });
    ui.missionText.textContent = t(`mission_${m.kind}_hint`);
  }

  const hintKey = recId === 'handoff' && m.prototyped && !m.prototypeReturned ? 'hint_handoffBack' : `hint_${recId}`;
  if (hintActive && recId && dict[hintKey]) {
    ui.news.textContent = t(hintKey);
    ui.news.setAttribute('data-tone', 'success');
  } else {
    ui.news.textContent = t(`news_${S.lastNotice}`, { n: m.num });
    ui.news.setAttribute('data-tone', S.ok ? 'success' : 'danger');
  }
  if (S.lastAction) ui.news.setAttribute('data-ga-confirmed', S.lastAction);
  else ui.news.removeAttribute('data-ga-confirmed');

  // F5: on phone/Telegram narrow screens, recompute layout AFTER #mission-callout and #news text is populated
  if (layout.phone) {
    computeLayout();
  }

  ui.objects.replaceChildren();
  cardRects = [];
  if (st === 'playing') {
    const skillActs = legal.filter((a) => !BOUNDARY_IDS.has(a.id));
    const phaseActs = legal.filter((a) => BOUNDARY_IDS.has(a.id));
    const phaseOrder = ['handoff', 'compact', 'clear', 'wait'];
    phaseActs.sort((a, b) => phaseOrder.indexOf(a.id) - phaseOrder.indexOf(b.id));

    const cb = layout.cardsBox;
    const pb = layout.phaseBox;
    const headH = layout.phone ? 20 : 28;
    const innerPad = layout.phone ? 6 : 10;

    const cols = layout.phone ? Math.min(2, Math.max(1, skillActs.length)) : Math.max(1, skillActs.length);
    const rows = layout.phone ? Math.ceil(skillActs.length / cols) : 1;
    const gap = layout.phone ? 8 : 9;
    const rawCardW = (cb.w - innerPad * 2 - gap * (cols - 1)) / cols;
    const cardW = !layout.phone && skillActs.length === 1 ? Math.min(340, rawCardW) : rawCardW;
    const cardH = (cb.h - headH - innerPad * 2 - gap * (rows - 1)) / rows;

    skillActs.forEach((act, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = Math.round(cb.x + innerPad + col * (cardW + gap));
      const y = Math.round(cb.y + headH + innerPad + row * (cardH + gap));
      const hint = cardFooterInfo(S, act.id, recId);
      const isRec = hintActive && act.id === recId;
      const baseCost = window.GAME_RULES.config.baseCosts[act.id] ?? 0;
      const discounted = act.cost > 0 && act.cost < baseCost;
      const hot = act.cost > 0 && S.tokens + act.cost > S.smartZoneLimit;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ga-button card-btn' + (hot ? ' risk' : '');
      btn.setAttribute('data-ga-action', act.id);
      btn.setAttribute('data-ga-world-object', act.id);
      if (isRec) btn.setAttribute('data-primary', '');
      btn.style.left = `${x}px`;
      btn.style.top = `${y}px`;
      btn.style.width = `${Math.round(cardW)}px`;
      btn.style.height = `${Math.round(cardH)}px`;

      const top = setNode(btn, 'div', 'c-top');
      const names = setNode(top, 'div');
      setNode(names, 'div', 'c-cmd', t(`act_${act.id}_cmd`));
      setNode(names, 'div', 'c-ru', t(`act_${act.id}_ru`));
      if (act.cost > 0) {
        const pill = setNode(top, 'span', 'c-cost' + (hot ? ' hot' : discounted ? ' disc' : ''), `${act.cost}k`);
        pill.title = discounted ? `Скидка с ${baseCost}k` : `Расход Smart Zone: ${act.cost}k`;
      }

      const io = setNode(btn, 'div', 'c-io');
      const inRow = setNode(io, 'div', 'io-line');
      setNode(inRow, 'span', 'io-badge', 'ВХ');
      setNode(inRow, 'span', '', t(`act_${act.id}_in`));
      const outRow = setNode(io, 'div', 'io-line');
      setNode(outRow, 'span', 'io-badge out', 'ВЫХ');
      setNode(outRow, 'span', '', t(`act_${act.id}_out`));

      const foot = setNode(btn, 'div', 'c-foot');
      const statusCls = hint.tone === 'go' ? 'foot-go' : hint.tone === 'warn' ? 'foot-warn' : 'foot-neutral';
      const footEl = setNode(foot, 'span', statusCls, hint.text);
      if (isRec) footEl.setAttribute('data-ga-prompt', act.id);
      if (!layout.phone) setNode(foot, 'span', 'hk-pill', String(idx + 1));

      btn.addEventListener('click', () => stepAction(act.id, btn));
      ui.objects.append(btn);
      cardRects.push({
        x, y, w: Math.round(cardW), h: Math.round(cardH),
        primary: isRec, risk: hot, phase: false,
      });
    });

    const twoByTwo = layout.phone || layout.shortScreen;
    const pCols = twoByTwo ? 2 : 1;
    const pRows = twoByTwo ? Math.ceil(phaseActs.length / 2) : Math.max(1, phaseActs.length);
    const pGap = 8;
    const pW = (pb.w - innerPad * 2 - pGap * (pCols - 1)) / pCols;
    const pH = Math.max(44, (pb.h - headH - innerPad * 2 - pGap * (pRows - 1)) / pRows);
    const hotkeys = { handoff: 'H', compact: 'K', clear: 'C', wait: '.' };

    phaseActs.forEach((act, idx) => {
      const col = idx % pCols;
      const row = Math.floor(idx / pCols);
      const x = Math.round(pb.x + innerPad + col * (pW + pGap));
      const y = Math.round(pb.y + headH + innerPad + row * (pH + pGap));
      const isRec = hintActive && act.id === recId;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ga-button card-btn phase-btn';
      btn.setAttribute('data-ga-action', act.id);
      btn.setAttribute('data-ga-world-object', act.id);
      if (isRec) btn.setAttribute('data-primary', '');
      btn.style.left = `${x}px`;
      btn.style.top = `${y}px`;
      btn.style.width = `${Math.round(pW)}px`;
      btn.style.height = `${Math.max(44, Math.round(pH))}px`;

      const left = setNode(btn, 'div');
      setNode(left, 'div', 'c-cmd', t(`act_${act.id}_cmd`));
      setNode(left, 'div', 'c-ru', t(`act_${act.id}_ru`));
      const tagEl = setNode(btn, 'span', 'hk-pill', isRec ? `${hotkeys[act.id]} · СОВЕТ` : hotkeys[act.id]);
      if (isRec) tagEl.setAttribute('data-ga-prompt', act.id);

      btn.addEventListener('click', () => stepAction(act.id, btn));
      ui.objects.append(btn);
      cardRects.push({
        x, y, w: Math.round(pW), h: Math.max(44, Math.round(pH)),
        primary: isRec, risk: false, phase: true,
      });
    });
  }

  if (st !== 'playing') {
    ui.end.hidden = false;
    ui.end.classList.toggle('lost', st === 'lost');
    const isPracticeWin = st === 'won' && Boolean(S.practiceMode);
    ui.endSeal.textContent = isPracticeWin
      ? `УРОВЕНЬ ${m.num} ГОТОВ!`
      : st === 'won'
        ? `${S.totalStages}/${S.totalStages} PR ГОТОВЫ!`
        : `СБОЙ НА УР. ${m.num}`;
    ui.endTitle.textContent = isPracticeWin
      ? t('practiceWonTitle', { n: m.num })
      : st === 'won'
        ? t('wonTitle')
        : t('lostTitle');
    const causeKey = isPracticeWin
      ? 'practiceCauseWin'
      : st === 'won'
        ? 'causeWin'
        : S.lastCause === 'overflow' ? 'causeOverflow'
        : S.lastCause === 'misalignment' ? 'causeMisalignment'
        : S.lastCause === 'mud' ? 'causeMud'
        : S.lastCause === 'deadline' ? 'causeDeadline'
        : 'causeStability';
    ui.endCause.textContent = t(causeKey, { n: m.num });

    const showNext = isPracticeWin && m.num < totalCamp;
    const showRetry = st === 'lost' && (S.stage > 0 || S.practiceMode);
    ui.nextLevelBtn.hidden = !showNext;
    ui.retryLevelBtn.hidden = !showRetry;
    ui.nextLevelBtn.removeAttribute('data-primary');
    ui.retryLevelBtn.removeAttribute('data-primary');
    ui.restartBtn.removeAttribute('data-primary');

    if (showNext) {
      ui.nextLevelBtn.textContent = t('nextLevelBtn', { n: m.num + 1 });
      ui.nextLevelBtn.setAttribute('data-primary', '');
    } else if (showRetry) {
      ui.retryLevelBtn.textContent = t('retryLevel', { n: m.num });
      ui.retryLevelBtn.setAttribute('data-primary', '');
    } else {
      ui.restartBtn.setAttribute('data-primary', '');
    }

    ui.tally.replaceChildren();
    const maxChips = (window.GAME_RULES.config.retroUpgrades || []).length || 5;
    const stats = [
      [S.practiceMode ? 'Уровень' : 'Уровни', S.practiceMode ? `${m.num}/${totalCamp}` : `${S.stagesCleared}/${S.totalStages}`],
      ['Очки', String(S.score)],
      ['Чипы /retro', `${S.repo.retroChips.length}/${maxChips}`],
      ['Подсказки', String(hintsUsed)],
    ];
    for (const [k, v] of stats) {
      const box = setNode(ui.tally, 'div', 'tally-item');
      setNode(box, 'strong', '', v);
      box.append(k);
    }
  } else {
    ui.end.hidden = true;
  }

  ui.menu.hidden = activeModal !== 'pause';
  ui.guide.hidden = activeModal !== 'guide';
  ui.levelsModal.hidden = activeModal !== 'levels';
  if (activeModal === 'levels') renderLevelsModal(S);

  // F11: make background interactive controls inert while a modal dialog is open (keep #mast hit-testable for HUD meters)
  const modalOpen = activeModal !== null;
  ui.objects.inert = modalOpen;
  ui.mast.querySelector('#settings').inert = modalOpen;
  ui.stageBadge.inert = modalOpen;
  syncAudioMood();
}

// Drawing helpers (strictly derived from Bold Comic pack tokens!)
function drawComicBox(x, y, w, h, fill, stroke, shadow = 5, lineW = 3) {
  ctx.fillStyle = palette.ink;
  ctx.fillRect(x + shadow, y + shadow, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = lineW;
  ctx.strokeStyle = stroke || palette.ink;
  ctx.strokeRect(x, y, w, h);
}

function drawStarburst(cx, cy, outerR, innerR, points, rot, fill, stroke) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI * i) / points;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function drawStarShape(x, y, r, rot, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI * i) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.ink;
  ctx.stroke();
  ctx.restore();
}

function drawRobot(x, y, mood, scaleX = 1, scaleY = 1, label = '', alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(scaleX, scaleY);

  // Antenna with pulsing tip
  const antSway = reducedMotion.matches ? 0 : Math.sin(anim.t * 0.008) * 2.5;
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(antSway, -25);
  ctx.stroke();
  ctx.fillStyle = mood === 'hot' || mood === 'sweat' ? palette.danger : mood === 'happy' ? palette.success : palette.accent;
  ctx.beginPath();
  ctx.arc(antSway, -28, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Overheat lightning sparks around antenna
  if (!reducedMotion.matches && mood === 'hot') {
    ctx.strokeStyle = palette.danger;
    ctx.lineWidth = 2.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 12, -28);
      ctx.lineTo(side * 20, -21);
      ctx.lineTo(side * 15, -18);
      ctx.lineTo(side * 24, -10);
      ctx.stroke();
    }
  }

  // Head body
  ctx.fillStyle = palette.ink;
  ctx.fillRect(-20, -11, 44, 28);
  ctx.fillStyle = mood === 'hot' ? palette.danger : mood === 'happy' ? palette.success : palette.accent;
  ctx.fillRect(-23, -14, 44, 28);
  ctx.lineWidth = 3;
  ctx.strokeStyle = palette.ink;
  ctx.strokeRect(-23, -14, 44, 28);

  // Visor screen
  ctx.fillStyle = palette.surface;
  ctx.fillRect(-16, -8, 30, 14);
  ctx.lineWidth = 2;
  ctx.strokeRect(-16, -8, 30, 14);

  // Expressive eyes
  const blink = !reducedMotion.matches && Math.sin(anim.t * 0.0022) > 0.96;
  ctx.fillStyle = palette.ink;
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 2.3;
  if (mood === 'hot') {
    for (const ex of [-7, 5]) {
      ctx.beginPath();
      ctx.moveTo(ex - 3, -4); ctx.lineTo(ex + 3, 2);
      ctx.moveTo(ex + 3, -4); ctx.lineTo(ex - 3, 2);
      ctx.stroke();
    }
  } else if (mood === 'happy') {
    // Joyful ^ ^ curved comic eyes!
    for (const ex of [-7, 5]) {
      ctx.beginPath();
      ctx.arc(ex, 1, 3.6, Math.PI, 0);
      ctx.stroke();
    }
  } else if (mood === 'sweat') {
    // Worried wide eyes + animated sweat drop on temple
    ctx.beginPath();
    ctx.arc(-7, -1, 3.5, 0, Math.PI * 2);
    ctx.arc(5, -1, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (!reducedMotion.matches) {
      const dropY = -12 + ((anim.t * 0.025) % 14);
      ctx.fillStyle = palette['on-accent'];
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(26, dropY - 5);
      ctx.quadraticCurveTo(30, dropY + 2, 26, dropY + 5);
      ctx.quadraticCurveTo(22, dropY + 2, 26, dropY - 5);
      ctx.fill();
      ctx.stroke();
    }
  } else if (blink) {
    ctx.fillRect(-10, -1, 6, 2);
    ctx.fillRect(2, -1, 6, 2);
  } else {
    ctx.beginPath();
    ctx.arc(-7, -1, 3.2, 0, Math.PI * 2);
    ctx.arc(5, -1, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (label) {
    ctx.font = '900 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = palette.ink;
    ctx.fillText(label, -1, 29);
  }
  ctx.restore();
}

function drawConnector(x1, y1, x2, y2, active, done, dashed = false) {
  ctx.save();
  if (dashed) ctx.setLineDash([8, 6]);
  if (active) {
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    if (!reducedMotion.matches) {
      for (const offset of [0, 0.5]) {
        const p = ((anim.t * 0.00065) + offset) % 1;
        const px = x1 + (x2 - x1) * p;
        const py = y1 + (y2 - y1) * p;
        ctx.setLineDash([]);
        ctx.fillStyle = palette.surface;
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (done) {
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = palette.success;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    // Subtle humming data packet along completed green pipes
    if (!reducedMotion.matches) {
      const p = (anim.t * 0.00038) % 1;
      const px = x1 + (x2 - x1) * p;
      const py = y1 + (y2 - y1) * p;
      ctx.setLineDash([]);
      ctx.fillStyle = palette.surface;
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }
  } else {
    ctx.strokeStyle = palette.ink;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function renderCanvas(now) {
  if (!layout) computeLayout();
  const dt = anim.lastTs ? Math.min(64, now - anim.lastTs) : 16;
  anim.lastTs = now;
  anim.t += dt;

  const S = kernel.S;
  const m = S.mission;
  const st = G.status();
  const legal = G.legalActions();
  const recId = st === 'playing' ? recommendedAction(S, legal) : '';
  const targetId = hintActive ? targetNodeForAction(recId) : '';
  const burstNodeId = hintActive ? targetId : currentRobotNode(S);

  // Advance tweens (frozen in prefers-reduced-motion)
  let robotScaleX = 1;
  let robotScaleY = 1;
  if (reducedMotion.matches) {
    anim.moveElapsed = anim.moveDur;
    anim.landElapsed = 9999;
    anim.shakeElapsed = 9999;
    anim.cascadeElapsed = 9999;
    anim.popElapsed = 9999;
    anim.clearWaveElapsed = 9999;
    anim.compactElapsed = 9999;
    anim.handoffElapsed = 9999;
    anim.retroFlyElapsed = 9999;
    anim.glossaryBurstElapsed = 9999;
    anim.projectile = null;
    anim.particles = [];
    anim.shockwaves = [];
    anim.popups = [];
    anim.trail = [];
    const cur = resolveNode(S, currentRobotNode(S));
    const anchor = robotAnchorForNode(cur);
    anim.robotX = anchor.x;
    anim.robotY = anchor.y;
  } else {
    if (anim.moveElapsed < anim.moveDur) {
      anim.moveElapsed = Math.min(anim.moveDur, anim.moveElapsed + dt);
      const u = 1 - Math.pow(1 - anim.moveElapsed / anim.moveDur, 3);
      anim.robotX = anim.robotFromX + (anim.robotToX - anim.robotFromX) * u;
      anim.robotY = anim.robotFromY + (anim.robotToY - anim.robotFromY) * u - Math.sin(u * Math.PI) * 34;
      // Record afterimages while flying
      if (anim.trail.length === 0 || Math.hypot(anim.robotX - anim.trail[anim.trail.length - 1].x, anim.robotY - anim.trail[anim.trail.length - 1].y) > 16) {
        anim.trail.push({ x: anim.robotX, y: anim.robotY, age: 0 });
        if (anim.trail.length > 4) anim.trail.shift();
      }
      // Stretch slightly mid-flight
      robotScaleX = 0.9;
      robotScaleY = 1.14;
      if (anim.moveElapsed >= anim.moveDur) anim.landElapsed = 0;
    } else {
      const cur = resolveNode(S, currentRobotNode(S));
      const anchor = robotAnchorForNode(cur);
      anim.robotX = anchor.x;
      anim.robotY = anchor.y;
      if (anim.landElapsed < 240) {
        anim.landElapsed += dt;
        const p = anim.landElapsed / 240;
        const wave = Math.sin(p * Math.PI * 2) * (1 - p);
        robotScaleX = 1 + 0.28 * wave;
        robotScaleY = 1 - 0.24 * wave;
      }
    }

    for (let i = anim.trail.length - 1; i >= 0; i--) {
      anim.trail[i].age += dt;
      if (anim.trail[i].age > 240) anim.trail.splice(i, 1);
    }

    if (anim.stampElapsed < 1400) anim.stampElapsed += dt;
    if (anim.shakeElapsed < 260) anim.shakeElapsed += dt;
    if (anim.cascadeElapsed < 1650) anim.cascadeElapsed += dt;
    if (anim.popElapsed < 360) anim.popElapsed += dt;
    if (anim.happyElapsed < 1000) anim.happyElapsed += dt;
    if (anim.clearWaveElapsed < 540) anim.clearWaveElapsed += dt;
    if (anim.compactElapsed < 480) anim.compactElapsed += dt;
    if (anim.handoffElapsed < 520) anim.handoffElapsed += dt;
    if (anim.retroFlyElapsed < 650) anim.retroFlyElapsed += dt;
    if (anim.glossaryBurstElapsed < 720) anim.glossaryBurstElapsed += dt;

    if (anim.projectile) {
      anim.projectile.elapsed += dt;
      if (anim.projectile.elapsed >= anim.projectile.dur) anim.projectile = null;
    }

    // Overheat steam puffs from robot when Smart Zone >= 105k
    if (S.tokens >= 105 && st === 'playing') {
      anim.steamTimer += dt;
      if (anim.steamTimer > 260) {
        anim.steamTimer = 0;
        anim.particles.push({
          x: anim.robotX + (Math.random() - 0.5) * 18,
          y: anim.robotY - 26,
          vx: (Math.random() - 0.5) * 26,
          vy: -42 - Math.random() * 25,
          size: 7 + Math.random() * 4,
          color: palette['on-accent'],
          life: 0, maxLife: 560,
          rot: 0, vrot: 1, shape: 'circle',
        });
      }
    }

    // Celebratory comic confetti fountain on victory!
    if (st === 'won') {
      anim.confettiTimer += dt;
      if (anim.confettiTimer > 80) {
        anim.confettiTimer = 0;
        const colors = [palette.surface, palette.accent, palette.success, palette.ground, palette['on-accent']];
        for (let ci = 0; ci < 3; ci++) {
          anim.particles.push({
            x: Math.random() * layout.w,
            y: layout.stageBox.y - 8,
            vx: (Math.random() - 0.5) * 90,
            vy: 90 + Math.random() * 110,
            size: 7 + Math.random() * 6,
            color: colors[Math.floor(Math.random() * colors.length)],
            life: 0, maxLife: 2400,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 8,
            shape: ci === 0 ? 'star' : 'square',
          });
        }
      }
    }

    for (let i = anim.shockwaves.length - 1; i >= 0; i--) {
      anim.shockwaves[i].elapsed += dt;
      if (anim.shockwaves[i].elapsed >= anim.shockwaves[i].dur) anim.shockwaves.splice(i, 1);
    }
    for (let i = anim.popups.length - 1; i >= 0; i--) {
      anim.popups[i].elapsed += dt;
      if (anim.popups[i].elapsed >= anim.popups[i].dur) anim.popups.splice(i, 1);
    }
    for (let i = anim.particles.length - 1; i >= 0; i--) {
      const p = anim.particles[i];
      p.life += dt;
      p.x += (p.vx * dt) / 1000;
      p.y += (p.vy * dt) / 1000;
      if (p.shape !== 'circle') p.vy += (260 * dt) / 1000;
      p.rot += (p.vrot * dt) / 1000;
      if (p.life >= p.maxLife) anim.particles.splice(i, 1);
    }
  }

  const { w, h, dpr, phone, stageBox, cardsBox, phaseBox, nodes } = layout;
  ctx.save();
  ctx.scale(dpr, dpr);

  if (!reducedMotion.matches && anim.shakeElapsed < 250) {
    const mag = (1 - anim.shakeElapsed / 250) * 7;
    ctx.translate(Math.sin(anim.shakeElapsed * 0.12) * mag, Math.cos(anim.shakeElapsed * 0.14) * mag * 0.65);
  }

  // 1. Ochre comic background + halftone dots
  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.fillStyle = palette.ink;
  ctx.globalAlpha = 0.13;
  const step = phone ? 12 : 14;
  for (let gx = 6; gx < w; gx += step) {
    for (let gy = 6; gy < h; gy += step) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }
  ctx.restore();

  // 2. Main comic stage panel
  drawComicBox(stageBox.x, stageBox.y, stageBox.w, stageBox.h, palette.cream, palette.ink, 6, 3.5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(stageBox.x + 2, stageBox.y + 2, stageBox.w - 4, stageBox.h - 4);
  ctx.clip();

  // Warm tinted surface wash + diagonal ground band
  ctx.save();
  ctx.fillStyle = palette.surface;
  ctx.globalAlpha = 0.28;
  ctx.fillRect(stageBox.x, stageBox.y, stageBox.w, stageBox.h);
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  ctx.moveTo(stageBox.x, stageBox.y + stageBox.h * 0.72);
  ctx.lineTo(stageBox.x + stageBox.w, stageBox.y + stageBox.h * 0.54);
  ctx.lineTo(stageBox.x + stageBox.w, stageBox.y + stageBox.h);
  ctx.lineTo(stageBox.x, stageBox.y + stageBox.h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle animated overheat pulse vignette on stage when Smart Zone >= 120k
  if (S.tokens >= 120 && st === 'playing') {
    ctx.save();
    const heatAlpha = reducedMotion.matches ? 0.12 : 0.08 + Math.sin(anim.t * 0.008) * 0.05;
    ctx.strokeStyle = palette.danger;
    ctx.globalAlpha = heatAlpha + 0.18;
    ctx.lineWidth = 10;
    ctx.strokeRect(stageBox.x + 5, stageBox.y + 5, stageBox.w - 10, stageBox.h - 10);
    ctx.restore();
  }

  // Stage halftone dots
  ctx.save();
  ctx.fillStyle = palette.ground;
  ctx.globalAlpha = 0.18;
  for (let gx = stageBox.x + 10; gx < stageBox.x + stageBox.w; gx += 18) {
    for (let gy = stageBox.y + 10; gy < stageBox.y + stageBox.h; gy += 18) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 3. Rotating comic starburst behind current robot node (or recommended target when Hint is ON!)
  const targetNode = resolveNode(S, burstNodeId);
  const burstRot = reducedMotion.matches ? 0 : anim.t * 0.00045;
  const burstPulse = reducedMotion.matches ? 1 : 1 + Math.sin(anim.t * 0.0045) * 0.05;
  drawStarburst(
    targetNode.x,
    targetNode.y,
    (phone ? 64 : 92) * burstPulse,
    (phone ? 44 : 64) * burstPulse,
    10,
    burstRot,
    palette.surface,
    palette.ink
  );

  // 4. Connectors between pipeline nodes
  if (!phone) {
    drawConnector(nodes.setup.x + nodes.setup.w / 2, nodes.setup.y, nodes.glossary.x - nodes.glossary.w / 2, nodes.glossary.y, targetId === 'glossary', S.repo.configured);
    if (m.uiFog) {
      drawConnector(nodes.glossary.x, nodes.glossary.y - nodes.glossary.h / 2, nodes.glossary.x, nodes.prototype.y, targetId === 'prototype', m.prototyped);
      drawConnector(nodes.glossary.x, nodes.prototype.y, nodes.prototype.x - nodes.prototype.w / 2, nodes.prototype.y, targetId === 'prototype', m.prototyped);
      drawConnector(nodes.prototype.x + nodes.prototype.w / 2, nodes.prototype.y, nodes.spec.x, nodes.prototype.y, targetId === 'prototype' && m.prototyped && !m.prototypeReturned, m.prototypeReturned, !m.prototypeReturned);
      drawConnector(nodes.spec.x, nodes.prototype.y, nodes.spec.x, nodes.spec.y - nodes.spec.h / 2, targetId === 'prototype' && m.prototyped && !m.prototypeReturned, m.prototypeReturned, !m.prototypeReturned);
    }
    drawConnector(nodes.glossary.x + nodes.glossary.w / 2, nodes.glossary.y, nodes.spec.x - nodes.spec.w / 2, nodes.spec.y, targetId === 'spec', m.grilled && (!m.uiFog || m.prototypeReturned), m.uiFog && !m.prototypeReturned);
    drawConnector(nodes.spec.x + nodes.spec.w / 2, nodes.spec.y, nodes.tickets.x - nodes.tickets.w / 2, nodes.tickets.y, targetId === 'tickets', m.specDone);
    drawConnector(nodes.tickets.x + nodes.tickets.w / 2, nodes.tickets.y, nodes.build.x - nodes.build.w / 2, nodes.build.y, targetId === 'build', m.ticketsDone);
    drawConnector(nodes.build.x + nodes.build.w / 2, nodes.build.y, nodes.retro.x - nodes.retro.w / 2, nodes.retro.y, targetId === 'retro', m.prMerged);
  } else {
    drawConnector(nodes.setup.x + nodes.setup.w / 2, nodes.setup.y, nodes.glossary.x - nodes.glossary.w / 2, nodes.glossary.y, targetId === 'glossary', S.repo.configured);
    drawConnector(nodes.glossary.x + nodes.glossary.w / 2, nodes.glossary.y, nodes.prototype.x - nodes.prototype.w / 2, nodes.prototype.y, targetId === 'prototype', m.prototyped, !m.uiFog);
    drawConnector(nodes.spec.x + nodes.spec.w / 2, nodes.spec.y, nodes.tickets.x - nodes.tickets.w / 2, nodes.tickets.y, targetId === 'tickets', m.specDone);
    drawConnector(nodes.tickets.x + nodes.tickets.w / 2, nodes.tickets.y, nodes.build.x - nodes.build.w / 2, nodes.build.y, targetId === 'build', m.ticketsDone);
  }

  // 5. Shockwave rings under nodes
  for (const sw of anim.shockwaves) {
    const u = sw.elapsed / sw.dur;
    const r = 24 + u * sw.maxR;
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - u) * 0.85);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = Math.max(1.5, 6 * (1 - u));
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Artifact nodes (with spring pop scale when newly activated!)
  const nodeDone = {
    setup: S.repo.configured,
    glossary: m.grilled && S.repo.glossary,
    prototype: m.uiFog ? (m.prototyped && m.prototypeReturned) : false,
    spec: m.multiTicket ? m.specDone : m.grilled,
    tickets: m.multiTicket ? m.ticketsDone : (m.triaged && m.redLoopBuilt),
    build: m.prMerged,
    retro: S.repo.retroChips.length > 0 && !m.retroWindow,
  };

  const mainOrder = phone
    ? ['setup', 'glossary', 'prototype', 'spec', 'tickets', 'build']
    : ['setup', 'glossary', 'prototype', 'spec', 'tickets', 'build', 'retro'];

  for (const id of mainOrder) {
    const n = nodes[id];
    const done = Boolean(nodeDone[id]);
    const isTarget = id === targetId;
    const fill = done
      ? (id === 'glossary' ? palette.surface : palette.success)
      : palette['on-accent'];

    let nodeScale = 1;
    if (!reducedMotion.matches && anim.popNodeId === id && anim.popElapsed < 340) {
      const p = anim.popElapsed / 340;
      nodeScale = 1 + Math.sin(p * Math.PI) * 0.16 * (1 - p * 0.4);
    }

    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.scale(nodeScale, nodeScale);
    drawComicBox(-n.w / 2, -n.h / 2, n.w, n.h, fill, palette.ink, isTarget ? 5 : 4, isTarget ? 3.5 : 2.8);

    if (isTarget) {
      const rw = phone ? 84 : 102;
      const bounceY = reducedMotion.matches ? 0 : Math.sin(anim.t * 0.007) * 2.5;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(-rw / 2, -n.h / 2 - 15 + bounceY, rw, 17);
      ctx.lineWidth = 2;
      ctx.strokeStyle = palette.ink;
      ctx.strokeRect(-rw / 2, -n.h / 2 - 15 + bounceY, rw, 17);
      ctx.font = '900 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = palette['on-accent'];
      ctx.fillText('СОВЕТ МЭТТА!', 0, -n.h / 2 - 3 + bounceY);
    }

    const inkOnFill = done && id !== 'glossary' ? palette['on-accent'] : palette.ink;
    ctx.textAlign = 'center';
    ctx.font = `900 ${phone ? 10 : 12}px system-ui, sans-serif`;
    ctx.fillStyle = done && id !== 'glossary' ? palette.surface : (done ? palette.success : palette.ink);
    ctx.fillText((done ? '✓ ' : '') + n.label, 0, -(id === 'build' && !phone ? 26 : 8));

    if (id === 'tickets' && !phone) {
      const gy = 10;
      const pts = [[-32, 0], [0, -9], [0, 9], [32, 0]];
      ctx.strokeStyle = inkOnFill;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-32, gy); ctx.lineTo(0, gy - 9); ctx.lineTo(32, gy);
      ctx.moveTo(-32, gy); ctx.lineTo(0, gy + 9); ctx.lineTo(32, gy);
      ctx.stroke();
      for (const [dx, dy] of pts) {
        ctx.fillStyle = done ? palette.surface : palette['on-accent'];
        ctx.beginPath();
        ctx.arc(dx, gy + dy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (id === 'build' && !phone) {
      const chips = ['▸ /tdd (срез)', '▸ /code-review', '▸ /pr (слияние)'];
      chips.forEach((lbl, ci) => {
        const lit = m.prMerged || (anim.cascadeElapsed < 1600 && anim.cascadeElapsed > ci * 200);
        const cy = -16 + ci * 20;
        ctx.fillStyle = lit ? palette.success : palette.surface;
        ctx.fillRect(-n.w / 2 + 8, cy, n.w - 16, 16);
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = palette.ink;
        ctx.strokeRect(-n.w / 2 + 8, cy, n.w - 16, 16);
        ctx.font = '800 9.5px "IBM Plex Mono", monospace';
        ctx.fillStyle = lit ? palette['on-accent'] : palette.ink;
        ctx.fillText(lbl, 0, cy + 11.5);
      });
    } else {
      ctx.font = `700 ${phone ? 9 : 10.5}px "IBM Plex Mono", monospace`;
      ctx.fillStyle = inkOnFill;
      ctx.fillText(n.sub, 0, 10);
      if (id === 'glossary' && S.repo.glossary && !phone) {
        ctx.font = '900 10px system-ui, sans-serif';
        ctx.fillStyle = palette.accent;
        ctx.fillText('−25% ТОКЕНОВ!', 0, 26);
      }
    }
    ctx.restore();
  }

  // 7. Dynamic stage obstacle / on-ramp status pills (F5: show symptom until cleared or hinted!)
  const { slots: obsSlots } = getObstacleSlots(S);
  for (const o of obsSlots) {
    const active = o.flag && !o.done;
    const done = o.flag && o.done;
    const fill = active ? palette.danger : done ? palette.success : palette.surface;
    const pulseW = active && !reducedMotion.matches ? Math.sin(anim.t * 0.008) * 2 : 0;
    drawComicBox(o.x - o.w / 2 - pulseW, o.y - o.h / 2, o.w + pulseW * 2, o.h, fill, palette.ink, 3, 2.2);
    const useShort = phone || obsSlots.length >= 4;
    const revealCmd = done || (hintActive && targetId === o.id);
    const labelText = revealCmd
      ? (useShort ? o.shortDone : o.doneLabel)
      : (useShort ? o.shortSymptom : o.symptom);
    ctx.font = `800 ${phone ? 9 : (obsSlots.length >= 5 ? 10 : 11)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = active || done ? palette['on-accent'] : palette.ink;
    ctx.fillText((done ? '✓ ' : active ? '⚠ ' : '') + labelText, o.x, o.y + 4);
  }

  // 8. Signature ceremony overlays!
  if (!reducedMotion.matches) {
    // /clear cold sweep wave
    if (anim.clearWaveElapsed < 520) {
      const u = anim.clearWaveElapsed / 520;
      const wx = stageBox.x + u * (stageBox.w + 90) - 45;
      ctx.save();
      ctx.fillStyle = palette.success;
      ctx.globalAlpha = (1 - u) * 0.34;
      ctx.fillRect(wx - 36, stageBox.y, 72, stageBox.h);
      ctx.globalAlpha = (1 - u) * 0.85;
      ctx.fillRect(wx - 3, stageBox.y, 6, stageBox.h);
      ctx.restore();
    }

    // /compact twin inward arrows
    if (anim.compactElapsed < 460) {
      const u = anim.compactElapsed / 460;
      const squeeze = Math.sin(u * Math.PI) * 140;
      ctx.save();
      ctx.globalAlpha = 1 - u * 0.8;
      ctx.fillStyle = palette.accent;
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 3;
      const cy = stageBox.y + stageBox.h * 0.5;
      const lx = stageBox.x + 80 + squeeze;
      const rx = stageBox.x + stageBox.w - 80 - squeeze;
      ctx.beginPath();
      ctx.moveTo(lx + 26, cy); ctx.lineTo(lx - 14, cy - 22); ctx.lineTo(lx - 14, cy + 22); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx - 26, cy); ctx.lineTo(rx + 14, cy - 22); ctx.lineTo(rx + 14, cy + 22); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // /handoff flying comic envelope from Glossary -> Prototype
    if (anim.handoffElapsed < 500) {
      const u = anim.handoffElapsed / 500;
      const gN = nodes.glossary;
      const pN = nodes.prototype;
      const ex = gN.x + (pN.x - gN.x) * u;
      const ey = gN.y + (pN.y - gN.y) * u - Math.sin(u * Math.PI) * 32;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate((u - 0.5) * 0.35);
      drawComicBox(-18, -12, 36, 24, palette.surface, palette.ink, 3, 2.2);
      ctx.beginPath();
      ctx.moveTo(-18, -12); ctx.lineTo(0, 2); ctx.lineTo(18, -12);
      ctx.stroke();
      ctx.restore();
    }

    // /retro chip flying up to HUD
    if (anim.retroFlyElapsed < 620) {
      const u = anim.retroFlyElapsed / 620;
      const rN = nodes.retro;
      const rx = rN.x + (stageBox.x + stageBox.w * 0.72 - rN.x) * u;
      const ry = rN.y + (stageBox.y + 8 - rN.y) * u;
      drawStarShape(rx, ry, 16 * (1 - u * 0.3), u * 5, palette.success);
    }

    // /implement-spec 3 parallel subagents + twin /code-review scanner beams!
    if (anim.cascadeElapsed < 1550 && !phone) {
      const tN = nodes.tickets;
      const bN = nodes.build;
      const u = Math.min(1, anim.cascadeElapsed / 820);
      if (anim.cascadeCount >= 3 && u < 1) {
        for (let si = -1; si <= 1; si++) {
          const sx2 = tN.x + (bN.x - tN.x) * u;
          const sy2 = tN.y + si * 36 * Math.sin(u * Math.PI);
          drawRobot(sx2, sy2, 'happy', 0.62, 0.62);
        }
      }
      // Twin-axis /code-review beams (Standards + Spec) sweeping across Build node!
      if (anim.cascadeElapsed > 360 && anim.cascadeElapsed < 1300) {
        const bu = (anim.cascadeElapsed - 360) / 940;
        const sweepY = bN.y - bN.h / 2 + bu * bN.h;
        ctx.save();
        ctx.strokeStyle = palette.success;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(bN.x - bN.w / 2 - 22, sweepY);
        ctx.lineTo(bN.x + bN.w / 2 + 22, sweepY);
        ctx.stroke();
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bN.x - bN.w / 2 - 14, bN.y + bN.h / 2 - bu * bN.h);
        ctx.lineTo(bN.x + bN.w / 2 + 14, bN.y + bN.h / 2 - bu * bN.h);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 9. Robot afterimage trail + expressive Robot Mascot
  const bob = reducedMotion.matches ? 0 : Math.sin(anim.t * 0.0055) * 4;
  const mood = S.tokens > S.smartZoneLimit || (!S.ok && anim.stampElapsed < 900)
    ? 'hot'
    : S.tokens >= 105
      ? 'sweat'
      : anim.happyElapsed < 900 && S.ok
        ? 'happy'
        : 'idle';

  const baseScale = phone ? 0.8 : 1;
  for (let i = 0; i < anim.trail.length; i++) {
    const tr = anim.trail[i];
    const alpha = Math.max(0, 0.34 * (1 - tr.age / 240));
    drawRobot(tr.x, tr.y, mood, baseScale * 0.92, baseScale * 0.92, '', alpha);
  }
  drawRobot(
    anim.robotX,
    anim.robotY + bob,
    mood,
    baseScale * robotScaleX,
    baseScale * robotScaleY,
    phone ? '' : `АГЕНТ · ${S.tokens}k`
  );

  // 10. Comic popups (onomatopoeia + deltas)
  for (const pop of anim.popups) {
    const u = pop.elapsed / pop.dur;
    const py = pop.y - u * 34;
    const alpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
    const sc = u < 0.16 ? 0.6 + (u / 0.16) * 0.55 : 1.0;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(pop.x, py);
    ctx.rotate(pop.rot);
    ctx.scale(sc, sc);
    ctx.font = `900 ${phone ? 11 : 13}px system-ui, sans-serif`;
    const pw = ctx.measureText(pop.text).width + 16;
    drawComicBox(-pw / 2, -12, pw, 22, pop.bg, palette.ink, 3, 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 0, 3);
    ctx.restore();
  }

  // 11. Particles (squares, comic stars, overheat steam circles)
  for (const p of anim.particles) {
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.shape === 'star') {
      drawStarShape(p.x, p.y, p.size * 0.85, p.rot, p.color);
    } else if (p.shape === 'circle') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
    }
    ctx.restore();
  }

  // 12. Comic Stamp Slam
  if (anim.stampText && (reducedMotion.matches || anim.stampElapsed < 1350)) {
    const u = reducedMotion.matches ? 1 : Math.min(1, anim.stampElapsed / 170);
    const fade = reducedMotion.matches ? 1 : (anim.stampElapsed > 950 ? 1 - (anim.stampElapsed - 950) / 400 : 1);
    const scale = reducedMotion.matches ? 1 : 1.45 - 0.45 * (1 - Math.pow(1 - u, 3));
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(stageBox.x + stageBox.w * 0.52, stageBox.y + (phone ? 90 : 54));
    ctx.rotate(-0.06);
    ctx.scale(scale, scale);
    ctx.font = `900 ${phone ? 15 : 22}px system-ui, sans-serif`;
    const tw = ctx.measureText(anim.stampText).width + 26;
    drawComicBox(-tw / 2, -18, tw, 34, anim.stampOk ? palette.success : palette.danger, palette.ink, 4, 3);
    ctx.textAlign = 'center';
    ctx.fillStyle = palette['on-accent'];
    ctx.fillText(anim.stampText, 0, 6);
    ctx.restore();
  }

  ctx.restore(); // end stage clip

  // 13. Paint bottom comic trays & card bodies ON the canvas
  drawComicBox(cardsBox.x, cardsBox.y, cardsBox.w, cardsBox.h, palette.surface, palette.ink, 5, 3);
  ctx.font = `900 ${phone ? 10 : 12}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.ink;
  ctx.fillText(t('handHeading').toUpperCase(), cardsBox.x + 10, cardsBox.y + (phone ? 16 : 20));

  drawComicBox(phaseBox.x, phaseBox.y, phaseBox.w, phaseBox.h, palette.surface, palette.ink, 5, 3);
  ctx.fillStyle = palette.ink;
  ctx.fillText(t('phaseHeading').toUpperCase(), phaseBox.x + 10, phaseBox.y + (phone ? 16 : 20));

  for (const r of cardRects) {
    const fill = r.phase && r.primary ? palette.surface : palette['on-accent'];
    const stroke = r.risk ? palette.danger : (r.primary ? palette.accent : palette.ink);
    const shadow = r.primary ? 5 : 4;
    drawComicBox(r.x, r.y, r.w, r.h, fill, stroke, shadow, r.primary ? 3.5 : 2.5);
    if (r.risk) {
      ctx.save();
      ctx.fillStyle = palette.danger;
      ctx.globalAlpha = 0.12;
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      ctx.restore();
    } else if (r.primary && !r.phase) {
      ctx.save();
      ctx.fillStyle = palette.surface;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      ctx.restore();
    }
  }

  // 14. Flying card-chip projectile on top of everything!
  if (anim.projectile && !reducedMotion.matches) {
    const pr = anim.projectile;
    const u = Math.min(1, pr.elapsed / pr.dur);
    const px = pr.fromX + (pr.toX - pr.fromX) * u;
    const py = pr.fromY + (pr.toY - pr.fromY) * u - Math.sin(u * Math.PI) * 90;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((u - 0.5) * 0.5);
    drawComicBox(-36, -13, 72, 26, pr.color, palette.ink, 3, 2.5);
    ctx.font = '900 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = palette['on-accent'];
    ctx.fillText(pr.label.slice(0, 10), 0, 4);
    ctx.restore();
  }

  ctx.restore();

  window.__GA_ART_STAGE__ = {
    version: 1,
    actors: [{
      id: 'agent-bot',
      x: anim.robotX,
      y: anim.robotY,
      w: 44,
      h: 42,
      pose: mood,
      visible: true,
    }],
  };
}

function loop(now) {
  if (dirty) {
    dirty = false;
    computeLayout();
    syncDOM();
  }
  renderCanvas(now);
  requestAnimationFrame(loop);
}

kernel.on((ev) => {
  if (ev === 'reset' || ev === 'restore') {
    anim.particles = [];
    anim.shockwaves = [];
    anim.popups = [];
    anim.trail = [];
    anim.projectile = null;
    anim.stampText = ''; // F16: never retain a prior stamp across reset/restore in reduced-motion mode
    anim.stampElapsed = 9999;
    anim.shakeElapsed = 9999;
    anim.cascadeElapsed = 9999;
    anim.clearWaveElapsed = 9999;
    anim.compactElapsed = 9999;
    anim.handoffElapsed = 9999;
    anim.retroFlyElapsed = 9999;
    anim.glossaryBurstElapsed = 9999;
    anim.popElapsed = 9999;
    anim.landElapsed = 9999;
    anim.happyElapsed = 9999;
    anim.moveElapsed = anim.moveDur;
    activeModal = null;
    hintActive = false;
    hintCountedThisTurn = false;
    if (ev === 'reset') {
      hintsUsed = 0;
      levelEntrySnapshot = G.snapshot();
    }
    dirty = true;
    syncDOM();
  } else if (ev === 'step') {
    dirty = true;
  }
});

soundEngine.bindUnlock(document);

function toggleHint() {
  if (activeModal !== null || G.status() !== 'playing') return;
  hintActive = !hintActive;
  if (hintActive && !hintCountedThisTurn) {
    hintsUsed += 1;
    hintCountedThisTurn = true;
    soundEngine.playCue('good');
  } else {
    soundEngine.playClick();
  }
  syncDOM();
}

ui.stageBadge.addEventListener('click', () => {
  soundEngine.playClick();
  setModal(activeModal === 'levels' ? null : 'levels');
});
ui.levelsClose.addEventListener('click', () => { soundEngine.playClick(); setModal(null); });
ui.menuLevelsBtn.addEventListener('click', () => {
  soundEngine.playClick();
  setModal('levels');
});
ui.nextLevelBtn.addEventListener('click', () => {
  soundEngine.playClick();
  jumpToLevel(kernel.S.stage + 1, kernel.S.seed + 1);
});
ui.retryLevelBtn.addEventListener('click', () => {
  soundEngine.playClick();
  // F2: restore exact campaign state captured at level entry instead of replacing with a practice preset
  if (!kernel.S.practiceMode && levelEntrySnapshot) {
    G.restore(levelEntrySnapshot);
  } else {
    jumpToLevel(kernel.S.stage, kernel.S.seed + 1);
  }
});
ui.hintBtn.addEventListener('click', toggleHint);
ui.musicBtn.addEventListener('click', () => {
  soundEngine.toggleMusic();
  syncDOM();
});
ui.soundBtn.addEventListener('click', () => {
  soundEngine.toggleSfx();
  syncDOM();
});
ui.pauseBtn.addEventListener('click', () => { soundEngine.playClick(); setModal(activeModal === 'pause' ? null : 'pause'); });
ui.resumeBtn.addEventListener('click', () => { soundEngine.playClick(); setModal(null); });
ui.resetBtn.addEventListener('click', () => { soundEngine.playClick(); G.reset(kernel.S.seed + 1); });
ui.restartBtn.addEventListener('click', () => { soundEngine.playClick(); G.reset(kernel.S.seed + 1); });
function setGuideTab(which) {
  const isRules = which === 'rules';
  ui.panelRules.hidden = !isRules;
  ui.panelSkills.hidden = isRules;
  ui.tabRules.setAttribute('aria-selected', String(isRules));
  ui.tabSkills.setAttribute('aria-selected', String(!isRules));
  if (isRules) {
    ui.tabRules.setAttribute('data-primary', '');
    ui.tabSkills.removeAttribute('data-primary');
  } else {
    ui.tabSkills.setAttribute('data-primary', '');
    ui.tabRules.removeAttribute('data-primary');
  }
}

ui.tabRules.addEventListener('click', () => { soundEngine.playClick(); setGuideTab('rules'); });
ui.tabSkills.addEventListener('click', () => { soundEngine.playClick(); setGuideTab('skills'); });
ui.guideBtn.addEventListener('click', () => {
  soundEngine.playClick();
  setModal(activeModal === 'guide' ? null : 'guide');
});
ui.guideClose.addEventListener('click', () => { soundEngine.playClick(); setModal(null); });

window.addEventListener('resize', () => {
  layout = null;
  dirty = true;
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (activeModal !== null) { setModal(null); return; }
    if (G.status() === 'playing') { setModal('pause'); return; }
    return;
  }
  if (e.key === '?' || (e.shiftKey && e.key === '/')) {
    setModal(activeModal === 'guide' ? null : 'guide'); return;
  }
  if (e.key === 'l' || e.key === 'L' || e.key === 'д' || e.key === 'Д') {
    setModal(activeModal === 'levels' ? null : 'levels'); return;
  }
  if (e.key === 'm' || e.key === 'M' || e.key === 'ь' || e.key === 'Ь') {
    soundEngine.toggleMusic(); syncDOM(); return;
  }
  if (e.key === 'p' || e.key === 'P' || e.key === 'з' || e.key === 'З') {
    toggleHint(); return;
  }
  if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') {
    if (G.status() !== 'playing' || activeModal === 'pause') { G.reset(kernel.S.seed + 1); return; }
  }
  if (activeModal !== null || G.status() !== 'playing') return;

  const legal = G.legalActions();
  const skills = legal.filter((a) => !BOUNDARY_IDS.has(a.id));
  if (e.key >= '1' && e.key <= '4') {
    const target = skills[Number(e.key) - 1];
    if (target) {
      e.preventDefault();
      const btn = ui.objects.querySelector(`[data-ga-action="${target.id}"]`);
      stepAction(target.id, btn);
    }
  } else if (e.key === 'h' || e.key === 'H' || e.key === 'р' || e.key === 'Р') {
    stepAction('handoff', ui.objects.querySelector('[data-ga-action="handoff"]'));
  } else if (e.key === 'k' || e.key === 'K' || e.key === 'л' || e.key === 'Л') {
    stepAction('compact', ui.objects.querySelector('[data-ga-action="compact"]'));
  } else if (e.key === 'c' || e.key === 'C' || e.key === 'с' || e.key === 'С') {
    stepAction('clear', ui.objects.querySelector('[data-ga-action="clear"]'));
  } else if (e.key === '.' || e.key === 'ю' || e.key === 'Ю') {
    // F11: preserve native Space button activation; bind wait/skip to '.'
    e.preventDefault();
    stepAction('wait', ui.objects.querySelector('[data-ga-action="wait"]'));
  }
});

async function boot() {
  const res = await fetch('i18n/ru.json');
  dict = await res.json();
  G.reset(initialSeed);
  const startLvl = Number(query.get('level'));
  if (Number.isInteger(startLvl) && startLvl >= 2 && startLvl <= (window.GAME_RULES.config.levels || []).length) {
    jumpToLevel(startLvl - 1, initialSeed);
  }
  computeLayout();
  syncDOM();
  renderCanvas(performance.now());
  window.__GA_READY__ = true;
  if (performance.mark) performance.mark('ga:first-playable-frame');
  requestAnimationFrame(loop);
}

boot();
