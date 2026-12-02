(function () {
  try {
    var raw = localStorage.getItem('atlas.v1');
    var data = raw ? JSON.parse(raw) : null;
    if (data && data.night === true) document.documentElement.setAttribute('data-theme', 'night');
  } catch (e) {}
})();
