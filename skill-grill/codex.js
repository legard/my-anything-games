// «Кодекс скиллов» (Field Guide), дерево 5 границ фазы и персональный «План на завтра».
// Pure ES module (no DOM). Synchronized with design/knowledge.json (K1–K16) and research/03-upstream-skills-drift.md.

import { DEFAULT_LOCALE, ensureLocale, onLocaleRegistered, t } from './i18n/index.js';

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
  { id: 'tdd', cmd: '/tdd', category: 'build', modelInvoked: false, cascadeOnly: true, requiresSetup: false, knowledgeIds: ['K8'] },
  { id: 'code-review', cmd: '/code-review', category: 'build', modelInvoked: false, cascadeOnly: true, requiresSetup: false, knowledgeIds: ['K8'] },
  { id: 'pr', cmd: '/pr', category: 'build', modelInvoked: false, cascadeOnly: true, requiresSetup: false, knowledgeIds: ['K8'] },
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

export const DEFAULT_CODEX_SEEN = Object.freeze([]);

const CODEX_VALID_ID_SET = new Set(SKILL_CODEX_META.map((m) => m.id));
export const CODEX_BOUNDARY_ID_SET = new Set(PHASE_BOUNDARY_META.map((b) => b.id));
export const CASCADE_ONLY_SKILL_IDS = new Set([
  'tdd',
  'code-review',
  'pr',
  'grilling',
  'domain-modeling',
  'regression-test',
  'codebase-design',
]);
const NON_SHELF_CODEX_IDS = new Set(['clear', 'compact', 'handoff', 'subagent', 'continue', 'wait-what', 'grill-me']);

export function normalizeSkillId(rawId) {
  if (typeof rawId !== 'string' || !rawId) return '';
  return rawId === 'diagnosing-bugs' ? 'diagnose' : rawId;
}

export function getCodexCardArtPath(rawId, shift = 'day') {
  const id = normalizeSkillId(rawId);
  if (!id || !CODEX_VALID_ID_SET.has(id)) return '';
  if (id === 'continue') return 'assets/boundaries/continue.webp';
  if (CODEX_BOUNDARY_ID_SET.has(id)) {
    const suffix = shift === 'night' ? 'night' : 'day';
    return `assets/boundaries/${id}-${suffix}.webp`;
  }
  return `assets/cards/${id}.webp`;
}

export function hasAutoSkillCascade(feedback) {
  if (!feedback || !Array.isArray(feedback.cascade) || feedback.cascade.length === 0) return false;
  const actionNorm = normalizeSkillId(feedback.action || '');
  return feedback.cascade.some((rawId) => {
    const cid = normalizeSkillId(rawId);
    if (!cid) return false;
    if (actionNorm && cid === actionNorm) return false;
    if (CODEX_BOUNDARY_ID_SET.has(cid)) return false;
    return true;
  });
}

function normalizeCodexActionId(rawId) {
  if (typeof rawId !== 'string' || !rawId) return null;
  const canonical = normalizeSkillId(rawId);
  if (canonical === 'retro' || canonical.startsWith('retro-')) return 'retro';
  return CODEX_VALID_ID_SET.has(canonical) ? canonical : null;
}

export function sanitizeCodexSeen(rawIds) {
  if (!Array.isArray(rawIds) && !(rawIds instanceof Set)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of rawIds) {
    if (typeof raw !== 'string') continue;
    if (!CODEX_VALID_ID_SET.has(raw) || seen.has(raw)) continue;
    seen.add(raw);
    out.push(raw);
  }
  return out;
}

