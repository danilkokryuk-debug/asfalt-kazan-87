// Голос и музыка. Голос — Web Speech API: «Повітряна тривога…» и «Відбій тривоги. Збито N з M».
// Музыка — генеративная, синтез WebAudio: спокойный эмбиент (аккорды, пэд, арпеджио), во время атаки — тревожный пульс и диссонанс.
(function () {
  'use strict';
  const set = () => (window.kyivGame && window.kyivGame.settings) || { volume: 80, music: 40, voice: true };

  // ---------- голос ----------
  const TXT = {
    uk: { alert: 'Повітряна тривога.', clear: 'Відбій тривоги.', shot: (s, t) => `Збито ${s} з ${t}.` },
    ru: { alert: 'Воздушная тревога.', clear: 'Отбой тревоги.', shot: (s, t) => `Сбито ${s} из ${t}.` },
    en: { alert: 'Air raid alert.', clear: 'All clear.', shot: (s, t) => `${s} of ${t} shot down.` },
  };
  const CODE = { uk: 'uk-UA', ru: 'ru-RU', en: 'en-GB' };
  const tts = window.speechSynthesis;
  const pickVoice = l => { const vs = tts.getVoices(); return vs.find(v => v.lang.replace('_', '-') === CODE[l]) || vs.find(v => v.lang.toLowerCase().startsWith(l)); };
  function say(build) {
    const s = set(); if (!s.voice || !tts) return;
    let l = (window.i18n && window.i18n.lang) || 'uk'; if (!TXT[l]) l = 'en';
    let voice = pickVoice(l), native = true;
    if (!voice && l !== 'en') { l = 'en'; voice = pickVoice('en'); native = false; }
    if (!voice) return; // нет голоса ни на языке игры, ни английского — молчим
    try {
      const u = new SpeechSynthesisUtterance(build(TXT[l], native));
      u.voice = voice; u.lang = voice.lang; u.volume = s.volume / 100; u.rate = 0.95;
      tts.cancel(); tts.speak(u);
    } catch (e) { /* речь недоступна — не мешаем игре */ }
  }
  if (tts) tts.getVoices(); // Chrome подгружает список голосов асинхронно — запрашиваем заранее
  window.addEventListener('kyiv:alert', e => {
    const first = e.detail && e.detail.lines && e.detail.lines[0];
    // строки брифинга на языке игры — читаем их только своим голосом
    setTimeout(() => say((T, native) => T.alert + (native && first ? ' ' + first.text.replace('×', '') + '.' : '')), 1200);
  });
  window.addEventListener('kyiv:allclear', e => {
    const st = e.detail || {};
    say(T => T.clear + (st.total ? ' ' + T.shot(st.shot || 0, st.total) : ''));
  });
  window.addEventListener('kyiv:menu', () => tts && tts.cancel());

  // ---------- музыка ----------
  let ctx = null, master = null, calm = null, tense = null, calmLP = null, bus = null, tenseOn = false, step = 0, nextT = 0;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [52, 55, 60, 67], [55, 59, 62, 64]]; // Am7 – Fmaj7 – C/E – G6
  const STEP = 0.25; // сетка 1/16, сек
  const isNight = () => { const h = window.kyivGame && window.kyivGame.inGame ? window.kyivGame.hour : 12; return h < 6 || h > 21; };

  function tone(m, t, dur, dest, type, amp, attack, detune) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = hz(m); o.detune.value = detune || 0;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  function pad(m, t, dur, dest, type, amp) { for (const d of [-7, 7]) tone(m, t, dur, dest, type, amp, dur * 0.35, d); }
  function beat(t, amp) { // низкий удар-«сердце»
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g).connect(tense); o.start(t); o.stop(t + 0.5);
  }
  function schedule(t) {
    const s = step++;
    // спокойная: смена аккорда каждые 8 с, арпеджио по восьмым
    const ch = CHORDS[Math.floor(s / 32) % CHORDS.length];
    if (s % 32 === 0) { ch.forEach(m => pad(m, t, 10, calm, 'triangle', 0.028)); pad(ch[0] - 12, t, 10, calm, 'sine', 0.05); }
    if (s % 2 === 0 && Math.random() < 0.5) tone(ch[Math.floor(Math.random() * ch.length)] + 12, t, 2.2, calm, 'sine', 0.05, 0.01);
    // тревожная: пульс 80 уд/мин, низкий диссонансный гул, редкие высокие малые секунды
    if (s % 3 === 0) { beat(t, 0.3); beat(t + 0.2, 0.15); }
    if (s % 24 === 0) { [33, 34, 40].forEach(m => pad(m, t, 7.5, tense, 'sawtooth', 0.03)); pad(69, t, 7.5, tense, 'sine', 0.008); pad(70, t, 7.5, tense, 'sine', 0.008); }
    if (s % 4 === 2 && Math.random() < 0.25) { const m = 76 + Math.floor(Math.random() * 3); tone(m, t, 1.4, tense, 'triangle', 0.025, 0.01); tone(m + 1, t + 0.12, 1.4, tense, 'triangle', 0.02, 0.01); }
  }
  function update() {
    if (!ctx) return;
    const s = set(), game = window.kyivGame, night = isNight(), now = ctx.currentTime;
    const vol = document.hidden ? 0 : s.volume / 100 * s.music / 100 * (game && game.inGame ? 1 : 0.5) * (night ? 0.6 : 1);
    master.gain.setTargetAtTime(vol * 0.8, now, 0.5);
    calm.gain.setTargetAtTime(tenseOn ? 0 : 1, now, 1); // τ=1 с → переход ~3–4 с
    tense.gain.setTargetAtTime(tenseOn ? 1 : 0, now, 1);
    calmLP.frequency.setTargetAtTime(night ? 650 : 1600, now, 2); // ночью темнее
  }
  function start() {
    if (ctx) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    bus = ctx.createGain(); bus.connect(master);
    // мягкое эхо вместо реверба
    const dl = ctx.createDelay(1), fb = ctx.createGain(), dlp = ctx.createBiquadFilter();
    dl.delayTime.value = 0.37; fb.gain.value = 0.38; dlp.type = 'lowpass'; dlp.frequency.value = 1200;
    bus.connect(dl); dl.connect(dlp).connect(fb).connect(dl); dlp.connect(master);
    calmLP = ctx.createBiquadFilter(); calmLP.type = 'lowpass'; calmLP.frequency.value = 1600; calmLP.connect(bus);
    calm = ctx.createGain(); calm.connect(calmLP);
    const tlp = ctx.createBiquadFilter(); tlp.type = 'lowpass'; tlp.frequency.value = 900; tlp.connect(bus);
    tense = ctx.createGain(); tense.gain.value = 0; tense.connect(tlp);
    nextT = ctx.currentTime + 0.1;
    setInterval(() => {
      if (ctx.state === 'suspended') ctx.resume();
      update();
      if (document.hidden) { nextT = ctx.currentTime + 0.1; return; }
      while (nextT < ctx.currentTime + 0.6) { schedule(nextT); nextT += STEP; }
    }, 200);
  }
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, start, { once: true }));
  window.addEventListener('kyiv:cinematic', e => { tenseOn = !!e.detail; update(); });
  window.addEventListener('kyiv:menu', () => { tenseOn = false; update(); });
  window.addEventListener('kyiv:start', update);
  window.addEventListener('kyiv:settings', update);
})();
