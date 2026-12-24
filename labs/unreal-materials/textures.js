// Unreal Materials Lab · texture files, painted as raw 8-bit pixels (row 0 = top, as in Unreal's UVs).
// Pure JS: each function returns { size, data } with RGBA bytes, the same as an imported PNG.
export const SIZE = 512;
export const FILES = {
  T_Panel_BC: 'Base color', T_PanelWhite_BC: 'Base color', T_Panel_ORM: 'AO · Roughness · Metallic', T_Panel_N: 'Normal (DirectX)', T_Panel_N_GL: 'Normal (OpenGL)',
  T_Panel_E: 'Emissive color', T_Leaf_BC: 'Base color + alpha', T_Dirt_M: 'Mask',
};
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
function noise(seed, cells) {
  const r = rng(seed), g = Float32Array.from({ length: cells * cells }, r), s = t => t * t * (3 - 2 * t);
  return (x, y) => { const fx = x / SIZE * cells, fy = y / SIZE * cells, i = Math.floor(fx), j = Math.floor(fy), u = s(fx - i), v = s(fy - j), at = (a, b) => g[((b % cells + cells) % cells) * cells + ((a % cells + cells) % cells)]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
}
const byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
function image(fn) { const data = new Uint8Array(SIZE * SIZE * 4); for (let y = 0, k = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, k += 4) { const c = fn(x, y); data[k] = byte(c[0]); data[k + 1] = byte(c[1]); data[k + 2] = byte(c[2]); data[k + 3] = byte(c[3] ?? 1); } return { size: SIZE, data }; }

// One painted metal panel: height, wear (bare metal) and grime are shared by all its maps, so they line up.
let panel = null;
function panelMaps() {
  if (panel) return panel;
  const N = SIZE * SIZE, h = new Float32Array(N), wear = new Float32Array(N), ao = new Float32Array(N), nA = noise(3, 8), nB = noise(5, 32), nC = noise(9, 96), cell = SIZE / 2;
  const scratch = new Float32Array(N), r = rng(17);
  for (let k = 0; k < 34; k++) { let x = r() * SIZE, y = r() * SIZE, a = r() * 6.28; const w = 0.8 + r() * 1.6, len = 25 + r() * 80; for (let s = 0; s < len; s += 0.5) { a += (r() - 0.5) * 0.03; x += Math.cos(a) * 0.5; y += Math.sin(a) * 0.5; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.hypot(i, j) <= w) scratch[(((y | 0) + j + SIZE) % SIZE) * SIZE + (((x | 0) + i + SIZE) % SIZE)] = 1; } }
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x, u = x % cell, v = y % cell, d = Math.min(u, v, cell - u, cell - v);
    const groove = Math.min(1, Math.max(0, (d - 4) / 7));
    const bu = Math.min(u, cell - u) - 34, bv = Math.min(v, cell - v) - 34, bd = Math.hypot(bu, bv), bolt = bd < 13 ? Math.sqrt(1 - (bd / 13) ** 2) : 0, ring = Math.max(0, 1 - Math.abs(bd - 15) / 3);
    const inset = Math.min(1, Math.max(0, (Math.max(Math.abs(u - cell / 2), Math.abs(v - cell / 2)) - 62) / 6));
    h[i] = groove * 1.3 + bolt * 1.1 - ring * 0.35 + inset * 0.7 + nC(x, y) * 0.05 - scratch[i] * 0.25;
    const edge = Math.max(0, 1 - Math.abs(d - 13) / 7) * 0.62 + Math.max(0, 1 - Math.abs(Math.max(Math.abs(u - cell / 2), Math.abs(v - cell / 2)) - 70) / 7) * 0.6 + (bolt > 0.5 ? 0.42 : 0);
    wear[i] = Math.max(scratch[i], edge + nB(x, y) * 0.5 + nA(x, y) * 0.35 > 0.98 ? 1 : 0) * (d > 6 ? 1 : 0);
    ao[i] = Math.min(1, 0.32 + 0.68 * groove) * (1 - ring * 0.45) * (1 - 0.28 * (1 - Math.abs(inset * 2 - 1)));
  }
  return (panel = { h, wear, ao, nA, nB, nC });
}
function normal(sign) {
  const { h } = panelMaps(), at = (x, y) => h[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  // Slopes along the image: x to the right and y down. DirectX (Unreal) stores Y down; OpenGL (Blender) stores Y up.
  return image((x, y) => { const dx = -(at(x + 1, y) - at(x - 1, y)) * 1.5, dy = -(at(x, y + 1) - at(x, y - 1)) * 1.5, l = Math.hypot(dx, dy, 1); return [dx / l * 0.5 + 0.5, sign * dy / l * 0.5 + 0.5, 1 / l * 0.5 + 0.5]; });
}
function baseColor(paint) {
  const { wear, ao, nA, nC } = panelMaps();
  return image((x, y) => { const i = y * SIZE + x, f = (nC(x, y) - 0.5) * 0.05, g = (0.86 + 0.14 * ao[i]) * (0.93 + nA(x, y) * 0.1); return wear[i] ? [0.75 + f, 0.74 + f, 0.72 + f] : paint.map(c => c * g + f * 0.6); });
}
function leaf() {
  const n = noise(13, 32), inside = (x, y) => { const v = y / SIZE, u = (x - SIZE / 2 - Math.sin(v * Math.PI) * 18) / SIZE; if (v > 0.93) return Math.abs(u) < 0.014 && v < 0.995; if (v < 0.05) return false; return Math.abs(u) < 0.36 * Math.pow(Math.sin((v - 0.05) / 0.88 * Math.PI), 0.75) * (1 - 0.25 * (1 - v)); };
  return image((x, y) => { const v = y / SIZE, du = x - SIZE / 2 - Math.sin(v * Math.PI) * 18, vein = Math.abs(du) < 3 || (Math.abs(((y + Math.abs(du) * 0.8) % 58) - 29) < 1.6 && Math.abs(du) > 6), f = n(x, y) * 0.13; let a = 0; for (const [i, j] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) a += inside(x + i, y + j) ? 0.25 : 0; return vein ? [0.62 + f, 0.72 + f, 0.36, a] : [0.25 + f, 0.47 + f, 0.15 + f * 0.5, a]; });
}
const MAKE = {
  T_Panel_BC: () => baseColor([0.86, 0.36, 0.1]), T_PanelWhite_BC: () => baseColor([0.88, 0.88, 0.87]),
  T_Panel_ORM: () => { const { wear, ao, nA, nB } = panelMaps(); return image((x, y) => { const i = y * SIZE + x; return [ao[i], wear[i] ? 0.3 + nB(x, y) * 0.1 : 0.5 + nA(x, y) * 0.16 + (1 - ao[i]) * 0.2, wear[i]]; }); },
  T_Panel_N: () => normal(1), T_Panel_N_GL: () => normal(-1),
  T_Panel_E: () => image((x, y) => { const u = x % 256, v = y % 256, on = Math.abs(v - 128) < 7 && Math.abs(u - 128) < 46; return on ? [0.15, 0.85, 1] : [0, 0, 0]; }),
  T_Leaf_BC: leaf,
  T_Dirt_M: () => { const a = noise(21, 6), b = noise(22, 24), c = noise(23, 90); return image((x, y) => { const v = Math.min(1, Math.max(0, (a(x, y) * 0.55 + b(x, y) * 0.3 + c(x, y) * 0.15 - 0.38) * 3)); return [v, v, v]; }); },
};
const cache = new Map();
export function pixels(name) { if (!cache.has(name)) cache.set(name, MAKE[name]()); return cache.get(name); }
