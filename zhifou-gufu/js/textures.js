// 程序化贴图：全部用 Canvas 逐像素生成（颜色 / 法线 / 粗糙度 / 自发光），无外部图片
// 只用 2D Canvas 基础 API（不用 ctx.filter / OffscreenCanvas），各浏览器一致
import * as THREE from 'three';
import { vnoise, fbm, ridge, h2 } from './noise.js';

let ANISO = 8;
export function setAniso(a) { ANISO = a; }

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function toTex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
export function canvasTex(w, h, draw, srgb = true, repeat = true) {
  const c = cnv(w, h); draw(c.getContext('2d'), w, h); return toTex(c, srgb, repeat);
}
const hex = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
const sstep = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// 通用 PBR 生成器：fn(u,v,o) 写入 o.c=[r,g,b] o.h 高度 o.r 粗糙度 o.e 自发光 o.a 透明
export function pbr(W, H, fn, opts = {}) {
  const col = new Uint8ClampedArray(W * H * 4), hgt = new Float32Array(W * H);
  const rou = opts.rough !== false ? new Uint8ClampedArray(W * H * 4) : null;
  const emi = opts.emissive ? new Uint8ClampedArray(W * H * 4) : null;
  const o = { c: [0, 0, 0], h: 0, r: 0.8, e: 0, a: 1 };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    o.h = 0; o.r = 0.8; o.e = 0; o.a = 1;
    fn(x / W, y / H, o, x, y);
    const i = y * W + x, j = i * 4;
    col[j] = o.c[0] * 255; col[j + 1] = o.c[1] * 255; col[j + 2] = o.c[2] * 255; col[j + 3] = o.a * 255;
    hgt[i] = o.h;
    if (rou) { const r = o.r * 255; rou[j] = r; rou[j + 1] = r; rou[j + 2] = r; rou[j + 3] = 255; }
    if (emi) { const e = o.e * 255; emi[j] = e; emi[j + 1] = e * 0.82; emi[j + 2] = e * 0.55; emi[j + 3] = 255; }
  }
  const put = (arr) => { const c = cnv(W, H); const g = c.getContext('2d'); const id = g.createImageData(W, H); id.data.set(arr); g.putImageData(id, 0, 0); return c; };
  const out = { map: toTex(put(col), true, opts.repeat !== false) };
  if (rou) out.roughnessMap = toTex(put(rou), false, opts.repeat !== false);
  if (emi) out.emissiveMap = toTex(put(emi), true, opts.repeat !== false);
  if (opts.normal !== false) out.normalMap = toTex(put(heightToNormal(hgt, W, H, opts.ns ?? 2, opts.repeat !== false)), false, opts.repeat !== false);
  return out;
}
function heightToNormal(h, W, H, k, wrap) {
  const out = new Uint8ClampedArray(W * H * 4);
  const at = (x, y) => { if (wrap) { x = (x + W) % W; y = (y + H) % H; } else { x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, y)); } return h[y * W + x]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const nx = -(at(x + 1, y) - at(x - 1, y)) * 0.5 * k * W / 256;
    const ny = -(at(x, y - 1) - at(x, y + 1)) * 0.5 * k * H / 256;
    const l = Math.hypot(nx, ny, 1); const j = (y * W + x) * 4;
    out[j] = (nx / l * 0.5 + 0.5) * 255; out[j + 1] = (ny / l * 0.5 + 0.5) * 255; out[j + 2] = (1 / l * 0.5 + 0.5) * 255; out[j + 3] = 255;
  }
  return out;
}

// ============== 具体贴图 ==============
export const T = {};

// 青砖（顺砖错缝）：一张图 = 2m × 2m，砖 0.28 × 0.07
export function genBrick() {
  const W = 1024, BW = 0.28 / 2, BH = 0.0715 / 2, MORT = 0.006 / 2 * 1.6;
  const base = hex('#5d6266'), warm = hex('#6e6a63'), dark = hex('#3f4446'), mortar = hex('#b9b3a6');
  const rows = Math.round(1 / BH), cols = Math.round(1 / BW);
  T.brick = pbr(W, W, (u, v, o) => {
    const row = Math.floor(v * rows); const lv = v * rows - row;
    const off = (row % 2) * 0.5; const cu = u * cols + off; const colI = Math.floor(cu); const lu = cu - colI;
    const id = h2(((colI % cols) + cols) % cols, row, 11);
    const mu = MORT * cols, mv = MORT * rows;
    const edge = Math.min(lu, 1 - lu) / mu, edgeV = Math.min(lv, 1 - lv) / mv;
    const n = fbm(u * 64, v * 64, 4, 3, 64), n2 = fbm(u * 8, v * 8, 3, 9, 8);
    const chip = fbm(u * 120, v * 120, 2, 5, 120);
    const inMortar = Math.min(edge, edgeV) < 1 + (chip - 0.5) * 1.6;
    let c = mix3(base, id > 0.7 ? warm : dark, id > 0.7 ? (id - 0.7) * 2.2 : (0.45 - id) * 0.8);
    c = mix3(c, c.map(x => x * 1.25), n2 * 0.5);
    c = c.map(x => x * (0.82 + n * 0.36));
    if (h2(colI, row, 4) > 0.86) c = mix3(c, hex('#7a7468'), 0.35); // 泛碱
    if (inMortar) {
      const mn = fbm(u * 200, v * 200, 2, 2, 200);
      o.c = mortar.map(x => x * (0.75 + mn * 0.3)); o.h = 0.05 + mn * 0.08; o.r = 0.97;
      const moss = fbm(u * 16, v * 16, 3, 21, 16); if (moss > 0.62) o.c = mix3(o.c, hex('#55613a'), (moss - 0.62) * 3);
    } else {
      o.c = c; o.h = 0.55 + n * 0.3 - (Math.min(edge, edgeV) < 2.2 ? (2.2 - Math.min(edge, edgeV)) * 0.06 : 0); o.r = 0.86 + n * 0.1;
    }
  }, { ns: 3.2 });
  return T.brick;
}

