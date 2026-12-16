import {choices, cupCount, guests, pipHasTwo, teaLine, TEA_LINES} from './tea.js';
import {icon, rangePicker} from './views.js';
import {NAMES} from './numbers.js';

const mug='<span class="tea-cup"></span>';
const rabbit='<img src="./art/bunny-rest.webp" alt="">';
const flags=`<svg class="bunting" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true">
<defs><g id="rope"><path d="M0 5Q120 44 345 -6" fill="none" stroke="#755536" stroke-width="2"/>
${[10,54,98,142,186,230,274,318].map((x,i)=>'<path d="M-17 0H17L0 33Z" fill="'+['#b4403c','#f5b73a','#34776a','#e98753'][i%4]+'" stroke="#674c31" stroke-width=".7" transform="translate('+x+' '+(5+(x/345)*63-(x/345)**2*74)+') rotate('+(15-4.8*i)+')"/>').join('')}</g></defs>
<use href="#rope"/><use href="#rope" transform="translate(1000 0) scale(-1 1)"/></svg>`;
const headlines={arrive:'One more for tea!',twins:'The twins are here!',home:'One hopped home!',
  pair:'Two hopped home!',pip:'Oh, Pip!',short:'Pip set the table'};

export function teaPrompt(r) {
  const t=r.tea, n=guests(t);
  if(r.done && t.change) return {line:'Tea for '+NAMES[n]+'!',clip:'number-'+n};
  const id=r.done?'fixed':r.carrying?'move':teaLine(t);
  return {line:TEA_LINES[id],clip:'tea-'+id};
}

function place(r,i) {
  const t=r.tea, n=guests(t), cups=t.cups[i];
  const left=i>=n, empty=!left && !cups, pip=!t.change && i===0, extra=cups===2;
  const label=extra?'Pip has two cups. Take the extra cup':left?'Put a spare cup away':
    empty?'Give a cup to rabbit '+(i+1):(pip?'Pip':'Rabbit '+(i+1))+' has a cup';
  const motion=r.arriving?(left&&cups?'leaving':i>=t.start&&empty?'arriving':''):'';
  const hopDelay=(left?0:260)+Math.max(0,i-Math.min(t.start,n))*175;
  const cls=left?(cups?'spare':'cleared'):empty?'waiting':'served';
  return `<button type="button" class="tea-place ${cls} ${motion} ${pip?'pip':''}"
    style="--delay:${i*40}ms;--idle-offset:${-i*315}ms;--hop-delay:${hopDelay}ms" data-act="tea-seat" data-seat="${i}"
    ${extra?'data-source="pip" aria-pressed="'+!!r.carrying+'"':''} aria-label="${label}" ${left&&!cups?'disabled':''}>
    <span class="tea-body" aria-hidden="true"><span class="tea-bun">
      ${pip?'<span class="pip-bow"></span>':''}${extra?mug:''}</span></span>
    <span class="saucer" aria-hidden="true">${cups?mug:''}</span></button>`;
}

// The same seats can be laid out in tens or fives without moving a cup.
function tables(r,seats) {
  const rows=[];
  for(let i=0;i<seats;i+=10) {
    const groups=[];
    for(let j=i;j<Math.min(i+10,seats);j+=5) {
      const count=Math.min(5,seats-j);
      groups.push(`<div class="tea-five">${Array.from({length:count},(_,k)=>place(r,j+k)).join('')}</div>`);
    }
    rows.push(`<div class="tea-ten">${groups.join('')}</div>`);
  }
  return rows.join('');
}

function changeButton(d) {
  if(!d) return `<button class="tea-choice pip-choice" data-act="tea-next" data-change="0">
    <span class="tea-mini">${rabbit}${mug}</span>Pip’s turn</button>`;
  const label=d===2?'Invite twins':d===1?'Invite one':d===-1?'One goes home':'Two go home';
  return `<button class="tea-choice ${d<0?'night':''}" data-act="tea-next" data-change="${d}">
    ${d<0?icon('moon'):`<span class="tea-mini">${rabbit.repeat(d)}</span>`}
    ${label}<b>${d<0?'−':'+'}${Math.abs(d)}</b></button>`;
}

function controls(r) {
  const t=r.tea;
  if(r.done) return choices(t,r.range).map(changeButton).join('');
  if(t.change<0) return `<button class="tea-choice" data-act="tea-clear">${icon('replay')}Put a cup away</button>`;
  const move=`<button class="tea-choice night" data-act="tea-move" aria-pressed="${!!r.carrying}">
    ${r.carrying?mug:icon('picnic')}${r.carrying?'Cup in hand':'Move a cup'}</button>`;
  return (t.change?'':move)+`<button class="tea-choice" data-act="tea-give" data-source="tray">
    ${mug}${t.change?'Give a cup':'Add a cup'}</button>`;
}

export function teaPage(r,album) {
  const t=r.tea, n=guests(t), seats=r.done?n:t.cups.length;
  const title=r.done?(pipHasTwo(t)?'Still '+NAMES[n]+'!':(t.change?t.start:n-1)+(t.change<0?' − ':' + ')+(Math.abs(t.change)||1)+' = '+n):headlines[teaLine(t)];
  const question=r.done?'Tea for '+NAMES[n]+'!':r.carrying?'Who needs this cup?':!t.change?'Does everyone have one cup?':
    t.change>0?'Who needs a cup?':'Which cup can we put away?';
  const tip=r.done?'What shall we do next?':r.carrying?'Tap the empty saucer.':!t.change?'Can you fix Pip’s muddle?':
    t.change<0?'Tap a spare cup to put it away.':'Tap a rabbit or drag a cup to its place.';
  const reward=r.reward;
  return `<section class="tea" aria-label="Rabbit Picnic">
    <div class="tea-tools"><button class="tea-practice" data-act="tea-practice">${icon('picnic')}Picnic puzzles</button>
      ${rangePicker(album.range)}</div>
    <div class="tea-card"><div class="tea-meadow ${seats>5?'split':''} ${seats>10?'big':''} ${r.sipping?'sipping':''}">
      ${flags}
      <div class="tea-story"><h1 id="title" tabindex="-1">${title}</h1>
      <p>${question} <button class="hear" data-act="hear" aria-label="Hear again">${icon('sound')}</button></p>
      ${reward?`<span class="tea-reward">${icon('star')} +${reward.stars} ${reward.stars===1?'star':'stars'}${reward.badge?' · '+reward.badge.name+' badge!':reward.level?' · Level '+reward.level+'!':''}</span>`:''}</div>
      <div class="tea-table" role="group" aria-label="${n} rabbits and ${cupCount(t)} cups">
        ${tables(r,seats)}
      </div>
      <div class="show-layer" id="show-layer" aria-hidden="true"></div>
    </div>
    <div class="tea-dock"><div class="tea-buttons">${controls(r)}</div>
      <p role="status" id="tea-note">${r.note || tip}</p></div></div></section>`;
}
