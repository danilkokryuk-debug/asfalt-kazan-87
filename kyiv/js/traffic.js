// Живой город: машины на главных дорогах (data/roads.geojson) и поезда метро на наземных участках.
// Плотность и скорость — от транспорта (G.transit) и времени суток; в комендантский час почти пусто, во время атаки — никого.
// Карта рисует по запросу, поэтому анимируем (и просим кадр) только когда камера ниже 12 км.
(function () {
  'use strict';
  const MAX_CARS = 550, MAX_H = 12000, VIS_SPEED = 8; // машины едут ×8, иначе с высоты движения не видно
  const SURFACE = [['Дніпро', 'Лісова'], ['Видубичі', 'Славутич']]; // метро наверху: мост Метро, Южный мост и левый берег
  let roads = null, trains = [], cars = [], samples = [], near = [], center = null, R = 0, nextNear = 0, pts = null, viewer = null, playing = false, cinematic = false, last = 0, shown = false;
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // одинаковые пробки каждый запуск

  function line(coords) { // позиции и накопленная длина
    const P = coords.map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat, 3)), D = [0];
    for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Cesium.Cartesian3.distance(P[i - 1], P[i]));
    return { P, D, len: D[D.length - 1] };
  }
  const tmp = new Cesium.Cartesian3();
  function at(l, s, out) {
    let a = 0, b = l.D.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (l.D[m] <= s) a = m; else b = m; }
    const t = (s - l.D[a]) / ((l.D[b] - l.D[a]) || 1);
    return Cesium.Cartesian3.lerp(l.P[a], l.P[b], t, out);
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
    roads = r.features.map(f => { const l = line(f.geometry.coordinates); l.jams = Array.from({ length: Math.ceil(l.len / 3000) }, () => rnd() * l.len); return l; });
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
    const near = new Cesium.NearFarScalar(800, 1.4, MAX_H, 0.7);
    for (let i = 0; i < MAX_CARS; i++) {
      const sm = samples[Math.floor(rnd() * samples.length)];
      cars.push({ l: sm.l, s: sm.s, dir: rnd() < 0.5 ? 1 : -1, v: 0.7 + rnd() * 0.6,
        p: pts.add({ pixelSize: 4, scaleByDistance: near, disableDepthTestDistance: Number.POSITIVE_INFINITY, show: false }) });
    }
    for (const t of trains) for (let k = 0; k < 6; k++) t.pts.push(pts.add({ pixelSize: 5, color: t.color, scaleByDistance: near, disableDepthTestDistance: Number.POSITIVE_INFINITY }));
    viewer.scene.primitives.add(pts);
  }

  const DAY = Cesium.Color.fromCssColorString('#e6e8ea'), HEAD = Cesium.Color.fromCssColorString('#fff6d8'), STOP = Cesium.Color.fromCssColorString('#ff3a2a');
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!pts) return;
    const game = window.kyivGame, G = game && game.G;
    const on = playing && !cinematic && G && viewer.camera.positionCartographic.height < MAX_H;
    if (!on) { if (shown) { pts.show = shown = false; viewer.scene.requestRender(); } last = 0; return; }
    if (ts > nextNear) { // машины держатся вокруг камеры: уехавшие из кадра появляются на ближних дорогах
      nextNear = ts + 500; const cg = viewer.camera.positionCartographic;
      const cv = viewer.scene.canvas; // центр кадра (камера смотрит наклонно), иначе — точка под камерой
      center = viewer.camera.pickEllipsoid(new Cesium.Cartesian2(cv.clientWidth / 2, cv.clientHeight / 2)) || Cesium.Cartesian3.fromRadians(cg.longitude, cg.latitude, 0);
      R = Math.max(1200, Math.min(15000, cg.height));
      near = samples.filter(x => Cesium.Cartesian3.distance(x.pos, center) < R);
    }
    const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    const h = game.hour ?? 12, night = h < 6 || h >= 21, dens = hourDensity(h), tr = Math.max(0, Math.min(100, G.transit ?? 60)) / 100;
    const active = Math.round(MAX_CARS * dens * (0.75 + 0.25 * (1 - tr))); // плохой транспорт — больше машин
    const jam = Math.min(0.95, (1.2 - tr) * dens), speed = 14 * VIS_SPEED * (0.35 + 0.65 * tr);
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (i >= active) { c.p.show = false; continue; }
      let slow = 1; for (const j of c.l.jams) { const d = (c.s - j) / 250; slow = Math.min(slow, 1 - jam * Math.exp(-d * d)); }
      c.s += c.dir * speed * c.v * slow * dt; // у пробки машины тормозят и собираются в скопления
      if (c.s < 0 || c.s > c.l.len) { c.dir = -c.dir; c.s = Math.max(0, Math.min(c.l.len, c.s)); }
      c.p.position = at(c.l, c.s, tmp);
      if (near.length && Cesium.Cartesian3.distance(tmp, center) > R * 1.1) {
        const sm = near[Math.floor(Math.random() * near.length)]; c.l = sm.l; c.s = sm.s; c.p.position = sm.pos;
      }
      c.p.color = night ? (c.dir > 0 ? HEAD : STOP) : DAY;
      c.p.show = true;
    }
    const metro = h >= 5.5; // ночью метро стоит
    for (const t of trains) {
      t.s += t.dir * 16 * VIS_SPEED * dt;
      if (t.s < 0 || t.s > t.l.len) { t.dir = -t.dir; t.s = Math.max(0, Math.min(t.l.len, t.s)); }
      t.pts.forEach((p, k) => { p.show = metro; if (metro) p.position = at(t.l, Math.max(0, Math.min(t.l.len, t.s - t.dir * k * 22)), tmp); });
    }
    pts.show = shown = true;
    viewer.scene.requestRender();
  }

  const wait = setInterval(() => {
    if (!window.kyivViewer || !window.Cesium) return;
    clearInterval(wait); viewer = window.kyivViewer;
    load().then(() => requestAnimationFrame(frame)).catch(e => console.warn('traffic:', e.message));
  }, 300);
  window.addEventListener('kyiv:start', () => { playing = true; });
  window.addEventListener('kyiv:menu', () => { playing = false; });
  window.addEventListener('kyiv:cinematic', e => { cinematic = !!e.detail; });
})();