// 白灰墙：一张 = 4m，带抹灰起伏、水渍、细裂缝
export function genPlaster() {
  const W = 1024, base = hex('#ebe6da');
  T.plaster = pbr(W, W, (u, v, o) => {
    const n = fbm(u * 24, v * 24, 5, 31, 24), n2 = fbm(u * 4, v * 4, 4, 32, 4);
    const tr = fbm(u * 90, v * 90, 2, 33, 90);
    const streak = fbm(u * 60, v * 3, 3, 34, 3) * fbm(u * 6, v * 6, 2, 35, 6);
    const crack = ridge(u * 10, v * 10, 4, 36, 10);
    let c = base.map(x => x * (0.93 + n * 0.09 - n2 * 0.05));
    c = mix3(c, hex('#b8b0a0'), cl((streak - 0.25) * 1.4) * 0.45);
    c = mix3(c, hex('#d8cfbb'), cl(n2 - 0.55) * 1.2);
    let h = n * 0.5 + tr * 0.08;
    if (crack > 0.93) { c = mix3(c, hex('#8a8476'), (crack - 0.93) * 10); h -= (crack - 0.93) * 4; }
    o.c = c; o.h = h; o.r = 0.9 + tr * 0.08;
  }, { ns: 1.2 });
  return T.plaster;
}

// 台基条石：一张 = 3m，条石 0.75 × 0.3，凿痕 + 风化
export function genStone() {
  const W = 1024, base = hex('#9a958a');
  const rows = 10, colsN = 4;
  T.stone = pbr(W, W, (u, v, o) => {
    const row = Math.floor(v * rows), lv = v * rows - row;
    const off = h2(row, 1, 41) * 0.8; const cu = u * colsN + off; const ci = Math.floor(cu); const lu = cu - ci;
    const id = h2(((ci % colsN) + colsN) % colsN, row, 42);
    const n = fbm(u * 48, v * 48, 5, 43, 48), chis = vnoise(u * 300, v * 40, 44, 300);
    const e = Math.min(Math.min(lu, 1 - lu) * 0.75 * colsN / rows * 4, Math.min(lv, 1 - lv));
    let c = base.map((x, k) => x * (0.86 + id * 0.18 + n * 0.12));
    c = mix3(c, hex('#6f6b62'), cl(fbm(u * 6, v * 6, 3, 45, 6) - 0.5) * 1.2);
    const gap = e < 0.035;
    o.c = gap ? c.map(x => x * 0.45) : c;
    o.h = gap ? 0 : 0.5 + n * 0.25 + chis * 0.06 - (e < 0.09 ? (0.09 - e) * 3 : 0);
    o.r = 0.85 + n * 0.1;
  }, { ns: 2.4 });
  return T.stone;
}

