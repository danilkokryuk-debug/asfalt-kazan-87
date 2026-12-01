// Боковая панель управления городом: службы, решения с ценой и последствиями, план государства по мобилизации.
// Логика дня — daily(G, game): вызывается из game.js каждый игровой день.
(function () {
  'use strict';
  const T = {
    panel: ['Управління містом', 'Управление городом', 'City management'],
    kmda: ['КМДА і бюджет', 'КГГА и бюджет', 'City hall & budget'],
    energy: ['Енергетика', 'Энергетика', 'Energy'],
    water: ['Київводоканал', 'Киевводоканал', 'Water utility'],
    heat: ['Київтеплоенерго', 'Киевтеплоэнерго', 'District heating'],
    transport: ['Транспорт і метро', 'Транспорт и метро', 'Transport & metro'],
    bridges: ['Мости', 'Мосты', 'Bridges'],
    civil: ['Цивільний захист', 'Гражданская защита', 'Civil defence'],
    mob: ['Мобілізація (план держави)', 'Мобилизация (план государства)', 'Mobilization (state plan)'],
    security: ['Безпека', 'Безопасность', 'Security'],
    gov: ['Відносини з державою', 'Отношения с государством', 'Relations with the state'],
    gens: ['Генерація міста', 'Генерация города', 'City generation'],
    buyGens: ['Купити когенераційні установки +40 МВт', 'Купить когенерационные установки +40 МВт', 'Buy cogeneration units +40 MW'],
    protect: ['Захист підстанцій', 'Защита подстанций', 'Substation protection'],
    buyProtect: ['Збудувати захисні споруди', 'Построить защитные сооружения', 'Build protective shelters'],
    crews: ['Ремонтні бригади', 'Ремонтные бригады', 'Repair crews'],
    hire: ['Найняти бригаду', 'Нанять бригаду', 'Hire a crew'],
    fire: ['Скоротити', 'Сократить', 'Cut'],
    pumps: ['Резервне живлення насосних', 'Резервное питание насосных', 'Backup power for pumps'],
    install: ['Встановити', 'Установить', 'Install'],
    boilers: ['Модульні котельні', 'Модульные котельные', 'Modular boiler houses'],
    fare: ['Вартість проїзду', 'Стоимость проезда', 'Fare'],
    shelters: ['Перевірені укриття', 'Проверенные укрытия', 'Inspected shelters'],
    inspect: ['Перевірка укриттів', 'Проверка укрытий', 'Inspect shelters'],
    punkty: ['Пункти незламності', 'Пункты несокрушимости', 'Invincibility points'],
    open: ['Відкрити ще 50', 'Открыть ещё 50', 'Open 50 more'],
    planM: ['План на місяць', 'План на месяц', 'Monthly plan'],
    bron: ['Бронювання комунальників', 'Бронирование коммунальщиков', 'Utility worker deferments'],
    checkpoints: ['Мобільні блокпости', 'Мобильные блокпосты', 'Mobile checkpoints'],
    curfew: ['Комендантська година 00:00–05:00', 'Комендантский час 00:00–05:00', 'Curfew 00:00–05:00'],
    ok: ['працює', 'работает', 'working'], damaged: ['пошкоджено', 'повреждён', 'damaged'],
    closed: ['Закрити', 'Закрыть', 'Close'], publicOnly: ['Лише громадський транспорт', 'Только общественный транспорт', 'Public transport only'], openAll: ['Відкрити', 'Открыть', 'Open'],
    repair: ['Ремонт', 'Ремонт', 'Repair'],
    noMoney: ['Не вистачає бюджету', 'Не хватает бюджета', 'Not enough budget'],
    plants: ['Станції', 'Станции', 'Plants'],
    mobDone: ['Мобілізація: план місяця виконано на', 'Мобилизация: план месяца выполнен на', 'Mobilization: monthly plan fulfilled at'],
    incident: ['Конфлікт на блокпосту', 'Конфликт на блокпосту', 'Checkpoint confrontation'],
    incidentText: ['На блокпосту біля мосту сутичка між патрулем і перехожими. Відео розлітається соцмережами.', 'На блокпосту у моста стычка между патрулём и прохожими. Видео разлетается по соцсетям.', 'A scuffle breaks out at a bridge checkpoint between a patrol and passers-by. The video goes viral.'],
    incA: ['Перевірка і публічний звіт', 'Проверка и публичный отчёт', 'Investigate and report publicly'], incB: ['Промовчати', 'Промолчать', 'Stay silent'],
    subsidy: ['Субвенція від держави', 'Субвенция от государства', 'State subvention']
  };
  const BR = [['pivdennyi', ['Південний міст', 'Южный мост', 'Pivdennyi Bridge']], ['pivnichnyi', ['Північний міст', 'Северный мост', 'Pivnichnyi Bridge']], ['metro', ['Міст Метро', 'Мост Метро', 'Metro Bridge']], ['patona', ['Міст Патона', 'Мост Патона', 'Paton Bridge']], ['podilskyi', ['Подільський міст', 'Подольский мост', 'Podilskyi Bridge']], ['darnytskyi', ['Дарницький міст', 'Дарницкий мост', 'Darnytskyi Bridge']]];

  let game, root, openSec = 'energy';
  const g = () => game.G;
  const tt = k => game.L(T[k]);

  function spend(cost, fn) {
    if (g().budget < cost) return game.toast(tt('noMoney'));
    g().budget -= cost; fn(); game.hud(); render();
  }
  const fmt = n => Math.round(n).toLocaleString();

  function sections() {
    const G = g(), p = game.power(), L = game.L, esc = game.esc;
    const btn = (label, cost, fn, dis) => `<button class="kg-gp-btn" data-act="${fn}"${dis ? ' disabled' : ''}>${esc(label)}${cost ? ` <small>−${fmt(cost)} ${esc(game.t('mln'))}</small>` : ''}</button>`;
    const row = (k, v) => `<div class="kg-gp-row"><span>${esc(k)}</span><b>${v}</b></div>`;
    const plants = game.GRID ? game.GRID.plants.filter(x => !(x.destroyed && G.date >= x.destroyed)).map(x => row(L(x.name), `${Math.round(100 - 100 * (G.damage[x.id] || 0))}%`)).join('') : '';
    return {
      kmda: row(game.t('budget'), `${fmt(G.budget)} ${esc(game.t('mln'))}`) + row(game.t('trust'), `${Math.round(G.trust)}%`) + row(tt('gov'), `${Math.round(G.gov)}/100`),
      energy: row(game.t('power'), p ? (p.cityOff ? `${p.cityOff} ${esc(game.t('offh'))}` : esc(game.t('noout'))) : '—')
        + (p ? row('MW', `${fmt(p.supplyMW)} / ${fmt(p.demandMW)}`) : '') + `<h4>${esc(tt('plants'))}</h4>` + plants
        + row(tt('gens'), `${G.gens} MW`) + btn(tt('buyGens'), 400, 'gens')
        + row(tt('protect'), `${Math.round(G.protect * 100)}%`) + btn(tt('buyProtect'), 350, 'protect', G.protect >= 0.6)
        + row(tt('crews'), G.crews) + `<div class="kg-gp-pair">${btn(tt('hire'), 60, 'hire', G.crews >= 12)}${btn(tt('fire'), 0, 'fireCrew', G.crews <= 0)}</div>`,
      water: row(game.t('water'), `${Math.round(G.water)}%`) + row(tt('pumps'), G.pumpsBackup ? '✓' : '—') + btn(tt('install'), 250, 'pumps', G.pumpsBackup),
      heat: row(game.t('heat'), `${Math.round(G.heat)}%`) + row(tt('boilers'), G.boilers) + btn(tt('boilers') + ' +1', 300, 'boiler', G.boilers >= 5),
      transport: row(game.t('transit'), `${Math.round(G.transit)}%`) + `<h4>${esc(tt('fare'))}</h4><div class="kg-gp-pair">${[8, 15, 30].map(f => `<button class="kg-gp-btn${G.fare === f ? ' on' : ''}" data-act="fare${f}">${f} ₴</button>`).join('')}</div>`,
      bridges: BR.map(([id, name]) => {
        const b = G.bridges[id];
        if (!b || b.state !== 'damaged') return row(L(name), esc(tt('ok')));
        return row(L(name), esc(tt('damaged'))) + `<div class="kg-gp-pair">${[['closed', 'closed'], ['public', 'publicOnly'], ['open', 'openAll']].map(([m, k]) => `<button class="kg-gp-btn${b.mode === m ? ' on' : ''}" data-act="br:${id}:${m}">${esc(tt(k))}</button>`).join('')}</div>` + btn(tt('repair'), 600, 'fix:' + id);
      }).join(''),
      civil: row(tt('shelters'), `${G.shelters}%`) + btn(tt('inspect'), 120, 'inspect', G.shelters >= 100) + row(tt('punkty'), G.punkty * 50) + btn(tt('open'), 150, 'punkty', G.punkty >= 20),
      mob: row(tt('planM'), '1 200') + `<h4>${esc(tt('bron'))}: ${G.mob.bron}%</h4><input type="range" min="0" max="60" step="5" value="${G.mob.bron}" data-act="bron">`
        + `<h4>${esc(tt('checkpoints'))}: ${G.mob.checkpoints}</h4><input type="range" min="0" max="12" value="${G.mob.checkpoints}" data-act="cp">` + row(tt('gov'), `${Math.round(G.gov)}/100`),
      security: `<label class="kg-gp-row"><span>${esc(tt('curfew'))}</span><input type="checkbox" data-act="curfew"${G.curfew ? ' checked' : ''}></label>`
    };
  }

  function act(a, value) {
    const G = g();
    if (a === 'gens') spend(400, () => { G.gens += 40; });
    else if (a === 'protect') spend(350, () => { G.protect = Math.min(0.6, G.protect + 0.1); });
    else if (a === 'hire') spend(60, () => { G.crews++; });
    else if (a === 'fireCrew') { G.crews--; game.hud(); render(); }
    else if (a === 'pumps') spend(250, () => { G.pumpsBackup = true; });
    else if (a === 'boiler') spend(300, () => { G.boilers++; });
    else if (a.startsWith('fare')) { const f = +a.slice(4); G.trust = Math.max(0, G.trust - (f > G.fare ? (f - G.fare) / 4 : 0)); G.fare = f; game.hud(); render(); }
    else if (a === 'inspect') spend(120, () => { G.shelters = Math.min(100, G.shelters + 25); G.trust = Math.min(100, G.trust + 1); });
    else if (a === 'punkty') spend(150, () => { G.punkty++; });
    else if (a.startsWith('br:')) { const [, id, m] = a.split(':'); G.bridges[id].mode = m; render(); }
    else if (a.startsWith('fix:')) spend(600, () => { G.bridges[a.slice(4)] = { state: 'repair', until: addDays(G.date, 45) }; });
    else if (a === 'bron') { G.mob.bron = +value; render(); }
    else if (a === 'cp') { G.mob.checkpoints = +value; render(); window.dispatchEvent(new CustomEvent('kyiv:checkpoints', { detail: G.mob.checkpoints })); }
    else if (a === 'curfew') { G.curfew = !!value; }
  }
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

  function render() {
    if (!root || !game.G) return;
    const S = sections(), esc = game.esc;
    root.querySelector('.kg-gp-title').textContent = tt('panel');
    const body = root.querySelector('.kg-gp-body');
    body.innerHTML = Object.keys(S).map(k => `<section class="${k === openSec ? 'open' : ''}"><button class="kg-gp-head" data-sec="${k}">${esc(tt(k))}</button><div class="kg-gp-sec">${S[k]}</div></section>`).join('');
  }

  function build() {
    root?.remove();
    root = document.createElement('aside');
    root.className = 'kg-gp';
    root.innerHTML = `<button class="kg-gp-toggle" aria-label="panel">☰</button><div class="kg-gp-inner"><div class="kg-gp-title"></div><div class="kg-gp-body"></div></div>`;
    root.querySelector('.kg-gp-toggle').onclick = () => root.classList.toggle('collapsed');
    root.addEventListener('click', e => {
      const h = e.target.closest('[data-sec]'); if (h) { openSec = openSec === h.dataset.sec ? '' : h.dataset.sec; return render(); }
      const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act);
    });
    root.addEventListener('change', e => { const i = e.target.closest('input[data-act]'); if (i) act(i.dataset.act, i.type === 'checkbox' ? i.checked : i.value); });
    if (window.innerWidth < 700) root.classList.add('collapsed');
    document.body.append(root);
    render();
  }

  // ---------- день ----------
  function daily(G, gm) {
    const cp = G.mob.checkpoints;
    // мосты: режим влияет на транспорт; ремонт идёт по сроку
    for (const [id] of BR) {
      const b = G.bridges[id]; if (!b) continue;
      if (b.state === 'repair' && G.date >= b.until) delete G.bridges[id];
      else if (b.state === 'damaged') G.transit = Math.min(G.transit, 100 - { closed: 8, public: 4, open: 1 }[b.mode]);
    }
    G.transit = Math.min(G.transit, 100 - cp * 1.5);
    G.trust = Math.max(0, G.trust - cp * 0.03 - (G.fare - 8) * 0.004 + (G.curfew ? 0 : -0.01));
    G.budget += (G.fare - 8) * 0.3; // выручка от проезда
    if (cp && Math.random() < cp * 0.003) gm.queue({ ev: { kind: 'mobilization', date: G.date, title: T.incident, text: T.incidentText,
      options: [{ label: T.incA, effects: { trust: 2, budget: -20 } }, { label: T.incB, effects: { trust: -5 } }] } });
    // раз в месяц: итог плана государства, субвенция по отношениям
    if (G.date.endsWith('-01') && G.date !== '2022-10-01') { // первый день игры — ещё нечего подводить
      const done = Math.max(0, Math.min(100, Math.round(45 + cp * 5 - G.mob.bron * 0.4 + (G.curfew ? 3 : 0) + (Math.random() * 10 - 5))));
      G.gov = Math.max(0, Math.min(100, G.gov + (done - 70) / 5));
      const sub = Math.round(G.gov * 4);
      G.budget += sub;
      gm.toast(`${gm.L(T.mobDone)} ${done}% · ${gm.L(T.subsidy)} +${sub} ${gm.t('mln')}`);
    }
  }

  window.kyivGov = { daily };
  const init = () => { game = window.kyivGame; if (!game) return setTimeout(init, 100); };
  init();
  window.addEventListener('kyiv:start', () => { game = window.kyivGame; build(); });
  window.addEventListener('kyiv:menu', () => { root?.remove(); root = null; });
  window.addEventListener('kyiv:tick', () => { if (root && !root.classList.contains('collapsed') && !root.matches(':hover')) render(); });
  window.addEventListener('kyiv:lang', () => { if (root) render(); });
})();
