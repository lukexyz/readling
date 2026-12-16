import {ENTRIES, STAGES, WORDS, unitsOf} from './catalogue.js';
import {woodlandBooks, fartherBooks} from './early-stories.js';

// The y in puppy and the ee in bee use the same sound clip but are different
// things to learn. Use the spelling too when looking for a familiar pattern.
const patterns = new Map(WORDS.map(word => [word, unitsOf(word).map(u => u.letters + ':' + u.id)]));
function encountered(profile) {
  return new Set(Object.keys(profile.cards).flatMap(word => patterns.get(word)));
}

export function nextDiscovery(profile, available, usual) {
  if (!usual || ENTRIES.get(usual).bonus) return usual;
  const stage = STAGES.find(s => s.number === ENTRIES.get(usual).stage);
  const found = stage.core.filter(e => profile.cards[e.word]).length;
  if (stage.number === 1) return usual;

  // Spread the vowel teams through Stage 6. Returning readers can fill the
  // same gaps, including the second example needed for the boat story.
  if (stage.number >= 6) {
    if ((stage.number > 6 || found >= 2) && available.includes('rain')) return 'rain';
    if ((stage.number > 6 || found >= 7) && available.includes('coat')) return 'coat';
    if (stage.number > 6 && found && available.includes('boat')) return 'boat';
  }
  // Give a newly opened stage its first finds, then fill gaps for earlier
  // stories, including books published after this reader passed that stage.
  for (const book of books) {
    const missing = bookWords(book).filter(word => !profile.cards[word]);
    if (!missing.length || !missing.every(word => available.includes(word))) continue;
    const latest = Math.max(...missing.map(word => ENTRIES.get(word).stage));
    if (latest < stage.number && (found >= 2 || latest < stage.number - 1)) return missing[0];
  }
  if (!found) return usual;

  const met = encountered(profile);
  const missing = patterns.get(usual).filter(pattern => !met.has(pattern));
  if (new Set(missing).size < 2) return usual;
  // Look back for a shorter word teaching just one of the new spellings.
  const simpler = available.filter(word => {
    const parts = patterns.get(word);
    if (ENTRIES.get(word).bonus || parts.length >= patterns.get(usual).length) return false;
    const fresh = parts.filter(part => !met.has(part));
    return fresh.length === 1 && missing.includes(fresh[0]);
  });
  return simpler.sort((a,b) => patterns.get(a).length - patterns.get(b).length)[0] || usual;
}

export function readingDay(time) {
  const date = new Date(time);
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
}

// Require two different words on different days. Replaying the same word,
// or just collecting either word, cannot establish readiness.
function readyPatterns(profile) {
  const first = new Map(), ready = new Set();
  for (const [word,card] of Object.entries(profile.cards)) {
    if (card.lastRead !== 'independent' || !card.reviewed) continue;
    const days = [readingDay(card.firstMatch || card.reviewed), readingDay(card.reviewed)];
    for (const pattern of new Set(patterns.get(word))) {
      const prior = first.get(pattern);
      if (!prior) first.set(pattern,days);
      else if (new Set([...prior,...days]).size > 1) ready.add(pattern);
    }
  }
  return ready;
}

// Choose all three pictures from uncollected words, so familiarity with
// the album alone can't identify the new word. Prefer a shared start and vowel.
export function planLetter(profile, available) {
  if (profile.lesson) return null;
  const ready = readyPatterns(profile);
  if (!ready.size) return null;
  const met = encountered(profile);
  const pool = available.filter(word => !profile.cards[word] && !profile.letters[word] &&
    patterns.get(word).length <= 5 && patterns.get(word).every(part => met.has(part)));
  const canTry = word => {
    const parts = patterns.get(word);
    const focus = parts.filter(part => /^[aeiou]/.test(part) || part.split(':')[0].length > 1);
    return focus.length && focus.every(part => ready.has(part));
  };
  const candidates = new Set(['goat','toad','mop', ...pool]);
  for (const word of candidates) {
    if (!pool.includes(word) || !canTry(word)) continue;
    if (word === 'mop' && pool.includes('map') && pool.includes('mug')) {
      return {word,options:[word,'map','mug']};
    }
    const target = patterns.get(word);
    const score = other => patterns.get(other).reduce((sum,part,i) =>
      part === target[i] ? sum + (i === 0 || part.split(':')[0].length > 1 ? 3 : 1) : sum, 0);
    const others = pool.filter(other => other !== word && score(other) > 0)
      .sort((a,b) => score(b) - score(a));
    if (others.length < 2) continue;
    const sameStart = others.find(other => patterns.get(other)[0] === target[0]);
    const first = sameStart || others[0];
    const second = others.find(other => other !== first && patterns.get(other)[1] === target[1]) ||
      others.find(other => other !== first);
    return {word, options:[word, first, second]};
  }
  return null;
}

