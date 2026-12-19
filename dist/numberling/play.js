import { GAMES, NAMES, RANGES, STORE_KEY, answerChoices, blankAlbum, readAlbum, importNumberAlbum, newRound, marketRound, changeCups, moveCup, checkAnswer, keepFind, meadowProgress, skillKey, trackNumbers, trackPath, promptFor } from './numbers.js';
import { activity, albumPage, header } from './views.js';
import {chooseStall, makeOrder, marketOrder, nextOrder, orderKey, orderPrompt, stampStall} from './market.js';
import {marketPage, updateOrderForm} from './market-view.js';
import {cupCount, guests, nextTea, pipHasTwo, serveTea, teaRound, TEA_LINES} from './tea.js';
import {teaPage, teaPrompt} from './tea-view.js';
import { hopMs, hopTravel } from './rabbit-motion.js';
import { createGamePicker } from './game-picker.js';

const main = document.querySelector('#game');
const book = document.querySelector('#album');
const pocket = document.querySelector('#star-pocket');
const live = document.querySelector('#announcement');
const audioNotice = document.querySelector('#audio-notice');
let noticeTimer;
document.getElementById('game-picker-mount').replaceWith(createGamePicker('numberling',
  () => go('picnic', {push: true, speak: true, focus: true})));
const VOICE_REVISION = 'ana-rita-1';
const player = new Audio();
player.preload = 'none';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let album;
try { album = readAlbum(JSON.parse(localStorage.getItem(STORE_KEY))); } catch { album = blankAlbum(); }
const sessions = new Map();
const pending = new Set();
let route, game, round, pageNumber = 0, moving = false, voiceId = 0, headerKey = '', context;
let finishVoice, sequence = 0, unsavedChanges=false;
const market = () => album.market[album.range];

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(album)); unsavedChanges=false; }
  catch { unsavedChanges=true; announce('This visit is playable, but the browser could not save the album.'); }
}
function announce(line) { live.textContent = line; }
function later(callback, delay) {
  const id = setTimeout(() => { pending.delete(id); callback(); }, delay);
  pending.add(id);
  return id;
}
function stopTimers() {
  sequence++;
  for (const id of pending) clearTimeout(id);
  pending.clear();
  moving = false;
  if (round) round.illustrating = false;
  if (round?.peeking) { round.peeking = false; round.note = ''; }
}
function hush() {
  voiceId++;
  const interrupted = finishVoice;
  finishVoice = null;
  player.onended = null;
  player.onerror = null;
  player.pause();
  clearTimeout(noticeTimer);
  audioNotice.hidden = true;
  interrupted?.();
}
function say(line, clip, force = false, onEnd) {
  hush();
  if (!force && !album.sound) { onEnd?.(); return; }
  const id = voiceId;
  let settled = false;
  function finish() {
    if (settled) return;
    settled = true;
    if (id === voiceId) { finishVoice = null; player.onended = null; player.onerror = null; }
    onEnd?.();
  }
  finishVoice = finish;
  function unavailable() {
    if (force) {
      audioNotice.hidden = false;
      noticeTimer = setTimeout(() => { audioNotice.hidden = true; }, 4000);
    } else announce(line);
    finish();
  }
  if (!clip) return unavailable();
  const clips=Array.isArray(clip)?clip:[clip];
  let index=0;
  function playPart(retry = false) {
    if(id!==voiceId || settled) return;
    if(index===clips.length) {finish();return;}
    // A single failure can reach both onerror and play().catch(). Only the
    // active attempt may retry, and only the current part of a market order.
    function failed(error) {
      if(player.onerror!==failed) return;
      if(!retry && !player.currentTime && error?.name!=='NotAllowedError') playPart(true);
      else unavailable();
    }
    player.onerror=failed;
    player.src='./voice/'+clips[index]+'.mp3?v='+VOICE_REVISION+(retry?'&retry=1':'');
    player.play().catch(failed);
  }
  player.onended = () => { index++; playPart(); };
  playPart();
}
// Keep the animal highlighted until its number has finished speaking. Navigation cancels
// the sequence, and a missing or stalled recording still lets the child finish the game.
function countBeat(n, minMs, next) {
  if (!album.sound) { later(next, minMs); return; }
  const started = performance.now(), current = sequence;
  let finished = false;
  const deadline = later(advance, 4500);
  function advance() {
    if (finished || current !== sequence) return;
    finished = true;
    clearTimeout(deadline); pending.delete(deadline);
    later(next, Math.max(120, minMs - (performance.now() - started)));
  }
  say(NAMES[n], 'number-' + n, false, advance);
}
function question() {
  if(round?.tea) return teaPrompt(round);
  return round?promptFor(game,round.task,round):orderPrompt(marketOrder(market(),album.range),market().phase);
}
function ask(force = false) {
  const p = question();
  say(p.line, p.clip, force);
}
function chimes() {
  if (!album.sound) return;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  try {
    context ??= new AudioCtor();
    context.resume().catch(() => {});
    [523.25, 659.25, 783.99].forEach((frequency, i) => {
      const time = context.currentTime + i * .11;
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sine'; osc.frequency.value = frequency;
      gain.gain.setValueAtTime(.001, time);
      gain.gain.exponentialRampToValueAtTime(.1, time + .025);
      gain.gain.exponentialRampToValueAtTime(.001, time + .35);
      osc.connect(gain).connect(context.destination); osc.start(time); osc.stop(time + .38);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    });
  } catch { /* The visible show works on soundless devices too. */ }
}
function show() {
  const layer = document.querySelector('#show-layer');
  if (!layer) return;
  const positions = [[19,40],[66,31],[33,20],[78,48],[53,14],[25,66],[70,62],[44,30]];
  layer.replaceChildren();
  if (album.celebration === 'rainbow') {
    const arch = document.createElement('i');
    arch.className = 'arch'; layer.append(arch);
  } else if (album.celebration === 'chimes') chimes();
  if (!reduced.matches) positions.forEach(([x,y], i) => {
    const star = document.createElement('i');
    star.className = 'spark';
    star.style.cssText = `--x:${x}%;--y:${y}%;--i:${i}`;
    layer.append(star);
  });
  const children = [...layer.children];
  later(() => children.forEach(child => child.remove()), 2300);
}
function updateHeader() {
  const progress = meadowProgress(album);
  const key = [route, album.sound, Object.keys(album.finds).length, progress.stars, ...Object.values(album.plays)].join('/');
  if (key !== headerKey) { header(route==='practice'?'picnic':route, album, progress); headerKey = key; }
}
function paint(focusId) {
  const previous = document.activeElement;
  const focus = focusId || (main.contains(previous) ? previous.id : '');
  // Let the same guests slide along with their saucers when the twins need space.
  const places=round?.tea && (round.arriving || round.sipping) && !reduced.matches
    ? Array.from(main.querySelectorAll('.tea-place'),el=>el.getBoundingClientRect()) : [];
  main.innerHTML = round?.tea?teaPage(round,album):round?activity(round, album, moving):marketPage(album);
  if(places.length) main.querySelectorAll('.tea-place').forEach((el,i)=>{
    if(!places[i]) return;
    const now=el.getBoundingClientRect();
    const dx=places[i].x+places[i].width/2-now.x-now.width/2, dy=places[i].bottom-now.bottom;
    if(dx || dy) el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:260,easing:'ease-out'});
  });
  if(round?.tea) {round.arriving=false;round.sipping=false;}
  updateHeader();
  if (focus) document.getElementById(focus)?.focus({preventScroll: true});
}
function go(id, { fresh = false, number, releasedFrom, speak = false, push = false, focus = false } = {}) {
  if (!Object.hasOwn(GAMES,id) && id!=='practice') id='market';
  hush(); stopTimers();
  cancelTeaDrag();
  route=id;
  const key = album.range + '/' + id;
  const old = sessions.get(key);
  if(id==='picnic') {
    round=teaRound(album.tea[album.range],album.range);
    round.arriving=!round.done;
  } else if(id==='market') {
    round=old && !old.done && old.market.key===orderKey(market())?old:marketRound(album);
  } else {
    const activityId=id==='practice'?'picnic':id;
    round = fresh || !old ? newRound(activityId, album, {number, releasedFrom, previous: old && skillKey(activityId, old.task)}) : old;
  }
  if(round) sessions.set(key, round); else sessions.delete(key);
  game = round?.game;
  if (push && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
  document.title = 'Numberling · ' + (game?GAMES[game].title:'Meadow Market');
  paint(focus ? 'title' : '');
  announce(question().line);
  if (speak && !round?.done) ask();
}

// A second tab may have just checked this order. Reload its album before a
// market transition so that a stale button cannot award the same job twice.
function currentMarket() {
  if(unsavedChanges) return true;
  try {
    const raw=localStorage.getItem(STORE_KEY);
    if(raw) {
      const stored=readAlbum(JSON.parse(raw));
      const same=album.range===stored.range && orderKey(market())===orderKey(stored.market[stored.range]);
      album=stored;
      if(!same) {go('market',{focus:true});return false;}
    }
  } catch { /* The open visit is still playable when storage is unavailable. */ }
  return true;
}
function returnToMarket() {
  save();go('market',{speak:true,focus:true});
}
function note(line, clip) {
  round.note = line;
  const bubble = document.querySelector('#field-note');
  if (bubble) { bubble.hidden = !line; bubble.textContent = line; }
  announce(line);
  if (clip) say(line, clip);
}
function place(side, change, focusId) {
  if (!changeCups(round, side, change)) return;
  stopTimers(); hush();
  const total = round.left + round.right;
  const counted = `${total} ${total === 1 ? 'cup' : 'cups'} on the blanket.`;
  const isStory = round.task.start !== undefined;
  round.note = isStory ? counted : '';
  paint(focusId); announce(counted);
  if (isStory) say(NAMES[total], 'number-' + total);
}

function hopBetween(rabbit, from, to) {
  rabbit.getAnimations().forEach(a => a.cancel());
  rabbit.classList.remove('jumping');
  rabbit.style.setProperty('--pos', to);
  if (from === to || reduced.matches) return;
  void rabbit.offsetWidth;
  rabbit.style.setProperty('--hop-time', hopMs + 'ms');
  rabbit.classList.add('jumping');
  const left = index => ((index + .5) * 100 / 6) + '%';
  const travel = rabbit.animate(hopTravel.map(([offset, fraction]) => ({
    left: left(from + fraction * (to - from)), offset
  })), {duration:hopMs});
  travel.onfinish = () => rabbit.classList.remove('jumping');
}
function playHops(positions, finish) {
  moving = true;
  paint();
  const rabbit = document.querySelector('.track-rabbit');
  const first = trackNumbers(round.task.start,round.task.n,round.range)[0];
  let previous = round.task.start;
  function step(i) {
    if (i >= positions.length) { moving = false; finish(); return; }
    const n = positions[i];
    hopBetween(rabbit, previous - first, n - first);
    const pace = previous === n || reduced.matches ? 230 : hopMs + 70;
    previous = n;
    const count = round.task.countHops ? Math.abs(n - round.task.start) : n;
    announce('Stone ' + n);
    countBeat(count, pace, () => step(i + 1));
  }
  // Let the initial position reach the screen before moving the first step.
  later(() => step(0), 80);
}
function hint() {
  if (round.done || moving) return;
  hush(); stopTimers();
  round.helped = true;
  if (game === 'lanterns' && !round.before) {
    round.peeking = true;
    const hidden = round.task.n - round.task.visible;
    round.note = hidden === 1 ? 'One is under the leaf.' : NAMES[hidden][0].toUpperCase() + NAMES[hidden].slice(1) + ' are under the leaf.';
    paint();
    say(NAMES[hidden], 'number-' + hidden);
    announce(round.note);
    if (round.range === 5) later(() => { round.peeking = false; round.note = ''; paint(); }, 2100);
  } else if (game === 'stones') {
    const path = trackPath(round.task.start, round.task.n);
    round.walked = path.length ? round.walked % path.length + 1 : 0;
    const stone = path[round.walked - 1] ?? round.task.start;
    round.note = path.length ? `Hop ${round.walked}. Rabbit is on ${NAMES[stone]}.` : 'Zero hops. Rabbit stays on her stone.';
    paint('hint'); announce(round.note);
    const first = trackNumbers(round.task.start,round.task.n,round.range)[0];
    const from = path[round.walked - 2] ?? round.task.start;
    hopBetween(document.querySelector('.track-rabbit'), from - first, stone - first);
    const count = round.task.countHops ? round.walked : stone;
    say(NAMES[count], 'number-' + count);
  } else {
    const selector = game === 'picnic' ? '.rabbit[data-count]' : '.glass-lantern .firefly';
    round.note = game === 'lanterns' ? 'Count the fireflies with me.' :
      main.querySelector(selector) ? 'One cup for each rabbit.' : 'No rabbits need a cup.';
    paint();
    const actors = [...main.querySelectorAll(selector)];
    if (!actors.length) { say('Zero', 'number-0'); announce(round.note); return; }
    function countOne(i) {
      actors.forEach(el => el.classList.remove('counting'));
      if (i === actors.length) return;
      actors[i].dataset.label = String(i + 1); actors[i].classList.add('counting');
      announce(NAMES[i + 1]);
      countBeat(i + 1, album.sound ? 640 : 530, () => countOne(i + 1));
    }
    countOne(0);
  }
}
function submit() {
  if (round.before || round.done || moving || (game !== 'picnic' && round.guess === null)) return;
  stopTimers(); hush();
  if (!checkAnswer(round)) {
    round.helped = true;
    if (game === 'picnic') {
      const difference = round.task.n - round.left - round.right;
      if (difference > 0) note(difference === 1 ? 'One rabbit still needs a cup.' : difference + ' rabbits still need cups.', 'missing-cups');
      else note('There are extra cups. Tap a cup to put it back.', 'extra-cups');
    } else if (game === 'lanterns') {
      round.peeking = false;
      round.note = `${round.task.visible} in the lantern. How many more make ${round.task.n}?`;
      paint(); note(round.note, 'try-lanterns');
    } else note('Start on ' + round.task.start + '. Tap Hop with me to try each step.', 'try-stones');
    return;
  }
  if(round.market && (!currentMarket() || !stampStall(market(),round.market))) return;
  round.find = keepFind(album, round);
  round.note = ''; save();
  const finish = () => {
    paint(); show();
    const {stars, badge, level} = round.reward;
    const milestone = badge ? ' You earned the ' + badge.name + ' badge!' : level ? ' You reached Level ' + level + '!' : '';
    announce(`A way to make ${NAMES[round.task.n]} is in your album. You earned ${stars} ${stars === 1 ? 'star' : 'stars'}.${milestone}`);
    if(round.market) ask();
    if (document.activeElement === document.body) main.querySelector('[data-act=next]')?.focus({preventScroll:true});
  };
  if (game === 'stones') {
    const path = trackPath(round.task.start, round.task.n);
    playHops(path.length ? path : [round.task.n], finish);
  } else {
    finish();
    if (!round.market) {
      if (game === 'picnic' && round.task.start !== undefined) ask();
      else if (album.celebration !== 'chimes') say('You found a way!', 'saved');
    }
  }
}

function illustrate() {
  round.illustrating = !reduced.matches;
  const focus = game === 'picnic' ? 'cup-source' : 'guess-' + answerChoices(round)[0];
  paint(focus);
  if (round.illustrating) later(() => { round.illustrating = false; paint(); }, 1500);
}
function downloadAlbum() {
  const blob = new Blob([JSON.stringify({game:'numberling', album})], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'numberling-album.json';
  book.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function loadAlbumFile(file) {
  if (!file) return;
  let imported;
  try {
    if (file.size > 256 * 1024) throw new Error();
    imported = importNumberAlbum(album, JSON.parse(await file.text()));
    localStorage.setItem(STORE_KEY, JSON.stringify(imported));
  } catch {
    document.getElementById('album-file-status').textContent = 'Could not open this copy. Choose a Numberling album saved as a JSON file and check that this browser can save progress.';
    return;
  }
  album = imported;
  sessions.clear();
  go(route);
  openBook(Math.min(pageNumber, album.range));
  document.getElementById('move-album').open = true;
  document.getElementById('album-file-status').textContent = 'Your album is here.';
}
function openBook(n) {
  hush(); stopTimers();
  paint();
  pageNumber = n;
  book.innerHTML = albumPage(album, n);
  if (!book.open) book.showModal();
  else document.getElementById('page-' + n)?.focus({preventScroll:true});
}
function routeFromAddress() {
  const name = location.hash.slice(1);
  const id = !name?'picnic':Object.hasOwn(GAMES,name) || name==='practice'?name:'market';
  if (route !== id) { if (book.open) book.close(); go(id); }
}
let ignoreDragClick = false;
function closePocketOutside(event) {
  if (pocket.open && !pocket.contains(event.target)) pocket.open = false;
}
document.addEventListener('focusin', closePocketOutside);
document.addEventListener('click', closePocketOutside);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && pocket.open) {
    pocket.open = false; pocket.querySelector('summary').focus();
  }
});
document.addEventListener('change', event => {
  if (event.target.id === 'album-file') { loadAlbumFile(event.target.files[0]); return; }
  if(event.target.form?.id==='make-order') { updateOrderForm(event.target.form,album.range);return; }
  if (event.target.id !== 'range') return;
  const range = Number(event.target.value);
  if (!RANGES.includes(range) || album.range === range) return;
  album.range = range; save();
  go(route, {speak:true});
  document.getElementById('range')?.focus({preventScroll:true});
});
main.addEventListener('submit', event=>{
  if(event.target.id!=='make-order') return;
  event.preventDefault();
  if(!currentMarket()) return;
  const {start,kind,change}=event.target.elements;
  if(makeOrder(market(),album.range,{start:Number(start.value),kind:kind.value,change:Number(change.value)})) returnToMarket();
});
document.addEventListener('click', event => {
  const gameLink = event.target.closest('[data-game]');
  if (gameLink && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault(); go(gameLink.dataset.game, {push:true, speak:true, focus:true}); return;
  }
  const b = event.target.closest('button');
  if (!b || b.disabled) return;
  if (b.id === 'open-album') { openBook(round?.task.n ?? 0); return; }
  if (b.id === 'sound') {
    album.sound = !album.sound; save(); updateHeader();
    if (album.sound) ask(); else hush();
    return;
  }
  const act = b.dataset.act;
  if (act === 'save-album-file') { downloadAlbum(); return; }
  if (act === 'open-album-file') { document.getElementById('album-file').click(); return; }
  if (act === 'close-album') { book.close(); return; }
  if (act === 'page') { openBook(Number(b.dataset.value)); return; }
  if (act === 'play-number') {
    const number = Number(b.dataset.value);
    if (number > album.range) { album.range = RANGES.find(limit => limit >= number); save(); }
    book.close(); go('practice', {fresh:true, number, push:true, speak:true, focus:true}); return;
  }
  if (act === 'book-celebration' && ['rainbow','chimes'].includes(b.dataset.pick)) {
    album.celebration = b.dataset.pick; save();
    book.querySelectorAll('[data-act=book-celebration]').forEach(choice => choice.setAttribute('aria-pressed', String(choice === b)));
    if (album.celebration === 'chimes') chimes();
    return;
  }
  if (book.open) return;
  if (act === 'hear') { ask(true); return; }
  if (round?.tea && act?.startsWith('tea-')) {
    if(!ignoreDragClick || !b.dataset.source) teaAction(act,b);
    return;
  }
  if(act==='choose-stall' || act==='next-order' || act==='change-job') {
    if(route!=='market'||!currentMarket()) return;
    const m=market();
    if(act==='choose-stall' && !chooseStall(m,album.range,b.dataset.stall)) return;
    if(act==='next-order' && !nextOrder(m)) return;
    if(act==='change-job') {
      if(m.phase!=='serve') return;
      m.first='';m.phase='choose';
    }
    returnToMarket();return;
  }
  if(!round) return;
  if (act === 'hint' || act === 'peek') { hint(); return; }
  if (moving) return;
  if (act === 'next') {
    if(round.market){go('market',{speak:true,focus:true});return;}
    go(route, {fresh:true, releasedFrom:round.task.release ? round.task : undefined, speak:true, focus:true});
    if (round.released) illustrate();
    return;
  }
  if (act === 'begin' && round.before) {
    stopTimers(); round.before = false; round.note = '';
    illustrate(); announce(promptFor(game,round.task,round).line); ask(); return;
  }
  if (act === 'celebration' && ['rainbow', 'chimes'].includes(b.dataset.pick)) {
    album.celebration = b.dataset.pick; save(); hush(); paint(); show(); return;
  }
  if (act === 'encore') {
    hush();
    if (game === 'stones') {
      playHops(trackPath(round.task.start, round.task.n), () => { paint(); show(); });
    } else show();
    return;
  }
  if (round.done) return;
  if (ignoreDragClick && ['mat','place','return-cup'].includes(act)) return;
  if (act === 'place') { place(round.left <= round.right ? 'left' : 'right', 1); return; }
  if (act === 'take-away') { place(round.left >= round.right ? 'left' : 'right', -1); return; }
  if (act === 'mat') { place(b.dataset.side, 1); return; }
  if (act === 'return-cup') { place(b.dataset.side, -1, event.detail === 0 ? 'mat-' + b.dataset.side : ''); return; }
  if (act === 'guess') {
    round.guess = Number(b.dataset.value);
    round.note = ''; round.peeking = false; stopTimers(); hush();
    paint(); announce('You chose ' + NAMES[round.guess] + '.'); return;
  }
  if (act === 'submit') submit();
});
book.addEventListener('click', e => { if (e.target === book) {
  const r = book.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) book.close();
}});
window.addEventListener('hashchange', routeFromAddress);
window.addEventListener('popstate', routeFromAddress);
window.addEventListener('storage', event => {
  if (event.key !== STORE_KEY) return;
  try {
    const previousRange = album.range, previousOrder=orderKey(market());
    album = readAlbum(JSON.parse(event.newValue));
    if (previousRange !== album.range || route==='picnic' || (route==='market' && previousOrder!==orderKey(market()))) go(route);
    updateHeader(); if (book.open) openBook(pageNumber);
  }
  catch { /* A malformed save in another tab can be ignored. */ }
});

