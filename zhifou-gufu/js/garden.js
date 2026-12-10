// 后花园：曲岸池塘（反射水面）、驳岸湖石、荷叶荷花、锦鲤、石拱桥、六角亭、水榭、太湖石假山、汀步
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { M } from './materials.js';
import { T } from './textures.js';
import { Frame, batch, boxGeo, cylGeo, instancer, instAdd, interactives, updaters, labels, world, rr, rnd, addCollider } from './core.js';
import { roof } from './roofs.js';
import { vnoise } from './noise.js';
import { lantern } from './buildings.js';

export const POND = { cx: 3, cz: -46, sx: 1.3, sz: 0.78 };
const pr = (a) => 10 + 1.6 * Math.sin(3 * a + 0.5) + 0.9 * Math.cos(5 * a) + 0.5 * Math.sin(7 * a + 1.3);
export function pondPoly(n = 96, grow = 0) {
  const pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const r = pr(a) + grow; pts.push([POND.cx + Math.cos(a) * r * POND.sx, POND.cz + Math.sin(a) * r * POND.sz]); } return pts;
}
export function inPond(x, z, grow = 0) {
  const dx = (x - POND.cx) / POND.sx, dz = (z - POND.cz) / POND.sz; const a = Math.atan2(dz, dx); return Math.hypot(dx, dz) < pr(a) + grow;
}
// 某条竖线 x 与池岸的交点范围
function pondSpanAtX(x) { let zmin = 1e9, zmax = -1e9; for (let z = POND.cz - 15; z < POND.cz + 15; z += 0.05) if (inPond(x, z)) { zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); } return [zmin, zmax]; }

// 太湖石：噪声扰动 + 拉伸
function taihuGeo(seed, sx = 1, sy = 1.6, sz = 1) {
  const g = new THREE.IcosahedronGeometry(1, 4); const p = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = vnoise(v.x * 2 + seed, v.y * 2, seed) * 0.5 + vnoise(v.y * 4 + seed, v.z * 4, seed + 1) * 0.25 + vnoise(v.z * 7, v.x * 7 + seed, seed + 2) * 0.15;
    const pit = Math.max(0, vnoise(v.x * 5 + seed, v.z * 5 + v.y * 3, seed + 3) - 0.68) * 1.6;
    const r = 0.65 + n * 0.7 - pit;
    p.setXYZ(i, v.x * r * sx, v.y * r * sy, v.z * r * sz);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3);
  return g;
}
export function rockery(x, z, s = 1, n = 7, solid = true) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28, r = rr(0, 1.4) * s; const h = i === 0 ? 1.8 * s : rr(0.6, 1.3) * s;
    const g = taihuGeo(rnd() * 100, rr(0.6, 1.1), h > 1.4 ? 1.9 : rr(0.9, 1.5), rr(0.6, 1.1));
    const px = x + Math.cos(a) * r * (i ? 1 : 0), pz = z + Math.sin(a) * r * (i ? 1 : 0);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(px, h * 0.55, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.2, 0.2), rr(0, 6), rr(-0.2, 0.2))), new THREE.Vector3(h * 0.7, h * 0.6, h * 0.7));
    batch.add(g, M.rock, m);
  }
  if (solid) addCollider(x, z, 1.6 * s, 1.6 * s, 0, 0, 3 * s);
}

