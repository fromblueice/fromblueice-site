/* Finder-style column browser (Region > Icefield > Meteorite origin > Meteorites > Meteorite card).
   Plain JavaScript. Reads the filtered data that browse.js publishes on window.FBI, so it follows the
   origin chips and the year range. Deeper levels open as new columns to the right; on phones only the
   deepest column is shown, with a breadcrumb and a Back button. */
(function () {
  'use strict';
  var FBI = window.FBI;
  var COLW = 236, PAGE = 100;
  var fs = {region: null, forg: null, met: null, more: 0};
  var D, ORG, R, state, regionOfSite = {};
  var colsEl, crumbsEl, panel, pending = null, lastCount = 0;

  function el(id) { return document.getElementById(id); }
  function esc(s) { return escapeHtml(String(s)); }
  function fmt(n) { return Number(n).toLocaleString(window.FBII18N ? FBII18N.locale : 'en'); }
  function T(key, en, vars) { return window.t ? t(key, en, vars) : String(en); }
  function TN(key, n, one, other, vars) { return window.tn ? tn(key, n, one, other, vars) : String(n === 1 ? one : other).replace('{n}', fmt(n)); }
  function ORG_L(o, f) { return window.tOrg ? tOrg(o, f || 'label') : o[f || 'label']; }
  function AREA(i) { return T('area.' + i, FBI.AREAS[i][0]); }
  function narrow() { return window.matchMedia && window.matchMedia('(max-width: 900px)').matches; }
  function calm() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function fmtMass(g) {
    if (!g) return '—';
    if (g >= 1000) return fmt(Math.round(g / 10) / 100) + ' kg';
    return g >= 10 ? (Math.round(g * 10) / 10) + ' g' : (Math.round(g * 1000) / 1000) + ' g';
  }
  function nameHref(r) {
    var id = r[R.name].replace(/ /g, '');
    return 'meteorite/' + encodeURIComponent(id);
  }

  /* ---------- state hooks used by browse.js (URL state, reset) ---------- */
  FBI.hashWrite = function (p) {
    if (fs.region !== null) p.push('r=' + fs.region);
    if (fs.forg !== null && state && state.site) p.push('f=' + ORG[fs.forg].id);
    if (fs.met && state && state.site) p.push('m=' + fs.met);
  };
  FBI.hashRead = function (k, v) {
    var o = FBI.ORG;
    if (k === 'r' && /^\d$/.test(v) && +v < FBI.AREAS.length) fs.region = +v;
    else if (k === 'f') { for (var i = 0; i < o.length; i++) if (o[i].id === v) fs.forg = i; }
    else if (k === 'm' && /^[A-Za-z0-9]{3,14}$/.test(v)) fs.met = v;
  };
  FBI.finderReset = function () { fs.region = null; fs.forg = null; fs.met = null; fs.more = 0; };
  FBI.finderCurrentRow = function () { return fs.met ? cardRow : null; };
  var pendingMet = null;
  /* Open one meteorite's card (used by the map's find points): icefield, its origin group, then the card. */
  FBI.finderOpenMeteorite = function (row, how) {
    pendingMet = {id: row[R.name].replace(/ /g, ''), org: row[R.org]};
    FBI.pickSite(row[R.site], how || 'tap');
    pendingMet = null;
  };
  FBI.finderOpenSite = function (k) {
    fs.region = regionOf(k); fs.forg = null; fs.met = null; fs.more = 0;
    if (pendingMet) { fs.forg = pendingMet.org; fs.met = pendingMet.id; }
    if (FBI.mapZoomArea && FBI.mapLoaded) { /* keep the map where the user has it; the marker is highlighted */ }
  };
  FBI.setRegion = function (i, fromMap) {
    if (i === fs.region) return;
    setRegion(i, !fromMap);
  };
  FBI.finderReveal = function (how) {
    render();
    scrollToNewest();
    if (narrow()) {
      panel.scrollIntoView({block: 'start', behavior: calm() ? 'auto' : 'smooth'});
    }
    if (how === 'key') {
      var h = colsEl.querySelector('.fcol:last-child h3, .fcol:last-child button');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({preventScroll: false}); }
    }
  };

  function regionOf(k) {
    if (regionOfSite[k] !== undefined) return regionOfSite[k];
    return null;
  }

  /* ---------- actions ---------- */
  function setRegion(i, zoomMap) {
    fs.region = i; fs.forg = null; fs.met = null; fs.more = 0;
    if (state.site && (i === null || regionOf(state.site) !== i)) { FBI.clearSite(); }
    else { render(); FBI.writeHash(); }
    if (zoomMap && FBI.mapZoomArea && FBI.mapLoaded) FBI.mapZoomArea(i);
  }
  function clearAll() {
    fs.region = null; fs.forg = null; fs.met = null; fs.more = 0;
    if (FBI.mapZoomArea && FBI.mapLoaded) FBI.mapZoomArea(null);
    if (state.site) FBI.clearSite(); else { render(); FBI.writeHash(); }
  }
  function goBack() {
    if (fs.met) { fs.met = null; render(); FBI.writeHash(); }
    else if (state.site) { fs.forg = null; fs.more = 0; FBI.clearSite(); }
    else if (fs.region !== null) setRegion(null, true);
  }

  /* ---------- data helpers ---------- */
  function siteData(k) { return FBI.siteMap[k]; }
  function areaSites(i) {
    var codes = FBI.AREAS[i][1].split(' ');
    return codes.map(siteData).filter(function (d) { return d && d.n > 0; });
  }
  function siteRows(d) {
    var rows = d.v;
    if (fs.forg !== null) rows = rows.filter(function (r) { return r[R.org] === fs.forg; });
    return rows.slice().sort(function (a, b) { return b[R.mass] - a[R.mass] || (a[R.name] < b[R.name] ? -1 : 1); });
  }

  /* ---------- column markup ---------- */
  function item(col, key, selected, html, deeper, extra) {
    return '<li><button type="button" class="fitem' + (selected ? ' sel' : '') + '" data-col="' + col + '" data-key="' + esc(key) + '"' +
      ' aria-pressed="' + (selected ? 'true' : 'false') + '"' + (extra || '') + '>' + html +
      (deeper ? '<span class="fgo" aria-hidden="true">›</span>' : '') + '</button></li>';
  }
  function column(id, title, body, note) {
    return {id: id, html: '<h3 id="fh-' + id + '" tabindex="-1">' + esc(title) + '</h3>' + (note ? '<p class="small mut fnote">' + note + '</p>' : '') +
      '<div class="fscroll">' + body + '</div>'};
  }

  function columns() {
    var cols = [], i, d;
    cardRow = null;
    // 1 Region
    var h = '<ul>';
    FBI.AREAS.forEach(function (a, i) {
      var ss = areaSites(i), n = 0;
      ss.forEach(function (d) { n += d.n; });
      h += item('region', i, fs.region === i, '<span class="ft">' + esc(AREA(i)) + '</span><span class="fc">' + fmt(n) + '</span>', true,
        n ? '' : ' disabled');
    });
    cols.push(column('region', T('finder.region', 'Region'), h + '</ul>', T('finder.region_note', 'Convenience groups of icefields, not official regions.')));
    // 2 Sites
    if (fs.region !== null) {
      h = '<ul>';
      areaSites(fs.region).sort(function (a, b) { return b.n - a.n; }).forEach(function (d) {
        h += item('site', d.k, state.site === d.k, '<span class="ft">' + esc(d.s.n) + ' <span class="mut">(' + esc(d.k) + ')</span></span><span class="fc">' + fmt(d.n) + '</span>', true);
      });
      if (h === '<ul>') h += '<li class="fempty">' + T('finder.no_site_in_region', 'No icefield in this region has meteorites under the current filters.') + '</li>';
      cols.push(column('site', T('col.icefield', 'Icefield'), h + '</ul>'));
    }
    // 3 Origin groups at the site, 4 meteorites
    if (state.site) {
      d = siteData(state.site);
      var sname = (FBI.D.sites[state.site] || {n: state.site}).n;
      if (!d) {
        cols.push(column('org', T('finder.origin_at', 'Meteorite origin at {site}', {site: state.site}), '<p class="fempty">' + T('finder.no_met_at_site', 'No meteorites at {site} match the current filters. Use All in the Meteorite origin section above.', {site: esc(sname)}) + '</p>'));
      } else {
        h = '<ul>' + item('org', '', fs.forg === null, '<span class="ft">' + T('finder.all_origins', 'All origins') + '</span><span class="fc">' + fmt(d.n) + '</span>', true);
        d.mix.slice().sort(function (a, b) { return b.n - a.n; }).forEach(function (x) {
          h += item('org', x.o, fs.forg === x.o, '<span class="sw o-' + ORG[x.o].id + '" aria-hidden="true"></span><span class="ft">' + esc(ORG_L(ORG[x.o])) + '</span><span class="fc">' + fmt(x.n) + '</span>', true);
        });
        cols.push(column('org', T('finder.origin_at', 'Meteorite origin at {site}', {site: state.site}), h + '</ul>', T('finder.origin_note', 'What the meteorites came from: asteroid, Moon, Mars, and so on.')));
        var rows = siteRows(d), shown = Math.min(rows.length, PAGE + fs.more * PAGE);
        if (fs.met) {                                  // make sure the chosen meteorite is in the visible part of the list
          for (i = 0; i < rows.length; i++) if (rows[i][R.name].replace(/ /g, '') === fs.met) break;
          if (i < rows.length && i >= shown) { fs.more = Math.ceil((i + 1) / PAGE) - 1; shown = Math.min(rows.length, PAGE + fs.more * PAGE); }
        }
        // compact origin chips for phones (the origin column is hidden there)
        var chips = '<p class="fchipl">' + T('finder.origin_at', 'Meteorite origin at {site}', {site: esc(state.site)}) + '</p><div class="fochips" role="group" aria-label="' + T('finder.origin_at_aria', 'Meteorite origin at this icefield') + '">' +
          '<button type="button" class="fchip' + (fs.forg === null ? ' sel' : '') + '" data-col="org" data-key="" aria-pressed="' + (fs.forg === null) + '">' + T('home.o_all', 'All') + '</button>' +
          d.mix.slice().sort(function (a, b) { return b.n - a.n; }).map(function (x) {
            return '<button type="button" class="fchip' + (fs.forg === x.o ? ' sel' : '') + '" data-col="org" data-key="' + x.o + '" aria-pressed="' + (fs.forg === x.o) + '"><span class="sw o-' + ORG[x.o].id + '" aria-hidden="true"></span>' + esc(ORG_L(ORG[x.o])) + ' ' + fmt(x.n) + '</button>';
          }).join('') + '</div>';
        h = chips + '<ul>';
        for (i = 0; i < shown; i++) {
          var r = rows[i], id = r[R.name].replace(/ /g, '');
          h += item('met', id, fs.met === id, '<span class="ft">' + esc(r[R.name]) + ' <span class="mut">' + esc(FBI.D.sub[r[R.sub]] || '') + '</span></span><span class="fc">' + fmtMass(r[R.mass]) + '</span>', true);
        }
        h += '</ul>' + (shown < rows.length ? '<p><button type="button" class="fmore" data-col="more">' + T('finder.show_more', 'Show {k} more ({left} left)', {k: Math.min(PAGE, rows.length - shown), left: fmt(rows.length - shown)}) + '</button></p>' : '');
        cols.push(column('met', TN('count.meteorites', rows.length, '{n} meteorite', '{n} meteorites') + ' · ' + state.site, h,
          T('finder.heaviest_first', 'Heaviest first. Pick one for its card.')));
      }
    }
    // 5 Meteorite card
    if (fs.met && state.site && siteData(state.site)) {
      var row = null, rs = siteData(state.site).v;
      for (i = 0; i < rs.length; i++) if (rs[i][R.name].replace(/ /g, '') === fs.met) { row = rs[i]; break; }
      if (row) { cardRow = row; cols.push(column('card', row[R.name], cardHtml(row))); }
      else fs.met = null;
    }
    return cols;
  }

  var cardRow = null;
  /* One small line under the card: where the find position comes from (only for meteorites that have one). */
  function fillPos() {
    var p = colsEl.querySelector('.fpos');
    if (!p || !cardRow || p.getAttribute('data-done') === p.getAttribute('data-pos')) return;
    var row = cardRow, id = p.getAttribute('data-pos');
    FBI.loadFinds().then(function (f) {
      var i = f.byRow[FBI.rowIndex(row)];
      if (i === undefined || p.getAttribute('data-pos') !== id) return;
      p.innerHTML = T('met.f_find_position', 'Find position (approximate)') + ': ' + fmtLL(f.la[i], f.lo[i]) + '<br>' + findNoteHtml();
      p.setAttribute('data-done', id);
    }).catch(function () { /* optional */ });
  }

  function cardHtml(r) {
    var o = ORG[r[R.org]], site = FBI.D.sites[r[R.site]] || {n: r[R.site]}, id = r[R.name].replace(/ /g, '');
    var nl = r[R.nl], vol = Math.floor(nl / 10), no = nl % 10;
    var ref = nl ? originalRef(FBI.D, nl, r[R.page], r[R.match], (FBI.D.pg || {})[id], true) : T('finder.no_issue', 'No newsletter issue is recorded in the catalog.');
    return '<dl class="fcard">' +
      '<dt>' + T('col.classification', 'Classification') + '</dt><dd>' + esc(FBI.D.sub[r[R.sub]] || FBI.D.cls[r[R.cls]]) + '</dd>' +
      '<dt>' + T('met.f_origin', 'Meteorite origin') + '</dt><dd><span class="sw o-' + o.id + '" aria-hidden="true"></span>' + esc(ORG_L(o)) + '</dd>' +
      '<dt>' + T('met.f_found_at', 'Found at') + '</dt><dd>' + esc(site.n) + ' (' + esc(r[R.site]) + ')</dd>' +
      '<dt>' + T('met.f_collected', 'Collected') + '</dt><dd>' + (r[R.year] || '—') + '</dd>' +
      '<dt>' + T('met.f_original_mass', 'Original mass') + '</dt><dd>' + fmtMass(r[R.mass]) + '</dd>' +
      '<dt>' + T('finder.newsletter', 'Newsletter') + '</dt><dd>' + ref + (nl ? ' <a class="small" href="amn/site/index.html#' + vol + '-' + no + '">(' + T('finder.same_issue_here', 'same issue here') + ')</a>' : '') + '</dd>' +
      '</dl><p class="fpos small" data-pos="' + esc(id) + '"></p><p><a class="fopen" href="' + nameHref(r) + '">' + T('finder.open_full', 'Open the full page for {name}', {name: esc(r[R.name])}) + '</a></p>';
  }

  /* ---------- render ---------- */
  function crumbs(cols) {
    var parts = [];
    if (fs.region !== null) parts.push(['region', AREA(fs.region)]);
    if (state.site) parts.push(['site', state.site]);
    if (state.site && fs.forg !== null) parts.push(['org', ORG_L(ORG[fs.forg])]);
    if (fs.met && cols.some(function (c) { return c.id === 'card'; })) parts.push(['met', fs.met]);
    var h = '<button type="button" class="fback" data-act="back"' + (parts.length ? '' : ' hidden') + '>‹ ' + T('finder.back', 'Back') + '</button><ol>';
    parts.forEach(function (p, i) {
      h += '<li>' + (i < parts.length - 1 ? '<button type="button" class="fcr" data-act="crumb" data-lvl="' + p[0] + '">' + esc(p[1]) + '</button>' : '<span aria-current="location">' + esc(p[1]) + '</span>') + '</li>';
    });
    h += '</ol>' + (parts.length ? '<button type="button" class="fclear" data-act="clear" aria-label="' + T('finder.clear_aria', 'Clear the whole selection') + '">✕ ' + T('finder.clear', 'Clear') + '</button>' : '');
    return h || '';
  }

  function render() {
    if (!state) return;
    // derive the region from a site given in the URL
    if (state.site && fs.region === null) fs.region = regionOf(state.site);
    if (!state.site) { fs.forg = null; if (fs.met) fs.met = null; }
    var cols = columns();
    // reconcile columns (keep scroll positions of columns that stay)
    var existing = {};
    Array.prototype.forEach.call(colsEl.children, function (c) { existing[c.getAttribute('data-col')] = c; });
    var order = [];
    cols.forEach(function (c) {
      var node = existing[c.id];
      if (!node) {
        node = document.createElement('section');
        node.className = 'fcol';
        node.setAttribute('data-col', c.id);
        node.setAttribute('aria-labelledby', 'fh-' + c.id);
      }
      if (node.getAttribute('data-h') !== c.html) {
        var sc = node.querySelector('.fscroll'), top = sc ? sc.scrollTop : 0;
        node.innerHTML = c.html;
        node.setAttribute('data-h', c.html);
        var nsc = node.querySelector('.fscroll');
        if (nsc && top) nsc.scrollTop = top;
      }
      order.push(node);
      delete existing[c.id];
    });
    for (var k in existing) colsEl.removeChild(existing[k]);
    order.forEach(function (node, i) { if (colsEl.children[i] !== node) colsEl.insertBefore(node, colsEl.children[i] || null); });
    Array.prototype.forEach.call(colsEl.children, function (n, i) { n.classList.toggle('cur', i === colsEl.children.length - 1); });
    crumbsEl.innerHTML = crumbs(cols);
    fillPos();
    if (FBI.mapHighlight) FBI.mapHighlight(fs.met ? cardRow : null);
    // panel width grows with the number of open columns (wide screens)
    var main = el('main');
    if (!narrow()) main.style.setProperty('--fw', Math.round(Math.min(window.innerWidth * 0.62, Math.max(360, cols.length * COLW + 28))) + 'px');
    else main.style.removeProperty('--fw');
    panel.setAttribute('data-n', cols.length);
    if (cols.length !== lastCount) { lastCount = cols.length; scrollToNewest(); }
    if (pending) {
      var b = colsEl.querySelector('button[data-col="' + pending.col + '"][data-key="' + pending.key + '"]');
      if (b) b.focus({preventScroll: true});
      pending = null;
    }
  }
  function scrollToNewest() {
    var go = function () { colsEl.scrollTo ? colsEl.scrollTo({left: colsEl.scrollWidth, behavior: calm() ? 'auto' : 'smooth'}) : (colsEl.scrollLeft = colsEl.scrollWidth); };
    // after the panel width transition has started
    setTimeout(go, 30);
  }

  /* ---------- events ---------- */
  function onClick(e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b || !panel.contains(b)) return;
    var col = b.getAttribute('data-col'), key = b.getAttribute('data-key'), act = b.getAttribute('data-act');
    if (e.detail === 0 && col && col !== 'more') pending = {col: col, key: key};
    if (act === 'clear') return clearAll();
    if (act === 'back') return goBack();
    if (act === 'crumb') {
      var lvl = b.getAttribute('data-lvl');
      fs.met = null;
      if (lvl === 'region') { fs.forg = null; if (state.site) { FBI.clearSite(); return; } }
      else if (lvl === 'site') fs.forg = null;
      render(); FBI.writeHash(); return;
    }
    if (col === 'region') setRegion(+key, true);
    else if (col === 'site') { FBI.pickSite(key, e.detail === 0 ? 'none' : 'none'); }
    else if (col === 'org') { fs.forg = key === '' ? null : +key; fs.met = null; fs.more = 0; render(); FBI.writeHash(); }
    else if (col === 'met') { fs.met = key; render(); FBI.writeHash(); }
    else if (col === 'more') { fs.more++; render(); }
  }
  function onKey(e) {
    var b = e.target;
    if (!b.classList || !b.classList.contains('fitem')) return;
    var colNode = b.closest('.fcol'), list = Array.prototype.slice.call(colNode.querySelectorAll('.fitem:not([disabled])')), i = list.indexOf(b);
    var key = e.key, tgt = null;
    if (key === 'ArrowDown') tgt = list[Math.min(list.length - 1, i + 1)];
    else if (key === 'ArrowUp') tgt = list[Math.max(0, i - 1)];
    else if (key === 'Home') tgt = list[0];
    else if (key === 'End') tgt = list[list.length - 1];
    else if (key === 'ArrowRight') {
      var next = colNode.nextElementSibling;
      if (next) tgt = next.querySelector('.fitem.sel') || next.querySelector('.fitem');
    } else if (key === 'ArrowLeft') {
      var prev = colNode.previousElementSibling;
      if (prev) tgt = prev.querySelector('.fitem.sel') || prev.querySelector('.fitem');
    } else return;
    e.preventDefault();
    if (tgt) { tgt.focus(); if (tgt.scrollIntoView) tgt.scrollIntoView({block: 'nearest', inline: 'nearest'}); }
  }

  FBI.onUpdate(function () {
    if (!state) {
      D = FBI.D; ORG = FBI.ORG; R = FBI.R; state = FBI.state;
      panel = el('finder'); colsEl = el('fcols'); crumbsEl = el('fcrumbs');
      FBI.AREAS.forEach(function (a, i) { a[1].split(' ').forEach(function (c) { regionOfSite[c] = i; }); });
      panel.addEventListener('click', onClick);
      panel.addEventListener('keydown', onKey);
      window.addEventListener('resize', debounce(render, 200));
    }
    render();
  });
})();
