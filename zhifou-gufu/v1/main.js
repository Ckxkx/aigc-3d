import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ------------------------------------------------------------
// 知否 · 宁远侯府 —— 程序化 Three.js 场景（无外部模型，全部代码生成）
// 单位：米。+Z 朝南（大门），-Z 朝北（后花园）
// ------------------------------------------------------------

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 1200);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 6;
controls.maxDistance = 260;
controls.target.set(0, 2, 0);
camera.position.set(62, 48, 96);

// 稳定伪随机，保证每次生成一致
let seed = 20181225;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rr = (a, b) => a + (b - a) * rnd();

// ---------------- 天空 ----------------
const skyUniforms = {
  top: { value: new THREE.Color('#9fb7c4') },
  bottom: { value: new THREE.Color('#e9e6dc') },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(600, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.8)),1.0);}',
  })
);
scene.add(sky);
scene.fog = new THREE.Fog('#dfe0d8', 140, 520);

// ---------------- 灯光 ----------------
const hemi = new THREE.HemisphereLight('#eef2f0', '#6d6352', 1.35);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.4);
sun.position.set(-60, 90, 55);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera; sc.left = -75; sc.right = 75; sc.top = 85; sc.bottom = -85; sc.near = 10; sc.far = 260;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun);

// ---------------- 程序化贴图 ----------------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
// 筒瓦（竖向瓦垄）
const tileTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#3f444b'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const x = i * 32;
    const grd = g.createLinearGradient(x, 0, x + 32, 0);
    grd.addColorStop(0, '#2a2e33'); grd.addColorStop(0.35, '#5b6169'); grd.addColorStop(0.6, '#4a5057'); grd.addColorStop(1, '#262a2f');
    g.fillStyle = grd; g.fillRect(x + 4, 0, 24, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 4, y, 24, 2); }
  }
});
tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
// 格扇门窗（宋式直棂/方格）
function latticeTex(paper = '#e8dcc0', wood = '#6e2a20') {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = wood; g.fillRect(0, 0, w, h);
    // 上部格心
    g.fillStyle = paper; g.fillRect(18, 18, w - 36, h * 0.6);
    g.strokeStyle = wood; g.lineWidth = 6;
    for (let x = 18; x <= w - 18; x += 27) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x, 18 + h * 0.6); g.stroke(); }
    for (let y = 18; y <= 18 + h * 0.6; y += 27) { g.beginPath(); g.moveTo(18, y); g.lineTo(w - 18, y); g.stroke(); }
    // 腰板与裙板
    g.fillStyle = '#5a2219'; g.fillRect(18, h * 0.66, w - 36, h * 0.06);
    g.fillRect(18, h * 0.76, w - 36, h * 0.2);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(30, h * 0.78, w - 60, h * 0.16);
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  });
}
const doorTex = latticeTex();
const doorGlowTex = latticeTex('#ffd28a', '#3a160f');
// 斗拱带
const bracketTex = canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#4c2a1e'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) {
    g.fillStyle = '#7a3a26'; g.fillRect(x + 22, 30, 20, 34);
    g.fillStyle = '#2f5a52'; g.fillRect(x + 10, 18, 44, 12);
    g.fillStyle = '#8b4a2c'; g.fillRect(x + 2, 6, 60, 12);
    g.fillStyle = '#c9a25a'; g.fillRect(x + 28, 8, 8, 8);
  }
}, [1, 1]);
bracketTex.wrapS = THREE.RepeatWrapping;
// 石板地
const paveTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#a9a59b'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 64) for (let x = ((y / 64) % 2) * 48; x < w + 96; x += 96) {
    const v = 150 + Math.floor(rnd() * 30);
    g.fillStyle = `rgb(${v},${v - 3},${v - 10})`; g.fillRect(x - 96 + 2, y + 2, 92, 60);
  }
}, [1, 1]);
const grassTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#6e8448'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rr(60, 120) | 0},${rr(100, 150) | 0},${rr(40, 70) | 0},.5)`; g.fillRect(rnd() * w, rnd() * h, 2, 3); }
}, [40, 40]);
const plasterTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#ebe6da'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,110,90,${rr(0.02, 0.07)})`; g.fillRect(rnd() * w, rnd() * h, rr(2, 10), rr(2, 10)); }
}, [1, 1]);

