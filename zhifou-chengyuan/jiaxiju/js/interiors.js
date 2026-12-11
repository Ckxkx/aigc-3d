// 嘉禧居正房室内：明间待客（三扇座屏、圈椅一对、香几与香炉、茶几、宫灯）、东次间书房（书案、笔墨纸砚、账册、算盘、书架、挂轴）、西次间卧房（架子床与青灰纱幔、妆奁与铜镜、衣架、绣绷与布老虎）
import * as THREE from 'three';
import { M } from './materials.js';
import { T, genScroll } from './textures.js';
import { interactives, updaters, world, rr, rnd } from './core.js';
import { fx } from './fxbus.js';

export const flames = []; // {sp, glow, light, base, k}
export const censers = []; // 世界坐标，持续出烟

const SHA = new THREE.MeshStandardMaterial({ color: '#cdd8cc', roughness: 0.9, side: THREE.DoubleSide }); // 纱幔：偏青的米白
const MIRROR = new THREE.MeshStandardMaterial({ color: '#d9d5c8', metalness: 1, roughness: 0.08 });

const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);

function table(F, x, z, w, d, h, ry = 0, low = false) {
  const S = F.sub(x, 0, z, ry);
  S.box(w, 0.05, d, M.furn, 0, h - 0.025, 0, { solid: true });
  S.box(w - 0.1, 0.07, d - 0.06, M.furn, 0, h - 0.085, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { S.box(0.055, h - 0.05, 0.055, M.furn, sx * (w / 2 - 0.06), (h - 0.05) / 2, sz * (d / 2 - 0.06)); S.box(0.07, 0.04, 0.07, M.furn, sx * (w / 2 - 0.06), 0.02, sz * (d / 2 - 0.06)); }
  for (const sz of [-1, 1]) S.box(w - 0.14, 0.08, 0.02, M.furn, 0, h - 0.16, sz * (d / 2 - 0.06));
  if (!low) for (const sx of [-1, 1]) S.box(0.03, 0.03, d - 0.12, M.furn, sx * (w / 2 - 0.06), 0.18, 0);
  return S;
}
function quanyi(F, x, z, ry = 0) { // 圈椅：靠背在局部 -z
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
function screen(F, x, z, w, h, ry = 0) { // 三扇座屏（水墨山水）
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
function censer(F, x, y, z, scale = 1) { // 三足鼎式香炉，持续出烟
  const S = F.sub(x, y, z, 0);
  const body = lathe([[0, 0.12], [0.2, 0.14], [0.27, 0.25], [0.26, 0.38], [0.22, 0.42], [0.23, 0.45], [0, 0.45]].map(p => [p[0] * scale, p[1] * scale]));
  S.geo(body, M.bronze, 0, 0, 0);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; S.geo(new THREE.CylinderGeometry(0.03 * scale, 0.045 * scale, 0.2 * scale, 8), M.bronze, Math.cos(a) * 0.16 * scale, 0.1 * scale, Math.sin(a) * 0.16 * scale); }
  for (const s of [-1, 1]) S.geo(new THREE.TorusGeometry(0.07 * scale, 0.018 * scale, 6, 12, Math.PI), M.bronze, s * 0.2 * scale, 0.5 * scale, 0, 0, Math.PI / 2);
  const lid = lathe([[0, 0.45], [0.22, 0.45], [0.18, 0.52], [0.1, 0.58], [0.05, 0.62], [0.07, 0.68], [0, 0.72]].map(p => [p[0] * scale, p[1] * scale]));
  S.geo(lid, M.patina, 0, 0, 0);
  const p = F.world(x, y + 0.72 * scale, z); censers.push(p);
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
  const silk = new THREE.MeshStandardMaterial({ color: '#f6e2b8', emissive: '#ffc37a', emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.8 });
  S.geo(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 6, 1, true), silk, 0, 0, 0, 0, 0, 0, 1, 1, 1, { cast: false });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; S.box(0.03, 0.66, 0.03, M.furn, Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32); }
  S.geo(new THREE.CylinderGeometry(0.2, 0.38, 0.14, 6), M.furn, 0, 0.37, 0); S.geo(new THREE.CylinderGeometry(0.38, 0.22, 0.12, 6), M.furn, 0, -0.36, 0);
  S.geo(new THREE.CylinderGeometry(0.008, 0.008, 1.6, 4), M.iron, 0, 1.24, 0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; S.geo(new THREE.CylinderGeometry(0.004, 0.02, 0.35, 5), M.curtainRed, Math.cos(a) * 0.38, -0.55, Math.sin(a) * 0.38); }
}
function curtain(F, x, y, z, w, h, ry = 0, mat = M.curtain, valance = true) { // 帷幔：正弦褶皱
  const g = new THREE.PlaneGeometry(w, h, Math.max(4, Math.ceil(w * 12)), 8); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i); const tie = 1 - Math.max(0, 0.35 - Math.abs(py + h * 0.15) / h) * 1.6; p.setX(i, px * tie); p.setZ(i, Math.sin(px * 14) * 0.05 * (2 - tie) + Math.sin(px * 3.1 + py) * 0.02); }
  g.computeVertexNormals();
  F.geo(g, mat, x, y, z, 0, ry, 0, 1, 1, 1, { cast: false });
  if (valance) { const v = new THREE.PlaneGeometry(w + 0.1, 0.3, Math.ceil(w * 8), 2); const q = v.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 6) * 0.04); v.computeVertexNormals();
    F.geo(v, M.curtainRed, x, y + h / 2, z + 0.06, 0, ry, 0, 1, 1, 1, { cast: false }); }
}
function vase(F, x, y, z, kind = 0, s = 1) {
  const profiles = [
    [[0, 0], [0.07, 0], [0.09, 0.05], [0.12, 0.16], [0.1, 0.26], [0.04, 0.32], [0.035, 0.4], [0.06, 0.44], [0, 0.44]], // 梅瓶
    [[0, 0], [0.08, 0], [0.12, 0.08], [0.13, 0.16], [0.08, 0.24], [0.05, 0.3], [0.09, 0.36], [0, 0.36]], // 玉壶春
    [[0, 0], [0.09, 0], [0.12, 0.05], [0.12, 0.14], [0.09, 0.18], [0, 0.18]], // 罐
  ];
  F.geo(lathe(profiles[kind % 3].map(p => [p[0] * s, p[1] * s]), 20), kind % 2 ? M.celadon : M.porcelain, x, y, z);
}
function bookcase(F, x, z, ry, w = 1.2, h = 2.0) { // 书架：书脊朝局部 +z
  const S = F.sub(x, 0, z, ry); const d = 0.4;
  S.box(w, h, d, M.furn, 0, h / 2, 0, { solid: true });
  const books = [M.white, M.cushion, M.paper, M.celadon];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) S.box(0.1, 0.28, 0.25, books[(i + r) % 4], -w / 2 + 0.12 + i * 0.12, 0.3 + r * 0.46, d / 2 + 0.01);
}

