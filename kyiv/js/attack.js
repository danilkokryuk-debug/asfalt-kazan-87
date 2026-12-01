// Симуляция атаки на карте: камера летит к направлению угрозы, дроны и ракеты (модели из Blender) летят к целям,
// ПВО сбивает часть (вспышка, обломки падают), остальные попадают (взрыв, дым). Возвращает итог: запущено/сбито/попаданий.
(function () {
  'use strict';
  const C = () => window.Cesium;
  const CENTER = { lon: 30.523, lat: 50.45 };
  const MODEL = { drones: 'models/shahed.glb', cruise: 'models/cruise.glb', ballistic: 'models/ballistic.glb' };
  // приблизительные публичные точки: крупные ТЭЦ и мосты — для ударов по энергетике и мостам
  const ENERGY = [[30.585, 50.392], [30.666, 50.531], [30.629, 50.445]];
  const BRIDGES = [[30.603, 50.394], [30.556, 50.485], [30.561, 50.443]];
  const P_HIT = { drones: 0.88, cruise: 0.8, ballistic: 0.5 }; // шанс перехвата при обычной ПВО
  const FROM = { drones: [0, 30, 80, 160, 200], cruise: [110, 150, 190, 330], ballistic: [40, 70, 150] }; // азимуты подлёта
  const DEFAULT = { strike: { drones: 25, cruise: 4 }, energy: { drones: 30, cruise: 10, ballistic: 4 }, heat: { drones: 20, cruise: 8, ballistic: 4 }, bridge: { drones: 12, ballistic: 6 } };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function offset(lon, lat, bearing, km) { // равнопромежуточное смещение — на 150 км точности хватает
    const b = bearing * Math.PI / 180;
    return [lon + km * Math.sin(b) / (111.32 * Math.cos(lat * Math.PI / 180)), lat + km * Math.cos(b) / 110.57];
  }
  let flash; // спрайт вспышки рисуем один раз
  function flashImage() {
    if (flash) return flash;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,230,1)'); r.addColorStop(0.25, 'rgba(255,200,80,.95)'); r.addColorStop(0.6, 'rgba(255,90,20,.5)'); r.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return (flash = c.toDataURL());
  }
  let smoke;
  function smokeImage() {
    if (smoke) return smoke;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(70,70,70,.8)'); r.addColorStop(1, 'rgba(70,70,70,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return (smoke = c.toDataURL());
  }

  function counts(ev) {
    const a = ev.attack || DEFAULT[ev.kind] || DEFAULT.strike;
    return { drones: a.drones || 0, cruise: a.cruise || 0, ballistic: a.ballistic || 0 };
  }

  // Без карты/анимации — только расчёт итога теми же вероятностями
  function resolveOnly(real, ad) {
    const s = { launched: real, total: 0, shot: 0, hits: 0 };
    for (const k in real) {
      const p = Math.min(0.97, P_HIT[k] * ad);
      const shot = Math.round(real[k] * p * rnd(0.92, 1.05));
      s.total += real[k]; s.shot += Math.min(real[k], shot);
    }
    s.hits = s.total - s.shot;
    return s;
  }

  function play(ev, opt = {}) {
    const real = counts(ev), ad = opt.ad || 1;
    const viewer = window.kyivViewer;
    if (!opt.cinematic || !viewer || !C()) return Promise.resolve(resolveOnly(real, ad));
    const Cs = C(), game = window.kyivGame;
    const total = real.drones + real.cruise + real.ballistic;
    const scale = Math.min(1, 26 / Math.max(1, total));
    const vis = {}; for (const k in real) vis[k] = real[k] ? Math.max(1, Math.round(real[k] * scale)) : 0;

    const start = Cs.JulianDate.now(), at = s => Cs.JulianDate.addSeconds(start, s, new Cs.JulianDate());
    const added = [], timers = [];
    const add = e => { const x = viewer.entities.add(e); added.push(x); return x; };
    const pos = (lon, lat, h) => Cs.Cartesian3.fromDegrees(lon, lat, h);
    const shotVis = { drones: 0, cruise: 0, ballistic: 0 };
    let end = 0;

    // точки ПВО — кольцо вокруг города
    const AD = [0, 60, 120, 180, 240, 300].map(b => offset(CENTER.lon, CENTER.lat, b, 13));

    function explosion(p, t0, big) {
      add({ position: p, availability: new Cs.TimeIntervalCollection([new Cs.TimeInterval({ start: at(t0), stop: at(t0 + (big ? 2.2 : 1.2)) })]),
        billboard: { image: flashImage(), disableDepthTestDistance: Number.POSITIVE_INFINITY,
          scale: new Cs.CallbackProperty(time => { const k = Cs.JulianDate.secondsDifference(time, at(t0)) / (big ? 2.2 : 1.2); return (big ? 2.6 : 1.4) * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) + 0.1; }, false) } });
      timers.push([t0, () => game && game.boom(big ? 1 : 0.35)]);
      if (big) for (let i = 0; i < 5; i++) {
        const c = Cs.Cartographic.fromCartesian(p), t1 = t0 + 0.4 + i * 0.5;
        add({ availability: new Cs.TimeIntervalCollection([new Cs.TimeInterval({ start: at(t1), stop: at(t1 + 9) })]),
          position: new Cs.CallbackProperty(time => { const s = Cs.JulianDate.secondsDifference(time, at(t1)); return Cs.Cartesian3.fromRadians(c.longitude, c.latitude, 60 + s * 70); }, false),
          billboard: { image: smokeImage(), disableDepthTestDistance: Number.POSITIVE_INFINITY,
            scale: new Cs.CallbackProperty(time => 1.2 + Cs.JulianDate.secondsDifference(time, at(t1)) * 0.35, false),
            color: new Cs.CallbackProperty(time => Cs.Color.WHITE.withAlpha(Math.max(0, 0.9 - Cs.JulianDate.secondsDifference(time, at(t1)) / 9)), false) } });
      }
    }

    function launch(kind, i) {
      const bearing = pick(FROM[kind]) + rnd(-12, 12);
      const dist = { drones: 70, cruise: 95, ballistic: 160 }[kind];
      const [lon0, lat0] = offset(CENTER.lon, CENTER.lat, bearing, dist);
      const tgt = ev.kind === 'bridge' && kind !== 'drones' ? pick(BRIDGES)
        : (ev.kind === 'energy' || ev.kind === 'heat') && Math.random() < 0.6 ? pick(ENERGY)
          : offset(CENTER.lon, CENTER.lat, rnd(0, 360), rnd(0.5, 7));
      const dur = { drones: rnd(22, 30), cruise: rnd(12, 16), ballistic: rnd(7, 9) }[kind];
      const t0 = { drones: rnd(0, 8), cruise: rnd(2, 8), ballistic: rnd(6, 12) }[kind] + i * 0.15;
      const path = new Cs.SampledPositionProperty();
      path.setInterpolationOptions({ interpolationDegree: 2, interpolationAlgorithm: Cs.LagrangePolynomialApproximation });
      const N = 24, wob = rnd(-1, 1);
      const at01 = s => { // точка траектории в доле s
        const lon = lon0 + (tgt[0] - lon0) * s, lat = lat0 + (tgt[1] - lat0) * s;
        if (kind === 'ballistic') return pos(lon, lat, 70000 * 4 * s * (1 - s) * (1 - s * 0.15) + 50);
        const zig = Math.sin(s * Math.PI * (kind === 'drones' ? 3 : 2)) * 0.06 * wob * (1 - s);
        return pos(lon + zig, lat + zig * 0.5, (kind === 'drones' ? 700 : 350) * (1 - s * s) + 40);
      };
      for (let k = 0; k <= N; k++) path.addSample(at(t0 + dur * k / N), at01(k / N));
      const intercepted = Math.random() < Math.min(0.97, P_HIT[kind] * ad);
      const sInt = kind === 'ballistic' ? rnd(0.86, 0.94) : rnd(0.55, 0.85);
      const tEnd = intercepted ? t0 + dur * sInt : t0 + dur;
      end = Math.max(end, tEnd + (intercepted ? 4 : 9));
      const color = { drones: Cs.Color.fromCssColorString('#e8e8e8'), cruise: Cs.Color.ORANGE, ballistic: Cs.Color.RED }[kind];
      add({ position: path, orientation: new Cs.VelocityOrientationProperty(path),
        availability: new Cs.TimeIntervalCollection([new Cs.TimeInterval({ start: at(t0), stop: at(tEnd) })]),
        model: { uri: MODEL[kind], minimumPixelSize: kind === 'drones' ? 34 : 42, maximumScale: 4000 },
        path: { resolution: 0.5, leadTime: 0, trailTime: kind === 'ballistic' ? 5 : 3, width: kind === 'drones' ? 1.5 : 2.5,
          material: new Cs.PolylineGlowMaterialProperty({ glowPower: 0.25, color: color.withAlpha(0.8) }) } });

      if (intercepted) {
        shotVis[kind]++;
        const pI = at01(sInt), cI = Cs.Cartographic.fromCartesian(pI);
        // ракета ПВО от ближайшей позиции к точке перехвата
        const site = AD.reduce((b, s) => Math.hypot(s[0] - Cs.Math.toDegrees(cI.longitude), s[1] - Cs.Math.toDegrees(cI.latitude)) < Math.hypot(b[0] - Cs.Math.toDegrees(cI.longitude), b[1] - Cs.Math.toDegrees(cI.latitude)) ? s : b);
        const fly = kind === 'drones' ? 1.2 : 2;
        const up = new Cs.SampledPositionProperty();
        up.addSample(at(tEnd - fly), pos(site[0], site[1], 30));
        up.addSample(at(tEnd), pI);
        add({ position: up, availability: new Cs.TimeIntervalCollection([new Cs.TimeInterval({ start: at(tEnd - fly), stop: at(tEnd) })]),
          point: { pixelSize: 5, color: Cs.Color.YELLOW, disableDepthTestDistance: Number.POSITIVE_INFINITY },
          path: { resolution: 0.3, leadTime: 0, trailTime: 1.5, width: 2, material: Cs.Color.YELLOW.withAlpha(0.7) } });
        explosion(pI, tEnd, false);
        // обломки падают
        const fall = new Cs.SampledPositionProperty(), h = cI.height;
        for (let k = 0; k <= 6; k++) { const s = k / 6; fall.addSample(at(tEnd + s * 3), Cs.Cartesian3.fromRadians(cI.longitude + s * 0.0004, cI.latitude, h * (1 - s * s) + 5)); }
        add({ position: fall, availability: new Cs.TimeIntervalCollection([new Cs.TimeInterval({ start: at(tEnd), stop: at(tEnd + 3) })]),
          point: { pixelSize: 4, color: Cs.Color.DARKGRAY, disableDepthTestDistance: Number.POSITIVE_INFINITY },
          path: { leadTime: 0, trailTime: 2, width: 3, material: Cs.Color.GRAY.withAlpha(0.6) } });
      } else explosion(pos(tgt[0], tgt[1], 30), tEnd, true);
    }

    for (const k of ['drones', 'cruise', 'ballistic']) for (let i = 0; i < vis[k]; i++) launch(k, i);

    // камера: за городом, смотрим в сторону, откуда идёт основная волна
    const dir = FROM[vis.drones >= vis.cruise ? 'drones' : 'cruise'];
    const b0 = dir[Math.floor(dir.length / 2)];
    const [cl, ca] = offset(CENTER.lon, CENTER.lat, b0 + 180, 16);
    const saved = { destination: viewer.camera.positionWC.clone(), orientation: { heading: viewer.camera.heading, pitch: viewer.camera.pitch, roll: 0 } };
    window.dispatchEvent(new CustomEvent('kyiv:cinematic', { detail: true }));
    viewer.camera.flyTo({ destination: pos(cl, ca, 11000), orientation: { heading: Cs.Math.toRadians(b0), pitch: Cs.Math.toRadians(-24), roll: 0 }, duration: 2 });

    const clock = viewer.clock;
    Object.assign(clock, { startTime: start, currentTime: start.clone(), stopTime: at(end), clockRange: Cs.ClockRange.CLAMPED, multiplier: 1, shouldAnimate: true });

    const skip = document.createElement('button');
    skip.className = 'kg-skip'; skip.textContent = '⏭';
    skip.onclick = () => { clock.currentTime = at(end); };
    document.body.append(skip);

    return new Promise(resolve => {
      const tick = clock.onTick.addEventListener(() => {
        const s = Cs.JulianDate.secondsDifference(clock.currentTime, start);
        for (const tm of timers) if (!tm.done && s >= tm[0]) { tm.done = true; if (s - tm[0] < 0.5) tm[1](); }
        if (s < end - 0.01) return;
        tick(); skip.remove();
        clock.shouldAnimate = false;
        for (const e of added) viewer.entities.remove(e);
        viewer.camera.flyTo(Object.assign({ duration: 1.5 }, saved));
        window.dispatchEvent(new CustomEvent('kyiv:cinematic', { detail: false }));
        // итог в реальных числах: доля сбитых из симуляции применяется к реальному количеству
        const st = { launched: real, total: 0, shot: 0, hits: 0 };
        for (const k in real) { if (!real[k]) continue; const sh = Math.round(real[k] * shotVis[k] / vis[k]); st.total += real[k]; st.shot += sh; }
        st.hits = st.total - st.shot;
        resolve(st);
      });
    });
  }

  window.kyivAttack = { play, counts };
})();
