/* Catalog browser: filters, origin legend, site list, meteorite list. Plain JavaScript, no d3.
   The regional map (js/map.js, plain SVG over an image) is optional and loaded on demand; it reads window.FBI. */
(function () {
  'use strict';

  var DATA_URL = 'data.json';
  // Row layout: 0 name, 1 site, 2 class group, 3 classification, 4 year, 5 mass (g), 6 origin, 7 issue (vol*10+no), 8 page (exact only), 9 prebuilt page, 10 page match (0 none, 1 exact, 2 ambiguous)
  var R = {name: 0, site: 1, cls: 2, sub: 3, year: 4, mass: 5, org: 6, nl: 7, page: 8, pb: 9, match: 10};
  var collator = (typeof Intl !== 'undefined' && Intl.Collator) ? new Intl.Collator('en', {numeric: true})
    : {compare: function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }};
  var FBI = window.FBI = {R: R, ready: false, listeners: [], mapLoaded: false,
    // Convenience groupings of the 53 icefield codes for browsing (not official regions)
    AREAS: [
      ['Allan Hills to David Glacier (north)', 'DAV OTT BEC EET RKP ALH ODE MCY DEW PGP MBR ILD TYR CRE'],
      ['Meteorite Hills to Lewis Cliff (central)', 'FIN TEN MET DRP BTN LON GEO MIL BOW CRA SAN MAC LEW'],
      ['Queen Alexandra Range to Shackleton Glacier', 'QUE BUC CMS DOM PRA RBT GRO LAR'],
      ['Amundsen and Scott Glaciers (Queen Maud Mountains)', 'AMU SCO DEV WSG SZA NOD PRE GRA KLE GDR DNG HOW'],
      ['Wisconsin Range to Pensacola Mountains', 'STE PAT TIL PCA WIS LAP']
    ]};

  // Replace markup only when it changed: a re-render between mousedown and mouseup would swallow a tap.
  function setHtml(node, html) { if (node.getAttribute('data-h') !== html) { node.innerHTML = html; node.setAttribute('data-h', html); } }
  function el(id) { return document.getElementById(id); }
  function fmt(n) { return Number(n).toLocaleString(window.FBII18N ? FBII18N.locale : 'en'); }
  function T(key, en, vars) { return window.t ? t(key, en, vars) : String(en); }
  function TN(key, n, one, other, vars) { return window.tn ? tn(key, n, one, other, vars) : String(n === 1 ? one : other).replace('{n}', fmt(n)); }
  function ORG_L(o, f) { return window.tOrg ? tOrg(o, f || 'label') : o[f || 'label']; }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function round2(x) { return Math.round(x * 100) / 100; }
  function fmtMass(g) {
    if (!g) return '—';
    if (g >= 1000) return fmt(round2(g / 1000)) + ' kg';
    if (g >= 10) return g.toLocaleString(window.FBII18N ? FBII18N.locale : 'en', {minimumFractionDigits: 1, maximumFractionDigits: 1}) + ' g';
    return (Math.round(g * 1000) / 1000) + ' g';
  }
  FBI.fmt = fmt;
  FBI.onUpdate = function (fn) { FBI.listeners.push(fn); if (FBI.ready) fn(); };

  fetchJSON(DATA_URL).then(init).catch(function (err) {
    console.error(err);
    el('load-error').hidden = false;
    el('sites-count').textContent = '';
    el('mapstatus').textContent = T('home.catalog_error_short', 'The catalog data could not be loaded.');
  });

  function init(D) {
    var y0 = el('y0'), y1 = el('y1');
    var ORG = D.org, NORG = ORG.length;
    var state = {orgs: allOrgs(), site: null, q: '', sort: 'name', dir: 1, page: 0, size: 50,
      gq: '', gsort: 'n', open: {}, shown: {}};
    FBI.D = D; FBI.state = state; FBI.ORG = ORG;

    function allOrgs() { var o = {}; for (var i = 0; i < NORG; i++) o[i] = true; return o; }
    function orgCount() { var n = 0; for (var k in state.orgs) if (state.orgs[k]) n++; return n; }

    /* Year of find: the catalog year; when it is missing, the season in the specimen number
       (ALH 84001 -> 1984, LAR 06001 -> 2006; seasons 70-99 are 19xx, 00-69 are 20xx). 0 = unknown. */
    var yearOf = new Map();
    function seasonYear(name) {
      var m = /^[A-Z]+\s*(\d{5,})$/.exec(String(name).toUpperCase());
      if (!m) return 0;
      var yy = +m[1].slice(0, 2);
      return yy >= 70 ? 1900 + yy : 2000 + yy;
    }
    function findYear(r) {
      var y = yearOf.get(r);
      if (y === undefined) { y = +r[R.year] > 0 ? +r[R.year] : seasonYear(r[R.name]); yearOf.set(r, y); }
      return y;
    }
    var Y0 = 9999, Y1 = 0, NUNKNOWN = 0;
    D.rows.forEach(function (r) { var y = findYear(r); if (y > 0) { if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; } else NUNKNOWN++; });
    var yunk = el('yunk');
    if (NUNKNOWN && yunk) el('yunk-label').hidden = false;
    var yr0 = el('yr0'), yr1 = el('yr1'), slider = el('year-slider');
    if (slider) {
      [yr0, yr1].forEach(function (e) { e.min = Y0; e.max = Y1; });
      slider.hidden = false;
    }
    function includeUnknown() { return !yunk || !NUNKNOWN || yunk.checked; }
    y0.value = Y0;
    y1.value = Y1;

    /* ---------- origin legend / filter ---------- */
    var olist = el('origins');
    ORG.forEach(function (o, i) {
      var li = document.createElement('li');
      li.innerHTML = '<label class="ochip" title="' + escapeHtml(ORG_L(o, 'note')) + '"><input type="checkbox" value="' + i + '" checked>' +
        '<span class="ck" aria-hidden="true"></span>' +
        '<span class="sw o-' + o.id + '" aria-hidden="true"></span>' +
        '<span class="olabel">' + escapeHtml(ORG_L(o)) + '</span><span class="ocnt" id="oc' + i + '"></span></label>';
      olist.appendChild(li);
    });
    olist.addEventListener('change', function (e) {
      var i = +e.target.value;
      state.orgs[i] = e.target.checked;
      state.page = 0;
      update();
    });
    function setOrigins(set) {
      state.orgs = set;
      syncControls();
      state.page = 0;
      update();
    }
    function syncControls() {
      Array.prototype.forEach.call(olist.querySelectorAll('input'), function (c) { c.checked = !!state.orgs[+c.value]; });
    }
    el('o-all').addEventListener('click', function () { setOrigins(allOrgs()); });
    el('o-none').addEventListener('click', function () { setOrigins({}); });
    function preset(ids, invert) {
      var set = {};
      range(NORG).forEach(function (i) { if ((ids.indexOf(ORG[i].id) !== -1) !== !!invert) set[i] = true; });
      setOrigins(set);
    }
    el('o-planet').addEventListener('click', function () { preset(['mars', 'moon', 'vesta']); });
    el('o-rare').addEventListener('click', function () { preset(['h', 'l', 'll', 'na'], true); });
    el('o-oc').addEventListener('click', function () { preset(['h', 'l', 'll']); });

    /* ---------- filtering ---------- */
    var base = [], orgCounts = [], sites = [], siteMap = {};

    function applyBase() {
      var a = +y0.value, b = +y1.value;
      orgCounts = range(NORG).map(function () { return 0; });
      base = [];
      var rows = D.rows;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var fy = findYear(r);
        if (fy ? (fy < a || fy > b) : !includeUnknown()) continue;
        orgCounts[r[R.org]]++;
        if (state.orgs[r[R.org]]) base.push(r);
      }
      // per-site aggregates (used by the site list and by the map)
      siteMap = {};
      base.forEach(function (r) {
        var k = r[R.site];
        var d = siteMap[k];
        if (!d) {
          d = siteMap[k] = {k: k, s: D.sites[k] || {n: k, c: '', lat: 0, lon: 0}, n: 0, m: 0, v: [], cnt: range(NORG).map(function () { return 0; }), y0: 9999, y1: 0};
        }
        d.n++; d.m += r[R.mass]; d.v.push(r); d.cnt[r[R.org]]++;
        var y = findYear(r);
        if (y > 0) { if (y < d.y0) d.y0 = y; if (y > d.y1) d.y1 = y; }
      });
      sites = Object.keys(siteMap).map(function (k) {
        var d = siteMap[k], rare = 99;
        d.mix = [];
        d.cnt.forEach(function (n, o) { if (n) { d.mix.push({o: o, n: n}); if (o < rare) rare = o; } });
        d.rare = rare;
        return d;
      });
      FBI.base = base; FBI.sites = sites; FBI.siteMap = siteMap; FBI.orgCounts = orgCounts;
    }

    function listRows() {
      var q = state.q.replace(/\s+/g, '').toUpperCase(), qs = state.q.trim().toLowerCase();
      return base.filter(function (r) {
        return (!state.site || r[R.site] === state.site) &&
          (!q || r[R.name].replace(/ /g, '').toUpperCase().indexOf(q) !== -1 ||
            (D.sub[r[R.sub]] || '').toLowerCase().indexOf(qs) !== -1);
      });
    }

    function nameHref(r) {
      var id = r[R.name].replace(/ /g, '');
      return 'meteorite/' + encodeURIComponent(id);
    }

    function rowHtml(r, withSite) {
      var o = ORG[r[R.org]];
      return '<tr><th scope="row" class="nm"><a href="' + nameHref(r) + '">' + escapeHtml(r[R.name]) + '</a></th>' +
        '<td>' + escapeHtml(D.sub[r[R.sub]] || D.cls[r[R.cls]]) + '</td>' +
        '<td><span class="sw o-' + o.id + '" aria-hidden="true"></span>' + escapeHtml(ORG_L(o)) + '</td>' +
        (withSite ? '<td>' + escapeHtml(r[R.site]) + '</td>' : '') +
        '<td class="num">' + (findYear(r) || '—') + '</td>' +
        '<td class="num">' + fmtMass(r[R.mass]) + '</td>' +
        '<td>' + issueLinks(D, r[R.nl], r[R.page], '', r[R.match], D.pg[r[R.name].replace(/ /g, '')]) + '</td></tr>';
    }

    /* ---------- site list (works without the map) ---------- */
    var sitelist = el('sitelist');

    function siteName(d) { return d.s.n || d.k; }

    function mixHtml(d) {
      return d.mix.map(function (x) {
        return '<li><span class="sw o-' + ORG[x.o].id + '" aria-hidden="true"></span>' + escapeHtml(ORG_L(ORG[x.o])) + ': ' + fmt(x.n) + '</li>';
      }).join('');
    }

    function bodyHtml(d) {
      var rows = d.v.slice().sort(function (a, b) { return b[R.mass] - a[R.mass] || collator.compare(a[R.name], b[R.name]); });
      var shown = Math.min(rows.length, state.shown[d.k] || 50);
      var h = '<ul class="mixlist">' + mixHtml(d) + '</ul>' +
        '<p><button type="button" class="only" data-site="' + escapeHtml(d.k) + '">' + T('sites.only_this', 'List only this site below') + '</button></p>' +
        '<div class="tablewrap"><table class="plain"><thead><tr><th scope="col">' + T('col.name', 'Name') + '</th><th scope="col">' + T('col.classification', 'Classification') + '</th><th scope="col">' + T('col.origin', 'Origin') + '</th>' +
        '<th scope="col" class="num">' + T('col.year', 'Year') + '</th><th scope="col" class="num">' + T('col.mass', 'Mass') + '</th><th scope="col">' + T('col.newsletter', 'Newsletter (original)') + '</th></tr></thead><tbody>';
      for (var i = 0; i < shown; i++) h += rowHtml(rows[i], false);
      h += '</tbody></table></div><p class="small">' + T('sites.showing_heaviest', 'Showing the {shown} heaviest of {total}.', {shown: fmt(shown), total: fmt(rows.length)}) +
        (shown < rows.length ? ' <button type="button" class="more" data-site="' + escapeHtml(d.k) + '">' + T('sites.show_more', 'Show 50 more') + '</button>' : '') + '</p>';
      return h;
    }

    function renderSites() {
      var q = state.gq.trim().toLowerCase();
      var list = sites.filter(function (d) {
        return !q || siteName(d).toLowerCase().indexOf(q) !== -1 || d.k.toLowerCase().indexOf(q) !== -1;
      });
      var key = state.gsort;
      list.sort(function (a, b) {
        if (key === 'n') return b.n - a.n || collator.compare(siteName(a), siteName(b));
        if (key === 'm') return b.m - a.m || collator.compare(siteName(a), siteName(b));
        if (key === 'code') return collator.compare(a.k, b.k);
        return collator.compare(siteName(a), siteName(b));
      });
      var h = '';
      list.forEach(function (d) {
        var open = state.open[d.k];
        h += '<details class="site" data-site="' + escapeHtml(d.k) + '"' + (open ? ' open' : '') + '><summary>' +
          '<span class="gname">' + escapeHtml(siteName(d)) + '</span> <span class="gcode">(' + escapeHtml(d.k) + ')</span> ' +
          '<span class="gn">' + TN('count.meteorites', d.n, '{n} meteorite', '{n} meteorites') + '</span> · ' +
          '<span class="gm">' + fmt(round2(d.m / 1000)) + ' kg</span>' +
          (d.y1 ? ' · <span class="gy">' + (d.y0 === d.y1 ? d.y0 : d.y0 + '–' + d.y1) + '</span>' : '') +
          '</summary><div class="gbody">' + (open ? bodyHtml(d) : '') + '</div></details>';
      });
      if (sitelist.getAttribute('data-h') !== h) { sitelist.innerHTML = h; sitelist.setAttribute('data-h', h); }
      var empty = el('empty'), none = !base.length;
      el('sitebar').hidden = none;
      el('sitelist').hidden = none;
      if (none) {
        empty.hidden = false;
        setHtml(empty, '<p><strong>' + T('empty.none_match', '0 meteorites and 0 icefields match the current selection.') + '</strong> ' +
          (orgCount() === 0 ? T('empty.no_origin', 'No origin is selected.') : T('empty.no_common', 'The origins and years you chose have no meteorites in common.')) +
          ' ' + T('empty.tap_all', 'Tap <strong>All</strong> in the Origin section above to bring everything back, or reset every filter.') + '</p>' +
          '<p><button type="button" class="reset primary">' + T('filters.reset', 'Reset filters') + '</button></p>');
      } else if (!list.length) {
        empty.hidden = false;
        setHtml(empty, '<p><strong>' + T('empty.no_site_match', 'No icefield in the current selection matches “{q}”.', {q: escapeHtml(state.gq.trim())}) + '</strong> ' +
          T('empty.site_search_scope', 'This search only covers the origins and years selected above ({n} icefields).', {n: fmt(sites.length)}) + '</p>' +
          '<p>' + (orgCount() !== NORG || +y0.value !== Y0 || +y1.value !== Y1 ? '<button type="button" class="reset primary" data-keep="1">' + T('empty.search_all', 'Search all origins and years') + '</button> ' : '') +
          '<button type="button" class="clearq">' + T('empty.clear_search', 'Clear the search') + '</button></p>');
      } else {
        empty.hidden = true;
        setHtml(empty, '');
      }
      el('sites-count').textContent = TN('sites.count', sites.length, '{n} icefield with matching meteorites', '{n} icefields with matching meteorites') +
        (list.length !== sites.length ? ' · ' + T('sites.shown', '{n} shown', {n: fmt(list.length)}) : '') + '.';
    }

    sitelist.addEventListener('toggle', function (e) {
      var det = e.target;
      if (!det || !det.getAttribute) return;
      var k = det.getAttribute('data-site');
      if (!k) return;
      if (det.open) {
        state.open[k] = true;
        var body = det.querySelector('.gbody');
        if (body && !body.firstChild && siteMap[k]) body.innerHTML = bodyHtml(siteMap[k]);
      } else {
        delete state.open[k];
      }
    }, true);
    sitelist.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var k = b.getAttribute('data-site');
      if (b.className === 'more') {
        state.shown[k] = (state.shown[k] || 50) + 50;
        var body = b.closest('.gbody');
        body.innerHTML = bodyHtml(siteMap[k]);
        var more = body.querySelector('.more');
        if (more) more.focus();
      } else if (b.className === 'only') {
        state.site = k; state.page = 0;
        update();
        el('list').scrollIntoView({block: 'start'});
      }
    });
    el('gq').addEventListener('input', debounce(function () { state.gq = el('gq').value; renderSites(); }, 150));
    el('gsort').addEventListener('change', function () { state.gsort = el('gsort').value; renderSites(); });

    /* ---------- meteorite list ---------- */
    var lbody = el('lbody'), sorted = [];

    function sortRows(rows) {
      var k = state.sort, dir = state.dir;
      var f = {
        name: function (a, b) { return collator.compare(a[R.name], b[R.name]); },
        sub: function (a, b) { return collator.compare(D.sub[a[R.sub]], D.sub[b[R.sub]]); },
        org: function (a, b) { return a[R.org] - b[R.org]; },
        site: function (a, b) { return collator.compare(a[R.site], b[R.site]); },
        year: function (a, b) { var ya = findYear(a) || 9999, yb = findYear(b) || 9999; return ya - yb; },
        mass: function (a, b) { return a[R.mass] - b[R.mass]; }
      }[k];
      return rows.slice().sort(function (a, b) { return dir * f(a, b) || collator.compare(a[R.name], b[R.name]); });
    }

    function renderList() {
      var n = sorted.length, size = state.size;
      var pages = Math.max(1, Math.ceil(n / size));
      if (state.page >= pages) state.page = pages - 1;
      var from = state.page * size, to = Math.min(n, from + size);
      var html = '';
      for (var i = from; i < to; i++) html += rowHtml(sorted[i], true);
      lbody.innerHTML = html || '<tr><td colspan="7">' + T('list.none', 'No meteorites match the current filters.') + ' <button type="button" class="reset">' + T('filters.reset', 'Reset filters') + '</button></td></tr>';
      el('list-count').textContent = TN('list.matches', n, '{n} meteorite matches', '{n} meteorites match') + (n ? ' · ' + T('list.showing', 'showing {from}–{to}', {from: fmt(from + 1), to: fmt(to)}) : '') + '.';
      el('lpage').textContent = T('list.page_of', 'Page {page} of {pages}', {page: fmt(state.page + 1), pages: fmt(pages)});
      el('lprev').disabled = state.page === 0;
      el('lnext').disabled = state.page >= pages - 1;
      Array.prototype.forEach.call(document.querySelectorAll('#ltable thead th'), function (th) {
        var b = th.querySelector('button');
        if (!b) return;
        th.setAttribute('aria-sort', b.getAttribute('data-k') === state.sort ? (state.dir > 0 ? 'ascending' : 'descending') : 'none');
      });
    }
    function refreshList() { sorted = sortRows(listRows()); renderList(); }

    /* ---------- update ---------- */
    function update() {
      applyBase();
      orgCounts.forEach(function (n, i) { el('oc' + i).textContent = fmt(n); });
      var mass = 0;
      base.forEach(function (r) { mass += r[R.mass]; });
      el('sn').textContent = fmt(base.length);
      el('sm').textContent = fmt(Math.round(mass / 1000));
      el('ss').textContent = sites.length;
      var on = orgCount();
      el('osum').textContent = (on === 0 ? T('origin.none_selected', 'No origin selected. Tap All, or choose one or more origins above.') :
        (on === NORG ? T('origin.all_n', 'All {n} origins', {n: NORG}) : T('origin.k_of_n', '{k} of {n} origins', {k: on, n: NORG}))) + ' · ' + TN('count.meteorites', base.length, '{n} meteorite', '{n} meteorites') +
        ' · ' + TN('count.icefields', sites.length, '{n} icefield', '{n} icefields');
      var chip = el('site-chip'), top = el('site-top');
      if (state.site) {
        var nm = escapeHtml((D.sites[state.site] || {n: state.site}).n), cd = escapeHtml(state.site);
        chip.hidden = false;
        chip.innerHTML = '<button type="button" class="site-clear" aria-label="' + T('chip.icefield', 'Icefield:') + ' ' + cd + ' (' + nm + ') ✕ ' + T('chip.clear_aria', 'Clear the icefield filter and show all icefields') + '">' + T('chip.icefield', 'Icefield:') + ' ' + cd + ' (' + nm + ') ✕</button>';
        top.hidden = false;
        top.innerHTML = '<button type="button" class="site-clear" aria-label="' + T('chip.icefield', 'Icefield:') + ' ' + cd + ' (' + nm + ') ✕ ' + T('chip.clear_aria', 'Clear the icefield filter and show all icefields') + '">' + T('chip.icefield', 'Icefield:') + ' ' + cd + ' (' + nm + ') ✕</button> ' +
          '<a href="#list">' + TN('chip.jump', base.filter(function (r) { return r[R.site] === state.site; }).length, 'Jump to its {n} meteorite', 'Jump to its {n} meteorites') + '</a>';
      } else {
        chip.hidden = true; chip.textContent = '';
        top.hidden = true; top.textContent = '';
      }
      renderSites();
      refreshList();
      writeHash();
      FBI.ready = true;
      FBI.listeners.forEach(function (fn) { fn(); });
    }
    FBI.update = update;

    function selectSite(k, scroll) {
      state.site = state.site === k ? null : k;
      state.page = 0;
      update();
      if (scroll && state.site) {
        var h = el('list-h'), calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el('list').scrollIntoView({block: 'start', behavior: calm ? 'auto' : 'smooth'});
        h.setAttribute('tabindex', '-1');
        h.focus({preventScroll: true});
      }
    }
    FBI.selectSite = selectSite;
    // Choose a site (never toggles off). Used by the map, the finder panel and keyboard activation.
    FBI.pickSite = function (k, how) {
      state.site = k; state.page = 0;
      if (FBI.finderOpenSite) FBI.finderOpenSite(k);
      update();
      if (FBI.finderReveal) FBI.finderReveal(how);
    };
    FBI.writeHash = writeHash;
    FBI.orgOn = function (o) { return !!state.orgs[o]; };
    FBI.resetFilters = function (keepSearch) { resetFilters(keepSearch); };
    /* Find positions (Tollenaar et al. 2022): loaded once, on demand, by the map and by the meteorite card. */
    var findsP = null, rowIdx = null;
    FBI.loadFinds = function () {
      if (!findsP) {
        findsP = fetchJSON('mapdata/finds.json').then(function (f) {
          var byRow = {};
          for (var i = 0; i < f.i.length; i++) byRow[f.i[i]] = i;
          f.byRow = byRow;
          return f;
        });
      }
      return findsP;
    };
    FBI.rowIndex = function (row) {
      if (!rowIdx) { rowIdx = new Map(); D.rows.forEach(function (r, i) { rowIdx.set(r, i); }); }
      return rowIdx.get(row);
    };
    FBI.clearSite = function () { state.site = null; state.page = 0; update(); };

    /* ---------- URL state (hash, so it can be shared) ---------- */
    /* The year range is also written as ?from=1980&to=1990 (and unknown=0), keeping ?lang= and the hash. */
    function writeQuery() {
      if (!history.replaceState) return;
      try {
        var u = new URL(location.href), q = u.searchParams;
        if (+y0.value !== Y0) q.set('from', y0.value); else q.delete('from');
        if (+y1.value !== Y1) q.set('to', y1.value); else q.delete('to');
        if (NUNKNOWN && yunk && !yunk.checked) q.set('unknown', '0'); else q.delete('unknown');
        if (state.sort !== 'name' || state.dir !== 1) { q.set('sort', state.sort); q.set('dir', state.dir > 0 ? 'asc' : 'desc'); }
        else { q.delete('sort'); q.delete('dir'); }
        var next = u.pathname + u.search + u.hash;
        if (next !== location.pathname + location.search + location.hash) history.replaceState(null, '', next);
      } catch (e) { /* URL API missing: hash state still works */ }
    }
    function readQuery() {
      var q;
      try { q = new URLSearchParams(location.search); } catch (e) { return; }
      var f = q.get('from'), t = q.get('to');
      if (f && /^\d{4}$/.test(f)) y0.value = Math.max(Y0, Math.min(Y1, +f));
      if (t && /^\d{4}$/.test(t)) y1.value = Math.max(Y0, Math.min(Y1, +t));
      if (+y0.value > +y1.value) { var tmp = y0.value; y0.value = y1.value; y1.value = tmp; }
      if (yunk && q.get('unknown') === '0') yunk.checked = false;
      var so = q.get('sort');
      if (so && ['name', 'sub', 'org', 'site', 'year', 'mass'].indexOf(so) !== -1) {
        state.sort = so;
        state.dir = q.get('dir') === 'asc' ? 1 : q.get('dir') === 'desc' ? -1 : (so === 'year' || so === 'mass' ? -1 : 1);
      }
    }
    function syncYears() {
      if (!slider) return;
      yr0.value = y0.value; yr1.value = y1.value;
      var span = Math.max(1, Y1 - Y0);
      slider.style.setProperty('--a', ((+y0.value - Y0) / span * 100) + '%');
      slider.style.setProperty('--b', ((+y1.value - Y0) / span * 100) + '%');
    }
    function writeHash() {
      var p = [];
      if (orgCount() !== NORG) p.push('o=' + range(NORG).filter(function (i) { return state.orgs[i]; }).map(function (i) { return ORG[i].id; }).join('.'));
      if (+y0.value !== Y0 || +y1.value !== Y1) p.push('y=' + y0.value + '-' + y1.value);
      writeQuery();
      if (state.site) p.push('s=' + state.site);
      if (FBI.hashWrite) FBI.hashWrite(p);
      var h = p.length ? '#' + p.join('&') : '';
      if (location.hash !== h && (h || /^#[oysrfm]=/.test(location.hash)) && history.replaceState) {
        history.replaceState(null, '', location.pathname + location.search + h);
      }
    }
    function readHash() {
      var raw = location.hash.replace(/^#/, '');
      if (!/^[oysrfm]=/.test(raw)) return false;
      raw.split('&').forEach(function (kv) {
        var i = kv.indexOf('='), k = kv.slice(0, i), v = kv.slice(i + 1);
        if (k === 'o') {
          var ids = v.split('.');
          state.orgs = {};
          range(NORG).forEach(function (j) { if (ids.indexOf(ORG[j].id) !== -1) state.orgs[j] = true; });
        } else if (k === 'y' && /^\d{4}-\d{4}$/.test(v)) { y0.value = v.slice(0, 4); y1.value = v.slice(5); }
        else if (k === 's' && D.sites[v]) state.site = v;
        else if (FBI.hashRead) FBI.hashRead(k, v);
      });
      return true;
    }

    /* ---------- reset ---------- */
    function resetFilters(keepSearch) {
      state.orgs = allOrgs(); state.site = null; state.page = 0; state.open = {}; state.shown = {};
      if (FBI.finderReset) FBI.finderReset();
      y0.value = Y0; y1.value = Y1;
      if (yunk) yunk.checked = true;
      syncYears();
      state.q = ''; el('lq').value = '';
      if (!keepSearch) { state.gq = ''; el('gq').value = ''; }
      syncControls();
      update();
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      if (b.classList.contains('reset')) {
        resetFilters(b.getAttribute('data-keep') === '1');
        el('origin-bar').scrollIntoView({block: 'start'});
      } else if (b.classList.contains('site-clear')) {
        selectSite(state.site);
      } else if (b.classList.contains('clearq')) {
        state.gq = ''; el('gq').value = ''; renderSites(); el('gq').focus();
      }
    });

    /* ---------- events ---------- */
    function clampYears(changed) {
      var a = +y0.value, b = +y1.value;
      if (!a) y0.value = a = Y0;
      if (!b) y1.value = b = Y1;
      y0.value = a = Math.max(Y0, Math.min(Y1, a));
      y1.value = b = Math.max(Y0, Math.min(Y1, b));
      if (a > b) { if (changed === y1) y0.value = b; else y1.value = a; }
    }
    [y0, y1].forEach(function (e) { e.addEventListener('change', function () { clampYears(e); syncYears(); state.page = 0; update(); }); });
    if (slider) {
      yr0.addEventListener('input', function () {
        if (+yr0.value > +y1.value) yr0.value = y1.value;
        y0.value = yr0.value; syncYears(); state.page = 0; update();
      });
      yr1.addEventListener('input', function () {
        if (+yr1.value < +y0.value) yr1.value = y0.value;
        y1.value = yr1.value; syncYears(); state.page = 0; update();
      });
    }
    if (yunk) yunk.addEventListener('change', function () { state.page = 0; update(); });
    var lsort = el('lsort');
    function syncSort() {
      if (!lsort) return;
      var v = state.sort + ':' + (state.dir > 0 ? 1 : -1);
      var has = Array.prototype.some.call(lsort.options, function (o) { return o.value === v; });
      if (!has) {
        var o = document.createElement('option');
        o.value = v;
        o.textContent = sortLabel(state.sort, state.dir);
        o.setAttribute('data-extra', '1');
        lsort.appendChild(o);
      }
      Array.prototype.slice.call(lsort.querySelectorAll('option[data-extra]')).forEach(function (o) { if (o.value !== v) o.remove(); else o.textContent = sortLabel(state.sort, state.dir); });
      lsort.value = v;
    }
    function sortLabel(k, dir) {
      var names = {name: T('col.name', 'Name'), sub: T('col.classification', 'Classification'), org: T('col.origin', 'Origin'), site: T('col.icefield', 'Icefield'), year: T('col.year', 'Year'), mass: T('col.mass', 'Mass')};
      return names[k] + (dir > 0 ? ' ↑' : ' ↓');
    }
    if (lsort) lsort.addEventListener('change', function () {
      var parts = lsort.value.split(':');
      state.sort = parts[0]; state.dir = +parts[1];
      state.page = 0;
      syncSort();
      refreshList();
      writeQuery();
    });
    el('lq').addEventListener('input', debounce(function () { state.q = el('lq').value; state.page = 0; refreshList(); }, 150));
    el('lsize').addEventListener('change', function () { state.size = +el('lsize').value; state.page = 0; renderList(); });
    el('lprev').addEventListener('click', function () { state.page--; renderList(); el('list-count').scrollIntoView({block: 'nearest'}); });
    el('lnext').addEventListener('click', function () { state.page++; renderList(); el('list-count').scrollIntoView({block: 'nearest'}); });
    el('ltable').querySelector('thead').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-k]');
      if (!b) return;
      var k = b.getAttribute('data-k');
      if (state.sort === k) state.dir = -state.dir;
      else { state.sort = k; state.dir = (k === 'year' || k === 'mass') ? -1 : 1; }
      state.page = 0;
      syncSort();
      refreshList();
      writeQuery();
    });
    el('dl').addEventListener('click', function () {
      var MN = ['none', 'exact', 'ambiguous'];
      var csv = 'name,icefield_code,class_group,classification,origin,year,original_mass_g,newsletter_issue,original_url,page_match,pages\n' +
        sorted.map(function (r) {
          var m = r[R.nl] && D.nl[r[R.nl]];
          var mt = r[R.match] || 0, pgs = mt === 1 ? [r[R.page]] : (D.pg[r[R.name].replace(/ /g, '')] || []);
          var url = m && m[2] ? m[2] + (m[1] === 'pdf' && mt === 1 ? '#page=' + r[R.page] : '') : '';
          var issue = r[R.nl] ? Math.floor(r[R.nl] / 10) + ',' + (r[R.nl] % 10) : '';
          return [r[R.name], r[R.site], D.cls[r[R.cls]], D.sub[r[R.sub]], ORG[r[R.org]].label, findYear(r) || '', r[R.mass], issue, url, MN[mt], pgs.join(';')].map(csvCell).join(',');
        }).join('\n');
      downloadCSV('antmet_filtered.csv', csv);
    });
    window.addEventListener('hashchange', function () {
      state.orgs = allOrgs(); state.site = null; y0.value = Y0; y1.value = Y1; state.page = 0;
      if (yunk) yunk.checked = true;
      if (FBI.finderReset) FBI.finderReset();
      readHash();
      readQuery();
      syncYears();
      syncSort();
      syncControls();
      update();
    });

    readHash();
    readQuery();
    syncControls();
    syncYears();
    syncSort();
    update();
    setupMap();
  }

  /* ---------- optional map, loaded on demand ---------- */
  function setupMap() {
    var btn = el('show-map'), status = el('mapstatus');
    var loading = null;
    var saveData = navigator.connection && navigator.connection.saveData;

    function loadScript(src) {
      return new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = assetUrl(src);
        s.onload = resolve;
        s.onerror = function () { reject(new Error('could not load ' + src)); };
        document.head.appendChild(s);
      });
    }
    FBI.loadMap = function () {
      if (loading) return loading;
      btn.hidden = true;
      status.textContent = T('map.loading', 'Loading the map…');
      var slow = setTimeout(function () { status.textContent = T('map.still_loading', 'The map is still loading. The lists below work without it.'); }, 10000);
      loading = loadScript('js/map.js')
        .then(function () { clearTimeout(slow); status.textContent = ''; })
        .catch(function (e) {
          clearTimeout(slow);
          console.error(e);
          loading = null;
          status.textContent = T('map.load_failed', 'The map could not be loaded in this browser or network. The icefield list and the meteorite list below have the same information.');
          btn.textContent = T('map.try_again', 'Try the map again');
          btn.hidden = false;
        });
      return loading;
    };
    btn.addEventListener('click', FBI.loadMap);
    // The map loads on phones too (it is what people come for); only the browser's "Data Saver" setting keeps it behind a button.
    if (saveData) {
      status.textContent = T('map.saver', 'To keep this page light, the map is optional while Data Saver is on. The icefield list below shows where the meteorites were found.');
      btn.textContent = T('map.show', 'Show map');
      btn.hidden = false;
    } else {
      FBI.loadMap();
    }
  }
})();
