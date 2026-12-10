// 粒子（落花、香烟、点击花瓣迸发、萤火）与后期（GTAO 环境光遮蔽、Bloom 泛光、SMAA 抗锯齿、ACES 色调映射）
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { T } from './textures.js';
import { rr, rnd, updaters } from './core.js';
import { fx } from './fxbus.js';

const pVS = `attribute float aSize; attribute float aAlpha; attribute float aRot; varying float vA; varying float vR;
uniform float uScale;
void main(){ vA = aAlpha; vR = aRot; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = aSize*uScale/max(0.1,-mv.z); gl_Position = projectionMatrix*mv;
  #include <fog_vertex>
}`.replace('#include <fog_vertex>', '#ifdef USE_FOG\n  vFogDepth = -mv.z;\n  #endif');
const pFS = `uniform sampler2D map; uniform vec3 color; varying float vA; varying float vR;
#include <fog_pars_fragment>
void main(){ vec2 c = gl_PointCoord - 0.5; float s = sin(vR), co = cos(vR); c = mat2(co,-s,s,co)*c + 0.5;
  vec4 t = texture2D(map, c); gl_FragColor = vec4(color*t.rgb, t.a*vA); if (gl_FragColor.a < 0.01) discard;
  #include <fog_fragment>
}`;
class Particles {
  constructor(n, map, color, blending = THREE.NormalBlending, fog = true) {
    this.n = n; const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n); this.rot = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.age = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1)); g.setAttribute('aRot', new THREE.BufferAttribute(this.rot, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, color: { value: new THREE.Color(color) }, uScale: { value: 600 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, fogNear: { value: 1 }, fogFar: { value: 1000 } },
      vertexShader: '#include <common>\n#include <fog_pars_vertex>\n' + pVS, fragmentShader: '#include <common>\n' + pFS, transparent: true, depthWrite: false, blending, fog });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.g = g;
  }
  dirty() { for (const k of ['position', 'aSize', 'aAlpha', 'aRot']) this.g.attributes[k].needsUpdate = true; }
}

