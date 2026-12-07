// Pure deterministic rules for "Спринт скиллов" (10-level escalating mattpocock/skills roguelite).
// Shared identically between the browser (window.GAKernel) and headless RL env.
(() => {
  const SMART_ZONE_LIMIT = 150;

  const RETRO_UPGRADES = [
    { id: 'ci-checks', name: 'Авто-чек CI' },
    { id: 'review-standards', name: 'Стандарты ревью' },
    { id: 'agents-pointers', name: 'Карта AGENTS.md' },
    { id: 'seam-tests', name: 'Швы в тестах' },
    { id: 'pr-template', name: 'Шаблон PR' },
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
      needsGrill: false, // F10: /wayfinder resolves the map and merges directly onto /to-spec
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
      needsGrill: false, // F10: /wayfinder resolves the map before /handoff -> /prototype -> /handoff -> /to-spec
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
    retro: 12,
    triage: 18,
    diagnose: 24,
    arch: 24,
    research: 8,         // background subagent keeps main context light
    questionnaire: 16,
    wizard: 16,
    'wait-what': 0,      // clarifies jargon and trims bloat (-18k)
    wayfinder: 22,
    clear: 0,
    compact: 0,
    handoff: 0,
    wait: 0,
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clone = (v) => JSON.parse(JSON.stringify(v));

  function syncPeak(S) {
    if (S.tokens > S.peakTokens) S.peakTokens = S.tokens;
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
      // Active obstacles
      jargonFog: Boolean(f.jargonFog),
      backlogChaos: Boolean(f.backlogChaos),
      mudDebt: Boolean(f.mudDebt),
      bugActive: Boolean(f.bugActive),
      externalUnknown: Boolean(f.externalUnknown),
      stakeholderBlocked: Boolean(f.stakeholderBlocked),
      epicScale: Boolean(f.epicScale),
      uiFog: Boolean(f.uiFog),
      humanWall: Boolean(f.humanWall),
      // Cleared progress flags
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
      prototypeReturned: !f.uiFog, // F10: return /handoff from prototype/ back to main idea thread
      specDone: !levelDef.multiTicket,
      ticketsDone: !levelDef.multiTicket,
      ticketsTotal,
      ticketsRemaining: ticketsTotal, // F7: /implement closes 1 ticket; /implement-spec closes whole graph
      planningInWindow: false,        // F8: tracks planning/previous-ticket context independently of token count
      wizardDone: !f.humanWall,
      prMerged: false,
      retroWindow: false,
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

  // F4: Headless RL env varies stage order and starting Smart Zone pressure by seed
  // so no blind fixed action sequence can solve held-out episodes without observing state.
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
      const wideJitter = Math.floor(random() * 41) - 16; // [-16, +24] forces adaptive /compact & /clear choices
      const m = buildMission(lvl, tierCfg, wideJitter);
      m.turnBudget += 1; // headroom for extra /compact when wideJitter pushes startTokens high
      return m;
    });
  }

  function tokenCost(S, actionId) {
    const base = BASE_COSTS[actionId] ?? 0;
    if (base === 0) return 0;
    let mult = 1;
    if (S.repo.glossary) mult *= 0.75; // K2: GLOSSARY.md reduces token spend by 25%
    // K10: up to 5 /retro chips reduce friction progressively (max -36%)
    mult *= Math.max(0.64, 1 - S.repo.retroChips.length * 0.075);
    return Math.max(5, Math.round(base * mult));
  }

  function damageAmount(S, raw) {
    const shield = S.repo.retroChips.length * 2;
    const openingMercy = S.stage === 0 ? 0.5 : 1;
    return Math.max(5, Math.round((raw - shield) * openingMercy));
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

  // Returns 4 shuffled skill cards + boundary controls for the current engineering situation.
  function legalActionIds(S) {
    const m = S.mission;
    const salt = S.stage * 97 + (S.turn || 0) * 13 + (m.retroWindow ? 7 : 0);

    if (m.retroWindow) {
      return ['retro', 'clear', 'compact', 'wait'];
    }

    if (!S.repo.configured) {
      const openingSkills = shuffleDeterministic(['setup', 'grill', 'to-spec'], S.seed, salt);
      // F13: allow /clear recovery if repeated pre-setup mistakes overheated the opening window
      return S.tokens > 100 ? [...openingSkills, 'clear', 'wait'] : [...openingSkills, 'wait'];
    }

    let cards = [];
    if (m.jargonFog && !m.jargonCleared) {
      cards = ['wait-what', 'grill', 'to-spec', 'implement'];
    } else if (m.backlogChaos && !m.triaged) {
      cards = ['triage', 'grill', 'to-spec', 'implement'];
    } else if (m.mudDebt && !m.archCleaned) {
      cards = ['arch', 'grill', 'to-spec', 'implement'];
    } else if (m.bugActive && !m.redLoopBuilt) {
      cards = ['diagnose', 'implement', 'grill', 'arch'];
    } else if (m.externalUnknown && !m.researched) {
      cards = ['research', 'grill', 'to-spec', 'implement'];
    } else if (m.stakeholderBlocked && !m.questionnaireDone) {
      cards = ['questionnaire', 'grill', 'to-spec', 'implement'];
    } else if (m.epicScale && !m.wayfound) {
      cards = ['wayfinder', 'to-spec', 'to-tickets', 'implement-spec'];
    } else if (!m.grilled) {
      cards = ['grill', 'grill-me', 'to-spec', 'implement'];
    } else if (m.uiFog && !m.prototyped) {
      cards = ['prototype', 'to-spec', 'to-tickets', 'implement-spec'];
    } else if (m.uiFog && !m.prototypeReturned) {
      cards = ['to-spec', 'prototype', 'to-tickets', 'implement-spec'];
    } else if (m.multiTicket && !m.specDone) {
      cards = ['to-spec', 'to-tickets', 'implement', 'implement-spec'];
    } else if (m.multiTicket && !m.ticketsDone) {
      cards = ['to-tickets', 'implement-spec', 'implement', 'arch'];
    } else if (m.humanWall && !m.wizardDone) {
      cards = ['wizard', 'implement', 'implement-spec', 'diagnose'];
    } else if (m.multiTicket) {
      cards = ['implement-spec', 'implement', 'to-tickets', 'arch'];
    } else {
      cards = ['implement', 'implement-spec', 'grill', 'diagnose'];
    }

    cards = shuffleDeterministic(cards, S.seed, salt);
    const boundaries = ['clear', 'compact', 'handoff', 'wait'];
    for (const b of boundaries) {
      if (!cards.includes(b)) cards.push(b);
    }
    return cards;
  }

  function isReadyForHandoffOut(m) {
    return m.uiFog && !m.prototyped && m.grilled && m.jargonCleared && m.researched
      && m.questionnaireDone && m.wayfound && !m.handoffReady;
  }

  function isReadyForHandoffBack(m) {
    return m.uiFog && m.prototyped && !m.prototypeReturned;
  }

  function isReadyForClear(S) {
    const m = S.mission;
    if (!S.repo.configured) return S.tokens > 100;
    if (m.multiTicket && m.ticketsDone && (m.planningInWindow || S.tokens > 35)) return true;
    if (!m.multiTicket && m.triaged && m.redLoopBuilt && m.archCleaned && m.questionnaireDone && m.wizardDone
      && (S.tokens + tokenCost(S, 'implement') > SMART_ZONE_LIMIT || S.tokens > 95)) {
      return true;
    }
    return false;
  }

  function isPlanningBusy(m) {
    return (m.multiTicket && !m.ticketsDone) || m.jargonFog || m.epicScale || m.externalUnknown;
  }

  function evaluateTags(S, actionId) {
    const m = S.mission;
    const out = [`content:${m.kind}`];
    const cost = tokenCost(S, actionId);
    const nextTokens = S.tokens + cost;

    if (actionId === 'wait') return out;

    if (m.retroWindow) {
      if (actionId === 'retro') out.push('K10:follow');
      else if (actionId === 'clear') out.push('K10:violate');
      else out.push('K4:violate');
      return out;
    }

    // F13: overflow check precedes setup/skill checks to match applyAction precedence
    if (cost > 0 && nextTokens > SMART_ZONE_LIMIT) {
      out.push('K3:violate');
      return out;
    }

    if (!S.repo.configured) {
      if (actionId === 'clear' && S.tokens > 100) {
        out.push('K4:follow');
      } else {
        out.push(actionId === 'setup' ? 'K1:follow' : 'K1:violate');
      }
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
      // F13: unified threshold (>= 90) matching applyAction
      if (isPlanningBusy(m) && S.tokens >= 90) {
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

    // Ordered obstacle checks
    if (m.jargonFog && !m.jargonCleared) {
      out.push(actionId === 'wait-what' ? 'K13:follow' : 'K13:violate');
      return out;
    }
    if (m.backlogChaos && !m.triaged) {
      out.push(actionId === 'triage' ? 'K9:follow' : 'K9:violate');
      return out;
    }
    if (m.mudDebt && !m.archCleaned) {
      out.push(actionId === 'arch' ? 'K9:follow' : 'K9:violate');
      return out;
    }
    if (m.bugActive && !m.redLoopBuilt) {
      out.push(actionId === 'diagnose' ? 'K9:follow' : 'K9:violate');
      return out;
    }
    if (m.externalUnknown && !m.researched) {
      out.push(actionId === 'research' ? 'K11:follow' : 'K11:violate');
      return out;
    }
    if (m.stakeholderBlocked && !m.questionnaireDone) {
      out.push(actionId === 'questionnaire' ? 'K12:follow' : 'K12:violate');
      return out;
    }
    if (m.epicScale && !m.wayfound) {
      out.push(actionId === 'wayfinder' ? 'K14:follow' : 'K14:violate');
      return out;
    }
    if (!m.grilled) {
      out.push(actionId === 'grill' ? 'K2:follow' : 'K2:violate');
      return out;
    }
    if (m.uiFog && !m.prototyped) {
      out.push(actionId === 'prototype' && m.handoffReady ? 'K5:follow' : 'K5:violate');
      return out;
    }
    if (m.uiFog && !m.prototypeReturned) {
      out.push('K5:violate');
      return out;
    }
    if (m.multiTicket && !m.specDone) {
      out.push(actionId === 'to-spec' ? 'K6:follow' : 'K6:violate');
      if (actionId === 'to-spec') out.push('K3:follow');
      return out;
    }
    if (m.multiTicket && !m.ticketsDone) {
      out.push(actionId === 'to-tickets' ? 'K6:follow' : 'K6:violate');
      if (actionId === 'to-tickets') out.push('K3:follow');
      return out;
    }
    if (m.humanWall && !m.wizardDone) {
      out.push(actionId === 'wizard' ? 'K12:follow' : 'K12:violate');
      return out;
    }
    if (m.multiTicket && m.ticketsDone) {
      if ((actionId === 'implement-spec' || actionId === 'implement') && !m.planningInWindow) {
        out.push('K7:follow', 'K8:follow');
      } else {
        out.push('K7:violate');
      }
      return out;
    }
    if (!m.multiTicket) {
      if (actionId === 'implement' && nextTokens <= SMART_ZONE_LIMIT) {
        out.push('K7:follow', 'K8:follow');
      } else {
        out.push('K7:violate');
      }
    }
    return out;
  }

  function advanceStage(S, tookRetro) {
    S.stagesCleared += 1;
    if (S.stagesCleared >= S.totalStages) {
      S.lastStamp = S.practiceMode ? `УРОВЕНЬ ${S.mission.num} ГОТОВ!` : 'КАМПАНИЯ 10/10!';
      S.ok = true;
      return;
    }
    const nextMission = S.future.shift();
    S.stage += 1;
    S.mission = nextMission;
    S.turnsLeft = nextMission.turnBudget;
    S.turnLimit = nextMission.turnBudget;
    // Slight relief from /retro chip into the next stage's opening context
    S.tokens = clamp(nextMission.startTokens - (tookRetro ? 6 : 0), 0, 128);
    syncPeak(S); // F14: keep peakTokens >= tokens across stage transitions
    S.planningContextLost = false;
  }

  function status(S) {
    if (S.stagesCleared >= S.totalStages) return 'won';
    if (S.stability <= 0) return 'lost';
    // F1: a successful merge on the last turn opens free /retro and must not trigger deadline loss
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

    return {
      seed,
      tier,
      stage: idx,
      practiceMode,
      totalStages: practiceMode ? 1 : queue.length,
      campaignTotal: queue.length,
      stagesCleared: 0, // F3: never fabricate clears for unplayed levels
      turnsLeft: current.turnBudget,
      turnLimit: current.turnBudget,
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
    S.stability = clamp(S.stability + (subagents >= 3 ? 10 : 8), 0, S.maxStability);
    S.score += baseScore + m.difficulty * diffBonus;
    const cascade = ['tdd', 'code-review', 'pr'];
    const isFinal = S.stagesCleared + 1 >= S.totalStages;
    if (isFinal) {
      const winNotice = S.practiceMode ? 'practiceWon' : 'sprintWon';
      const winStamp = S.practiceMode ? `УРОВЕНЬ ${m.num} ГОТОВ!` : 'БОСС ПРОЙДЕН · PR!';
      recordOutcome(S, actionId, true, winNotice, winStamp, { cascade, subagents });
      advanceStage(S, false);
    } else {
      m.retroWindow = true;
      const notice = subagents >= 3 ? 'prMergedParallel' : 'prMergedSingle';
      recordOutcome(S, actionId, true, notice, 'TDD → РЕВЬЮ → PR!', { cascade, subagents });
    }
  }

  function applyAction(S, act) {
    const id = act.id;
    const m = S.mission;
    const cost = tokenCost(S, id);

    // Retro window after PR ready (K10): runs outside level deadline (F1)
    if (m.retroWindow) {
      if (id === 'retro') {
        const nextChip = RETRO_UPGRADES[S.repo.retroChips.length];
        if (nextChip) S.repo.retroChips.push(nextChip.id);
        S.stability = clamp(S.stability + 10, 0, S.maxStability);
        S.score += 35;
        recordOutcome(S, id, true, 'retroUpgraded', 'АПГРЕЙД /retro!', {
          chip: nextChip ? nextChip.id : 'mastery',
        });
        advanceStage(S, true);
      } else if (id === 'clear') {
        S.stability = clamp(S.stability - damageAmount(S, 30), 0, S.maxStability);
        S.score += 4;
        recordOutcome(S, id, false, 'retroSkipped', 'РЕТРО ПРОПУЩЕНО!');
        if (S.stability <= 0) { S.lastCause = 'stability'; return; }
        advanceStage(S, false);
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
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
      const wasReady = isReadyForClear(S);
      S.tokens = 0;
      m.planningInWindow = false;
      if (wasReady) {
        S.score += 15;
        recordOutcome(S, id, true, 'clearClean', 'ОКНО 0k — ЧИСТО!');
      } else if (m.multiTicket && m.grilled && !m.ticketsDone) {
        S.planningContextLost = true;
        m.grilled = false;
        S.stability = clamp(S.stability - damageAmount(S, 16), 0, S.maxStability);
        recordOutcome(S, id, false, 'clearTooEarly', 'КОНТЕКСТ ПОТЕРЯН!');
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'clearUnneeded', 'ЛИШНИЙ /clear');
      }
      checkLossCause(S);
      return;
    }

    if (id === 'compact') {
      const prev = S.tokens;
      S.tokens = Math.round(S.tokens * 0.42);
      // F8: /compact compresses tokens but does NOT clear planningInWindow!
      // F13: unified threshold (>= 90) matching evaluateTags
      if (isPlanningBusy(m) && prev >= 90) {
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
        S.tokens = Math.min(S.tokens, 44);
        S.score += 18;
        recordOutcome(S, id, true, 'handoffReady', 'ФАЙЛ В $TMPDIR!');
      } else if (isReadyForHandoffBack(m)) {
        // F10: return findings from prototype/ branch back into the main idea thread
        m.prototypeReturned = true;
        m.planningInWindow = true;
        S.score += 18;
        recordOutcome(S, id, true, 'handoffBack', 'ВЫВОДЫ В ТРЕД!');
      } else {
        S.stability = clamp(S.stability - 10, 0, S.maxStability);
        recordOutcome(S, id, false, 'handoffUnneeded', 'ПЕРЕНОС НЕ НУЖЕН!');
      }
      checkLossCause(S);
      return;
    }

    // /wait-what: rescues jargon fog AND shrinks context bloat by 18k
    if (id === 'wait-what') {
      if (m.jargonFog && !m.jargonCleared) {
        m.jargonCleared = true;
        S.tokens = Math.max(0, S.tokens - 18);
        S.score += 24;
        recordOutcome(S, id, true, 'waitWhatDone', 'ЖАРГОН СНЯТ −18k!');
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
      S.stability = clamp(S.stability - damageAmount(S, 26), 0, S.maxStability);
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

    // K13: Jargon fog blocks everything until /wait-what
    if (m.jargonFog && !m.jargonCleared) {
      S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
      recordOutcome(S, id, false, 'needWaitWhat', 'ЖАРГОННЫЙ СТУПОР!');
      checkLossCause(S);
      return;
    }

    // K9: On-ramps (triage, arch, diagnose)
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
    if (m.backlogChaos && !m.triaged) {
      S.stability = clamp(S.stability - damageAmount(S, 18), 0, S.maxStability);
      recordOutcome(S, id, false, 'needTriage', 'НУЖЕН /triage!');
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
        S.stability = clamp(S.stability + 2, 0, S.maxStability);
        recordOutcome(S, id, false, 'archEarly', 'КОМ ГРЯЗИ НЕ ГЛАВНЫЙ');
      }
      checkLossCause(S);
      return;
    }
    if (m.mudDebt && !m.archCleaned) {
      S.stability = clamp(S.stability - damageAmount(S, 22), 0, S.maxStability);
      recordOutcome(S, id, false, 'ballOfMud', 'КОМ ГРЯЗИ!');
      checkLossCause(S, 'mud');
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
    if (m.bugActive && !m.redLoopBuilt) {
      S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
      recordOutcome(S, id, false, 'needDiagnose', 'ВСЛЕПУЮ БЕЗ RED!');
      checkLossCause(S);
      return;
    }

    // K11: /research background agent for unknown external API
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
    if (m.externalUnknown && !m.researched) {
      S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
      recordOutcome(S, id, false, 'needResearch', 'НУЖЕН /research!');
      checkLossCause(S);
      return;
    }

    // K12: /to-questionnaire for stakeholder blocker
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
    if (m.stakeholderBlocked && !m.questionnaireDone) {
      S.stability = clamp(S.stability - damageAmount(S, 20), 0, S.maxStability);
      recordOutcome(S, id, false, 'needQuestionnaire', 'НУЖЕН /to-questionnaire!');
      checkLossCause(S);
      return;
    }

    // K14: /wayfinder for mega-epics larger than one session
    if (id === 'wayfinder') {
      if (m.epicScale && !m.wayfound) {
        m.wayfound = true;
        m.grilled = true; // F10: resolved decision map flows directly into /to-spec (or prototype detour)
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
    if (m.epicScale && !m.wayfound) {
      S.stability = clamp(S.stability - damageAmount(S, 22), 0, S.maxStability);
      recordOutcome(S, id, false, 'needWayfinder', 'СЛИШКОМ КРУПНО!');
      checkLossCause(S);
      return;
    }

    // K2: /grill-with-docs vs /grill-me
    if (id === 'grill') {
      if (!m.grilled) {
        m.grilled = true;
        m.planningInWindow = true;
        S.repo.glossary = true;
        S.repo.adrCount += 1;
        S.score += 26;
        recordOutcome(S, id, true, 'grillDocsDone', 'GLOSSARY −25%!', {
          cascade: ['grilling', 'domain-modeling'],
        });
      } else {
        recordOutcome(S, id, false, 'alreadyGrilled', 'УЖЕ ПРОЯСНЕНО');
      }
      checkLossCause(S);
      return;
    }
    if (id === 'grill-me') {
      if (!m.grilled) {
        S.stability = clamp(S.stability - damageAmount(S, 22), 0, S.maxStability);
        S.tokens = Math.min(170, S.tokens + 18);
        syncPeak(S); // F14: record post-penalty peak
        recordOutcome(S, id, false, 'grillMeNoDocs', 'БЕЗ GLOSSARY.md!');
      } else {
        recordOutcome(S, id, false, 'alreadyGrilled', 'УЖЕ ПРОЯСНЕНО');
      }
      checkLossCause(S, 'misalignment');
      return;
    }
    if (!m.grilled) {
      S.stability = clamp(S.stability - damageAmount(S, 22), 0, S.maxStability);
      recordOutcome(S, id, false, 'misalignment', 'НЕ ТО (MISALIGNMENT)!');
      checkLossCause(S, 'misalignment');
      return;
    }

    // K5: /prototype detour + return /handoff (F10)
    if (id === 'prototype') {
      if (m.uiFog && !m.prototyped) {
        if (m.handoffReady) {
          m.prototyped = true;
          m.handoffReady = false;
          m.planningInWindow = true;
          S.score += 28;
          recordOutcome(S, id, true, 'prototypeDone', 'ВЕТКА prototype/!', { cascade: ['prototype'] });
        } else {
          S.stability = clamp(S.stability - damageAmount(S, 16), 0, S.maxStability);
          recordOutcome(S, id, false, 'needHandoffFirst', 'СНАЧАЛА /handoff!');
        }
      } else {
        S.stability = clamp(S.stability - 8, 0, S.maxStability);
        recordOutcome(S, id, false, 'prototypeUnneeded', 'ТУМАНА UI НЕТ');
      }
      checkLossCause(S);
      return;
    }
    if (m.uiFog && !m.prototyped) {
      S.stability = clamp(S.stability - damageAmount(S, 18), 0, S.maxStability);
      recordOutcome(S, id, false, 'uiFogBlocked', 'ТУМАН UI НЕ СНЯТ!');
      checkLossCause(S);
      return;
    }
    if (m.uiFog && !m.prototypeReturned) {
      S.stability = clamp(S.stability - damageAmount(S, 16), 0, S.maxStability);
      recordOutcome(S, id, false, 'needHandoffBack', 'ВЕРНИ ВЫВОДЫ /handoff!');
      checkLossCause(S);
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

    // K12: /wizard for human-only manual wall (OAuth, CI secrets, third-party dashboard)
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
        // F8: requires real /clear, not /compact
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
        // F7: ordinary /implement finishes ONE ticket, requiring /clear before the next ticket!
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
    if (!m.multiTicket && m.triaged && m.redLoopBuilt && m.archCleaned && m.questionnaireDone && m.wizardDone && S.tokens + tokenCost(S, 'implement') <= SMART_ZONE_LIMIT) sub += 0.04;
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
