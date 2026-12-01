// Кадры и коррупция: реальные должности, вымышленные люди. Компетентность влияет на работу служб, нечестность —
// на «утечки» бюджета. Расследования идут по стадиям (обыски → подозрение → мера пресечения → суд → приговор).
// Олигархи, «мажоры» и фракции горсовета — вымышленные. Кнопки встраиваются в окно «Міська адміністрація».
(function () {
  'use strict';
  const W = (uk, ru, en) => ({ uk, ru, en });
  const POSTS = [
    ['first', W('Перший заступник голови КМДА', 'Первый заместитель главы КГГА', 'First deputy head of city administration'), 'all'],
    ['finance', W('Директор департаменту фінансів', 'Директор департамента финансов', 'Finance director'), 'finance'],
    ['housing', W('Директор департаменту ЖКІ', 'Директор департамента ЖКИ', 'Housing & utilities director'), 'utilities'],
    ['transportDep', W('Директор департаменту транспортної інфраструктури', 'Директор департамента транспортной инфраструктуры', 'Transport infrastructure director'), 'transport'],
    ['health', W('Директор департаменту охорони здоров’я', 'Директор департамента здравоохранения', 'Health director'), 'health'],
    ['education', W('Директор департаменту освіти', 'Директор департамента образования', 'Education director'), 'education'],
    ['safety', W('Директор департаменту муніципальної безпеки', 'Директор департамента муниципальной безопасности', 'Municipal security director'), 'civil'],
    ['urban', W('Директор департаменту містобудування', 'Директор департамента градостроительства', 'Urban planning director'), 'build'],
    ['vodokanal', W('Голова «Київводоканалу»', 'Глава «Киевводоканала»', 'Head of Kyivvodokanal'), 'utilities'],
    ['teplo', W('Директор «Київтеплоенерго»', 'Директор «Киевтеплоэнерго»', 'Head of Kyivteploenergo'), 'energy'],
    ['metro', W('Начальник метрополітену', 'Начальник метрополитена', 'Head of the Metro'), 'transport'],
    ['pastrans', W('Директор «Київпастрансу»', 'Директор «Киевпастранса»', 'Head of Kyivpastrans'), 'transport'],
    ['avtodor', W('Голова «Київавтодору»', 'Глава «Киевавтодора»', 'Head of Kyivavtodor'), 'transport'],
    ...['Голосіївської', 'Дарницької', 'Деснянської', 'Дніпровської', 'Оболонської', 'Печерської', 'Подільської', 'Святошинської', 'Солом’янської', 'Шевченківської'].map((d, i) => {
      const ru = ['Голосеевской', 'Дарницкой', 'Деснянской', 'Днепровской', 'Оболонской', 'Печерской', 'Подольской', 'Святошинской', 'Соломенской', 'Шевченковской'][i];
      const en = ['Holosiivskyi', 'Darnytskyi', 'Desnianskyi', 'Dniprovskyi', 'Obolonskyi', 'Pecherskyi', 'Podilskyi', 'Sviatoshynskyi', 'Solomianskyi', 'Shevchenkivskyi'][i];
      return ['rda' + i, W(`Голова ${d} РДА`, `Глава ${ru} РГА`, `Head of ${en} district`), 'district'];
    })
  ];
  const FIRST = { m: ['Олександр', 'Андрій', 'Сергій', 'Віталій', 'Дмитро', 'Ігор', 'Олег', 'Тарас', 'Юрій', 'Богдан', 'Максим', 'Роман'], f: ['Олена', 'Ірина', 'Наталія', 'Тетяна', 'Оксана', 'Юлія', 'Марина', 'Світлана', 'Катерина', 'Анна'] };
  const LAST = [['Коваленк', 'о', 'о'], ['Бондар', '', ''], ['Шевчук', '', ''], ['Мельник', '', ''], ['Ткачук', '', ''], ['Кравець', '', ''], ['Савчук', '', ''], ['Литвиненк', 'о', 'о'], ['Гнатюк', '', ''], ['Олійник', '', ''], ['Марченк', 'о', 'о'], ['Руденк', 'о', 'о'], ['Пономар', 'енко', 'енко'], ['Яремчук', '', ''], ['Захарченк', 'о', 'о'], ['Дячук', '', '']];
  const BG = {
    career: [W('кар’єрний чиновник', 'карьерный чиновник', 'career official'), [5, 8], [4, 8]],
    reformer: [W('реформатор з громадського сектору', 'реформатор из гражданского сектора', 'reformer from civil society'), [5, 9], [7, 10]],
    business: [W('менеджер із бізнесу', 'менеджер из бизнеса', 'business manager'), [6, 10], [3, 8]],
    veteran: [W('ветеран, повернувся з фронту', 'ветеран, вернулся с фронта', 'veteran back from the front'), [4, 8], [7, 10]],
    protege: [W('протеже олігарха', 'протеже олигарха', 'oligarch’s protégé'), [3, 7], [1, 4]]
  };
  const OLIG = [
    { id: 'lipko', name: W('Аркадій Ліпко', 'Аркадий Липко', 'Arkadii Lipko'), biz: W('забудовник «Ліпко Девелопмент»', 'застройщик «Липко Девелопмент»', 'developer, Lipko Development'), wants: W('земля під забудову в парках', 'земля под застройку в парках', 'park land for building') },
    { id: 'volsky', name: W('Роман Вольський', 'Роман Вольский', 'Roman Volskyi'), biz: W('енергохолдинг «ВольтЕнерго»', 'энергохолдинг «ВольтЭнерго»', 'VoltEnergo power holding'), wants: W('контракти на генератори без тендеру', 'контракты на генераторы без тендера', 'no-tender generator contracts') },
    { id: 'kremin', name: W('Тарас Кремінь', 'Тарас Креминь', 'Taras Kremin'), biz: W('медіагрупа «Кремінь Медіа»', 'медиагруппа «Креминь Медиа»', 'Kremin Media group'), wants: W('рекламні контракти міста', 'рекламные контракты города', 'city advertising contracts') },
    { id: 'burlak', name: W('Олег Бурлак', 'Олег Бурлак', 'Oleh Burlak'), biz: W('мережа АЗС і логістика «БурлакОйл»', 'сеть АЗС и логистика «БурлакОйл»', 'BurlakOil fuel & logistics'), wants: W('пальне для КП за завищеною ціною', 'топливо для КП по завышенной цене', 'overpriced fuel for city utilities') }
  ];
  const FACTIONS = [['hromada', W('«Київська громада»', '«Киевская громада»', 'Kyiv Community'), 38], ['vybir', W('«Народний вибір»', '«Народный выбор»', 'People’s Choice'), 24], ['novi', W('«Нові обличчя»', '«Новые лица»', 'New Faces'), 21], ['indep', W('Позафракційні', 'Внефракционные', 'Independents'), 17]];
  const STAGES = [
    ['search', W('Обшуки', 'Обыски', 'Searches'), 4], ['suspect', W('Повідомлення про підозру', 'Сообщение о подозрении', 'Notice of suspicion'), 10],
    ['measure', W('Запобіжний захід', 'Мера пресечения', 'Pre-trial measure'), 20], ['court', W('Судовий процес', 'Судебный процесс', 'Trial'), 60], ['verdict', W('Вирок', 'Приговор', 'Verdict'), 0]
  ];
  const T = {
    dep: W('Кадри й корупція', 'Кадры и коррупция', 'Personnel & corruption'),
    posts: W('Посади', 'Должности', 'Posts'), corruption: W('Корупція', 'Коррупция', 'Corruption'), cases: W('Справи й суди', 'Дела и суды', 'Cases & courts'),
    oligs: W('Олігархи', 'Олигархи', 'Oligarchs'), council: W('Київрада', 'Киевсовет', 'Council'),
    comp: W('Компетентність', 'Компетентность', 'Competence'), rep: W('Репутація', 'Репутация', 'Reputation'), replace: W('Замінити', 'Заменить', 'Replace'), fire: W('Звільнити', 'Уволить', 'Dismiss'),
    candidates: W('Кандидати на посаду', 'Кандидаты на должность', 'Candidates'), appoint: W('Призначити', 'Назначить', 'Appoint'), cancel: W('Скасувати', 'Отмена', 'Cancel'),
    age: W('р.', 'л.', 'y'), patron: W('людина', 'человек', 'linked to'), losses: W('Втрати від корупції (оцінка)', 'Потери от коррупции (оценка)', 'Estimated corruption losses'),
    perDay: W('млн/день', 'млн/день', 'm/day'), audit: W('Внутрішній аудит усіх департаментів', 'Внутренний аудит всех департаментов', 'Internal audit of all departments'),
    nabu: W('Передати підозрілі матеріали в НАБУ', 'Передать подозрительные материалы в НАБУ', 'Send suspicious files to NABU'),
    prozorro: W('Усі закупівлі — лише через Prozorro', 'Все закупки — только через Prozorro', 'All procurement via Prozorro'),
    noCases: W('Відкритих справ немає', 'Открытых дел нет', 'No open cases'), relation: W('Стосунки', 'Отношения', 'Relations'),
    take: W('Прийняти «допомогу» (+800 млн)', 'Принять «помощь» (+800 млн)', 'Accept “help” (+800m)'), refuse: W('Відмовити публічно', 'Отказать публично', 'Refuse publicly'),
    seats: W('місць', 'мест', 'seats'), deal: W('Домовитися про голосування', 'Договориться о голосовании', 'Negotiate votes'), support: W('Підтримка бюджету', 'Поддержка бюджета', 'Budget support')
  };

  let game, cand = null; // кандидаты на выбранную должность
  const L = o => game.L(o), esc = s => game.esc(s), rnd = (a, b) => a + Math.random() * (b - a), ri = (a, b) => Math.round(rnd(a, b)), pick = a => a[Math.floor(Math.random() * a.length)];
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

  function person(bgKey) {
    const bg = bgKey || pick(['career', 'career', 'reformer', 'business', 'veteran', 'protege']), f = Math.random() < 0.4;
    const [stem, mEnd, fEnd] = pick(LAST), last = stem + (f ? fEnd : mEnd) + (stem.endsWith('к') && f ? '' : '');
    const [c0, c1] = BG[bg][1], [h0, h1] = BG[bg][2];
    return { name: `${pick(f ? FIRST.f : FIRST.m)} ${last}`, age: ri(31, 63), bg, comp: ri(c0, c1), hon: ri(h0, h1), patron: bg === 'protege' ? pick(OLIG).id : null, since: game.G.date };
  }
  function init(G) {
    if (G.staff) return;
    G.staff = {}; for (const [id] of POSTS) G.staff[id] = person();
    G.cases = []; G.olig = Object.fromEntries(OLIG.map(o => [o.id, 50])); G.antiCorr = false;
    G.council = Object.fromEntries(FACTIONS.map(([id, , seats]) => [id, id === 'hromada' ? 80 : 45]));
  }
  // репутация — то, что видит игрок: честность с шумом
  const repOf = p => Math.max(1, Math.min(10, Math.round(p.hon + (p.noise ??= rnd(-2, 2)))));

  // эффективность служб: средняя компетентность по связанным должностям
  function efficiency(G) {
    const by = {};
    for (const [id, , area] of POSTS) { const p = G.staff[id]; if (!p) continue; (by[area] ||= []).push(p.comp); }
    const k = a => by[a] ? 0.8 + by[a].reduce((s, x) => s + x, 0) / by[a].length * 0.04 : 1;
    const first = G.staff.first ? 0.9 + G.staff.first.comp * 0.02 : 1;
    return { energy: k('energy') * first, utilities: k('utilities') * first, transport: k('transport') * first, civil: k('civil') * first, health: k('health'), education: k('education') };
  }
  const leak = G => Object.values(G.staff).reduce((s, p) => s + (p ? Math.max(0, 6 - p.hon) * 0.25 : 0), 0) * (G.antiCorr ? 0.5 : 1);

  // ---------- расследования ----------
  function openCase(G, postId, by) {
    const p = G.staff[postId]; if (!p || G.cases.some(c => c.post === postId && !c.closed)) return;
    const c = { post: postId, who: p.name, by, stage: 0, until: addDays(G.date, STAGES[0][2]), guilty: p.hon <= 4 ? Math.random() < 0.85 : Math.random() < 0.25, suspended: false };
    G.cases.push(c);
    game.queue({ ev: { kind: 'corruption', date: G.date, title: W(`${by} проводить обшуки: ${p.name}`, `${by} проводит обыски: ${p.name}`, `${by} raids: ${p.name}`),
      text: W(`Слідчі прийшли до кабінету: ${L(POSTS.find(x => x[0] === postId)[1])}. Підозрюють розкрадання коштів.`, `Следователи пришли в кабинет: ${POSTS.find(x => x[0] === postId)[1].ru}. Подозревают хищение средств.`, `Investigators arrive at the office of the ${POSTS.find(x => x[0] === postId)[1].en}. Embezzlement is suspected.`),
      options: [{ label: W('Відсторонити на час слідства', 'Отстранить на время следствия', 'Suspend during the probe'), onPick: () => { c.suspended = true; game.applyEffects({ trust: 2 }); } },
        { label: W('Залишити на посаді — презумпція невинуватості', 'Оставить в должности — презумпция невиновности', 'Keep in office: presumption of innocence'), effects: { trust: -2 } }] } });
  }
  function advanceCases(G) {
    for (const c of G.cases) {
      if (c.closed || G.date < c.until) continue;
      c.stage++;
      const st = STAGES[c.stage]; if (!st) { c.closed = true; continue; }
      if (st[0] === 'verdict') {
        c.closed = true;
        if (c.guilty) {
          game.queue({ ev: { kind: 'court', date: G.date, title: W(`Вирок: ${c.who} — винен`, `Приговор: ${c.who} — виновен`, `Verdict: ${c.who} guilty`), text: W('Суд призначив реальний строк і конфіскацію майна. Посада вакантна.', 'Суд назначил реальный срок и конфискацию имущества. Должность вакантна.', 'Prison term and asset seizure. The post is vacant.'), effects: { trust: c.suspended ? 3 : -2, budget: 40 } } });
          G.staff[c.post] = null;
        } else game.queue({ ev: { kind: 'court', date: G.date, title: W(`Суд виправдав: ${c.who}`, `Суд оправдал: ${c.who}`, `Court acquits ${c.who}`), text: W('Доказів забракло. Частина киян вважає, що справу «злили».', 'Доказательств не хватило. Часть киевлян считает, что дело «слили».', 'Insufficient evidence; some suspect a cover-up.'), effects: { trust: -1 } } });
      } else {
        c.until = addDays(G.date, st[2]);
        if (st[0] === 'measure') game.toast(`${L(st[1])}: ${c.who} — ${L(pick([W('застава', 'залог', 'bail'), W('домашній арешт', 'домашний арест', 'house arrest'), W('тримання під вартою', 'содержание под стражей', 'custody')]))}`);
        else game.toast(`${L(st[1])}: ${c.who}`);
      }
    }
  }

  // ---------- день ----------
  (window.kyivDaily ||= []).push((G, gm) => {
    game = gm; init(G);
    const e = efficiency(G);
    for (const k of ['energy', 'utilities', 'transport', 'civil']) G.eff[k] = (G.eff[k] || 1) * e[k];
    G.budget -= leak(G);
    G.trust = Math.max(0, Math.min(100, G.trust + (e.health - 1) * 0.03 + (e.education - 1) * 0.02 - Object.values(G.staff).filter(x => !x).length * 0.02));
    // антикоррупционные органы замечают нечестных
    for (const [id, p] of Object.entries(G.staff)) if (p && p.hon <= 4 && Math.random() < (5 - p.hon) * 0.0012 * (G.antiCorr ? 1.6 : 1)) openCase(G, id, pick(['НАБУ', 'СБУ', 'ДБР', 'Нацполіція']));
    advanceCases(G);
    // вакансия дольше 20 дней — назначается исполняющий обязанности (обычный чиновник)
    G.vacant ||= {};
    for (const [id] of POSTS) { if (G.staff[id]) { delete G.vacant[id]; continue; } G.vacant[id] = (G.vacant[id] || 0) + 1; if (G.vacant[id] > 20) { G.staff[id] = Object.assign(person('career'), { acting: true }); delete G.vacant[id]; } }
    // олигархи раз в ~3 недели приходят с предложением
    const settled = G.date > '2022-10-10'; // первые дни — без случайных визитёров
    if (settled && Math.random() < 1 / 22) {
      const o = pick(OLIG);
      gm.queue({ ev: { kind: 'oligarch', date: G.date, title: W(`${o.name.uk} пропонує «співпрацю»`, `${o.name.ru} предлагает «сотрудничество»`, `${o.name.en} offers “cooperation”`),
        text: W(`Власник: ${o.biz.uk}. Пропонує допомогу місту, а натомість хоче: ${o.wants.uk}.`, `Владелец: ${o.biz.ru}. Предлагает помощь городу, а взамен хочет: ${o.wants.ru}.`, `Owner of ${o.biz.en}. Offers help, and in return wants ${o.wants.en}.`),
        options: [{ label: T.take, onPick: () => { G.budget += 800; G.olig[o.id] = Math.min(100, G.olig[o.id] + 20); const vac = POSTS.find(([id]) => G.staff[id] && G.staff[id].bg !== 'protege'); if (vac && Math.random() < 0.6) { G.staff[vac[0]] = Object.assign(person('protege'), { patron: o.id }); gm.toast(L(W('На посаду призначено людину олігарха', 'На должность назначен человек олигарха', 'An oligarch’s man got a post'))); } } },
          { label: T.refuse, onPick: () => { G.olig[o.id] = Math.max(0, G.olig[o.id] - 25); gm.applyEffects({ trust: 2 }); } }] } });
    }
    // мажоры: скандалы с детьми чиновников и бизнеса
    const filled = Object.values(G.staff).filter(Boolean);
    if (settled && filled.length && Math.random() < 1 / 40) {
      const p = pick(filled);
      gm.queue({ ev: { kind: 'corruption', date: G.date, title: W('Скандал з «мажором»', 'Скандал с «мажором»', 'A “golden youth” scandal'),
        text: W(`Син чиновника (${p.name}) на дорогому позашляховику влетів у зупинку під час комендантської години. Відео в мережі.`, `Сын чиновника (${p.name}) на дорогом внедорожнике влетел в остановку во время комендантского часа. Видео в сети.`, `The son of an official (${p.name}) crashed an expensive SUV into a bus stop during curfew. The video is online.`),
        options: [{ label: W('Вимагати відставки посадовця', 'Требовать отставки чиновника', 'Demand the official resign'), onPick: () => { const id = Object.keys(G.staff).find(k => G.staff[k] === p); if (id) G.staff[id] = null; gm.applyEffects({ trust: 3 }); } }, { label: W('Це справа поліції, не міста', 'Это дело полиции, не города', 'A police matter, not the city’s'), effects: { trust: -3 } }] } });
    }
    // горсовет: поддержка фракций дрейфует к доверию
    for (const k in G.council) G.council[k] = Math.max(0, Math.min(100, G.council[k] + (G.trust - 50) * 0.002 + rnd(-0.2, 0.2)));
  });

  // ---------- страницы в окне администрации ----------
  function bar(v, max = 10) { const c = v / max > 0.66 ? '#4ade80' : v / max > 0.4 ? '#fbbf24' : '#f87171'; return `<i class="kg-bar"><i style="width:${v / max * 100}%;background:${c}"></i></i>${v}`; }
  function postsHtml(G) {
    if (cand) {
      const post = POSTS.find(p => p[0] === cand.post);
      return `<div class="pp-cands"><h4>${esc(L(T.candidates))}: ${esc(L(post[1]))}</h4>${cand.list.map((p, i) => `<div class="pp-card"><b>${esc(p.name)}, ${p.age} ${esc(L(T.age))}</b><small>${esc(L(BG[p.bg][0]))}${p.patron ? ` · ${esc(L(T.patron))} ${esc(L(OLIG.find(o => o.id === p.patron).name))}` : ''}</small>
        <div class="pp-meters"><span>${esc(L(T.comp))}</span>${bar(p.comp)}<span>${esc(L(T.rep))}</span>${bar(repOf(p))}</div><button class="kg-btn kb-small" data-pp="appoint:${i}">${esc(L(T.appoint))}</button></div>`).join('')}
        <button class="kg-btn kg-btn2 kb-small" data-pp="cancel">${esc(L(T.cancel))}</button></div>`;
    }
    return `<div class="pp-list">${POSTS.map(([id, title]) => {
      const p = G.staff[id], c = G.cases.find(x => x.post === id && !x.closed);
      return `<div class="pp-row${p ? '' : ' vacant'}"><div class="pp-who"><small>${esc(L(title))}</small><b>${p ? esc(p.name) : '— ' + esc(L(W('вакансія', 'вакансия', 'vacant')))}</b>${p ? `<em>${esc(L(BG[p.bg][0]))}${c ? ' · ⚖ ' + esc(L(STAGES[c.stage][1])) : ''}</em>` : ''}</div>
        ${p ? `<div class="pp-meters"><span>${esc(L(T.comp))}</span>${bar(p.comp)}<span>${esc(L(T.rep))}</span>${bar(repOf(p))}</div>` : '<div></div>'}
        <div class="pp-acts"><button class="kg-btn kg-btn2 kb-small" data-pp="cands:${id}">${esc(L(T.replace))}</button>${p ? `<button class="kg-btn kg-btn3 kb-small" data-pp="fire:${id}">${esc(L(T.fire))}</button>` : ''}</div></div>`;
    }).join('')}</div>`;
  }
  function pages() {
    if (!game || !game.G || !game.G.staff) return {};
    const G = game.G, open = G.cases.filter(c => !c.closed);
    return { people: { ico: '👔', t: [T.dep.uk, T.dep.ru, T.dep.en], s: () => `⚖ ${open.length}`, warn: () => open.length > 0, subs: {
      posts: [[T.posts.uk, T.posts.ru, T.posts.en], [{ html: postsHtml(G) }]],
      corr: [[T.corruption.uk, T.corruption.ru, T.corruption.en], [
        { stats: [[[T.losses.uk, T.losses.ru, T.losses.en], `${leak(G).toFixed(1)} ${L(T.perDay)}`, leak(G) > 3]] },
        { act: { id: 'pp:audit', ico: '🔍', t: [T.audit.uk, T.audit.ru, T.audit.en], h: ['можна виявити нечесних', 'можно выявить нечестных', 'may expose dishonest staff'], cost: 50, cd: 45 } },
        { act: { id: 'pp:nabu', ico: '⚖', t: [T.nabu.uk, T.nabu.ru, T.nabu.en], h: ['довіра +, стосунки з олігархами −', 'доверие +, отношения с олигархами −', 'trust +, oligarchs unhappy'], cd: 60 } },
        { policy: { key: 'pp:anti', v: G.antiCorr, opts: [[true, [T.prozorro.uk, T.prozorro.ru, T.prozorro.en], ['втрати вдвічі менші, повільніше', 'потери вдвое меньше, медленнее', 'half the losses, slower']], [false, ['Звичайні закупівлі', 'Обычные закупки', 'Usual procurement'], '']] } }]],
      cases: [[T.cases.uk, T.cases.ru, T.cases.en], open.length ? open.map(c => ({ html: `<div class="pp-case"><b>⚖ ${esc(c.who)}</b><small>${esc(c.by)} · ${esc(L(POSTS.find(p => p[0] === c.post)[1]))}</small><ol class="kb-steps">${STAGES.map((s, i) => `<li class="${i < c.stage ? 'done' : i === c.stage ? 'now' : ''}"><i>${i < c.stage ? '✓' : i + 1}</i><span>${esc(L(s[1]))}</span></li>`).join('')}</ol></div>` })) : [{ note: [T.noCases.uk, T.noCases.ru, T.noCases.en] }]],
      oligs: [[T.oligs.uk, T.oligs.ru, T.oligs.en], OLIG.map(o => ({ html: `<div class="pp-olig"><b>${esc(L(o.name))}</b><small>${esc(L(o.biz))} · ${esc(L(W('хоче', 'хочет', 'wants')))}: ${esc(L(o.wants))}</small><div class="pp-meters"><span>${esc(L(T.relation))}</span>${bar(Math.round(G.olig[o.id] / 10))}</div></div>` }))],
      council: [[T.council.uk, T.council.ru, T.council.en], [{ list: FACTIONS.map(([id, name, seats]) => [[name.uk, name.ru, name.en], `${seats} ${L(T.seats)} · ${L(T.support)} ${Math.round(G.council[id])}%`]) },
        { act: { id: 'pp:deal', ico: '🤝', t: [T.deal.uk, T.deal.ru, T.deal.en], h: ['підтримка фракцій +15, ціна — посади й гроші', 'поддержка фракций +15, цена — должности и деньги', 'faction support +15, costs money'], cost: 150, cd: 30 } }]]
    } } };
  }
  function act(id) {
    const G = game.G;
    if (id === 'pp:audit') { const bad = Object.entries(G.staff).filter(([, p]) => p && p.hon <= 4); for (const [, p] of bad) p.noise = 0; game.toast(L(W(`Аудит: під підозрою ${bad.length} посадовців`, `Аудит: под подозрением ${bad.length} чиновников`, `Audit: ${bad.length} officials under suspicion`))); }
    if (id === 'pp:nabu') { for (const [pid, p] of Object.entries(G.staff)) if (p && p.hon <= 3) openCase(G, pid, 'НАБУ'); for (const k in G.olig) G.olig[k] = Math.max(0, G.olig[k] - 10); game.applyEffects({ trust: 2 }); }
    if (id === 'pp:deal') for (const k in G.council) G.council[k] = Math.min(100, G.council[k] + 15);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pp]'); if (!b || !game || !game.G) return;
    const G = game.G, [cmd, arg] = b.dataset.pp.split(':');
    if (cmd === 'cands') cand = { post: arg, list: [person('career'), person('reformer'), pick([person('business'), person('veteran'), person('protege')])] };
    else if (cmd === 'cancel') cand = null;
    else if (cmd === 'appoint') { G.staff[cand.post] = Object.assign(cand.list[+arg], { since: G.date }); cand = null; game.applyEffects({ trust: 0.5 }); }
    else if (cmd === 'fire') { G.staff[arg] = null; game.applyEffects({ trust: G.cases.some(c => c.post === arg && !c.closed) ? 2 : -0.5 }); }
    window.kyivGov && window.kyivGov.open('people');
  });
  window.kyivPeople = { pages, act, setPolicy: (key, v) => { if (key === 'pp:anti') game.G.antiCorr = v === 'true'; } };
  window.addEventListener('kyiv:start', () => { game = window.kyivGame; init(game.G); });
})();
