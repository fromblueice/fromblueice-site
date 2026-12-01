/* Shared helpers for the map and the AMN archive search. */
(function (global) {
  'use strict';

  var ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }

  function fetchJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
      return r.json();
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

  global.escapeHtml = escapeHtml;
  global.fetchJSON = fetchJSON;
  global.downloadText = downloadText;
  global.downloadCSV = downloadCSV;
  global.csvCell = csvCell;
  global.debounce = debounce;
})(typeof window !== 'undefined' ? window : self);
