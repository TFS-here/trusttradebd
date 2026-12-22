(function () {
  var root = document.documentElement;
  var saved = null;
  try {
    saved = localStorage.getItem('tt_theme');
  } catch (e) {
    saved = null;
  }
  if (saved === 'dark') {
    root.classList.remove('light');
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
  }
})();
