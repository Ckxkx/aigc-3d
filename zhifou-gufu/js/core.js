// 核心工具：随机数、合批（Batcher）、实例化（Instancer）、局部坐标系（Frame）、碰撞、可交互物体
import * as THREE from 'three';

// ---------- 稳定伪随机 ----------
let _seed = 20181225;
export function reseed(s) { _seed = s; }
export const rnd = () => ((_seed = (_seed * 16807) % 2147483647) / 2147483647);
export const rr = (a, b) => a + (b - a) * rnd();
export const ri = (a, b) => Math.floor(rr(a, b + 1));
export const pick = arr => arr[Math.floor(rnd() * arr.length) % arr.length];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const world = new THREE.Group();
world.name = 'world';

// ---------- 带“米制”UV 的几何体 ----------
// 盒子：每个面的 UV 按真实尺寸展开（1 UV = 1 米 / uvScale），贴图不会被拉伸
export function boxGeo(w, h, d, uvScale = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * dims[f][0] / uvScale, uv.getY(i) * dims[f][1] / uvScale);
  }
  return g;
}
export function cylGeo(rt, rb, h, seg = 16, uvScale = 1, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  const uv = g.attributes.uv; const circ = Math.PI * (rt + rb);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * circ / uvScale, uv.getY(i) * h / uvScale);
  return g;
}