// 青石板路：一张 = 4m；石板大小不一，带裂缝、缝里长草
export function genPaving() {
  const W = 1024, rows = 7;
  const breaks = []; for (let r = 0; r < rows; r++) { const b = [0]; let acc = 0; while (acc < 1) { acc += 0.12 + h2(r, b.length, 51) * 0.16; b.push(Math.min(acc, 1)); } b[b.length - 1] = 1; breaks.push(b); }
  T.paving = pbr(W, W, (u, v, o) => {
    const row = Math.floor(v * rows), lv = v * rows - row; const b = breaks[row];
    let k = 1; while (b[k] < u) k++;
    const lu = (u - b[k - 1]) / (b[k] - b[k - 1]); const wU = (b[k] - b[k - 1]) * rows;
    const id = h2(k, row, 52);
    const n = fbm(u * 40, v * 40, 5, 53, 40), n2 = fbm(u * 5, v * 5, 3, 54, 5);
    const ed = Math.min(Math.min(lu, 1 - lu) * wU, Math.min(lv, 1 - lv));
    const wob = (fbm(u * 70, v * 70, 2, 55, 70) - 0.5) * 0.05;
    const crack = ridge(u * 7 + id * 3, v * 7, 5, 56 + k, 7);
    let c = mix3(hex('#77797a'), hex('#8e8b83'), id).map(x => x * (0.8 + n * 0.32));
    c = mix3(c, hex('#5d6052'), cl(n2 - 0.55) * 1.5);
    let h = 0.55 + n * 0.2, r = 0.78 + n * 0.15;
    if (ed + wob < 0.04) {
      const g = fbm(u * 150, v * 150, 2, 57, 150);
      c = g > 0.45 ? mix3(hex('#4b5e2c'), hex('#6f8a3a'), g) : hex('#4a4338').map(x => x * (0.7 + g));
      h = 0.1 + g * 0.25; r = 0.95;
    } else if (crack > 0.955) { c = c.map(x => x * 0.55); h -= 0.25; }
    if (h2(k, row, 58) > 0.8) c = mix3(c, hex('#5b5e5f'), 0.25);
    o.c = c; o.h = h; o.r = r;
  }, { ns: 2.6 });
  return T.paving;
}

// 室内方砖（金砖）：一张 = 2m，4×4 块，打蜡微亮
export function genFloor() {
  const W = 1024;
  T.floor = pbr(W, W, (u, v, o) => {
    const cu = u * 4, cv = v * 4; const i = Math.floor(cu), j = Math.floor(cv); const lu = cu - i, lv = cv - j;
    const id = h2(i, j, 61); const n = fbm(u * 60, v * 60, 4, 62, 60), n2 = fbm(u * 8, v * 8, 3, 63, 8);
    const e = Math.min(lu, 1 - lu, lv, 1 - lv);
    let c = hex('#3b3e40').map(x => x * (0.85 + id * 0.25 + n * 0.15 + n2 * 0.1));
    o.c = e < 0.008 ? c.map(x => x * 0.5) : c; o.h = e < 0.008 ? 0 : 0.5 + n * 0.05;
    o.r = 0.32 + n * 0.25 + (1 - n2) * 0.15;
  }, { ns: 1.5 });
  return T.floor;
}

// 屋面底瓦（板瓦）：u 方向 1 = 2 垄，v 方向 1 = 3 片瓦
export function genRoofBase() {
  const W = 512;
  T.roofBase = pbr(W, W, (u, v, o) => {
    const lu = (u * 2) % 1; const lv = (v * 3) % 1;
    const ch = Math.sin(lu * Math.PI); // 凹槽
    const n = fbm(u * 30, v * 30, 4, 71, 30), lic = fbm(u * 6, v * 6, 4, 72, 6);
    let c = hex('#41464c').map(x => x * (0.72 + ch * 0.25 + n * 0.12));
    if (lv > 0.92) c = c.map(x => x * 0.55);
    c = mix3(c, hex('#6b6f5e'), cl(lic - 0.6) * 1.6);
    o.c = c; o.h = -ch * 0.4 + (lv > 0.92 ? -0.25 : lv * 0.2) + n * 0.05; o.r = 0.7 + n * 0.2;
  }, { ns: 2.4 });
  return T.roofBase;
}
// 筒瓦：u 绕圆周，v 1 = 3 片
export function genTubeTile() {
  const W = 256, H = 512;
  T.tube = pbr(W, H, (u, v, o) => {
    const lv = (v * 3) % 1; const n = fbm(u * 8, v * 24, 4, 81, 8), lic = fbm(u * 3, v * 9, 3, 82, 3);
    let c = hex('#4a5057').map(x => x * (0.75 + n * 0.3));
    c = mix3(c, hex('#6e715f'), cl(lic - 0.58) * 1.8);
    const joint = lv < 0.05 ? 1 : 0;
    if (lv < 0.12) c = c.map(x => x * (0.7 + lv * 2.5));
    o.c = c; o.h = joint ? 0 : 0.5 + n * 0.08 + (lv < 0.15 ? lv * 2 : 0.3); o.r = 0.55 + n * 0.25;
  }, { ns: 2.2 });
  return T.tube;
}
// 瓦当面：兽面/莲花纹
export function genWadang() {
  T.wadang = canvasTex(128, 128, (g, w) => {
    g.fillStyle = '#3c4147'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#596068'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 18, 0, 7); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.beginPath(); g.ellipse(64 + Math.cos(a) * 33, 64 + Math.sin(a) * 33, 12, 6, a, 0, 7); g.stroke(); }
  }, true, false);
  return T.wadang;
}
// 椽望（檐下）：u 1 = 1 根椽，v 沿坡
export function genEaveUnder() {
  T.eave = pbr(256, 256, (u, v, o) => {
    const r = Math.abs(u - 0.5) * 2; const isR = r < 0.55; const n = fbm(u * 6, v * 30, 3, 91, 6);
    const c = isR ? mix3(hex('#2f5a52'), hex('#3c6f66'), Math.sqrt(1 - (r / 0.55) ** 2)) : hex('#7c5a3e');
    o.c = c.map(x => x * (0.8 + n * 0.3)); o.h = isR ? Math.sqrt(Math.max(0, 1 - (r / 0.55) ** 2)) : 0; o.r = 0.8;
  }, { ns: 3 });
  return T.eave;
}

