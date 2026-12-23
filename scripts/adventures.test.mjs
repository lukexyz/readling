import test from 'node:test';
import assert from 'node:assert/strict';
import {DAY, availableWords, findNext, startLesson, collect, recordRead, newProfile, normalise,
  answerLetter, mergeAlbum, packAlbum, ENTRIES, WORDS} from '../dist/game.js';
import {bookmark, books, nextDiscovery, nextStory, openLetter, planLetter, readableBooks, setReadAloud, sharedWords, storyWords} from '../dist/adventures.js';
import {EARLIER_FINDS, albumOf} from './sample-album.mjs';

const noon = new Date(2026,5,5,12).getTime();
function discover(p,word) {
  assert.ok(startLesson(p,word),word);
  p.lesson.i=word.length;
  return collect(p,noon);
}
const toStageSeven=()=>albumOf(EARLIER_FINDS,{when:noon});
const offer = p => planLetter(p,availableWords(p));
function readyAlbum() {
  const p=toStageSeven();
  recordRead(p,'coat',{},noon+DAY);
  recordRead(p,'boat',{},noon+2*DAY);
  return p;
}

test('the newest compounds wait until their parts are known, and stage buttons follow the album',()=>{
  const p=newProfile(), path=[];
  for(let w;(w=findNext(p));) {
    if(path.length===60) for(const stage of [2,3]) {
      const left=availableWords(p,stage).filter(w=>!p.cards[w]);
      assert.equal(findNext(p,stage),left.find(w=>!ENTRIES.get(w).bonus) || left[0]);
    }
    path.push(w);discover(p,w);
  }
  for(const word of ['rain','coat']) assert(path.indexOf(word)<path.indexOf('raincoat'));
  const restricted=newProfile();
  restricted.settings.sounds=restricted.settings.sounds.filter(c=>c!=='oa');
  for(let i=0;i<150;i++) discover(restricted,findNext(restricted));
  assert(!restricted.cards.coat && !restricted.cards.boat);
});

test('a later reader gets earlier stories and the missing word without resetting the album',()=>{
  const raw=newProfile();
  let at=noon;
  while(readableBooks(raw).length<books.length) {const w=findNext(raw);startLesson(raw,w);raw.lesson.i=w.length;collect(raw,at+=1000);}
  delete raw.stories;
  delete raw.cards.goat;
  // Her latest story opened more than ten finds ago, so the word it still needs comes first.
  for(const word in raw.cards) raw.cards[word].found=noon+Object.keys(raw.cards).indexOf(word);
  for(const book of books) for(const page of book.pages) for(const word of storyWords(page.line)) if(raw.cards[word]) raw.cards[word].found=noon-1;
  const p=normalise(raw), stars=p.stars;
  const cat=nextStory(p);
  assert.equal(cat.id,'cat');
  assert.equal(findNext(p),'goat');
  assert.equal(bookmark(p,cat,1),false);
  assert.equal(bookmark(p,cat,0),true);
  const other=normalise(JSON.parse(packAlbum(p)));
  assert.deepEqual(other.stories,{cat:1});
  assert.equal(bookmark(other,cat,0),false);
  assert.equal(bookmark(other,cat,1),true);
  mergeAlbum(p,other);
  mergeAlbum(p,normalise(raw));
  assert.equal(nextStory(p).id,'pot');
  assert.equal(p.stars,stars);
  discover(p,findNext(p));
  assert.equal(nextStory(p,'goat').id,'goat');
  assert.deepEqual(normalise({...p,stories:{cat:-1,unknown:2,goat:3}}).stories,{});
});

test('a simpler word can isolate one new spelling, even when the same letters made a different sound',()=>{
  const p=newProfile();
  for(const word of ['starfish','cat','bat','king','moon']) p.cards[word]={};
  assert.equal(nextDiscovery(p,['bookcase','book'],'bookcase'),'book');
  assert.equal(nextDiscovery(p,['bookcase'],'bookcase'),'bookcase');
  p.cards.book={};
  assert.equal(nextDiscovery(p,['bookcase','cake'],'bookcase'),'bookcase');
});

