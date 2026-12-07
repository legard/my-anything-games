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
  resumeCampaignBtn: $('#resume-campaign-btn'),
  startCampaignBtn: $('#start-campaign-btn'),
  menuLevelsBtn: $('#menu-levels'),
  nextLevelBtn: $('#next-level'),
  retryLevelBtn: $('#retry-level'),
  endResumeCampaignBtn: $('#end-resume-campaign'),
  restartBtn: $('#restart'),
};

const ctx = ui.canvas.getContext('2d', { alpha: false });
const kernel = window.GAKernel(window.GAME_RULES);
const G = kernel.api;
const query = new URLSearchParams(location.search);
const hasSeedParam = query.has('seed');
const initialSeed = (Number(query.get('seed')) >>> 0) || 1;
const fastMode = query.has('fast');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

window.__GA__ = G;
window.__GA_READY__ = false;

let dict = {};
let activeModal = null; // null | 'pause' | 'guide' | 'levels'
let endWasVisible = false;
let lastFocusedEl = null;
let levelEntrySnapshot = null;
let hintActive = false;
let hintsUsed = 0;
let hintCountedThisTurn = false;
let dirty = true;
let layout = null;
let palette = null;

const CLEARED_KEY = 'smart-zone-sprint-cleared-v1';
const CAMPAIGN_SAVE_KEY = 'smart-zone-sprint-campaign-v2';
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

function loadSavedCampaign() {
  try {
    const raw = localStorage.getItem(CAMPAIGN_SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 2 || !data.state || !data.state.mission || data.state.practiceMode) {
      return null;
    }
    if (window.GAME_RULES.status(data.state) !== 'playing') return null;
    return data;
  } catch (_) {
    return null;
  }
}

function persistCampaign() {
  if (hasSeedParam || !kernel.S || kernel.S.practiceMode) return;
  const st = G.status();
  if (st !== 'playing') {
    if (st === 'won') clearSavedCampaign();
    return;
  }
  try {
    localStorage.setItem(CAMPAIGN_SAVE_KEY, JSON.stringify({
      version: 2,
      state: G.snapshot(),
      levelEntrySnapshot: levelEntrySnapshot || G.snapshot(),
      hintsUsed,
    }));
  } catch (_) { /* ignore storage quota errors */ }
}

function clearSavedCampaign() {
  try {
    localStorage.removeItem(CAMPAIGN_SAVE_KEY);
  } catch (_) { /* ignore */ }
}

function resumeSavedCampaign() {
  const saved = loadSavedCampaign();
  if (!saved) return false;
  activeModal = null;
  hintsUsed = Number(saved.hintsUsed) || 0;
  levelEntrySnapshot = saved.levelEntrySnapshot || saved.state;
  G.restore(saved.state);
  return true;
}

function startFreshCampaign(seed) {
  clearSavedCampaign();
  activeModal = null;
  hintsUsed = 0;
  G.reset(seed);
  persistCampaign();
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
  } else if (G.status() !== 'playing') {
    const primary = ui.end.querySelector('button[data-primary]:not([hidden]), button:not([hidden])');
    if (primary) primary.focus();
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
  hintsUsed = 0;
  G.restore(next);
  levelEntrySnapshot = G.snapshot();
}

// Card visual metadata (suit family & inline crisp comic SVG icon — color-coded by skill family, never spoiling answers)
const CARD_META = {
  setup: { suit: 'flow', tag: 'ПОТОК', icon: 'gear' },
  grill: { suit: 'flow', tag: 'ПОТОК', icon: 'chat' },
  'grill-me': { suit: 'flow', tag: 'ПОТОК', icon: 'chat' },
  'to-spec': { suit: 'flow', tag: 'ПОТОК', icon: 'doc' },
  'to-tickets': { suit: 'flow', tag: 'ПОТОК', icon: 'graph' },
  triage: { suit: 'rescue', tag: 'ОНРАМП', icon: 'inbox' },
  diagnose: { suit: 'rescue', tag: 'ОНРАМП', icon: 'bug' },
  arch: { suit: 'rescue', tag: 'ОНРАМП', icon: 'pillars' },
  research: { suit: 'rescue', tag: 'ФОН · 8k', icon: 'lens' },
  'wait-what': { suit: 'rescue', tag: 'СПАСЕНИЕ', icon: 'spark' },
  prototype: { suit: 'detour', tag: 'ОБЪЕЗД', icon: 'branch' },
  questionnaire: { suit: 'detour', tag: 'КОЛЛЕГА', icon: 'clip' },
  wizard: { suit: 'detour', tag: 'МАСТЕР', icon: 'term' },
  wayfinder: { suit: 'detour', tag: 'КАРТА', icon: 'compass' },
  implement: { suit: 'build', tag: 'СБОРКА', icon: 'bolt' },
  'implement-spec': { suit: 'build', tag: 'ФРОНТ ×3', icon: 'bots' },
  'retro-a': { suit: 'retro', tag: 'ЧИП /retro', icon: 'star' },
  'retro-b': { suit: 'retro', tag: 'ЧИП /retro', icon: 'star' },
  retro: { suit: 'retro', tag: 'ЧИП /retro', icon: 'star' },
};

const ICON_SVG = {
  gear: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>',
  chat: '<path d="M4 5h16v10H9l-5 4V5z"/><path d="M8 9h8M8 12h5"/>',
  doc: '<path d="M6 3h9l4 4v14H6V3z"/><path d="M14 3v5h5M9 12h6M9 16h6"/>',
  graph: '<circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="6" r="2.2"/><circle cx="12" cy="18" r="2.2"/><circle cx="19" cy="12" r="2.2"/><path d="M7 11l3-4M7 13l3 4M14 7l3 4M14 17l3-4"/>',
  inbox: '<path d="M4 13l2-8h12l2 8v6H4v-6z"/><path d="M4 13h5l1.5 2h3L15 13h5"/>',
  bug: '<ellipse cx="12" cy="13" rx="4.5" ry="5.5"/><path d="M9 7.5a3 3 0 0 1 6 0M4 10h4M16 10h4M4 15h4M16 15h4M5 19l3-2M19 19l-3-2"/>',
  pillars: '<path d="M3 6h18M4 19h16M6 6v13M12 6v13M18 6v13"/>',
  lens: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l5 5"/>',
  spark: '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"/>',
  branch: '<circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="10" r="2.2"/><path d="M6 8.2v7.6M8.2 6h3.8c3 0 6 1.5 6 4"/>',
  clip: '<rect x="5" y="4" width="14" height="17" rx="1.5"/><path d="M9 4V2h6v2M9 10h6M9 14h6"/>',
  term: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M7 9l3 3-3 3M12 15h5"/>',
  compass: '<circle cx="12" cy="12" r="8"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"/>',
  bots: '<rect x="3" y="8" width="6" height="6"/><rect x="9" y="5" width="6" height="6"/><rect x="15" y="8" width="6" height="6"/><path d="M6 17h12"/>',
  star: '<path d="M12 2l2.9 6.2 6.8.9-5 4.7 1.3 6.7L12 17.2 6 20.5l1.3-6.7-5-4.7 6.8-.9L12 2z"/>',
};

const PHASE_ICON = {
  handoff: '⇄',
  compact: '⇥⇤',
  clear: '✦',
};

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
  handoffDir: 'out',
  retroFlyElapsed: 9999,
  glossaryBurstElapsed: 9999,
  projectile: null,
  shockwaves: [],
  popups: [],
  particles: [],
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

function getRetroUpgradeById(id) {
  const list = window.GAME_RULES.config.retroUpgrades || [];
  return list.find((u) => u.id === id) || null;
}

