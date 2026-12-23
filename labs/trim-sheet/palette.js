// Game Texturing Techniques: palettes and gradients. A small low-poly level that shares one tiny texture.
// Pure data and maths, no DOM. The texture has 8 columns, one per colour family, light at the top and dark at the bottom.
export const COLS = 8, ROWS = 8;
export const FAMILIES = ['Plaster', 'Stone', 'Wood', 'Clay', 'Leaves', 'Water', 'Metal', 'Light'];
const C = Object.fromEntries(['plaster', 'stone', 'wood', 'clay', 'leaf', 'water', 'metal', 'light'].map((k, i) => [k, i]));
// [light, dark] of every column.
export const THEMES = {
  day: { name: 'Day', ramps: [['#fff3d6', '#c99f74'], ['#d3d0c8', '#5d5f6e'], ['#c98f55', '#4b2a1c'], ['#f08a55', '#8a2d2c'], ['#b7d957', '#1f6b4a'], ['#8fe3e6', '#1f6a9c'], ['#dfe4ea', '#4a5568'], ['#fff6b0', '#f0a020']] },
  autumn: { name: 'Autumn', ramps: [['#ffe9c9', '#b98863'], ['#cfc4b4', '#5e5358'], ['#b97a48', '#3f221b'], ['#c96a4a', '#6b2430'], ['#ffc04a', '#b53c1e'], ['#9fc9c4', '#2f5f78'], ['#d8d3cc', '#4d4a55'], ['#fff0a0', '#f08a18']] },
  winter: { name: 'Winter', ramps: [['#eef2f8', '#9aa3bd'], ['#e4ebf5', '#66708f'], ['#a98a7c', '#3c3040'], ['#f2f6fc', '#8fa3c8'], ['#f7fbff', '#5b8a9c'], ['#dff4fb', '#7fb2d4'], ['#e6ecf4', '#4c5a78'], ['#fff2b8', '#f0a548']] },
  night: { name: 'Night', ramps: [['#7f8fc4', '#2b2f5e'], ['#6b78a8', '#20244a'], ['#5c5277', '#1b1733'], ['#6f5590', '#251b45'], ['#3f7f8c', '#12264a'], ['#4d7fc0', '#141f4f'], ['#8fa0cc', '#232a50'], ['#fff3a0', '#ff9a30']] },
};
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mixHex = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const rampsOf = st => THEMES[st.theme].ramps.map((r, c) => st.edits?.[st.theme]?.[c] || r);

