// One place per guest. Keep the actual cups, so a pair on Pip's saucer
// cannot make up for the empty saucer next door.
export const TEA_LINES = {
  arrive:'One more for tea! Who needs a cup?',
  twins:'The twins are here! Can you give them a cup each?',
  home:'One hopped home. Can you put her cup away?',
  pair:'Two hopped home. Can you put their cups away?',
  pip:'Oh, Pip! Have a look at his ears. Can you fix the muddle?',
  short:'Pip set the table. Has everybody got a cup?',
  move:'Take the extra cup from Pip and give it to the rabbit who needs it.',
  fixed:'You caught Pip! Everyone has a cup.'
};

function setTable(start, change, turn, tricks) {
  const n=start+change;
  const cups=Array.from({length:Math.max(n,start)},(_,i)=>Number(i<start));
  if(!change) {
    cups[n-1]=0;
    if(tricks%2) cups[0]=2;
  }
  return {start,change,turn,tricks,cups,helped:false};
}

export function firstTea(limit) {
  return setTable(limit===5?3:limit===10?5:10,1,0,0);
}
export const guests=t=>t.start+t.change;
export const cupCount=t=>t.cups.reduce((sum,c)=>sum+c,0);
export const teaReady=t=>t.cups.every((c,i)=>c===Number(i<guests(t)));
export const pipHasTwo=t=>t.change===0 && t.tricks%2===1;
export function teaLine(t) {
  if(!t.change) return pipHasTwo(t)?'pip':'short';
  return t.change>0?(t.change===1?'arrive':'twins'):(t.change===-1?'home':'pair');
}

export function choices(t,limit) {
  const n=guests(t);
  if(n===limit) return [-1,-2,0];
  if(n<=3) return [1,2,0];
  return [n+2<=limit?2:1,-1,0];
}
export function nextTea(t,limit,change) {
  if(!teaReady(t) || !choices(t,limit).includes(change)) return null;
  return setTable(guests(t),change,t.turn+1,t.tricks+Number(change===0));
}

export function readTea(raw,limit) {
  const valid=n=>Number.isSafeInteger(n) && n>=0;
  const fallback=()=>firstTea(limit);
  if(!raw || !valid(raw.turn) || !valid(raw.tricks) || raw.tricks>raw.turn ||
     !valid(raw.start) || raw.start<2 || raw.start>limit ||
     !Number.isInteger(raw.change) || Math.abs(raw.change)>2 || guests(raw)<2 || guests(raw)>limit ||
     (!raw.change && !raw.tricks) || !Array.isArray(raw.cups)) return fallback();
  const t=setTable(raw.start,raw.change,raw.turn,raw.tricks);
  if(raw.cups.length!==t.cups.length || !raw.cups.every((c,i)=>c===t.cups[i] || c===Number(i<guests(t)))) return fallback();
  if(pipHasTwo(t) && cupCount(raw)!==guests(t)) return fallback();
  return {...t,cups:[...raw.cups],helped:raw.helped===true};
}
export function laterTea(a,b) {
  if(a.turn!==b.turn) return a.turn>b.turn?a:b;
  const remaining=t=>t.cups.filter((c,i)=>c!==Number(i<guests(t))).length;
  return remaining(b)<remaining(a)?b:a;
}

export function teaRound(t,range) {
  const n=guests(t);
  // Sharing out the same set is a partition. A missing cup is one more.
  const task=pipHasTwo(t)?{n}:{start:t.change?t.start:n-1,n};
  const left=Math.min(task.start??n-1,n);
  return {game:'picnic',range,task,tea:t,left,right:n-left,done:teaReady(t),helped:t.helped};
}

// A tap is the accessible alternative to dragging. A misplaced pair must
// be shared, never fixed by adding a seventh cup or dropping one.
export function serveTea(t,index,source) {
  if(teaReady(t) || !Number.isInteger(index) || index<0 || index>=t.cups.length) return false;
  const want=Number(index<guests(t));
  if(t.cups[index]===want) return false;
  if(pipHasTwo(t)) {
    if(source!=='pip' || want!==1 || t.cups[index]!==0) return false;
    t.cups[0]=1;
  } else if(source!==(want?'tray':'clear')) return false;
  t.cups[index]=want;
  return true;
}
