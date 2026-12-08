# My Browser Games / Мои браузерные игры (`my-anything-games`)

## English

Static HTML5 game collection published on GitHub Pages with live `RU / EN` language switching:

- **Portal:** https://legard.github.io/my-anything-games/
- **Language parameter:** append `?lang=en` or `?lang=ru` to the portal or any game link. The header switcher saves your choice in `localStorage` (`skill-grill-lang-v1`) and shares it with the games on the same origin.

### Games

#### Skill Grill (`skill-grill`)
- **Play (Ship Week):** https://legard.github.io/my-anything-games/skill-grill/?lang=en
- **Free Run:** https://legard.github.io/my-anything-games/skill-grill/?mode=run&lang=en
- **Daily Grill:** https://legard.github.io/my-anything-games/skill-grill/?mode=daily&lang=en
- **Skill Codex:** https://legard.github.io/my-anything-games/skill-grill/?codex=1&lang=en
- **About:** Comic roguelite built on Matt Pocock's AI engineering workflow ([mattpocock/skills](https://github.com/mattpocock/skills)) featuring the 3-act **Ship Week** campaign, 5-day **Free Run** with **Overtime**, **Daily Grill**, and the 25-card **Skill Codex**. The legacy `/smart-zone-sprint/` path redirects automatically to `/skill-grill/` while preserving query parameters and URL hashes.

### Adding a New Game

1. Place the static build inside `<game-id>/` (with an `index.html` entry point).
2. Add or update its catalog entry in `games.json` (include `i18n.en` and `i18n.ru` alongside backward-compatible top-level fields).
3. Push to `main` — GitHub Pages publishes the updated portal automatically.

### Attribution & Asset Licenses

- **Skill Grill** domain methodology: [mattpocock/skills](https://github.com/mattpocock/skills) (Matt Pocock).
- `Anton` font: OFL-1.1 (`skill-grill/assets/style-bold-comic/OFL.txt`).
- `Kenney` audio & sprites: CC0-1.0 (`skill-grill/assets/style-bold-comic/CC0.txt`, `skill-grill/assets/style-bold-comic/art-cc0.txt`).

---

## Русский

Коллекция статических HTML5-игр на GitHub Pages с живым переключателем `RU / EN`:

- **Витрина:** https://legard.github.io/my-anything-games/
- **Выбор языка:** можно передать `?lang=ru` или `?lang=en` в URL витрины или любой игры. Переключатель в шапке сохраняет выбор в `localStorage` (`skill-grill-lang-v1`) и разделяет его с играми на том же origin.

### Игры

#### Скилл-Гриль (`skill-grill`)
- **Играть («Неделя до прода»):** https://legard.github.io/my-anything-games/skill-grill/?lang=ru
- **Свободный забег:** https://legard.github.io/my-anything-games/skill-grill/?mode=run&lang=ru
- **Гриль дня:** https://legard.github.io/my-anything-games/skill-grill/?mode=daily&lang=ru
- **Кодекс скиллов:** https://legard.github.io/my-anything-games/skill-grill/?codex=1&lang=ru
- **О чём:** комикс-рогалик по инженерному процессу и скиллам Мэтта Покока ([mattpocock/skills](https://github.com/mattpocock/skills)): 3-актовая кампания **«Неделя до прода»**, 5-дневный **«Свободный забег»** с **Овертаймом**, **«Гриль дня»** и **«Кодекс скиллов»** (25 карточек). Старый путь `/smart-zone-sprint/` автоматически перенаправляет на `/skill-grill/` с сохранением параметров URL и якоря.

### Как добавить новую игру

1. Положить статическую сборку игры в папку `<game-id>/` (с `index.html` внутри).
2. Добавить или обновить карточку игры в `games.json` (с блоком `i18n.ru` и `i18n.en` и обратно совместимыми полями верхнего уровня).
3. Сделать `git push` в `main` — GitHub Pages обновит витрину автоматически.

### Атрибуция и лицензии ассетов

- Доменная методология **«Скилл-Гриля»**: [mattpocock/skills](https://github.com/mattpocock/skills) (Matt Pocock).
- Шрифт `Anton`: OFL-1.1 (`skill-grill/assets/style-bold-comic/OFL.txt`).
- Аудио и спрайты `Kenney`: CC0-1.0 (`skill-grill/assets/style-bold-comic/CC0.txt`, `skill-grill/assets/style-bold-comic/art-cc0.txt`).