// ---------------- 材质 ----------------
const M = {
  tile: new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.85, metalness: 0.05 }),
  eave: new THREE.MeshStandardMaterial({ color: '#5a3424', roughness: 0.9, side: THREE.BackSide }),
  ridge: new THREE.MeshStandardMaterial({ color: '#2e3237', roughness: 0.8 }),
  column: new THREE.MeshStandardMaterial({ color: '#7a2a20', roughness: 0.55 }),
  beam: new THREE.MeshStandardMaterial({ color: '#6a2a1e', roughness: 0.6 }),
  bracket: new THREE.MeshStandardMaterial({ map: bracketTex, roughness: 0.7 }),
  wall: new THREE.MeshStandardMaterial({ map: plasterTex, color: '#f2eee4', roughness: 0.95 }),
  plinth: new THREE.MeshStandardMaterial({ color: '#6b6a66', roughness: 0.9 }),
  stone: new THREE.MeshStandardMaterial({ color: '#b3aea3', roughness: 0.92 }),
  pave: new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.95 }),
  grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }),
  door: new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.7, emissive: '#000000', emissiveMap: doorGlowTex, emissiveIntensity: 0 }),
  redDoor: new THREE.MeshStandardMaterial({ color: '#8c231b', roughness: 0.45 }),
  stud: new THREE.MeshStandardMaterial({ color: '#c9a04a', roughness: 0.35, metalness: 0.8 }),
  water: new THREE.MeshStandardMaterial({ color: '#4d6f70', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.92 }),
  rock: new THREE.MeshStandardMaterial({ color: '#8f9090', roughness: 0.95, flatShading: true }),
  trunk: new THREE.MeshStandardMaterial({ color: '#4a3a2e', roughness: 1 }),
  leaf: new THREE.MeshStandardMaterial({ color: '#4f6e3a', roughness: 0.9, flatShading: true }),
  leaf2: new THREE.MeshStandardMaterial({ color: '#6c8a46', roughness: 0.9, flatShading: true }),
  blossom: new THREE.MeshStandardMaterial({ color: '#e7a3a6', roughness: 0.9, flatShading: true }),
  blossom2: new THREE.MeshStandardMaterial({ color: '#c9474f', roughness: 0.9, flatShading: true }),
  bamboo: new THREE.MeshStandardMaterial({ color: '#5f8a3e', roughness: 0.6 }),
  lantern: new THREE.MeshStandardMaterial({ color: '#b3261e', emissive: '#ff5a2a', emissiveIntensity: 0.15, roughness: 0.6 }),
  wood: new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 0.8 }),
  rail: new THREE.MeshStandardMaterial({ color: '#d9d4c8', roughness: 0.9 }),
};

const world = new THREE.Group(); scene.add(world);
function add(mesh, parent = world) { mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; }
function box(w, h, d, mat, x, y, z, parent = world, ry = 0) {
  const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), parent);
  m.position.set(x, y, z); m.rotation.y = ry; return m;
}

// ---------------- 曲面屋顶（反宇飞檐） ----------------
// corners(t) 返回 t 层的多边形顶点 [[x,z],...]；高度 h(t) 前缓后陡；角部起翘
function curvedRoof(cornersAt, H, lift, rings = 14, perEdge = 10, uvScale = [1, 1]) {
  const pos = [], uv = [], idx = [];
  const nC = cornersAt(0).length;
  const ringLen = nC * perEdge;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const cs = cornersAt(t);
    const y = H * Math.pow(t, 1.55);
    let acc = 0;
    for (let e = 0; e < nC; e++) {
      const a = cs[e], b = cs[(e + 1) % nC];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s <= perEdge; s++) {
        const u = s / perEdge;
        const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
        const corner = Math.pow(Math.abs(u - 0.5) * 2, 6); // 越近角越大
        const yl = y + lift * corner * Math.pow(1 - t, 2.2);
        pos.push(x, yl, z);
        uv.push((acc + len * u) * uvScale[0], t * uvScale[1]);
      }
      acc += len;
    }
  }
  const row = nC * (perEdge + 1);
  for (let r = 0; r < rings; r++) for (let e = 0; e < nC; e++) for (let s = 0; s < perEdge; s++) {
    const i = r * row + e * (perEdge + 1) + s;
    const a = i, b = i + 1, c = i + row, d = i + row + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function hipRoof(W, D, H, lift, parent, y) {
  // W、D 为檐口半宽/半深；正脊沿 X
  const rw = Math.max(W - D * 0.9, W * 0.32);
  const cornersAt = t => {
    const w = W + (rw - W) * t, d = D + (0.05 - D) * t;
    return [[-w, d], [w, d], [w, -d], [-w, -d]];
  };
  const g = curvedRoof(cornersAt, H, lift, 14, 12, [0.35, 4]);
  const top = add(new THREE.Mesh(g, M.tile), parent); top.position.y = y;
  const under = new THREE.Mesh(g, M.eave); under.position.y = y - 0.12; parent.add(under);
  // 正脊 + 鸱吻
  box(rw * 2 + 0.6, 0.55, 0.5, M.ridge, 0, y + H + 0.18, 0, parent);
  for (const s of [-1, 1]) {
    const cw = box(0.5, 1.2, 0.55, M.ridge, s * (rw + 0.3), y + H + 0.7, 0, parent);
    const tail = box(0.7, 0.3, 0.5, M.ridge, s * (rw - 0.05), y + H + 1.25, 0, parent);
    tail.rotation.z = s * 0.5; cw.rotation.z = -s * 0.08;
  }
  // 垂脊（沿角线）
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, w = W + (rw - W) * t, d = D + (0.05 - D) * t;
      pts.push(new THREE.Vector3(sx * w, y + H * Math.pow(t, 1.55) + lift * Math.pow(1 - t, 2.2) + 0.12, sz * d));
    }
    add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.14, 5), M.ridge), parent);
  }
}
function polyRoof(R, n, H, lift, parent, y) {
  const cornersAt = t => {
    const r = R * (1 - t) + 0.05 * t; const a = [];
    for (let i = 0; i < n; i++) { const ang = (i / n) * Math.PI * 2 + Math.PI / n; a.push([Math.cos(ang) * r, Math.sin(ang) * r]); }
    return a;
  };
  const g = curvedRoof(cornersAt, H, lift, 12, 8, [0.4, 3]);
  add(new THREE.Mesh(g, M.tile), parent).position.y = y;
  const u = new THREE.Mesh(g, M.eave); u.position.y = y - 0.1; parent.add(u);
  // 宝顶
  const f = add(new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), M.stud), parent); f.position.y = y + H + 0.3;
  const f2 = add(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.7, 8), M.stud), parent); f2.position.y = y + H + 0.8;
}

