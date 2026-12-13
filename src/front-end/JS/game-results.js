(() => {
  "use strict";
  window.MidiResults = {
    begin(gameId) {
      const id = crypto.randomUUID();
      const owner = window.MidiApi.request("/api/me").then(data => ({ id: data.user.id })).catch(error => ({ error }));
      let saved = false, pending = null;
      return (score, mode = "") => {
        if (saved) return Promise.resolve();
        if (pending) return pending;
        pending = (async () => {
          const account = await owner;
          const message = document.querySelector(`#game-${gameId}`)?.querySelector('[role="status"]');
          if (!account.id) {
            if (message) message.textContent += account.error?.status === 401 ? " Sign in before starting a game to save its score." : " Your sign-in could not be verified. This score was not saved.";
            return;
          }
          if (message) message.textContent += " Saving score...";
          try {
            await window.MidiApi.request("/api/games/results", { method: "POST",
              body: JSON.stringify({ id, userId: account.id, gameId, score, mode }) });
            saved = true;
            if (message) message.textContent = message.textContent.replace(" Saving score...", " Score saved.");
            window.dispatchEvent(new CustomEvent("midi-game-result-saved", { detail: { gameId } }));
          } catch (error) {
            if (message) message.textContent = message.textContent.replace(" Saving score...", " Score not saved: " + error.message);
          }
        })().finally(() => { pending = null; });
        return pending;
      };
    }
  };
})();
