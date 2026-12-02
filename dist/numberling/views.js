import { BADGES, GAMES, NAMES, RANGES, answerChoices, meadowProgress, numberSentence, promptFor, trackNumbers } from './numbers.js';
import {ORDERS, STALLS, marketOrder, orderMath} from './market.js';

const strokes = {
  market: '<path d="m3 10 2-6h14l2 6M3 10q2 4 4 0 2 4 5 0 2 4 5 0 2 4 4 0M5 13v7h14v-7M3 20h18M9 4l-1 6m7-6 1 6"/>',
  picnic: '<path d="M7 14c-3-1-4 2-3 4 1 2 4 3 8 2l5-1c3-1 4-4 2-6l-2-2c1-3 1-7-1-7-2 0-3 4-3 6-1-3-3-6-4-5-2 1 0 5 1 7z"/><path d="m17 14 .1 0M7 21l2-4"/>',
  lanterns: '<path d="M8 9V7a4 4 0 0 1 8 0v2M6 9h12M7 10l-1 9q0 2 2 2h8q2 0 2-2l-1-9M9 17l3-4 3 4-3 2z"/>',
  stones: '<ellipse cx="6" cy="17" rx="4" ry="2.5"/><ellipse cx="14" cy="12" rx="4" ry="2.5"/><ellipse cx="18" cy="6" rx="3.5" ry="2"/>',
  book: '<path d="M12 6c-2-2-6-3-9-2v15c3-1 7 0 9 2 2-2 6-3 9-2V4c-3-1-7 0-9 2zM12 6v15"/>',
  sound: '<path d="m11 4-5 4H3v8h3l5 4zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted: '<path d="m11 4-5 4H3v8h3l5 4zM15 9l6 6m0-6-6 6"/>',
  hint: '<path d="M8.5 15.5C8 13 5.5 12.5 5.5 9a6.5 6.5 0 0 1 13 0c0 3.5-2.5 4-3 6.5zM9 18h6m-5 3h4"/>',
  check: '<path d="m4 12 5 5L20 6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
  replay: '<path d="M4 8a8 8 0 1 1-.5 7M4 3v5h5"/>',
  sparkle: '<path d="m12 2 2.5 6.8L21 12l-6.5 2.5L12 22l-2.5-7.5L3 12l6.5-3.2z"/>',
  star: '<path d="m12 2 3.1 6.2 6.9 1-5 4.9 1.2 6.9-6.2-3.2L5.8 21 7 14.1 2 9.2l6.9-1z"/>',
  clover: '<path d="M12 12C4 13 2 7 5 5s6-1 7 4c0-6 4-8 7-5s1 7-5 8c6-1 9 3 6 6s-7 2-8-4c0 4-2 7-5 8M11 13c-4 6-8 5-8 2 0-2 3-4 8-3"/>',
  moon: '<path d="M17 3a8.3 8.3 0 1 0 4 12A9.5 9.5 0 1 1 17 3z"/><path d="m17 6 1 2.5L21 9.6l-3 1-1 2.8-1-2.8-2.6-1 2.6-1z"/>',
  rainbow: '<path d="M2 18a10 10 0 0 1 20 0M6 18a6 6 0 0 1 12 0m-8 0a2 2 0 0 1 4 0"/>',
  chimes: '<path d="M9 17V6l11-3v12M9 9l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/>',
  play: '<path d="m7 4 12 8-12 8z"/>',
  cup: '<path d="M3 9h13v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zm13 1h2a3 3 0 0 1 0 6h-2M7 6c-2-2 2-2 0-4m5 4c-2-2 2-2 0-4"/>',
  back: '<path d="M8 7H4l4-4M4 7h10a6 6 0 0 1 0 12h-4"/>'
};
export function icon(name) {
  return `<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${strokes[name]}</svg>`;
}

const times = (n, make) => Array.from({length: n}, (_, i) => make(i)).join('');
const dots = n => times(n, () => '<i></i>');
const groupedDots = n => times(Math.ceil(n / 5), i => '<span>' + dots(Math.min(5, n - 5*i)) + '</span>');
const picture = (name, css = '') => `<img class="${css}" src="./art/${name}.webp" alt="" draggable="false">`;
const bunny = (pose, idle = false) => `<span aria-hidden="true" class="bunny-frame pose-${pose}${idle ? ' idle' : ''}"></span>`;