// ---------------- 殿堂 ----------------
// opts: w(面阔) d(进深) bays colH platH roofH lift x z ry front:'lattice'|'gate'
const halls = [];
function hall(o) {
  const g = new THREE.Group(); g.position.set(o.x, 0, o.z); g.rotation.y = o.ry || 0; world.add(g);
  const { w, d, bays } = o; const platH = o.platH ?? 0.9; const colH = o.colH ?? 4.2;
  // 台基 + 踏跺
  box(w + 2.4, platH, d + 2.4, M.stone, 0, platH / 2, 0, g);
  const stepN = Math.max(2, Math.round(platH / 0.3));
  for (let i = 0; i < stepN; i++) box(Math.min(w * 0.45, 6), platH * (stepN - i) / stepN, 0.42, M.stone, 0, platH * (stepN - i) / stepN / 2, d / 2 + 1.2 + 0.21 + i * 0.42, g);
  // 柱网
  const colG = new THREE.CylinderGeometry(0.26, 0.3, colH, 12);
  const bw = w / bays;
  const xs = []; for (let i = 0; i <= bays; i++) xs.push(-w / 2 + i * bw);
  const sideN = Math.max(2, Math.round(d / 3.5)); const zs = []; for (let i = 0; i <= sideN; i++) zs.push(-d / 2 + (i * d) / sideN);
  const colPos = [];
  xs.forEach(x => { colPos.push([x, d / 2]); colPos.push([x, -d / 2]); });
  zs.slice(1, -1).forEach(z => { colPos.push([-w / 2, z]); colPos.push([w / 2, z]); });
  colPos.forEach(([x, z]) => { const c = add(new THREE.Mesh(colG, M.column), g); c.position.set(x, platH + colH / 2, z); box(0.8, 0.25, 0.8, M.stone, x, platH + 0.12, z, g); });
  // 门窗与墙（前檐退半步做前廊）
  const inset = o.porch === false ? 0 : 1.1;
  const fz = d / 2 - inset;
  if (o.front === 'gate') {
    // 大门：中间朱漆大门带门钉，两侧白墙
    for (let i = 0; i < bays; i++) {
      const cx = -w / 2 + bw * (i + 0.5);
      if (i === Math.floor(bays / 2)) {
        for (const s of [-1, 1]) {
          const leaf = box(bw / 2 - 0.08, colH * 0.86, 0.18, M.redDoor, cx + s * (bw / 4), platH + colH * 0.43, 0, g);
          const studG = new THREE.SphereGeometry(0.07, 6, 4);
          const inst = new THREE.InstancedMesh(studG, M.stud, 49); let k = 0; const mm = new THREE.Matrix4();
          for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) { mm.makeTranslation(cx + s * (bw / 4) + (c - 3) * (bw / 2 - 0.5) / 6.5, platH + colH * 0.12 + r * colH * 0.1, 0.12); inst.setMatrixAt(k++, mm); }
          inst.castShadow = true; g.add(inst);
          const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 14), M.stud), g); ring.position.set(cx + s * 0.35, platH + colH * 0.45, 0.14);
        }
        box(bw, colH * 0.14, 0.3, M.beam, cx, platH + colH * 0.93, 0, g);
      } else {
        box(bw, colH, 0.5, M.wall, cx, platH + colH / 2, 0, g);
        box(bw, 0.9, 0.56, M.plinth, cx, platH + 0.45, 0, g);
      }
    }
  } else {
    for (let i = 0; i < bays; i++) {
      const cx = -w / 2 + bw * (i + 0.5);
      const p = add(new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.3, colH - 0.5), M.door), g);
      p.position.set(cx, platH + (colH - 0.5) / 2, fz);
    }
    box(w, colH, 0.4, M.wall, 0, platH + colH / 2, -d / 2 + 0.3, g);
    for (const s of [-1, 1]) box(0.4, colH, d - inset - 0.3, M.wall, s * (w / 2 - 0.05), platH + colH / 2, -inset / 2, g);
  }
  // 阑额 + 斗拱带
  const top = platH + colH;
  const bt = bracketTex.clone(); bt.needsUpdate = true; bt.repeat.set(w / 1.6, 1);
  const bm = M.bracket.clone(); bm.map = bt;
  box(w + 0.7, 0.45, d + 0.7, M.beam, 0, top + 0.2, 0, g);
  box(w + 1.1, 0.75, d + 1.1, bm, 0, top + 0.8, 0, g);
  // 屋顶
  hipRoof(w / 2 + (o.over ?? 2.2), d / 2 + (o.over ?? 2.2), o.roofH ?? d * 0.42, o.lift ?? 0.9, g, top + 1.15);
  if (o.label) halls.push({ label: o.label, obj: g, y: top + 1.15 + (o.roofH ?? d * 0.42) + 1.6 });
  return g;
}

