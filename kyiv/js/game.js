// Игровой слой поверх карты: титульный экран (BETA), время, бюджет, свет/вода/тепло, тревоги, реальные события.
// Без зависимостей. Нужны: data/history.json, data/history-images.json, data/grid.json, sim/power.js (window.KyivPower).
(function () {
  'use strict';
  const VERSION = '0.1.2';
  const START = '2022-10-01';
  const SAVE = new URLSearchParams(location.search).has('test') ? 'kyiv.save.test' : 'kyiv.save';
  const DAY_MS = 3000; // игровой день при скорости 1×

  // ---------- языки ----------
  const LANGS = ['uk', 'ru', 'en'];
  const nav = (navigator.language || '').slice(0, 2);
  let lang = localStorage.getItem('kyiv.lang') || (nav === 'uk' || nav === 'ru' ? nav : 'en');
  const S = {
    beta: { uk: 'BETA', ru: 'BETA', en: 'BETA' },
    title: { uk: 'Київ. Вистояти', ru: 'Киев. Выстоять', en: 'Kyiv: Stand Firm' },
    sub: { uk: 'Ви — голова міста. Перша воєнна осінь починається.', ru: 'Вы — глава города. Начинается первая военная осень.', en: 'You run the city. The first autumn of the war begins.' },
    start: { uk: 'Нова гра', ru: 'Новая игра', en: 'New game' },
    cont: { uk: 'Продовжити', ru: 'Продолжить', en: 'Continue' },
    note: { uk: 'Тестова версія. Події 2022–2026 реальні, з джерелами; люди — лише за посадами.', ru: 'Тестовая версия. События 2022–2026 реальные, с источниками; люди — только по должностям.', en: 'Test build. Events of 2022–2026 are real and sourced; people appear only by role.' },
    budget: { uk: 'Бюджет', ru: 'Бюджет', en: 'Budget' },
    trust: { uk: 'Довіра', ru: 'Доверие', en: 'Trust' },
    power: { uk: 'Світло', ru: 'Свет', en: 'Power' },
    water: { uk: 'Вода', ru: 'Вода', en: 'Water' },
    heat: { uk: 'Тепло', ru: 'Тепло', en: 'Heat' },
    transit: { uk: 'Транспорт', ru: 'Транспорт', en: 'Transit' },
    offh: { uk: 'год/добу без світла', ru: 'ч/сутки без света', en: 'h/day blackout' },
    noout: { uk: 'без відключень', ru: 'без отключений', en: 'no outages' },
    mln: { uk: 'млн ₴', ru: 'млн ₴', en: 'm ₴' },
    alert: { uk: 'Повітряна тривога', ru: 'Воздушная тревога', en: 'Air raid alert' },
    alertsub: { uk: 'Пройдіть до найближчого укриття', ru: 'Пройдите в ближайшее укрытие', en: 'Proceed to the nearest shelter' },
    clear: { uk: 'Відбій тривоги', ru: 'Отбой тревоги', en: 'All clear' },
    ok: { uk: 'Зрозуміло', ru: 'Понятно', en: 'Got it' },
    source: { uk: 'Джерело', ru: 'Источник', en: 'Source' },
    photo: { uk: 'Фото', ru: 'Фото', en: 'Photo' },
    over: { uk: 'Місто втратило довіру. Вас відсторонено.', ru: 'Город потерял доверие. Вас отстранили.', en: 'The city has lost trust in you. You are removed from office.' },
    sandbox: { uk: 'Реальна хроніка закінчилась. Далі — вільна гра.', ru: 'Реальная хроника закончилась. Дальше — свободная игра.', en: 'The real chronicle has ended. Free play from here.' },
    rnd: { uk: 'Нічна атака дронів', ru: 'Ночная атака дронов', en: 'Night drone attack' },
    rndtext: { uk: 'Ударні дрони атакують місто. Уламки падають у кількох районах, енергетики виїжджають на виклики.', ru: 'Ударные дроны атакуют город. Обломки падают в нескольких районах, энергетики выезжают на вызовы.', en: 'Attack drones hit the city. Debris falls in several districts; grid crews head out.' },
    bridge: { uk: 'Удар по мосту', ru: 'Удар по мосту', en: 'Bridge hit' },
    bridgetext: { uk: 'Ракета пошкодила міст через Дніпро. Затори на всіх переправах.', ru: 'Ракета повредила мост через Днепр. Пробки на всех переправах.', en: 'A missile has damaged a Dnipro bridge. Every crossing is jammed.' }
  };
  const L = o => o == null ? '' : typeof o === 'string' ? o : (o[lang] || o.uk || Object.values(o)[0]);
  const t = k => L(S[k]);
  const KIND = {
    strike: { uk: 'Удар', ru: 'Удар', en: 'Strike' }, energy: { uk: 'Енергетика', ru: 'Энергетика', en: 'Energy' },
    water: { uk: 'Вода', ru: 'Вода', en: 'Water' }, heat: { uk: 'Тепло', ru: 'Тепло', en: 'Heat' },
    metro: { uk: 'Метро', ru: 'Метро', en: 'Metro' }, bridge: { uk: 'Мости', ru: 'Мосты', en: 'Bridges' },
    civil: { uk: 'Цивільний захист', ru: 'Гражданская защита', en: 'Civil defence' }, protest: { uk: 'Протест', ru: 'Протест', en: 'Protest' },
    corruption: { uk: 'Корупція', ru: 'Коррупция', en: 'Corruption' }, security: { uk: 'Безпека', ru: 'Безопасность', en: 'Security' },
    politics: { uk: 'Політика', ru: 'Политика', en: 'Politics' }, aid: { uk: 'Допомога', ru: 'Помощь', en: 'Aid' },
    construction: { uk: 'Будівництво', ru: 'Стройка', en: 'Construction' }, culture: { uk: 'Культура', ru: 'Культура', en: 'Culture' },
    truce: { uk: 'Пауза', ru: 'Пауза', en: 'Pause' }
  };
  const ALERT_KINDS = new Set(['strike', 'energy', 'heat', 'bridge']);

  // ---------- состояние ----------
  const fresh = () => ({ date: START, budget: 5000, trust: 60, water: 100, heat: 100, transit: 100, damage: {}, national: 1, next: 0, speed: 1, over: false });
  let G = null, H = null, IMG = {}, GRID = null;
  let paused = true, acc = 0, last = 0, queue = [], modalOpen = false, audio = null;

  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const addDay = d => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
  const fmtDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString({ uk: 'uk-UA', ru: 'ru-RU', en: 'en-GB' }[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const season = d => { const m = +d.slice(5, 7); return m >= 11 || m <= 3 ? 'winter' : 'summer'; };

  // ---------- энергосистема ----------
  function power() {
    if (!GRID || !window.KyivPower) return null;
    return window.KyivPower.powerState(GRID, { date: G.date, season: season(G.date), damage: G.damage, nationalFactor: G.national });
  }
  function hitGrid(pct) { // pct < 0 — доля города, оставшаяся без света по сценарию события
    if (!GRID) return;
    const k = Math.abs(pct) / 100, all = [...GRID.plants, ...GRID.imports];
    for (const p of all) G.damage[p.id] = clamp((G.damage[p.id] || 0) + k * (0.4 + Math.random() * 0.6), 0, 1);
    // добиваем систему, пока часов без света не станет столько, сколько было в реальности (k × 24)
    const target = Math.round(k * 24);
    for (let i = 0; i < 80 && power().cityOff < target; i++) {
      if (G.national > 0) G.national = Math.max(0, G.national - 0.05);
      else for (const p of all) G.damage[p.id] = Math.min(1, (G.damage[p.id] || 0) + 0.05);
    }
  }
  function applyEffects(fx = {}) {
    if (fx.power < 0) hitGrid(fx.power);
    if (fx.water) G.water = clamp(G.water + fx.water, 0, 100);
    if (fx.heat) G.heat = clamp(G.heat + fx.heat, 0, 100);
    if (fx.transit) G.transit = clamp(G.transit + fx.transit, 0, 100);
    if (fx.trust) G.trust = clamp(G.trust + fx.trust, 0, 100);
    if (fx.budget) G.budget += fx.budget;
  }

  // ---------- день ----------
  function newDay() {
    G.date = addDay(G.date);
    for (const id in G.damage) G.damage[id] = Math.max(0, G.damage[id] - 0.04); // ремонтные бригады
    G.national = Math.min(1, G.national + 0.01);
    G.water = Math.min(100, G.water + 4); G.heat = Math.min(100, G.heat + 3); G.transit = Math.min(100, G.transit + 3);
    const p = power();
    G.budget += 12 - (p ? p.cityOff : 0) * 2; // shortcut: плоский доход/расход, заменить моделью бюджета (налоги, статьи)
    if (p && p.cityOff > 8) G.trust = clamp(G.trust - 0.3, 0, 100);
    if (p && p.criticalServed < 1) G.water = Math.min(G.water, Math.round(100 * p.criticalServed));

    while (G.next < H.length && H[G.next].date <= G.date) queue.push({ ev: H[G.next++] });
    if (G.next >= H.length && !G.sandboxShown) { G.sandboxShown = true; queue.push({ info: t('sandbox') }); }
    // пока идёт реальная хроника — только реальные события; случайные удары — в свободной игре после неё
    if (G.next >= H.length && Math.random() < 0.08) {
      const bridge = G.date >= '2026-10-01' && Math.random() < 0.3;
      queue.push({ ev: bridge
        ? { kind: 'bridge', date: G.date, title: S.bridge, text: S.bridgetext, effects: { transit: -20, trust: -1 } }
        : { kind: 'strike', date: G.date, title: S.rnd, text: S.rndtext, effects: { power: -10 } } });
    }
    if (G.trust <= 0 && !G.over) { G.over = true; queue.push({ info: t('over'), end: true }); }
    save(); hud(); pump();
  }

  // ---------- очередь событий ----------
  function pump() {
    if (modalOpen || !queue.length) return;
    const item = queue.shift();
    if (item.ev && ALERT_KINDS.has(item.ev.kind)) alertThen(() => card(item));
    else card(item);
  }

  function alertThen(next) {
    modalOpen = true;
    const a = el('div', 'kg-alert', `<div class="kg-alert-box"><div class="kg-alert-title">${esc(t('alert'))}</div><div>${esc(t('alertsub'))}</div></div>`);
    document.body.append(a);
    siren(true);
    setTimeout(() => {
      siren(false);
      a.querySelector('.kg-alert-title').textContent = t('clear');
      a.classList.add('kg-clear');
      setTimeout(() => { a.remove(); next(); }, 1400);
    }, 4500);
  }

  function card(item) {
    modalOpen = true;
    const box = el('div', 'kg-modal');
    const c = el('div', 'kg-card');
    if (item.info) {
      c.append(el('p', 'kg-text', esc(item.info)));
    } else {
      const e = item.ev, img = e.image && IMG[e.image];
      c.append(el('div', 'kg-meta', `${esc(fmtDate(e.date))} · <span class="kg-kind kg-${e.kind}">${esc(L(KIND[e.kind]))}</span>`));
      c.append(el('h2', 'kg-h', esc(L(e.title))));
      if (img) c.append(el('figure', 'kg-fig', `<img src="${esc(img.thumb)}" alt="" loading="lazy"><figcaption>${esc(t('photo'))}: <a href="${esc(img.page)}" target="_blank" rel="noopener">${esc(img.author || 'Wikimedia Commons')}</a>, ${esc(img.license)}</figcaption>`));
      c.append(el('p', 'kg-text', esc(L(e.text))));
      if (e.source) c.append(el('div', '', `<a class="kg-src" href="${esc(e.source)}" target="_blank" rel="noopener">${esc(t('source'))}</a>`));
      applyEffects(e.effects);
    }
    const btns = el('div', 'kg-btns');
    const done = fx => { applyEffects(fx); box.remove(); modalOpen = false; save(); hud(); if (item.end) return showTitle(); pump(); };
    const choice = item.ev && item.ev.choice && L(item.ev.choice);
    const parts = choice ? choice.split(/\s+(?:или|чи|or)\s+/) : [];
    if (parts.length === 2) {
      // shortcut: у выборов пока одинаковые последствия (A — дорого и честно, B — дёшево и рискованно); дать каждому событию свои effects
      const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
      const a = el('button', 'kg-btn', esc(cap(parts[0]))); a.onclick = () => done({ trust: 4, budget: -150 });
      const b = el('button', 'kg-btn kg-btn2', esc(cap(parts[1]))); b.onclick = () => done({ trust: -4 });
      btns.append(a, b);
    } else {
      const ok = el('button', 'kg-btn', esc(t('ok'))); ok.onclick = () => done();
      btns.append(ok);
    }
    c.append(btns); box.append(c); document.body.append(box);
    hud();
  }

  // ---------- сирена (синтез, без чужих записей) ----------
  function siren(on) {
    try {
      if (!on) { if (audio) { audio.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.3); const o = audio; setTimeout(() => o.osc.stop(), 1500); audio = null; } return; }
      const ctx = siren.ctx || (siren.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const osc = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 650; lfo.frequency.value = 0.25; depth.gain.value = 250;
      lfo.connect(depth).connect(osc.frequency);
      g.gain.value = 0; g.gain.setTargetAtTime(0.08, ctx.currentTime, 0.4);
      osc.connect(g).connect(ctx.destination); osc.start(); lfo.start();
      audio = { ctx, osc, g };
    } catch (e) { /* звука нет — тревога всё равно видна */ }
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
  }
  function langSwitch() {
    const w = el('div', 'kg-lang');
    for (const l of LANGS) {
      const b = el('button', l === lang ? 'on' : '', l.toUpperCase());
      b.onclick = () => { lang = l; localStorage.setItem('kyiv.lang', l); window.dispatchEvent(new CustomEvent('kyiv:lang')); };
      w.append(b);
    }
    return w;
  }
  function buildHud() {
    hudEl = el('div', 'kg-hud');
    hudEl.innerHTML = `<div class="kg-brand"><span class="kg-beta">${esc(t('beta'))}</span><span>${esc(t('title'))}</span></div>
      <div class="kg-date"></div>
      <div class="kg-speed"><button data-speed="0">❚❚</button><button data-speed="1">▶</button><button data-speed="3">▶▶</button><button data-speed="8">▶▶▶</button></div>
      <div class="kg-meters"></div>`;
    hudEl.append(langSwitch());
    hudEl.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => {
      const s = +b.dataset.speed; paused = s === 0; if (s) G.speed = s; hud();
    });
    document.body.append(hudEl);
  }

  // ---------- титульный экран ----------
  function showTitle() {
    paused = true;
    document.querySelector('.kg-title')?.remove();
    const has = !!localStorage.getItem(SAVE);
    const w = el('div', 'kg-title');
    w.innerHTML = `<div class="kg-title-box">
      <div class="kg-beta-big">${esc(t('beta'))}</div>
      <h1>${esc(t('title'))}</h1>
      <p>${esc(t('sub'))}</p>
      <div class="kg-title-btns"></div>
      <small>${esc(t('note'))}<br>v${VERSION}</small></div>`;
    const bs = w.querySelector('.kg-title-btns');
    if (has) { const c = el('button', 'kg-btn', esc(t('cont'))); c.onclick = () => begin(load()); bs.append(c); }
    const n = el('button', has ? 'kg-btn kg-btn2' : 'kg-btn', esc(t('start'))); n.onclick = () => begin(fresh()); bs.append(n);
    w.querySelector('.kg-title-box').append(langSwitch());
    document.body.append(w);
  }
  function begin(state) {
    G = state; queue = []; modalOpen = false;
    document.querySelectorAll('.kg-title,.kg-modal,.kg-alert').forEach(e => e.remove());
    if (!hudEl) buildHud();
    siren.ctx?.resume?.();
    paused = false; hud();
    if (G.date === START && G.next === 0) { G.date = '2022-09-30'; newDay(); } // первый день сразу показывает события 1 октября
  }
  const save = () => { if (G) localStorage.setItem(SAVE, JSON.stringify(G)); };
  const load = () => { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(SAVE))); } catch (e) { return fresh(); } };

  // ---------- цикл ----------
  function loop(ts) {
    const dt = last ? ts - last : 0; last = ts;
    if (G && !paused && !modalOpen && !G.over) { acc += dt * G.speed; if (acc >= DAY_MS) { acc = 0; newDay(); } }
    requestAnimationFrame(loop);
  }

  window.addEventListener('kyiv:lang', () => {
    const titleOpen = !!document.querySelector('.kg-title');
    if (hudEl) { hudEl.remove(); hudEl = null; if (G) buildHud(); }
    if (titleOpen) showTitle();
    hud();
  });

  Promise.all([
    fetch('data/history.json?v=' + VERSION).then(r => r.json()),
    fetch('data/history-images.json?v=' + VERSION).then(r => r.json()).catch(() => ({})),
    fetch('data/grid.json?v=' + VERSION).then(r => r.json()).catch(() => null)
  ]).then(([h, img, grid]) => {
    H = h.events; IMG = img; GRID = grid;
    document.documentElement.lang = lang;
    showTitle(); requestAnimationFrame(loop);
  }).catch(e => { document.body.append(el('div', 'kg-modal', `<div class="kg-card">Не удалось загрузить данные игры: ${esc(e.message)}</div>`)); });
})();