function starPanel(album, progress) {
  const {stars, level, levelStart, nextAt, nextBadge} = progress;
  const left = nextAt - stars;
  const next = nextBadge ? nextBadge.name : 'Level ' + (level + 1);
  const medals = BADGES.map(badge => {
    const earned = stars >= badge.at;
    return `<li class="${earned ? 'earned' : 'unearned'}"><span class="medal medal-${badge.icon}">${icon(badge.icon)}</span>
      <span>${badge.name}</span><span class="sr-only">${earned ? 'earned' : 'at ' + badge.at + ' stars'}</span></li>`;
  }).join('');
  const activities = Object.entries(GAMES).map(([id, game]) =>
    `<div><dt>${game.short}</dt><dd>${album.plays[id]}</dd></div>`).join('');
  return `<div class="star-heading"><span class="star-seal">${icon('star')}</span>
      <div><span class="level-label">Level ${level}</span><h2 id="star-title">My meadow badges</h2></div></div>
    <ol class="medal-row" aria-label="Numberling badges">${medals}</ol>
    <progress aria-label="Progress to ${next}" aria-describedby="star-next" value="${stars - levelStart}" max="${nextAt - levelStart}"></progress>
    <p id="star-next">${left} more ${left === 1 ? 'star' : 'stars'} for <strong>${next}</strong>.</p>
    <h3>Puzzles solved</h3><dl class="puzzle-counts">${activities}</dl>
    <p class="star-guide">A new puzzle earns 5 stars. Solving it again earns 1.</p>`;
}

export function header(game, album, progress = meadowProgress(album)) {
  const tabs={market:{title:'Meadow Market',short:'Market'},...GAMES};
  document.querySelector('#game-nav').innerHTML = Object.entries(tabs).map(([id, g]) =>
    `<a href="#${id}" data-game="${id}" aria-label="${g.title}" ${id === game ? 'aria-current="page"' : ''}>${icon(id)}<span>${g.short}</span></a>`).join('');
  const sound = document.querySelector('#sound');
  sound.innerHTML = icon(album.sound ? 'sound' : 'muted');
  sound.setAttribute('aria-label', album.sound ? 'Mute sound' : 'Turn sound on');
  sound.setAttribute('aria-pressed', String(album.sound));
  sound.title = album.sound ? 'Mute sound' : 'Turn sound on';
  const count = Object.keys(album.finds).length;
  const open = document.querySelector('#open-album');
  open.setAttribute('aria-label', 'My album' + (count ? ', ' + count + ' finds' : ''));
  open.innerHTML = icon('book') + '<span class="album-long">My album</span><span class="album-short">Album</span>' + (count ? `<span class="find-count">${count}</span>` : '');
  const total = document.querySelector('#star-total');
  total.innerHTML = icon('star') + `<b>${progress.stars}</b><span class="star-word">${progress.stars === 1 ? 'star' : 'stars'}</span>`;
  total.setAttribute('aria-label', `${progress.stars} Numberling stars, Level ${progress.level}, my meadow badges`);
  document.querySelector('#star-panel').innerHTML = starPanel(album, progress);
}

function numberTag(value, label) {
  return `<div class="number-tag" aria-label="${label}, ${value}"><span>${label}</span><strong>${value}</strong><div class="pips grouped-dots" aria-hidden="true">${groupedDots(value)}</div></div>`;
}

