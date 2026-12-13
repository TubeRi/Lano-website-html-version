(() => {
  for (const game of ['tetris', 'snake', 'pacman', 'memory']) {
  const panel = document.querySelector('#game-' + game);
  const box = panel.querySelector('[data-leaderboard]') || panel.querySelector('.tetris-leaderboard');
  const mode = box.querySelector('.leaderboard-mode');
  const list = box.querySelector('#tetris-leaderboard-list, .leaderboard-list');
  const status = box.querySelector('#tetris-leaderboard-status, .leaderboard-status');
  const more = box.querySelector('#tetris-leaderboard-more, .leaderboard-more');
  const refresh = box.querySelector('#tetris-leaderboard-refresh, .leaderboard-refresh');
  let offset = 0, request = 0, timer;
  async function load(append = false) {
    const current = ++request;
    refresh.disabled = more.disabled = true;
    status.textContent = 'Loading scores...';
    try {
      const data = await window.MidiApi.request('/api/games/' + game + '/leaderboard?offset=' + (append ? offset : 0) + (mode ? '&mode=' + mode.value : ''));
      if (current !== request || !panel.matches(':popover-open')) return;
      if (!append) { list.replaceChildren(); offset = 0; }
      for (const entry of data.entries) {
        const row = document.createElement('li');
        const rank = document.createElement('span'); rank.className = 'tetris-leaderboard__rank'; rank.textContent = '#' + entry.rank;
        const player = document.createElement('div');
        const name = document.createElement('strong'); name.textContent = entry.username;
        const date = document.createElement('time'); date.dateTime = entry.playedAt; date.textContent = new Date(entry.playedAt).toLocaleDateString(document.documentElement.lang, { dateStyle: 'medium' });
        player.append(name, date);
        const score = document.createElement('b'); score.textContent = entry.score.toLocaleString() + (game === 'memory' ? ' attempts' : '');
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
  mode?.addEventListener('change', () => load());
  refresh.addEventListener('click', () => load());
  more.addEventListener('click', () => load(true));
  window.addEventListener('midi-game-result-saved', event => {
    if (event.detail.gameId === game && panel.matches(':popover-open')) load();
  });
  }
})();