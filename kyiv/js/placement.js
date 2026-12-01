// Размещение на карте: ПВО города (мобильные группы, зенитки, прожекторы, РЛС, ПЗРК, запрос ЗРК у военных)
// и пункты мобилизации (блокпосты, пункты ТЦК). Слой «людского потока» показывает, где больше прохожих:
// у станций метро, мостов и в центре. Эффект пункта зависит от потока в этом месте.
(function () {
  'use strict';
  const W = (uk, ru, en) => ({ uk, ru, en });
  const UNITS = {
    mfg: { kind: 'ad', cost: 25, model: 'ad_technical', col: '#9be15d', name: W('Мобільна вогнева група', 'Мобильная огневая группа', 'Mobile fire group'), hint: W('пікап з кулеметом: дрони в радіусі 2,5 км', 'пикап с пулемётом: дроны в радиусе 2,5 км', 'pickup with an MG: drones within 2.5 km') },
    spaag: { kind: 'ad', cost: 180, model: 'ad_spaag', col: '#6fd3ff', name: W('Зенітна самохідна установка', 'Зенитная самоходная установка', 'Self-propelled AA gun'), hint: W('дрони й крилаті на малій висоті, 4 км', 'дроны и крылатые на малой высоте, 4 км', 'drones and low cruise missiles, 4 km') },
    manpads: { kind: 'ad', cost: 15, model: 'ad_manpads', col: '#c7f08a', name: W('Група з ПЗРК', 'Группа с ПЗРК', 'MANPADS team'), hint: W('дешево, ефективно проти крилатих', 'дёшево, эффективно против крылатых', 'cheap, good against cruise missiles') },
    light: { kind: 'ad', cost: 8, model: 'ad_searchlight', col: '#fff3a0', name: W('Прожектор', 'Прожектор', 'Searchlight'), hint: W('групи поруч влучають частіше вночі', 'группы рядом попадают чаще ночью', 'nearby groups hit more at night') },
    radar: { kind: 'ad', cost: 120, model: 'ad_radar', col: '#ffd54a', name: W('РЛС раннього виявлення', 'РЛС раннего обнаружения', 'Early-warning radar'), hint: W('+3% перехоплень по всьому місту', '+3% перехватов по всему городу', '+3% interceptions citywide') },
    sam: { kind: 'ad', cost: 0, gov: 6, model: 'ad_launcher', col: '#ffb547', name: W('Запит на ЗРК від військових', 'Запрос ЗРК у военных', 'Request a SAM battery'), hint: W('безкоштовно, але стосунки з державою −6', 'бесплатно, но отношения с государством −6', 'free, but state relations −6') },
    checkpoint: { kind: 'mob', cost: 2, col: '#ff7a6a', name: W('Блокпост', 'Блокпост', 'Checkpoint'), hint: W('план +, довіра району −, затори', 'план +, доверие района −, пробки', 'plan +, district trust −, jams') },
    tcc: { kind: 'mob', cost: 10, col: '#ff5252', name: W('Пункт ТЦК / оповіщення', 'Пункт ТЦК / оповещения', 'Recruitment / notice point'), hint: W('сильніше за блокпост, але й протестів більше', 'сильнее блокпоста, но и протестов больше', 'stronger than a checkpoint, more protests') }
  };
  const T = {
    dep: W('ППО й пункти на мапі', 'ПВО и пункты на карте', 'Air defence & map posts'), ad: W('ППО міста', 'ПВО города', 'City air defence'), mob: W('Мобілізація на мапі', 'Мобилизация на карте', 'Mobilization map'),
    place: W('Поставити на мапі', 'Поставить на карте', 'Place on map'), placed: W('Розміщено', 'Размещено', 'Placed'), flow: W('Людський потік', 'Людской поток', 'Foot traffic'),
    showFlow: W('Показати людський потік', 'Показать людской поток', 'Show foot traffic'), hideFlow: W('Сховати людський потік', 'Скрыть людской поток', 'Hide foot traffic'),
    pick: W('Клацніть на мапі, де розмістити. Esc — скасувати.', 'Кликните на карте, где разместить. Esc — отмена.', 'Click the map to place. Esc to cancel.'),
    remove: W('Правий клік по розміщеному об’єкту на мапі — прибрати його (повернеться половина вартості).', 'Правый клик по размещённому объекту на карте — убрать его (вернётся половина стоимости).', 'Right-click a placed unit on the map to remove it (half the cost back).'),
    plan: W('Очікуване виконання плану', 'Ожидаемое выполнение плана', 'Expected plan fulfilment'), noMoney: W('Не вистачає бюджету', 'Не хватает бюджета', 'Not enough budget'), lowGov: W('Потрібні стосунки з державою від 50', 'Нужны отношения с государством от 50', 'Needs state relations of 50+')
  };
  // точки притяжения людей: станции метро (поток по важности), мосты, центр
  let hubs = [];
  function buildHubs() {
    const M = window.kyivMap; if (!M || hubs.length) return;
    const pl = M.places || [];
    for (const p of pl) {
      if (p.kind === 'metro_station') hubs.push([p.lon, p.lat, 1]);
      else if (p.kind === 'bridge') hubs.push([p.lon, p.lat, 0.7]);
      else if (p.kind === 'railway_station' || /vokzal/.test(p.id)) hubs.push([p.lon, p.lat, 1.6]);
    }
    for (const e of (M.byId ? Object.values(M.byId) : [])) if (e.cat === 'metro' && e.place) hubs.push([e.place.lon, e.place.lat, 0.8]);
    hubs.push([30.523, 50.45, 2.2], [30.52, 50.4415, 1.6], [30.509, 50.465, 1]); // Майдан, Бессарабка, Контрактова
  }
  const km = (a, b) => Math.hypot((a[0] - b[0]) * 71.4, (a[1] - b[1]) * 111.2);
  const flowAt = (lon, lat) => Math.min(1, hubs.reduce((s, h) => s + h[2] * Math.exp(-km(h, [lon, lat]) / 0.7), 0) / 2.2);

  let game; const L = o => game.L(o), esc = s => game.esc(s);
  const G = () => game.G;
  const nearestDistrict = (lon, lat) => { const C = { holosiivskyi: [30.5, 50.39], darnytskyi: [30.65, 50.41], desnianskyi: [30.62, 50.51], dniprovskyi: [30.62, 50.46], obolonskyi: [30.49, 50.51], pecherskyi: [30.55, 50.43], podilskyi: [30.47, 50.48], sviatoshynskyi: [30.38, 50.46], solomianskyi: [30.44, 50.43], shevchenkivskyi: [30.48, 50.46] }; return Object.entries(C).reduce((b, [k, c]) => { const d = km(c, [lon, lat]); return d < b[1] ? [k, d] : b; }, [null, 99])[0]; };

  // ---------- карта ----------
  let ds = null, flowDs = null, flowOn = false; const have = {};
  for (const u of Object.values(UNITS)) if (u.model && !(u.model in have)) { have[u.model] = false; fetch(`models/${u.model}.glb?v=0.6.0`, { method: 'HEAD' }).then(r => { have[u.model] = r.ok; draw(); }).catch(() => {}); }
  function icon(col, mob) {
    const c = document.createElement('canvas'); c.width = c.height = 30; const g = c.getContext('2d');
    g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath();
    if (mob) { g.rect(5, 5, 20, 20); } else { g.moveTo(15, 3); g.lineTo(27, 26); g.lineTo(3, 26); g.closePath(); }
    g.fill(); g.stroke(); return c;
  }
  function draw() {
    const v = window.kyivViewer; if (!v || !game || !G()) return;
    if (!ds) { ds = new Cesium.CustomDataSource('cityAD'); v.dataSources.add(ds); }
    ds.entities.removeAll();
    for (const [i, u] of (G().cityAD || []).entries()) {
      const U = UNITS[u.t], pos = Cesium.Cartesian3.fromDegrees(u.lon, u.lat);
      const e = ds.entities.add({ position: pos,
        model: U.model && have[U.model] ? { uri: `models/${U.model}.glb?v=0.6.0`, minimumPixelSize: 34, maximumScale: 400, heightReference: Cesium.HeightReference.CLAMP_TO_GROUND } : undefined,
        billboard: U.model && have[U.model] ? undefined : { image: icon(U.col, U.kind === 'mob'), disableDepthTestDistance: Number.POSITIVE_INFINITY, scaleByDistance: new Cesium.NearFarScalar(2000, 1, 40000, 0.5) } });
      e.kind = 'unit'; e.unitIndex = i;
    }
    v.scene.requestRender();
  }
  function drawFlow() {
    const v = window.kyivViewer; if (!v) return; buildHubs();
    if (!flowDs) { flowDs = new Cesium.CustomDataSource('flow'); v.dataSources.add(flowDs); }
    flowDs.entities.removeAll();
    if (flowOn) for (const [lon, lat, w] of hubs) flowDs.entities.add({ position: Cesium.Cartesian3.fromDegrees(lon, lat), ellipse: { semiMajorAxis: 350 + w * 450, semiMinorAxis: 350 + w * 450, material: Cesium.Color.RED.withAlpha(0.12 + w * 0.08), height: 0 } });
    v.scene.requestRender();
  }

  // ---------- размещение ----------
  function startPlace(t) {
    const U = UNITS[t], g = G();
    if (U.cost > g.budget) return game.toast(L(T.noMoney));
    if (t === 'sam' && g.gov < 50) return game.toast(L(T.lowGov));
    window.kyivGov && window.kyivGov.close();
    if (U.kind === 'mob') { flowOn = true; drawFlow(); }
    game.toast(L(T.pick));
    window.kyivMap.pickPoint((lon, lat) => {
      if (lon == null) return;
      g.budget -= U.cost; if (U.gov) g.gov = Math.max(0, g.gov - U.gov);
      (g.cityAD ||= []).push({ t, lon, lat, d: nearestDistrict(lon, lat), flow: flowAt(lon, lat) });
      if (U.kind === 'mob' && window.kyivDistricts) window.kyivDistricts.boost(nearestDistrict(lon, lat), t === 'tcc' ? -4 : -2);
      game.toast(`${L(T.placed)}: ${L(U.name)}${U.kind === 'mob' ? ` · ${L(T.flow)} ${Math.round(flowAt(lon, lat) * 100)}%` : ''}`);
      draw(); game.hud();
    });
  }
  function remove(i) {
    const g = G(), u = g.cityAD[i]; if (!u) return;
    g.budget += UNITS[u.t].cost / 2; g.cityAD.splice(i, 1); draw(); game.hud();
  }

  // для атак: позиции пользовательской ПВО
  function adSites() {
    const g = game && game.G; if (!g || !g.cityAD) return { mfg: [], sam: [], bonus: 0 };
    const lights = g.cityAD.filter(u => u.t === 'light');
    const lit = u => lights.some(l => km([l.lon, l.lat], [u.lon, u.lat]) < 2);
    return {
      mfg: g.cityAD.filter(u => u.t === 'mfg' || u.t === 'spaag' || u.t === 'manpads').map(u => Object.assign([u.lon, u.lat], { user: u.t, lit: lit(u) })),
      sam: g.cityAD.filter(u => u.t === 'sam').map(u => [u.lon, u.lat]),
      bonus: g.cityAD.filter(u => u.t === 'radar').length * 0.03
    };
  }
  // мобилизация: вклад пунктов = людской поток в их месте
  function mobScore(g) { return (g.cityAD || []).filter(u => UNITS[u.t].kind === 'mob').reduce((s, u) => s + (u.t === 'tcc' ? 1.6 : 1) * (0.3 + u.flow), 0); }

  // ---------- страница ----------
  function pages() {
    if (!game || !G()) return {};
    const g = G(), list = t => (g.cityAD || []).filter(u => UNITS[u.t].kind === t);
    const unitActs = kind => Object.entries(UNITS).filter(([, u]) => u.kind === kind).map(([t, u]) => ({ act: { id: 'pl:' + t, ico: kind === 'ad' ? '🛡' : '🚧', t: [u.name.uk, u.name.ru, u.name.en].map(x => x + ` · ${(g.cityAD || []).filter(z => z.t === t).length}`), h: [u.hint.uk, u.hint.ru, u.hint.en], cost: u.cost } }));
    const score = mobScore(g), expect = Math.min(100, Math.round(40 + score * 6 - g.mob.bron * 0.4));
    return { placement: { ico: '🎯', t: [T.dep.uk, T.dep.ru, T.dep.en], s: () => `🛡${list('ad').length} 🚧${list('mob').length}`, subs: {
      ad: [[T.ad.uk, T.ad.ru, T.ad.en], [{ note: [T.remove.uk, T.remove.ru, T.remove.en] }, ...unitActs('ad')]],
      mob: [[T.mob.uk, T.mob.ru, T.mob.en], [
        { stats: [[[T.plan.uk, T.plan.ru, T.plan.en], `${expect}%`, expect < 60]] },
        { act: { id: 'pl:flow', ico: '👥', t: flowOn ? [T.hideFlow.uk, T.hideFlow.ru, T.hideFlow.en] : [T.showFlow.uk, T.showFlow.ru, T.showFlow.en], h: ['червоне — де більше людей', 'красное — где больше людей', 'red: more people'] } },
        ...unitActs('mob')]]
    } } };
  }
  function act(id) {
    const t = id.slice(3);
    if (t === 'flow') { flowOn = !flowOn; drawFlow(); return; }
    G().budget += UNITS[t].cost; // govpanel уже списал цену; спишем при размещении
    startPlace(t);
  }

  // день: мобилизация берёт силу из пунктов на карте; блокпосты бьют по доверию своих районов
  (window.kyivDaily ||= []).push((g, gm) => {
    game = gm; if (!g.cityAD) return;
    const mob = g.cityAD.filter(u => UNITS[u.t].kind === 'mob');
    g.mob.checkpoints = Math.round(mobScore(g)); // старый ползунок теперь считается из карты
    for (const u of mob) if (window.kyivDistricts && Math.random() < 0.05) window.kyivDistricts.boost(u.d, -0.3 * (0.5 + u.flow));
  });

  // клик по размещённому объекту на карте — убрать
  window.addEventListener('kyiv:mapready', () => {
    const v = window.kyivViewer, h = new Cesium.ScreenSpaceEventHandler(v.scene.canvas);
    h.setInputAction(c => { const p = v.scene.pick(c.position); if (p && p.id && p.id.kind === 'unit' && confirm(L(T.remove))) remove(p.id.unitIndex); }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
  });
  window.addEventListener('kyiv:start', () => { game = window.kyivGame; setTimeout(() => { draw(); buildHubs(); }, 900); });
  window.addEventListener('kyiv:menu', () => { ds && ds.entities.removeAll(); flowOn = false; flowDs && flowDs.entities.removeAll(); });
  window.kyivPlace = { pages, act, adSites, flowAt };
})();