export function buildParticles(scene, haitangs, censers) {
  // 落花：大部分围绕海棠树飘落，少量全府飘
  const petals = new Particles(1400, T.petal, '#ffffff');
  const P = petals; const spawn = (i, anyY) => {
    const t = haitangs.length && rnd() < 0.8 ? haitangs[Math.floor(rnd() * haitangs.length)] : null;
    const x = t ? t.x + rr(-3.5, 3.5) : rr(-30, 30), z = t ? t.z + rr(-3.5, 3.5) : rr(-64, 48);
    const top = t ? t.top : 14;
    P.pos[i * 3] = x; P.pos[i * 3 + 1] = anyY ? rr(0, top) : top - rr(0, 2); P.pos[i * 3 + 2] = z;
    P.vel[i * 3 + 1] = rr(0.35, 0.8); P.size[i] = rr(0.12, 0.22); P.alpha[i] = 1; P.rot[i] = rr(0, 6.28); P.life[i] = rr(0, 6.28);
  };
  for (let i = 0; i < P.n; i++) spawn(i, true);
  scene.add(P.points);
  // 落地花瓣（停留一会再消失）
  updaters.push((dt, t) => {
    if (!P.points.visible) return;
    for (let i = 0; i < P.n; i++) {
      const y = P.pos[i * 3 + 1];
      if (y > 0.03) {
        P.pos[i * 3 + 1] -= P.vel[i * 3 + 1] * dt;
        P.pos[i * 3] += (Math.sin(t * 0.8 + P.life[i]) * 0.5 + 0.35) * dt;
        P.pos[i * 3 + 2] += Math.cos(t * 0.6 + P.life[i] * 1.3) * 0.35 * dt;
        P.rot[i] += dt * (1 + P.life[i] * 0.2);
      } else { P.alpha[i] -= dt * 0.08; if (P.alpha[i] <= 0) spawn(i, false); }
    }
    P.dirty();
  });

  // 香烟：持续 + 点击迸发
  const smoke = new Particles(500, T.smoke, '#d8d4cc');
  const S = smoke; let next = 0;
  const emit = (p, burst) => {
    const i = next; next = (next + 1) % S.n;
    S.pos[i * 3] = p.x + rr(-0.03, 0.03); S.pos[i * 3 + 1] = p.y; S.pos[i * 3 + 2] = p.z + rr(-0.03, 0.03);
    S.vel[i * 3] = rr(-0.05, 0.05) * (burst ? 6 : 1); S.vel[i * 3 + 1] = rr(0.18, 0.32) * (burst ? 2.2 : 1); S.vel[i * 3 + 2] = rr(-0.05, 0.05) * (burst ? 6 : 1);
    S.age[i] = 0; S.life[i] = burst ? rr(2.5, 4) : rr(4, 6.5); S.size[i] = burst ? 0.35 : 0.12; S.rot[i] = rr(0, 6.28); S.alpha[i] = 0;
  };
  for (let i = 0; i < S.n; i++) S.age[i] = 99;
  scene.add(S.points);
  let acc = 0;
  updaters.push((dt, t) => {
    acc += dt; while (acc > 0.12) { acc -= 0.12; censers.forEach(p => emit(p, false)); }
    for (let i = 0; i < S.n; i++) {
      if (S.age[i] > S.life[i]) { S.alpha[i] = 0; continue; }
      S.age[i] += dt; const k = S.age[i] / S.life[i];
      S.vel[i * 3] += Math.sin(t * 1.3 + i) * 0.02 * dt; S.vel[i * 3 + 2] += Math.cos(t * 1.1 + i * 0.7) * 0.02 * dt;
      S.pos[i * 3] += S.vel[i * 3] * dt; S.pos[i * 3 + 1] += S.vel[i * 3 + 1] * dt; S.pos[i * 3 + 2] += S.vel[i * 3 + 2] * dt;
      S.size[i] += dt * 0.12; S.rot[i] += dt * 0.3;
      S.alpha[i] = Math.min(1, k * 6) * (1 - k) * 0.55;
    }
    S.dirty();
  });
  fx.smokeBurst = (p) => { for (let i = 0; i < 40; i++) emit(p, true); };

  // 花瓣迸发（点海棠）
  const burst = new Particles(600, T.petal, '#ffffff'); const B = burst; let bn = 0;
  for (let i = 0; i < B.n; i++) B.age[i] = 99;
  scene.add(B.points);
  fx.petalBurst = (p) => {
    for (let k = 0; k < 160; k++) { const i = bn; bn = (bn + 1) % B.n;
      B.pos[i * 3] = p.x + rr(-1.5, 1.5); B.pos[i * 3 + 1] = p.y + rr(-1, 1); B.pos[i * 3 + 2] = p.z + rr(-1.5, 1.5);
      const a = rnd() * 6.28; const sp = rr(1, 4); B.vel[i * 3] = Math.cos(a) * sp; B.vel[i * 3 + 1] = rr(0.5, 3); B.vel[i * 3 + 2] = Math.sin(a) * sp;
      B.age[i] = 0; B.life[i] = rr(4, 7); B.size[i] = rr(0.14, 0.24); B.alpha[i] = 1; B.rot[i] = rr(0, 6); }
  };
  updaters.push((dt, t) => {
    for (let i = 0; i < B.n; i++) {
      if (B.age[i] > B.life[i]) { B.alpha[i] = 0; continue; }
      B.age[i] += dt;
      B.vel[i * 3] *= 1 - dt * 0.9; B.vel[i * 3 + 2] *= 1 - dt * 0.9; B.vel[i * 3 + 1] = B.vel[i * 3 + 1] * (1 - dt * 1.2) - dt * 0.6;
      B.vel[i * 3 + 1] = Math.max(B.vel[i * 3 + 1], -0.7);
      B.pos[i * 3] += (B.vel[i * 3] + Math.sin(t + i) * 0.3) * dt; B.pos[i * 3 + 1] = Math.max(0.03, B.pos[i * 3 + 1] + B.vel[i * 3 + 1] * dt); B.pos[i * 3 + 2] += B.vel[i * 3 + 2] * dt;
      B.rot[i] += dt * 2; B.alpha[i] = Math.min(1, (B.life[i] - B.age[i]) * 0.8);
    }
    B.dirty();
  });

  // 萤火（夜）
  const ff = new Particles(140, T.glow, '#d7ff9a', THREE.AdditiveBlending);
  for (let i = 0; i < ff.n; i++) { ff.pos[i * 3] = rr(-26, 28); ff.pos[i * 3 + 1] = rr(0.4, 3); ff.pos[i * 3 + 2] = rr(-62, -30); ff.size[i] = rr(0.12, 0.22); ff.life[i] = rnd() * 6.28; ff.alpha[i] = 0; }
  ff.points.visible = false; scene.add(ff.points);
  updaters.push((dt, t) => {
    if (!ff.points.visible) return;
    for (let i = 0; i < ff.n; i++) { const L = ff.life[i];
      ff.pos[i * 3] += Math.sin(t * 0.4 + L * 3) * 0.4 * dt; ff.pos[i * 3 + 1] += Math.sin(t * 0.7 + L * 5) * 0.2 * dt; ff.pos[i * 3 + 2] += Math.cos(t * 0.33 + L * 2) * 0.4 * dt;
      ff.alpha[i] = Math.max(0, Math.sin(t * 1.5 + L * 4)) * 0.9; }
    ff.dirty();
  });
  return { petals, smoke, burst, fireflies: ff, setScale: (s) => [petals, smoke, burst, ff].forEach(p => p.mat.uniforms.uScale.value = s) };
}

// ---------------- 后期 ----------------
export function buildComposer(renderer, scene, camera, opts) {
  const gl = renderer.getContext();
  const canHalf = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  if (!canHalf) return null;
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (opts.ao) {
    gtao = new GTAOPass(scene, camera, size.x, size.y);
    gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = 0.9;
    gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.25, samples: 14, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 16 });
    const cache = gtao._visibilityCache;
    gtao.overrideVisibility = function () { this.scene.traverse(o => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO) o.visible = false; }); };
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.16, 0.55, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const smaa = new SMAAPass(size.x, size.y);
  composer.addPass(smaa);
  return { composer, gtao, bloom, smaa };
}
