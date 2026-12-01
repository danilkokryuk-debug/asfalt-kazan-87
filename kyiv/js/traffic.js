// Живой город: машины на главных дорогах (data/roads.geojson) и поезда метро на наземных участках.
// Плотность и скорость — от транспорта (G.transit) и времени суток; в комендантский час почти пусто, во время атаки — никого.
// Камера ниже 3 км — всё движение из 3D-моделей (models/*.glb, загружены заранее, берутся из пула), выше — дешёвые точки.
// Пожарные, скорые и полиция с мигалками едут быстрее и не стоят в пробках.
// Карта рисует по запросу, поэтому анимируем (и просим кадр) только когда камера ниже 12 км.
(function () {
  'use strict';
  const MAX_CARS = 550, MAX_H = 12000, CLOSE_H = 3000, VIS_SPEED = 8; // машины едут ×8, иначе с высоты движения не видно
  // тип: моделей в пуле, доля в потоке, файл, запасной файл и оттенок, высота мигалки
  const TYPES = {
    car: { n: 120, share: 0.82 }, bus: { n: 8, share: 0.05 }, marshrutka: { n: 8, share: 0.05 },
    trolleybus: { n: 6, share: 0.05 }, tram: { n: 4, share: 0.03 },
    fire: { n: 2, file: 'firetruck', fb: 'bus', tint: '#c81e1e', lamp: 3.6 },
    ambulance: { n: 2, file: 'ambulance', fb: 'marshrutka', tint: '#f4f4f4', lamp: 3 },
    police: { n: 2, file: 'police', fb: 'car', tint: '#eef3ff', lamp: 1.9 },
  };
  const EMERGENCY = ['fire', 'ambulance', 'police', 'police', 'ambulance', 'fire']; // первые машины потока — спецслужбы, ездят всегда
  const PAINT = ['#d9d9d9', '#1d1d1f', '#8b9097', '#f5f5f5', '#7d1616', '#203f7c', '#3d5e3b', '#c8b38a'].map(c => Cesium.Color.fromCssColorString(c));
  const SURFACE = [['Дніпро', 'Лісова'], ['Видубичі', 'Славутич']]; // метро наверху: мост Метро, Южный мост и левый берег
  const pools = {}; // свободные модели по типам; нет файла — нет пула, вблизи такой тип не показывается
  let roads = null, trains = [], cars = [], samples = [], near = [], center = null, R = 0, nextNear = 0, pts = null, viewer = null, playing = false, cinematic = false, last = 0, shown = false;
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // одинаковые пробки каждый запуск

  function line(coords) { // позиции и накопленная длина
    const P = coords.map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat, 0)), D = [0]; // колёса моделей на z=0
    for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Cesium.Cartesian3.distance(P[i - 1], P[i]));
    return { P, D, len: D[D.length - 1] };
  }
  const tmp = new Cesium.Cartesian3(), fwd = new Cesium.Cartesian3(), up = new Cesium.Cartesian3(), left = new Cesium.Cartesian3(), rot = new Cesium.Matrix3();
  let seg = 0; // отрезок последнего at() — для направления модели
  function at(l, s, out) {
    let a = 0, b = l.D.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (l.D[m] <= s) a = m; else b = m; }
    const t = (s - l.D[a]) / ((l.D[b] - l.D[a]) || 1); seg = a;
    return Cesium.Cartesian3.lerp(l.P[a], l.P[b], t, out);
  }

  // ставит модель на линию носом по ходу движения (+X — вперёд, как у моделей с VelocityOrientationProperty)
  function place(m, l, s, dir) {
    const pos = at(l, s, tmp);
    Cesium.Cartesian3.subtract(l.P[seg + 1], l.P[seg], fwd); Cesium.Cartesian3.multiplyByScalar(fwd, dir, fwd);
    Cesium.Ellipsoid.WGS84.geodeticSurfaceNormal(pos, up);
    Cesium.Cartesian3.normalize(Cesium.Cartesian3.cross(up, fwd, left), left);
    Cesium.Cartesian3.cross(left, up, fwd);
    Cesium.Matrix3.setColumn(rot, 0, fwd, rot); Cesium.Matrix3.setColumn(rot, 1, left, rot); Cesium.Matrix3.setColumn(rot, 2, up, rot);
    Cesium.Matrix4.fromRotationTranslation(rot, pos, m.modelMatrix);
    m.show = true;
  }
  const release = c => { if (c.m) { c.m.show = false; pools[c.type].push(c.m); c.m = null; } };

  async function loadModels() {
    const has = n => fetch(`models/${n}.glb?v=0.6.0`, { method: 'HEAD' }).then(x => x.ok, () => false);
    const make = (n, tint, blend = tint ? 0.55 : 0) => Cesium.Model.fromGltfAsync({ url: `models/${n}.glb?v=0.6.0`, minimumPixelSize: 10, maximumScale: 20, show: false,
      color: tint ? Cesium.Color.fromCssColorString(tint) : Cesium.Color.WHITE, colorBlendMode: Cesium.ColorBlendMode.MIX, colorBlendAmount: blend })
      .then(m => viewer.scene.primitives.add(m));
    await Promise.all(Object.entries(TYPES).map(async ([t, o]) => {
      let file = o.file || t, tint = null;
      if (!(await has(file))) { if (!o.fb || !(await has(o.fb))) return; file = o.fb; tint = o.tint; } // нет своей модели — перекрашенная соседняя
      pools[t] = await Promise.all(Array.from({ length: o.n }, () => make(file, tint, t === 'car' ? 0.5 : undefined))); // легковые красим в цвет машины
    }));
    if (await has('metro_car')) for (const t of trains) t.models = await Promise.all(Array.from({ length: 5 }, () => make('metro_car')));
  }

  // пробки у пожаров: на каждой линии — ближайшая к пожару точка в пределах 700 м
  let firesKey = '';
  function fireJams(fires) {
    const key = fires.map(f => f.lon + ',' + f.lat).join(';'); if (key === firesKey) return; firesKey = key;
    for (const l of roads) l.fire = [];
    for (const f of fires) {
      const fp = Cesium.Cartesian3.fromDegrees(f.lon, f.lat), best = new Map();
      for (const x of samples) { const d = Cesium.Cartesian3.distance(x.pos, fp); if (d < 700 && !(best.get(x.l) && best.get(x.l).d < d)) best.set(x.l, { d, s: x.s }); }
      for (const [l, b] of best) l.fire.push(b.s);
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
    const [r, m] = await Promise.all(['data/roads.geojson', 'data/metro.geojson'].map(u => fetch(u).then(x => x.json())));
    roads = r.features.map(f => { // на мостах пробки чаще
      const l = line(f.geometry.coordinates), every = /міст/i.test(f.properties.name) ? 1000 : 3000;
      l.jams = Array.from({ length: Math.ceil(l.len / every) }, () => rnd() * l.len); l.fire = []; return l;
    });
    for (const l of roads) for (let s = 0; s < l.len; s += 150) samples.push({ l, s, pos: at(l, s, new Cesium.Cartesian3()) });
    const station = n => m.features.find(f => f.geometry.type === 'Point' && f.properties.name === n);
    for (const [a, b] of SURFACE) {
      const sa = station(a), sb = station(b); if (!sa || !sb) continue;
      const ln = m.features.find(f => f.geometry.type === 'LineString' && f.properties.ref === sa.properties.ref); if (!ln) continue;
      const c = ln.geometry.coordinates, idx = p => c.findIndex(q => q[0] === p[0] && q[1] === p[1]);
      const i = idx(sa.geometry.coordinates), j = idx(sb.geometry.coordinates); if (i < 0 || j < 0) continue;
      const l = line(c.slice(Math.min(i, j), Math.max(i, j) + 1)), color = Cesium.Color.fromCssColorString(ln.properties.colour);
      for (let k = 0; k < 2; k++) trains.push({ l, s: k * l.len / 2, dir: k ? -1 : 1, color, pts: [] });
    }
    pts = new Cesium.PointPrimitiveCollection(); pts.show = false;
    const scale = new Cesium.NearFarScalar(800, 1.4, MAX_H, 0.7), flow = Object.entries(TYPES).filter(([, o]) => o.share);
    for (let i = 0; i < MAX_CARS; i++) {
      const sm = samples[Math.floor(rnd() * samples.length)];
      let x = rnd(); const type = EMERGENCY[i] || (flow.find(([, o]) => (x -= o.share) < 0) || ['car'])[0];
      cars.push({ l: sm.l, s: sm.s, dir: rnd() < 0.5 ? 1 : -1, v: (type === 'car' ? 0.75 : 0.55) + rnd() * 0.5, type, m: null,
        paint: PAINT[i % PAINT.length], siren: !!EMERGENCY[i], sirenUntil: 0,
        p: pts.add({ pixelSize: 4, scaleByDistance: scale, disableDepthTestDistance: Number.POSITIVE_INFINITY, show: false }),
        lamp: EMERGENCY[i] ? pts.add({ pixelSize: 7, disableDepthTestDistance: Number.POSITIVE_INFINITY, show: false }) : null });
    }
    for (const t of trains) for (let k = 0; k < 5; k++) t.pts.push(pts.add({ pixelSize: 5, color: t.color, scaleByDistance: scale, disableDepthTestDistance: Number.POSITIVE_INFINITY }));
    viewer.scene.primitives.add(pts);
  }

  const DAY = Cesium.Color.fromCssColorString('#e6e8ea'), HEAD = Cesium.Color.fromCssColorString('#fff6d8'), STOP = Cesium.Color.fromCssColorString('#ff3a2a');
  const BLUE = Cesium.Color.fromCssColorString('#2f6bff'), RED = Cesium.Color.fromCssColorString('#ff2a2a');
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!pts) return;
    const game = window.kyivGame, G = game && game.G, cg = viewer.camera.positionCartographic;
    const on = playing && !cinematic && G && cg.height < MAX_H;
    if (!on) {
      if (shown) { pts.show = shown = false; cars.forEach(release); trains.forEach(t => t.models && t.models.forEach(m => { m.show = false; })); viewer.scene.requestRender(); }
      last = 0; return;
    }
    fireJams(G.fires || []);
    const close = cg.height < CLOSE_H, reassign = ts > nextNear;
    if (reassign) { // машины держатся вокруг камеры: уехавшие из кадра появляются на ближних дорогах
      nextNear = ts + 500;
      const cv = viewer.scene.canvas; // центр кадра (камера смотрит наклонно), иначе — точка под камерой
      center = viewer.camera.pickEllipsoid(new Cesium.Cartesian2(cv.clientWidth / 2, cv.clientHeight / 2)) || Cesium.Cartesian3.fromRadians(cg.longitude, cg.latitude, 0);
      R = Math.max(500, Math.min(15000, cg.height * 1.5));
      near = samples.filter(x => Cesium.Cartesian3.distance(x.pos, center) < R);
    }
    const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    const h = game.hour ?? 12, night = h < 6 || h >= 21, dens = hourDensity(h), tr = Math.max(0, Math.min(100, G.transit ?? 60)) / 100;
    // вблизи машин столько, сколько моделей в пулах — каждая видимая машина и каждая пробка из моделей
    const active = Math.round((close ? 150 : MAX_CARS) * dens * (0.75 + 0.25 * (1 - tr))) + EMERGENCY.length; // плохой транспорт — больше машин
    const jam = Math.min(0.95, (1.2 - tr) * dens), speed = 14 * VIS_SPEED * (0.35 + 0.65 * tr), blink = Math.floor(ts / 180) % 2;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (i >= active) { c.p.show = false; release(c); continue; }
      if (c.lamp && ts > c.sirenUntil) { c.siren = Math.random() < 0.7; c.sirenUntil = ts + 15000 + Math.random() * 25000; } // вызов то есть, то нет
      let slow = 1;
      if (!c.siren) { // с мигалкой пробки объезжают
        for (const j of c.l.jams) { const d = (c.s - j) / 250; slow = Math.min(slow, 1 - jam * Math.exp(-d * d)); }
        for (const j of c.l.fire) { const d = (c.s - j) / 400; slow = Math.min(slow, 1 - 0.92 * Math.exp(-d * d)); } // оцепление у пожара
      }
      c.s += c.dir * speed * c.v * slow * (c.siren ? 1.5 : 1) * dt; // у пробки машины тормозят и собираются в скопления
      if (c.s < 0 || c.s > c.l.len) { c.dir = -c.dir; c.s = Math.max(0, Math.min(c.l.len, c.s)); }
      c.p.position = at(c.l, c.s, tmp);
      if (near.length && Cesium.Cartesian3.distance(tmp, center) > R * 1.1) {
        const sm = near[Math.floor(Math.random() * near.length)]; c.l = sm.l; c.s = Math.min(sm.l.len, sm.s + Math.random() * 150); c.p.position = at(c.l, c.s, tmp); // разброс, чтобы не появлялись стопкой
      }
      if (close && !c.m && pools[c.type] && pools[c.type].length) { c.m = pools[c.type].pop(); if (c.type === 'car') c.m.color = c.paint; }
      if (!close) release(c);
      if (c.m) place(c.m, c.l, c.s, c.dir);
      c.p.color = c.lamp && c.siren ? (blink ? BLUE : RED) : night ? (c.dir > 0 ? HEAD : STOP) : DAY;
      c.p.show = !close; // вблизи машина без модели (пул кончился) не рисуется
      if (c.lamp) {
        c.lamp.show = close && !!c.m && c.siren;
        if (c.lamp.show) { c.lamp.color = blink ? BLUE : RED; c.lamp.position = Cesium.Cartesian3.add(c.p.position, Cesium.Cartesian3.multiplyByScalar(up, TYPES[c.type].lamp, fwd), fwd); }
      }
    }
    const metro = h >= 5.5; // ночью метро стоит
    for (const t of trains) {
      t.s += t.dir * 16 * VIS_SPEED * dt;
      if (t.s < 0 || t.s > t.l.len) { t.dir = -t.dir; t.s = Math.max(0, Math.min(t.l.len, t.s)); }
      t.pts.forEach((p, k) => {
        const s = Math.max(0, Math.min(t.l.len, t.s - t.dir * k * 20)), m = close && t.models && t.models[k];
        if (t.models && !m) t.models[k].show = false;
        p.show = metro && !m; if (m) { if (metro) place(m, t.l, s, t.dir); else m.show = false; } else if (metro) p.position = at(t.l, s, tmp);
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
