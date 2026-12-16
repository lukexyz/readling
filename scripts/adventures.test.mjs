import test from 'node:test';
import assert from 'node:assert/strict';
import {DAY, availableWords, findNext, startLesson, collect, recordRead, newProfile, normalise,
  answerLetter, mergeAlbum, packAlbum, stageProgress, STAGES, WORDS} from '../dist/game.js';
import {bookmark, books, nextDiscovery, nextStory, openLetter, planLetter, readableBooks, setReadAloud, sharedWords, storyWords} from '../dist/adventures.js';

const noon = new Date(2026,5,5,12).getTime();
function discover(p,word) {
  assert.ok(startLesson(p,word),word);
  p.lesson.i=word.length;
  return collect(p,noon);
}
function toStageSeven() {
  const p=newProfile();
  for(let i=0;i<54;i++) discover(p,findNext(p));
  return p;
}
const offer = p => planLetter(p,availableWords(p));
function readyAlbum() {
  const p=toStageSeven();
  recordRead(p,'coat',{},noon+DAY);
  recordRead(p,'boat',{},noon+2*DAY);
  return p;
}

test('two vowel teams arrive before the compound and explicit stage buttons still follow the album',()=>{
  const p=newProfile(), path=[];
  while(path.length<108) {
    if(path.length===46) assert.equal(findNext(p,6),'seed');
    path.push(findNext(p));
    discover(p,path.at(-1));
    if(path.length===52) assert.equal(stageProgress(p)[6].open,true);
  }
  assert.equal(path[46],'rain');
  assert.equal(path[51],'coat');
  assert.equal(path[53],'boat');
  assert.equal(path[55],'goat');
  assert.equal(path.indexOf('raincoat'),107);
  const restricted=newProfile();
  restricted.settings.sounds=restricted.settings.sounds.filter(c=>c!=='oa');
  for(let i=0;i<65;i++) discover(restricted,findNext(restricted));
  assert(!restricted.cards.coat && !restricted.cards.boat);
});

test('a later reader gets earlier stories and the missing word without resetting the album',()=>{
  const raw=newProfile();
  for(let i=0;i<110;i++) discover(raw,findNext(raw));
  delete raw.stories;
  delete raw.cards.goat;
  const p=normalise(raw);
  assert.equal(p.stars,550);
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
  assert.equal(p.stars,550);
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

test('a returning album can pick up a missing pattern without losing a started lesson',()=>{
  const p=newProfile();
  for(const stage of STAGES.slice(0,7)) for(const e of stage.core.slice(0,stage.goal)) discover(p,e.word);
  assert.equal(findNext(p),'rain');
  discover(p,'car');
  startLesson(p,'cart');
  p.lesson.i=2;
  assert.equal(findNext(p),'rain');
  assert.equal(offer(p),null);
  assert.equal(p.lesson.i,2);
  assert.equal(p.lesson.word,'cart');
  assert.equal(findNext(p,8),'barn');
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

test('the early path opens a story by the second word and at least every four finds through 550 stars',()=>{
  const p=newProfile(), dates=[];
  let count=0;
  while(p.stars<550) {
    discover(p,findNext(p));
    const ready=readableBooks(p);
    if(ready.length===count) continue;
    assert.equal(ready.length,count+1);
    assert.equal(ready[count],books[count]);
    dates.push(p.stars);
    count++;
  }
  assert.deepEqual(dates.slice(0,4),[10,30,50,70]);
  assert.ok(dates.at(-1)>=530);
  assert.ok(dates.every((n,i)=>!i || n-dates[i-1]<=20));
  assert.equal(new Set(books.map(b=>b.id)).size,books.length);
  assert.equal(count,28);
  const early=normalise({version:1,cards:{cat:{found:1},hat:{found:2}},stars:550});
  assert.deepEqual(readableBooks(early).map(b=>b.id),['cat']);
});

test('a book always has a valid picture answer and keeps both page marks across reloads',()=>{
  const p=newProfile();
  for(let n=0;n<110;n++) discover(p,findNext(p));
  for(const b of books) {
    assert.equal(nextStory(p),b);
    for(const [i,page] of b.pages.entries()) {
      if(page.ask) {
        assert.equal(new Set(page.choices).size,2);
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
  assert.equal(again.stars,550);
});