function picnicField(r) {
  const {n, start} = r.task;
  const story = start !== undefined;
  const shown = r.before ? start : n;
  const poses = ['rest', 'crouch', 'listen'];
  const rabbit = i => {
    const gone = r.illustrating && i >= n;
    const motion = gone ? 'leaving' : r.illustrating && i >= start ? 'arriving' : '';
    const facesLeft = motion === 'arriving' || (!gone && i > (shown - 1) / 2);
    const delay = motion ? Math.max(0, i - Math.min(start, n)) * 85 : 0;
    return `<span class="rabbit rabbit-${i % 3} ${facesLeft ? 'faces-left' : ''} ${motion}" ${gone ? 'aria-hidden="true"' : `data-count="${i}"`} style="--delay:${delay}ms;--idle-offset:-${i * 173}ms">${bunny(poses[i % poses.length], i % 5 === 0)}</span>`;
  };
  const grouped = story || n > 5;
  const slots = Math.max(start ?? 0, n);
  const tail = slots > 5 && slots <= 10 ? slots - 5 : 5;
  let rabbits;
  if (grouped) {
    const drawn = r.illustrating ? slots : shown;
    rabbits = times(Math.ceil(slots / 5), group => `<div class="rabbit-five" style="--places:${group === 1 ? tail : 5}">${times(Math.max(0, Math.min(5, drawn - group*5)), i => rabbit(group*5+i))}</div>`);
  } else rabbits = r.done ? `<div class="table-group">${times(r.left, rabbit)}</div><div class="table-group">${times(r.right, i => rabbit(i + r.left))}</div>` : times(n, rabbit);
  const disabled = r.before || r.done ? 'disabled' : '';
  const mat = side => {
    const amount = r[side];
    return `<div class="mat" data-side="${side}">
      <button class="mat-place" id="mat-${side}" data-act="mat" data-side="${side}" aria-label="Put a cup on the ${side} mat" ${disabled}>
        ${!amount && !disabled ? '<span aria-hidden="true">+</span>' : ''}
      </button>
      <div class="cup-row ${amount > 5 ? 'many-cups' : ''}" style="--rows:${Math.ceil(amount/5)}">${times(amount, i => `<button class="cup-token" data-act="return-cup" data-side="${side}" aria-label="Return cup ${i + 1} from the ${side} mat" ${disabled}>${picture('cup')}</button>`)}</div>
    </div>`;
  };
  return `${numberTag(story && !r.done ? start : n, story && !r.done ? 'At first' : 'Rabbits')}<div class="rabbit-line ${grouped ? 'grouped-rabbits' : r.done ? 'seated' : ''} ${slots > 10 ? 'two-rows' : ''}" style="--tail:${tail}fr" role="img" aria-label="${shown} rabbits">${rabbits}</div>
    <div class="blanket" role="group" aria-label="Picnic blanket"><div class="blanket-inner">${mat('left')}${mat('right')}</div></div>`;
}

const flyCells = [[], [5], [1,9], [1,5,9], [1,3,7,9], [1,3,5,7,9]];
function flies(n) {
  if (n > 5) return `<div class="swarm fly-rows" aria-hidden="true">${times(Math.ceil(n/5), row =>
    '<span>' + times(Math.min(5,n-row*5), () => '<i class="firefly"></i>') + '</span>')}</div>`;
  return `<div class="swarm" aria-hidden="true">${flyCells[n].map(cell => `<i class="firefly" style="grid-area:${Math.ceil(cell / 3)} / ${(cell - 1) % 3 + 1}"></i>`).join('')}</div>`;
}

function lanternField(r) {
  const shown = r.done || r.peeking;
  const visible = r.before ? r.task.n : r.task.visible;
  const hidden = r.task.n - visible;
  return `${numberTag(r.task.n, 'In all')}<div class="lantern-pair">
    <div class="glass-lantern" role="img" aria-label="${visible} visible fireflies">
      <div class="wire"></div><div class="jar-neck"></div><div class="jar-glass">${flies(visible)}</div>
    </div>
    <button type="button" class="leaf-hide ${shown ? 'lifted' : ''}" data-act="peek" aria-label="${shown ? hidden + ' fireflies under the leaf' : 'Peek under the leaf'}" ${r.done || r.before ? 'disabled' : ''}>
      <span class="leaf-shadow"></span><span class="under-leaf" ${shown ? '' : 'hidden'}>${flies(hidden)}</span>${picture('oak-leaf', 'great-leaf')}
    </button>${r.illustrating ? `<span class="flight ${r.released ? 'returning' : ''}" aria-hidden="true">${times(r.released ? 1 : hidden, i => `<i class="firefly" style="--i:${i}"></i>`)}</span>` : ''}</div>`;
}

