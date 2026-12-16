import {icon} from './drawings.js';
import {readableBooks, sharedWords} from './adventures.js';
import {question, retry, storyRetry} from './story-lines.js';

const pictureNames = {
  boat:'A goat rowing a little boat', coat:'A goat wearing a yellow coat',
  hat:'A kitten wearing a hat', cat:'A kitten curled up on a hat'
};

// Keep the paper and ink of the word cards. The little landscapes sit
// behind them, so the same illustration can move when the page turns.
const sprig='<path fill="none" stroke="currentColor" stroke-width="2" d="M0 0Q-2-35-21-53"/><path d="M-2-11Q-25-8-31-27Q-10-28-2-11M-7-28Q-5-49 12-50Q11-30-7-28M-12-39Q-28-34-37-51Q-20-53-12-39M-18-48Q-34-55-30-72Q-13-62-18-48"/>';
const clouds='<path d="M61 47q3-6 17-5q10-11 29-1q13-2 21 6M194 32q16-7 19-5q11-14 24-3q19-2 27 7" fill="#fff9e7" opacity=".82"/>';
function landscape(setting,moon) {
  const night=setting==='dusk', water=setting==='pond'||setting==='sea', rain=setting==='rain';
  const sky=night?(moon?'':'<path d="M53 20a23 23 0 1 0 22 31Q43 56 53 20" fill="#fffae1"/>')+'<path d="M236 28v14m-7-7h14m-30 15v10m-5-5h10M85 21v10m-5-5h10" stroke="#fffcef" stroke-width="2"/>':
    rain?clouds+Array.from({length:33},(_,i)=>`<path d="M${12+i*127%285} ${i*53%145}l-3 9" stroke="#638e9e" stroke-linecap="round" opacity=".45"/>`).join(''):
    '<circle cx="54" cy="39" r="20" fill="#f3c96a" opacity=".84"/>'+clouds;
  const ground=water?
    '<path d="M0 133q40-7 90 0t110 0t110 0v80H0" fill="#a8cfc5"/><path d="M11 153q16-4 27 0m12 19q20-4 54 0m97-21q23-4 34 0m22 20q19-3 37 0m-118 16q18-3 48 0" stroke="#fcf5da" stroke-width="3" stroke-linecap="round" fill="none"/>':
    '<path d="M0 124Q70 148 175 130T300 114V200H0" fill="#d2d9ae"/><path d="M0 158Q56 136 151 160T300 149V200H0" fill="#abc199"/><path d="M0 182Q61 164 173 178T300 172V200H0" fill="#89ac8b"/>';
  return `<svg class="book-landscape" aria-hidden="true" viewBox="0 0 300 200">${sky}${ground}
      <g fill="currentColor" color="#487557" transform="translate(21 207) rotate(29) scale(.85)">${sprig}</g>
      <g fill="currentColor" color="#53775c" transform="translate(281 204) rotate(-10) scale(-.63 .63)">${sprig}</g>
      <g fill="#da824b"><circle cx="35" cy="172" r="4"/><circle cx="43" cy="177" r="3"/><circle cx="267" cy="184" r="3"/></g>
    </svg>`;
}

function vignette({setting,label,art}) {
  return `<span class="story-plate vignette scene-${setting}" role="img" aria-label="${label}">
    ${landscape(setting,art.some(([word])=>word==='moon'))}
    ${art.map(([word,x,y,size,tilt=0])=>`<img loading="lazy" alt="" draggable="false" src="./assets/words/${word}.webp"
      style="left:${x/3}%;top:${y/2}%;width:${size/3}%;transform:translate(-50%,-50%) rotate(${tilt}deg)">`).join('')}
  </span>`;
}

export function plate(picture) {
  if(typeof picture==='object') return vignette(picture);
  return `<span class="story-plate plate-${picture}" role="img" aria-label="${pictureNames[picture]}"></span>`;
}

export function bookshelf(profile) {
  const books = readableBooks(profile);
  const read=books.filter(b=>profile.stories[b.id]===b.pages.length).length;
  return `<section class="bookshelf">
    <h1>Tiny stories</h1>
    <p>${read} of ${books.length} read</p>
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
  return page.line.replace(/[a-z]+/gi,token => {
    const word = token.toLowerCase();
    const shared = sharedWords.has(word);
    const printed = word === 'coat' || word === 'boat' ? `<span class="swap-initial">${word[0]}</span>oat` : token;
    return `<button class="read-token${shared?' shared-token':''}" data-act="hear-token" data-word="${word}"
      aria-label="Hear ${word}">${printed}</button>`;
  });
}

function placement(page,state) {
  const prompt=state.retry?(page.ask?storyRetry:retry):(page.ask||question);
  return `<div class="place-question">
    <p role="status">${prompt} <button type="button" class="story-hear" data-act="hear-question" aria-label="Hear the question">${icon('sound',18)}</button></p>
    <div class="place-options">${(page.choices||['cat','hat']).map(word => `
      <button type="button" class="place-object" data-act="${page.answer?'pick-story':'put-on-top'}" data-word="${word}">
        <img src="./assets/words/${word}.webp" alt="${word}">
      </button>`).join('')}</div>
  </div>`;
}

export function storySpread(book, state, onward='') {
  const page = book.pages[state.index];
  const last = state.index === book.pages.length - 1;
  let picture;
  if (state.shown) picture = plate(page.picture);
  else if (page.top || page.answer) picture = placement(page,state);
  else picture = `<button class="story-flap" data-act="lift-flap">
    <img src="./assets/woodland/messenger-sit.webp" alt="">
    <span>${icon('book',20)} Open the picture</span></button>`;
  const advance = last ? 'Read again' : page.top || page.answer ? 'Turn the page' : 'Change b to c';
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
      <button class="btn ${last?'secondary':'primary'}" data-act="turn-page">${icon(last?'repeat':page.top||page.answer?'book':'flip',20)} ${advance}</button>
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
