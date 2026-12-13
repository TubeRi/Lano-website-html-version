(() => {
  const panel = document.querySelector('#game-tetris');
  const list = panel.querySelector('#tetris-leaderboard-list');
  const status = panel.querySelector('#tetris-leaderboard-status');
  const more = panel.querySelector('#tetris-leaderboard-more');
  const refresh = panel.querySelector('#tetris-leaderboard-refresh');
  let offset = 0, request = 0, timer;
  async function load(append = false) {
    const current = ++request;
    refresh.disabled = more.disabled = true;
    status.textContent = 'Loading scores...';
    try {
      const data = await window.MidiApi.request('/api/games/tetris/leaderboard?offset=' + (append ? offset : 0));
      if (current !== request || !panel.matches(':popover-open')) return;
      if (!append) { list.replaceChildren(); offset = 0; }
      for (const entry of data.entries) {
        const row = document.createElement('li');
        const rank = document.createElement('span'); rank.className = 'tetris-leaderboard__rank'; rank.textContent = '#' + entry.rank;
        const player = document.createElement('div');
        const name = document.createElement('strong'); name.textContent = entry.username;
        const date = document.createElement('time'); date.dateTime = entry.playedAt; date.textContent = new Date(entry.playedAt).toLocaleDateString(undefined, { dateStyle: 'medium' });
        player.append(name, date);
        const score = document.createElement('b'); score.textContent = entry.score.toLocaleString();
        row.append(rank, player, score); list.append(row);
      }
      offset += data.entries.length;
      more.hidden = !data.hasMore;
      status.textContent = offset ? '' : 'No scores yet. Be the first to play!';
    } catch (error) { if (current === request) status.textContent = 'Leaderboard unavailable: ' + error.message + ' Restart the website server if it was not restarted after the update.'; }
    finally { if (current === request) refresh.disabled = more.disabled = false; }
  }
  panel.addEventListener('beforetoggle', event => {
    clearInterval(timer);
    if (event.newState === 'open') {
      // beforetoggle fires before the popover becomes visible.
      setTimeout(() => load(), 0);
      timer = setInterval(() => { if (!document.hidden && offset <= 25) load(); }, 30000);
    } else request++;
  });
  refresh.addEventListener('click', () => load());
  more.addEventListener('click', () => load(true));
  window.addEventListener('midi-game-result-saved', event => {
    if (event.detail.gameId === 'tetris' && panel.matches(':popover-open')) load();
  });
})();
