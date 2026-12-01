// Проверка kyiv/data/history.json. `--commons` дополнительно тянет метаданные картинок
// с Wikimedia Commons в kyiv/data/history-images.json (файлы не скачиваются, игра берёт превью по ссылке).
const fs = require('fs'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, '..', 'data');
const h = JSON.parse(fs.readFileSync(path.join(dir, 'history.json'), 'utf8'));

const ids = new Set();
let prev = '';
for (const e of h.events) {
  const at = `событие ${e.id}`;
  assert(e.id && !ids.has(e.id), `${at}: нет id или повтор`); ids.add(e.id);
  assert(/^\d{4}-\d\d-\d\d$/.test(e.date) && !isNaN(Date.parse(e.date)), `${at}: плохая дата`);
  assert(e.date >= '2022-10-01' && e.date <= '2026-12-31', `${at}: дата вне кампании`);
  assert(e.date >= prev, `${at}: нарушен порядок дат`); prev = e.date;
  assert(h.kinds.includes(e.kind), `${at}: неизвестный kind ${e.kind}`);
  assert(h.districts.includes(e.district), `${at}: неизвестный район ${e.district}`);
  for (const k of ['title', 'text', 'choice']) {
    if (k === 'choice' && !e.choice) continue;
    for (const lang of ['uk', 'ru', 'en']) assert(e[k]?.[lang], `${at}: нет ${k}.${lang}`);
  }
  assert(/^https?:\/\//.test(e.source), `${at}: нет источника`);
  assert(e.image === null || /^File:/.test(e.image), `${at}: image должен быть null или File:...`);
  for (const [k, v] of Object.entries(e.effects || {}))
    assert(['power', 'water', 'heat', 'transit', 'trust', 'budget'].includes(k) && typeof v === 'number', `${at}: эффект ${k}`);
}
console.log(`OK: ${h.events.length} событий, ${h.events.filter(e => e.image).length} с картинкой`);

if (process.argv.includes('--commons')) (async () => {
  const FREE = /^(CC0|CC BY(-SA)? \d\.\d|Public domain|PD)/i;
  const projects = JSON.parse(fs.readFileSync(path.join(dir, 'projects.json'), 'utf8')).projects; // картинки проектов стройки — туда же
  const files = [...new Set([...h.events, ...projects].map(e => e.image).filter(Boolean))], out = {};
  for (let i = 0; i < files.length; i += 40) {
    const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=800&titles='
      + encodeURIComponent(files.slice(i, i + 40).join('|'));
    const r = await (await fetch(u, { headers: { 'User-Agent': 'kyiv-game-data-check/0.1' } })).json();
    for (const p of Object.values(r.query.pages)) {
      const ii = p.imageinfo?.[0], m = ii?.extmetadata || {}, lic = m.LicenseShortName?.value || '';
      const strip = s => (s || '').replace(/<[^>]+>/g, '').trim();
      if (!ii) { console.warn('НЕТ ФАЙЛА:', p.title); continue; }
      if (!FREE.test(lic)) { console.warn('НЕСВОБОДНАЯ ЛИЦЕНЗИЯ:', p.title, lic); continue; }
      out[p.title.replace(/ /g, '_')] = { thumb: ii.thumburl, page: ii.descriptionurl, license: lic, author: strip(m.Artist?.value) };
    }
  }
  const missing = files.filter(f => !out[f]);
  fs.writeFileSync(path.join(dir, 'history-images.json'), JSON.stringify(out, null, 1));
  console.log(`Commons: ${Object.keys(out).length}/${files.length} картинок со свободной лицензией`, missing.length ? '\nне найдены: ' + missing.join(', ') : '');
  process.exitCode = missing.length ? 1 : 0;
})();
