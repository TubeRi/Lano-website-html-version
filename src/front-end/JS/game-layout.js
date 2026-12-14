(() => {
  const shell = document.body;
  const header = shell.querySelector(':scope > header');
  const footer = shell.querySelector(':scope > footer');
  const panels = [...document.querySelectorAll('.web-game')];
  function measure() {
    shell.style.setProperty('--game-nav-height', header.getBoundingClientRect().height + 'px');
    const footerHeight = shell.classList.contains('is-playing') ? 0 : footer.getBoundingClientRect().height;
    shell.style.setProperty('--game-footer-height', footerHeight + 'px');
    panels.forEach(panel => {
      if (!panel.matches(':popover-open')) return;
      const stage = panel.querySelector('.midi-arcade__stage--tetris');
      if (!stage || matchMedia("(max-width: 760px)").matches) return;
      const controls = stage.querySelector('.midi-dpad');
      const style = getComputedStyle(stage);
      const controlsHeight = controls.getBoundingClientRect().height;
      const startHeight = stage.querySelector('.tetris-start-actions')?.getBoundingClientRect().height || 0;
      const available = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
        - controlsHeight - startHeight - parseFloat(style.gap) * (startHeight ? 2 : 1);
      if (available > 0) stage.style.setProperty('--tetris-fit-width', Math.floor((available - 14) * 10 / 16) + 'px');
    });
  }
  const observer = new ResizeObserver(measure);
  observer.observe(header);
  observer.observe(footer);
  panels.forEach(panel => {
    const stage = panel.querySelector('.midi-arcade__stage--tetris');
    if (stage) observer.observe(stage);
  });
  panels.forEach(panel => panel.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') {
      panels.forEach(other => { if (other !== panel && other.matches(':popover-open')) other.hidePopover(); });
      shell.classList.add('is-playing');
      panel.scrollTop = 0;
      panel.querySelectorAll('.midi-arcade__sidebar, .midi-arcade__panel, .web-game__stage').forEach(section => { section.scrollTop = 0; });
      measure();
    }
  }));
  panels.forEach(panel => panel.addEventListener('toggle', () => {
    shell.classList.toggle('is-playing', panels.some(item => item.matches(':popover-open')));
    measure();
  }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
      panels.forEach(panel => { if (panel.matches(':popover-open')) panel.hidePopover(); });
    }
  });
  measure();
})();
