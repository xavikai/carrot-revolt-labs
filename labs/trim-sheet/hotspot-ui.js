// Game Texturing Techniques: the editors of the hotspot steps and of the offset test (left editor, 3D view and side panel).
// `A` is what app.js shares: { THREE, S, ctx, uvc, uvHost, V, toScr, world, grid, disposables, texture, commit, renderProps, redraw, build, msg, statRow, colorSheet, hoverMat, overlayMat, stepId }.
import { SIZE, DENSITY } from './sheet.js?v=1';
import { SEAM_CELLS } from './stages.js?v=6';
import { paintHotspots, paintFill } from './hotpaint.js?v=2';
import { TOP_CASES, TOP_ANSWERS } from './mix.js?v=1';
import * as H from './hotspot.js?v=2';
import { t, tr } from '../../i18n.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dim = m => String(+m.toFixed(3)), size = (w, h) => `${dim(w)} × ${dim(h)} m`, fit = s => `×${s.toFixed(2)}`;
const GRIDS = [16, 32, 64, 128, 256];
export const HS_SCENES = new Set(['offset', 'hsmatch', 'hscut', 'hsbevel', 'hsdraw', 'hsflags', 'hsgate', 'hsbig', 'hsvary', 'hscase', 'hstop']);
export const HS_CAMS = { offset: [[0, 1.4, 6.6], [0, 1.2, 0]], hsmatch: [[0, 1.45, 5.6], [0, 1.45, 0]], hscut: [[-0.38, 1.4, 4.7], [-0.38, 1.38, 0]], hsbevel: [[1.7, 1.75, 2.6], [0, 0.75, 0]], hsdraw: [[2.2, 2.6, 6.2], [0.1, 1.35, 0]], hsflags: [[-0.05, 1.3, 5.9], [-0.05, 1.3, 0]], hsgate: [[2.2, 2.6, 6.2], [0.1, 1.35, 0]], hsbig: [[-1.2, 1.9, 8.2], [0, 0.9, 0]], hsvary: [[0.6, 1.4, 5.4], [0, 1.15, 0]], hscase: [[4.6, 4.2, 8.6], [0, 0.9, 0.2]], hstop: [[3.4, 2.9, 7], [0.1, 0.95, -0.2]] };

