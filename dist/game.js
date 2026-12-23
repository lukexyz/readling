import {dolphinFamilies,dolphinShots} from './dolphins.js';
import {flowerFamilies,flowerShots} from './gardens.js';
import {woodlandByKey,woodlandShots} from './woodland.js';
import {prismByFamily,prismShots} from './prism.js';
import {STAGES, ENTRIES, WORDS, TALES, CLASS_SOUNDS, unitsOf, soundsOf} from './catalogue.js';
import {SOUNDS} from './phonics.js';
import {mergeBook, newBook, readBook} from './my-book.js';
import {mergePack, readPack} from './pack-word.js';
import {mergeLetter, nextDiscovery, owedStory, readLetter, readableBooks} from './adventures.js';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';
const starterSounds=[...new Set(STAGES[0].entries.flatMap(e=>e.sounds))].sort().join('');
const KEY = 'readling.wordwoods.v1';
const DAY = 86400000;
const SOON = 2*60000;
const GAPS = [1,3,7,14,30];
// What she can add to her celebration show, in the order it is offered. Some wait for an earlier pick,
// for one of several picks, for a word in her album or for a number of finds.
const [poppies,moonflowers,sunflowers]=flowerFamilies.map(family=>family.shots);
const SHOW = [
  prismByFamily.rainbow[0],{id:'music',name:'Music'},
  {id:'stars',name:'More stars'},poppies[0],woodlandByKey.bunnies.shots[0],
  {id:'fountains',name:'Star fountains'},prismByFamily.rainbow2[0],
  prismByFamily.blooms[0],moonflowers[0],woodlandByKey.parade.shots[0],
  woodlandByKey.mushrooms.shots[0],dolphinShots[0],prismByFamily.paint[0],
  sunflowers[0],poppies[1],{id:'fireflies',name:'Fireflies'},woodlandByKey.vines.shots[0],
  woodlandByKey.elephants.shots[0],{id:'hats',name:'Hats',word:'hat',any:['bunnies','parade','elephants','whale',...dolphinFamilies.map(family=>family.levels[0].id)]},
  moonflowers[1],prismByFamily.picture[0],{id:'oak',name:'Oak tree'},sunflowers[1],
  {id:'whale',name:'Ember Orca · Level 1'},{id:'splash',name:'Big splash',after:'whale'},
  {id:'whale2',name:'Ember Orca · Level 2',after:'whale'},{id:'whale3',name:'Ember Orca · Level 3',after:'whale2'},
  poppies[2],moonflowers[2],sunflowers[2],...woodlandShots.filter(s=>s.level===2),
  ...dolphinShots.slice(1),...woodlandShots.filter(s=>s.level===3),
  ...prismShots.filter(s=>s.level===2),...prismShots.filter(s=>s.level===3)
];
const prismIds=key=>prismByFamily[key].map(s=>s.id);
const SHOW_GROUPS = [
  ['Rainbows & music',[...prismIds('rainbow'),...prismIds('rainbow2'),'music']],
  ['Sky',['stars','fountains',...prismIds('blooms'),...prismIds('paint')]],
  ['Flowers',flowerShots.map(shot=>shot.id)],
  ['Ground',[...woodlandByKey.mushrooms.shots,...woodlandByKey.vines.shots].map(s=>s.id).concat('oak')],
  ['Visitors',[...woodlandByKey.bunnies.shots,...woodlandByKey.parade.shots,...woodlandByKey.elephants.shots].map(s=>s.id)],
  ['Dolphins',dolphinShots.map(shot=>shot.id)],
  ['Big finishes',['fireflies',...prismIds('picture'),'whale','whale2','whale3','splash']],
  ['Extras',['hats']]
];
const isWord = w=>WORDS.includes(w);
const clamp = (n, min, max)=>Math.min(max, Math.max(min, n));
const num = (v, fallback=0)=>typeof v==='number' && Number.isFinite(v) ? v : fallback;
const tally = v=>clamp(Math.floor(num(v)),0,999999);
function inkForWord(raw, word) {
  return [...word].map((_, i) => {
    if (!Array.isArray(raw?.[i])) return [];
    return raw[i].slice(0,40).map(line => {
      if (!Array.isArray(line)) return [];
      return line.slice(0,900).filter(p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite))
        .map(([x,y])=>[clamp(Math.round(x*10)/10,0,180),clamp(Math.round(y*10)/10,0,138)]);
    }).filter(line=>line.length);
  });
}
function newProfile() {
  return {version:1, cards:{}, sounds:{}, letters:{}, packs:{}, stories:{}, badges:STAGES.map((_,i)=>i?0:1), stars:0, lesson:null, scene:[], show:{picks:[],tasks:0}, book:newBook(),
    settings:{voice:true, sparkles:true, fanfare:true, memoryFirst:true, sounds:[...CLASS_SOUNDS]}};
}
function normalise(raw) {
  const p=newProfile(), now=Date.now();
  if (raw?.version!==1) return p;
  // Albums saved before sounds were tracked kept one box and date per word.
  const tracked=raw.sounds && typeof raw.sounds==='object';
  for (const word of WORDS) {
    const letter=readLetter(word,raw.letters?.[word]);
    if(letter) p.letters[word]=letter;
    const card=raw.cards?.[word];
    if (!card || typeof card!=='object') continue;
    const box=clamp(Math.floor(num(card.box)),0,4);
    p.cards[word]={
      found:num(card.found,now), due:!tracked && box?0:num(card.due),
      reviews:tally(card.reviews), reviewed:num(card.reviewed),
      ...(num(card.firstMatch)>0 && card.firstMatch<=card.reviewed?{firstMatch:card.firstMatch}:{}),
      ...(['independent','hint','retry'].includes(card.lastRead)?{lastRead:card.lastRead}:{}),
      assisted:!!card.assisted, ink:inkForWord(card.ink,word)
    };
    const pack=readPack(raw.packs?.[word]);
    if(pack) p.packs[word]=pack;
    for (const c of soundsOf(word)) {
      const s=tracked && raw.sounds[c], old=p.sounds[c], due=num(card.due,now);
      if (s && typeof s==='object') {
        // Earlier albums counted hints and mistakes together.
        const legacy=s.hinted===undefined;
        const earlier=legacy?tally(s.wrong):tally(s.earlier);
        p.sounds[c]={box:clamp(Math.floor(num(s.box)),0,4),due:num(s.due,now),right:tally(s.right),
          hinted:tally(s.hinted),wrong:legacy?0:tally(s.wrong),seen:num(s.seen),...(earlier?{earlier}:{})};
      } else {
        // A sound shared by several old cards starts from its least practised word.
        p.sounds[c]=old?{...old,box:Math.min(old.box,box),due:Math.min(old.due,due)}:{box,due,right:0,hinted:0,wrong:0,seen:0};
      }
    }
  }
  for(const book of readableBooks(p)) {
    const pages=raw.stories?.[book.id];
    if(Number.isInteger(pages) && pages>0 && pages<=book.pages.length) p.stories[book.id]=pages;
  }
  p.stars=clamp(Math.floor(num(raw.stars)),Object.keys(p.cards).length*5,9999999);
  p.settings.voice=raw.settings?.voice!==false;
  p.settings.sparkles=raw.settings?.sparkles!==false;
  p.settings.fanfare=raw.settings?.fanfare!==false;
  p.settings.memoryFirst=raw.settings?.memoryFirst!==false;
  const selected=raw.settings?.sounds;
  // v1 stored single letters concatenated. An unchanged "all" follows the expanded
  // catalogue; a deliberately limited class keeps just the sounds it selected.
  if (Array.isArray(selected)) p.settings.sounds=CLASS_SOUNDS.filter(c=>selected.includes(c));
  else if(typeof selected==='string' && [...new Set(selected)].sort().join('')!==starterSounds)
    p.settings.sounds=CLASS_SOUNDS.filter(c=>c.length===1 && selected.includes(c));
  // Every stage and badge she has earned stays hers, even when the rules for earning them change.
  p.badges=Array.isArray(raw.badges)?STAGES.map((_,i)=>clamp(Math.floor(num(raw.badges[i])),i?0:1,BADGES_PER_STAGE)):earlierBadges(p);
  awardBadges(p);
  const l=raw.lesson;
  if(l && isWord(l.word)) {
    p.lesson={word:l.word,i:clamp(Math.floor(num(l.i)),0,l.word.length),ink:inkForWord(l.ink,l.word),help:!!l.help};
  }
  if (Array.isArray(raw.scene)) {
    p.scene=raw.scene.filter(s=>s && p.cards[s.word]).slice(-16)
      .map(s=>({word:s.word,x:clamp(num(s.x,50),8,92),y:clamp(num(s.y,50),12,88)}));
  }
  // An album saved before she could build her show counts each find as a finished task.
  const show=raw.show && typeof raw.show==='object'?raw.show:null;
  p.show.picks=SHOW.map(s=>s.id).filter(id=>Array.isArray(show?.picks) && show.picks.includes(id));
  p.show.tasks=show?tally(show.tasks):Object.keys(p.cards).length;
  p.book=readBook(p,raw.book);
  return p;
}
export const BADGES_PER_STAGE=5;
const STEPS=BADGES_PER_STAGE-1;
const coreFound=(p,stage)=>stage.core.filter(e=>p.cards[e.word]).length;
// Albums saved before badges were stored opened a stage after eight words.
const earlierGoal=stage=>stage.number===1?stage.goal:Math.min(8,stage.core.length);
function earlierBadges(p) {
  let open=true;
  return STAGES.map(stage=>{
    const goal=earlierGoal(stage), found=Math.min(coreFound(p,stage),goal);
    const rank=open?1+Math.floor(found*STEPS/goal):0;
    open=open && found>=goal;
    return rank;
  });
}
// A stage she was part way through keeps that shorter goal. It shows as more badges than the new goal would give.
function stageGoal(p, stage, i) {
  return p.badges[i]>1+Math.floor(coreFound(p,stage)*STEPS/stage.goal)?earlierGoal(stage):stage.goal;
}
// A sound reaches its third box once she has read it unaided on two different days. One slip sends it back,
// so most of a stage's new sounds are enough.
function newSoundReads(p, stage, i) {
  const waiting=stage.newSounds.filter(c=>!(p.sounds[c]?.box>=2)), total=stage.newSounds.length;
  // Stage 1 and a stage she had already started under the shorter goal ask only for words.
  const needed=stage.number===1 || stageGoal(p,stage,i)<stage.goal?0:Math.ceil(total*.75);
  return {ready:total-waiting.length,needed,waiting:needed?waiting:[]};
}
// Opening a stage gives its first badge. The next three follow her finds. The last one, and the next stage,
// come with a find once she has enough words and can read the new sounds. With no words left here,
// the next stage opens anyway, so she is never stuck.
function awardBadges(p, word) {
  const allowed=new Set(p.settings.sounds);
  STAGES.forEach((stage,i)=>{
    if(!p.badges[i]) return;
    const found=coreFound(p,stage), goal=stageGoal(p,stage,i);
    const finished=stage.core.every(e=>p.cards[e.word] || !e.sounds.every(c=>allowed.has(c))) && found>=Math.min(8,stage.core.length);
    const reads=newSoundReads(p,stage,i);
    const passed=ENTRIES.get(word)?.stage===stage.number && found>=goal && reads.ready>=reads.needed;
    p.badges[i]=Math.max(p.badges[i],finished || passed?BADGES_PER_STAGE:1+Math.min(STEPS-1,Math.floor(found*STEPS/goal)));
    if(p.badges[i]===BADGES_PER_STAGE && i+1<STAGES.length) p.badges[i+1] ||= 1;
  });
}
function stageProgress(p) {
  return STAGES.map((stage,i)=>{
    const found=coreFound(p,stage), goal=stageGoal(p,stage,i), badgeRank=p.badges[i], open=badgeRank>0;
    const unfinished=open && badgeRank<BADGES_PER_STAGE;
    return {stage,open,found,goal,badgeRank,nextBadgeAt:unfinished && found<goal?Math.max(found+1,Math.ceil(badgeRank*goal/STEPS)):null,
      // She has the words. Reading the new sounds again in Memory opens the next stage.
      reading:unfinished && found>=goal, sounds:newSoundReads(p,stage,i)};
  });
}
function availableWords(p, number) {
  const allowed=new Set(p.settings.sounds);
  return stageProgress(p).filter(s=>s.open && (!number || s.stage.number===number))
    .flatMap(s=>s.stage.entries.filter(e=>e.sounds.every(c=>allowed.has(c))).map(e=>e.word));
}
// When half of her latest reads needed help, she gets words from earlier stages for a while.
function needsEasier(p) {
  const recent=Object.values(p.cards).filter(c=>c.reviewed).sort((a,b)=>b.reviewed-a.reviewed).slice(0,6);
  return recent.filter(c=>c.lastRead!=='independent').length>=3;
}
// Two words out of three fill the earliest stage that is still short. The third comes from elsewhere:
// an easy one she passed by, or a stretch from her newest stage while she fills an earlier gap.
function findNext(p, number, bonusOnly=false) {
  const available=availableWords(p,number).filter(w=>!p.cards[w]);
  const core=available.filter(w=>!ENTRIES.get(w).bonus);
  if(bonusOnly) return available.find(w=>ENTRIES.get(w).bonus);
  // Explicit album choices keep their printed order. Bonus words wait until the rest are found.
  if(number || !core.length) return core[0] || available[0];
  const story=owedStory(p,core);
  if(story) return story;
  const stageOf=w=>ENTRIES.get(w).stage, open=stageProgress(p).filter(s=>s.open), newest=open.at(-1).stage.number;
  const short=open.find(s=>s.found<s.stage.goal && core.some(w=>stageOf(w)===s.stage.number))?.stage.number ?? newest;
  const main=core.filter(w=>stageOf(w)===short), passed=core.filter(w=>stageOf(w)<newest);
  const other=short===newest?passed:core.filter(w=>stageOf(w)===newest);
  const third=Object.keys(p.cards).length%3===2;
  const page=needsEasier(p)?(short===newest?passed:main):third?other:main;
  return nextDiscovery(p,core,page[0] || main[0] || other[0] || core[0]);
}
function getLevel(p) {return 1+Math.floor(Object.keys(p.cards).length/3);}
function startLesson(p,word) {
  if(!isWord(word) || (!p.cards[word] && !availableWords(p).includes(word))) return false;
  p.lesson={word,i:0,ink:[...word].map(()=>[]),help:false};
  return true;
}
// A real mark on the pad, not a stray tap: some line has to travel a little.
const isWritten=lines=>lines.some(line=>[0,1].some(axis=>{
  const along=line.map(point=>point[axis]);
  return Math.max(...along)-Math.min(...along)>=10;
}));
// A new word needs a mark on each letter. A word she already has can keep the letters she wrote before.
function letterReady(p) {
  const l=p.lesson;
  return !!l && (!!p.cards[l.word] || l.i>=l.word.length || isWritten(l.ink[l.i]));
}
function collect(p, now=Date.now()) {
  const l=p.lesson;
  if(!l || l.i!==l.word.length || !isWord(l.word)) return null;
  if(!p.cards[l.word] && !availableWords(p).includes(l.word)) return null;
  const before=[...p.badges];
  const existing=p.cards[l.word];
  if(existing) {
    l.ink.forEach((lines,i)=>{if(lines.length) existing.ink[i]=lines;});
  } else {
    p.cards[l.word]={found:now,due:now+SOON,reviews:0,reviewed:0,assisted:l.help,ink:l.ink};
    for(const c of soundsOf(l.word)) p.sounds[c] ||= {box:0,due:now+SOON,right:0,hinted:0,wrong:0,seen:0};
    p.stars+=5;
    awardBadges(p,l.word);
    finishTask(p);
  }
  p.lesson=null;
  const i=STAGES.findIndex(s=>s.number===ENTRIES.get(l.word).stage);
  const unlocked=p.badges.findLastIndex((rank,index)=>rank && !before[index]);
  return {word:l.word, fresh:!existing, levelUp:!existing && Object.keys(p.cards).length%3===0,
    badgeEarned:p.badges[i]>before[i]?p.badges[i]:0, unlocked:STAGES[unlocked]?.number ?? null};
}

