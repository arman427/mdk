(function () {
  'use strict';
  var Atlas = window.Atlas, el = Atlas.el, store = Atlas.store, D = Atlas.data;
  Atlas.initHeader();

  var q = document.getElementById('f-q'), hemi = document.getElementById('f-hemi'), vis = document.getElementById('f-vis'),
    sort = document.getElementById('f-sort'), zod = document.getElementById('f-zodiac'), favOnly = document.getElementById('f-fav'),
    seasonBox = document.getElementById('f-season'), listEl = document.getElementById('index'), tally = document.getElementById('tally'),
    empty = document.getElementById('empty');
  var season = '';
  var SEASONS = ['', 'winter', 'spring', 'summer', 'autumn'];

  function norm(t) { return t.toLowerCase().replace(/ё/g, 'е'); }

  (function fromUrl() {
    var p = new URLSearchParams(location.search);
    var s = p.get('season'); if (SEASONS.indexOf(s) > 0) season = s;
    var h = p.get('hemi'); if (['N', 'E', 'S'].indexOf(h) >= 0) hemi.value = h;
    if (p.get('zodiac') === '1') zod.checked = true;
    if (p.get('fav') === '1') favOnly.checked = true;
    var k = p.get('q'); if (k) q.value = k.slice(0, 40);
    [].forEach.call(seasonBox.querySelectorAll('.chip'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-s') === season ? 'true' : 'false'); });
  })();

  function matches(c) {
    if (season && c.season !== season) return false;
    if (hemi.value && c.hemi !== hemi.value) return false;
    if (zod.checked && !c.zodiac) return false;
    if (favOnly.checked && !store.isFav(c.id)) return false;
    if (vis.value === 'full' && c.vis !== 'full') return false;
    if (vis.value === 'seen' && c.vis === 'none') return false;
    if (vis.value === 'none' && c.vis !== 'none') return false;
    var t = norm(q.value.trim());
    if (t) {
      var hay = norm(c.ru + ' ' + c.la + ' ' + c.abbr + ' ' + c.stars.map(function (s) { return s[0]; }).join(' '));
      if (hay.indexOf(t) < 0) return false;
    }
    return true;
  }

  function render() {
    var items = D.list.filter(matches);
    var by = sort.value;
    items.sort(function (a, b) {
      if (by === 'mag') return Atlas.brightest(a).mag - Atlas.brightest(b).mag;
      if (by === 'stars') return b.stars.length - a.stars.length || a.ru.localeCompare(b.ru, 'ru');
      return a.ru.localeCompare(b.ru, 'ru');
    });
    listEl.textContent = '';
    items.forEach(function (c) { listEl.appendChild(row(c)); });
    tally.textContent = 'Показано ' + items.length + ' из ' + D.list.length;
    empty.hidden = items.length > 0;
    listEl.hidden = items.length === 0;
  }

  function row(c) {
    var fig = Atlas.figure(c, 96, { pad: 0.16, base: 3.6, k: 0.8, minR: 1.4 }).svg;
    fig.setAttribute('aria-hidden', 'true'); fig.removeAttribute('role'); fig.removeAttribute('aria-label');
    var b = Atlas.brightest(c);
    var link = el('a', { href: 'constellation.html?c=' + encodeURIComponent(c.id), text: c.ru });
    var fav = el('button', { type: 'button', 'class': 'icon-btn fav', 'aria-pressed': store.isFav(c.id) ? 'true' : 'false', 'aria-label': 'В избранное: ' + c.ru, title: 'В избранное' }, Atlas.icon('star', store.isFav(c.id)));
    fav.addEventListener('click', function () {
      var on = store.toggleFav(c.id);
      fav.setAttribute('aria-pressed', on ? 'true' : 'false');
      fav.replaceChildren(Atlas.icon('star', on));
      if (favOnly.checked) render();
    });
    return el('li', { 'class': 'row' }, [
      fig,
      el('div', null, [
        el('h2', null, link),
        el('p', { 'class': 'la', text: c.la + ' · ' + c.abbr }),
        el('p', { 'class': 'meta', text: D.seasons[c.season] + (c.circ ? ' · не заходит' : '') + ' · ' + b.title + ', ' + Atlas.fmtMag(b.mag) + ' m · ' + D.vis[c.vis].toLowerCase() })
      ]),
      fav
    ]);
  }

  var timer;
  q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(render, 120); });
  [hemi, vis, sort, zod, favOnly].forEach(function (n) { n.addEventListener('change', render); });
  seasonBox.addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    season = b.getAttribute('data-s');
    [].forEach.call(seasonBox.querySelectorAll('.chip'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    render();
  });
  document.getElementById('reset').addEventListener('click', function () {
    q.value = ''; hemi.value = ''; vis.value = ''; sort.value = 'name'; zod.checked = false; favOnly.checked = false; season = '';
    [].forEach.call(seasonBox.querySelectorAll('.chip'), function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-s') === '' ? 'true' : 'false'); });
    render(); q.focus();
  });
  render();
})();
