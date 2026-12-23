import {parse} from './vendor/toml.js';
import {readSpelling} from './phonics.js';

const badgeFamilies=['oak','poppy','moth','book','compass'];
const badgeNames={
  oak:'Oak keepsakes', poppy:'Poppy ribbons', moth:'Moon moths', book:'Pocket field guides', compass:'Star compasses',
  'autumn-oak':'Autumn acorns', 'golden-poppy':'Golden poppies', 'twilight-moth':'Twilight moths',
  'tide-book':'Tidepool journals', 'silver-compass':'Silver compasses', 'frost-oak':'Frosted oaks',
  'starlight-poppy':'Starlight poppies'
};

export function parseCatalogue(source) {
  const {stages}=parse(source), byWord=new Map(), numbers=new Set();
  if(!Array.isArray(stages) || !stages.length) throw Error('The catalogue needs numbered stages.');
  const ordered=stages.slice().sort((a,b)=>a.number-b.number).map(({number,name,words,badges})=>{
    if(!Number.isSafeInteger(number) || number<1 || numbers.has(number)) throw Error('Invalid or repeated stage '+number);
    numbers.add(number);
    if(!Array.isArray(words) || !words.length) throw Error('Empty stage '+number);
    const entries=words.map(raw=>{
      const {word,difficulty='normal',tags=[],theme,word_type,bonus=false,reading,tale}=raw;
      if(typeof word!=='string' || !/^[a-z]+$/.test(word) || word in Object.prototype || byWord.has(word)) throw Error('Invalid or duplicate word: '+word);
      if(typeof difficulty!=='string' || !Array.isArray(tags) || tags.some(t=>typeof t!=='string') ||
         typeof bonus!=='boolean' || [theme,word_type,tale].some(t=>t!==undefined && typeof t!=='string')) throw Error('Invalid metadata for '+word);
      const units=readSpelling(word,reading);
      const entry={word,stage:number,difficulty,tags,theme,word_type,bonus,tale,units,sounds:units.map(u=>u.id)};
      byWord.set(word,entry);
      return entry;
    });
    const core=entries.filter(e=>!e.bonus);
    if(!core.length) throw Error('Stage '+number+' needs a core word');
    const badgeId=badges ?? badgeFamilies[(number-1)%badgeFamilies.length];
    if(typeof badgeId!=='string' || !Object.hasOwn(badgeNames,badgeId)) throw Error('Unknown badge set in stage '+number);
    return {number,name:typeof name==='string'?name:'Collection '+number,entries,core,
      badges:{id:badgeId,name:badgeNames[badgeId],family:badgeId.split('-').at(-1)},
      goal:number===1?core.length:Math.ceil(core.length*.6)};
  });
  // The sounds a stage teaches are those first heard in the words needed to finish it.
  const taught=new Set();
  for(const stage of ordered) {
    stage.newSounds=[...new Set(stage.core.slice(0,stage.goal).flatMap(e=>e.sounds))].filter(c=>!taught.has(c));
    for(const c of stage.entries.flatMap(e=>e.sounds)) taught.add(c);
  }
  if(ordered[0].number!==1) throw Error('The first collection must be stage 1');
  return {stages:ordered,byWord};
}
const url=new URL('./words.toml',import.meta.url);
async function readSource() {
  if(url.protocol==='file:') return (await import('node:fs/promises')).readFile(url,'utf8');
  const response=await fetch(url);
  if(!response.ok) throw Error('Could not open the word catalogue ('+response.status+')');
  return response.text();
}
export const {stages:STAGES,byWord:ENTRIES}=parseCatalogue(await readSource());
export const WORDS=[...ENTRIES.keys()];
export const unitsOf=word=>ENTRIES.get(word)?.units || [];
export const soundsOf=word=>ENTRIES.get(word)?.sounds || [];
export const TALES=Object.fromEntries([...ENTRIES.values()].filter(e=>e.tale).map(e=>[e.word,e.tale]));
export const CLASS_SOUNDS=[...new Set(WORDS.flatMap(soundsOf))].sort();
