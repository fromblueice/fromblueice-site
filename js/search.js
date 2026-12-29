/* AMN archive search. Expects common.js. Loads docs.json only after the user starts a search. */
(function () {
  'use strict';

  var qEl = document.getElementById('q');
  var nEl = document.getElementById('n');
  var out = document.getElementById('out');
  var docs = null, samples = null, loading = null;


  function issueAnchor(id) {
    var m = /^v0*(\d+)n0*(\d+)$/i.exec(String(id || ''));
    return m ? (m[1] + '-' + m[2]) : String(id || '');
  }

  function issueArchiveHref(id, sub) {
    var a = issueAnchor(id);
    if (sub) a += '-' + String(sub).replace(/^#/, '');
    // On the combined archive page, stay on this document; elsewhere go to it.
    var here = /\/amn\/site\/index\.html$/i.test(location.pathname) ||
      document.body && document.body.getAttribute('data-archive') === 'combined';
    return (here ? '' : 'index.html') + '#' + a;
  }

  function url(name) {
    var root = (qEl && qEl.getAttribute('data-root')) || 'data/';
    if (root.slice(-1) !== '/') root += '/';
    return root + name;
  }

  function status(t) { if (nEl) nEl.textContent = t; }

  function loadData() {
    if (docs && samples) return Promise.resolve();
    if (loading) return loading;
    status(window.t ? t('amn.loading_index', 'Loading search index…') : 'Loading search index…');
    loading = Promise.all([fetchJSON(url('docs.json')), fetchJSON(url('samples.json'))])
      .then(function (pair) {
        docs = pair[0];
        samples = pair[1];
        status(window.t ? t('amn.blocks_loaded', '{n} text blocks loaded', {n: docs.length}) : docs.length + ' text blocks loaded');
      })
      .catch(function (err) {
        loading = null;
        status(window.t ? t('amn.search_failed', 'Could not load search data') : 'Could not load search data');
        console.error(err);
      });
    return loading;
  }

  function run() {
    var q = qEl.value.trim();
    if (!docs || q.length < 3) { out.innerHTML = ''; return; }
    var h = '';
    var sid = q.toUpperCase().replace(/\s+/g, '');
    var alt = sid.replace(/^([A-Z]{3})A(?=\d)/, '$1');
    var keys = new Set([sid, alt, sid.replace(/^([A-Z]{3})(\d)/, '$1A$2')]);
    keys.forEach(function (k) {
      if (samples[k]) {
        h += '<h3>' + (window.t ? t('amn.table_rows_for', 'Table rows for {id}', {id: escapeHtml(k)}) : 'Table rows for ' + escapeHtml(k)) + '</h3><ul>' +
          samples[k].map(function (x) {
            return '<li><a href="' + issueArchiveHref(x[0], 's-' + k) + '">' +
              escapeHtml(x[0]) + '</a> p.' + (x[1] != null ? x[1] : 'html') + ' – ' +
              escapeHtml(x[2]) + ', ' + escapeHtml(x[3]) + ' g</li>';
          }).join('') + '</ul>';
      }
    });
    var terms = q.toLowerCase().split(/\s+/);
    var idre = /^[a-z]{3}a? ?\d{5}$/i.test(q)
      ? new RegExp(q.replace(/\s+/g, '').replace(/^([a-z]{3})a?(\d)/i, '$1A? ?$2'), 'i')
      : null;
    var hits = [];
    for (var i = 0; i < docs.length; i++) {
      var d = docs[i];
      var x = d.x.toLowerCase();
      if (idre ? idre.test(d.x) : terms.every(function (t) { return x.includes(t); })) hits.push(d);
      if (hits.length > 300) break;
    }
    h += '<h3>' + (window.t ? t('amn.text_matches', 'Text matches:') : 'Text matches:') + ' ' + hits.length + (hits.length > 300 ? '+' : '') + '</h3>';
    for (var j = 0; j < hits.length; j++) {
      d = hits[j];
      var xt = d.x;
      var idx = Math.max(0, (idre ? xt.search(idre) : xt.toLowerCase().indexOf(terms[0])) - 120);
      h += '<p><a href="' + issueArchiveHref(d.i) + '">' + escapeHtml(d.t) + '</a> – ' +
        escapeHtml(d.s) + ' ' + (d.p ? 'p.' + d.p : '') + ' ' +
        (d.o ? '<span class="ocr">OCR</span>' : '') +
        '<br><small>…' + escapeHtml(xt.slice(idx, idx + 300)) + '…</small></p>';
    }
    out.innerHTML = h;
  }

  var runDebounced = debounce(function () { loadData().then(run); }, 250);

  if (qEl) {
    qEl.addEventListener('input', runDebounced);
    if (qEl.value.trim().length >= 3) loadData().then(run);
  }
})();
