// 宁远侯府总平面：坐北朝南，+Z 为南（大门），-Z 为北（后花园）。单位：米
// 街 → 正门 → 前院 → 仪门 → 正厅（穿堂）→ 垂花门 → 正院（正房、东西厢房、抄手游廊、海棠）→ 月洞门 → 后花园
import * as THREE from 'three';
import { M } from './materials.js';
import { Frame, batch, colliders, interactives, updaters, labels, world, rr, rnd, addCollider } from './core.js';
import { hall, halls, wall, moonGate, corridor, chuihuamen, lantern, lion, mkPlaque } from './buildings.js';
import { tree, pine, willow, bamboo, grassPatch, flowers, shrub, trees } from './vegetation.js';
import { buildGarden, inPond, pondPoly, rockery } from './garden.js';
import { furnishTing, furnishFang } from './interiors.js';
import { fx } from './fxbus.js';

function paved(w, d, x, z, mat = M.paving, y = 0.02) {
  const g = new THREE.PlaneGeometry(w, d); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w + x, uv.getY(i) * d - z);
  const F = new Frame(0, 0, 0, 0); F.geo(g, mat, x, y, z, -Math.PI / 2, 0, 0, 1, 1, 1, { cast: false });
}
function free(x, z, m = 0.3) {
  for (const c of colliders) {
    const dx = x - c.cx, dz = z - c.cz; if (Math.abs(dx) > c.hx + c.hz + m + 1 || Math.abs(dz) > c.hx + c.hz + m + 1) continue;
    const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
    if (Math.abs(lx) < c.hx + m && Math.abs(lz) < c.hz + m) return false;
  }
  return true;
}

