// Районы как отдельные единицы: своё доверие (поправка к городскому), население, свет и вода из энергомодели,
// разрушения после ударов. Страница в окне администрации и раскраска районов на карте.
(function () {
  'use strict';
  const W = (uk, ru, en) => ({ uk, ru, en });
  const IDS = ['holosiivskyi', 'darnytskyi', 'desnianskyi', 'dniprovskyi', 'obolonskyi', 'pecherskyi', 'podilskyi', 'sviatoshynskyi', 'solomianskyi', 'shevchenkivskyi'];
  const NAME = { holosiivskyi: W('Голосіївський', 'Голосеевский', 'Holosiivskyi'), darnytskyi: W('Дарницький', 'Дарницкий', 'Darnytskyi'), desnianskyi: W('Деснянський', 'Деснянский', 'Desnianskyi'), dniprovskyi: W('Дніпровський', 'Днепровский', 'Dniprovskyi'), obolonskyi: W('Оболонський', 'Оболонский', 'Obolonskyi'), pecherskyi: W('Печерський', 'Печерский', 'Pecherskyi'), podilskyi: W('Подільський', 'Подольский', 'Podilskyi'), sviatoshynskyi: W('Святошинський', 'Святошинский', 'Sviatoshynskyi'), solomianskyi: W('Солом’янський', 'Соломенский', 'Solomianskyi'), shevchenkivskyi: W('Шевченківський', 'Шевченковский', 'Shevchenkivskyi') };
  const T = {
    dep: W('Райони', 'Районы', 'Districts'), list: W('Огляд', 'Обзор', 'Overview'), work: W('Робота з районами', 'Работа с районами', 'District actions'),
    pop: W('Населення', 'Население', 'Population'), trust: W('Довіра', 'Доверие', 'Trust'), power: W('Без світла', 'Без света', 'Blackout'), water: W('Вода', 'Вода', 'Water'), dmg: W('Руйнування', 'Разрушения', 'Damage'),
    h: W('год', 'ч', 'h'), visit: W('Приїхати в район', 'Приехать в район', 'Visit'), aid: W('Аварійна допомога', 'Аварийная помощь', 'Emergency aid'), prio: W('Пріоритет у графіках', 'Приоритет в графиках', 'Schedule priority'),
    none: W('немає', 'нет', 'none'), mapMode: W('Мапа', 'Карта', 'Map'), m_obj: W('Об’єкти', 'Объекты', 'Objects'), m_trust: W('Довіра районів', 'Доверие районов', 'District trust'), m_power: W('Світло районів', 'Свет районов', 'District power'),
    cd: W('нещодавно були', 'недавно были', 'visited recently')
  };
  let game; const L = o => game.L(o), esc = s => game.esc(s);
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

  function init(G) {
    if (G.dist) return;
    const pop = Object.fromEntries((game.GRID ? game.GRID.districts : []).map(d => [d.id, d.pop]));
    G.dist = Object.fromEntries(IDS.map(id => [id, { pop: pop[id] || 250000, off: 0, dmg: 0 }]));
    G.distPrio = null;
  }
  const trustOf = (G, id) => Math.max(0, Math.min(100, G.trust + G.dist[id].off));
  function state(G, id) {
    const p = game.power(), pd = p && p.districts[id];
    let hours = pd ? pd.offHours : 0;
    if (G.distPrio && p && p.cityOff) hours = G.distPrio === id ? Math.max(0, hours - 4) : Math.min(24, hours + 0.5);
    return { trust: trustOf(G, id), hours: Math.round(hours), water: Math.round(Math.min(G.water, pd ? pd.water * 100 : 100)), dmg: Math.round(G.dist[id].dmg), pop: G.dist[id].pop };
  }

  // удары и события по району
  function hit(id, n) { const G = game && game.G; if (!G || !G.dist || !G.dist[id]) return; G.dist[id].off -= n * 1.5; G.dist[id].dmg += n; }
  function boost(id, v) { const G = game && game.G; if (!G || !G.dist || !G.dist[id]) return; G.dist[id].off += v; }

  // своя жизнь районов: местные события раз в несколько дней, со своими решениями
  const LOC = { holosiivskyi: ['Голосіївському', 'Голосеевском', 'Holosiivskyi'], darnytskyi: ['Дарницькому', 'Дарницком', 'Darnytskyi'], desnianskyi: ['Деснянському', 'Деснянском', 'Desnianskyi'], dniprovskyi: ['Дніпровському', 'Днепровском', 'Dniprovskyi'], obolonskyi: ['Оболонському', 'Оболонском', 'Obolonskyi'], pecherskyi: ['Печерському', 'Печерском', 'Pecherskyi'], podilskyi: ['Подільському', 'Подольском', 'Podilskyi'], sviatoshynskyi: ['Святошинському', 'Святошинском', 'Sviatoshynskyi'], solomianskyi: ['Солом’янському', 'Соломенском', 'Solomianskyi'], shevchenkivskyi: ['Шевченківському', 'Шевченковском', 'Shevchenkivskyi'] };
  const LOCAL = [
    [['Прорив водогону', 'Прорыв водопровода', 'Water main burst'], ['Вода б’є з-під асфальту, кілька будинків без води.', 'Вода бьёт из-под асфальта, несколько домов без воды.', 'Water gushes from the asphalt; several blocks are dry.'],
      [[['Аварійна бригада зараз (−30 млн)', 'Аварийная бригада сейчас (−30 млн)', 'Emergency crew now (−30m)'], { budget: -30 }, 2], [['У плановому порядку', 'В плановом порядке', 'Scheduled repair'], { water: -3 }, -3]]],
    [['Протест проти забудови скверу', 'Протест против застройки сквера', 'Protest against building on a park'], ['Мешканці стали живим ланцюгом перед парканом забудовника.', 'Жители встали живой цепью перед забором застройщика.', 'Residents form a human chain at the developer’s fence.'],
      [[['Зупинити будівництво', 'Остановить стройку', 'Halt the construction'], { econ: -1 }, 5], [['Дозволити: інвестиції важливі (+60 млн)', 'Разрешить: инвестиции важны (+60 млн)', 'Allow it: investment matters (+60m)'], { budget: 60 }, -5]]],
    [['Двори без світла після аварії', 'Дворы без света после аварии', 'Blocks dark after a fault'], ['Згоріла кабельна лінія, кілька кварталів без світла.', 'Сгорела кабельная линия, несколько кварталов без света.', 'A cable burned out; several blocks lost power.'],
      [[['Пересувні генератори у двори (−15 млн)', 'Передвижные генераторы во дворы (−15 млн)', 'Mobile generators to the yards (−15m)'], { budget: -15, morale: 1 }, 3], [['Чекати енергетиків', 'Ждать энергетиков', 'Wait for the grid crews'], {}, -2]]],
    [['Сміттєвий колапс', 'Мусорный коллапс', 'Rubbish piling up'], ['Через пальне й блекаути сміття не вивозять тиждень.', 'Из-за топлива и блэкаутов мусор не вывозят неделю.', 'Fuel shortages and blackouts halted collection for a week.'],
      [[['Додаткові сміттєвози (−20 млн)', 'Дополнительные мусоровозы (−20 млн)', 'Extra trucks (−20m)'], { budget: -20 }, 2], [['Звернутися до підрядника', 'Обратиться к подрядчику', 'Lean on the contractor'], {}, -3]]],
    [['Волонтери відкрили хаб допомоги', 'Волонтёры открыли хаб помощи', 'Volunteers open an aid hub'], ['У колишньому кінотеатрі — їжа, зарядка, психологи.', 'В бывшем кинотеатре — еда, зарядка, психологи.', 'In a former cinema: food, charging, counsellors.'],
      [[['Передати приміщення безкоштовно', 'Передать помещение бесплатно', 'Give them the premises free'], { morale: 2 }, 4], [['Надати грант (−10 млн)', 'Дать грант (−10 млн)', 'Give a grant (−10m)'], { budget: -10, morale: 3 }, 5]]],
    [['Нічні вечірки під час комендантської', 'Ночные вечеринки во время комендантского', 'Curfew-breaking parties'], ['Сусіди скаржаться на шум і «мажорів» на дорогих авто.', 'Соседи жалуются на шум и «мажоров» на дорогих авто.', 'Neighbours complain about noise and rich kids in fancy cars.'],
      [[['Рейди поліції', 'Рейды полиции', 'Police raids'], { safety: 2 }, 2], [['Не втручатися', 'Не вмешиваться', 'Stay out of it'], {}, -2]]],
    [['Школа просить ремонт укриття', 'Школа просит ремонт укрытия', 'A school asks for a shelter repair'], ['Батьки зібрали підписи: діти сидять у підвалі без вентиляції.', 'Родители собрали подписи: дети сидят в подвале без вентиляции.', 'Parents petition: children shelter in a basement without ventilation.'],
      [[['Відремонтувати (−25 млн)', 'Отремонтировать (−25 млн)', 'Repair it (−25m)'], { budget: -25, safety: 1 }, 4], [['У наступному бюджеті', 'В следующем бюджете', 'Next year’s budget'], {}, -3]]],
    [['Безпритульні тварини після обстрілів', 'Бездомные животные после обстрелов', 'Animals left homeless by strikes'], ['Зоозахисники просять місце для тимчасового притулку.', 'Зоозащитники просят место для временного приюта.', 'Animal-welfare groups ask for a temporary shelter.'],
      [[['Виділити приміщення (−5 млн)', 'Выделить помещение (−5 млн)', 'Provide premises (−5m)'], { budget: -5, morale: 1 }, 2], [['Нема ресурсу', 'Нет ресурса', 'No resources'], {}, -1]]]
  ];
  function localEvent(G, gm) {
    const id = IDS[Math.floor(Math.random() * IDS.length)], [title, text, opts] = LOCAL[Math.floor(Math.random() * LOCAL.length)], loc = LOC[id];
    gm.queue({ ev: { kind: 'district', date: G.date, district: id,
      title: { uk: `${title[0]} у ${loc[0]} районі`, ru: `${title[1]} в ${loc[1]} районе`, en: `${title[2]} in ${loc[2]} district` }, text: { uk: text[0], ru: text[1], en: text[2] },
      options: opts.map(([label, fx, dOff]) => ({ label: { uk: label[0], ru: label[1], en: label[2] }, effects: fx, onPick: () => boost(id, dOff) })) } });
  }

  (window.kyivDaily ||= []).push((G, gm) => {
    game = gm; init(G);
    for (const id of IDS) {
      const d = G.dist[id];
      d.off *= 0.985; // местные обиды и симпатии со временем сглаживаются
      const head = G.staff && G.staff['rda' + IDS.indexOf(id)]; // глава РДА: компетентный быстрее разгребает и меньше раздражает людей
      if (head) { d.off += (head.comp - 5) * 0.01; d.dmg = Math.max(0, d.dmg - (head.comp - 5) * 0.03); } else d.off -= 0.03;
      d.dmg = Math.max(0, d.dmg - 0.15 * (1 + (G.rescue || 0) / 3));
      if (d.dmg > 5) d.off -= 0.05;
      // население реагирует на долгие блэкауты: часть уезжает, весной возвращается
      const s = state(G, id);
      if (s.hours > 14) d.pop = Math.round(d.pop * 0.9995); else if (d.pop < (game.GRID.districts.find(x => x.id === id) || {}).pop) d.pop = Math.round(d.pop * 1.0002);
    }
    if (G.date > '2022-10-10' && Math.random() < 1 / 6) localEvent(G, gm);
    paint();
  });

  // ---------- страница ----------
  function bar(v, max, good) { const k = v / max, c = good ? (k > 0.66 ? '#4ade80' : k > 0.4 ? '#fbbf24' : '#f87171') : (k < 0.2 ? '#4ade80' : k < 0.5 ? '#fbbf24' : '#f87171'); return `<i class="kg-bar"><i style="width:${Math.min(100, k * 100)}%;background:${c}"></i></i>`; }
  function pages() {
    if (!game || !game.G || !game.G.dist) return {};
    const G = game.G;
    const rows = IDS.map(id => { const s = state(G, id); return `<div class="ds-row"><b>${esc(L(NAME[id]))}</b><span>${(s.pop / 1000).toFixed(0)}k</span><span>${bar(s.trust, 100, true)}${Math.round(s.trust)}%</span><span>${bar(s.hours, 24)}${s.hours} ${esc(L(T.h))}</span><span>${bar(s.water, 100, true)}${s.water}%</span><span>${bar(s.dmg, 20)}${s.dmg}</span></div>`; }).join('');
    const acts = IDS.map(id => {
      const cd = G.cd['visit:' + id], cdOn = cd && G.date < cd;
      return `<div class="ds-act"><b>${esc(L(NAME[id]))}</b><button class="kg-btn kg-btn2 kb-small" data-ds="visit:${id}"${cdOn ? ' disabled' : ''}>🗣 ${esc(L(cdOn ? T.cd : T.visit))}</button><button class="kg-btn kg-btn2 kb-small" data-ds="aid:${id}"${G.budget < 80 ? ' disabled' : ''}>🚑 ${esc(L(T.aid))} −80</button><button class="kg-btn ${G.distPrio === id ? '' : 'kg-btn2'} kb-small" data-ds="prio:${id}">⚡ ${esc(L(T.prio))}</button></div>`;
    }).join('');
    return { districts: { ico: '🗺', t: [T.dep.uk, T.dep.ru, T.dep.en], s: () => { const worst = IDS.map(id => [id, trustOf(G, id)]).sort((a, b) => a[1] - b[1])[0]; return `${L(NAME[worst[0]])} ${Math.round(worst[1])}%`; }, subs: {
      list: [[T.list.uk, T.list.ru, T.list.en], [{ html: `<div class="ds-table"><div class="ds-row ds-head"><b></b><span>${esc(L(T.pop))}</span><span>${esc(L(T.trust))}</span><span>${esc(L(T.power))}</span><span>${esc(L(T.water))}</span><span>${esc(L(T.dmg))}</span></div>${rows}</div>` }]],
      work: [[T.work.uk, T.work.ru, T.work.en], [{ note: [ 'Візит піднімає довіру району. Аварійна допомога зменшує руйнування. Пріоритет у графіках — менше відключень у районі, трохи більше в інших.', 'Визит поднимает доверие района. Аварийная помощь уменьшает разрушения. Приоритет в графиках — меньше отключений в районе, чуть больше в остальных.', 'A visit lifts district trust. Emergency aid reduces damage. Schedule priority means fewer outages there, slightly more elsewhere.'] }, { html: `<div class="ds-acts">${acts}</div>` }]]
    } } };
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ds]'); if (!b || !game) return;
    const G = game.G, [cmd, id] = b.dataset.ds.split(':');
    if (cmd === 'visit') { G.dist[id].off += 5; G.cd['visit:' + id] = addDays(G.date, 30); }
    if (cmd === 'aid' && G.budget >= 80) { G.budget -= 80; G.dist[id].dmg = Math.max(0, G.dist[id].dmg - 3); G.dist[id].off += 3; }
    if (cmd === 'prio') { G.distPrio = G.distPrio === id ? null : id; for (const x of IDS) if (x !== id) G.dist[x].off -= 0.5; }
    game.hud(); window.kyivGov && window.kyivGov.open('districts'); paint();
  });

  // ---------- карта: раскраска районов ----------
  let mode = 'obj';
  function paint() {
    const M = window.kyivMap, G = game && game.G; if (!M || !M.districts || !G || !G.dist) return;
    for (const e of M.districts.entities.values) {
      const id = (e.names?.en || '').split(' ')[0].toLowerCase(); if (!G.dist[id]) continue;
      let col = Cesium.Color.fromCssColorString('#ffcc33').withAlpha(0.01); // почти прозрачно: видны только границы
      if (mode !== 'obj') {
        const s = state(G, id), k = mode === 'trust' ? s.trust / 100 : 1 - s.hours / 24;
        col = Cesium.Color.fromHsl(k * 0.33, 0.85, 0.5, 0.35); // красный → зелёный
      }
      e.polygon.material = col; e.baseColor = col;
    }
    M.redraw();
  }
  function modeSwitch() {
    let w = document.querySelector('.ds-mode'); if (!w) { w = document.createElement('div'); w.className = 'ds-mode'; document.body.append(w); }
    w.innerHTML = `<span>${esc(L(T.mapMode))}</span>${[['obj', T.m_obj], ['trust', T.m_trust], ['power', T.m_power]].map(([k, t]) => `<button class="${mode === k ? 'on' : ''}" data-mode="${k}">${esc(L(t))}</button>`).join('')}`;
    w.onclick = e => { const b = e.target.closest('[data-mode]'); if (!b) return; mode = b.dataset.mode; modeSwitch(); paint(); };
  }
  window.addEventListener('kyiv:start', () => { game = window.kyivGame; init(game.G); modeSwitch(); setTimeout(paint, 800); });
  window.addEventListener('kyiv:menu', () => document.querySelector('.ds-mode')?.remove());
  window.addEventListener('kyiv:cinematic', e => { const w = document.querySelector('.ds-mode'); if (w) w.hidden = e.detail; });
  window.addEventListener('kyiv:lang', () => { if (document.querySelector('.ds-mode')) modeSwitch(); });
  window.kyivDistricts = { pages, hit, boost, state, IDS, NAME };
})();
