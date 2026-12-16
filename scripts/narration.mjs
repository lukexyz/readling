import {createHash} from 'node:crypto';
import {soundsOf} from '../dist/catalogue.js';
import {SOUNDS} from '../dist/phonics.js';
import {VOICE_ID} from '../dist/voice-lines.js';
import {CLIPS} from '../dist/audio-library.js';
import {MARKET_LINES} from '../dist/numberling/market.js';
import {spokenLines} from './numberling-dialogue.mjs';

export const hash=value=>createHash('sha256').update(value).digest('hex').slice(0,20);
export function narration() {
  const plan=[];
  function add(path,text,kind='line',phones) {
    const [stability,style,speed]=kind==='word'?[.55,.14,.90]:kind==='count'?[.53,.18,.94]:[.38,.39,.94];
    const body={text,model_id:'eleven_multilingual_v2',language_code:'en',
      voice_settings:{stability,style,speed,similarity_boost:.78,use_speaker_boost:true}};
    if(kind==='word') body.previous_text='Listen carefully to this word.';
    plan.push({path,kind,body,phones,key:hash(VOICE_ID+JSON.stringify(body))});
  }
  for(const {group,path,text} of CLIPS) {
    if(group==='word') {
      const phones=soundsOf(text).map(id=>SOUNDS[id].phones);
      add(path.slice(1),(text==='i'?'I':text)+'.','word',phones.length?phones:undefined);
    } else if(group==='prompt' || group==='tale') add(path.slice(1),text);
  }
  for(const [id,line] of spokenLines()) add('numberling/voice/'+id+'.mp3',line,id.startsWith('number-')?'count':'line');
  for(const [id,line] of Object.entries(MARKET_LINES)) add('numberling/voice/market/'+id+'.mp3',line);
  return plan;
}
