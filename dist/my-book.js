// Her own little book. Each page is a short sentence. The common words are given, and she reads
// three of her finds to choose what happens. The page shows her handwriting.
import {ENTRIES} from './catalogue.js';

const list=words=>words.trim().split(/\s+/);
const ANIMALS=list(`cat dog hen pig bug fish chick duck rat fox frog crab skunk chimp bee sheep snail goat toad mule
  shark bird cow owl goose moose hound mouse whale rabbit puppy kitten camel parrot otter chicken lizard
  dragon starfish blackbird jellyfish dragonfly hedgehog ladybug peacock hummingbird`);
const CREATURES=[...ANIMALS,...list('king girl nurse clown boy cowboy')];
const THINGS=list(`hat mat log pot cup pen ship dish chip sock rock shell bell bag bed bib bun cap fan lid map mop mug net nut pan rag
  rug wig fig lamp drum plug belt desk mask gift plum flag stamp brush clock brick block seed leaf leek peach bean boat coat cake bike
  kite rope cube cane rake plate pipe cone bone stone stove rose robe car card cart harp scarf star fork torch shirt skirt chair spoon
  book hook coin toy crown couch wrench whisk wheel phone comb ball badge hammer helmet magnet radish lemon melon carrot pepper rocket
  ticket jacket bucket button pencil notebook raincoat`);
const HOLDERS=list(`pot cup hat bag bed hut mug net pan van bus tent nest chest boat car cart dish barn cave room pool bucket pocket
  cabin lighthouse`);
const GROUPS={animal:ANIMALS,creature:CREATURES,thing:THINGS,holder:HOLDERS,any:[...CREATURES,...THINGS]};

// New common words arrive a few at a time. Every word here is already recorded.
export const FRAMES=[
  {id:'see', line:'I can see a *.', slots:['any']},
  {id:'on', line:'The * is on the *.', slots:['creature','thing'], scene:'on'},
  {id:'have', line:'I have a *.', slots:['thing']},
  {id:'in', line:'The * is in my *.', slots:['animal','holder'], scene:'in'},
  {id:'we', line:'We can see the *.', slots:['any']},
  {id:'sat', line:'A * sat on a *.', slots:['creature','thing'], scene:'on'},
  {id:'has', line:'The * has my *.', slots:['creature','thing']},
  {id:'to', line:'The * ran to the *.', slots:['creature','thing']},
  {id:'under', line:'My * is under the *.', slots:['thing','thing'], scene:'under'},
  {id:'for', line:'We have a * for the *.', slots:['thing','creature']},
  {id:'there', line:'There is a * in the *.', slots:['animal','holder'], scene:'in'},
  {id:'his', line:'His * is on my *.', slots:['thing','thing'], scene:'on'},
  {id:'by', line:'The * hid by a *.', slots:['creature','thing']},
  {id:'came', line:'A * came to see the *.', slots:['creature','creature']},
  {id:'nap', line:'The * had a nap in the *.', slots:['animal','holder'], scene:'in'},
  {id:'past', line:'We ran past a *.', slots:['creature']},
  {id:'over', line:'My * jumps over the *.', slots:['creature','thing'], scene:'over'},
  {id:'now', line:'Now the * has a *.', slots:['creature','thing']}
];
const byId=new Map(FRAMES.map(f=>[f.id,f]));
export const frameOf=id=>byId.get(id);
const tokens=frame=>frame.line.match(/[a-z]+|\*/gi);
export const commonWords=frame=>[...new Set(tokens(frame).filter(t=>t!=='*').map(t=>t.toLowerCase()))];
// She writes the ones that come after the first word, so the capital at the start stays in print.
const toWrite=frame=>[...new Set(tokens(frame).filter(t=>t.length>1 && t===t.toLowerCase()))];
const WRITTEN=[...new Set(FRAMES.flatMap(toWrite))];
export const padWidth=word=>word.length*96;

export const newBook=()=>({pages:[], hand:{}, next:2});

// The sentence as she sees it. `own` marks her finds. A gap has no word yet.
export function sentenceParts(frame, words) {
  let gap=0;
  return tokens(frame).map(token=>token==='*'?{own:true,slot:gap,word:words[gap++]}:{own:false,word:token.toLowerCase(),print:token});
}

