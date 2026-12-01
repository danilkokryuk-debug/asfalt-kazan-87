// Подсказки при наведении: на показатели, кнопки, решения. Текст — из data-tip (ключ словаря) или из подписи кнопки.
(function () {
  'use strict';
  const W = (uk, ru, en) => ({ uk, ru, en });
  const TIPS = {
    budget: W('Гроші міста. Щодня надходить частина доходів у резерв; рішення, будівництво й корупція їх витрачають.', 'Деньги города. Каждый день часть доходов идёт в резерв; решения, стройка и коррупция их тратят.', 'City money. A share of income goes to reserve daily; decisions, construction and corruption spend it.'),
    trust: W('Довіра киян до міської влади. Падає від блекаутів, скандалів і поганих рішень. Нижче 8% — вотум недовіри.', 'Доверие киевлян к городской власти. Падает от блэкаутов, скандалов и плохих решений. Ниже 8% — вотум недоверия.', 'Residents’ trust in city hall. Falls with blackouts, scandals and bad calls. Below 8% triggers a no-confidence vote.'),
    power: W('Скільки годин на добу місто без світла. Залежить від уцілілих ТЕЦ, кільця підстанцій і того, скільки дає енергосистема країни.', 'Сколько часов в сутки город без света. Зависит от уцелевших ТЭЦ, кольца подстанций и того, сколько даёт энергосистема страны.', 'Daily blackout hours. Depends on surviving plants, the substation ring and what the national grid can give.'),
    water: W('Водопостачання. Без світла насоси зупиняються — допоможуть генератори на насосних.', 'Водоснабжение. Без света насосы останавливаются — помогут генераторы на насосных.', 'Water supply. Pumps stop without power; generators at pumping stations help.'),
    heat: W('Тепло. Взимку залежить від ТЕЦ і котелень; удари по ТЕЦ надовго обмежують максимум.', 'Тепло. Зимой зависит от ТЭЦ и котельных; удары по ТЭЦ надолго ограничивают максимум.', 'Heating. In winter depends on CHP plants and boilers; strikes on CHPs cap it for long.'),
    transit: W('Транспорт: метро, наземний, мости. Падає від пожеж, пробок, блокпостів і пошкоджених мостів.', 'Транспорт: метро, наземный, мосты. Падает от пожаров, пробок, блокпостов и повреждённых мостов.', 'Transit: metro, surface, bridges. Falls with fires, jams, checkpoints and damaged bridges.'),
    econ: W('Економіка: ділова активність. Множить доходи бюджету від 0,85 до 1,1.', 'Экономика: деловая активность. Умножает доходы бюджета от 0,85 до 1,1.', 'Economy: business activity. Multiplies budget income from 0.85 to 1.1.'),
    safety: W('Безпека: укриття, ППО міста, рятувальники, патрулі. Падає після влучань.', 'Безопасность: укрытия, ПВО города, спасатели, патрули. Падает после попаданий.', 'Safety: shelters, city air defence, rescuers, patrols. Falls after hits.'),
    morale: W('Настрій киян: тепло, світло, свята, підтримка переселенців. Тягне за собою довіру.', 'Настроение киевлян: тепло, свет, праздники, поддержка переселенцев. Тянет за собой доверие.', 'Morale: heat, light, holidays, help for the displaced. Pulls trust along.'),
    speed: W('Пауза й швидкість часу: 1 год гри = 1 с на ▶. Під час подій час зупиняється сам.', 'Пауза и скорость времени: 1 ч игры = 1 с на ▶. Во время событий время останавливается само.', 'Pause and speed: 1 game hour = 1 s at ▶. Time stops by itself during events.'),
    build: W('Режим будівництва: метро, мости, укриття, генерація.', 'Режим стройки: метро, мосты, укрытия, генерация.', 'Construction mode: metro, bridges, shelters, generation.'),
    admin: W('Усе управління містом: фінанси, служби, райони, кадри, ППО, мобілізація.', 'Всё управление городом: финансы, службы, районы, кадры, ПВО, мобилизация.', 'All city management: finance, services, districts, staff, air defence, mobilization.'),
    home: W('Повернути камеру до центру Києва (клавіша H).', 'Вернуть камеру к центру Киева (клавиша H).', 'Fly back to central Kyiv (H key).'),
    clock: W('Час доби. Атаки частіше вночі, вночі мапа темнішає.', 'Время суток. Атаки чаще ночью, ночью карта темнеет.', 'Time of day. Attacks come mostly at night; the map darkens at night.'),
    layers: W('Показати чи сховати категорію об’єктів на мапі.', 'Показать или скрыть категорию объектов на карте.', 'Show or hide a category of map objects.')
  };
  const tip = document.createElement('div'); tip.className = 'kt-tip'; tip.hidden = true; document.body.append(tip);
  let timer = null, cur = null;
  const L = o => window.kyivGame ? window.kyivGame.L(o) : o.uk;
  function textFor(el) {
    if (el.dataset.tip && TIPS[el.dataset.tip]) return L(TIPS[el.dataset.tip]);
    if (el.dataset.tipText) return el.dataset.tipText;
    // кнопки решений: подпись + подсказка из <small> + цена
    const b = el.querySelector('b'), sm = el.querySelector('small'), em = el.querySelector('em');
    if (b && (sm || em)) return [b.textContent, sm && sm.textContent, em && em.textContent].filter(Boolean).join(' · ');
    return el.getAttribute('aria-label') || '';
  }
  const SEL = '[data-tip],[data-tip-text],.ga-act,.kg-ob-act,.kb-contract,.kb-card,.kg-gp-btn,.ga-seg button,.kg-opt,.kg-legend button';
  document.addEventListener('pointerover', e => {
    const el = e.target.closest(SEL); if (el === cur) return;
    cur = el; clearTimeout(timer); tip.hidden = true; if (!el) return;
    timer = setTimeout(() => {
      const t = textFor(el); if (!t) return;
      tip.textContent = t; tip.hidden = false;
      const r = el.getBoundingClientRect(), w = Math.min(320, innerWidth - 20);
      tip.style.maxWidth = w + 'px';
      tip.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left)) + 'px';
      tip.style.top = (r.bottom + 8 + 80 > innerHeight ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + 'px';
    }, 350);
  });
  document.addEventListener('pointerdown', () => { clearTimeout(timer); tip.hidden = true; });
  // ключи подсказок для элементов, которые рисуют другие модули
  const MARK = [['.kg-speed', 'speed'], ['.kg-build-btn', 'build'], ['.ga-edge', 'admin'], ['.kg-home', 'home'], ['.kg-clock', 'clock']];
  setInterval(() => { for (const [s, k] of MARK) document.querySelectorAll(s).forEach(x => { if (!x.dataset.tip) x.dataset.tip = k; }); document.querySelectorAll('.kg-legend button').forEach(x => { if (!x.dataset.tip) x.dataset.tip = 'layers'; }); }, 1000);
  window.kyivTips = { TIPS };
})();
