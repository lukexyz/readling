import {icon, letterForm} from './drawings.js';

const letters=tile=>`<span class="pack-letters">${[...tile.letters].map(c=>letterForm(c)).join('')}</span>`;
const say=tile=>`${tile.letters} tile`;

// The rabbit's satchel has one pocket for each sound. A tile taken back out returns to its own place.
export function packPage(pack, picture) {
  const {word,tiles,pockets,solved,reading,made,stars,message}=pack, next=pockets.indexOf(null);
  const satchel=pockets.map((at,i)=>{
    const tile=tiles[at];
    if(!tile) return `<span class="pocket ${i===next && !reading?'now':''}"><span class="sr-only">empty pocket</span></span>`;
    return `<button type="button" class="pocket full ${solved?'right':''}" data-act="pack-out" data-at="${i}" ${solved || reading?'disabled':''} aria-label="${solved?tile.letters:'Take out the '+say(tile)}">${letters(tile)}</button>`;
  }).join('');
  return `<h1>${solved?'You packed it!':'Pack the word you hear'}</h1>
    <div class="pack-desk">
      <div class="pack-rabbit"><img src="./assets/woodland/messenger-sit.webp" alt="">
        ${solved?'':`<button type="button" class="round-button pack-hear" data-act="pack-hear" aria-label="Hear the word again" ${reading?'disabled':''}>${icon('sound',26)}</button>`}</div>
      <div class="satchel" style="--pockets:${pockets.length}"><span class="satchel-strap" aria-hidden="true"></span>
        <div class="pockets">${satchel}</div><span class="satchel-buckle" aria-hidden="true"></span></div>
      <div class="pack-found ${solved || made?'':'waiting'}">${solved || made?picture(made || word):icon('ear',34)}</div>
    </div>
    ${solved?`<p class="pack-message"><span class="sr-only">${word}. ${stars===2?'Two stars.':'One star.'}</span>${icon('star',27).repeat(stars)}</p>`:`<p class="pack-message" role="status">${message}</p>
    <div class="pack-tiles">${tiles.map((tile,i)=>tile.gone?'':
      `<button type="button" class="pack-tile" data-act="pack-tile" data-tile="${i}" ${pockets.includes(i) || reading?'disabled':''} ${pockets.includes(i)?'data-used':''} aria-label="${say(tile)}">${letters(tile)}</button>`).join('')}</div>`}`;
}

// For Grown-ups: her latest first try at each word.
export function packProgress(packs) {
  const words=Object.entries(packs).sort((a,b)=>b[1].at-a[1].at);
  if(!words.length) return '';
  const right=words.filter(([,pack])=>!pack.built).length;
  return `<details class="parent-details"><summary>Words she has packed by ear (${words.length})</summary>
    <p>She hears a word and chooses its sounds without seeing it. ${right} of ${words.length} came out right on her latest first try. This is kept apart from Memory and never changes when a card comes back.</p>
    <ul>${words.map(([word,pack])=>`<li><strong>${word}</strong><span>right first time ${pack.right} of ${pack.tries}${pack.built?` · last time she packed <b>${pack.built}</b>`:''}</span></li>`).join('')}</ul>
  </details>`;
}
