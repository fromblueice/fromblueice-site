/* Combined AMN archive: year/text filters and lazy-loading of issue sections. */
(function () {
  'use strict';

  var yearEl = document.getElementById('year-filter');
  var qEl = document.getElementById('issue-filter');
  var statusEl = document.getElementById('issue-filter-status');
  var table = document.getElementById('issue-index');
  var rows = table ? Array.prototype.slice.call(table.querySelectorAll('tbody tr[data-anchor]')) : [];
  var loaded = {};
  var HASH_RE = /^(\d+-\d+)(?:-(.+))?$/;

  function applyFilters() {
    var year = yearEl ? yearEl.value : '';
    var q = qEl ? qEl.value.trim().toLowerCase() : '';
    var shown = 0;
    rows.forEach(function (tr) {
      var okYear = !year || tr.getAttribute('data-year') === year;
      var text = (tr.getAttribute('data-text') || tr.textContent || '').toLowerCase();
      var okText = !q || text.indexOf(q) !== -1;
      var show = okYear && okText;
      tr.hidden = !show;
      if (show) shown += 1;
    });
    if (statusEl) {
      var total = rows.length;
      if (!year && !q) statusEl.textContent = window.t ? t('amn.n_issues', '{n} issues', {n: total}) : total + ' issues';
      else statusEl.textContent = window.t ? t('amn.k_of_n_issues', '{k} of {n} issues', {k: shown, n: total}) : shown + ' of ' + total + ' issues';
    }
  }

  function parseHash() {
    var raw = (location.hash || '').replace(/^#/, '');
    if (!raw) return null;
    if (raw === 'search') return { issue: 'search', sub: '', targetId: 'search' };
    var m = HASH_RE.exec(raw);
    if (!m) return null;
    return { issue: m[1], sub: m[2] || '', targetId: raw };
  }

  function loadIssue(anchor) {
    var article = document.getElementById(anchor);
    if (!article) return Promise.resolve(null);
    if (loaded[anchor] === 'ok') return Promise.resolve(article);
    if (loaded[anchor] && loaded[anchor].then) return loaded[anchor];
    var src = article.getAttribute('data-src');
    var body = article.querySelector('.issue-body');
    var status = article.querySelector('.issue-status');
    if (!src || !body) return Promise.resolve(article);
    article.classList.add('is-loading');
    article.classList.remove('is-error');
    if (status) status.textContent = window.t ? t('amn.loading_issue', 'Loading issue text…') : 'Loading issue text…';
    var p = fetchText(src).then(function (html) {
      body.innerHTML = html;
      article.classList.remove('is-loading');
      if (status) status.textContent = '';
      loaded[anchor] = 'ok';
      return article;
    }).catch(function (err) {
      article.classList.remove('is-loading');
      article.classList.add('is-error');
      if (status) status.textContent = window.t ? t('amn.issue_failed', 'Could not load this issue. Use the original PDF or page link above.') : 'Could not load this issue. Use the original PDF or page link above.';
      loaded[anchor] = null;
      console.error(err);
      return article;
    });
    loaded[anchor] = p;
    return p;
  }

  function openFromHash() {
    var info = parseHash();
    if (!info) return;
    if (info.issue === 'search') {
      var search = document.getElementById('search');
      if (search && search.scrollIntoView) search.scrollIntoView({ block: 'start' });
      var q = document.getElementById('q');
      if (q && q.focus) q.focus();
      return;
    }
    loadIssue(info.issue).then(function (article) {
      if (!article) return;
      var el = document.getElementById(info.targetId) || article;
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' });
    });
  }

  if (yearEl) yearEl.addEventListener('change', applyFilters);
  if (qEl) qEl.addEventListener('input', debounce(applyFilters, 150));
  applyFilters();
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
})();
