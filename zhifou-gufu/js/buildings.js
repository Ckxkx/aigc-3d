// 建筑：台基/踏跺/勾阑、柱/柱础、阑额彩画、斗拱（实例化）、格扇门窗、可开的门、院墙、游廊、垂花门、月洞门、灯笼、石狮
import * as THREE from 'three';
import { M } from './materials.js';
import { Frame, batch, boxGeo, cylGeo, instancer, instAdd, interactives, updaters, labels, world, rr, rnd } from './core.js';
import { roof, mergeSimple } from './roofs.js';
import { T } from './textures.js';

export const doors = [];
export const lanterns = [];

// ---------------- 斗拱（五铺作，简化）----------------
let dgReady = false;
function dougongGeo() {
  const parts = [];
  const C = { dou: new THREE.Color('#2f4d5a'), gong: new THREE.Color('#2f5a52'), head: new THREE.Color('#7a2a20'), lt: new THREE.Color('#3f7469') };
  const add = (g, col, x, y, z) => {
    g = g.index ? g.toNonIndexed() : g; g.translate(x, y, z);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const ny = g.attributes.normal.getY(i); const k = ny > 0.5 ? 1.12 : ny < -0.5 ? 0.7 : 1; c[i * 3] = col.r * k; c[i * 3 + 1] = col.g * k; c[i * 3 + 2] = col.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g);
  };
  const dou = (top, bot, h) => { const g = new THREE.CylinderGeometry(top / Math.SQRT2, bot / Math.SQRT2, h, 4, 1); g.rotateY(Math.PI / 4); return g; };
  // 拱：两端卷杀（用截短的梯形近似）
  const gong = (len, axis) => {
    const s = new THREE.Shape(); const h = 0.2, L = len / 2;
    s.moveTo(-L, h * 0.35); s.lineTo(-L + 0.06, 0.02); s.lineTo(-L + 0.16, 0); s.lineTo(L - 0.16, 0); s.lineTo(L - 0.06, 0.02); s.lineTo(L, h * 0.35); s.lineTo(L, h); s.lineTo(-L, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false }); g.translate(0, 0, -0.08);
    if (axis === 'z') g.rotateY(Math.PI / 2);
    return g;
  };
  add(dou(0.46, 0.32, 0.26), C.dou, 0, 0.13, 0);
  add(gong(1.0, 'x'), C.gong, 0, 0.26, 0);
  add(gong(1.15, 'z'), C.gong, 0, 0.26, 0.17);
  for (const [x, z] of [[-0.42, 0], [0.42, 0], [0, 0.66], [0, -0.32]]) add(dou(0.25, 0.18, 0.14), C.dou, x, 0.53, z);
  add(gong(1.55, 'x'), C.lt, 0, 0.6, 0);
  add(gong(1.8, 'z'), C.gong, 0, 0.6, 0.35);
  for (const [x, z] of [[-0.7, 0], [0.7, 0], [0, 1.1], [0, 0]]) add(dou(0.25, 0.18, 0.14), C.dou, x, 0.87, z);
  add(gong(1.15, 'x'), C.gong, 0, 0.94, 1.1);
  for (const x of [-0.5, 0.5]) add(dou(0.25, 0.18, 0.14), C.dou, x, 1.21, 1.1);
  // 耍头
  { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.62, 0); s.lineTo(0.78, 0.12); s.lineTo(0.7, 0.24); s.lineTo(-0.5, 0.24); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: false }); g.translate(0, 0, -0.075); g.rotateY(-Math.PI / 2); add(g, C.head, 0, 0.94, 0.9); }
  add(new THREE.BoxGeometry(0.16, 0.24, 0.9), C.gong, 0, 1.06, -0.2);
  return mergeSimpleColor(parts);
}
function mergeSimpleColor(parts) {
  let n = 0; parts.forEach(g => n += g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3); let o = 0;
  parts.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, g.attributes.position.count * 2), o * 2); o += g.attributes.position.count; });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
function initDG() {
  if (dgReady) return; dgReady = true;
  instancer('dougong', dougongGeo(), M.dougong);
  const st = new THREE.SphereGeometry(0.055, 8, 6); st.scale(1, 1, 0.6);
  instancer('stud', st, M.gold);
}

// 柱础（覆盆）
function plinthGeo(r) {
  return new THREE.LatheGeometry([[0, 0], [r * 1.9, 0], [r * 1.9, 0.07], [r * 1.75, 0.1], [r * 1.45, 0.17], [r * 1.18, 0.22], [r * 1.05, 0.24], [0, 0.24]].map(p => new THREE.Vector2(p[0], p[1])), 20);
}

