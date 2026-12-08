// «Кодекс скиллов» (Field Guide), дерево 5 границ фазы и персональный «План на завтра».
// Pure ES module (no DOM). Synchronized with design/knowledge.json (K1–K16) and research/03-upstream-skills-drift.md.

export const CODEX_CATEGORIES = [
  { id: 'flow', label: 'Поток идеи и плана' },
  { id: 'build', label: 'Сборка и проверка' },
  { id: 'diag', label: 'Диагностика и долг' },
  { id: 'boundary', label: 'Границы фазы' },
];

const CAT_LABELS = Object.fromEntries(CODEX_CATEGORIES.map((c) => [c.id, c.label]));

// Complete Field Guide: all skills from design/knowledge.json + all 5 phase boundaries (25 cards).
export const SKILL_CODEX = [
  // --- Поток идеи и плана (flow) ---
  {
    id: 'setup',
    cmd: '/setup-matt-pocock-skills',
    title: 'Настройка трекера и правил репо',
    category: 'flow',
    categoryLabel: CAT_LABELS.flow,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K1'],
    symptom: 'Новое репо, а трекерные скиллы (/to-spec, /to-tickets, /triage, /wayfinder) не знают, куда писать.',
    shelfEffect: 'Один раз кладёт docs/agents и правила трекера на Полку репо на весь проект.',
    promptExample: '/setup-matt-pocock-skills — подключи GitHub Issues и настрой метку ready-for-agent.',
    avoidWhen: 'Повторно в уже настроенном репо или ради нетрекерных скиллов (/wait-what, /diagnosing-bugs).',
  },
  {
    id: 'grill',
    cmd: '/grill-with-docs',
    title: 'Прожарка идеи + словарь и ADR',
    category: 'flow',
    categoryLabel: CAT_LABELS.flow,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K2'],
    symptom: 'Задача звучит размыто, термины плавают, и агент может уехать не туда.',
    shelfEffect: 'Кладёт GLOSSARY.md и ADR на Полку репо — меньше шума, токенов и возвратов ревью.',
    promptExample: '/grill-with-docs — разбери требования новой фичи, сними спорные углы и обнови GLOSSARY.md.',
    avoidWhen: 'Если внешний API ещё не изучен (сначала /research) или задача уже чётко прожарена.',
  },
  {
    id: 'grill-me',
    cmd: '/grill-me',
    title: 'Быстрая прожарка без сохранения в репо',
    category: 'flow',
    categoryLabel: CAT_LABELS.flow,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K2'],
    symptom: 'Нужно быстро прояснить идею или поспорить о деталях, экономя время прямо сейчас.',
    shelfEffect: 'Ничего не кладёт на Полку — итоги живут только в Стеке и исчезнут после /clear.',
    promptExample: '/grill-me — прожарь мою идею по лимитам вебхуков, пока без правки доков.',
    avoidWhen: 'В рабочем репо надолго: без GLOSSARY.md и ADR следующие сессии снова потеряют термины.',
  },
  {
    id: 'prototype',
    cmd: '/prototype',
    title: 'Выбросной макет UI или стейт-логики',
    category: 'flow',
    categoryLabel: CAT_LABELS.flow,
    modelInvoked: true,
    requiresSetup: false,
    knowledgeIds: ['K5', 'K8'],
    symptom: 'Спорный интерфейс или сложную машину состояний невозможно проверить на словах.',
    shelfEffect: 'Создаёт одноразовую ветку prototype/ в отдельном каталоге (через /handoff), не засоряя main.',
    promptExample: '/prototype — проверь стейт выдвижной корзины со скидками на выбросной ветке.',
    avoidWhen: 'Когда поведение уже очевидно или когда пытаешься тащить черновик прототипа прямо в main.',
  },
  {
    id: 'to-spec',
    cmd: '/to-spec',
    title: 'Спека и швы тестирования',
    category: 'flow',
    categoryLabel: CAT_LABELS.flow,
    modelInvoked: false,
    requiresSetup: true,
    knowledgeIds: ['K6'],
    symptom: 'Идея уже прожарена в этом окне, пора зафиксировать границы, контракты и швы тестов.',
    shelfEffect: 'Записывает SPEC.md на Полку репо (переживает /clear) без повторного интервью.',
    promptExample: '/to-spec — собери спеку по нашему обсуждению и выдели самые высокие швы для тестов.',
    avoidWhen: 'До снятия тумана (/grill-with-docs, /prototype) или для мелкого одиночного фикса.',
  },
  {
    id: 'to-tickets',
    cmd: '/to-tickets',
    title: 'Граф вертикальных срезов',
    category: 'flow',
    categoryLabel: CAT_LABELS.flow,
    modelInvoked: false,
    requiresSetup: true,
    knowledgeIds: ['K6'],
    symptom: 'Спека на Полке слишком велика для одной сессии — нужны независимые срезы в трекере.',
    shelfEffect: 'Кладёт граф тикетов с блокирующими рёбрами и меткой ready-for-agent на Полку.',
    promptExample: '/to-tickets — нарежь SPEC.md на вертикальные tracer-bullet тикеты с зависимостями.',
    avoidWhen: 'Без готовой SPEC.md — либо если тикеты из /to-tickets потом снова прогонять через /triage.',
  },
  {
    id: 'wayfinder',
    cmd: '/wayfinder',
    title: 'Многосессионная карта развилок',
    category: 'flow',
    categoryLabel: CAT_LABELS.flow,
    modelInvoked: false,
    requiresSetup: true,
    knowledgeIds: ['K14'],
    symptom: 'Эпик не влезает в одну сессию ~100k и распадается на несколько сцепленных развилок.',
    shelfEffect: 'Сессия 1 кладёт wayfinder:map на Полку и стоп; дальше по 1 развилке за чистую /clear-сессию.',
    promptExample: '/wayfinder — составь карту развилок переезда биллинга без простоя и остановись.',
    avoidWhen: 'Для очерченной фичи — и никогда не закрывай больше одной развилки за одну сессию.',
  },
  {
    id: 'questionnaire',
    cmd: '/to-questionnaire',
    title: 'Анкета стейкхолдеру',
    category: 'flow',
    categoryLabel: CAT_LABELS.flow,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K12'],
    symptom: 'Ключевое решение знает юрист, продакт или партнёр — агент не должен гадать за них.',
    shelfEffect: 'Пишет to-questionnaire.md; асинхронные ответы потом несут в /grill-with-docs или /to-spec.',
    promptExample: '/to-questionnaire — подготовь короткий список вопросов финмониторингу по порогам KYC.',
    avoidWhen: 'Когда ответ уже есть в коде или документации и его можно выяснить самостоятельно.',
  },

  // --- Сборка и проверка (build) ---
  {
    id: 'implement',
    cmd: '/implement',
    title: 'Поштучная сборка по тикету',
    category: 'build',
    categoryLabel: CAT_LABELS.build,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K7'],
    symptom: 'Готова одиночная задача или один тикет из графа — пора собирать в Ночной смене.',
    shelfEffect: 'Реализует срез через /tdd и /code-review; между разными тикетами обязателен /clear.',
    promptExample: '/implement #42 — реализуй тикет по согласованным швам спеки.',
    avoidWhen: 'Без прожарки смысла или подряд на второй тикет без /clear между сессиями.',
  },
  {
    id: 'implement-spec',
    cmd: '/implement-spec',
    title: 'Параллельный веер субагентов',
    category: 'build',
    categoryLabel: CAT_LABELS.build,
    modelInvoked: false,
    requiresSetup: true,
    knowledgeIds: ['K7'],
    symptom: 'На Полке готовы SPEC.md, GLOSSARY.md и граф тикетов — хочется собрать весь фронт быстрее.',
    shelfEffect: 'Ведёт сборку через свежих субагентов на integration-ветке; /clear родителя не обязателен.',
    promptExample: '/implement-spec — раздай тикеты из SPEC.md субагентам на integration-ветке.',
    avoidWhen: 'На одиночной задаче без тикетов либо когда спека мутная и без GLOSSARY.md.',
  },
  {
    id: 'tdd',
    cmd: '/tdd',
    title: 'Тесты по швам (Red → Green)',
    category: 'build',
    categoryLabel: CAT_LABELS.build,
    modelInvoked: true,
    requiresSetup: false,
    knowledgeIds: ['K8'],
    symptom: 'Агент пишет реализацию вслепую без проверяемого красного теста на высоком шве.',
    shelfEffect: 'Закрепляет поведение тестами по швам спеки, отсекая регрессии до ревью.',
    promptExample: '/tdd — начни с падающего теста на шве расчёта скидок, потом пиши реализацию.',
    avoidWhen: 'При одноразовом визуальном прототипе на выбросной ветке prototype/.',
  },
  {
    id: 'code-review',
    cmd: '/code-review',
    title: 'Двойное ревью [Standards | Spec]',
    category: 'build',
    categoryLabel: CAT_LABELS.build,
    modelInvoked: true,
    requiresSetup: true,
    knowledgeIds: ['K8'],
    symptom: 'Код собран, но нужно независимо сверить его со стандартами репо и краевыми случаями спеки.',
    shelfEffect: 'Два субагента проверяют Standards и Spec до слияния, ловя промахи Зоны риска.',
    promptExample: '/code-review — проверь текущую ветку по Standards и SPEC.md до открытия PR.',
    avoidWhen: 'Не пропускай замечания молча — либо чини дефект, либо осознанно фиксируй компромисс.',
  },
  {
    id: 'pr',
    cmd: '/pr',
    title: 'Оформление Pull Request',
    category: 'build',
    categoryLabel: CAT_LABELS.build,
    modelInvoked: true,
    requiresSetup: false,
    knowledgeIds: ['K8'],
    symptom: 'Ветка прошла тесты и ревью, и работу действительно пора публиковать как PR.',
    shelfEffect: 'Оформляет чистый PR с контекстом изменений и проверками — срабатывает только при публикации PR.',
    promptExample: '/pr — открой draft PR по ветке с кратким описанием швов и проверок.',
    avoidWhen: 'На локальных правках или коммитах в ветку, где PR вообще не открывается.',
  },
  {
    id: 'retro',
    cmd: '/retro',
    title: 'Улучшение среды агента',
    category: 'build',
    categoryLabel: CAT_LABELS.build,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K10'],
    symptom: 'В сессии всплыли баги, лишний шум или сбои ревью — пора починить среду, а не промпт.',
    shelfEffect: 'До /clear разбирает живую сессию (лучший выбор); после /clear всё равно читает лог сессии.',
    promptExample: '/retro — разбери эту сессию и предложи правки в AGENTS.md, линтеры или тесты.',
    avoidWhen: 'Не бросай разбор навсегда после /clear — просто укажи /retro на лог прошлой сессии.',
  },

  // --- Диагностика и долг (diag) ---
  {
    id: 'triage',
    cmd: '/triage',
    title: 'Разбор чужого завала issue',
    category: 'diag',
    categoryLabel: CAT_LABELS.diag,
    modelInvoked: false,
    requiresSetup: true,
    knowledgeIds: ['K9'],
    symptom: 'В трекер накидали сырых баг-репортов и дублей без шагов воспроизведения и критериев.',
    shelfEffect: 'Переводит чужие входящие issue через машину состояний до метки ready-for-agent.',
    promptExample: '/triage — разбери входящие задачи по вебхукам и отбери готовые для агента.',
    avoidWhen: 'На тикетах, которые уже создал /to-tickets — они сразу готовы к сборке.',
  },
  {
    id: 'diagnose',
    cmd: '/diagnosing-bugs',
    title: 'Полный цикл фикса бага в одном окне',
    category: 'diag',
    categoryLabel: CAT_LABELS.diag,
    modelInvoked: true,
    requiresSetup: false,
    knowledgeIds: ['K8', 'K15'],
    symptom: 'Плавающий баг в проде падает случайно, а локально всё зелёное — гадать вслепую опасно.',
    shelfEffect: 'Ведёт баг целиком: Red-цикл → минимизация → гипотеза → фикс + регрессионный тест → /retro.',
    promptExample: '/diagnosing-bugs — воспроизведи вылет сессии, минимизируй, почини и закрой тестом.',
    avoidWhen: 'Не нажимай /clear между диагностикой и фиксом — иначе выкинешь первоисточник сбоя.',
  },
  {
    id: 'arch',
    cmd: '/improve-codebase-architecture',
    title: 'Обзор архитектуры (Deep Modules)',
    category: 'diag',
    categoryLabel: CAT_LABELS.diag,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K16'],
    symptom: 'Модуль превратился в «ком грязи» из мелких обёрток и каждый шаг жжёт лишние токены.',
    shelfEffect: 'Это обзор, не лечение: кладёт HTML-отчёт кандидатов; выбранную идею несут в /grill-with-docs.',
    promptExample: '/improve-codebase-architecture — найди кандидатов на углубление в слое биллинга.',
    avoidWhen: 'Не жди, что один обзор сам вылечит долг — доведи выбранного кандидата через основной поток.',
  },
  {
    id: 'research',
    cmd: '/research',
    title: 'Фоновая разведка внешнего API',
    category: 'diag',
    categoryLabel: CAT_LABELS.diag,
    modelInvoked: true,
    requiresSetup: false,
    knowledgeIds: ['K8', 'K11'],
    symptom: 'Нужно разобраться в незнакомом SDK или протоколе, не забивая главное окно сырой докой.',
    shelfEffect: 'Фоновый субагент кладёт цитируемый research.md на Полку за минимальные ~8k в Стеке.',
    promptExample: '/research — изучи подписи Ed25519 у провайдера и собери ссылки в research.md.',
    avoidWhen: 'Когда документация уже известна или ответ лежит прямо в локальном коде репо.',
  },
  {
    id: 'wizard',
    cmd: '/wizard',
    title: 'Интерактивный мастер для ручных шагов',
    category: 'diag',
    categoryLabel: CAT_LABELS.diag,
    modelInvoked: true,
    requiresSetup: false,
    knowledgeIds: ['K8', 'K12'],
    symptom: 'Агент упёрся в шаг, который может сделать только человек: OAuth, CI-секреты, консоль.',
    shelfEffect: 'Генерирует wizard.sh, который пошагово проводит человека и пишет секреты в .env/CI.',
    promptExample: '/wizard — сделай интерактивный скрипт настройки OAuth-ключей и секретов CI.',
    avoidWhen: 'Для команд, которые агент способен выполнить сам в терминале.',
  },
  {
    id: 'wait-what',
    cmd: '/wait-what',
    title: 'Простой пересказ жаргона',
    category: 'diag',
    categoryLabel: CAT_LABELS.diag,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K13'],
    symptom: 'Агент посыпал заумью («полиморфный фасад-гидратор») и потерял ясность речи.',
    shelfEffect: 'Переводит блок простым языком по GLOSSARY.md (+6k в Стек, НЕ сжимает окно, без /setup).',
    promptExample: '/wait-what — перескажи последний план простыми словами с опорой на GLOSSARY.md.',
    avoidWhen: 'Не используй вместо /compact для экономии токенов — пересказ добавляет сообщение в Стек.',
  },

  // --- Границы фазы (boundary) ---
  {
    id: 'continue',
    cmd: 'Continue',
    title: '1. Продолжить в этом же окне',
    category: 'boundary',
    categoryLabel: CAT_LABELS.boundary,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K3', 'K4'],
    symptom: 'Нужен первоисточник обсуждения (например, после /grill-with-docs перед /to-spec) и Стек ≤ 100k.',
    shelfEffect: 'Сохраняет живой первоисточник без потерь и без лишнего пересказа.',
    promptExample: 'Просто отправляй следующую команду (/to-spec, /to-tickets) в том же окне.',
    avoidWhen: 'Когда Стек лезет выше 145k в «Тактический торнадо» или артефакты уже на Полке перед сборкой.',
  },
  {
    id: 'clear',
    cmd: '/clear',
    title: '2. Очистить Контекст Бота в 0k',
    category: 'boundary',
    categoryLabel: CAT_LABELS.boundary,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K3', 'K4'],
    symptom: 'Артефакты (SPEC, TICKETS, wayfinder:map) уже на Полке, или закрыт тикет перед следующим /implement.',
    shelfEffect: 'Смывает временный Стек в 0k; всё, что лежит на Полке репо, остаётся нетронутым.',
    promptExample: '/clear',
    avoidWhen: 'Посреди незавершённой фазы (до /to-spec, между диагностикой и фиксом бага, после /grill-me).',
  },
  {
    id: 'handoff',
    cmd: '/handoff',
    title: '3. Файл передачи через $TMPDIR',
    category: 'boundary',
    categoryLabel: CAT_LABELS.boundary,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K4', 'K5'],
    symptom: 'Смена харнеса, переход в новый каталог/репо (включая /prototype), передача коллеге или форк фазы.',
    shelfEffect: 'Упаковывает точный контекст в файл передачи в $TMPDIR для чистой сессии в другом месте.',
    promptExample: '/handoff — собери передачу для отдельного каталога прототипа корзины.',
    avoidWhen: 'Ради обычной смены git-ветки или внутри того же каталога без нового контекста.',
  },
  {
    id: 'subagent',
    cmd: 'Subagent',
    title: '4. Изолированный субагент в свежем окне',
    category: 'boundary',
    categoryLabel: CAT_LABELS.boundary,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K4'],
    symptom: 'Нужно переварить тяжёлые логи, проверить репо или провести авторевью без засорения главного Стека.',
    shelfEffect: 'Выполняет узкую задачу в свежем окне и возвращает в Стек короткую выжимку (+4k).',
    promptExample: 'Запусти субагент для независимого ревью ветки и верни только список дефектов.',
    avoidWhen: 'Когда главный Стек и так чистый и нужен диалог с пользователем, а не фоновая проверка.',
  },
  {
    id: 'compact',
    cmd: '/compact',
    title: '5. Крайняя мера: сжать Стек в пересказ',
    category: 'boundary',
    categoryLabel: CAT_LABELS.boundary,
    modelInvoked: false,
    requiresSetup: false,
    knowledgeIds: ['K3', 'K4'],
    symptom: 'Фаза ещё не закрыта (нельзя /clear), но Контекст Бота уже подбирается к порогу 145k.',
    shelfEffect: 'Сплющивает Стек в «Сжатый пересказ» — спасает от торнадо, но снижает точность и повышает риск ревью.',
    promptExample: '/compact — сохрани ограничения спеки, имена модулей и открытые вопросы.',
    avoidWhen: 'По умолчанию в Умной зоне или когда артефакты уже на Полке и можно сделать чистый /clear.',
  },
];