// 朱漆木（柱）：一张 = 1m × 2m，漆面下隐约木纹 + 断纹 + 磨损
export function genLacquer() {
  T.lacquer = pbr(512, 1024, (u, v, o) => {
    const g = Math.sin((u * 40 + fbm(u * 4, v * 2, 4, 101, 4) * 6) * Math.PI * 2) * 0.5 + 0.5;
    const n = fbm(u * 20, v * 10, 4, 102, 20), wear = fbm(u * 6, v * 3, 4, 103, 6);
    const crk = ridge(u * 12, v * 24, 4, 104, 12);
    let c = hex('#7a2a20').map(x => x * (0.86 + g * 0.08 + n * 0.12));
    c = mix3(c, hex('#4c1a14'), cl(wear - 0.62) * 2.2);
    let h = 0.5 + g * 0.06 + n * 0.05, r = 0.42 + n * 0.15 + cl(wear - 0.6);
    if (crk > 0.94) { c = c.map(x => x * 0.6); h -= 0.2; }
    o.c = c; o.h = h; o.r = r;
  }, { ns: 1.6 });
  return T.lacquer;
}
// 木纹（家具：花梨/紫檀；梁：老杉木）
export function genWood(name, c1, c2, rough = 0.45) {
  T[name] = pbr(512, 512, (u, v, o) => {
    const w = fbm(u * 3, v * 1, 4, 111, 3) * 8;
    const ring = Math.sin((u * 18 + w) * Math.PI * 2) * 0.5 + 0.5;
    const fine = vnoise(u * 400, v * 8, 112, 400);
    const n = fbm(u * 12, v * 12, 3, 113, 12);
    o.c = mix3(hex(c1), hex(c2), ring * 0.6 + fine * 0.2 + n * 0.2);
    o.h = ring * 0.3 + fine * 0.2; o.r = rough + fine * 0.15;
  }, { ns: 1.4 });
  return T[name];
}

// 宋式彩画（碾玉装）：阑额 / 普拍枋用；一张 = 2m × 0.5m
export function genCaihua() {
  const c = cnv(1024, 256), g = c.getContext('2d');
  const grd = (y0, y1, a, b) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, a); gr.addColorStop(0.5, b); gr.addColorStop(1, a); return gr; };
  g.fillStyle = grd(0, 256, '#1f3f3a', '#3f7469'); g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#e8e2d0'; g.fillRect(0, 8, 1024, 6); g.fillRect(0, 242, 1024, 6);
  g.fillStyle = '#7a2a20'; g.fillRect(0, 0, 1024, 8); g.fillRect(0, 248, 1024, 8);
  // 箍头
  for (const x0 of [0, 1024 - 70]) { g.fillStyle = '#25475a'; g.fillRect(x0, 14, 70, 228); g.fillStyle = '#e8e2d0'; g.fillRect(x0 + 12, 14, 4, 228); g.fillRect(x0 + 54, 14, 4, 228); }
  // 枋心（如意头菱形，叠晕）
  const cx = 512, cy = 128;
  for (let k = 0; k < 4; k++) {
    const sx = 340 - k * 26, sy = 100 - k * 20;
    g.fillStyle = ['#e8e2d0', '#2c5566', '#3f7a8c', '#6aa3ad'][k];
    g.beginPath(); g.moveTo(cx - sx - 60, cy); g.quadraticCurveTo(cx - sx, cy - sy, cx - sx + 50, cy - sy); g.lineTo(cx + sx - 50, cy - sy); g.quadraticCurveTo(cx + sx, cy - sy, cx + sx + 60, cy);
    g.quadraticCurveTo(cx + sx, cy + sy, cx + sx - 50, cy + sy); g.lineTo(cx - sx + 50, cy + sy); g.quadraticCurveTo(cx - sx, cy + sy, cx - sx - 60, cy); g.fill();
  }
  // 卷草
  g.strokeStyle = 'rgba(232,226,208,.75)'; g.lineWidth = 4;
  for (let i = 0; i < 6; i++) { const x = 330 + i * 72; g.beginPath(); g.arc(x, 128, 22, Math.PI * 0.2, Math.PI * 1.6); g.stroke(); g.beginPath(); g.arc(x + 20, 128, 10, Math.PI * 1.2, Math.PI * 2.6); g.stroke(); }
  // 旧化
  const id = g.getImageData(0, 0, 1024, 256); const d = id.data;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 1024; x++) { const n = fbm(x / 64, y / 64, 4, 121, 16) * 0.35 + 0.75; const j = (y * 1024 + x) * 4; d[j] *= n; d[j + 1] *= n; d[j + 2] *= n; }
  g.putImageData(id, 0, 0);
  T.caihua = toTex(c);
  return T.caihua;
}