// 正房室内：info 为 layout 中 hall() 的返回值；房间地面在 info.platH 高处，后墙在局部 z = -d/2
export function furnishFang(info) {
  const F = info.F.sub(0, info.platH, 0, 0); const bz = -info.d / 2;

  // ---- 西次间：卧房 ----
  {
    const S = F.sub(-6.0, 0, bz + 1.05, 0);
    S.box(2.2, 0.42, 1.9, M.furn, 0, 0.21, 0, { solid: true });   // 床座
    S.box(2.06, 0.1, 1.76, M.white, 0, 0.47, 0);                  // 褥
    S.box(2.2, 0.9, 0.05, M.furn, 0, 0.87, -0.9);                 // 床屏
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.07, 2.25, 0.07, M.furn, sx * 1.05, 1.125, sz * 0.86);
    S.box(2.3, 0.16, 2.0, M.furn, 0, 2.25, 0);                    // 顶架
    S.box(0.5, 0.12, 0.3, M.cushion, -0.6, 0.6, -0.6);            // 枕
    curtain(S, -1.1, 1.35, 0.25, 1.5, 1.5, Math.PI / 2, SHA, false); // 侧幔
    curtain(S, 1.1, 1.35, 0.25, 1.5, 1.5, Math.PI / 2, SHA, false);
    curtain(S, 0, 1.35, 0.92, 2.1, 1.5, 0, SHA);                  // 前幔（带帷头）
  }
  // 妆奁 + 铜镜（点镜子映出月光）
  {
    const S = F.sub(-8.15, 0, bz + 0.75, 0);
    S.box(0.9, 0.72, 0.5, M.furn, 0, 0.36, 0, { solid: true });
    S.box(0.96, 0.05, 0.56, M.furn, 0, 0.745, 0);
    S.box(0.04, 0.3, 0.04, M.bronze, 0, 0.9, 0.12);
    const mirror = new THREE.Mesh(new THREE.CircleGeometry(0.24, 32), MIRROR); mirror.position.copy(S.world(0, 1.2, 0.14)); world.add(mirror);
    interactives.push({ obj: mirror, onTap: () => '铜镜映出一轮月色', kind: 'mirror' });
    vase(S, 0.25, 0.745, 0, 0, 0.8);
  }
  // 衣架：横杆上搭着一件衣裳
  {
    const S = F.sub(-8.6, 0, bz + 2.4, 0);
    S.geo(new THREE.CylinderGeometry(0.02, 0.02, 1.7, 6), M.furn, 0, 0.85, 0);
    S.geo(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 6).rotateZ(Math.PI / 2), M.furn, 0, 1.68, 0);
    curtain(S, 0, 1.2, 0.02, 0.5, 0.9, 0, SHA, false);
  }
  // 小几：绣绷、布老虎、小木马
  table(F, -7.2, -0.5, 0.8, 0.5, 0.42, 0, true);
  {
    const S = F.sub(-7.2, 0.42, -0.5, 0);
    S.geo(new THREE.TorusGeometry(0.16, 0.012, 6, 28).rotateX(Math.PI / 2), M.furn, 0, 0.02, 0);
    S.geo(new THREE.CircleGeometry(0.15, 24), M.white, 0, 0.012, 0, -Math.PI / 2);
    S.box(0.2, 0.16, 0.1, M.cushion, 0.25, 0.08, 0.1);
    S.box(0.18, 0.1, 0.06, M.fir, -0.25, 0.05, 0.1);
  }
  candleStand(F, -8.4, 0.6, 1.1, false);

  // ---- 明间：待客 ----
  screen(F, 0, bz + 0.5, 4.8, 3.0);
  quanyi(F, -1.6, -0.5, Math.PI / 2); quanyi(F, 1.6, -0.5, -Math.PI / 2);
  table(F, 0, -0.5, 0.72, 0.72, 0.8);
  censer(F, 0, 0.8, -0.5, 0.8);
  candleStand(F, -2.7, bz + 0.7, 1.5, true); candleStand(F, 2.7, bz + 0.7, 1.5, false);
  palaceLantern(F, 0, 3.4, -0.5);
  table(F, 0, 1.4, 0.9, 0.5, 0.45, 0, true);                       // 茶几
  {
    const S = F.sub(0, 0.45, 1.4, 0);
    S.geo(lathe([[0, 0], [0.09, 0], [0.11, 0.08], [0.1, 0.14], [0, 0.15]]), M.porcelain, 0.1, 0, 0);   // 茶壶
    S.geo(lathe([[0, 0], [0.04, 0], [0.045, 0.04], [0, 0.04]], 12), M.celadon, -0.18, 0, 0.05);        // 茶杯
    S.geo(lathe([[0, 0], [0.04, 0], [0.045, 0.04], [0, 0.04]], 12), M.celadon, -0.1, 0, -0.1);
  }
  F.geo(new THREE.PlaneGeometry(4.6, 3.6), M.carpet, 0, 0.015, -0.4, -Math.PI / 2, 0, 0, 1, 1, 1, { cast: false }); // 地衣

  // ---- 东次间：书房 ----
  const dx = 5.9, dz = bz + 1.75;
  table(F, dx, dz, 2.2, 0.85, 0.84);
  quanyi(F, dx, dz - 0.72, 0);
  {
    const T0 = F.sub(dx, 0.84, dz, 0);
    // 笔筒、毛笔
    T0.geo(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 16, 1, true), M.porcelain, 0.85, 0.1, -0.2);
    T0.geo(new THREE.CircleGeometry(0.08, 16), M.dark, 0.85, 0.19, -0.2, -Math.PI / 2);
    for (let i = 0; i < 6; i++) T0.geo(new THREE.CylinderGeometry(0.008, 0.006, 0.34, 6), M.fir, 0.85 + rr(-0.04, 0.04), 0.27, -0.2 + rr(-0.04, 0.04), rr(-0.15, 0.15), 0, rr(-0.15, 0.15));
    // 山形笔架
    { const s = new THREE.Shape(); s.moveTo(-0.18, 0); s.lineTo(0.18, 0); s.lineTo(0.16, 0.05); s.lineTo(0.1, 0.03); s.lineTo(0.06, 0.08); s.lineTo(0, 0.04); s.lineTo(-0.06, 0.1); s.lineTo(-0.1, 0.03); s.lineTo(-0.16, 0.06); s.closePath();
      T0.geo(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), M.bronze, 0.4, 0, -0.3); }
    // 墨锭、砚台
    T0.box(0.22, 0.04, 0.3, M.ink, -0.75, 0.02, -0.1); T0.box(0.16, 0.01, 0.2, M.dark, -0.75, 0.045, -0.12);
    T0.box(0.03, 0.02, 0.12, M.ink, -0.55, 0.01, -0.12);
    // 账册、算盘
    T0.box(0.34, 0.05, 0.24, M.cushion, 0.1, 0.025, 0.2);
    T0.box(0.5, 0.05, 0.3, M.fir, -0.4, 0.025, 0.25);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 7; c++) T0.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8), M.dark, -0.6 + c * 0.066, 0.065, 0.19 + r * 0.12);
    // 宣纸：点击出诗句
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshStandardMaterial({ map: genScroll('知否知否|应是绿肥红瘦'), roughness: 0.9 }));
    paper.rotation.x = -Math.PI / 2; paper.position.copy(T0.world(0, 0.006, 0.05)); paper.receiveShadow = true; world.add(paper);
    T0.box(0.5, 0.025, 0.035, M.patina, 0, 0.018, -0.15); T0.box(0.5, 0.025, 0.035, M.patina, 0, 0.018, 0.25);
    interactives.push({ obj: paper, onTap: () => '「知否，知否，应是绿肥红瘦」 —— 李清照《如梦令》', kind: 'scroll' });
  }
  candleStand(F, 7.9, -2.9, 1.15, false);
  bookcase(F, 8.45, -1.4, -Math.PI / 2, 2.6, 2.2);
  { // 挂轴（后墙）
    F.geo(new THREE.PlaneGeometry(0.9, 2.0), new THREE.MeshStandardMaterial({ map: genScroll('只恐双溪舴艋舟|载不动许多愁'), roughness: 0.9 }), dx, 2.25, bz + 0.12);
    F.box(1.0, 0.05, 0.05, M.furn, dx, 3.3, bz + 0.2); F.box(1.0, 0.04, 0.04, M.furn, dx, 1.2, bz + 0.2);
  }
  palaceLantern(F, dx, 3.2, dz + 0.1);

  // 室内暖光：明间为主光，夜里随昼夜增强
  const L = new THREE.PointLight('#ffd7a0', 10, 18, 1.4); L.position.copy(F.world(0, 3.3, -0.5)); world.add(L); info.fill = L;
}
