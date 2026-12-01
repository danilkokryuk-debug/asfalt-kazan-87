// Атака на карте: брифинг угроз, волны с разных направлений, 9 типов дронов и ракет (модели из Blender),
// ПВО (ракеты и мобильные огневые группы), звуки, взрывы, пожары и последствия по районам.
(function () {
  'use strict';
  const W = (uk, ru, en) => [uk, ru, en];
  const CENTER = { lon: 30.523, lat: 50.45 };
  // типы угроз: модель (+ запасная), скорость полёта в игре, высота, шанс перехвата, цвет следа, вес взрыва
  const TYPES = {
    shahed: { cls: 'drones', model: 'shahed', fb: 'shahed', dur: [22, 30], alt: 700, p: 0.88, col: '#e8e8e8', size: 34, boom: 0.5, name: W('Шахед-136', 'Шахед-136', 'Shahed-136') },
    gerbera: { cls: 'drones', model: 'gerbera', fb: 'shahed', dur: [22, 30], alt: 600, p: 0.95, col: '#cfc6b0', size: 30, boom: 0.15, decoy: true, name: W('Гербера (імітатор)', 'Гербера (имитатор)', 'Gerbera decoy') },
    geran3: { cls: 'drones', model: 'geran3', fb: 'shahed', dur: [13, 17], alt: 900, p: 0.7, col: '#ffd0a0', size: 34, boom: 0.6, name: W('Герань-3 (реактивний)', 'Герань-3 (реактивный)', 'Geran-3 (jet)') },
    kh101: { cls: 'cruise', model: 'kh101', fb: 'cruise', dur: [12, 16], alt: 300, p: 0.82, col: '#ff9f40', size: 44, boom: 1, name: W('Х-101', 'Х-101', 'Kh-101') },
    kalibr: { cls: 'cruise', model: 'kalibr', fb: 'cruise', dur: [11, 15], alt: 250, p: 0.8, col: '#ffb060', size: 42, boom: 0.9, name: W('Калібр', 'Калибр', 'Kalibr') },
    iskander: { cls: 'ballistic', model: 'iskander', fb: 'ballistic', dur: [7, 9], apex: 70000, p: 0.55, col: '#ff4040', size: 44, boom: 1.2, name: W('Іскандер-М', 'Искандер-М', 'Iskander-M') },
    kinzhal: { cls: 'ballistic', model: 'kinzhal', fb: 'ballistic', dur: [5, 6.5], apex: 90000, p: 0.45, col: '#ff2a2a', size: 44, boom: 1.3, name: W('Кинджал', 'Кинжал', 'Kinzhal') },
    kn23: { cls: 'ballistic', model: 'kn23', fb: 'ballistic', dur: [7, 9], apex: 65000, p: 0.5, col: '#ff5050', size: 42, boom: 1.2, name: W('KN-23', 'KN-23', 'KN-23') },
    s300: { cls: 'ballistic', model: 's300', fb: 'ballistic', dur: [4, 5.5], apex: 30000, p: 0.6, col: '#ff7070', size: 36, boom: 0.8, name: W('С-300', 'С-300', 'S-300') }
  };
  // откуда летят: азимут от Киева и подпись
  const DIR = {
    N: [5, W('півночі', 'севера', 'the north')], NE: [50, W('північного сходу', 'северо-востока', 'the north-east')], E: [95, W('сходу', 'востока', 'the east')],
    SE: [130, W('південного сходу', 'юго-востока', 'the south-east')], S: [180, W('півдня', 'юга', 'the south')], SW: [225, W('південного заходу', 'юго-запада', 'the south-west')], NW: [320, W('північного заходу', 'северо-запада', 'the north-west')]
  };
  const ROUTES = { drones: ['N', 'NE', 'E', 'S', 'SW'], cruise: ['SE', 'S', 'NW'], ballistic: ['NE', 'S'] };
  const DEFAULT = { strike: { drones: 25, cruise: 4 }, energy: { drones: 30, cruise: 10, ballistic: 4 }, heat: { drones: 20, cruise: 8, ballistic: 4 }, bridge: { drones: 12, ballistic: 6 } };
  const ENERGY = [[30.585, 50.392], [30.666, 50.531], [30.629, 50.445]];
  // ПВО «по логике»: зенитные ракетные комплексы кольцом на окраинах, мобильные огневые группы на путях подлёта дронов и в городе
  let SAM, MFG; // позиции на текущую атаку: базовые + поставленные игроком (js/placement.js)
  const SAM0 = [[30.42, 50.57], [30.62, 50.58], [30.78, 50.48], [30.72, 50.34], [30.52, 50.30], [30.30, 50.38], [30.27, 50.50], [30.54, 50.45]];
  const MFG0 = [...[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(b => offset(30.523, 50.45, b, 28)), ...[15, 75, 135, 195, 255, 315].map(b => offset(30.523, 50.45, b, 17)), ...[40, 160, 280].map(b => offset(30.523, 50.45, b, 7))];
  const adIcons = {};
  function adIcon(kind) {
    if (adIcons[kind]) return adIcons[kind];
    const c = document.createElement('canvas'); c.width = c.height = 28; const g = c.getContext('2d');
    g.fillStyle = kind === 'sam' ? '#ffd54a' : '#9be15d'; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath();
    if (kind === 'sam') { g.moveTo(14, 3); g.lineTo(25, 24); g.lineTo(3, 24); g.closePath(); } else g.arc(14, 14, 7, 0, Math.PI * 2);
    g.fill(); g.stroke();
    return (adIcons[kind] = c);
  }
  const BRIDGES = [[30.603, 50.394], [30.556, 50.485], [30.561, 50.443]];
  const DISTRICTS = { holosiivskyi: [30.5, 50.39], darnytskyi: [30.65, 50.41], desnianskyi: [30.62, 50.51], dniprovskyi: [30.62, 50.46], obolonskyi: [30.49, 50.51], pecherskyi: [30.55, 50.43], podilskyi: [30.47, 50.48], sviatoshynskyi: [30.38, 50.46], solomianskyi: [30.44, 50.43], shevchenkivskyi: [30.48, 50.46] };
  const DNAME = { holosiivskyi: W('Голосіївський', 'Голосеевский', 'Holosiivskyi'), darnytskyi: W('Дарницький', 'Дарницкий', 'Darnytskyi'), desnianskyi: W('Деснянський', 'Деснянский', 'Desnianskyi'), dniprovskyi: W('Дніпровський', 'Днепровский', 'Dniprovskyi'), obolonskyi: W('Оболонський', 'Оболонский', 'Obolonskyi'), pecherskyi: W('Печерський', 'Печерский', 'Pecherskyi'), podilskyi: W('Подільський', 'Подольский', 'Podilskyi'), sviatoshynskyi: W('Святошинський', 'Святошинский', 'Sviatoshynskyi'), solomianskyi: W('Солом’янський', 'Соломенский', 'Solomianskyi'), shevchenkivskyi: W('Шевченківський', 'Шевченковский', 'Shevchenkivskyi') };
  const S = {
    threats: W('Загрози', 'Угрозы', 'Threats'), from: W('з', 'с', 'from'), air: W('У повітрі', 'В воздухе', 'Airborne'), down: W('Збито', 'Сбито', 'Downed'), hit: W('Влучання', 'Попадания', 'Hits'),
    fires: W('Пожежі', 'Пожары', 'Fires'), houses: W('Пошкоджено будинків', 'Повреждено домов', 'Buildings damaged'), jams: W('Затори', 'Пробки', 'Traffic jams'), districts: W('Райони під ударом', 'Районы под ударом', 'Districts hit')
  };

  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const L = o => window.kyivGame ? window.kyivGame.L(o) : o[0];
  function offset(lon, lat, bearing, km) { const b = bearing * Math.PI / 180; return [lon + km * Math.sin(b) / (111.32 * Math.cos(lat * Math.PI / 180)), lat + km * Math.cos(b) / 110.57]; }
  const nearestDistrict = (lon, lat) => Object.entries(DISTRICTS).reduce((b, [k, c]) => { const d = Math.hypot((c[0] - lon) * 0.64, c[1] - lat); return d < b[1] ? [k, d] : b; }, [null, 9])[0];

  // какие модели реально есть (новые из Blender могут ещё не появиться — тогда запасная)
  const have = {};
  for (const t of Object.values(TYPES)) if (!(t.model in have)) { have[t.model] = false; fetch(`models/${t.model}.glb?v=0.6.0`, { method: 'HEAD' }).then(r => { have[t.model] = r.ok; }).catch(() => {}); }
  for (const m of ['ad_launcher', 'ad_technical', 'ad_radar']) { have[m] = false; fetch(`models/${m}.glb?v=0.6.0`, { method: 'HEAD' }).then(r => { have[m] = r.ok; }).catch(() => {}); }
  const modelUri = t => `models/${have[t.model] ? t.model : t.fb}.glb?v=0.6.0`;

  // ---------- состав атаки по дате и событию ----------
  function counts(ev) { const a = ev.attack || DEFAULT[ev.kind] || DEFAULT.strike; return { drones: a.drones || 0, cruise: a.cruise || 0, ballistic: a.ballistic || 0 }; }
  function mix(ev) {
    const c = counts(ev), d = ev.date || '2023-01-01', out = {};
    const add = (k, n) => { if (n > 0) out[k] = (out[k] || 0) + n; };
    const decoys = d >= '2024-06-01' ? 0.3 : 0, jets = d >= '2025-09-01' ? 0.12 : 0;
    add('gerbera', Math.round(c.drones * decoys)); add('geran3', Math.round(c.drones * jets)); add('shahed', c.drones - Math.round(c.drones * decoys) - Math.round(c.drones * jets));
    add('kh101', Math.round(c.cruise * 0.6)); add('kalibr', c.cruise - Math.round(c.cruise * 0.6));
    const b = c.ballistic, kn = d >= '2024-01-01' ? Math.round(b * 0.15) : 0, s3 = d < '2024-01-01' ? Math.round(b * 0.2) : 0, kz = Math.round(b * 0.25);
    add('kn23', kn); add('s300', s3); add('kinzhal', kz); add('iskander', b - kn - s3 - kz);
    return out;
  }
  // волны: каждый класс идёт с 1–3 направлений
  function plan(ev) {
    const m = mix(ev), waves = {};
    for (const [type, n] of Object.entries(m)) {
      const cls = TYPES[type].cls, dirs = ROUTES[cls].slice().sort(() => Math.random() - 0.5).slice(0, cls === 'drones' ? 3 : cls === 'cruise' ? 2 : 1);
      waves[type] = { n, dirs: ev._dirs && ev._dirs[type] || dirs };
    }
    ev._dirs = Object.fromEntries(Object.entries(waves).map(([k, v]) => [k, v.dirs])); // брифинг и полёт — одни направления
    return waves;
  }
  // строки брифинга: «Шахед-136 ×120 — з півночі, сходу»
  function brief(ev) {
    const w = plan(ev);
    return Object.entries(w).map(([type, { n, dirs }]) => ({ type, cls: TYPES[type].cls, text: `${L(TYPES[type].name)} ×${n} — ${L(S.from)} ${dirs.map(d => L(DIR[d][1])).join(', ')}` }));
  }

  // ---------- звук ----------
  let ctx = null, master = null;
  function audio() {
    if (ctx) return ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.connect(ctx.destination); } catch (e) { ctx = null; }
    return ctx;
  }
  const vol = () => { const s = window.kyivGame ? window.kyivGame.settings : { volume: 80 }; return s.volume / 100; };
  function noiseBuf(sec) { const n = ctx.sampleRate * sec, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
  // постоянные «моторы»: гул шахедов (мопед) и рев крылатых; громкость задаём каждый кадр по близости к камере
  function engines() {
    const c = audio(); if (!c) return null;
    master.gain.value = vol();
    const moped = c.createOscillator(), am = c.createOscillator(), amG = c.createGain(), bp = c.createBiquadFilter(), mG = c.createGain();
    moped.type = 'sawtooth'; moped.frequency.value = 95; am.frequency.value = 28; amG.gain.value = 0.5;
    bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 1.2; mG.gain.value = 0;
    const amp = c.createGain(); amp.gain.value = 0.5; am.connect(amG).connect(amp.gain);
    moped.connect(bp).connect(amp).connect(mG).connect(master); moped.start(); am.start();
    const jet = c.createBufferSource(); jet.buffer = noiseBuf(2); jet.loop = true;
    const jf = c.createBiquadFilter(); jf.type = 'bandpass'; jf.frequency.value = 900; jf.Q.value = 0.8; const jG = c.createGain(); jG.gain.value = 0;
    jet.connect(jf).connect(jG).connect(master); jet.start();
    return { set(mopedLvl, jetLvl, pitch) { const t = c.currentTime; mG.gain.setTargetAtTime(Math.min(0.12, mopedLvl), t, 0.15); jG.gain.setTargetAtTime(Math.min(0.18, jetLvl), t, 0.15); moped.frequency.setTargetAtTime(90 + pitch * 30, t, 0.3); },
      stop() { const t = c.currentTime; mG.gain.setTargetAtTime(0, t, 0.3); jG.gain.setTargetAtTime(0, t, 0.3); setTimeout(() => { moped.stop(); am.stop(); jet.stop(); }, 1500); } };
  }
  function whistle(dur) { // свист падающей баллистики
    const c = audio(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(500, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function launchSnd() { // пуск ракеты ПВО
    const c = audio(); if (!c) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf(1.2); f.type = 'highpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2500, t + 1);
    g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    s.connect(f).connect(g).connect(master); s.start(t);
  }
  function gunBurst() { // мобильная огневая группа: очередь
    const c = audio(); if (!c) return; const t0 = c.currentTime;
    for (let i = 0; i < 14; i++) {
      const t = t0 + i * 0.075 + Math.random() * 0.01, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noiseBuf(0.06); f.type = 'bandpass'; f.frequency.value = 1500; g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      s.connect(f).connect(g).connect(master); s.start(t);
    }
  }
  function explosion(size) { // взрыв: удар + низкий гул с хвостом
    const c = audio(); if (!c) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf(2.5); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * size, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
    s.connect(f).connect(g).connect(master); s.start(t);
  }

  // ---------- спрайты ----------
  const sprites = {};
  function sprite(kind) {
    if (sprites[kind]) return sprites[kind];
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    const stops = { flash: [[0, 'rgba(255,255,230,1)'], [0.25, 'rgba(255,200,80,.95)'], [0.6, 'rgba(255,90,20,.5)'], [1, 'rgba(255,60,0,0)']],
      smoke: [[0, 'rgba(60,60,60,.85)'], [1, 'rgba(60,60,60,0)']], fire: [[0, 'rgba(255,240,150,1)'], [0.35, 'rgba(255,120,20,.9)'], [1, 'rgba(200,30,0,0)']] }[kind];
    for (const [o, col] of stops) r.addColorStop(o, col);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return (sprites[kind] = c.toDataURL());
  }

  // ---------- без анимации: только итог ----------
  function resolveOnly(ev, ad) {
    const st = { launched: counts(ev), total: 0, shot: 0, hits: 0, hitPoints: [] };
    for (const [type, n] of Object.entries(mix(ev))) {
      const shot = Math.min(n, Math.round(n * Math.min(0.97, TYPES[type].p * ad) * rnd(0.92, 1.05)));
      st.total += n; st.shot += shot;
      for (let i = 0; i < Math.min(6, n - shot); i++) if (!TYPES[type].decoy) st.hitPoints.push(offset(CENTER.lon, CENTER.lat, rnd(0, 360), rnd(0.5, 7)));
    }
    st.hits = st.total - st.shot;
    return st;
  }

  // ---------- полёт ----------
  function play(ev, opt = {}) {
    const ad = opt.ad || 1, viewer = window.kyivViewer;
    if (!opt.cinematic || !viewer || !window.Cesium) return Promise.resolve(consequences(resolveOnly(ev, ad), ev));
    const Cs = window.Cesium, game = window.kyivGame, waves = plan(ev);
    const user = window.kyivPlace ? window.kyivPlace.adSites() : { mfg: [], sam: [], bonus: 0 };
    MFG = MFG0.concat(user.mfg); SAM = SAM0.concat(user.sam);
    const total = Object.values(waves).reduce((a, w) => a + w.n, 0), scale = Math.min(1, 34 / Math.max(1, total));
    const start = Cs.JulianDate.now(), at = s => Cs.JulianDate.addSeconds(start, s, new Cs.JulianDate());
    const iv = (a, b) => new Cs.TimeIntervalCollection([new Cs.TimeInterval({ start: at(a), stop: at(b) })]);
    const added = [], timers = [], live = [];
    const add = e => { const x = viewer.entities.add(e); added.push(x); return x; };
    const pos = (lon, lat, h) => Cs.Cartesian3.fromDegrees(lon, lat, h);
    const vis = {}, shotVis = {}, hitPts = [];
    let end = 0, airborne = 0, downed = 0, hitsN = 0;
    const at$ = (t, fn, count) => timers.push({ t, fn, count }); // count — счётчик: выполняется и при пропуске сцены, звук — нет

    function boom(p, t0, size, ground) {
      add({ position: p, availability: iv(t0, t0 + (ground ? 2.4 : 1.2)),
        billboard: { image: sprite('flash'), disableDepthTestDistance: Number.POSITIVE_INFINITY,
          scale: new Cs.CallbackProperty(time => { const k = Cs.JulianDate.secondsDifference(time, at(t0)) / (ground ? 2.4 : 1.2); return (ground ? 3 : 1.4) * size * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) + 0.1; }, false) } });
      at$(t0, () => explosion(ground ? size : size * 0.35));
      if (!ground) return;
      const c = Cs.Cartographic.fromCartesian(p);
      for (let i = 0; i < 6; i++) {
        const t1 = t0 + 0.3 + i * 0.45, dx = rnd(-0.0006, 0.0006);
        add({ availability: iv(t1, t1 + 10), billboard: { image: sprite('smoke'), disableDepthTestDistance: Number.POSITIVE_INFINITY,
          scale: new Cs.CallbackProperty(time => 1.3 + Cs.JulianDate.secondsDifference(time, at(t1)) * 0.4, false),
          color: new Cs.CallbackProperty(time => Cs.Color.WHITE.withAlpha(Math.max(0, 0.9 - Cs.JulianDate.secondsDifference(time, at(t1)) / 10)), false) },
          position: new Cs.CallbackProperty(time => Cs.Cartesian3.fromRadians(c.longitude + dx, c.latitude, 60 + Cs.JulianDate.secondsDifference(time, at(t1)) * 80), false) });
      }
      // огонь на месте попадания до конца сцены
      add({ position: pos(Cs.Math.toDegrees(c.longitude), Cs.Math.toDegrees(c.latitude), 30), availability: iv(t0 + 0.4, end + 30),
        billboard: { image: sprite('fire'), disableDepthTestDistance: Number.POSITIVE_INFINITY, scale: new Cs.CallbackProperty(() => 1 + Math.random() * 0.35, false) } });
    }

    // траектория: опорные точки (lon, lat, высота) → сглаживание Catmull-Rom → время по пройденному пути
    function spline(ctrl, n) {
      const out = [];
      for (let i = 0; i < ctrl.length - 1; i++) {
        const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
        for (let k = 0; k < n; k++) {
          const t = k / n, t2 = t * t, t3 = t2 * t;
          out.push([0, 1, 2].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
        }
      }
      out.push(ctrl[ctrl.length - 1]);
      return out;
    }
    function route(T, cls, dirKey, tgt) {
      const bearing = DIR[dirKey][0] + rnd(-10, 10);
      if (T.apex) { // баллистика: парабола, к концу почти вертикально вниз
        const [lon0, lat0] = offset(CENTER.lon, CENTER.lat, bearing, 170), pts = [];
        for (let k = 0; k <= 40; k++) { const q = k / 40; pts.push([lon0 + (tgt[0] - lon0) * q, lat0 + (tgt[1] - lat0) * q, T.apex * 4 * q * (1 - q) * (1 - q * 0.15) + 20]); }
        return pts;
      }
      const ctrl = [];
      if (cls === 'drones') {
        // дрон идёт на высоте до километра, у города снижается, может кружить над районами, потом пикирует на цель
        const far = offset(CENTER.lon, CENTER.lat, bearing, 75), mid = offset(CENTER.lon, CENTER.lat, bearing + rnd(-15, 15), 40), edge = offset(CENTER.lon, CENTER.lat, bearing + rnd(-20, 20), 15);
        ctrl.push([...far, rnd(700, 1400)], [...mid, rnd(400, 1600)], [...edge, rnd(250, 700)]);
        const loops = Math.random() < 0.55 ? (Math.random() < 0.4 ? 2 : 1) : 0;
        for (let k = 0; k < loops; k++) ctrl.push([...offset(CENTER.lon, CENTER.lat, rnd(0, 360), rnd(2, 8)), rnd(300, 1100)]);
        const pre = offset(tgt[0], tgt[1], rnd(0, 360), 1.3);
        ctrl.push([...pre, rnd(350, 600)], [tgt[0], tgt[1], 15]);
      } else {
        // крылатая ракета: малая высота, обходит ПВО зигзагом, перед целью «горка» и пикирование
        const far = offset(CENTER.lon, CENTER.lat, bearing, 100);
        ctrl.push([...far, rnd(60, 150)]);
        for (const km of [70, 45, 22]) ctrl.push([...offset(CENTER.lon, CENTER.lat, bearing + rnd(-25, 25) + (dirKey === 'NW' ? 40 : 0), km), rnd(50, 140)]);
        const pre = offset(tgt[0], tgt[1], bearing, 3);
        ctrl.push([...pre, rnd(300, 500)], [tgt[0], tgt[1], 15]);
      }
      return spline(ctrl, cls === 'drones' ? 9 : 7);
    }
    const geoDist = (a, b) => Math.hypot((a[0] - b[0]) * 71.4, (a[1] - b[1]) * 111.2); // км
    const pathLen = pts => { const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(geoDist(pts[i], pts[i - 1]), (pts[i][2] - pts[i - 1][2]) / 1000)); return d; };

    function launch(type, i, dirKey) {
      const T = TYPES[type], cls = T.cls;
      const tgt = ev.kind === 'bridge' && cls !== 'drones' ? pick(BRIDGES) : (ev.kind === 'energy' || ev.kind === 'heat') && Math.random() < 0.6 ? pick(ENERGY) : offset(CENTER.lon, CENTER.lat, rnd(0, 360), rnd(0.5, 7.5));
      const pts = route(T, cls, dirKey, tgt), dist = pathLen(pts), total = dist[dist.length - 1];
      const dur = rnd(...T.dur) * (cls === 'drones' ? Math.min(1.6, Math.max(0.8, total / 110)) : 1);
      const t0 = { drones: rnd(1, 10), cruise: rnd(4, 11), ballistic: rnd(10, 17) }[cls] + i * 0.12;
      const timeAt = k => t0 + dur * dist[k] / total;
      // перехват: дроны — ближайшая мобильная группа (до 2,5 км) или ЗРК; ракеты — ЗРК в зоне 20 км
      const shot = Math.random() < Math.min(0.97, T.p * ad);
      let kInt = -1, shooter = null;
      if (shot) {
        const from = Math.floor(pts.length * (cls === 'ballistic' ? 0.85 : 0.3));
        for (let k = from; k < pts.length - 1 && kInt < 0; k++) {
          if (pts[k][2] < 1800) { const g = MFG.find(m => (cls === 'drones' || m.user === 'spaag' || m.user === 'manpads') && geoDist(m, pts[k]) < (m.user === 'spaag' ? 4 : 2.5)); if (g && Math.random() < (g.user ? 0.5 : 0.35) * (g.lit ? 1.3 : 1)) { kInt = k; shooter = { kind: g.user === 'manpads' ? 'sam' : 'mfg', at: g }; } }
          if (kInt < 0 && (cls !== 'drones' || Math.random() < 0.04)) { const g = SAM.find(m => geoDist(m, pts[k]) < (cls === 'ballistic' ? 30 : 20)); if (g && Math.random() < (cls === 'ballistic' ? 0.4 : 0.12)) { kInt = k; shooter = { kind: 'sam', at: g }; } }
        }
        if (kInt < 0) { kInt = Math.floor(pts.length * rnd(0.6, 0.9)); shooter = { kind: cls === 'drones' ? 'mfg' : 'sam', at: (cls === 'drones' ? MFG : SAM).reduce((b, m) => geoDist(m, pts[kInt]) < geoDist(b, pts[kInt]) ? m : b) }; }
      }
      const last = shot ? kInt : pts.length - 1, tEnd = timeAt(last);
      const path = new Cs.SampledPositionProperty();
      for (let k = 0; k <= last; k++) path.addSample(at(timeAt(k)), pos(pts[k][0], pts[k][1], pts[k][2]));
      end = Math.max(end, tEnd + (shot ? 4 : 10));
      const ent = add({ position: path, orientation: new Cs.VelocityOrientationProperty(path), availability: iv(t0, tEnd),
        model: { uri: modelUri(T), minimumPixelSize: T.size, maximumScale: 4000 },
        path: { resolution: 0.5, leadTime: 0, trailTime: cls === 'ballistic' ? 5 : 3, width: cls === 'drones' ? 1.5 : 2.5, material: new Cs.PolylineGlowMaterialProperty({ glowPower: 0.25, color: Cs.Color.fromCssColorString(T.col).withAlpha(0.85) }) } });
      live.push({ ent, path, t0, tEnd, cls });
      at$(t0, () => { airborne++; }, true);
      if (cls === 'ballistic' && !shot) at$(tEnd - 2.2, () => whistle(2.2));
      if (shot) {
        shotVis[type] = (shotVis[type] || 0) + 1;
        const pI = pos(...pts[kInt]), dI = pts[kInt];
        if (shooter.kind === 'mfg') {
          // мобильная огневая группа: несколько очередей жёлтыми трассерами по цели
          for (let k = 0; k < 14; k++) {
            const tt = tEnd - 1.8 + k * 0.12, kk = Math.max(0, kInt - Math.round((14 - k) / 4)), tr = new Cs.SampledPositionProperty();
            tr.addSample(at(tt), pos(shooter.at[0] + rnd(-0.0003, 0.0003), shooter.at[1], 12));
            tr.addSample(at(tt + 0.45), pos(pts[kk][0] + rnd(-0.002, 0.002), pts[kk][1] + rnd(-0.0015, 0.0015), pts[kk][2] + rnd(-60, 60)));
            add({ position: tr, availability: iv(tt, tt + 0.45), point: { pixelSize: 3, color: Cs.Color.fromCssColorString('#ffb04a'), disableDepthTestDistance: Number.POSITIVE_INFINITY },
              path: { leadTime: 0, trailTime: 0.07, width: 2, resolution: 0.02, material: new Cs.PolylineGlowMaterialProperty({ glowPower: 0.4, color: Cs.Color.fromCssColorString('#ff8a1c') }) } });
          }
          at$(tEnd - 1.7, gunBurst);
        } else {
          const fly = Math.min(4, 1 + geoDist(shooter.at, dI) / 8), up = new Cs.SampledPositionProperty();
          const mid = [(shooter.at[0] + dI[0]) / 2, (shooter.at[1] + dI[1]) / 2, Math.max(dI[2], 2000) * 1.2];
          up.addSample(at(tEnd - fly), pos(shooter.at[0], shooter.at[1], 20)); up.addSample(at(tEnd - fly / 2), pos(...mid)); up.addSample(at(tEnd), pI);
          up.setInterpolationOptions({ interpolationDegree: 2, interpolationAlgorithm: Cs.LagrangePolynomialApproximation });
          add({ position: up, orientation: new Cs.VelocityOrientationProperty(up), availability: iv(tEnd - fly, tEnd),
            model: { uri: 'models/interceptor.glb?v=0.6.0', minimumPixelSize: 24, maximumScale: 4000 },
            path: { resolution: 0.1, leadTime: 0, trailTime: 0.35, width: 5, material: new Cs.PolylineGlowMaterialProperty({ glowPower: 0.5, taperPower: 0.6, color: Cs.Color.fromCssColorString('#ffb347') }) } });
          // факел двигателя
          add({ position: up, availability: iv(tEnd - fly, tEnd), billboard: { image: sprite('flash'), scale: 0.45, disableDepthTestDistance: Number.POSITIVE_INFINITY } });
          // дымный след: клубы вдоль траектории, расползаются и тают
          for (let q = 0.04; q < 1; q += 0.07) {
            const tq = tEnd - fly + fly * q, pq = up.getValue(at(tq));
            if (pq) add({ position: pq, availability: iv(tq, tq + 7), billboard: { image: sprite('smoke'), disableDepthTestDistance: Number.POSITIVE_INFINITY,
              scale: new Cs.CallbackProperty(time => 0.35 + Cs.JulianDate.secondsDifference(time, at(tq)) * 0.22, false),
              color: new Cs.CallbackProperty(time => Cs.Color.fromCssColorString('#d8d2c8').withAlpha(Math.max(0, 0.75 - Cs.JulianDate.secondsDifference(time, at(tq)) / 7)), false) } });
          }
          at$(tEnd - fly, launchSnd);
        }
        boom(pI, tEnd, T.boom, false);
        at$(tEnd, () => { airborne--; downed++; }, true);
        const cI = Cs.Cartographic.fromCartesian(pI), fall = new Cs.SampledPositionProperty();
        for (let k = 0; k <= 6; k++) { const q = k / 6; fall.addSample(at(tEnd + q * 3), Cs.Cartesian3.fromRadians(cI.longitude + q * 0.0004, cI.latitude, cI.height * (1 - q * q) + 5)); }
        add({ position: fall, availability: iv(tEnd, tEnd + 3), point: { pixelSize: 4, color: Cs.Color.DARKGRAY, disableDepthTestDistance: Number.POSITIVE_INFINITY }, path: { leadTime: 0, trailTime: 2, width: 3, material: Cs.Color.GRAY.withAlpha(0.6) } });
        if (Math.random() < 0.12) at$(tEnd + 3, () => hitPts.push([dI[0], dI[1], 'debris']), true);
      } else {
        boom(pos(tgt[0], tgt[1], 30), tEnd, T.decoy ? 0.2 : T.boom, !T.decoy);
        at$(tEnd, () => { airborne--; if (!T.decoy) { hitsN++; hitPts.push([tgt[0], tgt[1], type]); } else downed++; }, true);
      }
    }

    // позиции ПВО на карте во время атаки: ЗРК — треугольники, мобильные группы — точки
    // базовая ПВО — 3D-техникой, если модели есть (иначе значки); техника игрока уже стоит на карте
    const adEnt = (lon, lat, m, kind) => add(have[m] ? { position: pos(lon, lat, 0), orientation: Cs.Transforms.headingPitchRollQuaternion(pos(lon, lat, 0), new Cs.HeadingPitchRoll(Math.atan2(lon - CENTER.lon, lat - CENTER.lat), 0, 0)), model: { uri: `models/${m}.glb?v=0.6.0`, minimumPixelSize: 30, maximumScale: 600 } } : { position: pos(lon, lat, 30), billboard: { image: adIcon(kind), disableDepthTestDistance: Number.POSITIVE_INFINITY, scaleByDistance: new Cs.NearFarScalar(3000, 1, 80000, 0.45) } });
    for (const [lon, lat] of SAM0) adEnt(lon, lat, 'ad_launcher', 'sam');
    for (const [lon, lat] of MFG0) adEnt(lon, lat, 'ad_technical', 'mfg');

    for (const [type, w] of Object.entries(waves)) {
      vis[type] = Math.max(1, Math.round(w.n * scale));
      for (let i = 0; i < vis[type]; i++) launch(type, i, w.dirs[i % w.dirs.length]);
    }

    // стрелки направлений на земле — видно, откуда идёт волна
    const dirs = [...new Set(Object.values(waves).flatMap(w => w.dirs))];
    for (const d of dirs) {
      const a = offset(CENTER.lon, CENTER.lat, DIR[d][0], 60), b = offset(CENTER.lon, CENTER.lat, DIR[d][0], 18);
      add({ availability: iv(0, 12), polyline: { positions: [pos(a[0], a[1], 200), pos(b[0], b[1], 200)], width: 14, material: new Cs.PolylineArrowMaterialProperty(Cs.Color.RED.withAlpha(0.6)) } });
    }

    // камера: сначала весь город сверху, потом за городом против главного направления
    const main = (waves.shahed || waves.kh101 || Object.values(waves)[0]).dirs[0];
    const b0 = DIR[main][0], [cl, ca] = offset(CENTER.lon, CENTER.lat, b0 + 180, 16);
    const saved = { destination: viewer.camera.positionWC.clone(), orientation: { heading: viewer.camera.heading, pitch: viewer.camera.pitch, roll: 0 } };
    window.dispatchEvent(new CustomEvent('kyiv:cinematic', { detail: true }));
    viewer.camera.flyTo({ destination: pos(CENTER.lon, CENTER.lat - 0.32, 60000), orientation: { heading: 0, pitch: Cs.Math.toRadians(-55), roll: 0 }, duration: 1.6,
      complete: () => setTimeout(() => viewer.camera.flyTo({ destination: pos(cl, ca, 11000), orientation: { heading: Cs.Math.toRadians(b0), pitch: Cs.Math.toRadians(-22), roll: 0 }, duration: 2.6 }), 1800) });

    const clock = viewer.clock;
    Object.assign(clock, { startTime: start, currentTime: start.clone(), stopTime: at(end), clockRange: Cs.ClockRange.CLAMPED, multiplier: 1, shouldAnimate: true });

    // интерфейс сцены: красная виньетка, счётчики, пропуск
    const ui = document.createElement('div'); ui.className = 'ka-ui';
    ui.innerHTML = `<div class="ka-vig"></div><div class="ka-count"><span><small>${L(S.air)}</small><b data-k="air">0</b></span><span class="ok"><small>${L(S.down)}</small><b data-k="down">0</b></span><span class="bad"><small>${L(S.hit)}</small><b data-k="hit">0</b></span></div><button class="kg-skip" aria-label="skip">⏭</button>`;
    document.body.append(ui);
    ui.querySelector('.kg-skip').onclick = () => { clock.currentTime = at(end); };
    const eng = engines();
    const camPos = new Cs.Cartesian3();

    return new Promise(resolve => {
      const tick = clock.onTick.addEventListener(() => {
        const s = Cs.JulianDate.secondsDifference(clock.currentTime, start);
        for (const tm of timers) if (!tm.done && s >= tm.t) { tm.done = true; if (tm.count || s - tm.t < 0.6) tm.fn(); }
        // громкость моторов — по ближайшим к камере
        if (eng) {
          viewer.camera.positionWC.clone(camPos); let moped = 0, jet = 0;
          for (const l of live) {
            if (s < l.t0 || s > l.tEnd) continue;
            const p = l.path.getValue(clock.currentTime); if (!p) continue;
            const d = Cs.Cartesian3.distance(p, camPos) / 1000, lvl = 1 / (1 + (d / 6) ** 2);
            if (l.cls === 'drones') moped += lvl * 0.05; else if (l.cls === 'cruise') jet += lvl * 0.08;
          }
          eng.set(moped, jet, Math.min(1, moped * 5));
        }
        ui.querySelector('[data-k=air]').textContent = Math.max(0, airborne);
        ui.querySelector('[data-k=down]').textContent = downed;
        ui.querySelector('[data-k=hit]').textContent = hitsN;
        if (s < end - 0.01) return;
        tick(); eng && eng.stop(); ui.remove();
        clock.shouldAnimate = false;
        for (const e of added) viewer.entities.remove(e);
        viewer.camera.flyTo(Object.assign({ duration: 1.5 }, saved));
        window.dispatchEvent(new CustomEvent('kyiv:cinematic', { detail: false }));
        // итог в реальных числах: доля сбитых из симуляции применяется к реальному количеству
        const real = counts(ev), st = { launched: real, total: 0, shot: 0, hits: 0, hitPoints: hitPts };
        for (const [type, w] of Object.entries(waves)) { st.total += w.n; st.shot += Math.round(w.n * (shotVis[type] || 0) / vis[type]); }
        st.hits = st.total - st.shot;
        resolve(consequences(st, ev));
      });
    });
  }

  // ---------- последствия: пожары на карте, пробки, повреждённые дома ----------
  function consequences(st, ev) {
    const game = window.kyivGame, G = game && game.G; if (!G) return st;
    const pts = st.hitPoints.slice(0, 12), byD = {};
    for (const [lon, lat] of pts) { const d = nearestDistrict(lon, lat); byD[d] = (byD[d] || 0) + 1; }
    const fires = pts.filter(() => Math.random() < 0.6).map(([lon, lat]) => ({ lon, lat, until: addDays(G.date, 2 + Math.floor(Math.random() * 4)), d: nearestDistrict(lon, lat) }));
    G.fires = (G.fires || []).concat(fires);
    const houses = Math.round(st.hits * rnd(0.3, 0.8) / Math.max(1, Math.sqrt(st.total) / 4));
    const jams = Object.keys(byD);
    // пробки и разбор завалов в пострадавших районах
    game.applyEffects({ transit: -Math.min(15, jams.length * 2), trust: -Math.min(4, houses / 15) });
    for (const [lon, lat] of pts) window.kyivBuild && window.kyivBuild.hitNear(lon, lat);
    for (const [d, n] of Object.entries(byD)) window.kyivDistricts && window.kyivDistricts.hit(d, n); // удар бьёт по доверию конкретного района
    st.after = { fires: fires.length, houses, jams: jams.map(d => L(DNAME[d])), districts: jams.length };
    window.kyivExtras && window.kyivExtras.attack(st);
    window.dispatchEvent(new CustomEvent('kyiv:aftermath', { detail: st }));
    drawFires();
    return st;
  }
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

  // пожары держатся несколько игровых дней; ГСЧС тушит быстрее при большем числе бригад
  let fireDs = null;
  function drawFires() {
    const v = window.kyivViewer, G = window.kyivGame && window.kyivGame.G; if (!v || !G || !window.Cesium) return;
    if (!fireDs) { fireDs = new Cesium.CustomDataSource('fires'); v.dataSources.add(fireDs); }
    fireDs.entities.removeAll();
    for (const f of G.fires || []) {
      fireDs.entities.add({ position: Cesium.Cartesian3.fromDegrees(f.lon, f.lat, 20), billboard: { image: sprite('fire'), scale: 0.9, disableDepthTestDistance: Number.POSITIVE_INFINITY, scaleByDistance: new Cesium.NearFarScalar(2000, 1.2, 30000, 0.5) } });
      fireDs.entities.add({ position: Cesium.Cartesian3.fromDegrees(f.lon, f.lat, 160), billboard: { image: sprite('smoke'), scale: 2.2, color: Cesium.Color.WHITE.withAlpha(0.7), disableDepthTestDistance: Number.POSITIVE_INFINITY, scaleByDistance: new Cesium.NearFarScalar(2000, 1.2, 30000, 0.5) } });
    }
    v.scene.requestRender();
  }
  (window.kyivDaily ||= []).push(G => {
    const before = (G.fires || []).length;
    G.fires = (G.fires || []).filter(f => G.date < f.until || (G.rescue > 2 && Math.random() < 0.3 ? false : G.date < f.until));
    if (G.fires.length) G.transit = Math.min(G.transit, 100 - G.fires.length * 0.8); // пожары и оцепление — пробки
    if (before !== G.fires.length) drawFires();
  });
  window.addEventListener('kyiv:start', () => setTimeout(drawFires, 600));
  window.addEventListener('kyiv:menu', () => { fireDs && fireDs.entities.removeAll(); });

  window.kyivAttack = { play, counts, brief, S, TYPES };
})();
