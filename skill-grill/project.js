// Persistent project records carry keys and references. Reading the journal never
// turns a reference into a Stack block. Branches and sessions are independent.
import { recordReceipt } from './receipts.js';
import { recordGraph } from './build-graph.js';
import { recordActOne } from './act-one.js';
import { t } from './i18n/index.js';

export const checkoutSamples = {triage:6, diagnose:14};

export function projectSavings(S,id) {
  if (!S.project) return 0;
  const stage = S.mission.num;
  if (stage === 8 && id === 'grill' && S.project.billing?.history === 'archive') return 6;
  if (stage !== {triage:2,diagnose:3}[id] || S.project.checkoutSample !== id) return 0;
  return checkoutSamples[id];
}

const stateKeys = {
  'ready-for-agent':'journalReady', 'needs-triage':'journalTriage', 'needs-info':'journalInfo',
  grouped:'journalGrouped', investigating:'journalInvestigating', blocked:'journalBlocked',
  done:'journalDone',closed:'journalClosed',deferred:'journalDeferred',
};
const statusKeys = { 'ready-for-agent':'authReady', proposed:'projectProposed', agreed:'projectAgreed', implemented:'projectImplemented', verified:'projectVerified' };
const authorKeys = { irina:'surveyIrina', platform:'inboxPlatform', team:'projectTeam', lena:'speaker_lena', bot:'speaker_bot', denis:'speaker_denis', matt:'speaker_matt', helper:'projectHelper' };

export function appendMaterial(S, mission, item) {
  const { materials } = S.project;
  const task = mission.scenarioId;
  const prior = materials.filter(x => x.task === task && x.name === item.name);
  const version = prior.length + 1;
  const record = {
    id: `${task}/${item.name}@${version}`, task, stage: mission.num, version,
    author:'bot', location:'history', checks:[], limits:[], ...item,
  };
  materials.push(record);
  return record;
}

export function enterProject(S) {
  const m = S.mission;
  if (!S.project) {
    S.project = { materials:[], scenes:[], seen:[] };
    // A campaign starting after the board meeting needs its decision, but
    // no invented player moves, scores or proof of earlier implementations.
    if (S.campaignStart > 5) {
      const approval = appendMaterial(S,m,{name:'PILOT', author:'lena', status:'agreed', detailKey:'pitchApproved'});
      S.project.pilot = {id:approval.id,board:'limited'};
    }
  }
  if (m.num === 6 && S.project.pilot?.board === 'pending') {
    S.project.pilot.board = 'limited';
    appendMaterial(S,m,{name:'PILOT',author:'lena',status:'agreed',source:S.project.pilot.id,detailKey:'pitchApproved'});
  }
  const textKey = {
    'pay-nightshift-pack':'receiptBrief',
    'auth-middleware-debt':'authBrief', 'db-zero-downtime-map':'billGoal',
    'ana-oauth-wall':'surveyBrief', 'lena-pitch-offrepo':'pitchBrief', 'cart-oneclick-ui':'couponBrief',
  }[m.scenarioId];
  if (textKey) m.intro.textKey = textKey;
  const checkout = m.scenarioId === 'pay-checkout-setup';
  const brief = appendMaterial(S, m, {
    name:'brief', author: checkout ? 'lena' : 'team', location:'link', status:'proposed',
    detailKey: checkout ? 'projectBrief' : m.intro?.textKey || m.titleKey,
    tokensK: m.startStack.filter(b => b.kind === 'task').reduce((sum,b) => sum + b.tokensK, 0),
  });
  m.briefId = brief.id;
  for (const source of m.sources || []) {
    appendMaterial(S,m,{ name:source.id, author:'team', location:'link', status:'proposed',
      detailKey:source.labelKey, tokensK:source.tokensK, source:brief.id });
  }
  if (m.scenarioId === 'wh-flaky-bug') {
    Object.assign(brief, {author:'lena',detailKey:'raceBrief'});
    appendMaterial(S,m,{name:'HOOKS-203',location:'tracker',status:'proposed',author:'lena',
      state:'investigating',source:brief.id,detailKey:'raceBrief'});
  }
  if (m.scenarioId === 'pay-nightshift-pack') {
    brief.author = 'lena';
    m.publishPr = true;
    archiveScene(S,'next-friday',[
      {author:'lena',key:'receiptBrief'},{author:'denis',key:'receiptDelay'},
      {author:'lena',key:'receiptNo'},{author:'denis',key:'receiptAsking'},
    ]);
  }
  if (m.scenarioId==='pay-friday-boss') {
    archiveScene(S,'release-plans',['lena','denis','matt','bot','irina'].map((author,i)=>({
      author,key:['relLena','relDenis','relMatt','relBot','relIrina'][i],
    })));
  }
  if (m.num === 2) S.shelf.ticketsTotal = 1;
  if (m.scenarioId === 'wh-storm-triage') {
    const archive = S.project.materials.findLast(x=>x.name===m.sources[0].id);
    Object.assign(archive,{state:'needs-triage',detailKey:'inboxExamples'});
    appendMaterial(S,m,{name:'HOOKS-201',location:'tracker',status:'agreed',author:'platform',
      state:'ready-for-agent',source:brief.id,detailKey:'inboxQueue'});
    archiveScene(S,'hooks-mail',[{author:'denis',key:'inboxBugs'},{author:'bot',key:'inboxMail'}]);
  }
  for (const block of S.stack) if (block.kind === 'task') block.materialId = brief.id;
}

