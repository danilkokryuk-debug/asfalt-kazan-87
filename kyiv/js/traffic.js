// Живой город: машины на дорогах (data/roads.geojson) и поезда метро на наземных участках.
// Плотность и скорость — от транспорта (G.transit) и времени суток; в комендантский час почти пусто, во время атаки — никого.
// Машины едут по своей полосе (справа, на односторонних — по ходу), на перекрёстках сворачивают на другие дороги.
// Камера ниже 2 км — всё движение из 3D-моделей в натуральную величину (пулы создаются заранее), выше — дешёвые точки.
// Пожарные, скорые и полиция с мигалками едут быстрее и не стоят в пробках. На блокпостах и пунктах ТЦК (G.cityAD) —
// военные машины и полиция на мигалках, вокруг — затор. Карта рисует по запросу: анимируем только ниже 12 км.
(function () {
  'use strict';
  const MAX_CARS = 550, MAX_H = 12000, CLOSE_H = 2000, VIS_SPEED = 8, LANE = 3.2; // машины едут ×8, иначе с высоты движения не видно
  // тип: моделей в пуле, доля в потоке, файл, запасной файл и оттенок, мигалка (высота и смещение вперёд от центра, м)
  const TYPES = {
    car: { n: 230, share: 0.82 }, bus: { n: 14, share: 0.05 }, marshrutka: { n: 14, share: 0.05 },
    trolleybus: { n: 14, share: 0.05 }, tram: { n: 8, share: 0.03 },
    fire: { n: 2, file: 'firetruck', fb: 'bus', tint: '#c81e1e', lamp: [3.15, 3.0] },
    ambulance: { n: 2, file: 'ambulance', fb: 'marshrutka', tint: '#f4f4f4', lamp: [2.95, 1.2] },
    police: { n: 2, file: 'police', fb: 'car', tint: '#eef3ff', lamp: [1.65, -0.45] },
  };
  const EMERGENCY = ['fire', 'ambulance', 'police', 'police', 'ambulance', 'fire']; // первые машины потока — спецслужбы, ездят всегда
  const PAINT = ['#d9d9d9', '#1d1d1f', '#8b9097', '#f5f5f5', '#7d1616', '#203f7c', '#3d5e3b', '#c8b38a'].map(c => Cesium.Color.fromCssColorString(c));
  const SURFACE = [['Дніпро', 'Лісова'], ['Видубичі', 'Славутич']]; // метро наверху: мост Метро, Южный мост и левый берег
  const pools = {}; // свободные модели по типам; нет файла — нет пула, вблизи такой тип не показывается
  let roads = null, trains = [], cars = [], samples = [], near = [], center = null, R = 0, nextNear = 0, pts = null, viewer = null, playing = false, cinematic = false, last = 0, shown = false;
  let has = null, make = null, posts = [], postsKey = '', blocksKey = '';
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // одинаковые пробки каждый запуск

  const key = (lon, lat) => lon.toFixed(5) + ',' + lat.toFixed(5); // как в tools/roads.js
  function line(coords, props = {}) { // позиции, накопленная длина, свойства дороги
    const P = coords.map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat, 0)), D = [0]; // колёса моделей на z=0
    for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Cesium.Cartesian3.distance(P[i - 1], P[i]));
    return { P, D, len: D[D.length - 1], hw: props.hw || '', ow: !!props.ow, ln: props.ln || 2, bridge: !!props.bridge, J: {}, jams: [], block: [] };
  }
  const tmp = new Cesium.Cartesian3(), fwd = new Cesium.Cartesian3(), up = new Cesium.Cartesian3(), left = new Cesium.Cartesian3(), off = new Cesium.Cartesian3(), lampPos = new Cesium.Cartesian3(), rot = new Cesium.Matrix3();
  let seg = 0; // отрезок последнего at()
  function at(l, s, out) {
    let a = 0, b = l.D.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (l.D[m] <= s) a = m; else b = m; }
    const t = (s - l.D[a]) / ((l.D[b] - l.D[a]) || 1); seg = a;
    return Cesium.Cartesian3.lerp(l.P[a], l.P[b], t, out);
  }
  // кадр машины на линии: tmp — позиция со сдвигом на полосу (o > 0 — вправо по ходу), fwd/left/up — оси
  function frameAt(l, s, dir, o) {
    const pos = at(l, s, tmp);
    Cesium.Cartesian3.subtract(l.P[seg + 1], l.P[seg], fwd); Cesium.Cartesian3.multiplyByScalar(fwd, dir, fwd);
    Cesium.Ellipsoid.WGS84.geodeticSurfaceNormal(pos, up);
    Cesium.Cartesian3.normalize(Cesium.Cartesian3.cross(up, fwd, left), left);
    Cesium.Cartesian3.cross(left, up, fwd);
    return Cesium.Cartesian3.add(pos, Cesium.Cartesian3.multiplyByScalar(left, -o, off), tmp);
  }
  // ставит модель носом по ходу движения (+X — вперёд, как у моделей с VelocityOrientationProperty)
  function place(m, l, s, dir, o) {
    const pos = frameAt(l, s, dir, o);
    Cesium.Matrix3.setColumn(rot, 0, fwd, rot); Cesium.Matrix3.setColumn(rot, 1, left, rot); Cesium.Matrix3.setColumn(rot, 2, up, rot);
    Cesium.Matrix4.fromRotationTranslation(rot, pos, m.modelMatrix);
    m.show = true;
  }
  const lampAt = (lp, out) => { // точка мигалки над последней поставленной моделью
    Cesium.Cartesian3.add(tmp, Cesium.Cartesian3.multiplyByScalar(up, lp[0], off), out);
    return Cesium.Cartesian3.add(out, Cesium.Cartesian3.multiplyByScalar(fwd, lp[1], off), out);
  };
  const release = c => { if (c.m) { c.m.show = false; pools[c.type].push(c.m); c.m = null; } };
  // полоса: на односторонней — любая из ln, на двусторонней — одна из ln/2 справа
  const lane = (l, i) => l.ow ? (i % l.ln - (l.ln - 1) / 2) * LANE : (0.5 + i % Math.max(1, l.ln >> 1)) * LANE;
  function setOn(c, l, s, dir) { c.l = l; c.s = s; c.dir = l.ow ? 1 : dir; c.o = lane(l, c.li); c.seg = -1; }

  async function loadModels() {
    has = n => fetch(`models/${n}.glb?v=0.6.0`, { method: 'HEAD' }).then(x => x.ok, () => false);
    make = (n, tint, blend = tint ? 0.55 : 0) => Cesium.Model.fromGltfAsync({ url: `models/${n}.glb?v=0.6.0`, minimumPixelSize: 12, maximumScale: 4, show: false,
      color: tint ? Cesium.Color.fromCssColorString(tint) : Cesium.Color.WHITE, colorBlendMode: Cesium.ColorBlendMode.MIX, colorBlendAmount: blend })
      .then(m => viewer.scene.primitives.add(m));
    await Promise.all(Object.entries(TYPES).map(async ([t, o]) => {
      let file = o.file || t, tint = null;
      if (!(await has(file))) { if (!o.fb || !(await has(o.fb))) return; file = o.fb; tint = o.tint; } // нет своей модели — перекрашенная соседняя
      pools[t] = await Promise.all(Array.from({ length: o.n }, () => make(file, tint, t === 'car' ? 0.5 : undefined))); // легковые красим в цвет машины
    }));
    if (await has('metro_car')) for (const t of trains) t.models = await Promise.all(Array.from({ length: 5 }, () => make('metro_car')));
  }

  const nearestOnRoad = (lon, lat, maxD) => { // ближайшая точка дороги (по образцам через 150 м — точнее не надо)
    const p = Cesium.Cartesian3.fromDegrees(lon, lat); let best = null, bd = maxD;
    for (const x of samples) { const d = Cesium.Cartesian3.distance(x.pos, p); if (d < bd) { bd = d; best = x; } }
    return best;
  };
  // затор у пожаров (700 м вокруг) и у блокпостов: на каждой линии — ближайшая точка
  function blocks(fires, mob) {
    const k = fires.map(f => f.lon + ',' + f.lat).join(';') + '|' + mob.map(u => u.lon + ',' + u.lat).join(';'); if (k === blocksKey) return; blocksKey = k;
    for (const l of roads) l.block = [];
    for (const f of fires.concat(mob)) {
      const fp = Cesium.Cartesian3.fromDegrees(f.lon, f.lat), best = new Map();
      for (const x of samples) { const d = Cesium.Cartesian3.distance(x.pos, fp); if (d < 700 && !(best.get(x.l) && best.get(x.l).d < d)) best.set(x.l, { d, s: x.s }); }
      for (const [l, b] of best) l.block.push(b.s);
    }
  }
  // блокпост / пункт ТЦК: две военные машины и полиция с мигалкой на обочине ближайшей дороги
  async function buildPosts(mob) {
    const k = mob.map(u => u.lon + ',' + u.lat).join(';'); if (k === postsKey || !make) return; postsKey = k;
    for (const p of posts) { for (const m of p.models) viewer.scene.primitives.remove(m); pts.remove(p.lamp); }
    posts = [];
    const mil = (await has('military_truck')) ? ['military_truck', null] : (await has('ad_technical')) ? ['ad_technical', null] : ['car', '#4b5a2e'];
    const pol = (await has('police')) ? ['police', null] : ['car', '#eef3ff'];
    for (const u of mob) {
      const x = nearestOnRoad(u.lon, u.lat, 400); if (!x) continue;
      const o = (x.l.ow ? x.l.ln / 2 : x.l.ln / 2 + 0.5) * LANE + 2.5, s = Math.min(x.l.len - 20, Math.max(20, x.s)); // обочина справа
      const models = await Promise.all([make(mil[0], mil[1]), make(mil[0], mil[1]), make(pol[0], pol[1])]);
      posts.push({ l: x.l, s, o, models, lamp: pts.add({ pixelSize: 7, disableDepthTestDistance: Number.POSITIVE_INFINITY, show: false }) });
    }
  }

  // 0..1: сколько машин в этот час (утренний и вечерний пик, ночью пусто, 00–05 комендантский час)
  function hourDensity(h) {
    if (h < 5) return 0.02;
    if (h < 7) return 0.02 + (h - 5) * 0.35;
    if (h < 10) return 1;
    if (h < 17) return 0.7;
    if (h < 20) return 1;
    if (h < 23) return 0.7 - (h - 20) * 0.2;
    return 0.1;
  }

  async function load() {
    const [r, m] = await Promise.all(['data/roads.geojson', 'data/metro.geojson'].map(u => fetch(u + '?v=0.6.0').then(x => x.json())));
    const nodes = new Map(); // узел → [линия, номер точки] — перекрёстки
    roads = r.features.map(f => {
      const c = f.geometry.coordinates, l = line(c, f.properties), every = l.bridge ? 600 : 2500; // на мостах пробки чаще
      l.jams = Array.from({ length: Math.ceil(l.len / every) }, () => rnd() * l.len);
      c.forEach(([lon, lat], v) => { const k = key(lon, lat); (nodes.get(k) || nodes.set(k, []).get(k)).push([l, v]); });
      return l;
    });
    for (const list of nodes.values()) if (list.length > 1) for (const [l, v] of list) l.J[v] = list.filter(x => x[0] !== l);
    // образцы для появления машин: на магистралях и мостах гуще — там и поток плотнее
    for (const l of roads) for (let s = 0, st = l.bridge || /motorway|trunk|primary/.test(l.hw) ? 40 : l.hw === 'secondary' ? 90 : 200; s < l.len; s += st) samples.push({ l, s, pos: at(l, s, new Cesium.Cartesian3()) });
    const station = n => m.features.find(f => f.geometry.type === 'Point' && f.properties.name === n);
    for (const [a, b] of SURFACE) {
      const sa = station(a), sb = station(b); if (!sa || !sb) continue;
      const ln = m.features.find(f => f.geometry.type === 'LineString' && f.properties.ref === sa.properties.ref); if (!ln) continue;
      const c = ln.geometry.coordinates, idx = p => c.findIndex(q => q[0] === p[0] && q[1] === p[1]);
      const i = idx(sa.geometry.coordinates), j = idx(sb.geometry.coordinates); if (i < 0 || j < 0) continue;
      const l = line(c.slice(Math.min(i, j), Math.max(i, j) + 1)), color = Cesium.Color.fromCssColorString(ln.properties.colour);
      for (let k = 0; k < 4; k++) trains.push({ l, s: k * l.len / 4, dir: k % 2 ? -1 : 1, color, pts: [] });
    }
    pts = new Cesium.PointPrimitiveCollection(); pts.show = false;
    const scale = new Cesium.NearFarScalar(800, 1.4, MAX_H, 0.7), flow = Object.entries(TYPES).filter(([, o]) => o.share);
    for (let i = 0; i < MAX_CARS; i++) {
      const sm = samples[Math.floor(rnd() * samples.length)];
      let x = rnd(); const type = EMERGENCY[i] || (flow.find(([, o]) => (x -= o.share) < 0) || ['car'])[0];
      const c = { type, m: null, li: Math.floor(rnd() * 4), v: (type === 'car' ? 0.75 : 0.55) + rnd() * 0.5,
        paint: PAINT[i % PAINT.length], siren: !!EMERGENCY[i], sirenUntil: 0,
        p: pts.add({ pixelSize: 4, scaleByDistance: scale, disableDepthTestDistance: Number.POSITIVE_INFINITY, show: false }),
        lamp: EMERGENCY[i] ? pts.add({ pixelSize: 7, disableDepthTestDistance: Number.POSITIVE_INFINITY, show: false }) : null };
      setOn(c, sm.l, sm.s, rnd() < 0.5 ? 1 : -1); cars.push(c);
    }
    for (const t of trains) for (let k = 0; k < 5; k++) t.pts.push(pts.add({ pixelSize: 5, color: t.color, scaleByDistance: scale, disableDepthTestDistance: Number.POSITIVE_INFINITY }));
    viewer.scene.primitives.add(pts);
  }

  // перекрёсток в точке v: свернуть на другую дорогу (с учётом одностороннего движения); false — некуда
  function turn(c, v) {
    const opts = []; for (const [l2, v2] of c.l.J[v] || []) { if (v2 < l2.P.length - 1) opts.push([l2, v2, 1]); if (v2 > 0 && !l2.ow) opts.push([l2, v2, -1]); }
    if (!opts.length) return false;
    const [l2, v2, d2] = opts[Math.floor(Math.random() * opts.length)]; setOn(c, l2, l2.D[v2] + d2 * 0.01, d2); return true;
  }
  function respawn(c) {
    const sm = near[Math.floor(Math.random() * near.length)];
    setOn(c, sm.l, Math.min(sm.l.len, sm.s + Math.random() * 150), Math.random() < 0.5 ? 1 : -1); // разброс, чтобы не появлялись стопкой
  }

  const DAY = Cesium.Color.fromCssColorString('#e6e8ea'), HEAD = Cesium.Color.fromCssColorString('#fff6d8'), STOP = Cesium.Color.fromCssColorString('#ff3a2a');
  const BLUE = Cesium.Color.fromCssColorString('#2f6bff'), RED = Cesium.Color.fromCssColorString('#ff2a2a');
  function hideAll() {
    pts.show = shown = false; cars.forEach(release);
    trains.forEach(t => t.models && t.models.forEach(m => { m.show = false; }));
    posts.forEach(p => p.models.forEach(m => { m.show = false; }));
  }
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!pts) return;
    const game = window.kyivGame, G = game && game.G, cg = viewer.camera.positionCartographic;
    if (!(playing && !cinematic && G && cg.height < MAX_H)) { if (shown) { hideAll(); viewer.scene.requestRender(); } last = 0; return; }
    const mob = (G.cityAD || []).filter(u => u.t === 'checkpoint' || u.t === 'tcc');
    blocks(G.fires || [], mob); buildPosts(mob);
    const close = cg.height < CLOSE_H, reassign = ts > nextNear;
    if (reassign) { // машины держатся вокруг камеры: уехавшие из кадра появляются на ближних дорогах
      nextNear = ts + 500;
      const cv = viewer.scene.canvas; // центр кадра (камера смотрит наклонно), иначе — точка под камерой
      center = viewer.camera.pickEllipsoid(new Cesium.Cartesian2(cv.clientWidth / 2, cv.clientHeight / 2)) || Cesium.Cartesian3.fromRadians(cg.longitude, cg.latitude, 0);
      R = Math.max(800, Math.min(15000, cg.height * 2.5));
      near = samples.filter(x => Cesium.Cartesian3.distance(x.pos, center) < R);
    }
    const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    const h = game.hour ?? 12, night = h < 6 || h >= 21, dens = hourDensity(h), tr = Math.max(0, Math.min(100, G.transit ?? 60)) / 100;
    // вблизи машин столько, сколько моделей в пулах — каждая видимая машина и каждая пробка из моделей
    const active = Math.round((close ? 280 : MAX_CARS) * dens * (0.75 + 0.25 * (1 - tr))) + EMERGENCY.length; // плохой транспорт — больше машин
    const jam = Math.min(0.95, (1.2 - tr) * dens), speed = 14 * VIS_SPEED * (0.35 + 0.65 * tr), blink = Math.floor(ts / 180) % 2;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (i >= active) { c.p.show = false; if (c.lamp) c.lamp.show = false; release(c); continue; }
      if (c.lamp && ts > c.sirenUntil) { c.siren = Math.random() < 0.7; c.sirenUntil = ts + 15000 + Math.random() * 25000; } // вызов то есть, то нет
      let slow = 1;
      if (!c.siren) { // с мигалкой пробки объезжают
        for (const j of c.l.jams) { const d = (c.s - j) / 250; slow = Math.min(slow, 1 - jam * Math.exp(-d * d)); }
        for (const j of c.l.block) { const d = (c.s - j) / 300; slow = Math.min(slow, 1 - 0.9 * Math.exp(-d * d)); } // оцепление, блокпост
      }
      c.s += c.dir * speed * c.v * slow * (c.siren ? 1.5 : 1) * dt; // у пробки машины тормозят и собираются в скопления
      if (c.s < 0 || c.s > c.l.len) { // конец дороги: свернуть, развернуться или (тупик односторонней) появиться в другом месте
        const v = c.s < 0 ? 0 : c.l.P.length - 1;
        if (!turn(c, v)) { if (!c.l.ow) { c.dir = -c.dir; c.s = Math.max(0, Math.min(c.l.len, c.s)); } else if (near.length) respawn(c); else c.s = 0; }
      }
      at(c.l, c.s, tmp);
      if (c.seg >= 0 && seg !== c.seg && Math.random() < 0.35) { const sg = seg; if (!turn(c, c.dir > 0 ? sg : c.seg)) c.seg = sg; } else c.seg = seg;
      const pos = close || !near.length ? frameAt(c.l, c.s, c.dir, c.o) : at(c.l, c.s, tmp);
      if (near.length && Cesium.Cartesian3.distance(pos, center) > R * 1.1) respawn(c);
      if (close && !c.m && pools[c.type] && pools[c.type].length) { c.m = pools[c.type].pop(); if (c.type === 'car') c.m.color = c.paint; }
      if (!close) release(c);
      if (c.m) place(c.m, c.l, c.s, c.dir, c.o);
      c.p.position = tmp;
      c.p.color = c.lamp && c.siren ? (blink ? BLUE : RED) : night ? (c.dir > 0 ? HEAD : STOP) : DAY;
      c.p.show = !close; // вблизи машина без модели (пул кончился) не рисуется
      if (c.lamp) { c.lamp.show = close && !!c.m && c.siren; if (c.lamp.show) { c.lamp.color = blink ? BLUE : RED; c.lamp.position = lampAt(TYPES[c.type].lamp, lampPos); } }
    }
    for (const p of posts) { // блокпосты видны только вблизи
      p.models.forEach((m, k) => { if (close) place(m, p.l, Math.min(p.l.len, p.s + k * 9), 1, p.o); else m.show = false; });
      p.lamp.show = close; if (close) { p.lamp.color = blink ? RED : BLUE; p.lamp.position = lampAt(TYPES.police.lamp, lampPos); }
    }
    const metro = h >= 5.5; // ночью метро стоит
    for (const t of trains) {
      t.s += t.dir * 16 * VIS_SPEED * dt;
      if (t.s < 0 || t.s > t.l.len) { t.dir = -t.dir; t.s = Math.max(0, Math.min(t.l.len, t.s)); }
      t.pts.forEach((p, k) => {
        const s = Math.max(0, Math.min(t.l.len, t.s - t.dir * k * 20)), m = close && t.models && t.models[k];
        if (t.models && !m) t.models[k].show = false;
        p.show = metro && !m; if (m) { if (metro) place(m, t.l, s, t.dir, 0); else m.show = false; } else if (metro) p.position = at(t.l, s, tmp);
      });
    }
    pts.show = shown = true;
    viewer.scene.requestRender();
  }

  const wait = setInterval(() => {
    if (!window.kyivViewer || !window.Cesium) return;
    clearInterval(wait); viewer = window.kyivViewer;
    load().then(() => { requestAnimationFrame(frame); return loadModels(); }).catch(e => console.warn('traffic:', e.message));
  }, 300);
  window.addEventListener('kyiv:start', () => { playing = true; });
  window.addEventListener('kyiv:menu', () => { playing = false; });
  window.addEventListener('kyiv:cinematic', e => { cinematic = !!e.detail; });
})();