// The picnic is playable by touch, drag or keyboard. Keep the same three
// Numberling games and let the existing album count and award the puzzle.
function teaAction(act,b) {
  if(act==='tea-practice') {go('practice',{push:true,speak:true,focus:true});return;}
  const t=round.tea;
  if(act==='tea-next') {
    const next=nextTea(t,album.range,Number(b.dataset.change));
    if(!next) return;
    album.tea[album.range]=next;
    save();go('picnic',{speak:true,focus:true});return;
  }
  if(round.done) return;
  if(act==='tea-move' || b.dataset.source==='pip') {
    if(!pipHasTwo(t)) {teaHint();return;}
    round.carrying=!round.carrying;
    round.note='';
    paint();ask();
    main.querySelector(round.carrying?'.waiting':'[data-source=pip]')?.focus({preventScroll:true});
    return;
  }
  const source=act==='tea-give'?'tray':t.change<0?'clear':round.carrying?'pip':'tray';
  const index=act==='tea-seat'?Number(b.dataset.seat):t.cups.findIndex((c,i)=>c!==Number(i<guests(t)));
  putCup(index,source);
}
function teaHint() {
  const t=round.tea, move=pipHasTwo(t);
  t.helped=round.helped=true;
  const line=move?TEA_LINES.move:t.change<0?'Look for a cup with no rabbit.':'Look for a rabbit without a cup.';
  round.note=line;
  document.getElementById('tea-note').textContent=line;
  say(line,move?'tea-move':t.change<0?'tea-'+(t.change===-1?'home':'pair'):'missing-cups');
  save();
}
function putCup(index,source) {
  if(!round?.tea || round.done) return;
  const t=round.tea;
  if(!serveTea(t,index,source)) {teaHint();return;}
  hush();stopTimers();
  round.note='';round.carrying=false;
  const total=cupCount(t);
  if(checkAnswer(round)) {
    keepFind(album,round);
    round.sipping=true;
  }
  save();paint();
  if(round.done) {
    show();ask();
    const stars=round.reward.stars;
    announce(teaPrompt(round).line+' You earned '+stars+(stars===1?' star.':' stars.'));
    main.querySelector('[data-act=tea-next]')?.focus({preventScroll:true});
  } else {
    say(NAMES[total],'number-'+total);
    announce(total+' cups.');
    main.querySelector('.waiting,.spare')?.focus({preventScroll:true});
  }
}

