// Собирает data/roads.geojson — дороги Киева (motorway…tertiary и съезды) из OpenStreetMap через Overpass.
// Запуск: node kyiv/tools/roads.js   (Node 18+, нужен интернет). Данные © OpenStreetMap contributors, ODbL.
// Куски дорог склеиваются в длинные линии (односторонние — только по ходу движения), геометрия упрощается
// (Дуглас — Пекер, ~3 м, чтобы мосты и развязки не «съезжали» в воду), перекрёстки сохраняются — по ним машины сворачивают.
// Свойства линии: hw (класс), ow (1 — односторонняя, по порядку точек), ln (полос всего), len (м), bridge (1 — мост).
'use strict';
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'data', 'roads.geojson');
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const QUERY = '[out:json][timeout:180];way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$"](50.33,30.3,50.56,30.8);out geom;';
const TOL_M = 3, MIN_LEN_M = 60, MAX_BYTES = 4 * 1024 * 1024;
const KX = 111320 * Math.cos(50.45 * Math.PI / 180), KY = 110540; // метры на градус около Киева

const dist = (a, b) => Math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY);
const lineLen = (c) => c.reduce((s, p, i) => i ? s + dist(c[i - 1], p) : 0, 0);
const key = (p) => p[0].toFixed(5) + ',' + p[1].toFixed(5); // так же узел ищет traffic.js

function segDist(p, a, b) {
  const ax = a[0] * KX, ay = a[1] * KY, bx = b[0] * KX - ax, by = b[1] * KY - ay, px = p[0] * KX - ax, py = p[1] * KY - ay;
  const l = bx * bx + by * by, t = l ? Math.max(0, Math.min(1, (px * bx + py * by) / l)) : 0;
  return Math.hypot(px - t * bx, py - t * by);
}
function dp(c, tol) { // Дуглас — Пекер, концы сохраняются
  if (c.length < 3) return c;
  let max = 0, idx = 0;
  for (let i = 1; i < c.length - 1; i++) { const d = segDist(c[i], c[0], c[c.length - 1]); if (d > max) { max = d; idx = i; } }
  if (max <= tol) return [c[0], c[c.length - 1]];
  return dp(c.slice(0, idx + 1), tol).slice(0, -1).concat(dp(c.slice(idx), tol));
}
function simplify(c, tol, keep) { // перекрёстки (keep) не выбрасываем: упрощаем куски между ними
  const out = [c[0]]; let from = 0;
  for (let i = 1; i < c.length; i++) if (i === c.length - 1 || keep.has(key(c[i]))) { out.push(...dp(c.slice(from, i + 1), tol).slice(1)); from = i; }
  return out;
}

// Склейка: продлеваем линию кусками того же класса, которые примыкают к концу и идут почти прямо (угол < 50°),
// сначала с тем же названием; односторонние клеятся только с односторонними и только «хвост к голове».
function merge(ways) {
  const ends = new Map(), used = new Set(), out = [];
  ways.forEach((w, i) => [w.c[0], w.c[w.c.length - 1]].forEach(p => { const k = key(p); (ends.get(k) || ends.set(k, []).get(k)).push(i); }));
  const dir = (a, b) => Math.atan2((b[1] - a[1]) * KY, (b[0] - a[0]) * KX);
  const pick = (c, atEnd, w) => {
    const p = atEnd ? c[c.length - 1] : c[0], q = atEnd ? c[c.length - 2] : c[1], h = dir(q, p);
    const cand = (ends.get(key(p)) || []).filter(i => {
      const n = ways[i]; if (used.has(i) || n.ow !== w.ow || n.hw !== w.hw) return false;
      const startHere = key(n.c[0]) === key(p);
      if (w.ow && startHere !== atEnd) return false;
      const nx = startHere ? n.c[1] : n.c[n.c.length - 2], a = dir(p, nx) - h;
      return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 50 * Math.PI / 180;
    });
    return cand.find(i => ways[i].name === w.name) ?? cand[0];
  };
  ways.forEach((w, i) => {
    if (used.has(i)) return; used.add(i);
    let c = w.c.slice(), j;
    while ((j = pick(c, true, w)) !== undefined) { used.add(j); const n = ways[j].c; c = c.concat((key(n[0]) === key(c[c.length - 1]) ? n : n.slice().reverse()).slice(1)); }
    while ((j = pick(c, false, w)) !== undefined) { used.add(j); const n = ways[j].c; c = (key(n[n.length - 1]) === key(c[0]) ? n : n.slice().reverse()).slice(0, -1).concat(c); }
    out.push({ ...w, c });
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
  const ways = osm.elements.filter(e => e.type === 'way' && e.geometry && e.geometry.length > 1).map(e => {
    const t = e.tags, hw = t.highway.replace('_link', '');
    const ow = ['yes', '1', '-1'].includes(t.oneway) || t.junction === 'roundabout' || (t.highway.startsWith('motorway') && t.oneway !== 'no');
    let c = e.geometry.map(g => [g.lon, g.lat]); if (t.oneway === '-1') c = c.reverse();
    const ln = Math.max(1, Math.min(8, parseInt(t.lanes, 10) || (ow ? 2 : hw === 'tertiary' ? 2 : 4)));
    return { name: t.name || t.ref || '', hw, ow: ow ? 1 : 0, ln, bridge: t.bridge && t.bridge !== 'no' ? 1 : 0, c };
  });
  const uses = new Map(); // узел на двух и более дорогах — перекрёсток
  for (const w of ways) for (const p of w.c) uses.set(key(p), (uses.get(key(p)) || 0) + 1);
  const keep = new Set([...uses].filter(([, n]) => n > 1).map(([k]) => k));
  const features = merge(ways).map(l => ({ ...l, len: lineLen(l.c) })).filter(l => l.len >= MIN_LEN_M)
    .map(l => ({ type: 'Feature', properties: { hw: l.hw, ow: l.ow, ln: l.ln, len: Math.round(l.len), ...(l.bridge || /міст/i.test(l.name) ? { bridge: 1 } : {}) },
      geometry: { type: 'LineString', coordinates: simplify(l.c, TOL_M, keep).map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]) } }));
  return { type: 'FeatureCollection', attribution: '© OpenStreetMap contributors, ODbL 1.0', features };
}

// самопроверка: прямая сводится к двум точкам, излом и перекрёсток сохраняются
if (dp([[30, 50], [30.001, 50], [30.002, 50]], 1).length !== 2) throw new Error('dp straight');
if (dp([[30, 50], [30.001, 50.01], [30.002, 50]], 1).length !== 3) throw new Error('dp corner');
if (simplify([[30, 50], [30.001, 50], [30.002, 50]], 1, new Set([key([30.001, 50])])).length !== 3) throw new Error('simplify keep');

fetchOsm().then(osm => {
  const fc = build(osm), txt = JSON.stringify(fc);
  if (txt.length > MAX_BYTES) throw new Error(`roads.geojson ${txt.length} байт > ${MAX_BYTES}: увеличь TOL_M или MIN_LEN_M`);
  fs.writeFileSync(OUT, txt);
  console.log(`${fc.features.length} линий, ${(fc.features.reduce((s, f) => s + f.properties.len, 0) / 1000).toFixed(0)} км, ${(txt.length / 1024).toFixed(0)} КБ → ${OUT}`);
}).catch(e => { console.error(e.message); process.exit(1); });
