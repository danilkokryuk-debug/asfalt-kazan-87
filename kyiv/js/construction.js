// Режим стройки: проекты города проходят этапы ТЭО → проект → тендер → стройка → ввод. Деньги выделяет игрок,
// по ходу — задержки, подорожание, скандалы, удары по стройплощадке. Готовый объект меняет показатели города.
(function () {
  'use strict';
  const T = {
    title: ['Будівництво', 'Строительство', 'Construction'],
    tabAvail: ['Доступні', 'Доступные', 'Available'], tabWork: ['У роботі', 'В работе', 'In progress'], tabDone: ['Збудовано', 'Построено', 'Completed'],
    cost: ['Кошторис', 'Смета', 'Budget'], term: ['Строк будівництва', 'Срок строительства', 'Build time'], days: ['дн.', 'дн.', 'days'],
    gives: ['Дасть місту', 'Даст городу', 'Gives the city'], start: ['Почати ТЕО', 'Начать ТЭО', 'Start feasibility study'],
    pickSite: ['Обрати місце на мапі', 'Выбрать место на карте', 'Pick a site on the map'], pickHint: ['Клацніть на мапі, де будувати. Esc — скасувати.', 'Кликните на карте, где строить. Esc — отмена.', 'Click on the map where to build. Esc to cancel.'],
    site: ['Місце', 'Место', 'Site'], chosen: ['обрано', 'выбрано', 'chosen'],
    stage: ['Етап', 'Этап', 'Stage'], left: ['залишилось', 'осталось', 'left'],
    tender: ['Оберіть підрядника', 'Выберите подрядчика', 'Choose a contractor'], sign: ['Підписати договір', 'Подписать договор', 'Sign the contract'],
    funding: ['Фінансування на день', 'Финансирование в день', 'Funding per day'], recommended: ['рекомендовано', 'рекомендовано', 'recommended'],
    eta: ['Завершення приблизно', 'Завершение примерно', 'Estimated finish'], paused: ['на паузі', 'на паузе', 'paused'],
    open: ['Урочисто відкрити', 'Торжественно открыть', 'Open ceremonially'], opened: ['Відкрито', 'Открыто', 'Opened'],
    noMoney: ['Не вистачає бюджету', 'Не хватает бюджета', 'Not enough budget'], spent: ['Витрачено', 'Потрачено', 'Spent'],
    log: ['Журнал', 'Журнал', 'Log'], show: ['Показати на мапі', 'Показать на карте', 'Show on map'], close: ['Закрити', 'Закрыть', 'Close'],
    btn: ['Будівництво', 'Стройка', 'Build'], none: ['Поки нічого немає', 'Пока ничего нет', 'Nothing here yet'],
    c_open: ['Відкриті торги (Prozorro)', 'Открытые торги (Prozorro)', 'Open tender (Prozorro)'],
    c_open_d: ['Ринкова ціна; можливі скарги й затримка', 'Рыночная цена; возможны жалобы и задержка', 'Market price; complaints may delay'],
    c_good: ['Надійний підрядник', 'Надёжный подрядчик', 'Reliable contractor'], c_good_d: ['Дорожче, швидше, майже без ризиків', 'Дороже, быстрее, почти без рисков', 'Pricier, faster, almost no risk'],
    c_cheap: ['Найдешевша пропозиція', 'Самое дешёвое предложение', 'Cheapest bid'], c_cheap_d: ['Економія, але повільно й ризик скандалу', 'Экономия, но медленно и риск скандала', 'Savings, but slow and scandal-prone'],
    e_delay: ['Затримка постачання матеріалів', 'Задержка поставки материалов', 'Material deliveries delayed'],
    e_price: ['Подорожчання металу й бетону', 'Подорожание металла и бетона', 'Steel and concrete prices up'],
    e_scandal: ['Скандал: підрядник завищив ціни', 'Скандал: подрядчик завысил цены', 'Scandal: contractor inflated prices'],
    e_complaint: ['Скарга в АМКУ зупинила тендер', 'Жалоба в АМКУ остановила тендер', 'Antimonopoly complaint froze the tender'],
    e_hit: ['Уламки пошкодили будмайданчик', 'Обломки повредили стройплощадку', 'Debris damaged the site'],
    e_winter: ['Морози сповільнили роботи', 'Морозы замедлили работы', 'Frost slowed the works'],
    fx_transit: ['транспорт', 'транспорт', 'transit'], fx_trust: ['довіра', 'доверие', 'trust'], fx_gens: ['МВт генерації', 'МВт генерации', 'MW generation'],
    fx_heat: ['тепло', 'тепло', 'heat'], fx_water: ['вода', 'вода', 'water'], fx_protect: ['захист мереж', 'защита сетей', 'grid protection'],
    fx_shelters: ['укриття', 'укрытия', 'shelters'], fx_med: ['медицина', 'медицина', 'healthcare'], fx_boilers: ['котельня', 'котельная', 'boiler house'], fx_pumpsBackup: ['резерв насосів', 'резерв насосов', 'pump backup']
  };
  const CAT = { metro: ['🚇', '#2563eb'], bridge: ['🌉', '#14b8a6'], road: ['🛣', '#64748b'], transport: ['🚋', '#0d9488'], energy: ['⚡', '#f59e0b'], water: ['💧', '#0ea5e9'], heat: ['🔥', '#ef4444'], shelter: ['🛡', '#8b5cf6'], health: ['✚', '#e11d48'] };
  const CONTRACT = { open: { price: 1, speed: 1, risk: 0.15 }, good: { price: 1.2, speed: 1.25, risk: 0.03 }, cheap: { price: 0.8, speed: 0.85, risk: 0.35 } };
  const ORDER = ['study', 'design', 'tender', 'build', 'launch'];

  let game, D = null, screenEl = null, tab = 'avail', openId = null, picking = null;
  const tt = k => game.L(T[k]), L = o => game.L(o), esc = s => game.esc(s);
  const G = () => game.G;
  const fmt = n => Math.round(n).toLocaleString();
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + Math.round(n)); return x.toISOString().slice(0, 10); };
  const proj = id => D.projects.find(p => p.id === id.split('#')[0]);
  const st = () => (G().build ||= {});

  // ---------- логика ----------
  function begin(p, site) {
    const S = st(), n = p.repeatable ? Object.keys(S).filter(k => k.startsWith(p.id + '#')).length + 1 : 0;
    const key = p.repeatable ? `${p.id}#${n}` : p.id;
    const cost = p.cost * D.stages.study.share;
    if (G().budget < cost) return game.toast(tt('noMoney'));
    G().budget -= cost;
    S[key] = { stage: 'study', until: addDays(G().date, D.stages.study.days), site: site || p.site, spent: cost, progress: 0, funding: 0, log: [] };
    note(key, game.L(D.stages.study.name));
    openId = key; tab = 'work'; render(); drawSites();
  }
  function note(key, text) { const s = st()[key]; s.log.unshift(`${game.fmtDate(G().date)} — ${text}`); s.log.length = Math.min(s.log.length, 12); }
  function advance(key) {
    const s = st()[key], p = proj(key), i = ORDER.indexOf(s.stage), next = ORDER[i + 1];
    if (next === 'design') {
      const c = p.cost * D.stages.design.share;
      if (G().budget < c) { s.until = addDays(G().date, 3); return note(key, tt('noMoney')); }
      G().budget -= c; s.spent += c; s.stage = 'design'; s.until = addDays(G().date, D.stages.design.days);
    } else if (next === 'tender') { s.stage = 'tender'; s.until = null; }
    s.log && note(key, game.L(D.stages[s.stage].name));
  }
  function sign(key, c) {
    const s = st()[key], p = proj(key), k = CONTRACT[c];
    s.contract = c; s.buildCost = p.cost * D.stages.build.share * k.price; s.stage = 'build';
    s.funding = Math.round(s.buildCost / (p.buildDays / k.speed));
    if (c === 'open' && Math.random() < 0.3) { s.frozenUntil = addDays(G().date, 10 + Math.random() * 20); note(key, tt('e_complaint')); }
    note(key, `${tt('stage')}: ${game.L(D.stages.build.name)} · ${tt('c_' + c)}`);
    render(); drawSites();
  }
  function finish(key) {
    const s = st()[key], p = proj(key), g = G(), c = p.cost * D.stages.launch.share;
    if (g.budget < c) return game.toast(tt('noMoney'));
    g.budget -= c; s.spent += c; s.stage = 'done'; s.doneDate = g.date;
    const fx = p.effects;
    if (fx.gens) g.gens += fx.gens;
    if (fx.protect) g.protect = Math.min(0.75, g.protect + fx.protect);
    if (fx.shelters) g.shelters = Math.min(100, g.shelters + fx.shelters);
    if (fx.med) g.med += fx.med;
    if (fx.boilers) g.boilers += fx.boilers;
    if (fx.pumpsBackup) g.pumpsBackup = true;
    // транспорт и доверие — постоянная прибавка к максимуму через бонус
    g.bonus = g.bonus || { transit: 0 };
    if (fx.transit) g.bonus.transit += fx.transit;
    game.applyEffects({ trust: (fx.trust || 0) + 2, water: fx.water || 0, heat: fx.heat || 0, transit: fx.transit || 0 });
    note(key, tt('opened'));
    game.toast(`${tt('opened')}: ${L(p.name)}`);
    tab = 'done'; render(); drawSites(); game.hud();
  }

  function daily(g, gm) {
    game = gm; if (!D) return;
    const winter = +g.date.slice(5, 7) >= 12 || +g.date.slice(5, 7) <= 2;
    for (const [key, s] of Object.entries(g.build || {})) {
      const p = proj(key);
      if ((s.stage === 'study' || s.stage === 'design') && g.date >= s.until) advance(key);
      if (s.stage !== 'build' || (s.frozenUntil && g.date < s.frozenUntil)) continue;
      const pay = Math.min(s.funding, g.budget > 0 ? s.funding : 0, Math.max(0, s.buildCost * (1 - s.progress)));
      if (!pay) continue;
      g.budget -= pay; s.spent += pay;
      s.progress = Math.min(1, s.progress + pay / s.buildCost * CONTRACT[s.contract].speed * (winter ? 0.8 : 1));
      // риски стройки
      const r = Math.random(), risk = CONTRACT[s.contract].risk;
      if (r < 0.004) { s.progress = Math.max(0, s.progress - 0.03); note(key, tt('e_delay')); }
      else if (r < 0.007) { s.buildCost *= 1.05; note(key, tt('e_price')); }
      else if (r < 0.007 + risk * 0.004) {
        s.buildCost *= 1.1; note(key, tt('e_scandal'));
        gm.queue({ ev: { kind: 'corruption', date: g.date, title: T.e_scandal, text: { uk: `Журналісти з'ясували, що на об'єкті «${p.name.uk}» ціни завищено.`, ru: `Журналисты выяснили, что на объекте «${p.name.ru}» цены завышены.`, en: `Reporters found inflated prices on the "${p.name.en}" project.` },
          options: [{ label: { uk: 'Розірвати договір і новий тендер', ru: 'Расторгнуть договор и новый тендер', en: 'Cancel the contract, re-tender' }, effects: { trust: 3 } }, { label: { uk: 'Добудувати з цим підрядником', ru: 'Достроить с этим подрядчиком', en: 'Finish with this contractor' }, effects: { trust: -5 } }] } });
      }
      if (winter && Math.random() < 0.01) note(key, tt('e_winter'));
      if (s.progress >= 1) { s.stage = 'launch'; note(key, game.L(D.stages.launch.name)); gm.toast(`${L(p.name)}: ${game.L(D.stages.launch.name)}`); }
    }
    if (screenEl) render();
    drawSites();
  }

  // удар рядом со стройкой — откат прогресса (зовёт attack.js)
  function hitNear(lon, lat) {
    const g = G(); if (!g || !g.build) return;
    for (const [key, s] of Object.entries(g.build)) {
      if (s.stage !== 'build' || !Array.isArray(s.site)) continue;
      if (Math.hypot((s.site[0] - lon) * 0.64, s.site[1] - lat) < 0.015) { s.progress = Math.max(0, s.progress - 0.06); note(key, tt('e_hit')); }
    }
  }

  // ---------- карта ----------
  let ds = null; const iconCache = {};
  function siteIcon(cat, prog, done) {
    const key = cat + Math.round(prog * 20) + done;
    if (iconCache[key]) return iconCache[key];
    const cv = document.createElement('canvas'); cv.width = cv.height = 56; const g = cv.getContext('2d'), [glyph, col] = CAT[cat] || ['🏗', '#f59e0b'];
    g.fillStyle = done ? col : '#1a1f27'; g.beginPath(); g.arc(28, 28, 20, 0, Math.PI * 2); g.fill();
    g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.15)'; g.beginPath(); g.arc(28, 28, 24, 0, Math.PI * 2); g.stroke();
    if (!done) { g.strokeStyle = '#ffb547'; g.beginPath(); g.arc(28, 28, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); g.stroke(); }
    g.font = '20px "Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(done ? glyph : '🏗', 28, 29);
    return (iconCache[key] = cv);
  }
  function drawSites() {
    const v = window.kyivViewer; if (!v || !G()) return;
    if (!ds) { ds = new Cesium.CustomDataSource('build'); v.dataSources.add(ds); }
    ds.entities.removeAll();
    for (const [key, s] of Object.entries(G().build || {})) {
      if (!Array.isArray(s.site)) continue;
      const p = proj(key);
      const e = ds.entities.add({ position: Cesium.Cartesian3.fromDegrees(s.site[0], s.site[1]),
        billboard: { image: siteIcon(p.cat, s.progress || 0, s.stage === 'done'), scaleByDistance: new Cesium.NearFarScalar(1500, 1, 35000, 0.55), disableDepthTestDistance: Number.POSITIVE_INFINITY } });
      e.kind = 'project'; e.projectId = key;
    }
    v.scene.requestRender();
  }

  // ---------- окно ----------
  const img = p => {
    const m = p.image && game.IMG[p.image];
    if (m) return `<div class="kb-img" style="background-image:url('${esc(m.thumb)}')"><small>${esc([m.author, m.license].filter(Boolean).join(', '))}</small></div>`;
    const [glyph, col] = CAT[p.cat] || ['🏗', '#f59e0b'];
    return `<div class="kb-img kb-art" style="--c:${col}"><span>${glyph}</span></div>`;
  };
  const fxList = p => Object.entries(p.effects).map(([k, v]) => `<span class="kb-fx">${v === true ? '' : (typeof v === 'number' && v < 1 ? '+' + Math.round(v * 100) + '%' : '+' + v)} ${esc(tt('fx_' + k))}</span>`).join('');
  function stepper(s) {
    const cur = s.stage === 'done' ? 5 : ORDER.indexOf(s.stage);
    return `<ol class="kb-steps">${ORDER.map((k, i) => `<li class="${i < cur ? 'done' : i === cur ? 'now' : ''}"><i>${i < cur ? '✓' : i + 1}</i><span>${esc(game.L(D.stages[k].name))}</span></li>`).join('')}</ol>`;
  }

  function detail(key) {
    const s = st()[key], p = proj(key), g = G();
    let body = '';
    if (s.stage === 'study' || s.stage === 'design') {
      const total = D.stages[s.stage].days, left = Math.max(0, Math.round((new Date(s.until) - new Date(g.date)) / 864e5));
      body = `<div class="kb-prog"><i style="width:${100 - left / total * 100}%"></i></div><p>${esc(game.L(D.stages[s.stage].name))}: ${esc(tt('left'))} ${left} ${esc(tt('days'))}</p>`;
    } else if (s.stage === 'tender') {
      body = `<h4>${esc(tt('tender'))}</h4><div class="kb-contracts">${Object.entries(CONTRACT).map(([c, k]) => `<button class="kb-contract" data-sign="${c}"><b>${esc(tt('c_' + c))}</b><small>${esc(tt('c_' + c + '_d'))}</small><span>${fmt(p.cost * D.stages.build.share * k.price)} ${esc(game.t('mln'))} · ${Math.round(p.buildDays / k.speed)} ${esc(tt('days'))}</span></button>`).join('')}</div>`;
    } else if (s.stage === 'build') {
      const rec = Math.round(s.buildCost / p.buildDays * CONTRACT[s.contract].speed), daysLeft = s.funding ? (s.buildCost * (1 - s.progress)) / s.funding : Infinity;
      body = `<div class="kb-prog big"><i style="width:${s.progress * 100}%"></i><b>${Math.round(s.progress * 100)}%</b></div>
        ${s.frozenUntil && g.date < s.frozenUntil ? `<p class="kg-warn">${esc(tt('e_complaint'))}</p>` : ''}
        <label class="kb-fund"><span>${esc(tt('funding'))}</span><input type="range" min="0" max="${Math.max(rec * 3, 10)}" step="1" value="${s.funding}" data-fund="${esc(key)}"><output>${s.funding} ${esc(game.t('mln'))}</output></label>
        <p class="kb-hint">${esc(tt('recommended'))}: ${rec} · ${esc(tt('eta'))}: ${isFinite(daysLeft) ? esc(game.fmtDate(addDays(g.date, daysLeft))) : esc(tt('paused'))}</p>`;
    } else if (s.stage === 'launch') body = `<button class="kg-btn kg-btn-wide" data-finish="${esc(key)}">🎉 ${esc(tt('open'))} · −${fmt(p.cost * D.stages.launch.share)} ${esc(game.t('mln'))}</button>`;
    else if (s.stage === 'done') body = `<p class="kb-done">✓ ${esc(tt('opened'))} ${esc(game.fmtDate(s.doneDate))}</p>`;
    return `<div class="kb-detail">${img(p)}<div class="kb-head"><h3>${esc(L(p.name))}${key.includes('#') ? ' #' + key.split('#')[1] : ''}</h3>
      <div class="kb-meta">${esc(tt('spent'))}: ${fmt(s.spent)} / ${fmt(p.cost)} ${esc(game.t('mln'))}</div></div>
      ${stepper(s)}${body}
      <div class="kb-gives">${esc(tt('gives'))}: ${fxList(p)}</div>
      ${Array.isArray(s.site) ? `<button class="kg-btn kg-btn2 kb-small" data-show="${esc(key)}">📍 ${esc(tt('show'))}</button>` : ''}
      <h4>${esc(tt('log'))}</h4><ul class="kb-log">${s.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
  }

  function render() {
    if (!screenEl || !game.G) return;
    const S = st();
    const works = Object.entries(S).filter(([, s]) => s.stage !== 'done'), dones = Object.entries(S).filter(([, s]) => s.stage === 'done');
    const avail = D.projects.filter(p => p.repeatable || !S[p.id]).filter(p => !p.from || G().date >= p.from);
    const card = (p, key, s) => `<button class="kb-card${openId === (key || p.id) ? ' on' : ''}" data-open="${esc(key || p.id)}">${img(p)}<span class="kb-card-txt"><b>${esc(L(p.name))}${key && key.includes('#') ? ' #' + key.split('#')[1] : ''}</b>
      <small>${s ? esc(s.stage === 'done' ? tt('opened') : game.L(D.stages[s.stage].name)) + (s.stage === 'build' ? ` · ${Math.round(s.progress * 100)}%` : '') : `${fmt(p.cost)} ${esc(game.t('mln'))} · ${p.buildDays} ${esc(tt('days'))}`}</small></span></button>`;
    const list = tab === 'avail' ? avail.map(p => card(p)) : (tab === 'work' ? works : dones).map(([k, s]) => card(proj(k), k, s));
    let right = '';
    if (openId && S[openId]) right = detail(openId);
    else if (openId && proj(openId)) {
      const p = proj(openId);
      right = `<div class="kb-detail">${img(p)}<div class="kb-head"><h3>${esc(L(p.name))}</h3></div><p>${esc(L(p.desc))}</p>
        <div class="kb-facts"><div><small>${esc(tt('cost'))}</small><b>${fmt(p.cost)} ${esc(game.t('mln'))}</b></div><div><small>${esc(tt('term'))}</small><b>${p.buildDays} ${esc(tt('days'))}</b></div></div>
        <div class="kb-gives">${esc(tt('gives'))}: ${fxList(p)}</div>
        ${stepper({ stage: 'study' }).replace('class="now"', '')}
        ${p.site === 'choose' ? `<button class="kg-btn kg-btn-wide" data-pick="${esc(p.id)}">📍 ${esc(tt('pickSite'))}</button>`
          : `<button class="kg-btn kg-btn-wide" data-start="${esc(p.id)}">${esc(tt('start'))} · −${fmt(p.cost * D.stages.study.share)} ${esc(game.t('mln'))}</button>`}</div>`;
    }
    screenEl.innerHTML = `<div class="kb-win"><div class="kb-top"><h2>🏗 ${esc(tt('title'))}</h2>
      <div class="kb-tabs">${[['avail', 'tabAvail', avail.length], ['work', 'tabWork', works.length], ['done', 'tabDone', dones.length]].map(([k, l, n]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${esc(tt(l))} <i>${n}</i></button>`).join('')}</div>
      <button class="kb-x" data-close aria-label="${esc(tt('close'))}">×</button></div>
      <div class="kb-body"><div class="kb-list">${list.join('') || `<p class="kb-none">${esc(tt('none'))}</p>`}</div><div class="kb-right">${right}</div></div></div>`;
  }

  function openScreen(id) {
    game = window.kyivGame; if (!game || !game.inGame) return;
    if (id) { openId = id; const s = st()[id]; tab = !s ? 'avail' : s.stage === 'done' ? 'done' : 'work'; }
    if (!screenEl) { screenEl = document.createElement('div'); screenEl.className = 'kb-screen'; document.body.append(screenEl); }
    render();
  }
  function closeScreen() { screenEl?.remove(); screenEl = null; }

  document.addEventListener('click', e => {
    if (!screenEl || !screenEl.contains(e.target)) return;
    const d = e.target.closest('[data-tab],[data-open],[data-start],[data-pick],[data-sign],[data-finish],[data-show],[data-close]');
    if (!d) return;
    if (d.dataset.close !== undefined) return closeScreen();
    if (d.dataset.tab) { tab = d.dataset.tab; openId = null; return render(); }
    if (d.dataset.open) { openId = d.dataset.open; return render(); }
    if (d.dataset.start) return begin(proj(d.dataset.start));
    if (d.dataset.sign) return sign(openId, d.dataset.sign);
    if (d.dataset.finish) return finish(d.dataset.finish);
    if (d.dataset.show) { const s = st()[d.dataset.show]; closeScreen(); window.kyivMap.flyNear({ lon: s.site[0], lat: s.site[1] }); return; }
    if (d.dataset.pick) {
      picking = d.dataset.pick; closeScreen(); game.toast(tt('pickHint'));
      window.kyivMap.pickPoint((lon, lat) => { const p = proj(picking); picking = null; if (lon == null) return openScreen(p.id); openScreen(); begin(p, [lon, lat]); });
    }
  });
  document.addEventListener('change', e => {
    const i = e.target.closest('[data-fund]'); if (!i || !screenEl) return;
    st()[i.dataset.fund].funding = +i.value; render();
  });
  document.addEventListener('input', e => {
    const i = e.target.closest('[data-fund]'); if (!i) return;
    i.nextElementSibling.textContent = `${i.value} ${game.t('mln')}`;
  });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && screenEl) { e.stopPropagation(); closeScreen(); } }, true);

  (window.kyivDaily ||= []).push(daily);
  fetch('data/projects.json?v=0.5.0').then(r => r.json()).then(d => { D = d; });
  window.addEventListener('kyiv:start', () => { game = window.kyivGame; setTimeout(drawSites, 500); });
  window.addEventListener('kyiv:menu', () => { closeScreen(); ds && ds.entities.removeAll(); });
  window.addEventListener('kyiv:lang', () => { if (screenEl) render(); });
  window.kyivBuild = { open: openScreen, close: closeScreen, hitNear };
})();
