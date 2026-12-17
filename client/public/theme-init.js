(function () {
  var root = document.documentElement;
  var saved = null;
  try {
    saved = localStorage.getItem('tt_theme');
  } catch (e) {
    saved = null;
  }
  if (saved === 'light' || root.classList.contains('light')) {
    root.classList.remove('dark');
    root.classList.add('light');
  } else {
    root.classList.add('dark');
  }
})();
