// «Кодекс скиллов» (Field Guide), дерево 5 границ фазы и персональный «План на завтра».
// Pure ES module (no DOM). Synchronized with design/knowledge.json (K1–K16) and research/03-upstream-skills-drift.md.

import { normalizeLocale, onLocaleRegistered, t } from './i18n/index.js';

const CODEX_CATEGORY_IDS = ['flow', 'build', 'diag', 'boundary'];

// Structural metadata for all 25 Field Guide cards (copy resolved via i18n catalogs).
const SKILL_CODEX_META = [
  // --- Scope & Planning (flow) ---
  { id: 'setup', cmd: '/setup-matt-pocock-skills', category: 'flow', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K1'] },
  { id: 'grill', cmd: '/grill-with-docs', category: 'flow', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K2'] },
  { id: 'grill-me', cmd: '/grill-me', category: 'flow', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K2'] },
  { id: 'prototype', cmd: '/prototype', category: 'flow', modelInvoked: true, requiresSetup: false, knowledgeIds: ['K5', 'K8'] },
  { id: 'to-spec', cmd: '/to-spec', category: 'flow', modelInvoked: false, requiresSetup: true, knowledgeIds: ['K6'] },
  { id: 'to-tickets', cmd: '/to-tickets', category: 'flow', modelInvoked: false, requiresSetup: true, knowledgeIds: ['K6'] },
  { id: 'wayfinder', cmd: '/wayfinder', category: 'flow', modelInvoked: false, requiresSetup: true, knowledgeIds: ['K14'] },
  { id: 'questionnaire', cmd: '/to-questionnaire', category: 'flow', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K12'] },

  // --- Build & Review (build) ---
  { id: 'implement', cmd: '/implement', category: 'build', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K7'] },
  { id: 'implement-spec', cmd: '/implement-spec', category: 'build', modelInvoked: false, requiresSetup: true, knowledgeIds: ['K7'] },
  { id: 'tdd', cmd: '/tdd', category: 'build', modelInvoked: true, requiresSetup: false, knowledgeIds: ['K8'] },
  { id: 'code-review', cmd: '/code-review', category: 'build', modelInvoked: true, requiresSetup: true, knowledgeIds: ['K8'] },
  { id: 'pr', cmd: '/pr', category: 'build', modelInvoked: true, requiresSetup: false, knowledgeIds: ['K8'] },
  { id: 'retro', cmd: '/retro', category: 'build', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K10'] },

  // --- Diagnosis & Debt (diag) ---
  { id: 'triage', cmd: '/triage', category: 'diag', modelInvoked: false, requiresSetup: true, knowledgeIds: ['K9'] },
  { id: 'diagnose', cmd: '/diagnosing-bugs', category: 'diag', modelInvoked: true, requiresSetup: false, knowledgeIds: ['K8', 'K15'] },
  { id: 'arch', cmd: '/improve-codebase-architecture', category: 'diag', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K16'] },
  { id: 'research', cmd: '/research', category: 'diag', modelInvoked: true, requiresSetup: false, knowledgeIds: ['K8', 'K11'] },
  { id: 'wizard', cmd: '/wizard', category: 'diag', modelInvoked: true, requiresSetup: false, knowledgeIds: ['K8', 'K12'] },
  { id: 'wait-what', cmd: '/wait-what', category: 'diag', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K13'] },

  // --- Phase Boundaries (boundary) ---
  { id: 'continue', cmd: 'Continue', category: 'boundary', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K3', 'K4'] },
  { id: 'clear', cmd: '/clear', category: 'boundary', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K3', 'K4'] },
  { id: 'handoff', cmd: '/handoff', category: 'boundary', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K4', 'K5'] },
  { id: 'subagent', cmd: 'Subagent', category: 'boundary', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K4'] },
  { id: 'compact', cmd: '/compact', category: 'boundary', modelInvoked: false, requiresSetup: false, knowledgeIds: ['K3', 'K4'] },
];

const PHASE_BOUNDARY_META = [
  { order: 1, id: 'continue', cmd: 'Continue' },
  { order: 2, id: 'clear', cmd: '/clear' },
  { order: 3, id: 'handoff', cmd: '/handoff' },
  { order: 4, id: 'subagent', cmd: 'Subagent' },
  { order: 5, id: 'compact', cmd: '/compact' },
];

function resolveCodexLocale(locale) {
  return normalizeLocale(locale) || 'ru';
}

export function getCodexCategories(locale = 'ru') {
  const loc = resolveCodexLocale(locale);
  return CODEX_CATEGORY_IDS.map((id) => ({
    id,
    label: t(loc, `codex_categories.${id}`),
  }));
}

export function getPhaseBoundaryTree(locale = 'ru') {
  const loc = resolveCodexLocale(locale);
  return PHASE_BOUNDARY_META.map((step) => ({
    order: step.order,
    id: step.id,
    cmd: step.cmd,
    title: t(loc, `codex_boundaries.${step.id}.title`),
    question: t(loc, `codex_boundaries.${step.id}.question`),
    whenYes: t(loc, `codex_boundaries.${step.id}.whenYes`),
    tradeoff: t(loc, `codex_boundaries.${step.id}.tradeoff`),
  }));
}

export function getSkillFlavor(skillId, locale = 'ru') {
  const loc = resolveCodexLocale(locale);
  const canonicalId = skillId === 'diagnosing-bugs' ? 'diagnose' : skillId;
  const exists = SKILL_CODEX_META.some((m) => m.id === canonicalId);
  if (!exists) return '';
  return t(loc, `codex_cards.${canonicalId}.flavor`);
}

export function getCodex(locale = 'ru') {
  const loc = resolveCodexLocale(locale);
  const categories = getCodexCategories(loc);
  const catLabelById = Object.fromEntries(categories.map((c) => [c.id, c.label]));

  const cards = SKILL_CODEX_META.map((meta) => ({
    id: meta.id,
    cmd: meta.cmd,
    title: t(loc, `codex_cards.${meta.id}.title`),
    category: meta.category,
    categoryLabel: catLabelById[meta.category] || meta.category,
    modelInvoked: meta.modelInvoked,
    requiresSetup: meta.requiresSetup,
    knowledgeIds: meta.knowledgeIds.slice(),
    symptom: t(loc, `codex_cards.${meta.id}.symptom`),
    shelfEffect: t(loc, `codex_cards.${meta.id}.shelfEffect`),
    promptExample: t(loc, `codex_cards.${meta.id}.promptExample`),
    avoidWhen: t(loc, `codex_cards.${meta.id}.avoidWhen`),
    flavor: t(loc, `codex_cards.${meta.id}.flavor`),
  }));

  const flavors = Object.fromEntries(cards.map((c) => [c.id, c.flavor]));
  flavors['diagnosing-bugs'] = flavors.diagnose || '';

  const boundaryTree = getPhaseBoundaryTree(loc);
  const labels = {
    modalTitle: t(loc, 'codexModalTitle'),
    showAll: t(loc, 'codexShowAll'),
    tabAll: t(loc, 'codexTabAll'),
    emptyCategory: t(loc, 'codex_empty_category'),
    modelInvokedNote: t(loc, 'codexModelInvokedNote'),
    doneBtn: t(loc, 'codexDoneBtn'),
    seenBadge: t(loc, 'codexSeenBadge'),
    unseenBadge: t(loc, 'codexUnseenBadge'),
    modelInvokedBadge: 'model-invoked',
    setupBadge: t(loc, 'codexSetupBadge'),
    fieldSymptom: t(loc, 'codexFieldSymptom'),
    fieldShelf: t(loc, 'codexFieldShelf'),
    fieldAvoid: t(loc, 'codexFieldAvoid'),
    fieldPrompt: t(loc, 'codexFieldPrompt'),
    copyCmdBtn: t(loc, 'copyCmdBtn'),
    copiedCmdBtn: t(loc, 'copiedCmdBtn'),
    copyFailedBtn: t(loc, 'copyFailedBtn'),
    boundaryTreeSummary: t(loc, 'boundaryTreeSummary'),
  };

  return {
    locale: loc,
    categories,
    cards,
    boundaryTree,
    flavors,
    labels,
  };
}

// Backward-compatible default exports (refreshed in place whenever a locale catalog registers,
// so cold browser module evaluation never retains raw translation keys).
const DEFAULT_CODEX_RU = getCodex('ru');
export const CODEX_CATEGORIES = DEFAULT_CODEX_RU.categories;
export const SKILL_CODEX = DEFAULT_CODEX_RU.cards;
export const PHASE_BOUNDARY_TREE = DEFAULT_CODEX_RU.boundaryTree;
export const SKILL_FLAVOR = DEFAULT_CODEX_RU.flavors;

const CODEX_BY_ID = Object.fromEntries(SKILL_CODEX.map((c) => [c.id, c]));

function syncArrayInPlace(target, next) {
  if (target.length === next.length) {
    for (let i = 0; i < next.length; i += 1) {
      if (target[i] && typeof target[i] === 'object' && next[i] && typeof next[i] === 'object') {
        Object.assign(target[i], next[i]);
      } else {
        target[i] = next[i];
      }
    }
    return;
  }
  target.splice(0, target.length, ...next);
}

export function refreshDefaultCodexExports() {
  const fresh = getCodex('ru');
  syncArrayInPlace(CODEX_CATEGORIES, fresh.categories);
  syncArrayInPlace(SKILL_CODEX, fresh.cards);
  syncArrayInPlace(PHASE_BOUNDARY_TREE, fresh.boundaryTree);
  Object.assign(SKILL_FLAVOR, fresh.flavors);
  for (const card of SKILL_CODEX) {
    CODEX_BY_ID[card.id] = card;
  }
}

onLocaleRegistered(refreshDefaultCodexExports);

const NOTICE_TO_PATTERN = {
  tacticalTornado: 'tornado',
  clearTooEarly: 'clear_hygiene',
  clearWipedGrillMe: 'grill_docs',
  clearLostThread: 'clear_hygiene',
  clearLostThreadCompact: 'clear_hygiene',
  clearUnneeded: 'clear_hygiene',
  needClearBetweenTickets: 'clear_hygiene',
  compactEarly: 'clear_hygiene',
  needSetup: 'setup_tracker',
  setupAlready: 'setup_tracker',
  misalignment: 'grill_docs',
  alreadyGrilled: 'grill_docs',
  needResearch: 'research_api',
  researchUnneeded: 'research_api',
  needWaitWhat: 'jargon_clarify',
  waitWhatUnneeded: 'jargon_clarify',
  needDiagnose: 'diagnose_cycle',
  diagnoseUnneeded: 'diagnose_cycle',
  needWayfinder: 'wayfinder_map',
  wayfinderNeedClear: 'wayfinder_map',
  wayfinderUnneeded: 'wayfinder_map',
  needHandoffFirst: 'handoff_proto',
  uiFogBlocked: 'handoff_proto',
  needHandoffBack: 'handoff_proto',
  handoffUnneeded: 'handoff_proto',
  prototypeUnneeded: 'handoff_proto',
  needSpecFirst: 'spec_tickets',
  needTicketsFirst: 'spec_tickets',
  needSpecAndTickets: 'spec_tickets',
  specUnneeded: 'spec_tickets',
  useImplementForSingle: 'spec_tickets',
  triageOwnTickets: 'triage_scope',
  needTriage: 'triage_scope',
  triageUnneeded: 'triage_scope',
  needWizard: 'human_blockers',
  wizardUnneeded: 'human_blockers',
  needQuestionnaire: 'human_blockers',
  questionnaireUnneeded: 'human_blockers',
  archUnneeded: 'debt_trail',
  reviewPushFatal: 'review_quality',
  subagentUnneeded: 'general_habits',
};

const PATTERN_PICKS = {
  tornado: ['clear', 'subagent'],
  clear_hygiene: ['clear', 'compact'],
  grill_docs: ['grill', 'to-spec'],
  setup_tracker: ['setup', 'triage'],
  wayfinder_map: ['wayfinder', 'clear'],
  handoff_proto: ['handoff', 'prototype'],
  diagnose_cycle: ['diagnose', 'retro'],
  jargon_clarify: ['wait-what', 'grill'],
  research_api: ['research', 'grill'],
  spec_tickets: ['to-spec', 'to-tickets'],
  triage_scope: ['triage', 'implement-spec'],
  human_blockers: ['wizard', 'questionnaire'],
  debt_trail: ['arch', 'grill'],
  review_quality: ['code-review', 'subagent'],
  general_habits: ['grill', 'retro'],
  clean: ['grill', 'retro'],
};

/**
 * Build personalized «План на завтра» / Tomorrow's Plan based on real run mistake history
 * (`S.runLog` / `S.levelLog` / `S.trail`) or a raw mistake log array.
 */
export function buildTomorrowPlan(input, locale = 'ru') {
  const loc = resolveCodexLocale(locale);
  const isLogArray = Array.isArray(input);
  const S = isLogArray ? null : input;
  const fullLog = isLogArray
    ? input
    : (Array.isArray(S && S.runLog) && S.runLog.length > 0
      ? S.runLog
      : (Array.isArray(S && S.levelLog) ? S.levelLog : []));
  const mistakes = fullLog.filter((e) => e && e.ok === false);
  const trail = (S && S.trail) || {};

  const counts = {};
  for (const m of mistakes) {
    const pat = NOTICE_TO_PATTERN[m.notice] || 'general_habits';
    counts[pat] = (counts[pat] || 0) + 1;
  }
  if ((trail.tornadoHits || 0) > 0) counts.tornado = (counts.tornado || 0) + trail.tornadoHits * 2;
  if ((trail.unresolvedDebt || 0) > 0) counts.debt_trail = (counts.debt_trail || 0) + trail.unresolvedDebt;
  if (trail.skippedGlossary && !(S && S.shelf && S.shelf.glossary)) {
    counts.grill_docs = (counts.grill_docs || 0) + 1;
  }

  let topPattern = 'clean';
  let topScore = 0;
  for (const [pat, score] of Object.entries(counts)) {
    if (score > topScore) {
      topScore = score;
      topPattern = pat;
    }
  }

  const patternKey = PATTERN_PICKS[topPattern] ? topPattern : 'clean';
  const pickIds = PATTERN_PICKS[patternKey];
  const codex = getCodex(loc);
  const cardsById = Object.fromEntries(codex.cards.map((c) => [c.id, c]));

  const recommendations = pickIds.map((pickId) => {
    const card = cardsById[pickId] || codex.cards[0];
    return {
      id: card.id,
      cmd: card.cmd,
      title: card.title,
      reason: t(loc, `plan_patterns.${patternKey}.reasons.${pickId}`),
      symptom: card.symptom,
      shelfEffect: card.shelfEffect,
      promptExample: card.promptExample,
    };
  });

  return {
    locale: loc,
    topPattern,
    mistakeCount: mistakes.length,
    tornadoCount: trail.tornadoHits || 0,
    summary: t(loc, `plan_patterns.${patternKey}.summary`),
    recommendations,
    boundaryTree: codex.boundaryTree,
  };
}

export function buildAgentsMdSnippet(planOrState, stateOrLocale = {}, localeArg) {
  let state = {};
  let locInput = localeArg;
  if (typeof stateOrLocale === 'string') {
    locInput = stateOrLocale;
  } else if (stateOrLocale && typeof stateOrLocale === 'object') {
    state = stateOrLocale;
  }
  const loc = resolveCodexLocale(locInput);

  let plan = planOrState;
  const looksLikePlan = planOrState && typeof planOrState === 'object' && Array.isArray(planOrState.recommendations);
  if (!looksLikePlan) {
    state = (planOrState && typeof planOrState === 'object') ? planOrState : state;
    plan = buildTomorrowPlan(planOrState, loc);
  }

  const rules = [
    t(loc, 'agents_md_header'),
    '',
    t(loc, 'agents_md_rule_smart_zone'),
    t(loc, 'agents_md_rule_shelf'),
  ];

  const patternKey = plan && PATTERN_PICKS[plan.topPattern] ? plan.topPattern : null;
  const recs = (plan && Array.isArray(plan.recommendations)) ? plan.recommendations : [];
  for (const r of recs) {
    const localizedReason = (patternKey && r && r.id && PATTERN_PICKS[patternKey].includes(r.id))
      ? t(loc, `plan_patterns.${patternKey}.reasons.${r.id}`)
      : r.reason;
    rules.push(`- \`${r.cmd}\` — ${localizedReason}`);
  }
  if ((state?.trail?.denisHacksUsed || 0) > 0) {
    rules.push(t(loc, 'agents_md_rule_no_hacks'));
  }
  rules.push(t(loc, 'agents_md_rule_retro'));
  return rules.join('\n');
}

export default {
  CODEX_CATEGORIES,
  SKILL_CODEX,
  SKILL_FLAVOR,
  PHASE_BOUNDARY_TREE,
  getCodex,
  getCodexCategories,
  getPhaseBoundaryTree,
  getSkillFlavor,
  buildTomorrowPlan,
  buildAgentsMdSnippet,
};