// 格扇（宋式毬纹/方格眼 + 腰华板 + 障水板）：一扇
function drawLeaf(g, W, H, kind, H_, E) {
  // g:颜色 H_:高度 E:自发光(窗纸) 三张 canvas 同步画
  const frame = '#5e231b', paper = '#efe4c8';
  const all = (fn) => { fn(g, 'c'); fn(H_, 'h'); fn(E, 'e'); };
  all((x, k) => { x.fillStyle = k === 'c' ? frame : k === 'h' ? '#999' : '#000'; x.fillRect(0, 0, W, H); });
  const bw = W * 0.085;
  const heart = kind === 'door' ? [bw, bw, W - bw * 2, H * 0.6] : [bw, bw, W - bw * 2, H - bw * 2];
  all((x, k) => { x.fillStyle = k === 'c' ? paper : k === 'h' ? '#555' : '#fff'; x.fillRect(...heart); });
  // 毬纹格眼：斜向交叉的弧形木条
  const [hx, hy, hw, hh] = heart; const s = hw / 4;
  all((x, k) => {
    x.save(); x.beginPath(); x.rect(hx, hy, hw, hh); x.clip();
    x.strokeStyle = k === 'c' ? '#6e2a20' : k === 'h' ? '#c8c8c8' : '#000'; x.lineWidth = s * 0.16;
    for (let i = -8; i < 20; i++) for (let j = -2; j < 30; j++) {
      const cx = hx + i * s + (j % 2) * s / 2, cy = hy + j * s / 2;
      x.beginPath(); x.ellipse(cx, cy, s * 0.5, s * 0.5, 0, 0, Math.PI * 2); x.stroke();
    }
    x.restore();
    x.strokeStyle = k === 'c' ? frame : k === 'h' ? '#999' : '#000'; x.lineWidth = bw * 0.5; x.strokeRect(hx, hy, hw, hh);
  });
  if (kind === 'door') {
    const y1 = hy + hh + bw * 0.6, wh = H * 0.07, y2 = y1 + wh + bw * 0.6;
    all((x, k) => {
      x.fillStyle = k === 'c' ? '#6a281e' : k === 'h' ? '#bbb' : '#000'; x.fillRect(bw * 1.4, y1, W - bw * 2.8, wh);
      x.fillRect(bw * 1.4, y2, W - bw * 2.8, H - y2 - bw * 1.2);
      x.strokeStyle = k === 'c' ? '#c9a45a' : k === 'h' ? '#fff' : '#000'; x.lineWidth = 2;
      x.strokeRect(bw * 1.9, y1 + 5, W - bw * 3.8, wh - 10);
      x.beginPath(); x.ellipse(W / 2, (y2 + H - bw * 1.2) / 2, W * 0.22, (H - y2) * 0.3, 0, 0, 7); x.stroke(); // 壸门纹
    });
  }
}
export function genLattice() {
  for (const kind of ['door', 'win']) {
    const W = 256, H = kind === 'door' ? 1024 : 384;
    const c = cnv(W, H), hc = cnv(W, H), ec = cnv(W, H);
    drawLeaf(c.getContext('2d'), W, H, kind, hc.getContext('2d'), ec.getContext('2d'));
    // 噪声旧化
    const g = c.getContext('2d'), id = g.getImageData(0, 0, W, H), d = id.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const n = 0.82 + fbm(x / 40, y / 40, 3, 131, 0) * 0.3; const j = (y * W + x) * 4; d[j] *= n; d[j + 1] *= n; d[j + 2] *= n; }
    g.putImageData(id, 0, 0);
    const hd = hc.getContext('2d').getImageData(0, 0, W, H).data; const hf = new Float32Array(W * H); for (let i = 0; i < W * H; i++) hf[i] = hd[i * 4] / 255;
    const nc = cnv(W, H), ng = nc.getContext('2d'), nid = ng.createImageData(W, H); nid.data.set(heightToNormal(hf, W, H, 3, true)); ng.putImageData(nid, 0, 0);
    T[kind === 'door' ? 'leaf' : 'win'] = { map: toTex(c), normalMap: toTex(nc, false), emissiveMap: toTex(ec) };
  }
  return T.leaf;
}