test('a started lesson waits while the next find is worked out',()=>{
  const p=toStageSeven();
  startLesson(p,'cart') || startLesson(p,findNext(p));
  const word=p.lesson.word;
  p.lesson.i=2;
  findNext(p);
  assert.equal(offer(p),null);
  assert.deepEqual([p.lesson.word,p.lesson.i],[word,2]);
});

test('a familiar short o offers mop among two unfamiliar m pictures',()=>{
  const p=toStageSeven();
  recordRead(p,'dog',{},noon+DAY);
  recordRead(p,'log',{},noon+2*DAY);
  assert.deepEqual(offer(p),{word:'mop',options:['mop','map','mug']});
});

test('post needs the same pattern in different independently matched words on separate days',()=>{
  const p=toStageSeven();
  assert.equal(offer(p),null);
  recordRead(p,'boat',{},noon+DAY);
  recordRead(p,'coat',{},noon+DAY+1000);
  assert.equal(offer(p),null);
  recordRead(p,'coat',{heard:true},noon+2*DAY);
  assert.equal(offer(p),null);
  recordRead(p,'boat',{},noon+2*DAY+1000);
  assert.equal(offer(p),null);
  recordRead(p,'coat',{},noon+2*DAY+2000);
  const letter=offer(p);
  assert.equal(letter.word,'goat');
  assert.equal(new Set(letter.options).size,3);
  assert.ok(letter.options.every(w=>!p.cards[w] && availableWords(p).includes(w)));
  p.settings.sounds=p.settings.sounds.filter(c=>c!=='oa');
  assert.equal(offer(p),null);
});

test('a sealed match earns one find without crediting a Memory answer, and opens the goat book',()=>{
  const p=readyAlbum(), original=p.stars, tasks=p.show.tasks;
  const ready=readableBooks(p);
  assert.equal(ready[0].id,'cat');
  assert(!ready.some(b=>b.id==='goat'));
  assert(openLetter(p,offer(p)));
  const saved=normalise(JSON.parse(packAlbum(p)));
  assert.deepEqual(saved.letters,p.letters);
  assert.equal(answerLetter(saved,'goat','cat'),null);
  assert.equal(answerLetter(saved,'goat','goat').fresh,true);
  assert.equal(answerLetter(saved,'goat','goat'),null);
  assert.equal(saved.stars,original+5);
  assert.equal(saved.show.tasks,tasks+1);
  assert.equal(saved.cards.goat.reviews,0);
  assert.equal(saved.letters.goat.outcome,'matched');
  assert.deepEqual(readableBooks(saved).map(b=>b.id),[...ready.map(b=>b.id),'goat']);
  assert.equal(offer(saved).word,'toad');
});

test('choosing help or a different picture folds into the same lesson with no early reward',()=>{
  for(const help of [true,false]) {
    const p=readyAlbum(), plan=offer(p), original=p.stars;
    openLetter(p,plan);
    const picked=help?null:plan.options.find(w=>w!==plan.word);
    assert.deepEqual(answerLetter(p,plan.word,picked),{practice:true});
    assert.equal(p.stars,original);
    assert.equal(p.letters.goat.outcome,help?'practice':'retry');
    assert.equal(p.lesson.word,plan.word);
    assert(p.lesson.help);
    const saved=normalise(JSON.parse(packAlbum(p)));
    assert.equal(saved.lesson.i,0);
    saved.lesson.i=plan.word.length;
    collect(saved);
    assert.equal(saved.stars,original+5);
    assert.equal(answerLetter(saved,plan.word,plan.word),null);
  }
});

