// Ночь на карте и звуки города. Ночью спутник темнеет, светятся только районы со светом.
// Звуки (синтез): генераторы при блэкаутах, гул машин и гудки при пробках, метро, после атаки — сигнализации и птицы.
// Чем ближе камера к земле — тем громче город.
(function () {
  'use strict';
  const C = { holosiivskyi: [30.5, 50.39], darnytskyi: [30.65, 50.41], desnianskyi: [30.62, 50.51], dniprovskyi: [30.62, 50.46], obolonskyi: [30.49, 50.51], pecherskyi: [30.55, 50.43], podilskyi: [30.47, 50.48], sviatoshynskyi: [30.38, 50.46], solomianskyi: [30.44, 50.43], shevchenkivskyi: [30.48, 50.46] };
  const set = () => (window.kyivGame && window.kyivGame.settings) || { volume: 80, ambient: 60, night: 'auto' };
  let cinematic = false, nightUntil = 0, lights = null, isNight = false;

  // ---------- ночь ----------
  function buildLights() {
    const v = window.kyivViewer; if (!v || lights) return;
    lights = new Cesium.CustomDataSource('lights'); v.dataSources.add(lights);
    let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // одинаковый узор окон каждый раз
    for (const [id, [lon, lat]] of Object.entries(C)) for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.035;
      const e = lights.entities.add({ position: Cesium.Cartesian3.fromDegrees(lon + Math.cos(a) * d * 1.5, lat + Math.sin(a) * d), point: { pixelSize: 2 + r() * 2.5, color: Cesium.Color.fromCssColorString(r() < 0.8 ? '#ffd27a' : '#bfe0ff').withAlpha(0.75), disableDepthTestDistance: Number.POSITIVE_INFINITY } });
      e.district = id; e.rank = r();
    }
    lights.show = false;
  }
  function applyNight() {
    const v = window.kyivViewer, G = window.kyivGame && window.kyivGame.G; if (!v) return;
    const mode = set().night, h = window.kyivGame ? window.kyivGame.hour : 12, slow = G && G.speed <= 4;
    const dark = cinematic || Date.now() < nightUntil ? 1 : mode === 'always' ? 1 : mode === 'never' || !slow ? 0 : h < 5 || h >= 21 ? 1 : h < 7 ? (7 - h) / 2 : h > 19 ? (h - 19) / 2 : 0;
    const want = dark > 0.5;
    const layer = v.imageryLayers.get(0);
    // плавные сумерки: яркость и насыщенность по степени темноты
    if (layer) Object.assign(layer, { brightness: 1 - 0.68 * dark, contrast: 1 + 0.25 * dark, saturation: 1 - 0.45 * dark, gamma: 1 + 0.15 * dark });
    if (Math.abs(dark - (applyNight.last ?? -1)) < 0.04 && want === isNight) return;
    applyNight.last = dark;
    buildLights();
    if (lights) {
      lights.show = want;
      if (want && G && window.kyivDistricts) for (const e of lights.entities.values) {
        const h = window.kyivDistricts.state(G, e.district).hours; // в блэкаут гаснут окна; генераторы — редкие огоньки
        e.show = e.rank > Math.min(0.92, h / 24 * 1.4);
      }
    }
    isNight = want; v.scene.requestRender();
  }
  window.addEventListener('kyiv:cinematic', e => { cinematic = e.detail; if (!e.detail) nightUntil = Date.now() + 25000; applyNight(); setTimeout(applyNight, 25500); });
  window.addEventListener('kyiv:settings', applyNight);
  window.addEventListener('kyiv:tick', () => { if (isNight) { applyNight.last = -1; applyNight(); } });
  window.addEventListener('kyiv:hour', () => applyNight());
  window.addEventListener('kyiv:menu', () => { cinematic = false; nightUntil = 0; applyNight(); if (lights) lights.show = false; });

  // ---------- звук ----------
  let ctx = null, out = null, gen = null, traffic = null, started = false;
  function noise(sec, brown) {
    const n = ctx.sampleRate * sec, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; d[i] = brown ? (last = (last + 0.02 * w) / 1.02) * 3.5 : w; }
    return b;
  }
  function start() {
    if (started) return; started = true;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    // генераторы: низкий гул с гармоникой
    const g1 = ctx.createOscillator(), g2 = ctx.createOscillator(), gl = ctx.createBiquadFilter(), gg = ctx.createGain();
    g1.type = 'sawtooth'; g1.frequency.value = 50; g2.type = 'square'; g2.frequency.value = 100.7; gl.type = 'lowpass'; gl.frequency.value = 260; gg.gain.value = 0;
    g1.connect(gl); g2.connect(gl); gl.connect(gg).connect(out); g1.start(); g2.start(); gen = gg;
    // поток машин: коричневый шум
    const tr = ctx.createBufferSource(); tr.buffer = noise(4, true); tr.loop = true;
    const tl = ctx.createBiquadFilter(); tl.type = 'lowpass'; tl.frequency.value = 500; const tg = ctx.createGain(); tg.gain.value = 0;
    tr.connect(tl).connect(tg).connect(out); tr.start(); traffic = tg;
    loop();
  }
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, start, { once: true }));

  function beep(freq, dur, type = 'square', vol = 0.05, when = 0) {
    if (!ctx) return; const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.setValueAtTime(vol, t + dur - 0.03); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  function honk() { const f = 380 + Math.random() * 140; beep(f, 0.18 + Math.random() * 0.25, 'square', 0.035); if (Math.random() < 0.4) beep(f, 0.12, 'square', 0.03, 0.3); }
  function metroRumble() {
    if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise(7, true); f.type = 'lowpass'; f.frequency.value = 140;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 3); g.gain.linearRampToValueAtTime(0, t + 7);
    s.connect(f).connect(g).connect(out); s.start(t);
  }
  function carAlarm(when) { for (let i = 0; i < 18; i++) beep(i % 2 ? 1300 : 900, 0.28, 'square', 0.018, when + i * 0.3); }
  function bird(when) { if (!ctx) return; const t = ctx.currentTime + when; for (let k = 0; k < 3 + Math.random() * 4; k++) { const o = ctx.createOscillator(), g = ctx.createGain(), t0 = t + k * 0.13, f = 2600 + Math.random() * 1800; o.type = 'sine'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * (0.7 + Math.random() * 0.6), t0 + 0.09); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.03, t0 + 0.02); g.gain.linearRampToValueAtTime(0, t0 + 0.1); o.connect(g).connect(out); o.start(t0); o.stop(t0 + 0.12); } }

  // после атаки: сначала сигнализации машин, потом утро и птицы
  window.addEventListener('kyiv:aftermath', e => {
    if (!ctx) return; const hits = (e.detail && e.detail.hits) || 0;
    for (let i = 0; i < Math.min(4, 1 + Math.round(hits / 5)); i++) carAlarm(1 + i * 1.7);
    for (let i = 0; i < 26; i++) bird(9 + i * (1.5 + Math.random() * 2));
  });

  let nextHonk = 0, nextMetro = 0;
  function loop() {
    setTimeout(loop, 250);
    const game = window.kyivGame, G = game && game.G, v = window.kyivViewer;
    if (!ctx || !G || !game.inGame || document.hidden) { if (out) out.gain.setTargetAtTime(0, ctx.currentTime, 0.3); return; }
    const s = set(), h = v ? v.camera.positionCartographic.height : 9000;
    const near = Math.max(0.12, Math.min(1, 2500 / Math.max(300, h))); // ближе к земле — громче
    out.gain.setTargetAtTime(s.volume / 100 * s.ambient / 100 * (cinematic ? 0.35 : 1), ctx.currentTime, 0.4);
    const p = game.power() || {}, jam = Math.max(0, (100 - G.transit) / 100);
    gen.gain.setTargetAtTime(p.cityOff ? Math.min(0.06, 0.012 + p.cityOff / 300) * near : 0, ctx.currentTime, 0.6);
    traffic.gain.setTargetAtTime((0.03 + jam * 0.08) * near * (isNight ? 0.4 : 1), ctx.currentTime, 0.6);
    const now = performance.now();
    if (now > nextHonk) { nextHonk = now + (9000 - jam * 7000) * (0.5 + Math.random()); if (near > 0.2 && !isNight) honk(); }
    if (now > nextMetro) { nextMetro = now + 25000 + Math.random() * 25000; if (h < 6000) metroRumble(); }
  }
})();
