// 一草一木：分枝树（树皮几何 + 实例化叶片卡）、海棠、松柏、垂柳、竹林、草丛（实例化草叶，带风动）、花、灌木、荷
import * as THREE from 'three';
import { M } from './materials.js';
import { batch, instancer, instAdd, rnd, rr, interactives, world, addCollider } from './core.js';

const Y = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _e = new THREE.Euler();
let ready = false;
export const trees = []; // {x,z,kind,top}
function init() {
  if (ready) return; ready = true;
  const card = new THREE.PlaneGeometry(1, 1);
  for (const k of ['Broad', 'Haitang', 'Pine', 'Bamboo']) instancer('leaf' + k, card, M['leaf' + k], { depthMat: M['leaf' + k].userData.depth, noAO: true });
  const wg = new THREE.PlaneGeometry(0.7, 3.2); wg.translate(0, -1.6, 0);
  instancer('willow', wg, M.willow, { depthMat: M.willow.userData.depth, noAO: true });
  instancer('grass', tuftGeo(), M.grass, { cast: false, noAO: true });
  instancer('flower', flowerGeo(), M.flower, { cast: false, noAO: true });
  const st = new THREE.CylinderGeometry(0.06, 0.075, 1, 7, 1); st.translate(0, 0.5, 0);
  instancer('bamboo', st, M.bamboo);
}
const unitCyl = (() => { const g = new THREE.CylinderGeometry(0.72, 1, 1, 8, 1, true); g.translate(0, 0.5, 0); return g; })();

// 树枝段（合批）
function branch(p, dir, len, r) {
  _q.setFromUnitVectors(Y, dir);
  _m.compose(p, _q, _s.set(r, len, r));
  batch.add(unitCyl, M.bark, _m);
}
function cardsAt(name, p, n, size, spread) {
  for (let i = 0; i < n; i++) {
    _e.set(rr(-1.2, 1.2), rr(0, 6.28), rr(-1.2, 1.2));
    _q.setFromEuler(_e);
    const s = size * rr(0.75, 1.25);
    _m.compose(new THREE.Vector3(p.x + rr(-spread, spread), p.y + rr(-spread * 0.6, spread * 0.6), p.z + rr(-spread, spread)), _q, _s.set(s, s, s));
    instAdd(name, _m);
  }
}

