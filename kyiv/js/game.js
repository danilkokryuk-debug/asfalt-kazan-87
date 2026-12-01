// Игровой слой поверх карты: главное меню, сохранения, настройки, время, ресурсы города, тревоги и реальные события.
// Нужны: window.i18n (js/i18n.js), data/*.json, sim/power.js. Атаки рисует js/attack.js, панель управления — js/govpanel.js.
(function () {
  'use strict';
  const VERSION = '0.6.0';
  const START = '2022-10-01';
  const TEST = new URLSearchParams(location.search).has('test'); // ?test — отдельные ячейки, игра игрока не трогается
  const KEY = s => `kyiv.${TEST ? 'test.' : ''}save.${s}`;
  const SLOTS = ['auto', '1', '2', '3'];
  const DAY_MS = 24000; // игровые сутки при скорости 1× (1 час = 1 с); скорости 4×, 12×, 48×

  // ---------- тексты ----------
  const S = {
    beta: ['BETA', 'BETA', 'BETA'],
    title: ['Київ. Вистояти', 'Киев. Выстоять', 'Kyiv: Stand Firm'],
    sub: ['Ви — голова міста. Перша воєнна осінь починається.', 'Вы — глава города. Начинается первая военная осень.', 'You run the city. The first autumn of the war begins.'],
    play: ['Грати', 'Играть', 'Play'],
    newgame: ['Нова гра', 'Новая игра', 'New game'],
    saves: ['Збереження', 'Сохранения', 'Saves'],
    settings: ['Налаштування', 'Настройки', 'Settings'],
    back: ['Назад', 'Назад', 'Back'],
    resume: ['Продовжити', 'Продолжить', 'Resume'],
    tomenu: ['Головне меню', 'Главное меню', 'Main menu'],
    pause: ['Пауза', 'Пауза', 'Paused'],
    slot: ['Слот', 'Слот', 'Slot'],
    autoslot: ['Автозбереження', 'Автосохранение', 'Autosave'],
    empty: ['порожньо', 'пусто', 'empty'],
    load: ['Завантажити', 'Загрузить', 'Load'],
    save: ['Зберегти', 'Сохранить', 'Save'],
    del: ['Видалити', 'Удалить', 'Delete'],
    saved: ['Збережено', 'Сохранено', 'Saved'],
    confirmNew: ['Почати нову гру? Автозбереження буде перезаписано.', 'Начать новую игру? Автосохранение будет перезаписано.', 'Start a new game? The autosave will be overwritten.'],
    confirmDel: ['Видалити це збереження?', 'Удалить это сохранение?', 'Delete this save?'],
    gfx: ['Графіка', 'Графика', 'Graphics'],
    q_low: ['Низька', 'Низкая', 'Low'], q_medium: ['Середня', 'Средняя', 'Medium'], q_high: ['Висока', 'Высокая', 'High'],
    sound: ['Звук', 'Звук', 'Sound'],
    vol: ['Загальна гучність', 'Общая громкость', 'Master volume'],
    sirenvol: ['Сирена', 'Сирена', 'Siren'],
    language: ['Мова', 'Язык', 'Language'],
    advanced: ['Розширені', 'Расширенные', 'Advanced'],
    cine: ['Показувати атаки на мапі', 'Показывать атаки на карте', 'Show attacks on the map'],
    sway: ['Рух мапи за мишею', 'Движение карты за мышью', 'Map follows the mouse'],
    speed0: ['Швидкість часу на старті', 'Скорость времени на старте', 'Starting game speed'],
    uiscale: ['Розмір інтерфейсу', 'Размер интерфейса', 'Interface size'],
    motion: ['Менше анімацій', 'Меньше анимаций', 'Reduce motion'],
    on: ['Увімк.', 'Вкл.', 'On'], off: ['Вимк.', 'Выкл.', 'Off'],
    budget: ['Бюджет', 'Бюджет', 'Budget'],
    trust: ['Довіра', 'Доверие', 'Trust'],
    power: ['Світло', 'Свет', 'Power'],
    water: ['Вода', 'Вода', 'Water'],
    heat: ['Тепло', 'Тепло', 'Heat'],
    transit: ['Транспорт', 'Транспорт', 'Transit'],
    offh: ['год/добу без світла', 'ч/сутки без света', 'h/day blackout'],
    noout: ['без відключень', 'без отключений', 'no outages'],
    mln: ['млн ₴', 'млн ₴', 'm ₴'],
    alert: ['Повітряна тривога', 'Воздушная тревога', 'Air raid alert'],
    alertsub: ['Пройдіть до найближчого укриття', 'Пройдите в ближайшее укрытие', 'Proceed to the nearest shelter'],
    clear: ['Відбій тривоги', 'Отбой тревоги', 'All clear'],
    ok: ['Зрозуміло', 'Понятно', 'Got it'],
    source: ['Джерело', 'Источник', 'Source'],
    photo: ['Фото', 'Фото', 'Photo'],
    over: ['Місто втратило довіру. Вас відсторонено.', 'Город потерял доверие. Вас отстранили.', 'The city has lost trust in you. You are removed from office.'],
    sandbox: ['Реальна хроніка закінчилась. Далі — вільна гра.', 'Реальная хроника закончилась. Дальше — свободная игра.', 'The real chronicle has ended. Free play from here.'],
    rnd: ['Нічна атака', 'Ночная атака', 'Night attack'],
    rndtext: ['Дрони та ракети атакують місто. Енергетики й рятувальники виїжджають на виклики.', 'Дроны и ракеты атакуют город. Энергетики и спасатели выезжают на вызовы.', 'Drones and missiles attack the city. Grid crews and rescuers head out.'],
    summary: ['Підсумок атаки', 'Итог атаки', 'Attack summary'],
    launched: ['Запущено', 'Запущено', 'Launched'],
    downed: ['Збито', 'Сбито', 'Shot down'],
    hits: ['Влучань', 'Попаданий', 'Hits'],
    t_drones: ['дронів', 'дронов', 'drones'], t_cruise: ['крилатих', 'крылатых', 'cruise'], t_ballistic: ['балістичних', 'баллистических', 'ballistic'],
    menu: ['Меню', 'Меню', 'Menu'],
    install: ['Встановити гру на комп’ютер', 'Установить игру на компьютер', 'Install the game on this computer'],
    download: ['Завантажити файл запуску для ПК', 'Скачать файл запуска для ПК', 'Download the PC launcher'],
    confirm: ['Підтвердити рішення', 'Подтвердить решение', 'Confirm decision'],
    optA: ['Потребує коштів — оберіть суму нижче', 'Требует средств — выберите сумму ниже', 'Needs funding — choose the amount below'],
    optB: ['Без витрат, але люди це запам’ятають', 'Без затрат, но люди это запомнят', 'No cost, but people will remember'],
    fund: ['Виділити з бюджету', 'Выделить из бюджета', 'Allocate from budget'],
    noMoney: ['Не вистачає бюджету', 'Не хватает бюджета', 'Not enough budget'],
    splitDonor: ['Розподіліть допомогу донорів', 'Распределите помощь доноров', 'Allocate donor aid'],
    splitBudget: ['Розподіліть кошти бюджету', 'Распределите средства бюджета', 'Allocate budget funds'],
    clicks: ['Звуки інтерфейсу', 'Звуки интерфейса', 'Interface sounds'],
    ambient: ['Звуки міста', 'Звуки города', 'City sounds'], music: ['Музика', 'Музыка', 'Music'], voice: ['Голосові оголошення', 'Голосовые объявления', 'Voice announcements'], night: ['Ніч на мапі', 'Ночь на карте', 'Night on the map'], auto: ['Авто', 'Авто', 'Auto'], tutorial: ['Показати навчання', 'Показать обучение', 'Show the tutorial'],
    playSub: ['Продовжити з автозбереження', 'Продолжить с автосохранения', 'Continue from your autosave'],
    playNew: ['Почати з 1 жовтня 2022 року', 'Начать с 1 октября 2022 года', 'Start on 1 October 2022'],
    savesSub: ['Завантажити або видалити', 'Загрузить или удалить', 'Load or delete'],
    settingsSub: ['Графіка, звук, мова', 'Графика, звук, язык', 'Graphics, sound, language'],
    installSub: ['Ярлик на робочому столі', 'Ярлык на рабочем столе', 'Desktop shortcut']
  };
  // направления для распределения денег в событиях
  const SPLIT = {
    gens: { label: ['Когенерація в районах', 'Когенерация в районах', 'District cogeneration'], hint: ['+МВт власної генерації', '+МВт своей генерации', '+MW own generation'], apply: a => { G.gens += Math.round(a / 50); } },
    protect: { label: ['Захист підстанцій і ТЕЦ', 'Защита подстанций и ТЭЦ', 'Protect substations & plants'], hint: ['менше шкоди від ударів', 'меньше урона от ударов', 'less strike damage'], apply: a => { G.protect = Math.min(0.6, G.protect + a / 25000); } },
    repair: { label: ['Ремонт пошкодженого', 'Ремонт повреждённого', 'Repair damage'], hint: ['одразу відновлює мережі', 'сразу восстанавливает сети', 'restores networks now'], apply: a => { for (const id in G.damage) G.damage[id] = Math.max(0, G.damage[id] - a / 15000); } },
    heat: { label: ['Модульні котельні', 'Модульные котельные', 'Modular boilers'], hint: ['тепло відновлюється швидше', 'тепло восстанавливается быстрее', 'heat recovers faster'], apply: a => { G.boilers = Math.min(6, G.boilers + Math.round(a / 3000)); G.heat = Math.min(100, G.heat + a / 500); } },
    punkty: { label: ['Пункти незламності', 'Пункты несокрушимости', 'Invincibility points'], hint: ['менше втрати довіри в блекаут', 'меньше потери доверия в блэкаут', 'less trust loss in blackouts'], apply: a => { G.punkty += Math.round(a / 150); } },
    shelters: { label: ['Укриття', 'Укрытия', 'Shelters'], hint: ['безпека людей під час тривог', 'безопасность людей во время тревог', 'safety during alerts'], apply: a => { G.shelters = Math.min(100, G.shelters + Math.round(a / 20)); } }
  };
  let installEvt = null; // Chrome/Edge: «установить приложение» — ярлык на рабочем столе, обновляется сам
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (!inGame && document.querySelector('.kg-main')) mainMenu(); });
  const LI = { uk: 0, ru: 1, en: 2 };
  const lang = () => (window.i18n && window.i18n.lang) || 'uk';
  const L = o => o == null ? '' : typeof o === 'string' ? o : Array.isArray(o) ? o[LI[lang()]] : (o[lang()] || o.uk || Object.values(o)[0]);
  const t = k => L(S[k]);
  const KIND = {
    strike: ['Удар', 'Удар', 'Strike'], energy: ['Енергетика', 'Энергетика', 'Energy'], water: ['Вода', 'Вода', 'Water'],
    heat: ['Тепло', 'Тепло', 'Heat'], metro: ['Метро', 'Метро', 'Metro'], bridge: ['Мости', 'Мосты', 'Bridges'],
    civil: ['Цивільний захист', 'Гражданская защита', 'Civil defence'], protest: ['Протест', 'Протест', 'Protest'],
    corruption: ['Корупція', 'Коррупция', 'Corruption'], security: ['Безпека', 'Безопасность', 'Security'],
    politics: ['Політика', 'Политика', 'Politics'], aid: ['Допомога', 'Помощь', 'Aid'],
    construction: ['Будівництво', 'Стройка', 'Construction'], culture: ['Культура', 'Культура', 'Culture'],
    truce: ['Пауза', 'Пауза', 'Pause'], mobilization: ['Мобілізація', 'Мобилизация', 'Mobilization'],
    law: ['Закон', 'Закон', 'Law'], report: ['Звіт', 'Отчёт', 'Report'], district: ['Район', 'Район', 'District'], petition: ['Петиція', 'Петиция', 'Petition'], weather: ['Погода', 'Погода', 'Weather'], officials: ['Кадри', 'Кадры', 'Personnel'], court: ['Суд', 'Суд', 'Court'], oligarch: ['Олігархи', 'Олигархи', 'Oligarchs']
  };
  const ALERT_KINDS = new Set(['strike', 'energy', 'heat', 'bridge']);
  const DNAMES = { holosiivskyi: ['Голосіївському', 'Голосеевском', 'Holosiivskyi'], darnytskyi: ['Дарницькому', 'Дарницком', 'Darnytskyi'], desnianskyi: ['Деснянському', 'Деснянском', 'Desnianskyi'], dniprovskyi: ['Дніпровському', 'Днепровском', 'Dniprovskyi'], obolonskyi: ['Оболонському', 'Оболонском', 'Obolonskyi'], pecherskyi: ['Печерському', 'Печерском', 'Pecherskyi'], podilskyi: ['Подільському', 'Подольском', 'Podilskyi'], sviatoshynskyi: ['Святошинському', 'Святошинском', 'Sviatoshynskyi'], solomianskyi: ['Солом’янському', 'Соломенском', 'Solomianskyi'], shevchenkivskyi: ['Шевченківському', 'Шевченковском', 'Shevchenkivskyi'] };
  // у каждого реального события — свои варианты: по типу, району и силе удара
  function kindOptions(e, stats) {
    const d = DNAMES[e.district], inD = d ? [` у ${d[0]} районі`, ` в ${d[1]} районе`, ` in ${d[2]} district`] : ['', '', ''];
    const sev = Math.max(1, Math.min(4, Math.round(((stats && stats.hits) || 0) / 6) + (e.effects && e.effects.power < -30 ? 2 : 0) + 1));
    const boost = v => () => { if (e.district && window.kyivDistricts) window.kyivDistricts.boost(e.district, v); };
    const O = (label, effects, fn) => ({ label: [0, 1, 2].map(i => label[i] + (label.district ? inD[i] : '')), effects, onPick: fn });
    const D = (arr) => Object.assign(arr, { district: true });
    switch (e.kind) {
      case 'strike': case 'bridge': return [
        O(D([`Усі сили на ліквідацію наслідків (−${60 * sev} млн)`, `Все силы на ликвидацию последствий (−${60 * sev} млн)`, `All hands on the aftermath (−${60 * sev}m)`]), { budget: -60 * sev, trust: 1 + sev, transit: 3 * sev }, boost(4)),
        O(D(['Розгорнути пункти допомоги й тимчасове житло', 'Развернуть пункты помощи и временное жильё', 'Set up aid points and temporary housing']), { budget: -25 * sev, trust: 2 }, boost(3)),
        O(['Штатна робота служб', 'Штатная работа служб', 'Services work as usual'], { trust: -1 }, boost(-2))];
      case 'energy': case 'heat': return [
        O(['Найняти підрядників для цілодобового ремонту', 'Нанять подрядчиков для круглосуточного ремонта', 'Hire contractors for 24/7 repairs'], { budget: -80 * sev, heat: 5 * sev, trust: 1 }, () => { for (const id in G.damage) G.damage[id] = Math.max(0, G.damage[id] - 0.08 * sev); }),
        O(['Пункти незламності на повну потужність', 'Пункты несокрушимости на полную мощность', 'Invincibility points at full capacity'], { budget: -30 * sev, trust: 2 }),
        O(['Звернутися до держави за допомогою', 'Обратиться к государству за помощью', 'Ask the state for help'], { gov: -2 }, () => { G.national = Math.min(1, G.national + 0.1); })];
      case 'metro': case 'water': return [
        O(['Залучити підрядників (швидко, дорого)', 'Привлечь подрядчиков (быстро, дорого)', 'Bring in contractors (fast, costly)'], { budget: -120, transit: e.kind === 'metro' ? 8 : 0, water: e.kind === 'water' ? 10 : 0, trust: 1 }),
        O(['Власними силами (повільніше)', 'Своими силами (медленнее)', 'Own crews (slower)'], { budget: -30, trust: -1 })];
      case 'corruption': return [
        O(['Службове розслідування і відсторонення', 'Служебное расследование и отстранение', 'Internal probe and suspension'], { trust: 3, gov: -1 }),
        O(['Співпрацювати зі слідством публічно', 'Сотрудничать со следствием публично', 'Cooperate publicly with investigators'], { trust: 2 }),
        O(['Чекати рішення суду', 'Ждать решения суда', 'Wait for the court'], { trust: -3 })];
      case 'security': return [
        O(D(['Посилити патрулі', 'Усилить патрули', 'Step up patrols']), { budget: -20, trust: 1 }, () => { G.patrolUntil = addDay(addDay(G.date)); }),
        O(['Брифінг для киян', 'Брифинг для киевлян', 'Brief the public'], { trust: 1 }), O(['Без коментарів', 'Без комментариев', 'No comment'], { trust: -1 })];
      case 'protest': return [
        O(['Вийти до людей і вислухати', 'Выйти к людям и выслушать', 'Go out and listen'], { trust: 3, gov: -1 }),
        O(['Запросити ініціативну групу на зустріч', 'Пригласить инициативную группу на встречу', 'Invite organisers to a meeting'], { trust: 2 }),
        O(['Ігнорувати', 'Игнорировать', 'Ignore'], { trust: -3 })];
      case 'culture': return [
        O(['Профінансувати реставрацію (−80 млн)', 'Профинансировать реставрацию (−80 млн)', 'Fund restoration (−80m)'], { budget: -80, trust: 3 }),
        O(['Зібрати кошти з меценатами', 'Собрать средства с меценатами', 'Raise funds with patrons'], { trust: 1 }),
        O(['Відкласти до кінця війни', 'Отложить до конца войны', 'Postpone until after the war'], { trust: -1 })];
      case 'truce': return [
        O(['Максимум бригад на ремонт мереж (−50 млн)', 'Максимум бригад на ремонт сетей (−50 млн)', 'All crews on network repairs (−50m)'], { budget: -50 }, () => { for (const id in G.damage) G.damage[id] = Math.max(0, G.damage[id] - 0.2); }),
        O(['Звичайний режим', 'Обычный режим', 'Business as usual'], {})];
      case 'civil': return [
        O(['Перевірити всі укриття негайно (−100 млн)', 'Проверить все укрытия немедленно (−100 млн)', 'Inspect all shelters now (−100m)'], { budget: -100, trust: 3 }, () => { G.shelters = Math.min(100, G.shelters + 20); }),
        O(['Перевірити лише цей район', 'Проверить только этот район', 'Inspect this district only'], { budget: -20, trust: 1 }, boost(2))];
      case 'aid': case 'politics': return [
        O(['Подякувати й звітувати публічно', 'Поблагодарить и отчитаться публично', 'Thank them and report publicly'], { trust: 1, gov: 1 }), O(['Зрозуміло', 'Понятно', 'Noted'], {})];
    }
    return null;
  }

  // ---------- настройки ----------
  const SET_KEY = 'kyiv.settings';
  const DEF = { quality: 'medium', volume: 80, siren: 70, sfx: 60, ambient: 60, music: 40, voice: true, night: 'auto', cinematic: true, sway: true, speed0: 12, ui: 100, motion: false };
  let SET = Object.assign({}, DEF, (() => { try { return JSON.parse(localStorage.getItem(SET_KEY)) || {}; } catch (e) { return {}; } })());
  function applySettings() {
    localStorage.setItem(SET_KEY, JSON.stringify(SET));
    document.documentElement.style.setProperty('--kg-ui', SET.ui / 100);
    document.documentElement.classList.toggle('kg-reduce', SET.motion);
    const v = window.kyivViewer;
    if (v) {
      const q = { low: [0.6, false, 4], medium: [1, true, 2], high: [Math.min(window.devicePixelRatio || 1, 2), true, 1.5] }[SET.quality];
      v.resolutionScale = q[0];
      v.scene.postProcessStages.fxaa.enabled = q[1];
      v.scene.globe.maximumScreenSpaceError = q[2];
    }
    window.dispatchEvent(new CustomEvent('kyiv:settings', { detail: SET }));
  }

  // ---------- состояние ----------
  const fresh = () => ({
    v: 2, date: START, budget: 5000, trust: 60, water: 100, heat: 100, transit: 100, damage: {}, national: 1, next: 0,
    speed: SET.speed0, over: false, sandboxShown: false,
    // рычаги панели управления (js/govpanel.js)
    gens: 0, protect: 0, crews: 2, boilers: 0, pumpsBackup: false, fare: 8, shelters: 0, punkty: 0,
    mob: { bron: 20, checkpoints: 0, last: null }, curfew: true, gov: 60, bridges: {},
    // объекты, поручения, откаты действий, бюджет по статьям (js/objects.js, js/govpanel.js)
    fac: {}, orders: [], cd: {}, tax: 'normal', med: 0, rescue: 0, culture: 0,
    alloc: { energy: 14, utilities: 18, transport: 14, health: 16, education: 14, civil: 8, security: 6, army: 6, reserve: 4 }, eff: {}
  });
  let G = null, H = null, IMG = {}, GRID = null;
  let paused = true, acc = 0, last = 0, queue = [], modalOpen = false, audio = null, inGame = false;

  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const addDay = d => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
  const fmtDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString({ uk: 'uk-UA', ru: 'ru-RU', en: 'en-GB' }[lang()], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const season = d => { const m = +d.slice(5, 7); return m >= 11 || m <= 3 ? 'winter' : 'summer'; };

  // ---------- энергосистема ----------
  function power() {
    if (!GRID || !window.KyivPower) return null;
    const grid = G.gens ? Object.assign({}, GRID, { plants: [...GRID.plants, { id: 'gens', mw: G.gens }] }) : GRID;
    const p = window.KyivPower.powerState(grid, { date: G.date, season: season(G.date), damage: G.damage, nationalFactor: G.national });
    // общегосударственные графики: дефицит в энергосистеме страны режет свет и Киеву, даже если свои станции целы
    const r = (GRID.rationing || []).find(([a, b]) => G.date >= a && G.date <= b);
    if (r) { const h = Math.max(0, r[2] - Math.round(G.gens / 60)); p.cityOff = Math.max(p.cityOff, h); for (const d of Object.values(p.districts)) d.offHours = Math.max(d.offHours, h); }
    return p;
  }
  function hitGrid(pct) { // pct < 0 — доля города без света по сценарию события; защита подстанций смягчает
    if (!GRID) return;
    const k = Math.abs(pct) / 100 * (1 - 0.6 * G.protect) / ((0.75 + 0.25 * (G.eff.civil || 1)) * (1 + 0.06 * G.rescue)), all = [...GRID.plants, ...GRID.imports];
    for (const p of all) G.damage[p.id] = clamp((G.damage[p.id] || 0) + k * (0.4 + Math.random() * 0.6), 0, 1);
    const target = Math.round(k * 24);
    for (let i = 0; i < 80 && power().cityOff < target; i++) {
      if (G.national > 0) G.national = Math.max(0, G.national - 0.05);
      else for (const p of all) G.damage[p.id] = Math.min(1, (G.damage[p.id] || 0) + 0.05);
    }
  }
  function applyEffects(fx = {}) {
    if (fx.power < 0) hitGrid(fx.power);
    if (fx.water) G.water = clamp(G.water + fx.water * (G.pumpsBackup && fx.water < 0 ? 0.5 : 1), 0, 100);
    if (fx.heat) G.heat = clamp(G.heat + fx.heat, 0, 100);
    if (fx.transit) G.transit = clamp(G.transit + fx.transit, 0, 100);
    // медикаменты, спасатели и защита памятников смягчают удар по доверию
    if (fx.trust) G.trust = clamp(G.trust + (fx.trust < 0 ? fx.trust / (1 + 0.1 * (G.med + G.rescue + (fx.culture ? G.culture : 0))) : fx.trust * clamp((100 - G.trust) / 60, 0.12, 1)), 0, 100); // чем выше доверие, тем труднее его поднять
    if (fx.budget) G.budget += fx.budget;
    if (fx.gov) G.gov = clamp(G.gov + fx.gov, 0, 100);
    for (const k of ['econ', 'safety', 'morale']) if (fx[k]) G[k] = clamp((G[k] ?? 60) + fx[k], 0, 100);
  }
  function bridgeHit(ev) {
    const ids = /south/.test(ev.id || '') ? ['pivdennyi'] : /north/.test(ev.id || '') ? ['pivnichnyi'] : ['pivdennyi', 'pivnichnyi', 'metro'];
    for (const id of ids) G.bridges[id] = { state: 'damaged', mode: 'closed', since: G.date };
  }

  // ---------- день ----------
  function newDay() {
    G.date = addDay(G.date);
    const E = Object.assign({ energy: 1, utilities: 1, transport: 1 }, G.eff); // финансирование статей бюджета
    const crewK = 0.6 + G.mob.bron / 100 * 0.8; // бронь сохраняет людей в бригадах
    const repair = (0.02 + 0.012 * G.crews) * crewK * (0.5 + 0.5 * E.energy);
    for (const id in G.damage) G.damage[id] = Math.max(0, G.damage[id] - repair);
    G.national = Math.min(1, G.national + 0.01);
    G.water = Math.min(100, G.water + (4 + (G.pumpsBackup ? 2 : 0)) * E.utilities);
    G.heat = Math.min(100, G.heat + (3 + G.boilers) * E.utilities);
    G.transit = Math.min(100, G.transit + 3 * E.transport + (G.bonus ? G.bonus.transit / 10 : 0)); // новые линии и мосты ускоряют восстановление
    const p = power();
    if (p && p.cityOff > 8) G.trust = clamp(G.trust - 0.3 + G.punkty * 0.05, 0, 100);
    if (p && p.criticalServed < 1) G.water = Math.min(G.water, Math.round(100 * p.criticalServed) + (G.pumpsBackup ? 30 : 0));
    for (const f of (window.kyivDaily || [])) f(G, api); // бюджет, мобилизация, поручения

    while (G.next < H.length && H[G.next].date <= G.date) queue.push({ ev: H[G.next++] });
    if (G.next >= H.length && !G.sandboxShown) { G.sandboxShown = true; queue.push({ info: t('sandbox') }); }
    // пока идёт реальная хроника — только реальные события; случайные удары — в свободной игре после неё
    if (G.next >= H.length && Math.random() < 0.08) {
      const bridge = Math.random() < 0.25;
      queue.push({ ev: { id: bridge ? 'rnd-bridges' : 'rnd', kind: bridge ? 'bridge' : 'strike', date: G.date, title: S.rnd, text: S.rndtext,
        attack: { drones: 40 + Math.round(Math.random() * 300), cruise: Math.round(Math.random() * 20), ballistic: Math.round(Math.random() * 12) },
        effects: { power: -10 - Math.round(Math.random() * 20), trust: -1 } } });
    }
    if (G.trust < 8 && !(G.crisisUntil > G.date)) { // конца игры нет: вотум недоверия в Киевраде
      G.crisisUntil = addDay(addDay(addDay(addDay(addDay(addDay(addDay(G.date)))))));
      queue.push({ ev: { kind: 'politics', date: G.date, title: ['Київрада голосує за недовіру', 'Киевсовет голосует за недоверие', 'Council votes no confidence'], text: ['Довіра до міської влади впала до мінімуму. Депутати вимагають змін у команді.', 'Доверие к городской власти упало до минимума. Депутаты требуют перемен в команде.', 'Trust in city hall has collapsed. Councillors demand changes in the team.'],
        options: [{ label: ['Звільнити першого заступника й перезапустити команду', 'Уволить первого заместителя и перезапустить команду', 'Fire the first deputy and reboot the team'], effects: { trust: 12 }, onPick: () => { if (G.staff) G.staff.first = null; } },
          { label: ['Програма «100 днів»: гроші в райони (−500 млн)', 'Программа «100 дней»: деньги в районы (−500 млн)', '“100 days” plan: money to districts (−500m)'], effects: { trust: 15, budget: -500 } }] } });
    }
    save('auto'); hud(); pump();
  }

  // ---------- очередь событий ----------
  let simulating = false;
  function pump() {
    if (simulating || modalOpen || !queue.length) return;
    const item = queue.shift();
    if (item.ev && ALERT_KINDS.has(item.ev.kind)) alertThen(item);
    else card(item);
  }
  function alertThen(item) {
    modalOpen = true;
    // брифинг: какие угрозы и откуда летят
    const lines = window.kyivAttack ? window.kyivAttack.brief(item.ev) : [];
    const a = el('div', 'kg-alert', `<div class="kg-alert-box"><div class="kg-alert-title">${esc(t('alert'))}</div><div class="kg-alert-sub">${esc(t('alertsub'))}</div>
      ${lines.length ? `<ul class="kg-brief">${lines.map((l, i) => `<li class="kg-b-${l.cls}" style="animation-delay:${0.4 + i * 0.25}s">${esc(l.text)}</li>`).join('')}</ul>` : ''}</div>`);
    document.body.append(a);
    siren(true);
    window.dispatchEvent(new CustomEvent('kyiv:alert', { detail: { ev: item.ev, lines } }));
    setTimeout(() => {
      a.remove();
      const done = stats => {
        siren(false);
        window.dispatchEvent(new CustomEvent('kyiv:allclear', { detail: stats }));
        const c = el('div', 'kg-alert kg-clear', `<div class="kg-alert-box"><div class="kg-alert-title">${esc(t('clear'))}</div></div>`);
        document.body.append(c);
        setTimeout(() => { c.remove(); item.stats = stats; card(item); }, 1400);
      };
      if (window.kyivAttack) window.kyivAttack.play(item.ev, { cinematic: SET.cinematic && !SET.motion, ad: 0.85 + G.gov / 400 + (G.spottersUntil > G.date ? 0.05 : 0) + (window.kyivPlace ? window.kyivPlace.adSites().bonus : 0) }).then(done);
      else done(null);
    }, 3500 + lines.length * 250);
  }

  function card(item) {
    modalOpen = true;
    const box = el('div', 'kg-modal'), c = el('div', 'kg-card');
    if (item.info) c.append(el('p', 'kg-text', esc(item.info)));
    else {
      const e = item.ev, img = e.image && IMG[e.image];
      c.append(el('div', 'kg-meta', `${esc(fmtDate(e.date))} · <span class="kg-kind kg-${e.kind}">${esc(L(KIND[e.kind]))}</span>`));
      c.append(el('h2', 'kg-h', esc(L(e.title))));
      if (item.stats) {
        const s = item.stats, parts = ['drones', 'cruise', 'ballistic'].filter(k => s.launched[k]).map(k => `${s.launched[k]} ${esc(t('t_' + k))}`);
        c.append(el('div', 'kg-sum', `<b>${esc(t('summary'))}</b>
          <div class="kg-sum-row"><span>${esc(t('launched'))}</span><b>${s.total}</b><small>${parts.join(' · ')}</small></div>
          <div class="kg-sum-row kg-ok"><span>${esc(t('downed'))}</span><b>${s.shot}</b></div>
          <div class="kg-sum-row kg-bad"><span>${esc(t('hits'))}</span><b>${s.hits}</b></div>
          ${s.after ? `<div class="kg-after"><span>🔥 ${esc(L(window.kyivAttack.S.fires))}: <b>${s.after.fires}</b></span><span>🏚 ${esc(L(window.kyivAttack.S.houses))}: <b>${s.after.houses}</b></span>${s.after.jams.length ? `<span>🚗 ${esc(L(window.kyivAttack.S.jams))}: <b>${esc(s.after.jams.join(', '))}</b></span>` : ''}</div>` : ''}`));
      }
      if (img) c.append(el('figure', 'kg-fig', `<img src="${esc(img.thumb)}" alt="" loading="lazy"><figcaption>${esc(t('photo'))}: <a href="${esc(img.page)}" target="_blank" rel="noopener">${esc(img.author || 'Wikimedia Commons')}</a>, ${esc(img.license)}</figcaption>`));
      if (L(e.text)) c.append(el('p', 'kg-text', esc(L(e.text))));
      if (e.html) c.append(el('div', '', e.html));
      if (e.source) c.append(el('div', '', `<a class="kg-src" href="${esc(e.source)}" target="_blank" rel="noopener">${esc(t('source'))}</a>`));
      applyEffects(Object.assign({}, e.effects, e.kind === 'culture' ? { culture: 1 } : {}));
      if (e.kind === 'bridge') bridgeHit(e);
    }
    const btns = el('div', 'kg-btns');
    const done = fx => {
      applyEffects(fx); box.remove(); modalOpen = false; save('auto'); hud();
      if (item.end) { G = null; localStorage.removeItem(KEY('auto')); return mainMenu(); }
      pump();
    };
    const ev = item.ev, options = ev && ev.options;
    const choice = !options && ev && ev.choice && L(ev.choice);
    const parts = choice ? choice.split(/\s+(?:или|чи|or)\s+/) : [];
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    const confirmBtn = (fn, label = t('confirm')) => { const b = el('button', 'kg-btn kg-btn-wide', esc(label)); b.onclick = fn; return b; };
    if (options) for (const o of options) { const b = el('button', 'kg-btn kg-btn-wide', esc(L(o.label))); b.onclick = () => { if (o.onPick) o.onPick(); done(o.effects || undefined); }; btns.append(b); }
    else if (ev && ev.split) {
      // распределение денег по направлениям: ползунки всегда в сумме дают 100%
      const sp = ev.split, keys = sp.targets, share = Object.fromEntries(keys.map(k => [k, Math.round(100 / keys.length)]));
      const w = el('div', 'kg-split', `<b>${esc(t(sp.from === 'budget' ? 'splitBudget' : 'splitDonor'))}: ${sp.total.toLocaleString()} ${esc(t('mln'))}</b>`);
      const rows = {};
      const paint = () => { for (const k of keys) { rows[k].querySelector('input').value = share[k]; rows[k].querySelector('output').textContent = `${share[k]}% · ${Math.round(sp.total * share[k] / 100).toLocaleString()}`; } };
      for (const k of keys) {
        const r = el('label', 'kg-split-row', `<span>${esc(L(SPLIT[k].label))}<small>${esc(L(SPLIT[k].hint))}</small></span><input type="range" min="0" max="100" step="5"><output></output>`);
        r.querySelector('input').oninput = e => {
          const v = +e.target.value, rest = keys.filter(x => x !== k), sum = rest.reduce((a, x) => a + share[x], 0);
          share[k] = v; let left = 100 - v;
          rest.forEach((x, i) => { const n = i === rest.length - 1 ? left : Math.round((100 - v) * (sum ? share[x] / sum : 1 / rest.length)); share[x] = n; left -= n; });
          paint();
        };
        rows[k] = r; w.append(r);
      }
      paint(); c.append(w);
      btns.append(confirmBtn(() => {
        if (sp.from === 'budget' && sp.total > G.budget) return toast(t('noMoney'));
        for (const k of keys) SPLIT[k].apply(sp.total * share[k] / 100);
        done(sp.from === 'budget' ? { budget: -sp.total, trust: 2 } : { trust: 2 });
      }));
    } else if (parts.length === 2) {
      // два варианта: первый требует денег — сколько выделить, решает игрок; чем больше, тем сильнее эффект
      let pick = 0, amount = 150;
      const opts = el('div', 'kg-opts');
      const fund = el('label', 'kg-fund', `<span>${esc(t('fund'))}</span><input type="range" min="0" max="600" step="10" value="${amount}"><output>${amount} ${esc(t('mln'))}</output>`);
      const mk = (i, label, sub) => { const b = el('button', 'kg-opt' + (i === pick ? ' on' : ''), `<b>${esc(cap(label))}</b><small>${esc(sub)}</small>`); b.onclick = () => { pick = i; opts.querySelectorAll('.kg-opt').forEach((x, j) => x.classList.toggle('on', j === i)); fund.hidden = i !== 0; }; return b; };
      opts.append(mk(0, parts[0], t('optA')), mk(1, parts[1], t('optB')));
      fund.querySelector('input').oninput = e => { amount = +e.target.value; fund.querySelector('output').textContent = `${amount} ${t('mln')}`; };
      c.append(opts, fund);
      const metric = { heat: 'heat', water: 'water', metro: 'transit', bridge: 'transit', civil: 'trust' }[ev.kind];
      btns.append(confirmBtn(() => {
        if (pick === 1) return done({ trust: -4 });
        if (amount > G.budget) return toast(t('noMoney'));
        const fx = { budget: -amount, trust: Math.min(8, 0.5 + amount / 80) };
        if (metric && metric !== 'trust') fx[metric] = Math.round(amount / 40);
        done(fx);
      }));
    } else if (ev && !item.info && kindOptions(ev, item.stats)) {
      for (const o of kindOptions(ev, item.stats)) { const b = el('button', 'kg-btn kg-btn2 kg-btn-wide', esc(L(o.label))); b.onclick = () => { if (o.effects.budget && -o.effects.budget > G.budget) return toast(t('noMoney')); if (o.onPick) o.onPick(); done(o.effects); }; btns.append(b); }
      btns.firstChild.classList.remove('kg-btn2');
    } else { const ok = el('button', 'kg-btn kg-btn-wide', esc(t('ok'))); ok.onclick = () => done(); btns.append(ok); }
    c.append(btns); box.append(c); document.body.append(box);
    hud();
  }

  // ---------- звук: сирена синтезом, без чужих записей ----------
  function siren(on) {
    try {
      if (!on) { if (audio) { audio.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.3); const o = audio; setTimeout(() => o.osc.stop(), 1500); audio = null; } return; }
      const vol = SET.volume / 100 * SET.siren / 100 * 0.12;
      if (!vol) return;
      const ctx = siren.ctx || (siren.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const osc = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 650; lfo.frequency.value = 0.25; depth.gain.value = 250;
      lfo.connect(depth).connect(osc.frequency);
      g.gain.value = 0; g.gain.setTargetAtTime(vol, ctx.currentTime, 0.4);
      osc.connect(g).connect(ctx.destination); osc.start(); lfo.start();
      audio = { ctx, osc, g };
    } catch (e) { /* без звука тревога всё равно видна */ }
  }
  function boom(size = 1) { // глухой взрыв шумом — для атак
    try {
      const ctx = siren.ctx || (siren.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const vol = SET.volume / 100 * 0.25 * size; if (!vol) return;
      const n = ctx.sampleRate * 1.2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = vol;
      src.buffer = buf; src.connect(f).connect(g).connect(ctx.destination); src.start();
    } catch (e) { /* нет звука */ }
  }

  function tick(hi) { // тихий мягкий щелчок
    try {
      const vol = SET.volume / 100 * SET.sfx / 100 * 0.08; if (!vol) return;
      const ctx = siren.ctx || (siren.ctx = new (window.AudioContext || window.webkitAudioContext)()), t0 = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(hi ? 880 : 620, t0); o.frequency.exponentialRampToValueAtTime(hi ? 520 : 380, t0 + 0.07);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + 0.1);
    } catch (e) { /* без звука */ }
  }
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('button:not(:disabled), [data-cat]');
    if (b) tick(b.classList.contains('kg-btn') && !b.classList.contains('kg-btn2'));
  });

  // ---------- HUD ----------
  let hudEl;
  function hud() {
    if (!hudEl || !G) return;
    const p = power();
    const meter = (k, v, warn) => `<span class="kg-m${warn ? ' kg-warn' : ''}" data-tip="${k}"><b>${esc(t(k))}</b> ${v}</span>`;
    hudEl.querySelector('.kg-date').textContent = fmtDate(G.date);
    hudEl.querySelector('.kg-meters').innerHTML =
      meter('budget', `${Math.round(G.budget).toLocaleString()} ${esc(t('mln'))}`, G.budget < 0) +
      meter('trust', `${Math.round(G.trust)}%`, G.trust < 30) +
      (p ? meter('power', p.cityOff ? `${p.cityOff} ${esc(t('offh'))}` : esc(t('noout')), p.cityOff > 0) : '') +
      meter('water', `${Math.round(G.water)}%`, G.water < 80) +
      meter('heat', `${Math.round(G.heat)}%`, G.heat < 80) +
      meter('transit', `${Math.round(G.transit)}%`, G.transit < 80) +
      (G.econ != null ? `<span class="kg-m kg-m-ico" data-tip="econ">📈 ${Math.round(G.econ)}</span><span class="kg-m kg-m-ico" data-tip="safety">🛡 ${Math.round(G.safety)}</span><span class="kg-m kg-m-ico" data-tip="morale">🙂 ${Math.round(G.morale)}</span>` : '');
    hudEl.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', paused ? b.dataset.speed === '0' : +b.dataset.speed === G.speed));
    window.dispatchEvent(new CustomEvent('kyiv:tick'));
  }
  function buildHud() {
    hudEl?.remove();
    hudEl = el('div', 'kg-hud');
    hudEl.innerHTML = `<button class="kg-menu-btn" aria-label="${esc(t('menu'))}">☰</button>
      <div class="kg-brand"><span class="kg-beta">${esc(t('beta'))}</span><span>${esc(t('title'))}</span></div>
      <div class="kg-date"></div>
      <button class="kg-build-btn" aria-label="build">🏗 <span>${esc(L(['Будівництво', 'Стройка', 'Build']))}</span></button>
      <div class="kg-clock">00:00</div>
      <div class="kg-speed"><button data-speed="0" aria-label="${esc(t('pause'))}">❚❚</button><button data-speed="1">▶</button><button data-speed="4">▶▶</button><button data-speed="12">▶▶▶</button><button data-speed="48">⏩</button></div>
      <div class="kg-meters"></div>`;
    hudEl.querySelector('.kg-menu-btn').onclick = pauseMenu;
    hudEl.querySelector('.kg-build-btn').onclick = () => window.kyivBuild && window.kyivBuild.open();
    hudEl.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { const s = +b.dataset.speed; paused = s === 0; if (s) G.speed = s; hud(); });
    document.body.append(hudEl);
    hud();
  }

  // ---------- сохранения ----------
  function save(slot) {
    if (!G) return;
    localStorage.setItem(KEY(slot), JSON.stringify({ v: 2, version: VERSION, savedAt: Date.now(), G }));
  }
  function read(slot) {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY(slot)));
      if (!raw) return null;
      const g = raw.G || raw; // старое сохранение 0.1.x лежало без обёртки
      const f = fresh();
      return { savedAt: raw.savedAt || 0, G: Object.assign(f, g, { mob: Object.assign(f.mob, g.mob), alloc: Object.assign(f.alloc, g.alloc) }) };
    } catch (e) { return null; }
  }
  // переносим автосохранение 0.1.x
  const old = localStorage.getItem(`kyiv.${TEST ? 'save.test' : 'save'}`);
  if (old && !localStorage.getItem(KEY('auto'))) localStorage.setItem(KEY('auto'), old);
  // автосохранение при закрытии вкладки и уходе в фон
  const autosave = () => { if (inGame) save('auto'); };
  window.addEventListener('pagehide', autosave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });

  // ---------- экраны меню ----------
  function screen(inner, cls = '') {
    const prev = document.querySelector('.kg-screen:not(.kg-out)');
    prev?.remove();
    const w = el('div', 'kg-screen ' + cls + (prev ? ' kg-noanim' : '')), box = el('div', 'kg-screen-box'); // перерисовка того же экрана — без анимации
    w.append(box); inner(box); document.body.append(w);
    return w;
  }
  const btn = (label, fn, cls = 'kg-btn') => { const b = el('button', cls, esc(label)); b.onclick = fn; return b; };
  const ICON = {
    play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
    gear: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    pc: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'
  };
  const svg = n => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
  const mbtn = (icon, label, sub, fn, primary) => { const b = el('button', 'kg-mbtn' + (primary ? ' kg-mbtn-main' : ''), `<span class="kg-mbtn-ico">${svg(icon)}</span><span class="kg-mbtn-txt"><b>${esc(label)}</b><small>${esc(sub)}</small></span>`); b.onclick = fn; return b; };
  const closeScreens = () => document.querySelectorAll('.kg-screen').forEach(e => { e.classList.add('kg-out'); setTimeout(() => e.remove(), 180); });

  function mainMenu() {
    inGame = false; paused = true;
    hudEl?.remove(); hudEl = null;
    document.querySelectorAll('.kg-modal,.kg-alert').forEach(e => e.remove());
    window.dispatchEvent(new CustomEvent('kyiv:menu'));
    screen(box => {
      box.innerHTML = `<div class="kg-beta-big">${esc(t('beta'))}</div><h1>${esc(t('title'))}</h1><p class="kg-sub">${esc(t('sub'))}</p>`;
      const auto = read('auto'), col = el('div', 'kg-menu-col');
      col.append(mbtn('play', t('play'), auto ? `${t('playSub')} · ${fmtDate(auto.G.date)}` : t('playNew'), () => begin(auto ? auto.G : fresh()), true));
      if (auto) col.append(mbtn('plus', t('newgame'), t('playNew'), () => { if (confirm(t('confirmNew'))) begin(fresh()); }));
      col.append(mbtn('save', t('saves'), t('savesSub'), () => savesScreen(mainMenu)));
      col.append(mbtn('gear', t('settings'), t('settingsSub'), () => settingsScreen(mainMenu)));
      if (installEvt) col.append(mbtn('pc', t('install'), t('installSub'), () => { installEvt.prompt(); installEvt = null; mainMenu(); }));
      box.append(col, el('a', 'kg-dl', esc(t('download'))), el('small', 'kg-ver', `v${VERSION}`));
      box.querySelector('.kg-dl').href = 'download/Kyiv-Vystoiaty.cmd';
      box.querySelector('.kg-dl').setAttribute('download', '');
    }, 'kg-main');
  }

  function pauseMenu() {
    paused = true; hud();
    screen(box => {
      box.append(el('h2', '', esc(t('pause'))));
      const col = el('div', 'kg-menu-col');
      col.append(btn(t('resume'), () => { closeScreens(); paused = false; hud(); }));
      col.append(btn(t('saves'), () => savesScreen(pauseMenu), 'kg-btn kg-btn2'));
      col.append(btn(t('settings'), () => settingsScreen(pauseMenu), 'kg-btn kg-btn2'));
      if (window.kyivExtras) for (const [label, fn] of window.kyivExtras.menu()) col.append(btn(label, () => { closeScreens(); fn(); }, 'kg-btn kg-btn2'));
      col.append(btn(t('tomenu'), () => { save('auto'); mainMenu(); }, 'kg-btn kg-btn2'));
      box.append(col);
    });
  }

  function savesScreen(backTo) {
    screen(box => {
      box.append(el('h2', '', esc(t('saves'))));
      const list = el('div', 'kg-slots');
      for (const s of SLOTS) {
        const r = read(s), row = el('div', 'kg-slot');
        const name = s === 'auto' ? t('autoslot') : `${t('slot')} ${s}`;
        const info = r ? `${fmtDate(r.G.date)} · ${Math.round(r.G.budget).toLocaleString()} ${t('mln')} · ${new Date(r.savedAt).toLocaleString()}` : t('empty');
        row.append(el('div', 'kg-slot-info', `<b>${esc(name)}</b><small>${esc(info)}</small>`));
        const acts = el('div', 'kg-slot-acts');
        if (r) acts.append(btn(t('load'), () => begin(r.G), 'kg-btn kg-btn-s'));
        if (inGame && s !== 'auto') acts.append(btn(t('save'), () => { save(s); savesScreen(backTo); toast(t('saved')); }, 'kg-btn kg-btn-s kg-btn2'));
        if (r) acts.append(btn(t('del'), () => { if (confirm(t('confirmDel'))) { localStorage.removeItem(KEY(s)); savesScreen(backTo); } }, 'kg-btn kg-btn-s kg-btn3'));
        row.append(acts); list.append(row);
      }
      box.append(list, btn(t('back'), backTo, 'kg-btn kg-btn2'));
    });
  }

  function settingsScreen(backTo) {
    screen(box => {
      box.append(el('h2', '', esc(t('settings'))));
      const form = el('div', 'kg-settings');
      const group = title => form.append(el('h3', '', esc(t(title))));
      const row = (label, control) => { const r = el('label', 'kg-row'); r.append(el('span', '', esc(label)), control); form.append(r); };
      const seg = (key, opts) => {
        const w = el('div', 'kg-seg');
        for (const [val, label] of opts) {
          const b = el('button', SET[key] === val ? 'on' : '', esc(label));
          b.onclick = e => { e.preventDefault(); SET[key] = val; applySettings(); settingsScreen(backTo); };
          w.append(b);
        }
        return w;
      };
      const range = (key, min, max, step = 1) => {
        const w = el('div', 'kg-range'), i = el('input'), out = el('output', '', SET[key]);
        Object.assign(i, { type: 'range', min, max, step, value: SET[key] });
        i.oninput = () => { SET[key] = +i.value; out.textContent = i.value; applySettings(); };
        w.append(i, out); return w;
      };
      const tog = key => seg(key, [[true, t('on')], [false, t('off')]]);

      group('gfx'); row(t('gfx'), seg('quality', [['low', t('q_low')], ['medium', t('q_medium')], ['high', t('q_high')]]));
      group('sound'); row(t('vol'), range('volume', 0, 100)); row(t('sirenvol'), range('siren', 0, 100)); row(t('clicks'), range('sfx', 0, 100));
      group('language');
      const lw = el('div', 'kg-seg');
      for (const l of ['uk', 'ru', 'en']) { const b = el('button', l === lang() ? 'on' : '', { uk: 'Українська', ru: 'Русский', en: 'English' }[l]); b.onclick = e => { e.preventDefault(); window.i18n.setLang(l); }; lw.append(b); }
      row(t('language'), lw);
      group('advanced');
      row(t('cine'), tog('cinematic')); row(t('sway'), tog('sway')); row(t('motion'), tog('motion'));
      row(t('speed0'), seg('speed0', [[1, '▶'], [4, '▶▶'], [12, '▶▶▶'], [48, '⏩']]));
      row(t('uiscale'), seg('ui', [[90, '90%'], [100, '100%'], [115, '115%'], [130, '130%']]));
      row(t('ambient'), range('ambient', 0, 100)); row(t('music'), range('music', 0, 100)); row(t('voice'), tog('voice'));
      row(t('night'), seg('night', [['auto', t('auto')], ['always', t('on')], ['never', t('off')]]));
      if (window.kyivExtras && inGame) { const b = el('button', 'kg-btn kg-btn2 kb-small', esc(t('tutorial'))); b.onclick = e => { e.preventDefault(); closeScreens(); window.kyivExtras.tutorial(); }; row(t('tutorial'), b); }
      box.append(form, btn(t('back'), backTo, 'kg-btn kg-btn2'));
    });
    settingsScreen.back = backTo;
  }

  function toast(msg) {
    const e = el('div', 'kg-toast', esc(msg)); document.body.append(e);
    setTimeout(() => e.remove(), 2200);
  }

  function begin(state) {
    G = state; queue = []; modalOpen = false; inGame = true;
    closeScreens();
    document.querySelectorAll('.kg-modal,.kg-alert').forEach(e => e.remove());
    buildHud();
    siren.ctx?.resume?.();
    paused = false; G.speed = ({ 3: 4, 8: 12 })[G.speed] || G.speed || SET.speed0; hud(); // старые сохранения: скорости 3× и 8× → 4× и 12×
    window.dispatchEvent(new CustomEvent('kyiv:start'));
    if (G.date === START && G.next === 0) { G.date = '2022-09-30'; newDay(); } // сразу события 1 октября
  }

  // ---------- цикл ----------
  function loop(ts) {
    const dt = last ? ts - last : 0; last = ts;
    if (G && inGame && !paused && !modalOpen) { acc += dt * G.speed; if (acc >= DAY_MS) { acc = 0; newDay(); } }
    if (hudEl && G && ts - (loop.clock || 0) > 250) { loop.clock = ts; const h = acc / DAY_MS * 24; hudEl.querySelector('.kg-clock').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`; window.dispatchEvent(new CustomEvent('kyiv:hour', { detail: h })); }
    requestAnimationFrame(loop);
  }
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !inGame || modalOpen) return;
    if (document.querySelector('.kg-screen')) { closeScreens(); paused = false; hud(); } else pauseMenu();
  });
  window.addEventListener('kyiv:lang', () => {
    if (hudEl) buildHud();
    const s = document.querySelector('.kg-screen');
    if (s && s.classList.contains('kg-main')) mainMenu();
    else if (s && settingsScreen.back) settingsScreen(settingsScreen.back);
  });

  // проверка баланса: игра сама проживает N дней; решения — по стратегии (0 — первый вариант, 'last' — последний, 'rnd')
  async function simulate(days, pick = 0) {
    simulating = true; const log = [];
    for (let i = 0; i < days; i++) {
      newDay();
      while (queue.length) {
        const it = queue.shift(), e = it.ev; if (!e) continue;
        if (ALERT_KINDS.has(e.kind) && window.kyivAttack) it.stats = await window.kyivAttack.play(e, { cinematic: false, ad: 0.85 + G.gov / 400 });
        applyEffects(Object.assign({}, e.effects));
        if (e.kind === 'bridge') bridgeHit(e);
        let opts = e.options || (e.split ? null : kindOptions(e, it.stats));
        if (opts && opts.length) {
          const o = opts[pick === 'last' ? opts.length - 1 : pick === 'rnd' ? Math.floor(Math.random() * opts.length) : 0];
          if (!(o.effects && o.effects.budget < 0 && -o.effects.budget > G.budget)) { if (o.onPick) o.onPick(); applyEffects(o.effects || {}); }
        } else if (e.choice) applyEffects({ trust: 4, budget: -150 });
      }
      if (G.date.endsWith('-01') || i === days - 1) { const p = power() || {}; log.push({ date: G.date, budget: Math.round(G.budget), trust: Math.round(G.trust), off: p.cityOff, water: Math.round(G.water), heat: Math.round(G.heat), transit: Math.round(G.transit), econ: Math.round(G.econ || 0), safety: Math.round(G.safety || 0), morale: Math.round(G.morale || 0), debt: Math.round(G.debt || 0) }); }
    }
    simulating = false; hud();
    return log;
  }

  const api = {
    simulate, _new: () => { G = fresh(); G.date = '2022-09-30'; inGame = true; queue = []; },
    get G() { return G; }, get H() { return H; }, get IMG() { return IMG; }, get GRID() { return GRID; }, get settings() { return SET; },
    L, t, lang, esc, el, fmtDate, power, applyEffects, hud, toast, boom, queue: item => { queue.push(item); pump(); },
    get inGame() { return inGame; },
    get hour() { return acc / DAY_MS * 24; }, // 0–24: время суток
    pause(v) { paused = v; hud(); }
  };
  window.kyivGame = api;

  const v = '?v=' + VERSION;
  Promise.all([
    fetch('data/history.json' + v).then(r => r.json()),
    fetch('data/history-images.json' + v).then(r => r.json()).catch(() => ({})),
    fetch('data/grid.json' + v).then(r => r.json()).catch(() => null),
    window.i18n ? window.i18n.ready : null
  ]).then(([h, img, grid]) => {
    H = h.events; IMG = img; GRID = grid;
    applySettings();
    const wait = setInterval(() => { if (window.kyivViewer) { clearInterval(wait); applySettings(); } }, 300);
    mainMenu(); requestAnimationFrame(loop);
  }).catch(e => { document.body.append(el('div', 'kg-modal', `<div class="kg-card">Error: ${esc(e.message)}</div>`)); });
})();
