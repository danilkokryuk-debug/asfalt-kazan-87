// node kyiv/tools/places-images.js          — заполнить фото из Wikimedia Commons и проверить каталог
// node kyiv/tools/places-images.js --check  — только проверка, без сети
// Файлы не скачиваются: в каталог пишутся ссылки на превью и подпись.
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const FILE = path.join(__dirname, '..', 'data', 'places.json');
const SERVICES = ['kmda', 'council', 'water', 'heat', 'power', 'metro', 'transport', 'roads', 'health', 'education', 'civil', 'police', 'sbu', 'landmark'];
const FREE = /^(CC0|CC BY(-SA)? \d|Public domain)/i;

const plain = html => (html || '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();

async function fill(places) {
  const withImage = places.filter(p => p.image);
  const info = {};
  for (let i = 0; i < withImage.length; i += 40) {
    const titles = withImage.slice(i, i + 40).map(p => p.image.file);
    const q = new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: 800, titles: titles.join('|') });
    const res = await fetch('https://commons.wikimedia.org/w/api.php?' + q, { headers: { 'User-Agent': 'KyivGameCatalog/1.0 (game data build script)' } });
    assert(res.ok, `Commons API: HTTP ${res.status}`);
    const { query } = await res.json();
    const renamed = Object.fromEntries((query.normalized || []).map(n => [n.to, n.from]));
    for (const page of Object.values(query.pages)) {
      info[renamed[page.title] || page.title] = page.imageinfo && page.imageinfo[0];
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  for (const p of withImage) {
    const ii = info[p.image.file];
    const meta = (ii && ii.extmetadata) || {};
    const license = plain(meta.LicenseShortName?.value);
    const author = plain(meta.Artist?.value) || plain(meta.Credit?.value);
    if (!ii || !FREE.test(license) || !author) {
      console.warn(`без фото: ${p.id} — ${p.image.file} (${!ii ? 'файла нет на Commons' : license || 'нет лицензии'}${author ? '' : ', нет автора'})`);
      p.image = null;
      continue;
    }
    // API отдаёт то же превью с thumb.wikimedia.org и метками utm; берём канонический адрес
    const thumb = ii.thumburl.split('?')[0].replace('//thumb.wikimedia.org/', '//upload.wikimedia.org/');
    p.image = { file: p.image.file, thumb, page: ii.descriptionurl, license, author };
  }
}

function check(places) {
  assert(places.length >= 80 && places.length <= 150, `объектов ${places.length}, нужно 80–150`);
  const ids = new Set();
  for (const p of places) {
    assert(p.id, `нет id: ${p.name}`);
    assert(!ids.has(p.id), `повтор id: ${p.id}`);
    ids.add(p.id);
    for (const k of ['kind', 'district']) assert(p[k], `${p.id}: пустое поле ${k}`);
    for (const k of ['name', 'desc']) for (const lang of ['uk', 'ru', 'en']) assert(p[k]?.[lang], `${p.id}: нет ${k}.${lang}`);
    assert(SERVICES.includes(p.service), `${p.id}: неизвестный service ${p.service}`);
    assert(p.lat >= 50.2 && p.lat <= 50.6 && p.lon >= 30.2 && p.lon <= 30.9, `${p.id}: координаты вне Киева ${p.lat}, ${p.lon}`);
    if (p.image === null) continue;
    for (const k of ['file', 'thumb', 'page', 'license', 'author']) assert(p.image?.[k], `${p.id}: у картинки нет ${k}`);
    assert(FREE.test(p.image.license), `${p.id}: несвободная лицензия ${p.image.license}`);
    assert(p.image.thumb.startsWith('https://upload.wikimedia.org/'), `${p.id}: thumb не с upload.wikimedia.org`);
  }
  const photos = places.filter(p => p.image).length;
  console.log(`OK: объектов ${places.length}, с фото ${photos}`);
}

(async () => {
  const places = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  if (!process.argv.includes('--check')) {
    await fill(places);
    check(places);
    fs.writeFileSync(FILE, '[\n' + places.map(p => JSON.stringify(p)).join(',\n') + '\n]\n');
  } else {
    check(places);
  }
})().catch(e => { console.error(e.message); process.exit(1); });
