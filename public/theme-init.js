(function () {
  try {
    var savedTheme = localStorage.getItem('h22rg_theme');
    var prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (savedTheme === 'dark' || (!savedTheme && prefersDark)) {
      document.documentElement.classList.add('dark');
    }
    var pathMatch = window.location.pathname.match(/^\/(en|fr|ar)(\/|$)/);
    if (pathMatch) {
      var lang = pathMatch[1];
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
  } catch (_e) {
    // Ignore storage access errors in restricted environments
  }
})();