export function collectCodexUnlocks(state, actId = '') {
  if (typeof actId !== 'string' || !actId) return [];
  const out = [];
  const add = (raw) => {
    const norm = normalizeCodexActionId(raw);
    if (norm && !out.includes(norm)) out.push(norm);
  };

  const playedNorm = normalizeCodexActionId(actId);
  if (playedNorm) add(playedNorm);

  const cascade = state && Array.isArray(state.lastCascade) ? state.lastCascade : [];
  for (const c of cascade) add(c);

  // Unlock 'continue' strictly after the first consecutive valid non-boundary skill move in the same window.
  if (
    playedNorm
    && playedNorm !== 'retro'
    && !CODEX_BOUNDARY_ID_SET.has(playedNorm)
    && state
    && state.ok !== false
    && !state.rolledBack
    && Array.isArray(state.levelLog)
  ) {
    const effective = [];
    for (const entry of state.levelLog) {
      if (!entry || entry.rolledBack) continue;
      const entryNorm = normalizeCodexActionId(entry.action);
      if (!entryNorm) continue;
      const isBoundary = CODEX_BOUNDARY_ID_SET.has(entryNorm);
      // A non-rolled-back boundary (/clear, /compact, /handoff, subagent) actually changed/reset
      // the context window even when penalized (ok: false), so it still breaks a 'continue' streak.
      if (entry.ok === false && !isBoundary) continue;
      effective.push(entryNorm);
    }
    if (effective.length >= 2) {
      const last = effective[effective.length - 1];
      const prev = effective[effective.length - 2];
      if (last === playedNorm && !CODEX_BOUNDARY_ID_SET.has(prev) && prev !== 'retro') {
        add('continue');
      }
    }
  }

  return out;
}

export function formatCodexProgress(seenIds, locale = DEFAULT_LOCALE) {
  const loc = ensureLocale(locale);
  const seen = sanitizeCodexSeen(seenIds).length;
  return t(loc, 'codexProgress', { seen, total: SKILL_CODEX_META.length });
}

export function getCodexCategories(locale = DEFAULT_LOCALE) {
  const loc = ensureLocale(locale);
  return CODEX_CATEGORY_IDS.map((id) => ({
    id,
    label: t(loc, `codex_categories.${id}`),
  }));
}

