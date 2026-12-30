/* Dynamic meteorite page: one template for every meteorite. The address is /meteorite/<ID>
   (served by this file through a _redirects 200 rewrite) or /meteorite/?id=<ID>. Builds the page from
   data.json (summary) and meteorite-data/<SITE>.json (details and newsletter history). Expects common.js
   and i18n.js. Interface labels carry data-i18n keys; meteorite names, classifications and newsletter
   titles are data and stay as they are. */
(function () {
  'use strict';

  var status = document.getElementById('met-status');
  var main = document.getElementById('met');
  var R = {name: 0, site: 1, cls: 2, sub: 3, year: 4, mass: 5, org: 6, nl: 7, page: 8, pb: 9, match: 10};
  var LOCALE = (window.FBII18N && FBII18N.locale) || 'en';
  function T(key, en, vars) { return window.t ? t(key, en, vars) : String(en); }

  function readId() {
    var m = /[?&]id=([^&#]+)/.exec(location.search);
    var raw = m ? m[1] : '';
    if (!raw) {
      var p = /\/meteorite\/([^\/?#]+?)(?:\.html)?\/?$/.exec(location.pathname);
      if (p && !/^index$/i.test(p[1])) raw = p[1];
    }
    try { raw = decodeURIComponent(raw); } catch (e) { /* keep as is */ }
    return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  var id = readId();
  if (!id) return say(T('met.no_id', 'No meteorite given. Use the list on the <a href="../index.html">collection map</a> to pick one.'));

  fetchJSON('../data.json').then(function (D) {
    var row = null;
    for (var i = 0; i < D.rows.length; i++) {
      if (D.rows[i][R.name].replace(/ /g, '').toUpperCase() === id) { row = D.rows[i]; break; }
    }
    if (!row) return say(T('met.not_found', 'No meteorite named “{id}” in the catalog snapshot.', {id: escapeHtml(id)}));
    return fetchJSON('../meteorite-data/' + encodeURIComponent(row[R.site]) + '.json').then(function (shard) {
      var det = shard[id] || shard[Object.keys(shard).filter(function (k) { return k.toUpperCase() === id; })[0]] || [];
      render(D, row, {w: det[0] || '', f: det[1] || '', fa: det[2] || '', fs: det[3] || '', pair: det[4] || '',
        avail: det[5] === undefined ? '' : det[5], key: det[7] || '', hist: det[8] || [], ll: det[9] || null});
    }, function () {
      render(D, row, {w: '', f: '', fa: '', fs: '', pair: '', avail: '', key: '', hist: [], ll: null});
    });
  }).catch(function (e) {
    console.error(e);
    say(T('met.load_error', 'Could not load the catalog data.'));
  });

  function say(html) { if (status) status.innerHTML = html; }

  function fmtMass(g) {
    g = +g;
    if (!isFinite(g) || g === '') return '—';
    if (g >= 1000) return (g / 1000).toLocaleString(LOCALE, {maximumFractionDigits: 2, minimumFractionDigits: 2}) + ' kg';
    if (g >= 10) return g.toLocaleString(LOCALE, {maximumFractionDigits: 1, minimumFractionDigits: 1}) + ' g';
    return (Math.round(g * 1000) / 1000).toLocaleString(LOCALE) + ' g';
  }

  function issueUrl(D, nl, page) {
    var m = D.nl[nl];
    if (!m) return {title: '', href: ''};
    var href = m[2] ? m[2] + (m[1] === 'pdf' && page ? '#page=' + page : '') : '';
    return {title: m[0], href: href, kind: m[1]};
  }

  function dt(key, en) { return '<span data-i18n="' + key + '">' + en + '</span>'; }

  function earthLinks(ll) {
    if (!Array.isArray(ll) || ll.length < 2) return '';
    var lat = ll[0], lon = ll[1];
    if (typeof lat !== 'number' || typeof lon !== 'number' || !isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return '';
    lat = +lat.toFixed(5); lon = +lon.toFixed(5);
    return '<div class="earth-links"><a href="https://earth.google.com/web/@' + lat + ',' + lon +
      ',0a,12000d,35y,0h,45t,0r" target="_blank" rel="noopener noreferrer">' + dt('earth.open', 'Open in Google Earth') +
      '</a> <a class="earth-maps" href="https://www.google.com/maps/search/?api=1&amp;query=' + lat + ',' + lon +
      '" target="_blank" rel="noopener noreferrer">Google Maps</a></div>';
  }

  function render(D, row, det) {
    var o = D.org[row[R.org]], site = D.sites[row[R.site]] || {n: row[R.site]};
    var name = row[R.name];
    var sub = D.sub[row[R.sub]] || D.cls[row[R.cls]];
    document.title = name + ' — ' + sub + ' — From Blue Ice';
    var facts = [
      [dt('met.f_classification', 'Classification (NASA catalog)'), escapeHtml(D.sub[row[R.sub]] || '—')],
      [dt('met.f_class_group', 'Class group'), escapeHtml(D.cls[row[R.cls]])],
      [dt('met.f_origin', 'Meteorite origin'), '<span class="sw o-' + o.id + '" aria-hidden="true"></span> ' + escapeHtml(tOrg ? tOrg(o, 'long') : o.long)],
      [dt('met.f_found_at', 'Found at'), escapeHtml(site.n) + ' (' + escapeHtml(row[R.site]) + '), ' + dt('met.antarctica', 'Antarctica')],
      [dt('met.f_collected', 'Collected'), row[R.year] ? row[R.year] : '—'],
      [dt('met.f_original_mass', 'Original mass'), escapeHtml(fmtMass(row[R.mass]))]
    ];
    if (det.ll) facts.push([dt('met.f_find_position', 'Find position (approximate)'), escapeHtml(fmtLL(det.ll[0], det.ll[1])) + ' <span class="small">· ' + findNoteHtml() + '</span>' + earthLinks(det.ll)]);
    if (det.avail !== '') facts.push([dt('met.f_mass_available', 'Mass available at data retrieval'), escapeHtml(fmtMass(det.avail))]);
    if (det.w) facts.push([dt('met.f_weathering', 'Weathering grade'), escapeHtml(det.w)]);
    if (det.f) facts.push([dt('met.f_fracturing', 'Fracturing grade'), escapeHtml(det.f)]);
    if (det.fa) facts.push([dt('met.f_fa', 'Fa (mol %)'), escapeHtml(det.fa)]);
    if (det.fs) facts.push([dt('met.f_fs', 'Fs (mol %)'), escapeHtml(det.fs)]);
    if (det.pair) facts.push([dt('met.f_pairing', 'Pairing (catalog)'), escapeHtml(det.pair)]);

    var rep;
    var nl = row[R.nl];
    var iu = nl ? issueUrl(D, nl, row[R.page]) : null;
    if (iu && iu.title) {
      var parts = [];
      if (iu.href) {
        parts.push(escapeHtml(iu.title) + ': ' + originalRef(D, nl, row[R.page], row[R.match], (D.pg || {})[row[R.name].replace(/ /g, '')], true) + ' ' + dt('met.original_at_nasa', '(original at NASA)'));
      }
      var anchor = Math.floor(nl / 10) + '-' + (nl % 10) + (det.key ? '-s-' + det.key : '');
      parts.push('<a href="../amn/site/index.html#' + escapeHtml(anchor) + '" data-i18n="met.same_issue">same issue on this site</a>');
      rep = parts.join(' · ');
    } else {
      rep = dt('met.no_issue', 'No newsletter issue is recorded for this specimen in the catalog.');
    }

    var hist = '';
    if (det.hist.length) {
      var trs = det.hist.map(function (h) {
        var u = issueUrl(D, h[0], h[1]);
        if (!u.title) return '';
        var link = u.href ? '<a href="' + escapeHtml(u.href) + '" rel="noopener" target="_blank">' + escapeHtml(u.title) + '</a>' : escapeHtml(u.title);
        return '<tr><td>' + link + '</td><td>' + (h[1] || '—') + '</td><td>' + escapeHtml(h[2]) + '</td><td>' + escapeHtml(h[3]) + '</td></tr>';
      }).join('');
      if (trs) {
        hist = '<h2 data-i18n="met.as_printed">As printed in the newsletter</h2><p class="small" data-i18n="met.as_printed_note">Classification and mass as extracted from each issue’s ' +
          'sample table (OCR may contain errors; the original is authoritative). Changes between issues show reclassifications.</p>' +
          '<div class="tablewrap"><table class="plain"><thead><tr><th data-i18n="met.th_issue">Issue</th><th data-i18n="met.th_page">Page</th><th data-i18n="met.th_class_printed">Classification as printed</th><th data-i18n="met.th_mass_g">Mass (g)</th></tr></thead><tbody>' +
          trs + '</tbody></table></div>';
      }
    }
    main.innerHTML = '<h1>' + escapeHtml(name) + '</h1><p class="lead">' + escapeHtml(sub) + ' · ' + escapeHtml(tOrg ? tOrg(o, 'long') : o.long) + '</p>' +
      '<h2 data-i18n="met.catalog_data">Catalog data</h2><dl class="facts">' + facts.map(function (f) { return '<dt>' + f[0] + '</dt><dd>' + f[1] + '</dd>'; }).join('') + '</dl>' +
      '<h2 data-i18n="met.reported_in">Reported in</h2><p>' + rep + '</p>' + hist +
      '<p class="small" data-i18n="met.bottom_note">Sample requests go through NASA JSC only. Catalog fields come from the NASA JSC Antarctic Meteorite Collection; ' +
      'positions on the map are approximate.</p>';
    document.getElementById('met').focus && main.setAttribute('tabindex', '-1');
    addPhotos(name, row[R.name].replace(/ /g, ''), iu && iu.title ? originalRef(D, nl, row[R.page], row[R.match], (D.pg || {})[row[R.name].replace(/ /g, '')], false) : '');
    if (window.FBII18N) FBII18N.apply(main);
  }

  /* Photos: only for meteorites listed in photos/photos.json; nothing is shown (and no error) otherwise.
     Mirrors photos_html() in build_meteorites.py. */
  function addPhotos(name, sid, issueHtml) {
    fetchJSON('../photos/photos.json').then(function (P) {
      var it = P.items[sid];
      if (!it) return;
      var figs = it.p.map(function (ph) {
        var c = P.credits[ph.k];
        return '<figure><img src="../photos/' + escapeHtml(ph.f) + '" width="' + ph.w + '" height="' + ph.h + '" loading="lazy" alt="' +
          escapeHtml(name + ': ' + ph.t) + '"><figcaption><strong>' + escapeHtml(ph.t) + '</strong>' +
          (ph.n ? ' · NASA photo ' + escapeHtml(ph.n) : '') + '<br><span class="credit">' + escapeHtml(c.credit) + '.</span> ' +
          '<span class="small">' + escapeHtml(c.terms) + ' <a href="' + escapeHtml(c.terms_url) + '" rel="noopener" data-i18n="met.terms">Terms</a> · ' +
          '<a href="' + escapeHtml(ph.src) + '" rel="noopener" data-i18n="met.original_image">original image</a></span></figcaption></figure>';
      }).join('');
      var sec = document.createElement('section');
      sec.className = 'met-photos';
      sec.setAttribute('aria-label', T('met.photos_aria', 'Photographs of {name}', {name: name}));
      sec.innerHTML = figs + '<p class="small"><span data-i18n="met.photo_source">Source:</span> <a href="' + escapeHtml(it.page) + '" rel="noopener" data-i18n="met.catalog_page">NASA JSC Antarctic Meteorite catalog page</a>.' +
        (issueHtml ? ' <span data-i18n="met.newsletter_issue">Newsletter issue:</span> ' + issueHtml + '.' : '') +
        ' <span data-i18n="met.photo_licence">Photographs are credited to their sources and are not covered by this site’s CC BY 4.0 licence.</span></p>';
      var lead = main.querySelector('.lead');
      if (lead && lead.nextSibling) main.insertBefore(sec, lead.nextSibling); else main.appendChild(sec);
      if (window.FBII18N) FBII18N.apply(sec);
    }).catch(function () { /* no photo list: show nothing */ });
  }
})();
