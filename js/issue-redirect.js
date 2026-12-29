/* Maps a legacy per-issue URL (and its hash) onto the combined archive page. */
(function () {
  'use strict';
  var body = document.body;
  if (!body) return;
  var issue = body.getAttribute('data-issue-anchor');
  var base = body.getAttribute('data-redirect-base') || '../index.html';
  if (!issue) return;
  var frag = location.hash.replace(/^#/, '');
  var dest = base + '#' + (frag ? issue + '-' + frag : issue);
  location.replace(dest);
})();
