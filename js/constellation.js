(function () {
  'use strict';
  var Atlas = window.Atlas, el = Atlas.el, store = Atlas.store, D = Atlas.data;
  Atlas.initHeader();

  var view = document.getElementById('view');

  var id = new URLSearchParams(location.search).get('c');
  var c = id && Object.prototype.hasOwnProperty.call(Atlas.byId, id) ? Atlas.byId[id] : null;

  if (!c) {
    document.title = 'Созвездие не найдено — Атлас неба';
    view.appendChild(el('div', { 'class': 'empty' }, [
      el('h1', { text: 'Такого созвездия нет в каталоге' }),
      el('p', { text: 'Возможно, ссылка устарела или в адресе опечатка.' }),
      el('a', { 'class': 'btn', href: 'catalog.html', text: 'Открыть каталог' })
    ]));
    return;
  }

  document.title = c.ru + ' — Атлас неба';
  var desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute('content', c.lead);

  var SIZE = 600;
  var fig = Atlas.figure(c, SIZE, { pad: 0.2, base: 12, k: 3, minR: 4.5 });
  var svg = fig.svg;
  var order = c.stars.map(function (s, i) { return Atlas.starObj(c, i); }).sort(function (a, b) { return a.mag - b.mag; });
  var cardEls = {};
  var current = null;

  var labelled = {};
  order.slice(0, 9).forEach(function (s) { labelled[s.i] = true; });
  var labelLayer = Atlas.svg('g', { 'class': 'labels' });
  var boxes = [];
  fig.stars.forEach(function (st) {
    var s = Atlas.starObj(c, st.i);
    if (!labelled[st.i]) return;
    var text = s.name || s.bayer;
    var w = text.length * 10.5, x = st.x + st.r + 6, y = st.y + 5;
    if (x + w > SIZE - 8) x = st.x - st.r - 6 - w;
    var clash = boxes.some(function (b) { return x < b.x + b.w && x + w > b.x && y - 14 < b.y + 16 && y + 4 > b.y - 12; });
    if (clash) return;
    boxes.push({ x: x, y: y, w: w });
    var t = Atlas.svg('text', { x: x, y: y, 'class': 'lab' + (st.i === order[0].i ? ' b' : '') });
    t.textContent = text;
    labelLayer.appendChild(t);
  });
  svg.appendChild(labelLayer);
  var ring = Atlas.svg('circle', { 'class': 'ring', r: 0, cx: 0, cy: 0 });
  ring.setAttribute('visibility', 'hidden');
  svg.appendChild(ring);

  var favBtn = el('button', { type: 'button', 'class': 'btn ghost', 'aria-pressed': store.isFav(c.id) ? 'true' : 'false' });
  function favLabel() {
    var on = store.isFav(c.id);
    favBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    favBtn.replaceChildren(Atlas.icon('star', on), on ? 'В избранном' : 'В избранное');
  }
  favLabel();
  favBtn.addEventListener('click', function () { store.toggleFav(c.id); favLabel(); });

  function para(t) { return el('p', { text: t }); }

  var secs = [];
  secs.push(el('section', { 'class': 'sec' }, [el('h2', { text: 'Как найти' }), para(c.find)]));
  secs.push(el('section', { 'class': 'sec' }, [el('h2', { text: 'История и миф' }), para(c.myth), para(c.hist)]));
  if (c.obj) secs.push(el('section', { 'class': 'sec' }, [el('h2', { text: 'Что посмотреть' }), para(c.obj)]));

  var cards = el('div', { 'class': 'cards' });
  order.forEach(function (s) {
    var dot = el('span', { 'class': 'dot' }); dot.style.background = Atlas.specColor(s.spec);
    var card = el('article', { 'class': 'scard', id: 'star-' + s.i, tabindex: '0', 'aria-current': 'false', 'aria-label': s.title }, [
      el('h3', null, [dot, s.title]),
      el('p', { 'class': 'code', text: s.code }),
      el('dl', { 'class': 'data' }, [
        el('dt', { text: 'Блеск' }), el('dd', { text: Atlas.fmtMag(s.mag) + ' m' }),
        el('dt', { text: 'Расстояние' }), el('dd', { text: Atlas.fmtDist(s.dist) }),
        el('dt', { text: 'Класс' }), el('dd', { text: s.spec + ', ' + Atlas.specName(s.spec) })
      ])
    ]);
    if (s.note) card.appendChild(el('p', { 'class': 'note', text: s.note }));
    card.addEventListener('click', function () { focusStar(s.i, false); });
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focusStar(s.i, false); } });
    cardEls[s.i] = card;
    cards.appendChild(card);
  });
  secs.push(el('section', { 'class': 'sec' }, [
    el('h2', { text: 'Звёзды созвездия (' + c.stars.length + ')' }),
    el('p', { text: 'Нажмите на звезду на схеме или на карточку, чтобы связать их. Карточки идут от самой яркой к самой тусклой.' }),
    cards
  ]));

  var area = el('textarea', { 'class': 'field', id: 'note', maxlength: String(store.noteMax), rows: '4', placeholder: 'Когда и где вы наблюдали, что запомнилось' });
  area.value = store.note(c.id);
  var count = el('span', { 'class': 'num', text: area.value.length + ' / ' + store.noteMax });
  var saved = el('span', { 'class': 'saved', role: 'status' });
  var timer;
  area.addEventListener('input', function () {
    count.textContent = area.value.length + ' / ' + store.noteMax;
    clearTimeout(timer);
    timer = setTimeout(function () {
      store.setNote(c.id, area.value);
      saved.textContent = 'Сохранено в браузере';
      setTimeout(function () { saved.textContent = ''; }, 1800);
    }, 400);
  });
  secs.push(el('section', { 'class': 'note-box' }, [
    el('h2', { text: 'Моя заметка' }),
    el('label', { 'class': 'sr-only', 'for': 'note', text: 'Заметка о созвездии ' + c.ru }),
    area,
    el('p', { 'class': 'help' }, [el('span', null, ['Хранится только в этом браузере. ', saved]), count])
  ]));

  var sorted = D.list.slice().sort(function (a, b) { return a.ru.localeCompare(b.ru, 'ru'); });
  var ix = sorted.indexOf(c);
  var prev = sorted[(ix - 1 + sorted.length) % sorted.length], next = sorted[(ix + 1) % sorted.length];
  function nlink(k, cls, lab) {
    return el('a', { 'class': cls, href: 'constellation.html?c=' + encodeURIComponent(k.id) }, [el('small', { text: lab }), el('strong', { text: k.ru })]);
  }
  secs.push(el('nav', { 'class': 'pager', 'aria-label': 'Соседние созвездия' }, [nlink(prev, 'prev', 'Назад'), nlink(next, 'next', 'Дальше')]));

  var plate = el('figure', { 'class': 'plate' }, [
    el('div', { 'class': 'plate-frame' }, svg),
    el('figcaption', null, [el('span', { text: 'Север сверху, восток слева' }), el('span', { text: 'Размер точки — блеск' })])
  ]);

  view.appendChild(el('div', { 'class': 'cons' }, [
    plate,
    el('div', { 'class': 'cons-main' }, [
      el('h1', { text: c.ru }),
      el('p', { 'class': 'latin', text: c.la + ' · ' + c.abbr }),
      el('p', { 'class': 'lead', text: c.lead }),
      el('ul', { 'class': 'facts' }, [
        el('li', { text: D.seasons[c.season] + (c.circ ? ', не заходит' : '') }),
        el('li', { text: D.hemis[c.hemi] + ' полушарие' }),
        el('li', { text: D.vis[c.vis] + ' из России' }),
        el('li', { text: c.zodiac ? 'Зодиакальное' : 'Не зодиакальное' })
      ]),
      el('div', { 'class': 'cons-actions' }, [
        favBtn,
        el('a', { 'class': 'btn ghost', href: 'index.html#' + encodeURIComponent(c.id) }, ['Показать на карте', Atlas.icon('arrow')])
      ])
    ].concat(secs))
  ]));

  function focusStar(i, fromChart) {
    current = i;
    Object.keys(cardEls).forEach(function (k) { cardEls[k].setAttribute('aria-current', Number(k) === i ? 'true' : 'false'); });
    fig.stars.forEach(function (st) { if (st.i === i) st.el.setAttribute('aria-current', 'true'); else st.el.removeAttribute('aria-current'); });
    var st = fig.stars.filter(function (x) { return x.i === i; })[0];
    if (st) { ring.setAttribute('cx', st.x); ring.setAttribute('cy', st.y); ring.setAttribute('r', st.r + 7); ring.setAttribute('visibility', 'visible'); }
    if (fromChart) cardEls[i].scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  }
  fig.stars.forEach(function (st) {
    st.el.addEventListener('click', function () { focusStar(st.i, true); });
    st.el.setAttribute('tabindex', '0');
    st.el.setAttribute('role', 'button');
    st.el.setAttribute('aria-label', Atlas.starObj(c, st.i).title + ', показать карточку');
    st.el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focusStar(st.i, true); } });
  });
  var hash = location.hash.match(/^#star-(\d+)$/);
  if (hash && cardEls[Number(hash[1])]) focusStar(Number(hash[1]), false);
})();
