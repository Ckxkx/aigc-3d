// 可平铺的值噪声 / fbm（贴图生成用）
export function h2(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x, y, s = 0, P = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  let x0 = xi, x1 = xi + 1, y0 = yi, y1 = yi + 1;
  if (P) { x0 = ((x0 % P) + P) % P; x1 = ((x1 % P) + P) % P; y0 = ((y0 % P) + P) % P; y1 = ((y1 % P) + P) % P; }
  const a = h2(x0, y0, s), b = h2(x1, y0, s), c = h2(x0, y1, s), d = h2(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4, s = 0, P = 0) {
  let f = 0, a = 0.5, fr = 1, n = 0;
  for (let o = 0; o < oct; o++) { f += a * vnoise(x * fr, y * fr, s + o * 7, P ? P * fr : 0); n += a; a *= 0.5; fr *= 2; }
  return f / n;
}
// 脊状噪声（裂纹、石纹）
export function ridge(x, y, oct = 4, s = 0, P = 0) {
  let f = 0, a = 0.5, fr = 1, n = 0;
  for (let o = 0; o < oct; o++) { f += a * (1 - Math.abs(vnoise(x * fr, y * fr, s + o * 13, P ? P * fr : 0) * 2 - 1)); n += a; a *= 0.5; fr *= 2; }
  return f / n;
}
