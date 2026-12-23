import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {parseCatalogue} from '../dist/catalogue.js';
import {STAGES,ENTRIES,WORDS,TALES,soundsOf,unitsOf,newProfile,normalise,stageProgress,availableWords,
  findNext,startLesson,reviewQueue,recordRead,swapPairs,packAlbum,mergeAlbum,DAY} from '../dist/game.js';
import {checkWordMedia} from './word-media.mjs';
import {EARLIER_FINDS,albumOf,find,practise} from './sample-album.mjs';

const starter='cat hat mat dog log pot sun bug cup hen pen pig'.split(' ');
const time=1e12;
function fullStarter() {
  const p=newProfile();for(const w of starter)find(p,w);return p;
}
test('a minimal new word inherits its stage; unknown TOML fields do not become game data',()=>{
  const copy=parseCatalogue(`
[[stages]]
number = 1
words = [
  {word="cat", future={version=3, values=[1,2]}},
]
[[stages]]
number = 2
words = [{word='ship', tags=['sh'], difficulty='easy', word_type='noun', theme='sea'}, {word='shop', bonus=true}]
`);
  const {word,stage,difficulty,tags,theme,word_type,bonus,future}=copy.byWord.get('cat');
  assert.deepEqual({word,stage,difficulty,tags,theme,word_type,bonus,future},
    {word:'cat',stage:1,difficulty:'normal',tags:[],theme:undefined,word_type:undefined,bonus:false,future:undefined});
  const ship=copy.byWord.get('ship');
  assert.deepEqual([ship.stage,ship.difficulty,ship.tags,ship.theme,ship.word_type,ship.bonus],[2,'easy',['sh'],'sea','noun',false]);
  assert.deepEqual(copy.stages[1].core.map(e=>e.word),['ship']);
  assert.throws(()=>parseCatalogue("[[stages]]\nnumber=1\nwords=[{word='ship'}, {word='ship'}]"),/duplicate/);
});
test('each unique word has a real picture, MP3s, and one ordered change time per sound after the first',async()=>{
  assert(WORDS.length>=360);
  assert.equal(new Set(WORDS).size,WORDS.length);
  assert.deepEqual(STAGES[0].entries.map(e=>e.word),starter);
  assert.equal(STAGES.reduce((n,s)=>n+s.entries.length,0),WORDS.length);
  const cues=await checkWordMedia();
  for(const w of WORDS) assert.deepEqual(unitsOf(w).flatMap(u=>u.positions).sort((a,b)=>a-b),[...w].map((_,i)=>i));
  assert.deepEqual(soundsOf('ship'),['sh','i','p']);
  assert.deepEqual(unitsOf('cake').map(u=>u.positions),[[0],[1,3],[2]]);
  assert.notDeepEqual(soundsOf('book').slice(1,2),soundsOf('moon').slice(1,2));
  assert(cues.lighthouse.length>4 && TALES.cat);
});
test('normal discovery reaches every word exactly once and opens each stage in turn, with bonus words last',()=>{
  const p=newProfile(),seen=[],opened=[];
  assert.deepEqual(availableWords(p),starter);
  assert.equal(startLesson(p,'ship'),false);
  for(let w;(w=findNext(p));) {
    assert(!seen.includes(w));
    if(ENTRIES.get(w).bonus) assert(availableWords(p).every(other=>p.cards[other] || ENTRIES.get(other).bonus));
    seen.push(w);practise(p);
    const stage=stageProgress(p).find(s=>s.stage.number===ENTRIES.get(w).stage);
    assert(stage.open);
    const result=find(p,w);
    if(result.unlocked) {
      assert.equal(stage.found,stage.stage.goal-1);
      assert.equal(result.badgeEarned,5,'a stage always opens beside the fifth badge');
      opened.push(result.unlocked);
    }
    assert.equal(find(p,w).unlocked,null);
  }
  assert.equal(seen.length,WORDS.length);
  assert.deepEqual(opened,STAGES.slice(1).map(s=>s.number));
  assert.equal(p.stars,5*WORDS.length);
  assert.deepEqual(Object.keys(normalise(JSON.parse(packAlbum(p))).cards),WORDS);
});
test('a stage needs three fifths of its words and most of its new sounds read on two days',()=>{
  const p=fullStarter(), [,ships,vowels]=STAGES, now=()=>stageProgress(p);
  assert.deepEqual([ships.goal,vowels.goal],[Math.ceil(ships.core.length*.6),Math.ceil(vowels.core.length*.6)]);
  assert(ships.newSounds.includes('sh') && !ships.newSounds.includes('a'));
  for(const {word} of ships.core.slice(0,ships.goal)) find(p,word);
  assert.deepEqual([now()[1].badgeRank,now()[1].reading,now()[2].open],[4,true,false]);
  assert(now()[1].sounds.needed>0);
  // One read on the day of the find and one the day after.
  for(const day of [0,1]) for(const c of ships.newSounds) {
    const word=ships.core.slice(0,ships.goal).find(e=>e.sounds.includes(c)).word;
    recordRead(p,word,{},time+(day+.01)*DAY+300000);
  }
  assert(now()[1].sounds.ready>=now()[1].sounds.needed);
  const result=find(p,ships.core[ships.goal].word);
  assert.deepEqual([result.badgeEarned,result.unlocked],[5,3]);
  // A slip later never takes a stage away.
  for(const c in p.sounds) p.sounds[c].box=0;
  assert(stageProgress(normalise(JSON.parse(packAlbum(p))))[2].open);
});
test('without any memory practice every stage still opens once its words run out',()=>{
  const p=newProfile();let last;
  for(let w;(w=findNext(p));) last=find(p,w);
  assert(last.word && stageProgress(p).every(s=>s.badgeRank===5));
});
test('an album from before the longer goals keeps every stage and badge, and its current stage keeps the shorter goal',()=>{
  const old=fullStarter();
  for(const stage of STAGES.slice(1,4)) for(const e of stage.core.slice(0,stage.number===4?5:8)) {old.badges.fill(1);find(old,e.word);}
  delete old.badges;
  const p=normalise(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(p.badges.slice(0,5),[5,5,5,3,0]);
  assert.deepEqual([stageProgress(p)[3].goal,stageProgress(p)[3].nextBadgeAt],[8,6]);
  const next=STAGES[3].core.slice(5,8).map(e=>find(p,e.word));
  assert.deepEqual(next.map(r=>r.unlocked),[null,null,5]);
  assert.equal(stageProgress(p)[4].goal,STAGES[4].goal);
});
test('two finds in three fill the earliest short stage, and the third is an easier or a harder word',()=>{
  const p=albumOf(EARLIER_FINDS), kinds=[];
  for(let i=0;i<24;i++) {
    practise(p);
    const open=stageProgress(p).filter(s=>s.open), newest=open.at(-1).stage.number;
    const short=open.find(s=>s.found<s.stage.goal)?.stage.number ?? newest;
    const w=findNext(p), stage=ENTRIES.get(w).stage;
    kinds.push(stage===short?'main':stage===newest?'stretch':'other');find(p,w,time+i+1);
  }
  assert(kinds.filter(k=>k==='main').length>=14,kinds.join());
  assert(kinds.filter(k=>k==='stretch').length>=6,kinds.join());
  // Half of her latest reads needed help, so the stretch waits.
  const recent=Object.keys(p.cards).slice(-6);
  recent.forEach((w,i)=>recordRead(p,w,i%2?{}:{heard:true},time+DAY+i));
  for(let i=0;i<6;i++) {
    const newest=stageProgress(p).filter(s=>s.open).at(-1).stage.number, w=findNext(p);
    assert(ENTRIES.get(w).stage<newest,w);find(p,w,time+DAY+100+i);
  }
});
test('a restricted v1 class stays restricted; saved cards, ink and in-progress lessons survive',()=>{
  const p=fullStarter(), ink=[[[11,12],[40,60]]];
  assert.equal(findNext(p,2,true),'shop','bonus finds are available separately as soon as a stage opens');
  p.cards.cat.ink[0]=ink;p.settings.sounds='acst';p.lesson={word:'hat',i:1,ink:[ink,[],[]],help:true};
  const restricted=normalise(p);
  assert.deepEqual(restricted.settings.sounds,['a','c','s','t']);
  assert.deepEqual(restricted.cards.cat.ink[0],ink);assert.deepEqual(restricted.lesson,p.lesson);
  assert.equal(startLesson(restricted,'hat'),true,'an owned card can always be rewritten');
  restricted.settings.sounds=['s','h','i','p'];assert(!availableWords(restricted).includes('ship'));
  restricted.settings.sounds=['sh','i','p'];assert.deepEqual(availableWords(restricted),['ship']);
  p.settings.sounds=[...new Set(starter.join(''))].sort().join('');
  assert.equal(findNext(normalise(p)),'ship','an old default album sees the next stage');
});
test('every graduation keeps the completed badges and opens the next five-piece set',async()=>{
  const p=newProfile(), art=new Set();
  for(const [index,stage] of STAGES.entries()) {
    const current=()=>stageProgress(p)[index];
    const milestones=[1,2,3,4].map(step=>Math.ceil(stage.goal*step/4));
    assert.equal(current().badgeRank,1);
    assert.equal(current().nextBadgeAt,milestones[0]);
    if(STAGES[index+1]) assert.equal(stageProgress(p)[index+1].badgeRank,0);
    for(let i=0;i<stage.goal;i++) {
      practise(p);
      const result=find(p,stage.core[i].word), rank=1+milestones.filter(n=>n<=i+1).length;
      assert.equal(current().badgeRank,rank);
      assert.equal(result.badgeEarned,milestones.includes(i+1)?rank:0);
      assert.equal(current().nextBadgeAt,milestones[rank-1] ?? null);
    }
    assert.equal(find(p,stage.core[0].word).badgeEarned,0);
    for(let rank=1;rank<=5;rank++) {
      const path=new URL('../dist/assets/badges/'+stage.badges.id+'-'+rank+'.webp',import.meta.url);
      const data=await readFile(path);
      assert.equal(data.toString('ascii',8,12),'WEBP');
      art.add(createHash('sha256').update(data).digest('hex'));
    }
  }
  assert.equal(art.size,STAGES.length*5);
  assert(stageProgress(normalise(JSON.parse(packAlbum(p)))).every(s=>s.badgeRank===5 && s.nextBadgeAt===null));
});
test('bonus finds, rewrites and memory keep the same badges; merging two tablets keeps the most earned on either',()=>{
  assert.equal(stageProgress(newProfile())[0].nextBadgeAt,3);
  const p=fullStarter(), core=STAGES[1].core.map(e=>e.word);
  assert.equal(stageProgress(p)[1].nextBadgeAt,4);
  find(p,'ship');find(p,'shop');find(p,'ship');recordRead(p,'ship');
  assert.equal(stageProgress(p)[1].badgeRank,1);
  assert.equal(stageProgress(p)[1].found,1);
  const other=fullStarter();for(const w of core.slice(1,4))find(other,w);
  const copy=mergeAlbum(normalise(p),normalise(other));
  assert.deepEqual(copy.badges.slice(0,3),[5,2,0]);
  copy.settings.sounds=[];
  assert.deepEqual(stageProgress(copy).slice(0,3).map(s=>s.badgeRank),[5,2,0]);
  other.badges[2]=1;
  assert.equal(mergeAlbum(normalise(p),normalise(other)).badges[2],1);
});
test('memory attributes a team hint to sh and aligns unequal lengths without marking a shared suffix',()=>{
  const p=fullStarter();for(const w of ['ship','shop','chip'])find(p,w);
  const prior=structuredClone(p.sounds.s), t=time+DAY;
  assert(!recordRead(p,'ship',{asked:['sh']},t));
  assert.deepEqual(p.sounds.s,prior);assert.equal(p.sounds.sh.hinted,1);
  recordRead(p,'ship',{picked:'shop'},t+1);
  assert.equal(p.sounds.i.wrong,1);assert.equal(p.sounds.sh.hinted,1);
  assert(swapPairs(p).some(pair=>pair.includes('ship') && pair.includes('chip')));
  assert(!swapPairs(p).some(pair=>pair.includes('ship') && pair.includes('pig')));
  const copy=mergeAlbum(newProfile(),normalise(p));assert.equal(copy.sounds.sh.hinted,1);
  assert(reviewQueue(copy,t+180000).every(w=>copy.cards[w]));
  // A longer choice sharing all the target sounds is still a wrong first answer.
  const long=fullStarter();while(!long.cards.stamp)find(long,findNext(long));
  assert.equal(recordRead(long,'stamp',{picked:'stump'},t),false);
  assert(!recordRead(long,'ship',{picked:'shrimp'},t));
  assert.equal(long.cards.ship.assisted,true);
});
