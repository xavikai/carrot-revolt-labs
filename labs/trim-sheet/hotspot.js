// Trim Sheet Lab: hotspot texturing. Rectangles of a sheet, the rule that gives one to every face, and the
// blockouts of the hotspot steps. Pure data and maths, no DOM. Pixels go from the top-left corner of the sheet.
import { SIZE, DENSITY } from './sheet.js?v=1';

// A patch (hotspot rectangle): { x, y, w, h, rotate, mirrorX, mirrorY, tile, inset }.
export const patch = (x, y, w, h, o = {}) => ({ x, y, w, h, rotate: false, mirrorX: false, mirrorY: false, tile: false, inset: 0, ...o });
export const isTrim = p => p.w === SIZE;
export const metres = p => [p.w / DENSITY, p.h / DENSITY];
// The three full-width trims at the bottom of the sheet: molding (12.5 cm) and two edges (6.25 cm).
export const TRIMS = [patch(0, 896, SIZE, 64, { tile: true }), patch(0, 960, SIZE, 32, { tile: true }), patch(0, 992, SIZE, 32, { tile: true })];
export const TRIM_KIND = { 896: 'molding', 960: 'band', 992: 'edge' };
// Before cutting: four big pieces and the trims.
export const UNCUT = [patch(0, 0, 512, 512), patch(512, 0, 512, 512), patch(0, 512, 1024, 256), patch(0, 768, 1024, 128)];
// The finished sheet of the lab: big pieces halved again and again.
export const PANELS = [
  patch(0, 0, 512, 512), patch(512, 0, 256, 512), patch(768, 0, 128, 512), patch(896, 0, 128, 256), patch(896, 256, 128, 256),
  patch(0, 512, 512, 256), patch(512, 512, 256, 256), patch(768, 512, 256, 256),
  patch(0, 768, 512, 128), patch(512, 768, 256, 128), patch(768, 768, 128, 128), patch(896, 768, 128, 128),
];
export const SHEET = [...PANELS, ...TRIMS];
export const copyPatches = list => list.map(p => ({ ...p }));
export const goodAsset = () => SHEET.map(p => ({ ...p, rotate: isTrim(p), tile: isTrim(p), inset: 2 }));

// ─── Cutting the sheet ───────────────────────────────────────────────────────
export const MIN_CUT = 64;
export function cut(list, i, dir) {
  const p = list[i]; if (!p || (dir === 'v' ? p.w : p.h) / 2 < MIN_CUT) return null;
  const a = { ...p }, b = { ...p };
  if (dir === 'v') { a.w = b.w = p.w / 2; b.x = p.x + a.w; } else { a.h = b.h = p.h / 2; b.y = p.y + a.h; }
  return [...list.slice(0, i), a, b, ...list.slice(i + 1)];
}