// ---------------- 院墙 ----------------
function wall(x1, z1, x2, z2, h = 4.2, opts = {}) {
  const len = Math.hypot(x2 - x1, z2 - z1); const ang = Math.atan2(z2 - z1, x2 - x1);
  const g = new THREE.Group(); g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2); g.rotation.y = -ang; world.add(g);
  box(len, h, 0.6, M.wall, 0, h / 2, 0, g);
  box(len, 0.8, 0.7, M.plinth, 0, 0.4, 0, g);
  // 墙帽：两坡瓦顶
  for (const s of [-1, 1]) { const r = box(len + 0.2, 0.12, 0.85, M.tile, 0, h + 0.22, s * 0.32, g); r.rotation.x = s * 0.5; }
  box(len + 0.2, 0.2, 0.22, M.ridge, 0, h + 0.45, 0, g);
  return g;
}

// ---------------- 游廊 ----------------
function corridor(x1, z1, x2, z2) {
  const len = Math.hypot(x2 - x1, z2 - z1); const ang = Math.atan2(z2 - z1, x2 - x1);
  const g = new THREE.Group(); g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2); g.rotation.y = -ang; world.add(g);
  const W = 2.6, H = 3.1;
  box(len, 0.4, W + 0.4, M.stone, 0, 0.2, 0, g);
  const n = Math.max(1, Math.round(len / 3));
  const colG = new THREE.CylinderGeometry(0.14, 0.16, H, 8);
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const c = add(new THREE.Mesh(colG, M.column), g); c.position.set(-len / 2 + (i * len) / n, 0.4 + H / 2, s * W / 2); }
  box(len, 0.25, 0.2, M.beam, 0, 0.4 + H, W / 2, g); box(len, 0.25, 0.2, M.beam, 0, 0.4 + H, -W / 2, g);
  // 美人靠
  for (const s of [-1, 1]) box(len, 0.08, 0.3, M.wood, 0, 0.95, s * W / 2, g);
  for (const s of [-1, 1]) { const r = box(len + 0.3, 0.12, W / 2 + 0.9, M.tile, 0, 0.4 + H + 0.55, s * (W / 4 + 0.35), g); r.rotation.x = s * 0.42; }
  box(len + 0.3, 0.22, 0.25, M.ridge, 0, 0.4 + H + 0.98, 0, g);
}

// ---------------- 植物 ----------------
const blobG = new THREE.IcosahedronGeometry(1, 1);
function tree(x, z, s = 1, kind = 'green') {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); world.add(g);
  const tr = add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 4.2, 7), M.trunk), g); tr.position.y = 2.1; tr.rotation.z = rr(-0.08, 0.08);
  const n = kind === 'haitang' ? 9 : 7;
  for (let i = 0; i < n; i++) {
    let mat = rnd() > 0.5 ? M.leaf : M.leaf2;
    if (kind === 'haitang') mat = rnd() > 0.35 ? (rnd() > 0.4 ? M.blossom : M.blossom2) : M.leaf2;
    const b = add(new THREE.Mesh(blobG, mat), g);
    b.position.set(rr(-1.6, 1.6), rr(4, 6.2), rr(-1.6, 1.6)); b.scale.set(rr(1.2, 1.9), rr(0.9, 1.4), rr(1.2, 1.9));
  }
  return g;
}
function willow(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  const tr = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 5, 7), M.trunk), g); tr.position.y = 2.5; tr.rotation.z = 0.12;
  for (let i = 0; i < 5; i++) { const b = add(new THREE.Mesh(blobG, M.leaf2), g); b.position.set(rr(-1.5, 1.5) + 0.5, rr(5.2, 6.3), rr(-1.5, 1.5)); b.scale.set(1.6, 0.7, 1.6); }
  const strandG = new THREE.BoxGeometry(0.06, 3.2, 0.06);
  const inst = new THREE.InstancedMesh(strandG, M.leaf2, 70); const mm = new THREE.Matrix4();
  for (let i = 0; i < 70; i++) { const a = rnd() * Math.PI * 2, r = rr(1.2, 2.8); mm.makeTranslation(0.5 + Math.cos(a) * r, rr(3.6, 4.6), Math.sin(a) * r); inst.setMatrixAt(i, mm); }
  inst.castShadow = true; g.add(inst);
}
function bamboo(x, z, n = 26, R = 3) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  const st = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, 1, 6), M.bamboo, n);
  const lf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.8, 0), M.leaf, n * 2);
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const px = rr(-R, R), pz = rr(-R, R), h = rr(6, 9);
    q.setFromEuler(new THREE.Euler(rr(-0.06, 0.06), 0, rr(-0.06, 0.06)));
    mm.compose(new THREE.Vector3(px, h / 2, pz), q, sv.set(1, h, 1)); st.setMatrixAt(i, mm);
    for (let k = 0; k < 2; k++) { mm.compose(new THREE.Vector3(px + rr(-0.6, 0.6), h - k * 1.4, pz + rr(-0.6, 0.6)), q, sv.set(rr(0.8, 1.3), 0.5, rr(0.8, 1.3))); lf.setMatrixAt(i * 2 + k, mm); }
  }
  st.castShadow = lf.castShadow = true; g.add(st, lf);
}
function rock(x, z, s) {
  const g = new THREE.DodecahedronGeometry(1, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rr(0.7, 1.2), p.getY(i) * rr(0.8, 1.6), p.getZ(i) * rr(0.7, 1.2));
  g.computeVertexNormals();
  const m = add(new THREE.Mesh(g, M.rock)); m.position.set(x, s * 0.6, z); m.scale.setScalar(s); m.rotation.y = rr(0, 6);
}

