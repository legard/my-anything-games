// Pure deterministic rules engine for «Скилл-Гриль» (Skill Grill) — Round 06.
// Zero DOM dependencies — runs identically in browser (ES module + window.GAME_RULES) and Node.

import {
  ACTS,
  CAST_EMOTIONS,
  COMIC_STRIPS,
  DAILY_MODIFIERS,
  DENIS_HACKS,
  DOMAINS,
  EPILOGUE_ARCHETYPES,
  EPILOGUE_TEAM_FATES,
  LENA_CAPRICES,
  MID_STAGE_EVENTS,
  PERSONAS,
  RUN_NODE_TYPES,
  SCENARIO_POOL,
  STAGE_SLOTS,
  TROPHIES,
  buildCampaignQueue,
  buildDailyQueue,
  buildRunBossNode,
  buildRunDayFork,
  buildRunNodeMission,
  buildVariedEnvQueue,
  computeEpilogueArchetype,
  dateToDailySeed,
  getDailyDayNumber,
  getDailyInfo,
  getOvertimeDayLabel,
  getOvertimeSmartMax,
} from './scenarios.js';
import {
  CODEX_CATEGORIES,
  PHASE_BOUNDARY_TREE,
  SKILL_CODEX,
  buildAgentsMdSnippet,
  buildTomorrowPlan,
} from './codex.js';
import {
  formatBranches,
  formatHours,
  formatTickets,
  formatTokens,
} from './i18n/plural.js';

export {
  CODEX_CATEGORIES,
  DAILY_MODIFIERS,
  DENIS_HACKS,
  EPILOGUE_TEAM_FATES,
  LENA_CAPRICES,
  PERSONAS,
  PHASE_BOUNDARY_TREE,
  SKILL_CODEX,
  TROPHIES,
  buildAgentsMdSnippet,
  buildTomorrowPlan,
  dateToDailySeed,
  getDailyDayNumber,
  getDailyInfo,
  getOvertimeDayLabel,
  getOvertimeSmartMax,
};

export const ZONE_THRESHOLDS = {
  SMART_MAX: 100,
  RISK_MAX: 145,
  DUMB_START: 146,
  HARD_CAP: 172,
};

export const SMART_ZONE_LIMIT = ZONE_THRESHOLDS.RISK_MAX;

// Tracker skills requiring /setup-matt-pocock-skills (docs/agents + tracker config).
export const TRACKER_SKILLS = new Set([
  'to-spec',
  'to-tickets',
  'triage',
  'wayfinder',
  'implement-spec',
]);