function retroChoiceUpgrade(S, actId) {
  if (!S || !S.mission || !S.mission.retroChoices) return null;
  const idx = actId === 'retro-b' ? 1 : 0;
  return getRetroUpgradeById(S.mission.retroChoices[idx]);
}

function recommendedAction(S, legal) {
  return window.GAME_RULES.recommendAction(S, legal);
}

function getStageObstacles(S) {
  const m = S.mission;
  const all = [
    { id: 'obs-jargon', flag: m.jargonFog, done: m.jargonCleared, symptom: 'Жаргонный ступор', shortSymptom: 'Жаргон', doneLabel: '/wait-what', shortDone: '/wait-what' },
    { id: 'obs-triage', flag: m.backlogChaos, done: m.triaged, symptom: 'Завал входящих', shortSymptom: 'Завал', doneLabel: '/triage', shortDone: '/triage' },
    { id: 'obs-arch', flag: m.mudDebt, done: m.archCleaned, symptom: 'Ком грязи (долг)', shortSymptom: 'Грязь', doneLabel: '/improve-arch', shortDone: '/arch' },
    { id: 'obs-bug', flag: m.bugActive, done: m.redLoopBuilt, symptom: 'Плавающий баг', shortSymptom: 'Баг', doneLabel: '/diagnosing-bugs', shortDone: '/diagnose' },
    { id: 'obs-research', flag: m.externalUnknown, done: m.researched, symptom: 'Незнакомый API', shortSymptom: 'API ?', doneLabel: '/research', shortDone: '/research' },
    { id: 'obs-questionnaire', flag: m.stakeholderBlocked, done: m.questionnaireDone, symptom: 'Ждёт стейкхолдер', shortSymptom: 'Коллега', doneLabel: '/to-questionnaire', shortDone: '/quest.' },
    { id: 'obs-wayfinder', flag: m.epicScale, done: m.wayfound, symptom: 'Мега-эпик', shortSymptom: 'Эпик', doneLabel: '/wayfinder', shortDone: '/wayfinder' },
    { id: 'obs-ui', flag: m.uiFog, done: m.prototyped && m.prototypeReturned, symptom: 'Туман UI', shortSymptom: 'Туман UI', doneLabel: '/prototype', shortDone: '/proto' },
    { id: 'obs-wizard', flag: m.humanWall, done: m.wizardDone, symptom: 'Ручной шаг', shortSymptom: 'Ручн. шаг', doneLabel: '/wizard', shortDone: '/wizard' },
  ];
  return all.filter((o) => o.flag);
}

