import {CHAPTERS, ORDERS, STALLS, marketOrder, orderMath, orderPrompt} from './market.js';
import {icon, rangePicker} from './views.js';

function stallSign(id) {
  const art = {
    picnic:'<img class="shop-rabbit" src="./art/crouching-rabbit.webp" alt=""><img class="shop-cup" src="./art/cup.webp" alt="">',
    stones:'<img class="shop-rock small" src="./art/stone.webp" alt=""><img class="shop-rock" src="./art/stone.webp" alt=""><img class="shop-hare" src="./art/leaping-rabbit.webp" alt="">',
    lanterns:'<span class="shop-lantern"><i></i><i></i><i></i></span><img class="shop-leaf" src="./art/oak-leaf.webp" alt="">'
  };
  return `<button type="button" class="market-stall stall-${id}" data-act="choose-stall" data-stall="${id}">
    <span class="stall-art" aria-hidden="true"><span class="awning"></span>${art[id]}<span class="stall-sill"></span></span>
    <span class="stall-label"><strong>${STALLS[id].job}</strong><small>${STALLS[id].label}</small></span></button>`;
}
const hear = () => `<button type="button" class="hear" data-act="hear" aria-label="Hear the order">${icon('sound')}</button>`;
const options=(max,value)=>Array.from({length:max+1},(_,n)=>`<option value="${n}" ${n===value?'selected':''}>${n}</option>`).join('');

export function marketPage(album) {
  const limit=album.range, current=album.market[limit], order=marketOrder(current,limit);
  const chapter=Math.floor(order.index/6), total=ORDERS.length;
  let content;
  if(current.phase==='create') {
    const start=Math.floor(limit/2);
    content=`<div class="order-paper make-order"><span class="receipt-seal">${icon('market')}</span><h2>Make your own order</h2>
      <p>${hear()} Give someone a job at your market.</p>
      <form id="make-order"><div class="order-fields">
      <label>Start with<select id="order-start" name="start">${options(limit,start)}</select></label>
      <label>What happens?<select id="order-kind" name="kind"><option value="join">Guests arrive</option><option value="leave">Guests go home</option></select></label>
      <label>How many?<select id="order-change" name="change">${options(limit-start,1)}</select></label></div>
      <p class="own-equation" id="own-equation">${start} + 1 = ?</p><button class="primary" type="submit">Send my order</button></form></div>`;
  } else if(current.phase==='receipt') {
    const stamps=[current.first || order.stalls[0],order.stalls.find(id=>id!==(current.first || order.stalls[0]))];
    const totalPlaces=order.part+order.change;
    const shopTask=order.kind==='hidden'?'The order needs '+totalPlaces+' spoons. Set out '+order.part+' and ask how many are missing.':
      order.kind==='leave'?'Set out '+totalPlaces+' spoons. Take away '+order.change+'. How many places are left?':
      'Set out '+order.part+' spoons. Ask for '+order.change+' more. How many places are ready?';
    const roles=['Be her customer while she fills the order.','Swap jobs. Let her check the order you fill.',
      'Let her be the shopkeeper and give you the instructions.'];
    content=`<div class="order-paper market-receipt"><span class="receipt-seal">${icon('check')}</span><h2>Order filled!</h2>
      <p>${order.title}</p><strong class="ticket-equation">${orderMath(order,true)}</strong>
      <div class="receipt-stamps">${stamps.map(id=>`<span>${icon(id)} ${STALLS[id].label} ✓</span>`).join('')}</div>
      <details class="market-together"><summary>Play shop together</summary><p>${roles[chapter]} ${shopTask}</p></details>
      <button type="button" class="primary" data-act="next-order">${current.filled>=total?'Make my own order':'Take the next order'}</button></div>`;
  } else {
    content=`<div class="market-ticket"><p class="market-chapter">${current.custom?'My market':'Chapter '+(chapter+1)+' · '+CHAPTERS[chapter]}</p>
      <h2>${order.title}</h2><strong class="ticket-equation">${orderMath(order)}</strong>
      <p class="market-question">${hear()} ${orderPrompt(order).line}</p></div>
      <div class="market-stalls" role="group" aria-label="Choose your first job">${order.stalls.map(stallSign).join('')}</div>`;
  }
  return `<section class="market-home" aria-label="Meadow Market"><div class="market-heading">
    <h1 id="title" tabindex="-1">Meadow Market</h1>${rangePicker(limit)}</div>
    <div class="market-square">${content}</div>
    <div class="market-progress"><span>${icon('market')} ${current.filled} ${current.filled===1?'order':'orders'} filled</span>
    <progress aria-label="Market orders filled" value="${Math.min(total,current.filled)}" max="${total}"></progress>
    <span>${current.filled>=total?'Your own market':'Order '+(order.index+1)+' of '+total}</span></div></section>`;
}

export function updateOrderForm(form,limit) {
  const {start,kind,change}=form.elements;
  const first=Number(start.value);
  const max=kind.value==='join'?limit-first:first, amount=Math.min(max,Number(change.value));
  change.innerHTML=options(max,amount);
  form.querySelector('#own-equation').textContent=first+(kind.value==='join'?' + ':' − ')+amount+' = ?';
}
