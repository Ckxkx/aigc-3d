// 操控：俯瞰（OrbitControls）+ 步行（第一人称，WASD/方向键 + 鼠标拖动看；手机左摇杆 + 右侧拖动）+ 碰撞 + 自动开门
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { colliders } from './core.js';
import { doors } from './buildings.js';

export const EYE = 1.6;
export function createControls(camera, dom, opts = {}) {
  const orbit = new OrbitControls(camera, dom);
  orbit.enableDamping = true; orbit.dampingFactor = 0.08;
  orbit.maxPolarAngle = Math.PI * 0.495; orbit.minDistance = 2; orbit.maxDistance = 420;
  orbit.target.set(0, 2, -5);

  const C = { mode: 'orbit', orbit, walk: { pos: new THREE.Vector3(0, 0, 58), yaw: 0, pitch: 0, vy: 0 }, keys: {}, joy: { x: 0, y: 0 }, blockFns: opts.blockFns || [], onModeChange: null };
  // 碰撞空间哈希
  const CELL = 6, grid = new Map();
  C.rebuildGrid = () => {
    grid.clear();
    colliders.forEach(c => {
      const r = Math.hypot(c.hx, c.hz);
      for (let gx = Math.floor((c.cx - r) / CELL); gx <= Math.floor((c.cx + r) / CELL); gx++) for (let gz = Math.floor((c.cz - r) / CELL); gz <= Math.floor((c.cz + r) / CELL); gz++) {
        const k = gx + ',' + gz; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c);
      }
    });
  };
  const near = (x, z) => grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || [];
  const R = 0.28, STEP = 0.5;
  function floorAt(x, z, feet) {
    let f = 0;
    for (const c of near(x, z)) {
      if (c.tag && c.tag.isDoor) continue;
      const dx = x - c.cx, dz = z - c.cz; const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
      if (Math.abs(lx) <= c.hx + 0.05 && Math.abs(lz) <= c.hz + 0.05 && c.y1 <= feet + STEP && c.y1 > f) f = c.y1;
    }
    return f;
  }
  function blocked(x, z, feet) {
    for (const fn of C.blockFns) if (fn(x, z, feet)) return true;
    return false;
  }
  function resolve(p, feet) {
    for (let it = 0; it < 3; it++) {
      for (const c of near(p.x, p.z)) {
        if (c.tag && c.tag.isDoor && c.tag.ang > 0.5) continue;
        if (c.y1 <= feet + STEP || c.y0 >= feet + EYE + 0.1) continue;
        const dx = p.x - c.cx, dz = p.z - c.cz; const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        const ox = c.hx + R - Math.abs(lx), oz = c.hz + R - Math.abs(lz);
        if (ox > 0 && oz > 0) {
          let nlx = lx, nlz = lz;
          if (ox < oz) nlx = Math.sign(lx || 1) * (c.hx + R); else nlz = Math.sign(lz || 1) * (c.hz + R);
          // 局部→世界：wx = lx*c + lz*s ; wz = -lx*s + lz*c
          p.x = c.cx + nlx * c.c + nlz * c.s; p.z = c.cz - nlx * c.s + nlz * c.c;
        }
      }
    }
  }
  C.setMode = (m) => {
    if (m === C.mode) return;
    C.mode = m;
    if (m === 'walk') {
      const w = C.walk; const p = camera.position;
      w.pos.set(p.x, 0, p.z);
      if (p.y > 8 || Math.abs(p.x) > 32 || p.z > 66 || p.z < -66) w.pos.set(0, 0, 60); // 从高空切换时，落到街口
      w.pos.y = floorAt(w.pos.x, w.pos.z, 3);
      const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
      w.yaw = Math.atan2(-dir.x, -dir.z); w.pitch = 0;
      if (w.pos.z > 55 && p.y > 8) w.yaw = 0;
      orbit.enabled = false;
    } else {
      orbit.enabled = true;
      const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
      orbit.target.copy(camera.position).addScaledVector(dir, 8);
    }
    C.onModeChange && C.onModeChange(m);
  };
  // 输入
  addEventListener('keydown', e => { C.keys[e.code] = true; if (C.mode === 'walk' && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => { C.keys[e.code] = false; });
  let drag = null;
  dom.addEventListener('pointerdown', e => { if (C.mode !== 'walk') return; if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.45) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    const k = e.pointerType === 'touch' ? 0.006 : 0.0035;
    C.walk.yaw -= dx * k; C.walk.pitch = Math.max(-1.2, Math.min(1.2, C.walk.pitch - dy * k));
  });
  addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) drag = null; });
  addEventListener('pointercancel', () => { drag = null; });
  dom.addEventListener('wheel', e => { if (C.mode === 'walk') { camera.fov = Math.max(35, Math.min(80, camera.fov + e.deltaY * 0.02)); camera.updateProjectionMatrix(); } }, { passive: true });

  const v = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3();
  C.update = (dt, auto) => {
    if (C.mode === 'orbit') { if (!auto) orbit.update(); }
    else if (C.mode === 'walk') {
      const w = C.walk, K = C.keys;
      let mx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + C.joy.x;
      let mz = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) - C.joy.y;
      if (K.KeyQ) w.yaw += dt * 1.6; if (K.KeyE) w.yaw -= dt * 1.6;
      const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
      const speed = (K.ShiftLeft || K.ShiftRight ? 6.5 : 3.0);
      fwd.set(-Math.sin(w.yaw), 0, -Math.cos(w.yaw)); right.set(Math.cos(w.yaw), 0, -Math.sin(w.yaw));
      v.copy(fwd).multiplyScalar(mz * speed * dt).addScaledVector(right, mx * speed * dt);
      const np = w.pos.clone().add(v);
      if (blocked(np.x, np.z, w.pos.y)) { np.x = w.pos.x; if (blocked(np.x, np.z, w.pos.y)) np.z = w.pos.z; }
      resolve(np, w.pos.y);
      if (Math.abs(np.x) > 200 || Math.abs(np.z) > 200) np.copy(w.pos);
      const f = floorAt(np.x, np.z, w.pos.y);
      w.pos.x = np.x; w.pos.z = np.z;
      if (f >= w.pos.y) { w.pos.y += (f - w.pos.y) * Math.min(1, dt * 14); w.vy = 0; }
      else { w.vy -= 9.8 * dt; w.pos.y = Math.max(f, w.pos.y + w.vy * dt); }
      const bob = len > 0.1 ? Math.sin(performance.now() * 0.009) * 0.025 * Math.min(1, speed / 3) : 0;
      camera.position.set(w.pos.x, w.pos.y + EYE + bob, w.pos.z);
      camera.rotation.set(w.pitch, w.yaw, 0, 'YXZ');
    }
    // 门：镜头靠近自动开，走远自动关
    const cp = camera.position, now = performance.now();
    for (const d of doors) {
      const dist = Math.hypot(cp.x - d.center.x, cp.z - d.center.z); const dy = cp.y - d.center.y;
      if (dist < 4.2 && dy > -1 && dy < 4.5) d.open = true;
      else if (dist > 9 && d.open && (!d.manual || now - d.manual > 15000)) d.open = false;
    }
  };
  C.floorAt = floorAt;
  return C;
}
