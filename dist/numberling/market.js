// A job is a way to show a number relationship. Both stalls work from the same
// parts, even when one asks for the whole and the other asks for a missing part.
export const STALLS = {
  picnic: {job:'Set the picnic table', place:'the picnic', label:'Rabbit Picnic', task:changeTask},
  lanterns: {job:'Tend the fireflies', place:'the lanterns', label:'Firefly Lanterns',
    task:({part,change,kind})=>({n:part+change,visible:kind==='leave'?change:part})},
  stones: {job:'Mark the river path', place:'the river', label:'Stepping Stones',
    task:order=>order.kind==='hidden'?{...changeTask(order),countHops:true}:changeTask(order)}
};
function changeTask({kind,part,change}) {
  const total=part+change;
  return kind==='leave'?{start:total,n:part}:{start:part,n:total};
}
export const CHAPTERS = ['Open the stalls', 'Trade jobs with a friend', 'Run the market'];
const entry = (title, kind, part, change, stalls) => ({title, kind, part, change, stalls});
export const ORDERS = [
  entry('One more for tea','join',5,1,['picnic','stones']),
  entry('A guest heads home','leave',5,1,['lanterns','picnic']),
  entry('Find the spare cup','hidden',3,1,['picnic','lanterns']),
  entry('Invite two helpers','join',3,2,['stones','picnic']),
  entry('The late orders','hidden',3,2,['lanterns','stones']),
  entry('Close two stalls','leave',3,2,['picnic','stones']),
  entry('The morning round','join',5,2,['stones','picnic']),
  entry('Match the guest list','hidden',5,2,['picnic','lanterns']),
  entry('Return two deliveries','leave',5,2,['stones','picnic']),
  entry('Tea for a bigger table','join',6,2,['picnic','lanterns']),
  entry('The missing bundle','hidden',5,3,['lanterns','stones']),
  entry('Be the order checker','leave',6,2,['picnic','stones']),
  entry('The festival order','join',7,2,['lanterns','picnic']),
  entry('Collect the last parcels','hidden',6,3,['stones','lanterns']),
  entry('A set of ten','join',8,2,['picnic','stones']),
  entry('Fill the empty places','hidden',7,3,['lanterns','picnic']),
  entry('Three friends head home','leave',7,3,['stones','picnic']),
  entry('Your turn to run the market','join',6,3,['picnic','stones'])
];

const teenParts = [10,10,9,8,8,8,10,10,10,12,12,12,14,14,16,16,16,17];
export const freshMarket = () => ({filled:0, phase:'choose', first:'', custom:null});
const whole = (n,max) => Number.isInteger(n) && n>=0 && n<=max;

export function marketOrder(m, limit) {
  const index = Math.min(ORDERS.length-1, Math.max(0, m.filled - Number(m.phase==='receipt')));
  const original = ORDERS[index];
  if (m.custom) {
    const {start,kind,change}=m.custom;
    return {index, title:'My own order', kind, part:kind==='leave'?start-change:start, change,
      stalls:['picnic',change<=5?'stones':'lanterns']};
  }
  const part=limit===20 ? teenParts[index] : Math.min(original.part,limit-original.change);
  // "A set of ten" belongs to the middle range.
  const title=index===14 && limit!==10 ? 'Set the festival table' : original.title;
  return {...original, index, title, part};
}

function validCustom(order,limit) {
  return order && ['join','leave'].includes(order.kind) && whole(order.start,limit) && whole(order.change,limit) &&
    whole(order.kind==='join'?order.start+order.change:order.start-order.change,limit);
}
export function readMarket(raw,limit) {
  const clean=freshMarket();
  if (!raw || !whole(raw.filled,Number.MAX_SAFE_INTEGER)) return clean;
  clean.filled=raw.filled;
  if (clean.filled>=ORDERS.length && validCustom(raw.custom,limit)) {
    const {kind,start,change}=raw.custom; clean.custom={kind,start,change};
  }
  if (raw.phase==='receipt' && clean.filled>0) clean.phase='receipt';
  else if (clean.filled>=ORDERS.length && !clean.custom) clean.phase='create';
  const order=marketOrder(clean,limit);
  if (order.stalls.includes(raw.first)) {
    if (clean.phase==='receipt') clean.first=raw.first;
    else if (clean.phase!=='create' && ['serve','check'].includes(raw.phase)) {
      clean.first=raw.first; clean.phase=raw.phase;
    }
  }
  return clean;
}
export function laterMarket(ours,theirs) {
  const phases=['receipt','create','choose','serve','check'];
  if(theirs.filled!==ours.filled) return theirs.filled>ours.filled?theirs:ours;
  return phases.indexOf(theirs.phase)>phases.indexOf(ours.phase)?theirs:ours;
}
export function chooseStall(m,limit,game) {
  if(m.phase!=='choose' || !marketOrder(m,limit).stalls.includes(game)) return false;
  m.first=game; m.phase='serve'; return true;
}
export function assignedStall(m,order) {
  if(m.phase==='serve') return m.first;
  if(m.phase==='check') return order.stalls.find(id=>id!==m.first);
  return null;
}
export function orderKey(m) {
  return [m.filled,m.phase,m.first,m.custom?.kind,m.custom?.start,m.custom?.change].join('/');
}
export function stampStall(m,job) {
  if (!job || orderKey(m)!==job.key ||
      !(m.phase==='serve' || m.phase==='check')) return false;
  if(m.phase==='serve') m.phase='check';
  else {m.filled++; m.phase='receipt';}
  return true;
}
export function nextOrder(m) {
  if(m.phase!=='receipt') return false;
  m.first=''; m.custom=null; m.phase=m.filled>=ORDERS.length?'create':'choose'; return true;
}
export function makeOrder(m,limit,order) {
  if(m.phase!=='create'||!validCustom(order,limit)) return false;
  const {kind,start,change}=order; m.custom={kind,start,change}; m.phase='choose'; return true;
}
export function stallTask(order,game) {
  return STALLS[game].task(order);
}
export function orderMath({part,change,kind}, solved=false) {
  const total=part+change;
  if(kind==='leave') return total+' − '+change+' = '+(solved?part:'?');
  if(kind==='hidden') return part+' + '+(solved?change:'?')+' = '+total;
  return part+' + '+change+' = '+(solved?total:'?');
}