// ─── The level ───────────────────────────────────────────────────────────────
// A part is one convex solid: { asset, kind, polys: [[[x, y, z]…]…], y0, y1 }. Its UVs only depend on its kind.
const part = (asset, kind, polys) => {
  const all = polys.flat(), n = all.length, mid = [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / n), ys = all.map(p => p[1]);
  return { asset, kind, y0: Math.min(...ys), y1: Math.max(...ys), polys: polys.map(p => { const m = normal(p), c = [0, 1, 2].map(k => p.reduce((s, q) => s + q[k], 0) / p.length - mid[k]); return m[0] * c[0] + m[1] * c[1] + m[2] * c[2] < 0 ? [...p].reverse() : p; }) };
};
export function normal(p) { const [a, b, c] = p, u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(q => q / l); }
const hexa = p => [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map(f => f.map(i => p[i]));
const box = (x, y, z, w, h, d) => hexa([[x, y, z], [x + w, y, z], [x + w, y, z + d], [x, y, z + d], [x, y + h, z], [x + w, y + h, z], [x + w, y + h, z + d], [x, y + h, z + d]]);
function drum(cx, cz, y0, y1, r0, r1, n, turn = 0) {
  const ring = (y, r) => Array.from({ length: n }, (_, i) => { const a = turn + i / n * Math.PI * 2; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; }), a = ring(y0, r0), b = ring(y1, r1), out = [a];
  if (r1 > 0) out.push(b);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.push(r1 > 0 ? [a[i], a[j], b[j], b[i]] : [a[i], a[j], [cx, y1, cz]]); }
  return out;
}
function house(id, x, z, w, h, d, up) {
  const x1 = x + w, z1 = z + d, m = x + w / 2, top = h + up, o = 0.12, e = 0.08, drop = o * up / (w / 2), out = [];
  const front = [[x, 0, z1], [x1, 0, z1], [x1, h, z1], [m, top, z1], [x, h, z1]], back = front.map(p => [p[0], p[1], z]);
  out.push(part(id, 'plaster', [front, back, ...front.map((p, i) => [p, front[(i + 1) % 5], back[(i + 1) % 5], back[i]])]));
  for (const s of [-1, 1]) { const xe = m + s * (w / 2 + o), a = [[xe, h - drop, z - o], [m, top, z - o], [m, top, z1 + o], [xe, h - drop, z1 + o]]; out.push(part(id, 'clay', hexa([...a, ...a.map(p => [p[0], p[1] + e, p[2]])]))); }
  out.push(part(id, 'wood', box(m - 0.13, 0, z1, 0.26, 0.46, 0.035)));
  for (const k of [0.1, 0.72]) out.push(part(id, 'light', box(x + w * k, h * 0.5, z1, w * 0.18, 0.2, 0.03)));
  out.push(part(id, 'light', box(x1, h * 0.45, z + d * 0.38, 0.03, 0.22, 0.24)));
  out.push(part(id, 'stone', box(x + w * 0.68, h * 0.9, z + d * 0.25, 0.17, up + 0.32, 0.17)));
  return out;
}
const tree = (id, x, z, s, turn = 0) => [part(id, 'wood', drum(x, z, 0, 0.42 * s, 0.09 * s, 0.065 * s, 6)), ...[[0.3, 0.95, 0.42], [0.62, 1.25, 0.34], [0.95, 1.55, 0.24]].map(([a, b, r], i) => part(id, 'leaf', drum(x, z, a * s, b * s, r * s, 0, 7, turn + i)))];
const barrel = (id, x, z) => [part(id, 'wood', drum(x, z, 0, 0.3, 0.12, 0.12, 10)), ...[0.06, 0.2].map(y => part(id, 'metal', drum(x, z, y, y + 0.035, 0.128, 0.128, 10)))];
const rock = (id, x, z, r) => [part(id, 'stone', drum(x, z, 0, r * 0.8, r, r * 0.55, 6, x))];
const lamp = (id, x, z) => [part(id, 'metal', drum(x, z, 0, 0.8, 0.03, 0.025, 6)), part(id, 'light', drum(x, z, 0.8, 0.96, 0.055, 0.075, 6)), part(id, 'metal', drum(x, z, 0.96, 1.06, 0.1, 0, 6))];
const well = (id, x, z) => [part(id, 'stone', drum(x, z, 0, 0.26, 0.26, 0.24, 10)), part(id, 'water', drum(x, z, 0.26, 0.262, 0.18, 0.18, 10)), ...[-1, 1].map(s => part(id, 'wood', box(x + s * 0.22 - 0.02, 0.2, z - 0.02, 0.04, 0.55, 0.04))), part(id, 'clay', drum(x, z, 0.72, 1, 0.36, 0, 4, Math.PI / 4))];
const ground = [part('ground', 'leaf', drum(0, 0, -0.06, 0, 2.62, 2.6, 14)), part('ground', 'wood', drum(0, 0, -0.5, -0.06, 2.35, 2.62, 14))];
export const LEVEL = [
  ...ground, ...house('house1', -1.45, -0.75, 1.2, 0.8, 0.95, 0.5), ...house('house2', 0.5, -1.25, 0.95, 0.7, 0.85, 0.45),
  ...tree('tree1', 1.75, 0.2, 0.95), ...tree('tree2', -1.95, 0.55, 0.8, 1), ...tree('tree3', -0.15, -1.75, 1.15, 2), ...tree('tree4', 1.7, -1.05, 0.75, 1.5),
  ...well('well', 0.65, 0.65), ...barrel('barrel1', 0.02, -0.02), ...barrel('barrel2', 0.24, 0.12), ...lamp('lamp', -0.35, 1.15), ...rock('rock1', 1.5, 1.2, 0.2), ...rock('rock2', -1.25, 1.35, 0.15), ...rock('rock3', 1.22, 1.42, 0.1),
];
export const ASSETS = [...new Set(LEVEL.map(p => p.asset))].filter(a => a !== 'ground');
export const HERO = LEVEL.filter(p => p.asset === 'house1' || p.asset === 'tree2');
export const HERO_KINDS = ['plaster', 'clay', 'wood', 'light', 'stone', 'leaf'];
export const KIND_NAME = { plaster: 'Walls', clay: 'Roof', wood: 'Door and trunk', light: 'Windows', stone: 'Chimney', leaf: 'Leaves', water: 'Water', metal: 'Metal' };
export const colOf = kind => C[kind];

