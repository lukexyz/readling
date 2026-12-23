import {icon, forms, letterForm} from './drawings.js';
import {pathData} from './game.js';
import {plate} from './storybook.js';
import {frameOf, padWidth, pagePicture, sentenceParts} from './my-book.js';

const paths=lines=>lines.map(line=>`<path d="${pathData(line)}"/>`).join('');
// Her writing sits in a wide box. Trimming the sides brings the letters together like a word on a line.
function trimmed(lines) {
  const xs=lines.flat().map(q=>q[0]), from=Math.min(...xs)-8, wide=Math.max(...xs)-from+8;
  return `<svg class="own-ink" style="--wide:${(wide/138).toFixed(3)}" viewBox="${from} 0 ${wide} 138" aria-hidden="true"><g class="ink-lines">${paths(lines)}</g></svg>`;
}
// A common word is written across one long box, so its strokes are first sorted into letters.
function letters(lines) {
  const cells=[];
  for(const line of lines) {
    const xs=line.map(q=>q[0]);
    (cells[Math.floor((Math.min(...xs)+Math.max(...xs))/192)] ||= []).push(line);
  }
  return cells.filter(Boolean);
}
function written(p, part) {
  const saved=part.own?p.cards[part.word]?.ink:p.book.hand[part.word]?.lines;
  // A capital at the start of the sentence stays in print, and so does any word she has not written.
  if(!saved?.length || (!part.own && part.print!==part.word) || (part.own && !saved.some(lines=>lines.length))) return part.print || part.word;
  return `<span class="own-word">${part.own?[...part.word].map((c,i)=>saved[i]?.length?trimmed(saved[i]):letterForm(c,'own-print')).join(''):letters(saved).map(trimmed).join('')}</span>`;
}
function sentence(p, page, {gap=-1,target='',own=true}={}) {
  const parts=sentenceParts(frameOf(page.id),page.words);
  return `<p class="story-sentence book-sentence">${parts.map((part,i)=>{
    const end=i===parts.length-1?'<span aria-hidden="true">.</span>':'';
    if(!part.word) return `<span class="book-token"><span class="book-gap ${part.slot===gap?'now':''}"><span class="sr-only">missing word</span></span>${end}</span>`;
    return `<span class="book-token"><button class="read-token ${part.word===target?'to-write':''}" data-act="book-word" data-word="${part.word}" data-at="${i}" aria-label="Hear ${part.word}">${own?written(p,part):part.print || part.word}</button>${end}</span>`;
  }).join(' ')}</p>`;
}

// First she writes one new common word, then she reads her own finds to fill the gaps.
export function writePage(draft) {
  const word=draft.plan.write, wide=padWidth(word);
  const guides=className=>[...word].map((c,i)=>`<g transform="translate(${i*96} 0)">${forms[c].map(d=>`<path d="${d}"/>`).join('')}</g>`).join('');
  return `<section class="story-reader book-maker">
    <h1>Write <strong>${word}</strong></h1>
    <div class="book-leaf book-writing">
      ${sentence(null,{id:draft.plan.id,words:[]},{target:word,own:false})}
      <div class="ink-box book-pad"><svg id="bookpad" viewBox="0 0 ${wide} 138" role="img" tabindex="-1" aria-label="Write ${word} here with your stylus or finger">
        <path class="midline" d="M0 48H${wide}"/><path class="baseline" d="M0 95H${wide}"/>
        <g class="guide-lines">${guides()}</g><g class="ink-lines">${paths(draft.lines)}</g></svg></div>
    </div>
    <div class="actions centre">
      <button class="btn secondary" data-act="book-word" data-word="${word}">${icon('sound',19)} Hear it</button>
      <button class="btn secondary" data-act="book-clear">${icon('repeat',18)} Clear</button>
      <button class="btn primary" data-act="book-written" ${draft.lines.length?'':'disabled'}>Next ${icon('arrow',19)}</button>
    </div></section>`;
}
export function fillPage(p, draft) {
  const gap=draft.words.length;
  return `<section class="story-reader book-maker">
    <h1>Read and choose</h1>
    <div class="book-leaf book-writing">
      ${sentence(p,{id:draft.plan.id,words:draft.words},{gap})}
      <div class="book-choices" role="group" aria-label="Words for the gap">${draft.plan.options[gap].map(word=>
        `<button class="book-choice" data-act="book-pick" data-word="${word}">${word}</button>`).join('')}</div>
    </div>
    <p class="story-tip">Your words will make the picture.</p></section>`;
}
export function bookPage(p, at, {fresh=false,due=false,onward=''}={}) {
  const pages=p.book.pages, page=pages[at];
  const add=due?`<button class="btn primary" data-act="book-new">${icon('pen',19)} Write a new page</button>`:'';
  if(!page) return `<section class="story-reader book-maker"><h1>My little book</h1>
    <div class="book-leaf book-writing"><p class="story-sentence">Your words can make a book.</p>
    ${due?'':'<p class="story-tip">Find a few more words to write the first page.</p>'}</div>
    <div class="actions centre">${add || onward}</div></section>`;
  const turn=(step,label,sym)=>`<button class="round-button page-turner" data-act="book-turn" data-step="${step}" aria-label="${label}" ${pages[at+step]?'':'disabled'}>${icon(sym,20)}</button>`;
  return `<section class="story-reader book-maker">
    <h1>${fresh?'Look what you made!':'My little book'}</h1>
    <div class="book-spread">
      <div class="book-leaf story-words">${sentence(p,page)}
        <button class="btn secondary" data-act="book-read">${icon('sound',20)} Read with me</button>
        <p class="story-tip">Tap any word to hear it.</p></div>
      <div class="book-leaf story-art">${plate(pagePicture(page))}</div>
    </div>
    <div class="actions centre">${turn(-1,'Page before','back')}<span class="page-count">Page ${at+1} of ${pages.length}</span>${turn(1,'Next page','arrow')}
      ${add}${onward}</div></section>`;
}
