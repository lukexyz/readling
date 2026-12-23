import {icon, forms, letterForm} from './drawings.js';
import {finaleScenery, launchFinale, cancelFinale, planShow, planReward, rewardSticker} from './finale.js';
import {prepareStarPiano, playStarNote, stopStarPiano} from './star-piano.js';
import {createPracticeTimer,practiceControls} from './practice.js';
import {badgeArt,mountPocketTrail} from './pocket-trail.js';
import {mountCelebrationCards} from './celebration-cards.js';
import {playRecording, recording, VOICE_REVISION} from './voice-lines.js';
import {question, retry, storyRetry, storyKeyFor} from './story-lines.js';
import {SOUNDS,displaySound} from './phonics.js';
import {WORDS, TALES, STAGES, ENTRIES, unitsOf, soundsOf, ALPHABET, CLASS_SOUNDS, KEY, DAY, SHOW, SHOW_GROUPS, BADGES_PER_STAGE, clamp, newProfile, normalise, stageProgress, availableWords, findNext, getLevel, startLesson, letterReady, collect, answerLetter, dueWords, reviewQueue, pictureChoices, recordRead, starsFor, readAgain, finishTask, showChoices, showDue, addToShow, mergeAlbum, packAlbum, swapPairs, pathData} from './game.js';
import {bookmark, nextStory, openLetter, planLetter, readingDay, readableBooks, setReadAloud, storyWords} from './adventures.js';
import {bookshelf, letterPage, letterProgress, plate, storySpread} from './storybook.js';
import {cloud} from './cloud.js';
import {addPage, frameOf, nextPage, pageDue, sentenceParts} from './my-book.js';
import {bookPage, fillPage, writePage} from './book-pages.js';
import {canPack, mendPack, packRound, packTray, recordPack, wordFrom, wrongPockets} from './pack-word.js';
import {packPage, packProgress} from './pack-page.js';
const $ = (selector, root=document)=>root.querySelector(selector);
const main=$('#main');
const dialog=$('#dialog');
const stickerPicker=$('#sticker-picker');
const saveFooter=$('#save-footer');
const currentRelease=document.querySelector('meta[name="readling-release"]')?.content;
let checkingRelease=false;
let updateReady=false;
const practice=createPracticeTimer(announce,isReadingWord);
const compactShelf=matchMedia('(max-width:590px), (orientation:landscape) and (max-height:520px)');
const sound = new Audio();
sound.preload='auto';
let blendCues={};
fetch('./assets/audio/blends/cues.json?v='+VOICE_REVISION).then(r=>r.json()).then(cues=>{blendCues=cues;}).catch(()=>{});
let profile=readSaved();
let shelfOpen=!compactShelf.matches;
let view='';
let lastFound=null;
let round=null;
let story=null;
let draft=null;
let bookAt=null;
let freshPage=false;
let letterTurned=false;
const postKey='readling.meadow-post';
let postDay='';
try {postDay=sessionStorage.getItem(postKey);} catch { /* One invitation while this page is open. */ }
const warmupKey='readling.warmup-finds';
let warmupFinds=null;
try {warmupFinds=sessionStorage.getItem(warmupKey);} catch { /* A round can still finish in memory. */ }
let swap=null;
let pack=null;
let chosenSticker=null;
let lastRoute='';
let lastFocus=null;
let toastTimer=0;
let playbackId=0;
let settlePlayback=null;
let audioTarget='';
let lastRevealRoute='';
let saveTrouble=false;
let classChanged=false;
let guideTimer=0;
let account=null;
let watching=false;
let syncing=false;
let syncAgain=false;
let syncTimer=0;
let syncTrouble=false;
let starsHeld=0;
let rewardSequence=0;
let encores=0;
let stickerCards=null;
let trial=null;
let trialRosette=false;
let trialTimeline=true;

