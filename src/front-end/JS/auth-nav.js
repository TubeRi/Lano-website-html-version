(() => {
  "use strict";
  const guestItems = document.querySelectorAll('.site-nav [data-auth="guest"]');
  const userItems = document.querySelectorAll('.site-nav [data-auth="user"]');
  let requestNumber = 0;
  function display(signedIn) {
    const state = signedIn ? 'user' : 'guest';
    document.documentElement.dataset.navAuth = state;
    try { sessionStorage.setItem('midi-nav-auth', state); } catch {}
    for (const item of guestItems) item.hidden = signedIn;
    for (const item of userItems) item.hidden = !signedIn;
  }
  const cached = document.documentElement.dataset.navAuth;
  if (cached) display(cached === 'user');

  // Return users to the tournament they were registering for after signing in.
  if (location.pathname.endsWith("/registration.html")) {
    for (const link of document.querySelectorAll('.site-nav [data-auth="guest"] a, .site-nav a.nav-mobile-login')) {
      const url = new URL(link.href, location.href);
      url.searchParams.set("next", location.pathname + location.search);
      link.href = url.href;
    }
  }
  async function refresh() {
    const currentRequest = ++requestNumber;
    let signedIn = false;
    try {
      await window.MidiApi.request("/api/me");
      signedIn = true;
    } catch (error) {
      // Network failures should not make existing controls disappear.
      if (error.status !== 401) return;
    }
    if (currentRequest !== requestNumber) return;
    display(signedIn);
  }
  document.querySelectorAll(".nav-signout").forEach(button => {
    button.addEventListener("click", async () => {
      const message = button.parentElement.querySelector(".nav-auth-status");
      message.hidden = true;
      button.disabled = true;
      try {
        await window.MidiApi.request("/api/auth/logout", { method: "POST", body: "{}" });
        requestNumber++;
        display(false);
        window.dispatchEvent(new Event("midi-auth-changed"));
        location.assign(document.documentElement.lang === "lt" ? "index-lt.html" : "index.html");
      } catch (error) {
        message.textContent = error.message;
        message.hidden = false;
      } finally {
        button.disabled = false;
      }
    });
  });
  window.addEventListener("midi-auth-changed", refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  refresh();
})();