// ---------------- 灯笼 ----------------
const lanterns = []; const lanternLights = [];
function lantern(x, y, z, light = false) {
  const m = add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), M.lantern)); m.scale.y = 1.25; m.position.set(x, y, z);
  box(0.36, 0.1, 0.36, M.beam, x, y + 0.55, z); box(0.36, 0.1, 0.36, M.beam, x, y - 0.55, z);
  lanterns.push(m);
  if (light) { const L = new THREE.PointLight('#ffae5c', 0, 26, 1.6); L.position.set(x, y - 0.2, z + 0.3); scene.add(L); lanternLights.push(L); }
}

// ============================================================
// 组装侯府
// ============================================================
// 地面
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), M.grass); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
function paved(w, d, x, z) { const t = paveTex.clone(); t.needsUpdate = true; t.repeat.set(w / 8, d / 8); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); m.receiveShadow = true; world.add(m); return m; }
// 忠宁街
paved(140, 16, 0, 57);
// 前院、内院铺地
paved(58, 22, 0, 37);
paved(58, 20, 0, 15);
paved(58, 30, 0, -10);
// 花园石径
paved(3, 36, -20, -44);

// 外围院墙
wall(-30, 48, -8.5, 48); wall(8.5, 48, 30, 48);
wall(-30, 48, -30, -64); wall(30, 48, 30, -64); wall(-30, -64, 30, -64);
// 二门隔墙（垂花门所在）
wall(-30, 4, -3, 4, 3.6); wall(3, 4, 30, 4, 3.6);
// 花园隔墙（月洞门）
wall(-30, -26, -2.8, -26, 3.6); wall(2.8, -26, 30, -26, 3.6);
// 月洞门
{
  const ringG = new THREE.TorusGeometry(2.4, 0.35, 8, 32, Math.PI * 1.55);
  const r = add(new THREE.Mesh(ringG, M.wall)); r.position.set(0, 2.2, -26); r.rotation.z = -Math.PI * 0.275 + Math.PI / 2 - Math.PI / 2;
  r.rotation.z = Math.PI * 1.5 - Math.PI * 0.775; // 开口朝下
  box(5.6, 1.0, 0.6, M.wall, 0, 4.1, -26);
  for (const s of [-1, 1]) { const rr2 = box(5.8, 0.12, 0.85, M.tile, 0, 4.8, -26 + s * 0.32); rr2.rotation.x = s * 0.5; }
}

// 1) 正门 · 宁远侯府
const gate = hall({ x: 0, z: 46, w: 13, d: 6, bays: 3, colH: 4.6, platH: 1.2, roofH: 2.6, lift: 0.8, front: 'gate', porch: false, label: '宁远侯府 · 正门' });
{
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.03), new THREE.MeshStandardMaterial({ map: new THREE.TextureLoader().load('../assets/plaque.png', t => { t.colorSpace = THREE.SRGBColorSpace; }), roughness: 0.4 }));
  plaque.position.set(0, 5.25, 3.42); gate.add(plaque);
  box(3.5, 1.2, 0.1, M.stud, 0, 5.25, 3.36, gate);
  // 角门
  for (const s of [-1, 1]) hall({ x: s * 10.5, z: 47, w: 3.6, d: 3, bays: 1, colH: 3.4, platH: 0.6, roofH: 1.4, lift: 0.4, over: 1.0, front: 'gate', porch: false });
  // 石狮（抽象）
  for (const s of [-1, 1]) {
    const base = box(1.4, 1.1, 2.0, M.stone, s * 5.2, 0.55, 53);
    const body = add(new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), M.stone)); body.position.set(s * 5.2, 1.7, 53.1); body.scale.set(0.9, 1.15, 1);
    const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), M.stone)); head.position.set(s * 5.2, 2.65, 53.5);
    const mane = add(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.2, 6, 12), M.stone)); mane.position.set(s * 5.2, 2.6, 53.4);
  }
  // 门前灯笼
  lantern(-4.3, 4.7, 49.6, true); lantern(4.3, 4.7, 49.6, true);
  // 拴马桩 & 上马石
  for (const s of [-1, 1]) { box(0.35, 2.2, 0.35, M.stone, s * 14, 1.1, 51); box(2, 0.7, 1.2, M.stone, s * 17, 0.35, 51); }
}

