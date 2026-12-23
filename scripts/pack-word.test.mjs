import test from 'node:test';
import assert from 'node:assert/strict';
import {WORDS,newProfile,normalise,mergeAlbum,packAlbum,recordRead,unitsOf} from '../dist/game.js';
import {SOUNDS} from '../dist/phonics.js';
import {canPack,packRound,packTray,packable,recordPack,wordFrom,wrongPockets} from '../dist/pack-word.js';
import {EARLIER_FINDS,albumOf} from './sample-album.mjs';

const START=1e12, MIN=60000, DAY=86400000;
function readers(words=EARLIER_FINDS) {
  const p=albumOf(words,{open:9,when:START});
  for(const w of words) recordRead(p,w,{},START+3*MIN);
  return p;
}
const seeded=n=>()=>(n=(n*16807)%2147483647)/2147483647;
const tilesFor=(word,tiles)=>unitsOf(word).map(u=>tiles.find(t=>t.id===u.id && t.letters===u.letters));

test('she only packs words she has read by herself, short ones first',()=>{
  const p=albumOf(EARLIER_FINDS,{when:START});
  assert.equal(canPack(p),false,'found but never read alone');
  recordRead(p,'cat',{picked:'hat'},START+MIN);recordRead(p,'hat',{heard:true},START+MIN);
  assert.deepEqual(packable(p),[]);
  const reader=readers();
  assert.ok(packable(reader).includes('ship'));
  assert.ok(packable(reader).every(w=>unitsOf(w).length<=3));
  assert.ok(!packable(reader).includes('cake'),'a split spelling does not fit one pocket');
  for(const w of ['cat','dog','sun','pig']) recordPack(reader,w,unitsOf(w),START+DAY);
  assert.ok(packable(reader).includes('frog') && !packable(reader).includes('stamp'),'four good packs bring four sounds');
  for(const w of ['ship','fish','duck','hen','mat','log']) recordPack(reader,w,unitsOf(w),START+DAY);
  assert.ok(packable(reader).includes('stamp'));
});

test('every tray holds the word, has one right answer and never shows it in order',()=>{
  const all=WORDS.filter(w=>unitsOf(w).every(u=>!u.letters.includes('_')) && unitsOf(w).length>1 && unitsOf(w).length<7);
  const p=readers(WORDS);
  for(const [n,word] of all.entries()) {
    const tiles=packTray(p,word,seeded(n+1)), units=unitsOf(word), extras=tiles.filter(t=>t.extra);
    assert.equal(tiles.length,units.length+2,word);
    assert.deepEqual(wrongPockets(word,tilesFor(word,tiles)),[],word);
    const said=new Set(units.map(u=>SOUNDS[u.id].ipa));
    for(const t of extras) assert.ok(!said.has(SOUNDS[t.id].ipa) && !units.some(u=>u.letters===t.letters),word+': '+t.letters);
    assert.notEqual(SOUNDS[extras[0].id].ipa,SOUNDS[extras[1].id].ipa);
    assert.ok(!units.every((u,i)=>tiles[i].letters===u.letters),word+' is already in order');
  }
});

test('ship is offered with a sound that makes another word she has found',()=>{
  const p=readers(), extras=new Set();
  for(let n=1;n<30;n++) for(const t of packTray(p,'ship',seeded(n))) if(t.extra) extras.add(t.letters);
  assert.ok(extras.has('ch'),[...extras].join());
  const built=[{id:'ch',letters:'ch'},{id:'i',letters:'i'},{id:'p',letters:'p'}];
  assert.equal(wordFrom(built),'chip');
  assert.deepEqual(wrongPockets('ship',built),[0]);
  assert.equal(wordFrom([built[0],built[2],built[1]]),'');
});

test('no tray can spell something rude',()=>{
  const p=readers(WORDS);
  for(let n=1;n<60;n++) for(const word of ['duck','ship','dish','sock','clock','chick','fish','pot']) {
    const has=packTray(p,word,seeded(n)).map(t=>t.letters);
    if(word==='duck') assert.ok(!has.includes('f'));
    if(word==='ship' || word==='dish') assert.ok(!has.includes('t'));
    if(word==='sock' || word==='clock') assert.ok(word==='clock' || !has.includes('c'));
  }
});

test('her first try is kept apart from Memory, and the next round brings it back',()=>{
  const p=readers(), cards=JSON.stringify(p.cards), sounds=JSON.stringify(p.sounds), stars=p.stars, now=START+DAY;
  assert.equal(recordPack(p,'ship',[{id:'ch',letters:'ch'},...unitsOf('ship').slice(1)],now),false);
  assert.deepEqual(p.packs.ship,{tries:1,right:0,at:now,built:'ch i p'});
  assert.equal(p.stars,stars);
  assert.equal(recordPack(p,'cat',unitsOf('cat'),now),true);
  assert.equal(p.stars,stars+2);
  assert.equal(JSON.stringify(p.cards),cards);assert.equal(JSON.stringify(p.sounds),sounds);
  assert.ok(!packRound(p,now+MIN).includes('ship'),'not straight away');
  const round=packRound(p,now+3*MIN);
  assert.equal(round.length,3);assert.equal(new Set(round).size,3);
  assert.equal(round[1],'ship','after a word she can manage');
  assert.equal(round[2],'cat','with one she packed before');
});

test('what she packed survives a reload and joins another tablet',()=>{
  const a=readers(), b=readers();
  recordPack(a,'ship',unitsOf('ship'),START+DAY);
  recordPack(b,'ship',[{id:'ch',letters:'ch'},...unitsOf('ship').slice(1)],START+2*DAY);
  recordPack(b,'sun',unitsOf('sun'),START+DAY);
  assert.deepEqual(normalise(JSON.parse(packAlbum(a))).packs,a.packs);
  for(const [x,y] of [[a,b],[b,a]]) {
    const both=mergeAlbum(normalise(JSON.parse(packAlbum(x))),normalise(JSON.parse(packAlbum(y))));
    assert.deepEqual(both.packs.ship,{tries:1,right:1,at:START+2*DAY,built:'ch i p'});
    assert.equal(both.packs.sun.right,1);
  }
  const odd=normalise({...JSON.parse(packAlbum(a)),packs:{ship:{tries:2,right:9,at:5,built:'<b>x</b>'},zzz:{tries:1,at:1},sun:{tries:0,at:3}}});
  assert.deepEqual(odd.packs,{ship:{tries:2,right:2,at:5}});
  assert.deepEqual(newProfile().packs,{});
});
