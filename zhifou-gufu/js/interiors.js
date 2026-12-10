// 室内陈设：正厅（屏风、主位圈椅、两侧官帽椅、香炉、烛台、宫灯、帷幔、博古架、地衣）
//          正房（书案文房、罗汉床、架子床、博古架、花瓶海棠、香炉、烛台）
import * as THREE from 'three';
import { M } from './materials.js';
import { T, genScroll } from './textures.js';
import { interactives, updaters, world, rr, rnd, labels } from './core.js';
import { fx } from './fxbus.js';

export const flames = []; // {sprite, light, base}
export const censers = []; // 世界坐标，持续出烟

const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);

function table(F, x, z, w, d, h, ry = 0, low = false) {
  const S = F.sub(x, 0, z, ry);
  S.box(w, 0.05, d, M.furn, 0, h - 0.025, 0, { solid: true, geo: undefined });
  S.box(w - 0.1, 0.07, d - 0.06, M.furn, 0, h - 0.085, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { S.box(0.055, h - 0.05, 0.055, M.furn, sx * (w / 2 - 0.06), (h - 0.05) / 2, sz * (d / 2 - 0.06)); S.box(0.07, 0.04, 0.07, M.furn, sx * (w / 2 - 0.06), 0.02, sz * (d / 2 - 0.06)); }
  // 牙条
  for (const sz of [-1, 1]) S.box(w - 0.14, 0.08, 0.02, M.furn, 0, h - 0.16, sz * (d / 2 - 0.06));
  if (!low) for (const sx of [-1, 1]) S.box(0.03, 0.03, d - 0.12, M.furn, sx * (w / 2 - 0.06), 0.18, 0);
  return S;
}
function quanyi(F, x, z, ry = 0) { // 圈椅
  const S = F.sub(x, 0, z, ry);
  S.box(0.58, 0.05, 0.46, M.furn, 0, 0.5, 0, { solid: true }); S.box(0.5, 0.03, 0.4, M.cushion, 0, 0.535, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.04, 0.5, 0.04, M.furn, sx * 0.26, 0.25, sz * 0.2);
  for (const sx of [-1, 1]) S.box(0.035, 0.45, 0.035, M.furn, sx * 0.26, 0.74, 0.2);
  S.box(0.3, 0.6, 0.025, M.furn, 0, 0.82, -0.22, { rx: -0.12 });
  for (const sx of [-1, 1]) S.box(0.035, 0.48, 0.035, M.furn, sx * 0.26, 0.76, -0.2);
  const arc = new THREE.TorusGeometry(0.3, 0.022, 6, 30, Math.PI * 1.15); arc.rotateX(Math.PI / 2); arc.rotateY(-Math.PI * 0.075 + Math.PI);
  S.geo(arc, M.furn, 0, 0.98, 0.02);
  S.box(0.5, 0.03, 0.05, M.furn, 0, 0.1, 0.22);
}
function guanmao(F, x, z, ry = 0) { // 官帽椅
  const S = F.sub(x, 0, z, ry);
  S.box(0.56, 0.05, 0.44, M.furn, 0, 0.48, 0, { solid: true }); S.box(0.48, 0.03, 0.38, M.cushion, 0, 0.515, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.04, 0.48, 0.04, M.furn, sx * 0.25, 0.24, sz * 0.19);
  for (const sx of [-1, 1]) { S.box(0.035, 0.62, 0.035, M.furn, sx * 0.25, 0.8, -0.2); S.box(0.03, 0.22, 0.03, M.furn, sx * 0.25, 0.6, 0.19); S.box(0.03, 0.03, 0.4, M.furn, sx * 0.25, 0.72, 0); }
  S.box(0.66, 0.04, 0.05, M.furn, 0, 1.12, -0.2); S.box(0.26, 0.55, 0.025, M.furn, 0, 0.8, -0.21);
}
function screen(F, x, z, w, h, ry = 0) { // 三扇座屏
  const S = F.sub(x, 0, z, ry); const pw = w / 3;
  for (let i = 0; i < 3; i++) {
    const cx = (i - 1) * pw; const hh = i === 1 ? h : h * 0.88;
    const g = new THREE.PlaneGeometry(pw - 0.12, hh - 0.6); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / 3);
    S.geo(g, M.painting, cx, 0.4 + (hh - 0.6) / 2 + 0.1, 0.035); S.geo(g, M.painting, cx, 0.4 + (hh - 0.6) / 2 + 0.1, -0.035, 0, Math.PI, 0);
    S.box(pw, 0.08, 0.08, M.furn, cx, hh - 0.04, 0); S.box(pw, 0.08, 0.08, M.furn, cx, 0.46, 0);
    for (const sx of [-1, 1]) S.box(0.08, hh - 0.4, 0.08, M.furn, cx + sx * (pw / 2 - 0.04), 0.4 + (hh - 0.4) / 2, 0);
    S.box(pw - 0.1, 0.06, 0.06, M.gold, cx, hh + 0.03, 0);
  }
  S.box(w + 0.3, 0.4, 0.55, M.furn, 0, 0.2, 0, { solid: true });
}
function censer(F, x, y, z, scale = 1) { // 三足鼎式香炉
  const S = F.sub(x, y, z, 0);
  const body = lathe([[0, 0.12], [0.2, 0.14], [0.27, 0.25], [0.26, 0.38], [0.22, 0.42], [0.23, 0.45], [0, 0.45]].map(p => [p[0] * scale, p[1] * scale]));
  S.geo(body, M.bronze, 0, 0, 0);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const g = new THREE.CylinderGeometry(0.03 * scale, 0.045 * scale, 0.2 * scale, 8); S.geo(g, M.bronze, Math.cos(a) * 0.16 * scale, 0.1 * scale, Math.sin(a) * 0.16 * scale); }
  for (const s of [-1, 1]) { const h = new THREE.TorusGeometry(0.07 * scale, 0.018 * scale, 6, 12, Math.PI); S.geo(h, M.bronze, s * 0.2 * scale, 0.5 * scale, 0, 0, Math.PI / 2); }
  const lid = lathe([[0, 0.45], [0.22, 0.45], [0.18, 0.52], [0.1, 0.58], [0.05, 0.62], [0.07, 0.68], [0, 0.72]].map(p => [p[0] * scale, p[1] * scale]));
  S.geo(lid, M.patina, 0, 0, 0);
  const p = F.world(x, y + 0.72 * scale, z); censers.push(p);
  // 点击用的隐形球
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.45 * scale, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.copy(F.world(x, y + 0.35 * scale, z)); world.add(hit);
  interactives.push({ obj: hit, onTap: () => { fx.smokeBurst && fx.smokeBurst(p); return '香烟袅袅'; }, kind: 'censer' });
}
function candleStand(F, x, z, h = 1.45, withLight = true) {
  const S = F.sub(x, 0, z, 0);
  S.geo(lathe([[0, 0], [0.22, 0], [0.2, 0.05], [0.06, 0.12], [0.03, 0.2], [0, 0.2]]), M.bronze, 0, 0, 0);
  S.geo(new THREE.CylinderGeometry(0.022, 0.03, h - 0.2, 8), M.bronze, 0, 0.2 + (h - 0.2) / 2, 0);
  S.geo(lathe([[0, 0], [0.16, 0.02], [0.18, 0.06], [0, 0.04]]), M.bronze, 0, h, 0);
  S.geo(new THREE.CylinderGeometry(0.035, 0.04, 0.24, 10), M.candle, 0, h + 0.15, 0);
  S.collide(0, 0, 0.18, 0.18, 0, 0, h);
  addFlame(F.world(x, h + 0.33, z), withLight);
}
export function addFlame(p, withLight = true, size = 0.16) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.flame, color: '#ffd59a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set(size * 0.55, size, 1); sp.position.copy(p); world.add(sp);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: '#ff9a40', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }));
  glow.scale.set(0.9, 0.9, 1); glow.position.copy(p); world.add(glow);
  let light = null;
  if (withLight) { light = new THREE.PointLight('#ffad5a', 6, 9, 1.6); light.position.copy(p).add(new THREE.Vector3(0, 0.1, 0)); world.add(light); }
  const f = { sp, glow, light, base: 6, k: 1, ph: rnd() * 10 };
  flames.push(f);
  updaters.push((dt, t) => {
    const n = 0.85 + Math.sin(t * 13 + f.ph) * 0.06 + Math.sin(t * 23.7 + f.ph * 2) * 0.05 + (Math.random() - 0.5) * 0.06;
    sp.scale.set(size * 0.55 * n, size * (0.9 + n * 0.2), 1); glow.material.opacity = 0.35 * n * f.k + 0.1;
    if (light) light.intensity = f.base * n * f.k;
  });
  return f;
}
function palaceLantern(F, x, y, z) { // 六角宫灯
  const S = F.sub(x, y, z, 0);
  const g = new THREE.CylinderGeometry(0.32, 0.32, 0.6, 6, 1, true);
  const silk = new THREE.MeshStandardMaterial({ color: '#f6e2b8', emissive: '#ffc37a', emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.8 });
  S.geo(g, silk, 0, 0, 0, 0, 0, 0, 1, 1, 1, { cast: false });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; S.box(0.03, 0.66, 0.03, M.furn, Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32); }
  S.geo(new THREE.CylinderGeometry(0.2, 0.38, 0.14, 6), M.furn, 0, 0.37, 0); S.geo(new THREE.CylinderGeometry(0.38, 0.22, 0.12, 6), M.furn, 0, -0.36, 0);
  S.geo(new THREE.CylinderGeometry(0.008, 0.008, 1.6, 4), M.iron, 0, 1.24, 0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; S.geo(new THREE.CylinderGeometry(0.004, 0.02, 0.35, 5), M.curtainRed, Math.cos(a) * 0.38, -0.55, Math.sin(a) * 0.38); }
  return silk;
}
function curtain(F, x, y, z, w, h, ry = 0, mat = M.curtain, valance = true) { // 帷幔：正弦褶皱
  const g = new THREE.PlaneGeometry(w, h, Math.max(4, Math.ceil(w * 12)), 8); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i); const tie = 1 - Math.max(0, 0.35 - Math.abs(py + h * 0.15) / h) * 1.6; p.setX(i, px * tie); p.setZ(i, Math.sin(px * 14) * 0.05 * (2 - tie) + Math.sin(px * 3.1 + py) * 0.02); }
  g.computeVertexNormals();
  F.geo(g, mat, x, y, z, 0, ry, 0, 1, 1, 1, { cast: false });
  if (valance) { const v = new THREE.PlaneGeometry(w + 0.1, 0.35, Math.ceil(w * 8), 2); const q = v.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 6) * 0.04); v.computeVertexNormals();
    F.geo(v, M.curtainRed, x, y + h / 2, z + 0.06, 0, ry, 0, 1, 1, 1, { cast: false }); }
}
// 一开间两侧束起的帷幔 + 横楣
function drapes(F, x, zc, span, h, y) {
  for (const s of [-1, 1]) curtain(F, x, y, zc + s * (span / 2 - 0.45), 0.8, h, Math.PI / 2, M.curtain, false);
  const v = new THREE.PlaneGeometry(span, 0.45, Math.ceil(span * 8), 2); const q = v.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 6) * 0.05 + Math.abs(Math.sin(q.getX(i) * 1.2)) * 0.04); v.computeVertexNormals();
  F.geo(v, M.curtainRed, x, y + h / 2 - 0.1, zc, 0, Math.PI / 2, 0, 1, 1, 1, { cast: false });
}
function vase(F, x, y, z, kind = 0, s = 1) {
  const profiles = [
    [[0, 0], [0.07, 0], [0.09, 0.05], [0.12, 0.16], [0.1, 0.26], [0.04, 0.32], [0.035, 0.4], [0.06, 0.44], [0, 0.44]], // 梅瓶
    [[0, 0], [0.08, 0], [0.12, 0.08], [0.13, 0.16], [0.08, 0.24], [0.05, 0.3], [0.09, 0.36], [0, 0.36]], // 玉壶春
    [[0, 0], [0.09, 0], [0.12, 0.05], [0.12, 0.14], [0.09, 0.18], [0, 0.18]], // 罐
  ];
  F.geo(lathe(profiles[kind % 3].map(p => [p[0] * s, p[1] * s]), 20), kind % 2 ? M.celadon : M.porcelain, x, y, z);
}
function bogujia(F, x, z, ry, w = 1.8, h = 2.2) { // 博古架
  const S = F.sub(x, 0, z, ry); const d = 0.4;
  S.box(w, h, 0.03, M.furn, 0, h / 2, -d / 2 + 0.015, { solid: true });
  for (const sx of [-1, 1]) S.box(0.05, h, d, M.furn, sx * (w / 2 - 0.025), h / 2, 0);
  const shelves = [0.1, 0.62, 1.12, 1.62, h - 0.03];
  shelves.forEach(y => S.box(w, 0.03, d, M.furn, 0, y, 0));
  // 错落隔板
  S.box(0.03, 0.5, d, M.furn, -0.2, 0.37, 0); S.box(0.03, 0.5, d, M.furn, 0.35, 0.87, 0); S.box(0.03, 0.5, d, M.furn, -0.45, 1.37, 0); S.box(0.03, 0.4, d, M.furn, 0.1, 1.85, 0);
  S.box(0.5, 0.03, d, M.furn, 0.6, 0.38, 0); S.box(0.4, 0.03, d, M.furn, -0.6, 1.9, 0);
  vase(S, -0.55, 0.12, 0, 0, 1); vase(S, 0.15, 0.64, 0, 1, 1); vase(S, 0.65, 0.12, 0, 2, 1.2); vase(S, -0.7, 1.14, 0, 2, 0.9); vase(S, 0.6, 1.64, 0, 0, 0.8);
  for (let i = 0; i < 5; i++) S.box(0.22, 0.04, 0.3, i % 2 ? M.white : M.cushion, -0.4, 0.66 + i * 0.045, 0, { ry: rr(-0.1, 0.1) }); // 书函
  S.box(0.3, 0.2, 0.2, M.bronze, 0.3, 1.24, 0);
  S.geo(new THREE.SphereGeometry(0.1, 12, 8), M.celadon, -0.1, 1.74, 0);
}
function bookcase(F, x, z, ry, w = 1.2, h = 2.0) {
  const S = F.sub(x, 0, z, ry); const d = 0.4;
  S.box(w, h, d, M.furn, 0, h / 2, 0, { solid: true, geo: undefined });
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) S.box(0.1, 0.28, 0.25, pickBook(i + r), -w / 2 + 0.12 + i * 0.12, 0.3 + r * 0.46, d / 2 + 0.01);
}
const bookMats = () => [M.white, M.cushion, M.paper, M.celadon];
function pickBook(i) { return bookMats()[i % 4]; }

