(function () {
  'use strict';
  var A = window.ATLAS;
  var KEY = 'atlas.v1';
  var NOTE_MAX = 500;
  var ids = {};
  A.list.forEach(function (c) { ids[c.id] = c; });

  var memoryOnly = false;
  var state = { v: 1, fav: [], notes: {}, night: false };

  function sanitize(input) {
    var out = { v: 1, fav: [], notes: {}, night: false };
    if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
    if (Array.isArray(input.fav)) {
      input.fav.slice(0, 100).forEach(function (id) {
        if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(ids, id) && out.fav.indexOf(id) < 0) out.fav.push(id);
      });
    }
    if (input.notes && typeof input.notes === 'object' && !Array.isArray(input.notes)) {
      Object.keys(input.notes).forEach(function (id) {
        var t = input.notes[id];
        if (Object.prototype.hasOwnProperty.call(ids, id) && typeof t === 'string') {
          t = cleanText(t);
          if (t) out.notes[id] = t;
        }
      });
    }
    out.night = input.night === true;
    return out;
  }

  function cleanText(t) {

    return t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, NOTE_MAX).trim();
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      state = sanitize(raw ? JSON.parse(raw) : null);

      if (raw && raw !== JSON.stringify(state)) localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      memoryOnly = true;
      state = sanitize(null);
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      memoryOnly = false;
    } catch (e) { memoryOnly = true; }
    document.dispatchEvent(new CustomEvent('atlas:store'));
  }

  load();

  var store = {
    isFav: function (id) { return state.fav.indexOf(id) >= 0; },
    toggleFav: function (id) {
      if (!ids[id]) return false;
      var i = state.fav.indexOf(id);
      if (i >= 0) state.fav.splice(i, 1); else state.fav.push(id);
      save();
      return i < 0;
    },
    favs: function () { return state.fav.slice(); },
    note: function (id) { return state.notes[id] || ''; },
    setNote: function (id, text) {
      if (!ids[id]) return;
      var t = cleanText(String(text));
      if (t) state.notes[id] = t; else delete state.notes[id];
      save();
    },
    night: function () { return state.night; },
    setNight: function (on) { state.night = !!on; save(); },
    export: function () { return JSON.stringify(state, null, 2); },

    import: function (text) {
      if (typeof text !== 'string' || text.length > 20000) return { ok: false, error: 'Файл слишком большой для списка избранного.' };
      var parsed;
      try { parsed = JSON.parse(text); } catch (e) { return { ok: false, error: 'Это не JSON-файл.' }; }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.v !== 1) return { ok: false, error: 'Неизвестный формат файла.' };
      var next = sanitize(parsed);
      next.night = state.night;
      state = next;
      save();
      return { ok: true, fav: next.fav.length, notes: Object.keys(next.notes).length };
    },
    clear: function () { var n = state.night; state = sanitize(null); state.night = n; save(); },
    memoryOnly: function () { return memoryOnly; },
    noteMax: NOTE_MAX
  };

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v === true ? '' : v);
    });
    [].concat(kids == null ? [] : kids).forEach(function (c) {
      n.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(c) : c);
    });
    return n;
  }

  var NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, kids) {
    var n = document.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    [].concat(kids == null ? [] : kids).forEach(function (c) { n.appendChild(c); });
    return n;
  }

  var ICON = {
    star: 'M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8z',
    moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    reset: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5',
    close: 'M6 6l12 12M18 6L6 18',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    back: 'M19 12H5M11 6l-6 6 6 6',
    search: 'M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13zM15.5 15.5L20 20'
  };
  function icon(name, filled) {
    var s = svg('svg', { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': 'true', focusable: 'false', 'class': 'ic' });
    s.appendChild(svg('path', {
      d: ICON[name], fill: filled ? 'currentColor' : 'none', stroke: 'currentColor',
      'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    }));
    return s;
  }

  var SPEC = {
    O: 'oklch(0.9 0.07 245)', B: 'oklch(0.92 0.06 240)', A: 'oklch(0.97 0.012 240)',
    F: 'oklch(0.96 0.045 105)', G: 'oklch(0.93 0.09 92)', K: 'oklch(0.86 0.13 68)', M: 'oklch(0.76 0.16 42)'
  };
  function specColor(spec) {
    var m = /[OBAFGKM]/.exec(spec || '');
    return SPEC[m ? m[0] : 'A'];
  }
  var SPEC_NAME = {
    O: 'голубая', B: 'голубовато-белая', A: 'белая', F: 'жёлто-белая', G: 'жёлтая', K: 'оранжевая', M: 'красная'
  };
  function specName(spec) {
    var m = /[OBAFGKM]/.exec(spec || '');
    return SPEC_NAME[m ? m[0] : 'A'];
  }

  function starObj(c, i) {
    var s = c.stars[i];
    return {
      i: i, c: c, name: s[0], bayer: s[1], ra: s[2], dec: s[3], mag: s[4], dist: s[5], spec: s[6], note: s[7],
      title: s[0] || (s[1] + ' ' + c.gen),
      code: s[1] + ' ' + c.abbr
    };
  }

  function fmtMag(m) { return (m < 0 ? '−' : '') + Math.abs(m).toFixed(2).replace('.', ','); }
  function fmtDist(d) {
    if (d == null) return '—';
    var n = d < 10 ? String(d).replace('.', ',') : String(Math.round(d)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return n + ' св. лет';
  }
  function plural(n, a, b, c) {
    var m = n % 100, k = n % 10;
    if (m > 10 && m < 20) return c;
    if (k === 1) return a;
    return k > 1 && k < 5 ? b : c;
  }
  function brightest(c) {
    var b = 0;
    c.stars.forEach(function (s, i) { if (s[4] < c.stars[b][4]) b = i; });
    return starObj(c, b);
  }

  function center(c) {
    var x = 0, y = 0, z = 0;
    c.stars.forEach(function (s) {
      var ra = s[2] * Math.PI / 12, d = s[3] * Math.PI / 180;
      x += Math.cos(d) * Math.cos(ra); y += Math.cos(d) * Math.sin(ra); z += Math.sin(d);
    });
    var ra0 = Math.atan2(y, x); if (ra0 < 0) ra0 += 2 * Math.PI;
    return { ra: ra0, dec: Math.atan2(z, Math.hypot(x, y)) };
  }

  function project(ra, dec, c0) {
    var dr = ra - c0.ra;
    var cd = Math.cos(dec), sd = Math.sin(dec);
    var denom = 1 + c0.sd * sd + c0.cd * cd * Math.cos(dr);
    if (denom < 0.06) return null;
    var k = 2 / denom;
    return { x: -k * cd * Math.sin(dr), y: k * (c0.cd * sd - c0.sd * cd * Math.cos(dr)) };
  }
  function mkCenter(ra, dec) { return { ra: ra, dec: dec, sd: Math.sin(dec), cd: Math.cos(dec) }; }

  function figure(c, size, opts) {
    opts = opts || {};
    var cen = center(c), c0 = mkCenter(cen.ra, cen.dec);
    var pts = c.stars.map(function (s) { return project(s[2] * Math.PI / 12, s[3] * Math.PI / 180, c0); });
    var minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    pts.forEach(function (p) { if (!p) return; minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); });
    var pad = opts.pad == null ? 0.14 : opts.pad;
    var span = Math.max(maxx - minx, maxy - miny, 0.04);
    var scale = size * (1 - 2 * pad) / span;
    var cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
    function X(p) { return size / 2 + (p.x - cx) * scale; }
    function Y(p) { return size / 2 - (p.y - cy) * scale; }
    var root = svg('svg', { viewBox: '0 0 ' + size + ' ' + size, 'class': 'figure', role: 'img', 'aria-label': 'Схема созвездия ' + c.ru });
    var g = svg('g', { 'class': 'fig-lines' });
    c.lines.forEach(function (l) {
      var a = pts[l[0]], b = pts[l[1]];
      if (a && b) g.appendChild(svg('line', { x1: X(a), y1: Y(a), x2: X(b), y2: Y(b) }));
    });
    root.appendChild(g);
    var stars = [];
    c.stars.forEach(function (s, i) {
      var p = pts[i]; if (!p) return;
      var r = Math.max(opts.minR || 1.6, (opts.base || 4.2) - s[4] * (opts.k || 0.95));
      var circle = svg('circle', { cx: X(p), cy: Y(p), r: r, 'class': 'fig-star', fill: specColor(s[6]) });
      circle.dataset.i = i;
      root.appendChild(circle);
      stars.push({ el: circle, x: X(p), y: Y(p), r: r, i: i });
    });
    return { svg: root, stars: stars, X: X, Y: Y, pts: pts };
  }

  function initHeader() {
    var btn = document.querySelector('[data-night-toggle]');
    function apply() {
      var on = store.night();
      if (on) document.documentElement.setAttribute('data-theme', 'night');
      else document.documentElement.removeAttribute('data-theme');
      if (btn) btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      document.dispatchEvent(new CustomEvent('atlas:theme'));
    }
    if (btn) btn.addEventListener('click', function () { store.setNight(!store.night()); apply(); });
    apply();
    var cnt = document.querySelector('[data-fav-count]');
    function upd() {
      if (!cnt) return;
      var n = store.favs().length;
      cnt.textContent = n ? String(n) : '';
      cnt.hidden = !n;
    }
    document.addEventListener('atlas:store', upd);
    upd();
    if (store.memoryOnly()) {
      var bar = el('p', { 'class': 'storage-warn', role: 'status', text: 'Браузер не разрешает сохранять данные: избранное и заметки пропадут после закрытия страницы.' });
      document.body.insertBefore(bar, document.body.children[1] || null);
    }
  }

  window.Atlas = {
    data: A, byId: ids, store: store, el: el, svg: svg, icon: icon,
    specColor: specColor, specName: specName, starObj: starObj, fmtMag: fmtMag, fmtDist: fmtDist,
    plural: plural, brightest: brightest, center: center, project: project, mkCenter: mkCenter,
    figure: figure, initHeader: initHeader
  };
})();
