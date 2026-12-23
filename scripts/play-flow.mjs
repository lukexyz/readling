// Exercise the shipped Worker in Chromium. Its public R2 artwork is supplied by
// the matching local files; no account, remote storage or speech service is used.
// Pass --tablet-webkit to run just the tablet layout checks with Playwright WebKit.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium,devices,webkit} from 'playwright-core';
import worker from '../dist/server/index.js';
import {KEY,STAGES,SHOW,DAY,unitsOf,newProfile,findNext,startLesson,collect,recordRead} from '../dist/game.js';
import {flowerShots} from '../dist/gardens.js';
import {EARLIER_FINDS,albumOf} from './sample-album.mjs';

const dist=new URL('../dist/',import.meta.url), origin='http://readling.test';
const tabletWebKit=process.argv.includes('--tablet-webkit');
const browser=tabletWebKit?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--disable-logging']});
const errors=[];
async function openGame(seed, motion='reduce', screen={}) {
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:motion,...screen});
  await context.route('**/*',async route=>{
    const req=route.request(), url=new URL(req.url());
    if(url.origin!==origin) return route.abort();
    const lookup=async key=>{
      if(!key.startsWith('celebration-art/')) return null;
      const body=await readFile(new URL('.'+url.pathname,dist));
      assert.equal(key,'celebration-art/'+createHash('sha256').update(body).digest('hex'));
      return {body};
    };
    const res=await worker.fetch(new Request(url,{method:req.method(),headers:req.headers()}),
      {BUCKET:{get:lookup,head:lookup,list:async()=>({objects:[]})}});
    if(res.status>=400) errors.push(req.url()+' '+res.status);
    await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())});
  });
  await context.addInitScript(({key,seed})=>{
    if(seed && !localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed));
    window.played=[];window.clipEvents=[];
    // Observe real playback, including the finale's detached Audio element.
    window.Audio=class extends Audio {
      constructor(...args){
        super(...args);
        this.addEventListener('playing',()=>{if(!this.muted) window.played.push(new URL(this.currentSrc).pathname);});
        for(const event of ['playing','ended']) this.addEventListener(event,()=>{
          if(!this.muted) window.clipEvents.push([event,new URL(this.currentSrc).pathname]);
        });
      }
    };
  },{key:KEY,seed});
  const page=await context.newPage();page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(origin+'/');
  await page.getByRole('heading',{name:'The Word Woods'}).waitFor();
  return page;
}
const act=(p,name)=>p.locator('button[data-act="'+name+'"]:visible').first().click();
const saved=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY);
async function picture(p,word,owner) {
  const img=p.locator(owner+' img[alt="'+word+'"]').first();
  await img.scrollIntoViewIfNeeded();
  await img.evaluate(async im=>{await im.decode();if(!im.naturalWidth)throw Error('Picture did not decode');});
}
async function writeStroke(p) {
  const pad=p.locator('#inkpad');await pad.scrollIntoViewIfNeeded();
  const box=await pad.boundingBox();assert(box.width>70,'writing pad remains usable on a phone');
  await p.mouse.move(box.x+box.width*.4,box.y+box.height*.3);await p.mouse.down();
  await p.mouse.move(box.x+box.width*.6,box.y+box.height*.65,{steps:4});await p.mouse.up();
}
async function nextLetter(p) {await writeStroke(p);await act(p,'next-sound');}
async function traceAndBlend(p,word,first=0) {
  await p.locator('.copy-word[aria-label="'+word+'"]').waitFor();
  for(let i=first;i<word.length;i++){
    const pos=unitsOf(word).findIndex(u=>u.positions.includes(i));
    assert.equal(await p.locator('.copy-word .current').count(),unitsOf(word)[pos].positions.length);
    await writeStroke(p);
    await act(p,'next-sound');
  }
  assert.equal(await p.locator('#blend-track').getAttribute('aria-valuemax'),String(unitsOf(word).length));
  await p.locator('#blend-track').focus();await p.keyboard.press('ArrowRight');
  assert.equal(await p.locator('.blend-print .blended').count(),unitsOf(word)[0].positions.length);
  await act(p,'blend-help');
  await p.waitForFunction(w=>window.played.includes('/assets/audio/blends/'+w+'.mp3'),word);
  await p.waitForFunction(()=>{const b=document.querySelector('#blend-track');return b.ariaValueNow===b.ariaValueMax;});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scrolling');
  await act(p,'reveal');
  await picture(p,word,'.reveal-art');await p.locator('main .handwritten').waitFor();
  assert.equal((await saved(p)).cards[word].ink.length,word.length);
}
function before(target) {
  const p=newProfile();p.settings.sparkles=false;p.settings.voice=false;p.settings.memoryFirst=false;
  while(findNext(p)!==target){const w=findNext(p);assert(w,'Target reachable: '+target);startLesson(p,w);p.lesson.i=w.length;collect(p);}
  return p;
}
// Answers every card in a round. She misses the words in `miss` first, and each one comes back once at the end.
async function playRound(p,miss=[]) {
  const seen=[];
  while(await p.locator('.face-down').count()) {
    const word=await p.locator('.face-down .word-print').getAttribute('aria-label');
    await act(p,'flip');
    if(miss.includes(word) && !seen.includes(word)) await p.locator('[data-act=pick]:not([data-word="'+word+'"])').first().click();
    seen.push(word);
    await p.locator('[data-act=pick][data-word="'+word+'"]').click();await act(p,'next-card');
  }
  return seen;
}
// An album with exactly these words, set up like the ones from before().
function albumWith(words,options) {
  const p=albumOf(words,options);
  Object.assign(p.settings,{sparkles:false,voice:false,memoryFirst:false});
  return p;
}
const heard=(page,path)=>page.waitForFunction(path=>window.played.includes(path+'.mp3'),path);
async function checkNarration() {
  const page=await openGame();
  await page.goto(origin+'/tiny-stories.html');
  await page.locator('#listen').click();
  await heard(page,'/assets/audio/stories/a-frog-sat-on-a-log');
  await page.getByRole('button',{name:'Hear sat'}).click();
  await heard(page,'/assets/audio/words/sat');
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({cards:{ship:{found:1}}})),KEY);
  await page.reload();
  await page.locator('#listen').click();
  await heard(page,'/assets/audio/stories/i-turn-the-page-there-is-my-word');
  await heard(page,'/assets/audio/words/ship');
  await page.goto(origin+'/numberling/#market');
  await page.evaluate(()=>{
    window.deviceSpeech=[];
    speechSynthesis.speak=utterance=>window.deviceSpeech.push(utterance.text);
  });
  const first='**/voice/picnic-before-5.mp3*';
  let attempts=0;
  await page.route(first,route=>{attempts++;return route.abort();});
  await act(page,'hear');
  await page.locator('#audio-notice').waitFor();
  assert.equal(attempts,2);
  assert.deepEqual(await page.evaluate(()=>window.played),[]);
  await page.unroute(first);
  // Dropping the second part of an order must not repeat the first part.
  await page.route('**/voice/market/more.mp3*',route=>route.abort(),{times:1});
  await act(page,'hear');
  await heard(page,'/numberling/voice/number-1');
  assert.deepEqual(await page.evaluate(()=>window.played.slice(0,3)),[
    '/numberling/voice/picnic-before-5.mp3','/numberling/voice/market/more.mp3','/numberling/voice/number-1.mp3'
  ]);
  assert.equal(await page.locator('#audio-notice').isVisible(),false);
  assert.deepEqual(await page.evaluate(()=>window.deviceSpeech),[]);
  await page.evaluate(()=>{window.played=[];});
  await page.locator('[data-stall=picnic]').click();
  await heard(page,'/numberling/voice/market/table');
  await act(page,'begin');
  await heard(page,'/numberling/voice/market/more');
  await act(page,'place');
  await heard(page,'/numberling/voice/number-6');
  await page.context().close();
}
async function checkPicnic() {
  const p=await openGame(null,'reduce',{viewport:{width:1024,height:680},hasTouch:true});
  const tap=sel=>p.locator(sel).first().tap();
  const turns=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('numberling.meadow.v1')).plays.picnic);
  const choose=change=>tap('[data-change="'+change+'"]');
  const fits=async()=>{
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      document.querySelector('.tea-card').getBoundingClientRect().bottom<=innerHeight),'picnic fits viewport');
  };
  await p.goto(origin+'/numberling/');
  await p.locator('.tea-table').waitFor();
  assert.equal(await p.locator('.served').count(),5);
  assert.equal(await p.locator('.waiting').count(),1);
  await fits();
  await tap('[data-act=hear]');
  if(!tabletWebKit) await heard(p,'/numberling/voice/tea-arrive');
  await tap('.waiting');
  assert.equal(await p.locator('#title').textContent(),'5 + 1 = 6');
  if(!tabletWebKit) await heard(p,'/numberling/voice/number-6');
  assert.equal(await turns(),1);
  await choose(2);
  assert.equal(await p.locator('.waiting').count(),2);
  await p.locator('[data-source=tray]').dragTo(p.locator('[data-seat="7"]'));
  await p.reload();
  await p.locator('.tea-table').waitFor();
  assert.equal(await p.locator('.waiting').count(),1);
  assert.equal(await turns(),1);
  await tap('.waiting');
  await choose(-1);
  assert.equal(await p.locator('.spare').count(),1);
  await tap('.spare');
  assert.equal(await p.locator('#title').textContent(),'8 − 1 = 7');
  await choose(0);
  await tap('[data-source=tray]');
  assert.equal(await turns(),3);
  const hat='.pip .tea-bun .tea-cup';
  await p.locator(hat).dragTo(p.locator('.waiting'));
  assert.equal(await p.locator('#title').textContent(),'Still seven!');
  await choose(0);
  assert.equal(await p.locator(hat).count(),0);
  await tap('[data-act=tea-move]');
  assert.equal(await turns(),4);
  await tap('[data-source=tray]');
  await p.setViewportSize({width:768,height:960});
  await fits();
  await choose(0);
  await tap(hat);
  await tap('.waiting');
  await p.reload();
  await p.locator('[data-change="0"]').waitFor();
  assert.equal(await turns(),6);
  await p.locator('#range').selectOption('20');
  assert.equal(await p.locator('.tea-place').count(),11);
  await fits();
  await p.locator('#range').selectOption('5');
  assert.equal(await p.locator('.tea-place').count(),4);
  await p.locator('#range').selectOption('10');
  assert.equal(await p.locator('.tea-place').count(),7);
  await tap('[data-act=tea-practice]');
  assert.equal(new URL(p.url()).hash,'#practice');
  await p.locator('.activity').waitFor();
  await tap('[data-game=market]');
  await p.locator('[data-stall=picnic]').waitFor();
  await tap('[data-game=picnic]');
  await p.locator('[data-change="0"]').waitFor();
  assert.equal(await turns(),6);
  await p.context().close();
  console.log('Rabbit Picnic passed first touch, choices, both Pip puzzles, dragging, resume, ranges and returning to Market.');
}
async function checkReadingAdventures() {
  // Returning readers may have collected the words before there was a book.
  const old=albumWith([...EARLIER_FINDS,'mop','rug']);
  delete old.stories;
  delete old.badges;
  const earned=old.stars;
  const returning=await openGame(old,'reduce',{viewport:{width:1024,height:680}});
  await returning.locator('.hero [data-book=cat]').click();
  await returning.locator('[data-act=put-on-top][data-word=cat]').click();
  assert.equal((await saved(returning)).stories?.cat,undefined);
  await returning.locator('[data-act=put-on-top][data-word=hat]').click();
  await returning.reload();
  await returning.locator('.plate-hat').waitFor({state:'hidden'});
  assert.match(await returning.locator('.story-sentence').innerText(),/cat is on the hat/i);
  await returning.locator('[data-act=put-on-top][data-word=cat]').click();
  const past=await saved(returning);
  assert.equal(past.stars,earned);
  assert.equal(past.stories.cat,2);
  await act(returning,'home');
  await returning.locator('.hero [data-book=pot]').click();
  if(!tabletWebKit) {
    await act(returning,'hear-question');
    await heard(returning,'/assets/audio/stories/which-one-goes-on-top');
  }
  await returning.locator('[data-act=pick-story][data-word=log]').click();
  assert.equal((await saved(returning)).stories.pot,undefined);
  await returning.locator('[data-act=pick-story][data-word=pot]').click();
  await returning.locator('.story-art .vignette').waitFor();
  await returning.reload();
  assert.match(await returning.locator('.story-sentence').innerText(),/hat is on the pot!/i);
  await returning.locator('[data-act=pick-story][data-word=hat]').click();
  assert.equal((await saved(returning)).stories.pot,2);
  await act(returning,'home');
  await returning.locator('.hero [data-book=bug]').waitFor();
  await act(returning,'discover');
  await returning.locator('.copy-word[aria-label="'+findNext(await saved(returning))+'"]').waitFor();
  await returning.context().close();
  const seed=albumWith(EARLIER_FINDS);
  recordRead(seed,'boat',{},Date.now()-DAY);
  recordRead(seed,'coat');
  const page=await openGame(seed,'reduce',{viewport:{width:1024,height:680},hasTouch:true});
  const choose=word=>page.locator('button.place-object[data-word="'+word+'"]').click();
  await act(page,'open-letter');
  await page.reload();
  await page.locator('.notepaper [aria-label="goat"]').waitFor();
  assert.equal(await page.locator('.letter-options img').count(),0);
  assert.equal(await page.locator('#shelf').isVisible(),false);
  await act(page,'letter-turn');
  await picture(page,'goat','.letter-options');
  await choose('goat');
  const result=await saved(page);
  assert.equal(result.stars,seed.stars+5);
  assert.equal(result.letters.goat.outcome,'matched');
  await act(page,'open-book');
  if(!tabletWebKit) {
    await act(page,'hear-story');
    await heard(page,'/assets/audio/stories/a-goat-in-a-boat');
    await page.locator('[data-act=hear-token][data-word=in]').click();
    await heard(page,'/assets/audio/words/in');
  }
  await act(page,'lift-flap');
  await page.locator('.plate-boat').waitFor();
  await act(page,'turn-page');
  assert.match(await page.locator('.story-sentence').innerText(),/coat/);
  assert.equal(await page.locator('.story-art .story-plate').count(),0);
  await act(page,'lift-flap');
  await page.locator('.plate-coat').waitFor();
  await act(page,'stories');
  const cover=await page.locator('.book-cover .plate-hat').boundingBox();
  assert.ok(cover?.width>160,'the book cover has visible artwork');
  await page.locator('[data-book=cat]').click();
  if(!tabletWebKit) {
    // A dropped sentence must not switch narrators or skip ahead to the question.
    await page.evaluate(()=>{
      window.deviceSpeech=[];
      speechSynthesis.speak=utterance=>window.deviceSpeech.push(utterance.text);
    });
    const sentence='**/stories/the-hat-is-on-the-cat.mp3*';
    const beforeFailure=await page.evaluate(()=>window.played);
    let attempts=0;
    await page.route(sentence,route=>{attempts++;return route.abort();});
    await act(page,'hear-story');
    await page.locator('#toast:visible').filter({hasText:'Tap again'}).waitFor();
    assert.equal(attempts,2);
    assert.deepEqual(await page.evaluate(()=>window.played),beforeFailure);
    await page.unroute(sentence);
    await page.route(sentence,route=>route.abort(),{times:1});
    await act(page,'hear-story');
    await heard(page,'/assets/audio/stories/the-hat-is-on-the-cat');
    for(const word of ['the','hat','is','on','cat']) {
      await page.locator('[data-act=hear-token][data-word='+word+']').first().click();
      await heard(page,'/assets/audio/words/'+word);
    }
    await act(page,'hear-story');
    await heard(page,'/assets/audio/stories/which-one-goes-on-top');
    assert.equal(await page.evaluate(()=>window.played.filter(path=>path.endsWith('/which-one-goes-on-top.mp3')).length),1);
    assert.deepEqual(await page.evaluate(()=>window.deviceSpeech),[]);
  }
  await choose('cat');
  assert.match(await page.locator('.place-question').innerText(),/again/);
  await choose('hat');
  await act(page,'turn-page');
  await page.setViewportSize({width:768,height:1024});
  await choose('cat');
  await page.locator('.plate-cat').waitFor();
  assert.equal((await saved(page)).stars,result.stars,'story turns do not award extra stars');
  await act(page,'home');
  assert.equal(await page.locator('[data-act=open-letter]').count(),0);
  await page.context().close();
}
async function checkHomeScreenUpdates() {
  const p=await openGame(before('mat'));
  const marker=p.locator('meta[name="readling-release"]');
  const release=await marker.getAttribute('content');
  assert.match(release,/^[a-f0-9]{20}$/);
  assert.equal(await p.evaluate(async()=>(await fetch('./release.txt')).text()),release);
  const url=origin+'/';
  const shell=await worker.fetch(new Request(url),{});
  assert.match(shell.headers.get('Cache-Control'),/no-cache/);
  const html=await shell.text();
  const old=release==='0'.repeat(20)?'1'.repeat(20):'0'.repeat(20);
  async function openOldCopy() {
    await p.route(url,route=>route.fulfill({contentType:'text/html',body:html.replace(release,old)}),{times:1});
    await p.goto(url);
    await p.getByRole('heading',{name:'The Word Woods'}).waitFor();
    assert.equal(await marker.getAttribute('content'),old);
  }
  async function resume(event='pageshow') {
    const response=p.waitForResponse(origin+'/release.txt');
    await p.evaluate(type=>{
      if(type==='pageshow') window.dispatchEvent(new PageTransitionEvent(type,{persisted:true}));
      else if(type==='visibilitychange') document.dispatchEvent(new Event(type));
      else window.dispatchEvent(new Event(type));
    },event);
    assert.equal((await response).status(),200);
  }
  await p.evaluate(()=>{window.sameSession=true;});
  await resume();
  assert.equal(await p.evaluate(()=>window.sameSession),true,'the current release keeps the same page');
  await openOldCopy();
  await act(p,'discover');await writeStroke(p);
  await resume('visibilitychange');await act(p,'letter-help');
  assert.equal(await marker.getAttribute('content'),old,'an update waits while a child is writing');
  const writing=(await saved(p)).lesson;
  assert(writing.ink[0].length);
  await Promise.all([p.waitForEvent('load'),act(p,'album')]);
  assert.equal(await marker.getAttribute('content'),release);
  assert.deepEqual((await saved(p)).lesson,writing,'returning to the album updates the app and keeps the ink');
  await openOldCopy();
  await act(p,'review');await act(p,'start-round');
  await resume();await act(p,'flip');
  assert.equal(await marker.getAttribute('content'),old,'a resumed Memory round stays playable');
  await Promise.all([p.waitForEvent('load'),act(p,'home')]);
  await openOldCopy();
  await p.route(origin+'/release.txt',route=>route.abort('internetdisconnected'),{times:1});
  await Promise.all([p.waitForEvent('requestfailed',r=>r.url()===origin+'/release.txt'),
    p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))]);
  assert.equal(await marker.getAttribute('content'),old,'an offline wake keeps the game open');
  await Promise.all([p.waitForEvent('load'),resume('online')]);
  assert.equal(await marker.getAttribute('content'),release,'the home menu updates when the connection returns');
  await p.context().close();
}
async function checkDeferredStickers() {
  const album=before('pen');
  album.settings.sparkles=true;
  album.show.picks=['music','stars','flowers'];
  startLesson(album,'pen');album.lesson.i=3;
  const p=await openGame(album);
  const picker=p.getByRole('dialog',{name:'You earned a sticker!'});
  await act(p,'discover');await act(p,'reveal');
  await picker.getByRole('button',{name:'Bunnies · Level 1'}).click();
  assert.equal(await picker.isVisible(),false,'picking Bunnies must not open another earned sticker');
  await p.getByRole('heading',{name:'You picked Bunnies · Level 1!'}).waitFor();
  const still=p.locator('.found .show-stage .show-visitors');
  await p.waitForFunction(()=>{
    const c=document.querySelector('.found .show-visitors');
    return c && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3 && v>182);
  });
  const pose=await still.evaluate(c=>c.toDataURL());
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await still.evaluate(c=>c.toDataURL()),pose,'a newly chosen reduced-motion sticker holds its pose');
  assert(await p.locator('[data-act="reward-stickers"]').isEnabled());
  const afterPick=await saved(p);
  assert.deepEqual(afterPick.show.picks,[...album.show.picks,'bunnies']);
  assert.equal(afterPick.show.tasks,album.show.tasks+1,'selecting a sticker preserves completed tasks');
  await act(p,'encore');
  assert.equal(await still.count(),0,'the next show clears the previous still');
  assert.equal(await picker.isVisible(),false);
  await act(p,'discover');await p.goBack();await p.locator('.found').waitFor();
  assert.equal(await picker.isVisible(),false,'returning to the same word must not repeat its sticker offer');
  await act(p,'discover');
  const nextWord=findNext(afterPick);
  for(let i=0;i<nextWord.length;i++) await nextLetter(p);
  await act(p,'reveal');
  await picker.getByRole('button',{name:'Star fountains'}).waitFor();
  assert.deepEqual((await saved(p)).show.picks,afterPick.show.picks,'the next choice waits for her to pick it');
  await p.context().close();
}
async function checkPracticeHourglass() {
  const album=newProfile();
  startLesson(album,'cat');album.lesson.i=3;collect(album);album.stars=127;album.settings.voice=false;
  album.settings.sparkles=false;album.settings.memoryFirst=false;
  const p=await openGame(album,'reduce',{viewport:{width:1024,height:768},hasTouch:true});
  const timer=p.locator('.practice-hourglass'), digits=timer.locator('[role="timer"]');
  const upper=timer.locator('.hourglass-upper'), lower=timer.locator('.hourglass-lower');
  const grain=timer.locator('.hourglass-seed'), sprout=timer.locator('.hourglass-sprout');
  const now=Date.UTC(2026,0,1,12);
  async function wakeAt(minutes) {
    await p.clock.setFixedTime(now+minutes*60000);
    await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  }
  async function add(minutes) {
    await act(p,'parents');
    assert.equal(await p.locator('#dialog fieldset').first().getAttribute('id'),'practice-settings');
    assert.deepEqual(await p.locator('#practice-settings [data-act="practice-add"]').allTextContents(),['+15 min','+10 min']);
    await p.getByRole('button',{name:'+'+minutes+' min',exact:true}).click();
  }
  async function finishLesson() {
    const {word,i}=(await saved(p)).lesson;
    for(let at=i;at<word.length;at++) await nextLetter(p);
    await act(p,'reveal');await p.locator('.found').waitFor();
  }
  await wakeAt(0);assert(await timer.isHidden());
  await add(10);assert(await timer.isVisible());assert(await digits.isHidden());
  const full=await upper.getAttribute('d');
  assert(full);assert.equal(await lower.getAttribute('d'),'');
  assert.equal(await grain.evaluate(el=>getComputedStyle(el).animationName),'none');
  await p.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await grain.evaluate(el=>getComputedStyle(el).animationName),'acorn-seed-fall');
  await p.emulateMedia({reducedMotion:'reduce'});
  await act(p,'discover');await writeStroke(p);await timer.click();
  assert.equal(await digits.textContent(),'10:00');
  await p.clock.setFixedTime(now+1000);
  await p.waitForFunction(()=>document.getElementById('practice-remaining').textContent==='9:59');
  const ink=(await saved(p)).lesson.ink;
  assert(ink[0].length,'starting a session allows normal writing');
  await wakeAt(5);
  const halfwayUpper=await upper.getAttribute('d'), halfwayLower=await lower.getAttribute('d');
  assert(halfwayUpper && halfwayUpper!==full && halfwayLower,'seeds move from the upper chamber to the lower one');
  assert(await sprout.isHidden());
  assert.equal(await digits.textContent(),'5:00');
  await add(15);
  assert.equal(await upper.getAttribute('d'),halfwayUpper);
  assert.equal(await lower.getAttribute('d'),halfwayLower,'adding time keeps the seeds that have fallen');
  assert.equal(await digits.textContent(),'20:00');
  await p.evaluate(()=>{
    const key='readling.quiet-practice', {start,end,filled,exact}=JSON.parse(sessionStorage.getItem(key));
    sessionStorage.setItem(key,JSON.stringify({start,end,filled,exact})); // A session started on the earlier hourglass.
  });
  await p.reload();await p.locator('#inkpad').waitFor();
  assert(await digits.isVisible());assert.equal(await digits.textContent(),'20:00');
  assert.equal(await lower.getAttribute('d'),halfwayLower);
  assert.deepEqual((await saved(p)).lesson.ink,ink,'the timer survives a reload alongside her handwriting');
  await timer.click();assert(await digits.isHidden());
  const clockBox=await timer.boundingBox();
  await wakeAt(23);
  assert.equal(await digits.innerText(),'3 words');
  assert.deepEqual(await timer.boundingBox(),clockBox,'switching to words preserves the size and position of the timer');
  for(const [width,height] of [[1440,900],[1024,768],[768,1024],[667,375],[600,780],[390,844],[375,667],[320,568]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const layout=await timer.evaluate(el=>{
      const b=el.getBoundingClientRect(),others=document.querySelectorAll('.brand,.tab,.parents-link,.stars,#inkpad,[data-act="next-sound"]');
      const overlap=[...others].find(other=>{
        const r=other.getBoundingClientRect();return Math.min(b.right,r.right)>Math.max(b.left,r.left)+1 &&
          Math.min(b.bottom,r.bottom)>Math.max(b.top,r.top)+1;
      });
      const label=el.querySelector('[role="timer"]').getBoundingClientRect();
      return {overflow:document.documentElement.scrollWidth-innerWidth,left:b.left,right:b.right,overlap:overlap?.className,
        fits:label.left>=b.left-.5 && label.right<=b.right+.5 && label.bottom<=b.bottom+.5};
    });
    assert(layout.left>=0 && layout.right<=width && layout.overflow<=1 && !layout.overlap && layout.fits,'hourglass at '+width+' × '+height+' '+JSON.stringify(layout));
  }
  await p.setViewportSize({width:1024,height:768});
  await act(p,'parents');assert.match(await p.locator('#practice-summary').innerText(),/3 more words!.*2:00 remaining/);
  await act(p,'dismiss');await add(15);assert(await digits.isHidden());
  await timer.click();assert.equal(await digits.innerText(),'17:00','adding minutes resumes the clock');
  await wakeAt(38);assert.equal(await digits.innerText(),'3 words');
  await p.goto(origin+'/#found/cat');await p.locator('.found').waitFor();
  assert.equal(await digits.innerText(),'3 words','opening a previously found word does not count as reading it');
  const timerBox=await timer.boundingBox(), actions=await p.locator('.found>.actions').boundingBox();
  assert(timerBox.y+timerBox.height<=actions.y && actions.y+actions.height<=768,'the iPad reward buttons stay in view');
  await wakeAt(41);
  assert.equal(await digits.textContent(),'Done!');
  assert.equal(await upper.getAttribute('d'),'');
  assert.notEqual(await lower.getAttribute('d'),halfwayLower);
  await sprout.waitFor({state:'visible'});
  assert.equal(await timer.locator('.seeds-falling').count(),0);
  assert(await p.locator('#dialog').isHidden());assert.match(await p.locator('#announcement').textContent(),/seed has sprouted/i);
  await act(p,'parents');
  assert.equal(await p.locator('#practice-summary').textContent(),'Your seed has sprouted.');
  await p.locator('#practice-settings .hourglass-sprout').waitFor({state:'visible'});
  await act(p,'dismiss');
  await timer.press('Enter');assert(await timer.isHidden());

  await add(10);await p.goto(origin+'/#learn');await p.locator('#inkpad').waitFor();
  await wakeAt(49);assert.equal(await digits.innerText(),'3 words');
  await finishLesson();assert.equal(await digits.innerText(),'2 words');
  await p.reload();await p.locator('.found').waitFor();
  assert.equal(await digits.innerText(),'2 words','a reload preserves the word countdown');
  await act(p,'review');await act(p,'start-round');
  for(const left of [2,1]) {
    const word=await p.locator('.face-down .word-print').getAttribute('aria-label');
    await act(p,'flip');assert.equal(await digits.innerText(),left===2?'2 words':'1 word');
    if(left===2) {
      await p.locator('[data-act="pick"]:not([data-word="'+word+'"])').first().click();
      assert.equal(await digits.innerText(),'2 words','a missed match leaves the word count alone');
    }
    await p.locator('[data-act="pick"][data-word="'+word+'"]').click();
    assert.equal(await digits.innerText(),left===2?'1 word':'Done!');
    await act(p,'next-card');
  }
  await sprout.waitFor({state:'visible'});
  await add(15);await act(p,'review');await act(p,'start-swap');
  await wakeAt(54);
  const swaps=await p.locator('.swap-tile').evaluateAll(tiles=>tiles.map(tile=>tile.dataset.choice));
  for(const choice of swaps) {
    await p.locator('.swap-tile[data-choice="'+choice+'"]').click();
    if(await p.locator('.swap-pair').isVisible()) break;
  }
  await p.locator('.swap-pair').waitFor();
  await act(p,'home');await act(p,'discover');await p.locator('#inkpad').waitFor();
  await wakeAt(62);assert.equal(await digits.innerText(),'1 word','one slow completed swap gives a shorter final goal');
  await wakeAt(64.1);assert.equal(await digits.innerText(),'1 word');
  await p.reload();await p.locator('#inkpad').waitFor();assert.equal(await digits.innerText(),'1 word');
  assert(await sprout.isHidden());
  await act(p,'parents');assert.match(await p.locator('#practice-summary').innerText(),/Finish this word/);
  assert(await p.getByRole('button',{name:'End session'}).isVisible());
  await act(p,'dismiss');await finishLesson();await sprout.waitFor({state:'visible'});
  await add(15);await act(p,'parents');await act(p,'practice-end');await act(p,'dismiss');
  assert(await timer.isHidden());await p.reload();assert(await timer.isHidden());
  await p.context().close();
}
async function checkCelebrationSize() {
  const page=await openGame(null,'no-preference',{viewport:{width:1024,height:768},deviceScaleFactor:2,hasTouch:true});
  await page.locator('summary.stars').tap();
  await page.locator('.badge-pocket').getByRole('heading',{name:'Oak keepsakes'}).waitFor();
  const starter=page.locator('.badge-pocket img[src$="/oak-1.webp"]').first();
  await starter.evaluate(im=>im.decode());
  await page.keyboard.press('Escape');
  // Measure real atlas draws, including their transform to the backing canvas.
  function trackShots() {
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    window.shotDraws=[];
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args) {
      if(args.length===8 && image.src && /\/assets\/(woodland|dolphins|ember-orca|flower-studies|prism)\//.test(image.src)) {
        const transform=this.getTransform();
        window.shotDraws.push({layer:this.canvas.className,scaleX:Math.hypot(transform.a,transform.b)*args[6]/args[2],
          scaleY:Math.hypot(transform.c,transform.d)*args[7]/args[3]});
      }
      return draw.call(this,image,...args);
    };
  }
  await page.addInitScript(trackShots);
  await page.evaluate(trackShots);
  async function measure(id,layerName) {
    await page.waitForFunction(className=>window.shotDraws.some(draw=>draw.layer===className),layerName);
    const layer=page.locator('.show-stage .'+layerName).first();
    const data=await layer.evaluate(canvas=>{
      const box=canvas.getBoundingClientRect(), meadow=canvas.closest('.show-stage').getBoundingClientRect();
      return {box:box.toJSON(),meadow:meadow.toJSON(),width:canvas.width,height:canvas.height,dpr:devicePixelRatio,
        draws:window.shotDraws.filter(d=>d.layer===canvas.className)};
    });
    const {box,meadow}=data;
    assert(box.left>=meadow.left-1 && box.right<=meadow.right+1 && box.top>=meadow.top-1 && box.bottom<=meadow.bottom+1,id+' stays in the illustrated meadow');
    assert.equal(data.width,Math.round(box.width*data.dpr));
    assert.equal(data.height,Math.round(box.height*data.dpr));
    for(const {scaleX,scaleY} of data.draws) assert(Math.abs(scaleX-scaleY)<.0001 && scaleX>0 && scaleX<=1.0001,id+' preserves native proportions and resolution');
  }
  await act(page,'parents');await act(page,'trial');
  await page.locator('[data-act="trial-one"][data-pick="bunnies"]').tap();
  await measure('Grown-ups bunny','show-visitors');
  await page.evaluate(async()=>{(await import('/finale.js')).cancelFinale();});
  assert.equal(await page.locator('.show-floor,.fireworks-screen,.show-visitors,.show-ink').count(),0);
  const albumBeforeViewer=await saved(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(origin+'/animation-viewer.html');
  const pick=page.locator('#picker');
  await page.getByRole('button',{name:'Replay',exact:true}).waitFor();
  assert.equal(await pick.inputValue(),'bunnies');
  const listed=await pick.locator('option').evaluateAll(opts=>opts.map(o=>o.value));
  assert.deepEqual(listed.toSorted(),[...SHOW.map(effect=>effect.id),'comet','tally','rosette'].toSorted());
  const box=await page.locator('#bounds').boundingBox(), field=await page.locator('#word-stage').boundingBox();
  const paper=await page.locator('#word-stage .reveal-art .stamp').boundingBox();
  assert(box && box.width>18 && box.y>=paper.y+paper.height && box.y+box.height<=field.y+field.height,'the bunny has a foreground path below the card');
  assert.equal(await page.locator('#bottom-label').textContent(),'Meadow bottom');
  const bottom=await page.locator('#bottom').textContent();
  await page.evaluate(()=>window.scrollTo(0,120));
  assert.equal(await page.locator('#bottom').textContent(),bottom,'scrolling leaves the rabbit on the same ground');
  await page.locator('#timeline').fill('0.9');
  const entering=await page.locator('#bounds').boundingBox();
  await page.locator('#timeline').fill('2.2');
  const leaving=await page.locator('#bounds').boundingBox();
  assert(entering.x-leaving.x>field.width*.34,'the rabbit crosses the meadow from right to left');
  await page.getByRole('button',{name:'Previous animation',exact:true}).tap();
  assert.equal(await pick.inputValue(),'rosette');
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button',{name:'Replay',exact:true}).waitFor();
  assert.equal(await pick.inputValue(),'bunnies');
  await page.locator('#timeline').fill('0.9');
  assert((await page.locator('#clock').textContent()).startsWith('0.9'));
  await page.locator('#timeline').fill('2.00');
  assert(await page.locator('#bounds').isHidden(),'the rabbit fully exits before the double take');
  await page.locator('#timeline').fill('2.56');
  const ears=await page.locator('#bounds').boundingBox();
  assert(ears && ears.width<box.width && ears.x+ears.width<field.x+field.width*.25 &&
    ears.y+ears.height>=field.y+field.height-2,'only the ears peek over the bottom of the meadow');
  await pick.selectOption('bunnies-2');
  await page.getByRole('button',{name:'Replay',exact:true}).waitFor();
  async function hasLastPrint(time) {
    await page.locator('#timeline').fill(time);
    return page.locator('.show-visitors[data-side="path"]').evaluate(canvas=>{
      const {width:w,height:h}=canvas;
      const {data}=canvas.getContext('2d').getImageData(Math.floor(w*.09),Math.floor(h*.84),
        Math.ceil(w*.02),Math.ceil(h*.15));
      return data.some((value,i)=>i%4===3 && value>36);
    });
  }
  assert.equal(await hasLastPrint('0.35'),false,'the next footprint waits for the adult to land');
  assert.equal(await hasLastPrint('2.75'),true,'the kit leaves the last footprint visible');
  assert.equal(await hasLastPrint('3.50'),false,'the prints clear when the visitors leave');
  for(const shot of flowerShots) {
    await pick.selectOption(shot.id);
    await page.getByRole('button',{name:'Replay',exact:true}).waitFor();
    const bloom=await page.locator('#bounds').boundingBox(), meadow=await page.locator('#word-stage').boundingBox();
    assert.equal(await page.locator('.meadow-flower canvas').count(),1);
    assert.equal(await page.locator('#bottom-label').textContent(),'Meadow bottom');
    assert(bloom && bloom.x>=meadow.x && bloom.x+bloom.width<=meadow.x+meadow.width &&
      bloom.y>=meadow.y && bloom.y+bloom.height<=meadow.y+meadow.height,shot.name+' grows inside the illustrated meadow');
    const rootDistance=parseInt(await page.locator('#bottom').textContent(),10);
    assert(rootDistance>=meadow.height*.18 && rootDistance<meadow.height*.44,shot.name+' leaves the foreground path clear');
  }
  for(const id of ['elephants','elephants-2','elephants-3']) {
    await pick.selectOption(id);
    await page.getByRole('button',{name:'Replay',exact:true}).waitFor();
    const herd=await page.locator('#bounds').boundingBox(), meadow=await page.locator('#word-stage').boundingBox();
    assert(herd && herd.width>18 && herd.x>=meadow.x && herd.x+herd.width<=meadow.x+meadow.width &&
      herd.y>=meadow.y+meadow.height*.50 && herd.y+herd.height<=meadow.y+meadow.height,id+' walks in the foreground');
  }
  for(const [width,height] of [[1024,768],[720,360]]) {
    await page.setViewportSize({width,height});
    for(const [id,layer] of [['whale3','show-visitors'],['dolphins-relay-2','show-visitors'],['parade-3','show-visitors'],['oak','show-floor'],['blooms-3','show-floor']]) {
      await page.evaluate(()=>{window.shotDraws.length=0;});
      await pick.selectOption(id);
      await page.getByRole('button',{name:'Replay',exact:true}).waitFor();
      await measure(id,layer);
    }
  }
  assert.deepEqual(await saved(page),albumBeforeViewer,'a review session never changes the album');
  await page.context().close();
}
async function checkMixedMeadow() {
  const album=newProfile();
  startLesson(album,'cat');album.lesson.i=3;collect(album);
  album.stars=400;
  album.show={tasks:92,picks:['flowers','poppy-2','moonflower-1','sunflower-1','bunnies','elephants']};
  album.settings.voice=false;album.settings.fanfare=false;
  const page=await openGame(album,'reduce',{viewport:{width:390,height:760},deviceScaleFactor:3,hasTouch:true});
  await act(page,'album');
  await page.locator('[data-act="card"][data-word="cat"]').click();await act(page,'album-encore');
  const beds=page.locator('.show-stage .meadow-flower');
  assert.deepEqual(await beds.evaluateAll(nodes=>nodes.map(n=>n.dataset.meadowFlower)),['poppy-2']);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await act(page,'encore');
  const wing=page.locator('.found.show-playing .show-stage > .show-visitors');
  await wing.waitFor();
  assert.equal(await wing.count(),1,'one visitor has the spotlight in a normal encore');
  const [lane,field,actions]=await Promise.all([wing.boundingBox(),page.locator('.found .show-stage').boundingBox(),page.locator('.found .actions').first().boundingBox()]);
  assert(lane.x>=field.x && lane.x+lane.width<=field.x+field.width && lane.y>=field.y && lane.y+lane.height<=Math.min(field.y+field.height,actions.y));
  assert.equal(await beds.count(),0,'the rabbit gets a clear meadow');
  await page.waitForFunction(()=>{
    const c=document.querySelector('.found .show-visitors');
    if(!c) return false;
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    return pixels.some((v,i)=>i%4===3 && v>180);
  },null,{timeout:15000});
  await wing.waitFor({state:'detached',timeout:16000});
  assert.equal(await beds.count(),0);
  await act(page,'encore');
  const messenger=page.locator('.found .messenger-scene');
  await page.waitForFunction(()=>document.querySelector('.messenger-drop')?.getAttribute('opacity')==='1');
  const hare=await messenger.locator('.messenger-hare image').nth(2).boundingBox();
  const card=await page.locator('.reveal-art .stamp').boundingBox();
  assert(hare.x+hare.width<card.x,'the messenger lands beside the word picture');
  assert.equal(await page.locator('.show-visitors').count(),0,'the hand-off is one scene');
  await page.context().close();
}
async function checkWritingAlignment() {
  for(const word of ['mat','ship','cake','strawberry']) {
    const p=await openGame(before(word),'reduce',devices['iPad (gen 7) landscape']);
    await act(p,'discover');
    for(let i=0;i<word.length;i++) {
      for(const [width,height] of [[1024,620],[1180,820],[1366,1024]]) {
        await p.setViewportSize({width,height});
        const layout=await p.locator('.lesson-grid').evaluate((grid,i)=>{
          const boxes=Array.from(grid.querySelectorAll('.copy-word .grapheme'),el=>el.getBoundingClientRect());
          const pads=Array.from(grid.querySelector('.pad-row').children,el=>el.getBoundingClientRect());
          const active=grid.querySelector('#inkpad').getBoundingClientRect();
          return {aligned:pads.length===boxes.length && pads.every((pad,j)=>
            Math.abs(pad.left-boxes[j].left)<1 && Math.abs(pad.right-boxes[j].right)<1 && pad.top>=boxes[j].bottom),
            savedInkAligned:Array.from(grid.querySelectorAll('.rest-writing')).every(el=>{
              const ink=el.getBoundingClientRect(),cell=el.parentElement.getBoundingClientRect();
              return Math.abs((ink.left+ink.right-cell.left-cell.right)/2)<1;
            }),
            center:Math.abs(active.left+active.width/2-boxes[i].left-boxes[i].width/2),
            width:active.width,height:active.height,overflow:document.documentElement.scrollWidth-innerWidth};
        },i);
        assert(layout.aligned && layout.savedInkAligned && layout.center<1 && layout.width>=120 && layout.height>=100 && !layout.overflow,
          word+'['+i+'] on '+width+'×'+height+' '+JSON.stringify(layout));
      }
      await nextLetter(p);
      if(i+1<word.length) assert.equal(await p.locator('.pad-row .rest-writing path').count(),i+1);
    }
    await p.locator('#blend-track').waitFor();
    await act(p,'previous-sound');
    assert.equal(await p.locator('#inkpad .ink-lines path').count(),0);
    assert.equal(await p.locator('.pad-row .rest-writing path').count(),word.length-1);
    if(word.length>3) {
      await p.setViewportSize({width:390,height:844});
      assert((await p.locator('#inkpad').boundingBox()).width>=150,'long words keep a roomy pad on phones');
    }
    await p.context().close();
  }
}
async function checkWritingBack() {
  const p=await openGame(before('mat'));
  await act(p,'discover');
  const back=p.locator('[data-act="previous-sound"]');
  assert.equal(await back.count(),0);
  await writeStroke(p);await act(p,'next-sound');await writeStroke(p);
  const ink=(await saved(p)).lesson.ink;
  assert(ink[0].length && ink[1].length);
  for(const [width,height] of [[1440,900],[1024,768],[1024,640],[844,390],[568,320],[390,740],[320,568]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const [prev,next]=await p.locator('.rest-pad>button').evaluateAll(buttons=>buttons.map(button=>{
      const cell=button.parentElement,box=button.getBoundingClientRect(),tile=cell.getBoundingClientRect();
      const ink=cell.querySelector('.rest-writing')?.getBoundingClientRect();
      return {act:button.dataset.act,centerOffset:box.left+box.width/2-tile.left-tile.width/2,
        bottom:tile.bottom-box.bottom,right:tile.right-box.right,inView:box.bottom<=innerHeight+1,
        inkClear:!ink || ink.right<=box.left+1 || ink.bottom<=box.top+1,
        width:box.width,height:box.height,icon:button.querySelector('svg').getBoundingClientRect().width};
    }));
    assert.equal(prev.act,'previous-sound');assert.equal(next.act,'next-sound');
    assert(prev.bottom>=0 && prev.bottom<=12 && prev.right>=0 && prev.right<=12 && prev.icon===26 && prev.inkClear);
    assert(Math.abs(next.centerOffset)<1 && prev.inView && next.inView,JSON.stringify({width,height,prev,next}));
    assert(Math.min(prev.height,next.height,prev.width,next.width)>=44,'Both buttons must be easy to tap');
  }
  await back.click();await p.locator('#inkpad:focus').waitFor();
  assert.equal(await p.locator('#inkpad .ink-lines path').count(),0);
  assert.deepEqual((await saved(p)).lesson.ink,[[],ink[1],[]]);
  assert(await p.locator('.rest-pad.has-ink .btn').evaluate(button=>button.getBoundingClientRect().top>=button.parentElement.querySelector('svg').getBoundingClientRect().bottom-1));
  // Next waits for her letter. It shows how to write it instead of moving on.
  await act(p,'next-sound');
  assert.equal((await saved(p)).lesson.i,0);
  await p.locator('#inkpad.demonstrate').waitFor();
  await nextLetter(p);await p.reload();
  const again=(await saved(p)).lesson.ink[0];
  assert.equal(again.length,1);
  assert.deepEqual((await saved(p)).lesson.ink,[again,ink[1],[]]);
  assert.equal(await p.locator('#inkpad .ink-lines path').count(),ink[1].length);
  await act(p,'next-sound');await writeStroke(p);await p.getByRole('button',{name:'Say my word!'}).click();
  await p.getByRole('button',{name:'Retry letter t'}).click();
  assert.equal((await saved(p)).lesson.i,2);
  assert.deepEqual((await saved(p)).lesson.ink,[again,ink[1],[]]);
  await p.context().close();
}
async function checkLongLetter() {
  const album=newProfile();album.settings.voice=false;album.settings.fanfare=false;
  album.cards.barn={found:Date.now(),ink:[[],[],[],[]]};
  const p=await openGame(album,'reduce');
  await p.goto(origin+'/#found/barn');await p.locator('.found').waitFor();
  await p.emulateMedia({reducedMotion:'no-preference'});await act(p,'encore');
  await p.waitForFunction(()=>window.clipEvents.some(([event,url])=>event==='ended'&&url.endsWith('/letters/n.mp3')));
  const events=await p.evaluate(()=>window.clipEvents.filter(([,url])=>url.includes('/letters/'))
    .map(([event,url])=>[event,url.split('/').at(-1)]));
  assert.deepEqual(events,['b','ar','n'].flatMap(name=>[['playing',name+'.mp3'],['ended',name+'.mp3']]));
  await p.context().close();
}
async function observeScoreAudio(p) {
  await p.evaluate(()=>{
    window.scoreNotes=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args) {
      const data=this.buffer.getChannelData(0), rate=this.buffer.sampleRate;
      const from=Math.floor(rate*.12), to=Math.floor(rate*.32);
      let crossings=0;
      for(let i=from+1;i<to;i++) if(data[i-1]<=0 && data[i]>0) crossings++;
      window.scoreNotes.push({hz:crossings*rate/(to-from),score:Number(document.querySelector('.stars b').textContent)});
      return start.apply(this,args);
    };
  });
}
async function checkRewardMusic() {
  const fanfare='/assets/audio/music/fanfare.mp3';
  for(const [unlocked,enabled,motion] of [
    [true,true,'no-preference'],[true,true,'reduce'],[true,false,'no-preference'],[false,true,'no-preference']
  ]) {
    const album=before('mat');
    album.settings.sparkles=true;album.settings.voice=true;album.settings.fanfare=enabled;
    album.show={tasks:3,picks:unlocked?['music']:[]};
    startLesson(album,'mat');album.lesson.i=3;
    const p=await openGame(album,motion);
    const expectMusic=enabled && unlocked;
    async function checkCue(speech) {
      await p.waitForFunction(part=>window.clipEvents.some(([event,url])=>event==='ended' && url.includes(part)),speech);
      if(expectMusic) await p.waitForFunction(file=>window.clipEvents.some(([event,url])=>event==='ended' && url===file),fanfare);
      await p.locator('.show-playing').waitFor({state:'detached'});
      const events=await p.evaluate(()=>window.clipEvents);
      const starts=events.filter(([event,url])=>event==='playing' && url===fanfare);
      assert.equal(starts.length,expectMusic?1:0,'one fanfare per unlocked, enabled celebration');
      if(expectMusic) assert(events.indexOf(starts[0])>events.findIndex(([e,url])=>e==='ended' && url.includes(speech)));
      if(await p.locator('#sticker-picker').isVisible()) await p.getByRole('button',{name:'Close sticker picker'}).click();
    }
    await act(p,'discover');await act(p,'reveal');
    await p.locator('.messenger-scene').waitFor(); // The spotlight belongs to the rabbit.
    await checkCue('/assets/audio/words/mat.mp3');
    await act(p,'review');await act(p,'start-round');
    await p.getByRole('heading',{name:'Can you read it?'}).waitFor();
    await p.evaluate(()=>{window.clipEvents.length=0;});
    while(await p.locator('.face-down').count()){
      const w=await p.locator('.face-down .word-print').getAttribute('aria-label');
      await act(p,'flip');await p.locator('[data-act="pick"][data-word="'+w+'"]').click();await act(p,'next-card');
    }
    await p.locator('.round-done').waitFor();
    await checkCue('/assets/audio/prompts/round-done.mp3');
    await p.context().close();
  }
}
async function checkLaptopReward() {
  const album=before('dog');album.settings.sparkles=true;
  startLesson(album,'dog');album.lesson.i=3;
  for(const [music,mediaOnly] of [[true,false],[false,false],[true,true]]) {
    album.settings.fanfare=music;
    const p=await openGame(album,'reduce',{viewport:{width:1343,height:760}});
    if(mediaOnly) await p.evaluate(()=>{window.AudioContext=undefined;window.webkitAudioContext=undefined;});
    await observeScoreAudio(p);
    await act(p,'discover');await act(p,'reveal');
    await p.getByRole('heading',{name:'Look what you found!'}).waitFor();
    if(await p.locator('#sticker-picker').isVisible()) await p.getByRole('button',{name:'Close sticker picker'}).click();
    for(const [width,height] of [[1343,760],[1280,680],[1440,900]]) {
      await p.setViewportSize({width,height});
      const boxes=await p.evaluate(()=>['.found','.found>.show-stage','.found-details','.found>.actions'].map(s=>document.querySelector(s).getBoundingClientRect().toJSON()));
      const [card,meadow,details,actions]=boxes;
      assert(Math.abs(meadow.x+meadow.width/2-card.x-card.width/2)<1 && details.top>=meadow.bottom-1,'The MacBook meadow is centered above the word');
      assert(actions.top>=details.bottom-1 && actions.bottom<=height+1,'Reward buttons fit a '+width+'×'+height+' laptop: '+JSON.stringify(boxes));
    }
    if(mediaOnly) {
      await p.waitForFunction(()=>window.played.filter(s=>s.includes('/star-piano-')).length===5);
      assert.deepEqual(await p.evaluate(()=>window.played.filter(s=>s.includes('/star-piano-'))),
        [1,2,3,4,5].map(n=>'/assets/audio/music/star-piano-'+n+'.mp3'));
    } else {
      if(music) await p.waitForFunction(()=>window.scoreNotes.length===5);
      assert.equal(await p.evaluate(()=>window.scoreNotes.length),music?5:0);
    }
    assert.equal(await p.locator('.found [data-act="album"]').count(),0);
    const albumTab=p.getByRole('navigation',{name:'Game pages'}).getByRole('button',{name:'My Album',exact:true});
    for(const width of [390,375,320]) {
      await p.setViewportSize({width,height:568});
      const fits=await albumTab.evaluate(el=>{
        const label=el.querySelector('span'),r=document.createRange();r.selectNodeContents(label);
        const end=document.querySelector('.mast-end').getBoundingClientRect();
        return r.getClientRects().length===1 && el.closest('nav').getBoundingClientRect().right<=end.left+1 && end.right<=innerWidth+1;
      });
      assert(fits,'My Album and the score fit on a '+width+'px phone');
    }
    await albumTab.click();await p.getByRole('heading',{name:'My word album'}).waitFor();
    assert.equal(await albumTab.getAttribute('aria-current'),'page');
    await p.context().close();
  }
}
async function checkMemoryRewardLayout(p) {
  const original=p.viewportSize(), meadowHeights=[];
  for(const height of [739,839]) {
    await p.setViewportSize({width:1341,height});
    const layout=await p.locator('.round-done').evaluate(card=>{
      const box=selector=>document.querySelector(selector).getBoundingClientRect();
      const title=card.querySelector('h1'), message=title.querySelector('.sticker-confirmation>span');
      return {meadow:box('.round-done .show-stage').height, actions:box('.round-done .actions').bottom,
        footerGap:innerHeight-box('#save-footer button').bottom,
        textScale:parseFloat(getComputedStyle(message).fontSize)/parseFloat(getComputedStyle(title).fontSize)};
    });
    assert(layout.footerGap>=8 && layout.footerGap<=24 && layout.actions<height,'The controls and save prompt fit the memory screen');
    assert(layout.textScale<=.82,'The confirmation is smaller than the round title');
    meadowHeights.push(layout.meadow);
  }
  assert(meadowHeights[1]-meadowHeights[0]>70,'The meadow expands into spare viewport height');
  await p.setViewportSize(original);
}
async function checkSaveFooter() {
  const p=await openGame(before('dog'),'reduce',{viewport:{width:1343,height:760}});
  const footer=p.getByRole('contentinfo');
  const quietSignIn=footer.getByRole('button',{name:'Sign in with Google to save your progress.'});
  const signIn=footer.getByRole('button',{name:'Sign in with Google',exact:true});
  await p.evaluate(async()=>{
    const {cloud}=await import('/cloud.js');
    let changed, signedIn=false;
    cloud.remembered=()=>signedIn;
    cloud.watch=async callback=>{changed=callback;changed(null);};
    cloud.signIn=async()=>{signedIn=true;changed({email:'reader@example.test'});};
    cloud.signOut=async()=>{signedIn=false;changed(null);};
    cloud.load=async()=>null;
    cloud.save=async()=>{};
  });
  await act(p,'discover');
  assert(await quietSignIn.evaluate(b=>b.getBoundingClientRect().top>=innerHeight-1),'The quiet footer stays below the reading screen');
  for(let i=0;i<3;i++) await nextLetter(p);
  await act(p,'reveal');
  await footer.getByText('Save your album and open it on any tablet.',{exact:true}).waitFor();
  assert.equal(await footer.getByRole('button').count(),1);
  assert((await signIn.boundingBox()).height<=40,'Desktop reward footers use the compact Google button');
  for(const [width,height] of [[1343,760],[1024,768],[390,740]]) {
    await p.setViewportSize({width,height});
    const gap=await footer.locator('p').evaluate(caption=>caption.getBoundingClientRect().top-document.querySelector('.found').getBoundingClientRect().bottom);
    assert(gap>=12 && gap<=24,'The save prompt sits directly below the rounded card at '+width+'px: '+gap);
    assert.equal(await p.locator('.found [data-act="sign-in"]').count(),0);
  }
  await signIn.click();await signIn.waitFor({state:'hidden'});
  await act(p,'parents');await act(p,'sign-out');await act(p,'dismiss');
  await signIn.waitFor({state:'visible'});
  assert((await saved(p)).cards.dog,'Signing out keeps the local album');
  await act(p,'album');await quietSignIn.waitFor({state:'visible'});
  await p.context().close();
}
async function checkLandscapeRewards() {
  const album=before('ship');
  album.settings.sparkles=true;
  album.show={tasks:8,picks:['flowers']};
  const p=await openGame(album,'no-preference',{viewport:{width:1024,height:640},hasTouch:true});
  await observeScoreAudio(p);
  await act(p,'discover');
  await p.evaluate(()=>document.fonts.ready);
  async function fits(locator) {
    const controls=await locator.all();
    assert(controls.length,'expected a visible control');
    for(const el of controls) {
      const box=await el.evaluate(node=>{
        const b=node.getBoundingClientRect(), v=visualViewport;
        return {left:b.left-v.offsetLeft,top:b.top-v.offsetTop,right:b.right-v.offsetLeft,bottom:b.bottom-v.offsetTop,
          width:b.width,height:b.height,screenWidth:v.width,screenHeight:v.height};
      });
      const label=await el.getAttribute('aria-label') || await el.textContent();
      assert(box.width>0 && box.height>0 && box.left>=0 && box.top>=0 && box.right<=box.screenWidth+1 && box.bottom<=box.screenHeight+1,
        label+' '+JSON.stringify(box));
    }
  }
  async function resize(width,height) {
    await p.setViewportSize({width,height});
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  }
  await nextLetter(p);
  for(const [width,height] of [[1024,600],[1133,650],[1180,700],[1280,720],[844,390]]) {
    await resize(width,height);
    await fits(p.locator('#inkpad, [data-act="previous-sound"], [data-act="next-sound"]'));
  }
  await act(p,'previous-sound');
  await resize(1024,640);
  for(let i=0;i<3;i++) await nextLetter(p);
  await writeStroke(p);await p.getByRole('button',{name:'Say my word!',exact:true}).click();
  await fits(p.locator('[data-act="reveal"]'));
  // Hold the artwork beyond the nominal show duration. The choice must wait for the actual end.
  let releaseArt;
  const gate=new Promise(resolve=>{releaseArt=resolve;});
  await p.route('**/assets/flower-studies/poppy-1.json',async route=>{await gate;await route.fallback();});
  const requested=p.waitForRequest('**/assets/flower-studies/poppy-1.json');
  await p.clock.install();
  await act(p,'reveal');await requested;
  const picker=p.getByRole('dialog',{name:'You earned a sticker!'});
  await p.clock.fastForward(25000);
  assert.equal(await picker.isVisible(),false);
  assert.equal(await p.evaluate(()=>scrollY),0);
  releaseArt();
  await p.locator('.found.show-playing').waitFor();
  assert.equal(await picker.isVisible(),false);
  await picker.waitFor({timeout:20000});
  const notes=await p.evaluate(()=>window.scoreNotes);
  assert.deepEqual(notes.map(n=>n.score),[1,2,3,4,5].map(i=>album.stars+i));
  assert(notes.every((n,i)=>n.hz>0 && (i===0 || n.hz>notes[i-1].hz)),JSON.stringify(notes));
  assert.equal(await p.locator('.fireworks-screen').count(),0);
  assert.equal(await p.evaluate(()=>scrollY),0);
  for(const [width,height] of [[768,1024],[320,568],[1024,640]]) {
    await resize(width,height);await fits(picker.locator('button'));
    const header=await picker.evaluate(el=>{
      const range=document.createRange();range.selectNodeContents(el.querySelector('h2'));
      const title=range.getBoundingClientRect(), dialog=el.getBoundingClientRect(), close=el.querySelector('.sticker-close').getBoundingClientRect();
      return {offset:(title.left+title.right-dialog.left-dialog.right)/2,clear:title.right<=close.left,width:close.width,height:close.height};
    });
    assert(Math.abs(header.offset)<1 && header.clear && header.width>=44 && header.height>=44,JSON.stringify(header));
  }
  const earned=await saved(p);
  const reopen=p.getByRole('button',{name:'My Stickers',exact:true});
  const box=await picker.boundingBox();
  await p.touchscreen.tap(box.x+box.width/2,box.y+5);
  assert(await picker.isVisible(),'tapping the padding inside the picker keeps it open');
  await p.touchscreen.tap(box.x-8,box.y+box.height/2);
  await reopen.and(p.locator(':focus')).waitFor();
  assert.deepEqual(await saved(p),earned,'tapping outside keeps the sticker choice available');
  await reopen.tap();await picker.waitFor();
  await p.keyboard.press('Escape');
  await reopen.and(p.locator(':focus')).waitFor();
  await fits(reopen);
  await fits(p.getByRole('button',{name:'Next word!',exact:true}));
  assert.deepEqual(await saved(p),earned);
  await act(p,'encore');await act(p,'album');
  await p.clock.fastForward(25000);
  assert.equal(await picker.isVisible(),false,'leaving a celebration cancels its pending choice');
  await p.context().close();
}
async function checkTabletActivitySpace() {
  // Four words into the stage, so the next one earns its second badge.
  const stage=STAGES[4], early=EARLIER_FINDS.filter(w=>STAGES.slice(0,4).some(s=>s.entries.some(e=>e.word===w)));
  const album=albumWith([...early,...stage.core.map(e=>e.word).filter(w=>w!=='stump').slice(0,4)],{open:5});
  album.settings.sparkles=true;
  album.settings.fanfare=false;
  album.show.picks=['rainbow','flowers'];
  startLesson(album,'stump');
  album.lesson.i=5;
  album.lesson.ink=Array.from('stump',()=>[[[20,70],[32,25],[55,65]]]);
  for(const card of Object.values(album.cards)) card.due=0;
  for(const sound of Object.values(album.sounds)) sound.due=Date.now()+86400000;
  ['belt','cat','dog','hat'].forEach((word,i)=>{album.cards[word].due=i+1;});
  const p=await openGame(album,'reduce',devices['iPad (gen 7) landscape']);
  // Both footer states can be exercised without contacting an account.
  await p.evaluate(async()=>{(await import('/cloud.js')).cloud.remembered=()=>true;});
  const landscapeSizes=[[1024,620],[1133,675],[1180,720],[1180,820],[1366,924],[1366,1024]];
  const portraitSizes=[[744,930],[768,915],[810,970],[820,1000],[820,1080],[834,1100],[1024,1260]];
  const sizes=[...landscapeSizes,...portraitSizes];
  async function measure(selector,width,height,page=p) {
    await page.setViewportSize({width,height});
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));});
    const layout=await page.locator('main>.activity').evaluate((card,selector)=>{
      const box=node=>node.getBoundingClientRect();
      const target=box(card.querySelector(selector)), panel=box(card), actions=box(card.querySelector('.actions'));
      const details=card.querySelector('.found-details');
      const footer=document.body.classList.contains('has-reward-footer') && document.querySelector('#save-footer button');
      const screen=visualViewport, bottom=screen.offsetTop+screen.height;
      return {gap:bottom-(footer?box(footer).bottom:panel.bottom),width:target.width,height:target.height,
        detailsBelow:details && box(details).top>=target.bottom-1,
        panelWidth:panel.width,inside:target.top>=panel.top && target.bottom<=actions.top+1 && target.left>=panel.left && target.right<=panel.right,
        controls:actions.bottom<=bottom && (!footer || box(footer).top>=panel.bottom),scrollX:document.documentElement.scrollWidth-innerWidth};
    },selector);
    const label=selector+' at '+width+'×'+height+' '+JSON.stringify(layout);
    assert(layout.gap>=0 && layout.gap<=26 && layout.inside && layout.controls && !layout.scrollX,label);
    return layout;
  }
  await act(p,'review');await act(p,'start-round');
  assert.equal(await p.locator('.face-down .word-print').getAttribute('aria-label'),'belt');
  assert.equal(await p.locator('[data-act=shelf]').getAttribute('aria-expanded'),'true');
  let previous;
  for(const [w,h] of sizes) {
    const read=await measure('.face-down',w,h);
    assert(read.height>=h*.32,'The reading card gets the spare height at '+w+'×'+h);
    if((w===1180 && h===820) || (w===820 && h===1080)) assert(read.height>previous.height+65);
    previous=read;
  }
  const open=await measure('.face-down',1180,720);
  await act(p,'shelf');
  assert((await measure('.face-down',1180,720)).height>open.height+25,'Closing the sound shelf enlarges the card');
  await act(p,'shelf');await act(p,'flip');await measure('.picture-picks',1180,720);
  await p.locator('[data-act=pick][data-word=belt]').click();await measure('.turned',1180,720);
  await act(p,'home');await act(p,'discover');await act(p,'reveal');
  const picker=p.locator('#sticker-picker');
  await p.locator('.badge-award').waitFor();await p.locator('.handwritten').waitFor();
  if(await picker.isVisible()) await picker.locator('[data-act=add-to-show]').first().click();
  for(const [w,h] of sizes) {
    const stage=await measure('.show-stage',w,h);
    if(w<h) {
      assert(stage.detailsBelow && stage.width>stage.panelWidth*.85 && stage.height>h/3,'The portrait meadow spans the panel above the word at '+w+'×'+h);
    } else {
      assert(stage.width>stage.panelWidth*.60 && stage.height>h*.34,'The landscape meadow uses the available space at '+w+'×'+h);
    }
    if((w===1180 && h===820) || (w===820 && h===1080)) assert(stage.height>previous.height+65);
    previous=stage;
  }
  await p.setViewportSize({width:1180,height:720});
  await p.emulateMedia({reducedMotion:'no-preference'});await act(p,'encore');
  const canvas=p.locator('.found .show-stage canvas.show-floor');
  await canvas.waitFor();
  for(const [width,height] of [[1180,720],[1180,820],[820,1080],[820,1000],[744,930]]){
    await p.setViewportSize({width,height});
    await p.waitForFunction(()=>{
      const stage=document.querySelector('.found>.show-stage'), layer=stage.querySelector('canvas.show-floor');
      return layer && Math.abs(layer.height-stage.clientHeight*devicePixelRatio)<=2 && Math.abs(layer.width-stage.clientWidth*devicePixelRatio)<=2;
    });
  }
  await act(p,'home');await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(async()=>{(await import('/cloud.js')).cloud.remembered=()=>false;});
  await p.goto(origin+'/#found/stump');await p.locator('.found').waitFor();
  assert(await p.locator('#save-footer button').isVisible());
  await measure('.show-stage',1024,620);await measure('.show-stage',1180,720);
  await act(p,'review');await act(p,'start-round');
  while(await p.locator('.face-down').count()) {
    const word=await p.locator('.face-down .word-print').getAttribute('aria-label');
    await act(p,'flip');await p.locator('[data-act=pick][data-word="'+word+'"]').click();await act(p,'next-card');
  }
  if(await picker.isVisible()) await picker.getByRole('button',{name:'Close sticker picker'}).click();
  await p.locator('.round-done').waitFor();
  assert(await p.locator('#save-footer button').isVisible());
  for(const [w,h] of [[1024,620],[1180,720],...portraitSizes]) await measure('.show-stage',w,h);
  await p.context().close();

  const firstStage=before('pig');
  firstStage.settings.sparkles=true;firstStage.settings.fanfare=false;
  startLesson(firstStage,'pig');firstStage.lesson.i=3;
  firstStage.lesson.ink=Array.from('pig',()=>[[[15,33],[68,51]]]);
  const graduate=await openGame(firstStage,'reduce',devices['iPad (gen 7) landscape']);
  await act(graduate,'discover');await act(graduate,'reveal');
  await graduate.locator('.badge-handoff').waitFor();
  if(await graduate.locator('#sticker-picker').isVisible()) await graduate.getByRole('button',{name:'Close sticker picker'}).click();
  await measure('.show-stage',1024,620,graduate);await measure('.show-stage',1180,720,graduate);
  await graduate.context().close();

  const longAlbum=before('strawberry');
  startLesson(longAlbum,'strawberry');longAlbum.lesson.i='strawberry'.length;collect(longAlbum);
  longAlbum.cards.strawberry.due=1;
  const longWord=await openGame(longAlbum,'reduce',devices['iPad (gen 7) landscape']);
  await act(longWord,'review');await act(longWord,'start-round');
  const print=longWord.locator('.face-down .word-print[aria-label="strawberry"]');
  await print.waitFor();
  for(const [w,h] of [[1024,620],[744,930],[820,1080]]) {
    await measure('.face-down',w,h,longWord);
    assert(await print.evaluate(el=>{
      const card=el.closest('button').getBoundingClientRect();
      return Array.from(el.querySelectorAll('.grapheme'),letter=>letter.getBoundingClientRect())
        .every(r=>r.width>0 && r.left>=card.left && r.right<=card.right);
    }),'Each letter of strawberry fits on the reading card at '+w+'×'+h);
  }
  for(const selector of ['.face-down','.read-card']) {
    if(selector==='.read-card') await act(longWord,'flip');
    for(const [width,height] of [[320,568],[390,844],[667,375]]) {
      await longWord.setViewportSize({width,height});
      const fits=await longWord.locator(selector).evaluate(card=>{
        const b=card.getBoundingClientRect();
        return [...card.querySelectorAll('.letter-form')].every(el=>{
          const r=el.getBoundingClientRect();return r.width>0 && r.left>=b.left-1 && r.right<=b.right+1;
        });
      });
      assert(fits,'Every letter fits '+selector+' at '+width+'px');
    }
  }
  await longWord.context().close();
}
async function checkReadingRevisions() {
  const seed=before('cake');
  seed.settings.memoryFirst=true;
  for(const card of Object.values(seed.cards)) card.due=1;
  const p=await openGame(seed);
  assert.match(await p.locator('.hero-kicker').innerText(),/4 familiar words, then a new find/i);
  await act(p,'start-round');
  assert.equal((await playRound(p)).length,4);
  await p.locator('.round-done [data-book=cat]').waitFor();
  assert.match(await p.locator('.round-done').innerText(),/earned 8 stars/);
  await act(p,'home');await p.reload();await act(p,'discover');
  for(let i=0;i<4;i++) {
    assert.match(await p.locator('.activity-heading .kicker').innerText(),new RegExp('letter '+(i+1)+' of 4','i'));
    if(i===3) assert.match(await p.locator('.activity-heading p').innerText(),/Finish the a…e team/);
    await nextLetter(p);
  }
  await act(p,'reveal');await act(p,'home');
  assert(await p.locator('.hero [data-act=start-round]').isVisible(),'a fresh discovery allows the next warm-up');
  await act(p,'album');await act(p,'scene');
  const recent=p.locator('.piece-pick:visible');
  assert.equal(await recent.count(),8);
  assert.equal(await recent.first().getAttribute('data-word'),'cake');
  await p.locator('.scene-library summary').click();
  const choice=p.locator('.scene-library .piece-pick').last();const selected=await choice.getAttribute('data-word');
  await choice.click();const board=p.locator('#clearing');
  assert(await board.evaluate(el=>el===document.activeElement && el.getBoundingClientRect().top>=0 && el.getBoundingClientRect().bottom<=innerHeight+1));
  await p.keyboard.press('Enter');assert.equal((await saved(p)).scene.at(-1).word,selected);
  await p.context().close();
}
async function checkLittleBook() {
  const album=albumWith(EARLIER_FINDS,{when:Date.now()-DAY});
  album.settings.voice=true;
  const p=await openGame(album,'reduce',{viewport:{width:1024,height:680},hasTouch:true});
  assert.equal(await p.locator('.game-picker, a[href*=numberling]').count(),0,'Numberling is not offered while it is paused');
  await p.locator('.book-kit').click();
  await act(p,'book-new');
  const next=p.locator('[data-act=book-written]'), pad=p.locator('#bookpad');
  await heard(p,'/assets/audio/words/can');
  assert(await next.isDisabled(),'she writes the word before moving on');
  for(const [width,height] of [[1024,620],[1180,820],[768,1024],[390,844],[667,375]]) {
    await p.setViewportSize({width,height});
    const box=await pad.boundingBox();
    assert(box.width>=260 && box.height>=110,'room to write at '+width+'×'+height+' '+JSON.stringify(box));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scrolling');
  }
  await p.setViewportSize({width:1024,height:680});
  async function scribble() {
    await pad.scrollIntoViewIfNeeded();
    const box=await pad.boundingBox();
    await p.mouse.move(box.x+box.width*.2,box.y+box.height*.4);await p.mouse.down();
    await p.mouse.move(box.x+box.width*.7,box.y+box.height*.65,{steps:5});await p.mouse.up();
  }
  await scribble();await act(p,'book-clear');assert(await next.isDisabled());
  await scribble();await next.click();
  const choices=p.locator('.book-choice');
  assert.equal(await p.locator('.book-maker img').count(),0,'the choices are words to read, with no pictures');
  assert.equal(await choices.count(),3);
  const word=await choices.nth(1).innerText();
  await choices.nth(1).click();
  await p.getByRole('heading',{name:'Look what you made!'}).waitFor();
  await picture(p,word,'.story-art').catch(async()=>{await p.locator('.story-art img[src*="/'+word+'.webp"]').evaluate(im=>im.decode());});
  const made=await saved(p);
  assert.deepEqual(made.book.pages.map(page=>page.words),[[word]]);
  assert.equal(made.stars,album.stars,'a page is its own reward');
  assert.equal(made.book.hand.can.lines.length,1);
  assert.equal(await p.locator('[data-act=book-word][data-word=can] .own-ink').count(),1,'the page shows her writing');
  await act(p,'book-read');
  for(const spoken of ['i','can','see','a',word]) await heard(p,'/assets/audio/words/'+spoken);
  assert.equal(await p.locator('[data-act=book-new]').count(),0,'the next page waits for two more finds');
  // A find, then a find with a page.
  for(const offered of [false,true]) {
    await act(p,'home');await act(p,'discover');
    const {word:target}=(await saved(p)).lesson;
    for(let i=0;i<target.length;i++) await nextLetter(p);
    await act(p,'reveal');await p.locator('.found').waitFor();
    assert.equal(await p.locator('.found [data-act=book-new]').count(),offered?1:0);
  }
  await act(p,'book-new');await p.reload();
  await p.getByRole('heading',{name:'My little book'}).waitFor();
  assert.deepEqual((await saved(p)).book.pages,made.book.pages,'leaving a page half made changes nothing');
  await act(p,'book-new');await scribble();await next.click();
  while(await choices.count()) await choices.first().click();
  await p.getByText('Page 2 of 2').waitFor();
  await p.getByRole('button',{name:'Page before'}).click();
  await p.getByText('Page 1 of 2').waitFor();
  await p.context().close();
}
// Every word in the album has been read alone, so the rabbit can ask for it.
function readAlone(words,options={}) {
  const when=Date.now()-2*DAY, album=albumWith(words,{when,...options});
  for(const w of words) recordRead(album,w,{},when+180000);
  return album;
}
async function checkPackingByEar() {
  const album=readAlone(EARLIER_FINDS), p=await openGame(album,'reduce',{viewport:{width:1024,height:680},hasTouch:true});
  const tile=letters=>p.locator('.pack-tile:enabled[aria-label="'+letters+' tile"]').first(), full=p.locator('.pocket.full');
  // The word is only ever spoken, so the page must not print it.
  const asked=async()=>{
    await p.waitForFunction(()=>window.played.at(-1)?.startsWith('/assets/audio/words/'));
    const word=await p.evaluate(()=>window.played.at(-1).split('/').at(-1).split('.')[0]);
    assert(!(await p.locator('main').innerHTML()).includes(word),'the page gives away '+word);
    return word;
  };
  // A finished Memory round leads on to the satchel once a day.
  await act(p,'review');await act(p,'start-round');
  for(let n=0;n<4;n++) {
    const word=await p.locator('.face-down .word-print').getAttribute('aria-label');
    await act(p,'flip');await p.locator('[data-act=pick][data-word="'+word+'"]').click();await act(p,'next-card');
  }
  assert.equal(await p.locator('.round-done [data-act=start-round]').count(),0);
  const before=await saved(p);
  await p.evaluate(()=>{window.played.length=0;});
  await act(p,'start-pack');

  const first=await asked(), units=unitsOf(first).map(u=>u.letters);
  const labels=await p.locator('.pack-tile').evaluateAll(tiles=>tiles.map(t=>t.getAttribute('aria-label').replace(' tile','')));
  const extra=labels.find(l=>!units.includes(l));
  for(const letters of [extra,...units.slice(1)]) await tile(letters).click();
  await p.locator('.pack-message').getByText(/packed/).waitFor();
  await p.waitForFunction(n=>document.querySelectorAll('.pocket.full').length===n,units.length-1);
  let now=await saved(p);
  assert.deepEqual({...now.packs[first],at:0},{tries:1,right:0,at:0,built:[extra,...units.slice(1)].join(' ')});
  assert.equal(now.stars,before.stars);
  await p.waitForFunction(w=>window.played.at(-1)?.startsWith('/assets/audio/words/'+w+'.'),first);
  await tile(units[0]).click();
  await p.getByRole('heading',{name:'You packed it!'}).waitFor();
  await picture(p,first,'.pack-found');
  now=await saved(p);
  assert.equal(now.stars,before.stars+1,'mending it earns one star');
  assert.equal(now.packs[first].tries,1,'only her first try is kept');
  assert.deepEqual([now.cards,now.sounds],[before.cards,before.sounds],'Memory is left alone');

  for(let n=1;n<3;n++) {
    await p.evaluate(()=>{window.played.length=0;});
    await act(p,'pack-next');
    const word=await asked(), sounds=unitsOf(word).map(u=>u.letters);
    if(n===1) {
      await tile(sounds[1]).click();assert.equal(await full.count(),1);
      await full.first().click();assert.equal(await full.count(),0,'a tile can come back out');
    }
    for(const letters of sounds) await tile(letters).click();
    await p.getByRole('heading',{name:'You packed it!'}).waitFor();
    assert.equal((await saved(p)).packs[word].right,1);
  }
  await act(p,'pack-next');
  await p.getByRole('heading',{name:/satchel is full/}).waitFor();
  now=await saved(p);
  assert.equal(now.stars,before.stars+5);assert.equal(now.show.tasks,before.show.tasks+1);
  assert.match(await p.locator('.round-done').innerText(),/3 words and earned 5 stars/);
  await act(p,'parents');
  await p.locator('summary',{hasText:'packed by ear (3)'}).click();
  assert.match(await p.locator('#dialog').innerText(),new RegExp(first+'[\\s\\S]*last time she packed '+now.packs[first].built));
  await p.reload();
  await p.locator('.review-intro').waitFor();
  await p.context().close();

  // The longest words must still fit, with every tile on screen and easy to tap.
  const long='stamp stump plant splash shrimp crust branch string helmet magnet planet pencil cactus'.split(' ');
  const packed=readAlone(long,{open:15});
  packed.packs=Object.fromEntries(['cat','hat','mat','dog','log','sun','pig','hen','pen','cup'].map(w=>[w,{tries:1,right:1,at:Date.now()}]));
  for(const w of Object.keys(packed.packs)) packed.cards[w]={...packed.cards.stamp,firstMatch:0,lastRead:'hint',ink:[...w].map(()=>[])};
  const q=await openGame(packed,'reduce',{hasTouch:true});
  await act(q,'review');await act(q,'start-pack');
  for(const [width,height] of [[1024,680],[1180,820],[744,1133],[820,1180],[390,740],[360,640],[844,390],[667,375]]) {
    await q.setViewportSize({width,height});
    await q.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const sizes=await q.evaluate(()=>{
      const box=s=>[...document.querySelectorAll(s)].map(el=>el.getBoundingClientRect()), card=document.querySelector('.pack-page').getBoundingClientRect();
      return {tiles:box('.pack-tile').map(b=>[b.width,b.height,b.bottom]),pockets:box('.pocket').map(b=>b.width),
        outside:box('.pack-page button,.satchel,.pack-rabbit').filter(b=>b.left<card.left || b.right>card.right).length,
        wide:document.documentElement.scrollWidth-innerWidth};
    });
    const label=width+'×'+height+' '+JSON.stringify(sizes);
    assert(sizes.pockets.length>4 && sizes.pockets.every(w=>w>=34),label);
    assert(sizes.tiles.every(([w,h])=>Math.min(w,h)>=44),label);
    assert(Math.max(...sizes.tiles.map(t=>t[2]))<=height,label);
    assert(!sizes.outside && sizes.wide<=0,label);
  }
  await q.context().close();
  console.log('Pack a word passed the spoken word, mending, taking tiles out, stars, saving, the round link and long words on eight screens.');
}
async function checkPocketTrail() {
  const finalStage=STAGES.at(-1);
  const p=await openGame(before(finalStage.core[0].word),'reduce',devices['iPad (gen 7) landscape']);
  const opener=p.locator('main .current-badge'), original=await saved(p);
  await opener.click();
  const trail=p.getByRole('dialog',{name:'My pocket trail'});
  const selectedStage=trail.locator('.trail-stage[aria-pressed=true]');
  const selectedBadge=trail.locator('.trail-choice[aria-pressed=true]');
  assert.equal(await selectedStage.getAttribute('data-trail-stage'),String(finalStage.number));
  assert.equal(await selectedBadge.getAttribute('data-trail-rank'),'1');
  assert.equal(await trail.locator('.trail-choice:disabled').count(),4);
  assert.equal(await trail.locator('.trail-stage').count(),2,'the final fold shows the two actual remaining stages');
  assert.equal(await trail.getByText('Tap a stage to see its badges.').count(),0);
  for(const [w,h] of [[1024,620],[320,568],[667,375]]) {
    await p.setViewportSize({width:w,height:h});
    assert(await trail.evaluate(d=>{
      const area=d.getBoundingClientRect();
      return d.scrollWidth<=d.clientWidth+1 && d.scrollHeight<=d.clientHeight+1 &&
        [...d.querySelectorAll('button:enabled')].every(button=>{
          const b=button.getBoundingClientRect();
          return b.width>=44 && b.height>=44 && b.left>=area.left && b.right<=area.right && b.top>=area.top && b.bottom<=area.bottom;
        });
    }),'The trail and its controls fit at '+w+'×'+h);
  }
  await trail.getByRole('button',{name:'Stages 6–10'}).click();
  await trail.locator('[data-trail-stage="7"]').click();
  await trail.locator('[data-trail-rank="2"]').click();
  assert.match(await selectedStage.locator('img').getAttribute('src'),/golden-poppy-2\.webp$/);
  assert.equal(await selectedStage.locator('.trail-count').innerText(),'5 / 5');
  await trail.getByRole('button',{name:'Stages 1–5'}).click();
  await trail.getByRole('button',{name:'Stages 6–10'}).click();
  assert.equal(await selectedStage.getAttribute('data-trail-stage'),'7');
  assert.equal(await selectedBadge.getAttribute('data-trail-rank'),'2');
  await selectedBadge.press('ArrowRight');
  assert.equal(await selectedBadge.getAttribute('data-trail-rank'),'3');
  await p.keyboard.press('Escape');
  await opener.and(p.locator(':focus')).waitFor();
  assert.deepEqual(await saved(p),original,'browsing badges leaves the saved album intact');
  await p.context().close();
}
async function checkFirstVisit() {
  const fresh=await openGame();
  await act(fresh,'album');await act(fresh,'stickers');
  await fresh.getByRole('heading',{name:'Your first sticker goes here'}).waitFor();
  assert.equal(await fresh.locator('.gallery-card').count(),0);
  await fresh.getByRole('button',{name:'Back to my word album'}).click();
  await act(fresh,'discover');await traceAndBlend(fresh,'cat');
  const picker=fresh.getByRole('dialog',{name:'You earned a sticker!'});
  await picker.getByRole('button',{name:'Close sticker picker'}).click();
  assert.deepEqual((await saved(fresh)).show.picks,[]);
  const starter=fresh.getByRole('button',{name:'Level 1, view Oak keepsakes badge 1'});
  assert((await starter.locator('img').getAttribute('src')).endsWith('/oak-1.webp'));
  await fresh.locator('.badge-award img').evaluate(im=>im.decode());
  await fresh.locator('summary.stars').click();
  const firstMeter=fresh.getByRole('progressbar',{name:'Progress to badge 2'});
  assert.deepEqual(await firstMeter.evaluate(meter=>[meter.value,meter.max]),[1,3]);
  await fresh.locator('.badge-pocket .badge-pin').click();
  const firstTrail=fresh.getByRole('dialog',{name:'My pocket trail'});
  assert.equal(await firstTrail.locator('.trail-stage:enabled').count(),1);
  assert.equal(await firstTrail.locator('.trail-stage:disabled').count(),4);
  assert.equal(await firstTrail.locator('.trail-choice:enabled').count(),1);
  assert.equal(await firstTrail.locator('.trail-ranges').count(),0);
  await firstTrail.getByRole('button',{name:'Close',exact:true}).click();
  await fresh.keyboard.press('Escape');
  await fresh.locator('.badge-award .badge-pin').click();
  await firstTrail.getByRole('heading',{name:'Oak keepsakes'}).waitFor();
  await fresh.keyboard.press('Escape');
  const actions=fresh.locator('.found>.actions>button');
  const actionPositions=()=>actions.evaluateAll(buttons=>buttons.map(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();return [el.textContent.trim(),x,y,width,height];
  }));
  const originalActions=await actionPositions();
  assert.equal(originalActions.length,3);
  await act(fresh,'reward-stickers');
  await picker.locator('.show-pick[data-pick="rainbow"]').press('Enter');
  const chosen=fresh.getByRole('heading',{name:'You picked Rainbow · Level 1!',exact:true,level:1});
  await chosen.and(fresh.locator(':focus-visible')).waitFor();
  assert.equal(await chosen.evaluate(el=>getComputedStyle(el).outlineStyle),'none','keyboard focus should not frame the full reward card');
  assert(await chosen.locator('.sticker-name').evaluate(el=>parseFloat(getComputedStyle(el).borderBottomWidth)>0));
  assert.equal(await chosen.locator('.sticker-confirmation>span').evaluate(el=>getComputedStyle(el).animationName),'none');
  assert.equal(await chosen.locator('.sticker-confirmation>span').evaluate(el=>getComputedStyle(el,'::before').animationName),'none');
  await fresh.keyboard.press('Tab');
  const hearCat=fresh.getByRole('button',{name:'Hear cat',exact:true});
  await hearCat.and(fresh.locator(':focus-visible')).waitFor();
  assert.equal(await hearCat.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
  assert.deepEqual(await actionPositions(),originalActions,'choosing a sticker keeps every reward button in place');
  const earned=await saved(fresh);
  await act(fresh,'reward-stickers');await fresh.reload();
  await fresh.getByRole('heading',{name:'My Stickers',exact:true}).waitFor();
  assert.equal(await fresh.locator('#shelf').isVisible(),false);
  assert.deepEqual(await fresh.locator('.gallery-card').evaluateAll(cards=>cards.map(c=>c.dataset.id)),['rainbow']);
  const rainbow=fresh.getByRole('button',{name:/^Play Rainbow/});
  await rainbow.click();
  await fresh.waitForFunction(()=>{
    const canvas=document.querySelector('.gallery-card.is-playing canvas');
    return canvas && canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3 && v);
  });
  await rainbow.waitFor();
  await rainbow.press('Enter');
  await fresh.getByRole('button',{name:/^Stop Rainbow/}).click();
  assert.deepEqual(await saved(fresh),earned,'sticker replays never earn or spend anything');
  await fresh.context().close();
}
async function checkGraduation() {
  const original=STAGES[0].entries.map(e=>e.word), ink=[[[20,25],[60,65]]];
  const seed={version:1,stars:55,settings:{sounds:[...new Set(original.join(''))].sort().join(''),voice:false,memoryFirst:false},
    cards:Object.fromEntries(original.slice(0,-1).map(w=>[w,{found:1,box:3,due:Date.now()+1e9,reviews:1,ink:[ink,[],[]]}])),
    lesson:{word:'pig',i:1,ink:[ink,[],[]],help:false},scene:[{word:'cat',x:30,y:42}]};
  const p=await openGame(seed,'no-preference');
  await act(p,'album');await p.locator('[data-act=card][data-word=cat]').click();
  await picture(p,'cat','.card-dialog');await p.locator('.card-dialog .handwritten').waitFor();await act(p,'dismiss');
  await act(p,'home');await act(p,'discover');await traceAndBlend(p,'pig',1);
  await p.getByText(/Stage 2 is open!/).waitFor();
  const graduation=p.locator('.badge-award img');
  assert.deepEqual(await graduation.evaluateAll(async images=>{
    await Promise.all(images.map(im=>im.decode()));
    return images.map(im=>new URL(im.src).pathname.split('/').at(-1));
  }),['oak-5.webp','poppy-1.webp']);
  const handoff=p.getByRole('button',{name:'Stage 2 is open! View Poppy ribbons progress'});
  await p.locator('.badge-handoff .badge-pin').click();
  await p.getByRole('dialog',{name:'My pocket trail'}).getByRole('heading',{name:'Poppy ribbons'}).waitFor();
  await p.keyboard.press('Escape');
  const stars=p.locator('summary.stars');
  await handoff.locator('strong').click();
  await p.locator('.badge-menu[open] .badge-pocket').getByRole('heading',{name:'Poppy ribbons'}).waitFor();
  await stars.and(p.locator(':focus')).waitFor();
  assert.deepEqual(await p.getByRole('progressbar',{name:'Progress to badge 2'}).evaluate(meter=>[meter.value,meter.max]),[0,4]);
  await p.keyboard.press('Escape');
  await handoff.focus();await p.keyboard.press('Enter');
  assert(await p.locator('.badge-menu').evaluate(menu=>menu.open && menu.querySelector('summary').getBoundingClientRect().top>=-1));
  await p.keyboard.press('Escape');
  await act(p,'parents');await p.locator('[data-class-sound=sh]').uncheck();await act(p,'dismiss');
  await act(p,'album');
  const oldStage=p.locator('.album-stage').first();
  await oldStage.locator('summary').click();
  const oldBadge=oldStage.getByRole('button',{name:'Oak keepsakes, badge 5 of 5'});
  await oldBadge.click();
  const trail=p.getByRole('dialog',{name:'My pocket trail'});
  const inspected=trail.locator('.trail-choice[aria-pressed=true]');
  await inspected.locator('img').evaluate(im=>im.decode());
  assert.equal(await inspected.getAttribute('data-trail-rank'),'5');
  await trail.locator('[data-trail-stage="2"]').click();
  await trail.getByRole('heading',{name:'Poppy ribbons'}).waitFor();
  assert.equal(await inspected.getAttribute('data-trail-rank'),'1');
  await act(p,'dismiss');
  await oldBadge.and(p.locator(':focus')).waitFor();
  await p.locator('[data-act=stage-discover][data-stage="2"]').click();
  await p.locator('.copy-word[aria-label='+STAGES[1].core.find(e=>!e.sounds.includes('sh')).word+']').waitFor();
  await act(p,'parents');await p.locator('[data-class-sound=sh]').check();await act(p,'dismiss');
  await act(p,'album');await p.locator('.album-stage[open] [data-act=stage-discover]').click();
  await p.locator('.copy-word[aria-label=ship]').waitFor();
  await act(p,'letter-help');await p.waitForFunction(()=>window.played.includes('/assets/audio/letters/sh.mp3'));
  await traceAndBlend(p,'ship');
  await p.waitForFunction(()=>window.played.includes('/assets/audio/words/ship.mp3'));
  const played=await p.evaluate(()=>window.played);
  const finale=played.slice(played.lastIndexOf('/assets/audio/blends/ship.mp3')+1).filter(path=>path.includes('/letters/'));
  assert.deepEqual(finale,['sh','i','p'].map(c=>'/assets/audio/letters/'+c+'.mp3'));
  await p.reload();await picture(p,'ship','.reveal-art');
  assert.deepEqual((await saved(p)).cards.cat.ink[0],ink);
  await p.clock.setFixedTime(new Date(Date.now()+180000));
  await act(p,'review');await act(p,'start-round');
  const startingScore=(await saved(p)).stars, score=p.locator('summary.stars b');
  let answers=0, returned=false;
  let reviewedShip=false;
  while(await p.locator('.face-down').count()) {
    const word=await p.locator('.face-down .word-print').getAttribute('aria-label');
    assert.equal(await p.locator('.picture-pick').count(),0);
    // The card she missed is back for one more look, after all the others.
    if(word==='ship' && reviewedShip) {
      returned=true;
      await p.getByText('One more look').waitFor();
      await act(p,'flip');await p.locator('[data-act=pick][data-word=ship]').click();
      assert.equal((await saved(p)).stars,startingScore+(++answers),'the second look earns one star');
      await act(p,'next-card');
      continue;
    }
    if(word==='ship'){
      if(!await p.locator('[data-letter=sh]').isVisible())await act(p,'shelf');
      await p.locator('[data-letter=sh]').click();reviewedShip=true;
    }
    await act(p,'flip');await picture(p,word,'.picture-picks');
    if(word==='ship'){
      await p.locator('[data-act=pick]:not([data-word=ship])').first().click();
      await p.waitForFunction(()=>window.played.includes('/assets/audio/blends/ship.mp3'));
    }
    await p.locator('[data-act=pick][data-word="'+word+'"]').click();
    assert.equal(await score.innerText(),String(startingScore),'Memory holds earned stars until their flights');
    const worth=word==='ship'?0:2;answers+=worth;
    assert.equal((await saved(p)).stars,startingScore+answers,'an answered card is already saved');
    await p.locator('.turned').waitFor();
    const stars=await p.locator('.turned .memory-star').evaluateAll(all=>all.map(el=>el.getBoundingClientRect().x));
    assert.equal(stars.length,worth);
    if(worth===2) assert(stars[0]-stars[1]>=20,'both stars can be seen');
    await act(p,'next-card');
  }
  await p.getByRole('heading',{name:'Round complete!'}).waitFor();
  assert(reviewedShip && returned);assert.equal((await saved(p)).cards.ship.lastRead,'retry');
  const roundPicker=p.getByRole('dialog',{name:'You earned a sticker!'});
  await roundPicker.locator('[data-pick="music"]').click({timeout:20000});
  assert.equal(await score.innerText(),String(startingScore+answers));
  const pickedMusic=p.getByRole('heading',{name:'You picked Music!',exact:true,level:1});
  await pickedMusic.waitFor();
  assert.equal(await pickedMusic.locator('.sticker-confirmation>span').evaluate(el=>getComputedStyle(el).animationName),'sticker-picked');
  const preview=p.locator('.round-done.show-playing');
  await preview.waitFor();await preview.waitFor({state:'hidden',timeout:20000});
  assert.equal(await roundPicker.isVisible(),false,'finishing the chosen animation must not offer another sticker');
  await checkMemoryRewardLayout(p);
  await act(p,'album');await act(p,'stickers');
  await p.getByRole('button',{name:'Play Music',exact:true}).waitFor();
  await act(p,'album');await p.locator('.album-stage[open] [data-act=stage-bonus]').click();
  await traceAndBlend(p,'shop');await p.getByText('Bonus find',{exact:true}).waitFor();
  await p.context().close();
  for(const w of ['cake','strawberry']) {
    const later=await openGame(before(w));await act(later,'discover');await traceAndBlend(later,w);
    await later.reload();await picture(later,w,'.reveal-art');await act(later,'album');
    await later.locator('[data-act=card][data-word="'+w+'"]').click();
    await picture(later,w,'.card-dialog');await later.context().close();
  }
  console.log('Chromium passed word and memory sticker awards, album replay, reading and writing, stage and badge progression, sound shelf and bonus words.');
}
// `--only=trail,book` runs just those parts, so several can run side by side.
const checks={
  picnic:checkPicnic, adventures:checkReadingAdventures, revisions:checkReadingRevisions, alignment:checkWritingAlignment,
  updates:checkHomeScreenUpdates, trail:checkPocketTrail, hourglass:checkPracticeHourglass, tablet:checkTabletActivitySpace,
  narration:checkNarration, book:checkLittleBook, packing:checkPackingByEar, deferred:checkDeferredStickers, back:checkWritingBack, long:checkLongLetter,
  laptop:checkLaptopReward, footer:checkSaveFooter, celebration:checkCelebrationSize, mixed:checkMixedMeadow,
  landscape:checkLandscapeRewards, first:checkFirstVisit, graduation:checkGraduation, music:checkRewardMusic
};
try {
  const only=process.argv.find(arg=>arg.startsWith('--only='))?.slice(7).split(',');
  const names=only || (process.argv.includes('--picnic')?['picnic']:process.argv.includes('--narration')?['adventures','narration']:
    process.argv.includes('--reward-music')?['music']:tabletWebKit?Object.keys(checks).slice(0,8):Object.keys(checks));
  for(const name of names) {
    assert(checks[name],'No check called '+name);
    const from=Date.now();
    await checks[name]();
    console.log((tabletWebKit?'WebKit':'Chromium')+' passed '+name+' in '+Math.round((Date.now()-from)/1000)+' s');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
