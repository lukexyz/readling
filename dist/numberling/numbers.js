import {assignedStall, freshMarket, laterMarket, marketOrder, orderKey, readMarket, stallPrompt, stallTask} from './market.js';
import {firstTea, laterTea, readTea, teaReady} from './tea.js';

export const NAMES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const RANGES = [5, 10, 20];
export const STORE_KEY = 'numberling.meadow.v1';
export const GAMES = {
  picnic: { title: 'Rabbit Picnic', short: 'Picnic', unit: 'cups' },
  lanterns: { title: 'Firefly Lanterns', short: 'Lanterns', unit: 'fireflies' },
  stones: { title: 'Stepping Stones', short: 'Stones', unit: 'stones' }
};

export const BADGES = [
  {at: 5, icon: 'picnic', name: 'Picnic Rabbit'},
  {at: 15, icon: 'lanterns', name: 'Firefly Lantern'},
  {at: 30, icon: 'stones', name: 'River Stones'},
  {at: 60, icon: 'clover', name: 'Lucky Clover'},
  {at: 100, icon: 'moon', name: 'Meadow Moon'}
];

function solvedPuzzles(album) {
  const puzzles = new Set(Object.keys(album.skills));
  for (const find of Object.values(album.finds)) {
    const key = skillKey(find.game, {n:find.n, start:find.game === 'picnic' ? find.start : find.part});
    // Older album cards show the two stones but don't say whether she counted hops.
    if (!puzzles.has(key + '-hops')) puzzles.add(key);
  }
  return puzzles;
}

// Rebuild rewards from the same rounds that fill the album, including older finds.
export function meadowProgress(album) {
  const solved = Object.values(album.plays).reduce((sum, n) => sum + n, 0);
  const different = solvedPuzzles(album).size;
  const stars = solved + 4 * different;
  const badges = BADGES.filter(badge => stars >= badge.at);
  const nextBadge = BADGES[badges.length];
  const lastBadgeAt = badges.at(-1)?.at ?? 0;
  const extraLevels = nextBadge ? 0 : Math.floor((stars - lastBadgeAt) / 50);
  const levelStart = lastBadgeAt + 50 * extraLevels;
  return {stars, solved, different, badges, nextBadge, level: 1 + badges.length + extraLevels,
    levelStart, nextAt: nextBadge?.at ?? levelStart + 50};
}

// Each pair in Lanterns is [whole, visible part]. On the track it is [start, landing].
export const PUZZLES = {
  picnic: [3, 2, 4, 1, 5, 0].map(n => ({ n })),
  lanterns: [[3,2], [2,1], [4,2], [3,1], [5,3], [4,3], [2,2], [5,2], [1,0], [0,0], [5,0], [4,0]].map(([n, visible]) => ({ n, visible })),
  stones: [[1,3], [2,3], [0,2], [2,4], [3,5], [4,3], [1,0], [3,1], [0,5], [5,5], [2,0], [5,2]].map(([start, n]) => ({ start, n }))
};

// At the picnic the cups are already laid for the starting group. The child acts out the change.
const picnics = pairs => pairs.map(([start, n]) => ({ start, n }));
const lanterns = pairs => pairs.map(([n, visible, release = false]) => ({ n, visible, release }));
const stones = pairs => pairs.map(([start, n, countHops = false]) => ({ start, n, countHops }));
export const DECKS = {
  5: PUZZLES,
  10: {
    picnic: picnics([[5,6], [6,5], [4,6], [7,6], [6,8], [8,6], [7,9], [9,10], [10,8], [8,5]]),
    lanterns: lanterns([[8,5,true], [8,6], [6,5], [7,5], [10,8], [6,4], [9,6,true], [9,7], [10,5], [7,7], [8,2]]),
    stones: stones([[5,6], [7,6], [5,7], [8,6], [6,9,true], [7,10], [10,9], [9,5,true], [6,6]])
  },
  20: {
    picnic: picnics([[10,11], [11,10], [9,11], [12,10], [12,14], [15,14], [14,16], [16,18], [19,20], [20,17], [18,15]]),
    lanterns: lanterns([[12,10,true], [12,11], [11,9], [14,10], [13,8,true], [13,9], [15,5], [16,12], [18,10], [19,15], [20,10], [20,7], [14,14]]),
    stones: stones([[8,12,true], [10,11], [11,9], [9,12], [12,10,true], [13,15], [16,13], [14,18,true], [18,20], [20,17], [19,19]])
  }
};