// 地面（草地 / 泥土）：一张 = 8m
export function genGround() {
  T.ground = pbr(1024, 1024, (u, v, o) => {
    const n = fbm(u * 16, v * 16, 5, 141, 16), n2 = fbm(u * 3, v * 3, 4, 142, 3), bl = vnoise(u * 500, v * 500, 143, 500);
    let c = mix3(hex('#4d5a2c'), hex('#6f7a3b'), n);
    c = mix3(c, hex('#6a5a40'), cl(n2 - 0.52) * 2.4);
    c = c.map(x => x * (0.8 + bl * 0.35));
    o.c = c; o.h = n * 0.4 + bl * 0.2; o.r = 0.95;
  }, { ns: 1.6 });
  return T.ground;
}
export function genSoil() {
  T.soil = pbr(512, 512, (u, v, o) => {
    const n = fbm(u * 16, v * 16, 5, 151, 16), pe = vnoise(u * 200, v * 200, 152, 200);
    o.c = mix3(hex('#5c5247'), hex('#7b7062'), n).map(x => x * (0.85 + pe * 0.25)); o.h = n * 0.5 + pe * 0.3; o.r = 0.95;
  }, { ns: 1.6 });
  return T.soil;
}
// 太湖石：灰白、多孔
export function genRock() {
  T.rock = pbr(512, 512, (u, v, o) => {
    const n = fbm(u * 10, v * 10, 5, 161, 10), r = ridge(u * 6, v * 6, 5, 162, 6), p = vnoise(u * 40, v * 40, 163, 40);
    let c = mix3(hex('#8f918d'), hex('#c4c3bb'), n).map(x => x * (0.75 + r * 0.3));
    if (p > 0.78) c = c.map(x => x * 0.45);
    c = mix3(c, hex('#5f6a48'), cl(fbm(u * 4, v * 4, 3, 164, 4) - 0.6) * 1.6);
    o.c = c; o.h = r * 0.6 - (p > 0.78 ? (p - 0.78) * 3 : 0); o.r = 0.9;
  }, { ns: 3 });
  return T.rock;
}
// 树皮
export function genBark() {
  T.bark = pbr(256, 512, (u, v, o) => {
    const r = ridge(u * 8, v * 2, 5, 171, 8), n = fbm(u * 20, v * 6, 3, 172, 20);
    o.c = mix3(hex('#2e2620'), hex('#6a5a4a'), r * 0.8 + n * 0.2); o.h = r; o.r = 0.95;
  }, { ns: 3 });
  return T.bark;
}
// 竹竿（带竹节）
export function genBambooStalk() {
  T.bambooStalk = pbr(64, 512, (u, v, o) => {
    const lv = (v * 3) % 1, node = lv < 0.03 ? 1 : 0; const n = vnoise(u * 20, v * 60, 181, 20);
    o.c = node ? hex('#6c7a3a') : mix3(hex('#5f7f3a'), hex('#8aa055'), Math.sin(u * Math.PI) * 0.6 + n * 0.3); o.h = node ? 1 : 0.5; o.r = 0.5;
  }, { ns: 2 });
  return T.bambooStalk;
}

