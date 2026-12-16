import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {spokenLines} from './numberling-dialogue.mjs';
import {TEA_LINES} from '../dist/numberling/tea.js';
import {importNumberAlbum} from '../dist/numberling/numbers.js';
import {PUZZLES, DECKS, RANGES, NAMES, BADGES, STORE_KEY, answerChoices, blankAlbum, readAlbum, newRound, changeCups, moveCup, checkAnswer, keepFind, meadowProgress, skillKey, trackNumbers, trackPath, numberSentence, promptFor} from '../dist/numberling/numbers.js';

const smallAlbum = () => ({...blankAlbum(), range:5});

test('a moved Numberling album keeps its range and stars and can be imported twice', () => {
  const source = smallAlbum(), round = newRound('picnic', source, {number:3});
  round.left = 2; round.right = 1; keepFind(source, round, 100);
  const file = {game:'numberling', album:source};
  const copy = importNumberAlbum(blankAlbum(), file);
  assert.deepEqual(copy, source);
  const next = newRound('picnic', copy, {number:4});
  next.left = 2; next.right = 2; keepFind(copy, next, 200);
  const before = structuredClone(copy);
  assert.deepEqual(importNumberAlbum(copy, file), before);
  assert.throws(() => importNumberAlbum(copy, {game:'readling', album:{}}));
});

test('stars credit a new maths puzzle once and give one for later practice, even with a different split', () => {
  const album = smallAlbum();
  const first = newRound('picnic', album, {number:3});
  assert.equal(keepFind(album, first), null);
  assert.equal(meadowProgress(album).stars, 0);
  first.left = 3;
  first.helped = true;
  keepFind(album, first, 1000);
  assert.deepEqual(first.reward, {stars:5, level:2, badge:BADGES[0]});
  assert.equal(keepFind(album, first, 2000), null);
  const repeat = newRound('picnic', album, {number:3});
  repeat.left = 1; repeat.right = 2;
  keepFind(album, repeat, 3000);
  assert.equal(Object.keys(album.finds).length, 2);
  assert.deepEqual(repeat.reward, {stars:1, level:null, badge:null});
  assert.equal(meadowProgress(readAlbum(JSON.parse(JSON.stringify(album)))).stars, 6);
});

test('existing Numberling rounds count across games and ranges with no Readling or new save data', () => {
  assert.match(STORE_KEY, /^numberling\./);
  const old = {version:1, range:20, plays:{picnic:3, lanterns:2, stones:1},
    skills:{'picnic-3':{seen:4}, 'lanterns-8-5':{seen:9}, 'stones-12-8-hops':{seen:12}}};
  const album = readAlbum(old), p = meadowProgress(album);
  assert.deepEqual([p.solved,p.different,p.stars,p.level,p.levelStart,p.nextAt], [6,3,18,3,15,30]);
  assert.deepEqual(p.badges, BADGES.slice(0,2));
  album.range = 5;
  assert.deepEqual(meadowProgress(album), p);
  assert.equal(meadowProgress(readAlbum({version:1, stars:500, cards:{cat:{}}})).stars,0);
});

test('album cards alone still earn stars and the next practice counts exactly once', () => {
  const album = readAlbum({version:1, finds:{a:{game:'picnic', n:3, part:1}, b:{game:'picnic', n:3, part:2}}});
  assert.equal(meadowProgress(album).stars,6);
  const r = newRound('picnic',album,{number:3});
  r.right=3;
  keepFind(album,r,300);
  assert.equal(r.reward.stars,1);
  assert.equal(meadowProgress(readAlbum(album)).stars,7);
});

test('all five meadow badges and later levels have well-defined boundaries', () => {
  const album = blankAlbum();
  for (const [i,badge] of BADGES.entries()) {
    album.plays.picnic = badge.at - 1;
    assert.equal(meadowProgress(album).nextBadge, badge);
    album.plays.picnic++;
    const p = meadowProgress(album);
    assert.equal(p.badges.at(-1), badge);
    assert.equal(p.level, i+2);
    assert.equal(p.levelStart, badge.at);
    assert.ok(p.nextAt > p.stars);
  }
  album.plays.picnic = 150;
  const p = meadowProgress(album);
  assert.equal(p.level,7); assert.equal(p.levelStart,150); assert.equal(p.nextAt,200);
});

test('the two mats keep the actual split she made and the same picnic is saved once', () => {
  const book = smallAlbum(), r = newRound('picnic', book);
  assert.equal(r.task.n, 3);
  changeCups(r, 'left', 1);
  changeCups(r, 'right', 1);
  assert.equal(checkAnswer(r), false);
  assert.equal(keepFind(book, r), null);
  changeCups(r, 'right', 1);
  const find = keepFind(book, r, 1000);
  assert.equal(numberSentence(find), '1 + 2 = 3');
  assert.equal(keepFind(book, r, 2000), null);
  assert.equal(changeCups(r, 'left', -1), false);
  assert.deepEqual(readAlbum(JSON.parse(JSON.stringify(book))), book);
  assert.equal(book.plays.picnic, 1);
});

