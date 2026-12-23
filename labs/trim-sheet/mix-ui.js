// Game Texturing Techniques: the editors of the "Mix in the engine" steps. Same interface as hotspot-ui.js.
import * as M from './mix.js?v=1';
import { noise, pits, hash, sstep } from './paint.js?v=4';
import { t, tr } from '../../i18n.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const MIX_CAMS = { mixmask: [[1.5, 1.35, 2.5], [0, 0.5, 0]], mixinst: [[1, 1.9, 6.1], [0, 0.45, 0]], mixdetail: [[0, 1, 1.35], [0, 1, 0]], mixpaint: [[0.4, 1.15, 5.6], [0, 0.75, 0]], mixblend: [[0.35, 0.85, 3.4], [0, 0.65, 0]], mixtri: [[1.5, 1.6, 5.3], [0.2, 0.55, 0]], mixdecal: [[-1.9, 1.3, 5.7], [0, 0.9, 0]], mixbolts: [[1.1, 1.35, 3], [0, 0.95, 0]] };
const SCENES = new Set(Object.keys(MIX_CAMS));
const N = 512;

export function createMixUI(A) {
  const { THREE, S, ctx, V, toScr } = A;
  const ui = { ch: 'rgb', inst: 0, erase: false, painting: false, before: null, kind: 'leak', sel: 0, meshes: [], brush: null, hover: null };
  const st = () => S.st, is = k => st().scene === k, owns = () => SCENES.has(st().scene);
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const make = (w, h, f) => { const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const v = f(x, y, y * w + x); d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = v[3] ?? 255; } g.putImageData(im, 0, 0); return c; };
  const normalOf = (H, w, h, k) => make(w, h, (x, y) => { const gx = (H[y * w + Math.min(w - 1, x + 1)] - H[y * w + Math.max(0, x - 1)]) * k, gy = (H[Math.min(h - 1, y + 1) * w + x] - H[Math.max(0, y - 1) * w + x]) * k, l = Math.hypot(gx, gy, 1); return [(-gx / l * 0.5 + 0.5) * 255, (gy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; });
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const once = f => { let v; return () => v ??= f(); };
  const tex = (c, color = true) => { const x = A.texture(c, color); A.disposables.push(x); return x; };
  const std = o => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, ...o }); A.disposables.push(m); return m; };
  const put = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; A.world.add(o); return o; };

  // ─── The metal crate and its mask ───
  const crate = once(() => {
    const H = new Float32Array(N * N), R = new Float32Array(N * N), G = new Float32Array(N * N), B = new Float32Array(N * N), T = new Float32Array(N * N);
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const e = Math.min(x, y, N - 1 - x, N - 1 - y), n1 = noise(x * 2, y * 2, 64, 201), n2 = noise(x * 2, y * 2, 16, 202), n3 = noise(x * 2, y * 2, 4, 203), frame = 62, d = Math.abs((x - y)) / 1.414, brace = e > frame ? 1 - sstep(24, 29, d) : 0;
      const inner = sstep(frame, frame + 7, e), h = Math.max(1 - inner, brace) * 0.8 + 0.2 * sstep(0, 9, e) * (1 - inner);
      H[i] = h + 0.02 * n3;
      const edge = Math.max(1 - sstep(3, 17, e), (1 - sstep(2, 11, Math.abs(e - frame + 3))) * 0.9, e > frame ? 1 - sstep(2, 10, Math.abs(d - 24)) : 0);
      R[i] = sstep(0.42, 0.62, edge * 0.62 + 0.42 * n1 * (0.4 + 0.6 * edge) + 0.16 * n2);
      const hollow = inner * (1 - brace) * Math.max(1 - sstep(4, 46, e - frame), brace ? 0 : 1 - sstep(27, 60, d));
      G[i] = M.clamp(hollow * (0.55 + 0.6 * n1) + sstep(0.55, 1, y / N) * 0.75 * (0.5 + 0.7 * n1) + 0.12 * n2);
      B[i] = sstep(0.24, 0.3, n1 * 0.7 + n2 * 0.3 + 0.03); T[i] = 0.82 + 0.18 * n1 + 0.12 * (n3 - 0.5) + 0.06 * (noise(x * 2, y * 0.25, 4, 204) - 0.5);
    }
    return { H, R, G, B, T, normal: normalOf(H, N, N, 2.2), mask: make(N, N, (x, y, i) => [R[i] * 255, G[i] * 255, B[i] * 255]), base: make(N, N, (x, y, i) => { const k = T[i]; return [150 * k, 154 * k, 160 * k]; }) };
  });
  // One crate: base metal, then paint, dirt and worn edges, each one where its mask channel says.
  function crateColor(wires, o) {
    const C = crate(), src = { r: C.R, g: C.G, b: C.B }, ch = e => { const k = 'rgb'.split('').filter(c => wires[c] === e).map(c => src[c]); return k.length ? i => Math.max(...k.map(a => a[i])) : () => 0; };
    const paint = ch('paint'), dirt = ch('dirt'), wear = ch('wear'), col = rgb(o.color);
    const c = make(N, N, (x, y, i) => {
      const k = C.T[i], metal = [172 * k, 175 * k, 180 * k]; let v = mix(metal, [col[0] * k, col[1] * k, col[2] * k], paint(i));
      const w = M.smooth(1 - o.wear * 1.15, 1.12 - o.wear * 1.1, wear(i)); v = mix(v, [196 * k, 198 * k, 200 * k], w);
      return mix(v, [58, 44, 31], Math.min(0.92, dirt(i) * o.dirt * 1.25));
    });
    const rm = make(N, N, (x, y, i) => { const w = M.smooth(1 - o.wear * 1.15, 1.12 - o.wear * 1.1, wear(i)), bare = Math.max(1 - paint(i), w), d = dirt(i) * o.dirt; return [255, 255 * M.clamp(0.5 + 0.4 * d - 0.12 * w), 255 * M.clamp(bare * 0.75 * (1 - d))]; });
    return { color: c, rm };
  }
  const crateMat = (wires, o) => { const c = crateColor(wires, o), r = tex(c.rm, false); return std({ map: tex(c.color), normalMap: tex(crate().normal, false), roughnessMap: r, metalnessMap: r, roughness: 1, metalness: 1 }); };

  // ─── The stone wall: heights and colours of 3 × 1.5 m, and the moss ───
  const WW = 768, WH = 384;
  const wall = once(() => {
    const H = new Float32Array(WW * WH), HM = new Float32Array(WW * WH), S1 = [], S2 = [], bw = 128, bh = 64;
    for (let y = 0, i = 0; y < WH; y++) for (let x = 0; x < WW; x++, i++) {
      const row = Math.floor(y / bh), sx = x + (row % 2) * bw / 2, col = Math.floor(sx / bw), lx = sx - col * bw, ly = y - row * bh, e = Math.min(lx, bw - lx, ly, bh - ly) + (noise(x, y, 16, 211) - 0.5) * 7, n = noise(x, y, 64, 212), g = noise(x, y, 4, 213), p = pits(x, y, 32, 214, 0.3);
      H[i] = M.clamp(sstep(1, 11, e) * (0.62 + 0.3 * n + 0.1 * g) - 0.25 * p); const k = (0.62 + 0.38 * sstep(1, 9, e)) * (0.86 + 0.22 * hash(col, row, 215)) * (0.9 + 0.14 * n + 0.12 * (g - 0.5)) * (1 - 0.3 * p);
      S1.push([188 * k, 170 * k, 140 * k]); const m = noise(x, y, 16, 216), f = noise(x, y, 4, 217), f2 = noise(x, y, 2, 219), c = noise(x, y, 64, 218), q = 0.42 + 0.36 * m + 0.26 * f + 0.2 * f2; HM[i] = 0.5 + 0.4 * m + 0.22 * f; S2.push([(84 + 44 * c) * q, (120 + 22 * c) * q, (44 + 8 * c) * q]);
    }
    return { H, HM, S1, S2, height: make(WW, WH, (x, y, i) => { const v = H[i] * 255; return [v, v, v]; }) };
  });
  const bareWall = once(() => ({ color: make(WW, WH, (x, y, i) => wall().S1[i]), normal: normalOf(wall().H, WW, WH, 2.4) }));
  function wallMaps(paint, d, o) {
    const W = wall(), h2 = new Float32Array(WW * WH);
    // The grid of vertices, as numbers, read once: this runs again on every stroke.
    const [n, m] = M.GRIDS[d], P = Float32Array.from(paint, c => parseInt(c, 16) / 15);
    const color = make(WW, WH, (x, y, i) => {
      const fx = x / WW * n, fy = (1 - y / WH) * m, a = Math.min(n - 1, fx | 0), b = Math.min(m - 1, fy | 0), u = fx - a, v = fy - b, q = b * (n + 1) + a, r = q + n + 1;
      const w = (P[q] * (1 - u) + P[q + 1] * u) * (1 - v) + (P[r] * (1 - u) + P[r + 1] * u) * v; if (w === 0) { h2[i] = W.H[i]; return W.S1[i]; }
      const k = M.blend(w, W.H[i], o); h2[i] = W.H[i] * (1 - k) + W.HM[i] * k; return mix(W.S1[i], W.S2[i], k);
    });
    return { color, normal: normalOf(h2, WW, WH, 2.4) };
  }

  // ─── Detail: a close view of 1 m of stone ───
  const detailBase = once(() => { const n = M.BASE_TD, a = make(n, n, (x, y) => { const k = 0.8 + 0.22 * noise(x * 8, y * 8, 256, 221) + 0.12 * (noise(x * 8, y * 8, 64, 222) - 0.5) - 0.25 * pits(x * 8, y * 8, 128, 223, 0.35), v = noise(x * 8, y * 8, 512, 224); return [(196 - 24 * v) * k, (178 - 26 * v) * k, (148 - 20 * v) * k]; }); return a; });
  const detailTile = once(() => { const n = M.DETAIL_PX, per = (x, y, c, s) => noise(x * 1024 / n, y * 1024 / n, c, s), blendY = (f, x, y) => { const k = sstep(0, 40, Math.min(y, n - 1 - y)); return f(x, (y + n / 2) % n) * (1 - k) + f(x, y) * k; }; const f = (x, y) => 0.5 + 0.5 * (per(x, y, 32, 231) - 0.5) + 0.55 * (per(x, y, 16, 232) - 0.5) + 0.4 * (per(x, y, 8, 233) - 0.5) - 0.35 * pits(x * 4, y * 4, 128, 234, 0.4); const H = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = M.clamp(blendY(f, x, y)); return { H, img: make(n, n, (x, y, i) => { const v = H[i] * 255; return [v, v, v]; }) }; });
  function detailMaps(o) {
    const n = 1024, b = canvas(n), g = b.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(detailBase(), 0, 0, n, n); const B = g.getImageData(0, 0, n, n).data, D = detailTile(), k = M.DETAIL_PX, H = new Float32Array(n * n);
    const color = make(n, n, (x, y, i) => { const d = D.H[Math.floor(y * o.tiling * k / n) % k * k + Math.floor(x * o.tiling * k / n) % k], m = 1 + (d - 0.5) * 1.5 * o.strength, j = i * 4; H[i] = d * o.strength; return [B[j] * m, B[j + 1] * m, B[j + 2] * m]; });
    return { color, normal: normalOf(H, n, n, 1.6) };
  }

  // A rock that repeats in U and V: layers and cracks, so that any stretching shows.
  const rockTile = once(() => { const n = M.TILE_PX, f = (x, y) => { const w = 40 * (noise(x, y, 128, 291) - 0.5), a = noise(x, y, 64, 292), b = noise(x, y, 16, 293), g = noise(x, y, 4, 294), crack = 1 - sstep(0.02, 0.09, Math.abs(noise(x + w, y + w, 128, 295) - 0.5)), c2 = 1 - sstep(0.015, 0.06, Math.abs(noise(x - w, y, 64, 296) - 0.5)); return [0.72 + 0.25 * a + 0.22 * (b - 0.5) + 0.16 * (g - 0.5) - 0.42 * crack - 0.2 * c2, noise(x, y, 256, 297)]; }; return make(n, n, (x, y) => { const k = sstep(0, 150, Math.min(y, n - 1 - y)), p = f(x, y), q = k < 1 ? f(x, (y + n / 2) % n) : p, v = q[0] + (p[0] - q[0]) * k, h = q[1] + (p[1] - q[1]) * k; return [(188 - 20 * h) * v, (170 - 6 * h) * v, (140 + 22 * h) * v]; }); });

  // ─── Decal images ───
  const decalImg = once(() => {
    const o = {}, n = 256, art = (k, f) => { const c = canvas(n), g = c.getContext('2d'); f(g, c); o[k] = c; };
    art('leak', (g, c) => { const im = make(n, n, (x, y) => { const s = noise(x * 4, y * 0.35, 64, 241) * 0.7 + noise(x * 4, y * 0.5, 16, 242) * 0.3, a = sstep(0.42, 0.72, s) * sstep(0, 0.08, y / n) * (1 - sstep(0.35, 1, y / n)) * sstep(0, 0.2, Math.min(x, n - x) / n); return [92, 52, 24, a * 235]; }); g.drawImage(im, 0, 0); g.fillStyle = 'rgba(60,34,18,.9)'; g.fillRect(40, 8, n - 80, 7); });
    art('carrot', g => { g.lineCap = g.lineJoin = 'round'; g.translate(n / 2, n / 2 + 8); g.rotate(0.35); g.strokeStyle = '#2d9a4b'; g.lineWidth = 15; for (const a of [-0.55, 0, 0.55]) { g.beginPath(); g.moveTo(0, -48); g.quadraticCurveTo(a * 40, -80, a * 85, -104); g.stroke(); } g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(-42, -46); g.quadraticCurveTo(0, -66, 42, -46); g.quadraticCurveTo(34, 40, 0, 104); g.quadraticCurveTo(-34, 40, -42, -46); g.fill(); g.strokeStyle = '#1d1a18'; g.lineWidth = 7; g.stroke(); g.beginPath(); g.moveTo(-34, -14); g.lineTo(-6, -8); g.moveTo(32, 16); g.lineTo(8, 22); g.moveTo(-22, 44); g.lineTo(0, 48); g.stroke(); });
    art('crack', g => { g.strokeStyle = 'rgba(24,18,14,.95)'; g.lineCap = 'round'; const go = (x, y, a, w, l, s) => { for (let i = 0; i < l; i++) { const nx = x + Math.cos(a) * 13, ny = y + Math.sin(a) * 13; g.lineWidth = Math.max(0.8, w * (1 - i / l)); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (hash(i, s, 251) - 0.5) * 1.3; if (i % 4 === 2 && w > 2) go(x, y, a + (hash(i, s, 252) > 0.5 ? 0.9 : -0.9), w * 0.5, Math.floor(l * 0.45), s + i + 1); } }; go(26, 60, 0.6, 7, 17, 3); });
    art('poster', g => { g.fillStyle = '#e9d9b0'; g.fillRect(44, 14, 168, 228); g.fillStyle = '#b3382c'; g.fillRect(56, 26, 144, 34); g.fillRect(56, 206, 144, 8); g.fillRect(56, 220, 96, 8); g.fillStyle = '#2d3b4e'; g.beginPath(); g.moveTo(68, 190); g.lineTo(68, 118); for (let i = 0; i < 5; i++) { const x = 68 + i * 24; g.lineTo(x, i % 2 ? 118 : 100); g.lineTo(x + 24, i % 2 ? 118 : 100); } g.lineTo(188, 190); g.fill(); g.fillStyle = '#e9d9b0'; g.beginPath(); g.arc(128, 172, 16, Math.PI, 0); g.lineTo(144, 190); g.lineTo(112, 190); g.fill(); g.fillStyle = 'rgba(70,45,20,.18)'; for (let i = 0; i < 90; i++) g.fillRect(44 + hash(i, 1, 9) * 160, 14 + hash(i, 2, 9) * 220, 3 + hash(i, 3, 9) * 9, 2); });
    return o;
  });
  // Bolts, vent, seam and plate: relief only, with the colour the decal sheet was painted on.
  const PARTS = [['Bolt', 0, 0], ['Vent', 1, 0], ['Seam', 0, 1], ['Plate', 1, 1]];
  const boltSheet = once(() => {
    const n = 512, H = new Float32Array(n * n), Al = new Float32Array(n * n), C = new Float32Array(n * n);
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      const cx = x % 256, cy = y % 256, q = (x < 256 ? 0 : 1) + (y < 256 ? 0 : 2), dx = cx - 128, dy = cy - 128; let h = 0.5, a = 0;
      if (q === 0) { const r = Math.hypot(dx, dy), an = Math.atan2(dy, dx), hx = r * Math.cos(((an + Math.PI / 6) % (Math.PI / 3) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6); h = 0.5 + 0.18 * (1 - sstep(88, 98, r)) + 0.35 * (1 - sstep(52, 62, hx)) - 0.12 * (1 - sstep(16, 24, r)); a = 1 - sstep(98, 108, r); }
      if (q === 1) { const e = Math.min(cx - 16, 240 - cx, cy - 40, 216 - cy); a = sstep(0, 6, e); const s = (cy - 40) % 29; h = 0.5 + (e < 12 ? 0.3 * sstep(0, 8, e) : 0.3 - 0.75 * sstep(6, 11, s) * (1 - sstep(20, 28, s))); }
      if (q === 2) { const d = Math.abs(dy); a = 1 - sstep(20, 30, d); h = 0.5 - 0.5 * (1 - sstep(4, 11, d)); }
      if (q === 3) { const e = Math.min(cx - 14, 242 - cx, cy - 58, 198 - cy); a = sstep(0, 5, e); h = 0.5 + 0.3 * sstep(0, 10, e); for (const [bx, by] of [[38, 82], [218, 82], [38, 174], [218, 174]]) h += 0.25 * (1 - sstep(9, 14, Math.hypot(cx - bx, cy - by))); if (Math.abs(dy) < 13 && Math.abs(dx) < 66) h -= 0.22 * (0.5 + 0.5 * Math.sign(Math.sin(cx * 0.26))); }
      H[i] = h; Al[i] = a; C[i] = 0.75 + 0.5 * (h - 0.5);
    }
    return { normal: normalOf(H, n, n, 7), alpha: make(n, n, (x, y, i) => { const v = Al[i] * 255; return [v, v, v]; }), color: make(n, n, (x, y, i) => { const v = 205 * C[i]; return [v, v * 1.01, v * 1.03]; }) };
  });
  const panelMaps = once(() => { const n = 1024, H = new Float32Array(n * n), col = make(n, n, (x, y, i) => { const a = noise(x, y, 128, 261), b = noise(x, y, 32, 262), c = noise(x, y, 4, 263), r = sstep(0.6, 0.78, a * 0.6 + b * 0.4), k = 0.85 + 0.2 * a + 0.1 * (c - 0.5); H[i] = 0.1 * c + 0.12 * r * b; return mix([64 * k, 96 * k, 88 * k], [122 * k, 66 * k, 36 * k], r); }); return { col, normal: normalOf(H, n, n, 1.6) }; });

  // ─── 3D ───
  const facadePolys = () => { const F = M.FACADE, w = F.w / 2, a = F.px, b = F.px + F.pw, q = (p, n) => ({ p, n }); return [q([[-w, 0, 0], [a, 0, 0], [a, F.h, 0], [-w, F.h, 0]], [0, 0, 1]), q([[b, 0, 0], [w, 0, 0], [w, F.h, 0], [b, F.h, 0]], [0, 0, 1]), q([[a, 0, F.pd], [b, 0, F.pd], [b, F.h, F.pd], [a, F.h, F.pd]], [0, 0, 1]), q([[a, 0, 0], [a, 0, F.pd], [a, F.h, F.pd], [a, F.h, 0]], [-1, 0, 0]), q([[b, 0, F.pd], [b, 0, 0], [b, F.h, 0], [b, F.h, F.pd]], [1, 0, 0]), q([[a, F.h, F.pd], [b, F.h, F.pd], [b, F.h, 0], [a, F.h, 0]], [0, 1, 0])]; };
  function polyGeo(list, uvOf) { const pos = [], nor = [], uv = []; for (const { p, n } of list) for (let i = 1; i < p.length - 1; i++) for (const k of [0, i, i + 1]) { const v = p[k]; pos.push(v[0], v[1], v[2]); nor.push(...n); uv.push(...uvOf(v, n)); } const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); return g; }
  const decalMat = (map, extra = {}) => std({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra });
  function build() {
    const s = st(); ui.meshes = []; A.grid.visible = !is('mixdetail');
    if (is('mixmask')) put(new THREE.BoxGeometry(1, 1, 1), crateMat(s.wires, { color: '#b5492f', wear: 0.6, dirt: 0.6 }), 0, 0.5, 0);
    if (is('mixinst')) s.inst.forEach((o, i) => { const m = put(new THREE.BoxGeometry(0.9, 0.9, 0.9), crateMat(M.RIGHT_WIRES, o), (i - 1) * 1.2, 0.45, 0); m.rotation.y = -0.35; m.userData.i = i; ui.meshes.push(m); if (i === ui.inst) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.93, 0.93, 0.93)), new THREE.LineBasicMaterial({ color: 0xffa629 })); A.disposables.push(e.material); e.position.copy(m.position); e.rotation.copy(m.rotation); A.world.add(e); } });
    if (is('mixdetail')) { const c = detailMaps(s.detail); A.light(3, 0.3); put(new THREE.PlaneGeometry(1, 1), std({ map: tex(c.color), normalMap: tex(c.normal, false) }), 0, 1, 0); }
    if (is('mixpaint') || is('mixblend')) buildWall();
    if (is('mixtri')) buildRocks();
    if (is('mixdecal')) {
      const w = tex(bareWall().color), n = tex(bareWall().normal, false), polys = facadePolys();
      const m = put(polyGeo(polys, (v, q) => [(q[0] ? v[2] : v[0]) / 3 + 0.5, (q[1] ? v[2] : v[1]) / 1.5]), std({ map: w, normalMap: n, side: THREE.DoubleSide })); ui.meshes.push(m);
      s.decals.forEach((d, i) => {
        const parts = polys.map(({ p, n: q }) => ({ p: M.project(p, d), n: q })).filter(q => q.p.length); if (!parts.length) return;
        const o = put(polyGeo(parts, v => [v[3], v[4]]), decalMat(tex(decalImg()[d.k]))); o.castShadow = false; o.renderOrder = i + 1;
        if (i === ui.sel) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(d.s, d.s, d.d)), new THREE.LineBasicMaterial({ color: M.decalReport(d).ok ? 0xffa629 : 0xff5a40 })); A.disposables.push(e.material); e.position.set(d.x, d.y, d.z); e.rotation.z = d.r * Math.PI / 180; A.world.add(e); }
      });
    }
    if (is('mixbolts')) buildPanel(s.md);
  }
  let wallTex = null;
  function buildWall() {
    const s = st(), c = wallMaps(s.paint, s.density, s.blendOpt), g = new THREE.PlaneGeometry(M.WALL_W, M.WALL_H), [n, m] = M.GRIDS[s.density];
    wallTex = { map: tex(c.color), nrm: tex(c.normal, false) }; const o = put(g, std({ map: wallTex.map, normalMap: wallTex.nrm }), 0, M.WALL_H / 2, 0); ui.meshes = [o];
    if (is('mixpaint') && s.wire) { const w = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.PlaneGeometry(M.WALL_W, M.WALL_H, n, m)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22 })); A.disposables.push(w.material); w.position.set(0, M.WALL_H / 2, 0.004); A.world.add(w); }
  }
  // One redraw per frame, however fast the pointer moves.
  let waiting = false;
  function repaint() { if (waiting) return; waiting = true; requestAnimationFrame(() => { waiting = false; if (is('mixpaint')) repaintNow(); }); }
  function repaintNow() { const s = st(), c = wallMaps(s.paint, s.density, s.blendOpt); if (wallTex) for (const [k, q] of [['map', 'color'], ['nrm', 'normal']]) { wallTex[k].image = c[q]; wallTex[k].needsUpdate = true; } A.redraw(); A.redrawUV(); }
  // Triplanar in the material: three projections of the same tile, mixed by the direction of the surface.
  function buildRocks() {
    const s = st().tri, map = tex(rockTile()), m = std({ map }); if (s.mode === 'uv') map.repeat.set(2, 1);
    if (s.mode !== 'uv') m.onBeforeCompile = sh => {
      sh.uniforms.uScale = { value: 1 / s.scale }; sh.uniforms.uSharp = { value: s.sharp };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * normal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform float uScale; uniform float uSharp;').replace('#include <map_fragment>', s.mode === 'top' ? 'diffuseColor *= texture2D(map, vWp.xz * uScale);' : 'vec3 tw = pow(abs(normalize(vWn)), vec3(uSharp)); tw /= tw.x + tw.y + tw.z;\ndiffuseColor *= texture2D(map, vWp.zy * uScale) * tw.x + texture2D(map, vWp.xz * uScale) * tw.y + texture2D(map, vWp.xy * uScale) * tw.z;');
    };
    m.customProgramCacheKey = () => 'rock-' + s.mode;
    const rock = (r, seed, sx, sy) => { const g = new THREE.SphereGeometry(r, 48, 32), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = [p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r]; let k = 1; for (let q = 0; q < 9; q++) { const a = hash(q, seed, 1) * 6.283, b = hash(q, seed, 2) * 2 - 1, c = Math.sqrt(1 - b * b), d = v[0] * c * Math.cos(a) + v[1] * b + v[2] * c * Math.sin(a), lim = 0.62 + 0.25 * hash(q, seed, 3); if (d > lim) k = Math.min(k, lim / d); } p.setXYZ(i, v[0] * r * k * sx, v[1] * r * k * sy, v[2] * r * k); } g.computeVertexNormals(); return g; };
    put(rock(0.72, 3, 1.15, 1), m, -0.75, 0.55, 0); put(rock(0.5, 8, 1, 1.3), m, 0.55, 0.52, 0.25); put(rock(0.34, 12, 1.3, 0.8), m, 1.35, 0.2, 0.55); put(rock(0.42, 21, 1, 1), m, 0.9, 0.3, -0.7);
  }
  function buildPanel(o) {
    const P = panelMaps(), B = boltSheet(); put(new THREE.BoxGeometry(1.6, 1.6, 0.08), std({ map: tex(P.col), normalMap: tex(P.normal, false), metalness: 0.35, roughness: 0.55 }), 0, 0.95, -0.04);
    // Too close to the surface: both polygons fight for the same depth. Drawn as torn stripes so that it always shows.
    const torn = o.offset < 0.5, alpha = torn ? canvas(512) : B.alpha;
    if (torn) { const g = alpha.getContext('2d'); g.drawImage(B.alpha, 0, 0); g.fillStyle = '#000'; for (let y = 0; y < 512; y += 7) for (let k = 0; k < 7; k++) if (hash(k, y, 77) > 0.5) g.fillRect(k * 75, y, 75, 4); }
    const m = decalMat(o.chColor ? tex(B.color) : tex(P.col), { alphaMap: tex(alpha, false), normalMap: o.chNormal ? tex(B.normal, false) : null, metalness: 0.35, roughness: 0.5 }); if (o.chNormal) m.normalScale.set(1.2, 1.2);
    const put2 = (q, x, y, w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, [, cx, cy] = PARTS[q]; const col = !o.chColor; for (let i = 0; i < 4; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, (cx + u) / 2, 1 - (cy + 1 - v) / 2); } if (col) g.setAttribute('uv1', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(i => { const p = g.attributes.position; return [(p.getX(i) + x) / 1.6 + 0.5, (p.getY(i) + y - 0.95) / 1.6 + 0.5]; }), 2)); const d = put(g, m, x, y, o.offset / 1000 + (o.offset > 3 ? (o.offset - 3) * 0.004 : 0)); d.castShadow = o.offset > 3; };
    if (!o.chColor) m.map.channel = 1;
    for (const x of [-0.68, -0.23, 0.23, 0.68]) for (const y of [0.27, 1.63]) put2(0, x, y, 0.13, 0.13);
    for (const y of [0.72, 1.18]) for (const x of [-0.68, 0.68]) put2(0, x, y, 0.13, 0.13);
    put2(2, -0.3, 0.55, 0.6, 0.3); put2(2, 0.3, 0.55, 0.6, 0.3); put2(1, 0, 1.22, 0.7, 0.7); put2(3, 0, 0.76, 0.42, 0.42);
  }

  // ─── Extras for the last courtyard ───
  function props() {
    const out = { moss: [], painted: [], crest: [], bolts: [] }, soft = (seed, up) => make(256, 256, (x, y) => { const k = noise(x * 4, y * 4, 128, seed), f = noise(x * 4, y * 4, 16, seed + 1), g = noise(x * 4, y * 4, 4, seed + 2), e = Math.min(x, 255 - x) / 256, a = up ? M.smooth(0.42, 0.62, y / 256 * 0.85 + 0.35 * k + 0.12 * f - 0.05) * M.smooth(0, 0.06, e) : M.smooth(0.35, 0.55, 0.8 - Math.hypot(x - 128, y - 128) / 128 * 0.75 + 0.35 * (k - 0.5) + 0.15 * (f - 0.5)), q = 0.6 + 0.35 * f + 0.3 * g; return [104 * q, 138 * q, 52 * q, a * 255]; });
    const mesh = (k, g, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; out[k].push(o); return o; }, up = decalMat(tex(soft(271, true))), flat = decalMat(tex(soft(281, false)));
    mesh('moss', new THREE.PlaneGeometry(1, 0.7), up, -1, 0.35, -1.69); mesh('moss', new THREE.PlaneGeometry(1, 0.55), up, 1, 0.275, -1.69); mesh('moss', new THREE.PlaneGeometry(1, 0.6), up, 1.51, 0.3, -2.2, Math.PI / 2);
    for (const [x, z, s] of [[-1, -1.45, 1.3], [1.1, -1.4, 1.2]]) mesh('moss', new THREE.PlaneGeometry(s, s * 0.6).rotateX(-Math.PI / 2), flat, x, 0.004, z);
    goodColors().forEach((o, i) => mesh('painted', new THREE.BoxGeometry(0.42, 0.42, 0.42), crateMat(M.RIGHT_WIRES, o), [0.9, 1.42, 1.15][i], 0.21, [2.3, 2.15, 1.7][i], [0.2, -0.3, 0.5][i]));
    mesh('crest', new THREE.PlaneGeometry(0.75, 0.75), decalMat(tex(decalImg().carrot)), -1, 1.5, -1.69);
    const B = boltSheet(), P = panelMaps(); const pl = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.03), std({ map: tex(P.col), metalness: 0.35, roughness: 0.55 })); pl.position.set(1, 1.5, -1.69); A.world.add(pl);
    const bm = decalMat(tex(B.color), { alphaMap: tex(B.alpha, false), normalMap: tex(B.normal, false), metalness: 0.4, roughness: 0.5 }); for (const x of [-0.22, 0, 0.22]) for (const y of [-0.22, 0.22]) { const g = new THREE.PlaneGeometry(0.11, 0.11), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) / 2, 0.5 + uv.getY(i) / 2); mesh('bolts', g, bm, 1 + x, 1.5 + y, -1.672); }
    return out;
  }
  const goodColors = M.goodInstances;
  const samples = () => ({ mask: crate().mask, vertex: weightImage(M.mossPaint(), 3), decal: decalSheet(), detail: detailTile().img });
  const decalSheet = once(() => { const c = canvas(512), g = c.getContext('2d'); g.fillStyle = '#6f675a'; g.fillRect(0, 0, 512, 512); Object.keys(M.DECALS).forEach((k, i) => g.drawImage(decalImg()[k], (i % 2) * 256, Math.floor(i / 2) * 256)); return c; });
  const weightImage = (p, d) => make(192, 96, (x, y) => { const v = M.weightAt(p, d, x / 191 * M.WALL_W, (1 - y / 95) * M.WALL_H) * 255; return [v * 0.45, v, v * 0.35]; });

  // ─── Left editor ───
  function label(text, x, y, col = '#e8e8e8', center = false) { ctx.font = '12px Inter, Segoe UI, sans-serif'; ctx.textBaseline = 'middle'; const w = ctx.measureText(text).width, x0 = center ? x - w / 2 : x; ctx.fillStyle = 'rgba(15,15,15,.8)'; ctx.fillRect(x0 - 5, y - 9, w + 10, 18); ctx.fillStyle = col; ctx.fillText(text, x0, y); }
  const channel = k => make(N, N, (x, y, i) => { const v = crate()[k][i] * 255; return [v, v, v]; });
  const chan = { r: once(() => channel('R')), g: once(() => channel('G')), b: once(() => channel('B')) };
  const grid4 = (x, y, items, sz) => items.forEach(([img, name, on, col], i) => { const h = sz / 2, gx = x + (i % 2) * h, gy = y + Math.floor(i / 2) * h; ctx.drawImage(img, gx + 3, gy + 3, h - 6, h - 6); ctx.lineWidth = on ? 3 : 1; ctx.strokeStyle = on ? '#ffa629' : '#666'; ctx.strokeRect(gx + 3.5, gy + 3.5, h - 7, h - 7); ctx.lineWidth = 1; label(name, gx + 14, gy + 18, col || '#fff'); });
  function draw(w) {
    const s = st(), [x, y] = toScr(0, 1), z = V.sc; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (is('mixmask')) { if (ui.ch === 'rgb') grid4(x, y, [[crate().mask, 'RGB'], [chan.r(), 'R', 0, '#ff8a80'], [chan.g(), 'G', 0, '#8fe08f'], [chan.b(), 'B', 0, '#8fb6ff']], z); else { ctx.drawImage(chan[ui.ch](), x, y, z, z); label(ui.ch.toUpperCase(), x + 12, y + 16); } return; }
    if (is('mixinst')) { grid4(x, y, [[crate().mask, t('Mask')], [crate().base, t('Base metal')], [crate().normal, t('Normal map')]], z); label(t('The three crates use only these images.'), x + z / 2 + 10, y + z * 0.75, '#bbb'); return; }
    if (is('mixdetail')) { const h = z / 2; ctx.imageSmoothingEnabled = false; ctx.drawImage(detailBase(), x + h / 2 + 3, y + 3, h - 6, h - 6); ctx.drawImage(detailTile().img, x + h / 2 + 3, y + h + 3, h - 6, h - 6); ctx.imageSmoothingEnabled = true; label(`${t('Base')} · ${M.BASE_TD} px`, x + h / 2 + 14, y + 18); label(`${t('Detail')} · ${M.DETAIL_PX} px`, x + h / 2 + 14, y + h + 18); return; }
    if (is('mixpaint') || is('mixblend')) {
      const r = board(); if (is('mixblend')) { ctx.drawImage(weightImage(s.paint, s.density), r.x, r.y - r.h / 2 - 10, r.w, r.h); ctx.drawImage(wall().height, r.x, r.y + r.h / 2 + 10, r.w, r.h); label(t('Painted weight'), r.x + 10, r.y - r.h / 2 + 6); label(t('Height of the stone'), r.x + 10, r.y + r.h / 2 + 26); return; }
      ctx.drawImage(weightImage(s.paint, s.density), r.x, r.y, r.w, r.h); const [n, m] = M.GRIDS[s.density]; ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); for (let i = 0; i <= n; i++) { ctx.moveTo(r.x + i / n * r.w, r.y); ctx.lineTo(r.x + i / n * r.w, r.y + r.h); } for (let j = 0; j <= m; j++) { ctx.moveTo(r.x, r.y + j / m * r.h); ctx.lineTo(r.x + r.w, r.y + j / m * r.h); } ctx.stroke(); if (n < 20) { ctx.fillStyle = '#fff'; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) ctx.fillRect(r.x + i / n * r.w - 2, r.y + j / m * r.h - 2, 4, 4); }
      label(t('Vertex colour of the wall'), r.x, r.y - 14); if (ui.brush) { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(ui.brush[0], ui.brush[1], M.BRUSH / M.WALL_W * r.w, 0, 7); ctx.stroke(); } return;
    }
    if (is('mixtri')) { ctx.drawImage(rockTile(), x, y, z, z); label(tr('Tile · {n} px', { n: M.TILE_PX }), x + 12, y + 16); return; }
    if (is('mixdecal')) { ctx.fillStyle = '#6f675a'; ctx.fillRect(x, y, z, z); grid4(x, y, Object.entries(M.DECALS).map(([k, n]) => [decalImg()[k], t(n), k === ui.kind]), z); return; }
    if (is('mixbolts')) { ctx.drawImage(s.md.chColor ? boltSheet().color : boltSheet().normal, x, y, z, z); PARTS.forEach(([n, cx, cy]) => label(t(n), x + cx * z / 2 + 10, y + cy * z / 2 + 16)); }
  }
  const board = () => { const [x, y] = toScr(0, 1), w = V.sc, h = w / 2; return { x, y: y + (V.sc - h) / 2, w, h }; };

  // ─── Pointer ───
  function paintAt(x, y) { const s = st(), r = M.stroke(s.paint, s.density, x, y, ui.erase ? -0.45 : 0.4); if (!r.hit) { if (!ui.warned) A.msg('No vertex under the brush: the wall needs more of them.', true); ui.warned = true; return; } s.paint = r.paint; repaint(); }
  const begin = () => { ui.painting = true; ui.warned = false; ui.before = JSON.stringify(st()); };
  const onBoard = (sx, sy) => { const r = board(); return [(sx - r.x) / r.w * M.WALL_W, (1 - (sy - r.y) / r.h) * M.WALL_H]; };
  function down(e, u, v, sx, sy) {
    if (is('mixpaint')) { begin(); paintAt(...onBoard(sx, sy)); return; }
    if (is('mixdecal') && u >= 0 && u < 1 && v >= 0 && v < 1) { ui.kind = Object.keys(M.DECALS)[(u < 0.5 ? 0 : 1) + (v > 0.5 ? 0 : 2)]; A.renderProps(); A.redrawUV(); }
  }
  function move(e, u, v, sx, sy) { if (is('mixpaint')) { ui.brush = [sx, sy]; if (ui.painting) paintAt(...onBoard(sx, sy)); else A.redrawUV(); } }
  function up() { if (!ui.painting) return; ui.painting = false; if (JSON.stringify(st()) !== ui.before) A.commit(() => {}, ui.before); }
  function leave() { ui.brush = null; A.redrawUV(); }
  function pick(ray) {
    const hit = ray.intersectObjects(ui.meshes)[0]; if (!hit) return; const p = hit.point;
    if (is('mixinst')) { ui.inst = hit.object.userData.i; refresh(); }
    if (is('mixpaint')) { begin(); paintAt(p.x + M.WALL_W / 2, p.y); }
    if (is('mixdecal')) {
      const near = st().decals.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < q.s * 0.35); if (near >= 0) { ui.sel = near; ui.moving = true; ui.before = JSON.stringify(st()); ui.grab = [p.x - st().decals[near].x, p.y - st().decals[near].y]; refresh(); return; }
      if (st().decals.length >= 8) { A.msg('Eight decals are enough here: move or delete one.', true); return; }
      A.commit(q => { q.decals.push(M.newDecal(ui.kind, +p.x.toFixed(3), +p.y.toFixed(3))); }); ui.sel = st().decals.length - 1; refresh();
    }
  }
  const dragging = () => ui.painting && is('mixpaint') || ui.moving;
  function drag3D(ray) {
    const hit = ray.intersectObjects(ui.meshes)[0]; if (!hit) return; const p = hit.point;
    if (ui.painting) paintAt(p.x + M.WALL_W / 2, p.y);
    else if (ui.moving) { const q = st().decals[ui.sel]; q.x = +(p.x - ui.grab[0]).toFixed(3); q.y = +(p.y - ui.grab[1]).toFixed(3); q.z = M.surfaceZ(q.x); A.build(); }
  }
  function drop3D() { if (ui.moving) { ui.moving = false; if (JSON.stringify(st()) !== ui.before) A.commit(() => {}, ui.before); } }
  function refresh() { A.build(); A.renderProps(); A.redrawUV(); }
  function del() { if (!st().decals[ui.sel]) return; const i = ui.sel; ui.sel = Math.max(0, i - 1); A.commit(q => { q.decals.splice(i, 1); }); }
  function key(e) { if (!owns() || e.ctrlKey || e.metaKey || e.altKey) return false; const k = e.key.toLowerCase(); if (is('mixdecal') && (e.key === 'Delete' || e.key === 'Backspace')) { del(); return true; } if (is('mixpaint') && k === 'x') { ui.erase = !ui.erase; A.renderProps(); return true; } if (is('mixpaint') && k === 'w') { A.commit(q => { q.wire = !q.wire; }); return true; } return false; }

  // ─── Side panel ───
  const press = (sp, v, on, text) => `<button type="button" data-hs="${sp}" data-v="${v}" aria-pressed="${!!on}">${text}</button>`;
  const panel = (title, body, small = '') => `<div class="panel bl"><h4>${esc(t(title))}${small ? `<small>${small}</small>` : ''}</h4>${body}</div>`;
  const note = text => `<p class="sb-empty">${esc(t(text))}</p>`;
  const range = (id, name, min, max, step, v, unit = '') => `<label class="bl-row"><span>${esc(t(name))}</span><input type="range" data-hs="${id}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${v}"><em>${v}${unit}</em></label>`;
  const check = (id, v, on, name) => `<label class="bl-check"><input type="checkbox" data-hs="${id}" data-v="${v}"${on ? ' checked' : ''}> <span>${esc(t(name))}</span></label>`;
  function side() {
    const s = st(), R = A.statRow, yes = (n, ok) => R(n, ok ? '✓' : '✗', ok ? 'good' : 'bad');
    if (is('mixmask')) { const r = M.wiresReport(s.wires);
      return panel('View of the mask', `<div class="seg mix-four">${['rgb', 'r', 'g', 'b'].map(k => press('ch', k, ui.ch === k, k.toUpperCase())).join('')}</div>`)
        + panel('Channels in the material', 'rgb'.split('').map(c => `<label class="bl-row mix-wire"><span><i class="mix-dot ${c}"></i>${c.toUpperCase()}</span><select data-hs="wire" data-v="${c}">${Object.entries(M.EFFECTS).map(([k, n]) => `<option value="${k}"${s.wires[c] === k ? ' selected' : ''}>${esc(t(n))}</option>`).join('')}</select></label>`).join('') + R('Channels in place', `${r.n} / 3`, r.ok ? 'good' : 'bad'))
        + panel('Memory', `${R('Three grey images', '3 × 512 px')}${R('One RGB image', '1 × 512 px', 'good')}`); }
    if (is('mixinst')) { const r = M.instanceReport(s.inst), o = s.inst[ui.inst];
      return panel('Crate', `<div class="seg mix-three">${[0, 1, 2].map(i => press('inst', i, ui.inst === i, String(i + 1))).join('')}</div><div class="pal-edit"><label>${esc(t('Paint colour'))}<input type="color" data-hs="icolor" value="${o.color}"></label></div>${range('iwear', 'Wear', 0, 1, 0.05, o.wear)}${range('idirt', 'Dirt', 0, 1, 0.05, o.dirt)}`)
        + panel('Result', `${yes('Three different colours', r.colors)}${yes('One new, another very worn', r.wear)}${R('Textures', '3', 'good')}${R('With unique textures', '9')}`); }
    if (is('mixdetail')) { const r = M.detailReport(s.detail);
      return panel('Detail map', `${range('tiling', 'Repeats per metre', 1, 16, 1, s.detail.tiling, '×')}${range('strength', 'Strength', 0, 1, 0.05, s.detail.strength)}`)
        + panel('Result', `${R('Density of the base', `${M.BASE_TD} px/m`)}${R('Density of the detail', `${r.td} px/m`, r.sharp ? 'good' : 'bad')}${yes('Sharp from up close', r.sharp)}${yes('The repetition does not show', !r.repeats)}${yes('Visible, but it does not cover the base', r.amount)}`); }
    if (is('mixpaint')) { const r = M.paintReport(s.paint, s.density);
      return panel('Vertices of the wall', `<div class="seg mix-three">${[1, 2, 3].map(d => press('density', d, s.density === d, String(M.vertsOf(d)))).join('')}</div>${check('wire', 1, s.wire, 'Show the mesh')}${note('Changing the mesh erases the paint.')}`)
        + panel('Brush', `<div class="seg">${press('erase', 0, !ui.erase, esc(t('Moss')))}${press('erase', 1, ui.erase, esc(t('Erase')))}</div>`)
        + panel('Result', `${R('Moss at the bottom', `${Math.round(r.low * 100)}%`, r.low >= 0.6 ? 'good' : 'bad')}${R('Moss at the top', `${Math.round(r.high * 100)}%`, r.high <= 0.12 ? 'good' : 'bad')}${yes('Enough vertices', r.dense)}${R('New textures', '0', 'good')}`); }
    if (is('mixblend')) { const r = M.blendReport(s.blendOpt);
      return panel('Blend', `${check('height', 1, s.blendOpt.height, 'Use the height of the stone')}${range('contrast', 'Contrast', 0, 1, 0.05, s.blendOpt.contrast)}`) + panel('Result', `${yes('The moss starts in the joints', r.height)}${yes('Clear edge, without fog', r.height && !r.soft)}${yes('Without jagged edges', !r.hard)}`); }
    if (is('mixtri')) { const r = M.triReport(s.tri);
      return panel('Projection', `<div class="seg mix-three">${Object.entries(M.MODES).map(([k, n]) => press('mode', k, s.tri.mode === k, esc(t(n)))).join('')}</div>${range('scale', 'Size of the tile', 0.5, 6, 0.5, s.tri.scale, ' m')}${range('sharp', 'Sharpness of the blend', 1, 24, 1, s.tri.sharp)}`)
        + panel('Result', `${yes('No stretching on any side', r.mode)}${R('Texel density', s.tri.mode === 'uv' ? t('variable') : `${Math.round(r.td)} px/m`, r.density && s.tri.mode !== 'uv' ? 'good' : 'bad')}${R('Density of the walls', `${M.WALL_TD} px/m`)}${yes('Blend neither blurry nor cut', r.blend)}${R('Texture reads', s.tri.mode === 'tri' ? '3' : '1')}`); }
    if (is('mixdecal')) { const r = M.decalsReport(s.decals), d = s.decals[ui.sel], q = d && r.rows[ui.sel];
      return panel('Place', note('Choose a decal in the sheet on the left and click on the wall. Drag a decal to move it.') + R('Decals on the wall', `${s.decals.length}`) + R('Different decals', `${Math.min(3, r.kinds)} / 3`, r.kinds >= 3 ? 'good' : 'bad') + R('With a problem', String(r.bad), r.bad ? 'bad' : 'good'))
        + (d ? panel('Selected decal', `${range('dsize', 'Size', 0.2, 1.2, 0.05, d.s, ' m')}${range('drot', 'Rotation', -180, 180, 5, d.r, '°')}${range('ddepth', 'Depth of the box', 0.05, 1, 0.05, d.d, ' m')}${yes('Entirely on the surface', q.cover >= 0.97)}${yes('It does not smear over the corner', !q.smear)}<div class="row-buttons"><button type="button" data-hs="del">${esc(t('Delete'))} <kbd>Del</kbd></button></div>`, esc(t(M.DECALS[d.k]))) : ''); }
    if (is('mixbolts')) { const r = M.meshDecalReport(s.md);
      return panel('Distance to the surface', `${range('moffset', 'Offset', 0, 12, 0.5, s.md.offset, ' mm')}${yes('No flickering', !r.flicker)}${yes('It does not float', !r.floats)}`) + panel('What the decal changes', `${check('mch', 'chColor', s.md.chColor, 'Colour')}${check('mch', 'chNormal', s.md.chNormal, 'Normal')}${yes('Keeps the paint and the rust below', r.color)}${yes('Gives relief', r.normal)}`) + panel('Cost', `${R('Decals on the plate', '16')}${R('Triangles', '32')}${R('Texture', t('one sheet for the whole game'))}`); }
    return '';
  }
  function action(k, v, el) {
    const C = A.commit;
    ({
      ch: () => { ui.ch = v; A.renderProps(); A.redrawUV(); }, wire: () => el.type === 'checkbox' ? C(q => { q.wire = el.checked; }) : C(q => { q.wires[v] = el.value; }), inst: () => { ui.inst = +v; refresh(); }, icolor: () => C(q => { q.inst[ui.inst].color = el.value; }),
      density: () => C(q => { q.density = +v; q.paint = M.emptyPaint(+v); }), erase: () => { ui.erase = v === '1'; A.renderProps(); }, height: () => C(q => { q.blendOpt.height = el.checked; }), mode: () => C(q => { q.tri.mode = v; }), del, mch: () => C(q => { q.md[v] = el.checked; }),
    })[k]?.();
  }
  const SET = { iwear: (q, v) => { q.inst[ui.inst].wear = v; }, idirt: (q, v) => { q.inst[ui.inst].dirt = v; }, tiling: (q, v) => { q.detail.tiling = v; }, strength: (q, v) => { q.detail.strength = v; }, contrast: (q, v) => { q.blendOpt.contrast = v; }, scale: (q, v) => { q.tri.scale = v; }, sharp: (q, v) => { q.tri.sharp = v; }, dsize: (q, v) => { q.decals[ui.sel].s = v; }, drot: (q, v) => { q.decals[ui.sel].r = v; }, ddepth: (q, v) => { q.decals[ui.sel].d = v; }, moffset: (q, v) => { q.md.offset = v; } };
  let before = null, timer = 0;
  function slide(el) { const k = el.dataset.hs; if (!SET[k]) return; before ??= JSON.stringify(st()); SET[k](st(), +el.value); el.nextElementSibling.textContent = el.value + (el.dataset.unit || ''); clearTimeout(timer); const owner = st(); timer = setTimeout(() => { const b = before; before = null; if (st() === owner) A.commit(() => {}, b); }, 140); }
  function enter() { Object.assign(ui, { ch: 'rgb', inst: 0, erase: false, painting: false, moving: false, kind: 'leak', sel: 0, brush: null }); before = null; clearTimeout(timer); }
  const KEYS = { mixinst: [['LMB', 'Select a crate']], mixpaint: [['LMB', 'Paint'], ['X', 'Moss / erase'], ['W', 'Mesh']], mixdecal: [['LMB', 'Place · move'], ['Del', 'Delete']] };
  const keys = () => [...(KEYS[st().scene] || []), ['MMB', 'Orbit'], ['Ctrl Z', 'Undo']].map(([k, n]) => `<span>${k.split(' ').map(x => `<kbd>${x}</kbd>`).join('')}${esc(t(n))}</span>`).join('');
  const NAMES = { mixmask: 'RGB mask', mixinst: 'Shared images', mixdetail: 'Base and detail', mixpaint: 'Vertex colour', mixblend: 'Weight and height', mixtri: 'Tileable texture', mixdecal: 'Decal sheet', mixbolts: 'Decal sheet' };
  return { ui, owns, build, draw, panel: side, action, slide, down, move, up, leave, pick, key, enter, dragging, drag3D, drop3D, changed: () => {}, hoverCase: () => {}, keys, name: () => NAMES[st().scene], props, samples };
}
