/* Stranding zones map (traps.html): 613 predicted meteorite stranding zones, Tollenaar et al. 2022.
   South polar stereographic projection (d3.geoStereographic rotated to the South Pole), plain SVG.
   Zone outlines and attributes: Zenodo doi:10.5281/zenodo.5749753 (MSZs_ranked), CC BY 4.0. */
(function () {
  'use strict';
  function T(key, en, vars) { return window.t ? t(key, en, vars) : String(en).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; }); }
  var assetVersion = '';
  try {
    var vm = /[?&]v=([\w-]+)/.exec(document.currentScript && document.currentScript.src || '');
    if (vm) assetVersion = vm[1];
  } catch (e) { /* local source page */ }
  function vurl(u) { return window.assetUrl ? assetUrl(u) : assetVersion ? u + '?v=' + assetVersion : u; }
  function getJSON(u) { return fetch(vurl(u)).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); }
  function esc(s) { return window.escapeHtml ? escapeHtml(s) : String(s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function loc() { return window.FBII18N ? FBII18N.locale : 'en'; }
  function num(n, d) { return Number(n).toLocaleString(loc(), {minimumFractionDigits: d, maximumFractionDigits: d}); }

  var wrap = document.getElementById('mapwrap'), svgEl = document.getElementById('map'), tip = document.getElementById('tip');
  var status = document.getElementById('mapstatus'), legend = document.getElementById('legend');
  var NS = 'http://www.w3.org/2000/svg';
  function mk(name, attrs, parent) { var e = document.createElementNS(NS, name); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

  var svg = d3.select(svgEl);
  svg.append('rect').attr('class', 'ocean').attr('width', '100%').attr('height', '100%');
  var gRoot = svg.append('g');
  var gGrat = gRoot.append('g'), gLand = gRoot.append('g'), gZones = gRoot.append('g'), gFinds = gRoot.append('g').attr('pointer-events', 'none'), gDots = gRoot.append('g'), gStations = svg.append('g').attr('class', 'stations'), gLbl = svg.append('g').attr('pointer-events', 'none');

  var proj = d3.geoStereographic().rotate([0, 90]).precision(0.3);
  var path = d3.geoPath(proj);
  var W = 800, H = 640, k = 1, tx = 0, ty = 0, kFit = 1;
  var zones = [], finds = null, stations = [], pinned = null, hovered = null, byId = {};
  var pinnedStation = null, pinnedFind = null, findIndex = null, findObjects = [];
  var RAMP = ['#ffe3a3', '#ffc266', '#ff9f43', '#f0703a', '#c9402f', '#8e1b3a'];   // low index (best) -> high

  function size() {
    W = wrap.clientWidth || 800; H = wrap.clientHeight || 640;
    svg.attr('viewBox', '0 0 ' + W + ' ' + H);
  }

  function dms(v, pos, neg) {
    var h = v < 0 ? neg : pos, a = Math.abs(v);
    var d = Math.floor(a), mf = (a - d) * 60, m = Math.floor(mf), s = Math.round((mf - m) * 60);
    if (s === 60) { s = 0; m += 1; } if (m === 60) { m = 0; d += 1; }
    return d + '°' + (m < 10 ? '0' : '') + m + '′' + (s < 10 ? '0' : '') + s + '″ ' + h;
  }
  function coordsHTML(p) {
    var S = T('traps.south', 'S'), N = T('traps.north', 'N'), E = T('traps.east', 'E'), Wd = T('traps.west', 'W');
    var la = Math.abs(p.lat), lo = Math.abs(p.lon);
    return '<div class="coords">' + num(la, 4) + '° ' + (p.lat < 0 ? S : N) + ', ' + num(lo, 4) + '° ' + (p.lon < 0 ? Wd : E) + '</div>' +
      '<div class="dms">' + dms(p.lat, N, S) + ', ' + dms(p.lon, E, Wd) + '</div>';
  }
  function attrsHTML(p) {
    var rows = [
      [T('traps.a_area', 'Area'), num(p.area_km2, p.area_km2 < 10 ? 2 : 1) + ' km²'],
      [T('traps.a_prob', 'Median probability'), num(p.prob, 2)],
      [T('traps.a_wtg', 'Where-to-go index'), num(p.wtg, 0) + ' <span class="tip-mut">' + T('traps.lower_better', '(lower = better)') + '</span>'],
      [T('traps.a_station', 'Nearest station'), esc(p.station) + ', ' + num(p.station_km, 0) + ' km'],
      [T('traps.a_snow', 'Snow-free observations'), num(p.snow_free, 0)],
      [T('traps.a_speed', 'Median ice flow velocity'), num(p.speed, 2) + ' m/yr'],
      [T('traps.a_temp', 'Median max. temperature'), num(p.maxtemp, 1) + ' °C'],
      [T('traps.a_finds', 'Finds from the collection map inside'), p.finds > 0 ? num(p.finds, 0) : T('traps.none_inside', 'none')]
    ];
    return '<dl>' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>';
  }
  function validCoords(lat, lon) {
    return typeof lat === 'number' && typeof lon === 'number' && isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  }
  function externalLinks(lat, lon, span) {
    if (!validCoords(lat, lon)) return '';
    var la = +lat.toFixed(5), lo = +lon.toFixed(5);
    var range = Math.round(Math.max(3000, (span || 5000) * 2.5));
    var earth = 'https://earth.google.com/web/@' + la + ',' + lo + ',0a,' + range + 'd,35y,0h,45t,0r';
    var maps = 'https://www.google.com/maps/search/?api=1&query=' + la + ',' + lo;
    return '<div class="earth-links"><a href="' + esc(earth) + '" target="_blank" rel="noopener noreferrer">' +
      esc(T('earth.open', 'Open in Google Earth')) + '</a><a class="earth-maps" href="' + esc(maps) +
      '" target="_blank" rel="noopener noreferrer">Google Maps</a></div>';
  }
  function zoneLinks(p) {
    var f = byId[p.id], span = Math.sqrt(Math.max(0, p.area_km2 || 0)) * 1000;
    if (f) {
      f.geometry.coordinates[0].forEach(function (c) {
        var distance = d3.geoDistance([p.lon, p.lat], c) * 6371000;
        if (2 * distance > span) span = 2 * distance;
      });
    }
    return externalLinks(p.lat, p.lon, span);
  }
  function findHTML(p) {
    return '<b>' + esc(T('traps.find_title', 'Meteorite find location')) + '</b>' + coordsHTML(p) +
      '<div class="tip-mut">' + esc(T('traps.find_approx', 'Approximate position. Tollenaar et al. 2022, CC BY 4.0.')) + '</div>' +
      externalLinks(p.lat, p.lon, 5000);
  }

  function zoneTitle(p) { return T('traps.zone_n', 'Stranding zone {n}', {n: p.id}); }
  function findBadge(p) {
    return p.finds > 0
      ? '<div class="badge found">' + esc(T('traps.badge_found', 'Find locations from the collection map lie inside')) + '</div>'
      : '<div class="badge nofind">' + esc(T('traps.badge_nofind', 'No find location from the collection map inside')) + '</div>';
  }
  function stationType(st) {
    var types = {Station: T('traps.t_station', 'Station'), Camp: T('traps.t_camp', 'Camp'), Refuge: T('traps.t_refuge', 'Refuge'), 'Airfield Camp': T('traps.t_airfield', 'Airfield camp'), Laboratory: T('traps.t_lab', 'Laboratory'), Depot: T('traps.t_depot', 'Depot')};
    return types[st.t] || st.t;
  }
  function stationHTML(st) {
    var season = st.s === 'Year-Round' ? T('traps.s_year', 'Year-round') : T('traps.s_seasonal', 'Seasonal');
    var rows = [
      [T('traps.s_country', 'Operating country'), esc(st.c)],
      [T('traps.s_type', 'Type'), esc(stationType(st))],
      [T('traps.s_season', 'Seasonality'), esc(season)],
      [T('traps.s_status', 'Status'), esc(st.st === 'Open' ? T('traps.s_open', 'Open') : T('traps.s_closed', 'Temporarily closed'))]
    ];
    if (st.y) rows.push([T('traps.s_year_est', 'Established'), esc(String(st.y))]);
    var official = st.o && st.o !== st.n ? '<div class="tip-mut">' + esc(st.o) + '</div>' : '';
    return '<b>' + esc(st.n) + '</b>' + official + coordsHTML(st) +
      '<dl>' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>' +
      '<div class="tip-mut">COMNAP 2024</div>' + externalLinks(st.lat, st.lon, 5000);
  }

  function tipHTML(p) {
    return '<b>' + esc(zoneTitle(p)) + '</b>' + findBadge(p) + coordsHTML(p) + zoneLinks(p) + attrsHTML(p) +
      '<div class="tip-mut">' + (pinned && pinned.properties === p ? T('traps.pinned', 'Pinned') : T('traps.click_pin', 'Click to pin')) + '</div>';
  }
  function placeTip(x, y) {
    tip.style.display = 'block';
    tip.classList.toggle('interactive', !!(pinned || pinnedStation || pinnedFind));
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var lx = x + 16, ly = y + 16;
    if (lx + tw > W - 6) lx = x - tw - 16;
    if (ly + th > H - 6) ly = y - th - 16;
    if (lx < 6) lx = 6; if (ly < 6) ly = 6;
    tip.style.left = lx + 'px'; tip.style.top = ly + 'px';
  }
  function hideTip() { if (!pinned) tip.style.display = 'none'; }

  function showPanel(p) {
    var b = document.getElementById('zonebody');
    if (!p) { b.innerHTML = '<p class="mut">' + esc(T('traps.zone_empty', 'No zone selected yet. Hover or tap a zone on the map.')) + '</p>'; return; }
    b.innerHTML = '<b>' + esc(zoneTitle(p)) + '</b>' + findBadge(p) + coordsHTML(p) + attrsHTML(p) +
      zoneLinks(p) + '<div class="zbtns"><button type="button" data-a="zoom">' + esc(T('traps.zoom_zone', 'Zoom to this zone')) + '</button>' +
      (pinned ? '<button type="button" data-a="unpin">' + esc(T('traps.unpin', 'Unpin')) + '</button>' : '') + '</div>';
  }

  function applyTransform() {
    gRoot.attr('transform', 'translate(' + tx + ',' + ty + ') scale(' + k + ')');
    updateFinds(false);
    updateDots();
    updateStations();
    if (pinned || pinnedStation || pinnedFind) placeTipForPinned();
  }
  function updateDots() {
    // At continent scale most zones are smaller than a pixel or two: show a dot at the centre, sized in screen pixels.
    var show = document.getElementById('showZones').checked;
    gDots.selectAll('circle').attr('r', function (d) { return (d.properties.finds > 0 ? 4.2 : 3.2) / k; }).attr('display', show && k < kFit * 6 ? null : 'none');
    gZones.selectAll('path').attr('display', show ? null : 'none');
  }
  function zoneColour(p) {
    if (!document.getElementById('colorRank').checked) return null;
    var t = (p.wtg - wtgMin) / Math.max(1, wtgMax - wtgMin);
    return RAMP[Math.min(RAMP.length - 1, Math.floor(t * RAMP.length))];
  }
  var wtgMin = 0, wtgMax = 1;
  function recolour() {
    var on = document.getElementById('colorRank').checked;
    gZones.selectAll('path').style('fill', function (d) { return on ? zoneColour(d.properties) : null; });
    gDots.selectAll('circle').style('fill', function (d) { return on ? zoneColour(d.properties) : null; });
    legend.classList.toggle('on', on);
    if (on) legend.innerHTML = '<div>' + esc(T('traps.a_wtg', 'Where-to-go index')) + '</div><div class="ramp">' + RAMP.map(function (c, i) { return '<i class="r' + i + '"></i>'; }).join('') + '</div><div class="ends"><span>' + num(wtgMin, 0) + ' · ' + esc(T('traps.best_short', 'best')) + '</span><span>' + num(wtgMax, 0) + '</span></div>';
  }

  function clamp() {
    var maxK = kFit * 400;
    if (k < kFit) k = kFit;
    if (k > maxK) k = maxK;
  }
  function zoomAt(px, py, f) {
    var nk = Math.max(kFit, Math.min(kFit * 400, k * f));
    tx = px - (px - tx) * nk / k; ty = py - (py - ty) * nk / k; k = nk;
    applyTransform();
  }
  function fitAll() {
    k = kFit; tx = 0; ty = 0; applyTransform();
  }
  function fitBounds(b, pad) {
    // b: [[x0,y0],[x1,y1]] in projected pixels
    var w = Math.max(1, b[1][0] - b[0][0]), h = Math.max(1, b[1][1] - b[0][1]);
    k = Math.max(kFit, Math.min(kFit * 400, Math.min((W - 2 * pad) / w, (H - 2 * pad) / h)));
    tx = W / 2 - k * (b[0][0] + b[1][0]) / 2; ty = H / 2 - k * (b[0][1] + b[1][1]) / 2;
    applyTransform();
  }
  function zoomToZone(f) {
    var b = path.bounds(f);
    var cx = (b[0][0] + b[1][0]) / 2, cy = (b[0][1] + b[1][1]) / 2;
    var w = Math.max(b[1][0] - b[0][0], 6 / kFit), h = Math.max(b[1][1] - b[0][1], 6 / kFit);
    fitBounds([[cx - w * 2.5, cy - h * 2.5], [cx + w * 2.5, cy + h * 2.5]], 30);
  }
  function centroidPx(p) { return proj([p.lon, p.lat]); }
  function placeTipForPinned() {
    var c = null;
    if (pinned) c = centroidPx(pinned.properties);
    else if (pinnedStation) c = proj([pinnedStation.lon, pinnedStation.lat]);
    else if (pinnedFind) c = proj([pinnedFind.lon, pinnedFind.lat]);
    if (!c) return;
    placeTip(tx + k * c[0], ty + k * c[1]);
  }

  function showFindPanel(p) {
    document.getElementById('zonebody').innerHTML = findHTML(p) +
      (pinnedFind ? '<div class="zbtns"><button type="button" data-a="unpin">' + esc(T('traps.unpin', 'Unpin')) + '</button></div>' : '');
  }
  function plainHover(f) { return f && !f.station && !f.find; }
  function setHover(f, x, y) {
    if (hovered && hovered !== f && plainHover(hovered)) mark(hovered, 'hov', false);
    var same = hovered === f;
    hovered = f;
    if (plainHover(f)) mark(f, 'hov', true);
    if (pinned || pinnedStation || pinnedFind) return;
    if (same && f && f.find && tip.style.display !== 'none') return;
    if (f && f.station) { tip.innerHTML = stationHTML(f.station); placeTip(x, y); showStationPanel(f.station); }
    else if (f && f.find) { tip.innerHTML = findHTML(f.find); placeTip(x, y); showFindPanel(f.find); }
    else if (f) { tip.innerHTML = tipHTML(f.properties); placeTip(x, y); showPanel(f.properties); }
    else { tip.style.display = 'none'; }
  }
  function showStationPanel(st) {
    document.getElementById('zonebody').innerHTML = stationHTML(st) +
      (pinnedStation ? '<div class="zbtns"><button type="button" data-a="unpin">' + esc(T('traps.unpin', 'Unpin')) + '</button></div>' : '');
  }
  function mark(f, cls, on) {
    gZones.selectAll('path').filter(function (d) { return d === f; }).classed(cls, on);
    gDots.selectAll('circle').filter(function (d) { return d === f; }).classed(cls, on);
  }
  function pin(f) {
    if (pinned) mark(pinned, 'pin', false);
    pinnedStation = null;
    pinnedFind = null;
    pinned = f;
    if (f) {
      mark(f, 'pin', true);
      tip.innerHTML = tipHTML(f.properties);
      placeTipForPinned();
    } else tip.style.display = 'none';
    showPanel(f ? f.properties : null);
  }

  function local(e) { var r = svgEl.getBoundingClientRect(); return {x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height)}; }
  function featureOf(target) {
    if (!target || !target.getAttribute) return null;
    var sid = target.getAttribute('data-sid');
    if (sid !== null) return {station: stations[+sid]};
    var id = target.getAttribute('data-id');
    return id ? byId[id] : null;
  }
  function featureAt(target, p, pointerType) {
    var f = featureOf(target);
    if (f && f.station) return f;
    if (findIndex && document.getElementById('showFinds').checked && k >= kFit * 4) {
      var hit = findIndex.find((p.x - tx) / k, (p.y - ty) / k, (pointerType === 'mouse' ? 5 : 10) / k);
      if (hit) return hit;
    }
    return f;
  }

  // pointer handling: drag pans, tap/click selects, two fingers pinch
  var pts = {}, down = null, moved = false, pinch = null;
  function pcount() { return Object.keys(pts).length; }
  wrap.addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('.zoomctl, #tip')) return;
    wrap.setPointerCapture && wrap.setPointerCapture(e.pointerId);
    var p = local(e); pts[e.pointerId] = p;
    if (pcount() === 1) { down = {x: p.x, y: p.y, tx: tx, ty: ty, target: e.target}; moved = false; }
    else if (pcount() === 2) { var a = Object.keys(pts).map(function (q) { return pts[q]; }); pinch = {d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), k: k, tx: tx, ty: ty, cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2}; }
  });
  wrap.addEventListener('pointermove', function (e) {
    var p = local(e);
    if (pts[e.pointerId]) pts[e.pointerId] = p;
    if (pinch && pcount() === 2) {
      var a = Object.keys(pts).map(function (q) { return pts[q]; });
      var d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), cx = (a[0].x + a[1].x) / 2, cy = (a[0].y + a[1].y) / 2;
      var nk = Math.max(kFit, Math.min(kFit * 400, pinch.k * d / pinch.d));
      k = nk; tx = cx - (pinch.cx - pinch.tx) * nk / pinch.k; ty = cy - (pinch.cy - pinch.ty) * nk / pinch.k;
      moved = true; applyTransform(); return;
    }
    if (down && pcount() === 1) {
      var dx = p.x - down.x, dy = p.y - down.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) { moved = true; wrap.classList.add('drag'); }
      if (moved) { tx = down.tx + dx; ty = down.ty + dy; applyTransform(); if (!pinned && !pinnedStation && !pinnedFind) tip.style.display = 'none'; }
      return;
    }
    if (e.pointerType === 'mouse') {
      if (e.target.closest && e.target.closest('#tip')) return;
      setHover(featureAt(e.target, p, e.pointerType), p.x, p.y);
    }
  });
  function endPointer(e) {
    var p = local(e);
    if (down && pcount() === 1 && !moved) {
      var f = featureAt(down.target, p, e.pointerType);
      if (f && f.find) {
        var sameFind = pinnedFind === f.find;
        pin(null);
        if (!sameFind) {
          pinnedFind = f.find;
          tip.innerHTML = findHTML(pinnedFind);
          placeTipForPinned();
          showFindPanel(pinnedFind);
        }
      }
      else if (f && f.station) {
        pinnedFind = null;
        if (pinned) { mark(pinned, 'pin', false); pinned = null; }
        pinnedStation = pinnedStation === f.station ? null : f.station;
        if (pinnedStation) { tip.innerHTML = stationHTML(pinnedStation); placeTipForPinned(); showStationPanel(pinnedStation); }
        else { tip.style.display = 'none'; showPanel(null); }
      }
      else if (f) { pin(pinned === f ? null : f); }
      else { pinnedStation = null; pin(null); }
    }
    delete pts[e.pointerId];
    if (pcount() < 2) pinch = null;
    if (pcount() === 0) { down = null; wrap.classList.remove('drag'); }
  }
  wrap.addEventListener('pointerup', endPointer);
  wrap.addEventListener('pointercancel', function (e) { delete pts[e.pointerId]; down = null; pinch = null; wrap.classList.remove('drag'); });
  wrap.addEventListener('pointerleave', function (e) { if (!down && e.pointerType === 'mouse') { setHover(null); if (!pinned) showPanel(null); } });
  wrap.addEventListener('wheel', function (e) { if (e.target.closest && e.target.closest('#tip')) return; e.preventDefault(); var p = local(e); zoomAt(p.x, p.y, e.deltaY < 0 ? 1.25 : 0.8); }, {passive: false});
  wrap.addEventListener('keydown', function (e) {
    var step = 60;
    if (e.key === '+' || e.key === '=') zoomAt(W / 2, H / 2, 1.5);
    else if (e.key === '-' || e.key === '_') zoomAt(W / 2, H / 2, 1 / 1.5);
    else if (e.key === '0') fitAll();
    else if (e.key === 'ArrowLeft') tx += step; else if (e.key === 'ArrowRight') tx -= step;
    else if (e.key === 'ArrowUp') ty += step; else if (e.key === 'ArrowDown') ty -= step;
    else if (e.key === 'Escape') { pinnedStation = null; pin(null); }
    else return;
    if (e.key.indexOf('Arrow') === 0) applyTransform();
    e.preventDefault();
  });
  document.getElementById('mapzoomctl').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var z = b.getAttribute('data-z');
    if (z === 'reset') fitAll(); else zoomAt(W / 2, H / 2, z === 'in' ? 1.6 : 1 / 1.6);
  });
  function applyLayers() {
    gFinds.attr('display', document.getElementById('showFinds').checked ? null : 'none');
    gStations.attr('display', document.getElementById('showStations').checked ? null : 'none');
    updateDots();
    var z = document.getElementById('showZones').checked, f = document.getElementById('showFinds').checked;
    var preset = z && f ? 'both' : z ? 'zones' : f ? 'finds' : '';
    Array.prototype.forEach.call(document.querySelectorAll('.presets button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-preset') === preset ? 'true' : 'false');
    });
  }
  ['showFinds', 'showZones', 'showStations'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', applyLayers);
  });
  document.querySelector('.presets').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var v = b.getAttribute('data-preset');
    document.getElementById('showZones').checked = v !== 'finds';
    document.getElementById('showFinds').checked = v !== 'zones';
    applyLayers();
  });
  document.getElementById('colorRank').addEventListener('change', recolour);
  document.getElementById('goto').addEventListener('change', function () {
    var v = this.value;
    if (v === 'tam') {
      // Transantarctic Mountains: roughly 75–86 S, 140 E – 165 W; fit the zones in that sector
      var sel = zones.filter(function (f) { var p = f.properties; return p.lat < -74 && p.lat > -87 && (p.lon > 135 || p.lon < -150); });
      var b = path.bounds({type: 'FeatureCollection', features: sel});
      fitBounds(b, 30);
    } else if (v === 'best') {
      var best = zones.slice().sort(function (a, b) { return a.properties.wtg - b.properties.wtg; })[0];
      pin(best); zoomToZone(best);
    } else fitAll();
  });
  document.getElementById('zonebody').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var cur = pinned || hovered;
    if (b.getAttribute('data-a') === 'zoom' && cur && cur.geometry) zoomToZone(cur);
    if (b.getAttribute('data-a') === 'unpin') { pinnedStation = null; pin(null); }
  });
  document.addEventListener('fbi:lang', function () { /* re-render texts on language switch */ refreshTexts(); });
  function refreshTexts() {
    if (pinned) { tip.innerHTML = tipHTML(pinned.properties); showPanel(pinned.properties); }
    else if (pinnedStation) { tip.innerHTML = stationHTML(pinnedStation); showStationPanel(pinnedStation); }
    else if (pinnedFind) { tip.innerHTML = findHTML(pinnedFind); showFindPanel(pinnedFind); }
    recolour();
  }
  // i18n.js swaps texts itself; observe the html lang attribute to refresh dynamic tooltip text.
  new MutationObserver(refreshTexts).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});

  function drawBase(topo) {
    var land = topojson.feature(topo, topo.objects.countries);
    proj.fitExtent([[12, 12], [W - 12, H - 12]], land);
    kFit = 1;
    gLand.selectAll('path').data([land]).join('path').attr('class', 'land').attr('d', path);
    var grat = d3.geoGraticule().step([30, 10]).extent([[-180, -89.9], [180, -60]])();
    gGrat.selectAll('path').data([grat]).join('path').attr('class', 'grat').attr('d', path);
    // longitude labels around the rim
    var labels = [];
    for (var lon = -180; lon < 180; lon += 30) labels.push(lon);
    gLbl.selectAll('text').data(labels).join('text').attr('class', 'grat-lbl').text(function (l) {
      if (l === 0) return '0°'; if (l === -180) return '180°';
      return Math.abs(l) + '°' + (l < 0 ? T('traps.west', 'W') : T('traps.east', 'E'));
    }).each(function (l) {
      var p = proj([l, -61.5]); d3.select(this).attr('x', p[0]).attr('y', p[1] + 3);
    });
    drawSatellite(land);
    return land;
  }

  function drawFinds(fd) {
    finds = fd;
    findPoints = [];
    for (var i = 0; i < fd.la.length; i++) {
      var p = proj([fd.lo[i], fd.la[i]]);
      if (p) findPoints.push([p[0].toFixed(1), p[1].toFixed(1)]);
    }
    gFinds.selectAll('path').data([null]).join('path').attr('class', 'find');
    findObjects = [];
    for (var j = 0; j < fd.la.length; j++) {
      var q = proj([fd.lo[j], fd.la[j]]);
      if (q) findObjects.push({x: q[0], y: q[1], find: {lat: fd.la[j], lon: fd.lo[j]}});
    }
    findIndex = d3.quadtree().x(function (d) { return d.x; }).y(function (d) { return d.y; }).addAll(findObjects);
    updateFinds(true);
  }

  // One compound path keeps thousands of finds cheap to draw.
  // Only rebuild when the zoom changes; panning reuses the same geometry.
  var findPoints = [], findsK = null;
  function updateFinds(force) {
    var el = gFinds.select('path.find').node();
    if (!el || (!force && findsK === k)) return;
    var r = +(1.3 / k).toPrecision(6);
    var left = 'm' + (-r) + ',0a' + r + ',' + r + ' 0 1,0 ' + (2 * r) + ',0a' + r + ',' + r + ' 0 1,0 ' + (-2 * r) + ',0';
    var parts = new Array(findPoints.length);
    for (var i = 0; i < findPoints.length; i++) parts[i] = 'M' + findPoints[i][0] + ',' + findPoints[i][1] + left;
    el.setAttribute('d', parts.join(''));
    findsK = k;
  }

  var satelliteToggle = document.getElementById('showSatellite');
  var satelliteSrc = null, satelliteReady = false;
  function drawSatellite(land) {
    if (!satelliteReady || !satelliteSrc) return;
    var c = proj([0, -90]), north = proj([0, -60]);
    var radius = 2 * 6378137 * Math.tan(Math.PI / 12);
    var scale = Math.hypot(north[0] - c[0], north[1] - c[1]) / radius;
    var extent = 3300000 * scale;
    var defs = svg.select('defs.satellite-defs');
    if (defs.empty()) defs = svg.insert('defs', ':first-child').attr('class', 'satellite-defs');
    defs.selectAll('*').remove();
    defs.append('clipPath').attr('id', 'traps-land-clip').append('path').attr('d', path(land));
    gLand.selectAll('image.satellite').data([null]).join('image')
      .attr('class', 'satellite').attr('href', satelliteSrc)
      .attr('x', c[0] - extent).attr('y', c[1] - extent)
      .attr('width', 2 * extent).attr('height', 2 * extent)
      .attr('preserveAspectRatio', 'none').attr('clip-path', 'url(#traps-land-clip)')
      .attr('pointer-events', 'none')
      .attr('display', satelliteToggle.checked ? null : 'none');
    document.getElementById('imagery-credit').hidden = !satelliteToggle.checked;
  }
  function loadSatellite() {
    if (!base || !satelliteToggle.checked) return;
    if (satelliteReady) { drawSatellite(topojson.feature(base, base.objects.countries)); return; }
    if (satelliteSrc) return;
    var mobile = window.matchMedia('(max-width: 700px)').matches ||
      (navigator.connection && navigator.connection.saveData);
    satelliteSrc = vurl(mobile ? 'img/traps-lima-mobile.webp' : 'img/traps-lima.webp');
    var im = new Image();
    im.onload = function () {
      satelliteReady = true;
      drawSatellite(topojson.feature(base, base.objects.countries));
    };
    im.onerror = function () {
      satelliteSrc = null;
      satelliteReady = false;
      document.getElementById('imagery-credit').hidden = true;
    };
    im.src = satelliteSrc;
  }
  satelliteToggle.addEventListener('change', function () {
    if (satelliteToggle.checked) loadSatellite();
    else {
      gLand.selectAll('image.satellite').attr('display', 'none');
      document.getElementById('imagery-credit').hidden = true;
    }
  });

  function drawStations() {
    var sel = gStations.selectAll('g.st').data(stations).join('g').attr('class', function (d) { return 'st' + (d.s === 'Year-Round' ? ' year' : ' seasonal') + (d.st === 'Open' ? '' : ' closed'); })
      .attr('data-sid', function (d) { return stations.indexOf(d); })
      .attr('transform', function (d) { var c = proj([d.lon, d.lat]); return 'translate(' + c[0] + ',' + c[1] + ')'; });
    sel.selectAll('*').remove();
    sel.append('rect').attr('class', 'sthit').attr('x', -9).attr('y', -9).attr('width', 18).attr('height', 18).attr('data-sid', function (d) { return stations.indexOf(d); });
    sel.append('path').attr('class', 'stmark').attr('data-sid', function (d) { return stations.indexOf(d); })
      .attr('d', 'M0,-6 L6,0 L0,6 L-6,0 Z');
    sel.append('text').attr('class', 'stlbl').attr('data-sid', function (d) { return stations.indexOf(d); }).attr('x', 8).attr('y', 3.5).text(function (d) { return d.n; });
    updateStations();
  }
  function updateStations() {
    gStations.selectAll('g.st').attr('transform', function (d) {
      var c = proj([d.lon, d.lat]);
      return 'translate(' + (tx + k * c[0]) + ',' + (ty + k * c[1]) + ')';
    });
    var labels = k >= kFit * 2.2;
    gStations.selectAll('text.stlbl').attr('display', labels ? null : 'none');
    gStations.attr('display', document.getElementById('showStations').checked ? null : 'none');
  }

  function drawZones(fc) {
    zones = fc.features;
    zones.forEach(function (f) { byId[f.properties.id] = f; });
    wtgMin = d3.min(zones, function (f) { return f.properties.wtg; });
    wtgMax = d3.max(zones, function (f) { return f.properties.wtg; });
    gZones.selectAll('path').data(zones).join('path').attr('class', function (f) { return 'zone ' + (f.properties.finds > 0 ? 'found' : 'nofind'); }).attr('data-id', function (f) { return f.properties.id; }).attr('d', path);
    gDots.selectAll('circle').data(zones).join('circle').attr('class', function (f) { return 'zdot ' + (f.properties.finds > 0 ? 'found' : 'nofind'); }).attr('data-id', function (f) { return f.properties.id; })
      .attr('cx', function (f) { return centroidPx(f.properties)[0]; }).attr('cy', function (f) { return centroidPx(f.properties)[1]; });
    updateDots();
  }

  var base = null;
  size();
  Promise.all([getJSON('vendor/antarctica-50m.json'), getJSON('mapdata/traps.geojson'), getJSON('mapdata/finds.json').catch(function () { return null; }), getJSON('mapdata/stations.json').catch(function () { return null; })])
    .then(function (res) {
      base = res[0];
      drawBase(base);
      if (res[2]) drawFinds(res[2]);
      drawZones(res[1]);
      if (res[3]) { stations = res[3].f; drawStations(); }
      applyLayers();
      status.textContent = '';
      loadSatellite();
      window.TRAPS = {count: zones.length, zones: zones, stations: stations.length, withFinds: zones.filter(function (f) { return f.properties.finds > 0; }).length, pin: function (id) { pin(byId[id]); }, proj: proj};
    })
    .catch(function (err) {
      status.textContent = T('traps.load_failed', 'The stranding zones could not be loaded.');
      console.error(err);
    });

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var oldFit = kFit, rel = k / kFit, cx = (W / 2 - tx) / k, cy = (H / 2 - ty) / k;
      size();
      if (!base) return;
      drawBase(base);
      if (finds) drawFinds(finds);
      if (zones.length) drawZones({features: zones});
      if (stations.length) drawStations();
      k = rel; tx = W / 2 - k * cx; ty = H / 2 - k * cy;
      if (pinned) { mark(pinned, 'pin', true); }
      applyTransform();
    }, 150);
  });
})();