function stoneField(r, moving) {
  const {start, n, countHops} = r.task;
  const numbers = trackNumbers(start, n, r.range);
  const position = r.done && !moving ? n : start + (moving ? 0 : r.walked * Math.sign(n-start));
  const ripples = times(22, i => `<i style="left:${(i * 37 + 3) % 100}%;top:${(i * 23 + 9) % 96}%;width:${4 + i * 3 % 9}%"></i>`);
  const row = numbers.map(i => {
    const chosen = !countHops && r.guess === i;
    const art = picture('stone') + `<b>${i}</b>`;
    if (countHops) return `<span class="stone ${i === n ? 'destination' : ''}" aria-label="Stone ${i}${i === n ? ', the goal' : ''}">${art}${i === n ? '<span class="goal-flag" aria-hidden="true">⚑</span>' : ''}</span>`;
    return `<button type="button" id="stone-${i}" class="stone ${chosen ? 'chosen' : ''}" data-act="guess" data-value="${i}" aria-label="Stone ${i}" aria-pressed="${chosen}" ${r.done || moving ? 'disabled' : ''}>${art}${chosen ? '<span class="stone-choice">✓</span>' : ''}</button>`;
  }).join('');
  return `${numberTag(start, 'Start')}<div class="stream" aria-hidden="true">${ripples}</div><div class="track">
    <div class="track-rabbit ${n < start ? 'backwards' : ''}" style="--pos:${position - numbers[0]}">${bunny('rest',true)}</div>
    <div class="stone-row" role="group" aria-label="${countHops ? 'Rabbit’s path' : 'Choose the landing stone'}">${row}</div></div>`;
}

function options(r) {
  const hops = r.game === 'stones';
  return `<div class="number-options" role="group" aria-label="${hops ? 'How many hops?' : 'How many are hidden?'}">${answerChoices(r).map(i =>
    `<button type="button" id="guess-${i}" data-act="guess" data-value="${i}" aria-label="${i} ${hops ? (i === 1 ? 'hop' : 'hops') : 'hidden'}" aria-pressed="${r.guess === i}" class="answer-number ${r.guess === i ? 'selected' : ''}"><b>${i}</b><span class="pips grouped-dots" aria-hidden="true">${groupedDots(i)}</span></button>`).join('')}</div>`;
}

function successDock(r, album) {
  const sentence = numberSentence(r.find);
  const {stars, badge, level} = r.reward;
  const reward = `<span class="earned-stars">${icon('star')} +${stars} ${stars === 1 ? 'star' : 'stars'}</span>`;
  const milestone = badge ? `<span class="new-badge">${icon(badge.icon)} ${badge.name} badge!</span>` :
    level ? `<span class="new-badge">Level ${level}!</span>` : '';
  let next=r.game==='lanterns' && r.task.release?'Let one come out':'Play again';
  if(r.market) {
    const other=r.market.order.stalls.find(id=>id!==r.market.first);
    next=r.market.step==='serve'?'Check at '+STALLS[other].place:'See my receipt';
  }
  const picks = ['rainbow', 'chimes'].map(id =>
    `<button type="button" data-act="celebration" data-pick="${id}" class="choice">${icon(id)}${id === 'rainbow' ? 'Rainbow' : 'Chimes'}</button>`).join('');
  return `<div class="dock result-dock"><div class="result-sum"><div><small>In my album</small><strong>${sentence}</strong><div class="round-reward">${reward}${milestone}</div></div></div>
    ${album.celebration ? '<button class="soft" data-act="encore">' + icon('replay') + 'Encore</button>' : '<div class="celebration-picks"><span>Pick a celebration</span><div>' + picks + '</div></div>'}
    <button type="button" data-act="next" class="primary">${next} ${icon('play')}</button></div>`;
}

export function rangePicker(range) {
  return `<label class="range-picker"><span>Numbers</span><select id="range" aria-label="Number range">${RANGES.map(n => `<option value="${n}" ${range===n?'selected':''}>Up to ${n}</option>`).join('')}</select></label>`;
}