// One-page structured cheat sheet of the 5 phase boundaries (exact top-down order).
export const PHASE_BOUNDARY_TREE = [
  {
    order: 1,
    id: 'continue',
    cmd: 'Continue',
    title: 'Продолжить в этом же окне',
    question: 'Нужен первоисточник обсуждения и Стек держится в Умной зоне?',
    whenYes: 'Играй следующий скилл прямо здесь (например, /grill-with-docs → /to-spec → /to-tickets).',
    tradeoff: 'Ноль потерь точности, но Стек продолжает расти.',
  },
  {
    order: 2,
    id: 'clear',
    cmd: '/clear',
    title: 'Очистить Контекст Бота в 0k',
    question: 'Текущий контекст одноразовый, а всё важное уже лежит на Полке репо?',
    whenYes: 'Смывай Стек в 0k перед /implement, между тикетами и между развилками /wayfinder.',
    tradeoff: 'Всё несохранённое на Полку (включая /grill-me) исчезнет.',
  },
  {
    order: 3,
    id: 'handoff',
    cmd: '/handoff',
    title: 'Передача файла в $TMPDIR',
    question: 'Меняешь харнес, каталог/репо (включая /prototype), отдаёшь коллеге или форкаешь фазу?',
    whenYes: 'Пиши файл передачи и стартуй чистую сессию в новом месте (и верни выводы обратно).',
    tradeoff: 'Исчерпывающий список из 4 поводов — не для обычной смены ветки.',
  },
  {
    order: 4,
    id: 'subagent',
    cmd: 'Subagent',
    title: 'Вынести узкую задачу в субагент',
    question: 'Задача автономна (авторевью, разбор тяжёлых логов, разведка) и не требует диалога?',
    whenYes: 'Отдай её субагенту со свежим окном — в Стек вернётся короткая выжимка (+4k).',
    tradeoff: 'Теряет нюансы главного чата, но бережёт Умную зону.',
  },
  {
    order: 5,
    id: 'compact',
    cmd: '/compact',
    title: 'Сжать Стек в пересказ (последний вариант)',
    question: 'Фаза ещё не закрыта, но Стек вот-вот пробьёт 145k в «Тактический торнадо»?',
    whenYes: 'Сожми хвост на ближайшей границе фазы, чтобы дойти до сохранения на Полку.',
    tradeoff: 'Превращает первоисточник в мутный пересказ — растёт риск возврата /code-review.',
  },
];