// ---------------- 可开的门 ----------------
// F: 建筑坐标系；cx,cz 门洞中心；W 门洞宽；H 门高；inward 门向哪一侧开（+1 / -1 沿局部 z）
export function makeDoor(F, cx, y0, cz, W, H, kind, inward = -1, name = '') {
  const door = { open: false, ang: 0, leaves: [], isDoor: true, center: F.world(cx, y0, cz), name };
  const nLeaf = kind === 'gate' ? 2 : 4; const lw = W / nLeaf;
  for (let i = 0; i < nLeaf; i++) {
    const left = i < nLeaf / 2;
    const hingeX = left ? cx - W / 2 : cx + W / 2;
    const pivot = new THREE.Group(); pivot.position.copy(F.world(hingeX, y0, cz)); pivot.rotation.y = F.ry; world.add(pivot);
    const k = left ? i : nLeaf - 1 - i; // 离铰链第几扇（四扇折叠：外侧两扇跟着转）
    const off = (k + 0.5) * lw * (left ? 1 : -1);
    let mesh;
    if (kind === 'gate') {
      mesh = new THREE.Mesh(boxGeo(lw - 0.02, H, 0.14), M.redDoor);
      // 门钉 9×7 + 铺首
      const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 7, 5), M.gold, 126); let q = 0; const mm = new THREE.Matrix4();
      for (const side of [1, -1]) for (let r = 0; r < 9; r++) for (let c = 0; c < 7; c++) { mm.makeTranslation((c - 3) * (lw - 0.3) / 6.5, -H / 2 + 0.45 + r * (H - 0.9) / 8.4, side * 0.085); studs.setMatrixAt(q++, mm); }
      studs.castShadow = true; mesh.add(studs);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 20), M.gold); ring.position.set((left ? 1 : -1) * (lw / 2 - 0.25), -0.15, 0.12); mesh.add(ring);
      const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.05, 12).rotateX(Math.PI / 2), M.gold); boss.position.set((left ? 1 : -1) * (lw / 2 - 0.25), 0.02, 0.1); mesh.add(boss);
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(lw - 0.02, H, 0.07), [M.fir, M.fir, M.fir, M.fir, M.leafDoor, M.leafDoor]);
    }
    mesh.position.set(off, H / 2, 0); mesh.castShadow = mesh.receiveShadow = true; pivot.add(mesh);
    door.leaves.push({ pivot, sign: left ? 1 : -1, k });
    interactives.push({ obj: mesh, onTap: () => { door.open = !door.open; door.manual = performance.now(); }, kind: 'door' });
  }
  // 碰撞：关着时挡路
  F.collide(cx, cz, W / 2, 0.12, 0, y0, y0 + H, door);
  door.update = (dt) => {
    const target = door.open ? 1 : 0; door.ang += (target - door.ang) * Math.min(1, dt * 2.6);
    for (const L of door.leaves) {
      const a = door.ang * (kind === 'gate' ? 1.65 : 1.5) * L.sign * -inward;
      L.pivot.rotation.y = F.ry + a;
      if (kind !== 'gate' && L.k === 1) { // 第二扇折回
        const m = L.pivot.children[0]; m.position.x = (L.k + 0.5) * lw * L.sign * (1 - door.ang * 0.55);
      }
    }
  };
  updaters.push(door.update);
  doors.push(door);
  return door;
}

// ---------------- 台基 + 踏跺 + 勾阑 ----------------
function platform(F, W, D, h, o = {}) {
  F.box(W, h - 0.14, D, M.brickHall, 0, (h - 0.14) / 2, 0, { solid: true });
  F.box(W + 0.08, 0.14, D + 0.08, M.stone, 0, h - 0.07, 0, { solid: true }); // 压阑石
  F.box(W + 0.16, 0.16, D + 0.16, M.stone, 0, 0.08, 0); // 土衬石
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.box(0.32, h - 0.14, 0.32, M.stone, sx * (W / 2 - 0.12), (h - 0.14) / 2, sz * (D / 2 - 0.12), { geo: boxGeo(0.34, h - 0.14, 0.34, 1) }); // 角柱石
}
function steps(F, x, zEdge, dir, width, h) {
  const n = Math.max(2, Math.round(h / 0.17)), tread = 0.34;
  for (let q = 1; q < n; q++) {
    const hh = h * (n - q) / n; const z = zEdge + dir * (q - 0.5) * tread;
    F.box(width, hh, tread + 0.02, M.stone, x, hh / 2, z, { solid: true });
  }
  // 垂带
  const L = (n - 1) * tread; const ang = Math.atan2(h, L);
  for (const s of [-1, 1]) {
    const len = Math.hypot(L, h) + 0.1;
    F.box(0.42, 0.22, len, M.stone, x + s * (width / 2 + 0.2), h / 2 - 0.02, zEdge + dir * L / 2, { rx: dir * ang, solid: false });
    F.collide(x + s * (width / 2 + 0.2), zEdge + dir * L / 2, 0.21, L / 2, 0, 0, h * 0.5);
  }
  return n;
}
function railing(F, x1, z1, x2, z2, y) {
  const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.5) return; const ry = -Math.atan2(z2 - z1, x2 - x1);
  const R = F.sub((x1 + x2) / 2, y, (z1 + z2) / 2, ry);
  R.box(len, 0.1, 0.2, M.stoneClean, 0, 0.05, 0);
  R.box(len, 0.42, 0.06, M.railPanel, 0, 0.36, 0, { geo: railPanelGeo(len) });
  R.box(len, 0.06, 0.14, M.stoneClean, 0, 0.6, 0);
  const cg = new THREE.CylinderGeometry(0.05, 0.05, len, 8); cg.rotateZ(Math.PI / 2); R.geo(cg, M.stoneClean, 0, 0.95, 0);
  const n = Math.max(1, Math.round(len / 1.8));
  for (let i = 0; i <= n; i++) {
    const px = -len / 2 + i * len / n;
    R.box(0.2, 1.15, 0.2, M.stoneClean, px, 0.58, 0);
    R.geo(lotusHead(), M.stoneClean, px, 1.15, 0);
    if (i < n) for (const f of [0.33, 0.66]) R.box(0.06, 0.32, 0.06, M.stoneClean, px + f * len / n, 0.79, 0);
  }
  R.collide(0, 0, len / 2, 0.12, 0, 0, 1.1);
}
function railPanelGeo(len) { const g = new THREE.BoxGeometry(len, 0.42, 0.06); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 1.6); return g; }
let _lotus; function lotusHead() { return _lotus || (_lotus = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.15, 0.06], [0.11, 0.12], [0.13, 0.18], [0.06, 0.28], [0, 0.3]].map(p => new THREE.Vector2(p[0], p[1])), 10)); }