function playDock(r, moving) {
  const game = r.game;
  const submit = (text, disabled = false) =>
    `<button type="button" class="primary submit" id="submit" data-act="submit" ${disabled ? 'disabled' : ''}>${icon('check')}${text}</button>`;
  if (r.before) {
    const label = game === 'picnic' ? 'Watch the rabbits' : 'Hide the fireflies';
    return `<div class="dock story-dock"><button type="button" id="begin-story" data-act="begin" class="primary">${icon('play')}${label}</button></div>`;
  }
  const takingAway = game === 'picnic' && r.task.start > r.task.n;
  const total = r.left + r.right;
  if (game === 'picnic') return `<div class="dock picnic-dock">
    <button type="button" class="cup-source" id="cup-source" data-act="${takingAway ? 'take-away' : 'place'}" ${(takingAway ? total === 0 : total >= r.range) ? 'disabled' : ''}>
      <span class="object-disc">${picture('cup')}</span><span>${takingAway ? 'Put a cup away' : 'Place a cup'}</span>${icon(takingAway ? 'back' : 'plus')}</button>
    <span class="dock-tip">Tap a mat to add a cup. Drag a cup across or tap it to put it back.</span>
    ${submit('All set')}</div>`;
  if (game === 'lanterns') return `<div class="dock lantern-dock">${options(r)}${submit('Lift the leaf', r.guess === null)}</div>`;
  if (r.task.countHops) return `<div class="dock lantern-dock">${options(r)}${submit('Make the hop', r.guess === null || moving)}</div>`;
  return `<div class="dock stone-dock"><span class="stone-instruction">${icon('stones')}${moving ? 'Here she goes…' : 'Tap the stone where she will land.'}</span>${submit('Make the hop', r.guess === null || moving)}</div>`;
}

export function activity(r, album, moving = false) {
  const game = r.game;
  const field = game === 'picnic' ? picnicField(r) : game === 'lanterns' ? lanternField(r) : stoneField(r, moving);
  const finished = r.done && !moving;
  const help = game === 'picnic' || r.before ? 'Count with me' : game === 'lanterns' ? 'Peek together' : 'Hop with me';
  const words = r.done && !moving && !r.market ? {
    picnic: r.task.start !== undefined ? promptFor(game,r.task,r).line : ['An empty picnic.', 'A cup for every rabbit.'][Number(r.task.n > 0)],
    lanterns: `${r.find.part} in the lantern and ${r.task.n - r.find.part} under the leaf.`,
    stones: `Rabbit landed on ${NAMES[r.task.n]}!`
  }[game] : promptFor(game, r.task, r).line;
  return `<section class="activity ${game}" aria-label="${GAMES[game].title}">
    ${r.market?`<div class="market-thread">${icon('market')}<span>${r.market.order.title}</span><b>${r.market.step==='serve'?'First job':'Checking stall'} · ${r.market.step==='serve'?'1':'2'} of 2</b>${r.market.step==='serve'&&!r.done?'<button type="button" data-act="change-job">Change job</button>':''}</div>`:''}
    <div class="activity-head">
      <h1 id="title" tabindex="-1">${GAMES[game].title}</h1>
      ${rangePicker(album.range)}
      <div class="question"><button type="button" class="hear" data-act="hear" aria-label="Hear the question" title="Hear the question">${icon('sound')}</button><p>${words}</p></div>
      ${!r.done ? `<button type="button" id="hint" class="help" data-act="hint">${icon('hint')}${help}</button>` : ''}
    </div>
    <div class="game-sheet">
      <div class="playfield ${game}-field ${finished ? 'finished' : ''}" id="field">
        <div class="painted-land" aria-hidden="true"></div>
        ${field}
        <div class="field-note" id="field-note" ${r.note && !r.done ? '' : 'hidden'}>${r.note || ''}</div>
        <div class="show-layer" id="show-layer" aria-hidden="true"></div>
      </div>
      ${finished ? successDock(r, album) : playDock(r, moving)}
    </div>
  </section>`;
}