// 2) 前院：外书房 / 倒座房
for (const s of [-1, 1]) hall({ x: s * 21, z: 38, ry: -s * Math.PI / 2, w: 14, d: 6, bays: 5, colH: 3.6, platH: 0.6, roofH: 2.4, lift: 0.6, over: 1.6, label: s < 0 ? '外书房' : '' });
// 仪门
hall({ x: 0, z: 27, w: 9, d: 4.5, bays: 3, colH: 3.8, platH: 0.8, roofH: 2.0, lift: 0.6, over: 1.6, front: 'gate', porch: false, label: '仪门' });
wall(-30, 27, -6, 27, 3.4); wall(6, 27, 30, 27, 3.4);

// 3) 正厅（议事厅）
hall({ x: 0, z: 14, w: 22, d: 11, bays: 5, colH: 5.0, platH: 1.4, roofH: 4.6, lift: 1.1, label: '正厅' });
lantern(-6, 6.0, 20.2, true); lantern(6, 6.0, 20.2, false);
for (const s of [-1, 1]) hall({ x: s * 20, z: 15, ry: -s * Math.PI / 2, w: 10, d: 5, bays: 3, colH: 3.4, platH: 0.6, roofH: 2.0, lift: 0.5, over: 1.4 });

// 4) 垂花门
{
  const g = new THREE.Group(); g.position.set(0, 0, 4); world.add(g);
  box(6, 0.5, 4, M.stone, 0, 0.25, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 3.8, 10), M.column), g); c.position.set(sx * 2, 2.4, sz * 1.2); }
  // 垂莲柱
  for (const sx of [-1, 1]) { const p = add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1, 8), M.column), g); p.position.set(sx * 2, 3.6, 2.1); const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), M.stud), g); b.position.set(sx * 2, 3.05, 2.1); }
  box(4.6, 0.5, 0.3, M.beam, 0, 4.1, 2.1, g); box(4.6, 0.5, 0.3, M.beam, 0, 4.1, -1.2, g);
  const bt = bracketTex.clone(); bt.needsUpdate = true; bt.repeat.set(3, 1);
  box(4.4, 0.5, 0.12, new THREE.MeshStandardMaterial({ map: bt }), 0, 3.6, 2.15, g);
  hipRoof(3.4, 2.8, 1.8, 0.5, g, 4.45);
  halls.push({ label: '垂花门', obj: g, y: 8 });
}

// 5) 内院：正院正房 + 东西厢房 + 抄手游廊
hall({ x: 0, z: -17, w: 26, d: 11, bays: 7, colH: 4.8, platH: 1.2, roofH: 4.4, lift: 1.1, label: '正院 · 正房' });
for (const s of [-1, 1]) hall({ x: s * 17, z: -6, ry: -s * Math.PI / 2, w: 13, d: 7, bays: 5, colH: 4.0, platH: 0.8, roofH: 2.8, lift: 0.7, over: 1.8, label: s < 0 ? '西厢房' : '东厢房' });
corridor(-3.2, 2.2, -11.5, 2.2); corridor(3.2, 2.2, 11.5, 2.2);
corridor(-12.5, 1.2, -12.5, -0.6); corridor(12.5, 1.2, 12.5, -0.6);
corridor(-12.5, -12.2, -12.5, -11); corridor(12.5, -12.2, 12.5, -11);
lantern(-7, 5.8, -11, true); lantern(7, 5.8, -11, false);
// 院中海棠（绿肥红瘦）
tree(-6.5, -3, 1.0, 'haitang'); tree(6.5, -3, 1.0, 'haitang');
// 前院松柏
tree(-10, 34, 1.1); tree(10, 34, 1.1); tree(-14, 8, 0.9); tree(14, 8, 0.9);
// 水缸
for (const s of [-1, 1]) { const v = add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.7, 1.1, 16), M.beam)); v.position.set(s * 9, 0.55, 18.5); }

