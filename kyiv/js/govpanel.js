// Міська адміністрація: окно управления городом. Слева департаменты, в каждом — подразделы с показателями,
// политиками (переключатели), решениями (кнопки с ценой) и ползунками. Логика дня — daily(G, game).
(function () {
  'use strict';
  const W = (uk, ru, en) => [uk, ru, en]; // текст на трёх языках
  const DEF = { energy: 14, utilities: 18, transport: 14, health: 16, education: 14, civil: 8, security: 6, army: 6, reserve: 4 };
  // доходы бюджета Киева в год, млрд грн: 2022 — 68,3, 2025 — 105,2 (выполнение), 2026 — ~127 (январь–октябрь 105,7); 2023–2024 — оценка
  const YEAR_BN = { 2022: 68.3, 2023: 82, 2024: 95, 2025: 105.2, 2026: 127 };
  const incomeYear = d => { const y = +d.slice(0, 4); return (YEAR_BN[y] || YEAR_BN[2026] * Math.pow(1.04, y - 2026)) * 1000 / 365; };
  const BR = [['pivdennyi', W('Південний міст', 'Южный мост', 'Pivdennyi Bridge')], ['pivnichnyi', W('Північний міст', 'Северный мост', 'Pivnichnyi Bridge')], ['metro', W('Міст Метро', 'Мост Метро', 'Metro Bridge')], ['patona', W('Міст Патона', 'Мост Патона', 'Paton Bridge')], ['podilskyi', W('Подільський міст', 'Подольский мост', 'Podilskyi Bridge')], ['darnytskyi', W('Дарницький міст', 'Дарницкий мост', 'Darnytskyi Bridge')]];
  const U = {
    title: W('Міська адміністрація', 'Городская администрация', 'City administration'), btn: W('Адміністрація', 'Администрация', 'Administration'),
    noMoney: W('Не вистачає бюджету', 'Не хватает бюджета', 'Not enough budget'), cd: W('ще недоступно', 'пока недоступно', 'not available yet'),
    done: W('Зроблено', 'Сделано', 'Done'), mln: W('млн ₴', 'млн ₴', 'm ₴'), perDay: W('на день', 'в день', 'per day'),
    incident: W('Конфлікт на блокпосту', 'Конфликт на блокпосту', 'Checkpoint confrontation'),
    incidentText: W('На блокпосту біля мосту сутичка між патрулем і перехожими. Відео розлітається соцмережами.', 'На блокпосту у моста стычка между патрулём и прохожими. Видео разлетается по соцсетям.', 'A scuffle breaks out at a bridge checkpoint between a patrol and passers-by. The video goes viral.'),
    incA: W('Перевірка і публічний звіт', 'Проверка и публичный отчёт', 'Investigate and report publicly'), incB: W('Промовчати', 'Промолчать', 'Stay silent'),
    mobDone: W('Мобілізація: план місяця виконано на', 'Мобилизация: план месяца выполнен на', 'Mobilization: monthly plan fulfilled at'),
    subsidy: W('субвенція від держави', 'субвенция от государства', 'state subvention'), interest: W('відсотки за боргом', 'проценты по долгу', 'debt interest')
  };
  const income = G => Math.round((G.econK || 1) * (G.incomeK || 1) * incomeYear(G.date) * { low: 0.9, normal: 1, high: 1.1 }[G.tax || 'normal'] * (1 - ((window.kyivGame.power() || {}).cityOff || 0) / 48) * (G.policy.sched === 'business' ? 1.04 : 1));

  let game, win = null, dep = 'finance', sub = null;
  const g = () => game.G, L = o => game.L(o), esc = s => game.esc(s), fmt = n => Math.round(n).toLocaleString();
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const pct = v => `${Math.round(v)}%`;

  // ---------- блоки страниц ----------
  // stat: [подпись, значение, тревога?]; policy: {key, opts:[[значение, подпись, подсказка]]}; act: {id, ico, t, h, cost, cd, off};
  // range: {key, min, max, step, t, h, fmt}; list: [[подпись, значение]]; note: текст; link: {t, fn}
  function pages() {
    const G = g(), p = game.power() || { cityOff: 0, supplyMW: 0, demandMW: 0 }, inc = income(G);
    const plants = (game.GRID ? game.GRID.plants : []).filter(x => !(x.destroyed && G.date >= x.destroyed));
    const bld = window.kyivBuild ? { link: { t: W('Відкрити режим будівництва', 'Открыть режим стройки', 'Open construction mode'), fn: () => { close(); window.kyivBuild.open(); } } } : null;
    return {
      finance: { ico: '💰', t: W('Фінанси', 'Финансы', 'Finance'), s: () => `${fmt(G.budget)} ${L(U.mln)}`, subs: {
        overview: [W('Огляд', 'Обзор', 'Overview'), [
          { stats: [[W('Бюджет', 'Бюджет', 'Budget'), `${fmt(G.budget)} ${L(U.mln)}`, G.budget < 0], [W('Доходи', 'Доходы', 'Income'), `${fmt(inc)} ${L(U.mln)} / ${L(U.perDay)}`], [W('У резерв', 'В резерв', 'To reserve'), `${fmt(inc * G.alloc.reserve / 100)} ${L(U.mln)}`], [W('Борг', 'Долг', 'Debt'), `${fmt(G.debt)} ${L(U.mln)}`, G.debt > 5000]] },
          { bars: Object.keys(DEF).map(k => [ALLOC[k], G.alloc[k]]) },
          { note: W('Бюджет Києва наповнюється переважно податком на доходи. Блекаути б’ють по економіці — доходи падають.', 'Бюджет Киева наполняется в основном налогом на доходы. Блэкауты бьют по экономике — доходы падают.', 'Kyiv’s budget comes mostly from income tax. Blackouts hit the economy and cut revenue.') }]],
        alloc: [W('Статті бюджету', 'Статьи бюджета', 'Budget lines'), Object.keys(DEF).map(k => ({ range: { key: 'alloc:' + k, min: 0, max: 40, step: 1, v: G.alloc[k], t: ALLOC[k], h: ALLOC_H[k], fmt: v => `${v}% · ${fmt(inc * v / 100)}` } }))],
        taxes: [W('Податки', 'Налоги', 'Taxes'), [
          { policy: { key: 'tax', v: G.tax, opts: [['low', W('Знижені', 'Сниженные', 'Low'), W('−10% доходів, довіра росте', '−10% доходов, доверие растёт', '−10% income, trust rises')], ['normal', W('Звичайні', 'Обычные', 'Normal'), W('без змін', 'без изменений', 'no change')], ['high', W('Підвищені', 'Повышенные', 'High'), W('+10% доходів, довіра падає', '+10% доходов, доверие падает', '+10% income, trust falls')]] } },
          { policy: { key: 'pol:tourist', v: G.policy.tourist, opts: [[true, W('Туристичний збір: так', 'Туристический сбор: да', 'Tourist levy: on'), W('+2 млн на день', '+2 млн в день', '+2m per day')], [false, W('Ні', 'Нет', 'Off'), '']] } },
          { policy: { key: 'pol:smallbiz', v: G.policy.smallbiz, opts: [[true, W('Пільги малому бізнесу в блекаут', 'Льготы малому бизнесу в блэкаут', 'Small-business relief in blackouts'), W('−3 млн на день, довіра +', '−3 млн в день, доверие +', '−3m/day, trust +')], [false, W('Без пільг', 'Без льгот', 'No relief'), '']] } }]],
        debt: [W('Борг і облігації', 'Долг и облигации', 'Debt & bonds'), [
          { stats: [[W('Борг міста', 'Долг города', 'City debt'), `${fmt(G.debt)} ${L(U.mln)}`, G.debt > 5000], [W('Відсотки', 'Проценты', 'Interest'), `${(G.debt * 0.0004).toFixed(1)} ${L(U.mln)} / ${L(U.perDay)}`]] },
          { act: { id: 'bond1', ico: '📄', t: W('Випустити облігації на 1 000 млн', 'Выпустить облигации на 1 000 млн', 'Issue 1,000m in bonds'), h: W('гроші зараз, відсотки щодня', 'деньги сейчас, проценты каждый день', 'cash now, daily interest'), cd: 30 } },
          { act: { id: 'bond3', ico: '📑', t: W('Випустити облігації на 3 000 млн', 'Выпустить облигации на 3 000 млн', 'Issue 3,000m in bonds'), h: W('потрібні добрі стосунки з державою', 'нужны хорошие отношения с государством', 'needs good state relations'), cd: 60, off: G.gov < 50 } },
          { act: { id: 'repay', ico: '✅', t: W('Погасити 1 000 млн боргу', 'Погасить 1 000 млн долга', 'Repay 1,000m of debt'), h: W('менше відсотків', 'меньше процентов', 'less interest'), cost: 1000, off: G.debt < 1000 } }]],
        donors: [W('Донори', 'Доноры', 'Donors'), [
          { act: { id: 'grant', ico: '🤝', t: W('Подати заявку на грант', 'Подать заявку на грант', 'Apply for a grant'), h: W('до 1 500 млн, якщо держава підтримає', 'до 1 500 млн, если государство поддержит', 'up to 1,500m if the state backs it'), cd: 60, off: G.gov < 40 } },
          { act: { id: 'report', ico: '📊', t: W('Прозорий звіт для донорів', 'Прозрачный отчёт для доноров', 'Transparent donor report'), h: W('довіра +2, легше отримати гранти', 'доверие +2, легче получить гранты', 'trust +2, easier grants'), cost: 20, cd: 45 } }]]
      } },
      energy: { ico: '⚡', t: W('Енергетика', 'Энергетика', 'Energy'), s: () => p.cityOff ? `${p.cityOff} ${L(W('год без світла', 'ч без света', 'h off'))}` : L(W('без відключень', 'без отключений', 'no outages')), warn: () => p.cityOff > 0, subs: {
        plants: [W('Станції', 'Станции', 'Plants'), [
          { stats: [[W('Потужність / попит', 'Мощность / спрос', 'Supply / demand'), `${fmt(p.supplyMW)} / ${fmt(p.demandMW)} MW`, p.supplyMW < p.demandMW], [W('Без світла', 'Без света', 'Blackout'), `${p.cityOff} ${L(W('год/добу', 'ч/сутки', 'h/day'))}`, p.cityOff > 0]] },
          { list: plants.map(x => [x.name, `<i class="kg-bar"><i style="width:${100 - 100 * (G.damage[x.id] || 0)}%;background:${(G.damage[x.id] || 0) < 0.3 ? '#4ade80' : (G.damage[x.id] || 0) < 0.65 ? '#fbbf24' : '#f87171'}"></i></i>${Math.round(100 - 100 * (G.damage[x.id] || 0))}%`]) },
          { act: { id: 'repairAll', ico: '🔧', t: W('Аварійна мобілізація енергетиків', 'Аварийная мобилизация энергетиков', 'Emergency grid repair push'), h: W('усі станції +20%', 'все станции +20%', 'all plants +20%'), cost: 300, cd: 14 } }]],
        gen: [W('Генерація', 'Генерация', 'Generation'), [
          { stats: [[W('Власна генерація міста', 'Своя генерация города', 'City’s own generation'), `${G.gens} MW`]] },
          { act: { id: 'gens', ico: '🏭', t: W('Купити когенераційні установки +40 МВт', 'Купить когенерационные установки +40 МВт', 'Buy cogeneration units +40 MW'), h: W('ставлять за кілька тижнів', 'ставят за несколько недель', 'installed within weeks'), cost: 400 } },
          { act: { id: 'gensRent', ico: '🔋', t: W('Орендувати пересувні генератори +15 МВт', 'Арендовать передвижные генераторы +15 МВт', 'Rent mobile generators +15 MW'), h: W('швидко, але оренда щодня', 'быстро, но аренда каждый день', 'fast, but daily rent'), cost: 60, off: G.rentGens } }, bld]],
        protect: [W('Захист', 'Защита', 'Protection'), [
          { stats: [[W('Захист мереж', 'Защита сетей', 'Grid protection'), pct(G.protect * 100)]] },
          { act: { id: 'protect', ico: '🧱', t: W('Захисні споруди на підстанціях', 'Защитные сооружения на подстанциях', 'Substation blast shelters'), h: W('+10% захисту', '+10% защиты', '+10% protection'), cost: 350, off: G.protect >= 0.6 } },
          { act: { id: 'decoys', ico: '🎭', t: W('Маскування й хибні цілі', 'Маскировка и ложные цели', 'Camouflage & decoys'), h: W('частина ракет летить мимо', 'часть ракет летит мимо', 'some missiles miss'), cost: 120, cd: 60 } }]],
        crews: [W('Бригади', 'Бригады', 'Crews'), [
          { stats: [[W('Ремонтних бригад', 'Ремонтных бригад', 'Repair crews'), G.crews], [W('Бронювання', 'Бронирование', 'Deferments'), pct(G.mob.bron)]] },
          { act: { id: 'hire', ico: '👷', t: W('Найняти бригаду', 'Нанять бригаду', 'Hire a crew'), h: W('швидший ремонт, 1,5 млн на день', 'быстрее ремонт, 1,5 млн в день', 'faster repairs, 1.5m/day'), cost: 60, off: G.crews >= 12 } },
          { act: { id: 'fire', ico: '➖', t: W('Скоротити бригаду', 'Сократить бригаду', 'Cut a crew'), h: W('економія', 'экономия', 'savings'), off: G.crews <= 0 } }]],
        schedule: [W('Графіки', 'Графики', 'Schedules'), [
          { policy: { key: 'pol:sched', v: G.policy.sched, opts: [['even', W('Рівномірно', 'Равномерно', 'Evenly'), W('усім порівну', 'всем поровну', 'equal for all')], ['critical', W('Спершу критична', 'Сначала критическая', 'Critical first'), W('вода й тепло стабільніші, довіра −', 'вода и тепло стабильнее, доверие −', 'steadier water & heat, trust −')], ['business', W('Спершу бізнес', 'Сначала бизнес', 'Business first'), W('доходи +4%, довіра −', 'доходы +4%, доверие −', 'income +4%, trust −')]] } },
          { act: { id: 'honest', ico: '📅', t: W('Публікувати чесні графіки щодня', 'Публиковать честные графики каждый день', 'Publish honest daily schedules'), h: W('довіра +2 під час відключень', 'доверие +2 во время отключений', 'trust +2 during outages'), cost: 0, cd: 14 } }]]
      } },
      water: { ico: '💧', t: W('Водоканал', 'Водоканал', 'Water'), s: () => pct(G.water), warn: () => G.water < 80, subs: {
        state: [W('Стан', 'Состояние', 'Status'), [
          { stats: [[W('Водопостачання', 'Водоснабжение', 'Water supply'), pct(G.water), G.water < 80], [W('Резервне живлення насосних', 'Резервное питание насосных', 'Pump backup power'), G.pumpsBackup ? '✓' : '—']] },
          { act: { id: 'pumps', ico: '⚡', t: W('Генератори на насосних станціях', 'Генераторы на насосных станциях', 'Generators at pumping stations'), h: W('вода є без світла', 'вода есть без света', 'water without power'), cost: 250, off: G.pumpsBackup } },
          { act: { id: 'mains', ico: '🔧', t: W('Ремонт магістралей', 'Ремонт магистралей', 'Repair water mains'), h: '+10%', cost: 80, cd: 7 } }]],
        policy: [W('Політика', 'Политика', 'Policy'), [
          { policy: { key: 'pol:waterSave', v: G.policy.waterSave, opts: [[false, W('Звичайний режим', 'Обычный режим', 'Normal'), ''], [true, W('Режим економії води', 'Режим экономии воды', 'Water-saving mode'), W('вода стабільніша, довіра −', 'вода стабильнее, доверие −', 'steadier water, trust −')]] } },
          { act: { id: 'trucks', ico: '🚚', t: W('Підвезення води в райони', 'Подвоз воды в районы', 'Water trucks to districts'), h: W('+5% води, довіра +1', '+5% воды, доверие +1', '+5% water, trust +1'), cost: 40, cd: 10 } }]],
        reserve: [W('Резерви', 'Резервы', 'Reserves'), [{ note: W('Бювети, свердловини й резервна насосна станція будуються в режимі будівництва.', 'Бюветы, скважины и резервная насосная станция строятся в режиме стройки.', 'Pump-rooms, boreholes and the reserve station are built in construction mode.') }, bld]]
      } },
      heat: { ico: '🔥', t: W('Тепло', 'Тепло', 'Heat'), s: () => pct(G.heat), warn: () => G.heat < 80, subs: {
        state: [W('Стан', 'Состояние', 'Status'), [
          { stats: [[W('Теплопостачання', 'Теплоснабжение', 'Heating'), pct(G.heat), G.heat < 80], [W('Модульні котельні', 'Модульные котельные', 'Modular boilers'), G.boilers]] },
          { act: { id: 'boiler', ico: '🔥', t: W('Модульна котельня', 'Модульная котельная', 'Modular boiler house'), h: W('тепло відновлюється швидше', 'тепло восстанавливается быстрее', 'heat recovers faster'), cost: 300, off: G.boilers >= 6 } },
          { act: { id: 'pipes', ico: '🔧', t: W('Аварійний ремонт теплотрас', 'Аварийный ремонт теплотрасс', 'Emergency pipe repair'), h: '+12%', cost: 90, cd: 7 } }]],
        season: [W('Опалювальний сезон', 'Отопительный сезон', 'Heating season'), [
          { policy: { key: 'pol:heatStart', v: G.policy.heatStart, opts: [['early', W('Раніше', 'Раньше', 'Earlier'), W('довіра +, газ дорожче', 'доверие +, газ дороже', 'trust +, more gas')], ['normal', W('Вчасно', 'Вовремя', 'On time'), ''], ['late', W('Пізніше', 'Позже', 'Later'), W('економія, люди мерзнуть', 'экономия, люди мёрзнут', 'savings, people freeze')]] } },
          { policy: { key: 'pol:heatTemp', v: G.policy.heatTemp, opts: [['18', W('+18 °C у квартирах', '+18 °C в квартирах', '18 °C in homes'), W('економія газу', 'экономия газа', 'saves gas')], ['20', W('+20 °C', '+20 °C', '20 °C'), W('норма', 'норма', 'standard')]] } }]]
      } },
      transport: { ico: '🚇', t: W('Транспорт', 'Транспорт', 'Transport'), s: () => pct(G.transit), warn: () => G.transit < 80, subs: {
        metro: [W('Метро', 'Метро', 'Metro'), [
          { policy: { key: 'pol:metroNight', v: G.policy.metroNight, opts: [[true, W('Станції — укриття вночі', 'Станции — укрытия ночью', 'Stations as night shelters'), W('довіра +, 1 млн на день', 'доверие +, 1 млн в день', 'trust +, 1m/day')], [false, W('Закривати на ніч', 'Закрывать на ночь', 'Close at night'), '']] } },
          { policy: { key: 'pol:metroInt', v: G.policy.metroInt, opts: [['short', W('Інтервал 3 хв', 'Интервал 3 мин', '3-min headway'), W('транспорт +, дорожче', 'транспорт +, дороже', 'transit +, costlier')], ['normal', W('Інтервал 5 хв', 'Интервал 5 мин', '5-min headway'), ''], ['long', W('Інтервал 8 хв', 'Интервал 8 мин', '8-min headway'), W('економія енергії', 'экономия энергии', 'saves power')]] } }]],
        surface: [W('Наземний', 'Наземный', 'Surface'), [
          { policy: { key: 'fare', v: G.fare, opts: [[8, '8 ₴', W('пільгова ціна', 'льготная цена', 'subsidised')], [15, '15 ₴', W('компроміс', 'компромисс', 'middle')], [30, '30 ₴', W('гроші +, протести', 'деньги +, протесты', 'money +, protests')]] } },
          { act: { id: 'buses', ico: '🚌', t: W('Резервні автобуси на маршрути', 'Резервные автобусы на маршруты', 'Reserve buses'), h: '+8%', cost: 90, cd: 10 } },
          { act: { id: 'reverse', ico: '↔️', t: W('Реверсивний рух на мостах у годину пік', 'Реверсивное движение на мостах в час пик', 'Rush-hour reversible lanes'), h: W('транспорт +4%', 'транспорт +4%', 'transit +4%'), cost: 30, cd: 20 } }]],
        bridges: [W('Мости', 'Мосты', 'Bridges'), BR.map(([id, name]) => {
          const b = G.bridges[id];
          if (!b || b.state !== 'damaged') return { stats: [[name, b && b.state === 'repair' ? L(W('ремонт до ', 'ремонт до ', 'repair till ')) + game.fmtDate(b.until) : L(W('працює', 'работает', 'open'))]] };
          return { policy: { key: 'bridge:' + id, v: b.mode, title: name, opts: [['closed', W('Закрити', 'Закрыть', 'Close'), ''], ['public', W('Лише громадський', 'Только общественный', 'Public only'), ''], ['open', W('Відкрити', 'Открыть', 'Open'), W('ризик', 'риск', 'risk')]] } };
        }).concat(Object.values(G.bridges).some(b => b.state === 'damaged') ? [{ act: { id: 'fixBridges', ico: '🏗', t: W('Ремонт пошкоджених мостів', 'Ремонт повреждённых мостов', 'Repair damaged bridges'), h: W('45 днів', '45 дней', '45 days'), cost: 600 } }] : [])]
      } },
      civil: { ico: '🛡', t: W('Цивільний захист', 'Гражданская защита', 'Civil defence'), s: () => `${G.shelters}%`, subs: {
        shelters: [W('Укриття', 'Укрытия', 'Shelters'), [
          { stats: [[W('Перевірені укриття', 'Проверенные укрытия', 'Inspected shelters'), pct(G.shelters), G.shelters < 40]] },
          { act: { id: 'inspect', ico: '🔍', t: W('Рейд перевірки укриттів', 'Рейд проверки укрытий', 'Shelter inspection sweep'), h: W('+25%, довіра +1', '+25%, доверие +1', '+25%, trust +1'), cost: 120, off: G.shelters >= 100 } },
          { act: { id: 'open24', ico: '🔓', t: W('Укриття відчинені цілодобово', 'Укрытия открыты круглосуточно', 'Shelters open 24/7'), h: W('наказ по всіх районах', 'приказ по всем районам', 'order for all districts'), cost: 30, cd: 60 } }, bld]],
        punkty: [W('Пункти незламності', 'Пункты несокрушимости', 'Invincibility points'), [
          { stats: [[W('Пунктів', 'Пунктов', 'Points'), G.punkty * 50]] },
          { act: { id: 'punkty', ico: '☕', t: W('Відкрити ще 50 пунктів', 'Открыть ещё 50 пунктов', 'Open 50 more points'), h: W('менше втрати довіри в блекаут', 'меньше потери доверия в блэкаут', 'less trust loss in blackouts'), cost: 150, off: G.punkty >= 20 } }]],
        rescue: [W('Рятувальники', 'Спасатели', 'Rescuers'), [
          { stats: [[W('Додаткові бригади ДСНС', 'Дополнительные бригады ГСЧС', 'Extra rescue crews'), G.rescue]] },
          { act: { id: 'rescue', ico: '🚒', t: W('Профінансувати бригаду ДСНС', 'Профинансировать бригаду ГСЧС', 'Fund a rescue crew'), h: W('менше наслідків ударів', 'меньше последствий ударов', 'softer strike aftermath'), cost: 100, off: G.rescue >= 6 } }]],
        alerts: [W('Оповіщення', 'Оповещение', 'Alerts'), [
          { policy: { key: 'pol:alerts', v: G.policy.alerts, opts: [['sirens', W('Лише сирени', 'Только сирены', 'Sirens only'), ''], ['both', W('Сирени + застосунок', 'Сирены + приложение', 'Sirens + app'), W('люди швидше в укриттях', 'люди быстрее в укрытиях', 'faster to shelters')]] } },
          { act: { id: 'drill', ico: '📢', t: W('Навчання з евакуації', 'Учения по эвакуации', 'Evacuation drill'), h: W('довіра +1', 'доверие +1', 'trust +1'), cost: 20, cd: 30 } }]]
      } },
      security: { ico: '🚓', t: W('Безпека', 'Безопасность', 'Security'), s: () => G.curfew ? '00–05' : '—', subs: {
        curfew: [W('Комендантська година', 'Комендантский час', 'Curfew'), [
          { policy: { key: 'pol:curfew', v: G.curfew ? (G.policy.curfewStrict ? 'strict' : 'on') : 'off', opts: [['off', W('Немає', 'Нет', 'None'), W('довіра −, ризики +', 'доверие −, риски +', 'trust −, risk +')], ['on', '00:00–05:00', W('стандарт', 'стандарт', 'standard')], ['strict', '23:00–05:00', W('безпечніше, бізнес незадоволений', 'безопаснее, бизнес недоволен', 'safer, business unhappy')]] } }]],
        police: [W('Поліція', 'Полиция', 'Police'), [
          { act: { id: 'patrol', ico: '🚓', t: W('Посилити патрулі на 14 днів', 'Усилить патрули на 14 дней', 'Step up patrols for 14 days'), h: W('менше інцидентів', 'меньше инцидентов', 'fewer incidents'), cost: 30, cd: 14 } },
          { act: { id: 'cameras', ico: '📹', t: W('Камери на в’їздах до міста', 'Камеры на въездах в город', 'Cameras at city entrances'), h: W('ловлять диверсантів', 'ловят диверсантов', 'catch saboteurs'), cost: 150, off: G.cameras } }]],
        intel: [W('Контррозвідка', 'Контрразведка', 'Counter-intel'), [
          { act: { id: 'spotters', ico: '📡', t: W('Запит до СБУ: пошук коригувальників', 'Запрос в СБУ: поиск корректировщиков', 'Ask SBU to hunt spotters'), h: W('ППО ефективніша 30 днів', 'ПВО эффективнее 30 дней', 'air defence better 30 days'), cost: 50, cd: 30 } },
          { act: { id: 'blackoutPhotos', ico: '📵', t: W('Кампанія «Не знімай прильоти»', 'Кампания «Не снимай прилёты»', '“Don’t film strikes” campaign'), h: W('ворогу важче коригувати', 'врагу сложнее корректировать', 'harder for the enemy to adjust'), cost: 15, cd: 60 } }]]
      } },
      mob: { ico: '🎖', t: W('Мобілізація', 'Мобилизация', 'Mobilization'), s: () => G.mob.last != null ? pct(G.mob.last) : '—', subs: {
        plan: [W('План держави', 'План государства', 'State plan'), [
          { stats: [[W('План на місяць', 'План на месяц', 'Monthly plan'), '1 200'], [W('Минулого місяця виконано', 'В прошлом месяце выполнено', 'Last month fulfilled'), G.mob.last != null ? pct(G.mob.last) : '—', G.mob.last != null && G.mob.last < 60], [W('Стосунки з державою', 'Отношения с государством', 'State relations'), `${Math.round(G.gov)}/100`]] },
          { note: W('Мобілізацію ведуть ТЦК. Місто може допомагати — або берегти людей для своїх служб.', 'Мобилизацию ведут ТЦК. Город может помогать — или беречь людей для своих служб.', 'Recruitment centres run mobilization. The city can help, or protect staff for its services.') }]],
        bron: [W('Бронювання', 'Бронирование', 'Deferments'), [{ range: { key: 'bron', min: 0, max: 60, step: 5, v: G.mob.bron, t: W('Броня для комунальників', 'Бронь для коммунальщиков', 'Utility worker deferments'), h: W('більше броні — швидший ремонт, але гірше план', 'больше брони — быстрее ремонт, но хуже план', 'more deferments: faster repairs, worse plan'), fmt: v => v + '%' } }]],
        cp: [W('Блокпости', 'Блокпосты', 'Checkpoints'), [{ note: W('Блокпости й пункти ТЦК тепер ставляться на мапі — з урахуванням людського потоку.', 'Блокпосты и пункты ТЦК теперь ставятся на карте — с учётом людского потока.', 'Checkpoints and recruitment points are now placed on the map, weighed by foot traffic.') }, { link: { t: W('Відкрити мобілізацію на мапі', 'Открыть мобилизацию на карте', 'Open the mobilization map'), fn: () => open('placement') } }]]
      } },
      social: { ico: '🏥', t: W('Соціальна сфера', 'Социальная сфера', 'Social'), s: () => `${G.med}`, subs: {
        health: [W('Медицина', 'Медицина', 'Health'), [
          { stats: [[W('Запас медикаментів', 'Запас медикаментов', 'Medical stock'), G.med]] },
          { act: { id: 'med', ico: '💊', t: W('Закупити медикаменти', 'Закупить медикаменты', 'Buy medical supplies'), h: W('менше втрат довіри після ударів', 'меньше потерь доверия после ударов', 'less trust loss after strikes'), cost: 60, cd: 20 } },
          { act: { id: 'hospGen', ico: '⚡', t: W('Генератори для всіх лікарень', 'Генераторы для всех больниц', 'Generators for all hospitals'), h: W('лікарні не зупиняються', 'больницы не останавливаются', 'hospitals keep running'), cost: 400, off: G.hospAll } }]],
        edu: [W('Освіта', 'Образование', 'Education'), [
          { policy: { key: 'pol:school', v: G.policy.school, opts: [['offline', W('Очно', 'Очно', 'In person'), W('потрібні укриття', 'нужны укрытия', 'needs shelters')], ['mixed', W('Змішано', 'Смешанно', 'Hybrid'), ''], ['online', W('Онлайн', 'Онлайн', 'Online'), W('безпечно, довіра −', 'безопасно, доверие −', 'safe, trust −')]] } }]],
        aid: [W('Допомога людям', 'Помощь людям', 'Aid'), [
          { act: { id: 'housing', ico: '🏠', t: W('Компенсації за зруйноване житло', 'Компенсации за разрушенное жильё', 'Compensation for destroyed homes'), h: W('довіра +3', 'доверие +3', 'trust +3'), cost: 200, cd: 30 } },
          { act: { id: 'idp', ico: '🧳', t: W('Програма для переселенців', 'Программа для переселенцев', 'IDP support programme'), h: W('довіра +2, стосунки з державою +2', 'доверие +2, отношения с государством +2', 'trust +2, state relations +2'), cost: 120, cd: 45 } }]]
      } },
      politics: { ico: '🏛', t: W('Політика', 'Политика', 'Politics'), s: () => pct(G.trust), warn: () => G.trust < 35, subs: {
        city: [W('Кияни', 'Киевляне', 'Residents'), [
          { stats: [[W('Довіра', 'Доверие', 'Trust'), pct(G.trust), G.trust < 35]] },
          { act: { id: 'address', ico: '🎙', t: W('Звернення до киян', 'Обращение к киевлянам', 'Address the city'), h: W('довіра +2', 'доверие +2', 'trust +2'), cd: 20 } },
          { act: { id: 'press', ico: '📰', t: W('Пресконференція з відповідями', 'Пресс-конференция с ответами', 'Open press conference'), h: W('довіра ±, залежить від ситуації', 'доверие ±, зависит от ситуации', 'trust ±, depends on the situation'), cd: 14 } }]],
        council: [W('Київрада', 'Киевсовет', 'City council'), [
          { act: { id: 'session', ico: '🏛', t: W('Позачергова сесія: оборонні субвенції', 'Внеочередная сессия: оборонные субвенции', 'Extra session: defence subventions'), h: W('стосунки з державою +6', 'отношения с государством +6', 'state relations +6'), cost: 300, cd: 30 } }]],
        state: [W('Держава', 'Государство', 'State'), [
          { stats: [[W('Стосунки з державою', 'Отношения с государством', 'State relations'), `${Math.round(G.gov)}/100`, G.gov < 40]] },
          { act: { id: 'askAD', ico: '🛡', t: W('Просити більше ППО для Києва', 'Просить больше ПВО для Киева', 'Ask for more air defence'), h: W('ППО краще, стосунки −3', 'ПВО лучше, отношения −3', 'better AD, relations −3'), cd: 60, off: G.gov < 30 } }]]
      } },
      ...(window.kyivEconomy ? window.kyivEconomy.pages() : {}),
      ...(window.kyivPlace ? window.kyivPlace.pages() : {}),
      ...(window.kyivDistricts ? window.kyivDistricts.pages() : {}),
      ...(window.kyivPeople ? window.kyivPeople.pages() : {}),
      build: { ico: '🏗', t: W('Будівництво', 'Строительство', 'Construction'), s: () => Object.values(G.build || {}).filter(b => b.stage !== 'done').length, subs: { go: [W('Проєкти', 'Проекты', 'Projects'), [{ note: W('Проєкти міста проходять етапи: ТЕО, проєкт, тендер, будівництво, введення.', 'Проекты города проходят этапы: ТЭО, проект, тендер, стройка, ввод.', 'City projects go through feasibility, design, tender, construction and commissioning.') }, bld]] } }
    };
  }
  const ALLOC = { energy: W('Енергетика', 'Энергетика', 'Energy'), utilities: W('Вода й тепло', 'Вода и тепло', 'Water & heat'), transport: W('Транспорт', 'Транспорт', 'Transport'), health: W('Медицина', 'Медицина', 'Health'), education: W('Освіта', 'Образование', 'Education'), civil: W('Цивільний захист', 'Гражданская защита', 'Civil defence'), security: W('Безпека', 'Безопасность', 'Security'), army: W('Підтримка армії', 'Поддержка армии', 'Army support'), reserve: W('Резерв', 'Резерв', 'Reserve') };
  const ALLOC_H = { energy: W('швидкість ремонту мереж', 'скорость ремонта сетей', 'grid repair speed'), utilities: W('відновлення води й тепла', 'восстановление воды и тепла', 'water & heat recovery'), transport: W('відновлення транспорту', 'восстановление транспорта', 'transit recovery'), health: W('довіра щодня', 'доверие каждый день', 'daily trust'), education: W('довіра щодня', 'доверие каждый день', 'daily trust'), civil: W('менше шкоди від ударів', 'меньше урона от ударов', 'less strike damage'), security: W('менше інцидентів', 'меньше инцидентов', 'fewer incidents'), army: W('стосунки з державою', 'отношения с государством', 'state relations'), reserve: W('накопичення бюджету', 'накопление бюджета', 'savings') };

  // ---------- решения ----------
  function doAct(id) {
    if (id.startsWith('pp:')) return window.kyivPeople.act(id);
    if (id.startsWith('eco:')) return window.kyivEconomy.act(id);
    if (id.startsWith('pl:')) return window.kyivPlace && window.kyivPlace.act(id);
    const G = g(), eff = fx => game.applyEffects(fx), t = msg => game.toast(L(msg));
    ({
      bond1: () => { G.budget += 1000; G.debt += 1000; },
      bond3: () => { G.budget += 3000; G.debt += 3000; },
      repay: () => { G.debt -= 1000; },
      grant: () => { const ok = Math.random() < 0.35 + G.gov / 200 + (G.reported ? 0.15 : 0); if (ok) { const a = 500 + Math.round(Math.random() * 1000); G.budget += a; t(W(`Грант схвалено: +${a} млн`, `Грант одобрен: +${a} млн`, `Grant approved: +${a}m`)); } else t(W('Донори поки відмовили', 'Доноры пока отказали', 'Donors declined for now')); },
      report: () => { G.reported = true; eff({ trust: 2 }); },
      repairAll: () => { for (const k in G.damage) G.damage[k] = Math.max(0, G.damage[k] - 0.2); },
      gens: () => { G.gens += 40; }, gensRent: () => { G.gens += 15; G.rentGens = true; },
      protect: () => { G.protect = Math.min(0.6, G.protect + 0.1); }, decoys: () => { G.decoysUntil = addDays(G.date, 60); },
      hire: () => { G.crews++; }, fire: () => { G.crews--; },
      honest: () => eff({ trust: (game.power() || {}).cityOff > 0 ? 2 : 0.5 }),
      pumps: () => { G.pumpsBackup = true; }, mains: () => eff({ water: 10 }), trucks: () => eff({ water: 5, trust: 1 }),
      boiler: () => { G.boilers++; }, pipes: () => eff({ heat: 12 }),
      buses: () => eff({ transit: 8 }), reverse: () => eff({ transit: 4 }),
      fixBridges: () => { for (const [id, b] of Object.entries(G.bridges)) if (b.state === 'damaged') G.bridges[id] = { state: 'repair', until: addDays(G.date, 45) }; },
      inspect: () => { G.shelters = Math.min(100, G.shelters + 25); eff({ trust: 1 }); }, open24: () => eff({ trust: 2 }),
      punkty: () => { G.punkty++; }, rescue: () => { G.rescue++; }, drill: () => { G.shelters = Math.min(100, G.shelters + 2); eff({ trust: 1 }); },
      patrol: () => { G.patrolUntil = addDays(G.date, 14); }, cameras: () => { G.cameras = true; }, spotters: () => { G.spottersUntil = addDays(G.date, 30); },
      blackoutPhotos: () => { G.spottersUntil = addDays(G.date, 20); eff({ trust: 0.5 }); },
      med: () => { G.med++; }, hospGen: () => { G.hospAll = true; G.med++; }, housing: () => eff({ trust: 3 }), idp: () => eff({ trust: 2, gov: 2 }),
      address: () => eff({ trust: 2 }), press: () => eff({ trust: G.trust > 50 ? 2 : Math.random() < 0.5 ? 2 : -2 }),
      session: () => eff({ gov: 6 }), askAD: () => { G.adBonusUntil = addDays(G.date, 45); eff({ gov: -3 }); }
    })[id]?.();
  }
  function setPolicy(key, val) {
    const G = g();
    if (key.startsWith('pp:')) return window.kyivPeople.setPolicy(key, val);
    if (key === 'tax') G.tax = val;
    else if (key === 'fare') { const f = +val; if (f > G.fare) game.applyEffects({ trust: -(f - G.fare) / 4 }); G.fare = f; }
    else if (key.startsWith('bridge:')) G.bridges[key.slice(7)].mode = val;
    else if (key === 'pol:curfew') { G.curfew = val !== 'off'; G.policy.curfewStrict = val === 'strict'; }
    else if (key.startsWith('pol:')) G.policy[key.slice(4)] = val === 'true' ? true : val === 'false' ? false : val;
  }
  function setRange(key, v) {
    const G = g();
    if (key === 'bron') G.mob.bron = v;
    else if (key === 'cp') { G.mob.checkpoints = v; window.dispatchEvent(new CustomEvent('kyiv:checkpoints', { detail: v })); }
    else if (key.startsWith('alloc:')) {
      // одна статья меняется — остальные пропорционально, сумма всегда 100%
      const k = key.slice(6), rest = Object.keys(G.alloc).filter(x => x !== k), sum = rest.reduce((s, x) => s + G.alloc[x], 0) || 1;
      G.alloc[k] = v; let left = 100 - v;
      rest.forEach((x, i) => { const n = i === rest.length - 1 ? left : Math.round((100 - v) * G.alloc[x] / sum); G.alloc[x] = n; left -= n; });
    }
  }

  // ---------- окно ----------
  function block(b, dKey) {
    const G = g();
    if (!b) return '';
    if (b.html) return b.html; // готовая разметка из других модулей (кадры)
    if (b.stats) return `<div class="ga-stats">${b.stats.map(([k, v, w]) => `<div class="ga-stat${w ? ' warn' : ''}"><small>${esc(L(k))}</small><b>${v}</b></div>`).join('')}</div>`;
    if (b.bars) return `<div class="ga-bars">${b.bars.map(([k, v]) => `<div class="ga-barrow"><span>${esc(L(k))}</span><i><i style="width:${v * 2.5}%"></i></i><b>${v}%</b></div>`).join('')}</div>`;
    if (b.list) return `<div class="ga-list">${b.list.map(([k, v]) => `<div class="ga-row"><span>${esc(L(k))}</span><b>${v}</b></div>`).join('')}</div>`;
    if (b.note) return `<p class="ga-note">${esc(L(b.note))}</p>`;
    if (b.link) return `<button class="kg-btn ga-link" data-link="${dKey}">${esc(L(b.link.t))} →</button>`;
    if (b.policy) {
      const P = b.policy;
      return `<div class="ga-policy">${P.title ? `<b>${esc(L(P.title))}</b>` : ''}<div class="ga-seg">${P.opts.map(([v, t, h]) => `<button class="${String(P.v) === String(v) ? 'on' : ''}" data-pol="${esc(P.key)}" data-v="${esc(String(v))}"><b>${esc(L(t))}</b>${h ? `<small>${esc(L(h))}</small>` : ''}</button>`).join('')}</div></div>`;
    }
    if (b.range) {
      const R = b.range;
      return `<label class="ga-range"><span><b>${esc(L(R.t))}</b><small>${esc(L(R.h))}</small></span><input type="range" min="${R.min}" max="${R.max}" step="${R.step}" value="${R.v}" data-range="${esc(R.key)}"><output>${R.fmt(R.v)}</output></label>`;
    }
    if (b.act) {
      const A = b.act, cdUntil = G.cd['gov:' + A.id], cdOn = cdUntil && G.date < cdUntil, noMoney = A.cost && A.cost > G.budget;
      const dis = A.off || cdOn || noMoney;
      const why = A.off ? (A.cost === undefined || !noMoney ? L(U.done) : '') : cdOn ? `${L(U.cd)} · ${game.fmtDate(cdUntil)}` : noMoney ? L(U.noMoney) : L(A.h);
      return `<button class="ga-act" data-act="${esc(A.id)}" data-cost="${A.cost || 0}" data-cd="${A.cd || 0}"${dis ? ' disabled' : ''}><span class="ga-ico">${A.ico}</span><span class="ga-txt"><b>${esc(L(A.t))}</b><small>${esc(why)}</small></span>${A.cost ? `<em>−${fmt(A.cost)} ${esc(L(U.mln))}</em>` : ''}</button>`;
    }
    return '';
  }

  function render() {
    if (!win || !g()) return;
    const P = pages(), d = P[dep], subs = Object.keys(d.subs);
    if (!subs.includes(sub)) sub = subs[0];
    const scroll = win.querySelector('.ga-main')?.scrollTop || 0;
    win.innerHTML = `<div class="kb-win ga-win"><div class="kb-top"><h2>🏛 ${esc(L(U.title))}</h2><span class="ga-budget">${fmt(g().budget)} ${esc(L(U.mln))}</span><button class="kb-x" data-close>×</button></div>
      <div class="ga-body"><nav class="ga-nav">${Object.entries(P).map(([k, x]) => `<button class="${k === dep ? 'on' : ''}" data-dep="${k}"><span class="ga-nico">${x.ico}</span><span class="ga-ntxt"><b>${esc(L(x.t))}</b><small class="${x.warn && x.warn() ? 'warn' : ''}">${esc(String(x.s()))}</small></span></button>`).join('')}</nav>
      <section class="ga-main"><h3><span>${d.ico}</span> ${esc(L(d.t))}</h3>
        <div class="ga-subs">${subs.map(k => `<button class="${k === sub ? 'on' : ''}" data-sub="${k}">${esc(L(d.subs[k][0]))}</button>`).join('')}</div>
        <div class="ga-page">${d.subs[sub][1].map(b => block(b, dep)).join('')}</div></section></div></div>`;
    win.querySelector('.ga-main').scrollTop = scroll;
  }
  function open(d) { game = window.kyivGame; if (!game || !game.inGame) return; if (d) dep = d; if (!win) { win = document.createElement('div'); win.className = 'kb-screen ga-screen'; document.body.append(win); } render(); }
  function close() { win?.remove(); win = null; }

  document.addEventListener('click', e => {
    if (!win || !win.contains(e.target)) return;
    const x = e.target.closest('[data-close],[data-dep],[data-sub],[data-pol],[data-act],[data-link]'); if (!x) return;
    const G = g();
    if (x.dataset.close !== undefined) return close();
    if (x.dataset.dep) { dep = x.dataset.dep; sub = null; return render(); }
    if (x.dataset.sub) { sub = x.dataset.sub; return render(); }
    if (x.dataset.pol) { setPolicy(x.dataset.pol, x.dataset.v); game.hud(); return render(); }
    if (x.dataset.link) { const P = pages()[x.dataset.link]; for (const s of Object.values(P.subs)) for (const b of s[1]) if (b && b.link) return b.link.fn(); }
    if (x.dataset.act) {
      const cost = +x.dataset.cost, cd = +x.dataset.cd;
      if (cost > G.budget) return game.toast(L(U.noMoney));
      G.budget -= cost; if (cd) G.cd['gov:' + x.dataset.act] = addDays(G.date, cd);
      doAct(x.dataset.act); game.hud(); render();
    }
  });
  document.addEventListener('input', e => { const i = e.target.closest('[data-range]'); if (!i || !win) return; const o = i.nextElementSibling; o.textContent = i.dataset.range.startsWith('alloc') ? i.value + '%' : i.value; });
  document.addEventListener('change', e => { const i = e.target.closest('[data-range]'); if (!i || !win) return; setRange(i.dataset.range, +i.value); game.hud(); render(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && win) { e.stopPropagation(); close(); } }, true);

  // ---------- день ----------
  function daily(G, gm) {
    game = gm;
    G.policy = Object.assign({ sched: 'even', waterSave: false, heatStart: 'normal', heatTemp: '20', metroNight: true, metroInt: 'normal', alerts: 'both', school: 'mixed', tourist: false, smallbiz: false, curfewStrict: false }, G.policy);
    G.debt = G.debt || 0;
    const cp = G.mob.checkpoints, P = G.policy, off = (gm.power() || {}).cityOff || 0, m = +G.date.slice(5, 7);
    const k = x => G.alloc[x] / DEF[x];
    G.eff = { energy: k('energy'), utilities: k('utilities') * (P.waterSave ? 1.2 : 1), transport: k('transport') * { short: 1.15, normal: 1, long: 0.9 }[P.metroInt], civil: k('civil') * (P.alerts === 'both' ? 1.1 : 1) };
    let db = income(G) * G.alloc.reserve / 100 - G.crews * 1.5 - G.debt * 0.0004 + (G.fare - 8) * 0.3;
    let dt = (k('health') - 1) * 0.06 + (k('education') - 1) * 0.04 + { low: 0.03, normal: 0, high: -0.05 }[G.tax || 'normal'];
    if (P.tourist) db += 2;
    if (P.smallbiz && off) { db -= 3; dt += 0.02; }
    if (P.sched === 'critical' && off) { dt -= 0.02; G.water = Math.min(100, G.water + 1); G.heat = Math.min(100, G.heat + 1); }
    if (P.sched === 'business' && off) dt -= 0.05;
    if (P.waterSave) dt -= 0.02;
    if (m === 10 || m === 11) { if (P.heatStart === 'early') { db -= 3; dt += 0.03; } if (P.heatStart === 'late') { db += 3; dt -= 0.05; } }
    if (m >= 11 || m <= 3) { if (P.heatTemp === '18') { db += 1.5; dt -= 0.02; } }
    if (P.metroNight) { db -= 1; dt += 0.01; }
    if (P.metroInt === 'short') db -= 1.5; if (P.metroInt === 'long') db += 1;
    if (P.alerts === 'both') db -= 0.5;
    if (P.school === 'online') dt -= 0.02; if (P.school === 'offline' && G.shelters < 50) dt -= 0.02;
    if (P.curfewStrict) { dt -= 0.02; db -= 1; }
    if (G.rentGens) db -= 1;
    G.budget += db;
    G.trust = Math.max(0, Math.min(100, G.trust + dt - cp * 0.03 - (G.fare - 8) * 0.004 + (G.curfew ? 0 : -0.01)));
    G.gov = Math.max(0, Math.min(100, G.gov + (k('army') - 1) * 0.05));
    for (const [id] of BR) {
      const b = G.bridges[id]; if (!b) continue;
      if (b.state === 'repair' && G.date >= b.until) delete G.bridges[id];
      else if (b.state === 'damaged') G.transit = Math.min(G.transit, 100 - { closed: 8, public: 4, open: 1 }[b.mode]);
    }
    G.transit = Math.min(G.transit, 100 - cp * 1.5);
    const incident = cp * 0.003 / Math.max(0.3, k('security')) * (G.patrolUntil > G.date ? 0.5 : 1) * (G.cameras ? 0.8 : 1);
    if (cp && Math.random() < incident) gm.queue({ ev: { kind: 'mobilization', date: G.date, title: U.incident, text: U.incidentText, options: [{ label: U.incA, effects: { trust: 2, budget: -20 } }, { label: U.incB, effects: { trust: -5 } }] } });
    if (G.date.endsWith('-01') && G.date !== '2022-10-01') { // первый день игры — ещё нечего подводить
      const done = Math.max(0, Math.min(100, Math.round(45 + cp * 5 - G.mob.bron * 0.4 + (G.curfew ? 3 : 0) + (Math.random() * 10 - 5))));
      G.mob.last = done;
      G.gov = Math.max(0, Math.min(100, G.gov + (done - 70) / 5));
      const subv = Math.round(G.gov * 1.3);
      G.budget += subv;
      gm.toast(`${L(U.mobDone)} ${done}% · ${L(U.subsidy)} +${subv} ${L(U.mln)}`);
    }
    if (win) render();
  }

  (window.kyivDaily ||= []).push(daily);
  window.kyivGovIncome = income; // экономика берёт доход отсюда для месячного отчёта
  window.kyivGov = { daily, open, close, budgetScreen: () => open('finance') };
  // кнопка на краю экрана
  let edge = null;
  window.addEventListener('kyiv:start', () => {
    game = window.kyivGame;
    g().policy = Object.assign({ sched: 'even', waterSave: false, heatStart: 'normal', heatTemp: '20', metroNight: true, metroInt: 'normal', alerts: 'both', school: 'mixed', tourist: false, smallbiz: false, curfewStrict: false }, g().policy);
    g().debt = g().debt || 0;
    edge?.remove(); edge = document.createElement('button'); edge.className = 'ga-edge';
    edge.innerHTML = `<span>🏛</span><b>${esc(L(U.btn))}</b>`; edge.onclick = () => (win ? close() : open());
    document.body.append(edge);
  });
  window.addEventListener('kyiv:menu', () => { close(); edge?.remove(); edge = null; });
  window.addEventListener('kyiv:lang', () => { if (edge) edge.querySelector('b').textContent = L(U.btn); if (win) render(); });
})();
