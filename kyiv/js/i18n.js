// Три языка: uk, ru, en. t(key) — строка интерфейса, L(obj) — текст из данных {uk, ru, en}.
(() => {
  const LANGS = ['uk', 'ru', 'en'];
  const KEY = 'kyiv.lang';
  const nav = (navigator.language || '').slice(0, 2).toLowerCase();
  let lang = LANGS.includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : LANGS.includes(nav) ? nav : 'en';
  let dict = {};

  const t = (key) => dict[key] ?? key;
  // текущий язык → uk → первый доступный; обычную строку возвращает как есть
  const L = (o) => o == null ? '' : typeof o !== 'object' ? String(o) : o[lang] ?? o.uk ?? Object.values(o)[0] ?? '';

  function apply() {
    document.documentElement.lang = lang;
    document.title = t('app.title');
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
    for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
  }

  async function setLang(l, save = true) {
    if (!LANGS.includes(l)) return;
    const changed = l !== lang;
    dict = await fetch(`i18n/${l}.json?v=0.6.0`).then((r) => r.json());
    lang = l;
    if (save) localStorage.setItem(KEY, l);
    apply();
    if (changed) window.dispatchEvent(new CustomEvent('kyiv:lang'));
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (b) setLang(b.dataset.lang);
  });

  window.i18n = { t, L, setLang, LANGS, get lang() { return lang; }, ready: setLang(lang, false) };
  window.t = t;
  window.L = L;
})();