function readSaved() {
  try {return normalise(JSON.parse(localStorage.getItem(KEY)));} catch {return newProfile();}
}
function store() {
  try {localStorage.setItem(KEY,JSON.stringify(profile));}
  catch {
    try {localStorage.setItem(KEY,packAlbum(profile,1500000));}
    catch {if(!saveTrouble) notice('This browser could not save your album. You can download a copy in Grown-ups.'); saveTrouble=true;}
  }
}
function save() {
  store();
  if(account) {clearTimeout(syncTimer);syncTimer=setTimeout(sync,2000);}
}
// Saving to Google reads the saved copy first and combines it with this tablet's album,
// so two tablets that have both been played on never overwrite each other.
async function sync() {
  clearTimeout(syncTimer);
  if(!account) return;
  if(syncing) {syncAgain=true;return;}
  syncing=true;
  let trouble=false;
  try {
    const theirs=await cloud.load(), was=JSON.stringify(profile);
    if(theirs) mergeAlbum(profile,normalise(JSON.parse(theirs)));
    if(JSON.stringify(profile)!==was) {
      store();
      // A page she may be in the middle of is left alone and shows the new finds on her next move.
      if(!dialog.open && ['home','album','review','stickers','stories','letter'].includes(view) || !dialog.open && view==='book' && !draft) render(); else drawHeader();
    }
    const ours=packAlbum(profile);
    if(ours!==theirs) await cloud.save(ours);
  } catch {trouble=!!account;}
  syncing=false;
  if(trouble!==syncTrouble) {syncTrouble=trouble;drawAccount();}
  if(syncAgain) {syncAgain=false;sync();}
}
function watchAccount() {
  if(!cloud.on || watching) return;
  watching=true;
  cloud.watch(user=>{
    account=user;syncTrouble=false;drawAccount();
    if(user) sync();
  }).catch(()=>{watching=false;syncTrouble=cloud.remembered();drawAccount();});
}
// When the tablet wakes or comes back online, fetch what her other tablet saved and send what this one could not.
function wake() {
  if(cloud.remembered()) {watchAccount();sync();}
}
function applyUpdateAtMenu() {
  if(!updateReady || document.hidden || !navigator.onLine || dialog.open || saveTrouble) return;
  if(['home','album','review'].includes(view)) {
    updateReady=false;
    location.reload();
  }
}
async function checkForUpdate() {
  if(!currentRelease || checkingRelease || document.hidden) return;
  checkingRelease=true;
  try {
    const response=await fetch('./release.txt',{cache:'no-store'});
    if(response.ok) {
      const latest=(await response.text()).trim();
      if(/^[a-f0-9]{20}$/.test(latest)) updateReady=latest!==currentRelease;
    }
  } catch {updateReady=false;} // Keep playing when the iPad wakes up offline.
  finally {checkingRelease=false;}
  applyUpdateAtMenu();
}
function notice(message) {
  const el=$('#toast'); el.textContent=message; el.hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.hidden=true,4200);
}
function announce(message) {$('#announcement').textContent=message;}
function stopSound() {
  playbackId++;
  settlePlayback?.();
  sound.pause();
  sound.onended=null; sound.onerror=null; sound.onplaying=null;sound.ontimeupdate=null;
  audioTarget='';
  document.querySelectorAll('.sounding').forEach(el=>el.classList.remove('sounding'));
}
function narrate(id,options) {
  if(profile.settings.voice) return playClip('prompts',id,options);
}
function playClip(type, name, options={}) {
  stopSound();
  const id=playbackId;
  let ended,started,timer;
  const completion=new Promise(resolve=>{ended=resolve;});
  completion.started=new Promise(resolve=>{started=resolve;});
  function settle() {
    clearTimeout(timer);started();ended();
    if(settlePlayback===settle) settlePlayback=null;
  }
  settlePlayback=settle;
  function watchdog() {clearTimeout(timer);timer=setTimeout(settle,4500);}
  audioTarget=type+':'+name;
  const els=type==='letters' ? document.querySelectorAll(`[data-letter="${name}"]`) : [];
  els.forEach(el=>el.classList.add('sounding'));
  function finish(played) {
    if(id!==playbackId) return;
    settle();
    audioTarget='';els.forEach(el=>el.classList.remove('sounding'));
    if(played) options.end?.();
    else notice('That sound could not play. Tap again to retry.');
  }
  sound.onended=()=>finish(true);
  sound.onplaying=()=>{if(id===playbackId){started();watchdog();options.playing?.();}};
  sound.ontimeupdate=()=>{if(settlePlayback===settle) watchdog();};
  watchdog();
  const src=recording(type,type==='letters'?SOUNDS[name].audio:name);
  playRecording(sound,src,()=>finish(false),{rate:options.rate,retry:['stories','words','tales','prompts'].includes(type)});
  return completion;
}
function readStoryLine(text,end) {
  return playClip('stories',storyKeyFor(text),{end});
}
function count() {return Object.keys(profile.cards).length;}
function latestFind() {
  return Object.keys(profile.cards).sort((a,b)=>profile.cards[b].found-profile.cards[a].found)[0] || '';
}
function eligibleLesson() {
  const l=profile.lesson;
  return l && (profile.cards[l.word] || availableWords(profile).includes(l.word));
}
function isReadingWord() {
  return view==='learn' || view==='letter' || (view==='round' && round.i<round.words.length && !round.solved) ||
    (view==='swap' && !swap?.solved) || (view==='pack' && !!pack.word && !pack.solved);
}
function primaryAction() {
  // Cards that are due come before a new word. One finished round is enough until her next find.
  if(profile.settings.memoryFirst && warmupFinds!==String(count()) && dueWords(profile).length) return 'start-round';
  if(eligibleLesson() || findNext(profile)) return 'discover';
  return count()>1 ? 'review' : 'parents';
}
function invitation() {
  if(profile.lesson || postDay===readingDay(Date.now())) return null;
  return planLetter(profile,availableWords(profile));
}
function discoverButton(label='Next word!',symbol='arrow',style='primary') {
  if(invitation()) return action('Open my letter','open-letter','leaf',style);
  return action(label,'discover',symbol,style);
}
function storyButton(book,style='primary') {
  const label=profile.stories[book.id]?'Keep reading':'Read my story';
  return `<button type="button" class="btn ${style}" data-act="open-book" data-book="${book.id}">${icon('book',19)} ${label}</button>`;
}
// Stickers and pages take turns. When a sticker is waiting to be picked, the page comes after the next find.
function pageOffered() {
  return pageDue(profile) && !(profile.settings.sparkles && showDue(profile));
}
function bookButton(style='primary') {
  return action(profile.book.pages.length?'Write a new page':'Make a book','book-new','pen',style);
}
function afterBook() {
  const next=nextStory(profile);
  if(next) return storyButton(next);
  const act=primaryAction();
  if(act==='discover') return discoverButton(eligibleLesson()?'Continue my word':'Next word!');
  return act==='start-round'?action('Start warm-up',act):action('Back to the woods','home','home');
}
function finishDiscovery(found) {
  practice.wordRead();
  lastFound=found;save();go('found/'+found.word,{offerSticker:found.fresh});
  if(!$('.victory')) playClip('words',found.word);
}
function startOrResume(word) {
  const next=word || (eligibleLesson()?profile.lesson.word:findNext(profile));
  if(!next) {go(count()?'review':'home'); return;}
  if ((word || profile.lesson?.word!==next) && !startLesson(profile,next)) return;
  save(); go('learn'); 
  narrate(profile.lesson.i===next.length?'blend-word':'sound-write');
}
function afterNavigate() {
  window.scrollTo({top:0,behavior:'instant'}); main.focus({preventScroll:true});
}
function go(route,options) {
  if(dialog.open) dialog.close();
  stopSound();
  if((route==='learn' || route==='round') && profile.settings.sparkles && profile.settings.fanfare) prepareStarPiano();
  if(location.hash.slice(1)!==route) {
    history.pushState(null,'','#'+route);
  }
  render(options); afterNavigate();
}
function render({offerSticker=false}={}) {
  rewardSequence++;
  stickerCards?.destroy();stickerCards=null;
  if(stickerPicker.open) stickerPicker.close();
  cancelFinale();stopStarPiano();
  const raw=location.hash.slice(1);
  const [route,arg]=raw.split('/');
  view=route || 'home';
  if(view!=='round') round?.pending.clear();
  if(view!=='book') {draft=null;bookAt=null;freshPage=false;}
  if (view==='learn' && !profile.lesson) view='home';
  if (view==='learn' && !eligibleLesson()) view='home';
  if (view==='found' && (!WORDS.includes(arg) || !profile.cards[arg])) view='album';
  if ((view==='scene' && count()<3) || (view==='swap' && !swapPairs(profile).length)) view='album';
  if (view==='round' && !round) view='review';
  if (view==='pack' && !pack) view='review';
  if(view==='letter') {
    const letter=profile.letters[arg];
    const allowed=new Set(availableWords(profile));
    if(letter?.outcome!=='open' || profile.lesson || !letter.options.every(w=>allowed.has(w) && !profile.cards[w])) view='home';
  }
  if(view!=='letter') letterTurned=false;
  if(view==='story' || view==='stories') {
    const unlocked=readableBooks(profile);
    if(!unlocked.length) view='home';
    else if(view==='story') {
      const book=unlocked.find(b=>b.id===arg);
      if(!book) view='stories';
      else if(story?.book!==book) story={book,index:(profile.stories[book.id]||0)%book.pages.length,shown:false,retry:false};
    }
  }
  if(view!=='story') story=null;
  if(!['home','learn','found','album','stickers','review','round','scene','swap','pack','letter','stories','story','book'].includes(view)) view='home';
  if (view==='learn' && lastRoute!=='learn') shelfOpen=!compactShelf.matches;
  lastRoute=view;
  drawHeader(); drawShelf();
  const pages={home:homePage,learn:lessonPage,found:()=>foundPage(arg),album:albumPage,stickers:stickersPage,
    review:reviewPage,round:roundPage,scene:scenePage,swap:swapPage,pack:packWordPage,
    letter:()=>back()+letterPage(wordPrint(arg),profile.letters[arg],letterTurned),
    stories:()=>back()+bookshelf(profile), book:littleBook,
    story:()=>back('stories','Tiny stories')+storySpread(story.book,story,
      story.shown && story.index===story.book.pages.length-1 ? afterBook() : '')};
  main.innerHTML=pages[view]();
  drawSaveFooter();
  if(view==='found' && raw!==lastRevealRoute) {
    const fresh=lastFound?.word===arg && lastFound.fresh;
    const rank=fresh?revealBadge(lastFound):0;
    celebrate({word:arg,stars:fresh?5:0,held:fresh,tier:rank,badgeSrc:rank?badgeArt(stageOf(arg),rank):'',offerSticker});
  }
  lastRevealRoute=view==='found'?raw:'';
  if(view==='learn') bindLesson();
  if(view==='book' && draft) bindBookPad();
  if(view==='scene') bindScene();
  if(view==='stickers' && profile.show.picks.length) {
    const picks=profile.show.picks, earned=SHOW.filter(s=>picks.includes(s.id));
    stickerCards=mountCelebrationCards($('#sticker-cards'),earned,{
      picks, finds:Object.keys(profile.cards), handwriting:profile.cards, word:latestFind() || 'cat', musicEnabled:()=>profile.settings.fanfare
    });
  }
  const pageTitle={learn:'Sound & write',found:'Word found',album:'My word album',stickers:'My Stickers',review:'Memory game',
    round:'Memory game',scene:'Story clearing',swap:'Sound swap',pack:'Pack a word',letter:'Meadow post',stories:'Tiny stories',book:'My little book',story:story?.book.title}[view];
  document.title=pageTitle ? pageTitle+' · Readling' : 'Readling · The Word Woods';
  applyUpdateAtMenu();
}
function drawHeader() {
  const timerFocused=document.activeElement===practice.button;
  const tabs=[['home','compass','Play'],['album','album','My Album'],['review','memory','Memory']];
  const active=['round','review','swap','pack'].includes(view)?'review':['album','scene','stickers','stories','story','book'].includes(view)?'album':'home';
  $('#masthead').innerHTML=`<div class="wrap mast-row">
    <button class="brand" data-act="home" aria-label="Readling, back to the woods"><img src="./assets/readling.svg" width="40" height="40" alt=""><span>Readling</span></button>
    <nav class="tabs" aria-label="Game pages">${tabs.map(([route,sym,text])=>`<button class="tab ${active===route?'selected':''}" ${active===route?'aria-current="page"':''} data-act="${route}">${icon(sym,18)}<span>${text}</span></button>`).join('')}</nav>
    <div class="mast-end"><details class="badge-menu" id="stage-progress"><summary class="stars" aria-label="${visibleStars()} stars, my badges">${icon('star',21)} <b>${visibleStars()}</b><span class="star-label"> stars</span><span class="badge-caret" aria-hidden="true"></span></summary>
    ${badgePocket()}</details>
    <span class="mast-rule"></span><button class="parents-link" data-act="parents" aria-label="Grown-ups and settings">${icon('gear',20)}<span>Grown-ups</span></button></div>
  </div>`;
  $('#masthead .mast-end').prepend(practice.button);
  practice.refresh();
  if(timerFocused) practice.button.focus({preventScroll:true});
}
function drawShelf() {
  const shelf=$('#shelf');
  const reading=view==='learn' || (view==='round' && round.i<round.words.length && !round.solved)
    || (view==='swap' && !swap?.solved);
  shelf.hidden=!reading;
  if(!reading) {shelf.replaceChildren();return;}
  const current=view==='learn'?profile.lesson.word:view==='round'?round.words[round.i]:swap?.b;
  const teams=[...new Set(soundsOf(current))].filter(id=>!ALPHABET.includes(id) || id.length!==1);
  shelf.innerHTML=`<section class="wrap shelf ${shelfOpen?'open':''}" aria-label="Sound shelf">
    <button class="shelf-toggle" data-act="shelf" aria-expanded="${shelfOpen}" aria-controls="letter-rack">${icon('sound',19)}
    <span>Sound shelf</span>${icon('down',14)}</button>
    <div id="letter-rack" class="rack-wrap" ${shelfOpen?'':'hidden'}><div class="letter-rack">${[...ALPHABET].map(c=>`<button class="key ${audioTarget==='letters:'+c?'sounding':''}" data-letter="${c}" aria-label="Hear ${c==='q'?'qu as in quit':c==='x'?'x as in box':c+' sound'}">${c==='q'?'q<small>u</small>':c}</button>`).join('')}</div>
    ${teams.length?`<div class="word-teams"><small>In this word</small>${teams.map(id=>`<button class="key" data-letter="${id}" aria-label="Hear ${displaySound(id)} sound">${displaySound(id)}</button>`).join('')}</div>`:''}</div>
    ${shelfOpen?'':'<span class="shelf-closed">a b c … z</span>'}
  </section>`;
}
function action(label,act,sym='arrow',style='primary') {
  return `<button type="button" class="btn ${style}" data-act="${act}">${sym==='play'?icon(sym,18):''}<span>${label}</span>${sym&&sym!=='play'?icon(sym,19):''}</button>`;
}
function back(act='home',label='Back to the woods') {
  return `<button class="back" data-act="${act}">${icon('back',16)} ${label}</button>`;
}
function wordImage(word,cls='') {
  return `<img class="word-art ${cls}" src="./assets/words/${word}.webp" alt="${word}" loading="lazy" draggable="false">`;
}
// Google's own markup and logo for this button, from its Sign in with Google branding guidelines.
function googleButton() {
  return `<button type="button" class="gsi-material-button" data-act="sign-in"><span class="gsi-material-button-state"></span><span class="gsi-material-button-content-wrapper"><span class="gsi-material-button-icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
    <path fill="none" d="M0 0h48v48H0z"></path></svg></span><span class="gsi-material-button-contents">Sign in with Google</span></span></button>`;
}
function stamp(inside, kind='', marker='') {return `<span class="stamp ${kind}"><span class="stamp-face">${inside}</span>${marker}</span>`;}
function familiarWords(n) {return n+(n===1?' familiar word':' familiar words');}
function homePage() {
  const n=count(), next=primaryAction(), shown=eligibleLesson()?profile.lesson.word:findNext(profile);
  const books=readableBooks(profile), post=next==='discover' && invitation(), book=nextStory(profile);
  const ready=reviewQueue(profile).length;
  const cta=next==='start-round'?'Start warm-up':eligibleLesson()?'Continue my word':next==='parents'?'Choose sounds':next==='review'?'Play memory':n?'Next word!':'Start exploring';
  const heroMeta=post?'Meadow post':next==='start-round'?familiarWords(ready)+(shown?', then a new find':' to revisit'):shown?stageLabel(shown):n===WORDS.length?'Every word discovered':'Woodland word collection';
  return `<section class="hero">
    <img class="hero-art" src="./assets/hero.webp" alt="A rabbit reading under an oak tree in the moonlit woods" fetchpriority="high">
    <div class="hero-content"><div class="hero-kicker">${icon(book?'book':'compass',17)}<span>${book && next==='discover' && !post?'Tiny stories':heroMeta}</span></div>
    <h1>The Word<br>Woods<span class="title-spark" aria-hidden="true">✦</span></h1>
    <p>${book?`${profile.stories[book.id]?'Continue':'Your words made a book!'} <strong>${book.title}</strong>`:post?'The rabbit has a new word for you. Can you read it before you see the pictures?':'Sound out a word, write its letters and discover what’s hiding in the woods.'}</p>
    ${book?`<div class="post-actions book-actions">${storyButton(book,'gold')}
      ${post?action('Open my letter','open-letter','leaf','secondary'):action(cta,next,'play','secondary')}</div>`
    :post?`<div class="post-actions">${action('Open my letter','open-letter','leaf','gold')}
      <button type="button" data-act="discover">Next word! ${icon('arrow',16)}</button></div>`:action(cta,next,'play','gold')}</div>
  </section>
  ${!shown && n<WORDS.length && next!=='parents'?`<div class="album-extra"><span>The open stages have no more words using her selected sounds.</span>${action('Choose class sounds','parents','','secondary')}</div>`:''}
  <div class="section-heading"><h2>Your field kit</h2>${currentBadgeButton()}</div>
  <section class="kit-grid" aria-label="More ways to play">
    <button class="kit album-kit" data-act="album"><img src="./assets/album.webp" alt=""><span class="kit-copy"><strong>My word album</strong><span>Your book of woodland finds.</span><small>${n} of ${WORDS.length} collected</small></span><span class="circle-arrow">${icon('arrow',19)}</span></button>
    <button class="kit memory-kit" data-act="review"><img src="./assets/memory.webp" alt=""><span class="kit-copy"><strong>Memory game</strong><span>Turn a card and read it again.</span><small>${ready?familiarWords(ready)+' to revisit':n?'Find one more word to play':'Uses your collected words'}</small></span><span class="circle-arrow">${icon('arrow',19)}</span></button>
    ${books.length?`<button class="kit story-kit" data-act="stories">${plate(books[0].pages[0].picture)}
      <span class="kit-copy"><strong>Tiny stories</strong><span>Read a line and change the picture.</span></span></button>`:''}
    ${profile.book.pages.length || nextPage(profile)?`<button class="kit book-kit" data-act="book"><span class="book-kit-pen">${icon('pen',38)}</span>
      <span class="kit-copy"><strong>My little book</strong><span>${pageDue(profile)?'A new page is ready to write.':'Read the pages you wrote.'}</span>${profile.book.pages.length?`<small>${pagesMade()}</small>`:''}</span></button>`:''}
  </section>`;
}
const pagesMade=()=>profile.book.pages.length+(profile.book.pages.length===1?' page':' pages');
const escapeText=s=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const stageOf=word=>STAGES.find(s=>s.number===ENTRIES.get(word).stage);
const stageLabel=word=>{const s=stageOf(word);return 'Stage '+s.number+' · '+escapeText(s.name);};

function currentBadgeButton() {
  const {stage,badgeRank}=stageProgress(profile).findLast(s=>s.open);
  return `<button type="button" class="level current-badge" data-act="inspect-badge" data-stage="${stage.number}" data-rank="${badgeRank}" aria-label="Level ${getLevel(profile)}, view ${stage.badges.name} badge ${badgeRank}"><img width="36" height="36" src="${badgeArt(stage,badgeRank)}" alt=""> Level ${getLevel(profile)}</button>`;
}

