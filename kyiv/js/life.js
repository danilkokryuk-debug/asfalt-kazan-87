// Жизнь города: законы Рады по датам, лента новостей, электронные петиции киян, праздники, погода.
(function () {
  'use strict';
  const W = (uk, ru, en) => ({ uk, ru, en });
  let game, LAWS = null;
  const L = o => game.L(o);
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const month = d => +d.slice(5, 7), day = d => +d.slice(8, 10);

  // ---------- эффекты, которых нет в applyEffects ----------
  function apply(G, fx = {}) {
    const base = {};
    for (const [k, v] of Object.entries(fx)) {
      if (k === 'income') G.incomeK = (G.incomeK || 1) * v;
      else if (k === 'bron') G.mob.bron = Math.min(60, G.mob.bron + v);
      else if (k === 'gens') G.gens += v;
      else if (k === 'shelters') G.shelters = Math.min(100, G.shelters + v);
      else base[k] = v;
    }
    return base; // остальное отдаём в обычные эффекты события
  }

  // ---------- законы ----------
  const RADA = W('Верховна Рада / Уряд', 'Верховная Рада / Правительство', 'Parliament / Government');
  function lawEvent(G, law) {
    const ev = { kind: 'law', date: G.date, title: law.title, text: law.text || W('Нове рішення змінює правила для громад.', 'Новое решение меняет правила для громад.', 'A new decision changes the rules for cities.'), source: law.source };
    // варианты применяем только при выборе — особые эффекты (доходы, бронь) срабатывают в момент клика
    if (law.options) ev.options = law.options.map(o => ({ label: o.label, onPick: () => game.applyEffects(apply(G, o.effects)) }));
    else ev.effects = apply(G, law.effects);
    return ev;
  }

  // ---------- петиции ----------
  const PETITIONS = [
    [W('Більше укриттів на Троєщині', 'Больше укрытий на Троещине', 'More shelters in Troieshchyna'), 120, { shelters: 4, trust: 2 }],
    [W('Перейменувати вулиці з російськими назвами', 'Переименовать улицы с российскими названиями', 'Rename streets with Russian names'), 15, { trust: 2 }],
    [W('Безкоштовний проїзд для військових і ветеранів', 'Бесплатный проезд для военных и ветеранов', 'Free transit for soldiers & veterans'), 40, { trust: 3, gov: 1 }],
    [W('Заборонити генератори вночі під вікнами', 'Запретить генераторы ночью под окнами', 'Ban generators under windows at night'), 0, { trust: 1, gens: -5 }],
    [W('Велодоріжка на мосту Патона', 'Велодорожка на мосту Патона', 'Bike lane on Paton Bridge'), 60, { trust: 1, transit: 2 }],
    [W('Висадити каштани замість зрізаних', 'Высадить каштаны вместо срубленных', 'Replant chestnut trees'), 20, { trust: 2 }],
    [W('Пандуси й ліфти в укриттях для людей з інвалідністю', 'Пандусы и лифты в укрытиях для людей с инвалидностью', 'Ramps and lifts in shelters'), 90, { shelters: 2, trust: 3 }],
    [W('Нічні маршрутки після комендантської години', 'Ночные маршрутки после комендантского часа', 'Night minibuses after curfew'), 35, { transit: 2, trust: 1 }],
    [W('Закрити гральні зали біля шкіл', 'Закрыть игровые залы возле школ', 'Close gambling halls near schools'), 5, { trust: 2 }],
    [W('Притулок для тварин, що постраждали від обстрілів', 'Приют для животных, пострадавших от обстрелов', 'Shelter for animals hurt in strikes'), 25, { trust: 2 }]
  ];
  function petition(G) {
    const [title, cost, fx] = pick(PETITIONS), signed = Math.round(rnd(10, 32)) * 1000;
    return { kind: 'petition', date: G.date, title: W(`Петиція: ${title.uk}`, `Петиция: ${title.ru}`, `Petition: ${title.en}`),
      text: W(`Електронна петиція набрала ${signed.toLocaleString()} підписів — більше потрібних 10 000. Місто має відповісти.`, `Электронная петиция набрала ${signed.toLocaleString()} подписей — больше нужных 10 000. Город должен ответить.`, `The e-petition reached ${signed.toLocaleString()} signatures, past the 10,000 threshold. The city must respond.`),
      options: [{ label: W(`Підтримати${cost ? ` (−${cost} млн)` : ''}`, `Поддержать${cost ? ` (−${cost} млн)` : ''}`, `Support${cost ? ` (−${cost}m)` : ''}`), onPick: () => { G.budget -= cost; G.petitionsYes = (G.petitionsYes || 0) + 1; game.applyEffects(apply(G, fx)); } },
        { label: W('Відповісти, що зараз не на часі', 'Ответить, что сейчас не время', 'Reply that now is not the time'), effects: { trust: -2 } }] };
  }

  // ---------- сезон и погода ----------
  function seasonal(G) {
    const m = month(G.date), d = day(G.date), out = [];
    if (m === 5 && d >= 25 && d <= 31 && !G.kyivDay?.[G.date.slice(0, 4)]) {
      (G.kyivDay ||= {})[G.date.slice(0, 4)] = 1;
      out.push({ kind: 'culture', date: G.date, title: W('День Києва', 'День Киева', 'Kyiv Day'), text: W('Останні вихідні травня. Святкувати у війну — питання, яке ділить місто.', 'Последние выходные мая. Праздновать во время войны — вопрос, который делит город.', 'The last weekend of May. Celebrating in wartime divides the city.'),
        options: [{ label: W('Благодійний марафон на ЗСУ', 'Благотворительный марафон для ВСУ', 'Charity marathon for the army'), effects: { trust: 3, gov: 2, budget: -20 } }, { label: W('Скромні заходи в укриттях', 'Скромные мероприятия в укрытиях', 'Modest events in shelters'), effects: { trust: 1 } }, { label: W('Скасувати все', 'Отменить всё', 'Cancel everything'), effects: { trust: -1 } }] });
    }
    if (m === 12 && d === 15 && !G.newYear?.[G.date.slice(0, 4)]) {
      (G.newYear ||= {})[G.date.slice(0, 4)] = 1;
      out.push({ kind: 'culture', date: G.date, title: W('Головна ялинка країни', 'Главная ёлка страны', 'The country’s main Christmas tree'), text: W('Ставити ялинку на Софійській площі під час блекаутів? Гроші — від спонсорів, але питання викликає суперечки.', 'Ставить ёлку на Софийской площади во время блэкаутов? Деньги — от спонсоров, но вопрос вызывает споры.', 'Should the city put up the tree on Sofiiska Square during blackouts? Sponsors pay, but it is controversial.'),
        options: [{ label: W('Ялинка на генераторі — символ незламності', 'Ёлка на генераторе — символ несокрушимости', 'A generator-powered tree of resilience'), effects: { trust: 2 } }, { label: W('Без ялинки, гроші на ЗСУ', 'Без ёлки, деньги для ВСУ', 'No tree, money to the army'), effects: { trust: 1, gov: 2 } }] });
    }
    if (m === 9 && d === 1) out.push({ kind: 'civil', date: G.date, title: W('Перше вересня', 'Первое сентября', 'First day of school'), text: W(`Школи відкриваються. Перевірених укриттів: ${G.shelters}%.`, `Школы открываются. Проверенных укрытий: ${G.shelters}%.`, `Schools reopen. Inspected shelters: ${G.shelters}%.`), effects: { trust: G.shelters >= 50 ? 2 : -3 } });
    // погода
    if ((m === 12 || m <= 2) && Math.random() < 0.025) out.push({ kind: 'weather', date: G.date, title: W('Снігопад паралізував місто', 'Снегопад парализовал город', 'Snowstorm paralyses the city'), text: W('За ніч випало пів метра снігу. Затори на мостах, тролейбуси стоять.', 'За ночь выпало полметра снега. Пробки на мостах, троллейбусы стоят.', 'Half a metre of snow overnight. Bridges jammed, trolleybuses stuck.'),
      options: [{ label: W('Вся техніка на вулиці (−60 млн)', 'Вся техника на улицы (−60 млн)', 'All ploughs out (−60m)'), effects: { budget: -60, transit: -4 } }, { label: W('Чистити лише магістралі', 'Чистить только магистрали', 'Clear main roads only'), effects: { transit: -12, trust: -2 } }] });
    if ((m === 7 || m === 8) && Math.random() < 0.02) out.push({ kind: 'weather', date: G.date, title: W('Спека +36°', 'Жара +36°', 'Heatwave: 36°C'), text: W('Кондиціонери перевантажують мережу, на Гідропарку натовпи.', 'Кондиционеры перегружают сеть, на Гидропарке толпы.', 'Air conditioners overload the grid; Hydropark is packed.'), effects: { power: -10, water: -5 } });
    if ((m === 3 || m === 4) && Math.random() < 0.012) out.push({ kind: 'weather', date: G.date, title: W('Повінь на Дніпрі', 'Паводок на Днепре', 'Dnipro spring flood'), text: W('Вода підтопила Труханів острів і частину Русанівки.', 'Вода подтопила Труханов остров и часть Русановки.', 'Water floods Trukhaniv Island and part of Rusanivka.'), options: [{ label: W('Евакуація й насоси (−40 млн)', 'Эвакуация и насосы (−40 млн)', 'Evacuation and pumps (−40m)'), effects: { budget: -40, trust: 2 } }, { label: W('Чекати, поки спаде', 'Ждать, пока спадёт', 'Wait it out'), effects: { trust: -3 } }] });
    return out;
  }

  // ---------- лента новостей ----------
  const NEWS = {
    any: [W('На Хрещатику відкрилась виставка фото з фронту', 'На Крещатике открылась выставка фото с фронта', 'A frontline photo exhibition opens on Khreshchatyk'), W('Волонтери зібрали на дрони для київської бригади', 'Волонтёры собрали на дроны для киевской бригады', 'Volunteers raise money for drones'), W('У метро виступає квартет — пасажири аплодують', 'В метро выступает квартет — пассажиры аплодируют', 'A string quartet plays in the metro'), W('Кав’ярні на Подолі працюють навіть без світла', 'Кофейни на Подоле работают даже без света', 'Podil cafés keep working without power'), W('У Києві відкрили ще один реабілітаційний центр', 'В Киеве открыли ещё один реабилитационный центр', 'Another rehab centre opens in Kyiv')],
    outage: [W('Кияни скуповують павербанки й ліхтарики', 'Киевляне скупают павербанки и фонарики', 'Residents snap up power banks and torches'), W('Шум генераторів — новий звук київських вулиць', 'Шум генераторов — новый звук киевских улиц', 'The hum of generators is the new sound of Kyiv'), W('Ліфти стоять: сусіди носять воду літнім людям', 'Лифты стоят: соседи носят воду пожилым', 'Lifts are down; neighbours carry water to the elderly')],
    lowTrust: [W('Під КМДА пікет: люди вимагають звіту про витрати', 'Под КГГА пикет: люди требуют отчёта о расходах', 'Picket at City Hall demands a spending report'), W('Соцмережі: «Де гроші, мере?»', 'Соцсети: «Где деньги, мэр?»', 'Online: “Where is the money, mayor?”')],
    highTrust: [W('Опитування: більшість киян довіряє міській владі', 'Опрос: большинство киевлян доверяет городской власти', 'Poll: most residents trust the city'), W('Іноземні мери приїхали вчитися в Києва', 'Иностранные мэры приехали учиться у Киева', 'Foreign mayors come to learn from Kyiv')],
    winter: [W('Мороз −15°: пункти незламності переповнені', 'Мороз −15°: пункты несокрушимости переполнены', '−15°C: invincibility points are packed'), W('Ковзанка на Контрактовій працює від генератора', 'Каток на Контрактовой работает от генератора', 'Kontraktova skating rink runs on a generator')],
    summer: [W('Пляжі Гідропарку: купатися дозволено не всюди', 'Пляжи Гидропарка: купаться разрешено не везде', 'Hydropark beaches: swimming allowed only in places'), W('Вечірній Андріївський знову повний людей', 'Вечерний Андреевский снова полон людей', 'Andriivskyi Descent is busy again in the evenings')],
    fires: [W('ДСНС досі гасить наслідки нічної атаки', 'ГСЧС до сих пор тушит последствия ночной атаки', 'Rescuers still fighting fires from last night'), W('Біля місць влучань — черги волонтерів зі склом і плівкою', 'У мест попаданий — очереди волонтёров со стеклом и плёнкой', 'Volunteers queue with glass and plastic sheeting at strike sites')]
  };
  let ticker = null;
  function headline(G) {
    const p = game.power() || {}, pool = [...NEWS.any];
    if (p.cityOff > 4) pool.push(...NEWS.outage, ...NEWS.outage);
    if (G.trust < 40) pool.push(...NEWS.lowTrust); if (G.trust > 70) pool.push(...NEWS.highTrust);
    const m = month(G.date); if (m >= 12 || m <= 2) pool.push(...NEWS.winter); if (m >= 6 && m <= 8) pool.push(...NEWS.summer);
    if ((G.fires || []).length) pool.push(...NEWS.fires, ...NEWS.fires);
    return L(pick(pool));
  }
  function showTicker(G) {
    if (!ticker) { ticker = document.createElement('div'); ticker.className = 'kl-ticker'; document.body.append(ticker); }
    const t = document.createElement('span'); t.textContent = `📰 ${headline(G)}`;
    ticker.replaceChildren(t);
  }

  // ---------- день ----------
  (window.kyivDaily ||= []).push((G, gm) => {
    game = gm; if (!LAWS) return;
    G.lawsDone = G.lawsDone || [];
    for (const law of LAWS.laws) if (G.date >= law.date && !G.lawsDone.includes(law.id)) { G.lawsDone.push(law.id); gm.queue({ ev: lawEvent(G, law) }); }
    // после реальной хроники Рада продолжает ухвалювати рішення
    if (G.date > '2026-12-01' && Math.random() < 1 / 45) gm.queue({ ev: lawEvent(G, pick(LAWS.generated)) });
    if (G.date > '2022-10-10' && Math.random() < 1 / 12) gm.queue({ ev: petition(G) });
    for (const ev of seasonal(G)) gm.queue({ ev });
    showTicker(G);
  });

  window.addEventListener('kyiv:start', () => { game = window.kyivGame; game.G && showTicker(game.G); });
  window.addEventListener('kyiv:menu', () => { ticker?.remove(); ticker = null; });
  fetch('data/laws.json?v=0.5.0').then(r => r.json()).then(d => { LAWS = d; });
  window.kyivLife = { RADA };
})();
