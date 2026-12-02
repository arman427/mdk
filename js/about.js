(function () {
  'use strict';
  var Atlas = window.Atlas, el = Atlas.el;
  Atlas.initHeader();
  var rows = [
    ['O', 'голубые, самые горячие', 'Альнитак (Орион)'],
    ['B', 'голубовато-белые', 'Ригель (Орион)'],
    ['A', 'белые', 'Сириус, Вега'],
    ['F', 'жёлто-белые', 'Процион'],
    ['G', 'жёлтые', 'Солнце, Капелла'],
    ['K', 'оранжевые', 'Арктур, Альдебаран'],
    ['M', 'красные, самые холодные', 'Бетельгейзе, Антарес']
  ];
  var body = document.getElementById('spec-rows');
  rows.forEach(function (r) {
    var dot = el('span', { 'class': 'dot' }); dot.style.background = Atlas.specColor(r[0]);
    body.appendChild(el('tr', null, [
      el('th', { scope: 'row', text: r[0] }),
      el('td', null, [dot, ' ' + r[1]]),
      el('td', { text: r[2] })
    ]));
  });
})();
