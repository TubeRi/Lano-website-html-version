(() => {
  const grid = document.querySelector('.partners-grid');
  if (!grid) return;
  const cards = [...grid.children];
  const track = document.createElement('div');
  track.className = 'partners-track';
  const original = document.createElement('div');
  original.className = 'partners-group';
  original.append(...cards);
  const copy = original.cloneNode(true);
  copy.classList.add('partners-group--copy');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.querySelectorAll('img').forEach(image => { image.alt = ''; image.loading = 'eager'; });
  track.append(original, copy);
  grid.append(track);
})();
