(function () {
  'use strict';
  var Atlas = window.Atlas, el = Atlas.el, store = Atlas.store;
  Atlas.initHeader();

  var list = document.getElementById('mylist'), empty = document.getElementById('empty'), msg = document.getElementById('msg');

  function say(text, kind) { msg.textContent = text; msg.className = 'msg' + (kind ? ' ' + kind : ''); }

  function render() {
    list.textContent = '';
    var ids = store.favs();

    Object.keys(Atlas.byId).forEach(function (id) { if (store.note(id) && ids.indexOf(id) < 0) ids.push(id); });
    ids.forEach(function (id) { list.appendChild(row(Atlas.byId[id])); });
    empty.hidden = ids.length > 0;
    list.hidden = ids.length === 0;
  }

  function row(c) {
    var fig = Atlas.figure(c, 96, { pad: 0.16, base: 3.6, k: 0.8, minR: 1.4 }).svg;
    fig.setAttribute('aria-hidden', 'true'); fig.removeAttribute('role'); fig.removeAttribute('aria-label');
    var area = el('textarea', { 'class': 'field', maxlength: String(store.noteMax), 'aria-label': 'Заметка: ' + c.ru, placeholder: 'Заметка' });
    area.value = store.note(c.id);
    var status = el('span', { role: 'status' });
    var t;
    area.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () { store.setNote(c.id, area.value); status.textContent = 'Сохранено'; setTimeout(function () { status.textContent = ''; }, 1500); }, 400);
    });
    var fav = el('button', { type: 'button', 'class': 'btn ghost', 'aria-pressed': store.isFav(c.id) ? 'true' : 'false' });
    function label() { var on = store.isFav(c.id); fav.setAttribute('aria-pressed', on ? 'true' : 'false'); fav.replaceChildren(Atlas.icon('star', on), on ? 'В избранном' : 'Вернуть в избранное'); }
    label();
    fav.addEventListener('click', function () { store.toggleFav(c.id); label(); });
    return el('li', { 'class': 'myrow' }, [
      fig,
      el('div', null, [
        el('h2', null, el('a', { href: 'constellation.html?c=' + encodeURIComponent(c.id), text: c.ru })),
        el('p', { 'class': 'latin', text: c.la }),
        area,
        el('div', { 'class': 'tools' }, [fav, status])
      ])
    ]);
  }

  document.getElementById('export').addEventListener('click', function () {
    var blob = new Blob([store.export()], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = el('a', { href: url, download: 'atlas-neba-spisok.json' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    say('Файл сохранён.', 'ok');
  });

  var file = document.getElementById('import');
  document.getElementById('import-btn').addEventListener('click', function () { file.click(); });
  file.addEventListener('change', function () {
    var f = file.files && file.files[0];
    file.value = '';
    if (!f) return;
    if (f.size > 20000) { say('Файл слишком большой для списка избранного.', 'err'); return; }
    var r = new FileReader();
    r.onerror = function () { say('Не удалось прочитать файл.', 'err'); };
    r.onload = function () {
      var res = store.import(String(r.result));
      if (!res.ok) { say(res.error, 'err'); return; }
      render();
      say('Загружено: ' + res.fav + ' ' + Atlas.plural(res.fav, 'созвездие', 'созвездия', 'созвездий') + ', заметок: ' + res.notes + '.', 'ok');
    };
    r.readAsText(f);
  });

  var clear = document.getElementById('clear'), armed = false, armT;
  clear.addEventListener('click', function () {
    if (!armed) {
      armed = true; clear.textContent = 'Точно стереть?';
      armT = setTimeout(function () { armed = false; clear.textContent = 'Стереть всё'; }, 4000);
      return;
    }
    clearTimeout(armT); armed = false; clear.textContent = 'Стереть всё';
    store.clear(); render(); say('Избранное и заметки стёрты.', 'ok');
  });

  render();
})();
