// Trim Sheet Lab: paints a hotspot sheet of stone (colour and OpenGL normal map) for any set of rectangles.
import { SIZE, PALETTES } from './sheet.js?v=1';
import { pits, noise, sstep, mix, mul, hash } from './paint.js?v=4';
import { TRIM_KIND, isTrim } from './hotspot.js?v=1';

const N = SIZE;
let base = null;
// The stone itself, painted once: grain, colour variation, pits, rain streaks, and the slopes of the small relief.
function stone() {
  if (base) return base;
  const h = new Float32Array(N * N), tint = new Float32Array(N * N), tone = new Float32Array(N * N), rough = new Float32Array(N * N), streak = new Float32Array(N * N), gx = new Float32Array(N * N), gy = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, a = noise(x, y, 64, 71), b = noise(x, y, 16, 72), c = noise(x, y, 4, 73), d = noise(x, y, 2, 74), pit = pits(x, y, 32, 75, 0.3);
    h[i] = 0.9 * a + 0.45 * b + 0.12 * c + 0.06 * d - 0.7 * pit;
    tint[i] = 0.6 * noise(x, y, 128, 77) + 0.3 * b; tone[i] = 0.86 + 0.16 * a + 0.12 * (b - 0.5) + 0.16 * (c - 0.5) + 0.12 * (d - 0.5) - 0.3 * pit; rough[i] = b;
    streak[i] = sstep(0.62, 0.86, 0.7 * noise(x + 5 * noise(x, y, 32, 81), y * 0.05, 32, 78) + 0.3 * noise(x, y * 0.07, 8, 79));
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; gx[i] = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]; gy[i] = h[Math.min(N - 1, y + 1) * N + x] - h[Math.max(0, y - 1) * N + x]; }
  base = { tint, tone, rough, streak, gx, gy }; return base;
}
const canvasFrom = D => { const c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d').putImageData(new ImageData(D, N, N), 0, 0); return c; };
// Height profile of the trims, 0–1 across the strip (t from the top).
const PROFILE = {
  molding: t => t < 0.14 ? 0.95 : t < 0.55 ? 0.95 - 0.55 * (1 - Math.cos(Math.PI * (t - 0.14) / 0.41)) / 2 : t < 0.63 ? 0.4 : t < 0.86 ? 0.4 + 0.4 * Math.sin(Math.PI * (t - 0.63) / 0.23) : 0.6,
  band: t => 0.5 + 0.4 * sstep(0, 0.25, t) * sstep(1, 0.75, t),
  edge: t => Math.sin(Math.PI * t),
};
// rects: the painted rectangles. deg, px: angle and width of the bevel around each panel.
export function paintHotspots(rects, deg = 45, px = 12, paletteId = 'oak') {
  const B = stone(), p = PALETTES[paletteId], C = new Uint8ClampedArray(N * N * 4), M = new Uint8ClampedArray(N * N * 4), rad = Math.PI / 180;
  const put = (i, c, k, sx, sy) => {
    const nx = -sx, ny = sy, l = Math.hypot(nx, ny, 1), j = i * 4;
    C[j] = c[0] * k; C[j + 1] = c[1] * k; C[j + 2] = c[2] * k; C[j + 3] = 255;
    M[j] = (nx / l * 0.5 + 0.5) * 255; M[j + 1] = (ny / l * 0.5 + 0.5) * 255; M[j + 2] = (1 / l * 0.5 + 0.5) * 255; M[j + 3] = 255;
  };
  for (const r of rects) {
    if (isTrim(r) && TRIM_KIND[r.y]) {
      const kind = TRIM_KIND[r.y], f = PROFILE[kind];
      for (let y = 0; y < r.h; y++) {
        const t = (y + 0.5) / r.h, H = f(t), slope = (f(Math.min(1, t + 1 / r.h)) - f(Math.max(0, t - 1 / r.h))) * r.h * 0.18;
        for (let x = 0; x < N; x++) {
          const i = (r.y + y) * N + x, joint = kind !== 'edge' && Math.min(x % 256, 256 - x % 256) < 1.6;
          put(i, mix(p.stone, p.stone2, B.tint[i] * 0.6), joint ? 0.42 : B.tone[i] * (0.68 + 0.42 * H), B.gx[i] * 0.35, slope + B.gy[i] * 0.35);
        }
      }
      continue;
    }
    const w = Math.min(px, Math.min(r.w, r.h) * 0.45), own = hash(r.x, r.y, 5), shade = 0.84 + 0.3 * own, warm = 0.4 * hash(r.x, r.y, 6);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      const i = (r.y + y) * N + r.x + x, l = x + 0.5, rr = r.w - x - 0.5, t = y + 0.5, b = r.h - y - 0.5, e = Math.min(l, rr, t, b);
      const e2 = Math.max(0, e + (B.rough[i] - 0.5) * w * 0.45), tilt = Math.tan(Math.min(80, deg) * rad * (1 - sstep(0.35, 1, e2 / w)));
      let sx = 0, sy = 0; if (e === l) sx = tilt; else if (e === rr) sx = -tilt; else if (e === t) sy = tilt; else sy = -tilt;
      const worn = 1 - sstep(w * 0.6, w * 1.5, e2), groove = e < 1.2 ? 0.45 : 1, fall = Math.min(1, t / 40) * (1 - 0.75 * sstep(r.h * 0.35, r.h * 0.95, t));
      const c = mix(mix(p.stone, p.stone2, Math.min(1, B.tint[i] * 0.7 + warm)), [236, 222, 194], worn * 0.35);
      const wet = 0.62 * B.streak[i] * fall * (1 - worn);
      put(i, mix(c, [84, 84, 78], wet), B.tone[i] * (shade + (0.95 - shade) * wet) * groove * (0.9 + 0.1 * sstep(0, r.h * 0.3, b)), sx + B.gx[i] * 0.4, sy + B.gy[i] * 0.4);
    }
  }
  return { color: canvasFrom(C), normal: canvasFrom(M) };
}
// The Fill: the same stone without rectangles. It repeats in U and V (near the top and bottom it blends into its own middle).
export function paintFill(paletteId = 'oak') {
  const B = stone(), p = PALETTES[paletteId], C = new Uint8ClampedArray(N * N * 4), M = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) {
    const k = 1 - sstep(0, 160, Math.min(y, N - 1 - y)), y2 = (y + N / 2) % N;
    for (let x = 0; x < N; x++) {
      const i = y * N + x, q = y2 * N + x, a = A => k ? A[i] * (1 - k) + A[q] * k : A[i], j = i * 4;
      const c = mul(mix(p.stone, p.stone2, a(B.tint) * 0.7), a(B.tone) * 0.98), nx = -a(B.gx) * 0.5, ny = a(B.gy) * 0.5, l = Math.hypot(nx, ny, 1);
      C[j] = c[0]; C[j + 1] = c[1]; C[j + 2] = c[2]; C[j + 3] = 255; M[j] = (nx / l * 0.5 + 0.5) * 255; M[j + 1] = (ny / l * 0.5 + 0.5) * 255; M[j + 2] = (1 / l * 0.5 + 0.5) * 255; M[j + 3] = 255;
    }
  }
  return { color: canvasFrom(C), normal: canvasFrom(M) };
}