export let water = null;
export function buildGarden(scene, sunDir) {
  // ---- 池底、驳岸 ----
  const poly = pondPoly(96);
  const shape = new THREE.Shape(); poly.forEach(([x, z], i) => i ? shape.lineTo(x, -z) : shape.moveTo(x, -z));
  const bottom = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: '#2b3326', roughness: 1 }));
  bottom.rotation.x = -Math.PI / 2; bottom.position.y = -1.0; world.add(bottom);
  // 斜坡驳岸（土 + 石）
  { const pos = [], uv = [], idx = []; const P2 = pondPoly(96, 0.9);
    for (let i = 0; i < 96; i++) { const [x0, z0] = poly[i], [x1, z1] = P2[i]; pos.push(x0, -1.0, z0, x1, 0.02, z1); uv.push(i * 0.5, 0, i * 0.5, 1); }
    for (let i = 0; i < 96; i++) { const a = i * 2, b = ((i + 1) % 96) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const bank = new THREE.Mesh(g, M.soil); bank.material.side = THREE.DoubleSide; bank.receiveShadow = true; world.add(bank); }
  // 驳岸湖石
  for (let i = 0; i < 96; i += 1) {
    if (rnd() < 0.25) continue;
    const [x, z] = pondPoly(96, rr(0.1, 0.6))[i]; const s = rr(0.35, 0.8);
    const g = taihuGeo(i * 3.1, rr(0.9, 1.3), rr(0.5, 0.8), rr(0.9, 1.3));
    batch.add(g, M.rock, new THREE.Matrix4().compose(new THREE.Vector3(x, s * 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rr(0, 6), 0)), new THREE.Vector3(s, s, s)));
  }
  // ---- 水面（实时反射）----
  T.waterN.wrapS = T.waterN.wrapT = THREE.RepeatWrapping;
  water = new Water(new THREE.ShapeGeometry(shape, 24), {
    textureWidth: 1024, textureHeight: 1024, waterNormals: T.waterN, sunDirection: sunDir.clone(), sunColor: 0xfff1d6, waterColor: 0x1d3a33, distortionScale: 1.6, fog: true, alpha: 0.9,
  });
  water.material.transparent = true;
  water.material.uniforms.size.value = 6;
  water.rotation.x = -Math.PI / 2; water.position.y = -0.3; water.userData.noAO = true; water.receiveShadow = true;
  // 倒影里省掉细碎物件（草、瓦当、滴水、椽、斗拱等），只保留大形
  const ob = water.onBeforeRender; const skip = new Set(['grass', 'flower', 'dishui', 'wadang', 'rafter', 'rafterSq', 'beast', 'dougong', 'stud', 'bamboo']);
  let hidden = null;
  water.onBeforeRender = function (renderer, scene, camera) {
    if (!hidden) { hidden = []; scene.traverse(o => { if (skip.has(o.name) || o.isPoints || o.isSprite) hidden.push(o); }); }
    const vis = hidden.map(o => o.visible); hidden.forEach(o => o.visible = false);
    ob.call(this, renderer, scene, camera);
    hidden.forEach((o, i) => o.visible = vis[i]);
  };
  world.add(water);
  updaters.push((dt) => { water.material.uniforms.time.value += dt * 0.35; });

  // ---- 荷叶 / 荷花 ----
  const pad = new THREE.CircleGeometry(0.55, 20, 0.25, Math.PI * 2 - 0.5); pad.rotateX(-Math.PI / 2);
  instancer('lotusPad', pad, M.lotusLeaf, { cast: false });
  const raised = new THREE.LatheGeometry([[0, 0], [0.2, 0.05], [0.45, 0.18], [0.6, 0.3]].map(p => new THREE.Vector2(p[0], p[1])), 18);
  instancer('lotusUp', raised, M.lotusLeaf);
  const stem = new THREE.CylinderGeometry(0.015, 0.02, 1, 5); stem.translate(0, 0.5, 0);
  instancer('lotusStem', stem, new THREE.MeshStandardMaterial({ color: '#4c6a2e', roughness: 0.8 }));
  // 花瓣：一片片
  const petal = new THREE.SphereGeometry(0.1, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2); petal.scale(0.55, 1.6, 0.3); petal.translate(0, 0.08, 0.04);
  instancer('lotusPetal', petal, new THREE.MeshStandardMaterial({ color: '#f2b6c4', roughness: 0.5, side: THREE.DoubleSide, emissive: '#3a1018', emissiveIntensity: 0.2 }));
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
  let placed = 0;
  for (let i = 0; i < 400 && placed < 120; i++) {
    const x = rr(POND.cx - 2, POND.cx + 15), z = rr(POND.cz - 9, POND.cz + 9);
    if (!inPond(x, z, -1.2) || Math.abs(x - (-4)) < 3) continue; placed++;
    const s = rr(0.6, 1.3);
    if (rnd() < 0.78) { _m.compose(new THREE.Vector3(x, -0.27, z), _q.setFromEuler(_e.set(0, rr(0, 6.28), 0)), _s.set(s, s, s)); instAdd('lotusPad', _m); }
    else {
      const h = rr(0.5, 1.1);
      _m.compose(new THREE.Vector3(x, -0.3, z), _q.identity(), _s.set(1, h, 1)); instAdd('lotusStem', _m);
      _m.compose(new THREE.Vector3(x, -0.3 + h, z), _q.setFromEuler(_e.set(rr(-0.3, 0.3), rr(0, 6), rr(-0.3, 0.3))), _s.set(s, s, s)); instAdd('lotusUp', _m);
    }
  }
  const blooms = [];
  for (let i = 0; i < 18; i++) {
    let x, z; do { x = rr(POND.cx, POND.cx + 14); z = rr(POND.cz - 7, POND.cz + 7); } while (!inPond(x, z, -1.5) || Math.abs(x + 4) < 3);
    const h = rr(0.4, 0.9); _m.compose(new THREE.Vector3(x, -0.3, z), _q.identity(), _s.set(1, h, 1)); instAdd('lotusStem', _m);
    const c = new THREE.Vector3(x, -0.3 + h, z); blooms.push(c);
    for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2 + ring * 0.4; _q.setFromEuler(_e.set(ring ? 0.55 : 0.25, a, 0, 'YXZ'));
      _m.compose(c, _q, _s.set(1 - ring * 0.2, 1 - ring * 0.15, 1)); instAdd('lotusPetal', _m);
    }
  }
  // ---- 锦鲤 ----
  const fishGeo = (() => { const g = new THREE.SphereGeometry(0.1, 10, 6); g.scale(0.7, 0.5, 2.2); const t = new THREE.ConeGeometry(0.08, 0.18, 4); t.rotateX(-Math.PI / 2); t.translate(0, 0, -0.27); return [g, t]; })();
  const fishMats = [new THREE.MeshStandardMaterial({ color: '#e8742c', roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: '#f1ece2', roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: '#d9442a', roughness: 0.4 })];
  const fish = [];
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group(); const mat = fishMats[i % 3];
    g.add(new THREE.Mesh(fishGeo[0], mat)); const tail = new THREE.Mesh(fishGeo[1], mat); g.add(tail);
    g.scale.setScalar(rr(1.1, 1.8)); world.add(g);
    fish.push({ g, tail, a: rnd() * 6.28, r: rr(2.5, 7), sp: rr(0.12, 0.3) * (rnd() > 0.5 ? 1 : -1), cx: POND.cx + rr(-3, 6), cz: POND.cz + rr(-2, 2), ph: rnd() * 6 });
  }
  updaters.push((dt, t) => {
    for (const f of fish) {
      f.a += f.sp * dt; const x = f.cx + Math.cos(f.a) * f.r * 1.2, z = f.cz + Math.sin(f.a) * f.r * 0.6;
      f.g.position.set(x, -0.5 + Math.sin(t + f.ph) * 0.05, z);
      const dx = -Math.sin(f.a) * f.sp * 1.2, dz = Math.cos(f.a) * f.sp * 0.6; f.g.rotation.y = Math.atan2(dx, dz);
      f.tail.rotation.y = Math.sin(t * 8 + f.ph) * 0.4;
    }
  });

  // ---- 石拱桥 ----
  const BX = -4; const [z0, z1] = pondSpanAtX(BX); const L = (z1 - z0) + 3.2, Hb = 2.3, BW = 2.6, BZ = (z0 + z1) / 2;
  { const F = new Frame(BX, 0, BZ, Math.PI / 2); // 局部 x 沿桥
    const deck = (u) => Math.sin(Math.PI * (u / L + 0.5)) * Hb; // u∈[-L/2,L/2]
    const s = new THREE.Shape(); const N = 40;
    s.moveTo(-L / 2, -1.0); s.lineTo(-L / 2, 0.15);
    for (let i = 0; i <= N; i++) { const u = -L / 2 + i * L / N; s.lineTo(u, deck(u) + 0.15); }
    s.lineTo(L / 2, -1.0);
    const ar = L * 0.3, ay = Hb - 0.25; const h = new THREE.Path(); h.moveTo(ar, -0.95); h.lineTo(ar, -0.25); h.absellipse(0, -0.25, ar, ay, 0, Math.PI, false); h.lineTo(-ar, -0.95); h.lineTo(ar, -0.95); s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth: BW, bevelEnabled: false, curveSegments: 24 }); g.translate(0, 0, -BW / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    F.geo(g, M.stone, 0, 0, 0);
    // 拱券石
    { const ec = new THREE.EllipseCurve(0, -0.25, ar + 0.1, ay + 0.1, 0, Math.PI); const pts = ec.getPoints(40).map(p => new THREE.Vector3(p.x, p.y, 0));
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.13, 6);
      F.geo(tg, M.stoneClean, 0, 0, BW / 2 + 0.02); F.geo(tg, M.stoneClean, 0, 0, -BW / 2 - 0.02); }
    // 栏杆
    for (const side of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 30; i++) { const u = -L / 2 + 0.3 + i * (L - 0.6) / 30; pts.push(new THREE.Vector3(u, deck(u) + 1.05, side * (BW / 2 - 0.1))); }
      F.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.05, 6), M.stoneClean, 0, 0, 0);
      const pts2 = pts.map(p => p.clone().add(new THREE.Vector3(0, -0.6, 0)));
      F.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 60, 0.07, 6), M.stoneClean, 0, 0, 0);
      for (let i = 0; i <= 10; i++) { const u = -L / 2 + 0.3 + i * (L - 0.6) / 10; const y = deck(u) + 0.15; F.box(0.16, 1.15, 0.16, M.stoneClean, u, y + 0.58, side * (BW / 2 - 0.1)); }
      for (let i = 0; i < 40; i++) { const u = -L / 2 + 0.45 + i * (L - 0.9) / 40; F.box(0.05, 0.55, 0.05, M.stoneClean, u, deck(u) + 0.15 + 0.4, side * (BW / 2 - 0.1)); }
      F.collide(0, side * (BW / 2 - 0.1), L / 2, 0.12, 0, 0, 4);
    }
    // 可行走：台阶状碰撞地面
    for (let i = 0; i < 40; i++) { const u = -L / 2 + (i + 0.5) * L / 40; F.collide(u, 0, L / 80 + 0.01, BW / 2 - 0.2, 0, -1, deck(u) + 0.15); }
    labels.push({ text: '石拱桥', pos: F.world(0, Hb + 2.2, 0) });
  }
  // ---- 六角亭 ----
  { const F = new Frame(21, 0, -56, 0); const R = 3.0;
    const base = new THREE.CylinderGeometry(R + 0.9, R + 1.0, 0.7, 6); F.geo(base, M.stone, 0, 0.35, 0, 0, Math.PI / 6); F.collide(0, 0, R + 0.4, R + 0.4, 0, 0, 0.7);
    F.box(2.0, 0.35, 0.8, M.stone, 0, 0.175, R + 1.2, { solid: true }); F.box(2.0, 0.17, 0.8, M.stone, 0, 0.085, R + 1.9, { solid: true });
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2; const x = Math.cos(a) * R, z = Math.sin(a) * R;
      F.geo(cylGeo(0.15, 0.16, 3.3, 12), M.lacquer, x, 0.7 + 1.65, z); F.collide(x, z, 0.18, 0.18, 0, 0, 4);
      const a2 = (i + 0.5) / 6 * Math.PI * 2; const mx = Math.cos(a2) * R * 0.866, mz = Math.sin(a2) * R * 0.866; const ry = -a2 + Math.PI / 2;
      F.box(R, 0.3, 0.14, M.caihua, mx, 0.7 + 3.15, mz, { ry });
      F.box(R, 0.3, 0.05, M.win, mx, 0.7 + 2.8, mz, { ry });
      if (i !== 1) { // 美人靠（朝路一侧留口）
        F.box(R - 0.3, 0.08, 0.38, M.fir, mx * 0.97, 0.7 + 0.46, mz * 0.97, { ry }); F.box(R - 0.3, 0.42, 0.05, M.fir, mx, 0.7 + 0.22, mz, { ry });
        F.box(R - 0.3, 0.05, 0.08, M.firRed, mx * 1.03, 0.7 + 0.92, mz * 1.03, { ry }); F.collide(mx, mz, R / 2, 0.25, ry, 0.7, 1.7);
      }
    }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; F.inst('dougong', Math.cos(a) * R, 0.7 + 3.3, Math.sin(a) * R, 0, Math.PI / 2 - a, 0, 0.55, 0.55, 0.55); }
    roof(F, { type: 'poly', n: 6, R: R + 1.7, H: 3.2, y: 0.7 + 3.3 + 0.8, lift: 1.0, sp: 0.3, beasts: 2, ridgeScale: 0.7 });
    // 石桌石凳
    F.geo(new THREE.CylinderGeometry(0.75, 0.6, 0.12, 24), M.stoneClean, 0, 0.7 + 0.8, 0); F.geo(new THREE.CylinderGeometry(0.2, 0.32, 0.74, 16), M.stoneClean, 0, 0.7 + 0.37, 0);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; F.geo(new THREE.CylinderGeometry(0.22, 0.25, 0.45, 14), M.stoneClean, Math.cos(a) * 1.15, 0.7 + 0.225, Math.sin(a) * 1.15); }
    F.collide(0, 0, 0.7, 0.7, 0, 0.7, 1.5);
    lantern(...F.world(0, 0.7 + 3.0, 0).toArray(), { light: true, cord: 1.6 });
    labels.push({ text: '六角亭', pos: F.world(0, 9.5, 0) });
  }
  return { bridge: { x: BX, z0: BZ - L / 2, z1: BZ + L / 2 } };
}