function badgeButton(stage,rank) {
  return `<button type="button" class="badge-pin" data-act="inspect-badge" data-stage="${stage.number}" data-rank="${rank}"
    aria-label="${stage.badges.name}, badge ${rank} of ${BADGES_PER_STAGE}"><img src="${badgeArt(stage,rank)}" alt="" width="64" height="64" loading="lazy"></button>`;
}
function badgeStrip({stage,badgeRank}) {
  return `<ol class="badge-strip" aria-label="${stage.badges.name}, ${badgeRank} of ${BADGES_PER_STAGE} badges">${Array.from({length:BADGES_PER_STAGE},(_,i)=>{
    const rank=i+1;
    return `<li>${rank<=badgeRank?badgeButton(stage,rank):`<span class="badge-space">${icon('lock',15)}<span class="sr-only">Badge ${rank} locked</span></span>`}</li>`;
  }).join('')}</ol>`;
}
function badgePocket() {
  const current=stageProgress(profile).findLast(s=>s.open);
  const {stage,found,goal,nextBadgeAt,badgeRank,reading}=current;
  const wordType=stage.core.length<stage.entries.length?'core word':'word';
  const left=nextBadgeAt===null?0:nextBadgeAt-found;
  const hint=left?`Find ${left} more ${wordType}${left===1?'':'s'} for badge ${badgeRank+1}.`:
    reading?'Read your new sounds in Memory, then find a word for badge 5.':'You collected all five badges!';
  const previous=left?Math.min(found,Math.ceil((badgeRank-1)*goal/(BADGES_PER_STAGE-1))):0;
  const target=(nextBadgeAt ?? goal)-previous;
  const earned=Math.min(found-previous,target);
  const reads=Object.values(profile.cards).reduce((sum,card)=>sum+card.reviews,0);
  return `<section class="badge-pocket badge-theme-${stage.badges.family}" aria-label="Reading progress">
    <div class="badge-caption">Stage ${stage.number} · ${escapeText(stage.name)}</div><h2>${stage.badges.name}</h2>
    ${badgeStrip(current)}
    <progress class="badge-progress" value="${earned}" max="${target}" aria-label="${left||reading?'Progress to badge '+(badgeRank+1):'Stage badges complete'}" aria-describedby="badge-next">${earned} of ${target}</progress>
    <p id="badge-next">${hint}</p>
    <dl class="badge-counts"><div><dt>Words</dt><dd>${count()}</dd></div><div><dt>Sounds</dt><dd>${Object.keys(profile.sounds).length}</dd></div><div><dt>Memory reads</dt><dd>${reads}</dd></div></dl>
    <button type="button" class="back" data-act="album">My word album ${icon('arrow',16)}</button></section>`;
}
function inspectBadge(opener) {
  const number=Number(opener.dataset.stage), rank=Number(opener.dataset.rank);
  const progress=stageProgress(profile), selected=progress.find(entry=>entry.stage.number===number);
  if(!selected?.open || !Number.isInteger(rank) || rank<1 || rank>selected.badgeRank) return;
  openDialog('<div class="pocket-trail"></div>','My pocket trail',opener);
  mountPocketTrail($('.pocket-trail',dialog),progress,selected,rank);
}
// The first badge is already in the album at the start. Give it its own reveal on the first find.
function revealBadge(found) {
  return found.badgeEarned || (found.fresh && count()===1 ? 1 : 0);
}
function badgeAward(word,found) {
  const badgeEarned=revealBadge(found), unlocked=found.unlocked;
  if(!badgeEarned) return '';
  const stage=stageOf(word), next=STAGES.find(s=>s.number===unlocked);
  const complete=badgeEarned===BADGES_PER_STAGE;
  return `<div class="badge-award badge-theme-${stage.badges.family}">${badgeButton(stage,badgeEarned)}
    <div><strong>${stage.badges.name}</strong><p>${complete?'You collected all five!':`You earned badge ${badgeEarned} of ${BADGES_PER_STAGE}!`}</p></div>
    ${next?`<div class="badge-handoff">${icon('arrow',20)}${badgeButton(next,1)}
      <button type="button" class="stage-handoff-link" data-act="open-stage-progress" aria-controls="stage-progress"
        aria-label="Stage ${next.number} is open! View ${next.badges.name} progress">
        <strong>Stage ${next.number} is open!</strong><span>Your next set is ${next.badges.name}.</span></button></div>`:''}</div>`;
}
const unitAt=(word,pos)=>unitsOf(word).findIndex(u=>u.positions.includes(pos));
function wordPrint(word,active=-1,options={}) {
  return `<div class="word-print ${options.cls || ''}" aria-label="${word}" style="--letters:${word.length}">${[...word].map((c,i)=>{
    const u=unitAt(word,i);
    return `<span class="grapheme ${u===active?'current':''} ${active>=0&&u<active?'finished':''}" data-pos="${i}" data-unit="${u}">${letterForm(c)}<span class="letter-rule"></span></span>`;
  }).join('')}</div>`;
}
function inkPaths(lines) {
  return lines.map(line=>`<path d="${pathData(line)}"/>`).join('');
}
function lessonPage() {
  const l=profile.lesson, total=l.word.length;
  const units=unitsOf(l.word), current=unitAt(l.word,l.i), u=units[current];
  const isBlend=l.i===total;
  const previousLabel=l.i>0?`Retry letter ${l.word[l.i-1]}`:'';
  const previousLetter=previousLabel?`<button type="button" class="letter-redo" data-act="previous-sound" aria-label="${previousLabel}" title="${previousLabel}">${icon('repeat',26)}</button>`:'';
  const top=`<div class="page-top">${back()}<span class="level">${icon('compass',16)} ${stageLabel(l.word)}</span></div>`;
  if(isBlend) return top+`<section class="activity blend-activity">
    <div class="activity-heading"><div class="kicker">${icon('book',16)} Blend the sounds</div><h1>Say the whole word</h1>
    <p>Slide under the letters and read them together.</p></div>
    <div class="blend-work">${wordPrint(l.word,-1,{cls:'blend-print'})}
    <div class="blend-track" id="blend-track" role="slider" tabindex="0" aria-label="Blend from left to right" aria-valuemin="0" aria-valuemax="${units.length}" aria-valuenow="0"><span class="track-dots"></span><span class="track-thumb">${icon('arrow',21)}</span></div></div>
    <div class="actions centre">${previousLetter}${action('Blend with me','blend-help','sound','secondary')}${action('Reveal my word','reveal','spark')}</div>
    </section>`;
  const c=l.word[l.i];
  const team=u.letters.replace('_','…');
  const writingHint=u.letters.includes('_') && l.i===u.positions.at(-1)
    ? `Finish the <b>${team}</b> team.`
    : u.positions.length>1?`<b>${team}</b> makes one sound. Trace the <b>${c}</b>.`:'';
  const paths=forms[c];
  const dot=paths[0].match(/^M(\d+) (\d+)/);
  const tracingColumns=Array.from(l.word,(_,j)=>j===l.i?'minmax(var(--trace-min),1fr)':'minmax(0,1fr)').join(' ');
  return top+`<section class="activity lesson-activity">
    <div class="activity-heading"><div class="kicker">${icon('pen',16)} Letter ${l.i+1} of ${total}</div><h1>Sound &amp; write</h1>${writingHint?`<p>${writingHint}</p>`:''}</div>
    <div class="lesson-grid ${total>3?'long-word':''}" style="--letters:${total};--tracing-columns:${tracingColumns}"><div class="task-label"><div class="instruction-title"><span class="step-token">1</span><h2>Say the sound</h2></div>
      <button class="btn secondary" data-act="letter-help">${icon('sound',19)} Hear sound</button></div>
      ${wordPrint(l.word,current,{cls:'copy-word'})}
    <div class="task-label"><div class="instruction-title"><span class="step-token">2</span><h2>Write <span class="inline-letter">${c}</span></h2></div>
      <div class="ink-tools"><button data-act="show-stroke">${icon('pen',16)} Show stroke</button><button data-act="clear-ink">${icon('repeat',16)} Clear</button></div></div>
    <div class="pad-row">${[...l.word].map((ch,j)=>j!==l.i?`<div class="rest-pad${l.ink[j].length?' has-ink':''}">
        <svg viewBox="0 0 180 138" aria-hidden="true"><path class="rest-line" d="M0 95H180"/></svg>
        ${l.ink[j].length?`<div class="rest-writing"><svg viewBox="0 0 180 138" aria-hidden="true"><g class="ink-lines">${inkPaths(l.ink[j])}</g></svg></div>`:''}
        ${total<=3 && j===l.i-1?previousLetter:total<=3 && j===l.i+1?action('Next','next-sound'):''}</div>`:
      `<div class="ink-box"><svg id="inkpad" viewBox="0 0 180 138" role="img" tabindex="-1" aria-label="Write a lowercase ${c} here with your stylus or finger">
        <path class="midline" d="M0 48H180"/><path class="baseline" d="M0 95H180"/>
        <g transform="translate(42 0)" class="guide-lines">${paths.map(d=>`<path d="${d}"/>`).join('')}</g>
        <g transform="translate(42 0)" class="stroke-demo" aria-hidden="true">${paths.map((d,i)=>`<path pathLength="1" style="--delay:${i*.75}s" d="${d}"/>`).join('')}</g>
        <circle class="start-dot" cx="${42+Number(dot[1])}" cy="${dot[2]}" r="4.4"/>
        <g class="ink-lines">${inkPaths(l.ink[l.i])}</g>
      </svg></div>`).join('')}
    </div></div>
    <div class="activity-bottom"><span class="progress-dots" aria-label="Letter ${l.i+1} of ${total}">${[...l.word].map((_,i)=>`<i class="${i<=l.i?'filled':''}"></i>`).join('')}</span>
    ${total>3 || l.i===total-1?`<div class="letter-nav">${total>3?previousLetter:''}${action(l.i===total-1?'Say my word!':'Next','next-sound')}</div>`:''}</div></section>`;
}
function foundPage(word) {
  const fresh=lastFound?.word===word && lastFound.fresh;
  const lvl=fresh && lastFound.levelUp;
  const next=primaryAction();
  const pending=nextStory(profile,word), page=fresh && pageOffered(), onward=page?'secondary':'primary';
  const book=pending || readableBooks(profile).find(b=>b.pages.some(page=>storyWords(page.line).includes(word)));
  const storyLink=book?`<button class="story-link" data-act="open-book" data-book="${book.id}">${icon('book',18)} ${pending?(profile.stories[book.id]?'Keep reading':'Read my story'):'Read again'}</button>`:'';
  return `<div class="page-top">${back()}${storyLink}${currentBadgeButton()}</div>
    <section class="found activity ${profile.settings.sparkles?'victory':''}"><div class="kicker">${icon('spark',17)} ${fresh?(ENTRIES.get(word).bonus?'Bonus find':'New discovery'):'In your album'}</div>
      ${rewardHeading(fresh?'Look what you found!':'A woodland find')}
      <div class="show-stage">${profile.settings.sparkles?rewardMeadow():''}<div class="reveal-art">${stamp(wordImage(word))}</div></div>
      <div class="found-details"><div class="found-word"><strong>${word}</strong><button class="round-button" data-act="read-word" data-word="${word}" aria-label="Hear ${word}">${icon('sound',20)}</button></div>
      <p>${TALES[word]?escapeText(TALES[word]):'What do you notice in your picture?'}</p>${inkLabel(word)}
      ${fresh?`<div class="reward">${icon('star',17)} +5 stars ${lvl?`<span>· Level ${getLevel(profile)}!</span>`:''}</div>`:''}
      ${lvl&&count()===3?'<p class="unlock-note">Your story clearing is open. Play with your finds in the album.</p>':''}
      ${fresh?badgeAward(word,lastFound):''}</div>
      <div class="actions centre">${profile.settings.sparkles?(page?'':stickerButton())+action('Encore!','encore','spark','gold'):''}${page?bookButton():''}${next==='start-round'?action('Start warm-up',next,'arrow',onward):next==='discover'?discoverButton('Next word!','arrow',onward):action('Play memory','review','arrow',onward)}</div>
      </section>`;
}
function inkLabel(word) {
  const ink=profile.cards[word]?.ink;
  if(!ink?.some(lines=>lines.length)) return '';
  return `<div class="handwritten" role="img" aria-label="Your handwriting for ${word}">${[...word].map((c,i)=>ink[i].length?
    `<svg viewBox="0 0 180 138" aria-hidden="true"><g class="ink-lines">${inkPaths(ink[i])}</g></svg>`:letterForm(c)).join('')}</div>`;
}
function albumPage() {
  const n=count(), next=primaryAction();
  const stages=stageProgress(profile), latest=stages.filter(s=>s.open).at(-1).stage;
  return `<div class="page-top">${back()}<span class="level">${icon('album',17)} ${n} / ${WORDS.length} collected</span></div>
    <div class="album-head"><div><h1>My word album</h1><p>${n?'Tap a find to hear its word and see your writing.':'Each word you discover earns a place on these pages.'}</p></div>
    <div class="actions">${readableBooks(profile).length?action('Tiny stories','stories','book','secondary'):''}${action('My Stickers','stickers','spark','secondary')}${profile.book.pages.length?action('My little book','book','pen','secondary'):''}${next==='start-round'?action('Start warm-up',next,'play'):next==='discover'?discoverButton(n?'Next word!':'Find my first word','play'):''}</div></div>
    ${stages.map((progress,i)=>{
      const {stage,open,found}=progress;
      const got=stage.entries.filter(e=>profile.cards[e.word]).length, previous=STAGES[i-1];
      const heading=`Stage ${stage.number} · ${escapeText(stage.name)}`;
      if(!open && !got) return `<div class="locked-stage">${icon('lock',17)} <span>${heading}</span><small>Finish Stage ${previous.number} to open.</small></div>`;
      const nextWord=open && findNext(profile,stage.number), bonusWord=open && findNext(profile,stage.number,true);
      return `<details class="album-stage" ${stage===latest?'open':''}><summary>${heading} <small>${got} / ${stage.entries.length}</small></summary>
      ${open?`<section class="album-badges badge-theme-${stage.badges.family}"><div><h3>${stage.badges.name}</h3><small>${progress.badgeRank} of ${BADGES_PER_STAGE} badges</small></div>${badgeStrip(progress)}</section>`:''}
      ${open && STAGES[i+1] && !stages[i+1].open?`<p>${progress.reading?`Read your new sounds in Memory, then find a word to open Stage ${STAGES[i+1].number}.`:`${progress.goal-found} more ${progress.goal-found===1?'find':'finds'} to finish this stage.`}</p>`:''}
      ${nextWord && nextWord!==bonusWord?`<button class="btn secondary" data-act="stage-discover" data-stage="${stage.number}">Find a word in this stage</button>`:''}
      ${bonusWord?`<button class="btn secondary" data-act="stage-bonus" data-stage="${stage.number}">Find a bonus word</button>`:''}
      ${!nextWord && open && got<stage.entries.length?`<p>More words are here when their class sounds are on.</p>`:''}
      <div class="album-grid">${stage.entries.map(({word,bonus},i)=>{
      const found=!!profile.cards[word];
      return found?`<button class="album-card" data-act="card" data-word="${word}">${stamp(wordImage(word))}<strong>${word}</strong></button>`:
        `<div class="album-card missing" aria-label="Undiscovered word ${i+1}">${stamp(icon('leaf',35),'hidden-stamp')}<small>${bonus?'Bonus':'Word'} ${String(i+1).padStart(2,'0')}</small></div>`;
      }).join('')}</div></details>`;
    }).join('')}
    <div class="album-extra"><div>${icon('sprout',28)}<span><strong>Story clearing</strong><small>${n>=3?'Make a scene with your collected words.':'Opens when you collect 3 words.'}</small></span></div>
    ${n>=3?action('Make a scene','scene','arrow','secondary'):icon('lock',21)}</div>`;
}
function stickersPage() {
  const n=profile.show.picks.length;
  const emptyHint=profile.settings.sparkles?'Pick a sticker after you find a word or finish a memory round.':'Turn on the celebration show in Grown-ups to start picking stickers.';
  return `<div class="page-top">${back('album','Back to my word album')}${n?`<span class="level">${icon('spark',16)} ${n} ${n===1?'sticker':'stickers'}</span>`:''}</div>
    <div class="album-head"><div><h1>My Stickers</h1>${n?'<p>Tap a sticker to watch it move.</p>':''}</div></div>
    ${n?'<ul id="sticker-cards" class="gallery-grid" aria-label="Earned stickers"></ul>':
      `<section class="sticker-empty"><img src="./assets/album.webp" width="128" height="128" alt=""><h2>Your first sticker goes here</h2><p>${emptyHint}</p></section>`}`;
}
function reviewPage() {
  const n=count(), deal=reviewQueue(profile).length, next=primaryAction();
  const pairs=swapPairs(profile);
  return `<div class="page-top">${back()}<span class="level">${icon('memory',17)} ${n} ${n===1?'card':'cards'}</span></div>
    <section class="review-intro activity"><img class="mode-art" src="./assets/memory.webp" alt="">
      <h1>Memory game</h1><p>${n>1?'Say the word on a card, turn it over, then tap its picture.':n?'Memory needs two words. Find one more to play.':'Find a word in the woods to make your first memory card.'}</p>
      ${n>1?`<div class="round-meta">${icon('repeat',16)} ${familiarWords(deal)} this round</div>`:''}
      ${n>1?action('Play a round','start-round','play'):action(next==='parents'?'Choose class sounds':n?'Next word!':'Find my first word',next,'play')}
    </section>
    ${canPack(profile)?`<button class="mode-row" data-act="start-pack">${icon('ear',26)}<span><strong>Pack a word</strong><small>Hear a word and build it from its sounds.</small></span>${icon('arrow',21)}</button>`:''}
    ${pairs.length?`<button class="mode-row" data-act="start-swap">${icon('pen',26)}<span><strong>Sound swap</strong><small>Change one sound to make a new word.</small></span>${icon('arrow',21)}</button>`:''}`;
}
// A card she missed comes back once at the end. `dealt` counts the cards before any came back.
const returning=()=>round.i>=round.dealt;
const starMarkers=card=>[...round.pending].filter(id=>starCard(id)===card).map(memoryStar).join('');
const starCard=id=>Number(id.split('.')[0]);
function earnStars(amount) {
  const card=returning()?round.words.indexOf(round.words[round.i]):round.i;
  for(let n=0;n<amount;n++) round.pending.add(card+'.'+round.earned++);
}
function dealCard() {
  Object.assign(round,{turned:false,solved:false,heard:false,asked:[],first:null,unaided:false,tried:[],
    options:pictureChoices(profile,round.words[round.i])});
  // Fetch the pictures while she reads, so they are ready the moment the card turns.
  for(const o of round.options) new Image().src='./assets/words/'+o+'.webp';
}
function roundPage() {
  if(round.i>=round.words.length) {
    const onward=primaryAction()==='discover', book=nextStory(profile);
    const show=profile.settings.sparkles, dealt=round.words.slice(0,round.dealt), page=pageOffered();
    return `<div class="page-top">${back('review','Back to memory')}${show && showDue(profile)?stickerButton():''}</div><section class="activity round-done ${show?'victory':''}">
    ${show?'':icon('star',56)}${rewardHeading('Round complete!')}<p>You revisited ${dealt.length} ${dealt.length===1?'word':'words'} and earned ${round.earned} ${round.earned===1?'star':'stars'}.</p>
    ${show?`<div class="show-stage">${rewardMeadow()}<div class="reveal-art">${dealt.map((w,i)=>stamp(wordImage(w),'',starMarkers(i))).join('')}</div></div>`:
      `<div class="mini-cards">${dealt.map(w=>wordImage(w)).join('')}</div>`}
    <div class="actions centre">${book?storyButton(book,page?'secondary':'primary'):page?'':action('Back to the woods','home','home','secondary')}${page?bookButton():''}${packOffered()?action('Pack a word','start-pack','ear',onward||page?'secondary':'primary'):action('Play again','start-round','repeat',onward||page?'secondary':'primary')}
    ${onward?discoverButton(eligibleLesson()?'Continue my word':'Next word!','arrow',page?'secondary':'primary'):''}</div></section>`;
  }
  const w=round.words[round.i];
  const top=`<div class="page-top">${back('review','Back to memory')}<span class="level">${icon('memory',16)} ${returning()?'One more look':`Card ${round.i+1} of ${round.dealt}`}</span></div>
    <section class="activity round-card"><div class="kicker">${icon('memory',16)} Memory game</div>`;
  if(round.solved) return top+`<h1>${round.unaided?'You read it!':'You found it!'}</h1>
    <div class="turned">${stamp(wordImage(w),'',starMarkers(round.words.indexOf(w)))}<strong>${w}</strong></div>
    <div class="actions centre">${action(round.i+1<round.words.length?'Next card':'Finish round','next-card')}</div></section>`;
  // The pictures stay hidden until she has tried the print, so they cannot do the reading for her.
  if(round.turned) return top+`<h1>Which one is it?</h1>
    <div class="memory-match"><div><div class="read-card">${wordPrint(w)}</div>
    <div class="swap-prompt"><p>Tap the picture for your word.</p></div></div>
    <div class="picture-picks">${round.options.map(o=>{
      const tried=round.tried.includes(o);
      return `<button class="picture-pick ${tried?'try-again':''}" data-act="pick" data-word="${o}" ${tried?'disabled':''}>${stamp(wordImage(o))}</button>`;
    }).join('')}</div></div>
    <div class="actions centre">${action('Read with me','review-help','sound','secondary')}</div></section>`;
  return top+`<h1>Can you read it?</h1>
    <button class="face-down" data-act="flip" aria-label="Read ${w} and turn the card">${wordPrint(w)}<span>${icon('flip',18)} Tap to turn</span></button>
    <div class="actions centre">${action('Read with me','review-help','sound','secondary')}${action('Turn my card','flip','flip')}</div></section>`;
}
function scenePage() {
  const recent=Object.keys(profile.cards).sort((a,b)=>profile.cards[b].found-profile.cards[a].found);
  function piece(w) {
    return `<button class="piece-pick ${chosenSticker===w?'chosen':''}" data-act="choose-piece" data-word="${w}" aria-pressed="${chosenSticker===w}">${wordImage(w)}${w}</button>`;
  }
  return `<div class="page-top">${back('album','Back to my album')}</div><div class="album-head"><div><h1>Story clearing</h1><p>Choose a find, then tap the clearing to place it. Drag it to move it.</p></div></div>
    <div id="clearing" class="clearing" role="group" aria-label="Place a word here" tabindex="0">
    <div class="horizon" aria-hidden="true"></div>${profile.scene.map((s,i)=>`<button class="scene-piece" aria-label="Move ${s.word}" data-piece="${i}" style="left:${s.x}%;top:${s.y}%">${wordImage(s.word)}</button>`).join('')}</div>
    <div class="scene-tools" aria-label="Recent finds" role="group">${recent.slice(0,8).map(piece).join('')}
    <button class="undo-piece" data-act="undo-piece" ${profile.scene.length?'':'disabled'}>${icon('repeat',18)} Undo last find</button></div>
    ${recent.length>8?`<details class="scene-library"><summary>More finds (${recent.length-8})</summary><div class="scene-tools">${recent.slice(8).sort().map(piece).join('')}</div></details>`:''}`;
}
function swapPage() {
  if(!swap) newSwap();
  const {a,b,i,options,solved}=swap;
  return `<div class="page-top">${back('review','Back to memory')}</div><section class="activity swap-page"><div class="kicker">${icon('pen',16)} Sound swap</div>
    <h1>${solved?'A new word!':'Change one sound'}</h1>
    ${solved?`<div class="swap-pair">${wordImage(a)}${icon('arrow',25)}${wordImage(b)}</div>${wordPrint(b,i)}<div class="actions centre">${action('Hear it','swap-read','sound','secondary')}${action('Swap again','start-swap','repeat')}</div>`:
    `${wordPrint(a,i)}<div class="swap-prompt"><p>Which spelling makes this sound?</p><button class="round-button" data-act="swap-sound" aria-label="Play the new sound">${icon('sound',22)}</button></div>
    <div class="swap-tiles">${options.map(u=>`<button class="swap-tile" data-act="swap-letter" data-choice="${u.id}">${u.letters.length===1?letterForm(u.letters):u.letters.replace('_','…')}<span class="sr-only">${u.letters}</span></button>`).join('')}</div>`}</section>`;
}
function newSwap() {
  const pairs=swapPairs(profile); if(!pairs.length) return;
  const pair=pairs[Math.floor(Math.random()*pairs.length)];
  const [a,b]=Math.random()<.5?pair:[pair[1],pair[0]];
  const i=soundsOf(a).findIndex((id,j)=>id!==soundsOf(b)[j]);
  const target=unitsOf(b)[i], options=[target];
  for(const u of [...Object.keys(profile.cards).flatMap(unitsOf),...STAGES[0].entries.flatMap(e=>e.units)]) {
    if(options.length===3) break;
    if(u.id!==soundsOf(a)[i] && !options.some(o=>o.letters===u.letters || SOUNDS[o.id].ipa===SOUNDS[u.id].ipa)) options.push(u);
  }
  for(let j=options.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[options[j],options[k]]=[options[k],options[j]];}
  swap={a,b,i,options,solved:false};
}
// Once a day, a finished Memory round leads on to the rabbit's satchel.
function packOffered() {
  const latest=Math.max(0,...Object.values(profile.packs).map(p=>p.at));
  return canPack(profile) && (!latest || readingDay(latest)!==readingDay(Date.now()));
}
function dealPack() {
  const word=pack.words[pack.i], tiles=packTray(profile,word);
  Object.assign(pack,{word,tiles,pockets:Array(soundsOf(word).length).fill(null),solved:false,reading:false,made:'',tries:0,stars:0,message:'Tap the sounds in order.'});
  new Image().src='./assets/words/'+word+'.webp';
}
function packWordPage() {
  const top=`<div class="page-top">${back('review','Back to memory')}`;
  if(!pack.word) {
    const show=profile.settings.sparkles, onward=primaryAction()==='discover';
    return top+`${show && showDue(profile)?stickerButton():''}</div><section class="activity round-done ${show?'victory':''}">
    ${show?'':icon('star',56)}${rewardHeading('The satchel is full!')}<p>You packed ${pack.words.length} ${pack.words.length===1?'word':'words'} and earned ${pack.earned} ${pack.earned===1?'star':'stars'}.</p>
    ${show?`<div class="show-stage">${rewardMeadow()}<div class="reveal-art">${pack.words.map(w=>stamp(wordImage(w))).join('')}</div></div>`:
      `<div class="mini-cards">${pack.words.map(w=>wordImage(w)).join('')}</div>`}
    <div class="actions centre">${action('Pack more words','start-pack','repeat',onward?'secondary':'primary')}
    ${onward?discoverButton(eligibleLesson()?'Continue my word':'Next word!'):action('Back to the woods','home','home','secondary')}</div></section>`;
  }
  return top+`<span class="level">${icon('ear',16)} Word ${pack.i+1} of ${pack.words.length}</span></div>
    <section class="activity pack-page"><div class="kicker">${icon('ear',16)} Pack a word</div>
    ${packPage(pack,w=>stamp(wordImage(w)))}
    ${pack.solved?`<div class="actions centre">${action('Hear it','pack-hear','sound','secondary')}${action(pack.i+1<pack.words.length?'Next word':'Close the satchel','pack-next')}</div>`:''}</section>`;
}
// A full satchel is read back to her exactly as she packed it. Then the sounds that differ hop out.
async function checkPack() {
  const mine=pack, {word,tiles}=mine, built=mine.pockets.map(at=>tiles[at]), wrong=wrongPockets(word,built);
  const here=()=>pack===mine && mine.word===word && view==='pack' && !dialog.open;
  if(!mine.tries++) {
    if(recordPack(profile,word,built)) mine.stars=2;
  } else if(!wrong.length) {mendPack(profile);mine.stars=1;}
  mine.earned+=mine.stars;mine.pending+=mine.stars;save();
  if(!wrong.length) {
    mine.solved=true;practice.wordRead();render();main.focus({preventScroll:true});announce(`You packed ${word}.`);playClip('words',word);
    return;
  }
  const made=wordFrom(built);
  mine.reading=true;mine.made=made;mine.message=made?`You packed <strong>${made}</strong>.`:'Listen to what you packed.';render();
  if(made) await playClip('words',made);
  else for(let i=0;i<built.length && here();i++) {
    const pocket=main.querySelectorAll('.pocket')[i];
    pocket?.classList.add('sounding');await playClip('letters',built[i].id);pocket?.classList.remove('sounding');
  }
  // Time to look at the word she made before it changes.
  if(here()) await new Promise(done=>setTimeout(done,900));
  mine.reading=false;mine.made='';
  for(const i of wrong) mine.pockets[i]=null;
  // After two tries only the sounds she needs are left.
  if(mine.tries>1) for(const tile of tiles) if(tile.extra) tile.gone=true;
  mine.message='Now listen for the missing '+(wrong.length>1?'sounds.':'sound.');
  if(!here()) return;
  render();main.focus({preventScroll:true});playClip('words',word);
}
function bindLesson() {
  const pad=$('#inkpad'), track=$('#blend-track');
  if(track) {bindBlend(track);return;}
  if(!pad) return;
  bindPad(pad,profile.lesson.ink[profile.lesson.i],180,40,save);
}
function bindPad(pad,strokes,width,limit,changed) {
  let pointer=null, points=null, path=null;
  const addPoint=e=>{
    const m=pad.getScreenCTM(); if(!m) return;
    const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
    const x=clamp(Math.round(point.x*10)/10,0,width), y=clamp(Math.round(point.y*10)/10,0,138);
    const prev=points.at(-1);
    if(prev && Math.hypot(x-prev[0],y-prev[1])<.65) return;
    if(points.length<900) points.push([x,y]);
  };
  pad.addEventListener('pointerdown', e=>{
    if(e.button!==0 || pointer!==null || strokes.length>=limit) return;
    e.preventDefault(); pad.classList.remove('demonstrate'); pointer=e.pointerId; pad.setPointerCapture(pointer);
    points=[]; addPoint(e); path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',pathData(points)); $('.ink-lines',pad).append(path); strokes.push(points);
  });
  pad.addEventListener('pointermove', e=>{
    if(e.pointerId!==pointer) return;
    const events=e.getCoalescedEvents?.();
    for(const p of (events?.length?events:[e])) addPoint(p);
    path.setAttribute('d',pathData(points));
  });
  function endStroke(e) {
    if(e.pointerId!==pointer) return;
    if(e.type==='pointerup') addPoint(e);
    path.setAttribute('d',pathData(points)); pointer=null; changed();
  }
  pad.addEventListener('pointerup',endStroke); pad.addEventListener('pointercancel',endStroke);
  pad.addEventListener('lostpointercapture',endStroke);
}
function slideTo(frac) {
  const track=$('#blend-track'); if(!track) return;
  const amount=clamp(frac,0,1), steps=unitsOf(profile.lesson.word).length;
  track.style.setProperty('--slide',amount);
  const reached=amount===0?0:Math.min(steps,Math.ceil(amount*steps));
  track.setAttribute('aria-valuenow',String(reached));
  $('.blend-print').querySelectorAll('.grapheme').forEach(el=>el.classList.toggle('blended',Number(el.dataset.unit)<reached));
}
function bindBlend(track) {
  let pointer=null;
  const move=e=>{const r=track.getBoundingClientRect();slideTo((e.clientX-r.left-20)/Math.max(1,r.width-40));};
  track.addEventListener('pointerdown',e=>{if(e.button!==0 || pointer!==null)return;
    stopSound();pointer=e.pointerId;track.setPointerCapture(pointer);move(e);});
  track.addEventListener('pointermove',e=>{if(pointer===e.pointerId) move(e);});
  const end=e=>{if(pointer===e.pointerId)pointer=null;};
  track.addEventListener('pointerup',end);track.addEventListener('pointercancel',end);
  track.addEventListener('keydown',e=>{
    const delta=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
    if(!delta && !['Home','End',' '].includes(e.key)) return;
    e.preventDefault();const n=unitsOf(profile.lesson.word).length;
    slideTo(delta?(Number(track.getAttribute('aria-valuenow'))+delta)/n:e.key==='Home'?0:1);
  });
}
// Her little book. A page starts with one new common word to write, then she fills the gaps with her finds.
function littleBook() {
  const top=back(draft?'book':'album',draft?'My little book':'My word album');
  if(draft?.step==='write') return top+writePage(draft);
  if(draft) return top+fillPage(profile,draft);
  bookAt=clamp(bookAt ?? profile.book.pages.length-1,0,Math.max(0,profile.book.pages.length-1));
  const next=primaryAction();
  const onward=freshPage?(next==='discover'?discoverButton():next==='start-round'?action('Start warm-up',next):action('Play memory','review')):
    pageDue(profile) || next!=='discover'?'':discoverButton();
  return top+bookPage(profile,bookAt,{fresh:freshPage,due:pageDue(profile),onward});
}
function newPage() {
  const plan=pageDue(profile) && nextPage(profile);
  draft=plan?{plan,step:plan.write?'write':'fill',lines:[],words:[]}:null;freshPage=false;
  go('book');
  if(draft?.plan.write) narrateWord(draft.plan.write);
}
const narrateWord=word=>{if(profile.settings.voice) playClip('words',word);};
function bindBookPad() {
  const pad=$('#bookpad');
  if(pad) bindPad(pad,draft.lines,pad.viewBox.baseVal.width,60,()=>{$('[data-act="book-written"]').disabled=!draft.lines.length;});
}
// Each word already has its own recording, so the sentence is read one word at a time.
function readPage() {
  const page=profile.book.pages[bookAt];if(!page) return;
  const words=sentenceParts(frameOf(page.id),page.words).map(part=>part.word);
  const say=i=>{
    if(i===words.length || view!=='book') return;
    playClip('words',words[i],{end:()=>{mark(-1);say(i+1);}});mark(i);
  };
  const mark=i=>main.querySelectorAll('.book-sentence .read-token').forEach(el=>el.classList.toggle('sounding',Number(el.dataset.at)===i));
  say(0);
}
function guideBlend() {
  const l=profile.lesson;if(!l || l.i!==l.word.length) return;
  l.help=true;save();slideTo(0);
  playClip('blends',l.word,{end:()=>slideTo(1),playing:()=>{
    const id=playbackId, end=sound.duration;
    if(!Number.isFinite(end) || end<=0) return;
    const n=unitsOf(l.word).length, cues=blendCues[l.word];
    const boundaries=[0,...(cues?.length===n-1?cues:Array.from({length:n-1},(_,i)=>end*(i+1)/n)),end];
    const frame=()=>{
      if(playbackId!==id || view!=='learn' || sound.ended) return;
      const t=sound.currentTime, i=Math.min(n-1,boundaries.findLastIndex(point=>point<=t));
      const within=clamp((t-boundaries[i])/(boundaries[i+1]-boundaries[i]),0,1);
      slideTo((i+within)/n);
      requestAnimationFrame(frame);
    };requestAnimationFrame(frame);
  }});
}
function traceDemo() {
  const pad=$('#inkpad'); if(!pad) return;
  pad.classList.remove('demonstrate');
  void pad.getBoundingClientRect();
  pad.classList.add('demonstrate'); clearTimeout(guideTimer);
  guideTimer=setTimeout(()=>pad.classList.remove('demonstrate'),2500);
}
function useSound(c) {
  if(!Object.hasOwn(SOUNDS,c)) return;
  if(view==='learn' && profile.lesson && soundsOf(profile.lesson.word).includes(c)) {profile.lesson.help=true;save();}
  if(view==='round' && round && !round.first && soundsOf(round.words[round.i]).includes(c) && !round.asked.includes(c)) round.asked.push(c);
  playClip('letters',c);
}
function openDialog(html, label, opener=document.activeElement) {
  stickerCards?.stop();
  if(!dialog.open) lastFocus=opener;
  $('#dialog-content').innerHTML=`<div class="dialog-top"><h2 id="dialog-title">${label}</h2><button class="round-button" data-act="dismiss" aria-label="Close">${icon('close',19)}</button></div>${html}`;
  dialog.setAttribute('aria-labelledby','dialog-title');
  if(!dialog.open) dialog.showModal();
}
// What still stands between her and the next stage.
function stageNeeds() {
  const {stage,found,goal,badgeRank,sounds}=stageProgress(profile).findLast(s=>s.open), next=STAGES.find(s=>s.number===stage.number+1);
  if(!next || badgeRank===BADGES_PER_STAGE) return '';
  const words=Math.max(0,goal-found), reads=Math.max(0,sounds.needed-sounds.ready);
  const needs=[words?`${words} more ${words===1?'word':'words'} from this stage`:'',
    reads?`${reads} more of its new sounds read by herself on two different days`:''].filter(Boolean);
  return `<details class="parent-details"><summary>Opening Stage ${next.number}</summary>
    <p>${needs.length?`She needs ${needs.join(' and ')}.`:'Her next word from this stage opens it.'} ${sounds.waiting.length?`Still to practise: ${sounds.waiting.map(displaySound).join(', ')}.`:''}</p>
    <p>About two words in three fill the earliest stage that still has gaps. The third is an easier word she passed by, or a stretch from her newest stage. If half of her latest Memory cards needed help, she gets easier words for a while.</p></details>`;
}
const readLabels={independent:'Read independently',hint:'Read with a hint',retry:'Tried again'};
function soundProgress() {
  const now=Date.now(), sounds=Object.keys(profile.sounds).sort();
  return `<details class="parent-details"><summary>Sound progress (${sounds.length} of ${CLASS_SOUNDS.length})</summary>
    ${sounds.length?`<ul>${sounds.map(c=>{
      const s=profile.sounds[c], wait=s.due-now, days=Math.round(wait/DAY);
      return `<li><strong>${c}</strong><span>${s.right} independent · ${s.hinted} with a hint · ${s.wrong} tried again${s.earlier?' · '+s.earlier+' earlier assisted':''} · ${wait<=0?'ready now':wait<DAY/2?'back soon':'back in '+days+(days===1?' day':' days')}</span></li>`;
    }).join('')}</ul>`:'<p>The sounds in her first word will appear here.</p>'}
    <p>Memory needs two words. A new word comes back after two minutes. She reads the card, turns it, then taps its picture among look-alikes from her album. Only her first tap counts. It earns two stars when it is right with no hints and one star with a hint. A card she misses earns nothing yet. It comes back at the end of the round for one star. When it is right with no hints, each sound in the word that was due rests for one day, then three, seven, fourteen and thirty. A sound hint brings that sound back for practice in two minutes. So does a wrong picture, but only for the one sound she has practised least, because a single tap cannot show which part she mixed up. A round of four mixes a word she knows, her latest slip, a different-sounding word and the card that has waited longest. Earlier assisted totals combine hints and retries from older albums.</p></details>`;
}
function accountRow() {
  if(!cloud.on) return '<p class="dialog-intro">Progress is saved in this browser. You can take a copy to her other tablet below.</p>';
  if(!account && !cloud.remembered()) return `<p class="dialog-intro">Progress is saved in this browser. Sign in to keep a copy in your Google account and open the same album on her other tablet.</p>${googleButton()}`;
  const email=account?.email.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
  return `<p class="dialog-intro">${syncTrouble?'Your Google account could not be reached just now. Progress is still saved in this browser and will be sent when the connection is back.':
    `Progress is saved to your Google account${email?', '+email:''}. Sign in on her other tablet to open the same album there.`}</p>
    <div class="actions">${action('Sign out','sign-out','','secondary')}</div>`;
}
function drawAccount() {
  drawSaveFooter();
  const el=$('#account');if(el) el.innerHTML=accountRow();
}
function drawSaveFooter() {
  saveFooter.hidden=!cloud.on || !!account || cloud.remembered();
  const reward=!saveFooter.hidden && !!main.querySelector(':scope > .found, :scope > .round-done');
  if(saveFooter.firstElementChild && document.body.classList.contains('has-reward-footer')===reward) return;
  document.body.classList.toggle('has-reward-footer',reward);
  saveFooter.innerHTML=reward
    ? `<p>Save your album and open it on any tablet.</p>${googleButton()}`
    : '<button type="button" class="save-link" data-act="sign-in"><span>Sign in with Google</span> to save your progress.</button>';
}
function parents() {
  stopSound();cancelFinale();
  openDialog(`${practiceControls()}<div id="account">${accountRow()}</div>
    <fieldset><legend>Play settings</legend><label class="setting-line"><span>Spoken instructions</span><input type="checkbox" data-setting="voice" ${profile.settings.voice?'checked':''}></label>
    <label class="setting-line"><span>Celebration show</span><input type="checkbox" data-setting="sparkles" ${profile.settings.sparkles?'checked':''}></label>
    <label class="setting-line"><span>Music in her show</span><input type="checkbox" data-setting="fanfare" ${profile.settings.fanfare?'checked':''}></label>
    <label class="setting-line"><span>Memory cards before a new word</span><input type="checkbox" data-setting="memoryFirst" ${profile.settings.memoryFirst?'checked':''}></label></fieldset>
    <fieldset><legend>Her celebration show</legend><p>She has collected ${profile.show.picks.length} of ${SHOW.length} stickers. The meadow messenger visits on her first reward and every third turn. Her stickers take the turns in between. Her first find or memory round earns a choice of two stickers, and every second one after that earns another. In between, she writes a page of her little book.</p>
    <div class="actions">${action('Play her show','play-show','','secondary')}${action('Try out the show','trial','','secondary')}<a class="btn secondary" href="./celebrations.html">Celebration gallery</a></div></fieldset>
    <fieldset><legend>Sounds covered in class</legend><p>Choose the sounds she has met. New words use only these sounds.</p>
    <div class="sound-checks">${CLASS_SOUNDS.map(c=>`<label title="As in ${SOUNDS[c].example}"><input type="checkbox" data-class-sound="${c}" ${profile.settings.sounds.includes(c)?'checked':''}><span>${displaySound(c)}</span></label>`).join('')}</div>
    <small id="available-count">${availableWords(profile).length} words match in open stages</small></fieldset>
    <details class="parent-details"><summary>Word progress (${count()} of ${WORDS.length})</summary>
    <p>${dueWords(profile).length} ready to revisit. Each warm-up has up to four words.</p>
    ${count()?`<ul>${WORDS.filter(w=>profile.cards[w]).map(w=>{const c=profile.cards[w];return `<li><strong>${w}</strong><span>${c.reviews} ${c.reviews===1?'review':'reviews'} · ${readLabels[c.lastRead] || (c.assisted?'Practised with help':c.reviews?'Read independently':'Discovered')}</span></li>`;}).join('')}</ul>`:
    '<p>Her first discovery will appear here.</p>'}</details>
    ${stageNeeds()}${letterProgress(profile)}${soundProgress()}${packProgress(profile.packs)}
    <fieldset><legend>Move an album</legend><p>Download a copy here, open this Site on the other tablet and import it there. Importing combines the two collections.</p>
    <div class="actions">${action('Download album','export','','secondary')}${action('Import album','import','','secondary')}</div><input type="file" id="file-picker" accept="application/json,.json" hidden></fieldset>
    <p class="credits"><a href="./audio-studio.html">Audio studio</a> · <a href="./assets/audio/CREDITS.txt" target="_blank" rel="noopener">Audio credits</a></p>`, 'Grown-ups');
  practice.refresh();watchAccount();
}
function showCard(w) {
  if(!profile.cards[w]) return;
  openDialog(`<div class="card-dialog">${stamp(wordImage(w))}${inkLabel(w)}<p>${TALES[w]?escapeText(TALES[w]):'What do you notice in your picture?'}</p>
    <div class="actions centre"><button class="btn secondary" data-act="read-word" data-word="${w}">${icon('sound',18)} Hear word</button>
    ${TALES[w]?`<button class="btn secondary" data-act="read-tale" data-word="${w}">${icon('book',17)} Read the story</button>`:''}
    <button class="btn primary" data-act="rewrite" data-word="${w}">${icon('pen',17)} Write again</button>
    ${profile.settings.sparkles?`<button class="btn gold" data-act="album-encore" data-word="${w}">${icon('spark',17)} Encore!</button>`:''}</div></div>`,w);
  playClip('words',w);
}
function exportAlbum() {
  const blob=new Blob([JSON.stringify({format:'readling-album',profile},null,0)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='readling-word-album.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
async function importAlbum(file) {
  if(!file) return;
  try {
    if(file.size>12e6) throw Error();
    const backup=JSON.parse(await file.text());
    if(backup?.format!=='readling-album' || backup.profile?.version!==1 || !backup.profile.cards) throw Error();
    mergeAlbum(profile,normalise(backup.profile));
    save();render();parents();notice('Album imported. Your finds are ready.');
  } catch {notice('Choose a Readling album file downloaded from Grown-ups.');}
}
function bindScene() {
  const board=$('#clearing');
  let drag=null;
  function coords(ex,ey) {
    const r=board.getBoundingClientRect();
    return {x:clamp((ex-r.left)*100/r.width,8,92),y:clamp((ey-r.top)*100/r.height,12,88)};
  }
  function place(pos) {
    if(!chosenSticker) {announce('Choose a find below the clearing.');return;}
    if(profile.scene.length>=16) {notice('The clearing is full. Undo a find to make room.');return;}
    profile.scene.push({word:chosenSticker,...pos});playClip('words',chosenSticker);chosenSticker=null;save();render();
  }
  board.addEventListener('pointerdown',e=>{
    if(e.button!==0 || drag) return;
    const el=e.target.closest('[data-piece]');
    if(!el) {place(coords(e.clientX,e.clientY));return;}
    e.preventDefault();
    drag={el,i:Number(el.dataset.piece),pid:e.pointerId};
    el.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove',e=>{
    if(!drag || drag.pid!==e.pointerId) return;
    const pos=coords(e.clientX,e.clientY);Object.assign(profile.scene[drag.i],pos);
    drag.el.style.left=pos.x+'%';drag.el.style.top=pos.y+'%';
  });
  board.addEventListener('pointerup',e=>{if(drag?.pid===e.pointerId){drag=null;save();}});
  board.addEventListener('pointercancel',()=>{drag=null;save();});
  board.addEventListener('keydown',e=>{
    if(e.target===board && ['Enter',' '].includes(e.key)){e.preventDefault();place({x:50,y:55});return;}
    const el=e.target.closest('[data-piece]'), delta={ArrowRight:[4,0],ArrowLeft:[-4,0],ArrowDown:[0,4],ArrowUp:[0,-4]}[e.key];
    if(el && delta) {
      e.preventDefault();const s=profile.scene[Number(el.dataset.piece)];
      s.x=clamp(s.x+delta[0],8,92);s.y=clamp(s.y+delta[1],12,88);
      el.style.left=s.x+'%';el.style.top=s.y+'%'; save();
    }
  });
}
function dispatch(act,el,byKey=false) {
  switch(act) {
    case 'home':case 'album':case 'review':case 'scene':case 'stickers':case 'stories':go(act);break;
    case 'open-book':go('story/'+el.dataset.book);break;
    case 'book':draft=null;freshPage=false;bookAt=null;go('book');break;
    case 'book-new':newPage();break;
    case 'book-word':if(view==='book') playClip('words',el.dataset.word);break;
    case 'book-read':readPage();break;
    case 'book-turn':{
      stopSound();freshPage=false;bookAt=clamp(bookAt+Number(el.dataset.step),0,profile.book.pages.length-1);
      render();main.focus({preventScroll:true});break;
    }
    case 'book-clear':if(!draft) break;draft.lines.length=0;$('.ink-lines',$('#bookpad')).replaceChildren();$('[data-act="book-written"]').disabled=true;break;
    case 'book-written':
      if(!draft?.lines.length) break;
      stopSound();draft.step='fill';render();main.focus({preventScroll:true});break;
    case 'book-pick':{
      if(draft?.step!=='fill' || !draft.plan.options[draft.words.length]?.includes(el.dataset.word)) break;
      stopSound();draft.words.push(el.dataset.word);
      if(draft.words.length===draft.plan.options.length) {
        const page=addPage(profile,draft.plan,draft.words,draft.lines);
        draft=null;bookAt=page?profile.book.pages.indexOf(page):null;freshPage=!!page;
        if(page) {practice.wordRead();save();announce('Your new page is in your book.');}
      }
      render();main.focus({preventScroll:true});break;
    }
    case 'hear-story':case 'hear-token':case 'hear-question':{
      if(!story)break;
      const word=el.dataset.word;
      if(word) {playClip('words',word);break;}
      const page=story.book.pages[story.index];
      const prompt=page.ask||question;
      if(act==='hear-question') readStoryLine(prompt);
      else readStoryLine(page.line,(page.top||page.answer) && !story.shown ? ()=>readStoryLine(prompt) : undefined);
      break;
    }
    case 'lift-flap':case 'put-on-top':case 'pick-story':case 'turn-page':{
      if(!story)break;
      const page=story.book.pages[story.index];
      stopSound();
      if(act==='turn-page' && story.shown) {
        story.index=(story.index+1)%story.book.pages.length;
        story.shown=false;story.retry=false;
      } else if((act==='put-on-top'||act==='pick-story') && (page.top||page.answer)!==el.dataset.word) {
        story.retry=true;
      } else {
        story.shown=true;
        if(bookmark(profile,story.book,story.index)) save();
      }
      render();main.focus({preventScroll:true});
      const again=story.retry && !story.shown;
      const hint=page.ask?storyRetry:retry;
      announce(again?hint:story.book.pages[story.index].line);
      if(again && profile.settings.voice) readStoryLine(hint);
      break;
    }
    case 'open-letter':{
      const plan=invitation();
      if(!openLetter(profile,plan)) {render();break;}
      postDay=readingDay(Date.now());
      try {sessionStorage.setItem(postKey,postDay);} catch { /* Keep this visit in memory. */ }
      save();go('letter/'+plan.word);
      break;
    }
    case 'letter-turn':
      if(view==='letter') {letterTurned=true;render();main.focus({preventScroll:true});}
      break;
    case 'letter-practice':case 'letter-pick':{
      if(view!=='letter' || (act==='letter-pick' && !letterTurned))break;
      const word=location.hash.split('/')[1];
      const result=answerLetter(profile,word,el.dataset.word || null);
      if(!result) {render();break;}
      if(result.practice) {
        save();go('learn');narrate('sound-write');
        if(act==='letter-pick') notice('Let’s sound it out together.');
      } else finishDiscovery(result);
      break;
    }
    case 'shelf':shelfOpen=!shelfOpen;drawShelf();$('.shelf-toggle').focus({preventScroll:true});break;
    case 'parents':parents();break;
    case 'practice-add':practice.add(Number(el.dataset.minutes));lastFocus=practice.button;dialog.close();break;
    case 'practice-end':
      practice.end();$('[data-act="practice-add"]',dialog).focus();announce('Quiet practice ended.');break;
    case 'inspect-badge':inspectBadge(el);break;
    case 'open-stage-progress':{
      const menu=$('#stage-progress');
      menu.open=true;
      const summary=$('summary',menu);
      summary.focus({preventScroll:true});
      summary.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      break;
    }
    case 'dismiss':dialog.close();break;
    case 'discover':startOrResume();break;
    case 'stage-discover':case 'stage-bonus':{const w=findNext(profile,Number(el.dataset.stage),act==='stage-bonus'); if(w)startOrResume(w);break;}
    case 'letter-help':{const {word,i}=profile.lesson;useSound(soundsOf(word)[unitAt(word,i)]);break;}
    case 'show-stroke':traceDemo();break;
    case 'clear-ink':profile.lesson.ink[profile.lesson.i].length=0;$('.ink-lines',$('#inkpad')).replaceChildren();save();break;
    case 'previous-sound':case 'next-sound': {
      const l=profile.lesson;
      if(!l) break;
      const target=l.i+(act==='previous-sound'?-1:1);
      if(target<0 || target>l.word.length) break;
      // Nothing written yet: show how the letter goes. The pad needs a pointer, so a key press may pass.
      if(act==='next-sound' && !letterReady(profile) && !byKey) {
        traceDemo();narrate('sound-write');announce(`Write ${l.word[l.i]} first.`);break;
      }
      if(act==='previous-sound') l.ink[target]=[];
      stopSound();l.i=target;save();render();
      if(l.i===l.word.length) {afterNavigate();narrate('blend-word');}
      else {$('#inkpad').focus({preventScroll:true});announce(`Write ${l.word[l.i]}. Letter ${l.i+1} of ${l.word.length}.`);}
      break;
    }
    case 'blend-help':guideBlend();break;
    case 'reveal':{
      const found=collect(profile); if(!found) break;
      finishDiscovery(found);
      break;
    }
    case 'encore':encores++;celebrate({word:location.hash.split('/')[1]});break;
    case 'album-encore':if(profile.cards[el.dataset.word]){lastFound=null;go('found/'+el.dataset.word);}break;
    case 'reward-stickers':if(showDue(profile)) openStickerPicker();else go('stickers');break;
    case 'add-to-show':{
      const id=el.dataset.pick;
      if(!stickerPicker.open || !addToShow(profile,id)) break;
      save();encores++;
      stickerPicker.close();
      showStickerHeading(SHOW.find(s=>s.id===id).name);
      celebrate({word:pageWord(),alone:id,keepStill:true});
      break;
    }
    case 'play-show':previewShow({});break;
    case 'trial':trial ||= new Set(profile.show.picks);trialDialog();break;
    case 'trial-all':trial=new Set(SHOW.map(s=>s.id));trialDialog();break;
    case 'trial-none':trial=new Set();trialDialog();break;
    case 'trial-hers':trial=new Set(profile.show.picks);trialDialog();break;
    case 'trial-play':{
      const {stage,badgeRank}=stageProgress(profile).findLast(s=>s.open);
      previewShow({picks:[...trial],all:true,stars:5,tier:trialRosette?badgeRank:0,badgeSrc:trialRosette?badgeArt(stage,badgeRank):''},trialDialog);break;
    }
    case 'trial-one':{
      // One thing by itself, with whatever it builds on and the rest of what is ticked.
      const id=el.dataset.pick, base=SHOW.find(s=>s.id===id).after;
      previewShow({picks:[...new Set([...trial,id,...(base?[base]:[])])],alone:id},trialDialog);break;
    }
    case 'read-tale':if(profile.cards[el.dataset.word])playClip('tales',el.dataset.word);break;
    case 'read-word':if(WORDS.includes(el.dataset.word)) playClip('words',el.dataset.word);break;
    case 'card':showCard(el.dataset.word);break;
    case 'rewrite':if(profile.cards[el.dataset.word])startOrResume(el.dataset.word);break;
    case 'start-round':{
      const words=reviewQueue(profile);if(!words.length){startOrResume();break;}
      round={words:[...words],dealt:words.length,i:0,earned:0,pending:new Set()};dealCard();go('round');narrate('memory-start');break;
    }
    case 'review-help':{
      const w=round?.words[round.i];if(!w)break;
      if(!round.first)round.heard=true;
      playClip('words',w);break;
    }
    case 'flip':if(!round || round.turned)break;stopSound();round.turned=true;render();main.focus({preventScroll:true});break;
    case 'pick':{
      const w=round?.words[round.i], choice=el.dataset.word;
      if(!w || !round.turned || round.solved || !round.options.includes(choice) || round.tried.includes(choice)) break;
      // Only her first tap is recorded. After a slip she hears the slow blend and tries again.
      if(!round.first) {
        round.first=choice;
        if(returning()) {
          round.unaided=choice===w && !round.heard && !round.asked.length;
          earnStars(readAgain(profile,w,choice));
        } else {
          round.unaided=recordRead(profile,w,{picked:choice,asked:round.asked,heard:round.heard});
          earnStars(starsFor(profile.cards[w]));
          if(choice!==w) round.words.push(w);
        }
        save();
      }
      if(choice===w) {round.solved=true;practice.wordRead();render();main.focus({preventScroll:true});playClip('words',w);}
      else {
        round.tried.push(choice);el.classList.add('try-again');el.disabled=true;drawHeader();
        announce('Listen, then try another picture.');playClip('blends',w);
      }
      break;
    }
    case 'next-card':{
      if(!round?.solved) break;
      stopSound();round.i++;
      if(round.i<round.words.length) dealCard(); else {
        warmupFinds=String(count());
        try {sessionStorage.setItem(warmupKey,warmupFinds);} catch { /* Keep the current session playable. */ }
        finishTask(profile);save();
      }
      render();main.focus({preventScroll:true});
      if(round.i===round.words.length) {
        const intro=narrate('round-done'), starIds=[...round.pending];
        const show=celebrate({word:round.words[round.dealt-1],spell:false,stars:starIds.length,starIds,intro,offerSticker:true});
        if(!show) {round.pending.clear();drawStars();clearPendingMarkers();}
      }
      break;
    }
    case 'start-pack':{
      const words=packRound(profile);if(!words.length) break;
      pack={words,i:0,earned:0,pending:0};dealPack();go('pack');playClip('words',pack.word);break;
    }
    case 'pack-hear':if(pack?.word && !pack.reading) playClip('words',pack.word);break;
    case 'pack-out':{
      if(!pack || pack.solved || pack.reading) break;
      stopSound();pack.pockets[el.dataset.at]=null;render();main.querySelector('.pack-tile:enabled')?.focus({preventScroll:true});break;
    }
    case 'pack-tile':{
      const at=Number(el.dataset.tile), gap=pack?.pockets?.indexOf(null) ?? -1;
      if(gap<0 || pack.solved || pack.reading || pack.pockets.includes(at)) break;
      const mine=pack, word=pack.word;
      pack.pockets[gap]=at;
      const heard=playClip('letters',pack.tiles[at].id);
      render();main.querySelector('.pack-tile:enabled')?.focus({preventScroll:true});
      // She hears the last sound before the satchel is read back.
      if(!pack.pockets.includes(null)) heard.then(()=>{
        if(pack===mine && pack.word===word && view==='pack' && !pack.pockets.includes(null) && !pack.reading && !pack.solved) void checkPack();
      });
      break;
    }
    case 'pack-next':{
      if(!pack?.solved) break;
      stopSound();pack.i++;
      if(pack.i<pack.words.length) {dealPack();render();main.focus({preventScroll:true});playClip('words',pack.word);break;}
      pack.word='';finishTask(profile);save();
      const stars=pack.earned;
      render();main.focus({preventScroll:true});
      const intro=narrate('round-done');
      pack.pending=0;
      if(!celebrate({word:pack.words.at(-1),spell:false,stars,held:true,intro,offerSticker:true})) drawStars();
      break;
    }
    case 'start-swap':if(swapPairs(profile).length){newSwap();go('swap');playClip('letters',soundsOf(swap.b)[swap.i]);}break;
    case 'swap-sound':playClip('letters',soundsOf(swap.b)[swap.i]);break;
    case 'swap-read':playClip('words',swap.b);break;
    case 'swap-letter':{
      if(swap.solved) break;
      if(el.dataset.choice===soundsOf(swap.b)[swap.i]){swap.solved=true;practice.wordRead();render();playClip('words',swap.b);}
      else {playClip('letters',el.dataset.choice);announce('Listen again and try another letter.');el.classList.add('try-again');}
      break;
    }
    case 'choose-piece':{
      chosenSticker=el.dataset.word;render();
      const board=$('#clearing');
      board.setAttribute('aria-label',`Place ${chosenSticker} here`);
      board.focus({preventScroll:true});board.scrollIntoView({block:'nearest',behavior:'instant'});
      announce(`Tap the clearing to place ${chosenSticker}.`);playClip('words',chosenSticker);break;
    }
    case 'undo-piece':profile.scene.pop();save();render();break;
    case 'export':exportAlbum();break;
    case 'import':$('#file-picker').click();break;
    case 'sign-in':
      watchAccount();
      cloud.signIn().then(()=>notice('Signed in. This album now saves to your Google account.'),e=>{
        // Closing the Google window is a grown-up's choice, so it needs no message.
        if(!/popup-closed|cancelled-popup/.test(e?.code)) notice(e?.code==='auth/popup-blocked'?'Allow pop-ups for this Site, then try again.':'Could not sign in. Check the connection and try again.');
      });break;
    case 'sign-out':cloud.signOut().catch(()=>notice('Could not sign out. Check the connection and try again.'));break;
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('button');if(!el)return;
  if(el.dataset.letter) useSound(el.dataset.letter);
  else if(el.dataset.act) dispatch(el.dataset.act,el,e.detail===0);
});
document.addEventListener('pointerdown',e=>{
  const menu=$('.badge-menu[open]');
  if(menu && !dialog.open && !menu.contains(e.target)) menu.open=false;
});
document.addEventListener('keydown',e=>{
  const menu=$('.badge-menu[open]');
  if(e.key==='Escape' && menu && !dialog.open && !stickerPicker.open) {
    menu.open=false;menu.querySelector('summary').focus();e.preventDefault();
  }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.dataset.aloud && profile.letters[el.dataset.aloud]) {
    setReadAloud(profile.letters[el.dataset.aloud],el.checked);
    save();
  }
  if(el.dataset.setting){profile.settings[el.dataset.setting]=el.checked;save();if(!profile.settings.voice)stopSound();}
  if(el.dataset.setting==='fanfare' && !el.checked) stopStarPiano();
  if(el.dataset.setting==='sparkles' && view==='found') render();
  if(el.dataset.classSound) {
    classChanged=true;
    const allowed=new Set(profile.settings.sounds);
    if(el.checked) allowed.add(el.dataset.classSound);else allowed.delete(el.dataset.classSound);
    profile.settings.sounds=CLASS_SOUNDS.filter(c=>allowed.has(c));save();
    $('#available-count').textContent=availableWords(profile).length+' words match in open stages';
  }
  if(el.dataset.trial) {
    if(el.checked) trial.add(el.dataset.trial);else trial.delete(el.dataset.trial);
    // Anything that needed what was just unticked goes with it.
    for(let again=true;again;){again=false;for(const s of SHOW) if(trial.has(s.id) && !trialOpen(s)){trial.delete(s.id);again=true;}}
    const top=dialog.scrollTop;
    trialDialog();dialog.scrollTop=top;$(`[data-trial="${el.dataset.trial}"]`)?.focus({preventScroll:true});
  }
  if(el.id==='trial-rosette'){trialRosette=el.checked;const top=dialog.scrollTop;trialDialog();dialog.scrollTop=top;$('#trial-rosette')?.focus({preventScroll:true});}
  if(el.id==='file-picker') void importAlbum(el.files[0]);
});
function dismissOnBackdrop(modal) {
  let pressedOutside=false;
  function outside(e) {
    if(e.target!==modal) return false;
    const r=modal.getBoundingClientRect();
    return e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom;
  }
  modal.addEventListener('pointerdown',e=>{pressedOutside=outside(e);});
  modal.addEventListener('click',e=>{
    if(pressedOutside && outside(e)) modal.close();
    pressedOutside=false;
  });
}
dismissOnBackdrop(dialog);
dismissOnBackdrop(stickerPicker);
// The word her show is about: the find on this page, or the last card of a finished round.
function pageWord() {
  return view==='found'?location.hash.split('/')[1]:view==='round' && round?round.words[round.dealt-1]:view==='pack' && pack?pack.words.at(-1):WORDS.find(w=>profile.cards[w]) || '';
}
function visibleStars() {
  return profile.stars-starsHeld-(view==='round' && round?round.pending.size:view==='pack' && pack?pack.pending:0);
}
function memoryStar(id) {
  return `<span class="memory-star" data-pending-star="${id}" role="img" aria-label="One earned star">${icon('star',15)}</span>`;
}
function clearPendingMarkers() {
  for(const marker of main.querySelectorAll('[data-pending-star]')) marker.remove();
}
function drawStars() {
  const el=$('#masthead .stars b');if(el) {
    el.textContent=visibleStars();el.parentElement.setAttribute('aria-label',visibleStars()+' stars, my badges');
  }
}
function rewardMeadow() {
  return finaleScenery([],rewardSticker(profile.show.picks,profile.show.tasks+encores));
}
// Her letters sound as they land. The stars wait out of her total until they reach the score.
function celebrate({word='',stars=0,held=false,tier=0,badgeSrc='',alone='',all=false,spell=true,picks=profile.show.picks,starIds=null,intro=null,ended=null,offerSticker=false,keepStill=false}={}) {
  const stage=$('.victory');
  if(!stage) return null;
  const sequence=++rewardSequence;
  const turn=profile.show.tasks+encores, singleReward=!alone && !all;
  const sticker=singleReward?rewardSticker(picks,turn):alone;
  // Music belongs to the whole collection, even when one visual sticker takes the stage.
  const hasMusic=picks.includes('music');
  const current=()=>sequence===rewardSequence && stage.isConnected && !document.hidden && !dialog.open;
  function playFanfare() {
    if(hasMusic && current() && profile.settings.fanfare) return playClip('music','fanfare');
  }
  async function musicAfter(spoken) {
    const clip=playbackId;
    if(spoken) await spoken;
    // A tap on Hear word, a new reward or navigation takes priority over queued music.
    if(clip===playbackId) playFanfare();
  }
  const speakReward=()=>spell && word?playClip('words',word):intro;
  const theatre=$('.meadow-scenery',stage);
  if(theatre && !all) theatre.outerHTML=finaleScenery(sticker?[sticker]:[]);
  if(singleReward && sticker) {
    // Hats and Splash need an actor. Other stickers get the meadow to themselves.
    const support=sticker==='splash'?picks.findLast(id=>['whale','whale2','whale3'].includes(id)):
      sticker==='hats'?picks.findLast(id=>/^(bunnies|parade|elephants|dolphins|whale)/.test(id)):null;
    picks=support?[support,sticker]:[sticker];
  }else if(singleReward) picks=[];
  if(stars && profile.settings.fanfare && !document.hidden) prepareStarPiano();
  const finds=WORDS.filter(w=>profile.cards[w]);
  const sounds=soundsOf(word);
  const trigger=showDue(profile)?$('[data-act="reward-stickers"]'):null;
  function offer() {
    if(offerSticker && trigger?.isConnected) openStickerPicker();
  }
  const owner=starIds?round:null;
  const show=launchFinale(stage,{picks,finds,word,handwriting:profile.cards,soundCount:sounds.length,stars,starCards:starIds?.map(starCard),tier,badgeSrc,alone,all,spell,keepStill,turn,sticker,singleReward,
    onLetter:i=>playClip('letters',sounds[i]),
    onHit:()=>{
      const spoken=speakReward();
      if(singleReward && sticker!=='music') void musicAfter(spoken);
      return spoken;
    },
    onMusic:playFanfare,
    onStarLift:i=>{if(owner) main.querySelector(`[data-pending-star="${starIds[i]}"]`)?.remove();},
    onStar:i=>{
      if(starsHeld){starsHeld--;drawStars();}
      if(owner?.pending.delete(starIds[i])) drawStars();
      if(profile.settings.fanfare && !document.hidden && !dialog.open) playStarNote(i);
    },
    onEnd:finished=>{
      if(!finished) stopStarPiano();
      if(starsHeld){starsHeld=0;drawStars();}
      if(owner) {owner.pending.clear();clearPendingMarkers();drawStars();}
      if(trigger) trigger.disabled=false;
      ended?.(finished);
      if(finished) offer();
    }});
  if(trigger) trigger.disabled=!!show;
  async function quietAudio() {
    await musicAfter(speakReward());
    if(current() && profile.settings.fanfare) for(let i=0;i<stars;i++) playStarNote(i,i*.22);
  }
  // Music's own moving notes already cue the track. Other newly picked stickers
  // and the reduced-motion still share the same unlocked soundtrack.
  if(keepStill && (alone!=='music' || !show)) playFanfare();
  if(!show && !alone && !document.hidden) void quietAudio();
  // Reduced motion skips the show. Let navigation finish focusing the page first.
  if(!show && offerSticker) queueMicrotask(offer);
  if(show && held){starsHeld=stars;drawStars();}
  return show;
}
// A grown-up's preview plays on the page of her latest find, so her letter sounds and her picture are all in it.
// `then` runs when the show has played to its end.
function previewShow(options,then) {
  const latest=latestFind();
  dialog.close();
  // The dialog redraws the page as it closes, so the show starts just after.
  setTimeout(()=>{
    const word=view==='found'?pageWord():latest;
    if(word && view!=='found'){lastFound=null;lastRevealRoute='found/'+word;go('found/'+word);}
    encores++;
    // A first-time visitor to Grown-ups can try the same meadow before collecting a word.
    const dress=(picks,alone)=>{const theatre=$('.meadow-scenery');if(theatre) theatre.outerHTML=finaleScenery(picks,alone);};
    cancelFinale();
    let sample;
    if(!$('.victory .meadow-scenery')) {
      sample=document.createElement('section');sample.className='found activity victory sample-show';
      sample.innerHTML=`<h1>Celebration preview</h1><div class="show-stage">${finaleScenery(options.picks || profile.show.picks,options.alone)}<div class="reveal-art">${stamp(wordImage(word || WORDS[0]))}</div></div>`;
      main.prepend(sample);sample.scrollIntoView({block:'nearest'});
    } else if(options.picks) dress(options.picks,options.alone);
    const restore=()=>{if(sample) sample.remove();else if(options.picks) dress([rewardSticker(profile.show.picks,profile.show.tasks+encores)]);};
    const show=celebrate({word,...options,ended:finished=>{restore();if(finished) then?.();}});
    if(!show){restore();notice('The show cannot play while this device asks for less motion.');then?.();return;}
    if(then && !options.alone) notice('This show runs for about '+Math.round(show.total)+' seconds.');
  },80);
}
// Preview the current find (or the first word if nothing has been collected).
function showTimes(picks,options={}) {
  const staged=profile.settings.sparkles;
  const letters=staged?soundsOf(pageWord() || WORDS[0]).length:0;
  if(!options.all && !options.alone) return planReward({picks,sticker:rewardSticker(picks,options.turn ?? profile.show.tasks+encores),letters,stars:5});
  return planShow({picks,letters,staged,stars:5,...options});
}
// The figures for the show being tried: its length, when her picture appears, how busy it gets, and when each part plays.
function trialStats() {
  const picks=[...trial], tier=trialRosette?2:0, plan=showTimes(picks,{all:true,tier}), secs=n=>(Math.round(n*10)/10).toFixed(1);
  const regular=showTimes(picks).total;
  const base={letters:'Her letters',comet:'The star',tally:'Her stars',rosette:'Her stage badge',notes:'Music'};
  const rows=plan.acts.map(([id,at,len,stays])=>({name:base[id] || SHOW.find(s=>s.id===id)?.name || id,at,end:stays?plan.total:Math.min(plan.total,at+len),stays}));
  rows.sort((a,b)=>a.at-b.at);
  let busiest=0;
  for(let t=0;t<plan.total;t+=.1) busiest=Math.max(busiest,plan.acts.filter(([,at,len])=>t>=at && t<=at+len).length);
  return `<div class="trial-stats"><p><strong>${secs(plan.total)} seconds</strong> for this show, with ${trial.size} of ${SHOW.length} things ticked.</p>
    <p>Her picture appears at ${secs(plan.hit)} seconds. At its busiest, ${busiest} ${busiest===1?'thing plays':'things play'} at once.</p>
    <p>A regular word celebration with these stickers takes about ${secs(regular)} seconds, including the letter sounds.</p>
    <details id="trial-timeline" ${trialTimeline?'open':''}><summary>When each part plays</summary><div class="trial-times">${rows.map(r=>
      `<div class="trial-time"><span>${r.name}</span><i style="--from:${(r.at/plan.total*100).toFixed(1)}%;--wide:${Math.max(1.5,(r.end-r.at)/plan.total*100).toFixed(1)}%"></i><span>${secs(r.at)} to ${secs(r.end)}</span></div>`).join('')}</div></details></div>`;
}
function trialOpen(s) {
  return (!s.after || trial.has(s.after)) && (!s.any || s.any.some(id=>trial.has(id)));
}
function trialDialog() {
  const named=id=>SHOW.find(s=>s.id===id);
  openDialog(`<p class="dialog-intro">Tick anything to see it in a show, in any mix. This is only for looking. It does not change her show.</p>
    <div class="actions">${action('Play this show','trial-play','play')}${action('Tick everything','trial-all','','secondary')}${action('Clear','trial-none','','secondary')}${action('Her show','trial-hers','','secondary')}</div>
    ${trialStats()}
    <p class="dialog-intro trial-count">The round button beside each one plays it by itself.</p>
    ${SHOW_GROUPS.map(([title,ids])=>`<fieldset class="trial-group"><legend>${title}</legend>${ids.map(id=>{
      const s=named(id), open=trialOpen(s), needs=s.after?'needs '+named(s.after).name:s.any?'needs a visitor or the orca':'';
      return `<div class="trial-line ${needs?'child':''}"><label><input type="checkbox" data-trial="${id}" ${trial.has(id)?'checked':''} ${open?'':'disabled'}><span>${s.name}</span>${needs && !open?`<small>${needs}</small>`:''}</label>
        <button type="button" class="round-button" data-act="trial-one" data-pick="${id}" aria-label="Play ${s.name} by itself">${icon('play',15)}</button></div>`;
    }).join('')}</fieldset>`).join('')}
    <fieldset><legend>Ending</legend><label class="setting-line"><span>Pin her stage badge in the meadow</span><input type="checkbox" id="trial-rosette" ${trialRosette?'checked':''}></label></fieldset>
    <div class="actions">${action('Play this show','trial-play','play')}${action('Back to Grown-ups','parents','','secondary')}</div>`,'Try out the show');
  $('#trial-timeline').addEventListener('toggle',e=>{trialTimeline=e.target.open;});
}
function stickerButton() {
  return action('My Stickers','reward-stickers','spark','secondary');
}
function rewardHeading(title) {
  return `<h1 class="reward-heading" tabindex="-1"><span class="reward-title">${title}</span></h1>`;
}
function showStickerHeading(name) {
  const heading=$('.victory .reward-heading');
  if(!heading) return;
  const pop=document.createElement('span'), text=document.createElement('span');
  const sticker=document.createElement('span');
  pop.className='sticker-confirmation';
  sticker.className='sticker-name';
  sticker.textContent=name;
  text.append('You picked ',sticker,'!');
  pop.style.setProperty('--characters',text.textContent.length);
  pop.append(text);
  $('.reward-title',heading).style.visibility='hidden';
  $('.sticker-confirmation',heading)?.remove();
  heading.append(pop);
  heading.focus({preventScroll:true});
}
function openStickerPicker() {
  const trigger=$('[data-act="reward-stickers"]');
  if(!trigger || trigger.disabled || trigger.hidden || stickerPicker.open || dialog.open || document.hidden || !showDue(profile)) return;
  const options=$('.show-picks',stickerPicker);
  options.innerHTML=showChoices(profile).map(id=>
    `<button type="button" class="show-pick" data-act="add-to-show" data-pick="${id}"><canvas data-preview="${id}" aria-hidden="true"></canvas><span>${SHOW.find(s=>s.id===id).name}</span></button>`).join('');
  trigger.focus({preventScroll:true});
  stickerPicker.showModal();
  const finds=WORDS.filter(w=>profile.cards[w]), word=pageWord();
  for(const canvas of options.querySelectorAll('canvas')) {
    launchFinale(null,{into:canvas,alone:canvas.dataset.preview,picks:profile.show.picks,finds,word,handwriting:profile.cards});
  }
}
stickerPicker.addEventListener('close',()=>{if(!stickerPicker.open) $('.show-picks',stickerPicker).replaceChildren();});
compactShelf.addEventListener('change',()=>{shelfOpen=!compactShelf.matches;drawShelf();});
dialog.addEventListener('close',()=>{
  if(classChanged || ['home','album','stickers'].includes(view) || (view==='found' && $('.found').classList.contains('victory')!==profile.settings.sparkles)) render();
  classChanged=false;
  applyUpdateAtMenu();
  if(lastFocus?.isConnected) {lastFocus.focus({preventScroll:true});return;}
  if(lastFocus?.dataset.act==='inspect-badge') {
    const {stage,rank}=lastFocus.dataset;
    const owner=lastFocus.closest('.badge-menu')?$('.badge-menu'):main;
    const button=$(`[data-act="inspect-badge"][data-stage="${stage}"][data-rank="${rank}"]`,owner);
    const shelf=button?.closest('details');
    if(shelf) shelf.open=true;
    button?.focus({preventScroll:true});
  }
});
window.addEventListener('popstate',()=>{stopSound();if(dialog.open)dialog.close();render();afterNavigate();});
window.addEventListener('storage',e=>{if(e.key===KEY && !dialog.open){try{profile=normalise(JSON.parse(e.newValue));render();}catch{/* Keep the current album. */}}});
document.addEventListener('visibilitychange',()=>{if(document.hidden) stopStarPiano();else {wake();checkForUpdate();}});
window.addEventListener('pageshow',event=>{if(event.persisted) checkForUpdate();});
window.addEventListener('online',()=>{wake();checkForUpdate();});
drawAccount();
if(cloud.on && 'IntersectionObserver' in window) {
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.intersectionRatio>0)) watchAccount();
  },{threshold:.01});
  observer.observe(saveFooter);
}
saveFooter.addEventListener('focusin',watchAccount);
render();
wake();
