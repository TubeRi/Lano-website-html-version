(() => {
  "use strict";
  const guestItems = document.querySelectorAll('.site-nav [data-auth="guest"]');
  const userItems = document.querySelectorAll('.site-nav [data-auth="user"]');
  let requestNumber = 0;

  // Return users to the tournament they were registering for after signing in.
  if (location.pathname.endsWith("/registration.html")) {
    for (const link of document.querySelectorAll('.site-nav [data-auth="guest"] a')) {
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
    } catch {
      // Keep account navigation hidden until the server confirms a session.
    }
    if (currentRequest !== requestNumber) return;
    for (const item of guestItems) item.hidden = signedIn;
    for (const item of userItems) item.hidden = !signedIn;
  }
  document.querySelectorAll(".nav-signout").forEach(button => {
    button.addEventListener("click", async () => {
      const message = button.parentElement.querySelector(".nav-auth-status");
      message.hidden = true;
      button.disabled = true;
      try {
        await window.MidiApi.request("/api/auth/logout", { method: "POST", body: "{}" });
        requestNumber++;
        for (const item of guestItems) item.hidden = false;
        for (const item of userItems) item.hidden = true;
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