export function buildCompound(sunDir, progress) {
  // ---------- 地面 ----------
  const gShape = new THREE.Shape(); gShape.moveTo(-700, -700); gShape.lineTo(700, -700); gShape.lineTo(700, 700); gShape.lineTo(-700, 700); gShape.closePath();
  const hole = new THREE.Path(); pondPoly(96, 0.9).forEach(([x, z], i) => i ? hole.lineTo(x, -z) : hole.moveTo(x, -z)); gShape.holes.push(hole);
  const ground = new THREE.Mesh(new THREE.ShapeGeometry(gShape), M.ground); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);

  // ---------- 铺地 ----------
  paved(170, 15, 0, 57);           // 忠宁街
  paved(59, 16.5, 0, 37.2);        // 前院
  paved(59, 26, 0, 16);            // 中院（正厅前后）
  paved(59, 30, 0, -12.5);         // 正院
  // 中轴甬道（条石）
  for (const [z0, z1] of [[29, 45], [3, 28.5], [-9, 2]]) paved(2.6, z1 - z0, 0, (z0 + z1) / 2, M.stone, 0.045);
  paved(28, 2.2, 0, -4.5, M.stone, 0.045);
  progress('营造 · 院墙');
  // ---------- 院墙 ----------
  wall(-30, 48, -12.0, 48); wall(-8.8, 48, -6.5, 48); wall(6.5, 48, 8.8, 48); wall(12.0, 48, 30, 48);
  wall(-30, 48, -30, -64); wall(30, 48, 30, -64); wall(-30, -64, 30, -64);
  wall(-30, 29, -4.5, 29, 3.8); wall(4.5, 29, 30, 29, 3.8);
  wall(-30, 2.8, -2.8, 2.8, 3.8); wall(2.8, 2.8, 30, 2.8, 3.8);
  moonGate(0, -27.5, 5.2, 4.0); wall(-30, -27.5, -2.6, -27.5, 4.0); wall(2.6, -27.5, 30, -27.5, 4.0);
  wall(-85, 66, 85, 66, 3.6); // 街对面
  progress('营造 · 正门');
  // ---------- 1 正门 ----------
  const gate = hall({ id: 'gate', x: 0, z: 48, w: 13, d: 6, bays: 3, colH: 4.6, platH: 1.2, k: 0.9, front: 'gate', lift: 0.8, beasts: 3, label: '宁远侯府 · 正门', ridgeScale: 0.95 });
  mkPlaque(gate.F, 0, gate.colTop - 0.32, 3.25, './assets/plaque.png');
  for (const s of [-1, 1]) hall({ x: s * 10.4, z: 48, w: 3.2, d: 3, bays: 1, colH: 3.2, platH: 0.5, k: 0.5, front: 'gate', roofType: 'gable', lift: 0.1, beasts: 0, ridgeScale: 0.5, over: 1.2 });
  lion(-5.3, 55.2, 0, false); lion(5.3, 55.2, 0, true);
  lantern(-4.3, gate.colTop - 0.95, 51.0, { light: true, cord: 0.4 }); lantern(4.3, gate.colTop - 0.95, 51.0, { light: true, cord: 0.4 });
  for (const s of [-1, 1]) { // 拴马桩 / 上马石
    const F = new Frame(s * 15, 0, 51.5, 0); F.box(0.32, 2.0, 0.32, M.stoneClean, 0, 1.0, 0, { solid: true }); F.geo(new THREE.SphereGeometry(0.22, 12, 8), M.stoneClean, 0, 2.1, 0);
    const G = new Frame(s * 18, 0, 51.5, 0); G.box(1.8, 0.35, 1.0, M.stone, 0, 0.175, 0, { solid: true }); G.box(0.9, 0.35, 1.0, M.stone, -s * 0.45, 0.525, 0, { solid: true });
  }
  progress('营造 · 前院');
  // ---------- 2 前院 ----------
  hall({ x: -21.5, z: 37, ry: Math.PI / 2, w: 12, d: 6, bays: 5, colH: 3.6, platH: 0.6, k: 0.7, roofType: 'gable', lift: 0.12, beasts: 0, label: '外书房' });
  hall({ x: 21.5, z: 37, ry: -Math.PI / 2, w: 12, d: 6, bays: 5, colH: 3.6, platH: 0.6, k: 0.7, roofType: 'gable', lift: 0.12, beasts: 0, label: '客房' });
  pine(-10.5, 41); pine(10.5, 41); pine(-10.5, 33, 8); pine(10.5, 33, 8);
  for (const s of [-1, 1]) { // 太平缸
    const F = new Frame(s * 6.5, 0, 31.6, 0);
    F.geo(new THREE.LatheGeometry([[0, 0], [0.55, 0], [0.8, 0.3], [0.88, 0.75], [0.82, 1.0], [0.86, 1.05], [0.78, 1.05], [0.74, 0.95], [0, 0.95]].map(p => new THREE.Vector2(p[0], p[1])), 28), M.bronze, 0, 0.25, 0);
    F.box(1.4, 0.25, 1.4, M.stone, 0, 0.125, 0, { solid: true }); F.collide(0, 0, 0.8, 0.8, 0, 0, 1.3);
    F.geo(new THREE.CircleGeometry(0.76, 24), new THREE.MeshStandardMaterial({ color: '#1f2c2a', roughness: 0.1, metalness: 0.2 }), 0, 1.1, 0, -Math.PI / 2);
  }
  // ---------- 仪门 ----------
  hall({ x: 0, z: 29, w: 9, d: 4.5, bays: 3, colH: 3.8, platH: 0.8, k: 0.65, front: 'gate', lift: 0.6, beasts: 2, label: '仪门', ridgeScale: 0.7 });
  progress('营造 · 正厅');
  // ---------- 3 正厅（穿堂，可进入）----------
  const ting = hall({ id: 'ting', x: 0, z: 14.5, w: 22, d: 11, bays: 5, colH: 5.0, platH: 1.2, k: 1.0, enter: true, back: 'door', rail: true, beasts: 5, lift: 1.1, label: '正厅', ridgeScale: 1.25 });
  furnishTing(ting);
  lantern(-6.6, ting.colTop - 0.95, 20.0, { light: true, cord: 0.4 }); lantern(6.6, ting.colTop - 0.95, 20.0, { cord: 0.4 });
  for (const s of [-1, 1]) hall({ x: s * 20, z: 15, ry: -s * Math.PI / 2, w: 10, d: 5, bays: 3, colH: 3.4, platH: 0.6, k: 0.6, roofType: 'gable', lift: 0.1, beasts: 0, label: s < 0 ? '西配房' : '东配房' });
  tree(-14, 9, { h: 7 }); tree(14, 9, { h: 7 });
  // ---------- 4 垂花门 ----------
  chuihuamen(0, 2.8);
  lantern(-1.2, 3.35, 4.85, { light: false, cord: 0.25 }); lantern(1.2, 3.35, 4.85, { light: false, cord: 0.25 });
  progress('营造 · 正院');
  // ---------- 5 正院 ----------
  const fang = hall({ id: 'fang', x: 0, z: -17.5, w: 24, d: 11, bays: 7, colH: 4.8, platH: 1.0, k: 0.95, enter: true, back: 'wall', beasts: 5, lift: 1.05, label: '正院 · 正房', ridgeScale: 1.2 });
  furnishFang(fang);
  hall({ x: -18.5, z: -5, ry: Math.PI / 2, w: 11, d: 6.5, bays: 5, colH: 4.0, platH: 0.8, k: 0.75, roofType: 'gable', lift: 0.12, beasts: 0, label: '西厢房' });
  hall({ x: 18.5, z: -5, ry: -Math.PI / 2, w: 11, d: 6.5, bays: 5, colH: 4.0, platH: 0.8, k: 0.75, roofType: 'gable', lift: 0.12, beasts: 0, label: '东厢房' });
  corridor(-3.4, 1.2, -11.2, 1.2); corridor(3.4, 1.2, 11.2, 1.2);
  corridor(-11.2, 1.2, -11.2, -0.6); corridor(11.2, 1.2, 11.2, -0.6);
  lantern(-5.6, fang.colTop - 0.95, -12.0, { light: true, cord: 0.4 }); lantern(5.6, fang.colTop - 0.95, -12.0, { cord: 0.4 });
  // 海棠（绿肥红瘦）+ 花池
  const haitang = [];
  for (const s of [-1, 1]) {
    const F = new Frame(s * 6.5, 0, -5, 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; F.box(0.9, 0.35, 0.22, M.stone, Math.cos(a) * 1.9, 0.175, Math.sin(a) * 1.9, { ry: -a + Math.PI / 2 }); }
    F.geo(new THREE.CircleGeometry(1.85, 24), M.soil, 0, 0.3, 0, -Math.PI / 2); F.collide(0, 0, 1.9, 1.9, 0, 0, 0.36);
    const t = tree(s * 6.5, -5, { kind: 'haitang', h: 7.2 }); haitang.push(t);
    flowers((x, z) => Math.hypot(x - s * 6.5, z + 5) < 1.7 && Math.hypot(x - s * 6.5, z + 5) > 0.5, s * 6.5 - 2, -7, s * 6.5 + 2, -3, 50, ['#f3c7d2', '#ffffff', '#e8a0b4']);
    // 点海棠 → 花瓣迸发
    const hit = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(s * 6.5, t.top - 1.8, -5); world.add(hit);
    interactives.push({ obj: hit, onTap: () => { fx.petalBurst && fx.petalBurst(hit.position); return '海棠依旧 · 绿肥红瘦'; }, kind: 'haitang' });
  }
  // 盆景、石凳
  for (const [x, z] of [[-3, -9.5], [3, -9.5]]) { const F = new Frame(x, 0, z, 0); F.geo(new THREE.CylinderGeometry(0.5, 0.38, 0.55, 20), M.celadon, 0, 0.275, 0); F.collide(0, 0, 0.5, 0.5, 0, 0, 0.6); shrub(x, z, 0.6); }
  progress('营造 · 后花园');
  // ---------- 6 后花园 ----------
  const g = buildGarden(null, sunDir);
  hall({ x: -4, z: -58.8, w: 10, d: 5, bays: 3, colH: 3.4, platH: 0.6, k: 0.6, roofType: 'gable', lift: 0.12, beasts: 0, open: true, label: '临水轩' });
  rockery(-19, -36.5, 1.3, 10); rockery(-15.5, -39.5, 0.8, 5); rockery(23.5, -34, 1.0, 7); rockery(-24, -49, 0.8, 5); rockery(10, -60.5, 0.7, 4);
  willow(-9.5, -35.8, 0.2); willow(14, -36.3, -0.2); willow(-13, -55.5, 0.15); willow(13, -54.5, -0.15);
  bamboo(-24.5, -59, 44, 3.6); bamboo(25.5, -41, 30, 2.6); bamboo(-26, -31, 18, 2);
  const gh = [tree(25, -47, { kind: 'haitang', h: 6.5 }), tree(-25.5, -43, { kind: 'haitang', h: 6.5 })]; haitang.push(...gh);
  tree(8, -61, { h: 8 }); tree(-17, -61.5, { h: 7.5 }); tree(26, -61, { h: 8 });
  // 汀步 / 石径
  const paths = [
    [[0, -28.5], [-1.5, -31], [-3.5, -33.5], [-4, g.bridge.z1 + 0.2]],
    [[1.2, -29.5], [6, -32], [12, -33.5], [18, -36.5], [21.2, -41], [22, -46], [21, -50.5]],
    [[-4, g.bridge.z0 - 0.2], [-4, -54.2]],
    [[-4, -32.5], [-9, -31.5], [-14, -33], [-17.5, -40], [-20, -46], [-17, -52], [-10, -54]],
  ];
  const pathPts = [];
  const slab = new THREE.CylinderGeometry(0.42, 0.45, 0.1, 9); { const p = slab.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const r = 1 + Math.sin(a * 3 + i) * 0.08; p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r * 0.8); } slab.computeVertexNormals(); }
  for (const pl of paths) {
    const curve = new THREE.CatmullRomCurve3(pl.map(([x, z]) => new THREE.Vector3(x, 0, z))); const L = curve.getLength(); const n = Math.max(1, Math.floor(L / 0.85));
    for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n); pathPts.push([p.x, p.z]); if (inPond(p.x, p.z, 0.8)) continue;
      const F = new Frame(p.x + rr(-0.1, 0.1), 0, p.z + rr(-0.1, 0.1), rr(0, 6)); F.geo(slab, M.stone, 0, 0.04, 0, 0, 0, 0, rr(0.9, 1.2), 1, rr(0.9, 1.2)); }
  }
  const nearPath = (x, z, d) => pathPts.some(([px, pz]) => Math.abs(px - x) < d && Math.abs(pz - z) < d);
  progress('营造 · 一草一木');
  // ---------- 草与花 ----------
  const gardenTest = (x, z) => !inPond(x, z, 1.1) && !nearPath(x, z, 0.55) && free(x, z, 0.2);
  grassPatch(gardenTest, -29.5, -63.5, 29.5, -28.2, 9);
  flowers((x, z) => gardenTest(x, z) && (inPond(x, z, 2.6) || Math.abs(x) > 22 || z < -60), -29, -63, 29, -28.5, 900);
  // 院内：墙根、台基根的杂草
  const edgeTest = (x, z) => { if (!free(x, z, 0.12)) return false; return !free(x, z, 0.9) || rnd() < 0.04; };
  grassPatch(edgeTest, -29.5, 29.5, 29.5, 47.6, 3.5, 0.6);
  grassPatch(edgeTest, -29.5, 3.2, 29.5, 28.6, 3.5, 0.6);
  grassPatch(edgeTest, -29.5, -27, 29.5, 2.4, 3.5, 0.6);
  // 墙外：街沿与城郊
  grassPatch((x, z) => (z > 64.5 && z < 65.7) || (z > 48.5 && z < 49.6 && free(x, z, 0.2)), -85, 48.5, 85, 65.8, 6, 0.8);
  grassPatch((x, z) => Math.abs(x) > 30.6 && Math.abs(x) < 36 && z < 48 && z > -70, -36, -70, 36, 48, 2.5);
  grassPatch((x, z) => z < -64.6 && z > -70, -36, -70, 36, -64.4, 2.5);
  // 墙外大树（探进院墙的树冠）
  for (const [x, z] of [[-35, 30], [-36, -10], [-35, -45], [35, 20], [36, -25], [35, -55], [-20, -69], [18, -70], [-40, 60], [40, 58]]) tree(x, z, { h: rr(8, 11), leafScale: 1.2 });
  // 灌木
  for (const [x, z] of [[-28, 44], [28, 44], [-28, 31], [28, 31], [-28, 26], [28, 26], [-28, 5], [28, 5], [-27.8, -25], [27.8, -25], [-8, 46], [8, 46]]) shrub(x, z, 1);

  // ---------- 猫 ----------
  buildCat();
  return { haitang, ground };
}

