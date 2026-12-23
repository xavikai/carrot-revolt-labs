// Game Texturing Techniques: what the engine mixes on top of shared textures. RGB masks, detail maps, vertex paint,
// height blending, triplanar mapping and decals. Pure data and maths, no DOM.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;

// ─── RGB mask ────────────────────────────────────────────────────────────────
export const EFFECTS = { wear: 'Worn edges', dirt: 'Dirt', paint: 'Paint layer' };
export const RIGHT_WIRES = { r: 'wear', g: 'dirt', b: 'paint' };
export const wiresReport = w => { const n = 'rgb'.split('').filter(c => w[c] === RIGHT_WIRES[c]).length; return { n, ok: n === 3 }; };
export const startInstances = () => [0, 1, 2].map(() => ({ color: '#b5492f', wear: 0.5, dirt: 0.5 }));
export const goodInstances = () => [{ color: '#b5492f', wear: 0.2, dirt: 0.2 }, { color: '#2f6f8f', wear: 0.9, dirt: 0.5 }, { color: '#d9a62e', wear: 0.5, dirt: 0.9 }];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const colorGap = (a, b) => Math.hypot(...hex(a).map((v, i) => v - hex(b)[i]));
export function instanceReport(list) {
  const pairs = [[0, 1], [0, 2], [1, 2]], colors = pairs.every(([a, b]) => colorGap(list[a].color, list[b].color) > 60), w = list.map(i => i.wear), wear = Math.max(...w) - Math.min(...w) >= 0.4;
  return { colors, wear, ok: colors && wear };
}

// ─── Detail map ──────────────────────────────────────────────────────────────
export const BASE_TD = 128, DETAIL_PX = 256;                        // px/m of the base; pixels of the detail tile
export const detailTD = tiling => tiling * DETAIL_PX;               // tiling: repeats per metre
export function detailReport({ tiling, strength }) {
  const td = detailTD(tiling), sharp = td >= 1024, repeats = tiling > 10, amount = strength >= 0.3 && strength <= 0.7;
  return { td, sharp, repeats, amount, ok: sharp && !repeats && amount };
}

// ─── Vertex paint ────────────────────────────────────────────────────────────
export const WALL_W = 3, WALL_H = 1.5, BRUSH = 0.2;
export const GRIDS = { 1: [1, 1], 2: [12, 6], 3: [48, 24] };        // quads of the wall
export const vertsOf = d => (GRIDS[d][0] + 1) * (GRIDS[d][1] + 1);
export const emptyPaint = d => '0'.repeat(vertsOf(d));
// Weights are one hexadecimal digit per vertex, row by row from the ground.
export function weightAt(paint, d, x, y) {
  const [n, m] = GRIDS[d], fx = clamp(x / WALL_W) * n, fy = clamp(y / WALL_H) * m, i = Math.min(n - 1, Math.floor(fx)), j = Math.min(m - 1, Math.floor(fy)), u = fx - i, v = fy - j;
  const at = (a, b) => parseInt(paint[b * (n + 1) + a], 16) / 15;
  return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
}
export function stroke(paint, d, x, y, add = 0.35) {
  const [n, m] = GRIDS[d], a = [...paint]; let hit = false;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const r = Math.hypot(i / n * WALL_W - x, j / m * WALL_H - y); if (r > BRUSH) continue;
    const k = j * (n + 1) + i; a[k] = Math.round(clamp(parseInt(a[k], 16) / 15 + add * (1 - 0.5 * r / BRUSH)) * 15).toString(16); hit = true;
  }
  return { paint: a.join(''), hit };
}
export function mossPaint(d = 3) {
  const [n, m] = GRIDS[d]; let s = '';
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const x = i / n * WALL_W, y = j / m * WALL_H, top = 0.62 + 0.14 * Math.sin(x * 2.3 + 0.6) + 0.07 * Math.sin(x * 5.1); s += Math.round(clamp(1 - (y - top + 0.25) / 0.5) * 15).toString(16); }
  return s;
}
export function paintReport(paint, d) {
  const mean = (y0, y1) => { let s = 0, n = 0; for (let y = y0; y <= y1; y += 0.05) for (let x = 0.05; x < WALL_W; x += 0.1) { s += weightAt(paint, d, x, y); n++; } return s / n; };
  const low = mean(0, 0.35), high = mean(0.95, WALL_H), dense = vertsOf(d) > 50;
  return { low, high, dense, ok: dense && low >= 0.6 && high <= 0.12 };
}
// How much of the second material is seen. w: painted weight, h: height of the stone (0 joint, 1 top of the block).
export function blend(w, h, { height, contrast }) {
  if (!height) return w;
  const k = 0.5 * (1 - contrast) + 0.02; return w <= 0.01 ? 0 : smooth(0.5 - k, 0.5 + k, w * 1.5 - h * 0.5 - 0.02);
}
export const blendReport = s => ({ height: s.height, soft: s.contrast < 0.5, hard: s.contrast > 0.9, ok: s.height && s.contrast >= 0.5 && s.contrast <= 0.9 });