export function createHotspotUI(A) {
  const { THREE, S, ctx, V, toScr } = A;
  const ui = { sel: new Set(), hover: -1, drag: null, faces: new Set(), hoverFace: -1, caseHover: null, pickMesh: null, tri: [], list: [], picks: [] };
  const st = () => S.st, is = k => st().scene === k;
  const isCase = () => is('hscase') || is('hstop'), cases = () => is('hstop') ? TOP_CASES : H.CASES, answers = () => is('hstop') ? TOP_ANSWERS : H.ANSWERS;
  const owns = () => HS_SCENES.has(st().scene);

  // ─── Textures ───
  const cache = new Map();
  function texSet(key, make) {
    if (!cache.has(key)) {
      if (cache.size > 7) for (const [k, v] of cache) if (k !== 'fill') { v.c3.dispose(); v.n3.dispose(); cache.delete(k); break; }
      const p = make(); cache.set(key, { ...p, c3: A.texture(p.color, true), n3: A.texture(p.normal, false) });
    }
    return cache.get(key);
  }
  const painted = () => is('hscut') ? st().patches : H.SHEET;
  const rectKey = l => l.map(p => [p.x, p.y, p.w, p.h].join()).join(';');
  function sheet() { const b = is('hsbevel'), deg = b ? st().bevelDeg : 45, px = b ? st().bevelPx : 12, r = painted(); return texSet(`${rectKey(r)}|${deg}|${px}|${st().palette}`, () => paintHotspots(r, deg, px, st().palette)); }
  const fillSet = () => texSet('fill', () => paintFill(st().palette));

  // ─── Which patch does every face have now? ───
  function facesNow() {
    const s = st();
    if (is('hsmatch')) { const n = s.flags.match | 0; return H.MATCH.map((f, i) => { const q = H.MATCH_Q.findIndex(x => x.face === i); return [f, q < n ? H.choose(f, H.SHEET) : q === n && s.flags.try != null ? { i: s.flags.try, rot: false, s: H.score(f, H.SHEET[s.flags.try]) } : 'clay']; }); }
    if (is('hscut')) return H.KIT.map(f => [f, H.choose(f, s.patches)]);
    if (is('hsbevel')) return H.CUBE.map(f => [f, H.choose(f, H.SHEET)]);
    if (is('hsdraw')) return H.GATE.map(f => [f, H.choose(f, s.patches.map(p => ({ ...p, tile: H.isTrim(p) })))]);
    if (is('hsflags')) return H.TESTS.map(f => [f, H.chooseTest(f, s.patches)]);
    if (is('hsgate')) return gateFaces();
    if (is('hsbig')) { const r = H.wallReport(s); return r.faces.map((f, i) => [f, r.picks[i]]); }
    if (is('hsvary')) return H.repeatReport(s).picks.map((c, i) => [H.REPEAT[i], c]);
    return [];
  }
  // Joined lintel faces share one rectangle: each one shows its part of it.
  function gateFaces() {
    return H.GATE.map(f => {
      const m = st().gate[f.n]; if (!m) return [f, null];
      if (m === 'group') { const g = H.GATE.filter(x => x.join === f.join), whole = H.groupFace(H.GATE, g.map(x => x.n)); return [f, H.choose(whole, st().patches), whole]; }
      return [f, H.choose(f, st().patches)];
    });
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const at = (f, s, q, lift = 0) => { const n = normal(f); return [0, 1, 2].map(k => f.o[k] + f.a[k] * s + f.b[k] * q + n[k] * lift); };
  const normal = f => [f.a[1] * f.b[2] - f.a[2] * f.b[1], f.a[2] * f.b[0] - f.a[0] * f.b[2], f.a[0] * f.b[1] - f.a[1] * f.b[0]];
  const outline = f => f.poly || [[0, 0], [f.w, 0], [f.w, f.h], [0, f.h]];
  function facesMesh(list, material, patches, map = true) {
    const pos = [], nor = [], uv = [], tri = [];
    for (const [f, c, whole] of list) {
      const pts = outline(f), idx = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(...p)), []), n = normal(f);
      let uvs;
      if (!map) uvs = pts.map(() => [0, 0]);
      else if (whole) { const d = dot(f.o, f.a) - dot(whole.o, whole.a); uvs = H.faceUV(whole, c, patches, pts.map(([s, q]) => [s + d, q])); }
      else if (!c || c.fill) { const a = dot(f.o, f.a) + 0.31, b = dot(f.o, f.b) + 0.17; uvs = pts.map(([s, q]) => [(s + a) * DENSITY / SIZE, (q + b) * DENSITY / SIZE]); }
      else uvs = H.faceUV({ ...f, off: patches[c.i].tile ? dot(f.o, f.a) : 0 }, c, patches, pts);
      const back = (i, j, k) => (pts[j][0] - pts[i][0]) * (pts[k][1] - pts[i][1]) - (pts[k][0] - pts[i][0]) * (pts[j][1] - pts[i][1]) < 0;
      for (const [i, j, k] of idx) { for (const v of back(i, j, k) ? [i, k, j] : [i, j, k]) { pos.push(...at(f, ...pts[v])); nor.push(...n); uv.push(...uvs[v]); } tri.push(f.n); }
    }
    const g = new THREE.BufferGeometry();
    for (const [k, a, z] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z));
    const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.userData.tri = tri; return m;
  }
  const std = (set, extra = {}) => { const m = new THREE.MeshStandardMaterial({ map: set?.c3 ?? null, normalMap: set?.n3 ?? null, roughness: 0.86, ...extra }); A.disposables.push(m); return m; };
  function line(pts, color) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); const m = new THREE.LineBasicMaterial({ color }); A.disposables.push(m); A.world.add(new THREE.LineLoop(g, m)); }
  // A coloured frame around a face.
  function frameFace(f, color, w = 0.014) {
    const q = [[-w, -w], [f.w + w, -w], [f.w + w, f.h + w], [-w, f.h + w]].map(p => at(f, ...p, -0.004)), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(i => q[i]), 3)); const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }); A.disposables.push(m); A.world.add(new THREE.Mesh(g, m));
  }
  function build() {
    ui.pickMesh = null; A.grid.visible = !isCase() && !is('offset');
    if (is('offset')) return buildOffset();
    if (isCase()) return buildCases();
    const s = st(), patches = is('hsmatch') || is('hsbevel') ? H.SHEET : is('hsdraw') ? s.patches.map(p => ({ ...p, tile: H.isTrim(p) })) : s.patches, list = facesNow();
    const clay = list.filter(x => x[1] === 'clay'), fill = list.filter(x => x[1]?.fill), rest = list.filter(x => x[1] !== 'clay' && !x[1]?.fill);
    ui.list = list; const meshes = [];
    if (rest.length) meshes.push(facesMesh(rest, std(sheet()), patches));
    if (fill.length) meshes.push(facesMesh(fill, std(fillSet()), patches));
    if (clay.length) meshes.push(facesMesh(clay, std(null, { color: 0x8a8d92 }), patches, false));
    A.world.add(...meshes); ui.pickMesh = meshes;
    if (is('hsmatch')) { const q = H.MATCH_Q[s.flags.match | 0]; if (q) frameFace(H.MATCH[q.face], 0xffa629, 0.02); }
    if (is('hscut')) for (const [f, c] of list) frameFace(f, c.s <= H.GOOD ? 0x6cc070 : 0xe0553a);
    if (is('hsgate')) for (const n of ui.faces) { const f = H.GATE[n]; line([[0, 0], [f.w, 0], [f.w, f.h], [0, f.h]].map(p => at(f, ...p, 0.006)), 0xffa629); }
    if (is('hsgate') && ui.faces.size) { const m = facesMesh([...ui.faces].map(n => [H.GATE[n], null]), A.overlayMat, patches, false); m.castShadow = false; m.receiveShadow = false; A.world.add(m); }
  }

  // ─── The courtyard of the last step ───
  function buildCases() {
    const s = st(), hs = std(sheet()), groups = {}, add = (id, m) => { (groups[id] ??= []).push(m); A.world.add(m); m.castShadow = m.receiveShadow = true; return m; };
    const shift = (f, dx, dz) => ({ ...f, o: [f.o[0] + dx, f.o[1], f.o[2] + dz] }), fitAll = l => l.map(f => [f, H.choose(f, s.patches)]);
    const gate = H.GATE.filter(f => !f.id.startsWith('block')).map(f => shift(f, 0, -2.2));
    add('blocks', facesMesh(fitAll(gate.filter(f => !f.id.startsWith('cornice'))), hs, s.patches));
    add('cornice', facesMesh(fitAll(gate.filter(f => f.id.startsWith('cornice'))), hs, s.patches));
    const g = new THREE.PlaneGeometry(8, 6); g.rotateX(-Math.PI / 2); g.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 3 : 4); });
    add('ground', new THREE.Mesh(g, std(fillSet(), { color: 0xc9c2b4 }))).position.set(0, -0.004, 0);
    const crates = [[2.3, 0, 0.6, 0.8, 0.5, 0.6], [2.45, 0.5, 0.7, 0.5, 0.35, 0.4], [1.75, 0, 0.9, 0.45, 0.45, 0.45], [2.7, 0, 1.4, 0.55, 0.3, 0.5]].flatMap((c, i) => H.box('c' + i, ...c, 'frlt')).map((f, n) => ({ ...f, n: 100 + n }));
    add('crates', facesMesh(fitAll(crates), hs, s.patches));
    const marble = std(null, { color: 0xd8d2c4, roughness: 0.5 }), px = -0.6, pz = 0.9;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), std(null, { color: 0xb49c78 })); ped.position.set(px, 0.3, pz); ped.castShadow = ped.receiveShadow = true; A.world.add(ped);
    for (const [x, z, ry] of [[0, 0.4, 0], [0, -0.4, 0], [0.4, 0, Math.PI / 2], [-0.4, 0, Math.PI / 2]]) { const e = add('edges', new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.05).rotateX(Math.PI / 4), std(null, { color: 0xe2cfa6, roughness: 0.6 }))); e.position.set(px + x, 0.59, pz + z); e.rotation.y = ry; }
    const robe = [[0.24, 0], [0.26, 0.05], [0.2, 0.3], [0.15, 0.6], [0.21, 0.82], [0.2, 0.9], [0.07, 0.98], [0.06, 1.04]].map(p => new THREE.Vector2(...p));
    const place = (m, x, y, z) => { m.position.set(px + x, 0.6 + y, pz + z); return add('statue', m); };
    place(new THREE.Mesh(new THREE.LatheGeometry(robe, 32), marble), 0, 0, 0);
    place(new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 18), marble), 0, 1.13, 0).scale.set(0.9, 1.15, 1);
    for (const k of [-1, 1]) { const arm = place(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.36, 6, 12), marble), 0.19 * k, 0.68, 0.07); arm.rotation.set(-0.6, 0, 0.25 * k); }
    place(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 10), marble), 0.27, 0.75, 0.2);
    const spot = [[-3.05, -0.9, 1.75, 0.2], [-2.6, -2.1, -1.95, 0.55], [-1.95, -0.35, 0.02, -0.02], [-2.3, -0.1, 0.24, 0.12]];
    A.paletteProps().forEach((m, i) => { m.position.set(spot[i][0] - spot[i][2], 0, spot[i][1] - spot[i][3]); add('village', m); });
    if (is('hstop')) { for (const [k, l] of Object.entries(A.mixProps())) for (const m of l) { add(k, m); m.castShadow = k === 'painted'; } groups.closeup = [ped]; }
    ui.groups = groups; ui.halo = []; highlightCase();
  }
  function highlightCase() {
    for (const m of ui.halo || []) A.world.remove(m); ui.halo = [];
    for (const m of ui.groups?.[ui.caseHover] || []) { const k = new THREE.Mesh(m.geometry, A.hoverMat); k.position.copy(m.position); k.rotation.copy(m.rotation); k.scale.copy(m.scale); k.userData.shared = true; A.world.add(k); ui.halo.push(k); }
    A.redraw();
  }

  // ─── Offset test ───
  // The clean sheet with a seam at x = 0: near one edge it is darker, near the other lighter. Painted cells are clean.
  let seam = null;
  const RAMP = 70;
  function seamCanvas() {
    const src = A.colorSheet(); if (!seam || seam.src !== src) { const c = document.createElement('canvas'); c.width = c.height = SIZE; seam = { src, c, key: null }; }
    const key = st().healed; if (seam.key === key) return seam.c;
    const g = seam.c.getContext('2d'); g.drawImage(src, 0, 0);
    const h = SIZE / SEAM_CELLS;
    for (let i = 0; i < SEAM_CELLS; i++) if (key[i] !== '1') {
      const l = g.createLinearGradient(0, 0, RAMP, 0); l.addColorStop(0, 'rgba(255,240,205,.5)'); l.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = l; g.fillRect(0, i * h, RAMP, h);
      const r = g.createLinearGradient(SIZE, 0, SIZE - RAMP, 0); r.addColorStop(0, 'rgba(20,12,6,.6)'); r.addColorStop(1, 'rgba(20,12,6,0)'); g.fillStyle = r; g.fillRect(SIZE - RAMP, i * h, RAMP, h);
    }
    seam.key = key; return seam.c;
  }
  function buildOffset() {
    const tex = A.texture(seamCanvas(), true); A.disposables.push(tex);
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }); A.disposables.push(m);
    const g = new THREE.PlaneGeometry(6, 2); g.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 3; }); g.translate(0, 1.25, 0); A.world.add(new THREE.Mesh(g, m));
  }
  function drawOffset() {
    const [x, y] = toScr(0, 1), c = seamCanvas(), o = ((st().offset % SIZE) + SIZE) % SIZE, k = V.sc / SIZE;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, V.sc, V.sc); ctx.clip(); ctx.drawImage(c, x + o * k, y, V.sc, V.sc); if (o) ctx.drawImage(c, x + (o - SIZE) * k, y, V.sc, V.sc); ctx.restore();
    ctx.strokeStyle = '#fff'; ctx.strokeRect(x + 0.5, y + 0.5, V.sc, V.sc);
    if (ui.brush && o > BRUSH && o < SIZE - BRUSH) { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(ui.brush[0], ui.brush[1], BRUSH * k, 0, 7); ctx.stroke(); ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.arc(ui.brush[0], ui.brush[1], BRUSH * k + 1.5, 0, 7); ctx.stroke(); }
    label(t(o === 0 ? 'The seam is at the border: here you cannot see it.' : healedCount() >= SEAM_CELLS - 1 ? 'No seam: the sheet repeats cleanly.' : 'The border of the image is now inside: paint over the line.'), 12, 20, o && healedCount() >= SEAM_CELLS - 1 ? '#7fd18b' : '#ffcf8a');
  }
  const BRUSH = 46, healedCount = () => [...st().healed].filter(c => c === '1').length;
  function paintSeam(px, py) {
    const o = st().offset; if (Math.abs(px - o) > BRUSH || o < BRUSH || o > SIZE - BRUSH) return;
    const a = (st().healed || '').padEnd(SEAM_CELLS, '0').split(''), h = SIZE / SEAM_CELLS;
    for (let i = 0; i < SEAM_CELLS; i++) if (Math.abs((i + 0.5) * h - py) < BRUSH) a[i] = '1';
    st().healed = a.join('');
  }

  // ─── Left editor ───
  function label(text, x, y, col = '#e8e8e8', center = false) { ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.textBaseline = 'middle'; const w = ctx.measureText(text).width, x0 = center ? x - w / 2 : x; ctx.fillStyle = 'rgba(15,15,15,.78)'; ctx.fillRect(x0 - 5, y - 9, w + 10, 18); ctx.fillStyle = col; ctx.fillText(text, x0, y); }
  const box2 = p => { const [x, y] = toScr(p.x / SIZE, 1 - p.y / SIZE), k = V.sc / SIZE; return [x, y, p.w * k, p.h * k]; };
  function rectLabel(p, col) {
    const [x, y, w, h] = box2(p), big = size(...H.metres(p)), small = `${dim(H.metres(p)[0])}×${dim(H.metres(p)[1])}`;
    ctx.font = '11px Inter, Segoe UI, sans-serif'; const text = [big, small].find(s => ctx.measureText(s).width + 8 < w); if (!text || h < 20) return;
    ctx.textBaseline = 'middle'; const tw = ctx.measureText(text).width; ctx.fillStyle = 'rgba(15,15,15,.7)'; ctx.fillRect(x + w / 2 - tw / 2 - 4, y + h / 2 - 8, tw + 8, 16); ctx.fillStyle = col || '#eee'; ctx.fillText(text, x + w / 2 - tw / 2, y + h / 2 + 0.5);
  }
  function stroke(p, col, lw = 1, dash = null, inset = 0) { const [x, y, w, h] = box2(p); ctx.strokeStyle = col; ctx.lineWidth = lw; if (dash) ctx.setLineDash(dash); ctx.strokeRect(x + lw / 2 + inset, y + lw / 2 + inset, w - lw - 2 * inset, h - lw - 2 * inset); ctx.setLineDash([]); ctx.lineWidth = 1; }
  function draw(w, h) {
    if (is('offset')) return drawOffset();
    if (isCase()) return drawTechniques(w, h);
    const s = st(), set = sheet(), [x, y] = toScr(0, 1);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(is('hsbevel') ? set.normal : set.color, x, y, V.sc, V.sc);
    if (is('hsbevel')) return drawBevel(w, h);
    if (is('hsmatch')) { H.SHEET.forEach((p, i) => { rectLabel(p); if (i === ui.hover) stroke(p, '#4fc3ff', 2); if (i === s.flags.try) stroke(p, '#e0553a', 3); }); return; }
    if (is('hsdraw')) {
      const rep = H.assetReport(s.patches), k = V.sc / SIZE, g = s.grid;
      ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); for (let i = 0; i <= SIZE; i += g) { ctx.moveTo(x + i * k, y); ctx.lineTo(x + i * k, y + V.sc); ctx.moveTo(x, y + i * k); ctx.lineTo(x + V.sc, y + i * k); } ctx.stroke();
      s.patches.forEach((p, i) => { const bad = rep.bad.includes(i), [a, b, c, d] = box2(p); ctx.fillStyle = bad ? 'rgba(224,85,58,.3)' : 'rgba(108,192,112,.2)'; ctx.fillRect(a, b, c, d); stroke(p, ui.sel.has(i) ? '#ffa629' : bad ? '#ff6a50' : '#7fd18b', ui.sel.has(i) ? 3 : 1.5); rectLabel(p); });
      if (ui.drag?.rect) { stroke(ui.drag.rect, '#fff', 2, [5, 4]); const [a, b, c, d] = box2(ui.drag.rect); label(`${ui.drag.rect.w} × ${ui.drag.rect.h} px`, a + c / 2, b + d / 2, '#fff', true); }
      return;
    }
    if (is('hsflags')) {
      s.patches.forEach((p, i) => { const sel = ui.sel.has(i), [a, b, c, d] = box2(p); if (sel) { ctx.fillStyle = 'rgba(255,166,41,.22)'; ctx.fillRect(a, b, c, d); } stroke(p, sel ? '#ffa629' : 'rgba(255,255,255,.75)', sel ? 2 : 1, null, p.inset ? 2 : 0); const f = flags(p); if (c > 26 && d > 19) label(f || '–', a + c / 2, b + d / 2, '#fff', true); });
      label(t('R rotation · X Y mirror · T tiling · i inset'), 12, y + V.sc + 12 < h ? y + V.sc + 12 : h - 34, '#bbb'); return;
    }
    // Uses of every patch, and the patch of the selected faces.
    const list = is('hscut') || is('hsgate') || is('hsbig') || is('hsvary') ? s.patches : [], uses = {};
    for (const [, c] of ui.list || []) if (c && c.i >= 0) uses[c.i] = (uses[c.i] || 0) + 1;
    list.forEach((p, i) => {
      if (is('hscut')) { stroke(p, 'rgba(255,255,255,.55)'); if (i === ui.hover) stroke(p, '#4fc3ff', 2); if (ui.sel.has(i)) stroke(p, '#ffa629', 3); }
      else if (is('hsgate') && ui.faces.size) { if ([...ui.faces].some(n => ui.list[n]?.[1]?.i === i)) stroke(p, '#ffa629', 3); }
      else if (is('hsvary') && uses[i]) stroke(p, '#ffa629', 3);
      if ((is('hsbig') || is('hsvary') || is('hsgate')) && uses[i]) { const [a, b, c, d] = box2(p); if (c > 24 && d > 19) label(`${uses[i]}×`, a + c / 2, b + d / 2, '#ffcf8a', true); } else rectLabel(p);
    });
    if (is('hsgate') || is('hsbig') || is('hsvary')) label(t('The number says how many faces use each patch.'), 12, y + V.sc + 12 < h ? y + V.sc + 12 : h - 34, '#bbb');
  }
  const flags = p => `${p.rotate ? 'R' : ''}${p.mirrorX ? 'X' : ''}${p.mirrorY ? 'Y' : ''}${p.tile ? 'T' : ''}${p.inset ? 'i' + p.inset : ''}`;
  // The four techniques side by side.
  let uniqueImg = null;
  function uniqueAtlas() {   // what the UVs of a statue look like: islands of odd shapes, nothing repeats
    if (uniqueImg) return uniqueImg; const c = document.createElement('canvas'), n = c.width = c.height = 512, g = c.getContext('2d'); g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, n, n);
    [[130, 150, 105, 9], [360, 120, 90, 7], [400, 330, 85, 11], [120, 380, 80, 6], [255, 290, 62, 8], [262, 440, 48, 7], [250, 50, 32, 6], [470, 455, 34, 5], [35, 265, 27, 6], [350, 455, 28, 7]].forEach(([x, y, rad, k], i) => {
      g.beginPath(); for (let a = 0; a <= 40; a++) { const t0 = a / 40 * Math.PI * 2, q = rad * (0.8 + 0.2 * Math.sin(t0 * (k % 4 + 2) + i)); g.lineTo(x + Math.cos(t0) * q * 0.95, y + Math.sin(t0) * q); } g.closePath();
      const f = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 2, x, y, rad); f.addColorStop(0, '#efe9db'); f.addColorStop(1, '#a79f8d'); g.fillStyle = f; g.fill(); g.strokeStyle = '#fff'; g.stroke();
    });
    return (uniqueImg = c);
  }
  function wrap(text, x, y, max, lh) { let l = ''; for (const w of text.split(' ')) { if (ctx.measureText(l + w).width > max && l) { ctx.fillText(l.trim(), x, y); y += lh; l = ''; } l += w + ' '; } ctx.fillText(l.trim(), x, y); }
  function drawTechniques(w, h) {
    const q = [['trim', A.colorSheet(), 'Repeats in one direction. Shared by many props.'], ['hotspot', sheet().color, 'One rectangle per face. The tool chooses it.'], ['tile', fillSet().color, 'Repeats in both directions. No edges of its own.'], ['palette', A.paletteSample(), 'One tiny image of colours. Each part takes one.'], ['unique', uniqueAtlas(), 'Each pixel is used once. One object, up close.']];
    if (is('hstop')) { const m = A.mixSamples(); q.splice(0, 5, ['mask', m.mask, 'One image, three masks. It says where.'], ['vertex', m.vertex, 'Painted on the model, in the engine. It says where, here.'], ['decal', m.decal, 'An image placed on top. The base does not change.'], ['detail', m.detail, 'A small tile repeated on top, for close views.']); }
    const cols = w > 520 && q.length > 4 ? 3 : 2, rows = Math.ceil(q.length / cols), cw = (w - 12 * (cols + 1)) / cols, ch = (h - 16) / rows, sz = Math.min(cw, ch - 76);
    q.forEach(([k, img, text], i) => { const x = 12 + (i % cols) * (cw + 12) + (cw - sz) / 2, y = 10 + Math.floor(i / cols) * ch; ctx.imageSmoothingEnabled = true; ctx.drawImage(img, x, y, sz, sz); ctx.strokeStyle = '#777'; ctx.strokeRect(x + 0.5, y + 0.5, sz, sz); ctx.textBaseline = 'middle'; ctx.font = '700 13px Inter, Segoe UI, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(t(answers()[k]), x, y + sz + 14); ctx.font = '11.5px Inter, Segoe UI, sans-serif'; ctx.fillStyle = '#bbb'; wrap(t(text), x, y + sz + 31, Math.max(sz, cw - (cw - sz) / 2), 14); });
  }
  // Two faces that meet at an outer corner, their bevels and the normals the light sees at the shared edge.
  function drawBevel(w, h) {
    const deg = st().bevelDeg, r = H.bevelReport(deg, st().bevelPx), bw = Math.min(330, w - 24), bh = 236, x = w - bw - 12, y = h - bh - 40, cx = x + bw * 0.6, cy = y + 92, a = deg * Math.PI / 180, L = Math.max(18, st().bevelPx * 2.2);
    ctx.fillStyle = 'rgba(20,20,22,.93)'; ctx.fillRect(x, y, bw, bh); ctx.strokeStyle = '#555'; ctx.strokeRect(x + 0.5, y + 0.5, bw, bh);
    // The block, seen from above: its top side and its right side. The corner is a hard edge.
    ctx.fillStyle = '#4a463e'; ctx.fillRect(x + 1, cy, cx - x - 1, y + bh - cy - 30);
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 1, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, y + bh - 30); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = '#4fc3ff'; ctx.beginPath(); ctx.moveTo(cx - L, cy); ctx.lineTo(cx - 2, cy); ctx.stroke(); ctx.strokeStyle = '#ffa629'; ctx.beginPath(); ctx.moveTo(cx, cy + 2); ctx.lineTo(cx, cy + L); ctx.stroke(); ctx.lineWidth = 1;
    const arrow = (px, py, ang, col, len = 50) => { const ex = px + Math.cos(ang) * len, ey = py - Math.sin(ang) * len; ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ex, ey); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ex + Math.cos(ang) * 8, ey - Math.sin(ang) * 8); ctx.lineTo(ex + Math.cos(ang + 2.4) * 7, ey - Math.sin(ang + 2.4) * 7); ctx.lineTo(ex + Math.cos(ang - 2.4) * 7, ey - Math.sin(ang - 2.4) * 7); ctx.fill(); ctx.lineWidth = 1; };
    const HP = Math.PI / 2;
    arrow(x + 40, cy, HP, '#999', 34); arrow(cx, y + bh - 52, 0, '#999', 34);
    arrow(cx - 5, cy - 3, HP - a, '#4fc3ff'); arrow(cx + 3, cy + 5, a, '#ffa629');
    label(t('Two faces, seen from above'), x + 10, y + 16, '#ccc');
    label(r.angleOk ? t('The two normals agree: no line at the edge') : tr('The two normals are {n}° apart: you see a line', { n: Math.abs(r.gap) }), x + 10, y + bh - 14, r.angleOk ? '#7fd18b' : '#ff8a65');
    label(t('Normal map'), 12, 20);
  }

  // ─── Pointer in the left editor (u, v in UV; sx, sy on screen) ───
  const px = (u, v) => [u * SIZE, (1 - v) * SIZE];
  const under = (list, u, v) => { const [x, y] = px(u, v); return list.map((p, i) => [p, i]).filter(([p]) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h).sort((a, b) => a[0].w * a[0].h - b[0].w * b[0].h)[0]?.[1] ?? -1; };
  const clamp = v => Math.max(0, Math.min(SIZE, v));
  function down(e, u, v, sx, sy) {
    const s = st();
    if (is('offset')) { ui.painting = true; ui.before = JSON.stringify(s); if (s.offset < BRUSH || s.offset > SIZE - BRUSH) A.msg('First move the seam to the centre with Offset.', true); paintSeam(...px(u, v)); A.redrawUV(); return; }
    if (is('hsmatch')) { const i = under(H.SHEET, u, v), n = s.flags.match | 0; if (i < 0 || n >= H.MATCH_Q.length) return;
      if (H.matchOk(n, i)) { A.commit(q => { q.flags.match = n + 1; delete q.flags.try; }); A.msg(tr('✓ Right: stretch {s}.', { s: fit(H.score(H.MATCH[H.MATCH_Q[n].face], H.SHEET[i])) })); }
      else { A.commit(q => { q.flags.try = i; }); A.msg(tr('That one stretches the stone {s}. Look for a closer size.', { s: fit(H.score(H.MATCH[H.MATCH_Q[n].face], H.SHEET[i])) }), true); } return; }
    if (is('hscut')) { const i = under(s.patches, u, v); ui.sel = new Set(i >= 0 ? [i] : []); A.renderProps(); A.redrawUV(); return; }
    if (is('hsflags')) { const i = under(s.patches, u, v); if (!e.shiftKey) ui.sel.clear(); if (i >= 0) ui.sel.has(i) ? ui.sel.delete(i) : ui.sel.add(i); A.renderProps(); A.redrawUV(); return; }
    if (is('hsdraw')) { ui.drag = { from: px(u, v), sx, sy, u, v, rect: null }; }
  }
  function move(e, u, v, sx, sy) {
    if (is('offset')) { ui.brush = [sx, sy]; if (ui.painting) paintSeam(...px(u, v)); A.redrawUV(); return; }
    if (ui.drag) {
      if (Math.hypot(sx - ui.drag.sx, sy - ui.drag.sy) > 4) {
        const g = st().grid, [x, y] = px(u, v), q = n => clamp(Math.round(n / g) * g), a = [q(ui.drag.from[0]), q(ui.drag.from[1])], b = [q(x), q(y)];
        ui.drag.rect = { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) }; A.redrawUV();
      }
      return;
    }
    const list = is('hsmatch') ? H.SHEET : is('hscut') ? st().patches : null; if (!list) return;
    const i = under(list, u, v); if (i !== ui.hover) { ui.hover = i; A.redrawUV(); }
  }
  function up() {
    if (ui.painting) { ui.painting = false; if (ui.before !== JSON.stringify(st())) A.commit(() => {}, ui.before); return; }
    const d = ui.drag; if (!d) return; ui.drag = null;
    if (d.rect) {
      if (d.rect.w && d.rect.h) { A.commit(q => { q.patches.push(H.patch(d.rect.x, d.rect.y, d.rect.w, d.rect.h, { rotate: true })); }); ui.sel = new Set([st().patches.length - 1]);
        const i = st().patches.length - 1; if (H.crosses(st().patches[i])) A.msg('This patch crosses a groove: press Delete and try another grid size.', true); else A.msg(tr('Patch created: {s}.', { s: size(...H.metres(st().patches[i])) })); }
      A.renderProps(); A.redrawUV(); return;
    }
    const i = under(st().patches, d.u, d.v); ui.sel = new Set(i >= 0 ? [i] : []); A.renderProps(); A.redrawUV();
  }
  function leave() { ui.hover = -1; ui.brush = null; A.redrawUV(); }
  // ─── Click in the 3D view ───
  function pick(ray, shift) {
    if (!is('hsgate') || !ui.pickMesh) return;
    const hit = ray.intersectObjects(ui.pickMesh)[0], n = hit ? hit.object.userData.tri[hit.faceIndex] : -1;
    if (!shift) ui.faces.clear(); if (n >= 0) ui.faces.has(n) ? ui.faces.delete(n) : ui.faces.add(n);
    refresh();
  }
  function refresh() { A.build(); A.renderProps(); A.redrawUV(); }

  // ─── Commands ───
  const cmd = {
    cutV: () => doCut('v'), cutH: () => doCut('h'),
    del: () => { if (!ui.sel.size) { A.msg('Select a patch first.', true); return; } const k = ui.sel; ui.sel = new Set(); A.commit(q => { q.patches = q.patches.filter((_, i) => !k.has(i)); }); },
    all: () => { if (is('hsgate')) { ui.faces = new Set(H.GATE.map(f => f.n)); refresh(); } else { ui.sel = new Set(st().patches.map((_, i) => i)); A.renderProps(); A.redrawUV(); } },
    panels: () => { ui.sel = new Set(st().patches.map((p, i) => H.isTrim(p) ? -1 : i).filter(i => i >= 0)); A.renderProps(); A.redrawUV(); },
    trims: () => { ui.sel = new Set(st().patches.map((p, i) => H.isTrim(p) ? i : -1).filter(i => i >= 0)); A.renderProps(); A.redrawUV(); },
    single: () => { if (!ui.faces.size) { A.msg('Select faces first: click them, or press A for all.', true); return; } const n = ui.faces.size; A.commit(q => { for (const f of ui.faces) q.gate[f] = 'single'; }); A.msg(tr('Hotspot Individual Faces: {n} faces fitted.', { n })); },
    group: () => {
      if (!ui.faces.size) { A.msg('Select faces first: click them, or press A for all.', true); return; }
      A.commit(q => { for (const f of ui.faces) { const j = H.GATE[f].join, mates = H.GATE.filter(x => j && x.join === j); q.gate[f] = mates.length > 1 && mates.every(x => ui.faces.has(x.n)) ? 'group' : 'single'; } });
      const g = [...ui.faces].filter(f => st().gate[f] === 'group').length; A.msg(g ? tr('Hotspot: {n} faces share a surface and get one rectangle.', { n: g }) : 'Hotspot: no selected faces touch in the same plane, so each one got its own rectangle.');
    },
  };
  function doCut(dir) {
    if (!is('hscut')) return; const i = [...ui.sel][0]; if (i == null) { A.msg('Click a piece of the sheet first.', true); return; }
    if (H.isTrim(st().patches[i]) && st().patches[i].h <= 64) { A.msg('This is a trim: it must span the whole width to repeat.', true); return; }
    const next = H.cut(st().patches, i, dir); if (!next) { A.msg('Too small to cut: the bevels would fill it.', true); return; }
    A.commit(q => { q.patches = next; }); ui.sel = new Set([i]); A.renderProps(); A.redrawUV();
  }
  function key(e) {
    if (!owns()) return false; const k = e.key, low = k.toLowerCase(), mod = (e.ctrlKey || e.metaKey) && !e.altKey;
    if (is('hsdraw') && (k === '[' || k === ']')) { grid(k === ']' ? 1 : -1); return true; }
    if (mod || e.altKey) return false;
    if ((k === 'Delete' || k === 'Backspace') && is('hsdraw')) { cmd.del(); return true; }
    if (is('hscut') && (low === 'v' || low === 'h')) { doCut(low); return true; }
    if (is('hsgate') && e.shiftKey && low === 'f') { cmd.single(); return true; }
    if (is('hsgate') && e.shiftKey && low === 'h') { cmd.group(); return true; }
    if (low === 'a' && (is('hsgate') || is('hsflags'))) { cmd.all(); return true; }
    return false;
  }
  function grid(d) { const i = Math.max(0, Math.min(GRIDS.length - 1, GRIDS.indexOf(st().grid) + d)); A.commit(q => { q.grid = GRIDS[i]; }); }

  // ─── Side panel ───
  const btn = (v, text, extra = '') => `<button type="button" data-hs="cmd" data-v="${v}" ${extra}>${text}</button>`;
  const press = (sp, v, on, text) => `<button type="button" data-hs="${sp}" data-v="${v}" aria-pressed="${!!on}">${text}</button>`;
  const panel = (title, body, small = '') => `<div class="panel"><h4>${esc(t(title))}${small ? `<small>${small}</small>` : ''}</h4>${body}</div>`;
  const note = text => `<p class="sb-empty">${esc(t(text))}</p>`;
  const faceName = f => { const [id, side] = f.id.split('.'); return `${t({ tower: 'Tower', lintel: 'Lintel', cornice: 'Cornice', walk: 'Walkway', merlon: 'Merlon', buttress: 'Buttress', step: 'Step', block: 'Loose block' }[id.replace(/\d.*|L$|R$/, '')] || id)} · ${t(H.SIDE_NAME[side])}`; };
  function side() {
    const s = st(), R = A.statRow;
    if (is('offset')) return panel('Offset', `<div class="bl"><label class="bl-row"><span>${esc(t('Horizontal'))}</span><input type="range" data-hs="offset" min="0" max="1024" step="16" value="${s.offset}"><em>${s.offset} px</em></label><label class="bl-row"><span>${esc(t('Vertical'))}</span><input type="range" min="0" max="1024" value="0" disabled><em>0 px</em></label></div>`, '<span data-no-i18n>Filter › Other › Offset</span>')
      + panel('Seam', `${R('Repaired', `${Math.round(healedCount() / SEAM_CELLS * 100)}%`, healedCount() >= SEAM_CELLS - 1 ? 'good' : 'bad')}<div class="row-buttons"><button type="button" data-hs="unheal">${esc(t('Bring the seam back'))}</button></div>${note('In a real project this seam comes from strokes, generators or a high poly that did not cross the border. Repair the colour, the normal and the roughness.')}`);
    if (is('hsmatch')) {
      const n = s.flags.match | 0, q = H.MATCH_Q[n], f = q && H.MATCH[q.face];
      return `<div class="panel quiz"><h4>${esc(t('Question'))}<small>${Math.min(n + 1, H.MATCH_Q.length)} / ${H.MATCH_Q.length}</small></h4><p class="q${q ? '' : ' done'}">${esc(t(q ? q.q : '✓ All four right. This is all a hotspot tool does, for every face.'))}</p></div>`
        + (f ? panel('The face', `${R('Width × height', size(f.w, f.h))}${s.flags.try != null ? R('Your rectangle', size(...H.metres(H.SHEET[s.flags.try]))) + R('Stretch', fit(H.score(f, H.SHEET[s.flags.try])), 'bad') : ''}`) : '')
        + panel('How to compare', note('Divide the bigger size by the smaller one, for the width and for the height. The worse of the two is the stretch: ×1 is a perfect fit. For a strip only the height counts, because it repeats along its length.'));
    }
    if (is('hscut')) {
      const k = H.kitScores(s.patches), i = [...ui.sel][0], p = s.patches[i];
      return panel('Cut', `${p ? R('Selected piece', `${p.w} × ${p.h} px`) : note('Click a piece of the sheet to select it.')}<div class="tool-grid">${btn('cutV', esc(t('Side by side')) + ' <kbd>V</kbd>', p ? '' : 'disabled')}${btn('cutH', esc(t('One above the other')) + ' <kbd>H</kbd>', p ? '' : 'disabled')}</div>`)
        + panel('Sizes of the kit', `<table class="hp-table"><tr><th>${esc(t('Face'))}</th><th>${esc(t('Best rectangle'))}</th><th>${esc(t('Stretch'))}</th></tr>${H.KIT.map((f, n) => `<tr class="${k[n] <= H.GOOD ? 'fits' : 'bad'}"><td data-no-i18n>${size(f.w, f.h)}</td><td data-no-i18n>${size(...H.metres(s.patches[H.rank(f, s.patches)[0].i]))}</td><td data-no-i18n>${fit(k[n])}</td></tr>`).join('')}</table>`, `${k.filter(v => v <= H.GOOD).length} / ${k.length}`);
    }
    if (is('hsbevel')) {
      const r = H.bevelReport(s.bevelDeg, s.bevelPx);
      return `<div class="panel bl"><h4>${esc(t('Bevel of the rectangles'))}</h4><label class="bl-row"><span>${esc(t('Angle'))}</span><input type="range" data-hs="deg" min="10" max="70" step="1" value="${s.bevelDeg}"><em>${s.bevelDeg}°</em></label><label class="bl-row"><span>${esc(t('Width'))}</span><input type="range" data-hs="px" min="4" max="48" step="2" value="${s.bevelPx}"><em>${s.bevelPx} px</em></label>
        ${R('Break at the edge', `${Math.abs(r.gap)}°`, r.angleOk ? 'good' : 'bad')}${R('Width on the model', `${(s.bevelPx / DENSITY * 100).toFixed(1)} cm`)}${R('Smallest panel', `${H.SMALLEST} px`)}${R('Bevels take', `${Math.round(s.bevelPx * 2 / H.SMALLEST * 100)}%`, r.wide || r.thin ? 'bad' : 'good')}</div>`
        + panel('Triangles', `${R('This block', '12')}${R('With a real bevel of 1 segment', '44')}`);
    }
    if (is('hsdraw')) {
      const r = H.assetReport(s.patches), p = s.patches[[...ui.sel][0]];
      return panel('Hotspot Editor', `<div class="hs-grid"><span>${esc(t('Grid'))}</span>${press('grid', -1, false, '<kbd>[</kbd>')}<b data-no-i18n>${s.grid} px</b>${press('grid', 1, false, '<kbd>]</kbd>')}</div>${R('Patches', String(s.patches.length))}${R('Rectangles without a patch', String(r.missing), r.missing ? 'bad' : 'good')}${R('Patches across a groove', String(r.bad.length), r.bad.length ? 'bad' : 'good')}`)
        + panel('Selected patch', p ? `${R('Position', `${p.x}, ${p.y}`)}${R('Size', `${p.w} × ${p.h} px`)}${R('On the model', size(...H.metres(p)))}<div class="row-buttons">${btn('del', esc(t('Delete')) + ' <kbd>Del</kbd>')}</div>` : note('Click a patch to select it, or drag to create one.'))
        + panel('The two examples', `<ul class="hs-list"><li><b data-no-i18n>Scythe · Unreal</b> ${esc(t('Right-click the material › Create Hotspot'))}</li><li><b data-no-i18n>Anvil · Unity</b> ${esc(t('Right-click the material › Make Hotspot Material… › Detect Grid'))}</li></ul>`);
    }
    if (is('hsflags')) {
      const sel = [...ui.sel].map(i => s.patches[i]).filter(Boolean), r = H.flagReport(s.patches), state = k => !sel.length ? '' : sel.every(p => p[k]) ? 'checked' : '', partial = k => sel.some(p => p[k]) && !sel.every(p => p[k]);
      const row = (k, name, key) => `<label class="bl-check"><input type="checkbox" data-hs="flag" data-v="${k}" ${state(k)} ${sel.length ? '' : 'disabled'}> <span><span data-no-i18n>${name}</span>${key ? ` <small data-no-i18n>${key}</small>` : ''}${partial(k) ? ` · ${esc(t('mixed'))}` : ''}</span></label>`;
      return panel('Select', `<div class="tool-grid">${btn('trims', esc(t('Select trims')))}${btn('panels', esc(t('Select panels')))}${btn('all', esc(t('Select all')) + ' <kbd>A</kbd>')}</div>`)
        + `<div class="panel bl"><h4>${esc(t('Patch settings'))}<small>${esc(tr('{n} selected', { n: sel.length }))}</small></h4>${row('rotate', 'Allow Rotation', 'R')}${row('mirrorX', 'Allow Mirror X', 'X')}${row('mirrorY', 'Allow Mirror Y', 'Y')}${row('tile', 'Allow Tiling', 'T')}<label class="bl-row"><span data-no-i18n>Inset</span><select data-hs="inset" ${sel.length ? '' : 'disabled'}>${[0, 1, 2, 4, 8, 16].map(v => `<option value="${v}"${sel[0]?.inset === v ? ' selected' : ''}>${v} px</option>`).join('')}</select><em></em></label></div>`
        + panel('Result', R('Trims repeat along their length', r.trimsTile ? '✓' : '✗', r.trimsTile ? 'good' : 'bad') + R('Trims may turn 90°', r.trimsTurn ? '✓' : '✗', r.trimsTurn ? 'good' : 'bad') + R('Rain runs down', r.panelsUpright ? '✓' : '✗', r.panelsUpright ? 'good' : 'bad') + R('Safe from the mipmaps', r.inset ? '✓' : '✗', r.inset ? 'good' : 'bad'));
    }
    if (is('hsgate')) {
      const r = H.gateReport({ fit: s.gate }), n = [...ui.faces][0], f = n != null && H.GATE[n];
      let why = note('Click a face of the gatehouse to see how its rectangle was chosen.');
      if (f) {
        const whole = s.gate[n] === 'group' ? H.groupFace(H.GATE, H.GATE.filter(x => x.join === f.join).map(x => x.n)) : f, seen = new Set(), top = H.rank(whole, s.patches).filter(c => !seen.has(c.i) && seen.add(c.i)).slice(0, 4);
        why = `${R('Face', faceName(f))}${R('Width × height', size(whole.w, whole.h))}<table class="hp-table"><tr><th>${esc(t('Rectangle'))}</th><th></th><th>${esc(t('Stretch'))}</th></tr>${top.map((c, i) => `<tr class="${i ? '' : 'fits'}"><td data-no-i18n>${H.isTrim(s.patches[c.i]) ? '∞ × ' + dim(H.metres(s.patches[c.i])[1]) + ' m' : size(...H.metres(s.patches[c.i]))}</td><td>${c.rot ? '↻' : ''}${i ? '' : s.gate[n] ? '✓' : ''}</td><td data-no-i18n>${fit(c.s)}</td></tr>`).join('')}</table>`;
      }
      return `<div class="panel"><h4 data-no-i18n>Hotspot</h4><div class="tool-grid one">${btn('all', '<span data-no-i18n>Select All</span> <kbd>A</kbd>')}${btn('single', '<span data-no-i18n>Hotspot Individual Faces</span> <kbd>⇧F</kbd>')}${btn('group', '<span data-no-i18n>Hotspot</span> <kbd>⇧H</kbd>')}</div>${R('Selected faces', String(ui.faces.size))}${R('Faces fitted', `${r.done} / ${r.total}`, r.done === r.total ? 'good' : 'bad')}${R('Lintel as one stone', r.joined ? '✓' : '✗', r.joined ? 'good' : 'bad')}</div>` + panel('Why this rectangle?', why);
    }
    if (is('hsbig')) {
      const r = H.wallReport(s), cell = [H.WALL_W / s.cols, H.WALL_H / s.rows];
      return `<div class="panel bl"><h4>${esc(t('Wall'))}<small data-no-i18n>4 × 2 m</small></h4><div class="tool-grid one"><button type="button" data-hs="fitall">${esc(t('Fit all'))}</button></div>
        <label class="bl-row"><span>${esc(t('Loop cuts, across'))}</span><input type="range" data-hs="cols" min="0" max="7" value="${s.cols - 1}"><em>${s.cols - 1}</em></label><label class="bl-row"><span>${esc(t('Loop cuts, up'))}</span><input type="range" data-hs="rows" min="0" max="3" value="${s.rows - 1}"><em>${s.rows - 1}</em></label>
        ${R('Each piece', size(...cell))}${R('Stretch of the wall', fit(r.worst), r.worst <= H.GOOD ? 'good' : 'bad')}</div>
        <div class="panel bl"><h4>Fill<small>${esc(t('tileable material'))}</small></h4><label class="bl-check"><input type="checkbox" data-hs="fill"${s.fill ? ' checked' : ''}> <span>${esc(t('Use the Fill when nothing fits'))}</span></label>${R('Stretch limit', '×2')}${R('Wall', t(!s.fitted ? 'not fitted' : r.wallFill ? 'fill' : 'rectangles'), s.fitted && !r.wallFill && r.worst <= H.GOOD ? 'good' : 'bad')}${R('Side of the stair', t(!s.fitted ? 'not fitted' : r.sideFill ? 'fill' : 'rectangle, cut'), r.sideFill ? 'good' : 'bad')}</div>`;
    }
    if (is('hsvary')) {
      const r = H.repeatReport(s), pan = s.patches.filter(p => !H.isTrim(p)), on = k => pan.every(p => p[k]);
      return panel('Pick', `<div class="seg">${press('random', 0, !s.random, 'Best Fit')}${press('random', 1, s.random, 'Random')}</div><div class="tool-grid one"><button type="button" data-hs="shuffle" ${s.random ? '' : 'disabled'}>Shuffle</button></div>`)
        + `<div class="panel bl"><h4>${esc(t('Allow on the panels'))}</h4>${[['mirrorX', 'Mirror X'], ['mirrorY', 'Mirror Y'], ['rotate', 'Rotation']].map(([k, n]) => `<label class="bl-check"><input type="checkbox" data-hs="vary" data-v="${k}"${on(k) ? ' checked' : ''}> <span data-no-i18n>${n}</span></label>`).join('')}</div>`
        + panel('Result', R('Different looks', `${r.kinds}`, r.kinds >= 4 ? 'good' : 'bad') + R('Equal neighbours', `${r.twins} / 27`, r.twins > 9 ? 'bad' : 'good') + R('Stones with rain going the wrong way', String(r.down), r.down ? 'bad' : 'good'));
    }
    if (isCase()) return `<div class="panel"><h4>${esc(t('The courtyard'))}<small>${cases().filter(c => s.answers[c.id] === c.a).length} / ${cases().length}</small></h4>${cases().map(c => { const a = s.answers[c.id], ok = a === c.a; return `<div class="hs-case${a ? ok ? ' ok' : ' no' : ''}" data-case="${c.id}"><p>${esc(t(c.q))}</p><div class="seg">${Object.entries(answers()).map(([k, n]) => press('answer', `${c.id}:${k}`, a === k, esc(t(n)))).join('')}</div>${ok ? `<small>${esc(t(c.why))}</small>` : a ? `<small>${esc(t('Not the best one: look at its shape and at how often it repeats.'))}</small>` : ''}</div>`; }).join('')}</div>`;
    return '';
  }
  function action(k, v, el) {
    const C = A.commit, n = () => +el.value;
    ({
      cmd: () => cmd[v](), grid: () => grid(+v), unheal: () => C(q => { q.healed = ''; }),
      flag: () => C(q => { for (const i of ui.sel) { const p = q.patches[i]; if (v === 'tile' && el.checked && !H.isTrim(p)) continue; p[v] = el.checked; } if (v === 'tile' && el.checked && [...ui.sel].some(i => !H.isTrim(q.patches[i]))) A.msg('Allow Tiling only works on patches that span the whole sheet: the others stay as they were.', true); }),
      inset: () => C(q => { for (const i of ui.sel) q.patches[i].inset = n(); }),
      fitall: () => C(q => { q.fitted = true; }), fill: () => C(q => { q.fill = el.checked; }),
      random: () => C(q => { q.random = v === '1'; }), shuffle: () => C(q => { q.seed++; }), vary: () => C(q => { q.patches.forEach(p => { if (!H.isTrim(p)) p[v] = el.checked; }); }),
      answer: () => { const [id, a] = v.split(':'); C(q => { q.answers[id] = a; }); },
    })[k]?.();
  }
  // Sliders: change now, save when the hand stops.
  const RANGE = { offset: (q, v) => { q.offset = v; }, deg: (q, v) => { q.bevelDeg = v; }, px: (q, v) => { q.bevelPx = v; }, cols: (q, v) => { q.cols = v + 1; }, rows: (q, v) => { q.rows = v + 1; } };
  const unit = { offset: ' px', deg: '°', px: ' px', cols: '', rows: '' };
  let before = null, timer = 0;
  function slide(el) {
    const k = el.dataset.hs, v = +el.value; if (!RANGE[k]) return; before ??= JSON.stringify(st()); RANGE[k](st(), v); el.nextElementSibling.textContent = v + unit[k];
    A.redrawUV(); clearTimeout(timer); const owner = st(); timer = setTimeout(() => { const b = before; before = null; if (st() === owner) A.commit(() => {}, b); }, k === 'offset' ? 250 : 140);
  }
  function enter() { ui.sel.clear(); ui.faces.clear(); ui.hover = -1; ui.drag = null; ui.painting = false; ui.caseHover = null; ui.list = []; before = null; clearTimeout(timer); }
  function changed() { for (const i of [...ui.sel]) if (!st().patches[i]) ui.sel.delete(i); }
  const KEYS = { offset: [['LMB', 'Paint']], hsmatch: [['LMB', 'Choose a rectangle']], hscut: [['LMB', 'Select'], ['V', 'Side by side'], ['H', 'One above the other']], hsbevel: [], hsdraw: [['LMB', 'Drag: new patch'], ['[ ]', 'Grid'], ['Del', 'Delete']], hsflags: [['LMB', 'Select'], ['Shift', 'Add'], ['A', 'All']], hsgate: [['A', 'All'], ['Shift F', 'Individual faces'], ['Shift H', 'One surface']], hsbig: [], hsvary: [], hscase: [], hstop: [] };
  const keys = () => [...KEYS[st().scene], ['MMB', 'Orbit'], ['Ctrl Z', 'Undo']].map(([k, n]) => `<span>${k.split(k === '[ ]' ? ' ' : /(?<=Shift|Ctrl) /).map(x => `<kbd>${x}</kbd>`).join('')}${esc(t(n))}</span>`).join('');
  const NAMES = { offset: 'Photoshop', hsmatch: 'Hotspot sheet', hscut: 'Hotspot sheet', hsbevel: 'Hotspot sheet', hsdraw: 'Hotspot Editor', hsflags: 'Hotspot Editor', hsgate: 'Hotspot sheet', hsbig: 'Hotspot sheet', hsvary: 'Hotspot sheet', hscase: 'Five techniques', hstop: 'Four layers' };
  return { keys, name: () => NAMES[st().scene], owns, build, draw, panel: side, action, slide, down, move, up, leave, pick, key, enter, changed, hoverCase: id => { if (isCase() && id !== ui.caseHover) { ui.caseHover = id; highlightCase(); } }, ui };
}
