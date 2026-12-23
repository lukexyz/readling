import {newProfile, startLesson, collect} from '../dist/game.js';

// Every word a reader had after 54 finds when a stage opened after eight words. Stage 7 has just opened.
export const EARLIER_FINDS=`cat hat mat dog log pot sun bug cup hen pen pig ship fish dish shed chip chick sock duck bag
  bat bed bib bun cap den fan lamp tent drum frog nest crab plug belt stamp stump plant trunk brush chest splash shrimp bee
  tree rain seed seat leaf leek coat cake boat`.trim().split(/\s+/);

export function find(p,word,when=1e12) {
  if(!startLesson(p,word)) throw Error('Cannot start '+word);
  p.lesson.i=word.length;
  return collect(p,when);
}
// An album with these words and every stage up to `open` already open.
export function albumOf(words,{open=7,when=1e12}={}) {
  const p=newProfile();
  p.badges=p.badges.map((_,i)=>i<open-1?5:i===open-1?1:0);
  for(const word of words) find(p,word,when);
  return p;
}
// Every sound she has met has now been read by herself on two different days.
export function practise(p) {
  for(const c in p.sounds) p.sounds[c].box=Math.max(2,p.sounds[c].box);
}