// ============ 正厅 ============
export function furnishTing(info) {
  const F = info.F.sub(0, info.platH, 0, 0); const { w, d, fz } = info;
  const bz = -d / 2;
  screen(F, 0, bz + 2.0, 4.6, 3.2);
  table(F, 0, bz + 2.9, 1.0, 0.6, 0.82); quanyi(F, -0.9, bz + 2.9, 0); quanyi(F, 0.9, bz + 2.9, 0);
  vase(F, 0.25, 0.82, bz + 2.9, 1, 1.1);
  // 地衣
  const cg = new THREE.PlaneGeometry(5.5, 6); F.geo(cg, M.carpet, 0, 0.015, bz + 6.2, -Math.PI / 2, 0, 0, 1, 1, 1, { cast: false });
  // 两侧官帽椅 + 茶几
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = bz + 4.3 + i * 1.5; guanmao(F, s * 3.4, z, -s * Math.PI / 2);
    if (i < 2) table(F, s * 3.4, z + 0.75, 0.45, 0.45, 0.6);
  }
  // 香炉（案上）
  table(F, 0, bz + 5.0, 1.2, 0.6, 0.78); censer(F, 0, 0.78, bz + 5.0, 0.9);
  // 烛台
  candleStand(F, -2.6, bz + 3.0, 1.5, true); candleStand(F, 2.6, bz + 3.0, 1.5, false);
  // 宫灯
  const yL = info.colTop - info.platH - 0.4;
  palaceLantern(F, -3.2, yL - 1.0, bz + 4.6); palaceLantern(F, 3.2, yL - 1.0, bz + 4.6);
  // 帷幔（边间）
  const xs = info.xs;
  for (const i of [1, xs.length - 2]) drapes(F, xs[i], bz + (fz - bz) * 0.5, (fz - bz) * 0.9, info.colH - 0.7, info.colH / 2 + 0.25);
  // 博古架
  bogujia(F, -w / 2 + 0.45, bz + (fz - bz) * 0.35, Math.PI / 2); bogujia(F, w / 2 - 0.45, bz + (fz - bz) * 0.35, -Math.PI / 2);
  bookcase(F, -w / 2 + 0.45, bz + (fz - bz) * 0.68, Math.PI / 2); bookcase(F, w / 2 - 0.45, bz + (fz - bz) * 0.68, -Math.PI / 2);
  // 盆景
  for (const s of [-1, 1]) { F.geo(lathe([[0, 0], [0.25, 0], [0.32, 0.3], [0.34, 0.34], [0, 0.34]]), M.celadon, s * 4.6, 0, bz + 1.0); }
  // 室内补光（暖）
  const L = new THREE.PointLight('#ffd7a0', 10, 16, 1.4); L.position.copy(F.world(0, 3.4, bz + 4.5)); world.add(L);
  info.fill = L;
}

