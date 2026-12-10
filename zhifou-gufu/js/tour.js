// 漫游：一条穿门入室的电影镜头路径（街口 → 正门 → 前院 → 仪门 → 正厅室内 → 穿堂后门 → 垂花门 → 海棠院 → 正房室内 → 后花园 → 拉升俯瞰）
import * as THREE from 'three';

export const TOUR_KEYS = [
  { p: [0, 9, 92], t: [0, 5, 48], cap: '忠宁街 · 宁远侯府' },
  { p: [0, 4.2, 68], t: [0, 5.5, 48] },
  { p: [0, 2.6, 58], t: [0, 4.6, 48], cap: '正门 · 朱漆大门 · 门钉 · 石狮' },
  { p: [0, 2.8, 52.5], t: [0, 2.8, 44] },
  { p: [0, 2.8, 47], t: [0, 2.6, 38] },
  { p: [0, 2.3, 41], t: [0, 3.6, 28], cap: '前院' },
  { p: [0, 2.3, 33.5], t: [0, 2.6, 26] },
  { p: [0, 2.3, 27.6], t: [0, 3.8, 20] },
  { p: [0, 2.5, 24], t: [0, 4.8, 15], cap: '正厅' },
  { p: [0, 2.8, 20.1], t: [0, 3.0, 13.5] },
  { p: [0, 2.8, 17.3], t: [0, 2.5, 11.5], cap: '正厅 · 屏风 · 香炉 · 烛台' },
  { p: [1.6, 2.8, 15.1], t: [-1.2, 2.3, 11.7] },
  { p: [3.2, 2.8, 12.8], t: [0, 2.7, 10.5] },
  { p: [3.3, 2.8, 10.2], t: [0, 2.8, 9.5] },
  { p: [0.9, 2.8, 9.7], t: [0, 2.6, 4.5] },
  { p: [0, 2.6, 7.6], t: [0, 2.4, 1.5], cap: '穿堂 · 垂花门' },
  { p: [0, 2.2, 4.8], t: [0, 2.2, -2] },
  { p: [0, 2.1, 0.3], t: [-6.5, 4.2, -5], cap: '正院 · 海棠 —— 绿肥红瘦' },
  { p: [2.5, 2.0, -3.2], t: [6.5, 4.4, -5] },
  { p: [0, 2.2, -7.8], t: [0, 3.2, -14], cap: '正房' },
  { p: [0, 2.6, -12.4], t: [0, 2.6, -18] },
  { p: [0, 2.6, -15], t: [-6.2, 1.9, -19.6], cap: '书案 · 文房四宝' },
  { p: [-3.4, 2.6, -17.6], t: [-6.2, 1.9, -19.8] },
  { p: [-1.2, 2.6, -16.2], t: [5, 2.2, -21] },
  { p: [0, 2.6, -12.9], t: [0, 2.4, -7] },
  { p: [-11.5, 2.4, -9.3], t: [-16, 2.2, -20] },
  { p: [-13.7, 2.4, -12.2], t: [-15.5, 2.2, -22] },
  { p: [-15.9, 2.3, -18], t: [-13, 2.2, -27] },
  { p: [-11, 2.2, -25.9], t: [0, 2.2, -26.5] },
  { p: [-2, 2.0, -25.9], t: [0, 2.0, -31], cap: '月洞门 · 后花园' },
  { p: [0, 2.0, -30], t: [-4, 2.2, -40] },
  { p: [-4, 3.0, -35], t: [-4, 3.2, -46], cap: '石拱桥 · 荷塘锦鲤' },
  { p: [-4, 4.3, -45.5], t: [8, 0.5, -47] },
  { p: [1, 6.5, -41], t: [21, 4, -56], cap: '六角亭' },
  { p: [14, 32, -16], t: [0, 0, -15] },
  { p: [66, 84, 78], t: [0, 0, -8], cap: '宁远侯府 · 全景' },
];
export const SEG_SEC = 2.6;
export function createTour(camera) {
  const pc = new THREE.CatmullRomCurve3(TOUR_KEYS.map(k => new THREE.Vector3(...k.p)), false, 'centripetal');
  const tc = new THREE.CatmullRomCurve3(TOUR_KEYS.map(k => new THREE.Vector3(...k.t)), false, 'centripetal');
  const total = SEG_SEC * (TOUR_KEYS.length - 1);
  const T = { on: false, t: 0, total, lastCap: -1, onCap: null, onEnd: null };
  T.start = (t0 = 0) => { T.on = true; T.t = t0; T.lastCap = -1; };
  T.stop = () => { T.on = false; };
  const tg = new THREE.Vector3();
  T.update = (dt) => {
    if (!T.on) return false;
    T.t += dt; let u = T.t / total;
    if (u >= 1) { u = 1; T.on = false; T.onEnd && T.onEnd(); }
    // 首尾缓入缓出
    const a = 0.04; const r = u < a ? u * u / (2 * a) : u > 1 - a ? (1 - a) - (1 - u) ** 2 / (2 * a) : u - a / 2;
    const s = Math.min(1, Math.max(0, r / (1 - a)));
    camera.position.copy(pc.getPoint(s)); tg.copy(tc.getPoint(s)); camera.lookAt(tg);
    const ki = Math.min(TOUR_KEYS.length - 1, Math.floor(s * (TOUR_KEYS.length - 1) + 0.5));
    if (ki !== T.lastCap && TOUR_KEYS[ki].cap) { T.lastCap = ki; T.onCap && T.onCap(TOUR_KEYS[ki].cap); }
    T.target = tg;
    return true;
  };
  return T;
}