// A scene may be archived on skip. Only a witnessed setup permits a callback.
export function archiveScene(S, id, lines, { shown = false, requires, stage = S.mission.num } = {}) {
  const project = S.project;
  if (!project || (requires && !project.seen.includes(requires))) return false;
  if (!project.scenes.some(scene => scene.id === id)) {
    project.scenes.push({id, stage, lines});
  }
  if (!shown || project.seen.includes(id)) return false;
  project.seen.push(id);
  return true;
}

export function recordProjectMove(S, m, id, target, reviewChoice) {
  const failedIntegration = m.receipt && id==='implement-spec' && S.lastNotice==='reviewFixDeadline';
  if ((!S.ok && !failedIntegration) || S.rolledBack || !m.briefId || S.lastNotice === 'tddSeamsIntercepted') return;
  const checkout = m.scenarioId === 'pay-checkout-setup';
  const latest = name => S.project.materials.findLast(x => x.task === m.scenarioId && x.name === name);
  const add = (name, location, status, detailKey, fields = {}) =>
    appendMaterial(S,m,{ name, location, status, detailKey, source:m.briefId, ...fields });
  if (id === 'subagent') {
    const source = m.sources?.find(x => target === x.id+'@'+x.version);
    if (source) {
      add('analysis','history','proposed',source.findingKey,{
        author:'helper',read:source.labelKey,result:'projectStack',source:latest(source.id)?.id || m.briefId,
        action:id,target,sourceVersion:source.version,
      });
      return;
    }
  }
  if (recordReceipt(m,id,target,{add,latest,stack:S.stack})) return;
  if (recordGraph(m,id,target,{add,latest,failedIntegration,scene:(name,lines)=>archiveScene(S,name,lines,{stage:m.num})})) return;
  if (m.release) return;
  if (recordActOne(m,id,{add, latest, target, review:reviewChoice, stack:S.stack, scene:(name,lines) => archiveScene(S,name,lines,{stage:m.num})})) return;
  const review = {
    'auth-passkey-setup':'reviewPasskey','cart-promo-setup':'reviewPromo',
  }[m.scenarioId] || 'projectCompareCode';
  const internal = {
    triage:m.sources?.[0]?.findingKey, arch:({
      'db-legacy-monolith':'auditDatabase','cart-spaghetti-debt':'auditBasket',
      'pay-legacy-billing-debt-rare':'auditBilling','wh-retry-spaghetti-debt-rare':'auditRetries',
      'ana-metrics-spaghetti-debt-rare':'auditMetrics',
    })[m.scenarioId] || 'projectDependency',
    research:({
      'cart-friday-boss':'auditLoad','wh-friday-boss':'auditDelivery',
      'auth-friday-boss-rare':'auditIdentity','db-friday-boss-rare':'auditQueries',
    })[m.scenarioId] || 'projectResearch', wayfinder:({
      'pay-multicurrency-map':'billCountries','auth-multitenant-map':'billCookies',
      'cart-marketplace-map-rare':'billSeller','wh-federation-map-rare':'billRegions',
    })[m.scenarioId] || 'projectDependency',
    implement:review, 'implement-spec':'projectBuilt',
    review_fix:review,
  }[id];
  if (internal) {
    const read = id === 'triage' ? m.sources[0].labelKey :
      id === 'research' && m.num === 10 ? m.startStack.find(x=>x.kind==='logs')?.msgKey || m.titleKey : m.titleKey;
    const result = id === 'triage' ? 'projectTracker' : m.offRepo ? 'projectStack' : 'shelfTitle';
    add('analysis','history','proposed',internal, {author:'helper', read, result, action:id,
      source: id === 'triage' ? m.sources[0].id + '@' + m.sources[0].version : latest('SPEC.md')?.id || m.briefId});
  }
  if (id === 'setup') add('docs/agents/', 'repo', 'implemented', 'projectSetup');
  if (id === 'grill' && !m.definition && !m.auth && m.grillSource === 'shelf' && m.scenarioId !== 'cart-oneclick-ui') {
    const author = checkout ? 'lena' : 'team';
    add('GLOSSARY.md','repo','agreed', checkout ? 'projectTerms' : m.titleKey, {author});
    const decision = add(checkout ? 'ADR-001' : 'ADR','repo','agreed', checkout ? 'projectCheckout' : m.titleKey, {author});
    if (checkout) archiveScene(S,'checkout-decision',[
      {author:'bot',key:'payQ_'+(target || 'activation')},
      ...(target && target !== 'activation' ? [{author:'matt',key:'payRefocus'}, {author:'bot',key:'payQ_activation'}] : []),
      {author,key:'payAnswer'}, {author:'bot', key:decision.detailKey}
    ]);
  }
  if (id === 'to-spec' && m.specDone && !m.cart?.spec) {
    add('SPEC.md','repo','agreed', checkout ? 'projectSpec' : m.titleKey, {
      source: latest(checkout ? 'ADR-001' : 'ADR')?.id || m.briefId,
      limits: m.noisySpec ? ['noisySpecPill'] : [],
    });
  }
  if (id === 'to-tickets' && m.ticketsDone) {
    add('TICKETS','tracker','proposed', m.titleKey, {source:latest('SPEC.md')?.id || m.briefId});
  }
  if (['implement','implement-spec','review_fix','diagnose'].includes(id) && !m.pendingReviewChoice) {
    const built = add('branch','history','implemented', m.titleKey, {source:latest('TICKETS')?.id || m.briefId});
    if (S.lastCascade?.includes('code-review') && S.lastCascade.includes('tdd')) {
      add('review','history','verified',m.titleKey,{source:built.id, checks:['/tdd','/code-review']});
    }
  }
}

