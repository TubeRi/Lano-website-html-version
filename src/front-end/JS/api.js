(() => {
  "use strict";
  function accountServerUrl() {
    const file = location.pathname.split("/").pop();
    const page = /^[a-z-]+\.html$/.test(file) ? file : "index.html";
    const hostname = location.hostname === "localhost" ? "localhost" : "127.0.0.1";
    return `http://${hostname}:3000/html/${page}${location.search}${location.hash}`;
  }
  function useAccountServer() {
    location.replace(accountServerUrl());
    return new Error("Opening the website with account services enabled...");
  }
  async function request(path, options = {}) {
    if (location.protocol === "file:") throw useAccountServer();
    let response;
    try {
      response = await fetch(path, { credentials: "same-origin", ...options,
        headers: { "Content-Type": "application/json", ...options.headers } });
    } catch { throw new Error("Cannot connect to the website server. Please try again."); }
    let data;
    try { data = await response.json(); }
    catch {
      const localPreview = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
      if (localPreview && location.port !== "3000") throw useAccountServer();
      throw new Error("This address is serving a static preview. Open the website started by npm start to use accounts.");
    }
    if (!response.ok) {
      const error = new Error(data.error || "Request failed. Please try again.");
      error.status = response.status;
      throw error;
    }
    return data;
  }
  window.MidiApi = { request };
})();