test('confirmation, first matches and completed letters survive old albums and repeated two-way sync',()=>{
  const a=readyAlbum(), old=structuredClone(a);
  delete old.letters;
  delete old.cards.coat.firstMatch;
  assert.equal(offer(normalise(old)).word,'goat');
  openLetter(a,offer(a));
  const b=structuredClone(a);
  answerLetter(b,'goat','goat');
  b.letters.goat.confirmed=Date.now();
  recordRead(b,'coat',{},noon+4*DAY);
  const left=mergeAlbum(structuredClone(a),b),right=mergeAlbum(structuredClone(b),a);
  assert.equal(packAlbum(left),packAlbum(right));
  assert.equal(packAlbum(mergeAlbum(left,b)),packAlbum(right));
  assert.equal(left.cards.coat.firstMatch,noon+DAY);
  assert.equal(left.letters.goat.confirmed,b.letters.goat.confirmed);
  assert.equal(left.letters.goat.outcome,'matched');
  setReadAloud(left.letters.goat,false,b.letters.goat.confirmed+1);
  const saved=normalise(JSON.parse(packAlbum(left)));
  assert.equal(mergeAlbum(saved,b).letters.goat.confirmed,undefined);
  assert.equal(mergeAlbum(b,saved).letters.goat.confirmed,undefined);
  const broken=structuredClone(a);
  broken.letters.goat.options[0]='unknown';
  assert.deepEqual(normalise(broken).letters,{});
});

test('all content words in both pages are required, including the changed one',()=>{
  for(const book of books) {
    const required=new Set(book.pages.flatMap(page=>storyWords(page.line)).filter(w=>!sharedWords.has(w)));
    assert.ok([...required].every(w=>WORDS.includes(w)));
    const p=newProfile();
    for(const word of required) {
      assert(!readableBooks(p).includes(book));
      p.cards[word]={};
    }
    assert(readableBooks(p).includes(book));
  }
});

test('stories open from the second word, then keep arriving all the way through the woods',()=>{
  const p=newProfile(), opened=[];
  let at=noon;
  for(let w;(w=findNext(p));) {
    startLesson(p,w);p.lesson.i=w.length;collect(p,at+=1000);
    while(opened.length<readableBooks(p).length) opened.push(Object.keys(p.cards).length);
  }
  assert.equal(opened.length,books.length);
  assert.deepEqual(opened.slice(0,3),[2,6,10]);
  assert(opened.every((n,i)=>!i || n-opened[i-1]<=45),opened.join());
  assert(opened.at(-1)>250,'some are left for the later stages');
  assert.equal(new Set(books.map(b=>b.id)).size,books.length);
  const early=normalise({version:1,cards:{cat:{found:1},hat:{found:2}},stars:550});
  assert.deepEqual(readableBooks(early).map(b=>b.id),['cat']);
});

test('spotting one word in a story is not enough to answer its question',()=>{
  const asked=books.flatMap(b=>b.pages).filter(page=>page.ask), nouns=page=>storyWords(page.line).filter(w=>page.choices.includes(w));
  const named=asked.filter(page=>nouns(page).length>1);
  assert.ok(named.length>=asked.length*.75,`${named.length} of ${asked.length} sentences name a wrong picture too`);
  const first=named.filter(page=>nouns(page)[0]===page.answer).length;
  assert.ok(first>named.length*.3 && first<named.length*.7,`the first picture named is right in ${first} of ${named.length}`);
  // The question alone must not rule out both of the wrong pictures.
  for(const page of asked) assert.ok(page.choices.some(w=>w!==page.answer && !storyWords(page.ask).includes(w)),page.line);
  const place=[0,1,2].map(i=>asked.filter(page=>page.choices[i]===page.answer).length);
  assert.ok(Math.min(...place)>=asked.length*.2,`the right picture sits in every place: ${place}`);
});

test('a book always has a valid picture answer and keeps both page marks across reloads',()=>{
  const p=newProfile();
  for(let w;(w=findNext(p));) discover(p,w);
  const stars=p.stars;
  for(const b of books) {
    assert.equal(nextStory(p),b);
    for(const [i,page] of b.pages.entries()) {
      if(page.ask) {
        assert.equal(new Set(page.choices).size,3);
        assert.ok(page.choices.includes(page.answer));
        assert.ok(page.choices.every(w=>WORDS.includes(w)));
        assert.ok(page.picture.art.every(([w])=>WORDS.includes(w)));
        assert.ok(storyWords(page.line).includes(page.answer));
      }
      assert.equal(bookmark(p,b,i),true);
    }
  }
  const again=normalise(JSON.parse(packAlbum(p)));
  assert.equal(nextStory(again),undefined);
  assert.deepEqual(again.stories,p.stories);
  assert.equal(again.stars,stars);
});
