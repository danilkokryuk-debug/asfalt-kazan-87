// Экономика по месяцам и новые показатели города.
// Деньги каждый день записываются по статьям; 1-го числа — отчёт за месяц: доходы по источникам, расходы по статьям,
// результат, голосование Киевсовета. Показатели: экономика (деловая активность), безопасность, настроение, население.
// Долгие последствия: разрушенное жильё, переселенцы, ремонт месяцами.
(function () {
  'use strict';
  const W = (uk, ru, en) => ({ uk, ru, en });
  const T = {
    report: W('Звіт за місяць', 'Отчёт за месяц', 'Monthly report'), income: W('Доходи', 'Доходы', 'Income'), spend: W('Витрати', 'Расходы', 'Spending'), result: W('Результат місяця', 'Итог месяца', 'Month result'),
    pit: W('Податок на доходи (ПДФО)', 'Налог на доходы (НДФЛ)', 'Personal income tax'), land: W('Земля й нерухомість', 'Земля и недвижимость', 'Land & property'), single: W('Єдиний податок бізнесу', 'Единый налог бизнеса', 'Small-business tax'), transfers: W('Трансферти й субвенції', 'Трансферты и субвенции', 'Transfers & subventions'), other: W('Інше (проїзд, оренда, гранти)', 'Прочее (проезд, аренда, гранты)', 'Other (fares, rent, grants)'),
    build: W('Будівництво', 'Строительство', 'Construction'), actions: W('Рішення й доручення', 'Решения и поручения', 'Decisions & orders'), corruption: W('Втрати від корупції', 'Потери от коррупции', 'Corruption losses'), interest: W('Відсотки за боргом', 'Проценты по долгу', 'Debt interest'), housing: W('Житло для переселенців', 'Жильё для переселенцев', 'Housing for displaced'),
    lines: W('Статті бюджету (виконання)', 'Статьи бюджета (исполнение)', 'Budget lines (spent)'),
    council: W('Київрада', 'Киевсовет', 'City council'), passed: W('Бюджетні зміни ухвалено', 'Бюджетные изменения приняты', 'Budget changes passed'), failed: W('Київрада не підтримала зміни — статті повернуто до базових', 'Киевсовет не поддержал изменения — статьи вернули к базовым', 'Council rejected the changes; lines reset to defaults'),
    votes: W('голосів «за»', 'голосов «за»', 'votes in favour'), ok: W('До роботи', 'За работу', 'Back to work'),
    econ: W('Економіка', 'Экономика', 'Economy'), safety: W('Безпека', 'Безопасность', 'Safety'), morale: W('Настрій', 'Настроение', 'Morale'), pop: W('Населення', 'Население', 'Population'),
    displaced: W('Переселенці', 'Переселенцы', 'Displaced'), homes: W('Пошкоджене житло', 'Повреждённое жильё', 'Damaged housing'), stats: W('Показники', 'Показатели', 'Indicators')
  };
  const DEF = { energy: 14, utilities: 18, transport: 14, health: 16, education: 14, civil: 8, security: 6, army: 6, reserve: 4 };
  let game; const L = o => game.L(o), esc = s => game.esc(s), fmt = n => Math.round(n).toLocaleString();
  const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));

  function init(G) {
    G.econ ??= 70; G.safety ??= 55; G.morale ??= 65;
    G.housing ||= []; // {district, homes, people, until}
    G.ledger ||= { month: G.date.slice(0, 7), start: G.budget, inc: {}, exp: {}, last: G.budget, allocAtStart: Object.assign({}, G.alloc) };
  }
  // всё, что изменило бюджет за день, раскладываем по статьям: доходы по долям реального бюджета Киева
  function book(G, gm) {
    const L0 = G.ledger, delta = G.budget - L0.last;
    const p = gm.power() || {}, Y = window.kyivGovIncome ? window.kyivGovIncome(G) : 280;
    const inc = { pit: Y * 0.58, land: Y * 0.12, single: Y * 0.1, transfers: Y * 0.12, other: Y * 0.08 };
    for (const k in inc) L0.inc[k] = (L0.inc[k] || 0) + inc[k];
    for (const k in G.alloc) if (k !== 'reserve') L0.exp['a_' + k] = (L0.exp['a_' + k] || 0) + Y * G.alloc[k] / 100;
    // разница между «доход в резерв» и реальным изменением бюджета — это решения, стройка, корупция и т.п.
    const known = Y * G.alloc.reserve / 100;
    const extra = delta - known;
    if (extra < 0) L0.exp.actions = (L0.exp.actions || 0) - extra; else L0.inc.other += extra;
    L0.last = G.budget;
  }

  function monthReport(G, gm) {
    const L0 = G.ledger, inc = L0.inc, exp = L0.exp;
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const ti = sum(inc), te = sum(exp), res = G.budget - L0.start;
    // голосование Киевсовета, если статьи заметно изменились за месяц
    const changed = Object.keys(DEF).some(k => Math.abs(G.alloc[k] - L0.allocAtStart[k]) >= 3);
    let vote = '';
    if (changed && G.council) {
      const SEATS = { hromada: 38, vybir: 24, novi: 21, indep: 17 };
      const yes = Math.round(Object.entries(SEATS).reduce((s, [k, n]) => s + n * clamp(G.council[k] + (G.trust - 50) * 0.3) / 100, 0));
      const pass = yes >= 61;
      if (!pass) G.alloc = Object.assign({}, DEF);
      vote = `<div class="ec-vote ${pass ? 'ok' : 'bad'}"><b>🏛 ${esc(L(T.council))}: ${yes}/120 ${esc(L(T.votes))}</b><span>${esc(L(pass ? T.passed : T.failed))}</span></div>`;
    }
    const row = (label, v, cls = '') => `<div class="ec-row ${cls}"><span>${esc(L(label))}</span><b>${v >= 0 ? '' : '−'}${fmt(Math.abs(v))}</b></div>`;
    const ALN = { energy: W('Енергетика', 'Энергетика', 'Energy'), utilities: W('Вода й тепло', 'Вода и тепло', 'Water & heat'), transport: W('Транспорт', 'Транспорт', 'Transport'), health: W('Медицина', 'Медицина', 'Health'), education: W('Освіта', 'Образование', 'Education'), civil: W('Цивільний захист', 'Гражданская защита', 'Civil defence'), security: W('Безпека', 'Безопасность', 'Security'), army: W('Підтримка армії', 'Поддержка армии', 'Army support') };
    const month = new Date(L0.month + '-15T12:00:00Z').toLocaleDateString({ uk: 'uk-UA', ru: 'ru-RU', en: 'en-GB' }[gm.lang()], { month: 'long', year: 'numeric' });
    const html = `<div class="ec-rep"><div class="ec-col"><h4>${esc(L(T.income))} · ${fmt(ti)}</h4>${['pit', 'land', 'single', 'transfers', 'other'].map(k => row(T[k], inc[k] || 0)).join('')}</div>
      <div class="ec-col"><h4>${esc(L(T.spend))} · ${fmt(te)}</h4>${Object.keys(ALN).map(k => row(ALN[k], exp['a_' + k] || 0)).join('')}${row(T.actions, exp.actions || 0)}</div></div>
      <div class="ec-res ${res >= 0 ? 'ok' : 'bad'}"><span>${esc(L(T.result))}</span><b>${res >= 0 ? '+' : '−'}${fmt(Math.abs(res))} ${esc(gm.t('mln'))}</b></div>
      <div class="ec-ind">${[['econ', '📈'], ['safety', '🛡'], ['morale', '🙂']].map(([k, i]) => `<span>${i} ${esc(L(T[k]))} <b>${Math.round(G[k])}</b></span>`).join('')}<span>👥 ${esc(L(T.pop))} <b>${(population(G) / 1e6).toFixed(2)} млн</b></span></div>${vote}`;
    gm.queue({ ev: { kind: 'report', date: G.date, title: W(`${T.report.uk}: ${month}`, `${T.report.ru}: ${month}`, `${T.report.en}: ${month}`), text: W('', '', ''), html } });
    G.ledger = { month: G.date.slice(0, 7), start: G.budget, inc: {}, exp: {}, last: G.budget, allocAtStart: Object.assign({}, G.alloc) };
  }
  const population = G => G.dist ? Object.values(G.dist).reduce((s, d) => s + d.pop, 0) : 2920000;

  // ---------- показатели ----------
  function indicators(G, gm) {
    const p = gm.power() || {}, m = +G.date.slice(5, 7), winter = m >= 11 || m <= 3;
    const hitsRecent = (G.fires || []).length;
    // экономика: свет, доверие, налоги, блокпосты, пожары
    const econT = 75 - (p.cityOff || 0) * 1.6 - hitsRecent * 2 + (G.trust - 50) * 0.2 - { low: -4, normal: 0, high: 6 }[G.tax || 'normal'] - G.mob.checkpoints * 0.8 + (G.gens / 40);
    G.econ = clamp(G.econ + (econT - G.econ) * 0.05);
    // безопасность: ПВО города, укрытия, спасатели, патрули, свежие удары
    const cityAD = (G.cityAD || []).length;
    const safeT = 35 + G.shelters * 0.25 + G.protect * 30 + (G.rescue || 0) * 3 + cityAD * 2 + (G.patrolUntil > G.date ? 5 : 0) - hitsRecent * 3;
    G.safety = clamp(G.safety + (safeT - G.safety) * 0.06);
    // настроение: тепло и свет зимой, праздники, культура, переселенцы
    const disp = G.housing.reduce((s, h) => s + h.people, 0);
    const morT = 70 - (p.cityOff || 0) * (winter ? 1.8 : 0.8) - (winter ? (100 - G.heat) * 0.3 : 0) - disp / 4000 + (G.punkty || 0) * 0.4 + (G.culture || 0);
    G.morale = clamp(G.morale + (morT - G.morale) * 0.05);
    // экономика меняет доходы: от 0,85 до 1,1
    G.econK = 0.85 + G.econ / 100 * 0.25;
    // настроение тянет доверие
    G.trust = clamp(G.trust + (G.morale - 55) * 0.004 - 0.05); // усталость от войны: доверие медленно тает само
  }

  // ---------- долгие последствия: жильё и переселенцы ----------
  function aftermath(st) {
    const G = game && game.G; if (!G || !st || !st.after) return;
    const homes = st.after.houses; if (!homes) return;
    const districts = Object.entries((st.hitPoints || []).reduce((acc, [lon, lat]) => { const d = nearest(lon, lat); acc[d] = (acc[d] || 0) + 1; return acc; }, {}));
    for (const [d, n] of districts) {
      const h = Math.max(1, Math.round(homes * n / st.hitPoints.length));
      G.housing.push({ district: d, homes: h, people: h * 120, until: addDays(G.date, 60 + h * 20) });
    }
    G.morale = clamp(G.morale - Math.min(8, homes));
  }
  const C = { holosiivskyi: [30.5, 50.39], darnytskyi: [30.65, 50.41], desnianskyi: [30.62, 50.51], dniprovskyi: [30.62, 50.46], obolonskyi: [30.49, 50.51], pecherskyi: [30.55, 50.43], podilskyi: [30.47, 50.48], sviatoshynskyi: [30.38, 50.46], solomianskyi: [30.44, 50.43], shevchenkivskyi: [30.48, 50.46] };
  const nearest = (lon, lat) => Object.entries(C).reduce((b, [k, c]) => { const d = Math.hypot((c[0] - lon) * 0.64, c[1] - lat); return d < b[1] ? [k, d] : b; }, [null, 9])[0];
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  function housingDaily(G) {
    let cost = 0;
    for (const h of G.housing) cost += h.people * 0.00015; // тимчасове житло й виплати
    G.budget -= cost;
    const done = G.housing.filter(h => G.date >= h.until);
    for (const h of done) { if (window.kyivDistricts) window.kyivDistricts.boost(h.district, 2); game.toast(L(W(`Відновлено ${h.homes} будинків — люди повертаються додому`, `Восстановлено ${h.homes} домов — люди возвращаются домой`, `${h.homes} homes restored — people return`))); }
    G.housing = G.housing.filter(h => G.date < h.until);
    // удар по ТЭЦ зимой: тепло не поднимется выше, пока станции разбиты
    const m = +G.date.slice(5, 7);
    if ((m >= 10 || m <= 4) && game.GRID) {
      const chp = game.GRID.plants.filter(x => x.heat).reduce((s, x) => s + (G.damage[x.id] || 0), 0) / 3;
      G.heat = Math.min(G.heat, 100 - chp * 55 + (G.boilers || 0) * 4);
    }
  }

  // ---------- страница в окне администрации ----------
  function pages() {
    if (!game || !game.G || G0() == null) return {};
    const G = game.G, disp = G.housing.reduce((s, h) => s + h.people, 0);
    const stat = (k, v, w) => [[T[k].uk, T[k].ru, T[k].en], v, w];
    return { indicators: { ico: '📊', t: [T.stats.uk, T.stats.ru, T.stats.en], s: () => `📈${Math.round(G.econ)} 🛡${Math.round(G.safety)} 🙂${Math.round(G.morale)}`, subs: {
      main: [[T.stats.uk, T.stats.ru, T.stats.en], [
        { stats: [stat('econ', `${Math.round(G.econ)}/100`, G.econ < 45), stat('safety', `${Math.round(G.safety)}/100`, G.safety < 40), stat('morale', `${Math.round(G.morale)}/100`, G.morale < 40), stat('pop', `${(population(G) / 1e6).toFixed(2)} млн`)] },
        { note: ['Економіка множить доходи бюджету (0,85–1,1). Безпека — укриття, ППО міста, рятувальники. Настрій тягне за собою довіру.', 'Экономика умножает доходы бюджета (0,85–1,1). Безопасность — укрытия, ПВО города, спасатели. Настроение тянет за собой доверие.', 'Economy multiplies budget income (0.85–1.1). Safety: shelters, city air defence, rescuers. Morale pulls trust along.'] }]],
      housing: [[T.homes.uk, T.homes.ru, T.homes.en], [
        { stats: [stat('displaced', disp.toLocaleString(), disp > 5000), stat('homes', G.housing.reduce((s, h) => s + h.homes, 0))] },
        { list: G.housing.slice(0, 12).map(h => [[h.district, h.district, h.district].map(x => (window.kyivDistricts ? L(window.kyivDistricts.NAME[x]) : x)), `${h.homes} 🏚 · ${h.people} 👥 · ${game.fmtDate(h.until)}`]) },
        { act: { id: 'eco:rebuild', ico: '🏗', t: ['Прискорити відбудову (−300 млн)', 'Ускорить восстановление (−300 млн)', 'Speed up rebuilding (−300m)'], h: ['усі терміни −30 днів', 'все сроки −30 дней', 'all deadlines −30 days'], cost: 300, cd: 30, off: !G.housing.length } },
        { act: { id: 'eco:modular', ico: '🏘', t: ['Модульне містечко для переселенців (−150 млн)', 'Модульный городок для переселенцев (−150 млн)', 'Modular town for the displaced (−150m)'], h: ['настрій +, витрати на житло −', 'настроение +, расходы на жильё −', 'morale +, lower housing costs'], cost: 150, cd: 60 } }]]
    } } };
  }
  const G0 = () => game.G.econ;
  function act(id) {
    const G = game.G;
    if (id === 'eco:rebuild') for (const h of G.housing) h.until = addDays(h.until, -30);
    if (id === 'eco:modular') { for (const h of G.housing) h.people = Math.round(h.people * 0.7); G.morale = clamp(G.morale + 4); }
  }

  (window.kyivDaily ||= []).push((G, gm) => {
    game = gm; init(G);
    indicators(G, gm); housingDaily(G);
    if (G.date.slice(0, 7) !== G.ledger.month && G.date.endsWith('-01')) monthReport(G, gm);
    book(G, gm);
  });
  window.addEventListener('kyiv:aftermath', e => aftermath(e.detail));
  window.addEventListener('kyiv:start', () => { game = window.kyivGame; init(game.G); });
  window.kyivEconomy = { pages, act, population, T };
})();
