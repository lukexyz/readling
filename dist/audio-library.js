import { TALES, WORDS, unitsOf } from './catalogue.js';
import { AUDIO_SOUNDS, SOUNDS, displaySound } from './phonics.js';
import { PROMPTS } from './voice-lines.js';
import { voiceFiles as earlierNarration } from './assets/audio/narrator/catalogue.js';
import { books, storyWords } from './adventures.js';
import { storyPages, albumIntro, question, retry, storyRetry, storyKeyFor } from './story-lines.js';
import { STAR_PIANO_NOTES } from './star-piano.js';

export const GROUPS = {
  letter: 'Letter sounds', blend: 'Slow blends', word: 'Spoken words',
  tale: 'Story lines', prompt: 'Game prompts', backup: 'Earlier narration', music: 'Music'
};

const promptNames = {
  'sound-write':'Say the sound', 'blend-word':'Slide under the letters',
  'memory-start':'Turn the card', 'round-done':'Round complete'
};
export {SOUND_SPEEDS} from './sound-speeds.js';
const fullHuman = {
  b: { id: 'full-b', path: '/assets/audio/studio/b-full.mp3' },
  d: { id: 'full-d', path: '/assets/audio/studio/d-full.mp3' }
};

function clip(group, key, label, text, path, extra = {}) {
  return { id: group + '-' + key, group, label, text, path: path.replace(/^\.\//, '/'), ...extra };
}

const pages=books.flatMap(b=>b.pages);
const stories = [...new Set([...pages,...storyPages].map(p=>p.line)),albumIntro];
const storyDialogue = [...new Set([...stories,question,retry,storyRetry,...pages.map(p=>p.ask).filter(Boolean)])];
const spokenWords = [...new Set([...WORDS,...stories.flatMap(storyWords)])];
const narrator = {source:'Ana Rita · ElevenLabs'};
export const CLIPS = [
  ...AUDIO_SOUNDS.map(letter => {
    const {ipa,example} = SOUNDS[letter];
    return clip('letter', letter, letter === 'q' ? 'qu' : displaySound(letter), '/' + ipa + '/',
      '/assets/audio/letters/' + letter + '.mp3', { example, fullTake: fullHuman[letter] });
  }),
  ...WORDS.map(w => clip('blend', w, w, w, '/assets/audio/blends/'+w+'.mp3', {...narrator,units:unitsOf(w).map(u=>u.letters)})),
  ...spokenWords.map(w => clip('word', w, w, w, '/assets/audio/words/'+w+'.mp3', narrator)),
  ...Object.entries(TALES).map(([w,line]) => clip('tale', w, w, line, '/assets/audio/tales/'+w+'.mp3', narrator)),
  ...storyDialogue.map(line => clip('tale', 'story-'+storyKeyFor(line), line, line,
    '/assets/audio/stories/'+storyKeyFor(line)+'.mp3', narrator)),
  ...Object.entries(PROMPTS).map(([id, line]) => clip('prompt', id, promptNames[id], line, '/assets/audio/prompts/'+id+'.mp3', narrator)),
  ...Object.entries(earlierNarration).map(([id,path]) => clip('backup',id,id,
    PROMPTS[id] || (id.startsWith('tale-')?TALES[id.slice(5)]:id.slice(5)),path,{source:'Earlier narrator'})),
  clip('music', 'fanfare', 'Victory fanfare', '', '/assets/audio/music/fanfare.mp3'),
  ...STAR_PIANO_NOTES.map((note, i) => clip('music', note, 'Felt piano · star ' + (i+1), '', '/assets/audio/music/' + note + '.mp3'))
];