// ---------------- 殿堂 ----------------
// o: {x,z,ry,w,d,bays,colH,platH,k,over,roofType,roofH,lift,porch,front:'lattice'|'gate',back:'wall'|'door',enter,rail,label,beasts}
export const halls = {};
export function hall(o) {
  initDG();
  const F = new Frame(o.x, 0, o.z, o.ry || 0);
  const { w, d, bays } = o; const platH = o.platH ?? 0.9, colH = o.colH ?? 4.2, k = o.k ?? 0.85;
  const over = o.over ?? (1.3 + 1.05 * k);
  const pm = Math.max(1.0, over * 0.55);
  const PW = w + pm * 2, PD = d + pm * 2;
  platform(F, PW, PD, platH);
  const bw = w / bays; const xs = []; for (let i = 0; i <= bays; i++) xs.push(-w / 2 + i * bw);
  const sideN = Math.max(2, Math.round(d / 3.6)); const zs = []; for (let i = 0; i <= sideN; i++) zs.push(-d / 2 + i * d / sideN);
  const porch = o.front === 'gate' ? 0 : (o.porch ?? Math.min(1.6, d / sideN));
  const fz = o.front === 'gate' ? 0 : d / 2 - porch;
  const r = 0.12 + colH * 0.035 * (o.colR ?? 1);
  const colTop = platH + colH;
  // 柱网
  const cols = [];
  xs.forEach(x => { cols.push([x, d / 2]); cols.push([x, -d / 2]); if (o.front !== 'gate' && porch > 0.2) cols.push([x, fz]); });
  zs.slice(1, -1).forEach(z => { cols.push([-w / 2, z]); cols.push([w / 2, z]); });
  if (o.enter && o.inner) xs.slice(1, -1).forEach(x => cols.push([x, -d / 2 + (d - porch) * 0.42]));
  const cg = cylGeo(r * 0.92, r, colH, 18, 1); const pg = plinthGeo(r);
  const seen = new Set();
  for (const [x, z] of cols) {
    const key = x.toFixed(2) + ',' + z.toFixed(2); if (seen.has(key)) continue; seen.add(key);
    F.geo(cg, M.lacquer, x, platH + colH / 2, z);
    F.geo(pg, M.stoneClean, x, platH, z);
    F.collide(x, z, r, r, 0, platH, colTop);
  }
  // 阑额（彩画）+ 普拍枋
  const lineBeams = (len, x, z, ry) => {
    F.box(len, 0.46 * k + 0.1, 0.26 * k, M.caihua, x, colTop - 0.24 * k - 0.05, z, { ry, geo: caihuaGeo(len, 0.46 * k + 0.1, 0.26 * k) });
    F.box(len + 0.3, 0.15, 0.36 * k, M.firRed, x, colTop + 0.075, z, { ry });
  };
  lineBeams(w, 0, d / 2, 0); lineBeams(w, 0, -d / 2, 0);
  lineBeams(d, -w / 2, 0, Math.PI / 2); lineBeams(d, w / 2, 0, Math.PI / 2);
  if (o.front !== 'gate' && porch > 0.2) lineBeams(w, 0, fz, 0);
  // 斗拱：柱头 + 每间一朵补间；转角三朵
  const yD = colTop + 0.15;
  const dg = (x, z, ry) => F.inst('dougong', x, yD, z, 0, ry, 0, k, k, k);
  for (let i = 0; i <= bays; i++) {
    const x = xs[i];
    dg(x, d / 2, 0); dg(x, -d / 2, Math.PI);
    if (i < bays && bw > 2.4) { dg(x + bw / 2, d / 2, 0); dg(x + bw / 2, -d / 2, Math.PI); }
  }
  for (let j = 0; j <= sideN; j++) {
    const z = zs[j]; dg(w / 2, z, Math.PI / 2); dg(-w / 2, z, -Math.PI / 2);
    if (j < sideN && d / sideN > 2.4) { const zm = z + d / sideN / 2; dg(w / 2, zm, Math.PI / 2); dg(-w / 2, zm, -Math.PI / 2); }
  }
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) dg(sx * w / 2, sz * d / 2, Math.atan2(sx, sz));
  // 拱眼壁 + 柱头枋 + 橑檐枋
  const eo = 1.1 * k;
  const eaveY = yD + 1.42 * k;
  const D = d / 2 + over, Wr = w / 2 + over;
  const H = o.roofH ?? D * 0.58;
  const roofType = o.roofType || 'hip';
  const rw = Math.max(Wr - D * 0.95, Wr * 0.3);
  const tF = over / (D - 0.02), tS = roofType === 'hip' ? over / (Wr - rw) : 0;
  for (const [len, x, z, ry, tl] of [[w, 0, d / 2, 0, tF], [w, 0, -d / 2, 0, tF], [d, w / 2, 0, Math.PI / 2, tS], [d, -w / 2, 0, Math.PI / 2, tS]]) {
    const y0 = yD + 0.3 * k, y1 = roofType === 'hip' || ry === 0 ? eaveY + H * Math.pow(tl, 1.55) - 0.02 : yD + 1.25 * k;
    F.box(len, y1 - y0, 0.1, M.plasterIn, x, (y0 + y1) / 2, z, { ry });
    F.box(len + 0.2, 0.2 * k, 0.18 * k, M.firRed, x, yD + 1.12 * k, z, { ry });
  }
  for (const [len, x, z, ry] of [[w + eo * 2, 0, d / 2 + eo, 0], [w + eo * 2, 0, -d / 2 - eo, 0], [d + eo * 2, w / 2 + eo, 0, Math.PI / 2], [d + eo * 2, -w / 2 - eo, 0, Math.PI / 2]])
    F.box(len, 0.26 * k, 0.2 * k, M.firRed, x, yD + 1.33 * k, z, { ry });

  // 墙与门窗
  const wallH = colH - 0.05;
  const wallSeg = (len, x, z, ry, th = 0.36) => {
    if (len < 0.05) return;
    F.box(len, wallH, th, M.plaster, x, platH + wallH / 2, z, { ry, solid: true });
    F.box(len + 0.02, 0.95, th + 0.06, M.brickHall, x, platH + 0.475, z, { ry });
  };
  const openBays = [];
  if (o.open) {
    // 水榭 / 敞轩：只有后墙开窗，三面美人靠
    for (let i = 0; i < bays; i++) {
      const cx = (xs[i] + xs[i + 1]) / 2; const pw = bw - r * 1.6;
      F.box(pw, 0.9, 0.3, M.brickHall, cx, platH + 0.45, -d / 2, { solid: true });
      F.box(pw, colH - 1.4, 0.07, M.win, cx, platH + 0.9 + (colH - 1.4) / 2, -d / 2, { geo: panelGeo(pw, colH - 1.4, Math.round(pw / 0.62), 2), solid: true });
    }
    const seat = (len, x, z, ry) => {
      const S = F.sub(x, platH, z, ry);
      S.box(len, 0.07, 0.36, M.fir, 0, 0.46, -0.1); S.box(len, 0.44, 0.05, M.fir, 0, 0.22, 0);
      for (let q = 0; q < len / 0.2; q++) S.box(0.025, 0.42, 0.025, M.firRed, -len / 2 + q * 0.2 + 0.1, 0.72, 0.1, { rx: 0.35, cast: false });
      S.box(len, 0.05, 0.08, M.firRed, 0, 0.93, 0.18); S.collide(0, 0, len / 2, 0.25, 0, 0, 1);
    };
    const mid = Math.floor(bays / 2);
    for (let i = 0; i < bays; i++) if (i !== mid) seat(bw - r * 2, (xs[i] + xs[i + 1]) / 2, d / 2, 0);
    for (const sx of [-1, 1]) for (let j = 0; j < sideN; j++) seat(d / sideN - r * 2, sx * w / 2, (zs[j] + zs[j + 1]) / 2, sx * Math.PI / 2);
  } else if (o.front === 'gate') {
    const mid = Math.floor(bays / 2);
    for (let i = 0; i < bays; i++) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      if (i === mid) {
        const dh = colH * 0.82; const dw = bw - r * 2 - 0.1;
        const door = makeDoor(F, cx, platH, 0, dw, dh, 'gate', -1, o.label || '');
        F.box(bw - r * 2, colH - dh - 0.05, 0.3, M.redDoor, cx, platH + dh + (colH - dh) / 2, 0);
        F.box(dw + 0.2, 0.42, 0.34, M.redDoor, cx, platH + 0.21, 0, { solid: false }); // 门槛
        for (const q of [-1.5, -0.5, 0.5, 1.5]) F.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 6).rotateX(Math.PI / 2), M.gold, cx + q * dw / 4.2, platH + dh + 0.35, 0.25); // 门簪
        for (const s of [-1, 1]) { // 抱鼓石
          F.box(0.36, 0.6, 0.9, M.stoneClean, cx + s * (dw / 2 + 0.1), platH + 0.3, 0.45);
          F.geo(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 20).rotateZ(Math.PI / 2), M.stoneClean, cx + s * (dw / 2 + 0.1), platH + 0.95, 0.45);
        }
        o.doorObj = door;
      } else wallSeg(bw - r * 0.6, cx, 0, 0, 0.5);
    }
  } else {
    const nDoor = bays >= 5 ? 3 : 1; const mid = Math.floor(bays / 2);
    for (let i = 0; i < bays; i++) {
      const cx = (xs[i] + xs[i + 1]) / 2; const pw = bw - r * 1.6; const ph = colH - 0.46 * k - 0.08;
      const isDoor = Math.abs(i - mid) <= (nDoor - 1) / 2;
      if (isDoor && i === mid && o.enter) {
        makeDoor(F, cx, platH, fz, pw, ph, 'leaf', -1, o.label);
        F.box(pw, 0.18, 0.2, M.fir, cx, platH + 0.09, fz);
        openBays.push(cx);
      } else if (isDoor) {
        F.box(pw, ph, 0.08, M.leafPanel, cx, platH + ph / 2, fz, { geo: panelGeo(pw, ph, Math.round(pw / 0.62), 1), solid: true });
      } else {
        F.box(pw, 0.9, 0.36, M.brickHall, cx, platH + 0.45, fz, { solid: true });
        F.box(pw + 0.04, 0.08, 0.44, M.fir, cx, platH + 0.94, fz);
        const wh = ph - 0.98; const nx = Math.round(pw / 0.62);
        F.box(pw, wh, 0.07, M.win, cx, platH + 0.98 + wh / 2, fz, { geo: panelGeo(pw, wh, nx, Math.max(1, Math.round(wh / (pw / nx * 1.5)))), solid: true });
      }
    }
    // 后墙（可带后门）
    const bz = -d / 2;
    if (o.back === 'door') {
      const mid = Math.floor(bays / 2);
      for (let i = 0; i < bays; i++) {
        const cx = (xs[i] + xs[i + 1]) / 2;
        if (i === mid) { const pw = bw - r * 1.6, ph = colH - 0.46 * k - 0.08; makeDoor(F, cx, platH, bz, pw, ph, 'leaf', 1, ''); F.box(pw, 0.18, 0.2, M.fir, cx, platH + 0.09, bz); }
        else wallSeg(bw, cx, bz, 0);
      }
    } else wallSeg(w, 0, bz, 0);
    // 山墙
    const sl = fz - bz; for (const s of [-1, 1]) wallSeg(sl, s * w / 2, (fz + bz) / 2, Math.PI / 2);
  }
  // 室内地面 + 梁架
  if (o.enter) {
    const fg = new THREE.PlaneGeometry(w - 0.2, fz + d / 2 - 0.2); const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w - 0.2), uv.getY(i) * (fz + d / 2));
    F.geo(fg, M.floor, 0, platH + 0.012, (fz - d / 2) / 2, -Math.PI / 2, 0, 0, 1, 1, 1, { cast: false });
  }
  // 屋顶
  const rinfo = roof(F, { type: roofType, W: Wr, D, rw, H, lift: o.lift ?? 0.9, y: eaveY, beasts: o.beasts ?? 3, ridgeScale: o.ridgeScale ?? Math.min(1.3, 0.55 + w / 30), sp: o.sp ?? 0.34 });
  // 室内梁架（彻上明造）：月梁 + 槫 + 蜀柱
  if (o.enter) {
    const yb = yD + 0.95 * k;
    const roofAt = (z) => { const t = Math.max(0, Math.min(1, (D - Math.abs(z)) / (D - 0.02))); return eaveY + H * Math.pow(t, 1.55) - 0.16; };
    for (let i = 0; i <= bays; i++) {
      const x = xs[i];
      const mg = new THREE.BoxGeometry(0.3, 0.6, d); const p = mg.attributes.position; const muv = mg.attributes.uv; for (let v = 0; v < muv.count; v++) muv.setX(v, muv.getX(v) * Math.max(1, Math.round(d / 2)));
      for (let v = 0; v < p.count; v++) { const z = p.getZ(v); p.setY(v, p.getY(v) + 0.12 * (1 - (2 * z / d) ** 2)); } mg.computeVertexNormals();
      F.geo(mg, M.caihua, x, yb, 0);
      for (const zz of [-d * 0.3, 0, d * 0.3]) {
        const top = roofAt(zz) - 0.22; const hh = top - (yb + 0.3);
        if (hh > 0.2) F.box(0.22, hh, 0.22, M.fir, x, yb + 0.3 + hh / 2, zz);
      }
    }
    for (const zz of [-d * 0.45, -d * 0.3, -d * 0.15, 0, d * 0.15, d * 0.3, d * 0.45]) {
      const cyl = new THREE.CylinderGeometry(0.15, 0.15, w + 1.0, 10); cyl.rotateZ(Math.PI / 2);
      F.geo(cyl, M.fir, 0, roofAt(zz) - 0.2, zz);
    }
  }
  // 山墙上部（悬山）
  if (roofType === 'gable' && o.front !== 'gate' && !o.open) {
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape(); sh.moveTo(-d / 2 - 0.1, 0); sh.lineTo(d / 2 + 0.1, 0);
      for (let i = 0; i <= 20; i++) { const z = d / 2 - i / 20 * d; const t = (D - Math.abs(z)) / (D - 0.02); sh.lineTo(z, eaveY + H * Math.pow(t, 1.55) - colTop - 0.18); }
      sh.closePath();
      F.geo(new THREE.ShapeGeometry(sh), M.plaster, s * (w / 2 + 0.02), colTop, 0, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
  }
  // 踏跺
  const stepW = o.front === 'gate' ? bw * 0.95 : Math.min(bw * (bays >= 5 ? 3 : 1) - 0.4, 9);
  steps(F, 0, PD / 2, 1, stepW, platH);
  if (o.back === 'door' || o.front === 'gate') steps(F, 0, -PD / 2, -1, o.front === 'gate' ? stepW : bw - 0.4, platH);
  // 勾阑
  if (o.rail) {
    const y = platH, ex = PW / 2 - 0.15, ez = PD / 2 - 0.15, g = stepW / 2 + 0.45;
    railing(F, -ex, ez, -g, ez, y); railing(F, g, ez, ex, ez, y);
    if (o.back === 'door') { const g2 = (bw - 0.4) / 2 + 0.45; railing(F, -ex, -ez, -g2, -ez, y); railing(F, g2, -ez, ex, -ez, y); }
    else railing(F, -ex, -ez, ex, -ez, y);
    railing(F, -ex, ez, -ex, -ez, y); railing(F, ex, ez, ex, -ez, y);
  }
  if (o.label) labels.push({ text: o.label, pos: F.world(0, eaveY + H + 2.2, 0) });
  const info = { F, o, w, d, platH, colH, colTop, fz, eaveY, H, roofY: rinfo.yTop, porch, xs, D, bw };
  if (o.id) halls[o.id] = info;
  return info;
}
// 门窗面板：u 按扇数平铺
function panelGeo(w, h, nu, nv) {
  const g = new THREE.BoxGeometry(w, h, 0.08); const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * nu, uv.getY(i) * nv);
  return g;
}
function caihuaGeo(len, h, d) {
  const g = new THREE.BoxGeometry(len, h, d); const uv = g.attributes.uv;
  // 前后面：u 沿长度（每 2m 一组纹样）
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(len / 2)), uv.getY(i));
  return g;
}