// A letter is a first look at new print, never a Memory review. Only a
// successful first match bypasses tracing, using the same reward path as a find.
function answerLetter(p, word, picked, now=Date.now()) {
  const letter=p.letters[word];
  if(letter?.outcome!=='open' || p.lesson || p.cards[word] ||
     (picked!==null && !letter.options.includes(picked)) || !startLesson(p,word)) return null;
  delete letter.options;
  if(picked!==word) {
    letter.outcome=picked===null?'practice':'retry';
    p.lesson.help=true;
    return {practice:true};
  }
  letter.outcome='matched';
  p.lesson.i=word.length;
  return collect(p,now);
}
// Memory matches a word to its picture, so it needs two finds. A new or missed word gets its own
// quick check. Each sound that is due then brings back the word with that sound that has rested longest,
// so a sound she slipped on returns in a second word as well as the one she missed.
function dueWords(p, now=Date.now()) {
  const found=WORDS.filter(w=>p.cards[w]);
  if(found.length<2) return [];
  const queue=found.filter(w=>p.cards[w].due && p.cards[w].due<=now).sort((a,b)=>p.cards[a].due-p.cards[b].due);
  const forSounds=[];
  const sounds=Object.keys(p.sounds).filter(c=>p.sounds[c].due<=now).sort((a,b)=>p.sounds[a].due-p.sounds[b].due);
  for(const c of sounds) {
    if(forSounds.some(w=>soundsOf(w).includes(c))) continue;
    const word=found.filter(w=>soundsOf(w).includes(c) && !queue.includes(w) && p.cards[w].due<=now)
      .sort((a,b)=>p.cards[a].reviewed-p.cards[b].reviewed)[0];
    if(word) {queue.push(word);forSounds.push(word);}
  }
  return queue;
}
// A round starts with a word she knows well. Then come her latest slip, a word that sounds different
// from the others and the card that has waited longest.
function mixRound(p, due) {
  const [oldest,...left]=due, picks=[oldest];
  const shared=w=>{const heard=new Set(picks.flatMap(soundsOf)), own=soundsOf(w);return own.filter(c=>heard.has(c)).length/own.length;};
  const sure=w=>Math.min(...soundsOf(w).map(c=>p.sounds[c]?.box ?? 0));
  const take=(list,...ranks)=>{
    const word=list.sort((a,b)=>ranks.map(rank=>rank(a)-rank(b)).find(Boolean) || 0)[0];
    if(word) {picks.push(word);left.splice(left.indexOf(word),1);}
    return word;
  };
  const slip=take(left.filter(w=>['retry','hint'].includes(p.cards[w].lastRead)),w=>-p.cards[w].reviewed);
  const easy=take(left.filter(w=>p.cards[w].lastRead==='independent'),w=>-sure(w),shared);
  while(picks.length<4) take([...left],shared);
  return [easy,slip,...picks.filter(w=>![easy,slip,oldest].includes(w)),oldest].filter(Boolean);
}
function reviewQueue(p, now=Date.now()) {
  const due=dueWords(p,now);
  if(due.length>4) return mixRound(p,due);
  if(due.length) return due;
  const found=WORDS.filter(w=>p.cards[w]);
  return found.length<2?[]:found.sort((a,b)=>p.cards[a].reviewed-p.cards[b].reviewed).slice(0,4);
}
// The other pictures come from her album. Words that start the same or share letters in place
// are chosen first, so the first letter alone cannot settle it.
function pictureChoices(p, word, random=Math.random) {
  const target=soundsOf(word);
  const alike=w=>(soundsOf(w)[0]===target[0]?2:0)+soundsOf(w).filter((c,i)=>c===target[i]).length+random()*.9;
  const picks=[word,...WORDS.filter(w=>w!==word && p.cards[w]).map(w=>[alike(w),w]).sort((a,b)=>b[0]-a[0]).slice(0,2).map(x=>x[1])];
  for(let j=picks.length-1;j>0;j--){const k=Math.floor(random()*(j+1));[picks[j],picks[k]]=[picks[k],picks[j]];}
  return picks;
}
// The first picture she taps decides the schedule. A wrong picture points at the sounds that differ,
// and so does asking the shelf for a sound. An unaided read lets each sound that was due rest longer.
// Align unequal-length answers so an extra sound does not mark every following sound as a slip.
function missedSounds(a,b) {
  const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i+j));
  for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++)
    d[i][j]=Math.min(d[i-1][j-1]+Number(a[i-1]!==b[j-1]),d[i-1][j]+1,d[i][j-1]+1);
  const missed=[];
  for(let i=a.length,j=b.length;i||j;) {
    if(i && j && d[i][j]===d[i-1][j-1]+Number(a[i-1]!==b[j-1])) {
      if(a[i-1]!==b[j-1]) missed.push(a[i-1]);
      i--;j--;
    } else if(i && d[i][j]===d[i-1][j]+1) missed.push(a[--i]);
    else j--;
  }
  return missed;
}
// One tap shows that she mixed up two words, not which sound did it. When several sounds differ,
// only the one she has practised least goes back.
function mixedUp(p, units, picked) {
  const missed=missedSounds(units,soundsOf(picked)).filter(c=>p.sounds[c]).reverse();
  return missed.sort((a,b)=>p.sounds[a].box-p.sounds[b].box || p.sounds[a].right-p.sounds[b].right).slice(0,1);
}
function recordRead(p, word, {picked=word, asked=[], heard=false}={}, now=Date.now()) {
  const card=p.cards[word];
  if(!card) return false;
  const units=soundsOf(word), hints=typeof asked==='string'?[asked]:asked;
  const missed=new Set(mixedUp(p,units,picked));
  const helped=new Set(hints.filter(c=>units.includes(c)));
  const unaided=picked===word && !helped.size && !heard;
  for(const c of new Set(units)) {
    const s=p.sounds[c];
    if(!s) continue;
    if(missed.has(c) || helped.has(c)) {
      s.box=0; s.due=now+SOON; s.seen=now;
      if(missed.has(c)) s.wrong++; else s.hinted++;
    }
    else if(unaided) {
      if(s.due<=now) {s.due=now+GAPS[s.box]*DAY; s.box=Math.min(4,s.box+1);}
      s.right++; s.seen=now;
    }
  }
  card.due=unaided?0:now+SOON;
  if(!card.firstMatch) {
    // Before letters existed we still kept the most recent independent match.
    if(card.lastRead==='independent' && card.reviewed) card.firstMatch=card.reviewed;
    else if(unaided) card.firstMatch=now;
  }
  card.lastRead=picked!==word?'retry':unaided?'independent':'hint';
  card.reviews++; card.reviewed=now; card.assisted=!unaided;
  p.stars+=starsFor(card);
  return unaided;
}
// Reading a card by herself earns two stars, and with a hint one. A wrong picture earns none until the card
// comes back at the end of the round, so guessing never pays better than reading.
const starsFor=card=>({independent:2,hint:1,retry:0})[card.lastRead];
// The second look at a card she missed. The schedule keeps her first answer.
function readAgain(p, word, picked) {
  if(!p.cards[word] || picked!==word) return 0;
  p.stars++;
  return 1;
}
// A new find and a finished memory round each count as a task. Her first task earns a choice of two things
// to add to her show, and every second task after that earns another.
function finishTask(p) {p.show.tasks=Math.min(999999,p.show.tasks+1);}
// The first two things in the list that she has not added and that are open to her.
// The one she leaves is offered again next time, beside something new.
function showChoices(p) {
  const has=id=>p.show.picks.includes(id), finds=Object.keys(p.cards).length;
  return SHOW.filter(s=>!has(s.id) && (!s.after || has(s.after)) && (!s.any || s.any.some(has)) &&
    (!s.word || p.cards[s.word]) && finds>=(s.finds || 0)).slice(0,2).map(s=>s.id);
}
function showDue(p) {return p.show.tasks>=1+2*p.show.picks.length && showChoices(p).length>0;}
function addToShow(p, id) {
  if(!showDue(p) || !showChoices(p).includes(id)) return false;
  p.show.picks=SHOW.map(s=>s.id).filter(x=>x===id || p.show.picks.includes(x));
  return true;
}
// Combines another copy of the album into this one, as when two tablets have both been played on.
// For each word and each sound, the copy that was used most recently wins.
function mergeAlbum(p, other) {
  const wasEmpty=!Object.keys(p.cards).length;
  for(const w of WORDS) {
    if(other.letters[w]) p.letters[w]=mergeLetter(p.letters[w],other.letters[w]);
    const theirs=other.cards[w], ours=p.cards[w];
    if(!theirs) continue;
    if(other.packs[w]) p.packs[w]=mergePack(p.packs[w],other.packs[w]);
    if(!ours || Math.max(theirs.found,theirs.reviewed)>Math.max(ours.found,ours.reviewed)) p.cards[w]={...theirs};
    const first=Math.min(ours?.firstMatch || Infinity,theirs.firstMatch || Infinity);
    if(Number.isFinite(first)) p.cards[w].firstMatch=first;
  }
  for(const c of CLASS_SOUNDS) {
    const theirs=other.sounds[c], ours=p.sounds[c];
    if(theirs && (!ours || theirs.seen>ours.seen)) p.sounds[c]=theirs;
  }
  for(const [id,pages] of Object.entries(other.stories)) p.stories[id]=Math.max(p.stories[id]||0,pages);
  p.stars=Math.max(p.stars,other.stars,Object.keys(p.cards).length*5);
  // Her show keeps everything added on either tablet.
  p.show.picks=SHOW.map(s=>s.id).filter(id=>p.show.picks.includes(id) || other.show.picks.includes(id));
  p.show.tasks=Math.max(p.show.tasks,other.show.tasks);
  mergeBook(p,other.book);
  const settings=wasEmpty && Object.keys(other.cards).length?other.settings:p.settings;
  p.badges=p.badges.map((rank,i)=>Math.max(rank,other.badges[i]));
  awardBadges({...p,settings});
  // A tablet with no finds yet takes the other album's settings and scene, but keeps a word she has started.
  if(settings===other.settings) {p.settings=settings;p.scene=other.scene;p.lesson ||= other.lesson;}
  return p;
}
// The copy that is saved online. Loading it first puts the words and sounds in a set order, so two tablets
// holding the same album pack the same copy. It has to fit in one document, so heavy scribbles are thinned,
// a little more each pass, until it does.
function packAlbum(p, limit=900000) {
  const album=normalise(JSON.parse(JSON.stringify(p)));
  let json=JSON.stringify(album);
  for(let step=2;json.length>limit && step<=1024;step*=2) {
    json=JSON.stringify(album,(key,v)=>Array.isArray(v) && typeof v[0]?.[0]==='number'?v.filter((_,i)=>i%step===0 || i===v.length-1):v);
  }
  // With hundreds of very full cards, even two points per stroke can exceed the
  // cloud document. Keep sample strokes on each letter, leaving the local inks intact.
  for(let step=2;json.length>limit && step<=64;step*=2) {
    json=JSON.stringify(album,(key,v)=>key==='ink'?v.map(lines=>lines.filter((_,i)=>i%step===0)
      .map(line=>line.length>1?[line[0],line.at(-1)]:line)):v);
  }
  return json;
}
function swapPairs(p) {
  const found=Object.keys(p.cards);
  return found.flatMap((a,i)=>found.slice(i+1).filter(b=>{
    const aa=unitsOf(a),bb=unitsOf(b);
    return aa.length===bb.length && aa.filter((u,j)=>u.id!==bb[j].id || u.letters!==bb[j].letters).length===1 &&
      aa.some((u,j)=>SOUNDS[u.id].ipa!==SOUNDS[bb[j].id].ipa);
  }).map(b=>[a,b]));
}
function pathData(points) {
  if(!points.length) return '';
  const path='M'+points.map(p=>p.join(' ')).join(' L');
  return points.length===1?path+' l0.05 0':path;
}
export {WORDS, TALES, STAGES, ENTRIES, unitsOf, soundsOf, ALPHABET, CLASS_SOUNDS, KEY, DAY, SHOW, SHOW_GROUPS, clamp, newProfile, normalise, stageProgress, availableWords, findNext, getLevel, startLesson, letterReady, collect, answerLetter, dueWords, reviewQueue, pictureChoices, recordRead, starsFor, readAgain, finishTask, showChoices, showDue, addToShow, mergeAlbum, packAlbum, swapPairs, pathData};
