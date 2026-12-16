import {icon} from './drawings.js';
import {readableBooks, sharedWords} from './adventures.js';
import {question, retry} from './story-lines.js';

const pictureNames = {
  boat:'A goat rowing a little boat', coat:'A goat wearing a yellow coat',
  hat:'A kitten wearing a hat', cat:'A kitten curled up on a hat'
};

export function plate(picture) {
  return `<span class="story-plate plate-${picture}" role="img" aria-label="${pictureNames[picture]}"></span>`;
}

export function bookshelf(profile) {
  const books = readableBooks(profile);
  return `<section class="bookshelf">
    <h1>Tiny stories</h1>
    <div class="book-list">${books.map(book => `
      <button class="book-cover" data-act="open-book" data-book="${book.id}">
        ${plate(book.pages[0].picture)}
        <strong>${book.title}</strong>
        <span>${icon('book',19)} ${profile.stories[book.id]===book.pages.length?'Read again':profile.stories[book.id]?'Keep reading':'New story'}</span>
      </button>`).join('')}</div>
    ${books.length === 1 ? '<p>Collect more words to find another story.</p>' : ''}
  </section>`;
}

function sentence(page) {
  return page.line.slice(0,-1).split(' ').map(token => {
    const word = token.toLowerCase();
    const shared = sharedWords.has(word);
    const printed = word === 'coat' || word === 'boat' ? `<span class="swap-initial">${word[0]}</span>oat` : token;
    return `<button class="read-token${shared?' shared-token':''}" data-act="hear-token" data-word="${word}"
      aria-label="Hear ${word}">${printed}</button>`;
  }).join(' ') + '.';
}

function placement(state) {
  return `<div class="place-question">
    <p role="status">${state.retry?retry:question}</p>
    <div class="place-options">${['cat','hat'].map(word => `
      <button type="button" class="place-object" data-act="put-on-top" data-word="${word}">
        <img src="./assets/words/${word}.webp" alt="${word}">
      </button>`).join('')}</div>
  </div>`;
}

export function storySpread(book, state, onward='') {
  const page = book.pages[state.index];
  const last = state.index === book.pages.length - 1;
  let picture;
  if (state.shown) picture = plate(page.picture);
  else if (page.top) picture = placement(state);
  else picture = `<button class="story-flap" data-act="lift-flap">
    <img src="./assets/woodland/messenger-sit.webp" alt="">
    <span>${icon('book',20)} Open the picture</span></button>`;
  const advance = last ? 'Read again' : page.top ? 'Turn the page' : 'Change b to c';
  return `<section class="story-reader">
    <h1>${book.title}</h1>
    <div class="book-spread">
      <div class="book-leaf story-words">
        <p class="story-sentence">${sentence(page)}</p>
        <button class="btn secondary" data-act="hear-story">${icon('sound',20)} Read with me</button>
        <p class="story-tip">Tap any word to hear it.</p>
      </div>
      <div class="book-leaf story-art">${picture}</div>
    </div>
    ${state.shown ? `<div class="actions centre">
      ${last ? '<button class="btn secondary" data-act="stories">More stories</button>' : ''}
      <button class="btn ${last?'secondary':'primary'}" data-act="turn-page">${icon(last?'repeat':page.top?'book':'flip',20)} ${advance}</button>
      ${last?onward:''}
    </div>` : ''}
  </section>`;
}

export function letterPage(print, letter, turned) {
  return `<section class="letter-game ${turned?'picking':''}">
    <h1>${turned?'Which picture matches?':'Can you read my letter?'}</h1>
    <div class="letter-desk">
      <div class="mail">
        <div class="notepaper">${print}</div>
        <div class="pocket-fold"><span>${icon('leaf',24)}</span></div>
        <img class="mail-hare" src="./assets/woodland/messenger-sit.webp" alt="">
      </div>
      ${turned ? `<div class="letter-options">${letter.options.map(word => `
        <button data-act="letter-pick" data-word="${word}" class="place-object">
          <img src="./assets/words/${word}.webp" alt="${word}">
        </button>`).join('')}</div>` : ''}
    </div>
    <div class="actions centre">
      <button class="btn secondary" data-act="letter-practice">${icon('pen',20)} Sound &amp; write</button>
      ${turned ? '' : `<button class="btn primary" data-act="letter-turn">${icon('flip',20)} Show pictures</button>`}
    </div>
  </section>`;
}

export function letterProgress(profile) {
  const attempts = Object.entries(profile.letters).filter(([,letter]) => letter.outcome !== 'open')
    .sort((a,b) => b[1].opened - a[1].opened);
  if (!attempts.length) return '';
  const labels = {matched:'Matched new print',practice:'Chose a lesson',retry:'Tried again with help'};
  return `<details class="parent-details"><summary>Letters from the meadow (${attempts.length})</summary>
    <p>Her first choice is saved here. Tick a word if you heard her read it aloud before seeing the pictures.</p>
    <ul>${attempts.map(([word,letter]) => `<li class="letter-result">
      <span><strong>${word}</strong> · ${labels[letter.outcome]}</span>
      <label>Read aloud <input type="checkbox" data-aloud="${word}" ${letter.confirmed?'checked':''}></label>
    </li>`).join('')}</ul>
  </details>`;
}