// ─── The rule: which rectangle does a face get? ──────────────────────────────
// Each side is compared as a ratio (never below 1) and the worst side counts, so 1 is a perfect fit.
// A tiling patch only has to match across: its length always fits.
const ratio = (a, b) => Math.max(a / b, b / a);
export function score(face, p, rot = false) {
  const [w, h] = rot ? [face.h, face.w] : [face.w, face.h], [pw, ph] = metres(p);
  return p.tile && isTrim(p) ? ratio(h, ph) : Math.max(ratio(w, pw), ratio(h, ph));
}
export function rank(face, patches) {
  const out = [];
  patches.forEach((p, i) => { for (const rot of p.rotate ? [false, true] : [false]) out.push({ i, rot, s: score(face, p, rot) }); });
  return out.sort((a, b) => a.s - b.s || a.rot - b.rot || a.i - b.i);
}
export const GOOD = 1.25;   // up to 25% of stretch is hard to see
export function hash(n) { let h = Math.imul(n ^ 0x9e3779b9, 1274126177); h ^= h >>> 15; h = Math.imul(h, 668265263); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }
// Give a face its patch. opts: { random, seed, fill, limit }. Returns { i, rot, mx, my, s, fill }.
export function choose(face, patches, { random = false, seed = 0, fill = false, limit = 2 } = {}) {
  if (!patches.length) return null;
  const list = rank(face, patches), best = list[0];
  if (fill && (face.poly || best.s > limit)) return { i: -1, rot: false, mx: false, my: false, s: 1, fill: true };
  let pick = best, k = Math.round(hash(seed * 7919 + (face.n + 1) * 131) * 1e6);
  if (random) { const near = list.filter(c => c.s <= best.s * 1.05); pick = near[k % near.length]; }
  const p = patches[pick.i], coin = b => !!((k >> b) & 1);
  return { i: pick.i, rot: pick.rot, mx: random && p.mirrorX && !p.tile && coin(5), my: random && p.mirrorY && !p.tile && coin(8), s: pick.s, fill: false };
}
// UVs of the points of a face. (s, t): metres from its bottom-left corner.
export function faceUV(face, c, patches, pts) {
  if (!c) return pts.map(([s, t]) => [s * DENSITY / SIZE, t * DENSITY / SIZE]);
  if (c.fill) return pts.map(([s, t]) => [(s + (face.off || 0)) * DENSITY / SIZE, t * DENSITY / SIZE]);
  const p = patches[c.i], n = p.inset || 0, tile = p.tile && isTrim(p);
  const u0 = (p.x + n) / SIZE, u1 = (p.x + p.w - n) / SIZE, v0 = 1 - (p.y + p.h - n) / SIZE, v1 = 1 - (p.y + n) / SIZE;
  return pts.map(([s, t]) => {
    let a = s / face.w, b = t / face.h, len = s;
    if (c.rot) { [a, b] = [b, 1 - a]; len = t; }
    if (c.mx) a = 1 - a; if (c.my) b = 1 - b;
    return [tile ? ((face.off || 0) + len) * DENSITY / SIZE : u0 + (u1 - u0) * a, v0 + (v1 - v0) * b];
  });
}
// Texel density along each side of a face, in px per metre.
export function densities(face, c, patches) {
  if (!c || c.fill) return [DENSITY, DENSITY];
  const p = patches[c.i], [w, h] = c.rot ? [face.h, face.w] : [face.w, face.h];
  return [p.tile && isTrim(p) ? DENSITY : p.w / w, p.h / h];
}

// ─── Faces ───────────────────────────────────────────────────────────────────
// { n, id, w, h, o: bottom-left corner, a: direction of the width, b: direction of the height, poly?, join? }
export function box(id, x, y, z, w, h, d, sides = 'frlt') {
  const F = {
    f: { w, h, o: [x, y, z + d], a: [1, 0, 0], b: [0, 1, 0] },
    k: { w, h, o: [x + w, y, z], a: [-1, 0, 0], b: [0, 1, 0] },
    r: { w: d, h, o: [x + w, y, z + d], a: [0, 0, -1], b: [0, 1, 0] },
    l: { w: d, h, o: [x, y, z], a: [0, 0, 1], b: [0, 1, 0] },
    t: { w, h: d, o: [x, y + h, z + d], a: [1, 0, 0], b: [0, 0, -1] },
    b: { w, h: d, o: [x, y, z], a: [1, 0, 0], b: [0, 0, 1] },
  };
  return [...sides].map(s => ({ id: `${id}.${s}`, side: s, ...F[s] }));
}
const number = list => list.map((f, n) => ({ ...f, n }));
export const SIDE_NAME = { f: 'front', k: 'back', r: 'right', l: 'left', t: 'top', b: 'bottom' };