function choicesFor(p, frame) {
  const used=word=>p.book.pages.filter(page=>page.words.includes(word)).length;
  const taken=new Set(), options=[], parts=tokens(frame);
  const before=slot=>parts[parts.reduce((found,t,i)=>t==='*'?[...found,i]:found,[])[slot]-1]?.toLowerCase();
  for(const [slot,group] of frame.slots.entries()) {
    const ready=[...new Set(GROUPS[group])].filter(w=>p.cards[w] && !taken.has(w) && !(before(slot)==='a' && /^[aeiou]/.test(w)))
      .sort((a,b)=>used(a)-used(b) || p.cards[a].reviewed-p.cards[b].reviewed || p.cards[b].found-p.cards[a].found);
    // Leave enough for a later gap that draws on the same words.
    const picks=ready.slice(0,3);
    if(picks.length<2) return null;
    picks.forEach(w=>taken.add(w));
    options.push(picks);
  }
  return options;
}
// The sentence she has used least that her finds can fill, and one common word in it she has not written yet.
export function nextPage(p) {
  const uses=frame=>p.book.pages.filter(page=>page.id===frame.id).length;
  for(const frame of FRAMES.slice().sort((a,b)=>uses(a)-uses(b))) {
    const options=choicesFor(p,frame);
    if(options) return {id:frame.id, options, write:toWrite(frame).find(w=>!p.book.hand[w]) || null};
  }
  return null;
}
// A page follows every second find or finished round. Pages she skips do not pile up.
export function pageDue(p) {return p.show.tasks>=p.book.next && !!nextPage(p);}

const point=(v,max)=>Math.min(max,Math.max(0,Math.round(v*10)/10));
function readLines(raw, word) {
  if(!Array.isArray(raw)) return [];
  return raw.slice(0,60).map(line=>Array.isArray(line)?line.slice(0,900)
    .filter(q=>Array.isArray(q) && q.length===2 && q.every(Number.isFinite)).map(([x,y])=>[point(x,padWidth(word)),point(y,138)]):[])
    .filter(line=>line.length);
}
function readPage(p, page) {
  const frame=byId.get(page?.id);
  if(!frame || !Number.isSafeInteger(page.at) || page.at<=0 || !Array.isArray(page.words) || page.words.length!==frame.slots.length) return null;
  return page.words.every((w,i)=>ENTRIES.has(w) && p.cards[w] && GROUPS[frame.slots[i]].includes(w))?{id:page.id,words:[...page.words],at:page.at}:null;
}
const inOrder=pages=>pages.sort((a,b)=>a.at-b.at || a.id.localeCompare(b.id)).slice(-300);

export function addPage(p, plan, words, lines=[], now=Date.now()) {
  if(!plan || !pageDue(p) || words.length!==plan.options.length || !words.every((w,i)=>plan.options[i].includes(w))) return null;
  const page=readPage(p,{id:plan.id,words,at:now});
  if(!page) return null;
  if(plan.write) {
    const written=readLines(lines,plan.write);
    if(!written.length) return null;
    p.book.hand[plan.write]={at:now,lines:written};
  }
  p.book.pages=inOrder([...p.book.pages,page]);
  p.book.next=p.show.tasks+2;
  return page;
}
export function readBook(p, raw) {
  const book=newBook();
  if(!raw || typeof raw!=='object') return {...book,next:Math.max(book.next,p.show.tasks)};
  book.pages=inOrder((Array.isArray(raw.pages)?raw.pages:[]).map(page=>readPage(p,page)).filter(Boolean));
  for(const word of WRITTEN) {
    const hand=raw.hand?.[word], lines=readLines(hand?.lines,word);
    if(lines.length && Number.isSafeInteger(hand.at) && hand.at>0) book.hand[word]={at:hand.at,lines};
  }
  if(Number.isSafeInteger(raw.next) && raw.next>=0) book.next=Math.min(raw.next,p.show.tasks+2);
  return book;
}
// Pages written on either tablet are kept. The newest writing of each common word wins.
export function mergeBook(p, theirs) {
  const pages=new Map([...p.book.pages,...theirs.pages].map(page=>[page.at+page.id+page.words,page]));
  p.book.pages=inOrder([...pages.values()]);
  const hand={};
  for(const word of WRITTEN) {
    const ours=p.book.hand[word], other=theirs.hand[word];
    const pick=!ours || (other && (other.at>ours.at || (other.at===ours.at && JSON.stringify(other)>JSON.stringify(ours))))?other:ours;
    if(pick) hand[word]=pick;
  }
  p.book.hand=hand;
  p.book.next=Math.max(p.book.next,theirs.next);
}

// Where the pictures go. Positions are on a 300 by 200 page.
const SETTINGS=['meadow','rose','pond','dusk','rain'];
export function pagePicture(page) {
  const {scene}=byId.get(page.id), [a,b]=page.words;
  const setting=SETTINGS[page.at%SETTINGS.length];
  const art=!b?[[a,150,105,120]]:
    scene==='on'?[[b,150,140,104],[a,150,62,88]]:
    scene==='under'?[[b,150,66,104],[a,150,150,76]]:
    scene==='in'?[[b,150,112,150],[a,150,92,70]]:
    scene==='over'?[[b,150,148,82],[a,150,54,86,-9]]:
    [[a,86,110,104],[b,214,112,104]];
  return {setting,label:page.words.join(' and '),art};
}
