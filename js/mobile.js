/* Phone layout helpers (screens up to 900 px wide). Plain JavaScript, no library.
   - one search field: moves the "Search" box (meteorites and icefields) to the top of the page on phones
   - origin filter collapses behind one button, the map options and the map sources fold away
   - on wide screens everything is put back and stays open */
(function () {
  'use strict';
  var mq = window.matchMedia ? window.matchMedia('(max-width: 900px)') : null;
  function el(id) { return document.getElementById(id); }
  var bar = el('origin-bar'), tgl = el('obar-toggle'), slot = el('topsearch'), box = el('mq-wrap');
  var homeParent = box ? box.parentNode : null, homeNext = box ? box.nextSibling : null;
  var narrow = null;

  function setBar(open) {
    if (!bar || !tgl) return;
    bar.classList.toggle('collapsed', !open);
    tgl.setAttribute('aria-expanded', open ? 'true' : 'false');
    tgl.textContent = open ? (window.t ? t('mobile.hide_filters', 'Hide origin and year filters') : 'Hide origin and year filters') : (window.t ? t('home.obar_toggle', 'Choose origins and years') : 'Choose origins and years');
  }
  function apply() {
    var n = !mq || mq.matches;
    if (n === narrow) return;
    narrow = n;
    var mt = el('maptools'), mn = el('map-note');
    if (tgl) tgl.hidden = !n;
    if (n) {
      setBar(false);
      if (mt) mt.open = false;
      if (mn) mn.open = false;
      if (box && slot) slot.appendChild(box);
    } else {
      if (bar) bar.classList.remove('collapsed');
      if (mt) mt.open = true;
      if (mn) mn.open = true;
      if (box && homeParent) homeParent.insertBefore(box, homeNext && homeNext.parentNode === homeParent ? homeNext : null);
    }
  }
  if (tgl) tgl.addEventListener('click', function () { setBar(bar.classList.contains('collapsed')); });
  apply();
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply); }
})();
