const VOICE_ID='wJqPPQ618aTW29mptyoc';
export const VOICE_REVISION='ana-rita-1';
export function recording(type,name) {
  const file='./assets/audio/'+type+'/'+name+'.mp3';
  return type==='letters' || type==='music' ? file : file+'?v='+VOICE_REVISION;
}

// Keep the same narrator and the same player (already activated by the tap).
// A single load can fire both an error event and a rejected play() promise.
export function playRecording(player,src,onFailure,{rate=1,retry=true}={}) {
  function failed(error) {
    if(player.onerror!==failed) return; // Cancelled, superseded or already retried.
    player.onerror=null;
    if(retry && error?.name!=='NotAllowedError' && !player.currentTime) {
      const fresh=src+(src.includes('?')?'&':'?')+'retry=1';
      playRecording(player,fresh,onFailure,{rate,retry:false});
    } else {
      player.onended=null;
      onFailure();
    }
  }
  player.onerror=failed;
  player.src=src;
  player.playbackRate=rate;
  player.play()?.catch(failed);
}
const PROMPTS={
  'sound-write':'Say the sound, then write the letter below.',
  'blend-word':'Slide under the letters. Can you say the whole word?',
  'memory-start':'Say the word, then turn the card.',
  'round-done':'Round complete!'
};
export {VOICE_ID,PROMPTS};
