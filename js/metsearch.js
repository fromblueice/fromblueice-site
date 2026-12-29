/* "Find a meteorite by name": a combobox that searches all rows of data.json (not only the current filters).
   Tolerant of case, spaces, hyphens and the old four-letter prefixes (ALHA81005 = ALH 81005). Selecting a result
   opens its card in the finder, sets the URL state (#m=...) and focuses its point on the map.
   Plain JavaScript, no library. */
(function () {
  'use strict';
  var FBI = window.FBI, R = FBI.R, siteCount = {}, sitesIdx = [], D, input, list, status, wrapEl, idx = null, items = [], active = -1, lastQ = '', MAX = 10;
  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function fmt(n) { return Number(n).toLocaleString(window.FBII18N ? FBII18N.locale : 'en'); }
  function T(key, en, vars) { return window.t ? t(key, en, vars) : String(en); }
  function TN(key, n, one, other, vars) { return window.tn ? tn(key, n, one, other, vars) : String(n === 1 ? one : other).replace('{n}', fmt(n)); }
  function norm(s) { return String(s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function buildIndex() {
    idx = D.rows.map(function (r, i) { return {k: norm(r[R.name]), r: r, i: i}; });
    idx.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
    // icefields are searchable here too (one search field for phones): name or code
    siteCount = {};
    D.rows.forEach(function (r) { siteCount[r[R.site]] = (siteCount[r[R.site]] || 0) + 1; });
    sitesIdx = Object.keys(D.sites).filter(function (c) { return siteCount[c]; }).map(function (c) {
      return {code: c, name: D.sites[c].n, kc: norm(c), kn: norm(D.sites[c].n)};
    });
  }
  function searchSites(q) {
    if (q.length < 2) return [];
    var starts = [], inside = [];
    sitesIdx.forEach(function (s) {
      if (s.kc === q || s.kn.indexOf(q) === 0) starts.push(s);
      else if (q.length >= 3 && s.kn.indexOf(q) !== -1) inside.push(s);
    });
    return starts.concat(inside).slice(0, 4).map(function (s) { return {site: s.code, name: s.name}; });
  }
  // The old naming scheme wrote the year-of-find letter into the prefix (ALHA81005, EETA79001): accept it
  function variants(q) {
    var v = [q], m = /^([A-Z]{3})A(\d.*)$/.exec(q);
    if (m) v.push(m[1] + m[2]);
    return v;
  }
  function lowerBound(k) {
    var lo = 0, hi = idx.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (idx[mid].k < k) lo = mid + 1; else hi = mid; }
    return lo;
  }
  function search(raw) {
    var q = norm(raw);
    if (q.length < 2) return {res: [], total: 0};
    var seen = {}, pre = [], exact = [], total = 0, vs = variants(q);
    vs.forEach(function (v) {
      for (var j = lowerBound(v); j < idx.length && idx[j].k.indexOf(v) === 0; j++) {
        if (seen[idx[j].i]) continue;
        seen[idx[j].i] = 1; total++;
        if (idx[j].k === v) exact.push(idx[j]); else if (pre.length < MAX) pre.push(idx[j]);
      }
    });
    var res = exact.concat(pre);
    var sres = searchSites(q);
    if (res.length < MAX && q.length >= 3) {          // anything containing the text (e.g. "84001")
      for (var j2 = 0; j2 < idx.length && res.length < MAX; j2++) {
        var e = idx[j2];
        if (!seen[e.i] && e.k.indexOf(q) !== -1) { seen[e.i] = 1; res.push(e); total++; }
      }
    }
    return {res: sres.concat(res.slice(0, MAX)), total: total + sres.length};
  }

  function visible(r) {
    var a = +el('y0').value, b = +el('y1').value;
    if (r[R.year] < a || r[R.year] > b) return false;
    return FBI.orgOn ? FBI.orgOn(r[R.org]) : true;
  }

  function render(raw) {
    var o = search(raw), q = norm(raw);
    items = o.res; active = -1;
    if (q.length < 2) { close(); status.textContent = ''; return; }
    var h = items.map(function (e, n) {
      if (e.site) {
        return '<li role="option" id="mq-o' + n + '" data-n="' + n + '" aria-selected="false" class="mqs"><span class="mqn">' + esc(e.name) + ' (' + esc(e.site) + ')</span> ' +
          '<span class="mqd">' + T('col.icefield', 'Icefield') + ' · ' + TN('count.meteorites', siteCount[e.site], '{n} meteorite', '{n} meteorites') + '</span></li>';
      }
      var r = e.r, org = FBI.ORG[r[R.org]], hid = !visible(r), site = D.sites[r[R.site]] || {n: r[R.site]};
      return '<li role="option" id="mq-o' + n + '" data-n="' + n + '" aria-selected="false"' + (hid ? ' class="hid"' : '') + '>' +
        '<span class="sw o-' + org.id + '" aria-hidden="true"></span><span class="mqn">' + esc(r[R.name]) + '</span> ' +
        '<span class="mqd">' + esc(D.sub[r[R.sub]] || D.cls[r[R.cls]]) + ' · ' + esc(site.n) + ' (' + esc(r[R.site]) + ')' + (r[R.year] ? ' · ' + r[R.year] : '') + '</span>' +
        (hid ? ' <span class="mqh">' + T('search.hidden', 'hidden by current filters; choosing it resets them') + '</span>' : '') + '</li>';
    }).join('');
    if (!items.length) h = '<li class="none" role="presentation">' + T('search.no_contains', 'No meteorite or icefield name contains “{q}”.', {q: esc(raw.trim())}) + '</li>';
    else if (o.total > items.length) h += '<li class="more" role="presentation">' + T('search.more_results', '{n} results match; type more to narrow them down.', {n: fmt(o.total)}) + '</li>';
    list.innerHTML = h; list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    status.textContent = items.length ? TN('search.results', o.total, '{n} result.', '{n} results.') + ' ' + T('search.arrows', 'Use the arrow keys, then Enter.') : T('search.no_match', 'No meteorite or icefield matches.');
  }
  function close() {
    list.hidden = true; list.innerHTML = ''; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1;
  }
  function setActive(n) {
    var os = list.querySelectorAll('[role=option]');
    if (!os.length) return;
    active = (n + os.length) % os.length;
    Array.prototype.forEach.call(os, function (o, i) { o.setAttribute('aria-selected', i === active ? 'true' : 'false'); o.classList.toggle('act', i === active); });
    input.setAttribute('aria-activedescendant', 'mq-o' + active);
    os[active].scrollIntoView({block: 'nearest'});
  }

  function choose(n) {
    var e = items[n];
    if (!e) return;
    if (e.site) {
      close(); input.value = e.name; lastQ = input.value;
      var any = FBI.D.rows.some(function (x) { return x[R.site] === e.site && visible(x); });
      if (!any && FBI.resetFilters) FBI.resetFilters(true);
      status.textContent = T('search.site_opened', '{name} icefield opened.', {name: e.name}) + (any ? '' : ' ' + T('search.filters_reset', 'Your filters were reset because they hid it.'));
      FBI.pickSite(e.site, 'search');
      var tg = window.matchMedia && window.matchMedia('(max-width: 900px)').matches ? el('finder') : el('mapbox');
      if (tg && tg.scrollIntoView) tg.scrollIntoView({block: 'start', behavior: 'auto'});
      return;
    }
    var r = e.r, hidden = !visible(r);
    close(); input.value = r[R.name]; lastQ = input.value;
    if (hidden && FBI.resetFilters) FBI.resetFilters(true);
    status.textContent = T('search.met_opened', '{name} opened.', {name: r[R.name]}) + (hidden ? ' ' + T('search.filters_reset', 'Your filters were reset because they hid it.') : '');
    if (FBI.finderOpenMeteorite) FBI.finderOpenMeteorite(r, 'search');
    if (FBI.mapFocusMeteorite) FBI.mapFocusMeteorite(r); else FBI.pendingFocus = r;
    var target = window.matchMedia && window.matchMedia('(max-width: 900px)').matches ? el('finder') : el('mapbox');
    if (target && target.scrollIntoView) target.scrollIntoView({block: 'start', behavior: 'auto'});
  }

  function init() {
    D = FBI.D; input = el('mq'); list = el('mq-list'); status = el('mq-status'); wrapEl = el('mq-wrap');
    if (!input) return;
    buildIndex();
    input.disabled = false;
    input.addEventListener('input', function () { lastQ = input.value; render(input.value); });
    input.addEventListener('focus', function () { if (input.value && !list.innerHTML) render(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (list.hidden) render(input.value); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (!list.hidden) setActive(active - 1); }
      else if (e.key === 'Enter') { if (!list.hidden && items.length) { e.preventDefault(); choose(active >= 0 ? active : 0); } }
      else if (e.key === 'Escape') { if (!list.hidden) { e.preventDefault(); close(); } else if (input.value) { input.value = ''; status.textContent = ''; } }
    });
    list.addEventListener('mousedown', function (e) { e.preventDefault(); });     // keep focus in the input
    list.addEventListener('click', function (e) {
      var li = e.target.closest ? e.target.closest('[role=option]') : null;
      if (li) choose(+li.getAttribute('data-n'));
    });
    document.addEventListener('click', function (e) { if (!wrapEl.contains(e.target)) close(); });
    wrapEl.addEventListener('focusout', function () { setTimeout(function () { if (!wrapEl.contains(document.activeElement)) close(); }, 0); });
    var clr = el('mq-clear');
    if (clr) clr.addEventListener('click', function () { input.value = ''; status.textContent = ''; close(); input.focus(); });
  }
  FBI.onUpdate(function () { if (!idx) init(); });
})();
