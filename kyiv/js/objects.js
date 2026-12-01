// Панель объекта: фото, состояние и действия. У каждой службы свои рычаги; администрациям — поручения со сроками.
(function () {
  'use strict';
  const T = {
    status: ['Стан', 'Состояние', 'Status'], actions: ['Дії', 'Действия', 'Actions'], orders: ['Доручення', 'Поручения', 'Orders'],
    health: ['Справність', 'Исправность', 'Condition'], prot: ['Захист', 'Защита', 'Protection'], lvl: ['рівень', 'уровень', 'level'],
    inwork: ['Виконуються', 'Выполняются', 'In progress'], days: ['дн.', 'дн.', 'd'], done: ['Доручення виконано', 'Поручение выполнено', 'Order completed'],
    cooldown: ['Вже зроблено нещодавно', 'Уже сделано недавно', 'Done recently'], noMoney: ['Не вистачає бюджету', 'Не хватает бюджета', 'Not enough budget'],
    line: ['Лінія', 'Линия', 'Line'], shelter24: ['Укриття цілодобово', 'Укрытие круглосуточно', 'Shelter 24/7'],
    state_ok: ['працює', 'работает', 'working'], state_dmg: ['пошкоджено', 'повреждено', 'damaged'], state_down: ['не працює', 'не работает', 'out of service'],
    bridge: ['Міст', 'Мост', 'Bridge'], mode: ['Режим руху', 'Режим движения', 'Traffic'],
    closed: ['Закрито', 'Закрыт', 'Closed'], public: ['Лише громадський', 'Только общественный', 'Public only'], open: ['Відкрито', 'Открыт', 'Open'],
    started: ['Доручення передано', 'Поручение передано', 'Order issued']
  };
  // действие: [ключ, иконка, подпись, подсказка, цена млн, дней (0 — сразу), откат дней, эффект]
  const A = {
    plant: [
      ['repair', '🔧', ['Аварійний ремонт', 'Аварийный ремонт', 'Emergency repair'], ['+35% справності', '+35% исправности', '+35% condition'], 150, 0, 3],
      ['shield', '🧱', ['Звести захисні споруди', 'Возвести защитные сооружения', 'Build blast protection'], ['менше шкоди від ударів', 'меньше урона от ударов', 'less strike damage'], 300, 20, 0],
      ['fuel', '🛢', ['Резерв палива на зиму', 'Резерв топлива на зиму', 'Winter fuel reserve'], ['стабільніше живлення', 'стабильнее питание', 'steadier supply'], 120, 0, 60],
    ],
    powerHQ: [
      ['schedule', '📅', ['Узгодити чесні графіки', 'Согласовать честные графики', 'Agree fair schedules'], ['+довіра під час відключень', '+доверие во время отключений', '+trust during outages'], 0, 0, 14],
      ['import', '🔌', ['Попросити більше потужності в енергосистеми', 'Попросить больше мощности у энергосистемы', 'Request more grid power'], ['більше світла, гірше стосунки з державою', 'больше света, хуже отношения с государством', 'more power, worse state relations'], 0, 0, 10],
    ],
    water: [
      ['backup', '⚡', ['Резервні генератори на станції', 'Резервные генераторы на станции', 'Backup generators'], ['вода є навіть без світла', 'вода есть даже без света', 'water even without power'], 120, 5, 0],
      ['main', '🔧', ['Ремонт магістралей', 'Ремонт магистралей', 'Repair water mains'], ['+10% водопостачання', '+10% водоснабжения', '+10% water'], 80, 3, 7],
      ['wells', '🚰', ['Відкрити бювети й підвезення води', 'Открыть бюветы и подвоз воды', 'Open wells & water trucks'], ['+довіра, +5% води', '+доверие, +5% воды', '+trust, +5% water'], 40, 1, 14],
    ],
    heat: [
      ['boiler', '🔥', ['Модульна котельня', 'Модульная котельная', 'Modular boiler house'], ['тепло відновлюється швидше', 'тепло восстанавливается быстрее', 'heat recovers faster'], 300, 14, 0],
      ['repair', '🔧', ['Аварійний ремонт теплотраси', 'Аварийный ремонт теплотрассы', 'Emergency pipe repair'], ['+12% тепла', '+12% тепла', '+12% heat'], 90, 2, 7],
    ],
    admin: [
      ['shelters', '🛡', ['Перевірити укриття району', 'Проверить укрытия района', 'Inspect district shelters'], ['укриття +5%, довіра +1', 'укрытия +5%, доверие +1', 'shelters +5%, trust +1'], 40, 3, 20],
      ['punkt', '☕', ['Відкрити пункти незламності', 'Открыть пункты несокрушимости', 'Open invincibility points'], ['менше втрати довіри в блекаут', 'меньше потери доверия в блэкаут', 'less trust loss in blackouts'], 60, 2, 20],
      ['roads', '🚧', ['Ремонт дворів і доріг', 'Ремонт дворов и дорог', 'Repair yards & roads'], ['транспорт +3%, довіра +1', 'транспорт +3%, доверие +1', 'transit +3%, trust +1'], 50, 7, 20],
      ['meet', '🗣', ['Зустріч з мешканцями', 'Встреча с жителями', 'Meet residents'], ['довіра +2', 'доверие +2', 'trust +2'], 0, 1, 30],
      ['audit', '🔍', ['Аудит закупівель', 'Аудит закупок', 'Procurement audit'], ['можна знайти розкрадання', 'можно найти хищения', 'may uncover theft'], 30, 10, 45],
      ['snow', '❄', ['Прибирання снігу', 'Уборка снега', 'Snow clearing'], ['транспорт +5% (взимку)', 'транспорт +5% (зимой)', 'transit +5% (winter)'], 40, 1, 7],
    ],
    council: [
      ['budget', '📊', ['Перерозподілити бюджет міста', 'Перераспределить бюджет города', 'Reallocate the city budget'], ['відкрити бюджет', 'открыть бюджет', 'open the budget'], 0, 0, 0],
      ['session', '🏛', ['Позачергова сесія: оборонні субвенції', 'Внеочередная сессия: оборонные субвенции', 'Extra session: defence subventions'], ['стосунки з державою +6', 'отношения с государством +6', 'state relations +6'], 300, 2, 30],
    ],
    health: [
      ['gen', '⚡', ['Генератори для лікарні', 'Генераторы для больницы', 'Hospital generators'], ['лікарня працює в блекаут', 'больница работает в блэкаут', 'works through blackouts'], 80, 3, 0],
      ['med', '💊', ['Запас медикаментів', 'Запас медикаментов', 'Medical stockpile'], ['менше втрат довіри після ударів', 'меньше потерь доверия после ударов', 'less trust loss after strikes'], 60, 2, 30],
    ],
    education: [
      ['shelter', '🛡', ['Облаштувати укриття в школі', 'Оборудовать укрытие в школе', 'Build a school shelter'], ['укриття +4%, довіра +1', 'укрытия +4%, доверие +1', 'shelters +4%, trust +1'], 70, 10, 0],
      ['remote', '💻', ['Перевести на змішане навчання', 'Перевести на смешанное обучение', 'Switch to hybrid learning'], ['безпечніше, але довіра −1', 'безопаснее, но доверие −1', 'safer, but trust −1'], 0, 0, 30],
    ],
    police: [
      ['patrol', '🚓', ['Посилити патрулі', 'Усилить патрули', 'Step up patrols'], ['менше інцидентів 14 днів', 'меньше инцидентов 14 дней', 'fewer incidents for 14 days'], 30, 0, 14],
      ['checkpoint', '🚧', ['Поставити мобільний блокпост', 'Поставить мобильный блокпост', 'Set up a mobile checkpoint'], ['план мобілізації +, довіра −', 'план мобилизации +, доверие −', 'mobilization +, trust −'], 0, 0, 0],
    ],
    sbu: [
      ['spotters', '📡', ['Запит: пошук коригувальників', 'Запрос: поиск корректировщиков', 'Request: hunt for spotters'], ['ППО ефективніша 30 днів', 'ПВО эффективнее 30 дней', 'air defence better for 30 days'], 50, 0, 30],
    ],
    civil: [
      ['rescue', '🚒', ['Додаткові рятувальні бригади', 'Дополнительные спасательные бригады', 'More rescue crews'], ['менше наслідків ударів', 'меньше последствий ударов', 'softer strike aftermath'], 100, 5, 0],
      ['drill', '📢', ['Навчання з евакуації', 'Учения по эвакуации', 'Evacuation drill'], ['довіра +1, укриття +2%', 'доверие +1, укрытия +2%', 'trust +1, shelters +2%'], 20, 1, 30],
    ],
    depot: [
      ['buses', '🚌', ['Резервні автобуси на маршрути', 'Резервные автобусы на маршруты', 'Reserve buses'], ['транспорт +8%', 'транспорт +8%', 'transit +8%'], 90, 1, 10],
      ['gen', '⚡', ['Живлення депо від генераторів', 'Питание депо от генераторов', 'Generator power for depot'], ['метро стійкіше в блекаут', 'метро устойчивее в блэкаут', 'metro steadier in blackouts'], 110, 4, 0],
    ],
    bridge: [
      ['inspect', '🔎', ['Огляд конструкцій', 'Осмотр конструкций', 'Structural inspection'], ['дізнатись реальний стан', 'узнать реальное состояние', 'learn the real condition'], 20, 1, 14],
    ],
    metro: [
      ['shelter', '🛡', ['Укриття цілодобово', 'Укрытие круглосуточно', 'Shelter 24/7'], ['довіра +1, витрати щодня', 'доверие +1, расходы каждый день', 'trust +1, daily cost'], 0, 0, 0],
    ],
    landmark: [
      ['protect', '🧱', ['Захисні конструкції для пам’ятки', 'Защитные конструкции для памятника', 'Protective structures'], ['менше втрат від ударів по культурі', 'меньше потерь от ударов по культуре', 'less loss when culture is hit'], 60, 7, 0],
    ],
  };
  const PLANT = { 'tec-5': 'tpp5', 'tec-6': 'tpp6', 'tec-darnytska': 'darnytsia', 'kyiv-hes': 'kyiv-hpp' };
  const BRIDGE = { 'br-pivdennyi': 'pivdennyi', 'br-pivnichnyi': 'pivnichnyi', 'br-metro': 'metro', 'br-patona': 'patona', 'br-podilskyi': 'podilskyi', 'br-darnytskyi': 'darnytskyi' };

  let game, current = null;
  const g = () => game.G, L = o => game.L(o), tt = k => game.L(T[k]);
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

  function group(p) {
    if (PLANT[p.id] || p.kind === 'chp' || p.kind === 'hydro' || p.kind === 'incineration_plant') return 'plant';
    if (p.kind === 'power_utility') return 'powerHQ';
    if (p.service === 'water' && p.kind !== 'museum') return 'water';
    if (p.service === 'heat') return 'heat';
    if (p.service === 'council') return 'council';
    if (p.service === 'kmda') return 'admin';
    if (p.kind === 'metro_station') return 'metro';
    if (p.kind === 'metro_depot' || p.service === 'transport' || p.kind === 'metro_office') return 'depot';
    if (p.kind === 'bridge') return 'bridge';
    if (['health', 'education', 'police', 'sbu', 'civil'].includes(p.service)) return p.service;
    return 'landmark';
  }
  const fac = id => (g().fac[id] ||= {});

  // что делает действие
  function run(p, a) {
    const G = g(), f = fac(p.id), k = a[0], gid = PLANT[p.id], eff = fx => game.applyEffects(fx);
    const now = {
      'plant:repair': () => { if (gid) G.damage[gid] = Math.max(0, (G.damage[gid] || 0) - 0.35); },
      'plant:fuel': () => { G.national = Math.min(1, G.national + 0.06); },
      'powerHQ:schedule': () => eff({ trust: (game.power()?.cityOff || 0) > 0 ? 2 : 0.5 }),
      'powerHQ:import': () => { G.national = Math.min(1, G.national + 0.12); eff({ gov: -3 }); },
      'admin:meet': null, 'council:budget': () => window.kyivGov && window.kyivGov.budgetScreen(),
      'education:remote': () => { G.remote = !G.remote; eff({ trust: -1 }); },
      'police:patrol': () => { G.patrolUntil = addDays(G.date, 14); },
      'police:checkpoint': () => { G.mob.checkpoints = Math.min(12, G.mob.checkpoints + 1); eff({ trust: -1 }); },
      'sbu:spotters': () => { G.spottersUntil = addDays(G.date, 30); },
      'metro:shelter': () => { f.shelter = !f.shelter; if (f.shelter) eff({ trust: 1 }); },
    };
    // отложенный результат (по поручению через a[5] дней)
    const later = {
      'plant:shield': () => { f.prot = Math.min(3, (f.prot || 0) + 1); G.protect = Math.min(0.6, G.protect + 0.05); },
      'water:backup': () => { G.pumpsBackup = true; f.backup = true; }, 'water:main': () => eff({ water: 10 }), 'water:wells': () => eff({ water: 5, trust: 1 }),
      'heat:boiler': () => { G.boilers = Math.min(6, G.boilers + 1); }, 'heat:repair': () => eff({ heat: 12 }),
      'admin:shelters': () => { G.shelters = Math.min(100, G.shelters + 5); eff({ trust: 1 }); }, 'admin:punkt': () => { G.punkty++; },
      'admin:roads': () => eff({ transit: 3, trust: 1 }), 'admin:meet': () => eff({ trust: 2 }),
      'admin:audit': () => { if (Math.random() < 0.4) { eff({ trust: 3, budget: 80 }); game.toast(L(['Аудит виявив розкрадання: кошти повернуто', 'Аудит выявил хищения: средства возвращены', 'Audit uncovered theft: funds recovered'])); } },
      'admin:snow': () => eff({ transit: G.date.slice(5, 7) >= '11' || G.date.slice(5, 7) <= '03' ? 5 : 1 }),
      'council:session': () => eff({ gov: 6 }),
      'health:gen': () => { f.gen = true; G.hospGens = (G.hospGens || 0) + 1; }, 'health:med': () => { G.med = (G.med || 0) + 1; },
      'education:shelter': () => { G.shelters = Math.min(100, G.shelters + 4); eff({ trust: 1 }); f.shelter = true; },
      'civil:rescue': () => { G.rescue = (G.rescue || 0) + 1; }, 'civil:drill': () => { G.shelters = Math.min(100, G.shelters + 2); eff({ trust: 1 }); },
      'depot:buses': () => eff({ transit: 8 }), 'depot:gen': () => { f.gen = true; },
      'bridge:inspect': () => game.toast(L(['Огляд завершено: конструкції під контролем', 'Осмотр завершён: конструкции под контролем', 'Inspection done: structures under control'])),
      'landmark:protect': () => { f.prot = 1; G.culture = (G.culture || 0) + 1; },
    };
    const key = group(p) + ':' + k;
    if (p.id.startsWith('rda-') && window.kyivDistricts) window.kyivDistricts.boost(p.id.slice(4), 1.5); // поручение районной администрации поднимает доверие района
    if (now[key]) now[key]();
    if (later[key]) {
      if (a[5]) { G.orders.push({ place: p.id, name: p.name, key, label: a[2], done: addDays(G.date, a[5]) }); game.toast(`${tt('started')}: ${L(a[2])}`); }
      else later[key]();
    }
  }

  function canRun(p, a) {
    const G = g(), cd = G.cd[p.id + ':' + a[0]];
    if (G.orders.some(o => o.place === p.id && o.key.endsWith(':' + a[0]))) return [false, tt('inwork')];
    if (cd && G.date < cd) return [false, tt('cooldown')];
    if (a[4] > G.budget) return [false, tt('noMoney')];
    const f = g().fac[p.id] || {};
    if (['backup', 'gen', 'boiler'].includes(a[0]) && f[a[0] === 'boiler' ? 'x' : a[0]]) return [false, '✓'];
    if (a[0] === 'shield' && (f.prot || 0) >= 3) return [false, '✓'];
    if (a[0] === 'protect' && f.prot) return [false, '✓'];
    if (a[0] === 'shelter' && group(p) === 'education' && f.shelter) return [false, '✓'];
    return [true, ''];
  }

  function statusHtml(p) {
    const G = g(), esc = game.esc, rows = [], gid = PLANT[p.id], f = G.fac[p.id] || {};
    const row = (k, v, cls = '') => rows.push(`<div class="kg-ob-row ${cls}"><span>${esc(k)}</span><b>${v}</b></div>`);
    if (gid && !(gid === 'trypillia')) {
      const h = Math.round(100 - 100 * (G.damage[gid] || 0));
      row(tt('health'), `<i class="kg-bar"><i style="width:${h}%;background:${h > 70 ? '#4ade80' : h > 35 ? '#fbbf24' : '#f87171'}"></i></i>${h}%`);
      row(tt('prot'), `${f.prot || 0}/3 ${esc(tt('lvl'))}`);
    }
    if (group(p) === 'water') row(game.t('water'), `${Math.round(G.water)}%`);
    if (group(p) === 'heat') row(game.t('heat'), `${Math.round(G.heat)}%`);
    if (group(p) === 'metro' && p.line) row(tt('line'), `<i class="kg-dotc" style="background:${p.lineColour}"></i>${p.line}`);
    if (group(p) === 'metro') row(tt('shelter24'), f.shelter ? '✓' : '—');
    const br = BRIDGE[p.id] && G.bridges[BRIDGE[p.id]];
    if (BRIDGE[p.id]) row(tt('bridge'), br && br.state === 'damaged' ? `<span class="kg-warn">${esc(tt('state_dmg'))}</span>` : esc(tt('state_ok')));
    if (group(p) === 'admin' || group(p) === 'council') { row(game.t('budget'), `${Math.round(G.budget).toLocaleString()} ${esc(game.t('mln'))}`); row(game.t('trust'), `${Math.round(G.trust)}%`); }
    return rows.join('');
  }

  function render() {
    const p = current; if (!p || !game || !game.G) return;
    const G = g(), esc = game.esc, panel = document.getElementById('panel'), grp = group(p);
    const cat = window.kyivMap ? window.kyivMap.catOf(p) : 'landmark', C = window.kyivMap ? window.kyivMap.CAT[cat] : { color: '#999', label: {} };
    const img = p.image || {};
    const acts = (A[grp] || []).map(a => {
      const [ok, why] = canRun(p, a);
      const cost = a[4] ? `<em>−${a[4]} ${esc(game.t('mln'))}</em>` : '';
      const time = a[5] ? `<em>${a[5]} ${esc(tt('days'))}</em>` : '';
      return `<button class="kg-ob-act" data-a="${a[0]}"${ok ? '' : ' disabled'}><span class="kg-ob-ico">${a[1]}</span><span class="kg-ob-txt"><b>${esc(L(a[2]))}</b><small>${esc(ok ? L(a[3]) : why)}</small></span><span class="kg-ob-cost">${cost}${time}</span></button>`;
    }).join('');
    const bridgeMode = BRIDGE[p.id] && G.bridges[BRIDGE[p.id]] && G.bridges[BRIDGE[p.id]].state === 'damaged'
      ? `<h4>${esc(tt('mode'))}</h4><div class="kg-seg kg-ob-seg">${['closed', 'public', 'open'].map(m => `<button data-mode="${m}" class="${G.bridges[BRIDGE[p.id]].mode === m ? 'on' : ''}">${esc(tt(m))}</button>`).join('')}</div>` : '';
    const ord = G.orders.filter(o => o.place === p.id).map(o => `<div class="kg-ob-row"><span>${esc(L(o.label))}</span><b>${daysBetween(G.date, o.done)} ${esc(tt('days'))}</b></div>`).join('');
    panel.innerHTML = `<button id="panel-close" aria-label="×">×</button>
      <div class="kg-ob-chip" style="--c:${C.color}">${esc(L(C.label))}</div>
      <h2>${esc(L(p.name))}</h2>
      ${img.thumb ? `<figure class="kg-ob-fig"><img src="${esc(img.thumb)}" alt=""><figcaption>${esc([img.author, img.license].filter(Boolean).join(', '))}${img.page ? ` · <a href="${esc(img.page)}" target="_blank" rel="noopener">Wikimedia Commons</a>` : ''}</figcaption></figure>` : ''}
      ${p.desc ? `<p class="kg-ob-desc">${esc(L(p.desc))}</p>` : ''}
      ${statusHtml(p) ? `<h4>${esc(tt('status'))}</h4><div class="kg-ob-status">${statusHtml(p)}</div>` : ''}
      ${bridgeMode}
      ${acts ? `<h4>${esc(tt(grp === 'admin' ? 'orders' : 'actions'))}</h4><div class="kg-ob-acts">${acts}</div>` : ''}
      ${ord ? `<h4>${esc(tt('inwork'))}</h4><div class="kg-ob-status">${ord}</div>` : ''}`;
    panel.hidden = false;
    panel.classList.remove('kg-in'); void panel.offsetWidth; panel.classList.add('kg-in');
  }

  function open(p) { game = window.kyivGame; if (!game || !game.inGame) return; current = p; render(); }
  function close() { current = null; document.getElementById('panel').hidden = true; }

  document.addEventListener('click', e => {
    const panel = document.getElementById('panel');
    if (!panel || !panel.contains(e.target) || !current) return;
    if (e.target.closest('#panel-close')) return close();
    const m = e.target.closest('[data-mode]');
    if (m) { g().bridges[BRIDGE[current.id]].mode = m.dataset.mode; game.hud(); return render(); }
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = (A[group(current)] || []).find(x => x[0] === b.dataset.a);
    if (!a || !canRun(current, a)[0]) return;
    g().budget -= a[4];
    if (a[6]) g().cd[current.id + ':' + a[0]] = addDays(g().date, a[6]);
    run(current, a); game.hud(); render();
  });

  // поручения выполняются по сроку; значки критических объектов меняют цвет по состоянию
  (window.kyivDaily ||= []).push((G, gm) => {
    game = gm;
    for (const o of G.orders.filter(o => G.date >= o.done)) {
      const p = (window.kyivMap?.places || []).find(x => x.id === o.place) || { id: o.place };
      const a = (A[o.key.split(':')[0]] || []).find(x => o.key.endsWith(':' + x[0]));
      if (a) run(p, Object.assign([...a], { 5: 0 }));
      gm.toast(`${L(T.done)}: ${L(o.label)}`);
    }
    G.orders = G.orders.filter(o => G.date < o.done);
    // круглосуточные укрытия в метро стоят денег каждый день
    G.budget -= Object.values(G.fac).filter(f => f.shelter).length * 0.4;
    if (current) render();
  });
  window.addEventListener('kyiv:tick', () => {
    const G = window.kyivGame && window.kyivGame.G, M = window.kyivMap; if (!G || !M) return;
    for (const [pid, gid] of Object.entries(PLANT)) { const d = G.damage[gid] || 0; M.setState(pid, d > 0.6 ? 'down' : d > 0.15 ? 'damaged' : 'ok'); }
  });
  window.addEventListener('kyiv:lang', () => { if (current) render(); });
  window.addEventListener('kyiv:menu', close);
  window.kyivObjects = { open, close };
})();