export const SKILL_FLAVOR = {
  setup: 'Одноразовый ритуал. Без него трекерные скиллы делают вид, что не узнают тебя.',
  grill: 'Выбить из продакта правду и прибить гвоздями к GLOSSARY.md.',
  'grill-me': 'Быстрая прожарка в голове. Сгорит при /clear, зато на час дешевле — как совет в коридоре.',
  'to-spec': 'Зафиксировать швы в камне, пока Бот ещё помнит, о чём вообще был разговор.',
  'to-tickets': 'Нарезать слона на вертикальные стейки, чтобы субагенты не подавились.',
  implement: 'Собрать один срез чисто. После него — смыть Стек, как тарелку после ужина.',
  'implement-spec': 'Запустить веер субагентов на всю Ночную смену и пить кофе с видом архитектора.',
  tdd: 'Красный тест → зелёный тест → рефакторинг. В обратном порядке называется вайбкодинг.',
  'code-review': 'Двойная проверка по Standards и Spec — чтобы в 17:58 не прилетела бродячая тварь.',
  pr: 'Оформить PR так чисто, что ревьюер поставит аппрув раньше, чем остынет чай.',
  triage: 'Разобрать чужой бэклог. Свои тикеты из /to-tickets не трогать — они уже красивые.',
  diagnose: 'Никаких /clear посередине, иначе баг уйдёт в монастырь и сменит фамилию.',
  'diagnosing-bugs': 'Никаких /clear посередине, иначе баг уйдёт в монастырь и сменит фамилию.',
  research: 'Сплавить чтение чужой доки в фон, чтобы в Стек не натекло 40k воды.',
  arch: 'Показать Денису, где именно в репо образовался ком грязи — спокойно и с картой.',
  questionnaire: 'Задать смежникам три вопроса вместо того, чтобы гадать на кофейной гуще.',
  wayfinder: 'Большая развилка на 3 сессии: сначала карта, потом по одной ветке за /clear.',
  prototype: 'Пощупать спорный UI на выбросной ветке и безжалостно её сжечь.',
  wizard: 'OAuth-консоль не пускает роботов — только людей с капчей и грустными глазами.',
  'wait-what': 'Перевести с «энтерпразного» на человеческий (+6k, но экономит часы боли).',
  retro: 'Починить среду, а не ныть в промпте. +1 к карме, −2 к тем же граблям.',
  continue: 'Просто играй карту — иногда лучший приём не усложнять границу фазы.',
  clear: 'Сжечь всё, оставить только Полку. Как переезд со съёмной квартиры.',
  handoff: 'Передать эстафету файлом в $TMPDIR — строго по 4 поводам, не на каждый чих.',
  subagent: 'Сплавить 40k логов стажёру в соседнюю комнату. Вернёт стикер на 4k.',
  compact: 'Сжать 140k в мутный пересказ. Как читать «Войну и мир» по кружочкам в Телеграме.',
};

