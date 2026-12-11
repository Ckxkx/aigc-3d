// 嘉禧居总平面：坐北朝南，+Z 为南（院门），-Z 为北（正房）。单位：米
// 院墙 30×40（x ±15，z -19…21）→ 院门 → 中轴条石甬道 → 庭院（海棠、老槐、竹丛、芭蕉、石桌石凳、太平缸、秋千、鸟笼、猫）→ 正房五间 / 东西厢房 / 游廊
import * as THREE from 'three';
import { M } from './materials.js';
import { Frame, boxGeo, interactives, updaters, world, rr, addCollider } from './core.js';
import { hall, wall, corridor, lantern, textPlate } from './buildings.js';
import { tree, bamboo, shrub, grassPatch, flowers } from './vegetation.js';
import { furnishFang } from './interiors.js';
import { vnoise } from './noise.js';
import { fx } from './fxbus.js';

function paved(w, d, x, z, mat = M.paving, y = 0.02) {
  const g = new THREE.PlaneGeometry(w, d); const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w + x, uv.getY(i) * d - z);
  const F = new Frame(0, 0, 0, 0); F.geo(g, mat, x, y, z, -Math.PI / 2, 0, 0, 1, 1, 1, { cast: false });
}

// 石桌石凳（海棠下）
function stoneSet(x, z) {
  const F = new Frame(x, 0, z, 0);
  F.geo(new THREE.CylinderGeometry(0.62, 0.66, 0.12, 24), M.stoneClean, 0, 0.78, 0);
  F.geo(new THREE.CylinderGeometry(0.2, 0.32, 0.7, 16), M.stoneClean, 0, 0.4, 0);
  F.collide(0, 0, 0.6, 0.6, 0, 0, 0.85);
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + 0.4; const sx = Math.cos(a) * 1.05, sz = Math.sin(a) * 1.05;
    F.geo(new THREE.CylinderGeometry(0.22, 0.24, 0.42, 14), M.stoneClean, sx, 0.21, sz);
    F.collide(sx, sz, 0.22, 0.22, 0, 0, 0.42);
  }
}

// 太平缸（青瓷，盛水）
function jar(x, z) {
  const F = new Frame(x, 0, z, 0);
  F.box(1.4, 0.25, 1.4, M.stone, 0, 0.125, 0, { solid: true });
  F.geo(new THREE.LatheGeometry([[0, 0], [0.55, 0], [0.8, 0.3], [0.88, 0.75], [0.82, 1.0], [0.86, 1.05], [0.78, 1.05], [0.74, 0.95], [0, 0.95]].map(p => new THREE.Vector2(p[0], p[1])), 28), M.celadon, 0, 0.25, 0);
  F.geo(new THREE.CircleGeometry(0.76, 24), new THREE.MeshStandardMaterial({ color: '#1f2c2a', roughness: 0.1, metalness: 0.2 }), 0, 1.1, 0, -Math.PI / 2);
  F.collide(0, 0, 0.8, 0.8, 0, 0, 1.3);
}

// 盆景：青瓷盆 + 小树
function bonsai(x, z) {
  const F = new Frame(x, 0, z, 0);
  F.geo(new THREE.CylinderGeometry(0.42, 0.3, 0.42, 18), M.celadon, 0, 0.21, 0);
  F.collide(0, 0, 0.3, 0.3, 0, 0, 0.42);
  shrub(x, z, 1.1);
}

// 秋千：梁柱、横梁，座板前后轻摆
function swing(x, z) {
  const F = new Frame(x, 0, z, 0);
  for (const s of [-1, 1]) F.box(0.14, 3.0, 0.14, M.lacquer, s * 1.35, 1.5, 0);
  F.box(2.9, 0.16, 0.16, M.lacquer, 0, 2.98, 0);
  const pivot = new THREE.Group(); pivot.position.copy(F.world(0, 2.95, 0)); world.add(pivot);
  const seat = new THREE.Mesh(boxGeo(1.0, 0.07, 0.42), M.fir); seat.position.set(0, -1.9, 0); seat.castShadow = true; pivot.add(seat);
  for (const s of [-1, 1]) { const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.9, 5), M.dark); rope.position.set(s * 0.42, -0.95, 0); pivot.add(rope); }
  updaters.push((dt, t) => { pivot.rotation.x = Math.sin(t * 0.9) * 0.18; });
}

// 鸟笼：竹木细条改为青铜细杆，挂在游廊梁下
function birdcage(x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  const r = 0.2, h = 0.5;
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, h, 4), M.bronze); rod.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.add(rod);
  }
  for (const yy of [h / 2, -h / 2]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 4, 24), M.bronze); ring.rotation.x = Math.PI / 2; ring.position.y = yy; g.add(ring); }
  const top = new THREE.Mesh(new THREE.ConeGeometry(r * 1.2, 0.2, 16), M.bronze); top.position.y = h / 2 + 0.1; g.add(top);
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 4), M.bronze); hook.position.y = h / 2 + 0.4; g.add(hook);
  const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, r * 1.6, 4), M.bronze); perch.rotation.z = Math.PI / 2; perch.position.y = -h * 0.2; g.add(perch);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
}

