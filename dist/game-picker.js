const games = {
  readling: { title: 'Readling', detail: 'Read and write words', cover: 'cat' },
  numberling: { title: 'Numberling', detail: 'Count, add and take away', cover: 'rabbit' }
};

export function createGamePicker(current, onCurrent) {
  const base = new URL('./', import.meta.url);
  const atReadling = current === 'readling' || base.pathname === '/numberling/';
  const links = {
    readling: current === 'readling' ? './#home' : atReadling ? '../' : 'https://readling.me/',
    numberling: current === 'readling' ? './numberling/' : './#market'
  };
  const logo = current === 'readling' ? './assets/readling.svg' : './art/icon.svg';
  const picker = document.createElement('details');
  picker.className = 'game-picker';
  picker.innerHTML = `<summary class="brand picker-trigger" aria-label="${games[current].title}, choose a game" aria-controls="game-picker-links">
    <img src="${logo}" width="40" height="40" alt=""><span>${games[current].title}</span><i class="picker-caret" aria-hidden="true"></i>
  </summary>
  <nav class="picker-panel" id="game-picker-links" aria-labelledby="game-picker-title">
    <h2 id="game-picker-title">Choose a game</h2>
    ${Object.entries(games).map(([id, game]) => `<a class="picker-choice picker-${id}" href="${links[id]}" ${id === current ? 'aria-current="true"' : ''}>
      <span class="picker-book" aria-hidden="true"><img src="${new URL('./game-picker/' + game.cover + '.webp', base)}" alt="" width="52" height="58" loading="lazy"></span>
      <span class="picker-copy"><strong>${game.title}</strong><small>${game.detail}</small></span>
      <i class="picker-mark" aria-hidden="true"></i>
    </a>`).join('')}
  </nav>`;

  const trigger = picker.querySelector('summary');
  const choices = [...picker.querySelectorAll('a')];
  function closeOutside(event) {
    if (picker.open && !picker.contains(event.target)) picker.open = false;
  }
  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);
  window.addEventListener('pagehide', () => { picker.open = false; });
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && picker.open) {
      picker.open = false;
      trigger.focus();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const index = choices.indexOf(document.activeElement);
      const forward = event.key === 'ArrowDown';
      picker.open = true;
      const next = index < 0 ? (forward ? 0 : choices.length - 1)
        : (index + (forward ? 1 : -1) + choices.length) % choices.length;
      choices[next].focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  });
  if (onCurrent) {
    picker.querySelector('[aria-current]').addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      picker.open = false;
      onCurrent();
    });
  }
  return picker;
}