// ─── UVs ─────────────────────────────────────────────────────────────────────
// Palette: the whole part goes into one cell. spread: how much of the cell the island fills (0: a point).
export const cellUV = ([c, r], x = 0.5, y = 0.5, spread = 0.5) => [(c + 0.5 + (x - 0.5) * spread) / COLS, 1 - (r + 0.5 + (0.5 - y) * spread) / ROWS];
// Gradient: the height of the part (t, 0 at its base) runs from v = a to v = b inside column c.
export const gradUV = (g, x, t) => [(g.c + 0.5 + (x - 0.5) * 0.6) / COLS, g.a + (g.b - g.a) * t];
export const goodPalette = () => ({ plaster: [0, 1], clay: [3, 2], wood: [2, 4], light: [7, 2], stone: [1, 3], leaf: [4, 3], water: [5, 2], metal: [6, 4] });
export const goodGradients = () => Object.fromEntries(Object.keys(C).map(k => [k, { c: C[k], a: 0.12, b: 0.92 }]));
export const startGradients = () => ({ ...goodGradients(), leaf: { c: C.leaf, a: 0.95, b: 0.1 }, plaster: { c: C.plaster, a: 0.46, b: 0.54 }, clay: { c: C.water, a: 0.2, b: 0.85 } });
export const GRAD_KINDS = ['plaster', 'clay', 'leaf'];

// ─── Checks ──────────────────────────────────────────────────────────────────
export const paletteReport = pal => { const right = HERO_KINDS.filter(k => pal[k] && pal[k][0] === C[k]); return { right, ok: right.length === HERO_KINDS.length }; };
// How a palette image gets dirty. cell: pixels per cell; fill: the islands touch the borders of the cell.
export function bleedReport({ cell, filter, compress, fill }) {
  const edge = filter === 'linear' && fill, blocks = compress && cell < 4, side = cell * COLS;
  return { edge, blocks, side, bytes: compress ? side * side : side * side * 4, small: side <= 64, ok: !edge && !blocks && side <= 64 };
}
export const gradOne = (kind, g) => ({ column: g.c === C[kind], up: g.b > g.a, range: Math.abs(g.b - g.a) >= 0.5 });
export const gradReport = gr => { const rows = GRAD_KINDS.map(k => ({ kind: k, ...gradOne(k, gr[k]) })); return { rows, ok: rows.every(r => r.column && r.up && r.range) }; };
export const themeReport = st => { const seen = Object.keys(st.seen || {}).length, edited = Object.values(st.edits || {}).some(e => Object.keys(e).length); return { seen, edited, ok: seen >= 3 && edited }; };
export const startMaps = () => Array.from({ length: COLS }, () => ({ m: false, r: 0.9, e: false }));
export const goodMaps = () => startMaps().map((q, c) => ({ m: c === C.metal, r: c === C.metal ? 0.35 : c === C.water ? 0.1 : 0.9, e: c === C.light }));
export function mapsReport(maps) {
  const metal = maps.every((q, c) => q.m === (c === C.metal)), shine = maps[C.metal].r <= 0.5, water = maps[C.water].r <= 0.3, glow = maps.every((q, c) => q.e === (c === C.light)), matte = [0, 1, 2, 3, 4].every(c => maps[c].r >= 0.6);
  return { metal: metal && shine, water, glow, matte, ok: metal && shine && water && glow && matte };
}