// ---------- 合批：静态几何按材质 + 区块合并为少量网格 ----------
const CELL = 36;
class Batcher {
  constructor() { this.map = new Map(); }
  add(geo, mat, matrix, opts = {}) {
    const e = new THREE.Vector3().setFromMatrixPosition(matrix);
    const cell = opts.noCell ? 'g' : Math.floor(e.x / CELL) + ',' + Math.floor(e.z / CELL);
    const cast = opts.cast !== false, recv = opts.recv !== false;
    const key = mat.uuid + '|' + cell + '|' + cast + recv;
    let b = this.map.get(key);
    if (!b) { b = { mat, cast, recv, list: [], noAO: !!opts.noAO }; this.map.set(key, b); }
    b.list.push([geo, matrix.clone()]);
  }
  build(parent) {
    let meshes = 0;
    for (const b of this.map.values()) {
      const merged = mergeList(b.list);
      const m = new THREE.Mesh(merged, b.mat);
      m.castShadow = b.cast; m.receiveShadow = b.recv; m.matrixAutoUpdate = false;
      if (b.noAO) m.userData.noAO = true;
      parent.add(m); meshes++;
    }
    this.map.clear();
    return meshes;
  }
}
const _nm = new THREE.Matrix3();
function mergeList(list) {
  let nv = 0, ni = 0;
  for (const [g] of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const hasColor = list.some(([g]) => g.attributes.color);
  const col = hasColor ? new Float32Array(nv * 3) : null;
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0; const v = new THREE.Vector3();
  for (const [g, m] of list) {
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, c = g.attributes.color;
    _nm.getNormalMatrix(m);
    const det = m.determinant();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); pos.set([v.x, v.y, v.z], (vo + i) * 3);
      if (n) { v.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize(); nor.set([v.x, v.y, v.z], (vo + i) * 3); }
      if (t) { uv[(vo + i) * 2] = t.getX(i); uv[(vo + i) * 2 + 1] = t.getY(i); }
      if (col) { if (c) col.set([c.getX(i), c.getY(i), c.getZ(i)], (vo + i) * 3); else col.set([1, 1, 1], (vo + i) * 3); }
    }
    if (g.index) {
      const ix = g.index.array;
      if (det < 0) for (let i = 0; i < ix.length; i += 3) { idx[io++] = ix[i] + vo; idx[io++] = ix[i + 2] + vo; idx[io++] = ix[i + 1] + vo; }
      else for (let i = 0; i < ix.length; i++) idx[io++] = ix[i] + vo;
    } else {
      for (let i = 0; i < p.count; i += 3) { if (det < 0) { idx[io++] = vo + i; idx[io++] = vo + i + 2; idx[io++] = vo + i + 1; } else { idx[io++] = vo + i; idx[io++] = vo + i + 1; idx[io++] = vo + i + 2; } }
    }
    vo += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
export { mergeList };
export const batch = new Batcher();

// ---------- 实例化：同一种零件（斗拱、瓦当、柱础……）全府一次绘制 ----------
const instancers = new Map();
export function instancer(name, geo, mat, opts = {}) {
  let it = instancers.get(name);
  if (!it) { it = { geo, mat, mats: [], colors: [], opts }; instancers.set(name, it); }
  return it;
}
export function instAdd(name, matrix, color) {
  const it = instancers.get(name); it.mats.push(matrix.clone()); if (color) it.colors.push(color);
}
export function buildInstancers(parent) {
  const out = {};
  for (const [name, it] of instancers) {
    if (!it.mats.length) continue;
    const m = new THREE.InstancedMesh(it.geo, it.mat, it.mats.length);
    it.mats.forEach((mm, i) => m.setMatrixAt(i, mm));
    if (it.colors.length === it.mats.length) it.colors.forEach((c, i) => m.setColorAt(i, c));
    m.castShadow = it.opts.cast !== false; m.receiveShadow = it.opts.recv !== false;
    if (it.opts.depthMat) m.customDepthMaterial = it.opts.depthMat;
    if (it.opts.noAO) m.userData.noAO = true;
    m.computeBoundingSphere();
    m.name = name; parent.add(m); out[name] = m;
  }
  instancers.clear();
  return out;
}

// ---------- 碰撞体：xz 平面上的旋转矩形（ang = 绕 Y 旋转角），带底/顶高度 ----------
// 世界→局部：lx = dx*c - dz*s ; lz = dx*s + dz*c
export const colliders = [];
export function addCollider(cx, cz, hx, hz, ang, y0, y1, tag) {
  colliders.push({ cx, cz, hx, hz, c: Math.cos(ang), s: Math.sin(ang), y0, y1, tag });
}

// ---------- 可点击彩蛋 ----------
export const interactives = []; // {obj, onTap, hint}
export const updaters = [];     // 每帧调用 (dt, t)
export const labels = [];       // {text, pos:Vector3}

// ---------- 局部坐标系：建筑在自身坐标里建模，自动换算成世界矩阵 ----------
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export class Frame {
  constructor(x = 0, y = 0, z = 0, ry = 0, parent = null) {
    this.m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    if (parent) this.m.premultiply(parent.m);
    this.ry = ry + (parent ? parent.ry : 0);
  }
  sub(x, y, z, ry = 0) { return new Frame(x, y, z, ry, this); }
  mat(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
    return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).premultiply(this.m);
  }
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  // 合批盒子；opts.solid 注册碰撞
  box(w, h, d, mat, x, y, z, opts = {}) {
    const g = opts.geo || boxGeo(w, h, d, opts.uv || 1);
    const m = this.mat(x, y, z, opts.rx || 0, opts.ry || 0, opts.rz || 0);
    batch.add(g, mat, m, opts);
    if (opts.solid) this.collide(x, z, w / 2, d / 2, opts.ry || 0, y - h / 2, y + h / 2, opts.tag);
    return m;
  }
  geo(g, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, opts = {}) {
    batch.add(g, mat, this.mat(x, y, z, rx, ry, rz, sx, sy, sz), opts);
  }
  inst(name, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, color) {
    instAdd(name, this.mat(x, y, z, rx, ry, rz, sx, sy, sz), color);
  }
  collide(x, z, hx, hz, ry, y0, y1, tag) {
    const p = this.world(x, 0, z); const yb = new THREE.Vector3().setFromMatrixPosition(this.m).y;
    addCollider(p.x, p.z, hx, hz, this.ry + ry, y0 + yb, y1 + yb, tag);
  }
  // 真实网格（需要动画/点击的物体）
  mesh(geometry, material, x, y, z, parentObj) {
    const m = new THREE.Mesh(geometry, material);
    m.position.copy(this.world(x, y, z)); m.rotation.y = this.ry;
    m.castShadow = m.receiveShadow = true; (parentObj || world).add(m); return m;
  }
}
