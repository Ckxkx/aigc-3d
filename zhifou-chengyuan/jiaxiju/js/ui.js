// 界面：院落机位按钮（院门 庭院 海棠树下 廊下 明间 书房 卧房 入夜）、步行 / 落花 / 全屏、场景名与诗意字幕、镜头平滑飞行、点击彩蛋、手机摇杆
import * as THREE from 'three';
import { interactives } from './core.js';

const $ = id => document.getElementById(id);

// 机位：相机位置、注视点（世界坐标；正房台基高 1.0 米，室内视线以台基为地面）
export const SHOTS = [
  { name: '院门', cam: [0, 2.2, 42], tgt: [0, 3.2, 22], poem: '庭院深深深几许' },
  { name: '庭院', cam: [-6.4, 4.6, 16], tgt: [0, 2.2, -4], poem: '院中新叶绿，檐下小窗明' },
  { name: '海棠树下', cam: [-2.6, 1.7, 2.4], tgt: [-6.8, 3.0, -2.6], poem: '知否，知否，应是绿肥红瘦' },
  { name: '廊下', cam: [-6.6, 1.7, -2.2], tgt: [-11.4, 2.0, -6.9], poem: '廊下鸟声细，帘外日光斜' },
  { name: '明间', cam: [0, 2.6, -10.6], tgt: [0, 2.5, -15.2], poem: '屏风画远山，香烟起一缕' },
  { name: '书房', cam: [3.8, 2.5, -10.8], tgt: [7.0, 2.3, -14.8], poem: '只恐双溪舴艋舟，载不动许多愁' },
  { name: '卧房', cam: [-4.0, 2.5, -10.8], tgt: [-7.6, 2.6, -15.0], poem: '帘卷西风，人比黄花瘦' },
];

export function createUI(ctx) {
  const { camera, renderer, controls, particles, qs } = ctx;
  const dom = renderer.domElement;
  const sceneName = $('sceneName'), poem = $('poem');
  const v = new THREE.Vector3();

  const btn = (el, fn) => { el.onclick = (e) => { e.stopPropagation(); fn(el); }; return el; };
  const setOn = (id, on) => $(id).classList.toggle('on', on);

  // ---------- 导览按钮 ----------
  const bar = $('bar'); const shotBtns = [];
  const setActive = (i) => shotBtns.forEach((b, k) => b.classList.toggle('on', k === i));
  SHOTS.forEach((S, i) => {
    const b = document.createElement('button'); b.textContent = S.name;
    btn(b, () => flyTo(i)); bar.appendChild(b); shotBtns.push(b);
  });
  const bNight = document.createElement('button');
  const syncNight = () => { bNight.textContent = ctx.isNight() ? '天明' : '入夜'; bNight.classList.toggle('on', ctx.isNight()); document.body.classList.toggle('night', ctx.isNight()); };
  btn(bNight, () => { ctx.setNight(!ctx.isNight()); syncNight(); });
  bar.appendChild(bNight); syncNight();

  // ---------- 镜头飞行 ----------
  let fly = null, cur = 0, tourOn = qs.get('tour') === '1', tourT = 0;
  const ease = s => s * s * (3 - 2 * s);
  function flyTo(i) {
    const S = SHOTS[i]; cur = i;
    controls.setMode('orbit');
    fly = { t: 0, dur: 2.4, p0: camera.position.clone(), t0: controls.orbit.target.clone(), p1: new THREE.Vector3(...S.cam), t1: new THREE.Vector3(...S.tgt) };
    sceneName.textContent = S.name; poem.textContent = S.poem; setActive(i);
  }
  // 每帧调用；返回 true 时镜头由这里接管（飞行中），主循环不再跑轨道控制
  function update(dt) {
    if (fly) {
      fly.t += dt; const k = Math.min(1, fly.t / fly.dur), s = ease(k);
      camera.position.lerpVectors(fly.p0, fly.p1, s);
      v.lerpVectors(fly.t0, fly.t1, s);
      controls.orbit.target.copy(v); camera.lookAt(v);
      if (k >= 1) fly = null;
    } else if (tourOn && controls.mode === 'orbit') {
      tourT += dt; if (tourT > 7) { tourT = 0; flyTo((cur + 1) % SHOTS.length); }
    }
    return !!fly;
  }

  // ---------- 提示与彩蛋 ----------
  const toast = $('toast'); let toastTimer = 0;
  const showToast = (text) => { if (!text) return; toast.textContent = text; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 3200); };
  const ray = new THREE.Raycaster(); const objs = interactives.map(i => i.obj); const map = new Map(interactives.map(i => [i.obj, i]));
  let down = null;
  dom.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  dom.addEventListener('pointerup', e => {
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const dt = performance.now() - down.t; down = null;
    if (moved > 8 || dt > 900) return;
    const r = dom.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
    ray.far = 60;
    const hit = ray.intersectObjects(objs, false)[0];
    if (hit) { const it = map.get(hit.object); const msg = it.onTap(hit); if (typeof msg === 'string') showToast(msg); }
  });

  // ---------- 右上角：步行 / 落花 / 全屏 ----------
  const hint = $('hint');
  const setHint = () => {
    const touch = matchMedia('(pointer: coarse)').matches;
    hint.textContent = controls.mode === 'walk'
      ? (touch ? '左下摇杆走动 · 右侧拖动看 · 点海棠、香炉、书案、猫有彩蛋' : 'WASD / 方向键走动 · Shift 快走 · 拖动鼠标看 · 点海棠、香炉、书案、猫有彩蛋')
      : '拖动旋转 · 滚轮缩放 · 点下方按钮游览院落';
  };
  btn($('tWalk'), () => controls.setMode(controls.mode === 'walk' ? 'orbit' : 'walk'));
  btn($('tPetal'), () => { const on = !particles.petals.points.visible; particles.petals.points.visible = on; setOn('tPetal', on); });
  btn($('tFull'), () => {
    try {
      const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* 不支持全屏的浏览器忽略 */ }
  });
  controls.onModeChange = (m) => { document.body.classList.toggle('walking', m === 'walk'); setOn('tWalk', m === 'walk'); setHint(); };

  // ---------- 手机摇杆 ----------
  const joy = $('joy'), knob = $('knob'); let jid = null, jc = null;
  joy.addEventListener('pointerdown', e => { jid = e.pointerId; const r = joy.getBoundingClientRect(); jc = { x: r.left + r.width / 2, y: r.top + r.height / 2, R: r.width / 2 }; joy.setPointerCapture(e.pointerId); move(e); e.stopPropagation(); });
  const move = (e) => { if (e.pointerId !== jid) return; let dx = e.clientX - jc.x, dy = e.clientY - jc.y; const l = Math.hypot(dx, dy); if (l > jc.R) { dx *= jc.R / l; dy *= jc.R / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; controls.joy.x = dx / jc.R; controls.joy.y = dy / jc.R; };
  joy.addEventListener('pointermove', move);
  const end = (e) => { if (e.pointerId !== jid) return; jid = null; knob.style.transform = ''; controls.joy.x = controls.joy.y = 0; };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);

  // ---------- 键盘：1–7 机位，8 入夜，F 步行 ----------
  addEventListener('keydown', e => {
    if (e.repeat) return;
    const d = /^Digit([1-8])$/.exec(e.code);
    if (d) { const k = +d[1] - 1; if (k < SHOTS.length) flyTo(k); else bNight.click(); }
    if (e.code === 'KeyF') $('tWalk').click();
  });

  if (qs.get('walk') === '1') controls.setMode('walk');
  setHint();
  return { update, setHint, flyTo, showToast };
}