// 叶片簇（alpha 卡片）
function leafCard(W, colorFn, nLeaves, shape, seed) {
  const c = cnv(W, W), g = c.getContext('2d');
  let s = seed; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.clearRect(0, 0, W, W);
  // 枝
  g.strokeStyle = '#3b2e22'; g.lineWidth = W / 120; g.beginPath(); g.moveTo(W / 2, W); g.quadraticCurveTo(W * 0.45, W * 0.55, W / 2, W * 0.12); g.stroke();
  for (let i = 0; i < nLeaves; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * W * 0.42; const x = W / 2 + Math.cos(a) * r, y = W / 2 + Math.sin(a) * r * 0.95;
    const ang = Math.atan2(y - W * 0.6, x - W / 2) + (R() - 0.5) * 0.8;
    g.save(); g.translate(x, y); g.rotate(ang);
    const [fill, vein, fl] = colorFn(R(), i / nLeaves); shape(g, W, R, fill, vein, fl);
    g.restore();
  }
  return c;
}
export function genLeaves() {
  const leafShape = (L) => (g, W, R, fill, vein) => {
    const l = W * L * (0.7 + R() * 0.5), w = l * 0.42;
    g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -w, l, 0); g.quadraticCurveTo(l * 0.5, w, 0, 0); g.fill();
    g.strokeStyle = vein; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.95, 0); g.stroke();
  };
  const greens = (r, t) => { const k = 0.55 + r * 0.5; return [`rgb(${(58 + r * 40) * k | 0},${(92 + r * 50) * k | 0},${(38 + r * 20) * k | 0})`, 'rgba(20,30,10,.35)']; };
  const mk = (canvas) => { const t = toTex(canvas, true, false); t.premultiplyAlpha = false; return t; };
  T.leafBroad = mk(leafCard(512, greens, 160, leafShape(0.075), 7));
  // 海棠：粉白花簇 + 嫩叶
  T.leafHaitang = mk(leafCard(512, (r, t) => {
    if (r < 0.3) return greens(r * 2, t);
    const k = 0.85 + r * 0.15; return [`rgb(${242 * k | 0},${(170 + r * 60) * k | 0},${(180 + r * 50) * k | 0})`, 'rgba(190,70,90,.5)', true];
  }, 200, (g, W, R, fill, vein, fl) => {
    if (fl) {
      const p = W * 0.022 * (0.8 + R() * 0.4);
      for (let i = 0; i < 5; i++) { g.rotate(Math.PI * 2 / 5); g.fillStyle = fill; g.beginPath(); g.ellipse(p, 0, p, p * 0.72, 0, 0, 7); g.fill(); }
      g.fillStyle = '#f4d36a'; g.beginPath(); g.arc(0, 0, p * 0.35, 0, 7); g.fill();
    } else leafShape(0.06)(g, W, R, fill, vein);
  }, 11));
  // 松针
  T.leafPine = mk(leafCard(512, (r) => [`rgb(${30 + r * 30 | 0},${60 + r * 40 | 0},${40 + r * 20 | 0})`, ''], 260, (g, W, R, fill) => {
    g.strokeStyle = fill; g.lineWidth = 2; const l = W * 0.08; for (let i = 0; i < 7; i++) { g.rotate(0.25); g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); }
  }, 13));
  // 竹叶
  T.leafBamboo = mk(leafCard(512, (r) => [`rgb(${70 + r * 40 | 0},${110 + r * 40 | 0},${50 + r * 20 | 0})`, 'rgba(20,40,10,.3)'], 90, (g, W, R, fill) => {
    const l = W * 0.16 * (0.7 + R() * 0.5), w = l * 0.14; g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -w, l, 0); g.quadraticCurveTo(l * 0.4, w, 0, 0); g.fill();
  }, 17));
  // 柳丝（竖长条）
  T.willow = canvasTex(128, 512, (g, W, H) => {
    let s = 23; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 7; k++) {
      const x0 = 12 + k * 16 + R() * 6; g.strokeStyle = '#4d5a2a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x0, 0); g.quadraticCurveTo(x0 + 6, H * 0.5, x0 + R() * 8 - 4, H); g.stroke();
      for (let y = 4; y < H; y += 7) { const x = x0 + (y / H) * 4; g.fillStyle = `rgb(${90 + R() * 40 | 0},${130 + R() * 40 | 0},${50 + R() * 20 | 0})`; g.save(); g.translate(x, y); g.rotate((R() > 0.5 ? 1 : -1) * (0.5 + R() * 0.4)); g.beginPath(); g.ellipse(4, 0, 5, 1.6, 0, 0, 7); g.fill(); g.restore(); }
    }
  }, true, false);
  // 荷叶
  T.lotusLeaf = canvasTex(256, 256, (g, W) => {
    const gr = g.createRadialGradient(W / 2, W / 2, 4, W / 2, W / 2, W / 2); gr.addColorStop(0, '#7f9b4a'); gr.addColorStop(0.7, '#4f6e2e'); gr.addColorStop(1, '#3b5524');
    g.fillStyle = gr; g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, 7); g.fill();
    g.strokeStyle = 'rgba(200,220,150,.35)'; g.lineWidth = 2; for (let i = 0; i < 18; i++) { const a = i / 18 * 7; g.beginPath(); g.moveTo(W / 2, W / 2); g.lineTo(W / 2 + Math.cos(a) * W / 2, W / 2 + Math.sin(a) * W / 2); g.stroke(); }
  }, true, false);
  return T;
}

// 小精灵贴图：花瓣、烟、光晕、火焰
export function genSprites() {
  T.petal = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 28, 2, 32, 32, 28); gr.addColorStop(0, '#fff6f8'); gr.addColorStop(0.6, '#f6b8c6'); gr.addColorStop(1, 'rgba(240,150,170,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(32, 32, 26, 18, 0.5, 0, 7); g.fill(); }, true, false);
  T.smoke = canvasTex(128, 128, (g) => {
    for (let i = 0; i < 18; i++) { const x = 64 + Math.sin(i * 2.3) * 22, y = 64 + Math.cos(i * 1.7) * 22; const gr = g.createRadialGradient(x, y, 0, x, y, 34); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  }, true, false);
  T.glow = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.25, 'rgba(255,200,120,.5)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }, true, false);
  T.flame = canvasTex(64, 128, (g) => { const gr = g.createRadialGradient(32, 86, 2, 32, 76, 40); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.3, 'rgba(255,200,90,.95)'); gr.addColorStop(0.7, 'rgba(255,120,30,.4)'); gr.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(32, 6); g.quadraticCurveTo(58, 80, 32, 122); g.quadraticCurveTo(6, 80, 32, 6); g.fill(); }, true, false);
  T.ray = canvasTex(64, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,240,210,0)'); gr.addColorStop(0.3, 'rgba(255,240,210,.5)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); const h = g.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = h; g.fillRect(0, 0, 64, 256); }, true, false);
  return T;
}

