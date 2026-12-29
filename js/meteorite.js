/* Dynamic meteorite page: /meteorite/?id=ALH84001. Builds the same page as the prebuilt ones from
   data.json (summary) and meteorite-data/<SITE>.json (details and newsletter history). Expects common.js. */
(function () {
  'use strict';

  var status = document.getElementById('met-status');
  var main = document.getElementById('met');
  var R = {name: 0, site: 1, cls: 2, sub: 3, year: 4, mass: 5, org: 6, nl: 7, page: 8, pb: 9, match: 10};

  var m = /[?&]id=([^&#]+)/.exec(location.search);
  var id = m ? decodeURIComponent(m[1]).toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  if (!id) return say('No meteorite given. Use the list on the <a href="../index.html">collection map</a> to pick one.');

  fetchJSON('../data.json').then(function (D) {
    var row = null;
    for (var i = 0; i < D.rows.length; i++) {
      if (D.rows[i][R.name].replace(/ /g, '').toUpperCase() === id) { row = D.rows[i]; break; }
    }
    if (!row) return say('No meteorite named “' + escapeHtml(id) + '” in the catalog snapshot.');
    return fetchJSON('../meteorite-data/' + encodeURIComponent(row[R.site]) + '.json').then(function (shard) {
      var det = shard[id] || shard[Object.keys(shard).filter(function (k) { return k.toUpperCase() === id; })[0]] || [];
      render(D, row, {w: det[0] || '', f: det[1] || '', fa: det[2] || '', fs: det[3] || '', pair: det[4] || '',
        avail: det[5] === undefined ? '' : det[5], key: det[7] || '', hist: det[8] || [], ll: det[9] || null});
    }, function () {
      render(D, row, {w: '', f: '', fa: '', fs: '', pair: '', avail: '', key: '', hist: [], ll: null});
    });
  }).catch(function (e) {
    console.error(e);
    say('Could not load the catalog data.');
  });

  function say(html) { if (status) status.innerHTML = html; }

  function fmtMass(g) {
    g = +g;
    if (!isFinite(g) || g === '') return '—';
    if (g >= 1000) return (g / 1000).toLocaleString('en', {maximumFractionDigits: 2, minimumFractionDigits: 2}) + ' kg';
    if (g >= 10) return g.toLocaleString('en', {maximumFractionDigits: 1, minimumFractionDigits: 1}) + ' g';
    return (Math.round(g * 1000) / 1000) + ' g';
  }

  function issueUrl(D, nl, page) {
    var m = D.nl[nl];
    if (!m) return {title: '', href: ''};
    var href = m[2] ? m[2] + (m[1] === 'pdf' && page ? '#page=' + page : '') : '';
    return {title: m[0], href: href, kind: m[1]};
  }

  function render(D, row, det) {
    var o = D.org[row[R.org]], site = D.sites[row[R.site]] || {n: row[R.site]};
    var name = row[R.name];
    var sub = D.sub[row[R.sub]] || D.cls[row[R.cls]];
    document.title = name + ' — ' + sub + ' — From Blue Ice';
    var facts = [
      ['Classification (NASA catalog)', escapeHtml(D.sub[row[R.sub]] || '—')],
      ['Class group', escapeHtml(D.cls[row[R.cls]])],
      ['Meteorite origin', '<span class="sw o-' + o.id + '" aria-hidden="true"></span> ' + escapeHtml(o.long)],
      ['Found at', escapeHtml(site.n) + ' (' + escapeHtml(row[R.site]) + '), Antarctica'],
      ['Collected', row[R.year] ? row[R.year] : '—'],
      ['Original mass', escapeHtml(fmtMass(row[R.mass]))]
    ];
    if (det.ll) facts.push(['Find position (approximate)', escapeHtml(fmtLL(det.ll[0], det.ll[1])) + ' <span class="small">· ' + findNoteHtml() + '</span>']);
    if (det.avail !== '') facts.push(['Mass available at data retrieval', escapeHtml(fmtMass(det.avail))]);
    if (det.w) facts.push(['Weathering grade', escapeHtml(det.w)]);
    if (det.f) facts.push(['Fracturing grade', escapeHtml(det.f)]);
    if (det.fa) facts.push(['Fa (mol %)', escapeHtml(det.fa)]);
    if (det.fs) facts.push(['Fs (mol %)', escapeHtml(det.fs)]);
    if (det.pair) facts.push(['Pairing (catalog)', escapeHtml(det.pair)]);

    var rep;
    var nl = row[R.nl];
    var iu = nl ? issueUrl(D, nl, row[R.page]) : null;
    if (iu && iu.title) {
      var parts = [];
      if (iu.href) {
        parts.push(escapeHtml(iu.title) + ': ' + originalRef(D, nl, row[R.page], row[R.match], (D.pg || {})[row[R.name].replace(/ /g, '')], true) + ' (original at NASA)');
      }
      var anchor = Math.floor(nl / 10) + '-' + (nl % 10) + (det.key ? '-s-' + det.key : '');
      parts.push('<a href="../amn/site/index.html#' + escapeHtml(anchor) + '">same issue on this site</a>');
      rep = parts.join(' · ');
    } else {
      rep = 'No newsletter issue is recorded for this specimen in the catalog.';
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
        hist = '<h2>As printed in the newsletter</h2><p class="small">Classification and mass as extracted from each issue’s ' +
          'sample table (OCR may contain errors; the original is authoritative). Changes between issues show reclassifications.</p>' +
          '<div class="tablewrap"><table class="plain"><thead><tr><th>Issue</th><th>Page</th><th>Classification as printed</th><th>Mass (g)</th></tr></thead><tbody>' +
          trs + '</tbody></table></div>';
      }
    }
    main.innerHTML = '<h1>' + escapeHtml(name) + '</h1><p class="lead">' + escapeHtml(sub) + ' · ' + escapeHtml(o.long) + '</p>' +
      '<h2>Catalog data</h2><dl class="facts">' + facts.map(function (f) { return '<dt>' + f[0] + '</dt><dd>' + f[1] + '</dd>'; }).join('') + '</dl>' +
      '<h2>Reported in</h2><p>' + rep + '</p>' + hist +
      '<p class="small">Sample requests go through NASA JSC only. Catalog fields come from the NASA JSC Antarctic Meteorite Collection; ' +
      'positions on the map are approximate.</p>';
    document.getElementById('met').focus && main.setAttribute('tabindex', '-1');
    addPhotos(name, row[R.name].replace(/ /g, ''), iu && iu.title ? originalRef(D, nl, row[R.page], row[R.match], (D.pg || {})[row[R.name].replace(/ /g, '')], false) : '');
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
          '<span class="small">' + escapeHtml(c.terms) + ' <a href="' + escapeHtml(c.terms_url) + '" rel="noopener">Terms</a> · ' +
          '<a href="' + escapeHtml(ph.src) + '" rel="noopener">original image</a></span></figcaption></figure>';
      }).join('');
      var sec = document.createElement('section');
      sec.className = 'met-photos';
      sec.setAttribute('aria-label', 'Photographs of ' + name);
      sec.innerHTML = figs + '<p class="small">Source: <a href="' + escapeHtml(it.page) + '" rel="noopener">NASA JSC Antarctic Meteorite catalog page</a>.' +
        (issueHtml ? ' Newsletter issue: ' + issueHtml + '.' : '') +
        ' Photographs are credited to their sources and are not covered by this site’s CC BY 4.0 licence.</p>';
      var lead = main.querySelector('.lead');
      if (lead && lead.nextSibling) main.insertBefore(sec, lead.nextSibling); else main.appendChild(sec);
    }).catch(function () { /* no photo list: show nothing */ });
  }
})();
