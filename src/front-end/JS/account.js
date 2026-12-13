(() => {
  "use strict";
  const api = window.MidiApi.request;
  const auth = document.querySelector("#account-auth");
  const dashboard = document.querySelector("#account-dashboard");
  const authForm = document.querySelector("#auth-form");
  const profileForm = document.querySelector("#profile-form");
  const status = document.querySelector("#account-status");
  const googleButton = document.querySelector("#google-signin");
  const googleConnect = document.querySelector("#google-connect");
  const googleHint = document.querySelector("#google-auth-hint");
  const oauthErrors = {
    existing_account: "You already have an account with this email. Log in with your password, then choose Connect Google account.",
    email_mismatch: "Choose the Google account that uses the same email as your MIDI account.",
    already_linked: "This Google account is already connected to a MIDI account.",
    link_session: "Your session changed. Log in again before connecting Google.",
    expired: "This Google sign-in attempt expired. Please try again.",
    cancelled: "Google sign-in was cancelled. You can try again or use your password.",
    unavailable: "Google sign-in is not available yet. Please use email and password.",
    failed: "Google sign-in could not be completed. Please try again."
  };
  const initialError = new URLSearchParams(location.search).get("oauth_error");
  if (initialError) {
    const clean = new URL(location.href);
    clean.searchParams.delete("oauth_error");
    history.replaceState(null, "", clean.pathname + clean.search + clean.hash);
  }
  async function refreshGoogle() {
    try {
      const config = await api("/api/auth/google/status");
      googleButton.disabled = !config.enabled;
      googleConnect.disabled = !config.enabled || config.connected;
      googleHint.textContent = config.enabled ? "Use Google to create an account or sign in." : "Google sign-in will be available soon. You can use email and password now.";
      document.querySelector("#google-connection-status").textContent = config.connected ? "Google account connected" : "";
    } catch {
      googleButton.disabled = true;
      googleConnect.disabled = true;
      googleHint.textContent = "Google sign-in is temporarily unavailable.";
    }
  }
  async function startGoogle(button) {
    button.disabled = true;
    status.textContent = "Opening Google sign-in...";
    try {
      const next = new URLSearchParams(location.search).get("next");
      const endpoint = "/api/auth/google/start" + (next ? "?next=" + encodeURIComponent(next) : "");
      const result = await api(endpoint, { method: "POST", body: "{}" });
      location.assign(result.url);
    } catch (error) {
      status.textContent = error.message;
      await refreshGoogle();
    }
  }
  googleButton.addEventListener("click", () => startGoogle(googleButton));
  googleConnect.addEventListener("click", () => startGoogle(googleConnect));
  let mode = "login";
  let accountRequest = 0;

  function setMode(next) {
    mode = next;
    const signup = mode === "signup";
    document.querySelector("#signup-name").hidden = !signup;
    authForm.elements.username.disabled = !signup;
    authForm.elements.username.required = signup;
    authForm.elements.password.autocomplete = signup ? "new-password" : "current-password";
    document.querySelector("#password-hint").hidden = !signup;
    document.querySelector("#auth-submit").textContent = signup ? "Create account" : "Log in";
    document.querySelector("#login-invite").hidden = !signup;
    document.querySelector("#signup-invite").hidden = signup;
    document.querySelector("#account-heading").textContent = signup ? "Create account" : "Log in";
    document.querySelector("#google-signin-label").textContent = signup ? "Sign up with Google" : "Continue with Google";
    status.textContent = "";
  }
  document.querySelector("#show-login").addEventListener("click", () => setMode("login"));
  document.querySelector("#show-signup").addEventListener("click", () => setMode("signup"));
  setMode(new URLSearchParams(location.search).get("mode") === "signup" ? "signup" : "login");

  let resultsRequest = 0;
  let resultsOffset = 0;
  async function loadGameResults(append = false) {
    const request = ++resultsRequest;
    const game = document.querySelector("#results-game").value;
    const history = document.querySelector("#web-game-history");
    const note = document.querySelector("#web-results-status");
    const more = document.querySelector("#results-more");
    if (!append) { resultsOffset = 0; history.replaceChildren(); }
    more.disabled = true;
    note.textContent = "Loading results...";
    try {
      const data = await api("/api/games/results?game=" + game + "&offset=" + resultsOffset);
      if (request !== resultsRequest || dashboard.hidden) return;
      const best = document.querySelector("#web-game-best");
      best.replaceChildren();
      for (const item of data.best.filter(item => item.game_id === game)) {
        const memory = game === "memory";
        best.append(element("p", (memory ? (item.mode === "triples" ? "Triples" : "Pairs") + " best: " : "Personal best: ") + (memory ? item.lowest + " attempts" : item.highest + " points") + " · " + item.runs + " runs", "account-game-best"));
      }
      for (const item of data.results) {
        const row = element("tr", "");
        const date = new Date(item.played_at).toLocaleString(document.documentElement.lang, { dateStyle: "medium", timeStyle: "short" });
        row.append(element("td", date), element("td", item.score + (game === "memory" ? " attempts" : " points")), element("td", item.mode || "—"));
        history.append(row);
      }
      resultsOffset += data.results.length;
      more.hidden = !data.hasMore;
      note.textContent = resultsOffset ? "" : "No results yet. Play a game to record your first score.";
    } catch { if (request === resultsRequest) note.textContent = "Results could not be loaded. Please try again."; }
    finally { if (request === resultsRequest) more.disabled = false; }
  }
  document.querySelector("#results-game").addEventListener("change", () => loadGameResults());
  document.querySelector("#results-more").addEventListener("click", () => loadGameResults(true));

  function showUser(user) {
    accountRequest++;
    window.dispatchEvent(new Event("midi-auth-changed"));
    refreshGoogle();
    auth.hidden = true;
    dashboard.hidden = false;
    loadGameResults();
    document.querySelector("#dashboard-heading").textContent = user.profile.displayName || user.profile.fullName || "Your account";
    profileForm.elements.email.value = user.email;
    for (const [key, value] of Object.entries(user.profile)) {
      if (profileForm.elements.namedItem(key)) profileForm.elements.namedItem(key).value = value ?? "";
    }
  }
  function returnToForm() {
    const next = new URLSearchParams(location.search).get("next");
    if (!next) return false;
    const target = new URL(next, location.href);
    if (target.origin !== location.origin || target.pathname !== "/html/registration.html") return false;
    location.assign(target.href);
    return true;
  }
  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  async function loadTournaments() {
    const request = accountRequest;
    const { registrations } = await api("/api/registrations");
    if (request !== accountRequest) return;
    document.querySelector("#registered-count").textContent = registrations.length;
    document.querySelector("#played-count").textContent = registrations.filter(item => item.status === "played").length;
    const list = document.querySelector("#account-tournaments");
    list.replaceChildren();
    if (!registrations.length) list.append(element("p", "You haven't registered for any tournaments yet."));
    for (const item of registrations) {
      const card = element("article", "", "account-tournament");
      card.append(element("h3", item.data.tournament.name));
      card.append(element("p", item.status === "played" ? "Marked as played by you" : "Registered"));
      if (item.data.team) card.append(element("p", "Team: " + item.data.team.name));
      const actions = element("div", "", "account-tournament-actions");
      const edit = element("a", "Edit registration", "account-button");
      edit.href = `registration.html?game=${encodeURIComponent(item.data.tournament.id)}`;
      const played = element("button", item.status === "played" ? "Undo played" : "Mark as played", "account-button");
      played.type = "button";
      played.addEventListener("click", async () => {
        played.disabled = true;
        try {
          await api(`/api/registrations/${encodeURIComponent(item.id)}`, { method: "PATCH", body: JSON.stringify({ status: item.status === "played" ? "registered" : "played" }) });
          await loadTournaments();
          status.textContent = "Tournament status updated.";
        } catch (error) { status.textContent = error.message; }
        finally { played.disabled = false; }
      });
      actions.append(edit, played);
      card.append(actions);
      list.append(card);
    }
  }
  authForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!authForm.reportValidity()) return;
    const button = document.querySelector("#auth-submit");
    button.disabled = true;
    try {
      const input = Object.fromEntries(new FormData(authForm));
      const { user } = await api(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify(input) });
      authForm.reset();
      showUser(user);
      if (returnToForm()) return;
      await loadTournaments();
      status.textContent = "You're signed in.";
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
  profileForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!profileForm.reportValidity()) return;
    const button = profileForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const input = Object.fromEntries(new FormData(profileForm));
      const { user } = await api("/api/me", { method: "PUT", body: JSON.stringify(input) });
      showUser(user);
      status.textContent = "Profile saved. Your details will be reused when you register for another tournament.";
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
  document.querySelector("#sign-out").addEventListener("click", async event => {
    event.target.disabled = true;
    try {
      await api("/api/auth/logout", { method: "POST", body: "{}" });
      accountRequest++;
      resultsRequest++;
      document.querySelector("#web-game-history").replaceChildren();
      profileForm.reset();
      document.querySelector("#account-tournaments").replaceChildren();
      auth.hidden = false;
      dashboard.hidden = true;
      window.dispatchEvent(new Event("midi-auth-changed"));
      await refreshGoogle();
      status.textContent = "You're signed out.";
    } catch (error) { status.textContent = error.message; }
    finally { event.target.disabled = false; }
  });
  async function refreshAccount(allowRedirect = false) {
    let request = ++accountRequest;
    try {
      const { user } = await api("/api/me");
      if (request !== accountRequest) return;
      showUser(user);
      request = accountRequest;
      if (allowRedirect && returnToForm()) return;
      await loadTournaments();
    } catch (error) {
      if (request !== accountRequest) return;
      profileForm.reset();
      document.querySelector("#account-tournaments").replaceChildren();
      auth.hidden = false;
      dashboard.hidden = true;
      if (error.status !== 401) status.textContent = error.message;
    }
  }
  window.addEventListener("focus", () => refreshAccount());
  window.addEventListener("pageshow", event => {
    if (event.persisted) refreshAccount();
  });
  refreshGoogle();
  refreshAccount(!initialError).then(() => {
    if (initialError) status.textContent = oauthErrors[initialError] || oauthErrors.failed;
  });
})();