// 太湖石：噪声扰动的二十面体
function rock(x, z, s, seed) {
  const g = new THREE.IcosahedronGeometry(1, 3); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
    const k = 0.78 + vnoise(px * 1.6 + seed * 7, py * 1.6 + pz * 0.9, 401 + seed) * 0.42;
    p.setXYZ(i, px * k, py * k * 0.85, pz * k);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M.rock); m.position.set(x, s * 0.5, z); m.scale.set(s, s, s); m.rotation.y = rr(0, 6.28);
  m.castShadow = m.receiveShadow = true; world.add(m);
  addCollider(x, z, s * 0.75, s * 0.75, 0, 0, s * 1.2);
}

// 一只在院中溜达的橘白猫（点它会跳一下）
function buildCat() {
  const g = new THREE.Group(); world.add(g);
  const fur = M.catFur, wh = M.catWhite;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), fur); body.scale.set(1, 0.85, 1.9); body.position.y = 0.26; g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), wh); belly.scale.set(1, 0.7, 1.6); belly.position.set(0, 0.21, 0.02); g.add(belly);
  const head = new THREE.Group(); head.position.set(0, 0.4, 0.3); g.add(head);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), fur); hm.scale.set(1.1, 0.95, 1); head.add(hm);
  const muz = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), wh); muz.position.set(0, -0.03, 0.08); head.add(muz);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), fur); e.position.set(s * 0.06, 0.1, 0); e.rotation.z = -s * 0.25; head.add(e);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), M.dark); eye.position.set(s * 0.04, 0.02, 0.095); head.add(eye);
  }
  const legs = [];
  for (const [x, z] of [[-0.08, 0.17], [0.08, 0.17], [-0.08, -0.17], [0.08, -0.17]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.22, 8), wh); l.position.set(x, 0.11, z); g.add(l); legs.push(l); }
  const tail = [];
  for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.032 - i * 0.002, 8, 6), i > 4 ? wh : fur); s.position.set(0, i ? 0.02 : 0.3, i ? -0.05 : -0.3); (i ? tail[i - 1] : g).add(s); tail.push(s); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const st = { p: new THREE.Vector3(-2, 0, 8), target: new THREE.Vector3(3, 0, 10), speed: 0.7, wait: 0, jump: 0 };
  g.position.copy(st.p);
  const pickTarget = () => st.target.set(rr(-9, 9), 0, rr(-4, 15));
  for (const m of [body, hm]) interactives.push({ obj: m, onTap: () => { st.jump = 1; st.wait = 2; return '喵～'; }, kind: 'cat' });
  updaters.push((dt, t) => {
    const d = st.target.clone().sub(st.p); d.y = 0; const dist = d.length();
    let moving = false;
    if (st.wait > 0) st.wait -= dt;
    else if (dist < 0.2) { st.wait = rr(1.5, 6); pickTarget(); }
    else { d.normalize(); st.p.addScaledVector(d, Math.min(dist, st.speed * dt)); const ty = Math.atan2(d.x, d.z); let dy = ty - g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.rotation.y += dy * Math.min(1, dt * 5); moving = true; }
    st.jump = Math.max(0, st.jump - dt * 1.6);
    g.position.set(st.p.x, Math.sin(st.jump * Math.PI) * 0.45, st.p.z);
    legs.forEach((l, i) => l.rotation.x = moving ? Math.sin(t * 9 + (i % 2 === (i < 2 ? 0 : 1) ? 0 : Math.PI)) * 0.5 : 0);
    tail.forEach((s, i) => { s.rotation.x = -0.35 + Math.sin(t * 2 + i * 0.4) * 0.1; s.rotation.y = Math.sin(t * 1.5 + i * 0.5) * 0.25; });
    head.rotation.y = moving ? 0 : Math.sin(t * 0.7) * 0.5;
  });
}

