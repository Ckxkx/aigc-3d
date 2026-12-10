// 材质库：PBR（颜色 + 法线 + 粗糙度），加世界坐标“做旧”着色补丁（墙根污渍、青苔、瓦面地衣斑）与风动
import * as THREE from 'three';
import * as TX from './textures.js';

export const U = { time: { value: 0 }, wind: { value: 1 } };
export const M = {};

const NOISE = `
float hk13(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(hk13(i),hk13(i+vec3(1,0,0)),f.x), mix(hk13(i+vec3(0,1,0)),hk13(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hk13(i+vec3(0,0,1)),hk13(i+vec3(1,0,1)),f.x), mix(hk13(i+vec3(0,1,1)),hk13(i+vec3(1,1,1)),f.x),f.y), f.z); }
`;
const WP_VERT = `
    vec4 wpp = vec4(transformed,1.0);
    #ifdef USE_INSTANCING
      wpp = instanceMatrix * wpp;
    #endif
    vWP = (modelMatrix * wpp).xyz;`;

// o: { grime: 高度(米), base: 地面高度, tint:[hex, 频率, 强度], moss: 强度, wind: 'grass'|'leaf' }
export function patch(mat, o) {
  const key = JSON.stringify(o);
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uWind = U.wind;
    let vs = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform float uTime; uniform float uWind;');
    if (o.wind) {
      const amp = o.wind === 'grass' ? 'pow(max(position.y,0.0),1.6)*0.35' : o.wind === 'willow' ? '(1.0-uv.y)*(1.0-uv.y)*0.55' : '0.06';
      vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 ip0 = vec4(0.,0.,0.,1.);
        #ifdef USE_INSTANCING
          ip0 = instanceMatrix * ip0;
        #endif
        vec3 wo = (modelMatrix*ip0).xyz;
        float sw = sin(uTime*1.6 + wo.x*0.31 + wo.z*0.23)*0.6 + sin(uTime*3.1 + wo.x*0.9 + wo.z*0.7)*0.4;
        transformed.x += sw * ${amp} * uWind;
        transformed.z += cos(uTime*1.3 + wo.z*0.4)*0.5 * ${amp} * uWind;`);
    }
    vs = vs.replace('#include <project_vertex>', '#include <project_vertex>' + WP_VERT);
    sh.vertexShader = vs;
    let code = '';
    if (o.grime) code += `
      float gn = vn3(vWP*1.7)*0.6 + vn3(vWP*6.3)*0.3;
      float grime = 1.0 - smoothstep(0.0, ${o.grime.toFixed(2)}, vWP.y - ${(o.base || 0).toFixed(2)} + (gn-0.45)*0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.52,0.54,0.46), grime*0.8);
      float moss = smoothstep(0.5,0.78, vn3(vWP*vec3(0.9,2.0,0.9)+3.1)) * grime * ${(o.moss ?? 0.7).toFixed(2)};
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16,0.2,0.08), moss);`;
    if (o.tint) {
      const c = new THREE.Color(o.tint[0]);
      code += `
      float tn = vn3(vWP*${o.tint[1].toFixed(3)})*0.65 + vn3(vWP*${(o.tint[1] * 4.1).toFixed(3)})*0.35;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})*1.6, smoothstep(0.45,0.85,tn)*${o.tint[2].toFixed(2)});`;
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + NOISE)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + code);
  };
  return mat;
}

function std(o) { return new THREE.MeshStandardMaterial(o); }
function rep(set, rx, ry = rx) {
  const out = {};
  for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (set[k]) { const t = set[k].clone(); t.needsUpdate = true; t.repeat.set(rx, ry); out[k] = t; }
  return out;
}

export function buildMaterials(maxAniso) {
  TX.setAniso(Math.min(8, maxAniso || 4));
  const T = TX.T;
  const ns = (x) => new THREE.Vector2(x, x);
  M.brick = patch(std({ ...rep(T.brick, 0.5), normalScale: ns(1.1) }), { grime: 0.9, moss: 0.8 });
  M.brickHall = patch(std({ ...rep(T.brick, 0.5), normalScale: ns(1.1) }), { tint: ['#5d6a3e', 0.6, 0.35] });
  M.plaster = patch(std({ ...rep(T.plaster, 0.25), normalScale: ns(0.8) }), { grime: 1.4, moss: 0.4, tint: ['#9a9282', 0.35, 0.5] });
  M.plasterIn = std({ ...rep(T.plaster, 0.25), normalScale: ns(0.5), color: '#f4efe4' });
  M.stone = patch(std({ ...rep(T.stone, 1 / 3), normalScale: ns(1.2) }), { grime: 0.5, moss: 0.6, tint: ['#6b7050', 0.5, 0.35] });
  M.stoneClean = std({ ...rep(T.stone, 1 / 3), normalScale: ns(1.0) });
  M.paving = patch(std({ ...rep(T.paving, 0.25), normalScale: ns(1.2) }), { tint: ['#55603a', 0.08, 0.45] });
  M.floor = std({ ...rep(T.floor, 0.5), normalScale: ns(0.6), envMapIntensity: 1.3 });
  M.ground = patch(std({ ...rep(T.ground, 0.125), normalScale: ns(1) }), { tint: ['#7a6a48', 0.05, 0.6] });
  M.soil = std({ ...rep(T.soil, 0.5) });
  M.roof = patch(std({ ...rep(T.roofBase, 1), normalScale: ns(1.3) }), { tint: ['#7a7c5c', 0.25, 0.55] });
  M.tube = patch(std({ ...rep(T.tube, 1), normalScale: ns(1.2) }), { tint: ['#7a7c5c', 0.25, 0.6] });
  M.ridge = patch(std({ ...rep(T.tube, 0.6, 2), color: '#bfc3c9', normalScale: ns(1) }), { tint: ['#7a7c5c', 0.3, 0.4] });
  M.wadang = std({ map: T.wadang, color: '#d8dde2', roughness: 0.7 });
  M.eave = std({ ...rep(T.eave, 1), normalScale: ns(1.2) });
  M.lacquer = std({ ...rep(T.lacquer, 1, 0.5), normalScale: ns(0.8) });
  M.fir = std({ ...rep(T.fir, 1) });
  M.firD = std({ ...rep(T.fir, 1), side: THREE.DoubleSide });
  M.firRed = std({ ...rep(T.fir, 1), color: '#c46a5a' });
  M.furn = std({ ...rep(T.rose, 1.5), envMapIntensity: 1.2 });
  M.caihua = std({ map: T.caihua, roughness: 0.75 });
  M.dougong = std({ vertexColors: true, roughness: 0.78, normalMap: T.fir.normalMap });
  M.leafDoor = std({ ...T.leaf, emissive: '#ffcf8a', emissiveIntensity: 0, roughness: 0.75, side: THREE.DoubleSide });
  M.win = std({ ...rep(T.win, 1), emissive: '#ffcf8a', emissiveIntensity: 0, roughness: 0.75 });
  M.leafPanel = std({ ...rep(T.leaf, 1), emissive: '#ffcf8a', emissiveIntensity: 0, roughness: 0.75 });
  M.redDoor = std({ ...rep(T.lacquer, 1, 0.5), color: '#ffb0a0' });
  M.gold = std({ color: '#c9a24a', metalness: 1, roughness: 0.32 });
  M.bronze = std({ color: '#5b4a33', metalness: 0.85, roughness: 0.45 });
  M.patina = std({ color: '#4f6e5e', metalness: 0.5, roughness: 0.6 });
  M.iron = std({ color: '#2a2826', metalness: 0.7, roughness: 0.55 });
  M.rock = patch(std({ ...rep(T.rock, 0.5), normalScale: ns(1.6) }), { tint: ['#5f6a40', 0.3, 0.5] });
  M.bark = std({ ...rep(T.bark, 1, 0.5), normalScale: ns(1.6) });
  M.bamboo = std({ ...rep(T.bambooStalk, 1, 0.33), roughness: 0.5 });
  const leafMat = (map, wind = 'leaf', extra = {}) => {
    const m = patch(std({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, ...extra }), { wind });
    m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45, side: THREE.DoubleSide });
    return m;
  };
  M.leafBroad = leafMat(T.leafBroad); M.leafHaitang = leafMat(T.leafHaitang); M.leafPine = leafMat(T.leafPine); M.leafBamboo = leafMat(T.leafBamboo);
  M.willow = leafMat(T.willow, 'willow');
  M.lotusLeaf = std({ map: T.lotusLeaf, alphaTest: 0.4, roughness: 0.4, side: THREE.DoubleSide });
  M.grass = patch(std({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), { wind: 'grass' });
  M.flower = patch(std({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), { wind: 'grass' });
  M.lantern = std({ map: T.silk, emissive: '#ff7a3a', emissiveMap: T.silk, emissiveIntensity: 0.15, roughness: 0.6, side: THREE.DoubleSide });
  M.curtain = std({ ...rep(T.curtain, 1), side: THREE.DoubleSide, roughness: 0.9 });
  M.curtainRed = std({ ...rep(T.curtain, 1), color: '#c9645a', side: THREE.DoubleSide, roughness: 0.9 });
  M.painting = std({ map: T.painting, roughness: 0.85 });
  M.carpet = std({ map: T.carpet, roughness: 0.95 });
  M.paper = std({ color: '#f1e8d2', roughness: 0.9, side: THREE.DoubleSide });
  M.ink = std({ color: '#141312', roughness: 0.3 });
  M.porcelain = std({ color: '#eef1f2', roughness: 0.12, envMapIntensity: 1.4 });
  M.celadon = std({ color: '#9fbcab', roughness: 0.15, envMapIntensity: 1.4 });
  M.cushion = std({ color: '#7b3a2c', roughness: 0.95 });
  M.white = std({ color: '#efe9dc', roughness: 0.9 });
  M.candle = std({ color: '#f3e8d0', roughness: 0.6, emissive: '#ffbb66', emissiveIntensity: 0.15 });
  M.railPanel = patch(std({ map: T.railPanel, roughness: 0.9 }), { tint: ['#6b7050', 0.6, 0.4] });
  M.catFur = std({ color: '#d9a066', roughness: 0.95 });
  M.catWhite = std({ color: '#f1ece2', roughness: 0.95 });
  M.dark = std({ color: '#1a1716', roughness: 0.6 });
  M.lionStone = patch(std({ ...rep(T.stone, 1), color: '#c9c4b8', normalScale: ns(1.5) }), { grime: 0.6, tint: ['#6b7050', 0.8, 0.3] });
  return M;
}