// 阔叶树 / 海棠：递归分枝
export function tree(x, z, o = {}) {
  init();
  const kind = o.kind || 'broad'; const H = o.h ?? rr(6, 8.5);
  const leaf = kind === 'haitang' ? 'leafHaitang' : 'leafBroad';
  const base = new THREE.Vector3(x, 0, z);
  const trunkLen = H * (kind === 'haitang' ? 0.32 : 0.42); const r0 = o.r ?? H * 0.03;
  const dir0 = new THREE.Vector3(rr(-0.08, 0.08), 1, rr(-0.08, 0.08)).normalize();
  branch(base, dir0, trunkLen, r0);
  // 根部扩张
  branch(base.clone().add(new THREE.Vector3(0, -0.1, 0)), Y, 0.5, r0 * 1.5);
  const ends = [];
  const grow = (p, d, len, r, depth) => {
    const nC = depth === 0 ? (kind === 'haitang' ? 4 : 3) : rnd() > 0.4 ? 3 : 2;
    for (let i = 0; i < nC; i++) {
      const a = i / nC * Math.PI * 2 + rr(-0.5, 0.5);
      const tilt = (kind === 'haitang' ? 0.75 : 0.6) + depth * 0.12 + rr(-0.15, 0.15);
      const nd = d.clone().multiplyScalar(Math.cos(tilt)).add(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(Math.sin(tilt))).add(new THREE.Vector3(0, 0.15, 0)).normalize();
      const L = len * rr(0.65, 0.85), R = r * 0.62;
      branch(p, nd, L, R);
      const e = p.clone().addScaledVector(nd, L);
      if (depth < 3) grow(e, nd, L, R, depth + 1); else ends.push(e);
      if (depth >= 2) ends.push(p.clone().addScaledVector(nd, L * 0.5));
    }
  };
  grow(base.clone().addScaledVector(dir0, trunkLen), dir0, H * 0.32, r0 * 0.8, 0);
  const cs = kind === 'haitang' ? 1.0 : 1.25;
  for (const e of ends) cardsAt(leaf, e, kind === 'haitang' ? 7 : 6, cs * (o.leafScale ?? 1), 0.55);
  if (kind === 'haitang') for (const e of ends) if (rnd() > 0.5) cardsAt('leafBroad', e, 2, 0.8, 0.5);
  let top = 0; ends.forEach(e => top = Math.max(top, e.y));
  addCollider(x, z, r0 * 1.3 + 0.1, r0 * 1.3 + 0.1, 0, 0, 3);
  const t = { x, z, kind, top, ends };
  trees.push(t);
  return t;
}
// 松柏：分层枝盘
export function pine(x, z, H = 9) {
  init();
  const base = new THREE.Vector3(x, 0, z);
  branch(base, Y, H * 0.95, H * 0.028);
  for (let l = 0; l < 9; l++) {
    const y = H * (0.3 + l * 0.075); const n = 5; const rl = (1 - l / 9) * H * 0.3 + 0.6;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + l * 0.7 + rr(-0.3, 0.3);
      const d = new THREE.Vector3(Math.cos(a), rr(-0.05, 0.2), Math.sin(a)).normalize();
      const p = new THREE.Vector3(x, y, z); branch(p, d, rl, 0.06);
      for (let k = 1; k <= 3; k++) cardsAt('leafPine', p.clone().addScaledVector(d, rl * k / 3), 3, 1.3, 0.35);
    }
  }
  cardsAt('leafPine', new THREE.Vector3(x, H, z), 6, 1.2, 0.4);
  addCollider(x, z, 0.4, 0.4, 0, 0, 3);
  trees.push({ x, z, kind: 'pine', top: H });
}
// 垂柳
export function willow(x, z, lean = 0.15) {
  init();
  const base = new THREE.Vector3(x, 0, z); const H = rr(6, 7.5);
  const d0 = new THREE.Vector3(lean, 1, rr(-0.1, 0.1)).normalize();
  branch(base, d0, H * 0.55, 0.32);
  const top = base.clone().addScaledVector(d0, H * 0.55);
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + rr(-0.3, 0.3); const d = new THREE.Vector3(Math.cos(a) * 0.8, 0.7, Math.sin(a) * 0.8).normalize();
    const L = rr(1.8, 2.8); branch(top, d, L, 0.13); const e = top.clone().addScaledVector(d, L);
    for (let k = 0; k < 4; k++) { const a2 = a + rr(-1, 1); const d2 = new THREE.Vector3(Math.cos(a2), rr(0, 0.5), Math.sin(a2)).normalize(); const L2 = rr(1, 1.8); branch(e, d2, L2, 0.05); pts.push(e.clone().addScaledVector(d2, L2)); pts.push(e.clone().addScaledVector(d2, L2 * 0.5)); }
  }
  for (const p of pts) {
    for (let i = 0; i < 9; i++) {
      _q.setFromEuler(_e.set(0, rr(0, 6.28), 0)); const s = rr(0.8, 1.3);
      _m.compose(new THREE.Vector3(p.x + rr(-0.6, 0.6), p.y + rr(-0.2, 0.3), p.z + rr(-0.6, 0.6)), _q, _s.set(1, s, 1)); instAdd('willow', _m);
    }
    cardsAt('leafBroad', p, 2, 0.9, 0.4);
  }
  addCollider(x, z, 0.45, 0.45, 0, 0, 3);
  trees.push({ x, z, kind: 'willow', top: H });
}
// 竹林
export function bamboo(x, z, n = 30, R = 3) {
  init(); addCollider(x, z, R * 0.7, R * 0.7, 0, 0, 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * R; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    const h = rr(6, 10); const tilt = new THREE.Vector3(rr(-0.06, 0.06), 1, rr(-0.06, 0.06)).normalize();
    _q.setFromUnitVectors(Y, tilt); _m.compose(new THREE.Vector3(px, 0, pz), _q, _s.set(rr(0.8, 1.2), h, rr(0.8, 1.2))); instAdd('bamboo', _m);
    for (let k = 0; k < 6; k++) { const yy = h * (0.45 + k * 0.1); const p = new THREE.Vector3(px, 0, pz).addScaledVector(tilt, yy); cardsAt('leafBamboo', p, 2, 1.4, 0.45); }
  }
}

