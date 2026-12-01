// Собирает data/roads.geojson — главные дороги Киева (motorway/trunk/primary) из OpenStreetMap через Overpass.
// Запуск: node kyiv/tools/roads.js   (Node 18+, нужен интернет). Данные © OpenStreetMap contributors, ODbL.
// Куски дорог склеиваются в длинные линии, геометрия упрощается (Дуглас — Пекер), короткие обрывки выбрасываются.
'use strict';
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'data', 'roads.geojson');
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const QUERY = '[out:json][timeout:120];way["highway"~"^(motorway|trunk|primary)$"](50.33,30.3,50.56,30.8);out geom;';
const TOL_M = 12, MIN_LEN_M = 1000, MAX_BYTES = 600 * 1024;
const KX = 111320 * Math.cos(50.45 * Math.PI / 180), KY = 110540; // метры на градус около Киева

const dist = (a, b) => Math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY);
const lineLen = (c) => c.reduce((s, p, i) => i ? s + dist(c[i - 1], p) : 0, 0);

function segDist(p, a, b) {
  const ax = a[0] * KX, ay = a[1] * KY, bx = b[0] * KX - ax, by = b[1] * KY - ay, px = p[0] * KX - ax, py = p[1] * KY - ay;
  const l = bx * bx + by * by, t = l ? Math.max(0, Math.min(1, (px * bx + py * by) / l)) : 0;
  return Math.hypot(px - t * bx, py - t * by);
}
function simplify(c, tol) { // Дуглас — Пекер, концы сохраняются
  if (c.length < 3) return c;
  let max = 0, idx = 0;
  for (let i = 1; i < c.length - 1; i++) { const d = segDist(c[i], c[0], c[c.length - 1]); if (d > max) { max = d; idx = i; } }
  if (max <= tol) return [c[0], c[c.length - 1]];
  return simplify(c.slice(0, idx + 1), tol).slice(0, -1).concat(simplify(c.slice(idx), tol));
}

// Склейка: продлеваем линию с обоих концов кусками, которые к ним примыкают и идут почти прямо
// (без разворотов и съездов: угол < 50°), сначала с тем же названием.
function merge(ways) {
  const key = (p) => p[0].toFixed(6) + ',' + p[1].toFixed(6), ends = new Map(), used = new Set(), out = [];
  ways.forEach((w, i) => [w.c[0], w.c[w.c.length - 1]].forEach(p => { const k = key(p); (ends.get(k) || ends.set(k, []).get(k)).push(i); }));
  const dir = (a, b) => Math.atan2((b[1] - a[1]) * KY, (b[0] - a[0]) * KX);
  const pick = (c, atEnd, name) => {
    const p = atEnd ? c[c.length - 1] : c[0], q = atEnd ? c[c.length - 2] : c[1], h = dir(q, p);
    const cand = (ends.get(key(p)) || []).filter(i => {
      if (used.has(i)) return false;
      const n = ways[i].c, nx = key(n[0]) === key(p) ? n[1] : n[n.length - 2];
      return Math.abs(Math.atan2(Math.sin(dir(p, nx) - h), Math.cos(dir(p, nx) - h))) < 50 * Math.PI / 180;
    });
    return cand.find(i => ways[i].name === name) ?? cand[0];
  };
  ways.forEach((w, i) => {
    if (used.has(i)) return; used.add(i);
    let c = w.c.slice(), j;
    while ((j = pick(c, true, w.name)) !== undefined) { used.add(j); const n = ways[j].c; c = c.concat((key(n[0]) === key(c[c.length - 1]) ? n : n.slice().reverse()).slice(1)); }
    while ((j = pick(c, false, w.name)) !== undefined) { used.add(j); const n = ways[j].c; c = (key(n[n.length - 1]) === key(c[0]) ? n : n.slice().reverse()).slice(0, -1).concat(c); }
    out.push({ name: w.name, highway: w.highway, c });
  });
  return out;
}

async function fetchOsm() {
  for (let round = 0; round < 3; round++) for (const url of MIRRORS) {
    try {
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(QUERY), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'kyiv-game-roads-builder/1.0', Accept: 'application/json' } });
      if (r.ok) { const j = await r.json(); if (j.elements && j.elements.length) { console.log('OK', url, j.elements.length, 'ways'); return j; } }
      console.warn(url, r.status);
    } catch (e) { console.warn(url, e.message); }
    await new Promise(res => setTimeout(res, 5000 * (round + 1)));
  }
  throw new Error('Overpass недоступен на всех зеркалах');
}

function build(osm) {
  const ways = osm.elements.filter(e => e.type === 'way' && e.geometry && e.geometry.length > 1)
    .map(e => ({ name: e.tags.name || e.tags.ref || '', highway: e.tags.highway, c: e.geometry.map(g => [g.lon, g.lat]) }));
  const features = merge(ways)
    .map(l => ({ ...l, len: lineLen(l.c) })).filter(l => l.len >= MIN_LEN_M)
    .map(l => ({ type: 'Feature', properties: { name: l.name, highway: l.highway, len: Math.round(l.len) },
      geometry: { type: 'LineString', coordinates: simplify(l.c, TOL_M).map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]) } }));
  return { type: 'FeatureCollection', attribution: '© OpenStreetMap contributors, ODbL 1.0', features };
}

// самопроверка упрощения: прямая сводится к двум точкам, излом сохраняется
const t1 = simplify([[30, 50], [30.001, 50], [30.002, 50]], 1); if (t1.length !== 2) throw new Error('simplify straight');
const t2 = simplify([[30, 50], [30.001, 50.01], [30.002, 50]], 1); if (t2.length !== 3) throw new Error('simplify corner');

fetchOsm().then(osm => {
  const fc = build(osm), txt = JSON.stringify(fc);
  if (txt.length > MAX_BYTES) throw new Error(`roads.geojson ${txt.length} байт > ${MAX_BYTES}: увеличь TOL_M или MIN_LEN_M`);
  fs.writeFileSync(OUT, txt);
  console.log(`${fc.features.length} линий, ${(txt.length / 1024).toFixed(0)} КБ → ${OUT}`);
}).catch(e => { console.error(e.message); process.exit(1); });