// Three faces for "you are the algorithm".
export const MATCH = number([
  { id: 'lintel', w: 1, h: 0.5, o: [-1.55, 1.2, 0], a: [1, 0, 0], b: [0, 1, 0] },
  { id: 'jamb', w: 0.25, h: 1, o: [-0.25, 0.7, 0], a: [1, 0, 0], b: [0, 1, 0] },
  { id: 'cornice', w: 3, h: 0.125, o: [-1.55, 2, 0], a: [1, 0, 0], b: [0, 1, 0] },
  { id: 'block', w: 0.56, h: 0.45, o: [0.75, 1.2, 0], a: [1, 0, 0], b: [0, 1, 0] },
]);
export const MATCH_Q = [
  { face: 0, q: 'The lintel is 1 × 0.5 m. Click the rectangle it should get.' },
  { face: 1, q: 'The door jamb is 0.25 × 1 m. Click the rectangle it should get.' },
  { face: 2, q: 'The cornice is 3 m long and 12.5 cm tall. No rectangle is 3 m wide: which piece of the sheet can cover it?' },
  { face: 3, q: 'This loose block is 0.56 × 0.45 m: nothing fits exactly. Which rectangle stretches the least?' },
];
export const matchOk = (n, i) => { const f = MATCH[MATCH_Q[n].face]; return score(f, SHEET[i]) <= rank(f, SHEET)[0].s + 1e-6; };

// The sizes of the kit, as a board of loose faces.
export const KIT = number([[1, 1], [0.5, 1], [0.25, 1], [0.25, 0.5], [1, 0.5], [0.5, 0.5], [1, 0.25], [0.5, 0.25], [0.25, 0.25]].map(([w, h], i) => {
  const at = [[-1.5, 1.35], [-0.42, 1.35], [0.16, 1.35], [0.49, 1.85], [-1.5, 0.77], [-0.42, 0.77], [-1.5, 0.44], [-0.42, 0.44], [0.16, 0.44]][i];
  return { id: 'kit' + i, w, h, o: [at[0], at[1], 0], a: [1, 0, 0], b: [0, 1, 0] };
}));
export const kitScores = patches => KIT.map(f => rank(f, patches)[0].s);

// Two stone blocks for the bevel step, one big and one small.
export const CUBE = number([...box('cube', -0.75, 0.3, -0.5, 1, 1, 1), ...box('small', 0.5, 0.3, 0.15, 0.25, 0.25, 0.25)]);

// The gatehouse: a blockout of plain boxes. The lintel is two boxes side by side (join: one surface).
export const GATE = number([
  ...[-1.5, 0.5].flatMap((x, k) => [...box(`tower${k}a`, x, 0, -0.5, 1, 1, 1, 'frl'), ...box(`tower${k}b`, x, 1, -0.5, 1, 1, 1, 'frl')]),
  ...box('lintelL', -0.5, 1.25, -0.25, 0.5, 0.5, 0.5, 'fb').map(f => ({ ...f, join: 'lintel.' + f.side })),
  ...box('lintelR', 0, 1.25, -0.25, 0.5, 0.5, 0.5, 'fb').map(f => ({ ...f, join: 'lintel.' + f.side })),
  ...box('cornice', -1.5625, 2, -0.5, 3.125, 0.125, 1.0625, 'frl'),
  ...[-1.5, -0.5, 0.5].flatMap((x, k) => box(`walk${k}`, x, 2.125, -0.5, 1, 0.25, 1, k === 0 ? 'flt' : k === 2 ? 'frt' : 'ft')),
  ...[-1.5, -0.5 + 0.25, 1].flatMap((x, k) => box(`merlon${k}`, x, 2.375, 0.25, 0.5, 0.5, 0.25, 'frlt')),
  ...[-1.12, 0.88].flatMap((x, k) => box(`buttress${k}`, x, 0, 0.5, 0.25, 1, 0.25, 'frlt')),
  ...box('step', -0.5, 0, 0.5, 1, 0.125, 0.5, 'frlt'),
  ...box('block', 1.9, 0, 0.3, 0.56, 0.45, 0.5, 'frlt'),
]);
export const JOINED = ['lintel.f', 'lintel.b'];
// Faces that share a plane and touch, seen as one surface (Hotspot, not Hotspot Individual Faces).
export function groupFace(faces, ids) {
  const g = faces.filter(f => ids.includes(f.n)).sort((p, q) => p.o[0] - q.o[0]);
  return { ...g[0], w: g.reduce((s, f) => s + f.w, 0) };
}

