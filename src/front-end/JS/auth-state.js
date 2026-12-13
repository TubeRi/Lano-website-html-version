// Cache only the navigation appearance. The server still authorizes every request.
(() => {
  try {
    const state = sessionStorage.getItem('midi-nav-auth');
    if (state === 'user' || state === 'guest') document.documentElement.dataset.navAuth = state;
  } catch {}
})();