const wholeNumber = v => Number.isInteger(v) && v >= 0 && v <= 20;
const count = v => Number.isSafeInteger(v) && v >= 0 ? v : 0;
const DAY = 86400000;
const reviewGaps = [1, 3, 7, 14];

export function skillKey(game, task) {
  const key = [game, task.n, task.visible ?? task.start].filter(v => v !== undefined).join('-');
  return task.countHops ? key + '-hops' : key;
}

export function blankAlbum() {
  const gameCounts = () => ({picnic: 0, lanterns: 0, stones: 0});
  return {version: 1, range: 10, sound: true, celebration: '', plays: gameCounts(),
    turns: Object.fromEntries(RANGES.map(limit => [limit, gameCounts()])), skills: {}, finds: {},
    tea:Object.fromEntries(RANGES.map(limit=>[limit,firstTea(limit)])),
    market: Object.fromEntries(RANGES.map(limit => [limit,freshMarket()]))};
}

// Market orders include combinations outside the free-play decks, including
// orders a child makes. Validate the numbers and the kind of puzzle on import.
function validSkill(key) {
  const [game,end,begin,variant,...extra]=key.split('-');
  const validNumber=s=>wholeNumber(Number(s)) && String(Number(s))===s;
  if(extra.length || !Object.hasOwn(GAMES,game) || !validNumber(end)) return false;
  if(begin===undefined) return game==='picnic';
  if(!validNumber(begin) || (variant!==undefined && !(game==='stones' && variant==='hops'))) return false;
  return game==='lanterns'?Number(begin)<=Number(end):game!=='stones'||Math.abs(Number(end)-Number(begin))<=5;
}

export function findKey(find) {
  return [find.game, find.n, find.part, find.start].filter(v => v !== undefined).join('-');
}

export function readAlbum(raw) {
  const album = blankAlbum();
  if (!raw || raw.version !== 1) return album;
  if (RANGES.includes(raw.range)) album.range = raw.range;
  album.sound = raw.sound !== false;
  if (['rainbow', 'chimes'].includes(raw.celebration)) album.celebration = raw.celebration;
  for (const limit of RANGES) album.market[limit]=readMarket(raw.market?.[limit],limit);
  for (const limit of RANGES) album.tea[limit]=readTea(raw.tea?.[limit],limit);
  for (const game of Object.keys(GAMES)) {
    album.plays[game] = count(raw.plays?.[game]);
    for (const limit of RANGES) {
      album.turns[limit][game] = count(raw.turns?.[limit]?.[game] ?? (limit === 5 && !raw.turns ? raw.plays?.[game] : 0));
    }
  }
  for (const [key,previous] of Object.entries(raw.skills ?? {})) {
    if (validSkill(key) && previous && count(previous.seen)) {
      album.skills[key] = {seen:count(previous.seen), due:count(previous.due), streak:count(previous.streak)};
    }
  }
  for (const f of Object.values(raw.finds ?? {})) {
    if (!f || !Object.hasOwn(GAMES, f.game) || !wholeNumber(f.n) || !wholeNumber(f.part)) continue;
    if (f.game !== 'stones' && f.part > f.n) continue;
    const find = {game: f.game, n: f.n, part: f.part, seen: count(f.seen)};
    if (f.game === 'picnic' && wholeNumber(f.start)) find.start = f.start;
    album.finds[findKey(find)] = find;
  }
  const puzzles = [...solvedPuzzles(album)];
  const finds = Object.values(album.finds);
  for (const game of Object.keys(GAMES)) {
    // Even a partial older save proves at least one round for each different card.
    album.plays[game] = Math.max(album.plays[game], finds.filter(f => f.game === game).length,
      puzzles.filter(key => key.startsWith(game + '-')).length);
  }
  return album;
}

