import { hopFrames as frames, hopFps as fps, travelAt } from './rabbit-motion.js';
import { createGamePicker } from './game-picker.js';

document.getElementById('game-picker-mount').replaceWith(createGamePicker('numberling'));
const el = id => document.getElementById(id);
const stages = ['original', 'model', 'painted'].map(el);
const play = el('play'), slider = el('timeline');
let pictures, frame = Number(slider.value) - 1, playing = false, started = 0, request = 0;

async function load(name) {
  const image = new Image();
  image.src = './art/' + name + '.webp';
  await image.decode();
  return image;
}

function draw() {
  slider.value = String(frame + 1);
  const label = 'Frame ' + (frame + 1) + ' of ' + frames;
  el('frame').textContent = label;
  slider.setAttribute('aria-valuetext', label);
  if (!pictures) return;
  const travel = travelAt(frame / frames);
  const x = 110 + 128 * travel, ground = 238;
  stages.forEach((stage, index) => {
    const width = Math.max(1, Math.round(stage.clientWidth * devicePixelRatio));
    const height = Math.max(1, Math.round(stage.clientHeight * devicePixelRatio));
    if (stage.width !== width || stage.height !== height) { stage.width = width; stage.height = height; }
    const ctx = stage.getContext('2d');
    ctx.setTransform(width/360, 0, 0, height/270, 0, 0);
    ctx.clearRect(0, 0, 360, 270);
    ctx.beginPath(); ctx.ellipse(x, ground, 35 - 12 * Math.sin(Math.PI * travel), 3.1, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#49483230'; ctx.fill();
    if (index === 0) {
      const airborne = frame > 1 && frame < frames - 2;
      const pose = pictures[airborne ? 1 : 0];
      const scale = Math.min(193 / pose.height, 215 / pose.width);
      const w = pose.width * scale, h = pose.height * scale;
      const lift = airborne ? 51 * Math.sin(Math.PI * travel) : 0;
      ctx.drawImage(pose, x - w/2, ground - h - lift, w, h);
    } else {
      const sheet = pictures[index + 1], tile = sheet.width / frames;
      ctx.drawImage(sheet, tile * frame, 0, tile, sheet.height, x - 120, ground - 211*240/256, 240, 210);
    }
  });
}

function pause() {
  cancelAnimationFrame(request);
  playing = false; play.textContent = 'Play all';
}
function tick(now) {
  const elapsed = (now - started) * Number(el('speed').value);
  const step = Math.floor(elapsed * fps / 1000);
  frame = Math.min(frames - 1, step);
  draw();
  if (step >= frames && !el('loop').checked) { pause(); return; }
  if (step >= frames + 8) started = now;
  request = requestAnimationFrame(tick);
}
function stepTo(n) {
  pause(); frame = (n + frames) % frames; draw();
}
play.addEventListener('click', () => {
  if (playing) { pause(); return; }
  playing = true; play.textContent = 'Pause';
  started = performance.now(); request = requestAnimationFrame(tick);
});
el('prev').addEventListener('click', () => stepTo(frame-1));
el('next').addEventListener('click', () => stepTo(frame+1));
slider.addEventListener('input', () => stepTo(Number(slider.value)-1));
el('speed').addEventListener('change', () => {
  if (playing) started = performance.now() - frame * 1000 / fps / Number(el('speed').value);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
new ResizeObserver(draw).observe(stages[0]);
try {
  pictures = await Promise.all(['crouching-rabbit','leaping-rabbit','bunny-hop-18','bunny-painted-18'].map(load));
  play.disabled = false; draw();
} catch {
  el('status').textContent = 'A rabbit picture could not load. Reload the page to try again.';
}
