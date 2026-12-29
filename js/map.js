/* Regional map of the Transantarctic Mountains (optional; loaded on demand by browse.js).
   Background: USGS Landsat Image Mosaic of Antarctica (LIMA), public domain, hosted in img/.
   Markers are drawn from the already filtered data in window.FBI; all lists work without this file.
   Plain SVG, no map or chart library. */
(function () {
  'use strict';
  function T(key, en, vars) { return window.t ? t(key, en, vars) : String(en); }
  function TN(key, n, one, other, vars) { return window.tn ? tn(key, n, one, other, vars) : String(n === 1 ? one : other).replace('{n}', fmt(n)); }
  function ORG_L(o, f) { return window.tOrg ? tOrg(o, f || 'label') : o[f || 'label']; }

  var FBI = window.FBI, R = FBI.R, D = FBI.D, ORG = FBI.ORG, NORG = ORG.length;
  var M = D.map;                       // {w, h, img, inset, insetPx, box:[x0,y0,x1,y1], kmpx}
  var NS = 'http://www.w3.org/2000/svg';
  function el(id) { return document.getElementById(id); }
  function fmt(n) { return Number(n).toLocaleString(window.FBII18N ? FBII18N.locale : 'en'); }
  function svgEl(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  var box = el('mapbox'), wrap = el('mapwrap'), svg = el('map'), tip = el('tip');
  box.hidden = false;
  el('mapopts').hidden = false;
  el('charts').hidden = false;
  el('charts2').hidden = false;
  FBI.mapLoaded = true;

  var fsize = el('fsize'), fmode = el('fmode'), zsel = el('mapzoomsel');
  var gView = svgEl('g', {}, svg);
  var img = svgEl('image', {width: M.w, height: M.h, href: assetUrl(M.img)}, gView);
  img.setAttribute('preserveAspectRatio', 'none');
  img.addEventListener('error', function () {
    el('mapstatus').textContent = T('map.image_failed', 'The map image could not be loaded. The icefield list and the meteorite list below have the same information.');
  });
  var gFinds = svgEl('g', {'class': 'finds', 'pointer-events': 'none', 'aria-hidden': 'true'}, svg);
  var gPlaces = svgEl('g', {'class': 'places', 'pointer-events': 'none', 'aria-hidden': 'true'}, svg);
  var gMarks = svgEl('g', {}, svg);
  var gUi = svgEl('g', {'aria-hidden': 'true', 'pointer-events': 'none'}, svg);

  var cw = 800, ch = 640, s0 = 0.4, s = 0.4, tx = 0, ty = 0, maxS = 5;
  var markers = [];                    // {d, g, x, y (image px), r, hit}
  var tipFor = null;

  /* ---------- view (pan / zoom) ---------- */
  function measure() {
    cw = wrap.clientWidth || 800;
    ch = wrap.clientHeight || 640;
    svg.setAttribute('viewBox', '0 0 ' + cw + ' ' + ch);
    s0 = Math.min(cw / M.w, ch / M.h);
    maxS = Math.max(s0 * 14, 2.2);
  }
  function clampView() {
    if (s < s0) s = s0;
    if (s > maxS) s = maxS;
    // The map can always be dragged: the image may leave the view by up to a quarter of the view size,
    // so panning also works at the fitted zoom and when no meteorite matches the filters.
    var w = M.w * s, h = M.h * s, mx = cw * 0.25, my = ch * 0.25;
    tx = Math.max(Math.min(cw - w - mx, (cw - w) / 2), Math.min(tx, Math.max(mx, (cw - w) / 2)));
    ty = Math.max(Math.min(ch - h - my, (ch - h) / 2), Math.min(ty, Math.max(my, (ch - h) / 2)));
  }
  function zoomAt(px, py, factor) {          // keep the image point under (px, py) fixed
    var ns = Math.min(maxS, Math.max(s0, s * factor));
    var f = ns / s;
    tx = px - (px - tx) * f;
    ty = py - (py - ty) * f;
    s = ns;
    clampView();
    render();
  }
  function fitBox(x0, y0, x1, y1) {          // image px box -> fill the view
    var pad = 1.25;
    var bw = Math.max(40, (x1 - x0) * pad), bh = Math.max(40, (y1 - y0) * pad);
    s = Math.min(maxS, Math.max(s0, Math.min(cw / bw, ch / bh)));
    tx = cw / 2 - (x0 + x1) / 2 * s;
    ty = ch / 2 - (y0 + y1) / 2 * s;
    clampView();
    render();
  }
  function reset() { s = s0; tx = (cw - M.w * s) / 2; ty = (ch - M.h * s) / 2; clampView(); render(); }

  /* ---------- markers ---------- */
  function mixText(d) {
    return d.mix.map(function (x) {
      return '<span class="sw o-' + ORG[x.o].id + '"></span>' + escapeHtml(ORG_L(ORG[x.o])) + ': ' + fmt(x.n);
    }).join('<br>');
  }
  function siteLabel(d) {
    return d.k + ', ' + d.s.n + ': ' + TN('count.meteorites', d.n, '{n} meteorite', '{n} meteorites') + ', ' + fmt(Math.round(d.m / 10) / 100) + ' kg. ' +
      d.mix.map(function (x) { return ORG_L(ORG[x.o]) + ': ' + fmt(x.n); }).join(', ') + '. ' + T('map.press_enter', 'Press Enter to list only this icefield.');
  }
  function arcPath(r, a0, a1) {
    var x0 = r * Math.sin(a0), y0 = -r * Math.cos(a0), x1 = r * Math.sin(a1), y1 = -r * Math.cos(a1);
    return 'M0,0L' + x0.toFixed(2) + ',' + y0.toFixed(2) + 'A' + r + ',' + r + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' +
      x1.toFixed(2) + ',' + y1.toFixed(2) + 'Z';
  }

  function buildMarkers() {
    while (gMarks.firstChild) gMarks.removeChild(gMarks.firstChild);
    markers = [];
    var key = fsize.value, mode = fmode.value, state = FBI.state;
    var agg = FBI.sites.filter(function (d) { return d.s && d.s.x !== undefined; });
    var max = 1;
    agg.forEach(function (d) { if (d[key] > max) max = d[key]; });
    agg.sort(function (a, b) { return b[key] - a[key]; });          // big first: drawn first, tab order
    agg.forEach(function (d) {
      var r = 6 + 16 * Math.sqrt(d[key] / max);
      var g = svgEl('g', {'class': 's' + (state.site === d.k ? ' sel' : ''), tabindex: 0, role: 'button',
        'aria-label': siteLabel(d), 'aria-pressed': state.site === d.k ? 'true' : 'false'}, gMarks);
      g.style.pointerEvents = 'none';                                 // pointer taps are handled by the picker below
      var hit = svgEl('circle', {'class': 'hit', r: 22, cx: 0, cy: 0}, g);
      var pie = svgEl('g', {'class': 'pie'}, g);
      var slices = mode === 'rare' ? [{o: d.rare, n: 1}] : d.mix;
      var tot = 0, a = 0;
      slices.forEach(function (x) { tot += x.n; });
      slices.forEach(function (x) {
        var a1 = a + (x.n / tot) * 2 * Math.PI;
        if (slices.length === 1) svgEl('circle', {'class': 'slice', r: 1, fill: ORG[x.o].color}, pie);
        else svgEl('path', {'class': 'slice', d: arcPath(1, a, a1), fill: ORG[x.o].color}, pie);
        a = a1;
      });
      var lbl = svgEl('text', {'class': 'lbl', 'text-anchor': 'middle', 'aria-hidden': 'true'}, g);
      lbl.textContent = d.k;
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); FBI.pickSite(d.k, 'key'); }
      });
      g.addEventListener('click', function (e) { if (e.detail === 0) FBI.pickSite(d.k, 'key'); });   // assistive tech
      g.addEventListener('focus', function () { ensureVisible(m); showTip(m, true); });
      g.addEventListener('blur', hideTip);
      var m = {d: d, g: g, x: d.s.x, y: d.s.y, r: r, hit: hit, pie: pie, lbl: lbl, sel: state.site === d.k};
      markers.push(m);
    });
  }

  function place() {
    var k = s / s0, rm = Math.min(1, 0.5 + 0.12 * (k - 1));
    var placed = [];
    markers.forEach(function (m) {
      var px = m.x * s + tx, py = m.y * s + ty, r = Math.max(3.5, m.r * rm);
      m.px = px; m.py = py; m.pr = r;
      m.g.setAttribute('transform', 'translate(' + px.toFixed(1) + ',' + py.toFixed(1) + ')');
      m.hit.setAttribute('r', Math.max(22, r + 6));
      m.pie.setAttribute('transform', 'scale(' + r.toFixed(2) + ')');
      m.g.setAttribute('visibility', px < -30 || py < -30 || px > cw + 30 || py > ch + 30 ? 'hidden' : 'visible');
    });
    // labels: greedy, biggest first, skip those that would overlap an already placed label or marker label
    markers.forEach(function (m) {
      var w = m.d.k.length * 7.5 + 4, x0 = m.px - w / 2, y0 = m.py + m.pr + 2, y1 = y0 + 14, show = true;
      if (m.px < 0 || m.py < 0 || m.px > cw || m.py > ch) show = false;
      if (show && !m.sel) {
        for (var i = 0; i < placed.length; i++) {
          var p = placed[i];
          if (x0 < p[2] && x0 + w > p[0] && y0 < p[3] && y1 > p[1]) { show = false; break; }
        }
      }
      if (show) placed.push([x0, y0, x0 + w, y1]);
      m.lbl.setAttribute('y', (m.pr + 13).toFixed(1));
      m.lbl.setAttribute('visibility', show ? 'visible' : 'hidden');
    });
    // boxes (circle plus code label) that place names must not cover
    return markers.filter(function (m) { return m.g.getAttribute('visibility') !== 'hidden'; }).map(function (m) {
      var w = m.d.k.length * 7.5 + 4;
      return [Math.min(m.px - m.pr, m.px - w / 2) - 2, m.py - m.pr - 2, Math.max(m.px + m.pr, m.px + w / 2) + 2, m.py + m.pr + 16];
    });
  }

  /* ---------- tooltip ---------- */
  function showTip(m, fromFocus) {
    var d = m.d, counts = {}, y0 = 9999, y1 = 0;
    d.v.forEach(function (r) {
      var c = D.sub[r[R.sub]] || '?';
      counts[c] = (counts[c] || 0) + 1;
      if (r[R.year] > 0) { if (r[R.year] < y0) y0 = r[R.year]; if (r[R.year] > y1) y1 = r[R.year]; }
    });
    var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 4);
    tip.innerHTML = '<b>' + escapeHtml(d.s.n) + '</b> (' + escapeHtml(d.k) + ')<br>' + TN('count.meteorites', d.n, '{n} meteorite', '{n} meteorites') + ' · ' +
      fmt(Math.round(d.m / 10) / 100) + ' kg' + (y1 ? '<br>' + T('map.years', 'Years:') + ' ' + y0 + '–' + y1 : '') +
      '<br>' + mixText(d) + '<br><i>' + T('map.top_classes', 'Top classes:') + '</i> ' + top.map(function (t) { return escapeHtml(t) + ' ' + fmt(counts[t]); }).join(', ') +
      '<br><span class="tip-mut">Position: ' + escapeHtml(d.s.src === 'AMLAMP' ? 'AMLAMP, LPI Tech. Rep. 93-07, Table I' : 'SCAR Composite Gazetteer') +
      ' (' + escapeHtml(d.s.ft) + ')' + T('map.named_feature', ', the named feature, not the exact ice surface.') + (d.s.nt ? ' ' + escapeHtml(d.s.nt) + '.' : '') +
      '</span>';
    tip.style.display = 'block';
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var x = m.px + m.pr + 10, y = m.py - th / 2;
    if (x + tw > cw - 4) x = m.px - m.pr - 10 - tw;
    tip.style.left = Math.max(4, x) + 'px';
    tip.style.top = Math.max(4, Math.min(ch - th - 4, y)) + 'px';
    tipFor = d.k;
  }
  function hideTip() { tip.style.display = 'none'; tipFor = null; }

  function ensureVisible(m) {
    var px = m.x * s + tx, py = m.y * s + ty, mg = 50, nx = 0, ny = 0;
    if (px < mg) nx = mg - px; else if (px > cw - mg) nx = cw - mg - px;
    if (py < mg) ny = mg - py; else if (py > ch - mg) ny = ch - mg - py;
    if (nx || ny) shift(nx, ny);
  }
  function shift(dx, dy) { tx += dx; ty += dy; clampView(); render(); }

  /* ---------- picker for crowded markers ---------- */
  var picker = el('mappicker');
  function closePicker() { picker.hidden = true; picker.textContent = ''; }
  function openPicker(p, list) {
    hideTip();
    picker.innerHTML = '<p>' + T('map.several_sites', 'Several icefields are close together. Choose one:') + '</p>' + list.map(function (c) {
      var d = c.m.d;
      return '<button type="button" data-k="' + escapeHtml(d.k) + '"><span class="sw o-' + ORG[d.rare].id + '" aria-hidden="true"></span>' +
        escapeHtml(d.k) + ' · ' + escapeHtml(d.s.n) + ' · ' + fmt(d.n) + '</button>';
    }).join('') + '<button type="button" data-close="1" class="plainbtn">' + T('map.close', 'Close') + '</button>';
    picker.hidden = false;
    var pw = picker.offsetWidth, ph = picker.offsetHeight;
    picker.style.left = Math.max(4, Math.min(cw - pw - 4, p.x - pw / 2)) + 'px';
    picker.style.top = Math.max(4, Math.min(ch - ph - 4, p.y + 14 > ch - ph - 4 ? p.y - ph - 14 : p.y + 14)) + 'px';
    var first = picker.querySelector('button');
    if (first) first.focus({preventScroll: true});
  }
  picker.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    var k = b.getAttribute('data-k'), mk = b.getAttribute('data-met');
    closePicker();
    if (mk !== null && finds) FBI.finderOpenMeteorite(findInfo(+mk), 'tap');
    else if (k) FBI.pickSite(k, 'tap');
  });
  picker.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closePicker(); wrap.focus(); } });

  /* ---------- overlay: scale bar, inset, attribution ---------- */
  var ui = {};
  function buildUi() {
    var gi = svgEl('g', {}, gUi);
    ui.inBg = svgEl('rect', {fill: '#0d2236', stroke: '#9fb6cc', 'stroke-width': 1}, gi);
    ui.inImg = svgEl('image', {href: assetUrl(M.inset)}, gi);
    ui.inReg = svgEl('rect', {fill: 'none', stroke: '#ff7a7a', 'stroke-width': 1.5}, gi);
    ui.inView = svgEl('rect', {fill: 'none', stroke: '#ffe45c', 'stroke-width': 1.2}, gi);
    ui.sbBg = svgEl('rect', {fill: '#0d1b2a', 'fill-opacity': 0.6, rx: 4}, gUi);
    ui.sbLine = svgEl('path', {fill: 'none', stroke: '#fff', 'stroke-width': 2}, gUi);
    ui.sbTxt = svgEl('text', {fill: '#fff', 'font-size': 12, 'text-anchor': 'middle'}, gUi);
  }
  function drawUi() {
    var isz = Math.round(Math.min(120, Math.max(84, cw * 0.26))), ix = 8, iy = ch - isz - 8;
    ui.inBg.setAttribute('x', ix); ui.inBg.setAttribute('y', iy); ui.inBg.setAttribute('width', isz); ui.inBg.setAttribute('height', isz);
    ui.inImg.setAttribute('x', ix); ui.inImg.setAttribute('y', iy); ui.inImg.setAttribute('width', isz); ui.inImg.setAttribute('height', isz);
    var f = isz / M.insetPx, b = M.box, bw = b[2] - b[0], bh = b[3] - b[1];
    ui.inReg.setAttribute('x', ix + b[0] * f); ui.inReg.setAttribute('y', iy + b[1] * f);
    ui.inReg.setAttribute('width', bw * f); ui.inReg.setAttribute('height', bh * f);
    var vx0 = Math.max(0, -tx / s), vy0 = Math.max(0, -ty / s), vx1 = Math.min(M.w, (cw - tx) / s), vy1 = Math.min(M.h, (ch - ty) / s);
    ui.inView.setAttribute('x', ix + (b[0] + vx0 / M.w * bw) * f); ui.inView.setAttribute('y', iy + (b[1] + vy0 / M.h * bh) * f);
    ui.inView.setAttribute('width', Math.max(2, (vx1 - vx0) / M.w * bw * f)); ui.inView.setAttribute('height', Math.max(2, (vy1 - vy0) / M.h * bh * f));
    // scale bar (km per screen pixel; polar stereographic, true scale at 71 deg S, so approximate)
    var kmpp = M.kmpx / s, nice = [5, 10, 20, 50, 100, 200, 500], km = nice[0];
    nice.forEach(function (v) { if (v / kmpp <= Math.min(150, cw * 0.3)) km = v; });
    var len = km / kmpp, sx = cw - 12 - len, sy = ch - 24;
    ui.sbBg.setAttribute('x', sx - 8); ui.sbBg.setAttribute('y', sy - 22); ui.sbBg.setAttribute('width', len + 16); ui.sbBg.setAttribute('height', 36);
    ui.sbLine.setAttribute('d', 'M' + sx + ',' + (sy - 4) + 'V' + sy + 'H' + (sx + len) + 'V' + (sy - 4));
    ui.sbTxt.setAttribute('x', sx + len / 2); ui.sbTxt.setAttribute('y', sy - 8);
    ui.sbTxt.textContent = '≈ ' + km + ' km';
  }

  /* ---------- place names (SCAR Composite Gazetteer subset, mapdata/places.json) ---------- */
  var places = null, placeEls = [], showPlaces = true, TIER_K = [0, 1, 1.7, 3.6, 6.5];
  var chkLabels = el('maplabels');
  try { if (window.localStorage && localStorage.getItem('fbi-place-names') === 'off') showPlaces = false; } catch (e) { /* ignore */ }
  if (chkLabels) {
    chkLabels.checked = showPlaces;
    chkLabels.addEventListener('change', function () {
      showPlaces = chkLabels.checked;
      try { localStorage.setItem('fbi-place-names', showPlaces ? 'on' : 'off'); } catch (e) { /* ignore */ }
      render();
    });
  }
  fetchJSON('mapdata/places.json').then(function (j) { places = j.l; render(); }).catch(function () { /* labels are optional */ });
  function placeNames(boxes) {
    var k = s / s0, i, p, n = 0;
    if (!places || !showPlaces) { for (i = 0; i < placeEls.length; i++) if (placeEls[i] && placeEls[i].vis) { placeEls[i].t.setAttribute('visibility', 'hidden'); placeEls[i].vis = false; } return; }
    var isz = Math.round(Math.min(120, Math.max(84, cw * 0.26)));
    var boxesAll = boxes.concat([[0, ch - isz - 14, isz + 14, ch], [cw - 210, ch - 50, cw, ch], [cw - 74, 0, cw, 176]]);   // inset, scale bar, zoom buttons
    for (i = 0; i < places.length; i++) {
      p = places[i];
      var e = placeEls[i], show = false, px, py, w, x0, y0;
      if (k >= TIER_K[p[3]] - 1e-6) {
        px = p[1] * s + tx; py = p[2] * s + ty;
        if (px > 4 && py > 12 && px < cw - 4 && py < ch - 4 && n < 140) {
          var fs = p[3] <= 2 ? 12 : 11, offs = [0, -17, 17, -34, 34];
          w = p[0].length * fs * 0.56 + 6; x0 = px - w / 2;
          show = false;
          for (var oi = 0; oi < offs.length && !show; oi++) {   // try the exact spot first, then just above or below it
            var oy = offs[oi]; y0 = py - fs + oy; show = y0 > 2 && y0 + fs + 3 < ch - 2;
            for (var j = 0; show && j < boxesAll.length; j++) {
              var b = boxesAll[j];
              if (x0 < b[2] && x0 + w > b[0] && y0 < b[3] && y0 + fs + 3 > b[1]) show = false;
            }
            if (show) { py += oy; boxesAll.push([x0, y0, x0 + w, y0 + fs + 3]); n++; }
          }
        }
      }
      if (show) {
        if (!e) {
          var t = svgEl('text', {'class': 'pl pl-' + p[4], 'text-anchor': 'middle'}, gPlaces);
          t.textContent = p[0];
          e = placeEls[i] = {t: t, vis: false};
        }
        e.t.setAttribute('x', px.toFixed(1)); e.t.setAttribute('y', (py + 3).toFixed(1));
        if (!e.fs || e.fs !== fs) { e.t.setAttribute('font-size', fs); e.fs = fs; }
        if (!e.vis) { e.t.setAttribute('visibility', 'visible'); e.vis = true; }
      } else if (e && e.vis) { e.t.setAttribute('visibility', 'hidden'); e.vis = false; }
    }
  }

  /* ---------- find points (Tollenaar et al. 2022, from the Meteoritical Bulletin Database), clustered ---------- */
  var finds = null, fOrg = null, fMask = null, maskDirty = true, showFinds = true, fPool = [], fEntries = [];
  var chkFinds = el('mapfinds');
  try { if (window.localStorage && localStorage.getItem('fbi-find-points') === 'off') showFinds = false; } catch (e) { /* ignore */ }
  if (chkFinds) {
    chkFinds.checked = showFinds;
    chkFinds.addEventListener('change', function () {
      showFinds = chkFinds.checked;
      try { localStorage.setItem('fbi-find-points', showFinds ? 'on' : 'off'); } catch (e) { /* ignore */ }
      closePicker(); hideTip(); render();
    });
  }
  if (showFinds) loadFindPoints();
  if (chkFinds) chkFinds.addEventListener('change', function () { if (showFinds) loadFindPoints(); });
  function loadFindPoints() {
    FBI.loadFinds().then(function (f) {
      finds = f; fOrg = new Uint8Array(f.n);
      for (var i = 0; i < f.n; i++) fOrg[i] = D.rows[f.i[i]][R.org];
      maskDirty = true; render();
    }).catch(function () { /* the find layer is optional */ });
  }
  function buildMask() {
    fMask = new Uint8Array(finds.n);
    FBI.base.forEach(function (r) { var k = finds.byRow[FBI.rowIndex(r)]; if (k !== undefined) fMask[k] = 1; });
    maskDirty = false;
  }
  function fcell(k) { return k >= 10 ? 12 : (k >= 6 ? 24 : 38); }
  function drawFinds() {
    var used = 0, i, n;
    fEntries = [];
    if (finds && showFinds) {
      if (maskDirty) buildMask();
      var k = s / s0, cell = fcell(k), bins = {}, order = [], X = finds.x, Y = finds.y, N = finds.n;
      for (i = 0; i < N; i++) {
        if (!fMask[i]) continue;
        var px = X[i] * s + tx, py = Y[i] * s + ty;
        if (px < -20 || py < -20 || px > cw + 20 || py > ch + 20) continue;
        var key = Math.floor(px / cell) * 4096 + Math.floor(py / cell), b = bins[key];
        if (!b) { b = bins[key] = {n: 0, sx: 0, sy: 0, m: [], c: {}}; order.push(b); }
        b.n++; b.sx += px; b.sy += py;
        if (b.m.length < 400) b.m.push(i);
        b.c[fOrg[i]] = (b.c[fOrg[i]] || 0) + 1;
      }
      var dotr = k >= 8 ? 5 : (k >= 3 ? 4 : 3.2);
      order.forEach(function (b) {
        var e = fPool[used];
        if (!e) {
          var g = svgEl('g', {}, gFinds);
          e = fPool[used] = {g: g, c: svgEl('circle', {}, g), t: svgEl('text', {'class': 'fcount', 'text-anchor': 'middle'}, g), vis: true, mode: 0};
        }
        used++;
        var cx = b.sx / b.n, cy = b.sy / b.n, dom = 0, dn = -1;
        for (var o in b.c) if (b.c[o] > dn) { dn = b.c[o]; dom = +o; }
        var ent = {px: cx, py: cy, n: b.n, m: b.m, o: dom};
        if (b.n === 1) {
          ent.r = dotr; ent.k = b.m[0];
          e.c.setAttribute('class', 'fdot'); e.c.setAttribute('r', dotr); e.c.setAttribute('fill', ORG[dom].color); e.c.removeAttribute('stroke');
          if (e.mode !== 1) { e.t.setAttribute('visibility', 'hidden'); e.mode = 1; }
        } else {
          ent.r = Math.min(17, 8 + 1.5 * Math.log(b.n) / Math.LN2);
          e.c.setAttribute('class', 'fclu'); e.c.setAttribute('r', ent.r.toFixed(1)); e.c.setAttribute('stroke', ORG[dom].color);
          e.t.textContent = b.n >= 1000 ? Math.round(b.n / 100) / 10 + 'k' : b.n;
          e.t.setAttribute('y', 4); e.t.setAttribute('visibility', 'visible'); e.mode = 2;
        }
        e.g.setAttribute('transform', 'translate(' + cx.toFixed(1) + ',' + cy.toFixed(1) + ')');
        if (!e.vis) { e.g.setAttribute('visibility', 'visible'); e.vis = true; }
        fEntries.push(ent);
      });
    }
    for (i = used; i < fPool.length; i++) if (fPool[i].vis) { fPool[i].g.setAttribute('visibility', 'hidden'); fPool[i].vis = false; }
  }
  function findAt(p, maxd) {
    var best = null, bd = 1e9;
    fEntries.forEach(function (e) {
      var d = Math.hypot(e.px - p.x, e.py - p.y) - e.r - (e.n === 1 ? 6 : 0);      // a single dot beats a cluster drawn over it
      if (d <= maxd && d < bd) { bd = d; best = e; }
    });
    return best;
  }
  function zoomToPx(px, py, factor) {          // zoom about a screen point and bring it to the centre of the view
    var ns = Math.min(maxS, s * factor), f = ns / s;
    var ix = (px - tx) / s, iy = (py - ty) / s;
    s = ns; tx = cw / 2 - ix * s; ty = ch / 2 - iy * s;
    clampView(); render();
  }
  function findInfo(k) {
    var row = D.rows[finds.i[k]];
    return row;
  }
  function showFindTip(e, p) {
    var h;
    if (e.n === 1) {
      var r = findInfo(e.k);
      h = '<b>' + escapeHtml(r[R.name]) + '</b><br>' + escapeHtml(D.sub[r[R.sub]] || D.cls[r[R.cls]]) + ' · ' + fmtMassG(r[R.mass]) +
        (r[R.year] ? ' · ' + r[R.year] : '') + '<br><span class="sw o-' + ORG[r[R.org]].id + '"></span>' + escapeHtml(ORG_L(ORG[r[R.org]])) +
        '<br><span class="tip-mut">' + T('map.find_tip', 'Find position approximate. Tollenaar et al. 2022, from Meteoritical Bulletin data. Click to open its card.') + '</span>';
    } else {
      h = '<b>' + TN('count.meteorites', e.n, '{n} meteorite', '{n} meteorites') + '</b> ' + T('map.close_together', 'close together') + '<br><span class="tip-mut">' + T('map.click_zoom', 'Click to zoom in. Find positions are approximate (Tollenaar et al. 2022).') + '</span>';
    }
    tip.innerHTML = h; tip.style.display = 'block';
    var tw = tip.offsetWidth, th = tip.offsetHeight, x = e.px + e.r + 10, y = e.py - th / 2;
    if (x + tw > cw - 4) x = e.px - e.r - 10 - tw;
    tip.style.left = Math.max(4, x) + 'px'; tip.style.top = Math.max(4, Math.min(ch - th - 4, y)) + 'px';
    tipFor = null;
  }
  function fmtMassG(g) { g = +g; return g >= 1000 ? fmt(Math.round(g / 10) / 100) + ' kg' : fmt(Math.round(g * 10) / 10) + ' g'; }
  function activateFind(e) {
    hideTip(); closePicker();
    if (e.n === 1) { FBI.finderOpenMeteorite(findInfo(e.k), 'tap'); return; }
    if (s < maxS * 0.97) { zoomToPx(e.px, e.py, 2.6); return; }
    // already at the closest zoom: let the user choose among the meteorites there
    var list = e.m.slice(0, 8).map(function (k) { return {k: k, r: findInfo(k)}; });
    picker.innerHTML = '<p>' + TN('map.same_position', e.n, '{n} meteorite at almost the same position. Choose one:', '{n} meteorites at almost the same position. Choose one:') + '</p>' + list.map(function (c) {
      return '<button type="button" data-met="' + c.k + '"><span class="sw o-' + ORG[c.r[R.org]].id + '" aria-hidden="true"></span>' + escapeHtml(c.r[R.name]) + '</button>';
    }).join('') + '<button type="button" data-close="1" class="plainbtn">' + T('map.close', 'Close') + '</button>';
    picker.hidden = false;
    var pw = picker.offsetWidth, ph = picker.offsetHeight;
    picker.style.left = Math.max(4, Math.min(cw - pw - 4, e.px - pw / 2)) + 'px';
    picker.style.top = Math.max(4, Math.min(ch - ph - 4, e.py + 14)) + 'px';
    var first = picker.querySelector('button'); if (first) first.focus({preventScroll: true});
  }

  /* ---------- highlight of the meteorite chosen by name search or open in the finder ---------- */
  var hi = null, hiRow = null, hiG = svgEl('g', {'class': 'hilite', 'pointer-events': 'none', 'aria-hidden': 'true', visibility: 'hidden'}, svg);
  svg.insertBefore(hiG, gUi);
  var hiDark = svgEl('circle', {r: 12, fill: 'none', stroke: '#0b1a2a', 'stroke-width': 6}, hiG);
  var hiRing = svgEl('circle', {r: 12, fill: 'none', stroke: '#ffe45c', 'stroke-width': 3}, hiG);
  var hiTxt = svgEl('text', {'class': 'hilabel', 'text-anchor': 'middle', y: -19}, hiG);
  function drawHi() {
    if (!hi) { hiG.setAttribute('visibility', 'hidden'); return; }
    var px = hi.x * s + tx, py = hi.y * s + ty;
    if (px < -30 || py < -30 || px > cw + 30 || py > ch + 30) { hiG.setAttribute('visibility', 'hidden'); return; }
    hiG.setAttribute('transform', 'translate(' + px.toFixed(1) + ',' + py.toFixed(1) + ')');
    var r = hi.pt ? 12 : 26;
    hiDark.setAttribute('r', r); hiRing.setAttribute('r', r); hiTxt.setAttribute('y', -r - 7);
    hiRing.setAttribute('stroke-dasharray', hi.pt ? '' : '6 4');
    hiTxt.textContent = hi.name;
    hiG.setAttribute('visibility', 'visible');
  }
  function setHi(row) {
    if (!row) { hiRow = null; hi = null; drawHi(); return Promise.resolve(null); }
    hiRow = row;
    var site = D.sites[row[R.site]], fallback = site && site.x !== undefined ? {x: site.x, y: site.y, name: row[R.name], pt: false} : null;
    return FBI.loadFinds().then(function (f) {
      var k = f.byRow[FBI.rowIndex(row)];
      return k !== undefined ? {x: f.x[k], y: f.y[k], name: row[R.name], pt: true} : fallback;
    }, function () { return fallback; }).then(function (h) {
      if (hiRow !== row) return null;            // a newer choice replaced this one
      hi = h; drawHi(); return h;
    });
  }
  FBI.mapHighlight = function (row) { if (row !== hiRow) setHi(row); };
  FBI.mapFocusMeteorite = function (row) {
    return setHi(row).then(function (h) {
      if (!h) return;
      measure();
      s = Math.min(maxS, s0 * (h.pt ? 10 : 6)); tx = cw / 2 - h.x * s; ty = ch / 2 - h.y * s;
      zsel.value = ''; clampView(); closePicker(); hideTip(); render();
    });
  };
  if (FBI.pendingFocus) { var pf = FBI.pendingFocus; FBI.pendingFocus = null; setTimeout(function () { FBI.mapFocusMeteorite(pf); }, 0); }
  else if (FBI.finderCurrentRow && FBI.finderCurrentRow()) setTimeout(function () { setHi(FBI.finderCurrentRow()); }, 0);

  function render() {
    gView.setAttribute('transform', 'translate(' + tx.toFixed(2) + ',' + ty.toFixed(2) + ') scale(' + s.toFixed(5) + ')');
    var mb = place();
    drawFinds();
    drawHi();
    placeNames(mb);
    drawUi();
    if (tipFor) { var m = markers.filter(function (q) { return q.d.k === tipFor; })[0]; if (m) showTip(m); else hideTip(); }
  }

  /* ---------- pointer input ----------
     Mouse and pen: drag to pan, as before. Touch: one finger scrolls the page (the SVG has
     touch-action: pan-y) and a tap still picks the nearest site; two fingers move and pinch-zoom
     the map. A touch pointer is only captured once a second finger is down. */
  var ptrs = {}, npt = 0, moved = false, startPt = null, pinch0 = null, touchHintShown = false, lastScrollHint = 0;
  var hint = document.createElement('div'), hintTimer = 0;
  hint.className = 'maphint'; hint.setAttribute('aria-hidden', 'true'); hint.textContent = T('map.two_fingers', 'Use two fingers to move the map');
  wrap.appendChild(hint);
  function showTouchHint() {
    hint.classList.add('on');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { hint.classList.remove('on'); }, 1800);
  }
  function hideTouchHint() { clearTimeout(hintTimer); hint.classList.remove('on'); }
  function local(e) { var r = svg.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; }
  function candidates(p, maxd) {
    var out = [];
    markers.forEach(function (m) {
      if (m.g.getAttribute('visibility') === 'hidden') return;
      var d = Math.hypot(m.px - p.x, m.py - p.y);
      if (d <= maxd) out.push({m: m, d: d});
    });
    return out.sort(function (a, b) { return a.d - b.d; });
  }
  function nearest(p, maxd) {
    var best = null, bd = maxd * maxd;
    markers.forEach(function (m) {
      if (m.g.getAttribute('visibility') === 'hidden') return;
      var dx = m.px - p.x, dy = m.py - p.y, dd = dx * dx + dy * dy;
      if (dd <= bd) { bd = dd; best = m; }
    });
    return best;
  }
  function startPinch() {
    var k = Object.keys(ptrs), a = ptrs[k[0]], b = ptrs[k[1]];
    pinch0 = {d: Math.hypot(a.x - b.x, a.y - b.y), s: s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2};
  }
  svg.addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('.zoomctl')) return;
    if (!picker.hidden) closePicker();
    var isTouch = e.pointerType === 'touch', p = local(e);
    p.t = isTouch;
    if (!isTouch) { try { svg.setPointerCapture(e.pointerId); } catch (x) {} }
    ptrs[e.pointerId] = p; npt = Object.keys(ptrs).length;
    if (npt === 1) { moved = false; startPt = local(e); }
    if (npt === 2) {
      if (isTouch) {                                   // second finger: from now on the map owns the gesture
        for (var id in ptrs) { try { svg.setPointerCapture(+id); } catch (x) {} }
        hideTouchHint();
      }
      startPinch(); moved = true;
    }
    hideTip();
  });
  svg.addEventListener('pointermove', function (e) {
    var p = local(e);
    if (ptrs[e.pointerId]) {
      var prev = ptrs[e.pointerId];
      p.t = prev.t;
      ptrs[e.pointerId] = p;
      if (npt === 1) {
        if (!moved && Math.hypot(p.x - startPt.x, p.y - startPt.y) > 6) {
          moved = true;
          if (p.t && !touchHintShown) { touchHintShown = true; showTouchHint(); }
        }
        if (moved && !p.t) { tx += p.x - prev.x; ty += p.y - prev.y; clampView(); render(); }
      } else if (npt === 2 && pinch0) {
        var k = Object.keys(ptrs), a = ptrs[k[0]], b = ptrs[k[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (a.t && b.t) {                              // two fingers: pan with the midpoint, then pinch
          tx += mx - pinch0.mx; ty += my - pinch0.my; pinch0.mx = mx; pinch0.my = my;
          clampView();
        }
        if (d > 5) zoomAt(mx, my, pinch0.s * d / pinch0.d / s); else render();
      }
    } else if (e.pointerType === 'mouse') {          // hover
      var m = nearest(p, 22), fe = findAt(p, 3);
      var onCircle = m && Math.hypot(m.x - p.x, m.y - p.y) <= m.pr + 2;
      if (m && (onCircle || !fe)) showTip(m); else if (fe) showFindTip(fe, p); else hideTip();
    }
  });
  function endPtr(e) {
    var had = ptrs[e.pointerId];
    delete ptrs[e.pointerId]; npt = Object.keys(ptrs).length;
    if (had && had.t && e.type === 'pointercancel' && npt === 0 && !touchHintShown && Date.now() - lastScrollHint > 20000) {
      lastScrollHint = Date.now(); showTouchHint();   // the browser took a one-finger swipe as page scroll
    }
    if (had && !moved && npt === 0 && e.type === 'pointerup') {
      var p = local(e), c = candidates(p, e.pointerType === 'mouse' ? 24 : 34);
      var direct = c.filter(function (x) { return x.d <= x.m.pr + 2; });      // the tap landed on a circle
      var fe = direct.length ? null : findAt(p, e.pointerType === 'mouse' ? 6 : 14);
      if (fe) { activateFind(fe); }
      else if (!c.length) closePicker();
      else if (direct.length === 1 || (direct.length > 1 && direct[1].d - direct[0].d >= 8)) { closePicker(); FBI.pickSite(direct[0].m.d.k, 'tap'); }
      else if (c.length > 1 && c[1].d - c[0].d < 16) openPicker(p, c.slice(0, 6));   // crowded: let the user choose
      else { closePicker(); FBI.pickSite(c[0].m.d.k, 'tap'); }
    }
    if (npt === 2) startPinch();
    if (npt < 2) pinch0 = null;
    if (npt === 0) { moved = false; touchHintShown = false; }
  }
  svg.addEventListener('pointerup', endPtr);
  svg.addEventListener('pointercancel', endPtr);
  svg.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hideTip(); });
  // With two fingers down the map handles the gesture: stop the page from scrolling or zooming.
  svg.addEventListener('touchmove', function (e) {
    if (e.touches.length > 1 && e.cancelable) e.preventDefault();
  }, {passive: false});
  wrap.addEventListener('wheel', function (e) {
    if (!(e.ctrlKey || e.metaKey)) return;               // plain wheel keeps scrolling the page
    e.preventDefault();
    var p = local(e); zoomAt(p.x, p.y, e.deltaY < 0 ? 1.25 : 0.8);
  }, {passive: false});
  wrap.addEventListener('keydown', function (e) {
    if (e.target !== wrap) return;
    var step = 60, handled = true;
    if (e.key === 'ArrowLeft') shift(step, 0);
    else if (e.key === 'ArrowRight') shift(-step, 0);
    else if (e.key === 'ArrowUp') shift(0, step);
    else if (e.key === 'ArrowDown') shift(0, -step);
    else if (e.key === '+' || e.key === '=') zoomAt(cw / 2, ch / 2, 1.5);
    else if (e.key === '-' || e.key === '_') zoomAt(cw / 2, ch / 2, 1 / 1.5);
    else if (e.key === '0') reset();
    else handled = false;
    if (handled) e.preventDefault();
  });

  /* zoom buttons and area menu */
  el('mapzoomctl').addEventListener('click', function (e) {
    var z = e.target.getAttribute && e.target.getAttribute('data-z');
    if (!z) return;
    if (z === 'reset') { reset(); zsel.value = ''; if (FBI.setRegion) FBI.setRegion(null, true); }
    else zoomAt(cw / 2, ch / 2, z === 'in' ? 1.6 : 1 / 1.6);
  });
  var AREAS = FBI.AREAS;
  AREAS.forEach(function (a, i) { zsel.add(new Option(T('area.' + i, a[0]), i)); });
  function zoomArea(i) {
    zsel.value = i === null || i === undefined ? '' : String(i);
    if (zsel.value === '') { reset(); return; }
    var codes = AREAS[+zsel.value][1].split(' '), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0;
    codes.forEach(function (c) {
      var st = D.sites[c];
      if (!st || st.x === undefined) return;
      n++; x0 = Math.min(x0, st.x); x1 = Math.max(x1, st.x); y0 = Math.min(y0, st.y); y1 = Math.max(y1, st.y);
    });
    if (n) fitBox(x0, y0, x1, y1);
  }
  FBI.mapZoomArea = zoomArea;
  zsel.addEventListener('change', function () {
    zoomArea(zsel.value === '' ? null : +zsel.value);
    if (FBI.setRegion) FBI.setRegion(zsel.value === '' ? null : +zsel.value, true);
  });

  /* ---------- charts (plain SVG) ---------- */
  function bars(id, data, vertical) {
    var c = el(id), w = +c.getAttribute('width'), h = +c.getAttribute('height');
    while (c.firstChild) c.removeChild(c.firstChild);
    var max = 1;
    data.forEach(function (d) { if (d[1] > max) max = d[1]; });
    if (vertical) {
      var bw = (w - 32) / Math.max(1, data.length);
      data.forEach(function (d, i) {
        var bh = (h - 22) * d[1] / max;
        var r = svgEl('rect', {'class': 'bar', x: 30 + i * bw, y: h - 18 - bh, width: Math.max(1, bw - 1), height: bh}, c);
        svgEl('title', {}, r).textContent = d[0] + ': ' + fmt(d[1]);
        if (d[0] % 10 === 0) { var t = svgEl('text', {'class': 'bv', x: 30 + i * bw, y: h - 4, 'text-anchor': 'middle'}, c); t.textContent = d[0]; }
      });
      var t0 = svgEl('text', {'class': 'bv', x: 0, y: 12}, c); t0.textContent = fmt(max);
    } else {
      var rh = (h - 4) / Math.max(1, data.length);
      data.forEach(function (d, i) {
        var lab = d[0].length > 24 ? d[0].slice(0, 23) + '…' : d[0], y = 2 + i * rh;
        var tl = svgEl('text', {'class': 'bl', x: 146, y: y + rh / 2 + 4, 'text-anchor': 'end'}, c); tl.textContent = lab;
        svgEl('rect', {'class': 'bar', x: 150, y: y + 2, height: Math.max(2, rh - 4), width: Math.max(1, (w - 210) * d[1] / max)}, c);
        var tv = svgEl('text', {'class': 'bv', x: 154 + (w - 210) * d[1] / max, y: y + rh / 2 + 4}, c); tv.textContent = fmt(d[1]);
      });
    }
  }
  function tally(rows, keyf) {
    var m = {};
    rows.forEach(function (r) { var k = keyf(r); m[k] = (m[k] || 0) + 1; });
    return Object.keys(m).map(function (k) { return [k, m[k]]; });
  }
  function charts() {
    bars('hy', tally(FBI.base, function (r) { return r[R.year]; }).map(function (a) { return [+a[0], a[1]]; })
      .filter(function (a) { return a[0] > 0; }).sort(function (a, b) { return a[0] - b[0]; }), true);
    bars('hc', tally(FBI.base, function (r) { return D.cls[r[R.cls]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8), false);
  }

  /* ---------- wiring ---------- */
  function refresh() { maskDirty = true; buildMarkers(); render(); charts(); }
  [fsize, fmode].forEach(function (e) { e.addEventListener('change', refresh); });
  window.addEventListener('resize', debounce(function () {
    var cx = (cw / 2 - tx) / s, cy = (ch / 2 - ty) / s, k = s / s0;
    measure(); s = s0 * k; tx = cw / 2 - cx * s; ty = ch / 2 - cy * s; clampView(); render();
  }, 150));
  if (window.ResizeObserver) {
    new ResizeObserver(debounce(function () {
      if (Math.abs(wrap.clientWidth - cw) > 2 || Math.abs(wrap.clientHeight - ch) > 2) window.dispatchEvent(new Event('resize'));
    }, 80)).observe(wrap);
  }
  measure();
  buildUi();
  s = s0; clampView();
  FBI.onUpdate(refresh);
})();