// Album files can be brought back more than once, including after play on both devices.
export function importNumberAlbum(current, file) {
  const raw = file?.album;
  if (file?.game !== 'numberling' || raw?.version !== 1 || !raw.plays || !raw.finds) {
    throw new Error('Choose a Numberling album file.');
  }
  const incoming = readAlbum(raw);
  for(const limit of RANGES) incoming.tea[limit]=laterTea(current.tea[limit],incoming.tea[limit]);
  if (!meadowProgress(current).solved) {
    for(const limit of RANGES) incoming.market[limit]=laterMarket(incoming.market[limit],current.market[limit]);
    return incoming;
  }
  const merged = readAlbum(current);
  merged.tea=incoming.tea;
  for(const limit of RANGES) merged.market[limit]=laterMarket(merged.market[limit],incoming.market[limit]);
  for (const game of Object.keys(GAMES)) {
    for (const limit of RANGES) merged.turns[limit][game] = Math.max(merged.turns[limit][game], incoming.turns[limit][game]);
    const total = RANGES.reduce((sum, limit) => sum + merged.turns[limit][game], 0);
    merged.plays[game] = Math.max(merged.plays[game], incoming.plays[game], total);
  }
  for (const key of ['skills', 'finds']) {
    for (const [id, entry] of Object.entries(incoming[key])) {
      if (!merged[key][id] || entry.seen > merged[key][id].seen) merged[key][id] = entry;
    }
  }
  return readAlbum(merged);
}

export function newRound(game, album, { now = Date.now(), number, previous, releasedFrom } = {}) {
  const range = album.range;
  const tasks = DECKS[range][game];
  const byAge = (a, b) => album.skills[skillKey(game, a)].due - album.skills[skillKey(game, b)].due;
  const due = tasks.filter(t => {
    const record = album.skills[skillKey(game, t)];
    return record && record.due <= now && skillKey(game, t) !== previous;
  }).sort(byAge);
  const next = tasks[album.turns[range][game] % tasks.length];
  let task = due[0] ?? next;
  const released = game === 'lanterns' && releasedFrom?.release && tasks.find(t => t.n === releasedFrom.n && t.visible === releasedFrom.visible + 1);
  if (released) task = released;
  else if (game === 'picnic' && wholeNumber(number) && number <= range) task = {n: number};
  else if (skillKey(game, task) === previous) task = tasks[(tasks.indexOf(task) + 1) % tasks.length];
  return roundFromTask(game, task, range, !!released);
}

function roundFromTask(game, task, range, released=false) {
  const story = game === 'picnic' && task.start !== undefined;
  return { game, task, range, before: story || (game === 'lanterns' && range > 5 && !released), released,
    left: story ? Math.ceil(task.start / 2) : Number(game === 'picnic' && task.n === 0),
    right: story ? Math.floor(task.start / 2) : 0, walked: 0, guess: null, helped: false, done: false };
}

export function marketRound(album) {
  const range=album.range, m=album.market[range], order=marketOrder(m,range);
  const game=assignedStall(m,order);
  if(!game) return null;
  const r=roundFromTask(game,stallTask(order,game),range);
  if(game==='lanterns') r.before=true;
  r.market={order,key:orderKey(m),step:m.phase,first:m.first};
  return r;
}

export function changeCups(round, side, delta) {
  if (round.game !== 'picnic' || round.before || round.done || !['left', 'right'].includes(side) || ![1, -1].includes(delta)) return false;
  if (round[side] + delta < 0 || round.left + round.right + delta > round.range) return false;
  round[side] += delta;
  return true;
}

export function moveCup(round, from, to) {
  if (round.game !== 'picnic' || round.before || round.done || !['left','right'].includes(from) || !['left','right'].includes(to) || from === to || round[from] === 0) return false;
  round[from]--;
  round[to]++;
  return true;
}

export function checkAnswer(round) {
  if (round.before) return false;
  if (round.tea) return teaReady(round.tea);
  if (round.game === 'picnic') return round.left + round.right === round.task.n;
  if (round.game === 'lanterns') return round.guess === round.task.n - round.task.visible;
  return round.guess === (round.task.countHops ? Math.abs(round.task.n - round.task.start) : round.task.n);
}

// Six evenly spaced, finger-sized stones stay visible even when the journey crosses ten.
export function trackNumbers(start, end, range) {
  const first = Math.max(0, Math.min(range - 5, Math.floor((start + end - 5) / 2), Math.min(start, end)));
  return Array.from({length: 6}, (_, i) => first + i);
}

export function answerChoices(round) {
  if (round.range === 5) return [0, 1, 2, 3, 4, 5];
  const {n, visible, start} = round.task;
  const answer = round.game === 'lanterns' ? n - visible : Math.abs(n - start);
  const last = round.game === 'lanterns' ? n : 5;
  const length = Math.min(5, last + 1);
  const first = Math.max(0, Math.min(last - length + 1, answer - (n + (visible ?? start)) % length));
  return Array.from({length}, (_, i) => first + i);
}

export function trackPath(start, end) {
  const direction = Math.sign(end - start);
  return Array.from({ length: Math.abs(end - start) }, (_, i) => start + direction * (i + 1));
}