export function projectView(S, loc) {
  const authorName = id => t(loc,authorKeys[id] || 'projectTeam');
  const materials = S.project.materials.map(item => ({
    ...item, authorName:authorName(item.author), title:t(loc, `sc_${item.task}_title`),
    label: item.name === 'analysis' ? t(loc,'projectIncluded') : item.name.endsWith('/source') ? t(loc,'projectEvidence') : ({ diagnosis:t(loc,'raceTrace'), brief:t(loc,'projectBriefLabel'), branch:t(loc,'projectBranch'), review:t(loc,'projectReview') })[item.name] || item.name,
    ...(stateKeys[item.state] && {stateLabel:t(loc,stateKeys[item.state])}),
    statusLabel:t(loc,statusKeys[item.status]), detail:item.read ? t(loc,'projectReceipt',{
      who:authorName(item.author),read:t(loc,item.read),result:t(loc,item.detailKey),where:t(loc,item.result)
    }) : t(loc,item.detailKey,item.params),
    ...(item.name === 'DEMO' && {checks:item.checks.map(scene=>t(loc,'relScene_'+scene))}),
    ...(item.name === 'PILOT' && item.status === 'proposed' && {
      checks:item.checks.map(key => t(loc,'pitchCheck_'+key)),
    }),
    ...(item.name === 'SPEC.md' && item.invalidPolicy === 'keep' && {
      detail:[...new Set([item.rule,item.detailKey,'couponInvalidRule'])].map(key => t(loc,key)).join(' · '),
    }),
    ...(item.name === 'handoff.md' && item.parts && item.task === 'cart-oneclick-ui' && {
      detail:[t(loc,item.detailKey),...item.parts.map(part => t(loc,'kit_'+part))].join(' · '),
    }),
    ...(item.name === 'SPEC.md' && item.answers && item.task === 'db-zero-downtime-map' && {
      detail:[item.detailKey,...item.answers].map(key => t(loc,key)).join(' · '),
    }),
    limits:item.limits.map(key => t(loc,key)),
  }));
  const scenes = S.project.scenes.map(scene => ({
    ...scene, lines:scene.lines.map(line => ({speaker:authorName(line.author),text:t(loc,line.key,line.params)})),
  }));
  return {materials, scenes,...(S.mission.release && {readiness:readiness(S,materials,loc)}),...(S.project.churn && {churn:S.project.churn}),...(S.project.access && {access:S.project.access})};
}

// Evidence from earlier versions stays inspectable. A new release check
// must cite the version it ran against, including on a repeat campaign.
function readiness(S,materials,loc) {
  const tasks=['pay-checkout-setup','wh-storm-triage','wh-flaky-bug','cart-oneclick-ui',
    'lena-pitch-offrepo','auth-middleware-debt','db-zero-downtime-map','ana-oauth-wall','pay-nightshift-pack'];
  return tasks.map((task,i)=>{
    const stage=i+1;
    const records=materials.filter(x=>x.name==='PILOT' ? stage===5 : x.task===task && x.location!=='link');
    const policy=stage===6 && S.project.access?.policy;
    const candidate=S.mission.release?.candidate;
    return {stage,title:t(loc,'rel_'+stage),records,
      ...(records.length && candidate?.verifiedStages.includes(stage) && {checkedOn:candidate.version}),
      ...(policy && {policy,limit:t(loc,policy==='local'?'relLocal':'relShared')})};
  });
}
