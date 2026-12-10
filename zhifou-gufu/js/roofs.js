// 屋顶：反宇曲面 + 起翘 + 一垄一垄的筒瓦（几何）+ 瓦当 / 滴水 / 檐椽（实例化）+ 正脊 / 鸱吻 / 垂脊 / 脊兽
// 统一用“坡面”描述：每个坡面 = 水平外法线 n，离中心距离 r(t)，半宽 hl(t)，t∈[0,1] 从檐口到脊
import * as THREE from 'three';
import { M } from './materials.js';
import { instancer, instAdd, lerp } from './core.js';

const Y = new THREE.Vector3(0, 1, 0);
let inited = false;
function initInst() {
  if (inited) return; inited = true;
  const wd = new THREE.CylinderGeometry(0.105, 0.105, 0.06, 10);
  instancer('wadang', wd, M.wadang);
  const s = new THREE.Shape(); s.moveTo(-0.14, 0); s.lineTo(0.14, 0); s.quadraticCurveTo(0.13, -0.08, 0, -0.16); s.quadraticCurveTo(-0.13, -0.08, -0.14, 0);
  instancer('dishui', new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false, curveSegments: 3 }), M.tube);
  instancer('rafter', new THREE.CylinderGeometry(0.06, 0.06, 1, 8), M.eave);
  instancer('rafterSq', new THREE.BoxGeometry(0.085, 1, 0.085), M.eave);
  // 脊兽：蹲兽（身体 + 头 + 角）
  const parts = [];
  const add = (g, x, y, z) => { g.translate(x, y, z); parts.push(g); };
  add(new THREE.BoxGeometry(0.11, 0.13, 0.2), 0, 0.065, 0);
  add(new THREE.SphereGeometry(0.075, 8, 6), 0, 0.17, 0.07);
  add(new THREE.ConeGeometry(0.03, 0.09, 5), 0, 0.27, 0.05);
  add(new THREE.BoxGeometry(0.06, 0.05, 0.09), 0, 0.15, 0.15);
  add(new THREE.ConeGeometry(0.04, 0.14, 5).rotateX(-1.1), 0, 0.12, -0.13);
  instancer('beast', mergeSimple(parts), M.ridge);
}
export function mergeSimple(list) {
  const geos = list.map(g => g.index ? g.toNonIndexed() : g);
  let n = 0; geos.forEach(g => n += g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  geos.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
function placeAlong(F, name, p, dir, len, scale = 1) {
  _q.setFromUnitVectors(Y, dir.clone().normalize());
  _m.compose(p, _q, _s.set(scale, len, scale));
  instAdd(name, F.m.clone().multiply(_m));
}

// o: {type:'hip'|'gable'|'poly', W,D,rw | R,n, H, lift, y, sp, thick, beasts, chiwei, rafters, ridgeScale}
export function roof(F, o) {
  initInst();
  const sp = o.sp ?? 0.34, H = o.H, y0 = o.y, lift = o.lift ?? 0.8, P = o.p ?? 1.55, thick = o.thick ?? 0.16;
  const faces = [];
  if (o.type === 'hip') {
    faces.push({ n: [0, 1], r0: o.D, r1: 0.02, h0: o.W, h1: o.rw });
    faces.push({ n: [0, -1], r0: o.D, r1: 0.02, h0: o.W, h1: o.rw });
    faces.push({ n: [1, 0], r0: o.W, r1: o.rw, h0: o.D, h1: 0.02 });
    faces.push({ n: [-1, 0], r0: o.W, r1: o.rw, h0: o.D, h1: 0.02 });
  } else if (o.type === 'gable') {
    faces.push({ n: [0, 1], r0: o.D, r1: 0.02, h0: o.W, h1: o.W, gable: true });
    faces.push({ n: [0, -1], r0: o.D, r1: 0.02, h0: o.W, h1: o.W, gable: true });
  } else {
    for (let i = 0; i < o.n; i++) {
      const a = (i + 0.5) / o.n * Math.PI * 2;
      faces.push({ n: [Math.cos(a), Math.sin(a)], r0: o.R * Math.cos(Math.PI / o.n), r1: 0.02, h0: o.R * Math.sin(Math.PI / o.n), h1: 0.015 });
    }
  }
  const liftK = o.type === 'gable' ? (o.lift ?? 0.12) : lift;
  // 坡面上的点
  const pt = (f, a, t, out = new THREE.Vector3()) => {
    const r = lerp(f.r0, f.r1, t), hl = lerp(f.h0, f.h1, t);
    const c = Math.min(1, Math.abs(a) / Math.max(hl, 1e-4));
    const y = y0 + H * Math.pow(t, P) + liftK * Math.pow(c, 6) * Math.pow(1 - t, 2.2);
    return out.set(f.n[0] * r - f.n[1] * a, y, f.n[1] * r + f.n[0] * a);
  };
  const slope = f => Math.hypot(f.r0 - f.r1, H) * 1.04;

  const top = { p: [], uv: [], i: [] }, under = { p: [], uv: [], i: [] }, fas = { p: [], uv: [], i: [] }, tiles = { p: [], n: [], uv: [], i: [] };
  const v = new THREE.Vector3();
  for (const f of faces) {
    const NT = 16, NA = Math.max(4, Math.min(48, Math.ceil(f.h0 * 2 / 0.6))); const L = slope(f);
    for (const [buf, off, isUnder] of [[top, 0, false], [under, -thick, true]]) {
      const base = buf.p.length / 3;
      for (let j = 0; j <= NT; j++) { const t = j / NT; const hl = lerp(f.h0, f.h1, t);
        for (let i = 0; i <= NA; i++) { const s = i / NA * 2 - 1; const a = s * hl; pt(f, a, t, v); buf.p.push(v.x, v.y + off, v.z);
          buf.uv.push(isUnder ? a / 0.3 : a / (2 * sp), t * L / (isUnder ? 1.0 : 0.9)); } }
      for (let j = 0; j < NT; j++) for (let i = 0; i < NA; i++) {
        const a = base + j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
        // 法线朝上：沿 a 方向 × 沿 t 方向
        if (!isUnder) buf.i.push(a, c, b, b, c, d); else buf.i.push(a, b, c, b, d, c);
      }
    }
    // 连檐（檐口封板）
    { const base = fas.p.length / 3;
      for (let i = 0; i <= NA; i++) { const s = i / NA * 2 - 1; const a = s * f.h0; pt(f, a, 0, v); fas.p.push(v.x, v.y + 0.02, v.z, v.x, v.y - thick - 0.14, v.z); fas.uv.push(a, 0, a, 0.3); }
      for (let i = 0; i < NA; i++) { const a = base + i * 2; fas.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    // 筒瓦垄
    const rt = o.tileR ?? sp * 0.3;
    const nRows = Math.floor(f.h0 * 2 / sp);
    const aStart = -nRows * sp / 2 + sp / 2;
    const fn = new THREE.Vector3(f.n[0], 0, f.n[1]), fv = new THREE.Vector3(-f.n[1], 0, f.n[0]);
    for (let k = 0; k < nRows; k++) {
      const a = aStart + k * sp; const A = Math.abs(a);
      let tmax = 1; if (A > f.h1 + 1e-6) tmax = (f.h0 - A) / (f.h0 - f.h1);
      if (f.gable) tmax = 1;
      if (tmax * L < 0.25) continue;
      const m = Math.max(2, Math.ceil(tmax * L / 0.33));
      const pts = []; for (let i = 0; i <= m; i++) pts.push(pt(f, a, tmax * i / m));
      const base = tiles.p.length / 3; let len = 0;
      for (let i = 0; i <= m; i++) {
        const T = pts[Math.min(m, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
        let up = new THREE.Vector3().crossVectors(T, fv).normalize(); if (up.y < 0) up.negate();
        const side = new THREE.Vector3().crossVectors(up, T).normalize();
        if (i > 0) len += pts[i].distanceTo(pts[i - 1]);
        const c = pts[i].clone().addScaledVector(up, rt * 0.35);
        for (let q = 0; q <= 4; q++) { const th = q / 4 * Math.PI; const cx = Math.cos(th), sy = Math.sin(th);
          tiles.p.push(c.x + (side.x * cx + up.x * sy) * rt, c.y + (side.y * cx + up.y * sy) * rt, c.z + (side.z * cx + up.z * sy) * rt);
          tiles.n.push(side.x * cx + up.x * sy, side.y * cx + up.y * sy, side.z * cx + up.z * sy);
          tiles.uv.push(q / 4, len / 0.99); }
        if (i === 0 && o.wadang !== false) {
          // 瓦当
          _q.setFromUnitVectors(Y, T.clone().negate()); _m.compose(c.clone().addScaledVector(T, -0.02), _q, _s.set(rt / 0.105, 1, rt / 0.105)); instAdd('wadang', F.m.clone().multiply(_m));
        }
      }
      for (let i = 0; i < m; i++) for (let q = 0; q < 4; q++) { const a0 = base + i * 5 + q, b0 = a0 + 1, c0 = a0 + 5, d0 = c0 + 1; tiles.i.push(a0, b0, c0, b0, d0, c0); }
      // 滴水（两垄之间）
      if (o.wadang !== false && k < nRows - 1) {
        const am = a + sp / 2; if (Math.abs(am) < f.h0 - 0.05) {
          const p0 = pt(f, am, 0);
          const ry = Math.atan2(fn.x, fn.z);
          _q.setFromEuler(new THREE.Euler(-0.35, ry, 0, 'YXZ')); _m.compose(p0.add(new THREE.Vector3(0, -0.02, 0)), _q, _s.set(sp / 0.3, 1, 1)); instAdd('dishui', F.m.clone().multiply(_m));
        }
      }
    }
    // 檐椽（含翼角放射椽）
    if (o.rafters !== false) {
      const tIn = Math.min(0.32, 1.6 / L), hlIn = lerp(f.h0, f.h1, tIn);
      for (let a = -f.h0 + 0.15; a <= f.h0 - 0.15; a += 0.3) {
        let p0, p1;
        if (Math.abs(a) < hlIn - 0.25 || f.gable) { p0 = pt(f, a, -0.015); p1 = pt(f, a, tIn); }
        else { p0 = pt(f, a, -0.015); p1 = pt(f, Math.sign(a) * (hlIn - 0.35), tIn); }
        p0.y -= thick + 0.07; p1.y -= thick + 0.07;
        const d = p1.clone().sub(p0); const L2 = d.length();
        placeAlong(F, 'rafter', p0.clone().addScaledVector(d, 0.5), d, L2);
        // 飞椽头
        const q0 = pt(f, a, -0.035); q0.y -= thick * 0.5; const q1 = pt(f, a, 0.05); q1.y -= thick * 0.5; const d2 = q1.clone().sub(q0);
        placeAlong(F, 'rafterSq', q0.clone().addScaledVector(d2, 0.5), d2, d2.length());
      }
    }
    f.pt = pt;
  }
  const mk = (b, withN) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setIndex(b.i);
    if (withN) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); else g.computeVertexNormals();
    return g;
  };
  const gTop = mk(top), gUnder = mk(under), gF = mk(fas), gT = mk(tiles, true);
  // 保证顶面法线朝上
  F.geo(gTop, M.roof, 0, 0, 0); F.geo(gUnder, M.eave, 0, 0, 0, 0, 0, 0, 1, 1, 1, { cast: false }); F.geo(gF, M.firRed, 0, 0, 0);
  F.geo(gT, M.tube, 0, 0, 0);

  const yTop = y0 + H; const rs = o.ridgeScale ?? 1;
  // 正脊
  if (o.type !== 'poly') {
    const half = o.type === 'hip' ? o.rw : o.W;
    const len = half * 2 + 0.3;
    F.box(len, 0.34 * rs, 0.46 * rs, M.ridge, 0, yTop + 0.06 * rs, 0, { uv: 0.5 });
    F.box(len, 0.1 * rs, 0.56 * rs, M.ridge, 0, yTop + 0.26 * rs, 0, { uv: 0.5 });
    F.box(len, 0.22 * rs, 0.4 * rs, M.ridge, 0, yTop + 0.42 * rs, 0, { uv: 0.5 });
    const cg = new THREE.CylinderGeometry(0.17 * rs, 0.17 * rs, len, 10); cg.rotateZ(Math.PI / 2);
    F.geo(cg, M.ridge, 0, yTop + 0.58 * rs, 0);
    if (o.chiwei !== false) for (const s of [-1, 1]) F.geo(chiwei(), M.ridge, s * (half + 0.05), yTop + 0.6 * rs, 0, 0, s > 0 ? Math.PI : 0, 0, rs * 1.25, rs * 1.25, rs * 1.25);
  } else {
    const lg = new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.5, 0.18], [0.3, 0.32], [0.38, 0.55], [0.18, 0.85], [0.22, 1.0], [0.05, 1.35], [0, 1.4]].map(p => new THREE.Vector2(p[0] * rs, p[1] * rs)), 16);
    F.geo(lg, M.ridge, 0, yTop - 0.1, 0);
  }
  // 垂脊 / 戗脊 + 脊兽
  const hips = [];
  if (o.type === 'hip') { for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) hips.push(t => { const w = lerp(o.W, o.rw, t), d = lerp(o.D, 0.02, t); const c = 1; return new THREE.Vector3(sx * w, y0 + H * Math.pow(t, P) + liftK * Math.pow(1 - t, 2.2), sz * d); }); }
  else if (o.type === 'poly') { for (let i = 0; i < o.n; i++) { const a = i / o.n * Math.PI * 2; hips.push(t => { const r = lerp(o.R, 0.02, t); return new THREE.Vector3(Math.cos(a) * r, y0 + H * Math.pow(t, P) + liftK * Math.pow(1 - t, 2.2), Math.sin(a) * r); }); } }
  for (const h of hips) {
    const pts = []; for (let i = 0; i <= 24; i++) pts.push(h(i / 24 * 0.985).add(new THREE.Vector3(0, 0.16 * rs, 0)));
    F.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.15 * rs, 6), M.ridge, 0, 0, 0);
    F.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(0, 9)), 12, 0.2 * rs, 6), M.ridge, 0, -0.06 * rs, 0);
    if (o.beasts) {
      const nb = o.beasts;
      for (let k = 0; k < nb; k++) {
        const t = 0.035 + k * 0.032; const p = h(t), p2 = h(t + 0.01); const d = p.clone().sub(p2); d.y = 0; d.normalize();
        const ry = Math.atan2(d.x, d.z); const s = (k === 0 ? 1.25 : 1) * rs;
        _q.setFromEuler(new THREE.Euler(0, ry, 0)); _m.compose(p.add(new THREE.Vector3(0, 0.3 * rs, 0)), _q, _s.set(s, s, s)); instAdd('beast', F.m.clone().multiply(_m));
      }
    }
  }
  // 悬山：博风板 + 悬鱼
  if (o.type === 'gable' && o.barge !== false) {
    for (const sx of [-1, 1]) {
      const b = { p: [], uv: [], i: [] };
      for (const f of faces) {
        const base = b.p.length / 3;
        for (let i = 0; i <= 12; i++) { const t = i / 12 * 0.99; const p = pt(f, sx * o.W, t); b.p.push(p.x + sx * 0.06, p.y + 0.05, p.z, p.x + sx * 0.06, p.y - 0.34 * rs, p.z); b.uv.push(t * 4, 0, t * 4, 0.3); }
        for (let i = 0; i < 12; i++) { const a = base + i * 2; if (sx > 0) b.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else b.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setIndex(b.i); g.computeVertexNormals();
      F.geo(g, M.firD, 0, 0, 0);
      if (o.xuanyu !== false && rs > 0.5) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.22, -0.4); s.lineTo(0, -0.85); s.lineTo(-0.22, -0.4); s.closePath(); F.geo(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), M.fir, sx * (o.W + 0.1), yTop - 0.1, -0.025, 0, sx > 0 ? Math.PI / 2 : -Math.PI / 2); }
    }
  }
  return { yTop, faces, pt };
}

// 鸱吻（宋式鸱尾）轮廓挤出
let _chiwei = null;
function chiwei() {
  if (_chiwei) return _chiwei;
  const s = new THREE.Shape();
  s.moveTo(-0.05, 0); s.lineTo(0.62, 0); s.quadraticCurveTo(0.7, 0.35, 0.5, 0.6);
  s.quadraticCurveTo(0.3, 0.9, 0.42, 1.25); s.quadraticCurveTo(0.45, 1.5, 0.22, 1.58);
  s.quadraticCurveTo(0.05, 1.55, 0.12, 1.38); s.quadraticCurveTo(0.2, 1.3, 0.12, 1.15);
  s.lineTo(-0.06, 1.12); s.lineTo(0.03, 0.98); s.lineTo(-0.12, 0.9); s.lineTo(-0.01, 0.76); s.lineTo(-0.15, 0.66); s.lineTo(-0.03, 0.52);
  s.lineTo(-0.16, 0.4); s.lineTo(-0.04, 0.28); s.lineTo(-0.12, 0.14); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -0.1);
  _chiwei = g; return g;
}