let teaDrag=null;
function cancelTeaDrag() {
  teaDrag?.ghost?.remove();
  teaDrag=null;
}
main.addEventListener('pointerdown',event=>{
  if(!round?.tea || round.done || !event.isPrimary || event.button!==0) return;
  const from=event.target.closest('[data-source]');
  if(!from) return;
  teaDrag={from,id:event.pointerId,x:event.clientX,y:event.clientY};
  from.setPointerCapture(event.pointerId);
});
main.addEventListener('pointermove',event=>{
  const d=teaDrag;
  if(!d || d.id!==event.pointerId) return;
  if(!d.ghost) {
    if(Math.hypot(event.clientX-d.x,event.clientY-d.y)<9) return;
    d.ghost=new Image();d.ghost.src='./art/cup.webp';d.ghost.className='cup-drag';
    document.body.append(d.ghost);
  }
  d.ghost.style.left=event.clientX+'px';d.ghost.style.top=event.clientY+'px';
});
main.addEventListener('pointerup',event=>{
  const d=teaDrag;
  if(!d || d.id!==event.pointerId) return;
  cancelTeaDrag();
  if(!d.ghost) return;
  ignoreDragClick=true;
  setTimeout(()=>{ignoreDragClick=false;},100);
  const seat=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-seat]');
  if(seat) putCup(Number(seat.dataset.seat),d.from.dataset.source);
});
main.addEventListener('pointercancel',cancelTeaDrag);

