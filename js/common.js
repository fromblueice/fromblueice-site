/* Shared helpers for the map, the meteorite pages and the AMN archive. */
(function (global) {
  'use strict';

  var ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};

  // Cache-busting: the publish step stamps this script's URL with ?v=<hash of the site>.
  // Data files are fetched with the same value, so long-lived caching is safe.
  var VERSION = '';
  try {
    var m = /[?&]v=([\w-]+)/.exec(document.currentScript && document.currentScript.src || '');
    if (m) VERSION = m[1];
  } catch (e) { /* ignore */ }

  function versioned(url) {
    return (VERSION && url.indexOf('?') === -1) ? url + '?v=' + VERSION : url;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }

  function fetchJSON(url) {
    return fetch(versioned(url)).then(function (r) {
      if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
      return r.json();
    });
  }

  function fetchText(url) {
    return fetch(versioned(url)).then(function (r) {
      if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
      return r.text();
    });
  }

  function downloadText(filename, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], {type: type || 'text/plain'}));
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function downloadCSV(filename, text) {
    downloadText(filename, text, 'text/csv');
  }

  function csvCell(v) {
    return '"' + String(v).replace(/"/g, '""') + '"';
  }

  function debounce(fn, ms) {
    var t;
    return function () {
      var ctx = this, args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, ms);
    };
  }

  /* Reference to the original newsletter issue. nl = vol*10+no.
     match: 1 exact page, 2 ambiguous (several candidate pages), 0 not located.
     Returns HTML; long=true gives the wording used on meteorite pages. */
  function originalRef(D, nl, page, match, pages, long) {
    if (!nl) return '—';
    var m = D.nl[nl];
    var vol = Math.floor(nl / 10), no = nl % 10;
    var label = 'AMN ' + vol + ',' + no;
    if (!m || !m[2]) return label;
    function a(text, href) { return '<a href="' + escapeHtml(href) + '" target="_blank" rel="noopener">' + text + '</a>'; }
    if (m[1] !== 'pdf') return a(label, m[2]);
    if (match === 1 && page) return a(label + (long ? ', PDF page ' : ', p.') + page, m[2] + '#page=' + page);
    if (match === 2 && pages && pages.length) {
      var links = pages.map(function (p) { return a(String(p), m[2] + '#page=' + p); }).join(', ');
      return 'Appears in issue ' + a(label, m[2]) + ', pages ' + links + ' <span class="mut">(approximate)</span>';
    }
    return 'Look in issue ' + a(label, m[2]) + ' <span class="mut">(exact page not located automatically)</span>';
  }

  /* Original reference plus a link to the same issue in this site's archive. */
  function issueLinks(D, nl, page, archivePrefix, match, pages) {
    if (!nl) return '—';
    var vol = Math.floor(nl / 10), no = nl % 10, label = 'AMN ' + vol + ',' + no;
    return originalRef(D, nl, page, match, pages, false) + ' <a class="small" href="' + (archivePrefix || '') +
      'amn/site/index.html#' + vol + '-' + no + '" aria-label="' + label + ' on this site">(here)</a>';
  }

  /* Find positions: Tollenaar et al. 2022 (Zenodo data, CC BY 4.0), derived from the Meteoritical Bulletin Database. */
  var PAPER_URL = 'https://doi.org/10.1126/sciadv.abj8138', ZENODO_URL = 'https://doi.org/10.5281/zenodo.5749753',
      METBULL_URL = 'https://www.lpi.usra.edu/meteor/';
  function findNoteHtml() {
    return 'Coordinates (approximate): <a href="' + PAPER_URL + '" rel="noopener" target="_blank">Tollenaar et al. 2022</a>, from ' +
      '<a href="' + METBULL_URL + '" rel="noopener" target="_blank">Meteoritical Bulletin</a> data';
  }
  function fmtLL(lat, lon) {
    return Math.abs(lat).toFixed(2) + '° ' + (lat < 0 ? 'S' : 'N') + ', ' + Math.abs(lon).toFixed(2) + '° ' + (lon < 0 ? 'W' : 'E');
  }

  global.findNoteHtml = findNoteHtml;
  global.fmtLL = fmtLL;
  global.assetUrl = versioned;
  global.escapeHtml = escapeHtml;
  global.fetchJSON = fetchJSON;
  global.fetchText = fetchText;
  global.downloadText = downloadText;
  global.downloadCSV = downloadCSV;
  global.csvCell = csvCell;
  global.debounce = debounce;
  global.issueLinks = issueLinks;
  global.originalRef = originalRef;
})(typeof window !== 'undefined' ? window : self);