function keepsake(f) {
  let art;
  if (f.game === 'picnic') {
    const group = n => `<span class="little-mat ${n > 5 ? 'many' : ''}">${times(n, () => picture('cup'))}</span>`;
    art = group(f.part) + group(f.n - f.part);
  } else if (f.game === 'lanterns') {
    const group = n => `<span class="little-night ${n > 5 ? 'many' : ''}">${times(n, () => '<i class="little-fly"></i>')}</span>`;
    art = group(f.part) + group(f.n - f.part);
  } else {
    const range = RANGES.find(limit => Math.max(f.part,f.n) <= limit);
    art = `<span class="little-track">${trackNumbers(f.part,f.n,range).map(n => `<i class="${n === f.n ? 'landing' : n === f.part ? 'start' : ''}">${n}</i>`).join('')}</span>`;
  }
  const caption = f.start !== undefined ? `My mats · ${f.part} and ${f.n - f.part}` : GAMES[f.game].title;
  return `<article class="keepsake ${f.game}"><div class="keepsake-art" aria-hidden="true">${art}</div><strong>${numberSentence(f)}</strong><span>${caption}</span></article>`;
}

function marketReceipts(album) {
  const current=album.market[album.range];
  if(!current.filled) return '';
  const count=Math.min(ORDERS.length,current.filled);
  const receipts=Array.from({length:count},(_,i)=>{
    const order=marketOrder({filled:count-i-1,phase:'choose'},album.range);
    const stalls=order.stalls.map(id=>STALLS[id].label).join(' and ');
    return `<li><span><strong>${order.title}</strong><small>${stalls}</small></span><b>${orderMath(order,true)}</b></li>`;
  });
  const own=current.filled-count;
  return `<details class="with-grownups"><summary>My market receipts · ${current.filled}</summary>
    ${own?`<p>${own} ${own===1?'order of my own':'orders of my own'} filled.</p>`:''}
    <ul class="receipt-book">${receipts.join('')}</ul></details>`;
}

export function albumPage(album, number) {
  const finds = Object.values(album.finds);
  const lastPage = Math.max(album.range, number, ...finds.map(f => f.n));
  const selected = finds.filter(f => f.n === number).sort((a, b) => b.seen - a.seen);
  const together = number === 0 ? 'Put a spoon on the table. How can you leave zero spoons?' :
    `Put ${NAMES[number - 1]} ${number === 2 ? 'spoon' : 'spoons'} on the table. How many more would make ${NAMES[number]}?`;
  const celebrations = album.celebration ? `<details class="with-grownups"><summary>My celebration</summary><div class="book-picks">${['rainbow','chimes'].map(id =>
    `<button type="button" class="choice" data-act="book-celebration" data-pick="${id}" aria-pressed="${id === album.celebration}">${icon(id)}${id === 'rainbow' ? 'Rainbow' : 'Chimes'}</button>`).join('')}</div></details>` : '';
  return `<div class="album-head"><div class="album-label">${icon('book')} My album</div><button type="button" class="round-button" data-act="close-album" aria-label="Close album">${icon('close')}</button></div>
    <h2 id="album-title">My ways to make numbers</h2>
    <div class="page-tabs" role="group" aria-label="Number pages">${times(lastPage + 1, i =>
      `<button type="button" id="page-${i}" data-act="page" data-value="${i}" aria-label="Page ${i}, ${finds.filter(f => f.n === i).length} finds" aria-pressed="${i === number}">${i}<i class="${finds.some(f => f.n === i) ? 'inked' : ''}"></i></button>`)}</div>
    <div class="album-leaf"><h3>Ways to make ${NAMES[number]}</h3>
    ${selected.length ? '<div class="keepsakes">' + selected.map(keepsake).join('') + '</div>' : '<p class="empty">Your first find for this number will go here.</p>'}
    <button type="button" class="soft" data-act="play-number" data-value="${number}">${icon('picnic')}Make ${NAMES[number]} at the picnic</button></div>
    ${marketReceipts(album)}${celebrations}<details class="with-grownups"><summary>Try it away from the screen</summary><p>${together}</p><p class="local-note">This album saves in this browser on this device.</p></details>
    <details class="with-grownups" id="move-album"><summary>Move this album</summary>
      <p>Save a copy here, then open it in Numberling on the other device or web address.</p>
      <div class="book-picks"><button type="button" class="soft" data-act="save-album-file">Save a copy</button>
      <button type="button" class="soft" data-act="open-album-file">Open a copy</button></div>
      <input type="file" id="album-file" accept=".json,application/json" hidden>
      <p id="album-file-status" role="status"></p>
    </details>`;
}