export function buildCompound(progress) {
  // ---------- 地面与铺装 ----------
  progress('营造 · 地面与院墙');
  const gg = new THREE.PlaneGeometry(700, 700); gg.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(gg, M.ground); ground.receiveShadow = true; world.add(ground);
  paved(30, 40, 0, 1);                     // 院内青石板（x ±15，z -19…21，缝里长草）
  paved(14, 40, 0, 41);                    // 门前巷道
  paved(2.4, 26, 0, 7.5, M.stone, 0.045);  // 中轴条石甬道：院门 → 正房台阶

  // ---------- 院墙：白灰墙身 + 青砖墙裙 + 瓦顶；南墙中开院门 ----------
  wall(-15, -19, 15, -19, 4.4);
  wall(-15, -19, -15, 21, 4.4);
  wall(15, -19, 15, 21, 4.4);
  wall(-15, 21, -5.9, 21, 4.4);
  wall(5.9, 21, 15, 21, 4.4);

  // ---------- 院门：三间门屋，暗褐大门、门钉铺首、抱鼓石，匾额「嘉禧居」----------
  progress('营造 · 院门');
  const gate = hall({ x: 0, z: 21, w: 9, d: 5, bays: 3, colH: 4.2, platH: 0.9, k: 0.85, front: 'gate', lift: 0.7, beasts: 3, ridgeScale: 0.85 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshStandardMaterial({ map: textPlate('嘉禧居', '#efe6d0', '#2e2a26'), roughness: 0.55 }));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.7), new THREE.MeshStandardMaterial({ map: textPlate('嘉禧居', '#efe6d0', '#2e2a26'), roughness: 0.55 }));
  plate.position.copy(gate.F.world(0, 4.72, 0.165)); world.add(plate);
  gate.F.box(2.7, 0.8, 0.06, M.lacquer, 0, 4.72, 0.12);
  lantern(-3.2, gate.colTop - 0.95, 23.8, { light: true, cord: 0.4 });
  lantern(3.2, gate.colTop - 0.95, 23.8, { light: true, cord: 0.4 });

  // ---------- 东西厢房（悬山，三间，面向院心）----------
  progress('营造 · 厢房');
  hall({ id: 'xiangW', x: -11.5, z: 0, ry: Math.PI / 2, w: 12, d: 4, bays: 3, colH: 3.8, platH: 0.6, k: 0.7, roofType: 'gable', lift: 0.12, beasts: 0 });
  hall({ id: 'xiangE', x: 11.5, z: 0, ry: -Math.PI / 2, w: 12, d: 4, bays: 3, colH: 3.8, platH: 0.6, k: 0.7, roofType: 'gable', lift: 0.12, beasts: 0 });

  // ---------- 正房（五间，台基 + 踏跺；明间待客、东次间书房、西次间卧房）----------
  progress('营造 · 正房');
  const fang = hall({ id: 'fang', x: 0, z: -12, w: 18, d: 8, bays: 5, colH: 4.6, platH: 1.0, k: 0.9, enter: true, back: 'wall', beasts: 5, lift: 0.95, ridgeScale: 1.1 });
  furnishFang(fang);
  // 游廊：正房东西两端连到厢房北端
  corridor(-10.4, -7.0, -13.4, -7.0);
  corridor(10.4, -7.0, 13.4, -7.0);
  lantern(-4.6, fang.colTop - 0.9, -6.2, { light: true, cord: 0.35 });
  lantern(4.6, fang.colTop - 0.9, -6.2, { light: true, cord: 0.35 });

  // ---------- 庭院：海棠、老槐、竹丛、芭蕉、石桌石凳、太平缸、秋千、鸟笼 ----------
  progress('营造 · 庭院草木');
  const haitang = [tree(-6.8, -2.6, { kind: 'haitang', h: 6.6 }), tree(6.8, -2.6, { kind: 'haitang', h: 6.6 })];
  for (const t of haitang) {
    const hit = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(t.x, t.top - 1.8, t.z); world.add(hit);
    interactives.push({ obj: hit, onTap: () => { fx.petalBurst && fx.petalBurst(hit.position); return '海棠依旧 · 绿肥红瘦'; }, kind: 'haitang' });
  }
  stoneSet(-6.8, 0.6);
  bonsai(-6.2, -5.8); bonsai(6.2, -5.8);
  jar(9.4, 9.6);
  tree(-6.5, 11.5, { h: 9.4 });                        // 老槐
  bamboo(13.4, -12.5, 22, 1.6);                        // 竹丛贴东墙
  shrub(-13.4, 15.8, 1.5); shrub(-12.9, 16.6, 1.2);    // 墙角芭蕉
  shrub(13.2, 14.6, 1.4);
  swing(4.2, 13.5);
  birdcage(-11.6, 2.4, -7.0);                          // 廊下鸟笼
  rock(-10.4, 17.6, 1.1, 1); rock(-8.7, 18.5, 0.7, 2); rock(10.8, 17.4, 1.0, 3);
  buildCat();

  // ---------- 草与花：墙根、石缝 ----------
  grassPatch((x, z) => Math.abs(x) > 13.4 || z < -17.4 || z > 19.4, -14.6, -18.8, 14.6, 20.8, 3.5, 0.8);
  flowers((x, z) => Math.abs(x) > 1.8 && z < 16 && z > -18, -14, -18.5, 14, 16, 300);

  // ---------- 院外：墙根草地、街边树木、竹影 ----------
  grassPatch((x, z) => (Math.abs(x) > 15.4 || z < -19.4) && z < 60 && z > -40 && !(Math.abs(x) < 7.5 && z > 21.4), -30, -40, 30, 60, 1.6, 0.9);
  tree(-19.5, -4, { h: 9 }); tree(19.5, -10, { h: 9.5 }); tree(-20, 14, { h: 8.5 }); tree(20.5, 16, { h: 8 });
  bamboo(-8, -24, 26, 3.2);

  return { haitang, fang };
}
