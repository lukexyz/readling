import {WORDS, soundsOf, unitsOf} from './catalogue.js';
import {SOUNDS} from './phonics.js';

// Pack a word: the rabbit says a word she can already read, and she builds it from sound tiles.
// Her first try at each word is kept here, apart from her Memory cards.
export const PACK_SIZE=3;
const REST=2*60000;
const tally=n=>Number.isFinite(n) && n>0?Math.min(9999,Math.floor(n)):0;
const sameUnit=(a,b)=>!!a && !!b && a.id===b.id && a.letters===b.letters;
const ipa=u=>SOUNDS[u.id].ipa;
const isVowel=u=>u.id!=='qu' && /[aeiouy]/.test(u.letters);
const spell=units=>units.map(u=>u.id+':'+u.letters).join(' ');
const spelled=new Map(WORDS.map(word=>[spell(unitsOf(word)),word]));
// The picture for what she built, when it happens to be a real word with a recording.
export const wordFrom=units=>spelled.get(spell(units)) || '';

export function readPack(raw) {
  const tries=tally(raw?.tries), at=Number(raw?.at);
  if(!tries || !Number.isFinite(at) || at<=0) return null;
  const built=typeof raw.built==='string' && /^[a-z]+( [a-z]+)*$/.test(raw.built) && raw.built.length<40?raw.built:'';
  return {tries,right:Math.min(tries,tally(raw.right)),at,...(built?{built}:{})};
}
export function mergePack(ours,theirs) {
  if(!ours || !theirs) return ours || theirs;
  const [first,last]=ours.at<=theirs.at?[ours,theirs]:[theirs,ours];
  const right=Math.max(first.right,last.right);
  return {...last,right,tries:Math.max(first.tries,last.tries,right)};
}

// Only words she has read by herself. A split spelling such as a_e cannot sit in one pocket.
// Short words come first: four sounds after four good packs, and longer ones after ten.
export function packable(p) {
  const good=Object.values(p.packs).filter(pack=>pack.right).length, reach=good<4?3:good<10?4:6;
  return WORDS.filter(word=>{
    const card=p.cards[word];
    if(!card || !(card.firstMatch || card.lastRead==='independent')) return false;
    const units=unitsOf(word);
    return units.length>1 && units.length<=reach && units.every(u=>!u.letters.includes('_'));
  });
}
export const canPack=p=>packable(p).length>=PACK_SIZE;

// A slip and an old favourite come back among new words, starting with the sounds she knows best.
export function packRound(p, now=Date.now()) {
  const left=packable(p), picks=[];
  const sure=w=>Math.min(...soundsOf(w).map(c=>p.sounds[c]?.box ?? 0));
  const shared=w=>{const heard=new Set(picks.flatMap(soundsOf)), own=soundsOf(w);return own.filter(c=>heard.has(c)).length/own.length;};
  const take=(list,rank)=>{
    const word=list.sort((a,b)=>rank(a)-rank(b))[0];
    if(word) {picks.push(word);left.splice(left.indexOf(word),1);}
    return word;
  };
  const at=w=>p.packs[w]?.at || 0;
  const slip=take(left.filter(w=>p.packs[w]?.built && at(w)<=now-REST),at);
  const old=take(left.filter(w=>p.packs[w] && !p.packs[w].built && at(w)<=now-REST),at);
  while(picks.length<PACK_SIZE && left.length) {
    const fresh=left.filter(w=>!p.packs[w]);
    if(fresh.length) take(fresh,w=>unitsOf(w).length-sure(w)*.5+shared(w)*3);
    else take([...left],at);
  }
  // The first word should be one she can manage, so a slip waits for second place.
  return [...picks.filter(w=>w!==slip && w!==old).slice(0,1),slip,old,...picks.filter(w=>w!==slip && w!==old).slice(1)].filter(Boolean);
}

// Tiles can be put in any order, so no tray may hold the makings of one of these.
const UNKIND=['shit','fuck','cock','dick','tit','ass','arse','piss','fag','cum','sex','slut','cunt','twat','wank'];
function canSpell(text,tiles) {
  if(!text) return true;
  return tiles.some((tile,i)=>text.startsWith(tile) && canSpell(text.slice(tile.length),tiles.filter((_,j)=>j!==i)));
}
const unkind=units=>UNKIND.filter(text=>canSpell(text,units.map(u=>u.letters))).length;

function shuffle(list,random) {
  for(let j=list.length-1;j>0;j--) {const k=Math.floor(random()*(j+1));[list[j],list[k]]=[list[k],list[j]];}
  return list;
}
// Her word's tiles and two more, or three once she has packed it before. The extras are sounds from her
// own album: one that could make a different real word, then a vowel if that was a consonant.
// No extra tile sounds like one she needs, so there is only ever one right answer.
export function packTray(p, word, random=Math.random) {
  const target=unitsOf(word), spare=[];
  for(const u of Object.keys(p.cards).flatMap(unitsOf)) {
    if(u.letters.includes('_') || spare.some(s=>s.letters===u.letters)) continue;
    if(target.some(t=>t.letters===u.letters || ipa(t)===ipa(u))) continue;
    spare.push(u);
  }
  const ranks=new Map(spare.map(u=>{
    const other=target.map((t,i)=>isVowel(t)===isVowel(u)?wordFrom(target.map((v,j)=>j===i?u:v)):'').filter(Boolean);
    return [u,(other.some(w=>p.cards[w])?2:other.length?1:0)+random()*.9];
  }));
  const own=unkind(target), extras=[], many=p.packs[word]?.right?3:2;
  while(extras.length<many) {
    const kind=u=>extras.length===1 && isVowel(u)===isVowel(extras[0])?5:0;
    const open=spare.filter(u=>!extras.includes(u) && extras.every(e=>ipa(e)!==ipa(u)) && unkind([...target,...extras,u])<=own);
    const next=open.sort((a,b)=>ranks.get(b)-kind(b)-ranks.get(a)+kind(a))[0];
    if(!next) break;
    extras.push(next);
  }
  const tiles=shuffle([...target.map(u=>({id:u.id,letters:u.letters})),...extras.map(u=>({id:u.id,letters:u.letters,extra:true}))],random);
  // A tray already in reading order would give the word away.
  if(target.every((u,i)=>sameUnit(u,tiles[i]))) tiles.push(tiles.shift());
  return tiles;
}
// The pockets that do not match the word she heard.
export function wrongPockets(word, built) {
  return unitsOf(word).flatMap((u,i)=>sameUnit(u,built[i])?[]:[i]);
}
// Two stars for a first try with every sound in place. A word she mends earns one.
export function recordPack(p, word, built, now=Date.now()) {
  const right=!wrongPockets(word,built).length, before=p.packs[word];
  p.packs[word]={tries:tally(before?.tries)+1,right:tally(before?.right)+Number(right),at:now,
    ...(right?{}:{built:built.map(u=>u.letters).join(' ')})};
  if(right) p.stars+=2;
  return right;
}
export function mendPack(p) {p.stars++;}
