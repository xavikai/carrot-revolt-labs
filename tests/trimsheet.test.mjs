import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, startState, meshOf, layoutInfo, reports } from '../labs/trim-sheet/stages.js';
import { DEFAULT_LAYOUT, DEFAULT_PAD, stripsOf, stripOf, SIZE, DENSITY, cleanMips } from '../labs/trim-sheet/sheet.js';
import { scene, solvedUV, arc, scatter, emptyUV } from '../labs/trim-sheet/props.js';
import { report, followActiveQuads, alignRotation, fitToTrim, density, islandFaces, cornerNormals, scale, bbox, orientation } from '../labs/trim-sheet/uv.js';
import { DEFAULT_STRIPS } from '../labs/trim-sheet/sheet.js';

const steps = STAGES.flatMap(s => s.steps);
test('every step starts unsolved and its solution solves it', () => {
  for (const step of steps) {
    const s = startState(step);
    assert.equal(step.check(s), false, `${step.id} starts solved`);
    step.solve(s);
    assert.equal(step.check(s), true, `${step.id} solution fails`);
  }
});
test('the default sheet fills 1024 px exactly with 8 px padding', () => {
  const { used, strips } = stripsOf(DEFAULT_LAYOUT, DEFAULT_PAD);
  assert.equal(used, SIZE);
  assert.equal(strips.length, 8);
  assert.equal(cleanMips(8), 3);
});
test('the solved layouts of every scene pass every check', () => {
  for (const name of ['wall', 'column', 'chest', 'beam', 'all']) {
    const m = scene(name, { straps: true }), uv = solvedUV(m);
    for (const id of Object.keys(m.islands)) { const r = report(m, uv, id, DEFAULT_STRIPS); assert.ok(r.ok, `${name} ${id} ${JSON.stringify(r)}`); }
  }
});
test('density is 512 px/m after placing and halves when scaled by 0.5', () => {
  const m = scene('wall'), uv = solvedUV(m), f = islandFaces(m, 'row1');
  assert.ok(Math.abs(density(m, uv, f) - DENSITY) < 1);
  const b = bbox(uv, f); scale(uv, f, 0.5, 0.5, b.cu, b.cv);
  assert.ok(Math.abs(density(m, uv, f) - DENSITY / 2) < 1);
});
test('Follow Active Quads straightens an arc and Align Rotation lines it up', () => {
  const m = scene('column'), uv = emptyUV(m), f = islandFaces(m, 'drum1');
  arc(m, uv, 'drum1', { cu: 0.5, cv: 0.5, R: 0.4, a0: 15 });
  assert.ok(orientation(m, uv, f).angle > 20);
  followActiveQuads(m, uv, f);
  const o = orientation(m, uv, f);
  assert.ok(o.stretch < 1.02, 'straight strip keeps proportions');
  alignRotation(m, uv, f);
  assert.ok(orientation(m, uv, f).angle < 0.5);
  assert.ok(orientation(m, uv, f).upright);
  assert.ok(Math.abs(density(m, uv, f) - DENSITY / 2) < 15);
});
test('Fit to Trim puts a turned island on its strip at the right density', () => {
  const m = scene('chest', { straps: true }), uv = emptyUV(m);
  scatter(m, uv, 'strap1', { cu: 0.4, cv: 0.4, rot: 90, k: 0.45 });
  fitToTrim(m, uv, islandFaces(m, 'strap1'), stripOf('iron'));
  assert.ok(report(m, uv, 'strap1', DEFAULT_STRIPS).ok);
});
test('an upside-down island and a stretched island are reported', () => {
  const m = scene('wall'), uv = solvedUV(m), f = islandFaces(m, 'row1');
  const b = bbox(uv, f); scale(uv, f, 1, -1, b.cu, b.cv);
  assert.equal(report(m, uv, 'row1', DEFAULT_STRIPS).upright, false);
  scale(uv, f, 1, -1, b.cu, b.cv); scale(uv, f, 1.3, 1, b.cu, b.cv);
  assert.equal(report(m, uv, 'row1', DEFAULT_STRIPS).stretchOk, false);
});
test('Weighted Normal keeps the big faces flat and Smooth bends them', () => {
  const m = scene('beam', { bevel: 0.0625 });
  const top = m.islands.top.faces[2];
  const w = cornerNormals(m, 'weighted'), s = cornerNormals(m, 'smooth');
  for (const n of w[top]) assert.ok(n[1] > 0.999);
  assert.ok(Math.min(...s[top].map(n => n[1])) < 0.95);
});
import { PLATFORMS, platformTD, screenPxPerM, sheetNeed, rightSheet, sharpness } from '../labs/trim-sheet/plan.js';
import { normalReport, idReport, painterReport, layerReport, wearReport, defaultBake, rightMaterials, MAX_H, PLANE_M } from '../labs/trim-sheet/bake.js';
test('texel density from the platform and the camera', () => {
  assert.equal(Math.round(screenPxPerM(1440, 60, 2.5)), 499);
  assert.equal(platformTD('pc3'), 512); assert.equal(platformTD('mobile'), 256); assert.equal(platformTD('pc1'), 1024); assert.equal(platformTD('vr'), 1024);
  assert.equal(sharpness(128, 499).verdict, 'blurry'); assert.equal(sharpness(2048, 499).verdict, 'wasted'); assert.equal(sharpness(512, 499).verdict, 'sharp');
  assert.ok(Object.keys(PLATFORMS).length >= 5);
});
test('the sheet size follows from the density', () => {
  assert.equal(sheetNeed(512, 1024).px, 1024); assert.equal(rightSheet(512), 1024);
  assert.equal(rightSheet(256), 512); assert.equal(rightSheet(1024), 2048);
  assert.ok(!sheetNeed(1024, 1024).fits); assert.equal(sheetNeed(512, 1024).repeat, 2);
});
test('bake rules: selected to active, extrusion, ray distance, size, ID passes', () => {
  assert.equal(PLANE_M, 2);
  const good = { ...defaultBake(), type: 'normal', s2a: true, extrusion: MAX_H, rayDist: 0 };
  assert.ok(normalReport(good).ok);
  assert.ok(normalReport({ ...good, s2a: false }).flat);
  assert.deepEqual(normalReport({ ...good, extrusion: 0.02 }).clipped.sort(), ['bevelStone', 'bevelWood', 'beam', 'molding', 'stone'].sort());
  assert.ok(normalReport({ ...good, rayDist: 0.02 }).lost);
  assert.ok(!normalReport({ ...good, size: 512 }).ok);
  const id = { ...good, type: 'diffuse', direct: false, indirect: false, color: true };
  assert.ok(idReport(id, rightMaterials()).ok);
  assert.ok(idReport({ ...id, direct: true }, rightMaterials()).lit);
  assert.deepEqual(idReport(id, { ...rightMaterials(), iron: 'wood' }).wrong, ['iron']);
});
test('Painter: distance, ID source, masks and wear', () => {
  const p = { high: true, maps: { normal: true, wsn: true, id: true, ao: true, curvature: true, position: true, thickness: true }, idSource: 'material', frontal: 0.02, size: 1024 };
  assert.ok(painterReport(p).ok); assert.ok(painterReport({ ...p, frontal: 0.01 }).clipped); assert.ok(!painterReport({ ...p, idSource: 'vertex' }).ok);
  assert.ok(!layerReport([{ mat: 'wood', mask: null }]).ok);
  const L = [{ mat: 'wood', mask: 'wood' }, { mat: 'stone', mask: 'stone' }, { mat: 'iron', mask: 'iron' }];
  assert.ok(layerReport(L).ok); assert.ok(!layerReport([...L, { mat: 'stone', mask: null }]).ok, 'an unmasked layer on top covers everything');
  assert.ok(!wearReport(L).ok); assert.ok(wearReport(L.map(l => ({ ...l, edge: true, dirt: true }))).ok);
});
import * as H from '../labs/trim-sheet/hotspot.js';
import { CHAPTERS } from '../labs/trim-sheet/stages.js';
import dictA from '../labs/trim-sheet/i18n.js';
import dictB from '../labs/trim-sheet/i18n-hotspot.js';
import dictC from '../labs/trim-sheet/i18n-palette.js';
import dictD from '../labs/trim-sheet/i18n-mix.js';
import * as M from '../labs/trim-sheet/mix.js';
import * as P from '../labs/trim-sheet/palette.js';
const area = l => l.reduce((a, p) => a + p.w * p.h, 0);
test('the hotspot sheet covers every pixel once, before and after cutting', () => {
  for (const l of [H.SHEET, [...H.UNCUT, ...H.TRIMS]]) {
    assert.equal(area(l), SIZE * SIZE);
    l.forEach((a, i) => l.slice(i + 1).forEach(b => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)));
  }
});
test('halving the big pieces reaches a sheet that fits the whole kit', () => {
  let l = [...H.UNCUT, ...H.TRIMS];
  const at = (x, y) => l.findIndex(p => p.x === x && p.y === y), cut = (x, y, d) => { l = H.cut(l, at(x, y), d); assert.ok(l); };
  assert.ok(H.kitScores(l).some(s => s > H.GOOD));
  cut(512, 0, 'v'); cut(768, 0, 'v'); cut(896, 0, 'h'); cut(0, 512, 'v'); cut(512, 512, 'v'); cut(0, 768, 'v'); cut(512, 768, 'v'); cut(768, 768, 'v');
  assert.ok(H.kitScores(l).every(s => s === 1)); assert.equal(l.length, H.SHEET.length);
  assert.equal(H.cut([H.patch(0, 0, 64, 64)], 0, 'v'), null, 'too small to cut');
});
test('the rule: closest size wins, trims are judged only across, rotation only when allowed', () => {
  const A = H.goodAsset();
  assert.deepEqual([0, 1, 2, 3].map(n => A.findIndex((_, i) => H.matchOk(n, i))), [5, 2, 12, 6]);
  const post = { n: 0, w: 0.125, h: 1.7 };
  assert.ok(H.choose(post, A).rot && H.isTrim(A[H.choose(post, A).i]));
  assert.ok(!H.choose(post, A.map(p => ({ ...p, rotate: false }))).rot);
  assert.ok(H.choose({ n: 0, w: 4, h: 2 }, A, { fill: true }).fill); assert.equal(H.choose({ n: 0, w: 4, h: 2 }, A).s, 4);
});
test('hotspot UVs stay inside their patch and keep the texel density on exact fits', () => {
  const A = H.goodAsset();
  for (const f of H.GATE) {
    const c = H.choose(f, A), p = A[c.i], uv = H.faceUV(f, c, A, [[0, 0], [f.w, 0], [f.w, f.h], [0, f.h]]);
    for (const [u, v] of uv) { assert.ok(v >= 1 - (p.y + p.h) / SIZE - 1e-9 && v <= 1 - p.y / SIZE + 1e-9); if (!p.tile) assert.ok(u >= p.x / SIZE - 1e-9 && u <= (p.x + p.w) / SIZE + 1e-9); }
    if (c.s === 1) for (const d of H.densities(f, c, A)) assert.equal(d, DENSITY);
    assert.ok(c.s <= H.GOOD, f.id);
  }
});
test('patches: crossing a groove is wrong, an extra patch over whole blocks is fine', () => {
  assert.ok(H.assetReport(H.copyPatches(H.SHEET)).ok);
  assert.ok(H.assetReport([...H.SHEET, H.patch(768, 768, 256, 128)]).ok);
  assert.deepEqual(H.assetReport([...H.SHEET, H.patch(576, 0, 256, 512)]).bad, [H.SHEET.length]);
  assert.equal(H.assetReport(H.SHEET.slice(1)).missing, 1);
});
test('45 degree bevels close the edge', () => { assert.equal(H.edgeGap(45), 0); assert.ok(H.bevelReport(45, 12).ok); assert.ok(!H.bevelReport(30, 12).ok); assert.ok(!H.bevelReport(45, 36).ok); });
test('random picks: Mirror X keeps the rain down, Mirror Y and rotation do not', () => {
  const st = (o) => ({ patches: H.goodAsset().map(p => H.isTrim(p) ? p : { ...p, ...o }), random: true, seed: 3 });
  assert.ok(H.repeatReport(st({ mirrorX: true })).ok); assert.ok(H.repeatReport(st({ mirrorY: true })).down > 0); assert.ok(H.repeatReport(st({ rotate: true })).down > 0);
  let good = 0; for (let seed = 1; seed <= 40; seed++) if (H.repeatReport({ ...st({ mirrorX: true }), seed }).ok) good++;
  assert.ok(good > 30, 'most shuffles are valid');
});
test('every stage text has a Catalan and a Spanish version', () => {
  const D = { ...dictA, ...dictB, ...dictC, ...dictD }, miss = [];
  for (const k of [...CHAPTERS.map(c => c.name), ...STAGES.flatMap(s => [s.name, s.sub, ...s.steps.flatMap(p => [p.title, p.text, p.why, ...p.how])]), ...H.CASES.flatMap(c => [c.q, c.why]), ...H.MATCH_Q.map(q => q.q), ...Object.values(H.ANSWERS), ...P.FAMILIES, ...M.TOP_CASES.flatMap(c => [c.q, c.why]), ...Object.values(M.TOP_ANSWERS), ...Object.values(M.EFFECTS), ...Object.values(M.DECALS), ...Object.values(M.MODES), ...Object.values(P.KIND_NAME), ...Object.values(P.THEMES).map(q => q.name)]) if (!D[k]?.ca || !D[k]?.es) miss.push(k.slice(0, 60));
  assert.deepEqual(miss, []);
});
test('palette and gradient UVs stay inside their column', () => {
  for (const [k, g] of Object.entries(P.goodGradients())) for (const x of [0, 1]) for (const y of [0, 1]) { const [u, v] = P.gradUV(g, x, y), c = P.colOf(k); assert.ok(u > c / P.COLS && u < (c + 1) / P.COLS && v > 0 && v < 1); }
  const [u, v] = P.cellUV([3, 2], 1, 1, 1); assert.ok(Math.abs(u - 4 / 8) < 1e-9 && Math.abs(v - (1 - 2 / 8)) < 1e-9);
});
test('every theme has one ramp per column and the level only uses known families', () => {
  for (const th of Object.values(P.THEMES)) { assert.equal(th.ramps.length, P.COLS); for (const [a, b] of th.ramps) { const l = h => P.rgb(h).reduce((s, q) => s + q, 0); assert.ok(l(a) > l(b), 'light first'); } }
  assert.ok(P.LEVEL.every(p => P.colOf(p.kind) != null && p.polys.every(q => q.length >= 3))); assert.equal(P.ASSETS.length, 13);
});
test('clean palettes: point filter or point islands, no compression or 4 px cells, 64 px at most', () => {
  const ok = o => P.bleedReport({ cell: 1, filter: 'point', compress: false, fill: true, ...o }).ok;
  assert.ok(ok({})); assert.ok(ok({ filter: 'linear', fill: false })); assert.ok(ok({ cell: 4, compress: true })); assert.ok(!ok({ compress: true })); assert.ok(!ok({ filter: 'linear' })); assert.ok(!ok({ cell: 32 }));
});
test('vertex paint: only vertices hold paint, and four of them are not enough', () => {
  assert.ok(!M.stroke(M.emptyPaint(1), 1, 1.5, 0.2).hit); assert.ok(M.stroke(M.emptyPaint(3), 3, 1.5, 0.2).hit);
  let p = M.emptyPaint(1); for (const x of [0, 3]) for (let i = 0; i < 6; i++) p = M.stroke(p, 1, x, 0).paint; assert.ok(!M.paintReport(p, 1).ok);
  for (const d of [2, 3]) { let q = M.emptyPaint(d); for (let k = 0; k < 4; k++) for (let x = 0; x <= 3; x += 0.1) for (const y of [0.05, 0.2, 0.35]) q = M.stroke(q, d, x, y).paint; assert.ok(M.paintReport(q, d).ok, 'mesh ' + d); assert.equal(q.length, M.vertsOf(d)); }
});
test('height blending starts in the joints and keeps the extremes', () => {
  const o = { height: true, contrast: 0.75 }; assert.ok(M.blend(0.5, 0.1, o) > M.blend(0.5, 0.9, o)); assert.equal(M.blend(0, 0, o), 0); assert.ok(M.blend(1, 1, o) > 0.95); assert.equal(M.blend(0.4, 0.9, { height: false }), 0.4);
});
test('triplanar weights add up to one and follow the normal', () => { const w = M.triWeights([0.2, 0.9, 0.3], 6); assert.ok(Math.abs(w[0] + w[1] + w[2] - 1) < 1e-9 && w[1] > 0.95); });
test('decals: the projection clips to the box, and corners and borders are reported', () => {
  const q = M.newDecal('leak', 0, 1), p = M.project([[-2, 0, 0], [2, 0, 0], [2, 2, 0], [-2, 2, 0]], q); assert.equal(p.length, 4);
  for (const v of p) { assert.ok(Math.abs(v[0]) <= 0.25 + 1e-9 && Math.abs(v[1] - 1) <= 0.25 + 1e-9); assert.ok(v[3] >= -1e-9 && v[3] <= 1 + 1e-9); }
  assert.equal(M.project([[-2, 0, 1], [2, 0, 1], [2, 2, 1]], q).length, 0);
  assert.ok(M.decalReport(q).ok); assert.ok(M.decalReport(M.startDecals()[0]).smear); assert.ok(!M.decalReport(M.newDecal('leak', 1.58, 1)).ok); assert.ok(M.decalReport({ ...M.newDecal('poster', 0.775, 1), s: 0.4 }).ok);
});
