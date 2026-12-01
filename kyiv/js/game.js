// Игровой слой поверх карты: главное меню, сохранения, настройки, время, ресурсы города, тревоги и реальные события.
// Нужны: window.i18n (js/i18n.js), data/*.json, sim/power.js. Атаки рисует js/attack.js, панель управления — js/govpanel.js.
(function () {
  'use strict';
  const VERSION = '0.2.1';
  const START = '2022-10-01';
  const TEST = new URLSearchParams(location.search).has('test'); // ?test — отдельные ячейки, игра игрока не трогается
  const KEY = s => `kyiv.${TEST ? 'test.' : ''}save.${s}`;
  const SLOTS = ['auto', '1', '2', '3'];
  const DAY_MS = 3000; // игровой день при скорости 1×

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
    download: ['Завантажити файл запуску для ПК', 'Скачать файл запуска для ПК', 'Download the PC launcher']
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
    truce: ['Пауза', 'Пауза', 'Pause'], mobilization: ['Мобілізація', 'Мобилизация', 'Mobilization']
  };
  const ALERT_KINDS = new Set(['strike', 'energy', 'heat', 'bridge']);

  // ---------- настройки ----------
  const SET_KEY = 'kyiv.settings';
  const DEF = { quality: 'medium', volume: 80, siren: 70, cinematic: true, sway: true, speed0: 1, ui: 100, motion: false };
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
    mob: { bron: 20, checkpoints: 0, last: null }, curfew: true, gov: 60, bridges: {}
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
    return window.KyivPower.powerState(grid, { date: G.date, season: season(G.date), damage: G.damage, nationalFactor: G.national });
  }
  function hitGrid(pct) { // pct < 0 — доля города без света по сценарию события; защита подстанций смягчает
    if (!GRID) return;
    const k = Math.abs(pct) / 100 * (1 - 0.6 * G.protect), all = [...GRID.plants, ...GRID.imports];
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
    if (fx.trust) G.trust = clamp(G.trust + fx.trust, 0, 100);
    if (fx.budget) G.budget += fx.budget;
    if (fx.gov) G.gov = clamp(G.gov + fx.gov, 0, 100);
  }
  function bridgeHit(ev) {
    const ids = /south/.test(ev.id || '') ? ['pivdennyi'] : /north/.test(ev.id || '') ? ['pivnichnyi'] : ['pivdennyi', 'pivnichnyi', 'metro'];
    for (const id of ids) G.bridges[id] = { state: 'damaged', mode: 'closed', since: G.date };
  }

  // ---------- день ----------
  function newDay() {
    G.date = addDay(G.date);
    const crewK = 0.6 + G.mob.bron / 100 * 0.8; // бронь сохраняет людей в бригадах
    const repair = (0.02 + 0.012 * G.crews) * crewK;
    for (const id in G.damage) G.damage[id] = Math.max(0, G.damage[id] - repair);
    G.national = Math.min(1, G.national + 0.01);
    G.water = Math.min(100, G.water + 4 + (G.pumpsBackup ? 2 : 0));
    G.heat = Math.min(100, G.heat + 3 + G.boilers);
    G.transit = Math.min(100, G.transit + 3);
    const p = power();
    G.budget += 12 - (p ? p.cityOff : 0) * 2 - G.crews * 1.5; // shortcut: плоский доход, заменить бюджетом по статьям (налоги, трансферты)
    if (p && p.cityOff > 8) G.trust = clamp(G.trust - 0.3 + G.punkty * 0.05, 0, 100);
    if (p && p.criticalServed < 1) G.water = Math.min(G.water, Math.round(100 * p.criticalServed) + (G.pumpsBackup ? 30 : 0));
    if (window.kyivGov) window.kyivGov.daily(G, api);

    while (G.next < H.length && H[G.next].date <= G.date) queue.push({ ev: H[G.next++] });
    if (G.next >= H.length && !G.sandboxShown) { G.sandboxShown = true; queue.push({ info: t('sandbox') }); }
    // пока идёт реальная хроника — только реальные события; случайные удары — в свободной игре после неё
    if (G.next >= H.length && Math.random() < 0.08) {
      const bridge = Math.random() < 0.25;
      queue.push({ ev: { id: bridge ? 'rnd-bridges' : 'rnd', kind: bridge ? 'bridge' : 'strike', date: G.date, title: S.rnd, text: S.rndtext,
        attack: { drones: 40 + Math.round(Math.random() * 300), cruise: Math.round(Math.random() * 20), ballistic: Math.round(Math.random() * 12) },
        effects: { power: -10 - Math.round(Math.random() * 20), trust: -1 } } });
    }
    if (G.trust <= 0 && !G.over) { G.over = true; queue.push({ info: t('over'), end: true }); }
    save('auto'); hud(); pump();
  }

  // ---------- очередь событий ----------
  function pump() {
    if (modalOpen || !queue.length) return;
    const item = queue.shift();
    if (item.ev && ALERT_KINDS.has(item.ev.kind)) alertThen(item);
    else card(item);
  }
  function alertThen(item) {
    modalOpen = true;
    const a = el('div', 'kg-alert', `<div class="kg-alert-box"><div class="kg-alert-title">${esc(t('alert'))}</div><div>${esc(t('alertsub'))}</div></div>`);
    document.body.append(a);
    siren(true);
    setTimeout(() => {
      a.remove();
      const done = stats => {
        siren(false);
        const c = el('div', 'kg-alert kg-clear', `<div class="kg-alert-box"><div class="kg-alert-title">${esc(t('clear'))}</div></div>`);
        document.body.append(c);
        setTimeout(() => { c.remove(); item.stats = stats; card(item); }, 1400);
      };
      if (window.kyivAttack) window.kyivAttack.play(item.ev, { cinematic: SET.cinematic && !SET.motion, ad: 0.85 + G.gov / 400 }).then(done);
      else done(null);
    }, 3500);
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
          <div class="kg-sum-row kg-bad"><span>${esc(t('hits'))}</span><b>${s.hits}</b></div>`));
      }
      if (img) c.append(el('figure', 'kg-fig', `<img src="${esc(img.thumb)}" alt="" loading="lazy"><figcaption>${esc(t('photo'))}: <a href="${esc(img.page)}" target="_blank" rel="noopener">${esc(img.author || 'Wikimedia Commons')}</a>, ${esc(img.license)}</figcaption>`));
      c.append(el('p', 'kg-text', esc(L(e.text))));
      if (e.source) c.append(el('div', '', `<a class="kg-src" href="${esc(e.source)}" target="_blank" rel="noopener">${esc(t('source'))}</a>`));
      applyEffects(e.effects);
      if (e.kind === 'bridge') bridgeHit(e);
    }
    const btns = el('div', 'kg-btns');
    const done = fx => {
      applyEffects(fx); box.remove(); modalOpen = false; save('auto'); hud();
      if (item.end) { G = null; localStorage.removeItem(KEY('auto')); return mainMenu(); }
      pump();
    };
    const options = item.ev && item.ev.options; // свои варианты события (govpanel и др.)
    const choice = !options && item.ev && item.ev.choice && L(item.ev.choice);
    const parts = choice ? choice.split(/\s+(?:или|чи|or)\s+/) : [];
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    if (options) for (const o of options) { const b = el('button', 'kg-btn', esc(L(o.label))); b.onclick = () => done(o.effects); btns.append(b); }
    else if (parts.length === 2) {
      // shortcut: у реальных выборов пока одинаковые последствия (A — дорого и честно, B — дёшево и рискованно); дать каждому событию свои effects
      const a = el('button', 'kg-btn', esc(cap(parts[0]))); a.onclick = () => done({ trust: 4, budget: -150 });
      const b = el('button', 'kg-btn kg-btn2', esc(cap(parts[1]))); b.onclick = () => done({ trust: -4 });
      btns.append(a, b);
    } else { const ok = el('button', 'kg-btn', esc(t('ok'))); ok.onclick = () => done(); btns.append(ok); }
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

  // ---------- HUD ----------
  let hudEl;
  function hud() {
    if (!hudEl || !G) return;
    const p = power();
    const meter = (k, v, warn) => `<span class="kg-m${warn ? ' kg-warn' : ''}"><b>${esc(t(k))}</b> ${v}</span>`;
    hudEl.querySelector('.kg-date').textContent = fmtDate(G.date);
    hudEl.querySelector('.kg-meters').innerHTML =
      meter('budget', `${Math.round(G.budget).toLocaleString()} ${esc(t('mln'))}`, G.budget < 0) +
      meter('trust', `${Math.round(G.trust)}%`, G.trust < 30) +
      (p ? meter('power', p.cityOff ? `${p.cityOff} ${esc(t('offh'))}` : esc(t('noout')), p.cityOff > 0) : '') +
      meter('water', `${Math.round(G.water)}%`, G.water < 80) +
      meter('heat', `${Math.round(G.heat)}%`, G.heat < 80) +
      meter('transit', `${Math.round(G.transit)}%`, G.transit < 80);
    hudEl.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', paused ? b.dataset.speed === '0' : +b.dataset.speed === G.speed));
    window.dispatchEvent(new CustomEvent('kyiv:tick'));
  }
  function buildHud() {
    hudEl?.remove();
    hudEl = el('div', 'kg-hud');
    hudEl.innerHTML = `<button class="kg-menu-btn" aria-label="${esc(t('menu'))}">☰</button>
      <div class="kg-brand"><span class="kg-beta">${esc(t('beta'))}</span><span>${esc(t('title'))}</span></div>
      <div class="kg-date"></div>
      <div class="kg-speed"><button data-speed="0" aria-label="${esc(t('pause'))}">❚❚</button><button data-speed="1">▶</button><button data-speed="3">▶▶</button><button data-speed="8">▶▶▶</button></div>
      <div class="kg-meters"></div>`;
    hudEl.querySelector('.kg-menu-btn').onclick = pauseMenu;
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
      return { savedAt: raw.savedAt || 0, G: Object.assign(f, g, { mob: Object.assign(f.mob, g.mob) }) };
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
    document.querySelector('.kg-screen')?.remove();
    const w = el('div', 'kg-screen ' + cls), box = el('div', 'kg-screen-box');
    w.append(box); inner(box); document.body.append(w);
    return w;
  }
  const btn = (label, fn, cls = 'kg-btn') => { const b = el('button', cls, esc(label)); b.onclick = fn; return b; };
  const closeScreens = () => document.querySelectorAll('.kg-screen').forEach(e => e.remove());

  function mainMenu() {
    inGame = false; paused = true;
    hudEl?.remove(); hudEl = null;
    document.querySelectorAll('.kg-modal,.kg-alert').forEach(e => e.remove());
    window.dispatchEvent(new CustomEvent('kyiv:menu'));
    screen(box => {
      box.innerHTML = `<div class="kg-beta-big">${esc(t('beta'))}</div><h1>${esc(t('title'))}</h1><p class="kg-sub">${esc(t('sub'))}</p>`;
      const auto = read('auto'), col = el('div', 'kg-menu-col');
      col.append(btn(t('play'), () => begin(auto ? auto.G : fresh())));
      if (auto) col.append(btn(t('newgame'), () => { if (confirm(t('confirmNew'))) begin(fresh()); }, 'kg-btn kg-btn2'));
      col.append(btn(t('saves'), () => savesScreen(mainMenu), 'kg-btn kg-btn2'));
      col.append(btn(t('settings'), () => settingsScreen(mainMenu), 'kg-btn kg-btn2'));
      if (installEvt) col.append(btn(t('install'), () => { installEvt.prompt(); installEvt = null; mainMenu(); }, 'kg-btn kg-btn2'));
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
      group('sound'); row(t('vol'), range('volume', 0, 100)); row(t('sirenvol'), range('siren', 0, 100));
      group('language');
      const lw = el('div', 'kg-seg');
      for (const l of ['uk', 'ru', 'en']) { const b = el('button', l === lang() ? 'on' : '', { uk: 'Українська', ru: 'Русский', en: 'English' }[l]); b.onclick = e => { e.preventDefault(); window.i18n.setLang(l); }; lw.append(b); }
      row(t('language'), lw);
      group('advanced');
      row(t('cine'), tog('cinematic')); row(t('sway'), tog('sway')); row(t('motion'), tog('motion'));
      row(t('speed0'), seg('speed0', [[1, '▶'], [3, '▶▶'], [8, '▶▶▶']]));
      row(t('uiscale'), seg('ui', [[90, '90%'], [100, '100%'], [115, '115%'], [130, '130%']]));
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
    paused = false; G.speed = G.speed || SET.speed0; hud();
    window.dispatchEvent(new CustomEvent('kyiv:start'));
    if (G.date === START && G.next === 0) { G.date = '2022-09-30'; newDay(); } // сразу события 1 октября
  }

  // ---------- цикл ----------
  function loop(ts) {
    const dt = last ? ts - last : 0; last = ts;
    if (G && inGame && !paused && !modalOpen && !G.over) { acc += dt * G.speed; if (acc >= DAY_MS) { acc = 0; newDay(); } }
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

  const api = {
    get G() { return G; }, get H() { return H; }, get GRID() { return GRID; }, get settings() { return SET; },
    L, t, lang, esc, el, fmtDate, power, applyEffects, hud, toast, boom, queue: item => { queue.push(item); pump(); },
    get inGame() { return inGame; }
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