// 6) 后花园：池塘、拱桥、六角亭、水榭、假山、垂柳、竹林
{
  const shape = new THREE.Shape();
  const pts = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const r = 11 + Math.sin(a * 3) * 1.8 + Math.cos(a * 5) * 1.0; pts.push([Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.9]); }
  shape.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => shape.lineTo(p[0], p[1]));
  const water = new THREE.Mesh(new THREE.ShapeGeometry(shape, 4), M.water); water.rotation.x = -Math.PI / 2; water.position.set(3, 0.06, -44); water.receiveShadow = true; world.add(water);
  // 驳岸石
  pts.forEach(([px, pz], i) => { if (i % 1 === 0) { const s = rr(0.6, 1.1); const g = new THREE.DodecahedronGeometry(1, 0); const m = add(new THREE.Mesh(g, M.rock)); m.position.set(3 + px, s * 0.3, -44 - pz); m.scale.set(s * 1.3, s * 0.55, s); } });
  // 荷叶
  const lily = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 10), M.leaf2, 40); const mm = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, r = rr(4, 10); mm.makeTranslation(3 + Math.cos(a) * r * 1.1 + 4, 0.1, -44 + Math.sin(a) * r * 0.6); lily.setMatrixAt(i, mm); }
  world.add(lily);
  // 拱桥（沿 Z 跨池）
  const bridge = new THREE.Group(); bridge.position.set(-4, 0, -44); world.add(bridge);
  const N = 16, L = 16, Hb = 2.2;
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N; const z0 = -L / 2 + t0 * L, z1 = -L / 2 + t1 * L;
    const y0 = Math.sin(t0 * Math.PI) * Hb, y1 = Math.sin(t1 * Math.PI) * Hb;
    const seg = box(3.0, 0.3, Math.hypot(z1 - z0, y1 - y0) + 0.05, M.rail, 0, (y0 + y1) / 2 + 0.2, (z0 + z1) / 2, bridge);
    seg.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
    for (const s of [-1, 1]) { const r = box(0.18, 0.7, Math.hypot(z1 - z0, y1 - y0), M.rail, s * 1.4, (y0 + y1) / 2 + 0.7, (z0 + z1) / 2, bridge); r.rotation.x = seg.rotation.x; }
  }
  // 六角亭
  const pav = new THREE.Group(); pav.position.set(17, 0, -50); world.add(pav);
  const cyl = add(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.7, 6), M.stone), pav); cyl.position.y = 0.35;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.6, 8), M.column), pav); c.position.set(Math.cos(a) * 2.9, 0.7 + 1.8, Math.sin(a) * 2.9); }
  const ring = add(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.5, 6, 1, true), M.bracket), pav); ring.position.y = 4.5;
  polyRoof(4.6, 6, 3.4, 0.9, pav, 4.7);
  halls.push({ label: '六角亭', obj: pav, y: 10 });
  lantern(17, 4.0, -47.2, true);
  // 水榭（临水小轩）
  hall({ x: -2, z: -58, w: 12, d: 6, bays: 3, colH: 3.6, platH: 0.7, roofH: 2.6, lift: 0.8, over: 1.8, label: '临水轩' });
  // 假山
  [[-17, -36, 2.2], [-15, -38.5, 1.6], [-19.5, -39, 1.4], [-16.5, -34, 1.1], [-13, -50, 1.3], [24, -34, 1.6], [25, -37, 1.1]].forEach(([x, z, s]) => rock(x, z, s));
  // 垂柳 / 竹 / 海棠
  willow(-10, -33); willow(15, -33); willow(-11, -54);
  bamboo(-24, -55, 34, 3.5); bamboo(24, -58, 20, 2.5);
  tree(22, -42, 0.9, 'haitang'); tree(-24, -44, 1.0, 'haitang'); tree(8, -60, 0.9);
}
// 院外远景树
for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, r = rr(70, 140); tree(Math.cos(a) * r, Math.sin(a) * r * 0.9 - 5, rr(1.2, 2.2)); }
// 街对面的一排院墙与树（忠宁街氛围）
wall(-70, 66, 70, 66, 3.6);
for (let x = -60; x <= 60; x += 15) if (Math.abs(x) > 10) tree(x, 72, 1.3);

// ============================================================
// 落花（海棠花瓣）
// ============================================================
const PN = 700;
const pGeo = new THREE.BufferGeometry(); const pPos = new Float32Array(PN * 3); const pVel = new Float32Array(PN);
function resetPetal(i, anyY) { pPos[i * 3] = rr(-30, 30); pPos[i * 3 + 1] = anyY ? rr(0, 18) : rr(14, 20); pPos[i * 3 + 2] = rr(-62, 46); pVel[i] = rr(0.6, 1.4); }
for (let i = 0; i < PN; i++) resetPetal(i, true);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const petalTex = canvasTex(32, 32, (g) => { g.fillStyle = '#f0a7ae'; g.beginPath(); g.ellipse(16, 16, 12, 7, 0.6, 0, Math.PI * 2); g.fill(); });
const petals = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.45, map: petalTex, transparent: true, alphaTest: 0.3, color: '#ffffff' }));
scene.add(petals);

// ============================================================
// 标注
// ============================================================
const labelEls = halls.filter(h => h.label).map(h => { const el = document.createElement('div'); el.className = 'lbl'; el.textContent = h.label; document.body.appendChild(el); return { ...h, el }; });
const v3 = new THREE.Vector3();
function updateLabels() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  for (const L of labelEls) {
    L.obj.getWorldPosition(v3); v3.y = L.y; v3.project(camera);
    const vis = v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
    L.el.style.opacity = vis ? 1 : 0;
    L.el.style.left = ((v3.x + 1) / 2) * w + 'px'; L.el.style.top = ((1 - v3.y) / 2) * h + 'px';
  }
}

// ============================================================
// 漫游镜头（适合竖屏录制）
// ============================================================
const tourKeys = [
  { p: [0, 3.2, 78], t: [0, 5, 46], cap: '忠宁街 · 宁远侯府' },
  { p: [0, 2.6, 58], t: [0, 6, 46], cap: '' },
  { p: [0, 3.0, 42], t: [0, 3, 27], cap: '入府' },
  { p: [-6, 3.0, 30], t: [0, 5, 14], cap: '正厅' },
  { p: [0, 3.0, 7.5], t: [0, 4, 4], cap: '垂花门' },
  { p: [0, 2.4, 1], t: [-6, 4, -3], cap: '正院 · 海棠' },
  { p: [5, 2.6, -8], t: [0, 5, -17], cap: '' },
  { p: [0, 3.0, -23], t: [0, 2.5, -30], cap: '后花园' },
  { p: [-4, 4.2, -37], t: [17, 4, -50], cap: '' },
  { p: [8, 5, -30], t: [-4, 1, -50], cap: '一池春水' },
  { p: [40, 30, -20], t: [0, 0, -10], cap: '' },
  { p: [60, 58, 70], t: [0, 0, -5], cap: '知否知否 · 应是绿肥红瘦' },
];
const pCurve = new THREE.CatmullRomCurve3(tourKeys.map(k => new THREE.Vector3(...k.p)), false, 'centripetal');
const tCurve = new THREE.CatmullRomCurve3(tourKeys.map(k => new THREE.Vector3(...k.t)), false, 'centripetal');
const TOUR_SEC = 48;
let touring = false, tourT = 0;
const capEl = document.getElementById('cap'); let lastCap = -1;
function setCap(text) { capEl.style.opacity = 0; setTimeout(() => { capEl.textContent = text; if (text) capEl.style.opacity = 1; }, 500); }