for (const card of SKILL_CODEX) {
  card.flavor = SKILL_FLAVOR[card.id] || '';
}

const CODEX_BY_ID = Object.fromEntries(SKILL_CODEX.map((c) => [c.id, c]));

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

const PATTERN_PLANS = {
  tornado: {
    summary: 'Главный риск забега — перегрев выше 145k и «Тактический торнадо». Завтра держи Стек свежим до красной зоны.',
    picks: [
      { id: 'clear', reason: 'Сбрасывай Стек в 0k сразу, как только SPEC или тикеты легли на Полку.' },
      { id: 'subagent', reason: 'Выноси тяжёлые логи и ревью в субагент (+4k вместо раздувания главного окна).' },
    ],
  },
  clear_hygiene: {
    summary: 'Чаще всего сбивали границы фазы (/clear и /compact). Завтра проходи дерево 5 решений строго сверху вниз.',
    picks: [
      { id: 'clear', reason: 'Очищай Стек только когда артефакты уже на Полке или между тикетами /implement.' },
      { id: 'compact', reason: 'Оставляй /compact на крайний случай — когда фаза открыта, а Стек подбирается к 145k.' },
    ],
  },
  grill_docs: {
    summary: 'Несколько раз не хватало прожарки смысла или словаря на Полке. Завтра начинай фичу с /grill-with-docs.',
    picks: [
      { id: 'grill', reason: 'Один проход /grill-with-docs кладёт GLOSSARY.md и ADR на Полку на всю неделю.' },
      { id: 'to-spec', reason: 'Сразу после прожарки в том же окне фиксируй швы в SPEC.md до любого /clear.' },
    ],
  },
  setup_tracker: {
    summary: 'Трекерные скиллы упирались в отсутствие docs/agents. Завтра в новом репо начни с одноразовой настройки.',
    picks: [
      { id: 'setup', reason: 'Запусти один раз на репозиторий до /to-spec, /to-tickets, /triage и /wayfinder.' },
      { id: 'triage', reason: 'Разбирай чужие входящие issue через /triage, но не трогай тикеты из /to-tickets.' },
    ],
  },
  wayfinder_map: {
    summary: 'Самой сложной оказалась многосессионная карта развилок. Завтра закрывай строго по 1 развилке за /clear.',
    picks: [
      { id: 'wayfinder', reason: 'Сессия 1 только строит карту и стоп; дальше по одной развилке в чистом окне.' },
      { id: 'clear', reason: 'После каждого закрытого решения сбрасывай Стек — карта на Полке не пропадёт.' },
    ],
  },
  handoff_proto: {
    summary: 'Спотыкания были на объезде макета (/handoff и /prototype). Завтра тестируй спорный UI в отдельной папке.',
    picks: [
      { id: 'handoff', reason: 'Используй /handoff ровно по 4 поводам — включая уход в отдельный каталог макета и возврат.' },
      { id: 'prototype', reason: 'Проверяй спорный UI и сложный стейт на выбросной ветке prototype/ до спеки.' },
    ],
  },
  diagnose_cycle: {
    summary: 'Плавающие баги требуют цикла воспроизведения. Завтра не чини баги вслепую и не чисти окно посередине.',
    picks: [
      { id: 'diagnose', reason: 'Проходи Red-цикл → минимизацию → фикс + регрессионный тест в одном окне.' },
      { id: 'retro', reason: 'Сразу после фикса запускай /retro до /clear, чтобы починить среду агента.' },
    ],
  },
  jargon_clarify: {
    summary: 'Бот несколько раз уходил в жаргонный ступор. Завтра сразу переводи сложные блоки и держи словарь на Полке.',
    picks: [
      { id: 'wait-what', reason: 'Снимай жаргон простым пересказом (+6k, без /setup), не гадая поверх зауми.' },
      { id: 'grill', reason: 'GLOSSARY.md на Полке сокращает разнобой терминов и возвраты Standards.' },
    ],
  },
  research_api: {
    summary: 'Чужой API тормозил планирование. Завтра выноси разведку документации в фонового субагента до прожарки.',
    picks: [
      { id: 'research', reason: 'Кладёт цитируемый research.md на Полку всего за ~8k в основном Стеке.' },
      { id: 'grill', reason: 'Неси готовый research.md в /grill-with-docs — никаких галлюцинаций по API.' },
    ],
  },
  spec_tickets: {
    summary: 'Сборка запускалась раньше спеки и графа срезов. Завтра чётко разделяй Дневную смену (план) и Ночную (код).',
    picks: [
      { id: 'to-spec', reason: 'Фиксируй спеку и швы на Полке в том же окне сразу после прожарки.' },
      { id: 'to-tickets', reason: 'Режь SPEC.md на вертикальные срезы с зависимостями перед /implement-spec.' },
    ],
  },
  triage_scope: {
    summary: 'Путаница вокруг /triage: чужие сырые задачи триажим, а свои тикеты из /to-tickets сразу ведём в сборку.',
    picks: [
      { id: 'triage', reason: 'Прогоняй чужой бэклог до ready-for-agent, прежде чем отдавать агенту код.' },
      { id: 'implement-spec', reason: 'Свои тикеты из /to-tickets сразу веди в сборку — они уже готовы для агента.' },
    ],
  },
  human_blockers: {
    summary: 'Сборка упиралась в человеческие стены (секреты и решения коллег). Завтра снимай их до Ночной смены.',
    picks: [
      { id: 'wizard', reason: 'Для OAuth и секретов CI генерируй интерактивный wizard.sh — агент сам туда не попадёт.' },
      { id: 'questionnaire', reason: 'Вопросы к юристам и продакту выноси в /to-questionnaire, а ответы неси в план.' },
    ],
  },
  debt_trail: {
    summary: 'Неубранный техдолг сжигал лишние токены. Завтра сделай обзор швов и прогони кандидата через поток.',
    picks: [
      { id: 'arch', reason: 'Запусти обзор /improve-codebase-architecture и выбери одного кандидата на углубление.' },
      { id: 'grill', reason: 'Проведи выбранного кандидата через /grill-with-docs и поток, чтобы реально вылечить модуль.' },
    ],
  },
  review_quality: {
    summary: 'Сырой PR ударил по репо на /code-review. Завтра чисти окно до сборки и держи запас часов на фикс.',
    picks: [
      { id: 'code-review', reason: 'Проверяй изменения по Standards и Spec заранее, не пропихивая дефекты на хрупком репо.' },
      { id: 'subagent', reason: 'Выноси тяжёлое ревью в Subagent (+4k), чтобы снизить риск возврата до сборки.' },
    ],
  },
  general_habits: {
    summary: 'В забеге встречались лишние ходы. Завтра сверяйся с симптомами и Кодексом перед каждым шагом.',
    picks: [
      { id: 'grill', reason: 'Начинай фичу с /grill-with-docs — ясные требования и GLOSSARY.md убирают лишние круги.' },
      { id: 'retro', reason: 'В конце рабочей сессии запускай /retro, чтобы превращать сбои в правила среды.' },
    ],
  },
  clean: {
    summary: 'Чистое прохождение без срывов и «торнадо»! Завтра закрепи две главные привычки Покока в своём рабочем репо.',
    picks: [
      { id: 'grill', reason: 'Начни следующую реальную задачу с /grill-with-docs, чтобы вырастить GLOSSARY.md.' },
      { id: 'retro', reason: 'В конце рабочей сессии до /clear запусти /retro и перенеси один урок в AGENTS.md или тесты.' },
    ],
  },
};

