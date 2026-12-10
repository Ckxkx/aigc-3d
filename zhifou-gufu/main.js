// 知否 · 宁远侯府 v2 —— 入口：分步营造（带进度）、灯光、昼夜、后期、自适应画质、主循环
// 全部几何、贴图均由代码生成，不加载任何外部 3D 模型
import * as THREE from 'three';
import * as TX from './js/textures.js';
import { buildMaterials, M, U } from './js/materials.js';
import { world, batch, buildInstancers, updaters, colliders, reseed, interactives } from './js/core.js';
import { buildSky, SKY } from './js/sky.js';
import { buildCompound } from './js/layout.js';
import { lanterns, doors } from './js/buildings.js';
import { flames, censers } from './js/interiors.js';
import { water } from './js/garden.js';
import { buildParticles, buildComposer } from './js/effects.js';
import { createControls } from './js/controls.js';
import { createTour } from './js/tour.js';
import { createUI } from './js/ui.js';
import { halls } from './js/buildings.js';

const $ = id => document.getElementById(id);
const loadEl = $('load');
const tick = () => new Promise(r => setTimeout(r, 0));
let pctNow = 0;
function progress(msg, pct) { if (pct != null) pctNow = pct; if (loadEl && !loadEl.dataset.err) loadEl.innerHTML = `${msg}<div class="bar"><i style="width:${pctNow}%"></i></div><small>${pctNow | 0}%</small>`; }
function fail(e) {
  console.error(e);
  if (loadEl) { loadEl.dataset.err = 1; loadEl.style.opacity = 1; loadEl.innerHTML = '加载出错：' + (e && (e.message || e)) + '<br><small>请截图发给作者 · 可尝试加 ?q=0 低画质</small>'; }
}