test('zero is an empty set she can make, and the tray stays within 0–5', () => {
  const book = smallAlbum(), r = newRound('picnic', book, {number: 0});
  assert.equal(checkAnswer(r), false);
  assert.equal(changeCups(r, 'left', -1), true);
  assert.equal(changeCups(r, 'left', -1), false);
  assert.equal(checkAnswer(r), true);
  for (let i = 0; i < 5; i++) assert.equal(changeCups(r, 'right', 1), true);
  assert.equal(changeCups(r, 'left', 1), false);
});

test('every lantern puzzle requires an intentional answer, including zero hidden', () => {
  const book = smallAlbum();
  for (const task of PUZZLES.lanterns) {
    const r = {...newRound('lanterns', book), task};
    assert.equal(checkAnswer(r), false);
    for (let i = 0; i <= 5; i++) {
      r.guess = i;
      assert.equal(checkAnswer(r), i === task.n-task.visible);
    }
    r.guess = task.n-task.visible;
    assert.equal(numberSentence(keepFind(book,r)), `${task.visible} + ${r.guess} = ${task.n}`);
  }
});

test('rearranging a full set of five preserves the total and the new split', () => {
  const album=blankAlbum(), r=newRound('picnic',album,{number:5});
  r.left=5;
  assert.equal(moveCup(r,'right','left'),false);
  assert.equal(moveCup(r,'left','right'),true);
  assert.equal(checkAnswer(r),true);
  assert.equal(numberSentence(keepFind(album,r)),'4 + 1 = 5');
  assert.equal(moveCup(r,'left','right'),false);
});

test('the track counts from the current stone forwards, backwards and on zero hops', () => {
  const book = blankAlbum();
  assert.deepEqual(trackPath(2,5), [3,4,5]);
  assert.deepEqual(trackPath(4,1), [3,2,1]);
  assert.deepEqual(trackPath(5,5), []);
  for (const task of PUZZLES.stones) {
    const r = {...newRound('stones', book), task};
    assert.equal(checkAnswer(r), false);
    for (let i = 0; i <= 5; i++) {r.guess=i; assert.equal(checkAnswer(r), i===task.n);}
    r.guess=task.n;
    const find=keepFind(book,r);
    assert.equal(find.part,task.start);
    assert.equal(find.n,task.n);
  }
});

test('a helped idea returns before a new one and an independent solution can rest', () => {
  const book = smallAlbum(), now = 1000, r = newRound('picnic',book,{now});
  r.left=3; r.helped=true;
  keepFind(book,r,now);
  assert.equal(newRound('picnic',book,{now:now+119999}).task.n,2);
  const due = newRound('picnic',book,{now:now+120000});
  assert.equal(due.task.n,3);
  due.right=3; keepFind(book,due,now+120000);
  assert.equal(book.skills[skillKey('picnic', due.task)].due,now+120000+86400000);
  assert.equal(Object.keys(book.finds).length,2);
});

test('an older, partial or mistyped save still opens an album with valid number pages', () => {
  assert.deepEqual(readAlbum(null),blankAlbum());
  const book=readAlbum({version:1,finds:{a:{game:'picnic',n:3,part:9},b:{game:'lanterns',n:0,part:0,seen:10},c:null},plays:{picnic:-1}});
  assert.equal(book.plays.picnic,0);
  assert.deepEqual(Object.keys(book.finds),['lanterns-0-0']);
});

test('a returning family starts at ten, keeps its original finds and resumes each range separately', () => {
  const old = readAlbum({version:1, sound:false, celebration:'rainbow', plays:{picnic:2},
    skills:{'picnic-3':{seen:100,due:1000,streak:0}}, finds:{'picnic-3-1':{game:'picnic',n:3,part:1,seen:100}}});
  assert.equal(old.range,10);
  assert.equal(old.turns[5].picnic,2);
  assert.equal(old.turns[10].picnic,0);
  assert.equal(old.finds['picnic-3-1'].part,1);
  assert.equal(old.celebration,'rainbow'); assert.equal(old.sound,false);
  assert.equal(newRound('picnic',old,{now:2000}).task.start,5);
  old.range=5;
  assert.equal(newRound('picnic',old,{now:2000}).task.n,3);
  old.range=20;
  assert.equal(newRound('picnic',old).task.start,10);
  assert.deepEqual(readAlbum(JSON.parse(JSON.stringify(old))),old);
  assert.equal(readAlbum({version:1,range:'20'}).range,10);
});

test('the first two picnics physically add and take away one, keeping the story and the actual mats', () => {
  const book = blankAlbum();
  const add = newRound('picnic',book,{now:100});
  assert.deepEqual([add.before,add.task.start,add.task.n,add.left+add.right],[true,5,6,5]);
  assert.equal(changeCups(add,'right',1),false);
  assert.equal(checkAnswer(add),false);
  add.before=false;
  assert.ok(changeCups(add,'right',1));
  const six = keepFind(book,add,110);
  assert.equal(numberSentence(six),'5 + 1 = 6');
  assert.equal(six.part,3);
  const take = newRound('picnic',book,{now:111});
  assert.deepEqual([take.task.start,take.task.n,take.left+take.right],[6,5,6]);
  take.before=false;
  assert.ok(changeCups(take,'left',-1));
  assert.equal(numberSentence(keepFind(book,take,120)),'6 − 1 = 5');
  const free = newRound('picnic',book,{number:6});
  for (const side of ['left','right','left','right','left','right']) changeCups(free,side,1);
  assert.equal(numberSentence(keepFind(book,free,125)),'3 + 3 = 6');
  assert.equal(Object.keys(book.finds).length,3);
  assert.deepEqual(readAlbum(JSON.parse(JSON.stringify(book))),book);
});