/**
 * Build personalized «План на завтра» based on real run mistake history (`S.runLog` / `S.levelLog` / `S.trail`).
 */
export function buildTomorrowPlan(S) {
  const fullLog = Array.isArray(S && S.runLog) && S.runLog.length > 0
    ? S.runLog
    : (Array.isArray(S && S.levelLog) ? S.levelLog : []);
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

  const plan = PATTERN_PLANS[topPattern] || PATTERN_PLANS.clean;
  const recommendations = plan.picks.map((p) => {
    const card = CODEX_BY_ID[p.id] || SKILL_CODEX[0];
    return {
      id: card.id,
      cmd: card.cmd,
      title: card.title,
      reason: p.reason,
      symptom: card.symptom,
      shelfEffect: card.shelfEffect,
      promptExample: card.promptExample,
    };
  });

  return {
    topPattern,
    mistakeCount: mistakes.length,
    tornadoCount: trail.tornadoHits || 0,
    summary: plan.summary,
    recommendations,
    boundaryTree: PHASE_BOUNDARY_TREE,
  };
}

export function buildAgentsMdSnippet(plan, state = {}) {
  const rules = [
    '# Правила работы с AI-агентом (из «Скилл-Гриль»)',
    '',
    '- Держать контекст в Умной зоне (до 100k): выносить тяжёлые логи в Subagent, а между фазами делать `/clear`.',
    '- Долговременные решения фиксировать на Полке репо (`GLOSSARY.md`, `SPEC.md`, `TICKETS`), а не держать в чате.',
  ];
  const recs = (plan && Array.isArray(plan.recommendations)) ? plan.recommendations : [];
  for (const r of recs) {
    rules.push(`- \`${r.cmd}\` — ${r.reason}`);
  }
  if ((state?.trail?.denisHacksUsed || 0) > 0) {
    rules.push('- Запретить шорткаты уровня `// @ts-ignore` и копипаст без `/research` — они бьют по ревью к пятнице.');
  }
  rules.push('- После сложного этапа запускать `/retro`, пока контекст ещё не очищен.');
  return rules.join('\n');
}

export default {
  CODEX_CATEGORIES,
  SKILL_CODEX,
  SKILL_FLAVOR,
  PHASE_BOUNDARY_TREE,
  buildTomorrowPlan,
  buildAgentsMdSnippet,
};