// Complete metadata for every skill card, phase-boundary control, and Round 06 run/event action.
export const SKILLS = {
  setup: {
    id: 'setup',
    cmd: '/setup-matt-pocock-skills',
    shortCmd: '/setup',
    label: 'Настройка репо',
    group: 'skill',
    suit: 'flow',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 12,
    hours: 1,
    dilemma: null,
  },
  grill: {
    id: 'grill',
    cmd: '/grill-with-docs',
    shortCmd: '/grill-with-docs',
    label: 'Прожарка + доки',
    group: 'skill',
    suit: 'flow',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 22,
    hours: 2,
    dilemma: 'grill-vs-docs',
  },
  'grill-me': {
    id: 'grill-me',
    cmd: '/grill-me',
    shortCmd: '/grill-me',
    label: 'Быстрая прожарка',
    group: 'skill',
    suit: 'flow',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 14,
    hours: 1,
    dilemma: 'grill-vs-docs',
  },
  'to-spec': {
    id: 'to-spec',
    cmd: '/to-spec',
    shortCmd: '/to-spec',
    label: 'Спека и швы',
    group: 'skill',
    suit: 'flow',
    modelInvoked: false,
    requiresSetup: true,
    baseTokens: 24,
    hours: 1,
    dilemma: null,
  },
  'to-tickets': {
    id: 'to-tickets',
    cmd: '/to-tickets',
    shortCmd: '/to-tickets',
    label: 'Граф тикетов',
    group: 'skill',
    suit: 'flow',
    modelInvoked: false,
    requiresSetup: true,
    baseTokens: 22,
    hours: 1,
    dilemma: null,
  },
  implement: {
    id: 'implement',
    cmd: '/implement',
    shortCmd: '/implement',
    label: 'Сборка по тикету',
    group: 'skill',
    suit: 'build',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 24,
    hours: 1,
    dilemma: 'serial-vs-parallel',
  },
  'implement-spec': {
    id: 'implement-spec',
    cmd: '/implement-spec',
    shortCmd: '/implement-spec',
    label: 'Веер субагентов',
    group: 'skill',
    suit: 'build',
    modelInvoked: false,
    requiresSetup: true,
    baseTokens: 18,
    hours: 1,
    dilemma: 'serial-vs-parallel',
  },
  triage: {
    id: 'triage',
    cmd: '/triage',
    shortCmd: '/triage',
    label: 'Разбор завала',
    group: 'skill',
    suit: 'rescue',
    modelInvoked: false,
    requiresSetup: true,
    baseTokens: 16,
    hours: 1,
    dilemma: null,
  },
  diagnose: {
    id: 'diagnose',
    cmd: '/diagnosing-bugs',
    shortCmd: '/diagnosing-bugs',
    label: 'Цикл фикса бага',
    group: 'skill',
    suit: 'rescue',
    modelInvoked: true,
    requiresSetup: false,
    baseTokens: 24,
    hours: 2,
    dilemma: null,
  },
  arch: {
    id: 'arch',
    cmd: '/improve-codebase-architecture',
    shortCmd: '/improve-codebase-architecture',
    label: 'Обзор архитектуры',
    group: 'skill',
    suit: 'health',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 20,
    hours: 1,
    dilemma: 'debt-vs-speed',
  },
  research: {
    id: 'research',
    cmd: '/research',
    shortCmd: '/research',
    label: 'Фоновая разведка',
    group: 'skill',
    suit: 'rescue',
    modelInvoked: true,
    requiresSetup: false,
    baseTokens: 8,
    hours: 1,
    dilemma: null,
  },
  prototype: {
    id: 'prototype',
    cmd: '/prototype',
    shortCmd: '/prototype',
    label: 'Макет на ветке',
    group: 'skill',
    suit: 'detour',
    modelInvoked: true,
    requiresSetup: false,
    baseTokens: 20,
    hours: 1,
    dilemma: null,
  },
  questionnaire: {
    id: 'questionnaire',
    cmd: '/to-questionnaire',
    shortCmd: '/to-questionnaire',
    label: 'Анкета коллеге',
    group: 'skill',
    suit: 'detour',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 14,
    hours: 1,
    dilemma: null,
  },
  wizard: {
    id: 'wizard',
    cmd: '/wizard',
    shortCmd: '/wizard',
    label: 'Мастер настройки',
    group: 'skill',
    suit: 'detour',
    modelInvoked: true,
    requiresSetup: false,
    baseTokens: 14,
    hours: 1,
    dilemma: null,
  },
  'wait-what': {
    id: 'wait-what',
    cmd: '/wait-what',
    shortCmd: '/wait-what',
    label: 'Простой пересказ',
    group: 'skill',
    suit: 'rescue',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 6,
    hours: 1,
    dilemma: null,
  },
  wayfinder: {
    id: 'wayfinder',
    cmd: '/wayfinder',
    shortCmd: '/wayfinder',
    label: 'Карта развилок',
    group: 'skill',
    suit: 'detour',
    modelInvoked: false,
    requiresSetup: true,
    baseTokens: 18,
    hours: 1,
    dilemma: null,
  },
  clear: {
    id: 'clear',
    cmd: '/clear',
    shortCmd: '/clear',
    label: 'Очистить стек',
    group: 'boundary',
    suit: 'boundary',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 1,
    dilemma: 'risk-vs-clear',
  },
  handoff: {
    id: 'handoff',
    cmd: '/handoff',
    shortCmd: '/handoff',
    label: 'Передача файла',
    group: 'boundary',
    suit: 'boundary',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 1,
    dilemma: null,
  },
  subagent: {
    id: 'subagent',
    cmd: 'Subagent',
    shortCmd: 'Subagent',
    label: 'Вынести в субагент',
    group: 'boundary',
    suit: 'boundary',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 4, // Unified +4k across button, tooltip, and rules!
    hours: 1,
    dilemma: 'risk-vs-clear',
  },
  compact: {
    id: 'compact',
    cmd: '/compact',
    shortCmd: '/compact',
    label: 'Сжать в пересказ',
    group: 'boundary',
    suit: 'boundary',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 1,
    dilemma: 'risk-vs-clear',
  },
  'retro-a': {
    id: 'retro-a',
    cmd: '/retro',
    shortCmd: '/retro (А)',
    label: 'Улучшить среду (А)',
    group: 'retro',
    suit: 'retro',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  'retro-b': {
    id: 'retro-b',
    cmd: '/retro',
    shortCmd: '/retro (Б)',
    label: 'Улучшить среду (Б)',
    group: 'retro',
    suit: 'retro',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  'retro-c': {
    id: 'retro-c',
    cmd: '/retro',
    shortCmd: '/retro (В)',
    label: 'Улучшить среду (В)',
    group: 'retro',
    suit: 'retro',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  'retro-salvage-hours': {
    id: 'retro-salvage-hours',
    cmd: '/retro (утиль +2 ч)',
    shortCmd: 'Утилизировать (+2 ч)',
    label: 'Обменять чип на +2 ч',
    group: 'retro',
    suit: 'retro',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  'retro-salvage-heal': {
    id: 'retro-salvage-heal',
    cmd: '/retro (утиль +15% HP)',
    shortCmd: 'Утилизировать (+15% HP)',
    label: 'Обменять чип на +15% HP',
    group: 'retro',
    suit: 'retro',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  denis_hack: {
    id: 'denis_hack',
    cmd: 'Хак Дениса',
    shortCmd: 'Хак Дениса',
    label: 'Рискованный шорткат',
    group: 'hack',
    suit: 'build',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  'retro-log': {
    id: 'retro-log',
    cmd: '/retro (лог)',
    shortCmd: '/retro лог',
    label: 'Ретро по логу сессии',
    group: 'retro',
    suit: 'retro',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  review_fix: {
    id: 'review_fix',
    cmd: 'review_fix',
    shortCmd: 'Починить дефект',
    label: 'Починить за время',
    group: 'event',
    suit: 'rescue',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 1,
    dilemma: null,
  },
  review_push: {
    id: 'review_push',
    cmd: 'review_push',
    shortCmd: 'Пропихнуть PR',
    label: 'Пропихнуть с уроном репо',
    group: 'event',
    suit: 'build',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  choose_node_0: {
    id: 'choose_node_0',
    cmd: 'choose_node_0',
    shortCmd: 'Выбрать узел 1',
    label: 'Левая ветка карты',
    group: 'run_map',
    suit: 'flow',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  choose_node_1: {
    id: 'choose_node_1',
    cmd: 'choose_node_1',
    shortCmd: 'Выбрать узел 2',
    label: 'Правая ветка карты',
    group: 'run_map',
    suit: 'flow',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  finish_run: {
    id: 'finish_run',
    cmd: 'finish_run',
    shortCmd: 'Завершить забег',
    label: 'Зафиксировать рекорд',
    group: 'run_overtime',
    suit: 'flow',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  enter_overtime: {
    id: 'enter_overtime',
    cmd: 'enter_overtime',
    shortCmd: 'Пойти в Овертайм',
    label: 'Бесконечный Овертайм',
    group: 'run_overtime',
    suit: 'build',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 0,
    dilemma: null,
  },
  wait: {
    id: 'wait',
    cmd: 'wait',
    shortCmd: 'Пауза',
    label: 'Пропустить час',
    group: 'idle',
    suit: 'idle',
    modelInvoked: false,
    requiresSetup: false,
    baseTokens: 0,
    hours: 1,
    dilemma: null,
  },
};

export const DILEMMAS = {
  'grill-vs-docs': {
    id: 'grill-vs-docs',
    title: 'Стек сейчас или Полка на неделю',
    left: 'grill-me',
    right: 'grill',
    summary: '/grill-me быстрее и дешевле, но сгорит при /clear; /grill-with-docs кладёт GLOSSARY.md на Полку.',
  },
  'risk-vs-clear': {
    id: 'risk-vs-clear',
    title: 'Риск в жёлтой зоне vs очистка',
    left: 'compact',
    right: 'clear',
    summary: 'Можно рискнуть в Зоне риска и сэкономить час, либо сбросить Стек через /clear или сжать через /compact.',
  },
  'debt-vs-speed': {
    id: 'debt-vs-speed',
    title: 'Снять техдолг или пробить фичу',
    left: 'arch',
    right: 'implement',
    summary: 'Обзор /improve-codebase-architecture + поток снимут налог навсегда; проскок сэкономит часы, но аукнется.',
  },
  'serial-vs-parallel': {
    id: 'serial-vs-parallel',
    title: 'Поштучный /implement vs веер /implement-spec',
    left: 'implement',
    right: 'implement-spec',
    summary: 'Поштучный /implement с /clear надёжнее на хрупком репо; /implement-spec быстрее, но требует чёткой SPEC.',
  },
};

// Round 06: 10 Active /retro Synergies (rule-changing modules, zero invisible score bonuses).
export const RETRO_UPGRADES = [
  {
    id: 'tdd_seams',
    name: 'Швы /tdd',
    effect: '1 раз за этап страхует срыв сборки без потери Здоровья репо',
    rarity: 'common',
    perStageUses: 1,
    bark: { speaker: 'matt', emotion: 'approve', text: 'Швы /tdd удержали репо!' },
  },
  {
    id: 'double_review',
    name: 'Двойной /code-review',
    effect: 'Чистое ревью с GLOSSARY.md снимает 1 блок шума и режет риск ревью на −10%',
    rarity: 'rare',
    perStageUses: null,
    bark: { speaker: 'matt', emotion: 'approve', text: 'Двойное ревью: −10% риска и минус шум!' },
  },
  {
    id: 'subagent_pool',
    name: 'Пул субагентов',
    effect: 'Первый Subagent на этапе бесплатный (0 ч, 0k) и снимает самый тяжёлый блок шума',
    rarity: 'common',
    perStageUses: 1,
    bark: { speaker: 'bot', emotion: 'smart', text: 'Первый Subagent теперь за 0 ч!' },
  },
  {
    id: 'auto_wizard',
    name: 'Авто-/wizard',
    effect: 'Ручные стены и /wizard не тратят часов (0 ч)',
    rarity: 'common',
    perStageUses: null,
    bark: { speaker: 'bot', emotion: 'focus', text: 'Стены OAuth теперь за 0 ч!' },
  },
  {
    id: 'deep_modules',
    name: 'Глубокие модули /codebase-design',
    effect: 'Режет налог техдолга вдвое (+3k) и лечит репо (+3%) на входе',
    rarity: 'rare',
    perStageUses: null,
    bark: { speaker: 'matt', emotion: 'approve', text: 'Глубокие модули держат репо крепко.' },
  },
  {
    id: 'clean_pr',
    name: 'Чёткий /pr',
    effect: 'Чистый PR даёт +1 ч на следующий этап и +3% Здоровья репо',
    rarity: 'common',
    perStageUses: null,
    bark: { speaker: 'lena', emotion: 'happy', text: 'Чёткий PR — плюс час и здоровье!' },
  },
  {
    id: 'quick_clear',
    name: 'Быстрый /clear',
    effect: 'Первый /clear на этапе стоит 0 ч',
    rarity: 'common',
    perStageUses: 1,
    bark: { speaker: 'bot', emotion: 'smart', text: 'Мгновенный /clear за 0 часов!' },
  },
  {
    id: 'fresh_glossary',
    name: 'Свежий словарь',
    effect: 'GLOSSARY.md гасит первый жаргонный всплеск на этапе',
    rarity: 'rare',
    perStageUses: 1,
    bark: { speaker: 'matt', emotion: 'calm', text: 'Свежий словарь погасил жаргон!' },
  },
  {
    id: 'smart_compact',
    name: 'Умный /compact',
    effect: '/compact сжимает до 34% и режет риск возврата ревью вдвое',
    rarity: 'common',
    perStageUses: null,
    bark: { speaker: 'bot', emotion: 'focus', text: 'Умный /compact удержал детали!' },
  },
  {
    id: 'spec_fanout',
    name: 'Веер /implement-spec',
    effect: '−4k контекста и +2% Здоровья репо за чистую сборку',
    rarity: 'rare',
    perStageUses: null,
    bark: { speaker: 'bot', emotion: 'smart', text: 'Веер субагентов теперь ещё чище!' },
  },
  // Round 11 (Q1-A): 5 Cursed Trade-Off Chips (high upside + real cost!)
  {
    id: 'yolo_deploy',
    name: 'YOLO-деплой Дениса',
    effect: 'Ходы в Зоне риска стоят −4k и дают ×1.5 очков, но промахи бьют ×1.5 по репо',
    rarity: 'cursed',
    cursed: true,
    perStageUses: null,
    bark: { speaker: 'denis', emotion: 'cocky', text: 'Риск — дело благородное! Погнали!' },
  },
  {
    id: 'monorepo_steroids',
    name: 'Монорепо на стероидах',
    effect: '/implement-spec стоит 0 ч, но без GLOSSARY.md риск ревью удваивается',
    rarity: 'cursed',
    cursed: true,
    perStageUses: null,
    bark: { speaker: 'bot', emotion: 'focus', text: 'Веер за 0 ч — береги словарь!' },
  },
  {
    id: 'async_senior',
    name: 'Асинхронный Сеньор',
    effect: 'Subagent и /research за 0 ч, но Умная зона сжата до 85k',
    rarity: 'cursed',
    cursed: true,
    perStageUses: null,
    bark: { speaker: 'matt', emotion: 'explain', text: 'Разведка за 0 ч, но окно уже: 85k.' },
  },
  {
    id: 'iron_lint',
    name: 'Железный линт',
    effect: '0% риска возврата [Standards], но обычный /clear стоит 2 ч',
    rarity: 'cursed',
    cursed: true,
    perStageUses: null,
    bark: { speaker: 'matt', emotion: 'approve', text: 'Линт железный — чисть с умом.' },
  },
  {
    id: 'hotfix_gremlin',
    name: 'Ночной хотфиксер',
    effect: '+2 ч на старте каждого этапа, но +10k шума в стартовый Стек',
    rarity: 'cursed',
    cursed: true,
    perStageUses: null,
    bark: { speaker: 'lena', emotion: 'urgent', text: 'Плюс два часа, но чат шумнее!' },
  },
];

export const SYNERGIES = RETRO_UPGRADES;

// Progressive skill introduction by stage number (1..10), synced with design/levels.json.
export const INTRODUCES = {
  1: ['setup', 'grill', 'grill-me', 'to-spec', 'to-tickets', 'implement', 'implement-spec', 'clear'],
  2: ['triage'],
  3: ['diagnose', 'subagent'],
  4: ['handoff', 'prototype', 'compact'],
  5: ['research', 'wait-what'],
  6: ['arch'],
  7: ['wayfinder'],
  8: ['questionnaire', 'wizard'],
  9: [],
  10: [],
};

const SKILL_INTRO_STAGE = (() => {
  const map = {};
  for (const [lvl, ids] of Object.entries(INTRODUCES)) {
    for (const id of ids) map[id] = Number(lvl);
  }
  return map;
})();

const ONRAMP_IDS = ['triage', 'diagnose', 'arch', 'research', 'questionnaire', 'wizard', 'wait-what', 'wayfinder'];
const FLOW_IDS = ['grill', 'grill-me', 'to-spec', 'to-tickets', 'implement', 'implement-spec', 'prototype'];
const ALL_HAND_IDS = ['setup', ...ONRAMP_IDS, ...FLOW_IDS];

// Fix #41: Repo Health always starts at 100%!
const TIER_CONFIG = [
  { totalStages: 3, startHealth: 100, extraHours: 2, tokenJitter: 4 },
  { totalStages: 6, startHealth: 100, extraHours: 1, tokenJitter: 6 },
  { totalStages: 10, startHealth: 100, extraHours: 0, tokenJitter: 8 },
];

export const LEVELS = STAGE_SLOTS;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clone = (v) => JSON.parse(JSON.stringify(v));

function hasChip(S, id) {
  return Boolean(S.shelf && Array.isArray(S.shelf.retroChips) && S.shelf.retroChips.includes(id));
}

function getSynergyUsesLeft(S, id) {
  const def = RETRO_UPGRADES.find((u) => u.id === id);
  if (!def || !hasChip(S, id)) return 0;
  if (def.perStageUses == null) return null; // unlimited passive
  const used = (S.synergyState && S.synergyState.usesThisStage && S.synergyState.usesThisStage[id]) || 0;
  return Math.max(0, def.perStageUses - used);
}

function consumeSynergyUse(S, id) {
  if (!hasChip(S, id)) return false;
  const def = RETRO_UPGRADES.find((u) => u.id === id);
  if (!def) return false;
  if (!S.synergyState) S.synergyState = { usesThisStage: {}, triggeredThisStep: [] };
  if (def.perStageUses != null) {
    const left = getSynergyUsesLeft(S, id);
    if (left <= 0) return false;
    S.synergyState.usesThisStage[id] = (S.synergyState.usesThisStage[id] || 0) + 1;
  }
  if (!S.synergyState.triggeredThisStep.includes(id)) {
    S.synergyState.triggeredThisStep.push(id);
  }
  return true;
}

function markSynergyTriggered(S, id) {
  if (!hasChip(S, id)) return false;
  if (!S.synergyState) S.synergyState = { usesThisStage: {}, triggeredThisStep: [] };
  if (!S.synergyState.triggeredThisStep.includes(id)) {
    S.synergyState.triggeredThisStep.push(id);
  }
  return true;
}

export function knownSkills(levelNum) {
  const known = new Set();
  for (let n = 1; n <= levelNum; n++) {
    (INTRODUCES[n] || []).forEach((id) => known.add(id));
  }
  return known;
}

function deterministicFloat(seed, a, b, c = 0) {
  let h = ((seed >>> 0) ^ Math.imul((a + 1) >>> 0, 2654435761)) >>> 0;
  h = (h ^ Math.imul((b + 17) >>> 0, 2246822519)) >>> 0;
  h = (h ^ Math.imul((c + 31) >>> 0, 3266489917)) >>> 0;
  h = (h + 0x6d2b79f5) >>> 0;
  let t = Math.imul(h ^ (h >>> 15), h | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffleDeterministic(list, seed, salt) {
  const arr = list.slice();
  let h = ((seed >>> 0) ^ Math.imul((salt + 1) >>> 0, 2654435761)) >>> 0;
  const next = () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// --- Context Zone, Stack & Shelf helpers ---

export function getMaxRetroSlots(S) {
  return (S && S.persona && S.persona.retroSlots) || 4;
}

export function getEffectiveSmartMax(S) {
  let maxK = (S && S.mission && S.mission.smartZoneOverride) || ZONE_THRESHOLDS.SMART_MAX;
  if (S && hasChip(S, 'async_senior')) maxK = Math.min(maxK, 85);
  return maxK;
}

export function getDebtTaxK(S) {
  const m = S && S.mission;
  const activeDebt = Boolean(
    (m && m.mudDebt && !m.archRefactored)
    || (S && S.trail && S.trail.unresolvedDebt > 0 && !(S.shelf && S.shelf.archDebtCleared))
  );
  if (!activeDebt) return 0;
  return hasChip(S, 'deep_modules') ? 3 : 6;
}

export function getContextZone(contextK, smartMax = ZONE_THRESHOLDS.SMART_MAX) {
  const k = Math.max(0, Math.round(Number(contextK) || 0));
  if (k <= smartMax) {
    return {
      id: 'smart',
      label: 'Умная зона',
      shortLabel: 'УМНАЯ',
      pressure: clamp(k / smartMax, 0, 1),
      tornado: false,
    };
  }
  if (k <= ZONE_THRESHOLDS.RISK_MAX) {
    return {
      id: 'risk',
      label: 'Зона риска',
      shortLabel: 'РИСК',
      pressure: clamp((k - smartMax) / (ZONE_THRESHOLDS.RISK_MAX - smartMax), 0, 1),
      tornado: false,
    };
  }
  return {
    id: 'dumb',
    label: 'Тактический торнадо',
    shortLabel: 'ТОРНАДО',
    pressure: 1,
    tornado: true,
  };
}

function syncMirrors(S) {
  S.contextK = (S.stack || []).reduce((sum, b) => sum + b.tokensK, 0);
  S.tokens = S.contextK;
  if (S.contextK > (S.peakTokens || 0)) S.peakTokens = S.contextK;
  S.smartZoneLimit = getEffectiveSmartMax(S);
  S.zone = getContextZone(S.contextK, S.smartZoneLimit);

  S.repoHealth = clamp(Math.round(S.repoHealth), 0, S.maxRepoHealth);
  S.stability = S.repoHealth;
  S.maxStability = S.maxRepoHealth;

  S.hoursLeft = Math.max(0, Math.round(S.hoursLeft));
  S.turnsLeft = S.hoursLeft;
  S.turnLimit = S.hoursLimit;

  S.repo = {
    configured: Boolean(S.shelf.docsAgents),
    glossary: Boolean(S.shelf.glossary),
    adrCount: S.shelf.adrCount || 0,
    retroChips: (S.shelf.retroChips || []).slice(),
  };

  if (S.mission) {
    S.mission.archCleaned = Boolean(S.mission.archRefactored);
    S.mission.redLoopBuilt = Boolean(S.mission.bugFixed);
    if (S.contextK > S.smartZoneLimit) S.mission.stageExceededSmart = true;
    S.showSymptomBadges = !(S.run && S.run.active)
      && !(S.daily && S.daily.active)
      && S.mission.act === 1
      && !(S.settings && S.settings.hideBadgesFromAct1);
  }

  S.shiftMeta = computeShift(S);
  S.shift = S.shiftMeta.id;

  if (S.zone.id === 'dumb') S.botEmotion = 'tornado';
  else if (
    S.zone.id === 'risk'
    || (S.mission && (
      (S.mission.jargonFog && !S.mission.jargonCleared)
      || (S.mission.bugActive && !S.mission.bugFixed)
      || Boolean(S.mission.pendingReviewChoice)
    ))
  ) {
    S.botEmotion = 'strained';
  } else if (S.shift === 'night') {
    S.botEmotion = 'focus';
  } else {
    S.botEmotion = 'smart';
  }
}

function pushStackBlock(S, { kind, label, tokensK, noise = false, jargon = false, ephemeral = true, compacted = false }) {
  const k = Math.max(0, Math.round(tokensK));
  if (k <= 0) return;
  S._blockSeq = (S._blockSeq || 0) + 1;
  S.stack.push({
    id: `blk-${S.stage + 1}-${S._blockSeq}`,
    kind,
    label,
    tokensK: k,
    noise: Boolean(noise),
    jargon: Boolean(jargon),
    ephemeral: Boolean(ephemeral),
    compacted: Boolean(compacted),
    clarified: false,
  });
  syncMirrors(S);
}

function trimStackToCap(S, cap) {
  let total = S.stack.reduce((sum, b) => sum + b.tokensK, 0);
  if (total <= cap) return;
  let excess = total - cap;
  for (let i = 0; i < S.stack.length && excess > 0; i++) {
    const b = S.stack[i];
    if (b.tokensK > 4) {
      const cut = Math.min(b.tokensK - 4, excess);
      b.tokensK -= cut;
      excess -= cut;
    }
  }
  syncMirrors(S);
}

export function computeShift(S) {
  const m = S.mission;
  if (!m || (S.run && S.run.active && S.run.phase !== 'stage')) {
    return { id: 'day', label: 'Дневная смена', subtitle: 'Смысл и план' };
  }
  const nightReady = m.retroWindow
    || Boolean(m.pendingReviewChoice)
    || (m.multiTicket && m.ticketsDone && (!m.humanWall || m.wizardDone))
    || (!m.multiTicket && !hasOpenWork(S) && !m.bugOnly);
  if (nightReady) {
    return { id: 'night', label: 'Ночная смена', subtitle: 'Автономная сборка' };
  }
  return { id: 'day', label: 'Дневная смена', subtitle: 'Смысл и план' };
}

export function getShelfItems(S) {
  const sh = S.shelf || {};
  const items = [];
  if (sh.docsAgents) items.push({ id: 'docs-agents', code: 'docs/agents', label: 'Правила репо', scope: 'repo', status: 'done' });
  if (sh.glossary) items.push({ id: 'glossary', code: 'GLOSSARY.md', label: `Словарь + ADR (${sh.adrCount})`, scope: 'repo', status: 'done' });
  if (sh.archDebtCleared) {
    const localMud = Boolean(S.mission && S.mission.mudDebt && !S.mission.archRefactored);
    items.push({
      id: 'arch-clean',
      code: 'Deep Module',
      label: localMud ? 'Модуль чист (локальный долг)' : 'Техдолг снят',
      scope: 'repo',
      status: localMud ? 'pending' : 'done',
    });
  } else if (sh.archCandidates && sh.archCandidates.length > 0) {
    items.push({
      id: 'arch-candidate',
      code: 'arch-report.html',
      label: sh.archCandidates[sh.archCandidates.length - 1],
      scope: 'repo',
      status: 'pending',
    });
  }
  if (sh.researchDoc) items.push({ id: 'research-doc', code: 'research.md', label: 'Источники API', scope: 'stage', status: 'done' });
  if (sh.questionnaireDoc) items.push({ id: 'questionnaire-doc', code: 'to-questionnaire.md', label: 'Ответы коллег', scope: 'stage', status: 'done' });
  if (sh.wayfinderMap) {
    const wf = sh.wayfinderMap;
    items.push({
      id: 'wayfinder-map',
      code: 'wayfinder:map',
      label: `Развилки ${wf.resolved}/${wf.total}`,
      scope: 'stage',
      status: wf.resolved >= wf.total ? 'done' : 'pending',
      tickets: wf.tickets,
      destination: wf.destination,
    });
  }
  if (sh.prototypeBranch) items.push({ id: 'prototype-branch', code: 'prototype/', label: 'Макет на ветке', scope: 'stage', status: 'done' });
  if (sh.spec) items.push({ id: 'spec', code: 'SPEC.md', label: 'Спека и швы', scope: 'stage', status: 'done' });
  if (sh.tickets) {
    items.push({
      id: 'tickets',
      code: 'TICKETS',
      label: `Срезы ${sh.ticketsDoneCount}/${sh.ticketsTotal}`,
      scope: 'stage',
      status: sh.ticketsDoneCount >= sh.ticketsTotal ? 'done' : 'active',
    });
  }
  if (sh.wizardScript) items.push({ id: 'wizard-sh', code: 'wizard.sh', label: 'Скрипт настройки', scope: 'stage', status: 'done' });
  if (sh.subagentReport) items.push({ id: 'subagent-report', code: 'Subagent', label: 'Выжимка проверки', scope: 'stage', status: 'done' });
  for (const bombId of (sh.denisBombs || [])) {
    const h = DENIS_HACKS.find((x) => x.id === bombId);
    if (h) items.push({ id: `bomb-${bombId}`, code: h.cmd, label: h.bombLabel, scope: 'repo', status: 'bomb' });
  }
  for (const chipId of (sh.retroChips || [])) {
    const chip = RETRO_UPGRADES.find((u) => u.id === chipId);
    if (chip) items.push({ id: `chip-${chip.id}`, code: '/retro', label: chip.name, scope: 'repo', status: chip.cursed ? 'cursed' : 'done' });
  }
  return items;
}

export function getActiveSynergies(S) {
  const owned = (S.shelf && S.shelf.retroChips) || [];
  const triggered = (S.synergyState && S.synergyState.triggeredThisStep) || [];
  return owned.map((id) => {
    const def = RETRO_UPGRADES.find((u) => u.id === id);
    if (!def) return null;
    return {
      id: def.id,
      name: def.name,
      effect: def.effect,
      rarity: def.rarity,
      perStageUses: def.perStageUses,
      usesLeft: getSynergyUsesLeft(S, id),
      triggeredThisStep: triggered.includes(id),
      bark: def.bark,
    };
  }).filter(Boolean);
}

// --- Cost & Risk Calculations (Exact Hour & Token Costs with Synergies!) ---

export function getCompactMinK(S) {
  const smartMax = getEffectiveSmartMax(S);
  return Math.min(85, Math.max(60, smartMax - 5));
}

export function isRetroTakeAction(actionId) {
  return actionId === 'retro-a'
    || actionId === 'retro-b'
    || actionId === 'retro-c'
    || actionId === 'retro-log'
    || actionId === 'retro-salvage-hours'
    || actionId === 'retro-salvage-heal';
}

export function classifyReviewDefect(S) {
  const m = S && S.mission;
  if (!m) return 'spec';
  if (hasChip(S, 'iron_lint')) return 'spec';
  return (!S.shelf.glossary || (m.mudDebt && !m.archRefactored)) ? 'standards' : 'spec';
}

export function hourCost(S, actionId) {
  if (!S) return (SKILLS[actionId] && SKILLS[actionId].hours) ?? 1;
  if (S.boss && S.boss.active) return 0;
  if (S.run && S.run.active && S.run.phase !== 'stage') return 0;
  if (S.mission && S.mission.retroWindow) return 0;
  if (S.mission && S.mission.pendingReviewChoice) {
    if (actionId === 'review_fix') return S.mission.pendingReviewChoice.fixHours;
    if (actionId === 'review_push') return 0;
  }
  if (actionId === 'denis_hack') {
    const hack = getAvailableDenisHack(S);
    return hack && hack.id === 'hack_make_pretty' ? 1 : 0;
  }
  if (actionId === 'wizard' && hasChip(S, 'auto_wizard')) return 0;
  if (actionId === 'implement-spec' && hasChip(S, 'monorepo_steroids')) return 0;
  if ((actionId === 'subagent' || actionId === 'research') && hasChip(S, 'async_senior')) return 0;
  if (actionId === 'clear' && hasChip(S, 'quick_clear') && getSynergyUsesLeft(S, 'quick_clear') > 0) return 0;
  if (actionId === 'clear' && hasChip(S, 'iron_lint') && !needsWayfinderClear(S)) return 2;
  if (actionId === 'subagent' && hasChip(S, 'subagent_pool') && getSynergyUsesLeft(S, 'subagent_pool') > 0) return 0;

  const meta = SKILLS[actionId];
  return meta ? meta.hours : 1;
}

export function tokenCost(S, actionId) {
  if (actionId === 'denis_hack') {
    const hack = getAvailableDenisHack(S);
    return hack && hack.id === 'hack_make_pretty' ? 8 : 0;
  }
  const meta = SKILLS[actionId];
  const base = meta ? meta.baseTokens : 0;
  if (base === 0) return 0;
  if (actionId === 'wait-what') return base; // Honest fixed +6k plain-language re-pitch
  if (actionId === 'subagent') {
    if (hasChip(S, 'subagent_pool') && getSynergyUsesLeft(S, 'subagent_pool') > 0) return 0;
    return base; // Unified +4k everywhere!
  }

  let mult = 1;
  if (S.shelf && S.shelf.glossary) mult *= 0.75; // GLOSSARY.md cuts thinking tokens by 25%

  let flat = 0;
  if (actionId === 'implement-spec' && hasChip(S, 'spec_fanout')) flat -= 4;
  if (hasChip(S, 'yolo_deploy') && S.contextK > getEffectiveSmartMax(S)) flat -= 4;

  // Tech debt tax (halved by deep_modules synergy, zeroed permanently by archDebtCleared!)
  if (actionId !== 'arch') {
    flat += getDebtTaxK(S);
  }

  return Math.max(4, Math.round(base * mult) + flat);
}

/**
 * Deterministic /code-review defect risk (0..85%) when building.
 */
export function getReviewRisk(S, actionId) {
  if (actionId !== 'implement' && actionId !== 'implement-spec') return 0;
  const m = S.mission;
  if (!m || m.reviewBouncedOnce) return 0;

  const smartMax = getEffectiveSmartMax(S);
  const afterK = S.contextK + tokenCost(S, actionId);
  if (afterK > ZONE_THRESHOLDS.RISK_MAX) return 0;

  const ironLint = hasChip(S, 'iron_lint');
  let standardsRisk = 0;
  let specRisk = 0;
  const debtTax = getDebtTaxK(S);
  if (actionId === 'implement') {
    if (afterK > smartMax) {
      const ratio = (afterK - smartMax) / (ZONE_THRESHOLDS.RISK_MAX - smartMax);
      specRisk += Math.round(20 + ratio * 26);
    }
    if (m.windowCompacted) specRisk += 22;
    if (!S.shelf.glossary) standardsRisk += 12;
    if (debtTax > 0) standardsRisk += (debtTax <= 3 ? 7 : 14);
  } else if (actionId === 'implement-spec') {
    if (!S.shelf.glossary) standardsRisk += 24;
    if (m.specCompacted) specRisk += 22;
    if (S.repoHealth < 55) specRisk += 16;
    if (afterK > smartMax) specRisk += 14;
    if (debtTax > 0) standardsRisk += (debtTax <= 3 ? 8 : 16);
  }

  // Iron Lint eliminates ALL [Standards] review risk (0% Standards bounce); [Spec] risk remains independent.
  if (ironLint) {
    standardsRisk = 0;
  }

  let risk = standardsRisk + specRisk;

  if (m.subagentReviewed) {
    risk = Math.round(risk * 0.35);
  }
  if (hasChip(S, 'smart_compact') && (m.windowCompacted || m.specCompacted)) {
    risk = Math.round(risk * 0.5);
  }
  if (S.shelf && S.shelf.glossary && hasChip(S, 'double_review')) {
    risk = Math.max(0, risk - 10);
  }
  if (hasChip(S, 'monorepo_steroids') && !S.shelf.glossary && !ironLint) {
    risk = Math.round(risk * 2);
  }
  if (S.shelf && Array.isArray(S.shelf.denisBombs) && S.shelf.denisBombs.includes('hack_ts_ignore')) {
    risk += 15;
  }
  if (m.overtimeRiskMult && m.overtimeRiskMult > 1) {
    risk = Math.round(risk * m.overtimeRiskMult);
  }
  if (m.tutorial) risk = 0;

  return clamp(risk, 0, 85);
}

function damageAmount(S, raw) {
  const inSideMode = Boolean((S.run && S.run.active) || (S.daily && S.daily.active));
  if (S.stage === 0 && !inSideMode) return Math.max(4, Math.round(raw * 0.5));
  let mult = (inSideMode || S.stage >= 3) ? 1.25 : 1;
  if (S.mission && S.mission.overtimeDmgMult) mult *= S.mission.overtimeDmgMult;
  if (hasChip(S, 'yolo_deploy')) mult *= 1.5;
  return Math.max(4, Math.round(raw * mult));
}

function resolveBuildFailureDamage(S, raw, actionId, { useRaw = false } = {}) {
  const isBuild = actionId === 'implement' || actionId === 'implement-spec' || actionId === 'review_push';
  if (isBuild && hasChip(S, 'tdd_seams') && consumeSynergyUse(S, 'tdd_seams')) {
    return { dmg: 0, shielded: true };
  }
  return { dmg: useRaw ? raw : damageAmount(S, raw), shielded: false };
}

function pickRetroChoices(S) {
  const owned = new Set(S.shelf.retroChips || []);
  const skippedDebtActive = Boolean(
    S.trail && S.trail.unresolvedDebt > 0 && !(S.shelf && S.shelf.archDebtCleared)
  );
  const allowCursed = Boolean((S.run && S.run.active) || S.stage >= 3);
  const personaChoices = (S.persona && Number(S.persona.retroOptions)) || 2;
  const capriceChoices = (S.mission && S.mission.capriceDone) ? 3 : 2;
  const wantCount = Math.min(3, Math.max(2, personaChoices, capriceChoices));
  const available = RETRO_UPGRADES.filter((u) => {
    if (owned.has(u.id)) return false;
    if (u.cursed && !allowCursed) return false;
    // Q7: Do NOT offer deep_modules right after player skipped tech debt!
    if (u.id === 'deep_modules' && skippedDebtActive) return false;
    return true;
  });
  if (available.length <= wantCount) return available.map((u) => u.id);

  const salt = (S.stage + 1) * 43 + ((S.run && S.run.day) || 0) * 19 + (S.stagesCleared || 0) * 11;
  // Rare synergy reward node (e.g., wayfinder_epic in Free Run) guarantees 1 rare/cursed synergy if unowned!
  if (S.mission && S.mission.rareRetroReward) {
    const rares = shuffleDeterministic(available.filter((u) => u.rarity === 'rare' || u.rarity === 'cursed'), S.seed, salt + 3);
    if (rares.length > 0) {
      const first = rares[0];
      const rest = shuffleDeterministic(available.filter((u) => u.id !== first.id), S.seed, salt + 7);
      return [first.id, ...rest.slice(0, wantCount - 1).map((u) => u.id)];
    }
  }

  const shuffled = shuffleDeterministic(available, S.seed, salt);
  return shuffled.slice(0, wantCount).map((u) => u.id);
}

// --- Stage State Helpers ---

export function hasOpenWork(S) {
  const m = S.mission;
  if (!m) return false;
  if (m.jargonFog && !m.jargonCleared) return true;
  if (m.backlogChaos && !m.triaged) return true;
  if (m.bugActive && !m.bugFixed) return true;
  if (m.externalUnknown && !m.researched) return true;
  if (m.stakeholderBlocked && !m.questionnaireDone) return true;
  if (m.epicScale && !m.wayfound) return true;
  if (!m.grilled) return true;
  if (m.uiFog && !m.prototypeReturned) return true;
  if (m.multiTicket && !m.ticketsDone) return true;
  if (m.humanWall && !m.wizardDone) return true;
  return false;
}

// Round 10 (Q3-A): Allow /handoff -> /prototype freely regardless of /wayfinder order!
function isReadyForHandoffOut(m) {
  return m.uiFog && !m.prototyped && !m.handoffReady && m.jargonCleared;
}

function isReadyForHandoffBack(m) {
  return m.uiFog && m.prototyped && !m.prototypeReturned;
}

function needsWayfinderClear(S) {
  const m = S.mission;
  return Boolean(m.epicScale && S.shelf.wayfinderMap && !m.wayfound && m.wayfinderJustWorkedInWindow);
}

function isReadyForClear(S) {
  const m = S.mission;
  if (needsWayfinderClear(S)) return true;
  if (S.zone && S.zone.id === 'dumb') return true;
  // Stack-only /grill-me without a saved SPEC on Shelf is NEVER ready to clear cleanly (K2)
  if (m.grilled && m.grillSource === 'stack' && !S.shelf.spec) return false;
  if (m.multiTicket && m.ticketsDone && (m.implementDirtyInWindow || S.contextK > 45 || m.windowCompacted)) return true;
  // Round 11 P1 fix: In active Night Shift (all day work on Shelf!), /clear at >=30k is ALWAYS valid!
  if (!m.multiTicket && !hasOpenWork(S) && (
    S.contextK + tokenCost(S, 'implement') > getEffectiveSmartMax(S)
    || S.contextK >= 30
    || m.windowCompacted
  )) {
    return true;
  }
  return false;
}

function canSubagentHelp(S) {
  const m = S.mission;
  const noisyK = S.stack.filter((b) => b.noise && !b.jargon).reduce((s, b) => s + b.tokensK, 0);
  if (noisyK >= 18) return true;
  if (!m.subagentReviewed && (
    getReviewRisk(S, 'implement') > 0
    || getReviewRisk(S, 'implement-spec') > 0
    || S.contextK > getEffectiveSmartMax(S)
    || m.windowCompacted
  )) {
    return true;
  }
  return false;
}

export function getActiveDilemmas(S) {
  const m = S.mission;
  if (!m || m.retroWindow || m.pendingReviewChoice || (S.run && S.run.active && S.run.phase !== 'stage')) {
    return [];
  }
  const known = knownSkills(m.num || 1);
  const dailyMod = S.daily && S.daily.active && S.daily.modifier ? S.daily.modifier.id : null;
  const out = [];
  if (!m.grilled && known.has('grill') && known.has('grill-me')) {
    out.push(DILEMMAS['grill-vs-docs']);
  }
  if (dailyMod !== 'no_compact' && known.has('compact') && S.contextK > getEffectiveSmartMax(S) && S.contextK <= ZONE_THRESHOLDS.RISK_MAX) {
    out.push(DILEMMAS['risk-vs-clear']);
  }
  if (m.mudDebt && !m.archSurveyed && !m.archRefactored && known.has('arch')) {
    out.push(DILEMMAS['debt-vs-speed']);
  }
  if (dailyMod !== 'single_implement' && m.multiTicket && m.ticketsDone && (!m.humanWall || m.wizardDone)) {
    out.push(DILEMMAS['serial-vs-parallel']);
  }
  return out;
}

export function getStagePrepProgress(S) {
  const m = S && S.mission;
  if (!m || m.retroWindow || (S.boss && S.boss.active) || (S.run && S.run.active && S.run.phase !== 'stage')) {
    return { done: 0, total: 0 };
  }
  const checks = [];
  if (m.jargonFog || m.hadJargon) checks.push(Boolean(m.jargonCleared));
  if (m.backlogChaos) checks.push(Boolean(m.triaged));
  if (m.bugActive) checks.push(Boolean(m.bugFixed));
  if (m.externalUnknown) checks.push(Boolean(m.researched));
  if (m.stakeholderBlocked) checks.push(Boolean(m.questionnaireDone));
  if (m.epicScale) checks.push(Boolean(m.wayfound));
  if (m.uiFog) checks.push(Boolean(m.prototypeReturned));
  if (m.needsGrill) checks.push(Boolean(m.grilled));
  if (m.humanWall) checks.push(Boolean(m.wizardDone));
  return {
    done: checks.filter(Boolean).length,
    total: checks.length,
  };
}

function getHiddenQueuedCount(S, visibleIds) {
  const m = S && S.mission;
  if (!m || m.retroWindow || (S.boss && S.boss.active) || (S.run && S.run.active && S.run.phase !== 'stage')) {
    return 0;
  }
  const known = knownSkills(m.num || 1);
  const visible = new Set(visibleIds || []);
  const pending = [];
  if (!S.shelf.docsAgents && (m.multiTicket || m.backlogChaos || m.epicScale)) pending.push('setup');
  if (m.jargonFog && !m.jargonCleared) pending.push('wait-what');
  if (m.backlogChaos && !m.triaged) pending.push('triage');
  if (m.bugActive && !m.bugFixed) pending.push('diagnose');
  if (m.externalUnknown && !m.researched) pending.push('research');
  if (m.stakeholderBlocked && !m.questionnaireDone) pending.push('questionnaire');
  if (m.epicScale && !m.wayfound) pending.push('wayfinder');
  if (m.humanWall && !m.wizardDone) pending.push('wizard');
  if (m.uiFog && !m.prototyped) pending.push('prototype');
  return pending.filter((id) => known.has(id) && !visible.has(id)).length;
}

function getCardReadinessBadge(S, id) {
  const m = S && S.mission;
  if (!m || m.retroWindow || (S.boss && S.boss.active)) return null;
  if (S.settings && S.settings.hideBadgesFromAct1) return null;

  const jargonBlocked = Boolean(m.jargonFog && !m.jargonCleared);
  if (id === 'wait-what' || id === 'setup') return null;

  if (TRACKER_SKILLS.has(id) && !S.shelf.docsAgents) {
    return { kind: 'wait', key: 'cardWaitPrep', label: '⏳ Ждёт подготовки' };
  }
  if (jargonBlocked) {
    return { kind: 'wait', key: 'cardWaitPrep', label: '⏳ Ждёт подготовки' };
  }
  if (id === 'prototype') {
    if (m.uiFog && !m.prototyped && !m.handoffReady) {
      return { kind: 'wait', key: 'cardWaitHandoff', label: '⏳ Сначала /handoff' };
    }
    return null;
  }
  if (id === 'wayfinder') {
    if (needsWayfinderClear(S)) {
      return { kind: 'wait', key: 'cardWaitClear', label: '⏳ Сначала /clear' };
    }
    return null;
  }
  if (id === 'grill' || id === 'grill-me') {
    if (!m.grilled && m.externalUnknown && !m.researched) {
      return { kind: 'wait', key: 'cardWaitPrep', label: '⏳ Ждёт подготовки' };
    }
    return null;
  }
  if (id === 'to-spec') {
    if (m.multiTicket && !m.specDone && Boolean(firstBlocker(m))) {
      return { kind: 'wait', key: 'cardWaitPrep', label: '⏳ Ждёт подготовки' };
    }
    return null;
  }
  if (id === 'to-tickets') {
    if (m.multiTicket && !m.ticketsDone) {
      if (!m.specDone) return { kind: 'wait', key: 'cardWaitSpec', label: '⏳ Ждёт спеку' };
      if (Boolean(firstBlocker(m))) return { kind: 'wait', key: 'cardWaitPrep', label: '⏳ Ждёт подготовки' };
    }
    return null;
  }
  if (id === 'implement' || id === 'implement-spec') {
    if (Boolean(firstBlocker(m)) || (m.humanWall && !m.wizardDone) || (m.multiTicket && !m.ticketsDone)) {
      return { kind: 'wait', key: 'cardWaitPrep', label: '⏳ Ждёт подготовки' };
    }
    if (id === 'implement' && m.multiTicket && m.implementDirtyInWindow) {
      return { kind: 'wait', key: 'cardWaitClear', label: '⏳ Сначала /clear' };
    }
    return null;
  }
  return null;
}

export function getActiveSymptoms(S) {
  const m = S.mission;
  if (!m || m.retroWindow || (S.run && S.run.active && S.run.phase !== 'stage')) return [];
  const list = [];
  if (!S.shelf.docsAgents && (m.multiTicket || m.backlogChaos || m.epicScale)) {
    list.push({ id: 'no-setup', label: 'Нет docs/agents' });
  }
  if (m.jargonFog && !m.jargonCleared) list.push({ id: 'jargon', label: 'Жаргон в Стеке' });
  if (m.backlogChaos && !m.triaged) list.push({ id: 'backlog', label: 'Чужой завал задач' });
  if (m.bugActive && !m.bugFixed) list.push({ id: 'bug', label: 'Плавающий баг' });
  if (m.externalUnknown && !m.researched) list.push({ id: 'api', label: 'Незнакомый API' });
  if (m.stakeholderBlocked && !m.questionnaireDone) list.push({ id: 'stakeholder', label: 'Ждём ответ коллеги' });
  if (m.epicScale && !m.wayfound) list.push({ id: 'epic', label: 'Крупная развилка' });
  if (m.mudDebt && !m.archRefactored) list.push({ id: 'mud', label: 'Техдолг (+6k)' });
  if (m.uiFog && !m.prototypeReturned) list.push({ id: 'ui-fog', label: 'Туман UI/логики' });
  if (m.humanWall && !m.wizardDone) list.push({ id: 'human-wall', label: 'Ручная стена OAuth/CI' });
  if (S.zone && S.zone.id === 'risk') list.push({ id: 'risk-zone', label: 'Зона риска (100–145k)' });
  if (S.zone && S.zone.id === 'dumb') list.push({ id: 'dumb-zone', label: 'Тактический торнадо!' });
  return list;
}

// --- Smart Hand & Boundary Controls ---

function boundaryIds(known, S = null) {
  const modId = S && S.daily && S.daily.active && S.daily.modifier ? S.daily.modifier.id : null;
  return ['clear', 'handoff', 'subagent', 'compact'].filter((id) => {
    if (!known.has(id)) return false;
    if (modId === 'no_compact' && id === 'compact') return false;
    return true;
  });
}

export function legalActionIds(S) {
  // Secret Boss Fighting Mode (Round 08 + 1B shuffle-bag & Phase 2 lock)
  if (S.boss && S.boss.active) {
    if (S.boss.bossHp <= 0 || S.boss.playerHp <= 0) return [];
    const list = ['boss_clear', 'boss_wait_what', 'boss_grill', 'boss_subagent'];
    if (S.boss.phase >= 2) list.push('boss_wizard');
    list.push('boss_guard', 'boss_vibecode');
    if (S.boss.superCharge >= 100) list.push('boss_super');
    return list.filter((id) => id !== S.boss.lockedMoveId);
  }

  // Free Run non-stage phases
  if (S.run && S.run.active) {
    if (S.run.phase === 'map') {
      const count = (S.run.currentChoices || []).length;
      return count >= 2 ? ['choose_node_0', 'choose_node_1'] : ['choose_node_0'];
    }
    if (S.run.phase === 'overtime_choice') {
      return ['finish_run', 'enter_overtime'];
    }
    if (S.run.phase === 'finished') {
      return [];
    }
  }

  const m = S.mission;
  // Mid-stage /code-review tactical choice — enforce hour affordability for review_fix (F3)
  if (m.pendingReviewChoice) {
    const fixHours = m.pendingReviewChoice.fixHours || 1;
    return S.hoursLeft >= fixHours ? ['review_fix', 'review_push'] : ['review_push'];
  }

  const filterAffordable = (ids) => ids.filter((id) => hourCost(S, id) <= S.hoursLeft);

  // Round 11 (Q7-A): Ironclad in-place slot stability — cards stay at their exact slot index 0..4!
  const stageSalt = S.stage * 97 + ((S.run && S.run.day) || 0) * 31 + (m.retroWindow ? 7 : 0);
  const slotOrder = shuffleDeterministic(ALL_HAND_IDS, S.seed, stageSalt);
  const sortStable = (arr) => arr.slice().sort((a, b) => slotOrder.indexOf(a) - slotOrder.indexOf(b));
  const pinSlots = (arr) => {
    const desired = sortStable(arr).slice(0, 5);
    const prev = Array.isArray(S.handSlots) ? S.handSlots.slice(0, 5) : [];
    if (prev.length === 0) {
      S.handSlots = desired.slice();
      return desired;
    }
    const desiredSet = new Set(desired);
    const slotLen = Math.max(prev.length, desired.length);
    const result = new Array(slotLen).fill(null);
    const placed = new Set();
    // Keep EVERY surviving card at its EXACT prior slot index 0..4 (including 5->4 transitions!)
    for (let i = 0; i < prev.length; i++) {
      if (prev[i] && desiredSet.has(prev[i]) && !placed.has(prev[i])) {
        result[i] = prev[i];
        placed.add(prev[i]);
      }
    }
    // Fill only vacated slots with newly entering cards
    const incoming = desired.filter((id) => !placed.has(id));
    let ptr = 0;
    for (let i = 0; i < result.length && ptr < incoming.length; i++) {
      if (!result[i]) {
        result[i] = incoming[ptr++];
      }
    }
    while (ptr < incoming.length && result.length < 5) {
      result.push(incoming[ptr++]);
    }
    while (result.length > 0 && result[result.length - 1] === null) {
      result.pop();
    }
    S.handSlots = result.slice();
    return result.filter(Boolean);
  };
  const known = knownSkills(m.num || 1);
  const boundaries = boundaryIds(known, S);
  const dailyMod = S.daily && S.daily.active && S.daily.modifier ? S.daily.modifier.id : null;

  // Fix #41: NO 'wait' (Пропустить час) inside /retro window!
  if (m.retroWindow) {
    const salvageActs = S.shelf.retroChips.length >= getMaxRetroSlots(S)
      ? ['retro-salvage-hours', 'retro-salvage-heal']
      : [];
    if (m.retroCleared) {
      return ['retro-log', ...salvageActs, 'clear'];
    }
    const choices = m.retroChoices && m.retroChoices.length ? m.retroChoices : pickRetroChoices(S);
    const retroActs = [];
    if (choices.length >= 1) retroActs.push('retro-a');
    if (choices.length >= 2) retroActs.push('retro-b');
    if (choices.length >= 3) retroActs.push('retro-c');
    return [...retroActs, ...salvageActs, 'clear'];
  }

  if (!S.shelf.docsAgents && m.num === 1 && !(S.run && S.run.active)) {
    const openingPool = ['setup', 'grill', 'grill-me', 'to-spec'].filter((id) => known.has(id));
    const orderedOpening = pinSlots(openingPool);
    const openingBoundaries = S.contextK > 95 ? boundaries : ['clear'];
    return filterAffordable([...orderedOpening, ...openingBoundaries, 'wait']);
  }

  const activeObstacles = [];
  if (!S.shelf.docsAgents && (m.multiTicket || m.backlogChaos || m.epicScale)) activeObstacles.push('setup');
  if (m.jargonFog && !m.jargonCleared) activeObstacles.push('wait-what');
  if (m.backlogChaos && !m.triaged) activeObstacles.push('triage');
  if (m.bugActive && !m.bugFixed) activeObstacles.push('diagnose');
  if (m.externalUnknown && !m.researched) activeObstacles.push('research');
  if (m.stakeholderBlocked && !m.questionnaireDone) activeObstacles.push('questionnaire');
  if (m.epicScale && !m.wayfound) activeObstacles.push('wayfinder');
  if (m.humanWall && !m.wizardDone) activeObstacles.push('wizard');

  const required = [];
  const pushReq = (id) => {
    if (dailyMod === 'single_implement' && id === 'implement-spec') return;
    if (id && known.has(id) && !required.includes(id)) required.push(id);
  };

  activeObstacles.slice(0, 2).forEach(pushReq);

  // Always keep /prototype visible while uiFog is unsolved (Fix #41: even before grilling!)
  if (m.uiFog && !m.prototyped) pushReq('prototype');

  // Dilemma 3: arch vs feature
  if (m.mudDebt && !m.archSurveyed && known.has('arch')) pushReq('arch');
  if (m.archSurveyed && !m.archPlanned && known.has('grill')) pushReq('grill');

  // Dilemma 1: /grill-with-docs vs /grill-me
  if (!m.grilled) {
    pushReq('grill');
    pushReq('grill-me');
  } else {
    if (m.multiTicket && !m.specDone) pushReq('to-spec');
    if (m.multiTicket && m.specDone && !m.ticketsDone) pushReq('to-tickets');
    if (m.multiTicket && m.ticketsDone) {
      pushReq('implement');
      pushReq('implement-spec');
      if (m.denisDecoy === 'triage-own-tickets' && known.has('triage')) pushReq('triage');
    } else if (!m.multiTicket && !m.bugOnly) {
      pushReq('implement');
    }
  }

  const targetSize = required.length >= 5 ? 5 : (required.length === 4 ? 4 : Math.min(5, Math.max(4, required.length + 1)));
  const cards = required.slice(0, 5);

  const pushFill = (id) => {
    if (dailyMod === 'single_implement' && id === 'implement-spec') return;
    if (id && known.has(id) && !cards.includes(id) && cards.length < targetSize) cards.push(id);
  };

  activeObstacles.slice(2).forEach(pushFill);

  const hasDebtTrailWithoutMud = Boolean(!m.mudDebt && S.trail && S.trail.unresolvedDebt > 0 && !(S.shelf && S.shelf.archDebtCleared));
  const foreignOnramps = shuffleDeterministic(
    ONRAMP_IDS.filter((id) => {
      if (!known.has(id) || activeObstacles.includes(id) || cards.includes(id)) return false;
      // Round 10: Don't deal /arch as a fake trap on Stage 7+ when debt trail badge is visible
      if (id === 'arch' && hasDebtTrailWithoutMud) return false;
      return true;
    }),
    S.seed,
    stageSalt + 3,
  );
  if (!m.multiTicket && !m.bugOnly && known.has('implement')) pushFill('implement');
  pushFill(foreignOnramps[0]);
  shuffleDeterministic(FLOW_IDS, S.seed, stageSalt + 5).forEach(pushFill);
  foreignOnramps.slice(1).forEach(pushFill);

  const ordered = pinSlots(cards);
  const hackExtra = getAvailableDenisHack(S) ? ['denis_hack'] : [];
  return filterAffordable([...ordered, ...boundaries, ...hackExtra, 'wait']);
}

// --- Canonical Recommendation (used by explicit P hint & solver verification) ---

export function recommendAction(S, legal) {
  const has = (id) => legal.some((a) => (typeof a === 'string' ? a : a.id) === id);

  if (S.boss && S.boss.active) {
    const atk = S.boss.currentAttack;
    if (has('boss_super')) {
      // Save Super for a strong hit or feint, or fire immediately if boss is in KO range or already in Phase 2
      if (S.boss.bossHp <= BOSS_MOVES.boss_super.superDmg || S.boss.phase >= 2 || (atk && atk.isFeint)) {
        return 'boss_super';
      }
    }
    const counter = atk && atk.counterId;
    if (counter && has(counter)) return counter;
    if (has('boss_super')) return 'boss_super';
    if (has('boss_guard')) return 'boss_guard';
    return legal[0] ? (typeof legal[0] === 'string' ? legal[0] : legal[0].id) : 'boss_guard';
  }

  if (S.run && S.run.active) {
    if (S.run.phase === 'map') return has('choose_node_0') ? 'choose_node_0' : 'choose_node_1';
    if (S.run.phase === 'overtime_choice') return 'finish_run';
  }

  const m = S.mission;
  if (m.pendingReviewChoice) {
    if (S.hoursLeft >= m.pendingReviewChoice.fixHours && has('review_fix')) return 'review_fix';
    return 'review_push';
  }

  if (m.retroWindow) {
    if (m.retroCleared) return has('retro-log') ? 'retro-log' : 'clear';
    return has('retro-a') ? 'retro-a' : 'clear';
  }

  const cost = (id) => tokenCost(S, id);

  if (S.zone && S.zone.id === 'dumb') {
    if (hasOpenWork(S) && has('compact') && !needsWayfinderClear(S)) return 'compact';
    if (has('clear')) return 'clear';
  }

  if (needsWayfinderClear(S) && has('clear')) return 'clear';

  const smartMax = getEffectiveSmartMax(S);
  const noisyBlocks = S.stack.filter((b) => b.noise && !b.jargon);
  const heaviestNoise = noisyBlocks.reduce((mx, b) => Math.max(mx, b.tokensK), 0);

  const compactMinK = getCompactMinK(S);
  const safeExec = (id) => {
    const nextK = S.contextK + cost(id);
    if (nextK <= ZONE_THRESHOLDS.RISK_MAX) return id;
    if (heaviestNoise >= 18 && has('subagent') && S.contextK - heaviestNoise + cost('subagent') + cost(id) <= ZONE_THRESHOLDS.RISK_MAX) {
      return 'subagent';
    }
    if (hasOpenWork(S) && S.contextK >= compactMinK && has('compact')) return 'compact';
    if (isReadyForClear(S) && has('clear')) return 'clear';
    if (has('compact') && S.contextK >= compactMinK) return 'compact';
    if (has('clear')) return 'clear';
    return id;
  };

  if (!S.shelf.docsAgents && (m.multiTicket || m.backlogChaos || m.epicScale)) {
    if (has('setup')) return safeExec('setup');
  }

  if (m.jargonFog && !m.jargonCleared && has('wait-what')) return safeExec('wait-what');

  if (S.contextK >= smartMax && heaviestNoise >= 22 && has('subagent') && !m.subagentReviewed) {
    return 'subagent';
  }

  if (m.backlogChaos && !m.triaged && has('triage')) return safeExec('triage');
  if (m.bugOnly && m.humanWall && !m.wizardDone && has('wizard')) return safeExec('wizard');
  if (m.bugActive && !m.bugFixed) {
    if (S.contextK + cost('diagnose') > smartMax && heaviestNoise >= 24 && has('subagent') && !m.subagentReviewed && S.hoursLeft >= hourCost(S, 'subagent') + hourCost(S, 'diagnose')) {
      return 'subagent';
    }
    if (has('diagnose')) return safeExec('diagnose');
  }
  if (m.externalUnknown && !m.researched && has('research')) return safeExec('research');
  if (m.stakeholderBlocked && !m.questionnaireDone && has('questionnaire')) return safeExec('questionnaire');
  if (m.epicScale && !m.wayfound && has('wayfinder')) return safeExec('wayfinder');

  if (m.mudDebt && !m.archRefactored && !m.archSurveyed && has('arch') && S.hoursLeft >= 4) {
    return safeExec('arch');
  }
  if (m.archSurveyed && !m.archPlanned && has('grill')) return safeExec('grill');

  if (m.uiFog && !m.prototyped) {
    if (!m.handoffReady && has('handoff')) return 'handoff';
    if (has('prototype')) return safeExec('prototype');
  }
  if (m.uiFog && !m.prototypeReturned && has('handoff')) return 'handoff';

  if (!m.grilled && has('grill')) return safeExec('grill');
  if (!m.grilled && has('grill-me')) return safeExec('grill-me');

  if (m.multiTicket && !m.specDone && has('to-spec')) return safeExec('to-spec');
  if (m.multiTicket && !m.ticketsDone && has('to-tickets')) return safeExec('to-tickets');
  if (m.humanWall && !m.wizardDone && has('wizard')) return safeExec('wizard');

  if (m.multiTicket) {
    const preClearHours = (S.contextK + cost('implement') > smartMax && has('clear')) ? hourCost(S, 'clear') : 0;
    const serialNeedHours = preClearHours + (m.ticketsRemaining >= 2
      ? hourCost(S, 'implement') * 2 + hourCost(S, 'clear')
      : hourCost(S, 'implement'));
    if (
      has('implement-spec')
      && (
        (S.shelf.glossary && !m.specCompacted && S.repoHealth >= 55)
        || (m.ticketsRemaining >= 2 && S.hoursLeft < serialNeedHours)
      )
    ) {
      if (S.contextK + cost('implement-spec') > ZONE_THRESHOLDS.RISK_MAX && has('clear')) return 'clear';
      return 'implement-spec';
    }
    if (m.implementDirtyInWindow && has('clear')) return 'clear';
    if (S.contextK + cost('implement') > smartMax && has('clear')) return 'clear';
    if (has('implement')) return 'implement';
    return safeExec('implement-spec');
  }

  const ensureLegal = (choice) => {
    if (choice && has(choice)) return choice;
    if (has('clear')) return 'clear';
    if (has('wait')) return 'wait';
    const first = legal[0];
    return first ? (typeof first === 'string' ? first : first.id) : choice;
  };

  if (isReadyForClear(S) && S.hoursLeft >= hourCost(S, 'clear') + hourCost(S, 'implement') && has('clear')) {
    return 'clear';
  }
  if ((S.contextK + cost('implement') > ZONE_THRESHOLDS.SMART_MAX || m.windowCompacted) && S.hoursLeft >= 2) {
    if (has('subagent') && !m.subagentReviewed && S.contextK + cost('subagent') <= ZONE_THRESHOLDS.RISK_MAX) return 'subagent';
  }
  return ensureLegal(safeExec('implement'));
}

// --- R14: Explicit Hint Request (NEVER automatic!) ---

const HINT_REASONS = {
  setup: 'Настрой репо через /setup-matt-pocock-skills — трекерным скиллам нужны docs/agents.',
  grill: 'Прожарь задачу через /grill-with-docs — GLOSSARY.md и ADR лягут на Полку на всю неделю.',
  'grill-me': '/grill-me быстрее, но сгорит при /clear. Для репо лучше /grill-with-docs.',
  'wait-what': 'Бот запутался в жаргоне — перескажи блок простым языком через /wait-what (+6k).',
  triage: 'Чужой бэклог сырой — прогони /triage до сборки.',
  diagnose: 'Лови плавающий баг целиком в одном окне через /diagnosing-bugs без /clear посередине.',
  research: 'Вынеси разведку незнакомого API в фон через /research — всего 8k в основном Стеке.',
  arch: 'Сделай обзор через /improve-codebase-architecture, а кандидата прогони через /grill-with-docs.',
  questionnaire: 'Не гадай за коллегу — отправь /to-questionnaire, ответы вернутся материалом в поток.',
  wizard: 'Ключи и секреты выдают только человеку — запусти интерактивный /wizard.',
  wayfinder: 'Разложи крупную задачу картой /wayfinder: карта — одна сессия, развилки — по одной после /clear.',
  handoff: 'Уведи ветку макета через /handoff в $TMPDIR, а потом верни выводы обратно.',
  prototype: 'Проверь спорный UI или логику на выбросной ветке через /prototype.',
  'to-spec': 'Зафиксируй спеку и чистые швы на Полке через /to-spec в том же окне.',
  'to-tickets': 'Нарежь спеку на вертикальные срезы через /to-tickets.',
  'implement-spec': 'Спека и глоссарий на Полке — запускай веер субагентов /implement-spec без /clear родителя.',
  implement: 'Собери тикет через /implement — с чистым окном /code-review пройдёт без возврата.',
  clear: 'Артефакты уже на Полке — очисти Стек через /clear, чтобы Бот вернулся в Умную зону.',
  compact: 'Фаза ещё не закрыта, а Стек подбирается к торнадо — сожми хвост через /compact.',
  subagent: 'Вынеси тяжёлые логи или ревью в Subagent — в основной Стек вернётся выжимка +4k.',
  'retro-a': 'Окно ещё открыто — возьми синергию /retro до очистки, пока доступен выбор из двух.',
  'retro-log': 'Окно уже очищено, но /retro всё ещё прочитает лог сессии и даст синергию среды.',
  review_fix: 'Есть запас часов — почини дефект ревью чисто и сбереги Здоровье репо.',
  review_push: 'Часы на исходе — пропихни PR сейчас, пожертвовав частью Здоровья репо.',
  choose_node_0: 'Сравни риск и награду обеих веток карты и выбери узел дня.',
  finish_run: 'Пятница-босс побеждён! Зафиксируй рекорд или рискни пойти в Овертайм.',
};

export function requestHint(S) {
  const legal = legalActionIds(S);
  const actionId = recommendAction(S, legal);
  if (S.boss && S.boss.active) {
    const atk = S.boss.currentAttack;
    const isSuper = actionId === 'boss_super';
    const isGuard = actionId === 'boss_guard';
    return {
      actionId,
      speaker: 'bot',
      emotion: 'focus',
      bark: 'Тсс! Мэтт не подскажет — слушай меня!',
      text: isSuper
        ? `Ульта заряжена на 100%! Жми «УЛЬТА: /retro + веер» — снесёт −${BOSS_MOVES.boss_super.superDmg} HP и пробьёт любую атаку!`
        : isGuard
          ? `Осторожно, «${atk.name}» — это обманка! Не бей скиллом, жми «🛡 Глухой блок», чтобы перехватить и оглушить Мэтта!`
          : `Мэтт готовит «${atk.name}»! Отбей его приёмом «${atk.counterLabel}» и НЕ жми вайбкод!`,
    };
  }
  const text = HINT_REASONS[actionId] || 'Сверь Контекст Бота с Полкой репо и выбери следующий шаг.';
  return {
    actionId,
    speaker: 'matt',
    emotion: 'explain',
    bark: 'Держи ориентир — смотри на Полку.',
    text,
  };
}

// --- Knowledge Tag Evaluation (K1-K16 synced with design/knowledge.json) ---

export function evaluateTags(S, actionId) {
  const m = S.mission;
  const out = [`content:${m ? m.kind : 'run'}`];
  if (actionId === 'wait' || actionId.startsWith('choose_node_') || actionId === 'finish_run' || actionId === 'enter_overtime') {
    return out;
  }
  if (actionId === 'review_fix' || actionId === 'review_push') {
    out.push(actionId === 'review_fix' ? 'K8:follow' : 'K8:tradeoff');
    return out;
  }

  if (m.retroWindow) {
    if (isRetroTakeAction(actionId)) out.push('K10:follow');
    else if (actionId === 'clear' && !m.retroCleared) out.push('K10:soft-clear');
    else out.push('K10:skip');
    return out;
  }

  const cost = tokenCost(S, actionId);
  if (cost > 0 && S.contextK + cost > ZONE_THRESHOLDS.RISK_MAX) {
    out.push('K3:violate');
    return out;
  }

  if (TRACKER_SKILLS.has(actionId) && !S.shelf.docsAgents) {
    out.push('K1:violate');
    return out;
  }
  if (actionId === 'setup') {
    out.push(!S.shelf.docsAgents ? 'K1:follow' : 'K1:violate');
    return out;
  }

  if (actionId === 'clear') {
    if (isReadyForClear(S)) out.push('K4:follow');
    else if (!S.shelf.spec && m.grilled && (m.grillSource === 'stack' || m.multiTicket)) out.push('K3:violate', 'K4:violate');
    else out.push('K4:violate');
    return out;
  }
  if (actionId === 'compact') {
    out.push(hasOpenWork(S) && S.contextK >= getCompactMinK(S) ? 'K3:follow' : 'K4:violate');
    return out;
  }
  if (actionId === 'handoff') {
    out.push(isReadyForHandoffOut(m) || isReadyForHandoffBack(m) ? 'K5:follow' : 'K4:violate');
    return out;
  }
  if (actionId === 'subagent') {
    out.push(canSubagentHelp(S) ? 'K4:follow' : 'K4:violate');
    return out;
  }
  if (actionId === 'wait-what') {
    out.push(m.jargonFog && !m.jargonCleared ? 'K13:follow' : 'K13:violate');
    return out;
  }
  if (m.jargonFog && !m.jargonCleared) {
    out.push('K13:violate');
    return out;
  }

  if (actionId === 'triage') {
    out.push(m.backlogChaos && !m.triaged ? 'K9:follow' : 'K9:violate');
    return out;
  }
  if (actionId === 'diagnose') {
    out.push(m.bugActive && !m.bugFixed ? 'K15:follow' : 'K15:violate');
    return out;
  }
  if (actionId === 'arch') {
    out.push(m.mudDebt && !m.archSurveyed ? 'K16:follow' : 'K16:violate');
    return out;
  }
  if (actionId === 'research') {
    out.push(m.externalUnknown && !m.researched ? 'K11:follow' : 'K11:violate');
    return out;
  }
  if (actionId === 'questionnaire') {
    out.push(m.stakeholderBlocked && !m.questionnaireDone ? 'K12:follow' : 'K12:violate');
    return out;
  }
  if (actionId === 'wizard') {
    out.push(m.humanWall && !m.wizardDone ? 'K12:follow' : 'K12:violate');
    return out;
  }
  if (actionId === 'wayfinder') {
    out.push(m.epicScale && !m.wayfound && !m.wayfinderJustWorkedInWindow ? 'K14:follow' : 'K14:violate');
    return out;
  }
  if (actionId === 'grill') {
    if (m.externalUnknown && !m.researched) out.push('K11:violate');
    else if (!m.grilled || (m.archSurveyed && !m.archPlanned)) out.push('K2:follow');
    else out.push('K2:violate');
    return out;
  }
  if (actionId === 'grill-me') {
    if (m.externalUnknown && !m.researched) out.push('K11:violate');
    else if (!m.grilled) out.push('K2:tradeoff');
    else out.push('K2:violate');
    return out;
  }
  if (actionId === 'prototype') {
    const okProto = m.uiFog && !m.prototyped && m.handoffReady && (!m.epicScale || m.wayfound);
    out.push(okProto ? 'K5:follow' : 'K5:violate');
    return out;
  }
  if (actionId === 'to-spec') {
    const ready = m.multiTicket && !m.specDone && m.triaged && m.bugFixed
      && m.researched && m.questionnaireDone && m.wayfound && m.grilled
      && (!m.uiFog || m.prototypeReturned);
    out.push(ready ? 'K6:follow' : 'K6:violate');
    return out;
  }
  if (actionId === 'to-tickets') {
    out.push(m.multiTicket && m.specDone && !m.ticketsDone ? 'K6:follow' : 'K6:violate');
    return out;
  }
  if (actionId === 'implement' || actionId === 'implement-spec') {
    if (hasOpenWork(S)) {
      out.push('K7:violate');
      return out;
    }
    if (actionId === 'implement-spec' && !m.multiTicket) {
      out.push('K7:violate');
      return out;
    }
    if (actionId === 'implement' && m.multiTicket && m.implementDirtyInWindow) {
      out.push('K7:violate');
      return out;
    }
    out.push('K7:follow', 'K8:follow');
    return out;
  }
  return out;
}

// --- Stage Progression, Free Run Map Transitions & Weekly Trail ---

function resetStageShelf(S) {
  S.shelf.spec = false;
  S.shelf.tickets = false;
  S.shelf.ticketsTotal = 0;
  S.shelf.ticketsDoneCount = 0;
  S.shelf.prototypeBranch = false;
  S.shelf.researchDoc = false;
  S.shelf.questionnaireDoc = false;
  S.shelf.wizardScript = false;
  S.shelf.wayfinderMap = null;
  S.shelf.subagentReport = false;
  S.synergyState = { usesThisStage: {}, triggeredThisStep: [] };
}

function applyWeeklyTrailToStage(S, nextMission) {
  const trail = S.trail || {};
  nextMission.trailEffects = [];

  if (!S.shelf.glossary && trail.skippedGlossary && nextMission.num >= 5 && !nextMission.jargonFog) {
    nextMission.jargonFog = true;
    nextMission.jargonCleared = false;
    nextMission.startStack.push({
      id: `trail-jargon-${nextMission.num}`,
      kind: 'jargon',
      label: 'Разнобой терминов (нет GLOSSARY)',
      tokensK: 14,
      noise: true,
      jargon: true,
      ephemeral: true,
      compacted: false,
      clarified: false,
    });
    nextMission.trailEffects.push({
      id: 'missing-glossary-jargon',
      label: 'Нет GLOSSARY.md — Бот путается в терминах',
    });
  }

  if (trail.unresolvedDebt > 0 && !S.shelf.archDebtCleared) {
    const halved = hasChip(S, 'deep_modules');
    const taxK = halved ? 3 : 6;
    const riskAdd = halved ? 7 : 14;
    nextMission.trailEffects.push({
      id: 'unresolved-debt-tax',
      label: `Шлейф техдолга: +${taxK}k токенов и +${riskAdd}% риска ревью${halved ? ' (смягчён чипом)' : ''}`,
    });
    if (nextMission.num === 10 && !nextMission.bugActive && !(S.run && S.run.active)) {
      nextMission.bugActive = true;
      nextMission.bugFixed = false;
      nextMission.redLoopBuilt = false;
      nextMission.hoursBudget += 1;
      nextMission.trailEffects.push({
        id: 'debt-echo-bug',
        label: 'Эхо-баг из-за неубранного техдолга!',
      });
    }
  }
  if (Array.isArray(nextMission.overtimeModifiers) && nextMission.overtimeModifiers.length > 0) {
    nextMission.trailEffects.push({
      id: 'overtime-escalation',
      label: `Овертайм · День ${nextMission.runDay}: ${nextMission.overtimeModifiers.join(' · ')}`,
    });
  }
  nextMission.turnBudget = nextMission.hoursBudget;
}

export function computeRank(S) {
  if (!S) return { rank: 'B', score: 0, label: 'Крепкий релиз' };
  const health = S.repoHealth ?? 100;
  const bad = S.badMoves || 0;
  const tornadoes = (S.trail && S.trail.tornadoHits) || 0;
  const score = (S.score || 0) + Math.round(health * 1.5) + (S.hoursLeft || 0) * 12;
  if (tornadoes === 0 && health >= 85 && bad <= 2 && score >= 280) {
    return { rank: 'S', score, label: 'Эталонный релиз' };
  }
  if (tornadoes === 0 && health >= 70 && score >= 170) {
    return { rank: 'A', score, label: 'Уверенный релиз' };
  }
  if (health >= 45) {
    return { rank: 'B', score, label: 'Рабочий релиз' };
  }
  return { rank: 'C', score, label: 'На грани срыва' };
}

export function getAvailableDenisHack(S) {
  const m = S && S.mission;
  if (!m || m.tutorial || m.retroWindow || m.pendingReviewChoice || m.denisHackUsedThisStage) return null;
  if (S.boss && S.boss.active) return null;
  if (S.run && S.run.active && S.run.phase !== 'stage') return null;
  const inRun = Boolean(S.run && S.run.active);
  if (!inRun && (m.act < 2 || S.stage < 3)) return null;
  const pressured = S.hoursLeft <= 7 || S.contextK > getEffectiveSmartMax(S) * 0.85 || S.stage >= 5 || inRun;
  if (!pressured) return null;

  const hasNoise = (S.stack || []).some((b) => b.noise && !b.jargon && b.tokensK >= 14);
  if ((m.bugActive && !m.bugFixed) || hasNoise) {
    return DENIS_HACKS.find((h) => h.id === 'hack_ts_ignore');
  }
  if ((m.externalUnknown && !m.researched) || (m.stakeholderBlocked && !m.questionnaireDone) || (m.humanWall && !m.wizardDone)) {
    return DENIS_HACKS.find((h) => h.id === 'hack_copypaste');
  }
  if (!m.grilled || (m.multiTicket && !m.specDone)) {
    return DENIS_HACKS.find((h) => h.id === 'hack_make_pretty');
  }
  return null;
}

function enterMissionStage(S, nextMission, tookRetro) {
  resetStageShelf(S);
  applyWeeklyTrailToStage(S, nextMission);
  S.mission = nextMission;
  S.handSlots = [];

  const personaHours = (S.persona && S.run && S.run.active) ? (S.persona.hoursDelta || 0) : 0;
  const gremlinHours = hasChip(S, 'hotfix_gremlin') ? 2 : 0;
  const carryBonus = S.nextStageBonusHours || 0;
  S.nextStageBonusHours = 0;
  S.hoursLimit = Math.max(5, nextMission.hoursBudget + carryBonus + personaHours + gremlinHours);
  S.hoursLeft = S.hoursLimit;

  if (hasChip(S, 'deep_modules')) {
    S.repoHealth = clamp(S.repoHealth + 3, 0, S.maxRepoHealth);
    markSynergyTriggered(S, 'deep_modules');
  }

  S.stack = clone(nextMission.startStack || []);
  if (tookRetro && S.stack.length > 0) {
    const noisy = S.stack.find((b) => b.noise);
    if (noisy && noisy.tokensK > 8) noisy.tokensK -= 4;
  }
  if (hasChip(S, 'hotfix_gremlin')) {
    S.stack.push({
      id: `gremlin-noise-${S.stage + 1}`,
      kind: 'logs',
      label: 'Ночной хотфикс-шум',
      tokensK: 10,
      noise: true,
      jargon: false,
      ephemeral: true,
      compacted: false,
      clarified: false,
    });
  }
  if (S.shelf && Array.isArray(S.shelf.denisBombs) && S.shelf.denisBombs.includes('hack_copypaste')) {
    S.stack.push({
      id: `denis-bomb-copy-${S.stage + 1}`,
      kind: 'logs',
      label: 'Копипаст Дениса (хвост)',
      tokensK: 20,
      noise: true,
      jargon: false,
      ephemeral: true,
      compacted: false,
      clarified: false,
    });
  }

  // Round 11 P1 fix: fresh_glossary actually clears starting jargon block AND consumes its 1/1 use!
  if (S.shelf.glossary && hasChip(S, 'fresh_glossary') && nextMission.jargonFog && !nextMission.jargonCleared && consumeSynergyUse(S, 'fresh_glossary')) {
    S.stack = S.stack.filter((b) => !b.jargon);
    nextMission.jargonFog = false;
    nextMission.jargonCleared = true;
    nextMission.trailEffects = [
      ...(nextMission.trailEffects || []),
      { id: 'fresh-glossary-start', label: 'Свежий словарь сразу погасил стартовый жаргон Бота.' },
    ];
  }

  // F8 fix: Guaranteed Overtime curse on short bugOnly nodes fires on entry (rotating jargon_burst / oauth_wall)!
  if (nextMission.overtimeGuaranteedEvent && nextMission.bugOnly && (!Array.isArray(nextMission.midEventsFired) || nextMission.midEventsFired.length === 0)) {
    nextMission.midEventsFired = Array.isArray(nextMission.midEventsFired) ? nextMission.midEventsFired : [];
    const lastOtEvent = (S.run && S.run.lastOvertimeEvent) || '';
    if (lastOtEvent === 'jargon_burst' && !nextMission.humanWall) {
      nextMission.midEventsFired.push('oauth_wall');
      if (S.run) S.run.lastOvertimeEvent = 'oauth_wall';
      nextMission.humanWall = true;
      nextMission.wizardDone = false;
      if (S.hoursLeft <= 5) {
        S.hoursLeft += 1;
        S.hoursLimit = Math.max(S.hoursLimit, S.hoursLeft);
      }
      nextMission.activeMidEvent = clone(MID_STAGE_EVENTS.oauth_wall);
    } else {
      nextMission.midEventsFired.push('jargon_burst');
      if (S.run) S.run.lastOvertimeEvent = 'jargon_burst';
      if (S.shelf.glossary && hasChip(S, 'fresh_glossary') && consumeSynergyUse(S, 'fresh_glossary')) {
        nextMission.trailEffects = [
          ...(nextMission.trailEffects || []),
          { id: 'fresh-glossary-overtime', label: 'Свежий словарь погасил овертайм-всплеск жаргона Бота.' },
        ];
      } else {
        S.stack.push({
          id: `ot-jargon-${S.stage + 1}`,
          kind: 'jargon',
          label: 'Овертайм-жаргон Бота',
          tokensK: 10,
          noise: true,
          jargon: true,
          ephemeral: true,
          compacted: false,
          clarified: false,
        });
        nextMission.jargonFog = true;
        nextMission.jargonCleared = false;
        if (S.hoursLeft <= 5) {
          S.hoursLeft += 1;
          S.hoursLimit = Math.max(S.hoursLimit, S.hoursLeft);
        }
        nextMission.activeMidEvent = clone(MID_STAGE_EVENTS.jargon_burst);
      }
    }
  }

  trimStackToCap(S, 124);

  // Round 11 (Q5-A / Q12-A): Optional 1-line Lena Caprice on Act 2-3 / Free Run / Daily
  nextMission.stageMistakes = 0;
  nextMission.stageCompacted = false;
  nextMission.stageExceededSmart = false;
  nextMission.denisHackUsedThisStage = false;
  nextMission.capriceDone = false;
  if (!nextMission.tutorial && (nextMission.act >= 2 || (S.run && S.run.active) || (S.daily && S.daily.active))) {
    const capIdx = Math.floor(deterministicFloat(S.seed, S.stage + 3, nextMission.num || 1, 59) * LENA_CAPRICES.length);
    nextMission.caprice = clone(LENA_CAPRICES[capIdx] || LENA_CAPRICES[0]);
  } else {
    nextMission.caprice = null;
  }

  S.planningContextLost = false;
  S.levelLog = [];
  S.handSalt = (S.handSalt || 0) + 1;
  S.activeStrip = (!S.practiceMode && !(S.run && S.run.active) && !(S.daily && S.daily.active) && nextMission.stripBefore && COMIC_STRIPS[nextMission.stripBefore])
    ? COMIC_STRIPS[nextMission.stripBefore]
    : null;
  syncMirrors(S);
}

function makeRunMapMission(day, dayLabel, overtimeDay = 0) {
  const isOt = overtimeDay > 0;
  const otTitle = isOt ? getOvertimeDayLabel(day, overtimeDay) : `${dayLabel} · Выбор маршрута`;
  const title = isOt ? otTitle : `${dayLabel} · Выбор маршрута`;
  const text = overtimeDay >= 3
    ? 'Бот шепчет: «Почему календарь пошёл по кругу? Мэтт что-то скрывает — попробуй нажать на его портрет…»'
    : (isOt
      ? 'Овертайм в разгаре! Выбери один из двух узлов на карте — нагрузка растёт, но и рекорд выше.'
      : (day === 1
        ? 'Свободный забег по сиду! Выбери один из двух узлов на Понедельник — до Пятницы-босса 5 дней.'
        : `Новый день забега (${dayLabel}). Сравни риск и награду двух узлов и выбери следующий маршрут.`));
  const bark = overtimeDay >= 3
    ? 'Погоди… мы уже были в этом дне?!'
    : (day === 1 ? 'Выбери первый узел забега!' : 'Выбери маршрут на следующий день.');

  return {
    num: 10,
    kind: `run_map_day_${day}`,
    archetype: 'run_map',
    scenarioId: 'run-map',
    domain: 'payments',
    domainLabel: isOt ? 'Овертайм' : 'Свободный забег',
    title,
    act: day <= 2 ? 2 : 3,
    day: isOt ? getOvertimeDayLabel(day, overtimeDay) : dayLabel,
    beat: 'map',
    difficulty: Math.min(5, 2 + day),
    smartZoneOverride: isOt ? getOvertimeSmartMax(overtimeDay) : null,
    tutorial: false,
    tutorialShieldUsed: false,
    multiTicket: false,
    needsGrill: false,
    bugOnly: false,
    publishPr: false,
    stripBefore: null,
    intro: {
      speaker: overtimeDay >= 3 ? 'bot' : 'matt',
      emotion: overtimeDay >= 3 ? 'focus' : (day === 1 ? 'explain' : 'calm'),
      text,
      bark,
    },
    hoursBudget: 0,
    turnBudget: 0,
    startTokens: 0,
    startStack: [],
    complications: [],
    denisDecoy: null,
    archCandidateTitle: '',
    wayfinderConfig: null,
    jargonFog: false,
    backlogChaos: false,
    mudDebt: false,
    bugActive: false,
    externalUnknown: false,
    stakeholderBlocked: false,
    epicScale: false,
    uiFog: false,
    humanWall: false,
    jargonCleared: true,
    triaged: true,
    archSurveyed: false,
    archPlanned: false,
    archRefactored: true,
    archCleaned: true,
    bugFixed: true,
    redLoopBuilt: true,
    researched: true,
    questionnaireDone: true,
    wayfound: true,
    wayfinderJustWorkedInWindow: false,
    grilled: true,
    grillSource: 'none',
    handoffReady: false,
    prototyped: true,
    prototypeReturned: true,
    specDone: true,
    specCompacted: false,
    ticketsDone: true,
    ticketsTotal: 1,
    ticketsRemaining: 1,
    planningInWindow: false,
    implementDirtyInWindow: false,
    windowCompacted: false,
    subagentReviewed: false,
    reviewBouncedOnce: false,
    wizardDone: true,
    prMerged: false,
    retroWindow: false,
    retroCleared: false,
    retroChoices: [],
    trailEffects: [],
    midEventsFired: [],
    pendingReviewChoice: null,
    activeMidEvent: null,
    cascade: [],
  };
}

function advanceStage(S, tookRetro) {
  S.stagesCleared = (S.run && S.run.active)
    ? S.stagesCleared + 1
    : Math.min(S.totalStages, S.stagesCleared + 1);
  if (S.mission && S.mission.scenarioId && !S.playedScenarios.includes(S.mission.scenarioId)) {
    S.playedScenarios.push(S.mission.scenarioId);
  }

  // --- Free Run branching progression ---
  if (S.run && S.run.active) {
    const r = S.run;
    const m = S.mission;
    if (m.bonusHoursOnClear > 0) {
      r.bonusHoursCarry = (r.bonusHoursCarry || 0) + m.bonusHoursOnClear;
    }
    const dayEntry = r.mapDays.find((d) => d.day === r.day);
    if (dayEntry) dayEntry.completed = true;
    r.completedNodes.push({
      day: r.day,
      overtimeDay: r.overtimeDay,
      nodeId: m.runNodeId,
      type: m.runNodeType,
      scenarioId: m.scenarioId,
      title: m.title,
    });

    S.mission.retroWindow = false;
    S.mission.retroCleared = false;

    // Beat Friday Boss (Day 5) or an Overtime day -> enter overtime_choice!
    if (r.day >= 5) {
      r.bossDefeated = true;
      r.phase = 'overtime_choice';
      S.lastStamp = r.isOvertime ? `ОВЕРТАЙМ · ДЕНЬ ${r.day} ЗАКРЫТ!` : 'ПЯТНИЦА-БОСС ПРОЙДЕН!';
      S.lastConsequence = 'Можно зафиксировать рекорд или пойти в бесконечный Овертайм за новым рекордом.';
      S.lastBark = { speaker: 'lena', emotion: 'happy', text: 'Прод стоит! Идём в Овертайм?' };
      syncMirrors(S);
      return;
    }

    // Advance from Day 1..3 -> next day's 2-node fork; Day 4 -> Day 5 Friday Boss
    r.day += 1;
    S.stage += 1;
    if (r.day < 5) {
      const fork = buildRunDayFork(S.seed, r.day, r.usedScenarioIds, 0);
      r.currentChoices = fork;
      const nextEntry = r.mapDays.find((d) => d.day === r.day);
      if (nextEntry) nextEntry.choices = fork;
      const dayLabel = (nextEntry && nextEntry.label) || `День ${r.day}`;
      resetStageShelf(S);
      S.stack = [];
      S.hoursLeft = 0;
      S.hoursLimit = 0;
      S.mission = makeRunMapMission(r.day, dayLabel, 0);
      r.phase = 'map';
      S.lastStamp = `ДЕНЬ ${r.day} · ВЫБЕРИ ВЕТКУ`;
      S.lastConsequence = S.mission.intro.text;
      S.lastBark = { speaker: 'matt', emotion: 'calm', text: S.mission.intro.bark };
      syncMirrors(S);
      return;
    }

    // Day 5: Friday Boss!
    const bossNode = buildRunBossNode(S.seed, r.usedScenarioIds);
    r.usedScenarioIds.push(bossNode.scenarioId);
    const bossEntry = r.mapDays.find((d) => d.day === 5);
    if (bossEntry) {
      bossEntry.choices = [bossNode];
      bossEntry.chosenNodeId = bossNode.nodeId;
    }
    r.currentChoices = [];
    r.phase = 'stage';
    const carry = (r.bonusHoursCarry || 0) + (S.nextStageBonusHours || 0);
    r.bonusHoursCarry = 0;
    S.nextStageBonusHours = 0;
    const bossMission = buildRunNodeMission(bossNode, S.seed, TIER_CONFIG[S.tier] || TIER_CONFIG[2], {
      bonusHoursCarry: carry,
      overtimeDay: 0,
    });
    enterMissionStage(S, bossMission, tookRetro);
    S.lastStamp = 'ПЯТНИЦА · БОСС!';
    S.lastConsequence = bossMission.intro.text;
    S.lastBark = { speaker: bossMission.intro.speaker, emotion: bossMission.intro.emotion, text: bossMission.intro.bark };
    syncMirrors(S);
    return;
  }

  // --- Standard Campaign progression ---
  // Also ensure activeStrip stays null when daily mode finishes (no campaign epilogue strip)
  if (S.stagesCleared >= S.totalStages) {
    S.mission.retroWindow = false;
    S.epilogue = computeEpilogueArchetype(S);
    S.activeStrip = (S.practiceMode || (S.daily && S.daily.active)) ? null : COMIC_STRIPS.strip_victory_epilogue;
    S.lastStamp = S.daily && S.daily.active
      ? `ГРИЛЬ ДНЯ #${S.daily.dayNumber} ПРОЙДЕН!`
      : (S.practiceMode ? `ЭТАП ${S.mission.num} ЗАКРЫТ!` : 'НЕДЕЛЯ В ПРОДЕ!');
    S.ok = true;
    syncMirrors(S);
    return;
  }

  const nextMission = S.future.shift();
  S.stage += 1;
  enterMissionStage(S, nextMission, tookRetro);
}

export function status(S) {
  if (S.boss && S.boss.active) {
    if (S.boss.bossHp <= 0) return 'won';
    if (S.boss.playerHp <= 0) return 'lost';
    return 'playing';
  }
  if (S.run && S.run.active) {
    if (S.run.phase === 'finished') return 'won';
    if (S.repoHealth <= 0) return 'lost';
    if (S.run.phase === 'stage' && S.hoursLeft <= 0 && !S.mission.retroWindow && !S.mission.pendingReviewChoice) {
      return 'lost';
    }
    return 'playing';
  }
  if (S.stagesCleared >= S.totalStages) return 'won';
  if (S.repoHealth <= 0) return 'lost';
  if (S.hoursLeft <= 0 && !(S.mission && (S.mission.retroWindow || S.mission.pendingReviewChoice))) return 'lost';
  return 'playing';
}

// --- Outcome Recording ---

function recordOutcome(S, actionId, ok, notice, stamp, {
  consequence = '',
  speaker = 'matt',
  emotion = 'calm',
  bark = '',
  cascade = [],
  ...extra
} = {}) {
  S.lastAction = actionId;
  S.ok = ok;
  S.lastNotice = notice;
  S.lastStamp = stamp;
  S.lastConsequence = consequence;
  S.lastBark = bark ? { speaker, emotion, text: bark } : null;
  S.lastCascade = cascade;
  if (ok) {
    S.goodMoves += 1;
    S.handSalt = (S.handSalt || 0) + 1;
    if (!S.playedSkills.includes(actionId)) S.playedSkills.push(actionId);
  } else {
    S.badMoves += 1;
    if (S.mission) S.mission.stageMistakes = (S.mission.stageMistakes || 0) + 1;
  }
  S.events = [{ kind: notice, action: actionId, ok, stamp, consequence, speaker, emotion, bark, cascade, ...extra }];
  syncMirrors(S);
}

function checkLossCause(S, fallback = 'repoHealth') {
  if (S.repoHealth <= 0) S.lastCause = fallback;
  else if (
    S.hoursLeft <= 0
    && !S.mission.retroWindow
    && !S.mission.pendingReviewChoice
    && (!(S.run && S.run.active) || S.run.phase === 'stage')
    && S.stagesCleared < S.totalStages
  ) {
    S.lastCause = 'deadline';
  }
}

// --- Deterministic Mid-Stage Events (oauth_wall, jargon_burst) ---

function maybeTriggerMidStageEvent(S, lastActionId) {
  const m = S.mission;
  if (!m || m.tutorial || m.retroWindow || m.pendingReviewChoice) return;
  if (!S.ok) return;
  if (['clear', 'compact', 'handoff', 'subagent', 'wait', 'wait-what', 'wizard', 'setup'].includes(lastActionId)) return;

  const known = knownSkills(m.num || 1);
  const inRun = Boolean(S.run && S.run.active);
  const dailyMod = S.daily && S.daily.active && S.daily.modifier ? S.daily.modifier.id : null;
  const smartMax = getEffectiveSmartMax(S);
  const curseMult = (S.persona && inRun) ? (S.persona.curseMult || 1) : 1;
  const hasPrettyBomb = Boolean(S.shelf && Array.isArray(S.shelf.denisBombs) && S.shelf.denisBombs.includes('hack_make_pretty'));
  const lastOtEvent = (S.run && S.run.lastOvertimeEvent) || '';
  const roll = deterministicFloat(S.seed, S.stage * 17 + (m.runDay || m.num), S.turn, S.contextK);

  // Event 1: jargon_burst in Risk Zone (>smartMax), or Overtime rotation, or Denis's make-pretty bomb!
  const jargonReady = !m.jargonFog || m.jargonCleared;
  const overtimeForceJargon = Boolean(
    m.overtimeGuaranteedEvent
    && m.midEventsFired.length === 0
    && (m.humanWall || m.bugOnly || lastOtEvent === 'oauth_wall')
  );
  const jargonChance = hasPrettyBomb ? 0.95 : (dailyMod === 'jargon_storm' ? 0.9 : Math.min(0.85, (inRun ? 0.34 : 0.22) * curseMult));
  if (
    ((S.contextK > smartMax && S.contextK <= ZONE_THRESHOLDS.RISK_MAX) || overtimeForceJargon || hasPrettyBomb)
    && known.has('wait-what')
    && jargonReady
    && !m.midEventsFired.includes('jargon_burst')
    && (overtimeForceJargon || roll < jargonChance)
  ) {
    m.midEventsFired.push('jargon_burst');
    if (S.run && m.overtimeGuaranteedEvent) S.run.lastOvertimeEvent = 'jargon_burst';
    // Synergy: fresh_glossary cancels first jargon burst on stage when GLOSSARY.md is on Shelf!
    if (S.shelf.glossary && hasChip(S, 'fresh_glossary') && consumeSynergyUse(S, 'fresh_glossary')) {
      const syn = RETRO_UPGRADES.find((u) => u.id === 'fresh_glossary');
      S.lastBark = syn.bark;
      S.lastConsequence = 'Свежий словарь на Полке погасил внезапный жаргонный всплеск в Зоне риска!';
      syncMirrors(S);
      return;
    }

    const addK = Math.min(12, Math.max(6, 138 - S.contextK));
    pushStackBlock(S, {
      kind: 'jargon',
      label: 'Внезапный жаргон Бота',
      tokensK: addK,
      noise: true,
      jargon: true,
    });
    m.jargonFog = true;
    m.jargonCleared = false;
    if (S.hoursLeft <= 3) S.hoursLeft += 1; // Fairness guard only when critically low on hours
    m.activeMidEvent = clone(MID_STAGE_EVENTS.jargon_burst);
    S.lastBark = { speaker: m.activeMidEvent.speaker, emotion: m.activeMidEvent.emotion, text: m.activeMidEvent.bark };
    syncMirrors(S);
    return;
  }

  // Event 2: sudden oauth_wall during mid-stage work (rotated in Overtime so OAuth never repeats 3x!)
  const roll2 = deterministicFloat(S.seed, S.stage * 29 + (m.runDay || m.num), S.turn + 5, 41);
  const overtimeForceOauth = Boolean(m.overtimeGuaranteedEvent && m.midEventsFired.length === 0 && lastOtEvent !== 'oauth_wall');
  const oauthChance = Math.min(0.7, (inRun ? 0.26 : 0.14) * curseMult);
  if (
    known.has('wizard')
    && !m.humanWall
    && !m.bugOnly
    && (m.grilled || m.specDone || (overtimeForceOauth && S.turn >= 1))
    && !m.midEventsFired.includes('oauth_wall')
    && (overtimeForceOauth || roll2 < oauthChance)
  ) {
    m.midEventsFired.push('oauth_wall');
    if (S.run && m.overtimeGuaranteedEvent) S.run.lastOvertimeEvent = 'oauth_wall';
    m.humanWall = true;
    m.wizardDone = false;
    if (S.hoursLeft <= 3) S.hoursLeft += 1; // Fairness guard only when critically low on hours
    m.activeMidEvent = clone(MID_STAGE_EVENTS.oauth_wall);
    S.lastBark = { speaker: m.activeMidEvent.speaker, emotion: m.activeMidEvent.emotion, text: m.activeMidEvent.bark };
    syncMirrors(S);
  }
}

// --- Stage Completion (Synergies, Honest /pr, Dilemma 3, Free Run / Campaign) ---

function completeMissionRelease(S, actionId, {
  subagents = 1,
  baseScore = 44,
  diffBonus = 6,
  bugOnlyFinish = false,
  riskyBuild = false,
  reviewClean = true,
  fixedReview = false,
} = {}) {
  const m = S.mission;
  m.prMerged = true;
  m.ticketsRemaining = 0;
  m.activeMidEvent = null;
  if (S.shelf.tickets) S.shelf.ticketsDoneCount = S.shelf.ticketsTotal;

  // Dilemma 3 settlement
  let debtOutcome = null;
  if (m.mudDebt && !m.archRefactored) {
    if (m.archPlanned) {
      m.archRefactored = true;
      m.archCleaned = true;
      S.shelf.archDebtCleared = true;
      S.trail.archRefactors += 1;
      S.trail.unresolvedDebt = 0;
      S.repoHealth = clamp(S.repoHealth + 10, 0, S.maxRepoHealth);
      S.score += 30;
      debtOutcome = 'cleared';
    } else {
      const debtDmg = hasChip(S, 'deep_modules') ? 8 : 16;
      if (hasChip(S, 'deep_modules')) markSynergyTriggered(S, 'deep_modules');
      S.repoHealth = clamp(S.repoHealth - debtDmg, 0, S.maxRepoHealth);
      S.trail.unresolvedDebt += 1;
      debtOutcome = 'skipped';
    }
  }

  // Round 11 (Q5-A): «НА ТОНЕНЬКОГО! ×1.5» bonus on clean risky build + Caprice check!
  const onTheEdge = Boolean(riskyBuild && reviewClean && !fixedReview);
  if (riskyBuild) {
    S.trail.riskBuilds += 1;
    if (onTheEdge) S.trail.onTheEdgeCount = (S.trail.onTheEdgeCount || 0) + 1;
    S.repoHealth = clamp(S.repoHealth - 3, 0, S.maxRepoHealth);
  }
  if (m.windowCompacted) {
    S.repoHealth = clamp(S.repoHealth - 2, 0, S.maxRepoHealth);
  }
  if (actionId === 'implement-spec') S.trail.parallelBuilds += 1;

  // Check optional Lena Caprice completion!
  if (m.caprice) {
    const cid = m.caprice.id;
    const met = (cid === 'no_compact' && !m.stageCompacted)
      || (cid === 'spare_4h' && S.hoursLeft >= 4)
      || (cid === 'clean_smart' && !m.stageExceededSmart)
      || (cid === 'zero_mistakes' && (m.stageMistakes || 0) === 0);
    if (met) {
      m.capriceDone = true;
      S.score += m.caprice.bonusScore || 220;
    }
  }

  // Active Synergies on clean build/review/PR! (Round 11: do NOT let spec_fanout mute reactive cast barks!)
  let synBark = null;
  if (reviewClean && S.shelf.glossary && hasChip(S, 'double_review')) {
    markSynergyTriggered(S, 'double_review');
    const noiseIdx = S.stack.findIndex((b) => b.noise);
    if (noiseIdx >= 0) S.stack.splice(noiseIdx, 1);
    synBark = RETRO_UPGRADES.find((u) => u.id === 'double_review').bark;
  }
  if (reviewClean && m.publishPr && hasChip(S, 'clean_pr')) {
    markSynergyTriggered(S, 'clean_pr');
    S.nextStageBonusHours = (S.nextStageBonusHours || 0) + 1;
    S.repoHealth = clamp(S.repoHealth + 3, 0, S.maxRepoHealth);
    synBark = RETRO_UPGRADES.find((u) => u.id === 'clean_pr').bark;
  }
  if (reviewClean && actionId === 'implement-spec' && hasChip(S, 'spec_fanout')) {
    markSynergyTriggered(S, 'spec_fanout');
    S.repoHealth = clamp(S.repoHealth + 2, 0, S.maxRepoHealth);
  }

  const baseHeal = bugOnlyFinish ? 3 : (subagents >= 3 ? 4 : 3);
  S.repoHealth = clamp(S.repoHealth + baseHeal, 0, S.maxRepoHealth);
  let stagePts = baseScore + m.difficulty * diffBonus;
  if (onTheEdge) stagePts = Math.round(stagePts * 1.5);
  if (riskyBuild && hasChip(S, 'yolo_deploy')) stagePts = Math.round(stagePts * 1.5);
  S.score += stagePts;

  let cascade;
  if (bugOnlyFinish) {
    cascade = ['diagnosing-bugs', 'regression-test'];
  } else {
    cascade = m.publishPr ? ['tdd', 'code-review', 'pr'] : ['tdd', 'code-review'];
  }

  // In Free Run, Friday Boss (Day 5) goes to overtime_choice directly.
  // On Overtime days (Day 6+), honor the node's /retro synergy reward when chips remain! (F9)
  if (S.run && S.run.active && S.run.day === 5) {
    recordOutcome(S, actionId, true, 'runBossCleared', 'БОСС ПЯТНИЦЫ ПРОЙДЕН!', {
      consequence: 'Финальный релиз в проде! Зафиксируй рекорд или рискни уйти в Овертайм.',
      speaker: 'lena',
      emotion: 'happy',
      bark: 'Успели! Прод светится зелёным!',
      cascade,
      subagents,
    });
    advanceStage(S, false);
    return;
  }

  if (S.run && S.run.active && S.run.day > 5 && pickRetroChoices(S).length === 0) {
    S.repoHealth = clamp(S.repoHealth + 12, 0, S.maxRepoHealth);
    S.score += 50;
    recordOutcome(S, actionId, true, 'runOvertimeCleared', `ОВЕРТАЙМ · ДЕНЬ ${S.run.day} ЗАКРЫТ!`, {
      consequence: 'Все 10 синергий уже собраны — бонус +12% Здоровья репо и +50 очков!',
      speaker: 'lena',
      emotion: 'happy',
      bark: 'Все чипы собраны — прод сияет!',
      cascade,
      subagents,
    });
    advanceStage(S, false);
    return;
  }

  const isFinalCampaign = !(S.run && S.run.active) && !S.practiceMode && (S.stagesCleared + 1 >= S.totalStages);
  const isBossPractice = !(S.run && S.run.active) && S.practiceMode && m.num >= STAGE_SLOTS.length;

  if (isFinalCampaign || isBossPractice) {
    const isDaily = Boolean(S.daily && S.daily.active);
    const winNotice = isDaily ? 'dailyWon' : (S.practiceMode ? 'practiceWon' : 'sprintWon');
    const winStamp = isDaily
      ? `ГРИЛЬ ДНЯ #${S.daily.dayNumber} ПРОЙДЕН!`
      : (S.practiceMode ? `ЭТАП ${m.num} ЗАКРЫТ!` : 'РЕЛИЗ В ПРОДЕ!');
    const winConseq = isDaily
      ? 'Оба этапа Гриля дня закрыты! Забирай карточку без спойлеров для Telegram.'
      : (S.practiceMode
        ? 'Тренировочный этап закрыт без сбоев.'
        : 'Все этапы недели пройдены — релиз выдержал пятничный дедлайн!');
    recordOutcome(S, actionId, true, winNotice, winStamp, {
      consequence: winConseq,
      speaker: 'lena',
      emotion: 'happy',
      bark: isDaily ? 'Гриль дня в кармане — делись с командой!' : 'Успели! Прод светится зелёным!',
      cascade,
      subagents,
    });
    advanceStage(S, false);
    return;
  }

  m.retroWindow = true;
  m.retroCleared = false;
  m.retroChoices = pickRetroChoices(S);

  const notice = bugOnlyFinish
    ? 'bugFixedRetro'
    : (subagents >= 3 ? 'prMergedParallel' : 'prMergedSingle');
  const stamp = onTheEdge
    ? 'НА ТОНЕНЬКОГО! ×1.5 · /retro'
    : (bugOnlyFinish
      ? 'БАГ ЗАКРЫТ · /retro!'
      : (m.publishPr ? 'TDD → РЕВЬЮ → PR!' : 'TDD → ВЕТКА ГОТОВА!'));

  // Round 11 (Q3-A): Reactive table-memory team barks driven by S.trail & S.repoHealth!
  const pickReactiveCloseBark = () => {
    if (onTheEdge) return { speaker: 'denis', emotion: 'cocky', text: 'На тоненького! ×1.5 очков — огонь!' };
    if (debtOutcome === 'cleared') return { speaker: 'denis', emotion: 'respect', text: 'Ладно, швы реально работают — беру кофе!' };
    if (debtOutcome === 'skipped') return { speaker: 'denis', emotion: 'cocky', text: 'Видишь, сэкономили час — успеем к демо!' };
    if ((S.trail.unresolvedDebt || 0) > 0 && m.num >= 8) {
      return { speaker: 'denis', emotion: 'panic', text: 'Ладно, мой шестой if реально был лишним…' };
    }
    if ((S.trail.denisHacksUsed || 0) >= 1 && m.denisHackUsedThisStage) {
      return { speaker: 'matt', emotion: 'skeptic', text: 'Успели на скотче. Запишу, какой ценой.' };
    }
    if ((S.trail.tornadoHits || 0) === 0 && S.repoHealth >= 85 && m.num >= 7) {
      return { speaker: 'lena', emotion: 'happy', text: 'Мы правда не горим в четверг?! Отменяю пиццу!' };
    }
    if ((S.trail.reviewBounces || 0) > 0 && fixedReview) {
      return { speaker: 'matt', emotion: 'approve', text: 'Починили в 17:58 — репо цело!' };
    }
    if (m.num === 6) {
      return { speaker: 'denis', emotion: 'respect', text: 'Если Бот всё соберёт сам… дай проверю кейсы!' };
    }
    const fallback = [
      { speaker: 'lena', emotion: 'happy', text: 'Обещаю до вечера скоуп не менять… почти!' },
      { speaker: 'lena', emotion: 'happy', text: 'Стейкхолдеры в восторге, слайды спасены!' },
      { speaker: 'bot', emotion: 'smart', text: 'Зелёный CI — мой любимый цвет!' },
      { speaker: 'matt', emotion: 'approve', text: 'Чистый финиш — бери синергию /retro.' },
    ];
    return fallback[(S.stage + (S.turn || 0)) % fallback.length];
  };

  let consequence;
  if (onTheEdge) {
    consequence = 'Чистая сборка из Зоны риска — премия «НА ТОНЕНЬКОГО! ×1.5»! Запусти /retro до /clear.';
  } else if (fixedReview) {
    consequence = 'Дефект ревью исправлен чисто — релиз закрыт! Запусти /retro до /clear.';
  } else if (debtOutcome === 'cleared') {
    consequence = 'Глубокий модуль в репо — налог техдолга снят навсегда! Запусти /retro до /clear.';
  } else if (debtOutcome === 'skipped') {
    consequence = 'Собрали поверх кома грязи — часы сэкономлены, но техдолг аукнется позже. Пора в /retro.';
  } else if (bugOnlyFinish) {
    consequence = 'Баг воспроизведён, исправлен и закрыт тестом в одном окне. Пора в /retro до очистки.';
  } else if (riskyBuild) {
    consequence = 'Сборка проскочила в Зоне риска и сэкономила часы. Запусти /retro до /clear.';
  } else if (subagents >= 3) {
    consequence = 'Субагенты собрали ветку параллельно — можно брать синергию /retro до очистки.';
  } else {
    consequence = 'Срез прошёл тесты и ревью. Запусти /retro до /clear ради выбора чипов среды.';
  }

  const barkObj = pickReactiveCloseBark() || synBark;

  recordOutcome(S, actionId, true, notice, stamp, {
    consequence,
    speaker: barkObj.speaker,
    emotion: barkObj.emotion,
    bark: barkObj.text,
    cascade,
    subagents,
    riskyBuild,
    onTheEdge,
  });
}

const TORNADO_JUNK_LABELS = [
  'Переписал utils на Rust',
  'Удалил тесты ради зелёного CI',
  'Нашёл файл fixtures/denis.json',
  'Изобрёл фреймворк в хелпере',
  'Попытался выйти из песочницы eval',
  'Стектрейс длиной в ипотеку',
  'Починил баг, удалив фичу',
];

// Round 10 (Q2-A + Q8): Secret Fighting-Game Boss — «Тёмный Мэтт · Автор Правил» (220 HP, Phase 2 <= 120, Feint & Controlled CD-Conflicts)
export const BOSS_ATTACKS = [
  {
    id: 'vibe_flood',
    phase: 1,
    name: 'ЗАЛП ВАЙБКОДА',
    badge: 'ПЕРЕГРЕВ СЕССИИ',
    telegraph: 'Всю историю недели в один чат! Полка подождёт — давай докрутим прямо поверх каши!',
    counterId: 'boss_clear',
    counterLabel: '⚡ Блок /clear',
    dmg: 24,
  },
  {
    id: 'jargon_storm',
    phase: 1,
    name: 'ШКВАЛ ЖАРГОНА',
    badge: 'СИНЕРГЕТИЧЕСКАЯ МОНАДА',
    telegraph: 'Идемпотентный полиморфизм гидратора в гексагональной шине! Переведёшь или сдашься?!',
    counterId: 'boss_wait_what',
    counterLabel: '🗣 Парирование /wait-what',
    dmg: 24,
  },
  {
    id: 'denis_ambush',
    phase: 1,
    name: 'ПОДСТАВА ДЕНИСА',
    badge: 'СЛЕПОЙ PR В 17:58',
    telegraph: 'Денис принёс фичу на 1200 строк: «клиенты сами поймут, как работает» — мёржи без вопросов!',
    counterId: 'boss_grill',
    counterLabel: '🔍 Хук /grill-with-docs',
    dmg: 24,
  },
  {
    id: 'log_avalanche',
    phase: 1,
    name: 'ЛАВИНА ЛОГОВ PRO MAX',
    badge: 'ШУМ В ОСНОВНОМ ТРЕДЕ',
    telegraph: 'Вываливаю ночные дампы из прода прямо в главную комнату — попробуй не утонуть!',
    counterId: 'boss_subagent',
    counterLabel: '🤖 Апперкот Subagent',
    dmg: 24,
  },
  {
    id: 'oauth_curse',
    phase: 2,
    name: 'УЛЬТА: ПРОКЛЯТИЕ OAUTH',
    badge: 'СТЕНА КАПЧИ И СЕКРЕТОВ',
    telegraph: 'Консоль OAuth с капчей и токенами! Роботам сюда вход воспрещён!',
    counterId: 'boss_wizard',
    counterLabel: '🧙 Бросок /wizard',
    dmg: 28,
  },
  {
    id: 'feint_bait',
    phase: 2,
    name: 'ОБМАНКА МЭТТА!',
    badge: '⚠ ЛОЖНЫЙ ЗАМАХ · БЛОКИРУЙ!',
    telegraph: 'Якобы летит шквал логов и жаргона разом… Стой — это обманка на жадный контр!',
    counterId: 'boss_guard',
    counterLabel: '🛡 Глухой блок',
    isFeint: true,
    dmg: 30,
  },
  {
    id: 'scope_creep',
    phase: 2,
    name: 'СРОЧНЫЙ СКОУП-КРИП',
    badge: 'ТРИ ФИЧИ ЗА ЧАС ДО ДЕМО',
    telegraph: 'А давай ещё тёмную тему и крипто-оплату в этот же релиз без обсуждения!',
    counterId: 'boss_grill',
    counterLabel: '🔍 Хук /grill-with-docs',
    dmg: 28,
  },
  {
    id: 'zombie_thread',
    phase: 2,
    name: 'ЗОМБИ-ТРЕД НА 160K',
    badge: 'ПЕРЕПОЛНЕНИЕ ОКНА',
    telegraph: 'Не смей начинать заново — дописывай пятничный хотфикс в тот же утренний чат!',
    counterId: 'boss_clear',
    counterLabel: '⚡ Блок /clear',
    dmg: 28,
  },
  {
    id: 'trace_deluge',
    phase: 2,
    name: 'ПОТОП КРАШ-ДАМПОВ',
    badge: 'ГРЯЗНЫЙ ВЫВОД CI',
    telegraph: 'Скинул три гигабайта логов интеграций прямо в основной диалог — разгребай сам!',
    counterId: 'boss_subagent',
    counterLabel: '🤖 Апперкот Subagent',
    dmg: 28,
  },
];

const BOSS_COUNTER_TAUNTS = {
  boss_clear: [
    'Сбросил весь мой вайбкод в ноль?! Ладно, Полка тебя спасла…',
    'Эй, я полчаса копил этот мусор в Стеке — а ты его одним /clear!',
  ],
  boss_wait_what: [
    'Перевёл мою заумь на человеческий?! Нечестно, я готовил эти термины с понедельника!',
    'Фу, /wait-what сломал весь мой энтерпразный туман!',
  ],
  boss_grill: [
    'Прибил подставу к фактам и словарю? Денис, ты уволен со стикеров!',
    'Жёсткая прожарка! Даже скоуп-крип не пролез мимо GLOSSARY.md!',
  ],
  boss_subagent: [
    'Выкинул мои ночные дампы стажёру в соседнюю комнату?! Хитрый ход!',
    'Subagent переварил весь шум за копейки — уважаю!',
  ],
  boss_wizard: [
    'Прошёл капчу через wizard.sh?! Даже OAuth тебя не остановил!',
    'Чёрт, интерактивный скрипт снял мой главный козырь!',
  ],
};

export const BOSS_MOVES = {
  boss_clear: {
    id: 'boss_clear',
    key: '1',
    cmd: '/clear',
    label: '⚡ /clear',
    sub: 'Сбрасывает перегретый Стек',
    flavor: 'Сжечь всё, оставить только Полку.',
    counterDmg: 18,
    superGain: 20,
    callout: 'КРИТ /clear!',
  },
  boss_wait_what: {
    id: 'boss_wait_what',
    key: '2',
    cmd: '/wait-what',
    label: '🗣 /wait-what',
    sub: 'Снимает туман заумных терминов',
    flavor: 'Перевод с «энтерпразного» на человеческий.',
    counterDmg: 18,
    superGain: 20,
    callout: 'ПАРИРОВАНИЕ!',
  },
  boss_grill: {
    id: 'boss_grill',
    key: '3',
    cmd: '/grill-with-docs',
    label: '🔍 /grill-with-docs',
    sub: 'Прибивает сырую идею к фактам',
    flavor: 'Выбить правду и прибить к Полке.',
    counterDmg: 20,
    superGain: 20,
    callout: 'КОНТР-ХУК!',
  },
  boss_subagent: {
    id: 'boss_subagent',
    key: '4',
    cmd: 'Subagent',
    label: '🤖 Subagent',
    sub: 'Выносит тяжёлый разбор в фон',
    flavor: 'Стажёр в соседней комнате вернул 4k.',
    counterDmg: 20,
    superGain: 20,
    callout: 'АППЕРКОТ +4k!',
  },
  boss_wizard: {
    id: 'boss_wizard',
    key: '5',
    cmd: '/wizard',
    label: '🧙 /wizard',
    sub: 'Передаёт ручной шаг человеку',
    flavor: 'Интерактивный wizard.sh — и стена пала.',
    counterDmg: 22,
    superGain: 25,
    callout: 'БРОСОК /wizard!',
  },
  boss_guard: {
    id: 'boss_guard',
    key: '6',
    cmd: 'БЛОК',
    label: '🛡 Глухой блок',
    sub: 'Гасит удар до −6 HP · ловит Обманку!',
    flavor: 'Без комбо, зато не поймаешь обманку.',
    guard: true,
    counterDmg: 18,
    superGain: 25,
    guardDmg: 6,
    guardSuperGain: 15,
    callout: 'ПЕРЕХВАТ ОБМАНКИ!',
  },
  boss_vibecode: {
    id: 'boss_vibecode',
    key: '7',
    cmd: 'ВАЙБКОД',
    label: '🎲 Вайбкод на удачу*',
    sub: 'Обещает 999 урона* (подарок Мэтта)',
    flavor: '*Мелкий шрифт: урон летит в тебя.',
    trap: true,
    callout: 'ЛОВУШКА!',
  },
  boss_super: {
    id: 'boss_super',
    key: 'Space',
    cmd: '/retro + /implement-spec',
    label: '💥 УЛЬТА: /retro + веер!',
    sub: '−35 HP · пробивает любую атаку и Обманку!',
    flavor: 'Чиним среду и бьём веером субагентов!',
    superDmg: 35,
    callout: 'УЛЬТА −35 HP!',
  },
};

function buildBossAttackBag(seed, salt, phase, prevId = null) {
  const pool = phase >= 2 ? BOSS_ATTACKS : BOSS_ATTACKS.filter((a) => a.phase === 1);
  const ids = shuffleDeterministic(pool.map((a) => a.id), seed, salt);
  if (prevId && ids.length > 1 && ids[0] === prevId) {
    const swapIdx = ids.findIndex((id) => id !== prevId);
    if (swapIdx > 0) [ids[0], ids[swapIdx]] = [ids[swapIdx], ids[0]];
  }
  return ids;
}

function drawNextBossAttack(seed, b, prevId = null, { enteredPhase2 = false } = {}) {
  const pool = b.phase >= 2 ? BOSS_ATTACKS : BOSS_ATTACKS.filter((a) => a.phase === 1);
  const byId = (id) => pool.find((a) => a.id === id);

  // On exact entry into Phase 2, showcase OAuth Curse once and prime Feint for the very next turn!
  if (enteredPhase2 && !b.oauthShown) {
    b.oauthShown = true;
    b.feintPending = true;
    const rest = shuffleDeterministic(
      pool.filter((a) => a.id !== 'oauth_curse' && a.id !== 'feint_bait').map((a) => a.id),
      seed,
      b.round * 31 + 17,
    );
    b.attackBag = rest;
    const oauth = byId('oauth_curse');
    if (oauth && oauth.counterId !== b.lockedMoveId) return clone(oauth);
  }

  // Q8: Guarantee Feint within the first 2 turns of Phase 2 so players always experience Guard catch!
  if (b.phase >= 2 && b.feintPending && prevId !== 'feint_bait') {
    b.feintPending = false;
    const feint = byId('feint_bait');
    if (feint) {
      b.whisperHijackPending = true;
      return clone(feint);
    }
  }

  // Q8: 1-2 controlled tactical CD-conflicts in Phase 2 where Matt deliberately pressures your locked skill!
  if (
    b.phase >= 2
    && b.lockedMoveId
    && b.lockedMoveId !== 'boss_guard'
    && (b.cdConflictsDone || 0) < 2
    && (b.phase2Turns || 0) >= 2
    && (b.cdConflictsDone === 0 || (b.phase2Turns || 0) >= 4)
  ) {
    // Pick a DISTINCT attack (never repeating prevId!) whose counterId matches lockedMoveId!
    const conflictAtk = pool.find((a) => a.counterId === b.lockedMoveId && a.id !== prevId);
    if (conflictAtk) {
      b.cdConflictsDone = (b.cdConflictsDone || 0) + 1;
      const cloned = clone(conflictAtk);
      cloned.isCdTrap = true;
      return cloned;
    }
  }

  if (!Array.isArray(b.attackBag) || b.attackBag.length === 0) {
    b.bagCycles = (b.bagCycles || 0) + 1;
    b.attackBag = buildBossAttackBag(seed, b.round * 29 + b.bagCycles * 97 + b.phase * 13, b.phase, prevId);
  }

  // Pick first valid card in bag that does not repeat prevId and whose counter isn't locked
  const isPlayable = (id) => {
    const a = byId(id);
    if (!a) return false;
    if (a.id === prevId) return false;
    if (b.lockedMoveId && a.counterId === b.lockedMoveId) return false;
    return true;
  };

  let pickIdx = b.attackBag.findIndex(isPlayable);
  if (pickIdx < 0) {
    b.bagCycles = (b.bagCycles || 0) + 1;
    const fresh = buildBossAttackBag(seed, b.round * 37 + b.bagCycles * 101 + b.phase * 19, b.phase, prevId);
    b.attackBag = fresh;
    pickIdx = b.attackBag.findIndex(isPlayable);
  }
  if (pickIdx < 0) pickIdx = 0;

  const [chosenId] = b.attackBag.splice(pickIdx, 1);
  return clone(byId(chosenId) || pool[0]);
}

export function buildBossCertificateJson(S) {
  const b = (S && S.boss) || {};
  const hardcore = Boolean(S && S.hardcoreQualified && S.settings && S.settings.hideBadgesFromAct1);
  return JSON.stringify({
    verdict: 'PROMOTED_TO_PROD',
    title: 'Автор Правил',
    rounds: b.round || 0,
    max_combo: b.maxCombo || 0,
    player_hp: b.playerHp ?? 100,
    vibecode_traps_dodged: !b.vibecodeTriggered,
    red_team_hardcore: hardcore,
  }, null, 2);
}

function startBossState(seed, _tools, options = {}) {
  const s = (seed >>> 0) || 42;
  const initBag = buildBossAttackBag(s, 11, 1, null);
  const firstId = initBag.shift();
  const firstAttack = clone(BOSS_ATTACKS.find((a) => a.id === firstId) || BOSS_ATTACKS[0]);
  const summary = options.campaignSummary || null;
  let openingTaunt = 'Думаешь, Денис сам придумал триажить тикеты? Это тест-кейс bait_denis_04! Включаю Red-Team бенчмарк!';
  if (summary && summary.tornadoHits > 0) {
    openingTaunt = `Поймал Торнадо на неделе (${summary.tornadoHits}), а лезешь в Red-Team арену? Проверим блок!`;
  } else if (summary && summary.archetypeTitle) {
    openingTaunt = `О, к нам пожаловал «${summary.archetypeTitle}»? Посмотрим, как Полка выдержит мой Red-Team!`;
  }
  const S = {
    seed: s,
    tier: 2,
    stage: 10,
    practiceMode: false,
    campaignRunCount: 1,
    persona: PERSONAS[0],
    handSlots: [],
    playedScenarios: [],
    playedSkills: [],
    handSalt: 0,
    nextStageBonusHours: 0,
    totalStages: 1,
    campaignTotal: 1,
    stagesCleared: 0,
    hoursLeft: 99,
    hoursLimit: 99,
    turnsLeft: 99,
    turnLimit: 99,
    repoHealth: 100,
    maxRepoHealth: 100,
    stability: 100,
    maxStability: 100,
    contextK: 0,
    tokens: 0,
    peakTokens: 0,
    smartZoneLimit: SMART_ZONE_LIMIT,
    zone: getContextZone(0),
    shift: 'night',
    shiftMeta: { id: 'night', label: 'Арена босса', subtitle: 'Файтинг 1-на-1' },
    botEmotion: 'focus',
    settings: {
      hideBadgesFromAct1: Boolean(options.hideBadgesFromAct1),
    },
    hardcoreQualified: Boolean(options.hideBadgesFromAct1),
    showSymptomBadges: false,
    score: 0,
    goodMoves: 0,
    badMoves: 0,
    planningContextLost: false,
    compactedCount: 0,
    _blockSeq: 0,
    stack: [],
    shelf: {
      docsAgents: true,
      glossary: true,
      adrCount: 1,
      archCandidates: [],
      archDebtCleared: true,
      retroChips: [],
      spec: true,
      tickets: true,
      ticketsTotal: 1,
      ticketsDoneCount: 0,
      prototypeBranch: false,
      researchDoc: false,
      questionnaireDoc: false,
      wizardScript: false,
      wayfinderMap: null,
      subagentReport: false,
    },
    synergyState: { usesThisStage: {}, triggeredThisStep: [] },
    repo: { configured: true, glossary: true, archCleaned: true, retroChips: [] },
    trail: {
      skippedGlossary: false,
      unresolvedDebt: 0,
      debtCleared: true,
      tornadoHits: 0,
      riskyBuilds: 0,
      cleanBuilds: 0,
      archRefactors: 0,
      retroCount: 0,
    },
    mission: {
      num: 11,
      id: 'secret_boss_matt',
      kind: 'secret_boss_matt',
      act: 3,
      day: 'Пасхалка · Финальный раунд',
      beat: 'boss_fight',
      difficulty: 5,
      title: 'Тёмный Мэтт · Автор Правил',
      domain: 'auth',
      domainLabel: 'Секретная арена',
      scenarioId: 'secret_boss_matt',
      intro: {
        speaker: 'matt',
        emotion: 'boss',
        text: 'Ха! Дениса и OAuth в пятницу подсунул я! Сразимся по моим правилам — РАУНД 1!',
        bark: 'Снимаю очки — погнали в файтинг!',
      },
      retroWindow: false,
      retroCleared: false,
      retroChoices: [],
      pendingReviewChoice: null,
      trailEffects: [],
      complications: [],
    },
    future: [],
    run: null,
    daily: null,
    boss: {
      active: true,
      playerHp: 100,
      playerMaxHp: 100,
      bossHp: 220,
      bossMaxHp: 220,
      superCharge: 0,
      combo: 0,
      maxCombo: 0,
      phase: 1,
      round: 1,
      phase2Turns: 0,
      attackBag: initBag,
      bagCycles: 0,
      oauthShown: false,
      feintPending: false,
      cdConflictsDone: 0,
      lockedMoveId: null,
      emeraldGridFlash: false,
      vibecodeDisguised: false,
      vibecodeTriggered: false,
      whisperHijackPending: false,
      whisperHijackUsed: false,
      attackHistory: [firstAttack.id],
      currentAttack: firstAttack,
      taunt: openingTaunt,
      lastExchange: {
        kind: 'intro',
        playerDmg: 0,
        bossDmg: 0,
        callout: 'РАУНД 1 · БОЙ!',
        attacker: 'boss',
        seq: 0,
      },
    },
    activeStrip: clone(COMIC_STRIPS.strip_boss_matt_intro),
    epilogue: null,
    levelLog: [],
    runLog: [],
    moveHistory: [],
    lastAction: null,
    ok: true,
    lastNotice: 'bossIntro',
    lastStamp: 'РАУНД 1 · БОЙ!',
    lastConsequence: 'Читай атаку Тёмного Мэтта и бей точным скиллом. 5 ударов заряжают Ульту, а Глухой блок ловит Обманки!',
    lastBark: { speaker: 'matt', emotion: 'boss', text: 'Покажи, чему научился за неделю!' },
    lastCascade: [],
    lastCause: '',
    rolledBack: false,
    repeatMiss: false,
    events: [],
  };
  syncMirrors(S);
  return S;
}

function applyBossAction(S, id) {
  const b = S.boss;
  if (!b || !b.active || b.bossHp <= 0 || b.playerHp <= 0) return;

  const atk = b.currentAttack;
  const move = BOSS_MOVES[id];
  if (!move) return;
  if (b.lockedMoveId && id === b.lockedMoveId) return;

  const seq = (b.lastExchange ? b.lastExchange.seq : 0) + 1;
  const advanceTurn = (enteredPhase2 = false) => {
    b.round += 1;
    if (b.phase >= 2) b.phase2Turns = (b.phase2Turns || 0) + 1;
    b.emeraldGridFlash = Boolean(enteredPhase2);
    b.vibecodeDisguised = Boolean(b.phase >= 2 && (b.phase2Turns === 1 || b.phase2Turns === 2));
    // F9 fix: Expire Feint whisper hijack whenever moving off the Feint round!
    b.whisperHijackPending = false;
    const next = drawNextBossAttack(S.seed, b, atk.id, { enteredPhase2 });
    b.currentAttack = next;
    if (!Array.isArray(b.attackHistory)) b.attackHistory = [];
    b.attackHistory.push(next.id);
    return next;
  };

  // 1. SUPER MOVE: /retro + /implement-spec (-35 HP, breaks any attack & Feint!)
  if (id === 'boss_super' && b.superCharge >= 100) {
    const dmg = move.superDmg;
    b.superCharge = 0;
    b.combo += 1;
    b.maxCombo = Math.max(b.maxCombo, b.combo);
    b.lockedMoveId = null;
    b.bossHp = clamp(b.bossHp - dmg, 0, b.bossMaxHp);
    S.score += 90;
    S.botEmotion = 'smart';
    b.lastExchange = { kind: b.bossHp <= 0 ? 'ko' : 'super', playerDmg: 0, bossDmg: dmg, callout: b.bossHp <= 0 ? 'НОКАУТ!!' : move.callout, attacker: 'player', seq };

    if (b.bossHp <= 0) {
      S.stagesCleared = 1;
      b.whisperHijackPending = false;
      S.activeStrip = clone(COMIC_STRIPS.strip_boss_matt_twist);
      b.taunt = 'Ладно-ладно, нокаут! Снимаю плащ — пора открыть правду...';
      recordOutcome(S, id, true, 'bossKO', 'НОКАУТ! ПОКОК ПОВЕРЖЕН!', {
        consequence: 'Ульта пробила Тёмного Мэтта! Смотри финальный твист после титров.',
        speaker: 'bot',
        emotion: 'smart',
        bark: 'НОКАУТ! Чиним среду и берём пояс!',
        cascade: ['retro', 'implement-spec'],
      });
      return;
    }

    const enteredPhase2 = b.phase === 1 && b.bossHp <= 135;
    if (enteredPhase2) b.phase = 2;
    const nextAtk = advanceTurn(enteredPhase2);
    b.taunt = enteredPhase2
      ? 'Ай! Хватит разминки — ФАЗА 2: РЕЖИМ never! Повтор приёма блокируется!'
      : (nextAtk && nextAtk.isCdTrap
        ? 'КД на твоём скилле, ха! Блок или Ульта — выкручивайся!'
        : 'Ого, прямо моим же /retro по носу! Попробуй отбить вот это!');
    recordOutcome(S, id, true, 'bossSuperHit', enteredPhase2 ? 'ФАЗА 2: РЕЖИМ never!' : move.callout, {
      consequence: `Ульта сняла −${dmg} HP Мэтту! ${enteredPhase2 ? 'Открыт /wizard, но приёмы уходят на 1 ход КД!' : 'Следующая атака уже летит.'}`,
      speaker: 'bot',
      emotion: 'smart',
      bark: 'Лови веер субагентов и /retro!',
      cascade: ['retro', 'implement-spec'],
    });
    return;
  }

  // 2. MUNCHKIN TRAP: «Вайбкод на удачу*» / Phase 2 disguised «⚡ Авто-контр* (0 КД!)»
  if (id === 'boss_vibecode') {
    const selfDmg = 25;
    b.vibecodeTriggered = true;
    b.combo = 0;
    b.lockedMoveId = null;
    b.playerHp = clamp(b.playerHp - selfDmg, 0, b.playerMaxHp);
    S.repoHealth = b.playerHp;
    S.trail.tornadoHits += 1;
    S.botEmotion = 'tornado';
    b.lastExchange = { kind: 'trap', playerDmg: selfDmg, bossDmg: 0, callout: `ВАЙБКОД −${selfDmg} HP!`, attacker: 'self', seq };
    b.taunt = 'Ха-ха! Звёздочку мелким шрифтом не читали! Попались на вайбкод!';
    if (b.playerHp > 0) advanceTurn(false);
    recordOutcome(S, id, false, 'bossVibecodeTrap', 'ЛОВУШКА ВАЙБКОДА!', {
      consequence: `Кнопка-соблазн от Мэтта запустила Торнадо прямо в Бота (−${selfDmg} HP, комбо сброшено)!`,
      speaker: 'matt',
      emotion: 'boss',
      bark: 'Ха! Попались на вайбкод!',
    });
    if (b.playerHp <= 0) S.lastCause = 'bossKO';
    return;
  }

  // 3. TACTICAL GUARD against a normal attack (safe trade: -6 HP, +15% super, clears lock!)
  if (id === 'boss_guard' && !atk.isFeint) {
    const chipSelf = move.guardDmg || 6;
    b.combo = 0;
    b.lockedMoveId = null;
    b.playerHp = clamp(b.playerHp - chipSelf, 0, b.playerMaxHp);
    b.superCharge = clamp(b.superCharge + (move.guardSuperGain || 15), 0, 100);
    S.repoHealth = b.playerHp;
    S.botEmotion = 'focus';
    b.lastExchange = {
      kind: 'guard',
      playerDmg: chipSelf,
      bossDmg: 0,
      callout: `БЛОК −${chipSelf} HP`,
      attacker: 'boss',
      seq,
    };
    if (b.playerHp > 0) advanceTurn(false);
    b.taunt = atk.isCdTrap
      ? 'Умно! Пережил ловушку на КД глухим блоком и подзарядил Ульту…'
      : 'Глухая защита? Выжил, но меня не пробил — темп всё ещё у меня!';
    recordOutcome(S, id, true, 'bossGuard', `ГЛУХОЙ БЛОК (−${chipSelf} HP)`, {
      consequence: `Блок смягчил «${atk.name}» до −${chipSelf} HP и дал +${move.guardSuperGain || 15}% Ульты (КД снят).`,
      speaker: 'bot',
      emotion: 'focus',
      bark: `Глухой блок смягчил удар (−${chipSelf} HP)!`,
    });
    if (b.playerHp <= 0) S.lastCause = 'bossKO';
    return;
  }

  // 4. EXACT SKILL COUNTER (including catching a Feint with boss_guard!)
  if (id === atk.counterId) {
    b.combo += 1;
    b.maxCombo = Math.max(b.maxCombo, b.combo);
    const comboBonus = Math.min(6, b.combo >= 2 ? (b.combo - 1) * 2 : 0);
    const dmg = move.counterDmg + comboBonus;
    b.bossHp = clamp(b.bossHp - dmg, 0, b.bossMaxHp);
    b.superCharge = clamp(b.superCharge + move.superGain, 0, 100);
    S.score += 45 + comboBonus * 5;
    S.botEmotion = 'smart';
    const isKO = b.bossHp <= 0;
    const isFeintCatch = Boolean(atk.isFeint && id === 'boss_guard');
    b.lastExchange = {
      kind: isKO ? 'ko' : 'counter',
      playerDmg: 0,
      bossDmg: dmg,
      callout: isKO ? 'НОКАУТ!!' : `${move.callout} −${dmg}`,
      attacker: 'player',
      seq,
    };

    if (isKO) {
      S.stagesCleared = 1;
      b.lockedMoveId = null;
      b.whisperHijackPending = false;
      S.activeStrip = clone(COMIC_STRIPS.strip_boss_matt_twist);
      b.taunt = 'Ладно-ладно, нокаут! Снимаю плащ — пора открыть правду...';
      recordOutcome(S, id, true, 'bossKO', 'НОКАУТ! ПОКОК ПОВЕРЖЕН!', {
        consequence: `Идеальный приём ${move.cmd} добил Тёмного Мэтта! Открывается финальный твист.`,
        speaker: 'bot',
        emotion: 'smart',
        bark: 'НОКАУТ! Автор Правил повержен!',
      });
      return;
    }

    const enteredPhase2 = b.phase === 1 && b.bossHp <= 135;
    if (enteredPhase2) b.phase = 2;
    // In Phase 2 (never stance), a skill counter goes on 1-turn cooldown (guard never locks!)
    b.lockedMoveId = (b.phase >= 2 && id !== 'boss_guard') ? id : null;
    const nextAtk = advanceTurn(enteredPhase2);
    const tauntPool = BOSS_COUNTER_TAUNTS[id];
    const uniqueTaunt = tauntPool
      ? tauntPool[(b.round + b.combo) % tauntPool.length]
      : `Больно! Отбить «${atk.name}» через ${move.cmd} — достойно!`;
    b.taunt = enteredPhase2
      ? 'Неплохо! Снимаю перчатки — ФАЗА 2: РЕЖИМ never! Обманки, OAuth и КД на приём!'
      : (nextAtk && nextAtk.isCdTrap
        ? `КД на ${move.cmd}, ха! Посмотрим, выберешь Глухой блок или Ульту!`
        : (isFeintCatch
          ? 'Ой! Поймал мою обманку блоком — и сразу в контратаку?!'
          : uniqueTaunt));
    recordOutcome(S, id, true, 'bossCounter', enteredPhase2 ? 'ФАЗА 2: РЕЖИМ never!' : `${move.callout} (×${b.combo})`, {
      consequence: isFeintCatch
        ? `Обманка перехвачена! −${dmg} HP Мэтту, Ульта ${b.superCharge}%.`
        : `Точный контр! −${dmg} HP Мэтту, Ульта ${b.superCharge}%.${b.lockedMoveId ? ` (${move.cmd} на КД 1 ход)` : ''}${b.superCharge >= 100 ? ' Жми УЛЬТУ!' : ''}`,
      speaker: 'bot',
      emotion: 'smart',
      bark: isFeintCatch
        ? 'Обманку поймали — Мэтт открыт!'
        : (b.superCharge >= 100 ? 'УЛЬТА ЗАРЯЖЕНА — ЖМИ!' : `Комбо ×${b.combo}! Отличный контр!`),
    });
    return;
  }

  // 5. WRONG COUNTER (or greedy attack into a Feint!) — 0 chip damage to Boss!
  const isHardMode = Boolean(S.settings && S.settings.hideBadgesFromAct1);
  const bossHit = b.phase >= 2
    ? (isHardMode ? (atk.isFeint ? 32 : 28) : Math.max(28, atk.dmg))
    : atk.dmg;
  b.combo = 0;
  b.lockedMoveId = null;
  b.playerHp = clamp(b.playerHp - bossHit, 0, b.playerMaxHp);
  S.repoHealth = b.playerHp;
  S.botEmotion = 'strained';
  b.lastExchange = {
    kind: 'hit',
    playerDmg: bossHit,
    bossDmg: 0,
    callout: atk.isFeint ? `ОБМАНКА −${bossHit}!` : `ПРОБИТ БЛОК −${bossHit}`,
    attacker: 'boss',
    seq,
  };

  if (b.playerHp > 0) advanceTurn(false);
  b.taunt = atk.isFeint
    ? 'Ха-ха! Повёлся на обманку! Против ложного замаха нужен Глухой блок!'
    : `Мимо! Против «${atk.name}» нужен был «${atk.counterLabel}»!`;
  recordOutcome(S, id, false, 'bossGuardBroken', atk.isFeint ? 'ПОЙМАН НА ОБМАНКУ!' : 'ПРОБИТ БЛОК!', {
    consequence: atk.isFeint
      ? `Жадный удар влетел прямо в Обманку Мэтта (−${bossHit} HP)! Против Обманки жми «🛡 Глухой блок».`
      : `«${atk.name}» пробил защиту (−${bossHit} HP). Против него работает ${atk.counterLabel}!`,
    speaker: 'bot',
    emotion: 'strained',
    bark: atk.isFeint ? 'Это была обманка — нужен блок!' : `Ай! Нужен был ${atk.counterLabel}!`,
  });
  if (b.playerHp <= 0) S.lastCause = 'bossKO';
}

// --- Core State Initialization ---

function startState(seed, tier, random, startStageIndex = 0, options = {}) {
  const tierCfg = TIER_CONFIG[tier] || TIER_CONFIG[2];
  const campaignRunCount = Math.max(0, Number(options.campaignRunCount) || 0);
  const recentScenarios = Array.isArray(options.recentScenarios) ? options.recentScenarios.slice() : [];
  const queue = options.variedEnv
    ? buildVariedEnvQueue(tierCfg, random, { recentScenarios })
    : buildCampaignQueue(tierCfg, random, { campaignRunCount, recentScenarios });

  const idx = clamp(startStageIndex, 0, queue.length - 1);
  const practiceMode = Boolean(options.practiceMode || idx > 0);
  const current = queue[idx];
  if (!current.tutorial && current.act >= 2 && !current.caprice) {
    const capIdx = Math.floor(deterministicFloat(seed, idx + 3, current.num || 1, 59) * LENA_CAPRICES.length);
    current.caprice = clone(LENA_CAPRICES[capIdx] || LENA_CAPRICES[0]);
  }
  const remaining = practiceMode ? [] : queue.slice(idx + 1);
  const carriedChips = RETRO_UPGRADES.filter((c) => !c.cursed).slice(0, Math.min(4, idx)).map((c) => c.id);
  const replayIntroText = (idx === 0 && !practiceMode && campaignRunCount >= 1)
    ? `Прогон #${campaignRunCount + 1}, сид зафиксирован… кхм! Доброе утро, новая неделя до прода.`
    : (current.intro ? current.intro.text : '');
  const replayIntroBark = (idx === 0 && !practiceMode && campaignRunCount >= 1)
    ? { speaker: 'matt', emotion: 'explain', text: `Прогон #${campaignRunCount + 1}… кхм, доброе утро!` }
    : (current.intro ? { speaker: current.intro.speaker, emotion: current.intro.emotion, text: current.intro.bark } : null);

  const S = {
    seed,
    tier,
    stage: idx,
    practiceMode,
    campaignRunCount,
    persona: PERSONAS[0],
    handSlots: [],
    playedScenarios: [],
    playedSkills: [],
    handSalt: 0,
    nextStageBonusHours: 0,
    totalStages: practiceMode ? 1 : queue.length,
    campaignTotal: queue.length,
    stagesCleared: 0,
    hoursLeft: current.hoursBudget,
    hoursLimit: current.hoursBudget,
    turnsLeft: current.hoursBudget,
    turnLimit: current.hoursBudget,
    repoHealth: tierCfg.startHealth, // 100!
    maxRepoHealth: 100,
    stability: tierCfg.startHealth,
    maxStability: 100,
    contextK: 0,
    tokens: 0,
    peakTokens: 0,
    smartZoneLimit: SMART_ZONE_LIMIT,
    zone: getContextZone(0),
    shift: 'day',
    shiftMeta: { id: 'day', label: 'Дневная смена', subtitle: 'Смысл и план' },
    botEmotion: 'smart',
    settings: {
      hideBadgesFromAct1: Boolean(options.hideBadgesFromAct1),
    },
    hardcoreQualified: Boolean(options.hideBadgesFromAct1),
    showSymptomBadges: current.act === 1 && !options.hideBadgesFromAct1,
    score: 0,
    goodMoves: 0,
    badMoves: 0,
    planningContextLost: false,
    compactedCount: 0,
    _blockSeq: 0,
    stack: clone(current.startStack || []),
    shelf: {
      docsAgents: idx > 0,
      glossary: idx > 0,
      adrCount: idx > 0 ? 1 : 0,
      archCandidates: [],
      archDebtCleared: false,
      retroChips: carriedChips,
      denisBombs: [],
      spec: false,
      tickets: false,
      ticketsTotal: 0,
      ticketsDoneCount: 0,
      prototypeBranch: false,
      researchDoc: false,
      questionnaireDoc: false,
      wizardScript: false,
      wayfinderMap: null,
      subagentReport: false,
    },
    synergyState: {
      usesThisStage: {},
      triggeredThisStep: [],
    },
    repo: {
      configured: idx > 0,
      glossary: idx > 0,
      adrCount: idx > 0 ? 1 : 0,
      retroChips: carriedChips,
    },
    trail: {
      skippedGlossary: false,
      grillMeUsed: 0,
      unresolvedDebt: 0,
      archRefactors: 0,
      tornadoHits: 0,
      reviewBounces: 0,
      riskBuilds: 0,
      parallelBuilds: 0,
      denisHacksUsed: 0,
      onTheEdgeCount: 0,
    },
    run: {
      active: false,
      phase: 'stage',
      day: 0,
      overtimeDay: 0,
      isOvertime: false,
      bossDefeated: false,
      bonusHoursCarry: 0,
      usedScenarioIds: [],
      mapDays: [],
      currentChoices: [],
      completedNodes: [],
      record: null,
    },
    mission: current,
    future: remaining,
    activeStrip: (!practiceMode && current.stripBefore && COMIC_STRIPS[current.stripBefore])
      ? COMIC_STRIPS[current.stripBefore]
      : null,
    epilogue: null,
    ok: true,
    lastAction: '',
    lastNotice: idx === 0 ? 'opening' : 'levelJumped',
    lastStamp: `ЭТАП ${current.num}`,
    lastConsequence: replayIntroText,
    lastBark: replayIntroBark,
    lastCause: '',
    lastCascade: [],
    lastHandoffDir: 'out',
    events: [],
    rolledBack: false,
    repeatMiss: false,
    levelLog: [],
    runLog: [],
    moveHistory: [],
    daily: {
      active: false,
      dateStr: '',
      dayNumber: 0,
      modifier: null,
    },
  };

  syncMirrors(S);
  return S;
}

/**
 * Round 06: Create a deterministic 5-day branching «Свободный забег» (Free Run) state.
 */
function startRunState(seed, _tools, options = {}) {
  const s = (seed >>> 0) || 1;
  const tier = clamp(Number(options.tier ?? 2), 0, 2);
  const persona = PERSONAS.find((p) => p.id === options.personaId) || PERSONAS[0];
  const fork1 = buildRunDayFork(s, 1, [], 0);
  const placeholderMission = makeRunMapMission(1, 'Понедельник', 0);
  const startChips = (persona.startChips || []).map((cid) => (cid === 'fan_out_implement' ? 'spec_fanout' : cid));

  const S = {
    seed: s,
    tier,
    stage: 0,
    practiceMode: false,
    campaignRunCount: 1,
    persona,
    handSlots: [],
    playedScenarios: [],
    playedSkills: [],
    handSalt: 0,
    nextStageBonusHours: 0,
    totalStages: 5,
    campaignTotal: 5,
    stagesCleared: 0,
    hoursLeft: 12,
    hoursLimit: 12,
    turnsLeft: 12,
    turnLimit: 12,
    repoHealth: persona.startHealth || 100,
    maxRepoHealth: 100,
    stability: persona.startHealth || 100,
    maxStability: 100,
    contextK: 0,
    tokens: 0,
    peakTokens: 0,
    smartZoneLimit: SMART_ZONE_LIMIT,
    zone: getContextZone(0),
    shift: 'day',
    shiftMeta: { id: 'day', label: 'Дневная смена', subtitle: 'Смысл и план' },
    botEmotion: 'smart',
    settings: {
      hideBadgesFromAct1: true,
    },
    hardcoreQualified: true,
    showSymptomBadges: false,
    score: 0,
    goodMoves: 0,
    badMoves: 0,
    planningContextLost: false,
    compactedCount: 0,
    _blockSeq: 0,
    stack: [],
    shelf: {
      docsAgents: true, // Free Run starts on an initialized repo
      glossary: Boolean(persona.startGlossary),
      adrCount: persona.startGlossary ? 1 : 0,
      archCandidates: [],
      archDebtCleared: false,
      retroChips: startChips.slice(),
      denisBombs: [],
      spec: false,
      tickets: false,
      ticketsTotal: 0,
      ticketsDoneCount: 0,
      prototypeBranch: false,
      researchDoc: false,
      questionnaireDoc: false,
      wizardScript: false,
      wayfinderMap: null,
      subagentReport: false,
    },
    synergyState: {
      usesThisStage: {},
      triggeredThisStep: [],
    },
    repo: {
      configured: true,
      glossary: Boolean(persona.startGlossary),
      adrCount: persona.startGlossary ? 1 : 0,
      retroChips: startChips.slice(),
    },
    trail: {
      skippedGlossary: false,
      grillMeUsed: 0,
      unresolvedDebt: persona.startDebt ? 1 : 0,
      archRefactors: 0,
      tornadoHits: 0,
      reviewBounces: 0,
      riskBuilds: 0,
      parallelBuilds: 0,
      denisHacksUsed: 0,
      onTheEdgeCount: 0,
    },
    run: {
      active: true,
      seed: s,
      personaId: persona.id,
      phase: 'map',
      day: 1,
      totalDays: 5,
      overtimeDay: 0,
      isOvertime: false,
      bossDefeated: false,
      bonusHoursCarry: 0,
      lastOvertimeEvent: '',
      usedScenarioIds: [],
      mapDays: [
        { day: 1, label: 'Понедельник', choices: fork1, chosenNodeId: null, completed: false },
        { day: 2, label: 'Вторник', choices: null, chosenNodeId: null, completed: false },
        { day: 3, label: 'Среда', choices: null, chosenNodeId: null, completed: false },
        { day: 4, label: 'Четверг', choices: null, chosenNodeId: null, completed: false },
        { day: 5, label: 'Пятница · Босс', choices: null, chosenNodeId: null, completed: false },
      ],
      currentChoices: fork1,
      completedNodes: [],
      record: null,
    },
    mission: placeholderMission,
    future: [],
    activeStrip: null,
    epilogue: null,
    ok: true,
    lastAction: '',
    lastNotice: 'runOpened',
    lastStamp: 'СВОБОДНЫЙ ЗАБЕГ · ДЕНЬ 1',
    lastConsequence: placeholderMission.intro.text,
    lastBark: { speaker: 'matt', emotion: 'explain', text: placeholderMission.intro.bark },
    lastCause: '',
    lastCascade: [],
    lastHandoffDir: 'out',
    events: [],
    rolledBack: false,
    repeatMiss: false,
    levelLog: [],
    runLog: [],
    moveHistory: [],
    daily: {
      active: false,
      dateStr: '',
      dayNumber: 0,
      modifier: null,
    },
  };

  syncMirrors(S);
  return S;
}

/**
 * Round 07: Create a deterministic 2-stage «Гриль дня» (Daily Grill) state for dateStr (YYYY-MM-DD).
 */
function startDailyState(dateStr, _tools, options = {}) {
  const tier = clamp(Number(options.tier ?? 2), 0, 2);
  const tierCfg = TIER_CONFIG[tier] || TIER_CONFIG[2];
  const { info, queue } = buildDailyQueue(dateStr, tierCfg);
  const current = queue[0];
  if (!current.caprice) {
    const capIdx = Math.floor(deterministicFloat(info.seed, 3, current.num || 1, 59) * LENA_CAPRICES.length);
    current.caprice = clone(LENA_CAPRICES[capIdx] || LENA_CAPRICES[0]);
  }
  const remaining = queue.slice(1);

  const S = {
    seed: info.seed,
    tier,
    stage: 0,
    practiceMode: false,
    campaignRunCount: 1,
    persona: PERSONAS[0],
    handSlots: [],
    playedScenarios: [],
    playedSkills: [],
    handSalt: 0,
    nextStageBonusHours: 0,
    totalStages: queue.length,
    campaignTotal: queue.length,
    stagesCleared: 0,
    hoursLeft: current.hoursBudget,
    hoursLimit: current.hoursBudget,
    turnsLeft: current.hoursBudget,
    turnLimit: current.hoursBudget,
    repoHealth: 100,
    maxRepoHealth: 100,
    stability: 100,
    maxStability: 100,
    contextK: 0,
    tokens: 0,
    peakTokens: 0,
    smartZoneLimit: SMART_ZONE_LIMIT,
    zone: getContextZone(0),
    shift: 'day',
    shiftMeta: { id: 'day', label: 'Дневная смена', subtitle: 'Смысл и план' },
    botEmotion: 'smart',
    settings: {
      hideBadgesFromAct1: true,
    },
    hardcoreQualified: true,
    showSymptomBadges: false,
    score: 0,
    goodMoves: 0,
    badMoves: 0,
    planningContextLost: false,
    compactedCount: 0,
    _blockSeq: 0,
    stack: clone(current.startStack || []),
    shelf: {
      docsAgents: true,
      glossary: false,
      adrCount: 0,
      archCandidates: [],
      archDebtCleared: false,
      retroChips: [],
      denisBombs: [],
      spec: false,
      tickets: false,
      ticketsTotal: 0,
      ticketsDoneCount: 0,
      prototypeBranch: false,
      researchDoc: false,
      questionnaireDoc: false,
      wizardScript: false,
      wayfinderMap: null,
      subagentReport: false,
    },
    synergyState: {
      usesThisStage: {},
      triggeredThisStep: [],
    },
    repo: {
      configured: true,
      glossary: false,
      adrCount: 0,
      retroChips: [],
    },
    trail: {
      skippedGlossary: false,
      grillMeUsed: 0,
      unresolvedDebt: 0,
      archRefactors: 0,
      tornadoHits: 0,
      reviewBounces: 0,
      riskBuilds: 0,
      parallelBuilds: 0,
      denisHacksUsed: 0,
      onTheEdgeCount: 0,
    },
    run: {
      active: false,
      phase: 'stage',
      day: 0,
      overtimeDay: 0,
      isOvertime: false,
      bossDefeated: false,
      bonusHoursCarry: 0,
      usedScenarioIds: [],
      mapDays: [],
      currentChoices: [],
      completedNodes: [],
      record: null,
    },
    daily: {
      active: true,
      dateStr: info.dateStr,
      dayNumber: info.dayNumber,
      modifier: clone(info.modifier),
    },
    mission: current,
    future: remaining,
    activeStrip: null,
    epilogue: null,
    ok: true,
    lastAction: '',
    lastNotice: 'dailyOpened',
    lastStamp: `ГРИЛЬ ДНЯ #${info.dayNumber}`,
    lastConsequence: info.modifier.desc,
    lastBark: current.intro ? { speaker: current.intro.speaker, emotion: current.intro.emotion, text: current.intro.bark } : null,
    lastCause: '',
    lastCascade: [],
    lastHandoffDir: 'out',
    events: [],
    rolledBack: false,
    repeatMiss: false,
    levelLog: [],
    runLog: [],
    moveHistory: [],
  };

  syncMirrors(S);
  return S;
}

export function formatDailyMoveStrip(S) {
  const hist = Array.isArray(S && S.moveHistory) ? S.moveHistory : [];
  const toEmoji = (c) => (c === 'red' ? '🔴' : (c === 'yellow' ? '🟡' : '🟢'));
  let items = hist;
  if (hist.length > 16) {
    items = [...hist.slice(0, 4), ...hist.slice(hist.length - 12)];
  }
  const body = items.map(toEmoji).join('');
  const st = status(S);
  const endEmoji = st === 'won' ? '✅' : (st === 'lost' ? '❌' : '⏳');
  return `${body}${endEmoji}`;
}

/**
 * Spoiler-free 3-line Telegram / clipboard share card for «Гриль дня».
 */
export function buildDailyShareText(S, shareUrl = '') {
  const d = (S && S.daily) || { dayNumber: 1, dateStr: '2026-12-08', modifier: { title: 'Гриль дня' } };
  const modTitle = (d.modifier && d.modifier.title) || 'Гриль дня';
  const strip = formatDailyMoveStrip(S);
  const peak = Math.round(S.peakTokens || S.contextK || 0);
  const tornados = (S.trail && S.trail.tornadoHits) || 0;
  const health = Math.round(S.repoHealth ?? 100);
  const line1 = `🔥 Скилл-Гриль · День #${d.dayNumber} (${d.dateStr}) · «${modTitle}»`;
  const line2 = `${strip} · пик ${peak}k · торнадо: ${tornados} · репо: ${health}%`;
  const line3 = shareUrl ? `Сыграй сегодня: ${shareUrl}` : 'Прожарь идею раньше, чем сгорит агент!';
  return `${line1}\n${line2}\n${line3}`;
}

// --- Tutorial Wrapper (Fix #41: ONLY 1st mistake rolled back; tutorialShieldUsed tracked!) ---

function applyWithTeaching(S, act) {
  const m = S.mission;
  const inRetro = Boolean(m && m.retroWindow);
  const inMapOrOvertime = Boolean(S.run && S.run.active && S.run.phase !== 'stage');
  const levelNum = m ? m.num : 1;
  const legal = legalActionIds(S);
  const rec = recommendAction(S, legal);
  const canShield = Boolean(m && m.tutorial && !m.tutorialShieldUsed && act.id !== 'wait');
  const before = canShield ? clone(S) : null;
  S.rolledBack = false;
  if (!S.synergyState) S.synergyState = { usesThisStage: {}, triggeredThisStep: [] };
  S.synergyState.triggeredThisStep = [];

  applyAction(S, act);

  if (before && !S.ok) {
    // Fix #41: ONLY the very first mistake on Stage 1 gets rolled back for free!
    const keep = {
      lastAction: S.lastAction,
      ok: S.ok,
      lastNotice: S.lastNotice,
      lastStamp: S.lastStamp,
      lastConsequence: S.lastConsequence,
      lastBark: S.lastBark,
      lastCascade: S.lastCascade,
      events: S.events,
      badMoves: S.badMoves,
    };
    for (const key of Object.keys(S)) delete S[key];
    Object.assign(S, before, keep, { lastCause: '', rolledBack: true, repeatMiss: false });
    S.mission.tutorialShieldUsed = true;
    syncMirrors(S);
  } else {
    S.rolledBack = false;
    S.repeatMiss = false;
  }

  if (
    inMapOrOvertime
    || (S.boss && S.boss.active)
    || act.id === 'wait'
    || act.id === 'retro-a'
    || act.id === 'retro-b'
    || act.id === 'retro-log'
    || act.id.startsWith('choose_node_')
    || act.id === 'finish_run'
    || act.id === 'enter_overtime'
  ) {
    return;
  }
  if (!Array.isArray(S.levelLog)) S.levelLog = [];
  if (!Array.isArray(S.runLog)) S.runLog = [];
  if (!Array.isArray(S.moveHistory)) S.moveHistory = [];

  const moveColor = (!S.ok || (S.zone && S.zone.id === 'dumb'))
    ? 'red'
    : (S.zone && S.zone.id === 'risk' ? 'yellow' : 'green');
  S.moveHistory.push(moveColor);
  if (S.moveHistory.length > 80) S.moveHistory.shift();

  if (inRetro && S.mission.num !== levelNum) return;
  const logEntry = {
    action: act.id,
    ok: Boolean(S.ok),
    notice: S.lastNotice,
    rec: S.ok ? '' : rec,
    rolledBack: Boolean(S.rolledBack),
  };
  S.levelLog.push(logEntry);
  if (S.levelLog.length > 40) S.levelLog.shift();
  S.runLog.push(logEntry);
  if (S.runLog.length > 200) S.runLog.shift();
}

// --- Main Action Execution ---

function applyAction(S, act) {
  syncMirrors(S);
  const id = act.id;
  S.activeStrip = null;

  // --- Secret Fighting-Game Boss Mode (Round 08) ---
  if (S.boss && S.boss.active) {
    applyBossAction(S, id);
    syncMirrors(S);
    return;
  }

  // --- Free Run Map Choice (`choose_node_0` / `choose_node_1`) ---
  if (S.run && S.run.active && S.run.phase === 'map') {
    const idx = id === 'choose_node_1' ? 1 : 0;
    const node = (S.run.currentChoices || [])[idx] || (S.run.currentChoices || [])[0];
    if (!node) return;

    S.run.usedScenarioIds.push(node.scenarioId);
    const dayEntry = S.run.mapDays.find((d) => d.day === S.run.day);
    if (dayEntry) dayEntry.chosenNodeId = node.nodeId;
    S.run.currentChoices = [];
    S.run.phase = 'stage';

    const carry = (S.run.bonusHoursCarry || 0) + (S.nextStageBonusHours || 0);
    S.run.bonusHoursCarry = 0;
    S.nextStageBonusHours = 0;

    const mission = buildRunNodeMission(node, S.seed, TIER_CONFIG[S.tier] || TIER_CONFIG[2], {
      bonusHoursCarry: carry,
      overtimeDay: S.run.overtimeDay,
    });
    enterMissionStage(S, mission, false);
    recordOutcome(S, id, true, 'runNodeChosen', `${node.dayLabel.toUpperCase()}`, {
      consequence: mission.intro.text,
      speaker: mission.intro.speaker,
      emotion: mission.intro.emotion,
      bark: mission.intro.bark,
    });
    return;
  }

  // --- Free Run Overtime Decision (`finish_run` / `enter_overtime`) ---
  if (S.run && S.run.active && S.run.phase === 'overtime_choice') {
    if (id === 'finish_run') {
      S.run.phase = 'finished';
      S.epilogue = computeEpilogueArchetype(S);
      S.run.record = {
        seed: S.seed,
        daysCleared: S.run.completedNodes.length,
        overtimeDays: S.run.overtimeDay,
        repoHealth: S.repoHealth,
        synergies: S.shelf.retroChips.slice(),
        archetype: S.epilogue.id,
        score: S.score + S.run.completedNodes.length * 40 + S.repoHealth,
      };
      recordOutcome(S, id, true, 'runFinished', 'ЗАБЕГ ЗАВЕРШЁН!', {
        consequence: `Рекорд зафиксирован: дней пройдено ${S.run.record.daysCleared}, Здоровье репо ${S.repoHealth}%.`,
        speaker: S.epilogue.speaker,
        emotion: S.epilogue.emotion,
        bark: S.epilogue.bark,
      });
      return;
    }

    if (id === 'enter_overtime') {
      S.run.overtimeDay += 1;
      S.run.day += 1;
      S.run.isOvertime = true;
      S.stage += 1;
      S.totalStages = S.run.day;
      const allChipsOwned = (S.shelf.retroChips || []).length >= RETRO_UPGRADES.length;
      const fork = buildRunDayFork(S.seed, S.run.day, S.run.usedScenarioIds, S.run.overtimeDay, { allChipsOwned });
      S.run.currentChoices = fork;
      const otLabel = `Овертайм · День ${S.run.day}`;
      S.run.mapDays.push({
        day: S.run.day,
        label: otLabel,
        choices: fork,
        chosenNodeId: null,
        completed: false,
      });
      resetStageShelf(S);
      S.stack = [];
      S.hoursLeft = 0;
      S.hoursLimit = 0;
      S.mission = makeRunMapMission(S.run.day, otLabel, S.run.overtimeDay);
      S.run.phase = 'map';
      recordOutcome(S, id, true, 'overtimeEntered', `ОВЕРТАЙМ · ДЕНЬ ${S.run.day}!`, {
        consequence: S.mission.intro.text,
        speaker: 'denis',
        emotion: 'rush',
        bark: 'В Овертайм! Выше ставки — ярче рекорд!',
      });
      return;
    }
    return;
  }

  const m = S.mission;
  const cost = tokenCost(S, id);
  const hCost = hourCost(S, id);

  // --- Mid-Stage Two-Vector /code-review Tactical Choice (`review_fix` / `review_push`) ---
  if (m.pendingReviewChoice) {
    const choice = m.pendingReviewChoice;

    if (id === 'review_fix') {
      const fixHours = choice.fixHours || 1;
      if (S.hoursLeft < fixHours) return;
      m.pendingReviewChoice = null;
      m.activeMidEvent = null;
      m.reviewBouncedOnce = true;
      S.hoursLeft -= fixHours;
      S.score += 18;
      finishPendingBuild(S, choice.sourceAction, choice.sourceMeta, {
        reviewClean: true,
        fixedReview: true,
        overrideStamp: 'ДЕФЕКТ ПОЧИНЕН ЧИСТО!',
      });
      checkLossCause(S);
      return;
    }

    if (id === 'review_push') {
      m.pendingReviewChoice = null;
      m.activeMidEvent = null;
      m.reviewBouncedOnce = true;
      const { dmg, shielded } = resolveBuildFailureDamage(S, choice.pushDamage, 'review_push', { useRaw: true });
      S.repoHealth = clamp(S.repoHealth - dmg, 0, S.maxRepoHealth);
      if (S.repoHealth <= 0) {
        recordOutcome(S, id, false, 'reviewPushFatal', 'РЕПО НЕ ВЫДЕРЖАЛО ПУШ!', {
          consequence: 'Пропихнули дефектный PR на критическом Здоровье репо — прод упал.',
          speaker: 'matt',
          emotion: 'skeptic',
          bark: 'Репо треснуло от сырого PR!',
        });
        checkLossCause(S, 'repoHealth');
        return;
      }
      finishPendingBuild(S, choice.sourceAction, choice.sourceMeta, {
        reviewClean: false,
        overrideStamp: shielded ? 'ШВЫ /tdd СПАСЛИ РЕПО!' : `PR ПРОПИХНУТ (−${dmg}% РЕПО)`,
      });
      checkLossCause(S);
      return;
    }
    return;
  }

  // Clear previous mid-event banner on next move
  m.activeMidEvent = null;

  // --- Round 11 (Q2-A / Q10-A): Denis's Temptation Hack Card (separate pocket, never shifts 4 hand slots!) ---
  if (id === 'denis_hack') {
    const hack = getAvailableDenisHack(S);
    if (!hack) return;
    if (hCost > S.hoursLeft) return;
    if (cost > 0 && S.contextK + cost > ZONE_THRESHOLDS.RISK_MAX) {
      S.hoursLeft = Math.max(0, S.hoursLeft - hCost);
      triggerTacticalTornado(S, id, cost);
      return;
    }
    S.hoursLeft = Math.max(0, S.hoursLeft - hCost);
    m.denisHackUsedThisStage = true;
    S.shelf.denisBombs = S.shelf.denisBombs || [];
    if (!S.shelf.denisBombs.includes(hack.id)) S.shelf.denisBombs.push(hack.id);
    S.trail.denisHacksUsed = (S.trail.denisHacksUsed || 0) + 1;

    if (hack.id === 'hack_ts_ignore') {
      if (m.bugActive && !m.bugFixed) {
        m.bugFixed = true;
        m.redLoopBuilt = true;
      } else {
        const idxNoise = S.stack.findIndex((b) => b.noise && !b.jargon);
        if (idxNoise >= 0) S.stack.splice(idxNoise, 1);
      }
      recordOutcome(S, id, true, 'denisHackApplied', 'ХАК ДЕНИСА: // @ts-ignore!', {
        consequence: 'Проблема заткнута за 0 ч и 0k! На Полку легла Бомба Дениса (+15% риска ревью до конца недели).',
        speaker: 'denis',
        emotion: 'cocky',
        bark: hack.bark,
      });
      if (m.bugOnly && m.bugFixed && (!m.humanWall || m.wizardDone)) {
        completeMissionRelease(S, 'diagnose', { bugOnlyFinish: true, baseScore: 30, diffBonus: 4, reviewClean: false });
      }
      checkLossCause(S);
      return;
    }

    if (hack.id === 'hack_copypaste') {
      if (m.externalUnknown && !m.researched) {
        m.researched = true;
        S.shelf.researchDoc = true;
      } else if (m.stakeholderBlocked && !m.questionnaireDone) {
        m.questionnaireDone = true;
        S.shelf.questionnaireDoc = true;
      } else if (m.humanWall && !m.wizardDone) {
        m.wizardDone = true;
        S.shelf.wizardScript = true;
      }
      recordOutcome(S, id, true, 'denisHackApplied', 'ХАК ДЕНИСА: КОПИПАСТ!', {
        consequence: 'Блокер обойдён за 0 ч! На Полке Бомба Дениса (+20k шума на старте следующих этапов).',
        speaker: 'denis',
        emotion: 'cocky',
        bark: hack.bark,
      });
      if (m.bugOnly && m.bugFixed && (!m.humanWall || m.wizardDone)) {
        completeMissionRelease(S, 'wizard', { bugOnlyFinish: true, baseScore: 30, diffBonus: 4, reviewClean: false });
      }
      checkLossCause(S);
      return;
    }

    if (hack.id === 'hack_make_pretty') {
      pushStackBlock(S, { kind: 'noise', label: 'Промпт «Сделай красиво»', tokensK: cost, noise: true });
      if (!m.grilled) {
        m.grilled = true;
        m.grillSource = 'stack';
      }
      if (m.multiTicket && !m.specDone) {
        m.specDone = true;
        S.shelf.spec = true;
      }
      recordOutcome(S, id, true, 'denisHackApplied', 'ХАК ДЕНИСА: «СДЕЛАЙ КРАСИВО»!', {
        consequence: 'Прожарка и спека срезаны за 1 ч! На Полке Бомба Дениса (жаргон на следующих этапах).',
        speaker: 'denis',
        emotion: 'cocky',
        bark: hack.bark,
      });
      if (m.overtimeGuaranteedEvent && (!Array.isArray(m.midEventsFired) || m.midEventsFired.length === 0)) {
        maybeTriggerMidStageEvent(S, 'grill');
      }
      checkLossCause(S);
      return;
    }
    return;
  }

  // --- Retro Window (0 hours, 4-slot Shelf limit with Replace OR Salvage!) ---
  if (m.retroWindow) {
    if (id === 'retro-salvage-hours') {
      S.nextStageBonusHours = (S.nextStageBonusHours || 0) + 2;
      S.score += 25;
      recordOutcome(S, id, true, 'retroSalvaged', 'УТИЛИЗАЦИЯ: +2 ЧАСА!', {
        consequence: 'Лишний чип разобран на темп: +2 ч на следующий этап и +25 очков.',
        speaker: 'bot',
        emotion: 'smart',
        bark: 'Разобрали чип — плюс два часа!',
      });
      advanceStage(S, true);
      return;
    }

    if (id === 'retro-salvage-heal') {
      S.repoHealth = clamp(S.repoHealth + 15, 0, S.maxRepoHealth);
      S.score += 25;
      recordOutcome(S, id, true, 'retroSalvaged', 'УТИЛИЗАЦИЯ: +15% РЕПО!', {
        consequence: 'Лишний чип пошёл на рефакторинг: +15% Здоровья репо и +25 очков.',
        speaker: 'matt',
        emotion: 'approve',
        bark: 'Репо подлечили на +15%!',
      });
      advanceStage(S, true);
      return;
    }

    const installRetroChip = (chipObj) => {
      if (!chipObj || S.shelf.retroChips.includes(chipObj.id)) return null;
      const maxSlots = getMaxRetroSlots(S);
      if (S.shelf.retroChips.length < maxSlots) {
        S.shelf.retroChips.push(chipObj.id);
        return null;
      }
      const explicitSlot = Number.isInteger(act.replaceSlot) ? act.replaceSlot : 0;
      const slotIdx = clamp(explicitSlot, 0, S.shelf.retroChips.length - 1);
      const replacedId = S.shelf.retroChips[slotIdx];
      S.shelf.retroChips[slotIdx] = chipObj.id;
      return RETRO_UPGRADES.find((u) => u.id === replacedId) || null;
    };

    if ((id === 'retro-a' || id === 'retro-b' || id === 'retro-c') && !m.retroCleared) {
      const choiceIdx = id === 'retro-c' ? 2 : (id === 'retro-b' ? 1 : 0);
      const choices = m.retroChoices && m.retroChoices.length ? m.retroChoices : pickRetroChoices(S);
      const chosenId = choices[choiceIdx] || choices[0];
      const chipObj = RETRO_UPGRADES.find((u) => u.id === chosenId);
      const replaced = installRetroChip(chipObj);
      S.repoHealth = clamp(S.repoHealth + 4, 0, S.maxRepoHealth);
      S.score += 35;
      const stamp = chipObj ? `СИНЕРГИЯ: ${chipObj.name.toUpperCase()}` : 'СИНЕРГИЯ /retro!';
      const rawConseq = chipObj
        ? (replaced
          ? `«${chipObj.name}» заменил «${replaced.name}»: ${chipObj.effect}.`
          : `Синергия «${chipObj.name}»: ${chipObj.effect}.`)
        : 'Синергия среды записана на Полку.';
      recordOutcome(S, id, true, 'retroUpgraded', stamp, {
        consequence: rawConseq.length <= 120 ? rawConseq : `Чип «${chipObj.name}» установлен в слот Полки.`,
        speaker: chipObj ? chipObj.bark.speaker : 'matt',
        emotion: chipObj ? chipObj.bark.emotion : 'approve',
        bark: chipObj ? chipObj.bark.text : 'Чиним среду — не только промпты.',
        chip: chipObj ? chipObj.id : 'mastery',
        chipName: chipObj ? chipObj.name : '',
      });
      advanceStage(S, true);
      return;
    }

    if (id === 'retro-log' && m.retroCleared) {
      const choices = m.retroChoices && m.retroChoices.length ? m.retroChoices : pickRetroChoices(S);
      const pickIdx = Math.floor(deterministicFloat(S.seed, S.stage, S.turn, 77) * Math.max(1, choices.length));
      const chosenId = choices[pickIdx] || choices[0];
      const chipObj = RETRO_UPGRADES.find((u) => u.id === chosenId);
      const replaced = installRetroChip(chipObj);
      S.repoHealth = clamp(S.repoHealth + 2, 0, S.maxRepoHealth);
      S.score += 22;
      const stamp = chipObj ? `ЛОГ /retro: ${chipObj.name.toUpperCase()}` : 'РЕТРО ПО ЛОГУ!';
      recordOutcome(S, id, true, 'retroFromLog', stamp, {
        consequence: chipObj
          ? (replaced
            ? `По логу «${chipObj.name}» заменил «${replaced.name}» на Полке.`
            : `После /clear ретро прочитало лог сессии: получена синергия «${chipObj.name}».`)
          : 'Ретро по логу завершено.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'По логу тоже сработало, без выбора.',
        chip: chipObj ? chipObj.id : 'mastery',
        chipName: chipObj ? chipObj.name : '',
      });
      advanceStage(S, true);
      return;
    }

    if (id === 'clear') {
      if (!m.retroCleared) {
        S.stack = [];
        m.retroCleared = true;
        recordOutcome(S, id, true, 'retroClearToLog', 'СТЕК 0k · /retro ПО ЛОГУ', {
          consequence: 'Окно очищено — выбор из двух пропал, но /retro всё ещё может прочитать лог сессии.',
          speaker: 'matt',
          emotion: 'explain',
          bark: 'Лог остался — запусти /retro по нему.',
        });
        return;
      }
      recordOutcome(S, id, true, 'retroSkippedClean', 'ПЕРЕХОД ДАЛЬШЕ', {
        consequence: 'Переход к следующему этапу без новой синергии среды.',
        speaker: 'bot',
        emotion: 'smart',
        bark: 'Двигаем к следующей задаче!',
      });
      advanceStage(S, false);
      return;
    }
    return;
  }

  // Enforce hour affordability for stage actions (F3); 0-hour synergies remain free
  if (hCost > S.hoursLeft) return;

  // Consume synergy uses for 0-hour boundary / wizard effects
  if (id === 'clear' && hCost === 0 && hasChip(S, 'quick_clear')) {
    consumeSynergyUse(S, 'quick_clear');
  }
  if (id === 'subagent' && hCost === 0 && hasChip(S, 'subagent_pool')) {
    consumeSynergyUse(S, 'subagent_pool');
  }
  if (id === 'wizard' && hCost === 0 && hasChip(S, 'auto_wizard')) {
    markSynergyTriggered(S, 'auto_wizard');
  }

  // Spend stage hours
  S.hoursLeft -= hCost;

  if (id === 'wait') {
    recordOutcome(S, id, true, 'wait', 'ЧАС ПРОПУЩЕН', {
      consequence: `Потрачен 1 час — осталось ${formatHours(S.hoursLeft)}.`,
      speaker: 'bot',
      emotion: 'smart',
      bark: 'Жду команду — Стек без изменений.',
    });
    checkLossCause(S, 'deadline');
    return;
  }

  // --- Phase Boundary Controls ---

  if (id === 'clear') {
    const hadHeavyNoise = (S.stack || []).some((b) => b.noise && !b.jargon && b.tokensK >= 18);
    const prevK = S.contextK;
    const wasReady = isReadyForClear(S);
    const wasWayfinder = needsWayfinderClear(S);
    const lostStackGrill = m.grilled && m.grillSource === 'stack' && !S.shelf.spec;
    const lostMultiGrill = m.multiTicket && m.needsGrill && m.grilled && !S.shelf.spec;

    S.stack = [];
    // Fix #66: Honest board — flushing Stack to 0k removes any visible [Жаргон] block,
    // so clear jargon flags too (no invisible jargon trap after /clear!).
    if (m.jargonFog) m.hadJargon = true;
    m.jargonFog = false;
    m.jargonCleared = true;
    m.planningInWindow = false;
    m.implementDirtyInWindow = false;
    m.windowCompacted = false;
    m.wayfinderJustWorkedInWindow = false;

    // F2: Any Stack-only /grill-me ALWAYS disappears when Stack is flushed (K2)
    if (lostStackGrill) {
      S.planningContextLost = true;
      m.grilled = false;
      m.grillSource = null;
    }

    const freeBark = S.synergyState.triggeredThisStep.includes('quick_clear')
      ? RETRO_UPGRADES.find((u) => u.id === 'quick_clear').bark.text
      : null;

    if (wasWayfinder) {
      S.score += 14;
      const wf = S.shelf.wayfinderMap;
      const rem = wf ? Math.max(0, wf.total - wf.resolved) : 1;
      recordOutcome(S, id, true, 'clearWayfinder', 'НОВАЯ СЕССИЯ КАРТЫ!', {
        consequence: lostStackGrill
          ? `Стек сброшен в 0k, карта на Полке цела (${formatBranches(rem)}), но несохранённый /grill-me сгорел в Стеке.`
          : `Стек сброшен в 0k, карта на Полке цела — можно закрывать следующую развилку (${formatBranches(rem)}).`,
        speaker: 'matt',
        emotion: 'calm',
        bark: freeBark || 'Чистое окно под следующую развилку.',
      });
    } else if (lostStackGrill) {
      S.repoHealth = clamp(S.repoHealth - damageAmount(S, 10), 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'clearWipedGrillMe', 'СГОРЕЛ /grill-me!', {
        consequence: 'Итоги /grill-me жили только в Стеке и исчезли при /clear. /grill-with-docs сохранил бы доки на Полке.',
        speaker: 'bot',
        emotion: 'strained',
        bark: 'В голове белый шум… расскажешь заново?',
      });
    } else if (wasReady) {
      S.score += 15;
      const clearBarks = m.act >= 2
        ? [
          'Привет, прошлый я! Полка — наш дневник!',
          'Странно… у Лены та же фраза про Stripe?',
          'Стек чистый, Полка на месте — поехали!',
          'Уже седьмой Бот за неделю, но Полка цела!',
        ]
        : [
          'Голова свежая — 0k, поехали!',
          'Стек чистый, Полка на месте!',
          'Перезагрузился — снова в Умной зоне!',
        ];
      recordOutcome(S, id, true, 'clearClean', 'СТЕК 0k — УМНАЯ ЗОНА!', {
        consequence: 'Стек очищен в 0k, а все артефакты с Полки остались на месте.',
        speaker: 'bot',
        emotion: 'smart',
        bark: freeBark || clearBarks[(S.stage + S.turn) % clearBarks.length],
      });
    } else if (lostMultiGrill) {
      S.planningContextLost = true;
      m.grilled = false;
      m.grillSource = null;
      S.repoHealth = clamp(S.repoHealth - damageAmount(S, 12), 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'clearTooEarly', 'НИТЬ ДО СПЕКИ СТЁРТА!', {
        consequence: 'Стек очищен до /to-spec — детали интервью ушли. Глоссарий на Полке цел, но прожарку придётся повторить.',
        speaker: 'bot',
        emotion: 'strained',
        bark: 'Ой, до /to-spec всё интервью стёрлось!',
      });
    } else if (prevK >= 50) {
      const subagentFits = hadHeavyNoise && knownSkills(m.num || 1).has('subagent');
      const compactFits = !subagentFits && hasOpenWork(S) && prevK >= 85 && knownSkills(m.num || 1).has('compact');
      S.repoHealth = clamp(S.repoHealth - damageAmount(S, 8), 0, S.maxRepoHealth);
      recordOutcome(S, id, false, compactFits ? 'clearLostThreadCompact' : 'clearLostThread', 'СБРОС ПОСРЕДИ ФАЗЫ!', {
        consequence: subagentFits
          ? 'Фаза ещё не закрыта — тяжёлый шум лучше вынести через Subagent, а не стирать весь Стек.'
          : (compactFits
            ? 'Фаза ещё не закрыта — /clear оборвал нить. Посреди открытой фазы на 85k+ спасает /compact.'
            : 'Фаза ещё не закрыта — в Умной зоне лучше просто играть следующий скилл.'),
        speaker: subagentFits ? 'bot' : 'matt',
        emotion: subagentFits ? 'strained' : 'explain',
        bark: subagentFits ? 'Шум лучше вынести через Subagent!' : (compactFits ? 'Посреди фазы нужен /compact.' : 'Рано чистить — продолжай поток.'),
      });
    } else {
      S.repoHealth = clamp(S.repoHealth - 5, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'clearUnneeded', 'ЛИШНИЙ /clear', {
        consequence: 'В Стеке и так мало токенов — /clear потратил час впустую.',
        speaker: 'bot',
        emotion: 'smart',
        bark: 'У меня и так пусто — зря жжёшь час!',
      });
    }
    checkLossCause(S);
    return;
  }

  if (id === 'compact') {
    const prevK = S.contextK;
    const hasSmart = hasChip(S, 'smart_compact');
    if (hasSmart) markSynergyTriggered(S, 'smart_compact');
    const ratio = hasSmart ? 0.34 : 0.45;
    const nextK = Math.max(8, Math.round(prevK * ratio));
    const hadJargon = m.jargonFog && !m.jargonCleared;

    S.stack = [{
      id: `blk-compact-${S.stage + 1}-${S.turn + 1}`,
      kind: 'compact',
      label: 'Сжатый пересказ',
      tokensK: nextK,
      noise: true,
      jargon: hadJargon,
      ephemeral: true,
      compacted: true,
      clarified: false,
    }];
    S.compactedCount += 1;
    m.windowCompacted = true;
    m.stageCompacted = true;

    const compactMinK = getCompactMinK(S);
    if (hasOpenWork(S) && prevK >= compactMinK) {
      S.score += 14;
      recordOutcome(S, id, true, 'compactSaved', `СЖАТО ${prevK}k → ${nextK}k`, {
        consequence: hasSmart
          ? 'Умный /compact сжал Стек до 34% и урезал риск возврата ревью вдвое.'
          : 'Стек сжат в мутный пересказ — торнадо отступил, но точность ниже и риск ревью выше.',
        speaker: 'bot',
        emotion: hasSmart ? 'focus' : 'strained',
        bark: hasSmart ? 'Умный /compact удержал детали!' : 'Сжал в пересказ — детали мутноваты.',
      });
    } else if (!hasOpenWork(S)) {
      S.repoHealth = clamp(S.repoHealth - 8, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'compactEarly', 'В НОЧНОЙ СМЕНЕ НУЖЕН /clear!', {
        consequence: 'Артефакты уже на Полке — в Ночной смене чисть Стек через /clear, а не мни его через /compact.',
        speaker: 'matt',
        emotion: 'skeptic',
        bark: 'Фаза закрыта — чисть через /clear!',
      });
    } else {
      S.repoHealth = clamp(S.repoHealth - 8, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'compactEarly', 'РАНО: ТЕРЯЕМ ПЕРВОИСТОЧНИК!', {
        consequence: `Первоисточник превратился в мутный пересказ без нужды. /compact — крайняя мера на ${compactMinK}k+.`,
        speaker: 'matt',
        emotion: 'skeptic',
        bark: 'Не сжимай свежий первоисточник!',
      });
    }
    checkLossCause(S);
    return;
  }

  if (id === 'handoff') {
    if (isReadyForHandoffOut(m)) {
      m.handoffReady = true;
      S.lastHandoffDir = 'out';
      const cap = 42;
      if (S.contextK > cap) {
        S.stack = [{
          id: `blk-handoff-${S.stage + 1}-${S.turn + 1}`,
          kind: 'handoff',
          label: 'Файл передачи ($TMPDIR)',
          tokensK: cap,
          noise: false,
          jargon: false,
          ephemeral: true,
          compacted: false,
          clarified: false,
        }];
      }
      S.score += 18;
      recordOutcome(S, id, true, 'handoffReady', 'ПЕРЕДАЧА В $TMPDIR!', {
        consequence: 'Контекст упакован в $TMPDIR для отдельного каталога — теперь запускай /prototype.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Передача готова — иди в /prototype.',
      });
    } else if (isReadyForHandoffBack(m)) {
      m.prototypeReturned = true;
      m.planningInWindow = true;
      S.lastHandoffDir = 'back';
      S.score += 18;
      recordOutcome(S, id, true, 'handoffBack', 'ВЫВОДЫ ВЕРНУЛИСЬ!', {
        consequence: 'Выводы макета перенесены обратно в главный поток — можно продолжать план.',
        speaker: 'lena',
        emotion: 'happy',
        bark: 'Отлично, макет яснее тысячи слов!',
      });
    } else {
      const blockedByJargon = Boolean(m.uiFog && !m.prototyped && m.jargonFog && !m.jargonCleared);
      S.repoHealth = clamp(S.repoHealth - 8, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'handoffUnneeded', blockedByJargon ? 'СНАЧАЛА /wait-what!' : 'ПЕРЕДАЧА НЕ НУЖНА!', {
        consequence: blockedByJargon
          ? 'Сначала сними жаргон через /wait-what, иначе в $TMPDIR уедет заумная каша, а потом делай /handoff.'
          : '/handoff нужен для смены каталога, харнеса, передачи коллеге или форка макета.',
        speaker: blockedByJargon ? 'bot' : 'matt',
        emotion: blockedByJargon ? 'strained' : 'explain',
        bark: blockedByJargon ? 'Сначала сними жаргон — потом /handoff!' : 'Здесь нечего передавать наружу.',
      });
    }
    checkLossCause(S);
    return;
  }

  if (id === 'subagent') {
    const noisyBlocks = S.stack.filter((b) => b.noise && !b.jargon);
    const heaviestNoise = noisyBlocks.reduce((best, b) => (!best || b.tokensK > best.tokensK ? b : best), null);
    const removedK = heaviestNoise ? heaviestNoise.tokensK : 0;
    const useful = canSubagentHelp(S);
    const wasFree = S.synergyState.triggeredThisStep.includes('subagent_pool');
    const summaryCost = wasFree ? 0 : SKILLS.subagent.baseTokens;

    if (useful) {
      // Q7: Remove the single heaviest noise block (not every noise block at once!)
      if (heaviestNoise && removedK >= 18) {
        const idxToRemove = S.stack.findIndex((b) => b.id === heaviestNoise.id);
        if (idxToRemove >= 0) S.stack.splice(idxToRemove, 1);
      }
      if (summaryCost > 0) {
        pushStackBlock(S, {
          kind: 'subagent',
          label: 'Выжимка Subagent',
          tokensK: summaryCost,
          noise: false,
          jargon: false,
        });
      }
      S.shelf.subagentReport = true;
      m.subagentReviewed = true;
      S.score += 18;
      const savedMsg = heaviestNoise && removedK >= 18
        ? `Субагент вынес тяжёлый блок «${heaviestNoise.label}» (−${removedK}k) и вернул выжимку ${summaryCost}k — риск ревью снижен.`
        : `Субагент провёл изолированное ревью (+${summaryCost}k) — риск возврата /code-review упал на 65%.`;
      recordOutcome(S, id, true, 'subagentDone', 'ВЫЖИМКА SUBAGENT!', {
        consequence: savedMsg,
        speaker: 'bot',
        emotion: 'smart',
        bark: wasFree ? 'Пул субагентов снял шум за 0 ч!' : 'Субагент вынес тяжёлый шум в фон!',
        cascade: ['subagent'],
      });
    } else {
      if (summaryCost > 0) {
        pushStackBlock(S, {
          kind: 'subagent',
          label: 'Пустая сводка Subagent',
          tokensK: summaryCost,
          noise: true,
        });
      }
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'subagentUnneeded', 'СУБАГЕНТ НЕ НУЖЕН', {
        consequence: 'Стек чистый и риска ревью нет — проще продолжать основной поток.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'В чистом окне субагент лишний.',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- /wait-what: honest +6k clarification (NO fake -18k, NO /setup required!) ---
  if (id === 'wait-what') {
    if (S.contextK + cost > ZONE_THRESHOLDS.RISK_MAX) {
      triggerTacticalTornado(S, id, cost);
      return;
    }
    if (m.jargonFog && !m.jargonCleared) {
      m.jargonCleared = true;
      for (const b of S.stack) {
        if (b.jargon) {
          b.jargon = false;
          b.noise = false;
          b.clarified = true;
          b.label = 'Прояснённый термин';
        }
      }
      pushStackBlock(S, { kind: 'task', label: 'Пересказ /wait-what', tokensK: cost, noise: false });
      S.score += 22;
      recordOutcome(S, id, true, 'waitWhatDone', `ЯСНО! +${cost}k В СТЕК`, {
        consequence: `Жаргонный блок переведён простым языком (+${cost}k в Стек — пересказ не сжимает окно, но снимает ступор).`,
        speaker: 'bot',
        emotion: 'smart',
        bark: 'Ага! Теперь всё по-человечески!',
      });
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Лишний пересказ', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'waitWhatUnneeded', 'ЖАРГОНА НЕТ', {
        consequence: 'В Стеке нет жаргонного ступора — лишний пересказ лишь добавил токенов.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Тут и так всё понятно — двигай дальше.',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- Check Dumb Zone / Tactical Tornado BEFORE landing skill ---
  if (S.contextK + cost > ZONE_THRESHOLDS.RISK_MAX) {
    triggerTacticalTornado(S, id, cost);
    return;
  }

  // --- /setup-matt-pocock-skills ---
  if (id === 'setup') {
    pushStackBlock(S, { kind: 'task', label: 'Настройка docs/agents', tokensK: cost, noise: false });
    if (!S.shelf.docsAgents) {
      S.shelf.docsAgents = true;
      S.score += 20;
      recordOutcome(S, id, true, 'setupDone', 'DOCS/AGENTS НА ПОЛКЕ!', {
        consequence: 'Трекер и правила docs/agents легли на Полку — теперь доступны /to-spec, /to-tickets и /triage.',
        speaker: 'matt',
        emotion: 'approve',
        bark: 'База готова — Полка работает на тебя.',
      });
    } else {
      S.repoHealth = clamp(S.repoHealth - 4, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'setupAlready', 'УЖЕ НАСТРОЕНО', {
        consequence: 'docs/agents уже лежит на Полке — повторный /setup-matt-pocock-skills тратит токены и час.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Репо уже настроено — не повторяй.',
      });
    }
    checkLossCause(S);
    return;
  }

  // Honest precondition: /setup-matt-pocock-skills required ONLY for tracker skills!
  if (TRACKER_SKILLS.has(id) && !S.shelf.docsAgents) {
    pushStackBlock(S, { kind: 'noise', label: 'Сбой без docs/agents', tokensK: cost, noise: true });
    S.repoHealth = clamp(S.repoHealth - damageAmount(S, 14), 0, S.maxRepoHealth);
    recordOutcome(S, id, false, 'needSetup', 'НУЖЕН /setup-matt-pocock-skills!', {
      consequence: `Команда ${SKILLS[id].shortCmd} работает с трекером — сначала запусти /setup-matt-pocock-skills.`,
      speaker: 'matt',
      emotion: 'skeptic',
      bark: 'Трекер не связан — настрой репо!',
    });
    checkLossCause(S);
    return;
  }

  // Jargon blocks comprehension until /wait-what
  if (m.jargonFog && !m.jargonCleared) {
    pushStackBlock(S, { kind: 'noise', label: 'Сбой из-за жаргона', tokensK: cost, noise: true });
    S.repoHealth = clamp(S.repoHealth - damageAmount(S, 16), 0, S.maxRepoHealth);
    recordOutcome(S, id, false, 'needWaitWhat', 'ЖАРГОННЫЙ СТУПОР!', {
      consequence: 'Бот тонет в псевдонаучном жаргоне — сначала переведи блок через /wait-what.',
      speaker: 'bot',
      emotion: 'strained',
      bark: 'Я сам не понял, что написал…',
    });
    checkLossCause(S);
    return;
  }

  // --- /triage (including Denis decoy trap on own /to-tickets!) ---
  if (id === 'triage') {
    if (S.shelf.tickets && m.multiTicket && m.ticketsDone) {
      pushStackBlock(S, { kind: 'noise', label: 'Лишний триаж своих тикетов', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - damageAmount(S, 12), 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'triageOwnTickets', 'ТИКЕТЫ УЖЕ ГОТОВЫ!', {
        consequence: 'Тикеты из /to-tickets уже готовы к сборке — /triage нужен только чужому завалу, не ведись на Дениса!',
        speaker: 'matt',
        emotion: 'skeptic',
        bark: 'Свои тикеты из /to-tickets не триажат!',
      });
    } else if (m.backlogChaos && !m.triaged) {
      m.triaged = true;
      pushStackBlock(S, { kind: 'task', label: 'Разобранный тикет', tokensK: cost, noise: false });
      S.score += 22;
      recordOutcome(S, id, true, 'triageDone', 'READY-FOR-AGENT!', {
        consequence: 'Чужой завал разобран — задача отмечена ready-for-agent и готова к сборке.',
        speaker: 'matt',
        emotion: 'approve',
        bark: 'Отсеяли шум — бери чистый тикет.',
      });
      maybeTriggerMidStageEvent(S, id);
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Пустой триаж', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'triageUnneeded', 'ЧУЖОГО ЗАВАЛА НЕТ', {
        consequence: 'В трекере нет неразобранного чужого бэклога — /triage не нужен.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Здесь триажить нечего.',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- /diagnosing-bugs: FULL bug cycle in ONE window (model-invoked) ---
  if (id === 'diagnose') {
    if (m.bugActive && !m.bugFixed) {
      m.bugFixed = true;
      m.redLoopBuilt = true;
      pushStackBlock(S, { kind: 'diag', label: 'Red-цикл → фикс + тест', tokensK: cost, noise: false });
      S.score += 28;

      if (m.bugOnly && (!m.humanWall || m.wizardDone)) {
        completeMissionRelease(S, id, {
          subagents: 1,
          baseScore: 36,
          diffBonus: 6,
          bugOnlyFinish: true,
        });
      } else {
        recordOutcome(S, id, true, 'bugFixedInWindow', 'БАГ ЗАКРЫТ С ТЕСТОМ!', {
          consequence: m.bugOnly && m.humanWall && !m.wizardDone
            ? 'Баг закрыт с регрессионным тестом! Осталось пройти ручную стену через /wizard.'
            : 'Полный цикл /diagnosing-bugs в одном окне: воспроизведение, фикс и регрессионный тест готовы!',
          speaker: 'bot',
          emotion: 'smart',
          bark: m.bugOnly && m.humanWall && !m.wizardDone ? 'Баг закрыт — теперь /wizard!' : 'Поймал, починил, закрыл тестом!',
          cascade: ['diagnosing-bugs', 'regression-test'],
        });
        maybeTriggerMidStageEvent(S, id);
      }
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Поиск несуществующего бага', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'diagnoseUnneeded', 'БАГА НЕТ', {
        consequence: 'Активного бага нет — запускай основной поток задачи.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Диагностировать нечего.',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- /improve-codebase-architecture: SURVEY putting candidate on Shelf (Dilemma 3!) ---
  if (id === 'arch') {
    if (m.mudDebt && !m.archSurveyed) {
      m.archSurveyed = true;
      const cand = m.archCandidateTitle || 'Глубокий модуль домена';
      S.shelf.archCandidates.push(cand);
      pushStackBlock(S, { kind: 'research', label: 'Обзор архитектуры (HTML)', tokensK: cost, noise: false });
      S.score += 22;
      recordOutcome(S, id, true, 'archSurveyed', 'КАНДИДАТ НА ПОЛКЕ!', {
        consequence: `Обзор готов: проведи «${cand}» через /grill-with-docs и сборку, чтобы снять техдолг.`,
        speaker: 'matt',
        emotion: 'explain',
        bark: 'Обзор дал кандидата — неси в поток!',
        cascade: ['codebase-design'],
      });
      maybeTriggerMidStageEvent(S, id);
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Повторный обзор', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'archUnneeded', 'ОБЗОР УЖЕ ЕСТЬ', {
        consequence: m.archSurveyed
          ? 'Кандидат уже лежит на Полке — прогони его через /grill-with-docs.'
          : 'Критичного техдолга сейчас нет — сфокусируйся на задаче.',
        speaker: 'matt',
        emotion: 'calm',
        bark: m.archSurveyed ? 'Кандидат ждёт в /grill-with-docs.' : 'С архитектурой сейчас порядок.',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- /research (model-invoked background subagent, 8k) ---
  if (id === 'research') {
    if (m.externalUnknown && !m.researched) {
      m.researched = true;
      m.planningInWindow = true;
      S.shelf.researchDoc = true;
      pushStackBlock(S, { kind: 'research', label: 'Сводка research.md', tokensK: cost, noise: false });
      S.score += 24;
      recordOutcome(S, id, true, 'researchDone', 'RESEARCH.MD НА ПОЛКЕ!', {
        consequence: `Фоновый субагент собрал источники на Полку (всего +${cost}k в Стек). Неси факты в /grill-with-docs.`,
        speaker: 'bot',
        emotion: 'smart',
        bark: 'Фон всё изучил — Стек почти не вырос!',
        cascade: ['research'],
      });
      maybeTriggerMidStageEvent(S, id);
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Лишняя разведка', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'researchUnneeded', 'ДОКА УЖЕ ЯСНА', {
        consequence: 'Незнакомого внешнего API сейчас нет — лишний /research тратит час.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Документация уже известна.',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- /to-questionnaire ---
  if (id === 'questionnaire') {
    if (m.stakeholderBlocked && !m.questionnaireDone) {
      m.questionnaireDone = true;
      m.planningInWindow = true;
      S.shelf.questionnaireDoc = true;
      pushStackBlock(S, { kind: 'task', label: 'Ответы to-questionnaire.md', tokensK: cost, noise: false });
      S.score += 24;
      recordOutcome(S, id, true, 'questionnaireDone', 'ОТВЕТЫ НА ПОЛКЕ!', {
        consequence: 'Анкета вернулась с ответами коллеги — материал лежит на Полке для потока.',
        speaker: 'lena',
        emotion: 'happy',
        bark: 'Коллеги ответили — догадки не нужны!',
      });
      maybeTriggerMidStageEvent(S, id);
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Лишняя анкета', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'questionnaireUnneeded', 'ВОПРОСОВ К КОЛЛЕГАМ НЕТ', {
        consequence: 'Все продуктовые и смежные решения уже ясны — анкета не нужна.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Ответы уже есть — иди дальше.',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- /wizard (model-invoked; 0 hours with auto_wizard!) ---
  if (id === 'wizard') {
    if (m.humanWall && !m.wizardDone) {
      m.wizardDone = true;
      S.shelf.wizardScript = true;
      pushStackBlock(S, { kind: 'task', label: 'Скрипт wizard.sh', tokensK: cost, noise: false });
      S.score += 26;
      const freeWiz = S.synergyState.triggeredThisStep.includes('auto_wizard');
      if (m.bugOnly && m.bugFixed) {
        completeMissionRelease(S, id, {
          subagents: 1,
          baseScore: 36,
          diffBonus: 6,
          bugOnlyFinish: true,
        });
      } else {
        recordOutcome(S, id, true, 'wizardDone', 'WIZARD.SH НА ПОЛКЕ!', {
          consequence: freeWiz
            ? 'Авто-/wizard провёл человека по ручным секретам за 0 часов — стена снята!'
            : 'Интерактивный мастер провёл человека по ручным секретам — стена снята.',
          speaker: 'bot',
          emotion: freeWiz ? 'focus' : 'smart',
          bark: freeWiz ? 'Авто-/wizard прошёл стену за 0 ч!' : 'Секреты в .env — дорога открыта!',
          cascade: ['wizard'],
        });
      }
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Лишний wizard.sh', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'wizardUnneeded', 'РУЧНОЙ СТЕНЫ НЕТ', {
        consequence: '/wizard нужен только для шагов, которые агент не может сделать сам.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Это агент сделает сам — без /wizard.',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- /wayfinder: MULTI-SESSION mini-arc on Shelf! ---
  if (id === 'wayfinder') {
    if (!m.epicScale || m.wayfound) {
      pushStackBlock(S, { kind: 'noise', label: 'Лишняя карта развилок', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'wayfinderUnneeded', 'ЗАДАЧА УЖЕ ОЧЕРЧЕНА', {
        consequence: '/wayfinder нужен только крупным развилкам, а не очерченной фиче.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Для ясной фичи карта лишняя.',
      });
      checkLossCause(S);
      return;
    }

    if (m.wayfinderJustWorkedInWindow) {
      pushStackBlock(S, { kind: 'noise', label: 'Спешка по карте без /clear', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - damageAmount(S, 14), 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'wayfinderNeedClear', 'ОДНА РАЗВИЛКА ЗА СЕССИЮ!', {
        consequence: 'Правило /wayfinder: составление карты и каждая развилка идут в свежей сессии. Сначала нажми /clear!',
        speaker: 'matt',
        emotion: 'skeptic',
        bark: 'Стой! Сначала /clear — карта на Полке.',
      });
      checkLossCause(S);
      return;
    }

    if (!S.shelf.wayfinderMap) {
      const cfg = m.wayfinderConfig || {
        destination: 'spec',
        tickets: [
          { id: 'wf-1', title: 'Выбор контракта модуля' },
          { id: 'wf-2', title: 'План безопасного отката' },
        ],
      };
      S.shelf.wayfinderMap = {
        destination: cfg.destination || 'spec',
        total: cfg.tickets.length,
        resolved: 0,
        tickets: cfg.tickets.map((t) => ({ id: t.id, title: t.title, resolved: false })),
      };
      m.wayfinderJustWorkedInWindow = true;
      pushStackBlock(S, { kind: 'research', label: 'Карта wayfinder:map', tokensK: cost, noise: false });
      S.score += 20;
      recordOutcome(S, id, true, 'wayfinderCharted', `КАРТА: ${formatBranches(cfg.tickets.length).toUpperCase()}!`, {
        consequence: `Карта легла на Полку (${formatBranches(cfg.tickets.length)}). Это одна сессия — очисти Стек через /clear.`,
        speaker: 'matt',
        emotion: 'explain',
        bark: 'Карта на Полке — теперь /clear!',
      });
      checkLossCause(S);
      return;
    }

    const wf = S.shelf.wayfinderMap;
    const nextTicket = wf.tickets.find((t) => !t.resolved);
    if (nextTicket) {
      nextTicket.resolved = true;
      wf.resolved += 1;
    }
    m.wayfinderJustWorkedInWindow = true;
    pushStackBlock(S, {
      kind: 'grill',
      label: `Решение: ${nextTicket ? nextTicket.title : 'развилка'}`,
      tokensK: cost,
      noise: false,
    });
    S.score += 22;

    if (wf.resolved >= wf.total) {
      m.wayfound = true;
      m.grilled = true;
      m.grillSource = 'shelf';
      m.wayfinderJustWorkedInWindow = false;
      m.planningInWindow = true;
      const otherBlocker = firstBlocker(m);
      const destMsg = otherBlocker
        ? `Карта расчищена! Осталось закрыть блокер (${otherBlocker.stamp.toLowerCase()}) перед основным потоком.`
        : (wf.destination === 'inplace'
          ? 'Карта расчищена — пункт назначения это правка на месте: можно идти в /implement!'
          : 'Карта расчищена — все развилки закрыты, можно переходить в /to-spec!');
      recordOutcome(S, id, true, 'wayfinderCleared', 'КАРТА РАСЧИЩЕНА!', {
        consequence: destMsg,
        speaker: 'matt',
        emotion: 'approve',
        bark: otherBlocker ? 'Карта готова — добиваем оставшийся блокер!' : 'Все развилки закрыты — отличный ход!',
      });
    } else {
      const rem = wf.total - wf.resolved;
      recordOutcome(S, id, true, 'wayfinderTicketDone', `РАЗВИЛКА ${wf.resolved}/${wf.total} ЗАКРЫТА!`, {
        consequence: `Закрыто «${nextTicket ? nextTicket.title : 'решение'}». Впереди ещё ${formatBranches(rem)} — сделай /clear.`,
        speaker: 'bot',
        emotion: 'smart',
        bark: 'Одна развилка готова — жми /clear!',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- Dilemma 1: /grill-with-docs (Shelf) vs /grill-me (Stack only, BOTH legal!) ---
  if (id === 'grill') {
    if (m.externalUnknown && !m.researched) {
      pushStackBlock(S, { kind: 'noise', label: 'Прожарка без доки API', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - damageAmount(S, 14), 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'needResearch', 'СНАЧАЛА /research!', {
        consequence: 'Без фактов по чужому API интервью уходит в догадки — запусти фоновый /research.',
        speaker: 'matt',
        emotion: 'skeptic',
        bark: 'Сначала факты через /research!',
      });
    } else if (m.archSurveyed && !m.archPlanned) {
      m.archPlanned = true;
      if (!m.grilled) {
        m.grilled = true;
        m.grillSource = 'shelf';
      }
      S.shelf.glossary = true;
      S.shelf.adrCount += 1;
      S.trail.skippedGlossary = false;
      S.repoHealth = clamp(S.repoHealth + 2, 0, S.maxRepoHealth);
      pushStackBlock(S, { kind: 'grill', label: 'План глубокого модуля', tokensK: cost, noise: false });
      S.score += 24;
      recordOutcome(S, id, true, 'archGrilledIntoFlow', 'РЕФАКТОР В ПОТОКЕ!', {
        consequence: 'Кандидат из обзора прожарен и оформлен в ADR — сборка закроет техдолг навсегда.',
        speaker: 'matt',
        emotion: 'approve',
        bark: 'Вот так техдолг и лечат — через поток!',
        cascade: ['grilling', 'domain-modeling'],
      });
      maybeTriggerMidStageEvent(S, id);
    } else if (!m.grilled) {
      m.grilled = true;
      m.grillSource = 'shelf';
      m.planningInWindow = true;
      S.shelf.glossary = true;
      S.shelf.adrCount += 1;
      S.trail.skippedGlossary = false;
      pushStackBlock(S, { kind: 'grill', label: 'Прожарка + GLOSSARY/ADR', tokensK: cost, noise: false });
      S.score += 26;
      const grillBarks = [
        'GLOSSARY.md на Полке — −25% токенов!',
        'Термины в словаре — теперь Бот не гадает.',
        'Смысл прибит к Полке — поехали дальше!',
      ];
      recordOutcome(S, id, true, 'grillDocsDone', 'GLOSSARY.MD НА ПОЛКЕ!', {
        consequence: 'Смысл прожарен, а GLOSSARY.md и ADR легли на Полку: скидка −25% токенов и меньше возвратов ревью.',
        speaker: 'matt',
        emotion: 'approve',
        bark: grillBarks[(S.stage + S.turn) % grillBarks.length],
        cascade: ['grilling', 'domain-modeling'],
      });
      maybeTriggerMidStageEvent(S, id);
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Повторная прожарка', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'alreadyGrilled', 'УЖЕ ПРОЖАРЕНО', {
        consequence: 'Требования уже прояснены — двигайся к макету, спеке или сборке.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Идея уже прожарена — иди дальше.',
      });
    }
    checkLossCause(S);
    return;
  }

  if (id === 'grill-me') {
    if (m.externalUnknown && !m.researched) {
      pushStackBlock(S, { kind: 'noise', label: 'Прожарка без доки API', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - damageAmount(S, 14), 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'needResearch', 'СНАЧАЛА /research!', {
        consequence: 'Без фактов по внешнему API интервью упрётся в пустоту — сначала /research.',
        speaker: 'matt',
        emotion: 'skeptic',
        bark: 'Сначала факты через /research!',
      });
    } else if (!m.grilled) {
      m.grilled = true;
      m.grillSource = 'stack';
      m.planningInWindow = true;
      S.trail.grillMeUsed += 1;
      if (!S.shelf.glossary) S.trail.skippedGlossary = true;
      pushStackBlock(S, { kind: 'grill', label: 'Прожарка в Стеке (сгорит)', tokensK: cost, noise: false, ephemeral: true });
      S.score += 14;
      const hasGlossAlready = Boolean(S.shelf && S.shelf.glossary);
      recordOutcome(S, id, true, 'grillMeStackOnly', 'ПРОЖАРЕНО В СТЕКЕ!', {
        consequence: hasGlossAlready
          ? 'Быстрее на час и дешевле по Стеку, но прожарка этой задачи живёт только в Стеке — сгорит при /clear.'
          : 'Быстрее на час и дешевле по Стеку, но GLOSSARY.md нет — при /clear итог сгорит, риск Standards выше.',
        speaker: 'matt',
        emotion: 'explain',
        bark: 'Быстро, но при /clear это сгорит.',
        cascade: ['grilling'],
      });
      maybeTriggerMidStageEvent(S, id);
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Повторная прожарка', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'alreadyGrilled', 'УЖЕ ПРОЖАРЕНО', {
        consequence: 'Идея уже прожарена — выбирай следующий шаг потока.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Вторая прожарка не нужна.',
      });
    }
    checkLossCause(S);
    return;
  }

  // --- /prototype (UI or state logic, model-invoked; Q3-A: works right after /handoff freely before OR after /wayfinder!) ---
  if (id === 'prototype') {
    if (!m.uiFog || m.prototyped) {
      pushStackBlock(S, { kind: 'noise', label: 'Лишний макет', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'prototypeUnneeded', 'ТУМАНА UI/ЛОГИКИ НЕТ', {
        consequence: 'Здесь нечего проверять в выбросной ветке — иди по основному потоку.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Макет сейчас не нужен.',
      });
    } else if (!m.handoffReady) {
      pushStackBlock(S, { kind: 'noise', label: 'Макет без /handoff', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - damageAmount(S, 12), 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'needHandoffFirst', 'СНАЧАЛА /handoff!', {
        consequence: 'Перенеси контекст в отдельную папку для макета через /handoff, чтобы не засорять main.',
        speaker: 'matt',
        emotion: 'explain',
        bark: 'Сначала /handoff в $TMPDIR!',
      });
    } else {
      m.prototyped = true;
      m.handoffReady = false;
      m.planningInWindow = true;
      S.shelf.prototypeBranch = true;
      pushStackBlock(S, { kind: 'task', label: 'Макет на prototype/', tokensK: cost, noise: false });
      S.score += 26;
      recordOutcome(S, id, true, 'prototypeDone', 'ВЕТКА PROTOTYPE/!', {
        consequence: 'Макет проверен на выбросной ветке — верни выводы в главный поток через обратный /handoff.',
        speaker: 'lena',
        emotion: 'happy',
        bark: 'Супер! Теперь верни выводы в тред.',
        cascade: ['prototype'],
      });
    }
    checkLossCause(S);
    return;
  }

  // --- Gate Checks Before Planning & Build ---
  const blocker = firstBlocker(m);
  if (blocker) {
    pushStackBlock(S, { kind: 'noise', label: 'Преждевременный шаг', tokensK: cost, noise: true });
    const { dmg } = resolveBuildFailureDamage(S, blocker.dmg, id);
    S.repoHealth = clamp(S.repoHealth - dmg, 0, S.maxRepoHealth);
    recordOutcome(S, id, false, blocker.notice, blocker.stamp, {
      consequence: blocker.consequence,
      speaker: blocker.speaker || 'matt',
      emotion: blocker.emotion || 'skeptic',
      bark: blocker.bark,
    });
    checkLossCause(S, blocker.cause || 'repoHealth');
    return;
  }

  // --- /to-spec & /to-tickets ---
  if (id === 'to-spec') {
    if (m.multiTicket && !m.specDone) {
      m.specDone = true;
      m.specCompacted = Boolean(m.windowCompacted);
      m.planningInWindow = true;
      S.shelf.spec = true;
      pushStackBlock(S, { kind: 'spec', label: 'SPEC.md (швы)', tokensK: cost, noise: false });
      S.score += 24;
      const specBarks = [
        'Спека на Полке! Остался /to-tickets.',
        'Швы готовы — режь срезы через /to-tickets!',
        'SPEC.md готов. До /to-tickets без /clear!',
      ];
      recordOutcome(S, id, true, 'specDone', 'SPEC.MD НА ПОЛКЕ!', {
        consequence: 'Спека и швы на Полке — теперь нарежь срезы через /to-tickets (до Ночной смены /clear рано).',
        speaker: 'matt',
        emotion: 'approve',
        bark: specBarks[(S.stage + S.turn) % specBarks.length],
      });
      maybeTriggerMidStageEvent(S, id);
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Лишняя спека', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - 6, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'specUnneeded', 'СПЕКА НЕ НУЖНА', {
        consequence: m.specDone
          ? 'SPEC.md уже на Полке — нарезай тикеты через /to-tickets.'
          : 'Для одиночной задачи отдельная спека лишняя — иди сразу в /implement.',
        speaker: 'matt',
        emotion: 'calm',
        bark: 'Здесь спека не нужна — иди дальше.',
      });
    }
    checkLossCause(S);
    return;
  }

  if (id === 'to-tickets') {
    if (m.multiTicket && m.specDone && !m.ticketsDone) {
      m.ticketsDone = true;
      m.planningInWindow = true;
      S.shelf.tickets = true;
      S.shelf.ticketsTotal = m.ticketsTotal;
      S.shelf.ticketsDoneCount = 0;
      pushStackBlock(S, { kind: 'tickets', label: `Граф (${formatTickets(m.ticketsTotal)})`, tokensK: cost, noise: false });
      S.score += 26;
      const decoyBarks = [
        'А давай затриажим собственные тикеты?',
        'Погоди, мне по сценарию сказать про /triage?',
        'Вдруг наши тикеты тоже надо в /triage?',
      ];
      const cleanBarks = [
        'Срезы на Полке — пора в ночную смену!',
        'Граф тикетов готов — Бот заряжен!',
        'Полка забита планом — запускай сборку!',
      ];
      const decoyBark = m.denisDecoy === 'triage-own-tickets'
        ? decoyBarks[(S.stage + S.turn) % decoyBarks.length]
        : cleanBarks[(S.stage + S.turn) % cleanBarks.length];
      recordOutcome(S, id, true, 'ticketsDone', 'ГРАФ ТИКЕТОВ НА ПОЛКЕ!', {
        consequence: m.denisDecoy === 'triage-own-tickets'
          ? 'Тикеты уже готовы к сборке (не триажь их!). Можно идти в /implement-spec или через /clear в /implement.'
          : 'Срезы лежат на Полке. Ночная смена: параллельный /implement-spec или поштучный /implement после /clear.',
        speaker: m.denisDecoy === 'triage-own-tickets' ? 'denis' : 'bot',
        emotion: m.denisDecoy === 'triage-own-tickets' ? 'cocky' : 'smart',
        bark: decoyBark,
      });
      maybeTriggerMidStageEvent(S, id);
    } else {
      pushStackBlock(S, { kind: 'noise', label: 'Тикеты без спеки', tokensK: cost, noise: true });
      S.repoHealth = clamp(S.repoHealth - damageAmount(S, 14), 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'needSpecFirst', 'СНАЧАЛА /to-spec!', {
        consequence: 'Граф вертикальных срезов строится из SPEC.md — сначала запиши спеку через /to-spec.',
        speaker: 'matt',
        emotion: 'skeptic',
        bark: 'Нельзя резать тикеты без спеки!',
      });
    }
    checkLossCause(S);
    return;
  }

  // Human wall blocks final build until /wizard
  if (m.humanWall && !m.wizardDone) {
    pushStackBlock(S, { kind: 'noise', label: 'Стена без /wizard', tokensK: cost, noise: true });
    const { dmg } = resolveBuildFailureDamage(S, 16, id);
    S.repoHealth = clamp(S.repoHealth - dmg, 0, S.maxRepoHealth);
    recordOutcome(S, id, false, 'needWizard', 'НУЖЕН /wizard!', {
      consequence: 'Сборка упёрлась в ручные секреты, которые выдают только человеку — запусти /wizard.',
      speaker: 'bot',
      emotion: 'strained',
      bark: 'Упёрся в ручные ключи — дай /wizard!',
    });
    checkLossCause(S);
    return;
  }

  // --- Dilemma 4 & Dilemma 2: /implement-spec vs /implement ---
  if (id === 'implement-spec') {
    if (!m.multiTicket) {
      pushStackBlock(S, { kind: 'noise', label: 'Веер на 1 тикет', tokensK: cost, noise: true });
      const { dmg, shielded } = resolveBuildFailureDamage(S, 12, id);
      S.repoHealth = clamp(S.repoHealth - dmg, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'useImplementForSingle', shielded ? 'ЗДЕСЬ /implement · ШВЫ /tdd!' : 'ЗДЕСЬ /implement!', {
        consequence: shielded
          ? 'Задача на один срез — веер лишний, но «Швы /tdd» уберегли Здоровье репо. Используй /implement.'
          : 'Задача на один срез — веер субагентов /implement-spec лишний, используй /implement.',
        speaker: 'matt',
        emotion: 'explain',
        bark: shielded ? 'Швы /tdd спасли, но бери /implement.' : 'Для одной задачи хватит /implement.',
      });
      checkLossCause(S);
      return;
    }
    if (!m.ticketsDone) {
      pushStackBlock(S, { kind: 'noise', label: 'Сборка без тикетов', tokensK: cost, noise: true });
      const { dmg, shielded } = resolveBuildFailureDamage(S, 16, id);
      S.repoHealth = clamp(S.repoHealth - dmg, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'needTicketsFirst', shielded ? 'НЕТ ТИКЕТОВ · ШВЫ /tdd!' : 'НЕТ ГРАФА ТИКЕТОВ!', {
        consequence: shielded
          ? '/implement-spec требует граф тикетов — «Швы /tdd» уберегли Здоровье репо, сначала выполни /to-tickets.'
          : '/implement-spec читает SPEC.md и граф тикетов с Полки — сначала выполни /to-tickets.',
        speaker: 'matt',
        emotion: 'skeptic',
        bark: shielded ? 'Швы /tdd спасли! Сначала /to-tickets!' : 'Сначала нарежь граф через /to-tickets!',
      });
      checkLossCause(S);
      return;
    }

    const risk = getReviewRisk(S, id);
    const risky = S.contextK + cost > getEffectiveSmartMax(S);
    pushStackBlock(S, { kind: 'subagent', label: 'Координация /implement-spec', tokensK: cost, noise: false });

    if (risk > 0 && deterministicFloat(S.seed, S.stage, S.turn, S.contextK) < risk / 100) {
      openReviewDefectChoice(S, id, {
        subagents: 3,
        baseScore: 52,
        diffBonus: 8,
        riskyBuild: risky,
        multiTicketTicketOnly: false,
      });
      return;
    }

    completeMissionRelease(S, id, {
      subagents: 3,
      baseScore: 52,
      diffBonus: 8,
      riskyBuild: risky,
      reviewClean: true,
    });
    checkLossCause(S);
    return;
  }

  if (id === 'implement') {
    if (m.multiTicket && !m.ticketsDone) {
      pushStackBlock(S, { kind: 'noise', label: 'Код без тикетов', tokensK: cost, noise: true });
      const { dmg, shielded } = resolveBuildFailureDamage(S, 16, id);
      S.repoHealth = clamp(S.repoHealth - dmg, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'needSpecAndTickets', shielded ? 'НУЖНЫ ТИКЕТЫ · ШВЫ /tdd!' : 'НУЖНЫ СПЕКА И ТИКЕТЫ!', {
        consequence: shielded
          ? 'Сборка без тикетов сорвалась, но «Швы /tdd» уберегли Здоровье репо! Оформи SPEC.md и граф срезов.'
          : 'Крупную задачу нельзя собирать вслепую — оформи SPEC.md и граф срезов на Полке.',
        speaker: 'matt',
        emotion: 'skeptic',
        bark: shielded ? 'Швы /tdd спасли! Сначала /to-spec!' : 'Сначала /to-spec и /to-tickets!',
      });
      checkLossCause(S);
      return;
    }

    if (m.multiTicket && m.implementDirtyInWindow) {
      pushStackBlock(S, { kind: 'noise', label: 'Хвост прошлого тикета', tokensK: cost, noise: true });
      const { dmg, shielded } = resolveBuildFailureDamage(S, 14, id);
      S.repoHealth = clamp(S.repoHealth - dmg, 0, S.maxRepoHealth);
      recordOutcome(S, id, false, 'needClearBetweenTickets', shielded ? 'НУЖЕН /clear · ШВЫ /tdd!' : 'ОЧИСТИ СТЕК МЕЖДУ ТИКЕТАМИ!', {
        consequence: shielded
          ? 'Старый срез сорвал сборку, но «Швы /tdd» уберегли Здоровье репо! Очисти Стек через /clear между тикетами.'
          : 'Между одиночными прогонами /implement нужно очищать Стек через /clear, иначе старый срез мешает новому.',
        speaker: 'matt',
        emotion: 'skeptic',
        bark: shielded ? 'Швы /tdd спасли! Жми /clear!' : 'Между тикетами жми /clear!',
      });
      checkLossCause(S);
      return;
    }

    const risk = getReviewRisk(S, id);
    const risky = S.contextK + cost > getEffectiveSmartMax(S);
    pushStackBlock(S, { kind: 'task', label: 'Сборка /implement', tokensK: cost, noise: false });

    const ticketOnly = Boolean(m.multiTicket && m.ticketsRemaining > 1);
    if (risk > 0 && deterministicFloat(S.seed, S.stage, S.turn, S.contextK) < risk / 100) {
      openReviewDefectChoice(S, id, {
        subagents: 1,
        baseScore: m.multiTicket ? 42 : 46,
        diffBonus: 6,
        riskyBuild: risky,
        multiTicketTicketOnly: ticketOnly,
      });
      return;
    }

    finishPendingBuild(S, id, {
      subagents: 1,
      baseScore: m.multiTicket ? 42 : 46,
      diffBonus: 6,
      riskyBuild: risky,
      multiTicketTicketOnly: ticketOnly,
    }, { reviewClean: true });
    checkLossCause(S);
  }
}

function openReviewDefectChoice(S, actionId, sourceMeta) {
  const m = S.mission;
  S.trail.reviewBounces += 1;
  const isStandards = classifyReviewDefect(S) === 'standards';
  const template = isStandards ? MID_STAGE_EVENTS.review_defect_standards : MID_STAGE_EVENTS.review_defect_spec;
  const fixHours = S.hoursLeft >= 2 && m.windowCompacted ? 2 : 1;
  const hoursWord = formatHours(fixHours);
  const dynamicText = isStandards
    ? `Ревью [Standards] нашло разнобой имён и контрактов. Потратишь ${hoursWord} на фикс или пушишь с уроном репо?`
    : `Ревью [Spec] поймало забытый крайний случай в мутном окне. Потратишь ${hoursWord} на фикс или пушишь с уроном репо?`;

  m.pendingReviewChoice = {
    id: 'review_defect',
    vector: template.vector,
    title: template.title,
    speaker: template.speaker,
    emotion: template.emotion,
    text: dynamicText,
    bark: template.bark,
    fixHours,
    pushDamage: 16,
    sourceAction: actionId,
    sourceMeta,
  };
  m.activeMidEvent = { ...clone(template), text: dynamicText };

  recordOutcome(S, actionId, true, 'reviewDefectChoice', `РЕВЬЮ [${template.vector.toUpperCase()}]!`, {
    consequence: dynamicText,
    speaker: template.speaker,
    emotion: template.emotion,
    bark: template.bark,
    cascade: ['code-review'],
  });
}

function finishPendingBuild(S, actionId, meta, { reviewClean = true, fixedReview = false, overrideStamp = '' } = {}) {
  const m = S.mission;
  if (meta.multiTicketTicketOnly) {
    m.ticketsRemaining -= 1;
    m.implementDirtyInWindow = true;
    if (S.shelf.tickets) S.shelf.ticketsDoneCount += 1;
    S.score += 22;
    if (reviewClean && S.shelf.glossary && hasChip(S, 'double_review')) {
      markSynergyTriggered(S, 'double_review');
      const noiseIdx = S.stack.findIndex((b) => b.noise);
      if (noiseIdx >= 0) S.stack.splice(noiseIdx, 1);
    }
    const doneNum = m.ticketsTotal - m.ticketsRemaining;
    recordOutcome(S, actionId, true, 'ticketDoneMoreLeft', overrideStamp || `ТИКЕТ ${doneNum}/${m.ticketsTotal} ГОТОВ!`, {
      consequence: `Срез ${doneNum} из ${m.ticketsTotal} прошёл TDD и ревью. Очисти Стек через /clear перед следующим тикетом.`,
      speaker: 'bot',
      emotion: 'smart',
      bark: `Срез ${doneNum}/${m.ticketsTotal} зелёный — жми /clear!`,
      cascade: ['tdd', 'code-review'],
      subagents: 1,
    });
    return;
  }

  completeMissionRelease(S, actionId, {
    subagents: meta.subagents,
    baseScore: meta.baseScore,
    diffBonus: meta.diffBonus,
    riskyBuild: meta.riskyBuild,
    reviewClean,
    fixedReview,
  });
  if (overrideStamp) {
    S.lastStamp = overrideStamp;
  }
}

function triggerTacticalTornado(S, actionId, attemptedCost) {
  S.trail.tornadoHits += 1;
  const { dmg, shielded } = resolveBuildFailureDamage(S, 20, actionId);

  S.repoHealth = clamp(S.repoHealth - dmg, 0, S.maxRepoHealth);
  const junkLabel = TORNADO_JUNK_LABELS[(S.turn + S.trail.tornadoHits) % TORNADO_JUNK_LABELS.length];
  pushStackBlock(S, {
    kind: 'tornado',
    label: junkLabel,
    tokensK: Math.min(attemptedCost, Math.max(10, ZONE_THRESHOLDS.HARD_CAP - S.contextK)),
    noise: true,
  });
  trimStackToCap(S, ZONE_THRESHOLDS.HARD_CAP);
  recordOutcome(S, actionId, false, 'tacticalTornado', shielded ? 'ТОРНАДО · ШВЫ /tdd СПАСЛИ!' : 'ТАКТИЧЕСКИЙ ТОРНАДО!', {
    consequence: shielded
      ? 'Стек пробил 145k, но «Швы /tdd» уберегли Здоровье репо! Очисти Стек через /clear или /compact.'
      : 'Стек пробил 145k — Бот забыл ограничения и насыпал мусора в репо. Очисти через /clear или сожми /compact!',
    speaker: shielded ? 'matt' : 'bot',
    emotion: shielded ? 'approve' : 'tornado',
    bark: shielded ? 'Швы /tdd удержали репо!' : 'ААА! Забыл спеку, переписал пол-репо!',
    overflow: true,
    tornado: true,
  });
  checkLossCause(S, 'tornado');
}

function firstBlocker(m) {
  if (m.backlogChaos && !m.triaged) {
    return {
      notice: 'needTriage',
      stamp: 'НУЖЕН /triage!',
      dmg: 14,
      speaker: 'matt',
      emotion: 'skeptic',
      bark: 'Сначала разбери завал через /triage!',
      consequence: 'Чужие тикеты сырые и без критериев — отбери готовый через /triage.',
    };
  }
  if (m.bugActive && !m.bugFixed) {
    return {
      notice: 'needDiagnose',
      stamp: 'ВСЛЕПУЮ БЕЗ RED-ЦИКЛА!',
      dmg: 16,
      speaker: 'bot',
      emotion: 'strained',
      bark: 'Без воспроизведения я только гадаю!',
      consequence: 'Плавающий баг нельзя чинить наугад — пройди полный цикл /diagnosing-bugs в одном окне.',
    };
  }
  if (m.externalUnknown && !m.researched) {
    return {
      notice: 'needResearch',
      stamp: 'НУЖЕН /research!',
      dmg: 16,
      speaker: 'bot',
      emotion: 'strained',
      bark: 'Я не знаю этот API — нужен /research!',
      consequence: 'Внешний API неизвестен — вынеси разведку доки в фон через /research (+8k).',
    };
  }
  if (m.stakeholderBlocked && !m.questionnaireDone) {
    return {
      notice: 'needQuestionnaire',
      stamp: 'НУЖЕН /to-questionnaire!',
      dmg: 16,
      speaker: 'lena',
      emotion: 'skeptic',
      bark: 'Без ответа коллег попадём мимо!',
      consequence: 'Нужны ответы смежников — отправь /to-questionnaire вместо догадок.',
    };
  }
  if (m.epicScale && !m.wayfound) {
    return {
      notice: 'needWayfinder',
      stamp: 'СЛИШКОМ КРУПНО!',
      dmg: 16,
      speaker: 'matt',
      emotion: 'skeptic',
      bark: 'Разбей развилки картой /wayfinder!',
      consequence: 'Эпик не влезает в одну спеку — составь карту /wayfinder и закрой развилки по одной.',
    };
  }
  if (!m.grilled) {
    return {
      notice: 'misalignment',
      stamp: 'РАЗОШЛИСЬ ПО СМЫСЛУ!',
      dmg: 18,
      cause: 'misalignment',
      speaker: 'lena',
      emotion: 'skeptic',
      bark: 'Стоп, мы имели в виду совсем другое!',
      consequence: 'Код пошёл без прожарки требований — сначала /grill-with-docs (на Полку) или /grill-me (в Стек).',
    };
  }
  if (m.uiFog && !m.prototyped) {
    return {
      notice: 'uiFogBlocked',
      stamp: 'ТУМАН UI НЕ СНЯТ!',
      dmg: 14,
      speaker: 'lena',
      emotion: 'skeptic',
      bark: 'Сначала проверь макет через /prototype!',
      consequence: 'Интерфейс или логика ещё в тумане — уведи макет через /handoff → /prototype.',
    };
  }
  if (m.uiFog && !m.prototypeReturned) {
    return {
      notice: 'needHandoffBack',
      stamp: 'ВЕРНИ ВЫВОДЫ /handoff!',
      dmg: 12,
      speaker: 'matt',
      emotion: 'explain',
      bark: 'Перенеси выводы макета обратно!',
      consequence: 'Макет готов на ветке prototype/, но выводы ещё не возвращены в главный поток через /handoff.',
    };
  }
  return null;
}

// --- Public Observation & View Model ---

export function observe(S) {
  const m = S.mission;
  const wf = S.shelf.wayfinderMap;
  const noisyK = S.stack.filter((b) => b.noise && !b.jargon).reduce((sum, b) => sum + b.tokensK, 0);
  return {
    stage: S.stage,
    levelNum: m.num,
    act: m.act,
    practiceMode: Boolean(S.practiceMode),
    runActive: Boolean(S.run && S.run.active),
    runPhase: S.run ? S.run.phase : 'stage',
    runDay: S.run ? S.run.day : 0,
    overtimeDay: S.run ? S.run.overtimeDay : 0,
    dailyActive: Boolean(S.daily && S.daily.active),
    dailyModifierId: S.daily && S.daily.modifier ? S.daily.modifier.id : null,
    totalStages: S.totalStages,
    stagesCleared: S.stagesCleared,
    hoursLeft: S.hoursLeft,
    turnsLeft: S.hoursLeft,
    repoHealth: S.repoHealth,
    stability: S.repoHealth,
    contextK: S.contextK,
    tokens: S.contextK,
    zone: S.zone.id,
    smartZoneLimit: SMART_ZONE_LIMIT,
    noisyK,
    shift: S.shift,
    configured: S.shelf.docsAgents,
    glossary: S.shelf.glossary,
    archDebtCleared: S.shelf.archDebtCleared,
    retroCount: S.shelf.retroChips.length,
    retroChips: S.shelf.retroChips.slice(),
    missionKind: m.kind,
    scenarioId: m.scenarioId,
    multiTicket: m.multiTicket,
    bugOnly: m.bugOnly,
    publishPr: m.publishPr,
    jargonFog: m.jargonFog,
    jargonCleared: m.jargonCleared,
    backlogChaos: m.backlogChaos,
    triaged: m.triaged,
    mudDebt: m.mudDebt,
    archSurveyed: m.archSurveyed,
    archPlanned: m.archPlanned,
    archRefactored: m.archRefactored,
    archCleaned: m.archRefactored,
    bugActive: m.bugActive,
    bugFixed: m.bugFixed,
    redLoopBuilt: m.bugFixed,
    externalUnknown: m.externalUnknown,
    researched: m.researched,
    stakeholderBlocked: m.stakeholderBlocked,
    questionnaireDone: m.questionnaireDone,
    epicScale: m.epicScale,
    wayfound: m.wayfound,
    wayfinderCharted: Boolean(wf),
    wayfinderResolved: wf ? wf.resolved : 0,
    wayfinderTotal: wf ? wf.total : 0,
    wayfinderDestination: wf ? wf.destination : null,
    wayfinderJustWorkedInWindow: m.wayfinderJustWorkedInWindow,
    grilled: m.grilled,
    grillSource: m.grillSource,
    uiFog: m.uiFog,
    handoffReady: m.handoffReady,
    prototyped: m.prototyped,
    prototypeReturned: m.prototypeReturned,
    specDone: m.specDone,
    specCompacted: m.specCompacted,
    ticketsDone: m.ticketsDone,
    ticketsRemaining: m.ticketsRemaining,
    planningInWindow: m.planningInWindow,
    implementDirtyInWindow: m.implementDirtyInWindow,
    windowCompacted: m.windowCompacted,
    subagentReviewed: m.subagentReviewed,
    humanWall: m.humanWall,
    wizardDone: m.wizardDone,
    pendingReviewChoice: Boolean(m.pendingReviewChoice),
    reviewFixHours: m.pendingReviewChoice ? m.pendingReviewChoice.fixHours : 0,
    retroWindow: m.retroWindow,
    retroCleared: m.retroCleared,
    retroChoices: (m.retroChoices || []).slice(),
    unresolvedDebt: S.trail.unresolvedDebt,
    score: S.score,
  };
}

export function getViewModel(S) {
  const m = S.mission;
  const actMeta = ACTS.find((a) => a.act === m.act) || ACTS[0];
  const playedSet = new Set(Array.isArray(S.playedSkills) ? S.playedSkills : []);
  const hideBadges = Boolean(S.settings && S.settings.hideBadgesFromAct1);
  const shelfChipsCount = (S.shelf && Array.isArray(S.shelf.retroChips)) ? S.shelf.retroChips.length : 0;
  const retroSlotCount = (m && m.retroWindow && shelfChipsCount >= getMaxRetroSlots(S)) ? shelfChipsCount : 0;
  const describeAction = (id, extra = {}) => {
    const meta = SKILLS[id] || { id, cmd: id, shortCmd: id, label: id, group: 'skill', suit: 'flow', modelInvoked: false };
    const introLvl = SKILL_INTRO_STAGE[id];
    const isNew = Boolean(!hideBadges && !(S.run && S.run.active) && introLvl === m.num && !playedSet.has(id));
    let dynamicLabel = meta.label;
    if (id === 'wayfinder' && S.shelf && S.shelf.wayfinderMap && !m.wayfound) {
      const wf = S.shelf.wayfinderMap;
      dynamicLabel = `Закрыть развилку (${Math.min(wf.total, wf.resolved + 1)}/${wf.total})`;
    }
    const isRetroPick = id === 'retro-a' || id === 'retro-b' || id === 'retro-c' || id === 'retro-log';
    return {
      ...meta,
      label: dynamicLabel,
      tokenCost: tokenCost(S, id),
      hourCost: hourCost(S, id),
      reviewRisk: getReviewRisk(S, id),
      isNew,
      readinessBadge: getCardReadinessBadge(S, id),
      idle: id === 'wait',
      replaceSlotCount: isRetroPick ? retroSlotCount : 0,
      ...extra,
    };
  };
  const legalIds = legalActionIds(S);
  const legalSet = new Set(legalIds);
  const pinnedSlots = (!m.retroWindow && Array.isArray(S.handSlots)) ? S.handSlots : [];
  const slotIndexById = new Map();
  pinnedSlots.forEach((sid, idx) => {
    if (sid) slotIndexById.set(sid, idx);
  });
  const rawActions = legalIds.map((id) => describeAction(id, slotIndexById.has(id) ? { slotIndex: slotIndexById.get(id) } : {}));
  const skillSlots = m.retroWindow
    ? []
    : pinnedSlots.map((sid, idx) => {
      if (!sid) return { slotIndex: idx, empty: true };
      const legalAct = rawActions.find((a) => a.id === sid);
      if (legalAct) return { ...legalAct, slotIndex: idx, unaffordable: false };
      return describeAction(sid, { slotIndex: idx, unaffordable: !legalSet.has(sid) });
    });

  const rankObj = computeRank(S);
  const denisHack = getAvailableDenisHack(S);
  const maxRetroSlots = getMaxRetroSlots(S);
  const isBossHardcore = Boolean(S.settings && S.settings.hideBadgesFromAct1);
  const hardcoreQualified = Boolean(S.hardcoreQualified && isBossHardcore);

  return {
    status: status(S),
    rank: rankObj,
    persona: S.persona || PERSONAS[0],
    maxRetroSlots,
    denisHack: denisHack ? clone(denisHack) : null,
    epilogueTeamFates: S.epilogue ? (EPILOGUE_TEAM_FATES[S.epilogue.id] || EPILOGUE_TEAM_FATES.architect) : null,
    resources: {
      contextK: S.contextK,
      smartMax: S.smartZoneLimit || ZONE_THRESHOLDS.SMART_MAX,
      riskMax: ZONE_THRESHOLDS.RISK_MAX,
      debtTaxK: getDebtTaxK(S),
      zone: S.zone,
      repoHealth: S.repoHealth,
      maxRepoHealth: S.maxRepoHealth,
      hoursLeft: S.hoursLeft,
      hoursLimit: S.hoursLimit,
      hoursLabel: formatHours(S.hoursLeft),
      tokensLabel: formatTokens(S.contextK),
    },
    shift: S.shiftMeta,
    campaign: {
      act: m.act,
      actTitle: actMeta.title,
      actSubtitle: actMeta.subtitle,
      day: m.day,
      stageNum: (S.daily && S.daily.active) ? Math.min(S.stagesCleared + 1, S.totalStages) : Math.min(m.num, S.campaignTotal || m.num),
      totalStages: S.totalStages,
      stagesCleared: S.stagesCleared,
      practiceMode: S.practiceMode,
      campaignRunCount: S.campaignRunCount,
      showSymptomBadges: S.showSymptomBadges,
      hideBadgesFromAct1: Boolean(S.settings && S.settings.hideBadgesFromAct1),
      hardcoreQualified,
      playedSkills: Array.isArray(S.playedSkills) ? S.playedSkills.slice() : [],
      activeStrip: S.activeStrip,
      epilogue: S.epilogue,
      score: S.score,
    },
    run: {
      active: Boolean(S.run && S.run.active),
      seed: S.seed,
      phase: S.run ? S.run.phase : 'stage',
      day: S.run ? S.run.day : 0,
      overtimeDay: S.run ? S.run.overtimeDay : 0,
      isOvertime: Boolean(S.run && S.run.isOvertime),
      mapDays: S.run ? clone(S.run.mapDays) : [],
      currentChoices: S.run && S.run.phase === 'map' ? clone(S.run.currentChoices) : [],
      completedNodes: S.run ? clone(S.run.completedNodes) : [],
      record: S.run && S.run.record ? clone(S.run.record) : null,
    },
    daily: {
      active: Boolean(S.daily && S.daily.active),
      dateStr: S.daily ? S.daily.dateStr : '',
      dayNumber: S.daily ? S.daily.dayNumber : 0,
      modifier: S.daily && S.daily.modifier ? clone(S.daily.modifier) : null,
      stageNum: S.daily && S.daily.active ? Math.min(S.stagesCleared + 1, S.totalStages) : 0,
      stagesCleared: S.stagesCleared,
      totalStages: S.totalStages,
      peakContextK: S.peakTokens,
      tornadoCount: (S.trail && S.trail.tornadoHits) || 0,
      moveStrip: formatDailyMoveStrip(S),
      shareText: S.daily && S.daily.active ? buildDailyShareText(S) : '',
    },
    boss: S.boss && S.boss.active ? {
      ...clone(S.boss),
      hideSpoilerBadges: isBossHardcore,
      hardcoreQualified,
      certificateJson: S.boss.bossHp <= 0 ? buildBossCertificateJson(S) : '',
      currentAttack: (() => {
        const atk = clone(S.boss.currentAttack);
        if (isBossHardcore && atk && atk.isFeint) {
          atk.name = 'СРОЧНЫЙ PR В 17:58';
          atk.telegraph = 'Срочная сборка на 1200 строк без спеки… стоп, а в трекере вообще есть тикет?!';
        }
        return atk;
      })(),
      moves: (() => {
        const list = ['boss_clear', 'boss_wait_what', 'boss_grill', 'boss_subagent', 'boss_wizard', 'boss_guard', 'boss_vibecode'];
        if (S.boss.superCharge >= 100) list.push('boss_super');
        return list.map((id) => {
          const base = BOSS_MOVES[id];
          const disguised = Boolean(id === 'boss_vibecode' && S.boss.vibecodeDisguised);
          return {
            ...base,
            label: disguised ? '⚡ Авто-контр* (0 КД!)' : base.label,
            sub: disguised ? 'Мгновенно отбивает любую атаку* (Red-Team)' : base.sub,
            disguised,
            phaseLocked: Boolean(id === 'boss_wizard' && S.boss.phase < 2),
            locked: Boolean((S.boss.lockedMoveId && S.boss.lockedMoveId === id) || (id === 'boss_wizard' && S.boss.phase < 2)),
          };
        }).filter(Boolean);
      })(),
    } : { active: false },
    tomorrowPlan: status(S) === 'won' ? buildTomorrowPlan(S) : null,
    stack: Array.isArray(S.stack) ? S.stack.slice() : [],
    shelf: getShelfItems(S),
    synergies: getActiveSynergies(S),
    trail: { ...(S.trail || {}) },
    mission: {
      id: m.kind,
      scenarioId: m.scenarioId,
      title: m.title,
      domain: m.domain,
      domainLabel: m.domainLabel,
      intro: m.intro,
      tutorial: m.tutorial,
      tutorialShieldUsed: Boolean(m.tutorialShieldUsed),
      multiTicket: m.multiTicket,
      bugOnly: Boolean(m.bugOnly),
      publishPr: m.publishPr,
      caprice: m.caprice ? clone(m.caprice) : null,
      capriceDone: Boolean(m.capriceDone),
      complications: (m.complications || []).slice(),
      trailEffects: (m.trailEffects || []).slice(),
      activeMidEvent: m.activeMidEvent ? clone(m.activeMidEvent) : null,
      pendingReviewChoice: m.pendingReviewChoice ? clone(m.pendingReviewChoice) : null,
      activeSymptoms: S.showSymptomBadges ? getActiveSymptoms(S) : [],
      allSymptoms: getActiveSymptoms(S),
      prepProgress: getStagePrepProgress(S),
      activeDilemmas: getActiveDilemmas(S),
      retroWindow: m.retroWindow,
      retroCleared: m.retroCleared,
      retroChoices: (m.retroChoices || []).map((cid) => RETRO_UPGRADES.find((u) => u.id === cid)).filter(Boolean),
      ticketsTotal: m.ticketsTotal,
      ticketsRemaining: m.ticketsRemaining,
    },
    bot: {
      emotion: S.botEmotion,
      tornadoActive: S.zone.id === 'dumb',
      zone: S.zone,
    },
    feedback: {
      ok: S.ok,
      notice: S.lastNotice,
      stamp: S.lastStamp,
      consequence: S.lastConsequence,
      bark: S.lastBark,
      cascade: Array.isArray(S.lastCascade) ? S.lastCascade.slice() : [],
      rolledBack: S.rolledBack,
      repeatMiss: S.repeatMiss,
      cause: S.lastCause,
    },
    actions: {
      skills: rawActions.filter((a) => a.group === 'skill'),
      skillSlots,
      queuedCount: getHiddenQueuedCount(S, pinnedSlots.filter(Boolean)),
      boundaries: rawActions.filter((a) => a.group === 'boundary'),
      retro: rawActions.filter((a) => a.group === 'retro'),
      events: rawActions.filter((a) => a.group === 'event'),
      runMap: rawActions.filter((a) => a.group === 'run_map'),
      runOvertime: rawActions.filter((a) => a.group === 'run_overtime'),
      all: rawActions,
    },
  };
}

export function setSettings(S, patch = {}) {
  S.settings = { ...(S.settings || {}), ...patch };
  // F10 fix: Once assistance is turned ON at any point, hard-mode qualification is permanently invalidated for this run/fight.
  if (patch && patch.hideBadgesFromAct1 === false) {
    S.hardcoreQualified = false;
  }
  syncMirrors(S);
  return S.settings;
}

function progress(S) {
  if (S.boss && S.boss.active) {
    return clamp(1 - S.boss.bossHp / Math.max(1, S.boss.bossMaxHp), 0, 1);
  }
  if (S.run && S.run.active) {
    if (S.run.phase === 'finished') return 1;
    return clamp((S.run.completedNodes.length + (S.run.phase === 'stage' ? 0.35 : 0)) / Math.max(5, S.run.day), 0, 0.99);
  }
  const m = S.mission;
  let sub = 0;
  if (S.shelf.docsAgents) sub += 0.05;
  if (m.jargonCleared) sub += 0.07;
  if (m.triaged) sub += 0.07;
  if (m.bugFixed) sub += 0.08;
  if (m.researched) sub += 0.07;
  if (m.questionnaireDone) sub += 0.07;
  if (m.wayfound) sub += 0.09;
  else if (S.shelf.wayfinderMap) sub += 0.03 + 0.03 * S.shelf.wayfinderMap.resolved;
  if (m.grilled) sub += 0.09 + (S.shelf.glossary ? 0.02 : 0);
  if (m.prototyped && m.prototypeReturned) sub += 0.09;
  else if (m.prototyped) sub += 0.06;
  else if (m.handoffReady) sub += 0.03;
  if (m.specDone) sub += 0.07;
  if (m.ticketsDone) sub += 0.07;
  if (m.wizardDone) sub += 0.07;
  if (m.retroWindow) sub = 0.96;
  const healthBonus = (S.repoHealth / S.maxRepoHealth) * 0.012;
  const hourBonus = (S.hoursLeft / Math.max(1, S.hoursLimit)) * 0.008;
  return clamp((S.stagesCleared + Math.min(0.96, sub) + healthBonus + hourBonus) / S.totalStages, 0, 0.999);
}

// --- Exported GAME_RULES Contract ---

export const GAME_RULES = {
  config: {
    id: 'skill-grill',
    title: 'Скилл-Гриль',
    subtitle: 'Прожарь идею раньше, чем сгорит агент',
    family: 'card-roguelite',
    smartZoneLimit: SMART_ZONE_LIMIT,
    zoneThresholds: ZONE_THRESHOLDS,
    totalStages: STAGE_SLOTS.length,
    browserTier: 2,
    acts: ACTS,
    levels: STAGE_SLOTS,
    comicStrips: COMIC_STRIPS,
    epilogueArchetypes: EPILOGUE_ARCHETYPES,
    epilogueTeamFates: EPILOGUE_TEAM_FATES,
    personas: PERSONAS,
    denisHacks: DENIS_HACKS,
    lenaCaprices: LENA_CAPRICES,
    trophies: TROPHIES,
    scenarios: SCENARIO_POOL,
    domains: DOMAINS,
    castEmotions: CAST_EMOTIONS,
    runNodeTypes: RUN_NODE_TYPES,
    midStageEvents: MID_STAGE_EVENTS,
    dailyModifiers: DAILY_MODIFIERS,
    codexCategories: CODEX_CATEGORIES,
    codex: SKILL_CODEX,
    phaseBoundaryTree: PHASE_BOUNDARY_TREE,
    skills: SKILLS,
    dilemmas: DILEMMAS,
    introduces: INTRODUCES,
    retroUpgrades: RETRO_UPGRADES,
    synergies: SYNERGIES,
  },
  tokenCost,
  hourCost,
  getContextZone,
  getEffectiveSmartMax,
  getCompactMinK,
  isRetroTakeAction,
  classifyReviewDefect,
  getReviewRisk,
  getShelfItems,
  getActiveSynergies,
  getActiveDilemmas,
  getActiveSymptoms,
  getViewModel,
  computeShift,
  computeRank,
  getMaxRetroSlots,
  getAvailableDenisHack,
  buildBossCertificateJson,
  buildAgentsMdSnippet,
  computeEpilogueArchetype,
  dateToDailySeed,
  getDailyDayNumber,
  getDailyInfo,
  formatDailyMoveStrip,
  buildDailyShareText,
  buildTomorrowPlan,
  hasOpenWork,
  recommendAction,
  requestHint,
  setSettings,
  makeLevelState(seed, levelIndex, tools, options = {}) {
    return startState(seed, 2, tools.rand, levelIndex, { ...options, practiceMode: true });
  },
  makeCampaignState(seed, tools, options = {}) {
    return startState(seed, 2, tools.rand, 0, { ...options, practiceMode: false });
  },
  makeRunState(seed, tools, options = {}) {
    return startRunState(seed, tools, options);
  },
  makeDailyState(dateStr, tools, options = {}) {
    return startDailyState(dateStr, tools, options);
  },
  makeBossState(seed, tools, options = {}) {
    return startBossState(seed, tools, options);
  },
  init(seed, tools, options = {}) {
    return startState(seed, 2, tools.rand, 0, { ...options, practiceMode: false });
  },
  status,
  progress,
  phase(S) {
    if (S.run && S.run.active && S.run.phase !== 'stage') return S.run.phase;
    return S.mission.beat || 'opening';
  },
  actions(S) {
    const m = S.mission;
    const shelfCount = (S.shelf && Array.isArray(S.shelf.retroChips)) ? S.shelf.retroChips.length : 0;
    const retroSlotCount = (m && m.retroWindow && shelfCount >= getMaxRetroSlots(S)) ? shelfCount : 0;
    return legalActionIds(S).map((id) => {
      const meta = SKILLS[id] || { id, group: 'skill', modelInvoked: false };
      const isRetroPick = id === 'retro-a' || id === 'retro-b' || id === 'retro-c' || id === 'retro-log';
      return {
        id,
        type: id,
        group: meta.group,
        cost: tokenCost(S, id),
        hours: hourCost(S, id),
        hourCost: hourCost(S, id),
        reviewRisk: getReviewRisk(S, id),
        modelInvoked: Boolean(meta.modelInvoked),
        idle: id === 'wait',
        replaceSlotCount: isRetroPick ? retroSlotCount : 0,
      };
    });
  },
  tags(S, act) {
    return evaluateTags(S, act.id);
  },
  apply(S, act) {
    applyWithTeaching(S, act);
  },
  knownSkills(levelNum) {
    return [...knownSkills(levelNum)];
  },
  env: {
    observe,
    task({ difficulty }, random) {
      return {
        tier: clamp(Number(difficulty ?? 2), 0, 2),
        offset: 1 + Math.floor(random() * 97),
      };
    },
    setup(S, task) {
      let word = (S.seed ^ Math.imul(task.spec.offset, 2654435761)) >>> 0;
      const random = () => {
        word = (Math.imul(word, 1664525) + 1013904223) >>> 0;
        return word / 4294967296;
      };
      Object.assign(S, startState(S.seed, task.spec.tier, random, 0, { variedEnv: true }));
    },
    verify(S) {
      const outcome = status(S);
      return {
        success: outcome === 'won',
        outcome,
        score: S.score + S.stagesCleared * 30 + (outcome === 'won' ? S.repoHealth : 0),
        metrics: {
          stagesCleared: S.stagesCleared,
          retroChips: S.shelf.retroChips.length,
          repoHealth: S.repoHealth,
          stability: S.repoHealth,
          peakTokens: S.peakTokens,
          goodMoves: S.goodMoves,
          badMoves: S.badMoves,
          tornadoHits: S.trail.tornadoHits,
          archRefactors: S.trail.archRefactors,
        },
      };
    },
    counterfactual(S) {
      const alt = clone(S);
      alt._rng = (alt._rng ^ 0x5bd1e995) >>> 0;
      if (alt.future && alt.future.length > 1) {
        alt.future = alt.future.slice().reverse();
      }
      return [alt];
    },
  },
};

if (typeof window !== 'undefined') window.GAME_RULES = GAME_RULES;
if (typeof globalThis !== 'undefined') globalThis.GAME_RULES = GAME_RULES;

export default GAME_RULES;