// 草丛：6 片弯曲草叶，顶点色由深到浅
function tuftGeo() {
  const pos = [], col = [], idx = [], nor = [];
  const n = 7;
  for (let b = 0; b < n; b++) {
    const a = b / n * Math.PI * 2 + Math.random() * 0.5; const lean = 0.15 + Math.random() * 0.35; const h = 0.28 + Math.random() * 0.32; const w = 0.025;
    const dx = Math.cos(a), dz = Math.sin(a); const px = -dz, pz = dx; const ox = dx * 0.04, oz = dz * 0.04;
    const c0 = new THREE.Color().setHSL(0.21 + Math.random() * 0.06, 0.45, 0.14), c1 = new THREE.Color().setHSL(0.17 + Math.random() * 0.07, 0.5, 0.42 + Math.random() * 0.12);
    const base = pos.length / 3;
    for (let s = 0; s <= 2; s++) {
      const t = s / 2; const ww = w * (1 - t * 0.85); const bend = lean * t * t;
      const cx = ox + dx * bend * h * 2, cz = oz + dz * bend * h * 2, cy = h * t;
      pos.push(cx - px * ww, cy, cz - pz * ww, cx + px * ww, cy, cz + pz * ww);
      const c = c0.clone().lerp(c1, t); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      nor.push(dx * 0.3, 1, dz * 0.3, dx * 0.3, 1, dz * 0.3);
    }
    pos.push(ox + dx * lean * h * 2.4, h * 1.12, oz + dz * lean * h * 2.4); col.push(c1.r, c1.g, c1.b); nor.push(0, 1, 0);
    for (let s = 0; s < 2; s++) { const a0 = base + s * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
    idx.push(base + 4, base + 5, base + 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
  g.setIndex(idx); return g;
}
// 花：5 瓣 + 花心 + 茎（实例色）
function flowerGeo() {
  const pos = [], col = [], idx = [], nor = [];
  const stemH = 0.32;
  // 茎
  pos.push(-0.006, 0, 0, 0.006, 0, 0, -0.006, stemH, 0, 0.006, stemH, 0); for (let i = 0; i < 4; i++) { col.push(0.25, 0.4, 0.15); nor.push(0, 0, 1); } idx.push(0, 1, 2, 1, 3, 2);
  for (let p = 0; p < 5; p++) {
    const a = p / 5 * Math.PI * 2; const b = pos.length / 3;
    const tip = [Math.cos(a) * 0.06, stemH + 0.015, Math.sin(a) * 0.06];
    const l = [Math.cos(a - 0.5) * 0.035, stemH + 0.01, Math.sin(a - 0.5) * 0.035], r = [Math.cos(a + 0.5) * 0.035, stemH + 0.01, Math.sin(a + 0.5) * 0.035];
    pos.push(0, stemH, 0, ...l, ...tip, ...r); for (let i = 0; i < 4; i++) { col.push(1, 1, 1); nor.push(0, 1, 0); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
  g.setIndex(idx); return g;
}
export function grassPatch(test, x0, z0, x1, z1, density, scale = 1) {
  init();
  const n = Math.round((x1 - x0) * (z1 - z0) * density); let c = 0;
  for (let i = 0; i < n; i++) {
    const x = rr(x0, x1), z = rr(z0, z1); if (!test(x, z)) continue;
    _q.setFromEuler(_e.set(0, rr(0, 6.28), 0)); const s = rr(0.6, 1.4) * scale;
    _m.compose(new THREE.Vector3(x, 0, z), _q, _s.set(s, s * rr(0.7, 1.3), s)); instAdd('grass', _m); c++;
  }
  return c;
}
const flowerColors = ['#f3c7d2', '#e6e0f0', '#f6e7a8', '#d9708a', '#ffffff', '#b9a6e0', '#f0a27a'];
export function flowers(test, x0, z0, x1, z1, n, palette = flowerColors) {
  init();
  for (let i = 0; i < n; i++) {
    const x = rr(x0, x1), z = rr(z0, z1); if (!test(x, z)) continue;
    _q.setFromEuler(_e.set(rr(-0.15, 0.15), rr(0, 6.28), rr(-0.15, 0.15))); const s = rr(0.8, 1.5);
    _m.compose(new THREE.Vector3(x, 0, z), _q, _s.set(s, s, s)); instAdd('flower', _m, new THREE.Color(palette[Math.floor(rnd() * palette.length)]).multiplyScalar(rr(0.8, 1.05)));
  }
}
export function shrub(x, z, s = 1) {
  init();
  for (let i = 0; i < 5; i++) cardsAt('leafBroad', new THREE.Vector3(x + rr(-0.5, 0.5) * s, rr(0.35, 0.9) * s, z + rr(-0.5, 0.5) * s), 3, 0.9 * s, 0.3 * s);
}
