const VOICE_ID='wJqPPQ618aTW29mptyoc';
export const VOICE_REVISION='ana-rita-1';
export function recording(type,name) {
  const file='./assets/audio/'+type+'/'+name+'.mp3';
  return type==='letters' || type==='music' ? file : file+'?v='+VOICE_REVISION;
}
const PROMPTS={
  'sound-write':'Say the sound, then write the letter below.',
  'blend-word':'Slide under the letters. Can you say the whole word?',
  'memory-start':'Say the word, then turn the card.',
  'round-done':'Round complete!'
};
export {VOICE_ID,PROMPTS};