function getObstacleSlots(S) {
  if (!layout) computeLayout();
  const list = getStageObstacles(S);
  const count = list.length;
  if (count === 0) return { slots: [], map: {} };
  const { stageBox, phone } = layout;
  const padX = phone ? 8 : 16;
  const gap = phone ? 5 : 8;
  const availW = stageBox.w - padX * 2;

  // On phone with >=4 obstacles, split cleanly into 2 rows so labels stay readable!
  if (phone && count >= 4) {
    const row1Count = Math.ceil(count / 2);
    const row2Count = count - row1Count;
    const h = 22;
    const y2 = stageBox.y + stageBox.h - 15;
    const y1 = y2 - h - 5;
    const map = {};
    const slots = [];
    const placeRow = (items, y) => {
      const n = items.length;
      const w = Math.floor((availW - gap * (n - 1)) / n);
      const totalW = n * w + (n - 1) * gap;
      const startX = stageBox.x + (stageBox.w - totalW) / 2;
      items.forEach((item, idx) => {
        const slot = { ...item, x: startX + idx * (w + gap) + w / 2, y, w, h };
        map[item.id] = slot;
        slots.push(slot);
      });
    };
    placeRow(list.slice(0, row1Count), y1);
    placeRow(list.slice(row1Count), y2);
    return { slots, map };
  }

  const y = stageBox.y + stageBox.h * (phone ? 0.895 : 0.885);
  const h = phone ? 25 : 31;
  const maxW = phone
    ? Math.floor((availW - gap * (count - 1)) / count)
    : Math.min(196, Math.floor((availW - gap * (count - 1)) / count));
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

function activePipelineOrder(S, phone) {
  const m = S.mission;
  if (!m.multiTicket) {
    return phone ? ['setup', 'glossary', 'build'] : ['setup', 'glossary', 'build', 'retro'];
  }
  const base = m.uiFog
    ? ['setup', 'glossary', 'prototype', 'spec', 'tickets', 'build']
    : ['setup', 'glossary', 'spec', 'tickets', 'build'];
  if (!phone) base.push('retro');
  return base;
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
  if (m.retroWindow) return layout && layout.phone ? 'build' : 'retro';
  if (!S.repo.configured) return 'setup';
  if (m.jargonFog && !m.jargonCleared) return 'obs-jargon';
  if (m.backlogChaos && !m.triaged) return 'obs-triage';
  if (m.mudDebt && !m.archCleaned) return 'obs-arch';
  if (m.bugActive && !m.redLoopBuilt) return 'obs-bug';
  if (m.externalUnknown && !m.researched) return 'obs-research';
  if (m.stakeholderBlocked && !m.questionnaireDone) return 'obs-questionnaire';
  if (m.epicScale && !m.wayfound) return 'obs-wayfinder';
  if (!m.grilled) return 'glossary';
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
    case 'retro':
    case 'retro-a':
    case 'retro-b': return 'retro';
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
  const safeBottom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tg-safe-bottom')) || 0;
  const viewH = Math.round(
    (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tg-vh')) || window.innerHeight) - safeBottom
  );
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const phone = w <= 720;
  const compactPhone = phone && viewH <= 640;
  const shortScreen = !phone && viewH <= 540;
  const wideScreen = !phone && w >= 1560;

  const pad = phone ? 6 : 12;
  const mastH = Math.max(phone ? 86 : 58, Math.ceil(ui.mast.offsetHeight || 0));
  const topBarH = (phone ? 6 : 10) + mastH;

  const S = kernel.S;
  const m = S && S.mission ? S.mission : { multiTicket: true, uiFog: false };
  const obsCount = S && S.mission ? getStageObstacles(S).length : 0;

  let stageY;
  let stageH;
  let cardsBox;
  let phaseBox;
  let totalH = viewH;

  if (phone) {
    // Stack #mission-callout and #news cleanly ABOVE the pipeline canvas box so they never cover nodes
    let cursorY = topBarH + 6;
    if (!ui.missionBox.hidden) {
      ui.missionBox.style.top = `${cursorY}px`;
      cursorY += Math.ceil(ui.missionBox.offsetHeight || 50) + 5;
    }
    if (!ui.news.hidden) {
      ui.news.style.top = `${cursorY}px`;
      cursorY += Math.ceil(ui.news.offsetHeight || 34) + 5;
    }
    stageY = cursorY;

    const legal = G.status() === 'playing' ? G.legalActions() : [];
    const skillCount = Math.max(1, legal.filter((a) => !BOUNDARY_IDS.has(a.id)).length);
    const phaseCount = Math.max(1, legal.filter((a) => BOUNDARY_IDS.has(a.id) && a.id !== 'wait').length);
    const skillRows = Math.ceil(skillCount / 2);

    const headH = 20;
    const innerPad = 6;
    const gap = 8;
    const cardH = compactPhone ? 104 : 114;
    const phaseBtnH = 46;

    const cardsH = headH + innerPad * 2 + skillRows * cardH + Math.max(0, skillRows - 1) * gap;
    // 3 phase buttons in 1 compact row on phone (or 1-2 centered in retro window)
    const phaseRows = phaseCount > 3 ? 2 : 1;
    const phaseH = headH + innerPad * 2 + phaseRows * phaseBtnH + Math.max(0, phaseRows - 1) * gap;
    const deckGap = 8;
    const deckH = cardsH + phaseH + deckGap;

    const minStageH = obsCount >= 4 ? 204 : (compactPhone ? 168 : 186);
    const availStageH = viewH - stageY - deckH - pad * 2;
    stageH = Math.max(minStageH, availStageH);

    const deckY = stageY + stageH + pad;
    cardsBox = { x: pad, y: deckY, w: w - pad * 2, h: cardsH };
    phaseBox = { x: pad, y: deckY + cardsH + deckGap, w: w - pad * 2, h: phaseH };
    totalH = Math.max(viewH, phaseBox.y + phaseBox.h + pad + 8 + safeBottom);

    ui.stage.style.height = `${totalH}px`;
    ui.canvas.style.height = `${totalH}px`;
  } else {
    ui.stage.style.height = '';
    ui.canvas.style.height = '';
    const deckH = shortScreen
      ? Math.max(170, Math.round(viewH * 0.42))
      : wideScreen
        ? Math.max(258, Math.min(300, Math.round(viewH * 0.31)))
        : Math.max(236, Math.min(264, Math.round(viewH * 0.31)));
    stageY = topBarH + 10;
    stageH = Math.max(180, viewH - stageY - deckH - pad * 2);
    ui.missionBox.style.top = `${stageY + 12}px`;
    ui.news.style.top = `${stageY + 12}px`;

    const deckY = stageY + stageH + pad;
    const phaseW = shortScreen
      ? Math.min(280, Math.round(w * 0.30))
      : wideScreen
        ? Math.min(300, Math.max(250, Math.round(w * 0.19)))
        : Math.min(264, Math.max(216, Math.round(w * 0.21)));
    cardsBox = { x: pad, y: deckY, w: w - pad * 3 - phaseW, h: deckH };
    phaseBox = { x: cardsBox.x + cardsBox.w + pad, y: deckY, w: phaseW, h: deckH };
  }

  const stageBox = { x: pad, y: stageY, w: w - pad * 2, h: stageH };

  if (!layout || layout.w !== w || layout.h !== totalH || layout.dpr !== dpr) {
    ui.canvas.width = Math.round(w * dpr);
    ui.canvas.height = Math.round(totalH * dpr);
    palette = readPalette();
    dirty = true;
  }

  const sx = stageBox.x;
  const sy = stageBox.y;
  const sw = stageBox.w;
  const sh = stageBox.h;
  const nodes = {};

  if (phone) {
    const nh = compactPhone ? 38 : 42;
    const hasTwoObsRows = obsCount >= 4;
    if (!m.multiTicket) {
      // Clean single-row 3-node layout on single-ticket levels (plenty of room for robot below!)
      const midY = sy + Math.round(sh * (obsCount > 0 ? 0.36 : 0.44));
      const nw = Math.min(112, Math.round(sw * 0.29));
      nodes.setup = { x: sx + sw * 0.18, y: midY, w: nw, h: nh, label: 'НАСТРОЙКА', sub: 'docs/agents' };
      nodes.glossary = { x: sx + sw * 0.50, y: midY, w: nw, h: nh, label: 'ГЛОССАРИЙ', sub: 'GLOSSARY' };
      nodes.build = { x: sx + sw * 0.82, y: midY, w: nw, h: nh, label: 'СБОРКА+PR', sub: 'TDD·Ревью' };
      nodes.retro = nodes.build;
    } else {
      // Generous vertical separation between Row 1 and Row 2 so robot never overlaps node titles!
      const row1Y = sy + Math.round(sh * (hasTwoObsRows ? 0.19 : obsCount > 0 ? 0.21 : 0.27));
      const row2Y = sy + Math.round(sh * (hasTwoObsRows ? 0.52 : obsCount > 0 ? 0.61 : 0.72));
      const nw = Math.min(112, Math.round(sw * 0.295));
      if (m.uiFog) {
        nodes.setup = { x: sx + sw * 0.18, y: row1Y, w: nw, h: nh, label: 'НАСТРОЙКА', sub: 'docs/agents' };
        nodes.glossary = { x: sx + sw * 0.50, y: row1Y, w: nw, h: nh, label: 'ГЛОССАРИЙ', sub: 'GLOSSARY' };
        nodes.prototype = { x: sx + sw * 0.82, y: row1Y, w: nw, h: nh, label: 'ПРОТОТИП', sub: 'prototype/' };
        nodes.spec = { x: sx + sw * 0.18, y: row2Y, w: nw, h: nh, label: 'СПЕКА+ШВЫ', sub: 'SPEC' };
        nodes.tickets = { x: sx + sw * 0.50, y: row2Y, w: nw, h: nh, label: 'ТИКЕТЫ', sub: 'граф срезов' };
        nodes.build = { x: sx + sw * 0.82, y: row2Y, w: nw, h: nh, label: 'СБОРКА+PR', sub: 'TDD·Ревью' };
      } else {
        // 5 nodes without floating PROTOTYPE: 2 centered on top, 3 on bottom
        nodes.setup = { x: sx + sw * 0.30, y: row1Y, w: nw * 1.06, h: nh, label: 'НАСТРОЙКА', sub: 'docs/agents' };
        nodes.glossary = { x: sx + sw * 0.70, y: row1Y, w: nw * 1.06, h: nh, label: 'ГЛОССАРИЙ', sub: 'GLOSSARY' };
        nodes.spec = { x: sx + sw * 0.18, y: row2Y, w: nw, h: nh, label: 'СПЕКА+ШВЫ', sub: 'SPEC' };
        nodes.tickets = { x: sx + sw * 0.50, y: row2Y, w: nw, h: nh, label: 'ТИКЕТЫ', sub: 'граф срезов' };
        nodes.build = { x: sx + sw * 0.82, y: row2Y, w: nw, h: nh, label: 'СБОРКА+PR', sub: 'TDD·Ревью' };
      }
      nodes.retro = nodes.build;
    }
  } else {
    const midY = sy + Math.round(sh * (m.uiFog ? 0.58 : 0.54));
    const detourY = sy + Math.round(sh * 0.28);
    const nw = Math.min(144, Math.round(sw * 0.112));
    const nh = 68;
    if (!m.multiTicket) {
      // Streamlined single-ticket pipeline (no fake SPEC / TICKETS nodes!)
      nodes.setup = { x: sx + sw * 0.14, y: midY, w: nw * 1.04, h: nh, label: 'НАСТРОЙКА', sub: 'docs/agents' };
      nodes.glossary = { x: sx + sw * 0.40, y: midY, w: nw * 1.12, h: nh + 4, label: 'ГЛОССАРИЙ', sub: 'GLOSSARY+ADR' };
      nodes.build = { x: sx + sw * 0.68, y: midY, w: nw * 1.12, h: nh + 24, label: 'СБОРКА + PR', sub: 'TDD · Ревью' };
      nodes.retro = { x: sx + sw * 0.89, y: midY, w: nw * 0.72, h: nh, label: '/retro', sub: 'до /clear' };
    } else {
      nodes.setup = { x: sx + sw * 0.085, y: midY, w: nw * 0.92, h: nh, label: 'НАСТРОЙКА', sub: 'docs/agents' };
      nodes.glossary = { x: sx + sw * 0.27, y: midY, w: nw * 1.04, h: nh + 4, label: 'ГЛОССАРИЙ', sub: 'GLOSSARY+ADR' };
      if (m.uiFog) {
        nodes.prototype = { x: sx + sw * 0.405, y: detourY, w: nw * 1.02, h: nh, label: 'ПРОТОТИП', sub: 'prototype/' };
      }
      nodes.spec = { x: sx + sw * 0.50, y: midY, w: nw, h: nh, label: 'СПЕКА + ШВЫ', sub: 'SPEC · seams' };
      nodes.tickets = { x: sx + sw * 0.68, y: midY, w: nw * 1.04, h: nh, label: 'ГРАФ ТИКЕТОВ', sub: 'tracer-bullet' };
      nodes.build = { x: sx + sw * 0.84, y: midY, w: nw * 0.96, h: nh + 24, label: 'СБОРКА + PR', sub: 'TDD · Ревью' };
      nodes.retro = { x: sx + sw * 0.945, y: midY, w: nw * 0.58, h: nh, label: '/retro', sub: 'до /clear' };
    }
  }

  layout = { w, h: totalH, viewH, dpr, phone, compactPhone, shortScreen, wideScreen, stageBox, cardsBox, phaseBox, nodes };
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
    case 'retro':
    case 'retro-a':
    case 'retro-b': return 'АПГРЕЙД!';
    case 'triage':
    case 'diagnose':
    case 'arch': return 'ЧИСТО!';
    case 'wait-what': return 'ЯСНО!';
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
  if (actId === 'retro' || actId === 'retro-a' || actId === 'retro-b') return 'retro';
  if (actId === 'wait') return 'wait';
  if (S.lastCascade && S.lastCascade.length >= 3) return 'cascade';
  return 'good';
}

function robotAnchorForNode(node) {
  const isObstacle = node && typeof node.id === 'string' && node.id.startsWith('obs-');
  if (layout.phone) {
    // Sit neatly beside/below without overlapping row 2 node titles
    const isRow2 = layout.nodes.spec && Math.abs(node.y - layout.nodes.spec.y) < 12;
    if (isObstacle) {
      return { x: node.x, y: node.y - node.h * 0.5 - 16 };
    }
    if (isRow2) {
      return { x: node.x, y: node.y - node.h * 0.5 - 15 };
    }
    return { x: node.x, y: node.y + node.h * 0.5 + 16 };
  }
  const offset = 26;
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

  if (!reducedMotion.matches && !fastMode && sourceEl) {
    const r = sourceEl.getBoundingClientRect();
    const scrollY = window.scrollY || 0;
    anim.projectile = {
      fromX: r.left + r.width / 2,
      fromY: r.top + scrollY + r.height / 2,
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

  if (S.ok && (actId === 'clear' || actId === 'wait-what')) anim.clearWaveElapsed = 0;
  if (S.ok && actId === 'compact') anim.compactElapsed = 0;
  if (S.ok && actId === 'handoff') {
    anim.handoffElapsed = 0;
    anim.handoffDir = S.lastHandoffDir || 'out';
  }
  if (S.ok && (actId === 'retro' || actId === 'retro-a' || actId === 'retro-b')) anim.retroFlyElapsed = 0;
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
  // Only mark level cleared after stage truly advances/completes (never prematurely before /retro!)
  if (st !== 'lost' && S.stagesCleared > prevCleared) {
    markLevelCleared(prevLevelNum);
  }
  if (!S.practiceMode && S.stage !== prevStage && st === 'playing') {
    levelEntrySnapshot = G.snapshot();
  }
  persistCampaign();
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
  const playing = G.status() === 'playing';
  const overWarn = playing && S.tokens >= 110;
  const stabWarn = playing && S.stability <= 35;
  const turnWarn = playing && S.turnsLeft <= 5 && !(S.mission && S.mission.retroWindow);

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

  if (S.repo.retroChips.length > 0) {
    const chipNames = S.repo.retroChips
      .map((cid) => getRetroUpgradeById(cid))
      .filter(Boolean)
      .map((u) => `${u.name}: ${u.effect}`)
      .join('\n');
    const retroPill = setNode(
      ui.stats,
      'div',
      'measure measure-retro',
      layout.phone ? `★${S.repo.retroChips.length}` : `/retro×${S.repo.retroChips.length}`
    );
    if (chipNames) retroPill.title = `Активные чипы /retro:\n${chipNames}`;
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
  if (actId === 'retro-a' || actId === 'retro-b') {
    return { text: 'Бесплатный ход · навсегда', tone: 'ok' };
  }
  if (actId === 'implement' || actId === 'implement-spec') {
    return { text: '▸ /tdd · ревью · /pr', tone: 'neutral' };
  }
  if (actId === 'wait-what') {
    const trim = S.repo.retroChips.includes('glossary-lint') ? 26 : 18;
    return { text: `−${trim}k шума`, tone: 'neutral' };
  }
  if (actId === 'research') {
    return { text: `Субагент (${cost}k)`, tone: 'neutral' };
  }
  if (actId === 'questionnaire' || actId === 'wizard') {
    return { text: 'Человек-в-цикле', tone: 'neutral' };
  }
  if (actId === 'wayfinder') {
    return { text: 'Карта эпика → спека', tone: 'neutral' };
  }
  return null;
}

function renderLevelsModal(S) {
  if (activeModal !== 'levels') return;
  const savedCamp = loadSavedCampaign();
  if (savedCamp && S.practiceMode) {
    ui.resumeCampaignBtn.hidden = false;
    ui.resumeCampaignBtn.textContent = t('resumeCampaignBtn', { n: savedCamp.state.mission.num });
  } else {
    ui.resumeCampaignBtn.hidden = true;
  }

  ui.levelsGrid.replaceChildren();
  const levels = window.GAME_RULES.config.levels || [];
  levels.forEach((lvl, idx) => {
    const isCurrent = S.stage === idx;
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
    if (isCurrent || isCleared) {
      setNode(right, 'span', 'lvl-badge', isCurrent ? 'ТЕКУЩИЙ' : '✓ ПРОЙДЕН');
    }

    btn.addEventListener('click', () => {
      soundEngine.playClick();
      jumpToLevel(idx);
    });
    ui.levelsGrid.append(btn);
  });
}

function makeCardSvg(iconName) {
  const path = ICON_SVG[iconName] || ICON_SVG.spark;
  return `<svg class="c-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function syncDOM() {
  const S = kernel.S;
  const m = S.mission;
  const st = G.status();
  const legal = G.legalActions();
  const recId = st === 'playing' ? recommendedAction(S, legal) : '';

  const totalCamp = S.campaignTotal || (window.GAME_RULES.config.levels || []).length || 10;
  ui.stageBadge.textContent = S.practiceMode ? `ТРЕН. ${m.num}/${totalCamp} ▾` : `УР. ${m.num}/${totalCamp} ▾`;
  ui.stageBadge.classList.toggle('practice-badge', Boolean(S.practiceMode));

  const isPhoneNow = (document.documentElement.clientWidth || window.innerWidth) <= 720;
  ui.hintBtn.textContent = isPhoneNow
    ? (hintActive ? '★' : 'Совет')
    : (hintActive ? t('hintActiveBtn') : t('hintBtn'));
  ui.hintBtn.setAttribute('aria-pressed', String(hintActive));
  ui.hintBtn.setAttribute('aria-label', t('hintBtn'));
  ui.musicBtn.textContent = isPhoneNow
    ? (soundEngine.musicEnabled ? '♪' : '♪×')
    : (soundEngine.musicEnabled ? t('musicOn') : t('musicOff'));
  ui.musicBtn.setAttribute('aria-pressed', String(soundEngine.musicEnabled));
  ui.musicBtn.setAttribute('aria-label', soundEngine.musicEnabled ? t('musicOn') : t('musicOff'));

  ui.soundBtn.textContent = isPhoneNow
    ? (soundEngine.sfxEnabled ? 'Звук' : 'Тихо')
    : (soundEngine.sfxEnabled ? t('soundOn') : t('soundOff'));
  ui.soundBtn.setAttribute('aria-pressed', String(soundEngine.sfxEnabled));
  ui.soundBtn.setAttribute('aria-label', soundEngine.sfxEnabled ? t('soundOn') : t('soundOff'));

  ui.pauseBtn.textContent = isPhoneNow ? 'II' : t('pause');
  ui.pauseBtn.setAttribute('aria-label', t('pause'));
  ui.guideBtn.textContent = isPhoneNow ? '?' : t('guideBtn');
  ui.guideBtn.setAttribute('aria-label', t('guideBtn'));

  const isOpeningNotice = S.lastNotice === 'opening' || S.lastNotice === 'levelJumped';
  const showNews = st === 'playing' && (hintActive || Boolean(S.lastAction) || !S.ok || (S.lastNotice && !isOpeningNotice));
  ui.missionBox.hidden = st !== 'playing';
  ui.news.hidden = !showNews;
  ui.missionBox.classList.toggle('retro-mode', Boolean(m.retroWindow));
  if (m.retroWindow) {
    ui.missionKicker.textContent = t('mission_retro_title');
    ui.missionText.textContent = t('mission_retro_hint');
  } else {
    ui.missionKicker.textContent = t(`mission_${m.kind}_title`, { n: m.num });
    ui.missionText.textContent = t(`mission_${m.kind}_hint`);
  }

  const hintKey = recId === 'handoff' && m.prototyped && !m.prototypeReturned ? 'hint_handoffBack' : `hint_${recId}`;
  const lastEvt = S.events && S.events[0] ? S.events[0] : {};
  if (hintActive && recId && dict[hintKey]) {
    ui.news.textContent = t(hintKey);
    ui.news.setAttribute('data-tone', 'hint');
  } else {
    ui.news.textContent = t(`news_${S.lastNotice}`, { n: m.num, chip: lastEvt.chipName || '' });
    ui.news.setAttribute('data-tone', S.ok ? 'success' : 'danger');
  }
  if (S.lastAction) ui.news.setAttribute('data-ga-confirmed', S.lastAction);
  else ui.news.removeAttribute('data-ga-confirmed');

  // Measure banner heights first, then compute layout accurately!
  computeLayout();
  buildMeters(S);

  ui.objects.replaceChildren();
  if (st === 'playing') {
    const skillActs = legal.filter((a) => !BOUNDARY_IDS.has(a.id));
    // Hide idle 'wait' ("Пропуск") from player UI — keep only Matt Pocock's real phase boundary controls!
    const phaseOrder = ['handoff', 'compact', 'clear'];
    const phaseActs = legal
      .filter((a) => BOUNDARY_IDS.has(a.id) && a.id !== 'wait')
      .sort((a, b) => phaseOrder.indexOf(a.id) - phaseOrder.indexOf(b.id));

    const cb = layout.cardsBox;
    const pb = layout.phaseBox;
    const headH = layout.phone ? 20 : 28;
    const innerPad = layout.phone ? 6 : 12;

    const cols = layout.phone ? Math.min(2, Math.max(1, skillActs.length)) : Math.max(1, skillActs.length);
    const rows = layout.phone ? Math.ceil(skillActs.length / cols) : 1;
    const gap = layout.phone ? 8 : 12;
    const availW = cb.w - innerPad * 2 - gap * (cols - 1);
    const rawCardW = availW / cols;
    const maxCardW = !layout.phone && skillActs.length <= 2 ? 320 : rawCardW;
    const cardW = Math.min(rawCardW, maxCardW);
    const totalCardsW = cardW * cols + gap * (cols - 1);
    const cardsStartX = layout.phone ? (cb.x + innerPad) : (cb.x + Math.round((cb.w - totalCardsW) / 2));
    const cardH = (cb.h - headH - innerPad * 2 - gap * (rows - 1)) / rows;

    // Subtle natural fan angles for desktop playing cards
    const fanAngles = skillActs.length === 4 ? [-1.5, -0.5, 0.5, 1.5]
      : skillActs.length === 3 ? [-1.2, 0, 1.2]
        : skillActs.length === 2 ? [-1.0, 1.0]
          : [0];
    const fanDrop = skillActs.length === 4 ? [3, 0, 0, 3]
      : skillActs.length === 3 ? [2, 0, 2]
        : [0, 0];

    skillActs.forEach((act, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = Math.round(cardsStartX + col * (cardW + gap));
      const y = Math.round(cb.y + headH + innerPad + row * (cardH + gap));
      const hint = cardFooterInfo(S, act.id, recId);
      const isRec = hintActive && act.id === recId;
      const baseCost = window.GAME_RULES.config.baseCosts[act.id] ?? 0;
      const discounted = act.cost > 0 && act.cost < baseCost;
      const hot = act.cost > 0 && S.tokens + act.cost > S.smartZoneLimit;
      const meta = CARD_META[act.id] || { suit: 'flow', tag: 'СКИЛЛ', icon: 'spark' };
      const isRetroCard = act.id === 'retro-a' || act.id === 'retro-b';
      const retroUp = isRetroCard ? retroChoiceUpgrade(S, act.id) : null;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ga-button playing-card suit-${meta.suit}` + (hot ? ' risk' : '') + (isRec ? ' hinted' : '');
      btn.setAttribute('data-ga-action', act.id);
      btn.setAttribute('data-ga-world-object', act.id);
      if (isRec) btn.setAttribute('data-primary', '');
      btn.style.left = `${x}px`;
      btn.style.top = `${y}px`;
      btn.style.width = `${Math.round(cardW)}px`;
      btn.style.height = `${Math.round(cardH)}px`;
      if (!layout.phone) {
        btn.style.setProperty('--card-rot', `${fanAngles[idx] || 0}deg`);
        btn.style.setProperty('--card-y', `${fanDrop[idx] || 0}px`);
      }

      // 1. Suit Banner with Emblem Icon + Suit Tag + Corner Cost Gem
      const banner = setNode(btn, 'div', 'c-banner');
      const suitLeft = setNode(banner, 'div', 'c-suit-left');
      const iconWrap = setNode(suitLeft, 'span', 'c-emblem');
      iconWrap.innerHTML = makeCardSvg(meta.icon);
      const suitTagText = act.id === 'research' ? `ФОН · ${act.cost}k` : meta.tag;
      setNode(suitLeft, 'span', 'c-suit-tag', suitTagText);

      if (act.cost > 0) {
        const pill = setNode(banner, 'span', 'c-cost' + (hot ? ' hot' : discounted ? ' disc' : ''), `${act.cost}k`);
        pill.title = discounted ? `Скидка с ${baseCost}k` : `Расход Smart Zone: ${act.cost}k`;
      } else if (isRetroCard || act.id === 'wait-what') {
        setNode(banner, 'span', 'c-cost free', '0k');
      }

      // 2. Title Plate
      const titlePlate = setNode(btn, 'div', 'c-title-plate');
      if (isRetroCard && retroUp) {
        setNode(titlePlate, 'div', 'c-cmd', retroUp.name);
        setNode(titlePlate, 'div', 'c-ru', '/retro · постоянный чип');
      } else {
        setNode(titlePlate, 'div', 'c-cmd', t(`act_${act.id}_cmd`));
        setNode(titlePlate, 'div', 'c-ru', t(`act_${act.id}_ru`));
      }

      // 3. Inset Rule Box (ВХ → ВЫХ or /retro perk description)
      const io = setNode(btn, 'div', 'c-io');
      if (isRetroCard && retroUp) {
        setNode(io, 'div', 'c-retro-effect', retroUp.effect);
      } else {
        const inRow = setNode(io, 'div', 'io-line');
        setNode(inRow, 'span', 'io-badge', 'ВХ');
        setNode(inRow, 'span', 'io-val', t(`act_${act.id}_in`));
        const outRow = setNode(io, 'div', 'io-line');
        setNode(outRow, 'span', 'io-badge out', 'ВЫХ');
        const outText = act.id === 'wait-what'
          ? `ясность −${S.repo.retroChips.includes('glossary-lint') ? 26 : 18}k`
          : act.id === 'research'
            ? `досье .md (${act.cost}k!)`
            : t(`act_${act.id}_out`);
        setNode(outRow, 'span', 'io-val', outText);
      }

      // 4. Card Footer Rail (special badge + corner card index 1-4)
      if (hint || !layout.phone) {
        const foot = setNode(btn, 'div', 'c-foot' + (!hint ? ' hk-only' : ''));
        if (hint) {
          const statusCls = hint.tone === 'go' ? 'foot-go' : hint.tone === 'warn' ? 'foot-warn' : hint.tone === 'ok' ? 'foot-ok' : 'foot-neutral';
          const footEl = setNode(foot, 'span', statusCls, hint.text);
          if (isRec) footEl.setAttribute('data-ga-prompt', act.id);
        }
        if (!layout.phone) setNode(foot, 'span', 'hk-pill', String(idx + 1));
      }

      btn.addEventListener('click', () => stepAction(act.id, btn));
      ui.objects.append(btn);
    });

    // Phase Boundary Switches (fixed ergonomic height — never stretched to giant voids!)
    const pCols = layout.phone ? Math.min(3, Math.max(1, phaseActs.length)) : 1;
    const pGap = layout.phone ? 6 : 8;
    const pW = (pb.w - innerPad * 2 - pGap * (pCols - 1)) / pCols;
    const maxSwitchH = layout.phone ? 46 : 54;
    const naturalPH = layout.phone
      ? maxSwitchH
      : Math.min(maxSwitchH, Math.max(44, (pb.h - headH - innerPad * 2 - pGap * Math.max(0, phaseActs.length - 1)) / Math.max(1, phaseActs.length)));
    const hotkeys = { handoff: 'H', compact: 'K', clear: 'C' };

    phaseActs.forEach((act, idx) => {
      const col = idx % pCols;
      const row = Math.floor(idx / pCols);
      const x = Math.round(pb.x + innerPad + col * (pW + pGap));
      const y = Math.round(pb.y + headH + innerPad + row * (naturalPH + pGap));
      const isRec = hintActive && act.id === recId;
      const compactPct = S.repo.retroChips.includes('compact-tuning') ? '−70%' : '−58%';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ga-button phase-switch' + (isRec ? ' hinted' : '');
      btn.setAttribute('data-ga-action', act.id);
      btn.setAttribute('data-ga-world-object', act.id);
      if (isRec) btn.setAttribute('data-primary', '');
      btn.style.left = `${x}px`;
      btn.style.top = `${y}px`;
      btn.style.width = `${Math.round(pW)}px`;
      btn.style.height = `${Math.round(naturalPH)}px`;

      const leftWrap = setNode(btn, 'div', 'p-left');
      setNode(leftWrap, 'span', 'p-glyph', PHASE_ICON[act.id] || '•');
      const labels = setNode(leftWrap, 'div', 'p-labels');
      setNode(labels, 'div', 'c-cmd', t(`act_${act.id}_cmd`));
      const ruSub = act.id === 'compact'
        ? `Сжать (${compactPct})`
        : (m.retroWindow && act.id === 'clear' ? 'Пропустить ретро' : t(`act_${act.id}_ru`));
      setNode(labels, 'div', 'c-ru', ruSub);
      if (!layout.phone || isRec) {
        const tagEl = setNode(btn, 'span', 'hk-pill', isRec ? `${hotkeys[act.id]} · СОВЕТ` : hotkeys[act.id]);
        if (isRec) tagEl.setAttribute('data-ga-prompt', act.id);
      }

      btn.addEventListener('click', () => stepAction(act.id, btn));
      ui.objects.append(btn);
    });
  }

  // Modal & End screen layering: hide #end temporarily while #guide / #levels-modal / #menu is open!
  const shouldShowEnd = st !== 'playing' && activeModal === null;
  if (st !== 'playing') {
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

    const savedCamp = loadSavedCampaign();
    const showNext = isPracticeWin && m.num < totalCamp;
    const showRetry = st === 'lost' && (S.stage > 0 || S.practiceMode);
    const showResumeCamp = Boolean(S.practiceMode && savedCamp);

    ui.nextLevelBtn.hidden = !showNext;
    ui.retryLevelBtn.hidden = !showRetry;
    ui.endResumeCampaignBtn.hidden = !showResumeCamp;
    if (showResumeCamp) {
      ui.endResumeCampaignBtn.textContent = t('resumeCampaignBtn', { n: savedCamp.state.mission.num });
    }
    ui.nextLevelBtn.removeAttribute('data-primary');
    ui.retryLevelBtn.removeAttribute('data-primary');
    ui.endResumeCampaignBtn.removeAttribute('data-primary');
    ui.restartBtn.removeAttribute('data-primary');

    if (showNext) {
      ui.nextLevelBtn.textContent = t('nextLevelBtn', { n: m.num + 1 });
      ui.nextLevelBtn.setAttribute('data-primary', '');
    } else if (showRetry) {
      ui.retryLevelBtn.textContent = t('retryLevel', { n: m.num });
      ui.retryLevelBtn.setAttribute('data-primary', '');
    } else if (showResumeCamp) {
      ui.endResumeCampaignBtn.setAttribute('data-primary', '');
    } else {
      ui.restartBtn.setAttribute('data-primary', '');
    }

    ui.tally.replaceChildren();
    const maxChips = (window.GAME_RULES.config.retroUpgrades || []).length || 10;
    const stats = [
      [S.practiceMode ? 'Тренировка' : 'Уровни', S.practiceMode ? `Ур. ${m.num}/${totalCamp}` : `${S.stagesCleared}/${S.totalStages}`],
      ['Очки', String(S.score)],
      ['Чипы /retro', `${S.repo.retroChips.length}/${maxChips}`],
      ['Подсказки', String(hintsUsed)],
    ];
    for (const [k, v] of stats) {
      const box = setNode(ui.tally, 'div', 'tally-item');
      setNode(box, 'strong', '', v);
      box.append(k);
    }
  }
  ui.end.hidden = !shouldShowEnd;
  if (shouldShowEnd && !endWasVisible) {
    const primaryEnd = ui.end.querySelector('button[data-primary]:not([hidden]), button:not([hidden])');
    if (primaryEnd) primaryEnd.focus();
  }
  endWasVisible = shouldShowEnd;

  ui.menu.hidden = activeModal !== 'pause';
  ui.guide.hidden = activeModal !== 'guide';
  ui.levelsModal.hidden = activeModal !== 'levels';
  if (activeModal === 'levels') renderLevelsModal(S);

  const modalOpen = activeModal !== null;
  ui.objects.inert = modalOpen || shouldShowEnd;
  ui.mast.querySelector('#settings').inert = modalOpen;
  ui.stageBadge.inert = modalOpen;
  syncAudioMood();
}

// Drawing helpers (Bold Comic tokens)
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

  ctx.fillStyle = palette.ink;
  ctx.fillRect(-20, -11, 44, 28);
  ctx.fillStyle = mood === 'hot' ? palette.danger : mood === 'happy' ? palette.success : palette.accent;
  ctx.fillRect(-23, -14, 44, 28);
  ctx.lineWidth = 3;
  ctx.strokeStyle = palette.ink;
  ctx.strokeRect(-23, -14, 44, 28);

  ctx.fillStyle = palette.surface;
  ctx.fillRect(-16, -8, 30, 14);
  ctx.lineWidth = 2;
  ctx.strokeRect(-16, -8, 30, 14);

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
    for (const ex of [-7, 5]) {
      ctx.beginPath();
      ctx.arc(ex, 1, 3.6, Math.PI, 0);
      ctx.stroke();
    }
  } else if (mood === 'sweat') {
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
      if (anim.trail.length === 0 || Math.hypot(anim.robotX - anim.trail[anim.trail.length - 1].x, anim.robotY - anim.trail[anim.trail.length - 1].y) > 16) {
        anim.trail.push({ x: anim.robotX, y: anim.robotY, age: 0 });
        if (anim.trail.length > 4) anim.trail.shift();
      }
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

    if (S.tokens >= 105 && st === 'playing') {
      anim.steamTimer += dt;
      if (anim.steamTimer > 260) {
        anim.steamTimer = 0;
        anim.particles.push({
          x: anim.robotX + (Math.random() - 0.5) * 18,
          y: anim.robotY - 24,
          vx: (Math.random() - 0.5) * 26,
          vy: -42 - Math.random() * 25,
          size: 7 + Math.random() * 4,
          color: palette['on-accent'],
          life: 0, maxLife: 560,
          rot: 0, vrot: 1, shape: 'circle',
        });
      }
    }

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
  drawComicBox(stageBox.x, stageBox.y, stageBox.w, stageBox.h, palette.cream, palette.ink, 5, 3);
  ctx.save();
  ctx.beginPath();
  ctx.rect(stageBox.x + 2, stageBox.y + 2, stageBox.w - 4, stageBox.h - 4);
  ctx.clip();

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

  if (S.tokens >= 120 && st === 'playing') {
    ctx.save();
    const heatAlpha = reducedMotion.matches ? 0.12 : 0.08 + Math.sin(anim.t * 0.008) * 0.05;
    ctx.strokeStyle = palette.danger;
    ctx.globalAlpha = heatAlpha + 0.18;
    ctx.lineWidth = 10;
    ctx.strokeRect(stageBox.x + 5, stageBox.y + 5, stageBox.w - 10, stageBox.h - 10);
    ctx.restore();
  }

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

  // 3. Rotating comic starburst behind active node
  const targetNode = resolveNode(S, burstNodeId);
  const burstRot = reducedMotion.matches ? 0 : anim.t * 0.00045;
  const burstPulse = reducedMotion.matches ? 1 : 1 + Math.sin(anim.t * 0.0045) * 0.05;
  drawStarburst(
    targetNode.x,
    targetNode.y,
    (phone ? 52 : 88) * burstPulse,
    (phone ? 35 : 60) * burstPulse,
    10,
    burstRot,
    palette.surface,
    palette.ink
  );

  // 4. Adaptive connectors between active pipeline nodes
  if (!m.multiTicket) {
    drawConnector(nodes.setup.x + nodes.setup.w / 2, nodes.setup.y, nodes.glossary.x - nodes.glossary.w / 2, nodes.glossary.y, targetId === 'glossary', S.repo.configured);
    drawConnector(nodes.glossary.x + nodes.glossary.w / 2, nodes.glossary.y, nodes.build.x - nodes.build.w / 2, nodes.build.y, targetId === 'build', !window.GAME_RULES.hasOpenWork(S));
    if (!phone && nodes.retro) {
      drawConnector(nodes.build.x + nodes.build.w / 2, nodes.build.y, nodes.retro.x - nodes.retro.w / 2, nodes.retro.y, targetId === 'retro', m.prMerged);
    }
  } else if (!phone) {
    drawConnector(nodes.setup.x + nodes.setup.w / 2, nodes.setup.y, nodes.glossary.x - nodes.glossary.w / 2, nodes.glossary.y, targetId === 'glossary', S.repo.configured);
    if (m.uiFog && nodes.prototype) {
      drawConnector(nodes.glossary.x, nodes.glossary.y - nodes.glossary.h / 2, nodes.glossary.x, nodes.prototype.y, targetId === 'prototype', m.prototyped);
      drawConnector(nodes.glossary.x, nodes.prototype.y, nodes.prototype.x - nodes.prototype.w / 2, nodes.prototype.y, targetId === 'prototype', m.prototyped);
      drawConnector(nodes.prototype.x + nodes.prototype.w / 2, nodes.prototype.y, nodes.spec.x, nodes.prototype.y, targetId === 'prototype' && m.prototyped && !m.prototypeReturned, m.prototypeReturned, !m.prototypeReturned);
      drawConnector(nodes.spec.x, nodes.prototype.y, nodes.spec.x, nodes.spec.y - nodes.spec.h / 2, targetId === 'prototype' && m.prototyped && !m.prototypeReturned, m.prototypeReturned, !m.prototypeReturned);
    }
    drawConnector(nodes.glossary.x + nodes.glossary.w / 2, nodes.glossary.y, nodes.spec.x - nodes.spec.w / 2, nodes.spec.y, targetId === 'spec', m.grilled && (!m.uiFog || m.prototypeReturned), m.uiFog && !m.prototypeReturned);
    drawConnector(nodes.spec.x + nodes.spec.w / 2, nodes.spec.y, nodes.tickets.x - nodes.tickets.w / 2, nodes.tickets.y, targetId === 'tickets', m.specDone);
    drawConnector(nodes.tickets.x + nodes.tickets.w / 2, nodes.tickets.y, nodes.build.x - nodes.build.w / 2, nodes.build.y, targetId === 'build', m.ticketsDone);
    if (nodes.retro) {
      drawConnector(nodes.build.x + nodes.build.w / 2, nodes.build.y, nodes.retro.x - nodes.retro.w / 2, nodes.retro.y, targetId === 'retro', m.prMerged);
    }
  } else {
    drawConnector(nodes.setup.x + nodes.setup.w / 2, nodes.setup.y, nodes.glossary.x - nodes.glossary.w / 2, nodes.glossary.y, targetId === 'glossary', S.repo.configured);
    if (m.uiFog && nodes.prototype) {
      drawConnector(nodes.glossary.x + nodes.glossary.w / 2, nodes.glossary.y, nodes.prototype.x - nodes.prototype.w / 2, nodes.prototype.y, targetId === 'prototype', m.prototyped);
    }
    drawConnector(nodes.spec.x + nodes.spec.w / 2, nodes.spec.y, nodes.tickets.x - nodes.tickets.w / 2, nodes.tickets.y, targetId === 'tickets', m.specDone);
    drawConnector(nodes.tickets.x + nodes.tickets.w / 2, nodes.tickets.y, nodes.build.x - nodes.build.w / 2, nodes.build.y, targetId === 'build', m.ticketsDone);
  }

  // 5. Shockwave rings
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

  // 6. Active pipeline nodes (never show fake SPEC/TICKETS on single-ticket levels!)
  const nodeDone = {
    setup: S.repo.configured,
    glossary: m.grilled && S.repo.glossary,
    prototype: m.uiFog ? (m.prototyped && m.prototypeReturned) : false,
    spec: m.specDone,
    tickets: m.ticketsDone,
    build: m.prMerged,
    retro: S.repo.retroChips.length > 0 && !m.retroWindow,
  };

  const mainOrder = activePipelineOrder(S, phone);
  for (const id of mainOrder) {
    const n = nodes[id];
    if (!n) continue;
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
    drawComicBox(-n.w / 2, -n.h / 2, n.w, n.h, fill, palette.ink, isTarget ? 5 : 3.5, isTarget ? 3.5 : 2.5);

    if (isTarget) {
      const rw = phone ? 80 : 102;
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
    ctx.font = `900 ${phone ? 9.5 : 12}px system-ui, sans-serif`;
    ctx.fillStyle = done && id !== 'glossary' ? palette.surface : (done ? palette.success : palette.ink);
    ctx.fillText((done ? '✓ ' : '') + n.label, 0, -(id === 'build' && !phone ? 26 : 6));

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
      ctx.font = `700 ${phone ? 8.5 : 10.5}px "IBM Plex Mono", monospace`;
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

  // 7. Dynamic obstacle badges (includes uiFog, never shows fake placeholders!)
  const { slots: obsSlots } = getObstacleSlots(S);
  for (const o of obsSlots) {
    const active = o.flag && !o.done;
    const done = o.flag && o.done;
    const fill = active ? palette.danger : done ? palette.success : palette.surface;
    const pulseW = active && !reducedMotion.matches ? Math.sin(anim.t * 0.008) * 1.8 : 0;
    drawComicBox(o.x - o.w / 2 - pulseW, o.y - o.h / 2, o.w + pulseW * 2, o.h, fill, palette.ink, 2.5, 2);
    const useShort = phone || obsSlots.length >= 4;
    const revealCmd = done || (hintActive && targetId === o.id);
    const labelText = revealCmd
      ? (useShort ? o.shortDone : o.doneLabel)
      : (useShort ? o.shortSymptom : o.symptom);
    ctx.font = `800 ${phone ? 9 : (obsSlots.length >= 5 ? 10 : 11)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = active || done ? palette['on-accent'] : palette.ink;
    ctx.fillText((done ? '✓ ' : active ? '⚠ ' : '') + labelText, o.x, o.y + 3.5);
  }

  // 8. Signature ceremony overlays
  if (!reducedMotion.matches) {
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

    // /handoff flying envelope — flies Glossary -> Prototype on 'out' and Prototype -> Spec on 'back'!
    if (anim.handoffElapsed < 500 && nodes.prototype) {
      const u = anim.handoffElapsed / 500;
      const fromN = anim.handoffDir === 'back' ? nodes.prototype : nodes.glossary;
      const toN = anim.handoffDir === 'back' ? (nodes.spec || nodes.glossary) : nodes.prototype;
      const ex = fromN.x + (toN.x - fromN.x) * u;
      const ey = fromN.y + (toN.y - fromN.y) * u - Math.sin(u * Math.PI) * 32;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate((u - 0.5) * 0.35);
      drawComicBox(-18, -12, 36, 24, palette.surface, palette.ink, 3, 2.2);
      ctx.beginPath();
      ctx.moveTo(-18, -12); ctx.lineTo(0, 2); ctx.lineTo(18, -12);
      ctx.stroke();
      ctx.restore();
    }

    if (anim.retroFlyElapsed < 620 && nodes.retro) {
      const u = anim.retroFlyElapsed / 620;
      const rN = nodes.retro;
      const rx = rN.x + (stageBox.x + stageBox.w * 0.72 - rN.x) * u;
      const ry = rN.y + (stageBox.y + 8 - rN.y) * u;
      drawStarShape(rx, ry, 16 * (1 - u * 0.3), u * 5, palette.success);
    }

    if (anim.cascadeElapsed < 1550 && !phone && nodes.build) {
      const tN = nodes.tickets || nodes.glossary;
      const bN = nodes.build;
      const u = Math.min(1, anim.cascadeElapsed / 820);
      if (anim.cascadeCount >= 3 && u < 1) {
        for (let si = -1; si <= 1; si++) {
          const sx2 = tN.x + (bN.x - tN.x) * u;
          const sy2 = tN.y + si * 36 * Math.sin(u * Math.PI);
          drawRobot(sx2, sy2, 'happy', 0.62, 0.62);
        }
      }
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

  // 9. Robot Mascot
  const bob = reducedMotion.matches ? 0 : Math.sin(anim.t * 0.0055) * (phone ? 2.5 : 4);
  const mood = S.tokens > S.smartZoneLimit || (!S.ok && anim.stampElapsed < 900)
    ? 'hot'
    : S.tokens >= 105
      ? 'sweat'
      : anim.happyElapsed < 900 && S.ok
        ? 'happy'
        : 'idle';

  const baseScale = phone ? 0.68 : 1;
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

  // 10. Comic popups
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

  // 11. Particles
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
    ctx.translate(stageBox.x + stageBox.w * 0.52, stageBox.y + (phone ? 26 : 54));
    ctx.rotate(-0.05);
    ctx.scale(scale, scale);
    ctx.font = `900 ${phone ? 13.5 : 22}px system-ui, sans-serif`;
    const tw = ctx.measureText(anim.stampText).width + 24;
    drawComicBox(-tw / 2, -16, tw, phone ? 28 : 34, anim.stampOk ? palette.success : palette.danger, palette.ink, 4, 3);
    ctx.textAlign = 'center';
    ctx.fillStyle = palette['on-accent'];
    ctx.fillText(anim.stampText, 0, phone ? 4 : 6);
    ctx.restore();
  }

  ctx.restore(); // end stage clip

  // 13. Paint bottom comic deck trays ONLY (playing cards render their own rich rounded TCG chrome in DOM!)
  drawComicBox(cardsBox.x, cardsBox.y, cardsBox.w, cardsBox.h, palette.surface, palette.ink, 3, 2);
  ctx.font = `900 ${phone ? 10 : 12}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.ink;
  const handTitle = m.retroWindow ? t('retroHandHeading') : t('handHeading');
  ctx.fillText(handTitle.toUpperCase(), cardsBox.x + 10, cardsBox.y + (phone ? 15 : 20));

  drawComicBox(phaseBox.x, phaseBox.y, phaseBox.w, phaseBox.h, palette.surface, palette.ink, 3, 2);
  ctx.fillStyle = palette.ink;
  ctx.fillText(t('phaseHeading').toUpperCase(), phaseBox.x + 10, phaseBox.y + (phone ? 15 : 20));

  // 14. Flying card-chip projectile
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
    anim.stampText = '';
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
ui.resumeCampaignBtn.addEventListener('click', () => { soundEngine.playClick(); resumeSavedCampaign(); });
ui.startCampaignBtn.addEventListener('click', () => { soundEngine.playClick(); startFreshCampaign((kernel.S ? kernel.S.seed : initialSeed) + 1); });
ui.endResumeCampaignBtn.addEventListener('click', () => { soundEngine.playClick(); resumeSavedCampaign(); });
ui.menuLevelsBtn.addEventListener('click', () => { soundEngine.playClick(); setModal('levels'); });
ui.nextLevelBtn.addEventListener('click', () => {
  soundEngine.playClick();
  jumpToLevel(kernel.S.stage + 1, kernel.S.seed + 1);
});
ui.retryLevelBtn.addEventListener('click', () => {
  soundEngine.playClick();
  hintsUsed = 0;
  if (!kernel.S.practiceMode && levelEntrySnapshot) {
    G.restore(levelEntrySnapshot);
    persistCampaign();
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
ui.resetBtn.addEventListener('click', () => { soundEngine.playClick(); startFreshCampaign(kernel.S.seed + 1); });
ui.restartBtn.addEventListener('click', () => { soundEngine.playClick(); startFreshCampaign(kernel.S.seed + 1); });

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
    if (G.status() !== 'playing' || activeModal === 'pause') { startFreshCampaign(kernel.S.seed + 1); return; }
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
  }
});

async function boot() {
  const res = await fetch('i18n/ru.json');
  dict = await res.json();
  G.reset(initialSeed);
  const startLvl = Number(query.get('level'));
  if (Number.isInteger(startLvl) && startLvl >= 2 && startLvl <= (window.GAME_RULES.config.levels || []).length) {
    jumpToLevel(startLvl - 1, initialSeed);
  } else if (!hasSeedParam && !query.has('level')) {
    // Auto-resume saved campaign progress for returning players (never interferes with ?seed= test runs)
    resumeSavedCampaign();
  }
  syncDOM();
  renderCanvas(performance.now());
  window.__GA_READY__ = true;
  if (performance.mark) performance.mark('ga:first-playable-frame');
  requestAnimationFrame(loop);
}

boot();
