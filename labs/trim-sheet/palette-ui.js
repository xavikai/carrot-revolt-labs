// Game Texturing Techniques: the editors of the palette and gradient steps. Same interface as hotspot-ui.js.
import * as P from './palette.js?v=1';
import { t, tr } from '../../i18n.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const PAL_CAMS = { palpick: [[1.6, 1.7, 3.9], [-1.15, 0.7, -0.1]], palclean: [[1.6, 1.7, 3.9], [-1.15, 0.7, -0.1]], gradplace: [[1.6, 1.7, 3.9], [-1.15, 0.7, -0.1]], gradtheme: [[3.6, 3.9, 6.6], [0, 0.25, 0]], gradmaps: [[2.6, 2.3, 5.4], [0.05, 0.35, 0]] };
const SCENES = new Set(Object.keys(PAL_CAMS));

export function createPaletteUI(A) {
  const { THREE, S, ctx, V, toScr } = A;
  const ui = { sel: 'plaster', cell: null, drag: null, meshes: [], col: 4 };
  const st = () => S.st, is = k => st().scene === k, owns = () => SCENES.has(st().scene);

  // ─── The texture ───
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function gradientCanvas(ramps) { const c = canvas(64, 64), g = c.getContext('2d'); ramps.forEach(([a, b], i) => { for (let y = 0; y < 64; y++) { g.fillStyle = P.mixHex(a, b, y / 63); g.fillRect(i * 8, y, 8, 1); } }); return c; }
  function paletteCanvas(ramps, cell = 8) { const c = canvas(P.COLS * cell, P.ROWS * cell), g = c.getContext('2d'); ramps.forEach(([a, b], i) => { for (let r = 0; r < P.ROWS; r++) { g.fillStyle = P.mixHex(a, b, r / (P.ROWS - 1)); g.fillRect(i * cell, r * cell, cell, cell); } }); return c; }
  // Block compression, simplified: every 4 × 4 block keeps two colours and two mixes of them.
  function compress(c) {
    const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data, lum = i => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    for (let by = 0; by < c.height; by += 4) for (let bx = 0; bx < c.width; bx += 4) {
      const ids = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) ids.push(((by + y) * c.width + bx + x) * 4);
      const s = [...ids].sort((a, b) => lum(a) - lum(b)), lo = [...d.slice(s[0], s[0] + 3)], hi = [...d.slice(s[15], s[15] + 3)], l0 = lum(s[0]), l1 = lum(s[15]);
      const k = ids.map(i => l1 - l0 < 1 ? 0 : Math.round((lum(i) - l0) / (l1 - l0) * 3) / 3); ids.forEach((i, n) => { for (let q = 0; q < 3; q++) d[i + q] = lo[q] + (hi[q] - lo[q]) * k[n]; });
    }
    g.putImageData(im, 0, 0); return c;
  }
  const isGrad = () => st().scene.startsWith('grad');
  function image() { const s = st(), r = P.rampsOf(s); if (isGrad()) return gradientCanvas(r); if (is('palclean')) { const c = paletteCanvas(r, s.cell); return s.compress ? compress(c) : c; } return paletteCanvas(r); }
  function tex(c, { nearest = false, color = true } = {}) { const x = A.texture(c, color); x.generateMipmaps = false; x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping; x.minFilter = x.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter; A.disposables.push(x); return x; }

  // ─── Meshes: one per kind, all with the same material ───
  function kindMesh(parts, material, uvOf) {
    const pos = [], nor = [], uv = [];
    for (const p of parts) {
      const xs = p.polys.flat().map(q => q[0] + q[2]), x0 = Math.min(...xs), w = Math.max(...xs) - x0 || 1, h = p.y1 - p.y0 || 1;
      for (const poly of p.polys) { const n = P.normal(poly), q = poly.map(v => uvOf(p.kind, (v[0] + v[2] - x0) / w, h < 0.01 ? 0.8 : (v[1] - p.y0) / h)); for (let i = 1; i < poly.length - 1; i++) for (const k of [0, i, i + 1]) { pos.push(...poly[k]); nor.push(...n); uv.push(...q[k]); } }
    }
    const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z));
    const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
  }
  const byKind = parts => Object.entries(Object.groupBy ? Object.groupBy(parts, p => p.kind) : parts.reduce((o, p) => ((o[p.kind] ??= []).push(p), o), {}));
  function uvNow(kind, x, y) { const s = st(); if (isGrad()) return P.gradUV(s.grads[kind], x, y); return P.cellUV(s.pal[kind] || [0, 0], x, y, is('palclean') ? (s.fillCell ? 1 : 0) : 0.5); }
  function build() {
    const s = st(); A.grid.visible = false; ui.meshes = [];
    if (is('gradmaps')) A.light(0.9, 0.6); else if (is('gradtheme') && s.theme === 'night') A.light(1.1, 0.5);
    const done = is('palpick') && P.paletteReport(s.pal).ok, parts = is('gradtheme') || is('gradmaps') || done ? P.LEVEL : P.HERO;
    const map = tex(image(), { nearest: is('palclean') && s.filter === 'point' });
    const common = { map }; let mat;
    if (is('gradmaps')) mat = new THREE.MeshStandardMaterial({ ...common, ...maps(), metalness: 1, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.95 });
    else mat = s.unlit && isGrad() ? new THREE.MeshBasicMaterial(common) : new THREE.MeshStandardMaterial({ ...common, roughness: 0.9 });
    const clay = new THREE.MeshStandardMaterial({ color: 0x9a9da2, roughness: 0.9 }); A.disposables.push(mat, clay);
    const uv = done ? (k, x, y) => P.cellUV({ ...P.goodPalette(), ...s.pal }[k], x, y, 0.5) : uvNow;
    for (const [kind, list] of byKind(parts)) { const m = kindMesh(list, is('palpick') && !done && !s.pal[kind] ? clay : mat, uv); m.userData.kind = kind; ui.meshes.push(m); A.world.add(m); }
    if ((is('palpick') && !done) || is('gradplace')) for (const m of [...ui.meshes]) if (m.userData.kind === ui.sel) { const k = new THREE.Mesh(m.geometry, A.hoverMat); k.userData.shared = true; if (is('palpick') && !s.pal[ui.sel]) A.world.add(k); }
  }
  function maps() {
    const orm = canvas(8, 1), em = canvas(8, 1), a = orm.getContext('2d'), b = em.getContext('2d'), ramps = P.rampsOf(st());
    st().maps.forEach((q, c) => { a.fillStyle = `rgb(255,${Math.round(q.r * 255)},${q.m ? 255 : 0})`; a.fillRect(c, 0, 1, 1); b.fillStyle = q.e ? P.mixHex(...ramps[c], 0.6) : '#000'; b.fillRect(c, 0, 1, 1); });
    const o = tex(orm, { nearest: true, color: false }); return { metalnessMap: o, roughnessMap: o, emissiveMap: tex(em, { nearest: true }) };
  }
  // Props for the last courtyard: trees and barrels with the day palette.
  function props() {
    const map = tex(gradientCanvas(P.THEMES.day.ramps)), mat = new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), G = P.goodGradients(); A.disposables.push(mat);
    return ['tree1', 'tree2', 'barrel1', 'barrel2'].map(id => kindMesh(P.LEVEL.filter(p => p.asset === id), mat, (k, x, y) => P.gradUV(G[k], x, y)));
  }
  const sample = () => gradientCanvas(P.THEMES.day.ramps);

  // ─── Left editor ───
  function label(text, x, y, col = '#e8e8e8', center = false) { ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.textBaseline = 'middle'; const w = ctx.measureText(text).width, x0 = center ? x - w / 2 : x; ctx.fillStyle = 'rgba(15,15,15,.78)'; ctx.fillRect(x0 - 4, y - 8, w + 8, 16); ctx.fillStyle = col; ctx.fillText(text, x0, y); }
  const fitName = (name, w) => { ctx.font = '12px Inter, Segoe UI, sans-serif'; let s = name; while (ctx.measureText(s).width > w - 8 && s.length > 3) s = s.slice(0, -2) + '…'; return s; };
  function island(kind, uv, col) {
    ctx.strokeStyle = col; ctx.beginPath();
    for (const p of P.HERO.filter(q => q.kind === kind).slice(0, 2)) { const xs = p.polys.flat().map(q => q[0] + q[2]), x0 = Math.min(...xs), w = Math.max(...xs) - x0 || 1, h = p.y1 - p.y0; for (const poly of p.polys) poly.forEach((v, i) => { const [x, y] = toScr(...uv(kind, (v[0] + v[2] - x0) / w, (v[1] - p.y0) / h)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); if (i === poly.length - 1) ctx.closePath(); }); }
    ctx.stroke();
  }
  function draw() {
    const s = st(), [x, y] = toScr(0, 1), cw = V.sc / P.COLS;
    ctx.imageSmoothingEnabled = is('palclean') ? s.filter === 'linear' : isGrad(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(image(), x, y, V.sc, V.sc); ctx.imageSmoothingEnabled = true;
    P.FAMILIES.forEach((n, i) => { if (y > 22) label(fitName(t(n), cw), x + cw * (i + 0.5), y - 12, (is('gradtheme') || is('gradmaps')) && i === ui.col ? '#ffcf8a' : '#ddd', true); });
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); for (let i = 0; i <= P.COLS; i++) { ctx.moveTo(x + i * cw, y); ctx.lineTo(x + i * cw, y + V.sc); if (!isGrad()) { ctx.moveTo(x, y + i * cw); ctx.lineTo(x + V.sc, y + i * cw); } } ctx.stroke();
    if (is('palpick')) {
      if (ui.cell) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x + ui.cell[0] * cw + 1, y + ui.cell[1] * cw + 1, cw - 2, cw - 2); ctx.lineWidth = 1; }
      for (const k of P.HERO_KINDS) if (s.pal[k]) { island(k, uvNow, k === ui.sel ? '#ffa629' : '#fff'); if (k === ui.sel) { const [c, r] = s.pal[k]; ctx.lineWidth = 3; ctx.strokeStyle = '#ffa629'; ctx.strokeRect(x + c * cw + 1.5, y + r * cw + 1.5, cw - 3, cw - 3); ctx.lineWidth = 1; } }
    }
    if (is('palclean')) for (const k of P.HERO_KINDS) { if (s.fillCell) island(k, uvNow, '#fff'); else { const [a, b] = toScr(...P.cellUV(s.pal[k])); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.arc(a, b, 4, 0, 7); ctx.fill(); ctx.stroke(); } }
    if (is('gradplace')) for (const k of [...P.GRAD_KINDS.filter(q => q !== ui.sel), ui.sel]) {
      const g = s.grads[k]; if (!P.GRAD_KINDS.includes(k)) continue; const on = k === ui.sel, col = on ? '#ffa629' : '#fff', [bx, top] = toScr(g.c / P.COLS, g.b), [, base] = toScr(0, g.a);
      ctx.lineWidth = on ? 1.6 : 1; island(k, uvNow, col); ctx.lineWidth = 1;
      if (on) { ctx.strokeStyle = col; ctx.setLineDash([4, 3]); ctx.strokeRect(bx + 3, Math.min(top, base), cw - 6, Math.abs(top - base)); ctx.setLineDash([]); for (const q of [top, base]) { ctx.fillStyle = '#ffa629'; ctx.fillRect(bx + cw / 2 - 11, q - 4, 22, 8); } }
      const up = top < base ? -1 : 1, close = Math.abs(top - base) < 34; label(t('top'), bx + cw / 2, top + up * 14, col, true); if (!close || on) label(t('base'), bx + cw / 2, base - up * 14, col, true);
    }
    if (is('gradtheme') || is('gradmaps')) { ctx.strokeStyle = '#ffa629'; ctx.lineWidth = 3; ctx.strokeRect(x + ui.col * cw + 1.5, y + 1.5, cw - 3, V.sc - 3); ctx.lineWidth = 1; }
  }

  // ─── Pointer ───
  const cellAt = (u, v) => u < 0 || u >= 1 || v < 0 || v >= 1 ? null : [Math.floor(u * P.COLS), Math.floor((1 - v) * P.ROWS)];
  const NEXT = () => P.HERO_KINDS.find(k => !st().pal[k]) || ui.sel, clamp = v => Math.max(0.02, Math.min(0.98, v)), round = v => Math.round(v * 100) / 100;
  function down(e, u, v) {
    const c = cellAt(u, v); if (!c) return; const s = st();
    if (is('palpick')) { const k = ui.sel, ok = c[0] === P.colOf(k); A.commit(q => { q.pal[k] = c; }); A.msg(ok ? tr('✓ {p}: on the {f} column.', { p: t(P.KIND_NAME[k]), f: t(P.FAMILIES[c[0]]) }) : tr('{p} should not look like {f}: try another column.', { p: t(P.KIND_NAME[k]), f: t(P.FAMILIES[c[0]]) }), !ok); if (ok) { ui.sel = NEXT(); refresh(); if (P.paletteReport(st().pal).ok) A.frame('gradtheme'); } return; }
    if (is('gradtheme') || is('gradmaps')) { ui.col = c[0]; A.renderProps(); A.redrawUV(); return; }
    if (is('gradplace')) {
      const near = (a, b) => Math.abs(a - b) * V.sc < 11, g = s.grads[ui.sel], mine = c[0] === g.c;
      let mode = mine && near(v, g.b) ? 'b' : mine && near(v, g.a) ? 'a' : null;
      if (!mode) { const hit = [ui.sel, ...P.GRAD_KINDS].find(k => { const q = s.grads[k]; return q.c === c[0] && v > Math.min(q.a, q.b) - 0.03 && v < Math.max(q.a, q.b) + 0.03; }); if (!hit) return; ui.sel = hit; mode = 'move'; }
      ui.drag = { mode, u, v, from: { ...s.grads[ui.sel] }, before: JSON.stringify(s) }; A.renderProps(); A.redrawUV();
    }
  }
  function move(e, u, v) {
    if (is('palpick')) { const c = cellAt(u, v); if (String(c) !== String(ui.cell)) { ui.cell = c; A.redrawUV(); } return; }
    const d = ui.drag; if (!d) return; const g = st().grads[ui.sel];
    if (d.mode === 'move') { let dv = v - d.v; const lo = Math.min(d.from.a, d.from.b), hi = Math.max(d.from.a, d.from.b); dv = Math.max(0.02 - lo, Math.min(0.98 - hi, dv)); g.a = round(d.from.a + dv); g.b = round(d.from.b + dv); g.c = Math.max(0, Math.min(P.COLS - 1, Math.floor(u * P.COLS))); } else g[d.mode] = round(clamp(v));
    A.build(); A.redrawUV();
  }
  function up() { const d = ui.drag; if (!d) return; ui.drag = null; if (JSON.stringify(st()) !== d.before) A.commit(() => {}, d.before); }
  function leave() { ui.cell = null; A.redrawUV(); }
  function pick(ray) {
    const hit = ray.intersectObjects(ui.meshes)[0]; if (!hit) return; const k = hit.object.userData.kind;
    if (is('palpick')) ui.sel = k; else if (is('gradplace')) { if (!P.GRAD_KINDS.includes(k)) { A.msg('This part is already right. Work on the walls, the roof and the leaves.'); return; } ui.sel = k; } else if (is('gradtheme') || is('gradmaps')) ui.col = P.colOf(k); else return;
    refresh();
  }
  function refresh() { A.build(); A.renderProps(); A.redrawUV(); }
  function flip() { if (is('gradplace')) A.commit(q => { const g = q.grads[ui.sel]; [g.a, g.b] = [g.b, g.a]; }); }
  function key(e) { if (owns() && is('gradplace') && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'f') { flip(); return true; } return false; }

  // ─── Side panel ───
  const press = (sp, v, on, text) => `<button type="button" data-hs="${sp}" data-v="${v}" aria-pressed="${!!on}">${text}</button>`;
  const panel = (title, body, small = '') => `<div class="panel"><h4>${esc(t(title))}${small ? `<small>${small}</small>` : ''}</h4>${body}</div>`;
  const note = text => `<p class="sb-empty">${esc(t(text))}</p>`;
  const kb = b => b >= 1024 * 1024 ? `${(b / 1048576).toFixed(0)} MB` : b >= 1024 ? `${(b / 1024).toFixed(0)} KB` : `${b} B`;
  function side() {
    const s = st(), R = A.statRow, yes = (n, ok) => R(n, ok ? '✓' : '✗', ok ? 'good' : 'bad');
    if (is('palpick')) {
      const r = P.paletteReport(s.pal);
      return panel('Parts', `<div class="tool-grid one pal-parts">${P.HERO_KINDS.map(k => press('part', k, k === ui.sel, `${esc(t(P.KIND_NAME[k]))}<span class="pal-chip"${s.pal[k] ? ` style="background:${P.mixHex(...P.rampsOf(s)[s.pal[k][0]], s.pal[k][1] / 7)}"` : ''}></span>`)).join('')}</div>${R('Right family', `${r.right.length} / ${P.HERO_KINDS.length}`, r.ok ? 'good' : 'bad')}`)
        + panel('The texture', `${R('Colours', '64')}${R('Size', '64 × 64 px')}${R('Materials', '1')}${note(r.ok ? 'The rest of the level was already on the same palette: now everything shares one material.' : 'Select a part here or in the 3D view, then click a colour. The whole island goes into that cell.')}`);
    }
    if (is('palclean')) {
      const r = P.bleedReport({ cell: s.cell, filter: s.filter, compress: s.compress, fill: s.fillCell }), row = (n, body) => `<p class="pal-label">${esc(t(n))}</p><div class="seg">${body}</div>`;
      return panel('Import settings', row('Pixels per colour', [1, 4, 8, 32].map(v => press('cell', v, s.cell === v, `${v} px`)).join('')) + row('Filter', press('filter', 'linear', s.filter === 'linear', 'Bilinear') + press('filter', 'point', s.filter === 'point', 'Point')) + row('Compression', press('compress', 1, s.compress, esc(t('On'))) + press('compress', 0, !s.compress, esc(t('None')))))
        + panel('UV islands', `<div class="seg">${press('fillcell', 1, s.fillCell, esc(t('Fill the cell')))}${press('fillcell', 0, !s.fillCell, esc(t('A point')))}</div>`)
        + panel('Result', `${R('Texture', `${r.side} × ${r.side} px`, r.small ? 'good' : 'bad')}${R('Memory', kb(r.bytes))}${yes('No neighbour colours at the edges', !r.edge)}${yes('Right colours after compression', !r.blocks)}${yes('64 px or less', r.small)}`);
    }
    if (is('gradplace')) {
      const r = P.gradReport(s.grads);
      return panel('Islands', `<div class="tool-grid one">${P.GRAD_KINDS.map(k => press('part', k, k === ui.sel, esc(t(P.KIND_NAME[k])))).join('')}</div>`)
        + panel(P.KIND_NAME[ui.sel], (() => { const q = P.gradOne(ui.sel, s.grads[ui.sel]); return `${yes('Right colour column', q.column)}${yes('Light above, dark below', q.up)}${yes('Uses half of the gradient or more', q.range)}<div class="tool-grid one"><button type="button" data-hs="flip">${esc(t('Turn upside down'))} <kbd>F</kbd></button></div>`; })())
        + panel('View', `<div class="seg">${press('unlit', 0, !s.unlit, 'Lit')}${press('unlit', 1, s.unlit, 'Unlit')}</div>${R('Islands ready', `${r.rows.filter(q => q.column && q.up && q.range).length} / 3`, r.ok ? 'good' : 'bad')}${note('Unlit shows only the texture: all the light you see is painted in the gradient.')}`);
    }
    if (is('gradtheme')) {
      const r = P.themeReport(s), [a, b] = P.rampsOf(s)[ui.col], n = P.ASSETS.length;
      return panel('Texture of the level', `<div class="seg pal-two">${Object.entries(P.THEMES).map(([k, q]) => press('theme', k, s.theme === k, esc(t(q.name)))).join('')}</div>${R('Textures seen', `${Math.min(3, r.seen)} / 3`, r.seen >= 3 ? 'good' : 'bad')}`)
        + panel('Edit a gradient', `<div class="pal-edit"><label>${esc(t('Light colour'))}<input type="color" data-hs="ramp" data-v="0" value="${a}"></label><label>${esc(t('Dark colour'))}<input type="color" data-hs="ramp" data-v="1" value="${b}"></label></div>${yes('A gradient changed', r.edited)}${note('Click a column of the texture, or a part of the level, to choose the gradient.')}`, esc(t(P.FAMILIES[ui.col])))
        + panel('Cost', `${R('Assets', String(n))}${R('Materials', '1', 'good')}${R('Texture', `64 × 64 · ${kb(64 * 64 * 4)}`, 'good')}${R('With a unique 1K texture each', kb(n * 1024 * 1024))}`);
    }
    if (is('gradmaps')) {
      const r = P.mapsReport(s.maps), q = s.maps[ui.col], chk = (k, n) => `<label class="bl-check"><input type="checkbox" data-hs="map" data-v="${k}"${q[k] ? ' checked' : ''}> <span>${n}</span></label>`;
      return `<div class="panel bl"><h4>${esc(t(P.FAMILIES[ui.col]))}<small>${esc(t('column'))} ${ui.col + 1}</small></h4>${chk('m', 'Metallic')}<label class="bl-row"><span data-no-i18n>Roughness</span><input type="range" data-hs="rough" min="0" max="100" step="5" value="${Math.round(q.r * 100)}"><em>${q.r.toFixed(2)}</em></label>${chk('e', 'Emission')}</div>`
        + panel('Columns', `<table class="hp-table"><tr><th></th><th>M</th><th>R</th><th>E</th></tr>${s.maps.map((m, c) => `<tr class="${c === ui.col ? 'pal-on' : ''}"><td>${esc(t(P.FAMILIES[c]))}</td><td>${m.m ? '1' : '0'}</td><td>${m.r.toFixed(2)}</td><td>${m.e ? '1' : '0'}</td></tr>`).join('')}</table>`)
        + panel('Result', `${yes('Only the metal is metallic, and it shines', r.metal)}${yes('The water is smooth', r.water)}${yes('Only the windows and the lamp glow', r.glow)}${yes('The rest stays matte', r.matte)}`);
    }
    return '';
  }
  function action(k, v, el) {
    const C = A.commit;
    ({
      part: () => { ui.sel = v; refresh(); }, cell: () => C(q => { q.cell = +v; }), filter: () => C(q => { q.filter = v; }), compress: () => C(q => { q.compress = v === '1'; }), fillcell: () => C(q => { q.fillCell = v === '1'; }), flip,
      unlit: () => C(q => { q.unlit = v === '1'; }), theme: () => C(q => { q.theme = v; q.seen[v] = 1; }), map: () => C(q => { q.maps[ui.col][v] = el.checked; }),
      ramp: () => C(q => { const e = (q.edits[q.theme] ??= {}); e[ui.col] = [...P.rampsOf(q)[ui.col]]; e[ui.col][+v] = el.value; }),
    })[k]?.();
  }
  let before = null, timer = 0;
  function slide(el) {
    if (el.dataset.hs !== 'rough') return; before ??= JSON.stringify(st()); const v = +el.value / 100; st().maps[ui.col].r = v; el.nextElementSibling.textContent = v.toFixed(2);
    clearTimeout(timer); const owner = st(); timer = setTimeout(() => { const b = before; before = null; if (st() === owner) A.commit(() => {}, b); }, 140);
  }
  function enter() { ui.sel = 'plaster'; ui.cell = null; ui.drag = null; ui.col = is('gradmaps') ? 0 : 4; before = null; clearTimeout(timer); }
  const KEYS = { palpick: [['LMB', 'Choose a colour']], palclean: [], gradplace: [['LMB', 'Move · stretch'], ['F', 'Turn upside down']], gradtheme: [['LMB', 'Choose a gradient']], gradmaps: [['LMB', 'Choose a column']] };
  const keys = () => [...KEYS[st().scene], ['MMB', 'Orbit'], ['Ctrl Z', 'Undo']].map(([k, n]) => `<span>${k.split(' ').map(x => `<kbd>${x}</kbd>`).join('')}${esc(t(n))}</span>`).join('');
  return { ui, owns, build, draw, panel: side, action, slide, down, move, up, leave, pick, key, enter, changed: () => {}, hoverCase: () => {}, keys, name: () => isGrad() ? 'Gradient texture' : 'Palette texture', props, sample };
}