// A wall too big for the sheet, with a stair whose side is not a rectangle.
export const WALL_W = 4, WALL_H = 2;
const STEPS = 4;
export function stairSide(z = 1.5) {
  const poly = [[0, 0]]; for (let i = 0; i < STEPS; i++) poly.push([i * 0.25, (i + 1) * 0.25], [(i + 1) * 0.25, (i + 1) * 0.25]);
  poly.push([1, 0]);
  return { id: 'stairside', w: 1, h: 1, o: [1.2, 0, z], a: [1, 0, 0], b: [0, 1, 0], poly };
}
export function bigWall(cols, rows) {
  const out = [], w = WALL_W / cols, h = WALL_H / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ id: `wall.${c}.${r}`, wall: true, w, h, o: [-2.2 + c * w, r * h, 0], a: [1, 0, 0], b: [0, 1, 0] });
  out.push(stairSide(0.5));
  for (let i = 0; i < STEPS; i++) { const x = 1.2 + i * 0.25; out.push({ id: `tread${i}`, w: 0.5, h: 0.25, o: [x, (i + 1) * 0.25, 0], a: [0, 0, 1], b: [1, 0, 0] }, { id: `riser${i}`, w: 0.5, h: 0.25, o: [x, i * 0.25, 0], a: [0, 0, 1], b: [0, 1, 0] }); }
  return number(out);
}
// The same block again and again: 6 × 3 faces of 0.5 × 0.5 m.
export const REPEAT_COLS = 6, REPEAT_ROWS = 3;
export const REPEAT = number(Array.from({ length: REPEAT_COLS * REPEAT_ROWS }, (_, i) => ({ id: 'rep' + i, w: 0.5, h: 0.5, o: [-1.5 + (i % REPEAT_COLS) * 0.5, 0.4 + Math.floor(i / REPEAT_COLS) * 0.5, 0], a: [1, 0, 0], b: [0, 1, 0] })));
// Test pieces for the settings of the patches.
export const TESTS = number([
  ...[0, 1, 2].map(i => ({ id: 'panel' + i, w: 1, h: 1, o: [-1.55 + i * 1.05, 0.95, 0], a: [1, 0, 0], b: [0, 1, 0] })),
  { id: 'cornice', w: 3.1, h: 0.125, o: [-1.55, 2.02, 0], a: [1, 0, 0], b: [0, 1, 0] },
  { id: 'post', w: 0.125, h: 1.7, o: [-1.75, 0.45, 0], a: [1, 0, 0], b: [0, 1, 0] },
  { id: 'base', w: 3.1, h: 0.0625, o: [-1.55, 0.82, 0], a: [1, 0, 0], b: [0, 1, 0] },
]);
// With Allow Rotation a square patch fits just as well lying down: some faces get it turned.
export function chooseTest(face, patches) {
  const c = choose(face, patches); if (!c) return c;
  const p = patches[c.i];
  if (p.rotate && !p.tile && Math.abs(p.w / p.h - 1) < 0.01 && face.n % 3 !== 0) c.rot = true;
  return c;
}