// The tray is a regular button for taps and keyboards. A dragged cup can land on either mat.
let drag = null;
main.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  ignoreDragClick = false;
  const source = event.target.closest('.cup-source[data-act="place"]:not(:disabled), .cup-token:not(:disabled)');
  if (!source) return;
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY, from:source.dataset.side, ghost:null};
  source.setPointerCapture(event.pointerId);
});
main.addEventListener('pointermove', event => {
  if (!drag || event.pointerId !== drag.id) return;
  if (!drag.ghost && Math.hypot(event.clientX-drag.x, event.clientY-drag.y) < 9) return;
  if (!drag.ghost) {
    const img = new Image(); img.src = './art/cup.webp'; img.alt = ''; img.className = 'cup-drag';
    document.body.append(img); drag.ghost = img;
  }
  drag.ghost.style.left = event.clientX + 'px'; drag.ghost.style.top = event.clientY + 'px';
  main.querySelector('[data-over]')?.removeAttribute('data-over');
  document.elementFromPoint(event.clientX, event.clientY)?.closest('.mat')?.setAttribute('data-over','');
});
function endDrag(event) {
  if (!drag || drag.id !== event.pointerId) return;
  const {ghost, from} = drag; drag = null;
  main.querySelector('[data-over]')?.removeAttribute('data-over');
  if (!ghost) return;
  ghost.remove(); ignoreDragClick = true;
  setTimeout(() => { ignoreDragClick = false; }, 100);
  if (event.type !== 'pointerup') return;
  const side = document.elementFromPoint(event.clientX,event.clientY)?.closest('.mat')?.dataset.side;
  if (!side || !round) return;
  if (!from) { place(side, 1); return; }
  if (moveCup(round, from, side)) {
    stopTimers(); hush();
    const total = round.left + round.right;
    round.note = `Still ${total} ${total === 1 ? 'cup' : 'cups'}.`;
    paint(); announce(round.note);
  }
}
main.addEventListener('pointerup', endDrag);
main.addEventListener('pointercancel', endDrag);
routeFromAddress();

// Make the other two small scenes ready before a child changes tabs on a slow connection.
window.addEventListener('load', () => {
  for (const name of ['bunny-rest','bunny-listen','bunny-crouch','cup','oak-leaf','stone']) {
    const art = new Image();
    art.decoding = 'async'; art.src = './art/' + name + '.webp';
  }
}, {once:true});

function prepareBunnyMotion() {
  if (reduced.matches) return;
  for (const motion of ['idle','hop']) {
    const ready = 'bunny-' + motion + '-ready';
    if (document.documentElement.classList.contains(ready)) continue;
    const art = new Image();
    art.src = './art/bunny-' + (motion === 'hop' ? 'hop-18' : 'idle') + '.webp';
    art.decode().then(() => document.documentElement.classList.add(ready)).catch(() => {});
  }
}
window.addEventListener('load',prepareBunnyMotion,{once:true});
reduced.addEventListener('change',prepareBunnyMotion);
