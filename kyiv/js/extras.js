// Обучение на первые минуты, статистика за годы (графики) и достижения. Конца игры нет — достижения копятся бесконечно.
(function () {
  'use strict';
  const W = (uk, ru, en) => ({ uk, ru, en });
  let game; const L = o => game.L(o), esc = s => game.esc(s);

  // ---------- обучение ----------
  const STEPS = [
    [null, W('Ласкаво просимо, голово міста', 'Добро пожаловать, глава города', 'Welcome, mayor'), W('1 жовтня 2022 року. Попереду зима ударів по енергетиці. Коротко покажемо, де що.', '1 октября 2022 года. Впереди зима ударов по энергетике. Коротко покажем, где что.', '1 October 2022. A winter of strikes on the grid lies ahead. A quick tour.')],
    ['.kg-date', W('Дата й час', 'Дата и время', 'Date & time'), W('Кожен день — кілька секунд. Події йдуть за реальною хронікою.', 'Каждый день — несколько секунд. События идут по реальной хронике.', 'Each day takes a few seconds. Events follow the real chronicle.')],
    ['.kg-speed', W('Швидкість', 'Скорость', 'Speed'), W('Пауза й три швидкості. Під час тривоги час сам зупиняється.', 'Пауза и три скорости. Во время тревоги время само останавливается.', 'Pause and three speeds. Time stops by itself during alerts.')],
    ['.kg-meters', W('Стан міста', 'Состояние города', 'City status'), W('Бюджет, довіра киян, години без світла, вода, тепло, транспорт. Червоне — проблема.', 'Бюджет, доверие киевлян, часы без света, вода, тепло, транспорт. Красное — проблема.', 'Budget, trust, blackout hours, water, heat, transit. Red means trouble.')],
    ['.ga-edge', W('Міська адміністрація', 'Городская администрация', 'City administration'), W('Тут усе управління: бюджет, енергетика, райони, кадри, закони, мобілізація.', 'Здесь всё управление: бюджет, энергетика, районы, кадры, законы, мобилизация.', 'All management lives here: budget, energy, districts, staff, mobilization.')],
    ['.kg-build-btn', W('Будівництво', 'Строительство', 'Construction'), W('Метро, мости, укриття, когенерація. Кожен проєкт проходить етапи — від ТЕО до відкриття.', 'Метро, мосты, укрытия, когенерация. Каждый проект проходит этапы — от ТЭО до открытия.', 'Metro, bridges, shelters, cogeneration — each goes from study to opening.')],
    ['.kg-legend', W('Об’єкти на мапі', 'Объекты на карте', 'Map objects'), W('Шестикутники — критична інфраструктура. Натисніть на будь-який об’єкт, щоб дати доручення.', 'Шестиугольники — критическая инфраструктура. Нажмите на любой объект, чтобы дать поручение.', 'Hexagons are critical infrastructure. Click any object to give orders.')],
    ['.ds-mode', W('Райони', 'Районы', 'Districts'), W('Перемикайте мапу: довіра чи світло по районах.', 'Переключайте карту: доверие или свет по районам.', 'Switch the map to district trust or power.')],
    ['.kg-home', W('До центру', 'К центру', 'Back to centre'), W('Загубилися — натисніть або клавішу H.', 'Потерялись — нажмите или клавишу H.', 'Lost? Click this or press H.')],
    [null, W('Тривоги', 'Тревоги', 'Alerts'), W('Коли лунає сирена, камера покаже, звідки летять дрони й ракети. Після атаки — підсумок і рішення. Успіхів!', 'Когда звучит сирена, камера покажет, откуда летят дроны и ракеты. После атаки — итог и решения. Удачи!', 'When the siren sounds, the camera shows where drones and missiles come from. Then a summary and decisions. Good luck!')]
  ];
  const TT = { next: W('Далі', 'Далее', 'Next'), skip: W('Пропустити', 'Пропустить', 'Skip'), done: W('Почати', 'Начать', 'Start') };
  function tutorial(i = 0) {
    document.querySelector('.tu')?.remove();
    if (i >= STEPS.length) { localStorage.setItem('kyiv.tutorial', 'done'); game.pause(false); return; }
    game.pause(true); // пока идёт обучение, время стоит
    const [sel, title, text] = STEPS[i], target = sel && document.querySelector(sel);
    if (sel && (!target || target.hidden || !target.offsetParent)) return tutorial(i + 1);
    const w = document.createElement('div'); w.className = 'tu';
    const r = target ? target.getBoundingClientRect() : null;
    w.innerHTML = `${r ? `<div class="tu-spot" style="left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px"></div>` : '<div class="tu-dim"></div>'}
      <div class="tu-box" style="${r ? `left:${Math.min(innerWidth - 340, Math.max(10, r.left))}px;top:${Math.max(10, Math.min(innerHeight - 200, r.bottom + 14 > innerHeight - 180 ? r.top - 190 : r.bottom + 14))}px` : 'left:50%;top:40%;transform:translate(-50%,-50%)'}">
      <small>${i + 1} / ${STEPS.length}</small><h3>${esc(L(title))}</h3><p>${esc(L(text))}</p>
      <div><button class="kg-btn kg-btn2 kb-small" data-tu="skip">${esc(L(TT.skip))}</button><button class="kg-btn kb-small" data-tu="next">${esc(L(i === STEPS.length - 1 ? TT.done : TT.next))}</button></div></div>`;
    w.onclick = e => { const b = e.target.closest('[data-tu]'); if (!b) return; tutorial(b.dataset.tu === 'skip' ? STEPS.length : i + 1); };
    document.body.append(w);
  }

  // ---------- статистика ----------
  function record(G) {
    G.stats ||= { days: [], years: {} };
    const p = game.power() || {}, y = G.date.slice(0, 4), Y = (G.stats.years[y] ||= { launched: 0, shot: 0, hits: 0, attacks: 0, spent: 0, built: 0, minTrust: 100 });
    Y.minTrust = Math.min(Y.minTrust, Math.round(G.trust));
    if (+G.date.slice(8, 10) % 7 === 1) G.stats.days.push([G.date, Math.round(G.budget), Math.round(G.trust), p.cityOff || 0, Math.round(G.water), Math.round(G.heat), Math.round(G.transit)]);
  }
  function attack(st) {
    const G = game && game.G; if (!G || !st) return;
    record(G);
    const Y = G.stats.years[G.date.slice(0, 4)];
    Y.attacks++; Y.launched += st.total; Y.shot += st.shot; Y.hits += st.hits;
  }
  const METRICS = [[1, W('Бюджет, млн', 'Бюджет, млн', 'Budget, m'), '#ffb547'], [2, W('Довіра, %', 'Доверие, %', 'Trust, %'), '#7fe0a0'], [3, W('Години без світла', 'Часы без света', 'Blackout hours'), '#ff7a6a'], [4, W('Вода, %', 'Вода, %', 'Water, %'), '#5ab0ff'], [5, W('Тепло, %', 'Тепло, %', 'Heat, %'), '#ff9a4a'], [6, W('Транспорт, %', 'Транспорт, %', 'Transit, %'), '#40d0c0']];
  function chart(cv, rows, idx, color) {
    const g = cv.getContext('2d'), w = cv.width = cv.clientWidth * 2, h = cv.height = cv.clientHeight * 2;
    g.clearRect(0, 0, w, h); if (rows.length < 2) return;
    const vals = rows.map(r => r[idx]), lo = Math.min(0, ...vals), hi = Math.max(1, ...vals);
    const X = i => 40 + i / (rows.length - 1) * (w - 60), Y = v => h - 30 - (v - lo) / (hi - lo) * (h - 50);
    g.strokeStyle = '#2a3340'; g.lineWidth = 1; g.font = '20px system-ui'; g.fillStyle = '#8f9bab';
    let lastY = '';
    rows.forEach((r, i) => { const y = r[0].slice(0, 4); if (y !== lastY) { lastY = y; g.beginPath(); g.moveTo(X(i), 10); g.lineTo(X(i), h - 30); g.stroke(); g.fillText(y, X(i) + 4, h - 8); } });
    g.fillText(Math.round(hi).toLocaleString(), 4, 24);
    g.strokeStyle = color; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath();
    rows.forEach((r, i) => i ? g.lineTo(X(i), Y(r[idx])) : g.moveTo(X(i), Y(r[idx]))); g.stroke();
  }
  const ST = { title: W('Статистика', 'Статистика', 'Statistics'), year: W('Рік', 'Год', 'Year'), attacks: W('Атак', 'Атак', 'Attacks'), launched: W('Запущено', 'Запущено', 'Launched'), shot: W('Збито', 'Сбито', 'Downed'), hits: W('Влучань', 'Попаданий', 'Hits'), minTrust: W('Мін. довіра', 'Мин. доверие', 'Min trust'), close: W('Закрити', 'Закрыть', 'Close'), ach: W('Досягнення', 'Достижения', 'Achievements') };
  function statsScreen() {
    const G = game.G; record(G);
    const w = document.createElement('div'); w.className = 'kb-screen';
    let m = 1;
    const draw = () => chart(w.querySelector('canvas'), G.stats.days, METRICS[m - 1][0], METRICS[m - 1][2]);
    w.innerHTML = `<div class="kb-win st-win"><div class="kb-top"><h2>📈 ${esc(L(ST.title))}</h2><button class="kb-x" data-x>×</button></div><div class="st-body">
      <div class="ga-subs">${METRICS.map(([i, t]) => `<button data-m="${i}" class="${i === 1 ? 'on' : ''}">${esc(L(t))}</button>`).join('')}</div><canvas class="st-chart"></canvas>
      <table class="st-table"><tr><th>${esc(L(ST.year))}</th><th>${esc(L(ST.attacks))}</th><th>${esc(L(ST.launched))}</th><th>${esc(L(ST.shot))}</th><th>${esc(L(ST.hits))}</th><th>${esc(L(ST.minTrust))}</th></tr>
      ${Object.entries(G.stats.years).map(([y, s]) => `<tr><td>${y}</td><td>${s.attacks}</td><td>${s.launched.toLocaleString()}</td><td>${s.shot.toLocaleString()} <small>${s.launched ? Math.round(s.shot / s.launched * 100) : 0}%</small></td><td>${s.hits.toLocaleString()}</td><td>${s.minTrust}%</td></tr>`).join('')}</table></div></div>`;
    w.onclick = e => { if (e.target.closest('[data-x]')) return w.remove(); const b = e.target.closest('[data-m]'); if (b) { m = +b.dataset.m; w.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); draw(); } };
    document.body.append(w); requestAnimationFrame(draw);
  }

  // ---------- достижения ----------
  const ACH = [
    ['firstWinter', '❄', W('Перша зима', 'Первая зима', 'First winter'), W('Дожити до 1 березня 2023', 'Дожить до 1 марта 2023', 'Reach 1 March 2023'), G => G.date >= '2023-03-01'],
    ['year1', '📅', W('Рік на посаді', 'Год в должности', 'A year in office'), W('Керувати містом рік', 'Управлять городом год', 'Run the city for a year'), G => G.date >= '2023-10-01'],
    ['today', '🕰', W('До сьогодні', 'До сегодняшнего дня', 'Up to today'), W('Пройти всю реальну хроніку', 'Пройти всю реальную хронику', 'Finish the real chronicle'), G => G.date >= '2026-12-01'],
    ['trust80', '❤', W('Мер, якому вірять', 'Мэр, которому верят', 'A trusted mayor'), W('Довіра 80% і більше', 'Доверие 80% и больше', 'Trust of 80% or more'), G => G.trust >= 80],
    ['noBlackout', '💡', W('Світло є', 'Свет есть', 'Lights on'), W('30 днів зими без відключень', '30 дней зимы без отключений', '30 winter days without outages'), G => (G.streakLight || 0) >= 30],
    ['budget20', '💰', W('Скарбниця', 'Казна', 'Treasury'), W('20 000 млн у бюджеті', '20 000 млн в бюджете', '20,000m in the budget'), G => G.budget >= 20000],
    ['noDebt', '✅', W('Без боргів', 'Без долгов', 'Debt-free'), W('Повністю погасити борг після облігацій', 'Полностью погасить долг после облигаций', 'Repay all bond debt'), G => G.hadDebt && !G.debt],
    ['build1', '🏗', W('Перша стрічка', 'Первая ленточка', 'First ribbon'), W('Відкрити перший проєкт', 'Открыть первый проект', 'Open your first project'), G => Object.values(G.build || {}).some(b => b.stage === 'done')],
    ['build5', '🏙', W('Будівельник', 'Строитель', 'Builder'), W('Відкрити 5 проєктів', 'Открыть 5 проектов', 'Open 5 projects'), G => Object.values(G.build || {}).filter(b => b.stage === 'done').length >= 5],
    ['metro', '🚇', W('Метро на Виноградар', 'Метро на Виноградарь', 'Metro to Vynohradar'), W('Добудувати гілку', 'Достроить ветку', 'Finish the extension'), G => G.build && G.build['vynohradar-metro'] && G.build['vynohradar-metro'].stage === 'done'],
    ['troieshchyna', '🌉', W('Мрія Троєщини', 'Мечта Троещины', 'Troieshchyna’s dream'), W('Метро на Троєщину', 'Метро на Троещину', 'Metro to Troieshchyna'), G => G.build && G.build['troieshchyna-metro'] && G.build['troieshchyna-metro'].stage === 'done'],
    ['shield', '🛡', W('Щит', 'Щит', 'Shield'), W('Захист мереж 50%', 'Защита сетей 50%', 'Grid protection 50%'), G => G.protect >= 0.5],
    ['shelters', '🏠', W('Безпечне місто', 'Безопасный город', 'Safe city'), W('Усі укриття перевірено', 'Все укрытия проверены', 'All shelters inspected'), G => G.shelters >= 100],
    ['gens', '⚡', W('Енергонезалежність', 'Энергонезависимость', 'Energy independence'), W('300 МВт власної генерації', '300 МВт своей генерации', '300 MW own generation'), G => G.gens >= 300],
    ['clean', '🧹', W('Чисті руки', 'Чистые руки', 'Clean hands'), W('Жодного нечесного посадовця', 'Ни одного нечестного чиновника', 'No dishonest officials'), G => G.staff && Object.values(G.staff).every(p => p && p.hon > 4)],
    ['court', '⚖', W('Правосуддя', 'Правосудие', 'Justice'), W('Перший обвинувальний вирок корупціонеру', 'Первый обвинительный приговор коррупционеру', 'First corruption conviction'), G => (G.cases || []).some(c => c.closed && c.guilty)],
    ['oligarch', '🚫', W('Не продається', 'Не продаётся', 'Not for sale'), W('Відмовити всім олігархам (стосунки нижче 20)', 'Отказать всем олигархам (отношения ниже 20)', 'Refuse all oligarchs (relations below 20)'), G => G.olig && Object.values(G.olig).every(v => v < 20)],
    ['districts', '🗺', W('Місто для всіх', 'Город для всех', 'A city for all'), W('Довіра в кожному районі вище 60%', 'Доверие в каждом районе выше 60%', 'Trust above 60% in every district'), G => G.dist && Object.keys(G.dist).every(id => G.trust + G.dist[id].off > 60)],
    ['ad1000', '🎯', W('Небо під контролем', 'Небо под контролем', 'Sky under control'), W('Збито 1 000 цілей', 'Сбито 1 000 целей', '1,000 targets downed'), G => Object.values((G.stats || {}).years || {}).reduce((s, y) => s + y.shot, 0) >= 1000],
    ['ad10000', '🛰', W('Стіна ППО', 'Стена ПВО', 'Air-defence wall'), W('Збито 10 000 цілей', 'Сбито 10 000 целей', '10,000 targets downed'), G => Object.values((G.stats || {}).years || {}).reduce((s, y) => s + y.shot, 0) >= 10000],
    ['petitions', '✍', W('Голос громади', 'Голос громады', 'Voice of the people'), W('Підтримати 10 петицій', 'Поддержать 10 петиций', 'Back 10 petitions'), G => (G.petitionsYes || 0) >= 10]
  ];
  function checkAch(G) {
    G.ach ||= {};
    for (const [id, ico, title, , test] of ACH) if (!G.ach[id] && test(G)) { G.ach[id] = G.date; game.toast(`🏆 ${ico} ${L(title)}`); }
  }
  function achScreen() {
    const G = game.G, w = document.createElement('div'); w.className = 'kb-screen';
    w.innerHTML = `<div class="kb-win st-win"><div class="kb-top"><h2>🏆 ${esc(L(ST.ach))} · ${Object.keys(G.ach || {}).length}/${ACH.length}</h2><button class="kb-x" data-x>×</button></div>
      <div class="ac-grid">${ACH.map(([id, ico, t, d]) => `<div class="ac${G.ach && G.ach[id] ? ' got' : ''}"><span>${ico}</span><b>${esc(L(t))}</b><small>${esc(L(d))}</small>${G.ach && G.ach[id] ? `<em>${esc(game.fmtDate(G.ach[id]))}</em>` : ''}</div>`).join('')}</div></div>`;
    w.onclick = e => { if (e.target.closest('[data-x]')) w.remove(); };
    document.body.append(w);
  }

  (window.kyivDaily ||= []).push((G, gm) => {
    game = gm; record(G);
    const p = gm.power() || {}, m = +G.date.slice(5, 7);
    G.streakLight = (m >= 11 || m <= 3) && !p.cityOff ? (G.streakLight || 0) + 1 : (m >= 11 || m <= 3) ? 0 : G.streakLight || 0;
    if (G.debt) G.hadDebt = true;
    checkAch(G);
  });
  window.addEventListener('kyiv:start', () => {
    game = window.kyivGame;
    if (localStorage.getItem('kyiv.tutorial') !== 'done' && game.G.date <= '2022-10-02') setTimeout(() => tutorial(0), 1200);
  });
  window.kyivExtras = {
    attack, tutorial: () => tutorial(0),
    menu: () => [[`📈 ${L(ST.title)}`, statsScreen], [`🏆 ${L(ST.ach)}`, achScreen]]
  };
})();
