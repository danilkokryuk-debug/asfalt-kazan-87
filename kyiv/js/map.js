// Прототип карты Киева на CesiumJS. Без сборки: Cesium берётся с CDN.
(async () => {
  const { t, L } = window.i18n;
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
  });
  window.kyivViewer = viewer; // для игрового слоя (game.js)
  const scene = viewer.scene;
  viewer.cesiumWidget.creditContainer.style.fontSize = '11px';

  if (google) {
    scene.globe.show = false;
    Cesium.GoogleMaps.defaultApiKey = cfg.googleMapsKey;
    scene.primitives.add(await Cesium.createGooglePhotorealistic3DTileset());
  } else if (cfg.cesiumIonToken) {
    scene.primitives.add(await Cesium.createOsmBuildingsAsync());
  }

  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(30.52, 50.38, 9000),
    orientation: { heading: 0, pitch: Cesium.Math.toRadians(-40), roll: 0 },
  });

  // --- районы ---
  const DISTRICT = Cesium.Color.fromCssColorString('#ffcc33');
  const districts = await Cesium.GeoJsonDataSource.load('data/districts.geojson', {
    clampToGround: true, fill: DISTRICT.withAlpha(0.2), stroke: DISTRICT,
  });
  viewer.dataSources.add(districts);
  viewer.creditDisplay.addStaticCredit(new Cesium.Credit('© OpenStreetMap contributors (ODbL)', true));
  for (const e of districts.entities.values) {
    e.kind = 'district';
    const pr = e.properties;
    e.names = { uk: pr.name.getValue(), ru: pr.name_ru.getValue(), en: pr.name_en.getValue() };
    e.polygon.outline = false;
    // у прижатых к земле полигонов нет контура — рисуем границу линией
    const ring = e.polygon.hierarchy.getValue().positions;
    viewer.entities.add({ polyline: { positions: [...ring, ring[0]], width: 2, clampToGround: true, material: DISTRICT.withAlpha(0.8) } });
  }

  // --- объекты ---
  // ?places=data/places.demo.json — загрузить другой список (для проверки)
  const placesUrl = new URLSearchParams(location.search).get('places') || 'data/places.json';
  let places = [];
  try {
    const r = await fetch(placesUrl);
    if (r.ok) places = await r.json();
  } catch (_) { /* нет файла — пустой список */ }

  const pins = new Cesium.PinBuilder();
  const colors = {};
  const palette = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00897b', '#6d4c41', '#3949ab'];
  for (const p of places) {
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    const color = colors[p.service] ||= palette[Object.keys(colors).length % palette.length];
    const e = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(p.lon, p.lat),
      billboard: {
        image: pins.fromText((L(p.service) || '?')[0].toUpperCase(), Cesium.Color.fromCssColorString(color), 40),
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    });
    e.kind = 'place';
    e.place = p;
  }

  // --- наведение и клик ---
  const tip = document.getElementById('tip');
  let hovered = null;
  const pickEntity = (pos) => {
    const picked = scene.pick(pos);
    return picked && picked.id instanceof Cesium.Entity ? picked.id : null;
  };
  const setHover = (e) => {
    if (hovered === e) return;
    if (hovered) hovered.polygon.material = DISTRICT.withAlpha(0.2);
    hovered = e && e.kind === 'district' ? e : null;
    if (hovered) hovered.polygon.material = DISTRICT.withAlpha(0.45);
  };
  const showTip = (e, pos) => {
    const text = e && (L(e.kind === 'place' ? e.place.name : e.names));
    tip.hidden = !text;
    if (!text) return;
    tip.textContent = text;
    tip.style.left = pos.x + 12 + 'px';
    tip.style.top = pos.y + 12 + 'px';
  };

  const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
  handler.setInputAction((m) => {
    const e = pickEntity(m.endPosition);
    setHover(e);
    showTip(e, m.endPosition);
    scene.canvas.style.cursor = e && e.kind === 'place' ? 'pointer' : '';
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
  handler.setInputAction((c) => {
    const e = pickEntity(c.position);
    setHover(e);
    showTip(e, c.position); // на телефоне наведения нет — имя района по тапу
    if (e && e.kind === 'place') openPanel(e.place);
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  // --- панель объекта ---
  const $ = (id) => document.getElementById(id);
  let opened = null;
  function openPanel(p) {
    opened = p;
    $('panel-name').textContent = L(p.name);
    $('panel-service').textContent = L(p.service);
    $('panel-desc').textContent = L(p.desc);
    $('panel-desc').hidden = !p.desc;
    const img = p.image || {};
    $('panel-fig').hidden = !img.thumb;
    $('panel-img').src = img.thumb || '';
    $('panel-img').alt = L(p.name);
    const cap = $('panel-cap');
    cap.textContent = [img.author, img.license].filter(Boolean).join(', ');
    if (img.page) {
      const a = document.createElement('a');
      a.href = img.page; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Wikimedia Commons';
      cap.append(cap.textContent ? ' · ' : '', a);
    }
    $('panel').hidden = false;
  }
  $('panel-close').onclick = () => { $('panel').hidden = true; opened = null; };
  window.addEventListener('kyiv:lang', () => { if (opened) openPanel(opened); tip.hidden = true; });

  window.kyivMap = { viewer, places }; // для отладки из консоли
})();