// 屏风画：水墨山水（程序化）
export function genPainting() {
  T.painting = canvasTex(1024, 512, (g, W, H) => {
    g.fillStyle = '#e9dfc6'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 4) { const n = fbm(x / 60, y / 60, 3, 191, 0); g.fillStyle = `rgba(150,120,70,${n * 0.12})`; g.fillRect(x, y, 4, 1); }
    let s = 5; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let layer = 0; layer < 4; layer++) {
      const base = H * (0.45 + layer * 0.14), amp = H * (0.38 - layer * 0.07), alpha = 0.22 + layer * 0.18;
      g.fillStyle = `rgba(${40 - layer * 5},${48 - layer * 5},${50 - layer * 6},${alpha})`;
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) { const y = base - amp * Math.pow(fbm(x / 160 + layer * 10, layer, 4, 192, 0), 1.6) * 1.4 + Math.sin(x / 90 + layer) * 8; g.lineTo(x, y); }
      g.lineTo(W, H); g.fill();
    }
    g.fillStyle = 'rgba(60,40,30,.75)'; for (let i = 0; i < 30; i++) { const x = R() * W, y = H * 0.75 + R() * H * 0.2; g.fillRect(x, y - 18, 2, 18); g.beginPath(); g.arc(x + 1, y - 22, 6 + R() * 6, 0, 7); g.fill(); }
    g.fillStyle = '#9a2a1e'; g.fillRect(W - 90, 40, 26, 26);
    g.strokeStyle = '#3a2a1c'; g.lineWidth = 14; g.strokeRect(0, 0, W, H);
  }, true, false);
  return T.painting;
}
// 地衣（地毯）
export function genCarpet() {
  T.carpet = canvasTex(512, 512, (g, W) => {
    g.fillStyle = '#6b2a22'; g.fillRect(0, 0, W, W);
    g.strokeStyle = '#c69b52'; g.lineWidth = 10; g.strokeRect(24, 24, W - 48, W - 48); g.lineWidth = 3; g.strokeRect(46, 46, W - 92, W - 92);
    g.fillStyle = '#2f4f57'; g.fillRect(60, 60, W - 120, W - 120);
    g.strokeStyle = '#c69b52'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(W / 2, W / 2, 40 + i * 34, 0, 7); g.stroke(); }
    for (let y = 0; y < W; y += 2) { g.fillStyle = `rgba(0,0,0,${fbm(0, y / 30, 2, 201, 0) * 0.12})`; g.fillRect(0, y, W, 1); }
  }, true, false);
  return T.carpet;
}
// 书法卷轴
export function genScroll(text) {
  return canvasTex(512, 256, (g, W, H) => {
    g.fillStyle = '#f1e8d2'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d1b19'; g.font = 'bold 40px "STKaiti","KaiTi","Kaiti SC","Songti SC","Noto Serif SC",serif'; g.textAlign = 'center';
    const cols = text.split('|');
    cols.forEach((col, i) => { [...col].forEach((ch, j) => g.fillText(ch, W - 60 - i * 56, 52 + j * 44)); });
    g.fillStyle = '#a32a1d'; g.fillRect(48, H - 64, 30, 30);
  }, true, false);
}
// 丝绸 / 灯笼 / 帷幔
export function genCloth() {
  T.silk = canvasTex(256, 256, (g, W) => {
    g.fillStyle = '#b8322a'; g.fillRect(0, 0, W, W);
    for (let x = 0; x < W; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.25)'); gr.addColorStop(0.5, 'rgba(255,220,180,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(x, 0, 16, W); }
    g.fillStyle = '#d7a640'; g.fillRect(0, 0, W, 14); g.fillRect(0, W - 14, W, 14);
  }, true, true);
  T.curtain = pbr(256, 256, (u, v, o) => {
    const f = Math.sin(u * Math.PI * 2 * 6 + fbm(u * 4, v * 2, 3, 211, 4) * 3) * 0.5 + 0.5; const n = vnoise(u * 256, v * 256, 212, 256);
    let c = mix3(hex('#8a5a3a'), hex('#c9a77a'), f * 0.7 + n * 0.1);
    if (v > 0.85 && v < 0.9) c = hex('#6b2a22');
    o.c = c; o.h = f; o.r = 0.85;
  }, { ns: 3 });
  return T;
}
// 栏板花纹（勾片栏杆）
export function genRailPanel() {
  T.railPanel = canvasTex(256, 128, (g, W, H) => {
    g.fillStyle = '#a49f94'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#6f6a60'; g.lineWidth = 10;
    for (let i = 0; i < 4; i++) { const x = i * 64; g.beginPath(); g.moveTo(x + 8, H / 2); g.lineTo(x + 32, 12); g.lineTo(x + 56, H / 2); g.lineTo(x + 32, H - 12); g.closePath(); g.stroke(); }
    g.strokeStyle = '#8b867b'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
  }, true, true);
  return T.railPanel;
}
// 水面法线
export function genWaterNormals() {
  const W = 512; const hgt = new Float32Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) hgt[y * W + x] = fbm(x / 32, y / 32, 5, 221, 16);
  const c = cnv(W, W), g = c.getContext('2d'), id = g.createImageData(W, W); id.data.set(heightToNormal(hgt, W, W, 6, true)); g.putImageData(id, 0, 0);
  T.waterN = toTex(c, false); return T.waterN;
}
