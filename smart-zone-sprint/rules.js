// Pure deterministic rules for "Спринт скиллов" (10-level escalating mattpocock/skills roguelite).
// Shared identically between the browser (window.GAKernel) and headless RL env.
(() => {
  const SMART_ZONE_LIMIT = 150;

  // 10 distinct mattpocock/skills environment upgrades offered 2-at-a-time in /retro windows.
  const RETRO_UPGRADES = [
    { id: 'agents-pointers', name: 'Карта AGENTS.md', effect: '−10% токенов на все скиллы' },
    { id: 'ci-checks', name: 'Авто-чек CI', effect: '+8% Глубины на старте и −4 урона' },
    { id: 'compact-tuning', name: 'Тюнинг /compact', effect: '/compact сжимает до 30% (вм. 42%)' },
    { id: 'seam-tests', name: 'Швы в тестах', effect: '/implement и /implement-spec −5k' },
    { id: 'review-standards', name: 'Стандарты ревью', effect: '+6% Глубины и +20 очков за PR' },
    { id: 'ticket-checklist', name: 'Чек-лист тикетов', effect: '+2 хода к бюджету уровней' },
    { id: 'glossary-lint', name: 'Линтер терминов', effect: '/wait-what −26k и +6% Глубины' },
    { id: 'subagent-pool', name: 'Пул субагентов', effect: '/research и /to-tickets −5k' },
    { id: 'handoff-pack', name: 'Шаблон /handoff', effect: '/handoff сбрасывает окно до 28k' },
    { id: 'pr-template', name: 'Шаблон PR', effect: '−8% токенов и +25 очков за PR' },
  ];

  // 10 handcrafted escalating levels (teach -> onramps -> detours -> breather -> combinations -> climax)
  const LEVELS = [
    {
      num: 1,
      id: 'lvl-01-setup',
      beat: 'opening',
      difficulty: 1,
      multiTicket: true,
      needsGrill: true,
      startTokens: 10,
      turnBudget: 11,
      flags: {},
    },
    {
      num: 2,
      id: 'lvl-02-triage',
      beat: 'onramps',
      difficulty: 2,
      multiTicket: false,
      needsGrill: false,
      startTokens: 28,
      turnBudget: 7,
      flags: { backlogChaos: true },
    },
    {
      num: 3,
      id: 'lvl-03-bug',
      beat: 'onramps',
      difficulty: 2,
      multiTicket: false,
      needsGrill: false,
      startTokens: 120,
      turnBudget: 8,
      flags: { bugActive: true },
    },
    {
      num: 4,
      id: 'lvl-04-ui-fog',
      beat: 'detours',
      difficulty: 3,
      multiTicket: true,
      needsGrill: true,
      startTokens: 58,
      turnBudget: 13,
      flags: { uiFog: true },
    },
    {
      num: 5,
      id: 'lvl-05-research',
      beat: 'detours',
      difficulty: 3,
      multiTicket: true,
      needsGrill: true,
      startTokens: 114,
      turnBudget: 12,
      flags: { externalUnknown: true },
    },
    {
      num: 6,
      id: 'lvl-06-mud',
      beat: 'debt',
      difficulty: 2,
      multiTicket: false,
      needsGrill: false,
      startTokens: 48,
      turnBudget: 7,
      flags: { mudDebt: true },
    },
    {
      num: 7,
      id: 'lvl-07-human-wall',
      beat: 'combinations',
      difficulty: 4,
      multiTicket: false,
      needsGrill: false,
      startTokens: 62,
      turnBudget: 9,
      flags: { stakeholderBlocked: true, humanWall: true },
    },
    {
      num: 8,
      id: 'lvl-08-overheat',
      beat: 'combinations',
      difficulty: 4,
      multiTicket: true,
      needsGrill: true,
      startTokens: 118,
      turnBudget: 15,
      flags: { jargonFog: true, uiFog: true },
    },
    {
      num: 9,
      id: 'lvl-09-wayfinder',
      beat: 'climax',
      difficulty: 5,
      multiTicket: true,
      needsGrill: false,
      startTokens: 106,
      turnBudget: 15,
      flags: { mudDebt: true, bugActive: true, epicScale: true },
    },
    {
      num: 10,
      id: 'lvl-10-boss',
      beat: 'climax',
      difficulty: 5,
      multiTicket: true,
      needsGrill: false,
      startTokens: 108,
      turnBudget: 19,
      flags: {
        jargonFog: true,
        externalUnknown: true,
        stakeholderBlocked: true,
        epicScale: true,
        uiFog: true,
        humanWall: true,
      },
    },
  ];

  const TIER_CONFIG = [
    { totalStages: 3, startStability: 96, extraTurns: 3, tokenJitter: 4 },
    { totalStages: 6, startStability: 88, extraTurns: 2, tokenJitter: 8 },
    { totalStages: 10, startStability: 82, extraTurns: 0, tokenJitter: 10 },
  ];

  const BASE_COSTS = {
    setup: 14,
    grill: 24,
    'grill-me': 20,
    prototype: 24,
    'to-spec': 28,
    'to-tickets': 26,
    implement: 28,
    'implement-spec': 20,
    retro: 0,
    'retro-a': 0,
    'retro-b': 0,
    triage: 18,
    diagnose: 24,
    arch: 24,
    research: 8,
    questionnaire: 16,
    wizard: 16,
    'wait-what': 0,
    wayfinder: 22,
    clear: 0,
    compact: 0,
    handoff: 0,
    wait: 0,
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const hasChip = (S, id) => Boolean(S.repo && Array.isArray(S.repo.retroChips) && S.repo.retroChips.includes(id));

  function syncPeak(S) {
    if (S.tokens > S.peakTokens) S.peakTokens = S.tokens;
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

  function buildMission(levelDef, tierCfg, jitter = 0) {
    const f = levelDef.flags || {};
    const ticketsTotal = levelDef.multiTicket ? 2 : 1;
    return {
      num: levelDef.num,
      kind: levelDef.id,
      beat: levelDef.beat,
      difficulty: levelDef.difficulty,
      multiTicket: levelDef.multiTicket,
      needsGrill: levelDef.needsGrill,
      turnBudget: levelDef.turnBudget + tierCfg.extraTurns,
      startTokens: clamp(levelDef.startTokens + jitter, 0, 128),
      jargonFog: Boolean(f.jargonFog),
      backlogChaos: Boolean(f.backlogChaos),
      mudDebt: Boolean(f.mudDebt),
      bugActive: Boolean(f.bugActive),
      externalUnknown: Boolean(f.externalUnknown),
      stakeholderBlocked: Boolean(f.stakeholderBlocked),
      epicScale: Boolean(f.epicScale),
      uiFog: Boolean(f.uiFog),
      humanWall: Boolean(f.humanWall),
      jargonCleared: !f.jargonFog,
      triaged: !f.backlogChaos,
      archCleaned: !f.mudDebt,
      redLoopBuilt: !f.bugActive,
      researched: !f.externalUnknown,
      questionnaireDone: !f.stakeholderBlocked,
      wayfound: !f.epicScale,
      grilled: !levelDef.needsGrill,
      handoffReady: false,
      prototyped: !f.uiFog,
      prototypeReturned: !f.uiFog,
      specDone: !levelDef.multiTicket,
      ticketsDone: !levelDef.multiTicket,
      ticketsTotal,
      ticketsRemaining: ticketsTotal,
      planningInWindow: false,
      wizardDone: !f.humanWall,
      prMerged: false,
      retroWindow: false,
      retroChoices: [],
      cascade: [],
    };
  }

  function makeCampaignQueue(tier, random) {
    const tierCfg = TIER_CONFIG[tier] || TIER_CONFIG[2];
    return LEVELS.slice(0, tierCfg.totalStages).map((lvl, idx) => {
      const jit = idx === 0 ? 0 : Math.floor(random() * (tierCfg.tokenJitter + 1));
      return buildMission(lvl, tierCfg, jit);
    });
  }

  function makeVariedEnvQueue(tier, random) {
    const tierCfg = TIER_CONFIG[tier] || TIER_CONFIG[2];
    const first = LEVELS[0];
    const middle = LEVELS.slice(1, LEVELS.length - 1).slice();
    for (let i = middle.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [middle[i], middle[j]] = [middle[j], middle[i]];
    }
    const boss = LEVELS[LEVELS.length - 1];
    const selected = tierCfg.totalStages >= LEVELS.length
      ? [first, ...middle, boss]
      : [first, ...middle.slice(0, Math.max(0, tierCfg.totalStages - 1))];

    return selected.map((lvl, idx) => {
      if (idx === 0) return buildMission(lvl, tierCfg, 0);
      const wideJitter = Math.floor(random() * 41) - 16;
      const m = buildMission(lvl, tierCfg, wideJitter);
      m.turnBudget += 1;
      return m;
    });
  }

  function tokenCost(S, actionId) {
    const base = BASE_COSTS[actionId] ?? 0;
    if (base === 0) return 0;
    let mult = 1;
    if (S.repo.glossary) mult *= 0.75; // K2: GLOSSARY.md cuts token spend by 25%
    if (hasChip(S, 'agents-pointers')) mult *= 0.90;
    if (hasChip(S, 'pr-template')) mult *= 0.92;
    // Mild baseline environment smoothness per collected /retro upgrade (up to -16%)
    mult *= Math.max(0.84, 1 - S.repo.retroChips.length * 0.02);
    let flat = 0;
    if (hasChip(S, 'seam-tests') && (actionId === 'implement' || actionId === 'implement-spec')) flat += 5;
    if (hasChip(S, 'subagent-pool') && (actionId === 'research' || actionId === 'to-tickets')) flat += 5;
    return Math.max(4, Math.round(base * mult) - flat);
  }

  function damageAmount(S, raw) {
    const shield = (hasChip(S, 'ci-checks') ? 4 : 0) + Math.min(8, S.repo.retroChips.length);
    const openingMercy = S.stage === 0 ? 0.5 : 1;
    return Math.max(4, Math.round((raw - shield) * openingMercy));
  }

  function pickRetroChoices(S) {
    const owned = new Set(S.repo.retroChips);
    const pool = RETRO_UPGRADES.filter((u) => !owned.has(u.id)).map((u) => u.id);
    const shuffled = shuffleDeterministic(pool, S.seed, (S.stage + 1) * 43 + (S.turn || 0) * 7);
    return shuffled.slice(0, 2);
  }

  // True while pre-build discovery, obstacles, or multi-ticket planning are still open.
  function hasOpenWork(S) {
    const m = S.mission;
    if (!S.repo.configured) return true;
    if (m.jargonFog && !m.jargonCleared) return true;
    if (m.backlogChaos && !m.triaged) return true;
    if (m.mudDebt && !m.archCleaned) return true;
    if (m.bugActive && !m.redLoopBuilt) return true;
    if (m.externalUnknown && !m.researched) return true;
    if (m.stakeholderBlocked && !m.questionnaireDone) return true;
    if (m.epicScale && !m.wayfound) return true;
    if (!m.grilled) return true;
    if (m.uiFog && !m.prototypeReturned) return true;
    if (m.multiTicket && !m.ticketsDone) return true;
    if (m.humanWall && !m.wizardDone) return true;
    return false;
  }

  function isReadyForHandoffOut(m) {
    return m.uiFog && !m.prototyped && !m.handoffReady && m.jargonCleared
      && m.grilled && (!m.epicScale || m.wayfound);
  }

  function isReadyForHandoffBack(m) {
    return m.uiFog && m.prototyped && !m.prototypeReturned;
  }

  function isReadyForClear(S) {
    const m = S.mission;
    if (!S.repo.configured) return S.tokens > 100;
    if (m.multiTicket && m.ticketsDone && (m.planningInWindow || S.tokens > 35)) return true;
    if (!m.multiTicket && !hasOpenWork(S) && (S.tokens + tokenCost(S, 'implement') > SMART_ZONE_LIMIT || S.tokens > 95)) {
      return true;
    }
    return false;
  }

  // Returns 4 shuffled skill cards (real competing choices, no single-obvious-card giveaway) + boundary controls.
  function legalActionIds(S) {
    const m = S.mission;
    const salt = S.stage * 97 + (S.turn || 0) * 13 + (m.retroWindow ? 7 : 0);

    if (m.retroWindow) {
      const choices = m.retroChoices && m.retroChoices.length ? m.retroChoices : pickRetroChoices(S);
      const retroActs = choices.length >= 2 ? ['retro-a', 'retro-b'] : ['retro-a'];
      return [...retroActs, 'clear', 'wait'];
    }

    if (!S.repo.configured) {
      const openingSkills = shuffleDeterministic(['setup', 'grill', 'to-spec', 'triage'], S.seed, salt);
      return [...openingSkills, 'handoff', 'compact', 'clear', 'wait'];
    }

    // Gather currently active obstacle skills on this level
    const activeObstacles = [];
    if (m.jargonFog && !m.jargonCleared) activeObstacles.push('wait-what');
    if (m.backlogChaos && !m.triaged) activeObstacles.push('triage');
    if (m.mudDebt && !m.archCleaned) activeObstacles.push('arch');
    if (m.bugActive && !m.redLoopBuilt) activeObstacles.push('diagnose');
    if (m.externalUnknown && !m.researched) activeObstacles.push('research');
    if (m.stakeholderBlocked && !m.questionnaireDone) activeObstacles.push('questionnaire');
    if (m.epicScale && !m.wayfound) activeObstacles.push('wayfinder');
    if (m.humanWall && !m.wizardDone) activeObstacles.push('wizard');

    // Gather real next-phase / dilemma skills so the player always chooses among plausible alternatives
    const nextPhase = [];
    if (!m.grilled) {
      nextPhase.push('grill');
      if (activeObstacles.length === 0) nextPhase.push('grill-me');
      if (m.uiFog && !m.prototyped) nextPhase.push('prototype');
      if (m.multiTicket && !m.specDone) nextPhase.push('to-spec');
      nextPhase.push('implement');
    } else {
      if (m.uiFog && !m.prototyped) nextPhase.push('prototype');
      if (m.multiTicket && !m.specDone) nextPhase.push('to-spec');
      if (m.multiTicket && !m.ticketsDone) nextPhase.push('to-tickets');
      if (m.multiTicket) {
        nextPhase.push('implement-spec', 'implement');
      } else {
        nextPhase.push('implement', 'implement-spec');
      }
    }

    // Build 4-card hand: up to 3 active obstacle skills + competing next-phase/dilemma cards
    const cards = [];
    const pushUnique = (id) => {
      if (id && !cards.includes(id) && cards.length < 4) cards.push(id);
    };

    // Always include jargon rescue if active, plus up to 3 active obstacles
    const obsCap = activeObstacles.length >= 4 ? 4 : Math.min(3, activeObstacles.length);
    for (let i = 0; i < obsCap; i++) pushUnique(activeObstacles[i]);
    for (const id of nextPhase) pushUnique(id);

    // Thematic fallbacks so hand always has 4 varied, plausible engineering cards
    const thematicFill = m.multiTicket
      ? ['to-spec', 'to-tickets', 'grill', 'implement-spec', 'implement', 'arch']
      : m.backlogChaos
        ? ['to-tickets', 'grill', 'implement', 'implement-spec']
        : m.bugActive
          ? ['arch', 'research', 'implement', 'implement-spec']
          : ['diagnose', 'to-spec', 'grill', 'implement'];
    for (const id of thematicFill) pushUnique(id);

    const shuffled = shuffleDeterministic(cards, S.seed, salt);
    return [...shuffled, 'handoff', 'compact', 'clear', 'wait'];
  }

  // Canonical optimal recommendation — guaranteed to always return a non-penalized action.
  function recommendAction(S, legal) {
    const m = S.mission;
    const has = (id) => legal.some((a) => (typeof a === 'string' ? a : a.id) === id);
    const cost = (id) => tokenCost(S, id);
    const safeOrCompact = (id) => {
      if (S.tokens + cost(id) <= SMART_ZONE_LIMIT) return id;
      if (hasOpenWork(S) && S.tokens >= 90 && has('compact')) return 'compact';
      if (isReadyForClear(S) && has('clear')) return 'clear';
      return id;
    };

    if (m.retroWindow) return has('retro-a') ? 'retro-a' : 'clear';
    if (!S.repo.configured) {
      if (S.tokens + cost('setup') > SMART_ZONE_LIMIT && has('clear')) return 'clear';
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
    if (m.humanWall && !m.wizardDone) return safeOrCompact('wizard');
    if (m.multiTicket) {
      if (m.planningInWindow && has('clear')) return 'clear';
      if (S.tokens + cost('implement-spec') > SMART_ZONE_LIMIT && has('clear')) return 'clear';
      return 'implement-spec';
    }
    if (S.tokens + cost('implement') > SMART_ZONE_LIMIT && has('clear')) return 'clear';
    return 'implement';
  }

  function evaluateTags(S, actionId) {
    const m = S.mission;
    const out = [`content:${m.kind}`];
    const cost = tokenCost(S, actionId);
    const nextTokens = S.tokens + cost;

    if (actionId === 'wait') return out;

    if (m.retroWindow) {
      if (actionId === 'retro-a' || actionId === 'retro-b' || actionId === 'retro') out.push('K10:follow');
      else if (actionId === 'clear') out.push('K10:violate');
      else out.push('K4:violate');
      return out;
    }

    if (cost > 0 && nextTokens > SMART_ZONE_LIMIT) {
      out.push('K3:violate');
      return out;
    }

    if (!S.repo.configured) {
      if (actionId === 'clear' && S.tokens > 100) out.push('K4:follow');
      else out.push(actionId === 'setup' ? 'K1:follow' : 'K1:violate');
      return out;
    }

    // Phase boundary decisions
    if (actionId === 'clear') {
      if (isReadyForClear(S)) {
        out.push('K4:follow');
      } else if (m.multiTicket && m.grilled && !m.ticketsDone) {
        out.push('K3:violate', 'K4:violate');
      } else {
        out.push('K4:violate');
      }
      return out;
    }

    if (actionId === 'compact') {
      if (hasOpenWork(S) && S.tokens >= 90) {
        out.push('K3:follow', 'K4:follow');
      } else {
        out.push('K4:violate');
      }
      return out;
    }

    if (actionId === 'handoff') {
      if (isReadyForHandoffOut(m) || isReadyForHandoffBack(m)) {
        out.push('K4:follow', 'K5:follow');
      } else {
        out.push('K4:violate');
      }
      return out;
    }

    // Jargon fog blocks everything until /wait-what
    if (m.jargonFog && !m.jargonCleared) {
      out.push(actionId === 'wait-what' ? 'K13:follow' : 'K13:violate');
      return out;
    }

    // Independent on-ramps and blockers can be solved in any order!
    if (actionId === 'wait-what') {
      out.push('K13:violate');
      return out;
    }
    if (actionId === 'triage') {
      out.push(m.backlogChaos && !m.triaged ? 'K9:follow' : 'K9:violate');
      return out;
    }
    if (actionId === 'arch') {
      out.push(m.mudDebt && !m.archCleaned ? 'K9:follow' : 'K9:violate');
      return out;
    }
    if (actionId === 'diagnose') {
      out.push(m.bugActive && !m.redLoopBuilt ? 'K9:follow' : 'K9:violate');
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
      out.push(m.epicScale && !m.wayfound ? 'K14:follow' : 'K14:violate');
      return out;
    }
    if (actionId === 'grill') {
      if (m.externalUnknown && !m.researched) out.push('K11:violate');
      else out.push(!m.grilled ? 'K2:follow' : 'K2:violate');
      return out;
    }
    if (actionId === 'grill-me') {
      out.push('K2:violate');
      return out;
    }
    if (actionId === 'prototype') {
      const okProto = m.uiFog && !m.prototyped && m.handoffReady && m.grilled && (!m.epicScale || m.wayfound);
      out.push(okProto ? 'K5:follow' : 'K5:violate');
      return out;
    }

    // Spec / Tickets / Build checks
    if (actionId === 'to-spec') {
      const preSpecReady = m.multiTicket && !m.specDone
        && m.triaged && m.archCleaned && m.redLoopBuilt
        && m.researched && m.questionnaireDone && m.wayfound
        && m.grilled && (!m.uiFog || m.prototypeReturned);
      if (preSpecReady) {
        out.push('K6:follow', 'K3:follow');
      } else if (m.externalUnknown && !m.researched) {
        out.push('K11:violate');
      } else if (m.stakeholderBlocked && !m.questionnaireDone) {
        out.push('K12:violate');
      } else if (m.epicScale && !m.wayfound) {
        out.push('K14:violate');
      } else if (!m.grilled) {
        out.push('K2:violate');
      } else if (m.uiFog && !m.prototypeReturned) {
        out.push('K5:violate');
      } else if (m.mudDebt && !m.archCleaned) {
        out.push('K9:violate');
      } else if (m.bugActive && !m.redLoopBuilt) {
        out.push('K9:violate');
      } else {
        out.push('K6:violate');
      }
      return out;
    }

    if (actionId === 'to-tickets') {
      if (m.multiTicket && m.specDone && !m.ticketsDone) {
        out.push('K6:follow', 'K3:follow');
      } else {
        out.push('K6:violate');
      }
      return out;
    }

    if (actionId === 'implement-spec' || actionId === 'implement') {
      if (m.backlogChaos && !m.triaged) { out.push('K9:violate'); return out; }
      if (m.mudDebt && !m.archCleaned) { out.push('K9:violate'); return out; }
      if (m.bugActive && !m.redLoopBuilt) { out.push('K9:violate'); return out; }
      if (m.externalUnknown && !m.researched) { out.push('K11:violate'); return out; }
      if (m.stakeholderBlocked && !m.questionnaireDone) { out.push('K12:violate'); return out; }
      if (m.epicScale && !m.wayfound) { out.push('K14:violate'); return out; }
      if (!m.grilled) { out.push('K2:violate'); return out; }
      if (m.uiFog && !m.prototypeReturned) { out.push('K5:violate'); return out; }
      if (m.multiTicket && !m.ticketsDone) { out.push('K6:violate'); return out; }
      if (m.humanWall && !m.wizardDone) { out.push('K12:violate'); return out; }
      if (m.multiTicket) {
        if (!m.planningInWindow) out.push('K7:follow', 'K8:follow');
        else out.push('K7:violate');
      } else {
        if (actionId === 'implement') out.push('K7:follow', 'K8:follow');
        else out.push('K7:violate');
      }
      return out;
    }

    return out;
  }

  function advanceStage(S, tookRetro) {
    S.stagesCleared += 1;
    if (S.stagesCleared >= S.totalStages) {
      S.mission.retroWindow = false;
      S.lastStamp = S.practiceMode ? `УРОВЕНЬ ${S.mission.num} ГОТОВ!` : 'КАМПАНИЯ 10/10!';
      S.ok = true;
      return;
    }
    const nextMission = S.future.shift();
    S.stage += 1;
    S.mission = nextMission;
    const bonusTurns = hasChip(S, 'ticket-checklist') ? 2 : 0;
    S.turnsLeft = nextMission.turnBudget + bonusTurns;
    S.turnLimit = nextMission.turnBudget + bonusTurns;
    if (hasChip(S, 'ci-checks')) {
      S.stability = clamp(S.stability + 8, 0, S.maxStability);
    }
    S.tokens = clamp(nextMission.startTokens - (tookRetro ? 6 : 0), 0, 128);
    syncPeak(S);
    S.planningContextLost = false;
  }

  function status(S) {
    if (S.stagesCleared >= S.totalStages) return 'won';
    if (S.stability <= 0) return 'lost';
    if (S.turnsLeft <= 0 && !S.mission.retroWindow) return 'lost';
    return 'playing';
  }

  function startState(seed, tier, random, startStageIndex = 0, options = {}) {
    const tierCfg = TIER_CONFIG[tier] || TIER_CONFIG[2];
    const queue = options.variedEnv
      ? makeVariedEnvQueue(tier, random)
      : makeCampaignQueue(tier, random);
    const idx = clamp(startStageIndex, 0, queue.length - 1);
    const practiceMode = Boolean(options.practiceMode || idx > 0);
    const current = queue[idx];
    const remaining = practiceMode ? [] : queue.slice(idx + 1);
    const carriedChips = RETRO_UPGRADES.slice(0, Math.min(RETRO_UPGRADES.length, idx)).map((c) => c.id);
    const bonusTurns = carriedChips.includes('ticket-checklist') ? 2 : 0;

    return {
      seed,
      tier,
      stage: idx,
      practiceMode,
      totalStages: practiceMode ? 1 : queue.length,
      campaignTotal: queue.length,
      stagesCleared: 0,
      turnsLeft: current.turnBudget + bonusTurns,
      turnLimit: current.turnBudget + bonusTurns,
      stability: tierCfg.startStability,
      maxStability: 100,
      tokens: current.startTokens,
      peakTokens: current.startTokens,
      smartZoneLimit: SMART_ZONE_LIMIT,
      score: 0,
      goodMoves: 0,
      badMoves: 0,
      planningContextLost: false,
      repo: {
        configured: idx > 0,
        glossary: idx > 0,
        adrCount: idx > 0 ? 1 : 0,
        retroChips: carriedChips,
      },
      mission: current,
      future: remaining,
      ok: true,
      lastAction: '',
      lastNotice: idx === 0 ? 'opening' : 'levelJumped',
      lastStamp: `УРОВЕНЬ ${current.num}`,
      lastCause: '',
      lastCascade: [],
      lastHandoffDir: 'out',
      events: [],
    };
  }

  function recordOutcome(S, actionId, ok, notice, stamp, extra = {}) {
    S.lastAction = actionId;
    S.ok = ok;
    S.lastNotice = notice;
    S.lastStamp = stamp;
    S.lastCascade = extra.cascade || [];
    if (ok) S.goodMoves += 1;
    else S.badMoves += 1;
    S.events = [{ kind: notice, action: actionId, ok, stamp, ...extra }];
  }

  function checkLossCause(S, fallback = 'stability') {
    if (S.stability <= 0) S.lastCause = fallback;
    else if (S.turnsLeft <= 0 && !S.mission.retroWindow && S.stagesCleared < S.totalStages) S.lastCause = 'deadline';
  }

  function completeMissionRelease(S, actionId, subagents, baseScore, diffBonus) {
    const m = S.mission;
    m.prMerged = true;
    m.ticketsRemaining = 0;
    const reviewHeal = hasChip(S, 'review-standards') ? 6 : 0;
    const reviewScore = hasChip(S, 'review-standards') ? 20 : 0;
    const prScore = hasChip(S, 'pr-template') ? 25 : 0;
    S.stability = clamp(S.stability + (subagents >= 3 ? 10 : 8) + reviewHeal, 0, S.maxStability);
    S.score += baseScore + m.difficulty * diffBonus + reviewScore + prScore;
    const cascade = ['tdd', 'code-review', 'pr'];
    const isFinalCampaign = !S.practiceMode && (S.stagesCleared + 1 >= S.totalStages);
    const isBossPractice = S.practiceMode && m.num >= LEVELS.length;

    if (isFinalCampaign || isBossPractice) {
      const winNotice = S.practiceMode ? 'practiceWon' : 'sprintWon';
      const winStamp = S.practiceMode ? `УРОВЕНЬ ${m.num} ГОТОВ!` : 'БОСС ПРОЙДЕН · PR!';
      recordOutcome(S, actionId, true, winNotice, winStamp, { cascade, subagents });
      advanceStage(S, false);
    } else {
      m.retroWindow = true;
      m.retroChoices = pickRetroChoices(S);
      const notice = subagents >= 3 ? 'prMergedParallel' : 'prMergedSingle';
      recordOutcome(S, actionId, true, notice, 'TDD → РЕВЬЮ → PR!', { cascade, subagents });
    }
  }

  function applyAction(S, act) {
    const id = act.id;
    const m = S.mission;
    const cost = tokenCost(S, id);

    // Retro window after PR ready (K10): runs outside level deadline (free turn)
    if (m.retroWindow) {
      if (id === 'retro-a' || id === 'retro-b' || id === 'retro') {
        const choiceIdx = id === 'retro-b' ? 1 : 0;
        const choices = m.retroChoices && m.retroChoices.length ? m.retroChoices : pickRetroChoices(S);
        const chosenId = choices[choiceIdx] || choices[0];
        const chipObj = RETRO_UPGRADES.find((u) => u.id === chosenId);
        if (chipObj && !S.repo.retroChips.includes(chipObj.id)) {
          S.repo.retroChips.push(chipObj.id);
        }
        S.stability = clamp(S.stability + 8, 0, S.maxStability);
        S.score += 35;
        const stamp = chipObj ? `ЧИП: ${chipObj.name.toUpperCase()}!` : 'АПГРЕЙД /retro!';
        recordOutcome(S, id, true, 'retroUpgraded', stamp, {
          chip: chipObj ? chipObj.id : 'mastery',
          chipName: chipObj ? chipObj.name : '',
        });
        advanceStage(S, true);
      } else if (id === 'clear') {
        // Skipping /retro misses a permanent upgrade with a modest penalty (never a stealth fatal wipe)
        S.stability = clamp(S.stability - damageAmount(S, 8), 0, S.maxStability);
        S.score += 4;
        recordOutcome(S, id, false, 'retroSkipped', 'РЕТРО ПРОПУЩЕНО!');
        if (S.stability <= 0) { S.lastCause = 'stability'; return; }
        advanceStage(S, false);
      } else if (id === 'wait') {
        recordOutcome(S, id, true, 'wait', 'ХОД ПРОПУЩЕН');
      } else {
        S.stability = clamp(S.stability - 6, 0, S.maxStability);
        recordOutcome(S, id, false, 'retroWrongMove', 'СЕССИЯ ЕЩЁ ОТКРЫТА!');
      }
      checkLossCause(S);
      return;
    }

    S.turnsLeft = Math.max(0, S.turnsLeft - 1);

    if (id === 'wait') {
      recordOutcome(S, id, true, 'wait', 'ХОД ПРОПУЩЕН');
      checkLossCause(S, 'deadline');
      return;
    }

    // Phase boundary controls
    if (id === 'clear') {
      const prevTokens = S.tokens;
      const wasReady = isReadyForClear(S);
      S.tokens = 0;
      m.planningInWindow = false;
      if (wasReady) {
        S.score += 15;
        recordOutcome(S, id, true, 'clearClean', 'ОКНО 0k — ЧИСТО!');
      } else if (m.multiTicket && m.needsGrill && m.grilled && !m.specDone) {
        // Only reset un-saved interview context when SPEC hasn't been written yet
        S.planningContextLost = true;
        m.grilled = false;
        S.stability = clamp(S.stability - damageAmount(S, 14), 0, S.maxStability);
        recordOutcome(S, id, false, 'clearTooEarly', 'КОНТЕКСТ ПОТЕРЯН!');
      } else if (prevTokens >= 50) {
        // Honest message when clearing a non-empty window mid-phase instead of "window already clean"
        S.stability = clamp(S.stability - damageAmount(S, 10), 0, S.maxStability);
        recordOutcome(S, id, false, 'clearLostThread', 'СБРОС ДО КОНЦА ФАЗЫ!');
      } else {
        S.stability = clamp(S.stability - 6, 0, S.maxStability);
        recordOutcome(S, id, false, 'clearUnneeded', 'ЛИШНИЙ /clear');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'compact') {
      const prev = S.tokens;
      const ratio = hasChip(S, 'compact-tuning') ? 0.30 : 0.42;
      S.tokens = Math.round(S.tokens * ratio);
      if (hasOpenWork(S) && prev >= 90) {
        S.score += 16;
        recordOutcome(S, id, true, 'compactSaved', 'СЖАТИЕ СПАСЛО!');
      } else {
        S.stability = clamp(S.stability - 10, 0, S.maxStability);
        recordOutcome(S, id, false, 'compactEarly', 'РАНО: ПЕРВОИСТОЧНИК!');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'handoff') {
      if (isReadyForHandoffOut(m)) {
        m.handoffReady = true;
        S.lastHandoffDir = 'out';
        const cap = hasChip(S, 'handoff-pack') ? 28 : 44;
        S.tokens = Math.min(S.tokens, cap);
        S.score += 18;
        recordOutcome(S, id, true, 'handoffReady', 'ФАЙЛ В $TMPDIR!');
      } else if (isReadyForHandoffBack(m)) {
        m.prototypeReturned = true;
        m.planningInWindow = true;
        S.lastHandoffDir = 'back';
        S.score += 18;
        recordOutcome(S, id, true, 'handoffBack', 'ВЫВОДЫ В ТРЕД!');
      } else {
        S.stability = clamp(S.stability - 10, 0, S.maxStability);
        recordOutcome(S, id, false, 'handoffUnneeded', 'ПЕРЕНОС НЕ НУЖЕН!');
      }
      checkLossCause(S);
      return;
    }

    // /wait-what: rescues jargon fog AND shrinks context bloat
    if (id === 'wait-what') {
      if (!S.repo.configured) {
        S.stability = clamp(S.stability - damageAmount(S, 16), 0, S.maxStability);
        recordOutcome(S, id, false, 'needSetup', 'НЕТ /setup-matt-pocock-skills!');
      } else if (m.jargonFog && !m.jargonCleared) {
        m.jargonCleared = true;
        const trim = hasChip(S, 'glossary-lint') ? 26 : 18;
        S.tokens = Math.max(0, S.tokens - trim);
        if (hasChip(S, 'glossary-lint')) S.stability = clamp(S.stability + 6, 0, S.maxStability);
        S.score += 24;
        recordOutcome(S, id, true, 'waitWhatDone', `ЖАРГОН СНЯТ −${trim}k!`);
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'waitWhatUnneeded', 'СТУПОРА НЕТ');
      }
      checkLossCause(S);
      return;
    }

    // Skill cards spend Smart Zone tokens
    S.tokens = S.tokens + cost;
    syncPeak(S);

    if (S.tokens > SMART_ZONE_LIMIT) {
      S.stability = clamp(S.stability - damageAmount(S, 24), 0, S.maxStability);
      S.tokens = Math.min(175, S.tokens);
      syncPeak(S);
      recordOutcome(S, id, false, 'smartZoneOverflow', 'ПЕРЕГРЕВ >150k!', { overflow: true });
      checkLossCause(S, 'overflow');
      return;
    }

    // K1: Setup precondition
    if (id === 'setup') {
      if (!S.repo.configured) {
        S.repo.configured = true;
        S.score += 20;
        recordOutcome(S, id, true, 'setupDone', 'ТРЕКЕР НАСТРОЕН!');
      } else {
        recordOutcome(S, id, false, 'setupAlready', 'УЖЕ НАСТРОЕНО');
      }
      checkLossCause(S);
      return;
    }
    if (!S.repo.configured) {
      S.stability = clamp(S.stability - damageAmount(S, 18), 0, S.maxStability);
      recordOutcome(S, id, false, 'needSetup', 'НЕТ /setup-matt-pocock-skills!');
      checkLossCause(S);
      return;
    }

    // K13: Jargon fog blocks understanding until /wait-what
    if (m.jargonFog && !m.jargonCleared) {
      S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
      recordOutcome(S, id, false, 'needWaitWhat', 'ЖАРГОННЫЙ СТУПОР!');
      checkLossCause(S);
      return;
    }

    // Independent on-ramps and discovery blockers — playable in ANY strategic order!
    if (id === 'triage') {
      if (m.backlogChaos && !m.triaged) {
        m.triaged = true;
        S.score += 24;
        recordOutcome(S, id, true, 'triageDone', 'ГОТОВ К АГЕНТУ!');
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'triageUnneeded', 'ЗАВАЛА НЕТ');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'arch') {
      if (m.mudDebt && !m.archCleaned) {
        m.archCleaned = true;
        S.stability = clamp(S.stability + 14, 0, S.maxStability);
        S.score += 28;
        recordOutcome(S, id, true, 'archDeepened', 'HTML-ОТЧЁТ → ГЛУБИНА!', { cascade: ['codebase-design'] });
      } else {
        S.stability = clamp(S.stability - 6, 0, S.maxStability);
        recordOutcome(S, id, false, 'archEarly', 'КОМ ГРЯЗИ НЕ ГЛАВНЫЙ');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'diagnose') {
      if (m.bugActive && !m.redLoopBuilt) {
        m.redLoopBuilt = true;
        S.score += 26;
        recordOutcome(S, id, true, 'redLoopBuilt', 'RED-ЦИКЛ ПОЙМАН!', { cascade: ['diagnosing-bugs'] });
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'diagnoseUnneeded', 'БАГ НЕ АКТИВЕН');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'research') {
      if (m.externalUnknown && !m.researched) {
        m.researched = true;
        m.planningInWindow = true;
        S.score += 26;
        recordOutcome(S, id, true, 'researchDone', 'ИСТОЧНИКИ СОБРАНЫ!', { cascade: ['research'] });
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'researchUnneeded', 'ДОКА УЖЕ ЯСНА');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'questionnaire') {
      if (m.stakeholderBlocked && !m.questionnaireDone) {
        m.questionnaireDone = true;
        m.planningInWindow = true;
        S.score += 26;
        recordOutcome(S, id, true, 'questionnaireDone', 'АНКЕТА → ОТВЕТЫ!');
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'questionnaireUnneeded', 'БЛОКЕРА КОЛЛЕГИ НЕТ');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'wizard') {
      if (m.humanWall && !m.wizardDone) {
        m.wizardDone = true;
        S.score += 28;
        recordOutcome(S, id, true, 'wizardDone', 'BASH-МАСТЕР ГОТОВ!', { cascade: ['wizard'] });
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'wizardUnneeded', 'РУЧНОЙ СТЕНЫ НЕТ');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'wayfinder') {
      if (m.epicScale && !m.wayfound) {
        m.wayfound = true;
        m.grilled = true;
        m.planningInWindow = true;
        S.score += 28;
        recordOutcome(S, id, true, 'wayfinderDone', 'КАРТА РЕШЕНИЙ!');
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'wayfinderUnneeded', 'НЕ МЕГА-ЭПИК');
      }
      checkLossCause(S);
      return;
    }

    // K2: /grill-with-docs vs /grill-me (requires external API researched first if unknown)
    if (id === 'grill') {
      if (m.externalUnknown && !m.researched) {
        S.stability = clamp(S.stability - damageAmount(S, 18), 0, S.maxStability);
        recordOutcome(S, id, false, 'needResearch', 'НУЖЕН /research!');
      } else if (!m.grilled) {
        m.grilled = true;
        m.planningInWindow = true;
        S.repo.glossary = true;
        S.repo.adrCount += 1;
        S.score += 26;
        recordOutcome(S, id, true, 'grillDocsDone', 'GLOSSARY −25%!', {
          cascade: ['grilling', 'domain-modeling'],
        });
      } else {
        S.stability = clamp(S.stability - 6, 0, S.maxStability);
        recordOutcome(S, id, false, 'alreadyGrilled', 'УЖЕ ПРОЯСНЕНО');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'grill-me') {
      if (!m.grilled) {
        S.stability = clamp(S.stability - damageAmount(S, 22), 0, S.maxStability);
        S.tokens = Math.min(170, S.tokens + 18);
        syncPeak(S);
        recordOutcome(S, id, false, 'grillMeNoDocs', 'БЕЗ GLOSSARY.md!');
      } else {
        S.stability = clamp(S.stability - 6, 0, S.maxStability);
        recordOutcome(S, id, false, 'alreadyGrilled', 'УЖЕ ПРОЯСНЕНО');
      }
      checkLossCause(S, 'misalignment');
      return;
    }

    // K5: /prototype detour + return /handoff
    if (id === 'prototype') {
      if (!m.uiFog || m.prototyped) {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'prototypeUnneeded', 'ТУМАНА UI НЕТ');
      } else if (!m.grilled) {
        S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
        recordOutcome(S, id, false, 'misalignment', 'НЕ ТО (MISALIGNMENT)!');
        checkLossCause(S, 'misalignment');
        return;
      } else if (m.epicScale && !m.wayfound) {
        S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
        recordOutcome(S, id, false, 'needWayfinder', 'СЛИШКОМ КРУПНО!');
      } else if (!m.handoffReady) {
        S.stability = clamp(S.stability - damageAmount(S, 16), 0, S.maxStability);
        recordOutcome(S, id, false, 'needHandoffFirst', 'СНАЧАЛА /handoff!');
      } else {
        m.prototyped = true;
        m.handoffReady = false;
        m.planningInWindow = true;
        S.score += 28;
        recordOutcome(S, id, true, 'prototypeDone', 'ВЕТКА prototype/!', { cascade: ['prototype'] });
      }
      checkLossCause(S);
      return;
    }

    // Gate checks before planning (/to-spec, /to-tickets) and building (/implement, /implement-spec)
    const blockFirst = () => {
      if (m.backlogChaos && !m.triaged) return { notice: 'needTriage', stamp: 'НУЖЕН /triage!', dmg: 18 };
      if (m.mudDebt && !m.archCleaned) return { notice: 'ballOfMud', stamp: 'КОМ ГРЯЗИ!', dmg: 22, cause: 'mud' };
      if (m.bugActive && !m.redLoopBuilt) return { notice: 'needDiagnose', stamp: 'ВСЛЕПУЮ БЕЗ RED!', dmg: 20 };
      if (m.externalUnknown && !m.researched) return { notice: 'needResearch', stamp: 'НУЖЕН /research!', dmg: 20 };
      if (m.stakeholderBlocked && !m.questionnaireDone) return { notice: 'needQuestionnaire', stamp: 'НУЖЕН /to-questionnaire!', dmg: 20 };
      if (m.epicScale && !m.wayfound) return { notice: 'needWayfinder', stamp: 'СЛИШКОМ КРУПНО!', dmg: 22 };
      if (!m.grilled) return { notice: 'misalignment', stamp: 'НЕ ТО (MISALIGNMENT)!', dmg: 22, cause: 'misalignment' };
      if (m.uiFog && !m.prototyped) return { notice: 'uiFogBlocked', stamp: 'ТУМАН UI НЕ СНЯТ!', dmg: 18 };
      if (m.uiFog && !m.prototypeReturned) return { notice: 'needHandoffBack', stamp: 'ВЕРНИ ВЫВОДЫ /handoff!', dmg: 16 };
      return null;
    };

    const blocker = blockFirst();
    if (blocker) {
      S.stability = clamp(S.stability - damageAmount(S, blocker.dmg), 0, S.maxStability);
      recordOutcome(S, id, false, blocker.notice, blocker.stamp);
      checkLossCause(S, blocker.cause || 'stability');
      return;
    }

    // K6: /to-spec & /to-tickets
    if (id === 'to-spec') {
      if (m.multiTicket && !m.specDone) {
        m.specDone = true;
        m.planningInWindow = true;
        S.score += 24;
        recordOutcome(S, id, true, 'specDone', 'СПЕКА + ШВЫ!');
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'specUnneeded', 'СПЕКА НЕ НУЖНА');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'to-tickets') {
      if (m.multiTicket && m.specDone && !m.ticketsDone) {
        m.ticketsDone = true;
        m.planningInWindow = true;
        S.score += 26;
        recordOutcome(S, id, true, 'ticketsDone', 'ГРАФ СРЕЗОВ!');
      } else {
        S.stability = clamp(S.stability - damageAmount(S, 16), 0, S.maxStability);
        recordOutcome(S, id, false, 'needSpecFirst', 'СНАЧАЛА /to-spec!');
      }
      checkLossCause(S);
      return;
    }

    // Human-only manual wall blocks final build until /wizard is completed
    if (m.humanWall && !m.wizardDone) {
      S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
      recordOutcome(S, id, false, 'needWizard', 'НУЖЕН /wizard!');
      checkLossCause(S);
      return;
    }

    // K7 & K8: /implement-spec and /implement
    if (id === 'implement-spec') {
      if (!m.multiTicket) {
        S.stability = clamp(S.stability - damageAmount(S, 16), 0, S.maxStability);
        recordOutcome(S, id, false, 'useImplementForSingle', 'ЗДЕСЬ /implement!');
      } else if (!m.ticketsDone) {
        S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
        recordOutcome(S, id, false, 'needTicketsFirst', 'НЕТ ГРАФА ТИКЕТОВ!');
      } else if (m.planningInWindow) {
        S.stability = clamp(S.stability - damageAmount(S, 18), 0, S.maxStability);
        recordOutcome(S, id, false, 'dirtyContextBuild', 'ЗАБЫЛ /clear!');
      } else {
        completeMissionRelease(S, id, 3, 55, 8);
      }
      checkLossCause(S);
      return;
    }

    if (id === 'implement') {
      if (m.multiTicket && !m.ticketsDone) {
        S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
        recordOutcome(S, id, false, 'needSpecAndTickets', 'НУЖНЫ СПЕКА+ТИКЕТЫ!');
      } else if (m.multiTicket && m.planningInWindow) {
        S.stability = clamp(S.stability - damageAmount(S, 18), 0, S.maxStability);
        recordOutcome(S, id, false, 'dirtyContextBuild', 'ЗАБЫЛ /clear!');
      } else if (m.multiTicket && m.ticketsRemaining > 1) {
        m.ticketsRemaining -= 1;
        m.planningInWindow = true;
        S.score += 22;
        recordOutcome(S, id, true, 'ticketDoneMoreLeft', `ТИКЕТ ${m.ticketsTotal - m.ticketsRemaining}/${m.ticketsTotal} ГОТОВ!`, {
          cascade: ['tdd', 'code-review'],
          subagents: 1,
        });
      } else {
        completeMissionRelease(S, id, 1, m.multiTicket ? 36 : 48, 6);
      }
      checkLossCause(S);
      return;
    }
  }

  function observe(S) {
    const m = S.mission;
    return {
      stage: S.stage,
      levelNum: m.num,
      practiceMode: Boolean(S.practiceMode),
      totalStages: S.totalStages,
      stagesCleared: S.stagesCleared,
      turnsLeft: S.turnsLeft,
      stability: S.stability,
      tokens: S.tokens,
      smartZoneLimit: S.smartZoneLimit,
      configured: S.repo.configured,
      glossary: S.repo.glossary,
      retroCount: S.repo.retroChips.length,
      retroChips: S.repo.retroChips.slice(),
      missionKind: m.kind,
      multiTicket: m.multiTicket,
      jargonFog: m.jargonFog,
      jargonCleared: m.jargonCleared,
      backlogChaos: m.backlogChaos,
      triaged: m.triaged,
      mudDebt: m.mudDebt,
      archCleaned: m.archCleaned,
      bugActive: m.bugActive,
      redLoopBuilt: m.redLoopBuilt,
      externalUnknown: m.externalUnknown,
      researched: m.researched,
      stakeholderBlocked: m.stakeholderBlocked,
      questionnaireDone: m.questionnaireDone,
      epicScale: m.epicScale,
      wayfound: m.wayfound,
      grilled: m.grilled,
      uiFog: m.uiFog,
      handoffReady: m.handoffReady,
      prototyped: m.prototyped,
      prototypeReturned: m.prototypeReturned,
      specDone: m.specDone,
      ticketsDone: m.ticketsDone,
      ticketsRemaining: m.ticketsRemaining,
      planningInWindow: m.planningInWindow,
      humanWall: m.humanWall,
      wizardDone: m.wizardDone,
      retroWindow: m.retroWindow,
      retroChoices: (m.retroChoices || []).slice(),
      score: S.score,
    };
  }

  function progress(S) {
    const m = S.mission;
    let sub = 0;
    if (S.repo.configured) sub += 0.05;
    if (m.jargonCleared) sub += 0.07;
    if (m.triaged) sub += 0.07;
    if (m.archCleaned) sub += 0.07;
    if (m.redLoopBuilt) sub += 0.07;
    if (m.researched) sub += 0.07;
    if (m.questionnaireDone) sub += 0.07;
    if (m.wayfound) sub += 0.07;
    if (m.grilled) sub += 0.09 + (S.repo.glossary ? 0.02 : 0);
    if (m.prototyped && m.prototypeReturned) sub += 0.09;
    else if (m.prototyped) sub += 0.06;
    else if (m.handoffReady) sub += 0.03;
    if (m.specDone) sub += 0.07;
    if (m.ticketsDone) sub += 0.07;
    if (m.wizardDone) sub += 0.07;
    if (m.multiTicket && m.ticketsDone && m.ticketsRemaining < m.ticketsTotal) sub += 0.04;
    if (m.multiTicket && m.ticketsDone && m.wizardDone && !m.planningInWindow) sub += 0.04;
    if (!m.multiTicket && !hasOpenWork(S) && S.tokens + tokenCost(S, 'implement') <= SMART_ZONE_LIMIT) sub += 0.04;
    if (m.multiTicket && !m.ticketsDone && S.tokens <= 105) sub += 0.02;
    if (m.retroWindow) sub = 0.96;
    const stabBonus = (S.stability / S.maxStability) * 0.012;
    const turnBonus = (S.turnsLeft / Math.max(1, S.turnLimit)) * 0.008;
    return clamp((S.stagesCleared + Math.min(0.96, sub) + stabBonus + turnBonus) / S.totalStages, 0, 0.999);
  }

  const def = {
    config: {
      family: 'card-roguelite',
      smartZoneLimit: SMART_ZONE_LIMIT,
      totalStages: LEVELS.length,
      browserTier: 2,
      levels: LEVELS,
      baseCosts: BASE_COSTS,
      retroUpgrades: RETRO_UPGRADES,
    },
    tokenCost,
    hasOpenWork,
    recommendAction,
    makeLevelState(seed, levelIndex, tools) {
      return startState(seed, 2, tools.rand, levelIndex, { practiceMode: true });
    },
    init(seed, tools) {
      return startState(seed, 2, tools.rand, 0, { practiceMode: false });
    },
    status,
    progress,
    phase(S) {
      return S.mission.beat || 'opening';
    },
    actions(S) {
      return legalActionIds(S).map((id) => ({
        id,
        type: id,
        cost: tokenCost(S, id),
        idle: id === 'wait',
      }));
    },
    tags(S, act) {
      return evaluateTags(S, act.id);
    },
    apply(S, act) {
      applyAction(S, act);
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
          score: S.score + S.stagesCleared * 30 + (outcome === 'won' ? S.stability : 0),
          metrics: {
            stagesCleared: S.stagesCleared,
            retroChips: S.repo.retroChips.length,
            stability: S.stability,
            peakTokens: S.peakTokens,
            goodMoves: S.goodMoves,
            badMoves: S.badMoves,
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

  if (typeof window !== 'undefined') window.GAME_RULES = def;
  if (typeof globalThis !== 'undefined') globalThis.GAME_RULES = def;
})();
