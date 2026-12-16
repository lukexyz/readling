import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {RANGES,answerChoices,blankAlbum,checkAnswer,importNumberAlbum,keepFind,marketRound,meadowProgress,promptFor,readAlbum,trackNumbers} from '../dist/numberling/numbers.js';
import {MARKET_LINES,ORDERS,chooseStall,makeOrder,marketOrder,nextOrder,orderKey,orderPrompt,readMarket,stampStall} from '../dist/numberling/market.js';

function finish(album,r,now=100) {
  r.before=false;
  const t=r.task;
  if(r.game==='picnic') {r.left=Math.ceil(t.n/2);r.right=t.n-r.left;}
  else if(r.game==='lanterns') r.guess=t.n-t.visible;
  else r.guess=t.countHops?Math.abs(t.n-t.start):t.n;
  assert(checkAnswer(r));
  const m=album.market[album.range];
  assert(stampStall(m,r.market));assert(keepFind(album,r,now));
  assert(!stampStall(m,r.market));assert.equal(keepFind(album,r,now),null);
}

test('every order can start at either stall, survive reload, and earn both jobs once in every range',()=>{
  for(const range of RANGES) for(const choice of [0,1]) {
    let a=blankAlbum();a.range=range;
    for(let i=0;i<ORDERS.length;i++) {
      const m=a.market[range],o=marketOrder(m,range);
      assert.equal(m.filled,i);assert.equal(m.phase,'choose');
      assert.equal(o.index,i);assert(o.part>=0 && o.part+o.change<=range);
      assert(chooseStall(m,range,o.stalls[choice]));assert(!chooseStall(m,range,o.stalls[1-choice]));
      const first=marketRound(a);
      assert.equal(first.game,o.stalls[choice]);
      finish(a,first,i*2+1);
      a=readAlbum(a);
      const second=marketRound(a);
      assert.equal(second.game,o.stalls[1-choice]);assert.deepEqual(second.market.order,first.market.order);
      if(second.game==='stones') assert(trackNumbers(second.task.start,second.task.n,range).includes(second.task.n));
      finish(a,second,i*2+2);
      const restored=readAlbum(a);
      assert.deepEqual(restored,a);assert.equal(meadowProgress(a).solved,2*(i+1));
      assert.equal(restored.market[range].phase,'receipt');assert.equal(marketOrder(restored.market[range],range).index,i);
      assert(nextOrder(restored.market[range]));a=restored;
    }
    assert.equal(a.market[range].phase,'create');assert.equal(meadowProgress(a).solved,36);
  }
});

test('the same family works as a join, a departure and a missing part in each representation',()=>{
  const a=blankAlbum(),m=a.market[10];
  chooseStall(m,10,'picnic');const first=marketRound(a);
  assert.deepEqual(first.task,{start:5,n:6});assert.equal(first.left+first.right,5);
  finish(a,first);assert.deepEqual(marketRound(a).task,{start:5,n:6});
  finish(a,marketRound(a));nextOrder(m);chooseStall(m,10,'lanterns');
  assert.deepEqual(marketRound(a).task,{n:6,visible:1});finish(a,marketRound(a));assert.deepEqual(marketRound(a).task,{start:6,n:5});
  finish(a,marketRound(a));nextOrder(m);chooseStall(m,10,'picnic');
  const missing=marketRound(a);missing.before=false;
  assert.match(promptFor('picnic',missing.task,missing).line,/How many more/);
});

test('child-created orders include zero, fit both jobs and survive an export and repeated import',()=>{
  for(const range of RANGES) for(const kind of ['join','leave']) {
    for(let start=0;start<=range;start++) for(let change=0;change<=(kind==='join'?range-start:start);change++) {
      const a=blankAlbum();a.range=range;
      const m=a.market[range];m.filled=18;m.phase='create';
      assert(makeOrder(m,range,{kind,start,change}));
      const order=marketOrder(m,range);
      assert(chooseStall(m,range,order.stalls[1]));
      const r=marketRound(a);
      if(r.game==='stones') assert(trackNumbers(r.task.start,r.task.n,range).includes(r.task.n));
      if(r.game==='lanterns') assert(answerChoices(r).includes(r.task.n-r.task.visible));
      finish(a,r);finish(a,marketRound(a));assert.equal(m.filled,19);
      assert.deepEqual(marketOrder(readAlbum(a).market[range],range),marketOrder(m,range));
      const file={game:'numberling',album:a}, moved=importNumberAlbum(blankAlbum(),file);
      assert.deepEqual(moved,a);assert.deepEqual(importNumberAlbum(moved,file),a);
      nextOrder(m);assert.equal(m.phase,'create');
    }
  }
});

test('older albums start at the market entrance and an earlier backup cannot undo a stamped job',()=>{
  const a=readAlbum({version:1,range:20,plays:{picnic:3},skills:{'picnic-5':{seen:10}}});
  const baseline=meadowProgress(a);
  assert.equal(baseline.stars,7);assert.equal(a.market[20].phase,'choose');
  chooseStall(a.market[20],20,'stones');
  const old={game:'numberling',album:structuredClone(a)};
  finish(a,marketRound(a));
  const merged=importNumberAlbum(a,old);
  assert.deepEqual(merged.market,a.market);
  assert.equal(meadowProgress(merged).stars,meadowProgress(a).stars);
  assert.deepEqual(merged.market[5],blankAlbum().market[5]);
  assert.equal(readMarket({filled:1,first:'unavailable',phase:'serve'},10).phase,'choose');
  assert.equal(readMarket({filled:18,phase:'serve',first:'stones',custom:{kind:'join',start:10,change:11}},10).phase,'create');
  const stale=marketRound(a);a.market[20].first='picnic';assert(!stampStall(a.market[20],stale.market));
  assert.notEqual(orderKey(a.market[20]),stale.market.key);
});

test('each market speech sequence uses complete, bundled Ana Rita clips, including a custom order',()=>{
  const dir=new URL('../dist/numberling/voice/',import.meta.url);
  const extras=readdirSync(new URL('market/',dir)).sort();
  assert.deepEqual(extras,Object.keys(MARKET_LINES).map(k=>k+'.mp3').sort());
  const available=new Set([...extras.map(k=>'market/'+k),...readdirSync(dir)]);
  const check=p=>{
    assert(p.line && !p.line.includes('undefined'));
    for(const clip of [p.clip].flat()) assert(available.has(clip+'.mp3'),clip);
  };
  for(const file of extras) assert(readFileSync(new URL('market/'+file,dir)).length>1000);
  for(const range of RANGES) for(let i=0;i<ORDERS.length;i++) {
    const a=blankAlbum();a.range=range;const m=a.market[range];m.filled=i;
    const o=marketOrder(m,range);
    for(const phase of ['choose','receipt','create']) check(orderPrompt(o,phase));
    for(const game of o.stalls){
      m.first=game;m.phase='serve';const r=marketRound(a);
      for(const phase of [{before:true},{before:false},{done:true}])check(promptFor(game,r.task,{...r,...phase}));
    }
  }
  const a=blankAlbum(),m=a.market[10];m.filled=18;m.phase='create';makeOrder(m,10,{start:0,change:0,kind:'join'});
  chooseStall(m,10,'picnic');const r=marketRound(a);check(promptFor('picnic',r.task,{...r,before:false}));
});