test('every range can be selected immediately and every album number can be made with cups', () => {
  for (const limit of RANGES) {
    const book = {...blankAlbum(),range:limit};
    for (let number=0;number<=limit;number++) {
      const r = newRound('picnic',book,{number});
      assert.equal(r.before,false);
      if (!number) changeCups(r,'left',-1);
      for(let n=0;n<number;n++) assert.equal(changeCups(r,'right',1),true);
      if(number===limit) assert.equal(changeCups(r,'left',1),false);
      assert.equal(keepFind(book,r,1234).n,number);
    }
    assert.deepEqual(readAlbum(JSON.parse(JSON.stringify(book))),book);
  }
});

test('children can see the whole group before hiding, then let one firefly come back out', () => {
  for(const limit of [10,20]) {
    const book = {...blankAlbum(),range:limit};
    const r = newRound('lanterns',book,{now:100});
    assert.ok(r.before);
    r.guess = r.task.n - r.task.visible;
    assert.equal(keepFind(book,r),null);
    r.before=false;
    assert.equal(keepFind(book,r,100).part,r.task.visible);
    const next = newRound('lanterns',book,{releasedFrom:r.task,now:101});
    assert.equal(next.before,false);
    assert.equal(next.released,true);
    assert.equal(next.task.visible,r.task.visible+1);
    assert.equal(next.task.n,r.task.n);
    assert.ok(answerChoices(next).includes(r.guess - 1));
  }
});

test('every puzzle offers its answer and fits the selected range, including a walk across ten', () => {
  for(const limit of RANGES) for(const [game,tasks] of Object.entries(DECKS[limit])) {
    const book={...blankAlbum(),range:limit};
    for(const task of tasks) {
      const r={...newRound(game,book),task,before:false};
      for(const value of [task.start,task.n,task.visible].filter(v=>v!==undefined)) assert.ok(value>=0 && value<=limit);
      if(game==='picnic') continue;
      const correct=game==='lanterns'?task.n-task.visible:task.countHops?Math.abs(task.n-task.start):task.n;
      const track=game==='stones'?trackNumbers(task.start,task.n,limit):[];
      if(track.length) {
        assert.equal(track.length,6); assert.ok(track.includes(task.start) && track.includes(task.n));
        assert.ok(track.every((v,i)=>v<=limit && v>=0 && (i===0 || v===track[i-1]+1)));
      }
      const choices=game==='lanterns'||task.countHops?answerChoices(r):track;
      assert.ok(choices.includes(correct));
      assert.equal(new Set(choices).size,choices.length);
      for(const choice of choices) {r.guess=choice;assert.equal(checkAnswer(r),choice===correct);}
      r.guess=correct;
      assert.equal(keepFind(book,r,1234).n,task.n);
    }
  }
  const crossing = newRound('stones',{...blankAlbum(),range:20});
  assert.ok(crossing.task.countHops);
  assert.deepEqual(trackPath(crossing.task.start,crossing.task.n),[9,10,11,12]);
  crossing.guess=4;
  assert.ok(checkAnswer(crossing));
});

test('all playable tasks, story steps and numbers have bundled spoken prompts', () => {
  const clips=new Set();
  for(const limit of RANGES) for(const [game,tasks] of Object.entries(DECKS[limit])){
    for(const task of tasks){
      const states=[{}];
      if(game==='picnic' && task.start!==undefined) states.push({before:true},{done:true});
      if(game==='lanterns' && limit>5) states.push({before:true});
      if(task.release) states.push({released:true});
      for(const state of states){
        const p=promptFor(game,task,state);assert.ok(p.line.length>12 && !p.line.includes('undefined'));clips.add(p.clip);
      }
    }
  }
  for(let i=0;i<NAMES.length;i++) clips.add('number-'+i);
  for(const id of ['extra-cups','missing-cups','try-lanterns','try-stones','saved']) clips.add(id);
  for(const id of Object.keys(TEA_LINES)) clips.add('tea-'+id);
  assert.deepEqual(clips,new Set(spokenLines().keys()));
  const files=readdirSync(new URL('../dist/numberling/voice/',import.meta.url),{withFileTypes:true});
  assert.deepEqual(new Set(files.filter(f=>f.isFile()).map(f=>f.name)),new Set([...clips].map(id=>id+'.mp3')));
  for(const clip of clips) assert.ok(readFileSync(new URL('../dist/numberling/voice/'+clip+'.mp3',import.meta.url)).length>1500, clip);
});