// ============ 正房 ============
export function furnishFang(info) {
  const F = info.F.sub(0, info.platH, 0, 0); const { w, d, fz } = info;
  const bz = -d / 2;
  // 书案（西次间）
  const dx = -6.2, dz = bz + 3.4;
  table(F, dx, dz, 2.3, 0.85, 0.84); quanyi(F, dx, dz - 0.85, 0);
  const T0 = F.sub(dx, 0.84, dz, 0);
  T0.geo(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 16, 1, true), M.porcelain, 0.85, 0.1, -0.2);
  T0.geo(new THREE.CircleGeometry(0.08, 16), M.dark, 0.85, 0.19, -0.2, -Math.PI / 2);
  for (let i = 0; i < 6; i++) T0.geo(new THREE.CylinderGeometry(0.008, 0.006, 0.34, 6), M.fir, 0.85 + rr(-0.04, 0.04), 0.27, -0.2 + rr(-0.04, 0.04), rr(-0.15, 0.15), 0, rr(-0.15, 0.15));
  // 笔架（山形）
  { const s = new THREE.Shape(); s.moveTo(-0.18, 0); s.lineTo(0.18, 0); s.lineTo(0.16, 0.05); s.lineTo(0.1, 0.03); s.lineTo(0.06, 0.08); s.lineTo(0, 0.04); s.lineTo(-0.06, 0.1); s.lineTo(-0.1, 0.03); s.lineTo(-0.16, 0.06); s.closePath();
    T0.geo(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), M.bronze, 0.4, 0, -0.3);
    for (const xx of [0.3, 0.42]) T0.geo(new THREE.CylinderGeometry(0.007, 0.004, 0.3, 6).rotateZ(Math.PI / 2), M.fir, xx - 0.05, 0.08, -0.28); }
  T0.box(0.22, 0.04, 0.3, M.ink, -0.75, 0.02, -0.1); T0.box(0.16, 0.01, 0.2, M.dark, -0.75, 0.045, -0.12);
  T0.box(0.03, 0.02, 0.12, M.ink, -0.55, 0.01, -0.12); // 墨锭
  // 摊开的宣纸 + 镇纸（点击出诗句）
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshStandardMaterial({ map: genScroll('知否知否|应是绿肥红瘦'), roughness: 0.9 }));
  paper.rotation.x = -Math.PI / 2; paper.rotation.z = F.ry; paper.position.copy(T0.world(0.0, 0.006, 0.05)); paper.receiveShadow = true; world.add(paper);
  T0.box(0.5, 0.025, 0.035, M.patina, 0, 0.018, -0.15); T0.box(0.5, 0.025, 0.035, M.patina, 0, 0.018, 0.25);
  interactives.push({ obj: paper, onTap: () => '「知否，知否，应是绿肥红瘦」 —— 李清照《如梦令》', kind: 'scroll' });
  // 画缸 + 卷轴
  F.geo(lathe([[0, 0], [0.22, 0], [0.26, 0.4], [0.24, 0.44], [0, 0.44]]), M.porcelain, dx - 1.5, 0, dz + 0.2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; const cyl = new THREE.CylinderGeometry(0.035, 0.035, 0.7, 10); F.geo(cyl, M.paper, dx - 1.5 + Math.cos(a) * 0.09, 0.55, dz + 0.2 + Math.sin(a) * 0.09, rr(-0.2, 0.2), 0, rr(-0.2, 0.2)); }
  // 挂轴（墙上）
  { const sg = new THREE.PlaneGeometry(0.9, 2.0); const tex = genScroll('只恐双溪舴艋舟|载不动许多愁'); F.geo(sg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), dx, 2.2, bz + 0.22); F.box(1.0, 0.05, 0.05, M.furn, dx, 3.22, bz + 0.24); F.box(1.0, 0.04, 0.04, M.furn, dx, 1.18, bz + 0.24); }
  // 罗汉床（东次间）
  const lx = 5.5, lz = bz + 2.0;
  { const S = F.sub(lx, 0, lz, 0); S.box(2.2, 0.45, 1.1, M.furn, 0, 0.225, 0, { solid: true }); S.box(2.1, 0.08, 1.0, M.cushion, 0, 0.49, 0);
    S.box(2.2, 0.55, 0.06, M.furn, 0, 0.72, -0.52); for (const s of [-1, 1]) S.box(0.06, 0.4, 1.1, M.furn, s * 1.07, 0.65, 0);
    S.box(0.8, 0.05, 0.55, M.furn, 0, 0.8, 0.05); for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.04, 0.25, 0.04, M.furn, sx * 0.35, 0.655, 0.05 + sz * 0.23);
    vase(S, 0.2, 0.83, 0.05, 2, 0.8); S.box(0.5, 0.12, 0.25, M.white, -0.7, 0.6, -0.35); S.box(0.5, 0.12, 0.25, M.white, 0.7, 0.6, -0.35); }
  // 架子床（东梢间）
  const bx = w / 2 - 1.5, bzz = bz + 1.4;
  { const S = F.sub(bx, 0, bzz, 0); S.box(2.2, 0.5, 1.7, M.furn, 0, 0.25, 0, { solid: true }); S.box(2.1, 0.12, 1.6, M.white, 0, 0.56, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.07, 2.2, 0.07, M.furn, sx * 1.08, 1.1, sz * 0.83);
    S.box(2.3, 0.18, 1.8, M.furn, 0, 2.25, 0);
    curtain(S, 0, 1.4, 0.88, 2.1, 1.6, 0, M.curtainRed); curtain(S, -1.12, 1.4, 0, 1.6, 1.6, Math.PI / 2, M.curtainRed);
    S.box(0.6, 0.18, 0.4, M.cushion, -0.6, 0.71, -0.5); }
  // 中间：香炉 + 烛台 + 花瓶海棠
  table(F, 0, bz + 1.6, 1.6, 0.5, 0.86); censer(F, 0, 0.86, bz + 1.6, 0.7);
  vase(F, -0.55, 0.86, bz + 1.6, 0, 1.1);
  { const vp = F.world(-0.55, 0.86 + 0.48, bz + 1.6); for (let i = 0; i < 4; i++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.6, 5), M.bark); br.position.copy(vp).add(new THREE.Vector3(rr(-0.1, 0.1), 0.25, rr(-0.1, 0.1))); br.rotation.set(rr(-0.4, 0.4), 0, rr(-0.4, 0.4)); world.add(br);
      for (let k = 0; k < 6; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshStandardMaterial({ color: '#f3b8c4', roughness: 0.6 })); f.position.copy(br.position).add(new THREE.Vector3(rr(-0.15, 0.15), rr(0, 0.32), rr(-0.15, 0.15))); world.add(f); } } }
  candleStand(F, -1.6, bz + 1.6, 1.35, true); candleStand(F, 1.6, bz + 1.6, 1.35, false);
  // 地衣 + 宫灯 + 博古架 + 书架
  F.geo(new THREE.PlaneGeometry(4, 4), M.carpet, 0, 0.015, bz + 5, -Math.PI / 2, 0, 0, 1, 1, 1, { cast: false });
  palaceLantern(F, 0, info.colTop - info.platH - 1.2, bz + 4.5);
  bogujia(F, -w / 2 + 0.45, bz + (fz - bz) * 0.45, Math.PI / 2, 2.2, 2.4);
  bookcase(F, -3.5, bz + 0.45, 0, 1.4, 2.2);
  for (const i of [2, info.xs.length - 3]) drapes(F, info.xs[i], bz + (fz - bz) * 0.5, (fz - bz) * 0.9, info.colH - 0.7, info.colH / 2 + 0.25);
  // 绣墩
  for (const [x, z] of [[1.2, bz + 4.4], [-1.2, bz + 4.4]]) F.geo(lathe([[0, 0], [0.18, 0], [0.22, 0.2], [0.18, 0.44], [0, 0.44]], 16), M.celadon, x, 0, z);
  const L = new THREE.PointLight('#ffd7a0', 10, 18, 1.4); L.position.copy(F.world(0, 3.3, bz + 4)); world.add(L);
  info.fill = L;
}