// ============================================================
// 昼夜
// ============================================================
let night = false;
function applyNight(n) {
  night = n; document.body.classList.toggle('night', n);
  skyUniforms.top.value.set(n ? '#0b1430' : '#9fb7c4');
  skyUniforms.bottom.value.set(n ? '#28304a' : '#e9e6dc');
  scene.fog.color.set(n ? '#1b2238' : '#dfe0d8');
  hemi.intensity = n ? 0.32 : 1.35; hemi.color.set(n ? '#6f7fb5' : '#eef2f0');
  sun.intensity = n ? 0.35 : 2.4; sun.color.set(n ? '#9fb2ff' : '#fff3df');
  M.door.emissive.set(n ? '#ffffff' : '#000000'); M.door.emissiveIntensity = n ? 0.9 : 0;
  M.lantern.emissiveIntensity = n ? 2.2 : 0.15;
  lanternLights.forEach(L => (L.intensity = n ? 60 : 0));
  renderer.toneMappingExposure = n ? 1.25 : 1.05;
}

// ---------------- UI ----------------
const $ = id => document.getElementById(id);
$('bTour').onclick = () => { touring = !touring; tourT = 0; lastCap = -1; $('bTour').classList.toggle('on', touring); controls.enabled = !touring; if (!touring) { setCap(''); } };
$('bNight').onclick = () => { applyNight(!night); $('bNight').classList.toggle('on', night); $('bNight').textContent = night ? '天明' : '入夜'; };
$('bPetal').onclick = () => { petals.visible = !petals.visible; $('bPetal').classList.toggle('on', petals.visible); };
$('bLabel').onclick = () => { document.body.classList.toggle('nolabel'); $('bLabel').classList.toggle('on'); };
$('bTop').onclick = () => { touring = false; $('bTour').classList.remove('on'); controls.enabled = true; camera.position.set(0, 150, 30); controls.target.set(0, 0, -8); };

// URL 参数：?night=1&tour=1&t=0.3 方便录屏 / 截图
const qs = new URLSearchParams(location.search);
if (qs.get('night') === '1') { applyNight(true); $('bNight').classList.add('on'); $('bNight').textContent = '天明'; }
if (qs.get('labels') === '0') { document.body.classList.add('nolabel'); $('bLabel').classList.remove('on'); }
if (qs.get('ui') === '0') { $('bar').style.display = 'none'; $('title').style.display = 'none'; }
if (qs.get('tour') === '1') { touring = true; $('bTour').classList.add('on'); controls.enabled = false; }
if (qs.get('t')) tourT = parseFloat(qs.get('t')) * TOUR_SEC;
if (qs.get('cam')) { const c = qs.get('cam').split(',').map(Number); camera.position.set(c[0], c[1], c[2]); controls.target.set(c[3], c[4], c[5]); }

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w < h ? 62 : 45; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (touring) {
    tourT += dt; let u = tourT / TOUR_SEC;
    if (u >= 1) { u = 1; touring = false; $('bTour').classList.remove('on'); controls.enabled = true; }
    const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; // ease
    const s = 0.08 * u + 0.92 * e;
    camera.position.copy(pCurve.getPointAt(s)); const tg = tCurve.getPointAt(s); camera.lookAt(tg); controls.target.copy(tg);
    const ki = Math.min(tourKeys.length - 1, Math.round(s * (tourKeys.length - 1)));
    if (ki !== lastCap && tourKeys[ki].cap) { lastCap = ki; setCap(tourKeys[ki].cap); }
    if (u === 1) setTimeout(() => setCap(''), 2500);
  } else controls.update();
  if (petals.visible) {
    const t = clock.elapsedTime;
    for (let i = 0; i < PN; i++) {
      pPos[i * 3 + 1] -= pVel[i] * dt * 0.9;
      pPos[i * 3] += Math.sin(t * 0.7 + i) * dt * 0.6 + dt * 0.35;
      pPos[i * 3 + 2] += Math.cos(t * 0.5 + i * 1.3) * dt * 0.4;
      if (pPos[i * 3 + 1] < 0.05) resetPetal(i, false);
    }
    pGeo.attributes.position.needsUpdate = true;
  }
  renderer.render(scene, camera);
  updateLabels();
  requestAnimationFrame(frame);
}
frame();
setTimeout(() => { const l = $('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 900); }, 300);
window.__ready = true;