export function getPhaseBoundaryTree(locale = DEFAULT_LOCALE) {
  const loc = ensureLocale(locale);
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

export function getSkillFlavor(skillId, locale = DEFAULT_LOCALE) {
  const loc = ensureLocale(locale);
  const canonicalId = normalizeSkillId(skillId);
  const exists = SKILL_CODEX_META.some((m) => m.id === canonicalId);
  if (!exists) return '';
  return t(loc, `codex_cards.${canonicalId}.flavor`);
}

export function getCodex(locale = DEFAULT_LOCALE) {
  const loc = ensureLocale(locale);
  const categories = getCodexCategories(loc);
  const catLabelById = Object.fromEntries(categories.map((c) => [c.id, c.label]));

  const cards = SKILL_CODEX_META.map((meta) => ({
    id: meta.id,
    cmd: meta.cmd,
    title: t(loc, `codex_cards.${meta.id}.title`),
    category: meta.category,
    categoryLabel: catLabelById[meta.category] || meta.category,
    modelInvoked: Boolean(meta.modelInvoked),
    cascadeOnly: Boolean(meta.cascadeOnly) || CASCADE_ONLY_SKILL_IDS.has(meta.id),
    requiresSetup: meta.requiresSetup,
    writesToShelf: !NON_SHELF_CODEX_IDS.has(meta.id),
    copiesExample: true,
    knowledgeIds: meta.knowledgeIds.slice(),
    symptom: t(loc, `codex_cards.${meta.id}.symptom`),
    shelfEffect: t(loc, `codex_cards.${meta.id}.shelfEffect`),
    promptExample: t(loc, `codex_cards.${meta.id}.promptExample`),
    transferPrompt: t(loc, `codex_cards.${meta.id}.transferPrompt`, { task: '{task}' }),
    avoidWhen: t(loc, `codex_cards.${meta.id}.avoidWhen`),
    flavor: t(loc, `codex_cards.${meta.id}.flavor`),
    artPathDay: getCodexCardArtPath(meta.id, 'day'),
    artPathNight: getCodexCardArtPath(meta.id, 'night'),
  }));

  const flavors = Object.fromEntries(cards.map((c) => [c.id, c.flavor]));
  flavors['diagnosing-bugs'] = flavors.diagnose || '';

  const boundaryTree = getPhaseBoundaryTree(loc);
  const labels = {
    modalTitle: t(loc, 'codexModalTitle'),
    showAll: t(loc, 'codexShowAll'),
    tabAll: t(loc, 'codexTabAll'),
    emptyInitial: t(loc, 'codex_empty_initial'),
    emptyCategory: t(loc, 'codex_empty_category'),
    modelInvokedNote: t(loc, 'codexModelInvokedNote'),
    doneBtn: t(loc, 'codexDoneBtn'),
    seenBadge: t(loc, 'codexSeenBadge'),
    unseenBadge: t(loc, 'codexUnseenBadge'),
    modelInvokedBadge: t(loc, 'codexModelInvokedBadge'),
    cascadeBadge: t(loc, 'codexCascadeBadge'),
    setupBadge: t(loc, 'codexSetupBadge'),
    fieldSymptom: t(loc, 'codexFieldSymptom'),
    fieldShelf: t(loc, 'codexFieldShelf'),
    fieldResult: t(loc, 'codexFieldResult'),
    fieldAvoid: t(loc, 'codexFieldAvoid'),
    fieldPrompt: t(loc, 'codexFieldPrompt'),
    copyCmdBtn: t(loc, 'copyCmdBtn'),
    copyExampleBtn: t(loc, 'copyExampleBtn'),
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
const DEFAULT_CODEX = getCodex(DEFAULT_LOCALE);
export const CODEX_CATEGORIES = DEFAULT_CODEX.categories;
export const SKILL_CODEX = DEFAULT_CODEX.cards;
export const PHASE_BOUNDARY_TREE = DEFAULT_CODEX.boundaryTree;
export const SKILL_FLAVOR = DEFAULT_CODEX.flavors;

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
  const fresh = getCodex(DEFAULT_LOCALE);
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
  offRepoUseGrillMe: 'off_repo_grill_me',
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
  debt_spike: 'debt_trail',
  reviewPushFatal: 'review_quality',
  noisySpec: 'review_quality',
  subagentUnneeded: 'general_habits',
};

const PATTERN_PICKS = {
  tornado: ['clear', 'subagent'],
  clear_hygiene: ['clear', 'compact'],
  grill_docs: ['grill', 'to-spec'],
  off_repo_grill_me: ['grill-me', 'clear'],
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
export function buildTomorrowPlan(input, locale = DEFAULT_LOCALE) {
  const loc = ensureLocale(locale);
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
  const pickIds = PATTERN_PICKS[patternKey].slice();
  const hasOffRepoMiss = mistakes.some((m) => m.notice === 'offRepoUseGrillMe');
  if (hasOffRepoMiss && patternKey !== 'off_repo_grill_me') {
    const grillIdx = pickIds.indexOf('grill');
    if (grillIdx !== -1) {
      pickIds[grillIdx] = 'grill-me';
    } else if (!pickIds.includes('grill-me') && pickIds.length > 0) {
      pickIds[pickIds.length - 1] = 'grill-me';
    }
  }
  const codex = getCodex(loc);
  const cardsById = Object.fromEntries(codex.cards.map((c) => [c.id, c]));

  const recommendations = pickIds.map((pickId) => {
    const card = cardsById[pickId] || codex.cards[0];
    const reasonPatternKey = (pickId === 'grill-me' && patternKey !== 'off_repo_grill_me')
      ? 'off_repo_grill_me'
      : patternKey;
    return {
      id: card.id,
      cmd: card.cmd,
      title: card.title,
      reason: t(loc, `plan_patterns.${reasonPatternKey}.reasons.${pickId}`),
      symptom: card.symptom,
      shelfEffect: card.shelfEffect,
      promptExample: card.promptExample,
      transferPrompt: card.transferPrompt,
      copiesExample: Boolean(card.copiesExample),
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

export function toBareAgentPrompt(promptExample) {
  const trimmed = typeof promptExample === 'string' ? promptExample.trim() : '';
  if (!trimmed) return '';
  const stripped = trimmed.replace(/^\/[a-z0-9-]+(?:\s+[^—–:\n]+?)?\s*(?:—|–|:)\s*/i, '');
  if (!stripped) return trimmed;
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

export function formatPromptWithTask(promptExample, taskText = '', locale = DEFAULT_LOCALE) {
  const loc = ensureLocale(locale);
  const prompt = toBareAgentPrompt(promptExample);
  const cleanedTask = typeof taskText === 'string' ? taskText.replace(/\s+/g, ' ').trim() : '';
  const task = cleanedTask || t(loc, 'tpTaskPlaceholder');
  if (prompt.includes('{task}')) {
    return prompt.replaceAll('{task}', task);
  }
  return t(loc, 'tpTaskPromptLine', { task, prompt });
}

export function buildAgentsMdSnippet(planOrState, stateOrLocale = {}, localeArg) {
  let state = {};
  let locInput = localeArg;
  if (typeof stateOrLocale === 'string') {
    locInput = stateOrLocale;
  } else if (stateOrLocale && typeof stateOrLocale === 'object') {
    state = stateOrLocale;
  }
  const loc = ensureLocale(locInput);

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

export function predictActionContextPreview(rulesApi, S, actId) {
  if (!rulesApi || !S || !actId || CASCADE_ONLY_SKILL_IDS.has(actId)) return null;
  if (S.mission && S.mission.retroWindow) return null;
  const curStatus = typeof rulesApi.status === 'function' ? rulesApi.status(S) : (S.status || 'playing');
  if (curStatus !== 'playing') return null;

  const curK = S.contextK || 0;
  const smartMax = typeof rulesApi.getEffectiveSmartMax === 'function'
    ? rulesApi.getEffectiveSmartMax(S)
    : (S.smartZoneLimit || 100);
  const riskMax = (rulesApi.config && rulesApi.config.zoneThresholds && rulesApi.config.zoneThresholds.RISK_MAX) || 145;
  const zoneFor = (k, limit = smartMax) => (k > riskMax ? 'dumb' : (k > limit ? 'risk' : 'smart'));
  const hours = typeof rulesApi.hourCost === 'function' ? rulesApi.hourCost(S, actId) : 0;
  const reviewRisk = (actId === 'implement' || actId === 'implement-spec') && typeof rulesApi.getReviewRisk === 'function'
    ? rulesApi.getReviewRisk(S, actId)
    : 0;
  const glossaryMismatchPending = (actId === 'implement' || actId === 'implement-spec')
    && typeof rulesApi.isGlossaryMismatchBouncePending === 'function'
    && rulesApi.isGlossaryMismatchBouncePending(S, actId);
  const guaranteed = typeof rulesApi.getGuaranteedActionHpLoss === 'function'
    ? rulesApi.getGuaranteedActionHpLoss(S, actId)
    : { riskZoneHpLoss: 0, compactedCloseHpLoss: 0, debtHpLoss: 0, immediateHpLoss: 0, total: 0 };

  const classifyClearStatus = (cloneState) => {
    if (actId !== 'clear') return null;
    const notice = cloneState && cloneState.lastNotice ? cloneState.lastNotice : '';
    const hadStackGrillNoSpec = Boolean(S.mission && S.mission.grilled && S.mission.grillSource === 'stack' && !(S.shelf && S.shelf.spec));
    if (notice === 'clearWipedGrillMe' || (notice === 'clearWayfinder' && hadStackGrillNoSpec)) return 'wipes_grill_me';
    if (notice === 'clearTooEarly') return 'rollback_before_spec';
    if (notice === 'clearLostThread' || notice === 'clearLostThreadCompact') return 'lost_thread';
    if (notice === 'clearUnneeded') return 'unneeded';
    return cloneState && cloneState.ok === false ? 'unneeded' : 'ok';
  };

  const clone = typeof structuredClone === 'function'
    ? structuredClone(S)
    : JSON.parse(JSON.stringify(S));
  const legalActions = typeof rulesApi.actions === 'function' ? (rulesApi.actions(clone) || []) : [];
  const legalAct = legalActions.find((a) => a && a.id === actId);
  if (legalAct && typeof rulesApi.apply === 'function') {
    try {
      rulesApi.apply(clone, { ...legalAct });
    } catch {
      return null;
    }
    const nextStatus = typeof rulesApi.status === 'function' ? rulesApi.status(clone) : (clone.status || 'playing');
    const sameBoard = clone.stage === S.stage
      && (clone.run?.day === S.run?.day)
      && (clone.run?.phase === S.run?.phase);
    const stageChanged = !sameBoard || nextStatus !== 'playing';
    const nextSmartMax = clone.smartZoneLimit || smartMax;
    const nextK = Math.max(0, clone.contextK || 0);
    const clearStatus = classifyClearStatus(clone);
    const simHpLoss = Math.max(0, (S.repoHealth || 0) - (clone.repoHealth || 0));
    const isDeterministicPenaltyAction = actId === 'clear' || actId === 'compact' || actId === 'handoff';
    const guaranteedHpLoss = guaranteed.total > 0
      ? guaranteed.total
      : ((isDeterministicPenaltyAction && clone.ok === false) ? simHpLoss : 0);
    const extraForecast = {
      hourCost: Number.isFinite(legalAct.hours) ? legalAct.hours : hours,
      reviewRisk,
      glossaryMismatchPending: Boolean(glossaryMismatchPending),
      riskZoneHpLoss: guaranteed.riskZoneHpLoss || 0,
      compactedCloseHpLoss: guaranteed.compactedCloseHpLoss || 0,
      debtHpLoss: guaranteed.debtHpLoss || 0,
      immediateHpLoss: guaranteed.immediateHpLoss || 0,
      guaranteedHpLoss,
      clearStatus,
      clearHpLoss: actId === 'clear' ? simHpLoss : 0,
    };
    if (stageChanged) {
      return {
        curK,
        nextK,
        deltaK: nextK - curK,
        zone: zoneFor(nextK, nextSmartMax),
        smartMax: nextSmartMax,
        riskMax,
        stageChanged: true,
        sameBoard,
        nextStatus,
        nextRunPhase: clone.run?.phase || null,
        removedIds: [],
        removedAll: false,
        unchanged: nextK === curK,
        rolledBack: Boolean(clone.rolledBack),
        ok: Boolean(clone.ok),
        lastNotice: clone.lastNotice || '',
        simulated: true,
        ...extraForecast,
      };
    }
    const nextIds = new Set((clone.stack || []).map((b) => b.id));
    const prevStack = Array.isArray(S.stack) ? S.stack : [];
    const removedIds = prevStack.filter((b) => !nextIds.has(b.id)).map((b) => b.id);
    const removedAll = prevStack.length > 0 && removedIds.length === prevStack.length;
    return {
      curK,
      nextK,
      deltaK: nextK - curK,
      zone: zoneFor(nextK, nextSmartMax),
      smartMax: nextSmartMax,
      riskMax,
      stageChanged: false,
      sameBoard: true,
      nextStatus,
      nextRunPhase: clone.run?.phase || null,
      removedIds,
      removedAll,
      unchanged: nextK === curK && removedIds.length === 0,
      rolledBack: Boolean(clone.rolledBack),
      ok: Boolean(clone.ok),
      lastNotice: clone.lastNotice || '',
      simulated: true,
      ...extraForecast,
    };
  }

  const fallbackExtra = {
    hourCost: hours,
    reviewRisk,
    glossaryMismatchPending: Boolean(glossaryMismatchPending),
    riskZoneHpLoss: guaranteed.riskZoneHpLoss || 0,
    compactedCloseHpLoss: guaranteed.compactedCloseHpLoss || 0,
    debtHpLoss: guaranteed.debtHpLoss || 0,
    immediateHpLoss: guaranteed.immediateHpLoss || 0,
    guaranteedHpLoss: guaranteed.total || 0,
    clearStatus: actId === 'clear' ? 'ok' : null,
    clearHpLoss: 0,
  };

  if (actId === 'subagent' && typeof rulesApi.getSubagentNetAfterK === 'function') {
    const nextK = Math.max(0, rulesApi.getSubagentNetAfterK(S));
    return {
      curK,
      nextK,
      deltaK: nextK - curK,
      zone: zoneFor(nextK),
      smartMax,
      riskMax,
      removedIds: [],
      removedAll: false,
      unchanged: nextK === curK,
      rolledBack: false,
      ok: true,
      lastNotice: '',
      simulated: false,
      ...fallbackExtra,
    };
  }
  if (typeof rulesApi.tokenCost !== 'function') return null;
  const addK = rulesApi.tokenCost(S, actId);
  if (!Number.isFinite(addK)) return null;
  const nextK = Math.max(0, curK + addK);
  return {
    curK,
    nextK,
    deltaK: nextK - curK,
    zone: zoneFor(nextK),
    smartMax,
    riskMax,
    removedIds: [],
    removedAll: false,
    unchanged: nextK === curK,
    rolledBack: false,
    ok: true,
    lastNotice: '',
    simulated: false,
    ...fallbackExtra,
  };
}

export default {
  CODEX_CATEGORIES,
  SKILL_CODEX,
  SKILL_FLAVOR,
  PHASE_BOUNDARY_TREE,
  DEFAULT_CODEX_SEEN,
  CODEX_BOUNDARY_ID_SET,
  normalizeSkillId,
  hasAutoSkillCascade,
  sanitizeCodexSeen,
  collectCodexUnlocks,
  formatCodexProgress,
  getCodex,
  getCodexCategories,
  getPhaseBoundaryTree,
  getSkillFlavor,
  buildTomorrowPlan,
  toBareAgentPrompt,
  formatPromptWithTask,
  buildAgentsMdSnippet,
  predictActionContextPreview,
};
