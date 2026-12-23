import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {ENTRIES,WORDS,findNext,mergeAlbum,newProfile,normalise,packAlbum,startLesson} from '../dist/game.js';
import {FRAMES,addPage,commonWords,nextPage,padWidth,pageDue,pagePicture,sentenceParts} from '../dist/my-book.js';
import {EARLIER_FINDS,albumOf,find} from './sample-album.mjs';

const ink=[[[4,60],[50,90]]];
const finish=(p,turn=0,when=1e12)=>{
  const plan=nextPage(p);
  return addPage(p,plan,plan.options.map((words,i)=>words[(turn+i)%words.length]),plan.write?ink:[],when);
};

test('her first page comes after the second find, and another after every second task',()=>{
  const p=newProfile();
  find(p,findNext(p));
  assert.equal(pageDue(p),false);
  find(p,findNext(p));
  assert.equal(pageDue(p),true);
  assert(finish(p));
  assert.equal(pageDue(p),false);
  find(p,findNext(p));assert.equal(pageDue(p),false);
  find(p,findNext(p));assert.equal(pageDue(p),true);
  // Pages she skips wait. They do not pile up.
  for(let i=0;i<6;i++) find(p,findNext(p));
  finish(p);
  assert.equal(pageDue(p),false);
});
test('every gap offers two or three different finds, and only her finds',()=>{
  const p=newProfile(), used=new Set();
  let pages=0;
  for(let w;(w=findNext(p));) {
    find(p,w,1e12+Object.keys(p.cards).length);
    if(!pageDue(p)) continue;
    const plan=nextPage(p), all=plan.options.flat();
    assert.equal(new Set(all).size,all.length);
    assert(plan.options.every(words=>words.length>=2 && words.length<=3));
    assert(all.every(word=>p.cards[word]));
    const page=finish(p,pages++,2e12+pages);
    page.words.forEach(word=>used.add(word));
    const line=sentenceParts(FRAMES.find(f=>f.id===page.id),page.words).map(part=>part.word).join(' ');
    assert.doesNotMatch(line,/\ba [aeiou]/,line);
  }
  assert(pages>=190 && used.size>=120,pages+' pages, '+used.size+' words');
  assert(FRAMES.every(frame=>p.book.pages.some(page=>page.id===frame.id)),'she meets every sentence');
});
test('every common word is recorded, and each new sentence brings only a few new ones',()=>{
  const seen=new Set();
  for(const frame of FRAMES) {
    const words=commonWords(frame);
    for(const word of words) assert(existsSync(new URL('../dist/assets/audio/words/'+word+'.mp3',import.meta.url)),word);
    const fresh=words.filter(word=>word.length>1 && !seen.has(word));
    fresh.forEach(word=>seen.add(word));
    assert(fresh.length<=3,frame.line+' '+fresh);
    assert.equal(frame.slots.length,frame.line.split('*').length-1);
  }
});
test('a page needs her writing and one of the offered words',()=>{
  const p=albumOf(EARLIER_FINDS), plan=nextPage(p), words=plan.options.map(o=>o[0]);
  assert.equal(addPage(p,plan,words,[]),null);
  assert.equal(addPage(p,plan,words.map(()=>'strawberry'),ink),null);
  assert.equal(p.book.pages.length,0);
  const page=addPage(p,plan,words,ink);
  assert.deepEqual(p.book.hand[plan.write].lines,ink);
  assert.notEqual(nextPage(p).write,plan.write,'each word is written once');
  assert(pagePicture(page).art.every(([word])=>ENTRIES.has(word)));
});
test('pages and handwriting survive saving, old albums and two tablets in either order',()=>{
  const a=albumOf(EARLIER_FINDS), old=structuredClone(a);
  delete old.book;
  assert.equal(pageDue(normalise(old)),true,'an album from before the book can start one straight away');
  finish(a,0,1e12);
  const b=normalise(structuredClone(a));
  b.show.tasks+=2;finish(b,1,1e12+5);
  a.show.tasks+=2;finish(a,2,1e12+9);
  const ab=mergeAlbum(normalise(structuredClone(a)),normalise(b)), ba=mergeAlbum(normalise(structuredClone(b)),normalise(a));
  assert.equal(packAlbum(ab),packAlbum(ba));
  assert.deepEqual(ab.book.pages.map(page=>page.at),[1e12,1e12+5,1e12+9]);
  assert.deepEqual(normalise(JSON.parse(packAlbum(ab))).book,ab.book);
  const broken=structuredClone(ab);
  broken.book.pages.push({id:'see',words:['zoo'],at:5},{id:'nope',words:['cat'],at:6},null);
  broken.book.hand.can={at:1,lines:[[[1e9,-4],['x',2]]]};broken.book.next=1e9;
  const fixed=normalise(broken).book;
  assert.equal(fixed.pages.length,3);
  assert.deepEqual(fixed.hand.can.lines,[[[padWidth('can'),0]]]);
  assert(fixed.next<=broken.show.tasks+2);
});
test('a full book of heavy scribbles still fits the saved copy',()=>{
  const p=newProfile(), scribble=Array.from({length:60},(_,i)=>Array.from({length:900},(_,j)=>[(i*37+j*13)%190,(i*11+j*7)%138]));
  let at=1e12;
  for(let w;(w=findNext(p));) {
    startLesson(p,w);p.lesson.i=w.length;find(p,w,at+=1000);
    if(!pageDue(p)) continue;
    const plan=nextPage(p);addPage(p,plan,plan.options.map(o=>o[0]),plan.write?scribble:[],at);
  }
  assert(packAlbum(p).length<=900000);
  assert.equal(normalise(JSON.parse(packAlbum(p))).book.pages.length,p.book.pages.length);
  assert.equal(Object.keys(p.cards).length,WORDS.length);
});