// Short reusable Ana Rita recordings let even a child's own order be read aloud.
// Numbers use the game's existing zero-to-twenty recordings.
export const MARKET_LINES = {
  start:'Start with', more:'Add this many.', less:'Take away this many.',
  needed:'How many do we need?', ready:'Already here.', choose:'Which job would you like?',
  table:'These rabbits already have cups.', addCups:'Give the new rabbits a cup each.',
  takeCups:'Put their cups away.', missingCups:'How many more cups will fill the order?',
  sameCups:'Everyone has a cup. Is the table ready?', together:'Fireflies all together.',
  showing:'Still showing.', hide:'Watch some hide under the leaf.', hidden:'How many are under the leaf?',
  stone:'Rabbit starts on stone', forward:'Hop forward.', back:'Hop back.', stay:'Rabbit stays still.',
  land:'Where will she land?', reach:'She wants to reach stone', hops:'How many hops will it take?',
  done:'You filled the order!', invent:'Make an order for someone else. Choose how many to start with and what happens next.',
  'jobs-picnic-stones':'Would you like to set the picnic table or hop by the river?',
  'jobs-lanterns-picnic':'Would you like to tend the fireflies or set the picnic table?',
  'jobs-lanterns-stones':'Would you like to tend the fireflies or hop by the river?',
  'check-picnic':'Now check the same order at the picnic table.',
  'check-stones':'Now check the same order by the river.',
  'check-lanterns':'Now check the same order with the fireflies.'
};
const words=(...parts)=>parts.map(part=>typeof part==='number'?'number-'+part:'market/'+part);
export function orderPrompt(order,phase='choose') {
  if(phase==='create') return {line:MARKET_LINES.invent,clip:words('invent')};
  if(phase==='receipt') return {line:MARKET_LINES.done,clip:words('done')};
  const {part,change,kind}=order, total=part+change;
  const pair='jobs-'+[...order.stalls].sort().join('-');
  const invitation=Object.hasOwn(MARKET_LINES,pair)?pair:'choose';
  if(kind==='hidden') return {line:total+' friends need places. '+part+' are ready. Which job would you like?',
    clip:words('needed',total,'ready',part,invitation)};
  const start=kind==='leave'?total:part;
  if(kind==='join' && part===5 && change===1 && order.index===0 && order.title!=='My own order') {
    return {line:'Five rabbits have cups. One more friend comes for tea. Which job would you like?',
      clip:['picnic-before-5',...words('more',1,invitation)]};
  }
  const group=start+(start===1?' friend is':' friends are')+' at the market. ';
  const action=!change?'Everyone stays. ':kind==='leave'?(change===1?'One heads':change+' head')+' home. ':
    (change===1?'One more joins':change+' more join')+' the group. ';
  return {line:group+action+'Which job would you like?',
    clip:words('start',start,kind==='leave'?'less':'more',change,invitation)};
}
export function stallPrompt(game,task,round) {
  const {part,change,kind}=round.market.order, total=part+change;
  if(round.done) {
    const checker=round.market.order.stalls.find(id=>id!==round.market.first);
    const phrase=round.market.step==='serve'?'check-'+checker:'done';
    return {line:MARKET_LINES[phrase],clip:words(phrase)};
  }
  if(game==='picnic') {
    if(round.before) return {line:task.start+' cups are ready. Watch the rabbits.',clip:words('table',task.start)};
    if(kind==='hidden') return {line:'There are '+total+' rabbits. '+part+' cups were ready. How many more do they need?',clip:words('needed',total,'ready',part,'missingCups')};
    if(!change) return {line:MARKET_LINES.sameCups,clip:words('sameCups')};
    const joining=kind==='join';
    const story=change===1?'One rabbit '+(joining?'came.':'went home.'):change+' rabbits '+(joining?'came.':'went home.');
    return {line:story+' '+(joining?MARKET_LINES.addCups:MARKET_LINES.takeCups),
      clip:words(joining?'more':'less',change,joining?'addCups':'takeCups')};
  }
  if(game==='lanterns') {
    if(round.before) return {line:total+' fireflies are together. Watch some hide under the leaf.',clip:words('together',total,'hide')};
    return {line:'There are '+total+' in all. '+task.visible+' are showing. How many are under the leaf?',clip:words('together',total,'showing',task.visible,'hidden')};
  }
  if(task.countHops) return {line:'Start on '+task.start+' and reach '+task.n+'. How many hops will it take?',clip:words('stone',task.start,'reach',task.n,'hops')};
  const motion=kind==='leave'?'back':'forward';
  return {line:'Start on '+task.start+'. '+(change?'Hop '+(motion==='back'?'back ':'forward ')+change+'.':'Rabbit stays still.')+' Where will she land?',
    clip:change?words('stone',task.start,motion,change,'land'):words('stone',task.start,'stay','land')};
}
