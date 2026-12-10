// 天空与远景：渐变天穹 + 太阳光晕 + 流云 + 星月；水墨远山（多层）；汴京城屋顶剪影；远塔；丁达尔光束；PMREM 环境光
import * as THREE from 'three';
import { T } from './textures.js';
import { updaters, rr, rnd } from './core.js';

export const SKY = {
  sunDir: new THREE.Vector3(-0.5, 0.56, 0.62).normalize(),
  moonDir: new THREE.Vector3(0.35, 0.55, -0.6).normalize(),
  uniforms: null, night: 0,
};
const skyVS = `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`;
const skyFS = `
uniform vec3 uSun; uniform vec3 uMoon; uniform float uNight; uniform float uTime;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float f=0., a=.5; for(int i=0;i<6;i++){ f+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return f; }
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 zen = vec3(0.24,0.40,0.58), hor = vec3(0.90,0.86,0.76);
  vec3 day = mix(hor, zen, pow(clamp(h,0.,1.),0.5));
  float s = max(dot(d,uSun),0.);
  day += vec3(1.0,0.72,0.42)*(pow(s,5.)*0.32 + pow(s,40.)*0.7) * (1.0 - smoothstep(0.0,0.6,h)*0.4);
  day += vec3(1.0,0.95,0.86)*smoothstep(0.9994,0.99975,s)*30.;
  vec3 nz = vec3(0.012,0.02,0.05), nh = vec3(0.06,0.08,0.14);
  vec3 night = mix(nh, nz, pow(clamp(h,0.,1.),0.5));
  float m = max(dot(d,uMoon),0.);
  night += vec3(0.5,0.6,0.85)*(pow(m,24.)*0.22 + pow(m,300.)*0.5);
  float disc = smoothstep(0.99955,0.99972,m);
  vec2 mp = (d - uMoon*m).xy*900.; float crater = noise(mp*0.6)*0.25;
  night += vec3(1.,0.96,0.86)*disc*(5.0 - crater*8.);
  vec3 sd = d*260.; vec3 cell = floor(sd); float st = hash(cell.xy*1.37 + cell.z*7.13);
  float star = step(0.9975, st) * smoothstep(0.02,0.3,h) * (1.0-disc);
  night += vec3(0.9,0.92,1.0)*star*(0.7+0.5*sin(uTime*2.+st*300.));
  vec3 col = mix(day, night, uNight);
  if (h > 0.0) {
    vec2 uv = d.xz/(h+0.1)*0.9 + vec2(uTime*0.006, uTime*0.0025);
    float c = fbm(uv*1.3); float c2 = fbm(uv*1.3 + uSun.xz*0.08);
    float dens = smoothstep(0.5, 0.82, c) * smoothstep(0.0,0.3,h);
    float light = clamp((c - c2)*4.0 + 0.6, 0.2, 1.2);
    vec3 cd = vec3(1.0,0.97,0.92)*light*(1.0+pow(s,3.)*0.8);
    vec3 cn = vec3(0.10,0.12,0.18) + vec3(0.25,0.28,0.35)*pow(m,6.)*light;
    col = mix(col, mix(cd, cn, uNight), dens*0.85);
  }
  col = mix(col, mix(hor*0.9, nh*0.8, uNight), smoothstep(0.02,-0.12,h));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// 远山（水墨）
const mtVS = `attribute float aH; varying float vH; varying vec3 vW; void main(){ vH = aH; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const mtFS = `
uniform vec3 uInk; uniform vec3 uHaze; uniform float uFade;
varying float vH; varying vec3 vW;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  float ang = atan(vW.z, vW.x);
  float tex = noise(vec2(ang*180., vW.y*0.08))*0.5 + noise(vec2(ang*40., vW.y*0.03))*0.5;
  float k = clamp(uFade + (1.0 - vH)*0.75 - tex*0.12, 0.0, 1.0);
  vec3 c = mix(uInk, uHaze, k);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function buildSky(scene, renderer) {
  const U = { uSun: { value: SKY.sunDir.clone() }, uMoon: { value: SKY.moonDir.clone() }, uNight: { value: 0 }, uTime: { value: 0 } };
  SKY.uniforms = U;
  const skyMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1800, 64, 32), skyMat); dome.renderOrder = -10; dome.frustumCulled = false; dome.userData.noAO = true;
  scene.add(dome);
  updaters.push((dt, t) => { U.uTime.value = t; });

  // 远山：4 层
  const mts = [];
  const layers = [
    { R: 1150, amp: 210, base: 40, ink: '#3c4a4c', fade: 0.62, seed: 1 },
    { R: 900, amp: 150, base: 25, ink: '#34423f', fade: 0.45, seed: 2 },
    { R: 680, amp: 95, base: 12, ink: '#2b3734', fade: 0.3, seed: 3 },
    { R: 480, amp: 48, base: 6, ink: '#28302c', fade: 0.18, seed: 4 },
  ];
  for (const L of layers) {
    const N = 512, pos = [], ah = [], idx = [];
    const hf = (a) => { let y = 0; for (let k = 1; k <= 7; k++) y += Math.sin(a * (k * 2 + L.seed) + L.seed * k * 1.7) * Math.pow(0.62, k) * (1 + Math.sin(a * 0.5 + k) * 0.3); return Math.max(0, y * 0.9 + 0.35); };
    let maxH = 0; const hs = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; const h = L.base + L.amp * Math.pow(hf(a), 1.5) * (0.4 + 0.6 * Math.abs(Math.sin(a * 1.5 + L.seed))); hs.push(h); maxH = Math.max(maxH, h); }
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2; const x = Math.cos(a) * L.R, z = Math.sin(a) * L.R;
      pos.push(x, -30, z, x, hs[i], z); ah.push(0, hs[i] / maxH);
    }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(ah, 1)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({ uniforms: { uInk: { value: new THREE.Color(L.ink) }, uHaze: { value: new THREE.Color('#d6d6cb') }, uFade: { value: L.fade } }, vertexShader: mtVS, fragmentShader: mtFS, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.noAO = true; m.userData.L = L; scene.add(m); mts.push(m);
  }

  // 汴京城：屋顶剪影（实例化）
  const houseG = (() => {
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g;
  })();
  const roofG = (() => {
    const s = new THREE.Shape(); s.moveTo(-0.62, 0); s.quadraticCurveTo(-0.3, 0.12, 0, 0.55); s.quadraticCurveTo(0.3, 0.12, 0.62, 0); s.lineTo(-0.62, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -0.55); g.rotateY(Math.PI / 2); return g;
  })();
  const city = [];
  for (let x = -230; x <= 230; x += 11) for (let z = -300; z <= 220; z += 10) {
    const jx = x + rr(-3, 3), jz = z + rr(-3, 3);
    if (jx > -38 && jx < 38 && jz > -72 && jz < 70) continue;
    if (Math.abs(jz - 57) < 9 && Math.abs(jx) < 160) continue; // 忠宁街两侧留街
    if (Math.hypot(jx, jz) > 330) continue;
    if (rnd() < 0.2) continue;
    city.push([jx, jz, rr(6, 11), rr(3.2, 5), rr(5, 9), rnd() < 0.08 ? 1.8 : 1]);
  }
  const walls = new THREE.InstancedMesh(houseG, new THREE.MeshStandardMaterial({ color: '#d9d3c4', roughness: 0.95 }), city.length);
  const roofs = new THREE.InstancedMesh(roofG, new THREE.MeshStandardMaterial({ color: '#3b4046', roughness: 0.8 }), city.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  city.forEach(([x, z, w, h, d, big], i) => {
    const ry = rnd() < 0.85 ? 0 : Math.PI / 2; q.setFromEuler(new THREE.Euler(0, ry, 0));
    m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, h * big, d)); walls.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, h * big, z), q, new THREE.Vector3(w * 1.15, d * 0.9, d * 1.25)); roofs.setMatrixAt(i, m4);
  });
  walls.receiveShadow = roofs.receiveShadow = true; scene.add(walls, roofs);
  // 城中树
  const tg = new THREE.IcosahedronGeometry(1, 1); const tm = new THREE.MeshStandardMaterial({ color: '#4c5a34', roughness: 0.9 });
  const nT = 420; const trees = new THREE.InstancedMesh(tg, tm, nT); let ti = 0;
  for (let i = 0; i < nT * 3 && ti < nT; i++) {
    const a = rnd() * Math.PI * 2, r = rr(45, 320); const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (x > -38 && x < 38 && z > -72 && z < 70) continue;
    const s = rr(2.5, 5.5); m4.compose(new THREE.Vector3(x, s * 1.3, z), q.identity(), new THREE.Vector3(s, s * 1.2, s)); trees.setMatrixAt(ti++, m4);
  }
  trees.count = ti; scene.add(trees);
  // 远塔（八角九级）
  { const g = new THREE.Group(); g.position.set(-170, 0, -260); const mat = new THREE.MeshStandardMaterial({ color: '#6a5a4c', roughness: 0.9 }); const rm = new THREE.MeshStandardMaterial({ color: '#3a3d40', roughness: 0.8 });
    let y = 0; for (let i = 0; i < 9; i++) { const r = 7.5 - i * 0.55, h = i === 0 ? 9 : 5.2 - i * 0.2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 8), mat); b.position.y = y + h / 2; g.add(b); y += h;
      const e = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r * 1.45, 1.4, 8), rm); e.position.y = y + 0.4; g.add(e); y += 1.0; }
    const sp = new THREE.Mesh(new THREE.ConeGeometry(1.2, 9, 8), rm); sp.position.y = y + 4.5; g.add(sp);
    scene.add(g); }

  // 丁达尔光束（柱面公告板，朝向相机）
  const rayMat = new THREE.MeshBasicMaterial({ map: T.ray, color: '#ffe6c0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.11, fog: false, side: THREE.DoubleSide });
  const rays = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rr(3, 7), 90), rayMat.clone()); m.material.opacity = rr(0.05, 0.12);
    const c = new THREE.Vector3(rr(-26, 26), 0, rr(-55, 40)).addScaledVector(SKY.sunDir, 35); m.userData.c = c; m.userData.ph = rnd() * 6;
    m.userData.noAO = true; m.renderOrder = 5; scene.add(m); rays.push(m);
  }
  const _x = new THREE.Vector3(), _z = new THREE.Vector3(), _mm = new THREE.Matrix4();
  SKY.rays = rays;
  SKY.updateRays = (camera, t) => {
    for (const m of rays) {
      if (!m.visible) continue;
      const ax = SKY.sunDir; m.position.copy(m.userData.c);
      _z.subVectors(camera.position, m.position); _z.addScaledVector(ax, -_z.dot(ax)).normalize();
      _x.crossVectors(ax, _z).normalize(); _mm.makeBasis(_x, ax, _z); m.quaternion.setFromRotationMatrix(_mm);
      m.material.opacity = (0.06 + Math.sin(t * 0.3 + m.userData.ph) * 0.035) * (1 - SKY.night);
    }
  };

  // 环境光（PMREM 由天空生成）
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); const envDome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat); envScene.add(envDome);
  const groundDisk = new THREE.Mesh(new THREE.CircleGeometry(100, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5a5a4c' })); groundDisk.position.y = -2; envScene.add(groundDisk);
  let envRT = null;
  SKY.updateEnv = () => { const old = envRT; envRT = pmrem.fromScene(envScene, 0.02, 0.1, 400); scene.environment = envRT.texture; if (old) old.dispose(); };
  SKY.updateEnv();
  SKY.mountains = mts; SKY.dome = dome; SKY.groundDisk = groundDisk;
  return SKY;
}
