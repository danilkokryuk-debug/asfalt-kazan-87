// Карта Киева на CesiumJS: районы, линии метро, объекты по категориям (своя иконка и цвет), фильтры.
// Рисуем только когда что-то меняется (requestRenderMode) — карта не грузит видеокарту впустую.
(async () => {
  const { L } = window.i18n;
  await window.i18n.ready;
  const cfg = window.KYIV_CONFIG || {};
  const google = !!cfg.googleMapsKey;
  if (cfg.cesiumIonToken) Cesium.Ion.defaultAccessToken = cfg.cesiumIonToken;

  const viewer = new Cesium.Viewer('map', {
    // без ключа — спутник Esri; с Google 3D Tiles своя подложка не нужна
    baseLayer: google ? false : new Cesium.ImageryLayer(new Cesium.UrlTemplateImageryProvider({
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      maximumLevel: 19,
      credit: new Cesium.Credit('Esri, Maxar, Earthstar Geographics, GIS User Community', true),
    })),
    baseLayerPicker: false, geocoder: false, homeButton: false, sceneModePicker: false,
    navigationHelpButton: false, animation: false, timeline: false, fullscreenButton: false,
    infoBox: false, selectionIndicator: false,
    requestRenderMode: true, maximumRenderTimeChange: Infinity,
  });
  window.kyivViewer = viewer; // для игрового слоя
  const scene = viewer.scene;
  const redraw = () => scene.requestRender();
  viewer.cesiumWidget.creditContainer.style.fontSize = '11px';
  scene.globe.tileCacheSize = 300;

  if (google) {
    scene.globe.show = false;
    Cesium.GoogleMaps.defaultApiKey = cfg.googleMapsKey;
    scene.primitives.add(await Cesium.createGooglePhotorealistic3DTileset());
  } else if (cfg.cesiumIonToken) {
    scene.primitives.add(await Cesium.createOsmBuildingsAsync());
  }

  const HOME = { destination: Cesium.Cartesian3.fromDegrees(30.52, 50.375, 9000), orientation: { heading: 0, pitch: Cesium.Math.toRadians(-42), roll: 0 } };
  viewer.camera.setView(HOME);
  const goHome = () => viewer.camera.flyTo(Object.assign({ duration: 1.4, easingFunction: Cesium.EasingFunction.QUADRATIC_IN_OUT }, HOME));

  // --- камера не уходит от Киева ---
  // рамка чуть шире города; потолок 22 км и наклон не выше -18° — горизонт и остальной мир не видны
  const B = { w: 30.2, e: 30.85, s: 50.26, n: 50.6, low: 250, high: 22000, pitchMax: Cesium.Math.toRadians(-18) };
  const ctl = scene.screenSpaceCameraController;
  ctl.minimumZoomDistance = B.low; ctl.maximumZoomDistance = B.high;
  ctl.inertiaSpin = ctl.inertiaTranslate = ctl.inertiaZoom = 0.85; // плавное торможение
  // мышь: левая — двигать карту, правая (или средняя, или Ctrl+левая) — вращать вид вокруг точки на 360°, колесо — приближать
  const E = Cesium.CameraEventType;
  ctl.rotateEventTypes = E.LEFT_DRAG;
  ctl.tiltEventTypes = [E.RIGHT_DRAG, E.MIDDLE_DRAG, E.PINCH, { eventType: E.LEFT_DRAG, modifier: Cesium.KeyboardEventModifier.CTRL }];
  ctl.zoomEventTypes = [E.WHEEL, E.PINCH];
  scene.canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // правая кнопка — для вращения, не для меню браузера
  let cinematic = false; // во время показа атаки камерой и временем управляет attack.js
  window.addEventListener('kyiv:cinematic', (e) => {
    cinematic = e.detail;
    scene.requestRenderMode = !cinematic; // анимации атаки нужен каждый кадр
    redraw();
  });
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  scene.preRender.addEventListener(() => {
    if (cinematic) return;
    const c = viewer.camera.positionCartographic;
    const lon = Cesium.Math.toDegrees(c.longitude), lat = Cesium.Math.toDegrees(c.latitude);
    const lo = clamp(lon, B.w, B.e), la = clamp(lat, B.s, B.n), h = clamp(c.height, B.low, B.high);
    const pitch = Math.min(viewer.camera.pitch, B.pitchMax);
    if (lo !== lon || la !== lat || h !== c.height || pitch !== viewer.camera.pitch) {
      viewer.camera.setView({ destination: Cesium.Cartesian3.fromDegrees(lo, la, h), orientation: { heading: viewer.camera.heading, pitch, roll: 0 } });
    }
  });

  // --- вид слегка следует за мышью (выключается в настройках) ---
  let swayOn = (() => { try { const s = JSON.parse(localStorage.getItem('kyiv.settings') || '{}'); return s.sway !== false && !s.motion; } catch (_) { return true; } })();
  window.addEventListener('kyiv:settings', (e) => { swayOn = e.detail.sway && !e.detail.motion; });
  const AMP = { h: Cesium.Math.toRadians(2.5), p: Cesium.Math.toRadians(1.5) };
  let want = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, applied = { h: 0, p: 0 }, dragging = false;
  window.addEventListener('mousemove', (e) => { want = { x: e.clientX / innerWidth * 2 - 1, y: e.clientY / innerHeight * 2 - 1 }; });
  scene.canvas.addEventListener('pointerdown', () => { dragging = true; });
  window.addEventListener('pointerup', () => { dragging = false; });
  (function sway() {
    requestAnimationFrame(sway);
    const on = swayOn && !dragging && !cinematic;
    cur.x += ((on ? want.x : 0) - cur.x) * 0.05; cur.y += ((on ? want.y : 0) - cur.y) * 0.05;
    const h = cur.x * AMP.h, p = -cur.y * AMP.p;
    if (Math.abs(h - applied.h) + Math.abs(p - applied.p) < 2e-5) return;
    const cam = viewer.camera;
    // базовый вид = текущий минус уже применённое смещение — перетаскивание мышью не ломается
    cam.setView({ orientation: { heading: cam.heading - applied.h + h, pitch: clamp(cam.pitch - applied.p + p, -Cesium.Math.PI_OVER_TWO, B.pitchMax), roll: 0 } });
    applied = { h, p };
    redraw();
  })();
  window.addEventListener('kyiv:cinematic', () => { applied = { h: 0, p: 0 }; cur = { x: 0, y: 0 }; });

  // --- районы: лёгкая заливка, тонкая граница ---
  const DISTRICT = Cesium.Color.fromCssColorString('#ffcc33');
  const districts = await Cesium.GeoJsonDataSource.load('data/districts.geojson', { clampToGround: true, fill: DISTRICT.withAlpha(0.01), stroke: DISTRICT });
  viewer.dataSources.add(districts);
  viewer.creditDisplay.addStaticCredit(new Cesium.Credit('© OpenStreetMap contributors (ODbL)', true));
  for (const e of districts.entities.values) {
    e.kind = 'district';
    const pr = e.properties;
    e.names = { uk: pr.name.getValue(), ru: pr.name_ru.getValue(), en: pr.name_en.getValue() };
    e.polygon.outline = false;
    const ring = e.polygon.hierarchy.getValue().positions;
    viewer.entities.add({ polyline: { positions: [...ring, ring[0]], width: 1.5, clampToGround: true, material: DISTRICT.withAlpha(0.45) } });
  }

  // --- категории объектов ---
  const CAT = {
    critical: { color: '#ff9f1c', shape: 'hex', size: 50, label: { uk: 'Критична інфраструктура', ru: 'Критическая инфраструктура', en: 'Critical infrastructure' } },
    admin: { color: '#3b82f6', shape: 'square', size: 42, glyph: '🏛', label: { uk: 'Адміністрації', ru: 'Администрации', en: 'Administration' } },
    health: { color: '#ef4444', shape: 'circle', size: 38, glyph: '✚', label: { uk: 'Медицина', ru: 'Медицина', en: 'Health' } },
    education: { color: '#8b5cf6', shape: 'circle', size: 34, glyph: '🎓', label: { uk: 'Освіта', ru: 'Образование', en: 'Education' } },
    security: { color: '#0ea5e9', shape: 'circle', size: 38, glyph: '🛡', label: { uk: 'Безпека і ДСНС', ru: 'Безопасность и ГСЧС', en: 'Security & rescue' } },
    transport: { color: '#14b8a6', shape: 'circle', size: 36, glyph: '🚌', label: { uk: 'Транспорт і мости', ru: 'Транспорт и мосты', en: 'Transport & bridges' } },
    landmark: { color: '#e5e7eb', shape: 'dot', size: 24, glyph: '★', label: { uk: 'Пам’ятки', ru: 'Достопримечательности', en: 'Landmarks' } },
    metro: { color: '#9aa4b2', shape: 'dot', size: 0, label: { uk: 'Метро', ru: 'Метро', en: 'Metro' } },
  };
  const GLYPH = { power: '⚡', heat: '🔥', water: '💧', bridge: '🌉', metro_depot: '🚇', metro_office: '🚇', police: '🚓', sbu: '🛡', civil: '🚒' };
  const catOf = (p) => {
    if (p.kind === 'museum' || p.service === 'landmark') return 'landmark';
    if (p.service === 'metro') return p.kind === 'metro_station' ? 'metro' : 'transport';
    return { power: 'critical', heat: 'critical', water: 'critical', kmda: 'admin', council: 'admin', health: 'health', education: 'education',
      police: 'security', sbu: 'security', civil: 'security', transport: 'transport', roads: 'transport' }[p.service] || 'landmark';
  };

  // иконки рисуем на холсте один раз на (категория, значок, состояние)
  const iconCache = {};
  function icon(cat, glyph, state = 'ok') {
    const key = cat + glyph + state;
    if (iconCache[key]) return iconCache[key];
    const c = CAT[cat], s = c.size, r = window.devicePixelRatio > 1 ? 2 : 1, cv = document.createElement('canvas');
    cv.width = cv.height = (s + 8) * r;
    const g = cv.getContext('2d'); g.scale(r, r);
    const m = (s + 8) / 2, R = s / 2;
    const color = state === 'down' ? '#e53935' : state === 'damaged' ? '#ffb300' : c.color;
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 6;
    g.beginPath();
    if (c.shape === 'hex') for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(m + R * Math.cos(a), m + R * Math.sin(a)); }
    else if (c.shape === 'square') g.roundRect(m - R, m - R, s, s, 9);
    else g.arc(m, m, R, 0, Math.PI * 2);
    g.closePath();
    g.fillStyle = cat === 'critical' ? '#141a22' : color; g.fill();
    g.shadowBlur = 0; g.lineWidth = cat === 'critical' ? 4 : 2; g.strokeStyle = cat === 'critical' ? color : 'rgba(255,255,255,.9)'; g.stroke();
    g.font = `${Math.round(s * 0.5)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = cat === 'landmark' ? '#333' : '#fff';
    g.fillText(glyph, m, m + 1);
    if (state !== 'ok' && cat === 'critical') { g.fillStyle = color; g.beginPath(); g.arc(m + R * 0.72, m - R * 0.72, 8, 0, Math.PI * 2); g.fill(); g.fillStyle = '#111'; g.font = 'bold 12px sans-serif'; g.fillText('!', m + R * 0.72, m - R * 0.72 + 1); }
    return (iconCache[key] = cv);
  }

  // --- объекты ---
  const placesUrl = new URLSearchParams(location.search).get('places') || 'data/places.json?v=0.6.0';
  let places = [];
  try { const r = await fetch(placesUrl); if (r.ok) places = await r.json(); } catch (_) { /* нет файла — пустой список */ }

  // важные объекты всегда видны; остальные собираются в кластеры, когда далеко
  const important = new Cesium.CustomDataSource('important'), common = new Cesium.CustomDataSource('common');
  common.clustering.enabled = true; common.clustering.pixelRange = 38; common.clustering.minimumClusterSize = 3;
  const clusterIcons = {};
  common.clustering.clusterEvent.addEventListener((ents, cluster) => {
    cluster.label.show = false;
    cluster.billboard.show = true;
    cluster.billboard.verticalOrigin = Cesium.VerticalOrigin.CENTER;
    const n = ents.length;
    cluster.billboard.image = clusterIcons[n] ||= (() => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 40; const g = cv.getContext('2d');
      g.fillStyle = 'rgba(20,26,34,.9)'; g.beginPath(); g.arc(20, 20, 17, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#fff'; g.font = 'bold 15px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 20, 21);
      return cv;
    })();
  });
  await viewer.dataSources.add(important); await viewer.dataSources.add(common);

  const byId = {};
  const near = new Cesium.NearFarScalar(1500, 1.0, 35000, 0.5);
  for (const p of places) {
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    const cat = catOf(p);
    if (cat === 'metro') continue; // станции рисуем на линиях метро
    const glyph = cat === 'critical' ? GLYPH[p.service] : (GLYPH[p.kind] || GLYPH[p.service] || CAT[cat].glyph);
    const ds = cat === 'critical' || cat === 'admin' ? important : common;
    const e = ds.entities.add({
      position: Cesium.Cartesian3.fromDegrees(p.lon, p.lat),
      billboard: { image: icon(cat, glyph), scaleByDistance: near, disableDepthTestDistance: Number.POSITIVE_INFINITY,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        distanceDisplayCondition: cat === 'landmark' ? new Cesium.DistanceDisplayCondition(0, 14000) : undefined },
    });
    Object.assign(e, { kind: 'place', place: p, cat, glyph });
    byId[p.id] = e;
  }

  // --- метро: три линии своими цветами, станции — точки ---
  const metro = new Cesium.CustomDataSource('metro');
  await viewer.dataSources.add(metro);
  try {
    const gj = await (await fetch('data/metro.geojson?v=0.6.0')).json();
    const stationPlace = {};
    for (const p of places) if (p.kind === 'metro_station') stationPlace[p.id] = p;
    for (const f of gj.features) {
      const col = Cesium.Color.fromCssColorString(f.properties.colour || '#999');
      if (f.geometry.type === 'LineString') {
        metro.entities.add({ polyline: { positions: Cesium.Cartesian3.fromDegreesArray(f.geometry.coordinates.flat()), width: 4, clampToGround: true, material: col.withAlpha(0.55) } });
      } else if (f.geometry.type === 'Point') {
        const [lon, lat] = f.geometry.coordinates;
        // ближайшая станция из каталога даёт фото и описание
        let best = null, bd = 0.004;
        for (const p of Object.values(stationPlace)) { const d = Math.hypot(p.lon - lon, p.lat - lat); if (d < bd) { bd = d; best = p; } }
        const place = best || { id: 'metro-' + f.properties.name_en, name: { uk: f.properties.name, ru: f.properties.name_ru || f.properties.name, en: f.properties.name_en || f.properties.name }, service: 'metro', kind: 'metro_station', lat, lon };
        place.line = f.properties.ref; place.lineColour = f.properties.colour;
        const e = metro.entities.add({ position: Cesium.Cartesian3.fromDegrees(lon, lat),
          point: { pixelSize: 7, color: col, outlineColor: Cesium.Color.WHITE, outlineWidth: 1.5, scaleByDistance: new Cesium.NearFarScalar(2000, 1.4, 30000, 0.7), disableDepthTestDistance: Number.POSITIVE_INFINITY } });
        Object.assign(e, { kind: 'place', place, cat: 'metro' });
        byId[place.id] = e;
      }
    }
  } catch (_) { /* нет схемы метро — без линий */ }

  // --- фильтры слоёв ---
  const hidden = new Set(JSON.parse(localStorage.getItem('kyiv.layers') || '[]'));
  function applyLayers() {
    for (const e of [...important.entities.values, ...common.entities.values]) e.show = !hidden.has(e.cat);
    metro.show = !hidden.has('metro');
    localStorage.setItem('kyiv.layers', JSON.stringify([...hidden]));
    redraw();
  }
  const legend = document.createElement('div');
  legend.className = 'kg-legend';
  function renderLegend() {
    legend.innerHTML = Object.entries(CAT).map(([k, c]) => `<button data-cat="${k}" class="${hidden.has(k) ? 'off' : ''}" title="${L(c.label)}"><i style="--c:${c.color}" class="s-${c.shape}"></i><span>${L(c.label)}</span></button>`).join('');
  }
  legend.addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; const k = b.dataset.cat; hidden.has(k) ? hidden.delete(k) : hidden.add(k); renderLegend(); applyLayers(); });
  renderLegend(); applyLayers();
  document.body.append(legend);

  // в главном меню объекты прячем — не мешают читать меню
  const homeBtn = document.createElement('button');
  homeBtn.className = 'kg-home';
  homeBtn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/></svg><span></span>';
  const homeLabel = () => { homeBtn.querySelector('span').textContent = L({ uk: 'До центру', ru: 'К центру', en: 'Back to centre' }); homeBtn.title = homeBtn.querySelector('span').textContent + ' (H)'; };
  homeLabel();
  homeBtn.onclick = goHome;
  window.addEventListener('keydown', (e) => { if ((e.key === 'h' || e.key === 'р' || e.key === 'H') && !e.target.closest('input,textarea') && !cinematic) goHome(); });
  document.body.append(homeBtn);
  const setObjectsVisible = (v) => { important.show = common.show = v; metro.show = v && !hidden.has('metro'); legend.hidden = homeBtn.hidden = !v; redraw(); };
  window.addEventListener('kyiv:menu', () => setObjectsVisible(false));
  window.addEventListener('kyiv:start', () => setObjectsVisible(true));
  window.addEventListener('kyiv:cinematic', (e) => setObjectsVisible(!e.detail)); // во время атаки — только ракеты и дроны
  setObjectsVisible(!!(window.kyivGame && window.kyivGame.inGame));

  // --- наведение и клик ---
  const tip = document.getElementById('tip');
  let hovered = null;
  const pickEntity = (pos) => { const picked = scene.pick(pos); return picked && picked.id instanceof Cesium.Entity ? picked.id : null; };
  const setHover = (e) => {
    if (hovered === e) return;
    hovered = e && e.kind === 'district' ? e : null; // без заливки при наведении: только граница и подпись района
    redraw();
  };
  const showTip = (e, pos) => {
    const text = e && (e.kind === 'place' ? L(e.place.name) : e.kind === 'district' ? L(e.names) : '');
    tip.hidden = !text;
    if (!text) return;
    tip.textContent = text;
    tip.style.left = pos.x + 14 + 'px'; tip.style.top = pos.y + 14 + 'px';
  };
  const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
  let lastMove = 0;
  handler.setInputAction((m) => {
    const now = performance.now(); if (now - lastMove < 40) return; lastMove = now; // pick дорогой — не чаще 25 раз в секунду
    const e = pickEntity(m.endPosition);
    setHover(e); showTip(e, m.endPosition);
    scene.canvas.style.cursor = e && e.kind === 'place' ? 'pointer' : '';
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
  handler.setInputAction((c) => {
    if (pickCb) { // режим выбора места для стройки
      const cart = viewer.camera.pickEllipsoid(c.position);
      const cb = pickCb; pickCb = null; scene.canvas.style.cursor = ''; document.body.classList.remove('kg-picking');
      if (!cart) return cb(null);
      const g = Cesium.Cartographic.fromCartesian(cart);
      return cb(+Cesium.Math.toDegrees(g.longitude).toFixed(5), +Cesium.Math.toDegrees(g.latitude).toFixed(5));
    }
    const picked = scene.pick(c.position);
    // клик по кластеру — приближаемся к нему
    if (picked && Array.isArray(picked.id)) { const p = picked.id[0].place; if (p) flyNear(p, 0.5); return; }
    const e = pickEntity(c.position);
    if (e && e.kind === 'place') { if (window.kyivObjects) window.kyivObjects.open(e.place); flyNear(e.place); }
    else if (e && e.kind === 'project') { if (window.kyivBuild) window.kyivBuild.open(e.projectId); }
    else { setHover(e); showTip(e, c.position); }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  let pickCb = null;
  function pickPoint(cb) { pickCb = cb; scene.canvas.style.cursor = 'crosshair'; document.body.classList.add('kg-picking'); }
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pickCb) { const cb = pickCb; pickCb = null; scene.canvas.style.cursor = ''; document.body.classList.remove('kg-picking'); cb(null); } });
  function flyNear(p, k = 1) {
    const cam = viewer.camera, h = Math.min(cam.positionCartographic.height * (k < 1 ? k : 1), 6000);
    viewer.camera.flyTo({ destination: Cesium.Cartesian3.fromDegrees(p.lon, p.lat - h / 111000 * 0.9, h), orientation: { heading: 0, pitch: Cesium.Math.toRadians(-42), roll: 0 }, duration: 1.1, easingFunction: Cesium.EasingFunction.QUADRATIC_IN_OUT });
  }

  // состояние критических объектов: обычный / повреждён / не работает
  function setState(id, state) {
    const e = byId[id]; if (!e || !e.billboard || e.state === state) return;
    e.state = state;
    e.billboard.image = icon(e.cat, e.glyph, state); redraw();
  }
  window.addEventListener('kyiv:lang', () => { renderLegend(); homeLabel(); tip.hidden = true; });
  window.kyivMap = { viewer, places, byId, setState, flyNear, redraw, goHome, pickPoint, CAT, catOf, districts };
  window.dispatchEvent(new CustomEvent('kyiv:mapready'));
})();
