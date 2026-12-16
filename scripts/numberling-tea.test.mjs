import test from 'node:test';
import assert from 'node:assert/strict';
import {RANGES,blankAlbum,checkAnswer,importNumberAlbum,keepFind,meadowProgress,numberSentence,readAlbum} from '../dist/numberling/numbers.js';
import {choices,cupCount,firstTea,guests,nextTea,pipHasTwo,readTea,serveTea,teaReady,teaRound} from '../dist/numberling/tea.js';

function finish(t) {
  for(let i=0;i<t.cups.length;i++) {
    if(i===0 && pipHasTwo(t)) continue;
    if(t.cups[i]!==Number(i<guests(t))) {
      assert.equal(serveTea(t,i,pipHasTwo(t)?'pip':i>=guests(t)?'clear':'tray'),true);
    }
  }
  assert.ok(teaReady(t));
  return t;
}

test('one more for tea opens immediately in each range, including for older albums',()=>{
  const album=readAlbum({version:1,plays:{lanterns:12},range:20});
  assert.equal(album.plays.lanterns,12);
  assert.equal(album.range,20);
  for(const [limit,n] of [[5,4],[10,6],[20,11]]) {
    const t=album.tea[limit], r=teaRound(t,limit);
    assert.equal(guests(t),n);
    assert.equal(cupCount(t),n-1);
    assert.equal(keepFind(album,r),null);
    assert.equal(nextTea(t,limit,0),null);
    assert.equal(serveTea(t,0,'tray'),false);
    assert.equal(serveTea(t,n-1,'tray'),true);
    assert.equal(numberSentence(keepFind(album,r)),(n-1)+' + 1 = '+n);
    assert.equal(r.reward.stars,5);
    assert.equal(keepFind(album,r),null);
    assert.equal(keepFind(album,teaRound(t,limit)),null);
  }
  assert.equal(album.plays.picnic,3);
  assert.equal(meadowProgress(readAlbum(album)).stars,meadowProgress(album).stars);
});

test('a half-served pair resumes in the same seats and earns a single reward',()=>{
  const album=blankAlbum(), t=album.tea[10]=nextTea(finish(firstTea(10)),10,2);
  assert.deepEqual(t.cups,[1,1,1,1,1,1,0,0]);
  serveTea(t,7,'tray');
  t.helped=true;
  assert.equal(checkAnswer(teaRound(t,10)),false);
  const saved=readAlbum(JSON.parse(JSON.stringify(album)));
  const r=teaRound(saved.tea[10],10);
  assert.equal(r.helped,true);
  assert.deepEqual(r.tea.cups,[1,1,1,1,1,1,0,1]);
  assert.equal(serveTea(r.tea,7,'tray'),false);
  serveTea(r.tea,6,'tray');
  assert.equal(numberSentence(keepFind(saved,r)),'6 + 2 = 8');
  assert.equal(saved.skills['picnic-8-6'].streak,0);
  const home=nextTea(r.tea,10,-1);
  assert.equal(guests(home),7);
  assert.equal(cupCount(home),8);
  assert.equal(serveTea(home,0,'clear'),false);
  const back=teaRound(home,10);
  finish(home);
  assert.equal(numberSentence(keepFind(saved,back)),'8 − 1 = 7');
});

test('Pip with a spare cup and Pip one cup short need different actions',()=>{
  const t=nextTea(finish(firstTea(10)),10,0);
  assert.equal(cupCount(t),guests(t));
  assert.equal(checkAnswer(teaRound(t,10)),false);
  assert.equal(serveTea(t,5,'tray'),false);
  assert.equal(serveTea(t,0,'clear'),false);
  assert.equal(serveTea(t,5,'pip'),true);
  assert.deepEqual(t.cups,[1,1,1,1,1,1]);
  assert.equal(cupCount(t),6);
  const short=nextTea(readTea(t,10),10,0);
  assert.equal(cupCount(short),5);
  assert.equal(serveTea(short,5,'pip'),false);
  assert.equal(serveTea(short,5,'tray'),true);
  assert.equal(cupCount(short),6);
  assert.ok(pipHasTwo(nextTea(short,10,0)));
});

test('all offered picnic changes stay in range and can be finished in any seat order',()=>{
  for(const limit of RANGES) {
    const seen=new Set(), queue=[finish(firstTea(limit))];
    while(queue.length) {
      const t=queue.shift(), n=guests(t);
      if(seen.has(n)) continue;
      seen.add(n);
      const moves=choices(t,limit);
      assert.equal(new Set(moves).size,3);
      assert.ok(moves.includes(0));
      for(const d of moves) {
        const next=nextTea(t,limit,d);
        assert.ok(guests(next)>=2 && guests(next)<=limit);
        assert.equal(guests(next),n+d);
        assert.equal(teaReady(next),false);
        assert.deepEqual(readTea(next,limit),next);
        queue.push(finish(next));
        assert.deepEqual(readTea(next,limit),next);
      }
    }
    assert.ok(seen.has(limit));
  }
});

test('import keeps the more complete table, and invalid cups do not damage other progress',()=>{
  const early=blankAlbum(), t=early.tea[10]=nextTea(finish(firstTea(10)),10,2);
  const later=readAlbum(early);
  serveTea(later.tea[10],6,'tray');
  for(const [local,other] of [[early,later],[later,early]]) {
    assert.deepEqual(importNumberAlbum(local,{game:'numberling',album:other}).tea[10],later.tea[10]);
  }
  early.plays.stones=8;
  for(const bad of [{...t,cups:[]},{...t,change:8},{...t,cups:[2,1,1,1,1,1,0,0]},
    {...nextTea(finish(firstTea(10)),10,0),cups:[2,1,1,1,1,1]}]) {
    const saved=readAlbum({...early,tea:{10:bad}});
    assert.deepEqual(saved.tea[10],firstTea(10));
    assert.equal(saved.plays.stones,8);
  }
});