export function openLetter(profile, plan, now = Date.now(), random = Math.random) {
  if (!plan || profile.lesson || profile.cards[plan.word] || profile.letters[plan.word]) return false;
  const options = [...plan.options];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [options[i],options[j]] = [options[j],options[i]];
  }
  profile.letters[plan.word] = {opened:now, outcome:'open', options};
  return true;
}

export function readLetter(word, value) {
  if (!Number.isSafeInteger(value?.opened) || value.opened <= 0) return null;
  const {opened, outcome, options, confirmed, cleared} = value;
  if (!['open','practice','retry','matched'].includes(outcome)) return null;
  const letter = {opened,outcome};
  if (outcome === 'open') {
    if (!Array.isArray(options) || options.length !== 3 || new Set(options).size !== 3 ||
        !options.includes(word) || !options.every(w => ENTRIES.has(w))) return null;
    letter.options = options;
  }
  if (Number.isSafeInteger(confirmed) && confirmed > 0) letter.confirmed = confirmed;
  else if (Number.isSafeInteger(cleared) && cleared > 0) letter.cleared = cleared;
  return letter;
}

export function mergeLetter(ours, theirs) {
  if (!ours) return {...theirs};
  // A dated first attempt takes precedence over the still-open envelope
  // from the other tablet. A grown-up can confirm it later on either copy.
  const order = ['matched','practice','retry'];
  const rank = letter => [letter.outcome === 'open' ? 1 : 0, letter.opened, order.indexOf(letter.outcome)];
  const compare = (a,b) => {
    const l = rank(a), r = rank(b);
    return l[0]-r[0] || l[1]-r[1] || l[2]-r[2] || String(a.options).localeCompare(String(b.options));
  };
  const result = {...(compare(ours,theirs) <= 0 ? ours : theirs)};
  const confirmed = Math.max(ours.confirmed || 0, theirs.confirmed || 0);
  const cleared = Math.max(ours.cleared || 0, theirs.cleared || 0);
  setReadAloud(result,confirmed > cleared,Math.max(confirmed,cleared));
  return result;
}

export function setReadAloud(letter,checked,now=Date.now()) {
  // Keep an uncheck dated too so an older backup can't re-tick it.
  delete letter.cleared;
  delete letter.confirmed;
  if (now) letter[checked?'confirmed':'cleared'] = now;
}

// A reader can tap the dotted helper words. The pictured nouns must be finds.
export const sharedWords = new Set([
  'a','in','the','is','on','now','jumps','too','has','gets','hid','it','my','sat','taps',
  'digs','up','for','with','ran','to','i','can','see','at','his','have','we','swap'
]);
export const books = [
  {id:'cat', title:'The Cat and the Hat', pages:[
    {line:'The hat is on the cat.', picture:'hat', top:'hat'},
    {line:'The cat is on the hat.', picture:'cat', top:'cat'}
  ]},
  ...woodlandBooks,
  {id:'goat', title:'The Goat Who Forgot His Coat', pages:[
    {line:'A goat in a boat.', picture:'boat'},
    {line:'A goat in a coat.', picture:'coat'}
  ]},
  ...fartherBooks
];

export function storyWords(line) {
  return line.toLowerCase().match(/[a-z]+/g);
}

const storyFinds = new Map(books.map(book=>[book,
  [...new Set(book.pages.flatMap(page=>storyWords(page.line)).filter(word=>!sharedWords.has(word)))]
]));
function bookWords(book) {return storyFinds.get(book);}

export function readableBooks(profile) {
  return books.filter(book => bookWords(book).every(word => profile.cards[word]));
}

// Check today's catalogue against the whole album. No star, stage or release
// date gate. Bookmarks count pages actually revealed, never visits or guesses.
export function nextStory(profile, word) {
  const ready = readableBooks(profile).filter(b => (profile.stories[b.id] || 0) < b.pages.length);
  return ready.find(b => word && bookWords(b).includes(word)) ||
    ready.find(b => profile.stories[b.id]) || ready[0];
}

export function bookmark(profile, book, index) {
  if (index !== (profile.stories[book.id] || 0) || index >= book.pages.length) return false;
  profile.stories[book.id] = index + 1;
  return true;
}
