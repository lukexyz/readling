// Words in brackets come from the child's collection. The other words join the sentence.
const storyPages=[
  ['A [frog] sat on a [log].','on'],
  ['A [cat] hid under a [hat].','under'],
  ['The [dog] had a nap on the [mat].','on'],
  ['A [bug] crept up to a [cup].','beside'],
  ['A [hen] ran past a [pig].','beside'],
  ['The [sun] came up over the [ship].','above'],
  ['A [bee] buzzed by a [flower].','beside'],
  ['A [snail] sat on a [leaf].','on'],
  ['The [fox] crept up to the [barn].','beside'],
  ['A [shell] sat on the [sand].','on'],
  ['The [moon] shone on a [whale].','above'],
  ['A [rabbit] ran past a [carrot].','beside'],
  ['The [bird] sat on a [branch].','on'],
  ['A [cat] had a nap.','single']
].map(([line,scene])=>({line,scene,words:[...line.matchAll(/\[([a-z]+)\]/g)].map(m=>m[1])}));
const storyKey='readling.wordwoods.v1';
const get=id=>document.getElementById(id);
let pages=[],at=0,clip=null,usingFile=false;
const sample=['frog','log','cat','hat','dog','mat'];
function readAlbum(){
  try {return JSON.parse(localStorage.getItem(storyKey));} catch {return null;}
}
function cancelSound(){
  if(clip){clip.pause();clip=null;}
  window.speechSynthesis?.cancel();
}
function say(line){
  cancelSound();
  if(!window.speechSynthesis){get('story-status').textContent='Sentence audio is unavailable in this browser. Tap an underlined word to hear it.';return;}
  const speech=new SpeechSynthesisUtterance(line);speech.lang='en-GB';speech.rate=.86;
  speech.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))get('story-status').textContent='Sentence audio is unavailable. Tap an underlined word to hear it.';};
  speechSynthesis.speak(speech);
}
function hearWord(word){
  cancelSound();const audio=new Audio('./assets/audio/words/'+word+'.mp3');clip=audio;
  audio.play().catch(()=>{if(clip===audio)say(word);});
}
function showPage(){
  cancelSound();const {line,words,scene}=pages[at];
  const sentence=get('sentence');sentence.replaceChildren();
  for(const part of line.split(/(\[[a-z]+\])/g)){
    if(!part.startsWith('[')){sentence.append(part);continue;}
    const word=part.slice(1,-1),button=document.createElement('button');button.type='button';button.className='story-word';
    button.textContent=word;button.setAttribute('aria-label','Hear '+word);button.onclick=()=>hearWord(word);sentence.append(button);
  }
  const pictures=get('pictures');pictures.replaceChildren();pictures.dataset.scene=scene;
  for(const word of words){
    const image=document.createElement('img');image.src='./assets/words/'+word+'.webp';image.alt=word;pictures.append(image);
  }
  get('plate').setAttribute('aria-label','Hidden picture');get('cover').hidden=false;pictures.hidden=true;
  get('reveal').textContent='Open the picture';get('reveal').setAttribute('aria-expanded','false');
  get('prev').disabled=at===0;get('next').disabled=at===pages.length-1;get('page').textContent=(at+1)+' of '+pages.length;
  get('story-status').textContent='';
}
function loadPages(album,fromFile=false){
  const words=Object.keys(album?.cards || {}).filter(w=>/^[a-z]+$/.test(w)&&album.cards[w]&&typeof album.cards[w]==='object')
    .sort((a,b)=>(Number(album.cards[b].found)||0)-(Number(album.cards[a].found)||0));
  const demo=!words.length,owned=new Set(demo?sample:words);
  pages=storyPages.filter(story=>story.words.every(w=>owned.has(w)));
  if(!demo){
    const covered=new Set(pages.flatMap(s=>s.words));
    for(const word of words.filter(w=>!covered.has(w)).slice(0,3)){
      pages.push({line:`I turn the page. There is my word, “[${word}]”!`,words:[word],scene:'single'});
    }
  }
  get('source').textContent=demo?'Sample album':fromFile?'From your album file':'From your word album';
  at=0;showPage();
}
get('listen').onclick=()=>say(pages[at].line.replace(/[\[\]]/g,''));
get('reveal').onclick=()=>{
  const open=get('pictures').hidden;get('pictures').hidden=!open;get('cover').hidden=open;
  get('plate').setAttribute('aria-label',open?pages[at].line.replace(/[\[\]]/g,''):'Hidden picture');
  get('reveal').textContent=open?'Close the picture':'Open the picture';get('reveal').setAttribute('aria-expanded',String(open));
};
get('prev').onclick=()=>{if(at>0){at--;showPage();}};
get('next').onclick=()=>{if(at<pages.length-1){at++;showPage();}};
get('open-album').onclick=()=>get('album-file').click();
get('album-file').onchange=async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    if(file.size>12e6)throw Error();
    const data=JSON.parse(await file.text());
    if(data.format!=='readling-album'||data.profile?.version!==1||!data.profile.cards||Array.isArray(data.profile.cards)||typeof data.profile.cards!=='object')throw Error();
    if(!Object.keys(data.profile.cards).length){get('story-status').textContent='This album is empty. Collect a word to start a story.';return;}
    usingFile=true;loadPages(data.profile,true);
  }catch{get('story-status').textContent='Choose a Readling album downloaded from Grown-ups.';}
  finally{event.target.value='';}
};
window.addEventListener('storage',e=>{if(!usingFile&&e.key===storyKey)loadPages(readAlbum());});
window.addEventListener('pagehide',cancelSound);
loadPages(readAlbum());