// 一只在正院里溜达的橘白猫（点它会跳一下）
function buildCat() {
  const g = new THREE.Group(); world.add(g);
  const fur = M.catFur, wh = M.catWhite;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), fur); body.scale.set(1, 0.85, 1.9); body.position.y = 0.26; g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), wh); belly.scale.set(1, 0.7, 1.6); belly.position.set(0, 0.21, 0.02); g.add(belly);
  const head = new THREE.Group(); head.position.set(0, 0.4, 0.3); g.add(head);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), fur); hm.scale.set(1.1, 0.95, 1); head.add(hm);
  const muz = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), wh); muz.position.set(0, -0.03, 0.08); head.add(muz);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), fur); e.position.set(s * 0.06, 0.1, 0); e.rotation.z = -s * 0.25; head.add(e);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), M.dark); eye.position.set(s * 0.04, 0.02, 0.095); head.add(eye); }
  const legs = [];
  for (const [x, z] of [[-0.08, 0.17], [0.08, 0.17], [-0.08, -0.17], [0.08, -0.17]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.22, 8), wh); l.position.set(x, 0.11, z); g.add(l); legs.push(l); }
  const tail = []; let prev = g;
  for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.032 - i * 0.002, 8, 6), i > 4 ? wh : fur); s.position.set(0, i ? 0.02 : 0.3, i ? -0.05 : -0.3); (i ? tail[i - 1] : g).add(s); tail.push(s); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const st = { p: new THREE.Vector3(-2, 0, -2), target: new THREE.Vector3(2, 0, -6), speed: 0.7, wait: 0, jump: 0 };
  g.position.copy(st.p);
  const pickTarget = () => st.target.set(rr(-9, 9), 0, rr(-10, 1.2));
  for (const m of [body, hm]) interactives.push({ obj: m, onTap: () => { st.jump = 1; st.wait = 2; return '喵～'; }, kind: 'cat' });
  updaters.push((dt, t) => {
    const d = st.target.clone().sub(st.p); d.y = 0; const dist = d.length();
    let moving = false;
    if (st.wait > 0) st.wait -= dt;
    else if (dist < 0.2) { st.wait = rr(1.5, 6); pickTarget(); if (Math.hypot(st.target.x - 6.5 * Math.sign(st.target.x), st.target.z + 5) < 2.4) pickTarget(); }
    else { d.normalize(); st.p.addScaledVector(d, Math.min(dist, st.speed * dt)); const ty = Math.atan2(d.x, d.z); let dy = ty - g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.rotation.y += dy * Math.min(1, dt * 5); moving = true; }
    if (Math.hypot(st.p.x - 6.5 * Math.sign(st.p.x || 1), st.p.z + 5) < 2.1) { const a = Math.atan2(st.p.z + 5, st.p.x - 6.5 * Math.sign(st.p.x || 1)); st.p.x = 6.5 * Math.sign(st.p.x || 1) + Math.cos(a) * 2.1; st.p.z = -5 + Math.sin(a) * 2.1; }
    st.jump = Math.max(0, st.jump - dt * 1.6);
    g.position.set(st.p.x, Math.sin(st.jump * Math.PI) * 0.45, st.p.z);
    legs.forEach((l, i) => l.rotation.x = moving ? Math.sin(t * 9 + (i % 2 === (i < 2 ? 0 : 1) ? 0 : Math.PI)) * 0.5 : 0);
    tail.forEach((s, i) => { s.rotation.x = -0.35 + Math.sin(t * 2 + i * 0.4) * 0.1; s.rotation.y = Math.sin(t * 1.5 + i * 0.5) * 0.25; });
    head.rotation.y = moving ? 0 : Math.sin(t * 0.7) * 0.5;
  });
}