// ─── Triplanar ───────────────────────────────────────────────────────────────
export const MODES = { uv: 'UV', top: 'One axis', tri: 'Triplanar' };
export const TILE_PX = 1024, WALL_TD = 512;
export function triReport({ mode, scale, sharp }) { const td = TILE_PX / scale; return { td, mode: mode === 'tri', density: Math.abs(td / WALL_TD - 1) <= 0.3, blend: sharp >= 3 && sharp <= 12, ok: mode === 'tri' && Math.abs(td / WALL_TD - 1) <= 0.3 && sharp >= 3 && sharp <= 12 }; }
// Weights of the three projections for a normal.
export function triWeights(n, sharp) { const w = n.map(v => Math.abs(v) ** sharp), s = w[0] + w[1] + w[2]; return w.map(v => v / s); }

// ─── Projected decals ────────────────────────────────────────────────────────
export const DECALS = { leak: 'Leak', carrot: 'Graffiti', crack: 'Crack', poster: 'Poster' };
export const FACADE = { w: 3.2, h: 1.8, px: 0.55, pw: 0.45, pd: 0.25 };   // the wall and its pillar (left edge, width, depth)
const inPillar = x => x >= FACADE.px && x <= FACADE.px + FACADE.pw;
export const surfaceZ = x => inPillar(x) ? FACADE.pd : 0;
export const newDecal = (k, x, y) => ({ k, x, y, z: surfaceZ(x), s: 0.5, r: 0, d: 0.1 });
export function decalReport(q) {
  let on = 0, all = 0; const layers = new Set(), a = q.r * Math.PI / 180;
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    const lx = i / 10 * q.s * 0.98, ly = j / 10 * q.s * 0.98, x = q.x + lx * Math.cos(a) - ly * Math.sin(a), y = q.y + lx * Math.sin(a) + ly * Math.cos(a); all++;
    if (Math.abs(x) > FACADE.w / 2 || y < 0 || y > FACADE.h) continue;
    const z = surfaceZ(x); if (Math.abs(z - q.z) <= q.d / 2) { on++; layers.add(z); }
  }
  return { cover: on / all, smear: layers.size > 1, ok: on / all >= 0.97 && layers.size === 1 };
}
export function decalsReport(list) { const rows = list.map(decalReport), kinds = new Set(list.map(q => q.k)).size; return { rows, kinds, bad: rows.filter(r => !r.ok).length, ok: kinds >= 3 && rows.every(r => r.ok) }; }
export const startDecals = () => [{ k: 'poster', x: 0.5, y: 1, z: 0.25, s: 0.6, r: 0, d: 0.7 }];
export const goodDecals = () => [{ k: 'poster', x: -0.1, y: 1, z: 0, s: 0.55, r: -4, d: 0.1 }, { k: 'leak', x: -1.2, y: 1.45, z: 0, s: 0.6, r: 0, d: 0.1 }, { k: 'carrot', x: -0.95, y: 0.65, z: 0, s: 0.6, r: 8, d: 0.1 }, { k: 'crack', x: 1.3, y: 0.9, z: 0, s: 0.5, r: 0, d: 0.1 }];
// Projection: clips a polygon with the box of the decal. Returns the pieces with their UV: [[x, y, z, u, v]…].
export function project(poly, q) {
  const a = -q.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), h = q.s / 2;
  let p = poly.map(([x, y, z]) => { const dx = x - q.x, dy = y - q.y; return [x, y, z, dx * c - dy * s, dx * s + dy * c, z - q.z]; });
  for (const [k, lim] of [[3, h], [4, h], [5, q.d / 2]]) for (const sg of [1, -1]) {
    const out = [], f = v => lim - sg * v[k];
    p.forEach((v, i) => { const w = p[(i + 1) % p.length], fv = f(v), fw = f(w); if (fv >= 0) out.push(v); if (fv * fw < 0) { const t = fv / (fv - fw); out.push(v.map((e, n) => lerp(e, w[n], t))); } });
    p = out; if (p.length < 3) return [];
  }
  return p.map(v => [v[0], v[1], v[2], v[3] / q.s + 0.5, v[4] / q.s + 0.5]);
}

// ─── Mesh decals ─────────────────────────────────────────────────────────────
export const meshDecalReport = ({ offset, chColor, chNormal }) => { const flicker = offset < 0.5, floats = offset > 3; return { flicker, floats, color: !chColor, normal: chNormal, ok: !flicker && !floats && !chColor && chNormal }; };

// ─── What goes on top? ───────────────────────────────────────────────────────
export const TOP_ANSWERS = { mask: 'RGB mask', vertex: 'Vertex paint', decal: 'Decal', detail: 'Detail map' };
export const TOP_CASES = [
  { id: 'moss', q: 'Moss that climbs from the ground up the base of the towers', a: 'vertex', why: 'It follows this place and not the texture: you paint it on the model, in the engine, where the wall is damp.' },
  { id: 'painted', q: 'Three equal crates, each with its own colour and wear', a: 'mask', why: 'Same model and same UVs: one mask says where, and each instance chooses the colour and the amount.' },
  { id: 'crest', q: 'The emblem painted on one tower, across several blocks', a: 'decal', why: 'It appears once and it crosses the joints of the sheet: you project it on top and the wall does not change.' },
  { id: 'bolts', q: 'The bolts of the iron plate on the other tower', a: 'decal', why: 'Small relief repeated on a flat surface: mesh decals that change only the normal.' },
  { id: 'closeup', q: 'The stone of the pedestal, which the camera sees from 30 cm away', a: 'detail', why: 'The texture has no more pixels to give: a small tile repeated on top adds the grain that is missing.' },
];