async function init() {
  const qs = new URLSearchParams(location.search);
  const canvas = $('c');
  // ---------- 渲染器 ----------
  const testCtx = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: qs.has('shot') });
  if (!testCtx) throw new Error('浏览器不支持 WebGL2，请换用新版 Chrome / Edge / Safari');
  const renderer = new THREE.WebGLRenderer({ canvas, context: testCtx, antialias: false });
  const isTouch = matchMedia('(pointer: coarse)').matches;
  let Q = qs.has('q') ? +qs.get('q') : (isTouch ? 1 : 3);
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q >= 2 ? 2 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = Q > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('显卡上下文丢失（内存不足）。请刷新，或加 ?q=0 低画质'); }, false);

  const scene = new THREE.Scene();
  scene.add(world);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 4000);
  camera.position.set(64, 50, 98);

  // ---------- 贴图 ----------
  const gens = [['青砖', TX.genBrick], ['白灰墙', TX.genPlaster], ['条石', TX.genStone], ['青石板', TX.genPaving], ['金砖', TX.genFloor], ['板瓦', TX.genRoofBase], ['筒瓦', TX.genTubeTile], ['瓦当', TX.genWadang], ['椽望', TX.genEaveUnder], ['朱漆', TX.genLacquer],
    ['杉木', () => TX.genWood('fir', '#5a3d27', '#80603f', 0.72)], ['花梨', () => TX.genWood('rose', '#3b1f15', '#6a3a26', 0.38)], ['彩画', TX.genCaihua], ['格扇', TX.genLattice], ['草地', TX.genGround], ['泥土', TX.genSoil], ['湖石', TX.genRock], ['树皮', TX.genBark], ['竹', TX.genBambooStalk],
    ['叶片', TX.genLeaves], ['粒子', TX.genSprites], ['屏风画', TX.genPainting], ['地衣', TX.genCarpet], ['丝绸', TX.genCloth], ['栏板', TX.genRailPanel], ['水波', TX.genWaterNormals]];
  for (let i = 0; i < gens.length; i++) { progress('备料 · ' + gens[i][0], 2 + i / gens.length * 38); await tick(); gens[i][1](); }
  buildMaterials(renderer.capabilities.getMaxAnisotropy());
  progress('搭天幕', 42); await tick();
  // ---------- 灯光 ----------
  const sun = new THREE.DirectionalLight('#ffe2b8', 3.3);
  sun.position.copy(SKY.sunDir).multiplyScalar(170); sun.target.position.set(0, 0, -8);
  sun.castShadow = Q > 0;
  const smax = renderer.capabilities.maxTextureSize; const ss = Q >= 3 && smax >= 8192 ? 4096 : 2048;
  sun.shadow.mapSize.set(ss, ss);
  const sc = sun.shadow.camera; sc.left = -82; sc.right = 82; sc.top = 82; sc.bottom = -82; sc.near = 20; sc.far = 400;
  sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#d4e2ee', '#6b5c48', 0.35); scene.add(hemi);
  scene.fog = new THREE.FogExp2('#d3d5ca', 0.0032);
  buildSky(scene, renderer);
  scene.environmentIntensity = 0.75;

  // ---------- 营造 ----------
  let p0 = 44;
  const { haitang } = buildCompound(SKY.sunDir, (m) => { p0 = Math.min(80, p0 + 4); progress(m, p0); });
  await tick();
  progress('合批 · 实例化', 84); await tick();
  buildInstancers(world); batch.build(world);
  world.updateMatrixWorld(true);
  progress('点灯 · 焚香', 88); await tick();
  const particles = buildParticles(scene, haitang, censers);
  // 后期
  let post = Q >= 1 ? buildComposer(renderer, scene, camera, { ao: Q >= 3 }) : null;
  const controls = createControls(camera, canvas, { blockFns: [(x, z, feet) => feet < 0.3 && (Math.hypot((x - 3) / 1.3, (z + 46) / 0.78) < 14) && isPond(x, z)] });
  controls.rebuildGrid();
  const tour = createTour(camera);

  // ---------- 昼夜 ----------
  let night = 0, nightTarget = qs.get('night') === '1' ? 1 : 0;
  const C = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
  const fogDay = '#d3d5ca', fogNight = '#121a28';
  function applyNight(k) {
    night = k; SKY.night = k; SKY.uniforms.uNight.value = k;
    const sd = SKY.sunDir.clone().lerp(SKY.moonDir, k).normalize();
    sun.position.copy(sd).multiplyScalar(170);
    sun.color.copy(C('#ffe2b8', '#9db2ea', k)); sun.intensity = THREE.MathUtils.lerp(3.3, 0.32, k);
    hemi.color.copy(C('#d4e2ee', '#3c4a72', k)); hemi.groundColor.copy(C('#6b5c48', '#141418', k)); hemi.intensity = THREE.MathUtils.lerp(0.35, 0.1, k);
    scene.fog.color.copy(C(fogDay, fogNight, k)); scene.fog.density = THREE.MathUtils.lerp(0.0032, 0.0048, k);
    scene.environmentIntensity = THREE.MathUtils.lerp(0.75, 0.22, k);
    for (const m of SKY.mountains) { m.material.uniforms.uHaze.value.copy(C('#d6d6cb', '#1a2233', k)); m.material.uniforms.uInk.value.copy(C(m.userData.L.ink, '#0a0e14', k)); }
    for (const mat of [M.leafDoor, M.win, M.leafPanel]) mat.emissiveIntensity = k * 1.25;
    const ln = k > 0.5; lanterns.forEach(L => { if (L.night !== ln) { L.night = ln; L.apply(); } });
    flames.forEach(f => f.k = 1 + k * 1.6);
    for (const h of Object.values(halls)) if (h.fill) h.fill.intensity = THREE.MathUtils.lerp(9, 16, k);
    particles.fireflies.points.visible = k > 0.5;
    if (post) { post.bloom.strength = THREE.MathUtils.lerp(0.16, 0.7, k); post.bloom.threshold = THREE.MathUtils.lerp(0.92, 0.55, k); }
    renderer.toneMappingExposure = THREE.MathUtils.lerp(0.95, 1.2, k);
    if (water) { water.material.uniforms.sunDirection.value.copy(sd); water.material.uniforms.sunColor.value.copy(C('#fff1d6', '#7f8fb8', k)); water.material.uniforms.waterColor.value.copy(C('#1d3a33', '#06101a', k)); }
    SKY.rays.forEach(r => r.visible = k < 0.6);
  }
  applyNight(nightTarget); SKY.updateEnv();
  let envDirty = false;
  const ctx = { camera, renderer, controls, tour, particles,
    isNight: () => nightTarget > 0.5,
    setNight: (on) => { nightTarget = on ? 1 : 0; envDirty = true; } };
  const ui = createUI(ctx);
  // ---------- URL 参数 ----------
  if (qs.get('night') === '1') { document.body.classList.add('night'); $('bNight').classList.add('on'); $('bNight').textContent = '天明'; }
  if (qs.get('labels') === '0') { document.body.classList.add('nolabel'); $('bLabel').classList.remove('on'); }
  if (qs.get('ui') === '0') document.body.classList.add('noui');
  if (qs.get('cam')) { const c = qs.get('cam').split(',').map(Number); camera.position.set(c[0], c[1], c[2]); controls.orbit.target.set(c[3], c[4], c[5]); camera.lookAt(c[3], c[4], c[5]); }
  else controls.orbit.target.set(0, 2, -6);
  if (qs.get('walk') === '1') { controls.setMode('walk'); ui.setOn('bWalk', true); }
  if (qs.get('tour') === '1') { controls.orbit.enabled = false; tour.start((+qs.get('t') || 0) * tour.total); ui.setOn('bTour', true); ui.setHint(); }

  // ---------- 尺寸 ----------
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w < h ? 64 : 50; camera.updateProjectionMatrix();
    if (post) post.composer.setSize(w, h);
    particles.setScale(h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360)));
  }
  addEventListener('resize', resize); resize();

  // ---------- 自适应画质 ----------
  let frames = 0, acc = 0, settle = 0, frameNo = 0;
  const forced = qs.has('q');
  function degrade() {
    if (Q >= 3 && post && post.gtao) { post.gtao.enabled = false; Q = 2; }
    else if (Q >= 2) { renderer.setPixelRatio(1); resize(); Q = 1.5; }
    else if (Q >= 1.5) { renderer.shadowMap.autoUpdate = false; Q = 1; }
    else if (Q >= 1 && post) { post = null; Q = 0.5; }
    console.log('[画质] 降级到', Q);
  }

  // ---------- 主循环 ----------
  const clock = new THREE.Clock();
  let ready = false;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05); const t = clock.elapsedTime;
    U.time.value = t; renderer.info.reset();
    if (Math.abs(night - nightTarget) > 0.001) { applyNight(night + Math.sign(nightTarget - night) * Math.min(Math.abs(nightTarget - night), dt / 1.6)); }
    else if (envDirty) { envDirty = false; SKY.updateEnv(); }
    const auto = tour.update(dt);
    controls.update(dt, auto);
    for (const u of updaters) u(dt, t);
    SKY.updateRays(camera, t);
    if (!renderer.shadowMap.autoUpdate && (frameNo % 3 === 0)) renderer.shadowMap.needsUpdate = true;
    if (post) post.composer.render(dt); else renderer.render(scene, camera);
    ui.updateLabels();
    frameNo++;
    if (ready && !forced) { frames++; acc += dt; if (acc > 2.5) { const fps = frames / acc; frames = 0; acc = 0; settle++; window.__fps = fps; if (settle > 1 && fps < 28 && Q > 0.5) degrade(); } }
    requestAnimationFrame(frame);
  }
  progress('落成', 96); await tick();
  frame();
  setTimeout(() => { ready = true; loadEl.style.opacity = 0; setTimeout(() => loadEl.remove(), 900); }, 200);
  window.__ready = true;
  window.__stats = () => { const i = renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, colliders: colliders.length, Q }; };
  window.__app = { scene, camera, renderer, controls, tour, doors, interactives };
}
// 池塘禁行（桥上除外：桥面 > 0.3m）
import { inPond } from './js/garden.js';
function isPond(x, z) { return inPond(x, z, 0.2); }

init().catch(fail);
