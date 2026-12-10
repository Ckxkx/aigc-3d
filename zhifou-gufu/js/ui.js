// 界面：按钮（漫游 步行 入夜 落花 标注 俯瞰）、字幕、提示、标签投影、点击彩蛋射线检测、手机摇杆
import * as THREE from 'three';
import { interactives, labels } from './core.js';

const $ = id => document.getElementById(id);
export function createUI(ctx) {
  const { camera, renderer, controls, tour } = ctx;
  const dom = renderer.domElement;
  // 字幕
  const cap = $('cap'); let capTimer = 0;
  const setCap = (text) => { cap.style.opacity = 0; clearTimeout(capTimer); capTimer = setTimeout(() => { cap.textContent = text; if (text) cap.style.opacity = 1; }, 400); };
  // 提示（彩蛋）
  const toast = $('toast'); let toastTimer = 0;
  const showToast = (text) => { if (!text) return; toast.textContent = text; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 3200); };
  tour.onCap = setCap;
  // 标签
  const labelEls = labels.map(l => { const e = document.createElement('div'); e.className = 'lbl'; e.textContent = l.text; document.body.appendChild(e); return e; });
  const v = new THREE.Vector3();
  const updateLabels = () => {
    if (document.body.classList.contains('nolabel')) return;
    const w = innerWidth, h = innerHeight; const walk = controls.mode === 'walk' || tour.on;
    labels.forEach((l, i) => {
      v.copy(l.pos); const d = v.distanceTo(camera.position); v.project(camera);
      const ok = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && d < (walk ? 45 : 260) && d > 4;
      const e = labelEls[i]; e.style.display = ok ? 'block' : 'none';
      if (ok) e.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px) translate(-50%,-100%)`;
    });
  };
  // 点击彩蛋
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
  // 按钮
  const btn = (id, fn) => { const b = $(id); if (b) b.onclick = (e) => { e.stopPropagation(); fn(b); }; return b; };
  const setOn = (id, on) => $(id) && $(id).classList.toggle('on', on);
  const hint = $('hint');
  const setHint = () => {
    const touch = matchMedia('(pointer: coarse)').matches;
    hint.textContent = tour.on ? '漫游中 · 再点「漫游」停止' : controls.mode === 'walk'
      ? (touch ? '左下摇杆走动 · 右侧拖动看 · 点灯笼/香炉/海棠/书案/猫有彩蛋' : 'WASD / 方向键走动 · Shift 快走 · 拖动鼠标看 · 点灯笼/香炉/海棠/书案/猫有彩蛋')
      : '拖动旋转 · 滚轮/双指缩放 · 点「步行」进府 · 点「漫游」游府';
  };
  btn('bTour', () => {
    if (tour.on) { tour.stop(); setCap(''); controls.setMode('orbit'); }
    else { controls.setMode('orbit'); controls.orbit.enabled = false; tour.start(0); }
    setOn('bTour', tour.on); setOn('bWalk', false); setHint();
  });
  tour.onEnd = () => { setOn('bTour', false); controls.orbit.enabled = true; controls.orbit.target.copy(tour.target || new THREE.Vector3()); setTimeout(() => setCap(''), 2500); setHint(); };
  btn('bWalk', () => {
    if (tour.on) { tour.stop(); setOn('bTour', false); setCap(''); }
    controls.setMode(controls.mode === 'walk' ? 'orbit' : 'walk');
    setOn('bWalk', controls.mode === 'walk'); setHint();
  });
  btn('bNight', (b) => { ctx.setNight(!ctx.isNight()); setOn('bNight', ctx.isNight()); b.textContent = ctx.isNight() ? '天明' : '入夜'; document.body.classList.toggle('night', ctx.isNight()); });
  btn('bPetal', () => { const on = !ctx.particles.petals.points.visible; ctx.particles.petals.points.visible = on; setOn('bPetal', on); });
  btn('bLabel', () => { document.body.classList.toggle('nolabel'); setOn('bLabel', !document.body.classList.contains('nolabel')); });
  btn('bTop', () => {
    tour.stop(); setOn('bTour', false); setCap(''); controls.setMode('orbit'); setOn('bWalk', false);
    camera.position.set(0, 170, 40); controls.orbit.target.set(0, 0, -8); setHint();
  });
  controls.onModeChange = (m) => { document.body.classList.toggle('walking', m === 'walk'); setHint(); };
  // 摇杆
  const joy = $('joy'), knob = $('knob'); let jid = null, jc = null;
  joy.addEventListener('pointerdown', e => { jid = e.pointerId; const r = joy.getBoundingClientRect(); jc = { x: r.left + r.width / 2, y: r.top + r.height / 2, R: r.width / 2 }; joy.setPointerCapture(e.pointerId); move(e); e.stopPropagation(); });
  const move = (e) => { if (e.pointerId !== jid) return; let dx = e.clientX - jc.x, dy = e.clientY - jc.y; const l = Math.hypot(dx, dy); if (l > jc.R) { dx *= jc.R / l; dy *= jc.R / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; controls.joy.x = dx / jc.R; controls.joy.y = dy / jc.R; };
  joy.addEventListener('pointermove', move);
  const end = (e) => { if (e.pointerId !== jid) return; jid = null; knob.style.transform = ''; controls.joy.x = controls.joy.y = 0; };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat) $('bWalk').click(); if (e.code === 'KeyN' && !e.repeat) $('bNight').click(); if (e.code === 'KeyT' && !e.repeat) $('bTour').click(); });
  setHint();
  return { setCap, showToast, updateLabels, setHint, setOn };
}
