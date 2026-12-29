/* Interface language (EN/FR). One set of pages for every language: the English text stays in the HTML
   (fallback, search engines, no JavaScript); this script swaps interface strings for the chosen language
   from /i18n/<lang>.json. Choice: ?lang= in the address, else saved in localStorage, else the browser language if it starts with "fr".
   Markup:
     data-i18n="key"                 text of an element that holds only text
     data-i18n-html="key"            content of an element that holds links or inline markup (dictionary value is HTML)
     data-i18n-attrs="attr:key;..."  attributes (placeholder, aria-label, title, content, alt)
   Scripts use t(key, englishFallback, {vars}) and tOrg(origin, 'label'|'long'|'note').
   Language switch: buttons inserted into the page header. Loaded synchronously in <head>, so the
   dictionary is read before the body is drawn and a French visitor does not see an English flash. */
(function () {
  'use strict';
  var KEY = 'fbi-lang', LANGS = ['en', 'fr'];
  var VERSION = '';
  try {
    var m = /[?&]v=([\w-]+)/.exec(document.currentScript && document.currentScript.src || '');
    if (m) VERSION = m[1];
  } catch (e) { /* ignore */ }

  function stored() {
    try { var v = localStorage.getItem(KEY); return LANGS.indexOf(v) !== -1 ? v : null; } catch (e) { return null; }
  }
  /* ?lang=fr or ?lang=en in the address wins (hreflang alternates use ?lang=fr) and is saved as the choice. */
  function urlLang() {
    try {
      var m = /[?&]lang=([a-z-]+)/i.exec(location.search);
      var v = m ? m[1].toLowerCase().slice(0, 2) : null;
      return LANGS.indexOf(v) !== -1 ? v : null;
    } catch (e) { return null; }
  }
  function detect() {
    var u = urlLang();
    if (u) {
      try { localStorage.setItem(KEY, u); } catch (e) { /* private mode */ }
      return u;
    }
    var s = stored();
    if (s) return s;
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    return /^fr/i.test(String(list[0] || '')) ? 'fr' : 'en';
  }

  var lang = detect(), dict = {}, en = {};

  function load(l) {
    try {
      var x = new XMLHttpRequest();
      x.open('GET', '/i18n/' + l + '.json' + (VERSION ? '?v=' + VERSION : ''), false);
      x.send(null);
      if (x.status >= 200 && x.status < 300) return JSON.parse(x.responseText);
    } catch (e) { /* fall back to the English in the page */ }
    return null;
  }
  en = load('en') || {};
  dict = lang === 'en' ? en : (load(lang) || en);

  function lookup(key) {
    var v = dict[key];
    if (typeof v !== 'string' || v === '') v = en[key];
    return typeof v === 'string' && v !== '' ? v : null;
  }
  function fill(s, vars) {
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? String(vars[k]) : m; });
  }
  /* t(key, englishFallback, vars): dictionary value, else the English written in the code. */
  function t(key, fallback, vars) {
    var v = lookup(key);
    return fill(v === null ? String(fallback === undefined ? key : fallback) : v, vars);
  }
  /* Plural: keys "<key>.one" and "<key>.other". French treats 0 as singular. */
  function tn(key, n, fallbackOne, fallbackOther, vars) {
    var one = lang === 'fr' ? Math.abs(n) < 2 : n === 1;
    vars = vars || {};
    if (vars.n === undefined) vars.n = Number(n).toLocaleString(lang);
    return t(key + (one ? '.one' : '.other'), one ? fallbackOne : fallbackOther, vars);
  }
  function tOrg(o, field) {
    if (!o) return '';
    return t('origin.' + o.id + '.' + field, o[field]);
  }
  function fmtNum(n, opts) { return Number(n).toLocaleString(lang, opts); }

  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  function apply(root) {
    root = root || document;
    var q = function (sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), fn); };
    q('[data-i18n]', function (el) {
      var v = lookup(el.getAttribute('data-i18n'));
      if (v === null) return;
      if (el.childElementCount === 0) el.textContent = v;
    });
    q('[data-i18n-html]', function (el) {
      var v = lookup(el.getAttribute('data-i18n-html'));
      if (v !== null) el.innerHTML = v;
    });
    q('[data-i18n-attrs]', function (el) {
      el.getAttribute('data-i18n-attrs').split(';').forEach(function (pair) {
        var i = pair.indexOf(':');
        if (i < 0) return;
        var v = lookup(pair.slice(i + 1).trim());
        if (v !== null) el.setAttribute(pair.slice(0, i).trim(), v);
      });
    });
    document.documentElement.lang = lang;
    markSwitch();
  }

  function setLang(l) {
    if (LANGS.indexOf(l) === -1 || l === lang) return;
    try { localStorage.setItem(KEY, l); } catch (e) { /* private mode: applies for this page only */ }
    /* Keep ?lang= in step with the switch, otherwise the address would override the click. */
    try {
      var url = new URL(location.href);
      if (url.searchParams.has('lang')) {
        url.searchParams.set('lang', l);
        location.replace(url.toString());
        return;
      }
    } catch (e) { /* fall through to reload */ }
    location.reload();
  }

  var switchEl = null;
  function markSwitch() {
    if (!switchEl) return;
    Array.prototype.forEach.call(switchEl.querySelectorAll('button'), function (b) {
      var on = b.getAttribute('data-lang') === lang;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('on', on);
    });
  }
  function addSwitch() {
    if (switchEl || !document.body) return;
    var host = document.querySelector('body.map header .hdr-links') || document.querySelector('body > header .kicker') ||
      document.querySelector('body.amn > nav') || document.querySelector('body > header') || document.querySelector('body > nav');
    if (!host) return;
    var s = document.createElement('span');
    s.className = 'langsw';
    s.setAttribute('role', 'group');
    s.setAttribute('aria-label', t('lang.group', 'Language'));
    LANGS.forEach(function (l, i) {
      if (i) { var sep = document.createElement('span'); sep.className = 'sep'; sep.setAttribute('aria-hidden', 'true'); sep.textContent = ' / '; s.appendChild(sep); }
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-lang', l);
      b.lang = l;
      b.textContent = l.toUpperCase();
      b.title = l === 'en' ? 'English' : 'Français';
      b.addEventListener('click', function () { setLang(l); });
      s.appendChild(b);
    });
    if (host.classList.contains('hdr-links') || host.classList.contains('kicker')) {
      var sep2 = document.createElement('span');
      sep2.className = 'sep langsw-sep'; sep2.setAttribute('aria-hidden', 'true'); sep2.textContent = ' · ';
      host.appendChild(sep2);
    }
    host.appendChild(s);
    switchEl = s;
    markSwitch();
  }

  window.FBII18N = {lang: lang, t: t, tn: tn, tOrg: tOrg, fmtNum: fmtNum, apply: apply, setLang: setLang,
    locale: lang === 'fr' ? 'fr-FR' : 'en'};
  window.t = t;
  window.tn = tn;
  window.tOrg = tOrg;

  function start() { apply(document); addSwitch(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