export function keepFind(album, round, now = Date.now()) {
  if (round.done || !checkAnswer(round)) return null;
  const { game, task } = round;
  const part = game === 'picnic' ? round.left : game === 'lanterns' ? task.visible : task.start;
  const find = {game, n: task.n, part, seen: now};
  if (game === 'picnic' && task.start !== undefined) find.start = task.start;
  const key = skillKey(game, task);
  const previous = meadowProgress(album);
  const streak = round.helped ? 0 : (album.skills[key]?.streak ?? 0) + 1;
  const wait = streak ? reviewGaps[Math.min(streak - 1, reviewGaps.length - 1)] * DAY : 120000;
  album.skills[key] = {seen: now, due: now + wait, streak};
  album.plays[game]++;
  album.turns[round.range][game]++;
  album.finds[findKey(find)] = find;
  round.done = true;
  const current = meadowProgress(album);
  round.reward = {stars: current.stars - previous.stars,
    level: current.level > previous.level ? current.level : null,
    badge: current.badges.length > previous.badges.length ? current.badges.at(-1) : null};
  return find;
}

export function numberSentence(find) {
  if (find.game !== 'stones' && find.start === undefined) return `${find.part} + ${find.n - find.part} = ${find.n}`;
  const start = find.start ?? find.part;
  const difference = find.n - start;
  return `${start} ${difference < 0 ? '−' : '+'} ${Math.abs(difference)} = ${find.n}`;
}

const capital = word => word[0].toUpperCase() + word.slice(1);
export function promptFor(game, task, state = {}) {
  if(state.market) return stallPrompt(game,task,state);
  const {before=false,released=false,done=false}=state;
  if (game === 'picnic' && task.start !== undefined) {
    const add = task.n > task.start, amount = Math.abs(task.n - task.start);
    if (done) {
      const change = add ? `${capital(NAMES[amount])} more. Now there are ${NAMES[task.n]}.` :
        `${capital(NAMES[amount])} went home. Now there are ${NAMES[task.n]}.`;
      return {clip: `picnic-sum-${task.start}-${task.n}`, line: `${capital(NAMES[task.start])} rabbits at first. ${change}`};
    }
    if (before) return {clip: 'picnic-before-' + task.start, line: `${capital(NAMES[task.start])} rabbits have cups. Let's see what happens.`};
    const what = add ? (amount === 1 ? 'One more rabbit came.' : capital(NAMES[amount]) + ' more rabbits came.') :
      (amount === 1 ? 'One rabbit went home.' : capital(NAMES[amount]) + ' rabbits went home.');
    const act = add ? (amount === 1 ? 'Give her a cup.' : 'Give each one a cup.') :
      (amount === 1 ? 'Put her cup away.' : 'Put their cups away.');
    return {clip: 'picnic-' + (add ? 'join-' : 'leave-') + amount, line: what + ' ' + act + ' How many rabbits are here now?'};
  }
  if (game === 'picnic') return task.n === 0
    ? {clip: 'empty-picnic', line: 'Nobody is at the picnic yet. Can you put all the cups away?'}
    : {clip: 'picnic', line: 'Can you put out one cup for each rabbit?'};
  if (game === 'lanterns') {
    if (before) return {clip: 'flies-together-' + task.n, line: `${capital(NAMES[task.n])} fireflies are together. Watch some hide under the leaf.`};
    if (released) return {clip: 'flies-one-out', line: 'One firefly came out. How many are still under the leaf?'};
    const whole = task.n === 1 ? 'One firefly lives here.' : `${NAMES[task.n]} fireflies live here.`;
    return {clip: 'lanterns-' + task.n, line: whole[0].toUpperCase() + whole.slice(1) + ' How many are under the leaf?'};
  }
  const jump = task.n - task.start;
  if (task.countHops) return {clip: `count-hops-${task.start}-${task.n}`, line: `Rabbit is on ${NAMES[task.start]}. She wants to reach ${NAMES[task.n]}. How many hops will it take?`};
  const motion = jump === 0 ? 'She stays still.' :
    `She hops ${NAMES[Math.abs(jump)]} ${Math.abs(jump) === 1 ? 'stone' : 'stones'} ${jump > 0 ? 'forward' : 'back'}.`;
  return {clip: `stones-${task.start}-${task.n}`, line: `Rabbit is on ${NAMES[task.start]}. ${motion} Where will she land?`};
}