// ---------------- 院墙（青砖下碱 + 白灰墙身 + 瓦顶墙帽）----------------
export function wall(x1, z1, x2, z2, h = 4.2, o = {}) {
  const len = Math.hypot(x2 - x1, z2 - z1); const ry = -Math.atan2(z2 - z1, x2 - x1);
  const F = new Frame((x1 + x2) / 2, 0, (z1 + z2) / 2, ry);
  const th = o.th ?? 0.55;
  F.box(len, h - 1.1, th, M.plaster, 0, 1.1 + (h - 1.1) / 2, 0, { solid: true });
  F.box(len, 1.1, th + 0.08, M.brick, 0, 0.55, 0, { solid: true });
  F.box(len, 0.12, th + 0.14, M.brick, 0, h + 0.02, 0); F.box(len, 0.1, th + 0.3, M.brick, 0, h + 0.12, 0);
  roof(F, { type: 'gable', W: len / 2 + 0.05, D: th / 2 + 0.38, H: 0.34, y: h + 0.16, sp: 0.26, tileR: 0.075, rafters: false, chiwei: false, beasts: 0, ridgeScale: 0.42, lift: 0.02, barge: false, thick: 0.06 });
  return F;
}

// ---------------- 月洞门 ----------------
export function moonGate(x, z, span, h = 4.0, R = 1.55) {
  const F = new Frame(x, 0, z, 0);
  const th = 0.55; const half = span / 2;
  const sh = new THREE.Shape(); sh.moveTo(-half, 0); sh.lineTo(half, 0); sh.lineTo(half, h); sh.lineTo(-half, h); sh.closePath();
  const hole = new THREE.Path(); hole.absarc(0, R + 0.05, R, 0, Math.PI * 2, true); sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 48 }); g.translate(0, 0, -th / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i));
  F.geo(g, M.plaster, 0, 0, 0);
  F.geo(new THREE.TorusGeometry(R + 0.06, 0.1, 8, 64), M.stoneClean, 0, R + 0.05, th / 2);
  F.geo(new THREE.TorusGeometry(R + 0.06, 0.1, 8, 64), M.stoneClean, 0, R + 0.05, -th / 2);
  F.box(span, 0.12, th + 0.14, M.brick, 0, h + 0.02, 0); F.box(span, 0.1, th + 0.3, M.brick, 0, h + 0.12, 0);
  roof(F, { type: 'gable', W: half + 0.05, D: th / 2 + 0.38, H: 0.34, y: h + 0.16, sp: 0.26, tileR: 0.075, rafters: false, chiwei: false, beasts: 0, ridgeScale: 0.42, lift: 0.02, barge: false, thick: 0.06 });
  // 碰撞：洞口两侧
  const op = R * 0.8;
  F.collide(-(half + op) / 2, 0, (half - op) / 2, th / 2, 0, 0, h); F.collide((half + op) / 2, 0, (half - op) / 2, th / 2, 0, 0, h);
  // 门额
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.42), new THREE.MeshStandardMaterial({ map: textPlate('探 春', '#f0ead8', '#2e2a26'), roughness: 0.8 }));
  plate.position.copy(F.world(0, 2 * R + 0.45, th / 2 + 0.01)); world.add(plate);
  const plate2 = plate.clone(); plate2.material = new THREE.MeshStandardMaterial({ map: textPlate('绿 肥 红 瘦', '#f0ead8', '#2e2a26'), roughness: 0.8 }); plate2.position.copy(F.world(0, 2 * R + 0.45, -th / 2 - 0.01)); plate2.rotation.y = Math.PI; world.add(plate2);
  return F;
}
export function textPlate(text, bg, fg, w = 512, h = 160) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = fg; g.font = `bold ${h * 0.5}px "STKaiti","KaiTi","Kaiti SC","Songti SC","Noto Serif SC",serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------- 抄手游廊 ----------------
export function corridor(x1, z1, x2, z2) {
  const len = Math.hypot(x2 - x1, z2 - z1); const ry = -Math.atan2(z2 - z1, x2 - x1);
  const F = new Frame((x1 + x2) / 2, 0, (z1 + z2) / 2, ry);
  const W = 2.4, Hc = 2.9, base = 0.36;
  F.box(len + 0.6, base, W + 0.6, M.stone, 0, base / 2, 0, { solid: true });
  const n = Math.max(1, Math.round(len / 2.8));
  const cg = cylGeo(0.13, 0.14, Hc, 12);
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) {
    const x = -len / 2 + i * len / n; F.geo(cg, M.lacquer, x, base + Hc / 2, s * W / 2); F.geo(plinthGeo(0.14), M.stoneClean, x, base, s * W / 2);
    F.collide(x, s * W / 2, 0.15, 0.15, 0, base, base + Hc);
  }
  for (const s of [-1, 1]) {
    F.box(len, 0.22, 0.16, M.caihua, 0, base + Hc - 0.11, s * W / 2, { geo: caihuaGeo(len, 0.22, 0.16) });
    // 挂落（楣子）
    for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * len / n; F.box(len / n - 0.3, 0.32, 0.05, M.win, x, base + Hc - 0.38, s * W / 2, { geo: panelGeo(len / n - 0.3, 0.32, 4, 0.35) }); }
    // 坐凳 + 美人靠
    F.box(len, 0.08, 0.36, M.fir, 0, base + 0.48, s * (W / 2 - 0.05));
    F.box(len, 0.44, 0.06, M.fir, 0, base + 0.24, s * (W / 2));
    for (let i = 0; i < len / 0.22; i++) F.box(0.03, 0.42, 0.03, M.firRed, -len / 2 + i * 0.22 + 0.1, base + 0.75, s * (W / 2 + 0.12), { rx: s * 0.35, cast: false });
    F.box(len, 0.05, 0.1, M.firRed, 0, base + 0.95, s * (W / 2 + 0.2));
    F.collide(0, s * (W / 2), len / 2, 0.22, 0, base, base + 1.0);
  }
  roof(F, { type: 'gable', W: len / 2 + 0.25, D: W / 2 + 0.75, H: 1.05, y: base + Hc + 0.05, sp: 0.3, tileR: 0.085, rafters: true, chiwei: false, beasts: 0, ridgeScale: 0.55, lift: 0.05, thick: 0.1, xuanyu: false });
  return F;
}

// ---------------- 垂花门 ----------------
export function chuihuamen(x, z) {
  const F = new Frame(x, 0, z, 0);
  F.box(5.6, 0.45, 3.8, M.stone, 0, 0.225, 0, { solid: true });
  steps(F, 0, 1.9, 1, 3.2, 0.45); steps(F, 0, -1.9, -1, 3.2, 0.45);
  const cg = cylGeo(0.17, 0.18, 3.6, 14);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { F.geo(cg, M.lacquer, sx * 1.9, 0.45 + 1.8, sz * 1.1); F.geo(plinthGeo(0.17), M.stoneClean, sx * 1.9, 0.45, sz * 1.1); F.collide(sx * 1.9, sz * 1.1, 0.2, 0.2, 0, 0, 4); }
  // 垂莲柱
  for (const sx of [-1, 1]) {
    F.geo(cylGeo(0.13, 0.13, 0.9, 10), M.lacquer, sx * 1.9, 3.75, 2.05);
    F.geo(new THREE.LatheGeometry([[0, 0], [0.12, 0.04], [0.2, 0.18], [0.16, 0.34], [0.06, 0.44], [0, 0.46]].map(p => new THREE.Vector2(p[0], p[1])), 12), M.gold, sx * 1.9, 2.84, 2.05, Math.PI);
  }
  for (const zz of [2.05, -1.1]) {
    F.box(4.4, 0.42, 0.24, M.caihua, 0, 4.0, zz, { geo: caihuaGeo(4.4, 0.42, 0.24) });
    F.box(3.6, 0.36, 0.08, M.win, 0, 3.6, zz + (zz > 0 ? 0.02 : 0), { geo: panelGeo(3.6, 0.36, 6, 0.4) });
  }
  for (const sx of [-1, 1]) F.box(0.24, 0.42, 3.4, M.caihua, sx * 1.9, 4.0, 0.45);
  // 屏门（可开）
  makeDoor(F, 0, 0.45, -1.1, 3.4, 2.9, 'leaf', -1, '垂花门');
  roof(F, { type: 'gable', W: 3.1, D: 2.6, H: 1.7, y: 4.25, sp: 0.3, beasts: 0, ridgeScale: 0.6, lift: 0.1, thick: 0.12 });
  labels.push({ text: '垂花门', pos: F.world(0, 7.2, 0) });
  return F;
}

// ---------------- 灯笼（可点击开关）----------------
let lanternGeo;
export function lantern(x, y, z, o = {}) {
  if (!lanternGeo) lanternGeo = new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return new THREE.Vector2(Math.sin(t * Math.PI) * 0.4 + 0.08, t * 1.0 - 0.5); }), 20);
  const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  const body = new THREE.Mesh(lanternGeo, M.lantern.clone()); body.castShadow = false; g.add(body);
  for (const yy of [0.52, -0.52]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 16), M.dark); cap.position.y = yy; g.add(cap); }
  const tas = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.07, 0.45, 8), new THREE.MeshStandardMaterial({ color: '#c33b2a', roughness: 0.9 })); tas.position.y = -0.8; g.add(tas);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, o.cord ?? 0.6, 4), M.dark); cord.position.y = 0.55 + (o.cord ?? 0.6) / 2; g.add(cord);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: '#ffb070', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  glow.scale.set(3.2, 3.2, 1); g.add(glow);
  const L = { g, body, glow, light: null, on: true, night: false };
  if (o.light) { L.light = new THREE.PointLight('#ffa860', 0, 18, 1.8); L.light.position.set(0, -0.2, 0); g.add(L.light); }
  L.apply = () => {
    const lit = L.on && L.night; const k = L.on ? (L.night ? 1 : 0.12) : 0;
    L.body.material.emissiveIntensity = L.on ? (L.night ? 2.4 : 0.35) : 0.02;
    L.glow.material.opacity = lit ? 0.85 : 0;
    if (L.light) L.light.intensity = lit ? 28 : (L.on ? 0 : 0);
  };
  interactives.push({ obj: body, onTap: () => { L.on = !L.on; L.apply(); return L.on ? '灯亮了' : '灯灭了'; }, kind: 'lantern' });
  g.userData.phase = rnd() * 6;
  updaters.push((dt, t) => { g.rotation.z = Math.sin(t * 1.1 + g.userData.phase) * 0.025; });
  lanterns.push(L); L.apply();
  return L;
}

// ---------------- 石狮（须弥座 + 蹲狮）----------------
export function lion(x, z, faceRy, flip) {
  const F = new Frame(x, 0, z, faceRy);
  F.box(1.5, 0.25, 2.1, M.lionStone, 0, 0.125, 0, { solid: true, geo: boxGeo(1.5, 0.25, 2.1) });
  F.box(1.3, 0.35, 1.9, M.lionStone, 0, 0.42, 0); F.box(1.45, 0.18, 2.05, M.lionStone, 0, 0.69, 0); F.collide(0, 0, 0.75, 1.05, 0, 0, 2.8);
  const S = (r, x, y, z, sx = 1, sy = 1, sz = 1) => F.geo(new THREE.SphereGeometry(r, 16, 12), M.lionStone, x, y, z, 0, 0, 0, sx, sy, sz);
  const by = 0.78;
  S(0.48, 0, by + 0.55, -0.25, 1, 0.9, 1.2); // 后身
  S(0.5, 0, by + 0.95, 0.15, 0.95, 1.2, 0.85); // 胸
  S(0.42, 0, by + 1.62, 0.32, 1.05, 1, 1); // 头
  // 鬃毛卷
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; for (const rr0 of [0.4]) S(0.11, Math.cos(a) * rr0 * 1.05, by + 1.62 + Math.sin(a) * rr0, 0.22 - Math.abs(Math.sin(a)) * 0.05); }
  for (let i = 0; i < 14; i++) S(0.1, (i % 7 - 3) * 0.12, by + 1.3 - Math.floor(i / 7) * 0.15, 0.4 - Math.floor(i / 7) * 0.04);
  S(0.16, 0, by + 1.52, 0.7, 1.4, 0.9, 1); // 嘴
  for (const s of [-1, 1]) { S(0.07, s * 0.16, by + 1.74, 0.68); S(0.1, s * 0.3, by + 1.95, 0.25); }
  for (const s of [-1, 1]) { F.geo(cylGeo(0.13, 0.15, 0.85, 10), M.lionStone, s * 0.26, by + 0.42, 0.42); S(0.16, s * 0.26, by + 0.06, 0.5, 1, 0.6, 1.3); S(0.22, s * 0.36, by + 0.25, -0.35, 1, 0.9, 1.4); }
  const paw = flip ? -1 : 1;
  S(0.24, paw * 0.32, by + 0.22, 0.8); // 绣球 / 幼狮
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; S(0.05, paw * 0.32 + Math.cos(a) * 0.22, by + 0.22 + Math.sin(a) * 0.22, 0.8); }
  S(0.12, 0, by + 0.7, -0.75, 1, 2, 1);
}

export function mkPlaque(F, x, y, z, url) {
  const tex = new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.03), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.1 }));
  m.position.copy(F.world(x, y, z)); m.rotation.y = F.ry; world.add(m);
  F.box(3.6, 1.25, 0.12, M.gold, x, y, z - 0.07);
  F.box(3.9, 1.45, 0.1, M.dark, x, y, z - 0.14);
  return m;
}