// ─── Checks ──────────────────────────────────────────────────────────────────
const same = (a, b, tol = 2) => Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol && Math.abs(a.w - b.w) <= tol && Math.abs(a.h - b.h) <= tol;
// Does a patch cut through a painted rectangle? Its edges must follow the grooves of the sheet.
export function crosses(p, painted = SHEET) {
  return painted.some(r => {
    const ix = Math.min(p.x + p.w, r.x + r.w) - Math.max(p.x, r.x), iy = Math.min(p.y + p.h, r.y + r.h) - Math.max(p.y, r.y);
    return ix > 2 && iy > 2 && (ix < r.w - 2 || iy < r.h - 2);
  });
}
export function assetReport(patches, painted = SHEET) {
  const missing = painted.filter(r => !patches.some(p => same(p, r))).length, bad = patches.map((p, i) => crosses(p, painted) ? i : -1).filter(i => i >= 0);
  return { missing, bad, ok: !missing && !bad.length };
}
export function flagReport(patches) {
  const panels = patches.filter(p => !isTrim(p)), trims = patches.filter(isTrim);
  const r = { trimsTile: trims.every(p => p.tile), trimsTurn: trims.every(p => p.rotate), panelsUpright: panels.every(p => !p.rotate && !p.mirrorY), inset: patches.every(p => p.inset >= 1 && p.inset <= 4) };
  r.ok = r.trimsTile && r.trimsTurn && r.panelsUpright && r.inset; return r;
}
export function repeatReport(st) {
  const picks = REPEAT.map(f => choose(f, st.patches, { random: st.random, seed: st.seed })), key = c => `${c.i}|${c.rot}|${c.mx}|${c.my}`;
  const kinds = new Set(picks.map(key)).size, down = picks.filter(c => c.rot || c.my).length;
  let twins = 0;
  picks.forEach((c, i) => { if (i % REPEAT_COLS < REPEAT_COLS - 1 && key(c) === key(picks[i + 1])) twins++; if (i + REPEAT_COLS < picks.length && key(c) === key(picks[i + REPEAT_COLS])) twins++; });
  return { picks, kinds, down, twins, ok: kinds >= 4 && !down };
}
export function wallReport(st) {
  const faces = bigWall(st.cols, st.rows), picks = faces.map(f => st.fitted ? choose(f, st.patches, { fill: st.fill, limit: 2 }) : null);
  const wall = faces.map((f, i) => [f, picks[i]]).filter(([f]) => f.wall), side = picks[faces.findIndex(f => f.poly)];
  const worst = Math.max(...wall.map(([f]) => rank(f, st.patches)[0].s)), wallFill = wall.some(([, c]) => c?.fill);
  return { faces, picks, worst, wallFill, sideFill: !!side?.fill, ok: st.fitted && !wallFill && worst <= GOOD && !!side?.fill };
}
export function gateReport(st) {
  const done = GATE.filter(f => st.fit[f.n]).length, joined = JOINED.every(j => { const g = GATE.filter(f => f.join === j); return g.every(f => st.fit[f.n] === 'group'); });
  return { done, total: GATE.length, joined, ok: done === GATE.length && joined };
}
// Two faces that meet at 90°: how far apart are their normals at the shared edge when the bevel leans `deg`?
export const edgeGap = deg => 90 - 2 * deg;
export const SMALLEST = Math.min(...PANELS.map(p => Math.min(p.w, p.h)));   // 128 px
export const bevelReport = (deg, px) => ({ gap: edgeGap(deg), angleOk: Math.abs(edgeGap(deg)) <= 4, wide: px > SMALLEST / 5, thin: px < 8, ok: Math.abs(edgeGap(deg)) <= 4 && px >= 8 && px <= SMALLEST / 5 });
export const CASES = [
  { id: 'cornice', q: 'The cornice that runs along the whole gate', a: 'trim', why: 'It is long and thin and it repeats along one direction: a strip.' },
  { id: 'blocks', q: 'The towers, walkway and battlements: dozens of flat faces of many sizes', a: 'hotspot', why: 'Many rectangular faces of different sizes, each with four worn edges: rectangles, one per face.' },
  { id: 'ground', q: 'The courtyard, 8 × 6 m', a: 'tile', why: 'A big surface with no edges of its own: a texture that repeats in U and V.' },
  { id: 'statue', q: 'The statue of the founder in the middle of the courtyard', a: 'unique', why: 'A one-off shape seen up close: nothing on it repeats, so it earns its own texture.' },
  { id: 'edges', q: 'The chamfered edges of the pedestal', a: 'trim', why: 'Thin and long, always the same profile: a bevel strip.' },
  { id: 'village', q: 'The low-poly trees and barrels in the background', a: 'palette', why: 'Simple shapes, always small on screen: they only need colour, and all of them can share one tiny texture.' },
  { id: 'crates', q: 'A pile of cut stones, each one a different box', a: 'hotspot', why: 'Boxes of any size are the best case for hotspots: select, one key, done.' },
];
export const ANSWERS = { trim: 'Trim sheet', hotspot: 'Hotspot', tile: 'Tileable', palette: 'Palette', unique: 'Unique' };
