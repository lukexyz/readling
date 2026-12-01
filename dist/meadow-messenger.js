// The paper word cards sit above this illustration. The still is also the
// reduced-motion scene, so the hare stays beside her word when the show ends.
export const MESSENGER = 'meadow-messenger';
const asset = name => new URL('./assets/woodland/messenger-' + name + '.webp', import.meta.url).href;
const poses = [['crouch',167,108], ['leap',219,91], ['sit',128,178], ['flick',128,178]];
const inks = ['#bc6053','#d48b50','#e6bc63','#94a86e','#6c9d99','#6e88a7','#98849e'];
const droplets = [[-8,-4],[-2,-9],[6,-6]];

export function messengerScenery() {
  const bands = inks.map((ink,i) => {
    const dy = i*3.8;
    return `<path d="M578 ${211+dy*.13} C510 ${-28+dy} 268 ${-36+dy} 158 ${103+dy*.35}" stroke="${ink}" pathLength="1"/>`;
  }).join('');
  const hare = poses.map(([name,w,h]) =>
    `<image href="${asset(name)}" x="${-w/2}" y="${-h}" width="${w}" height="${h}" opacity="${name==='sit'?1:0}"/>`
  ).join('');
  return `<div class="meadow-scenery messenger-meadow" aria-hidden="true">
    <svg class="messenger-scene" viewBox="0 0 640 360">
      <g class="messenger-bands" fill="none" stroke-linecap="round" stroke-width="4.4" stroke-dasharray="1 1" opacity=".91">${bands}</g>
      <ellipse cx="170" cy="309" rx="46" ry="4" fill="#344c29" opacity=".2"/>
      <image class="messenger-poppy" href="${asset('poppy')}" x="548" y="188" width="74" height="117"/>
      <g class="messenger-hare" transform="translate(170 309)">${hare}</g>
      <g class="messenger-drop" opacity="0"><path d="M0 -7 Q-1 -4 -3.2 -1.6 C-8 6 4.2 10 4.4 2.2 Q4.4 -1.2 0 -7Z" fill="#b8e7e7" stroke="#497978" stroke-width="1.25"/>
        <path d="M-2 1 Q-3 3 -2 4" fill="none" stroke="#fffbea" stroke-width="1.3" stroke-linecap="round"/></g>
      <g class="messenger-splash" opacity="0" stroke="#f8fff2" stroke-width="2" stroke-linecap="round">
        ${droplets.map(([x,y])=>`<line x1="${x*.35}" y1="${y*.35}" x2="${x}" y2="${y}"/>`).join('')}</g>
    </svg></div>`;
}

const progress = (t,from,to) => Math.max(0,Math.min(1,(t-from)/(to-from)));
const smooth = n => n*n*(3-2*n);
let artworkReady;
export function prepareMessenger() {
  artworkReady ??= Promise.allSettled([...poses.map(([name])=>name),'meadow','poppy'].map(name=>{
    const image = new Image();
    image.src = asset(name);
    return image.decode();
  })).then(results=>{
    if(results.some(result=>result.status==='rejected')) artworkReady=undefined;
  });
  return artworkReady;
}

// Use the finale clock so narration, seeking, cancellation and the tally share a timeline.
export function messengerPainter(scene) {
  const actor = scene.querySelector('.messenger-hare'), pictures = [...actor.children];
  const shadow = scene.querySelector('ellipse'), poppy = scene.querySelector('.messenger-poppy');
  const bands = [...scene.querySelector('.messenger-bands').children];
  const drop = scene.querySelector('.messenger-drop'), splash = scene.querySelector('.messenger-splash');
  return t => {
    const hop = progress(t,.18,1.12), land = progress(t,1.12,1.42);
    const x = -55+194*(1-(1-hop)**1.48)+31*smooth(land);
    const bounce = Math.sin(Math.PI*hop), foot = 309-67*bounce+5*Math.sin(Math.PI*land);
    const air = smooth(progress(t,.18,.34))*(1-smooth(progress(t,.92,1.12)));
    const upright = smooth(progress(t,1.16,1.41));
    const flick = smooth(progress(t,2.30,2.38))*(1-smooth(progress(t,2.53,2.72)));
    actor.setAttribute('transform',`translate(${x} ${foot}) rotate(${-7*Math.sin(2*Math.PI*hop)*air})`);
    const opacity = [(1-air)*(1-upright),air,upright*(1-flick),upright*flick];
    pictures.forEach((picture,i)=>picture.setAttribute('opacity',opacity[i]));
    shadow.setAttribute('cx',x);
    shadow.setAttribute('rx',46-20*bounce);
    shadow.setAttribute('opacity',.20-.12*bounce);

    const nod = progress(t,.72,1.54);
    poppy.setAttribute('transform',`rotate(${-8*Math.sin(nod*Math.PI*2)*(1-nod)} 583 304)`);
    bands.forEach((band,i)=>{
      const trace = smooth(progress(t,.80+i*.022,1.91+i*.022));
      band.style.strokeDashoffset = 1-trace;
      band.style.opacity = trace>0 ? 1 : 0;
    });
    const fall = progress(t,1.97,2.30);
    drop.setAttribute('transform',`translate(${158-4*fall} ${108+25*fall*fall}) scale(${.55+.45*smooth(progress(t,1.97,2.07))})`);
    drop.setAttribute('opacity',t>=1.97 && t<2.30 ? 1 : 0);
    const spray = progress(t,2.30,2.55);
    splash.setAttribute('transform',`translate(154 134) scale(${.6+1.1*spray})`);
    splash.setAttribute('opacity',spray>0 && spray<1 ? 1-spray : 0);
  };
}
