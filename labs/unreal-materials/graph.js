// Unreal Materials Lab · the material graph. Pure JS (no DOM), so it can be tested.
// The graph is translated to GLSL (compile) for the viewport and can also be evaluated in JS (probe) to check the steps.
// Links are stored as { 'node:inputPin': 'node:outputPin' }.

const RGBA = [['RGB', 3], ['R', 1], ['G', 1], ['B', 1], ['A', 1]];
export const NODES = {
  TextureSample: { title: 'Texture Sample', cat: 'tex', key: 'T', ins: [['UVs', 2]], outs: RGBA, props: { tex: 'T_Panel_BC', sampler: 'Color' }, param: 'TextureParam' },
  TextureParam: { title: 'TextureSampleParameter2D', cat: 'param', ins: [['UVs', 2]], outs: RGBA, props: { name: 'Texture', tex: 'T_Panel_BC', sampler: 'Color' } },
  Constant: { title: 'Constant', cat: 'const', key: '1', ins: [], outs: [['Out', 1]], props: { value: 0 }, param: 'ScalarParam' },
  Constant3: { title: 'Constant3Vector', cat: 'const', key: '3', ins: [], outs: [['RGB', 3], ['R', 1], ['G', 1], ['B', 1]], props: { color: '#808080' }, param: 'VectorParam' },
  ScalarParam: { title: 'Scalar Parameter', cat: 'param', key: 'S', ins: [], outs: [['Out', 1]], props: { name: 'Scalar', value: 0 } },
  VectorParam: { title: 'Vector Parameter', cat: 'param', key: 'V', ins: [], outs: [['RGB', 3], ['R', 1], ['G', 1], ['B', 1]], props: { name: 'Color', color: '#808080' } },
  SwitchParam: { title: 'Static Switch Parameter', cat: 'param', ins: [['True', 0], ['False', 0]], outs: [['Out', 0]], props: { name: 'Switch', on: true } },
  TexCoord: { title: 'TextureCoordinate', cat: 'coord', key: 'U', ins: [], outs: [['UV', 2]], props: { u: 1, v: 1 } },
  Multiply: { title: 'Multiply', cat: 'math', key: 'M', ins: [['A', 0], ['B', 0]], outs: [['Out', 0]], props: { A: 0, B: 1 } },
  Lerp: { title: 'Lerp', cat: 'math', key: 'L', ins: [['A', 0], ['B', 0], ['Alpha', 1]], outs: [['Out', 0]], props: { A: 0, B: 1, Alpha: 0.5 } },
  OneMinus: { title: 'OneMinus', cat: 'math', key: 'O', ins: [['In', 0]], outs: [['Out', 0]], props: {} },
  Fresnel: { title: 'Fresnel', cat: 'math', ins: [], outs: [['Out', 1]], props: { exp: 5, base: 0.04 } },
  Thin: { title: 'Thin Translucent Material', cat: 'out', ins: [['TransmittanceColor', 3]], outs: [], props: {} },
  Metalness: { title: 'Metalness-To-DiffuseAlbedo-F0', cat: 'math', hidden: true, ins: [['BaseColor', 3], ['Specular', 1], ['Metallic', 1]], outs: [['DiffuseAlbedo', 3], ['F0', 3]], props: {} },
  Slab: { title: 'Substrate Slab BSDF', cat: 'slab', hidden: true, ins: [['DiffuseAlbedo', 3], ['F0', 3], ['Roughness', 1], ['Normal', 3], ['EmissiveColor', 3]], outs: [['Slab', 9]], props: {} },
  Root: { title: 'M_Material', cat: 'root', hidden: true, ins: [], outs: [], props: {} },
};
export const PIN_LABEL = { TransmittanceColor: 'Transmittance Color', DiffuseAlbedo: 'Diffuse Albedo', BaseColor: 'Base Color', EmissiveColor: 'Emissive Color', OpacityMask: 'Opacity Mask', AmbientOcclusion: 'Ambient Occlusion', FrontMaterial: 'Front Material', UV: '', Out: '', In: '' };
export const ROOT_PINS = [['BaseColor', 3], ['Metallic', 1], ['Specular', 1], ['Roughness', 1], ['EmissiveColor', 3], ['Opacity', 1], ['OpacityMask', 1], ['Normal', 3], ['AmbientOcclusion', 1], ['Refraction', 1]];
const SUBSTRATE_PINS = [['FrontMaterial', 9], ['OpacityMask', 1], ['AmbientOcclusion', 1]];
export const ROOT_DEFAULT = { BaseColor: [0, 0, 0], Metallic: [0], Specular: [0.5], Roughness: [0.5], EmissiveColor: [0, 0, 0], Opacity: [1], OpacityMask: [1], Normal: [0, 0, 1], AmbientOcclusion: [1], Refraction: [1] };

export const BLEND = ['Opaque', 'Masked', 'Translucent', 'Additive', 'Modulate'];
export const SHADING = ['Default Lit', 'Unlit', 'Thin Translucent'];
export const LIGHTING = ['Volumetric NonDirectional', 'Volumetric Directional', 'Surface TranslucencyVolume', 'Surface ForwardShading'];
export const REFRACTION = ['None', 'Index Of Refraction', 'Pixel Normal Offset'];
export const DEFAULT_MAT = { blend: 'Opaque', shading: 'Default Lit', twoSided: false, clip: 0.3333, lighting: LIGHTING[0], refraction: 'None', substrate: false };
export const isTranslucent = m => ['Translucent', 'Additive', 'Modulate'].includes(m.blend);

export function pinsOf(st, id) {
  const n = st.nodes[id]; if (!n) return { ins: [], outs: [] };
  if (n.type === 'Root') return { ins: st.mat.substrate ? SUBSTRATE_PINS : ROOT_PINS, outs: [] };
  return NODES[n.type];
}
// Which root pins work depends on the Blend Mode, as in Unreal (the others are greyed out).
export function pinActive(mat, pin) {
  if (pin === 'Opacity') return isTranslucent(mat);
  if (pin === 'OpacityMask') return mat.blend === 'Masked';
  if (pin === 'Refraction') return isTranslucent(mat) && mat.refraction !== 'None';
  if (mat.shading === 'Unlit' && ['BaseColor', 'Metallic', 'Specular', 'Roughness', 'Normal', 'AmbientOcclusion'].includes(pin)) return false;
  return true;
}

// ─── Textures: how Unreal reads a file ───────────────────────────────────────
export const COMPRESSION = { default: 'Default (DXT1/5, BC1/3 on DX11)', normal: 'Normalmap (DXT5, BC5 on DX11)', masks: 'Masks (no sRGB)', gray: 'Grayscale (G8/16, RGB8 sRGB)' };
export const SAMPLERS = ['Color', 'Linear Color', 'Grayscale', 'Linear Grayscale', 'Masks', 'Normal'];
export function samplerFor(t) {
  if (t.comp === 'normal') return 'Normal';
  if (t.comp === 'masks') return 'Masks';
  if (t.comp === 'gray') return t.srgb ? 'Grayscale' : 'Linear Grayscale';
  return t.srgb ? 'Color' : 'Linear Color';
}
export function setCompression(t, comp) { t.comp = comp; if (comp === 'normal' || comp === 'masks') t.srgb = false; }
export const toLinear = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
export const toSrgb = c => c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
export const hexLinear = hex => [1, 3, 5].map(i => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));

// ─── Links ───────────────────────────────────────────────────────────────────
const split = k => { const i = k.indexOf(':'); return [k.slice(0, i), k.slice(i + 1)]; };
export const source = (st, to) => st.links[to] ? split(st.links[to]) : null;
function depends(st, id, on, seen = new Set()) {
  if (id === on) return true; if (seen.has(id)) return false; seen.add(id);
  return pinsOf(st, id).ins.some(([p]) => { const s = source(st, `${id}:${p}`); return s && depends(st, s[0], on, seen); });
}
export function canConnect(st, from, to) {
  const [a, ap] = split(from), [b, bp] = split(to);
  const o = pinsOf(st, a).outs.find(p => p[0] === ap), i = pinsOf(st, b).ins.find(p => p[0] === bp);
  if (!o || !i || a === b || depends(st, a, b)) return false;
  return (o[1] === 9) === (i[1] === 9);
}
export function connect(st, from, to) { if (!canConnect(st, from, to)) return false; st.links[to] = from; return true; }
export function removeNode(st, id) {
  if (!st.nodes[id] || st.nodes[id].type === 'Root') return false;
  delete st.nodes[id];
  for (const [to, from] of Object.entries(st.links)) if (split(to)[0] === id || split(from)[0] === id) delete st.links[to];
  return true;
}
export function addNode(st, type, x, y, props = {}) {
  let i = 1; while (st.nodes[`n${i}`]) i++;
  const id = `n${i}`; st.nodes[id] = { type, x, y, props: { ...NODES[type].props, ...props } };
  if (/^Texture/.test(type) && !props.sampler) st.nodes[id].props.sampler = samplerFor(st.texs[st.nodes[id].props.tex]);
  return id;
}
export function convertToParameter(st, id, name) {
  const n = st.nodes[id], to = n && NODES[n.type].param; if (!to) return false;
  n.type = to; n.props = { ...n.props, name: name || { ScalarParam: 'Param', VectorParam: 'Param', TextureParam: 'Param' }[to] };
  return true;
}
// Everything the root (and the Thin Translucent output) can see. Loose nodes are not compiled.
export function reachable(st) {
  const out = new Set(), walk = id => { if (out.has(id)) return; out.add(id); for (const [p] of pinsOf(st, id).ins) { const s = source(st, `${id}:${p}`); if (s) walk(s[0]); } };
  for (const [id, n] of Object.entries(st.nodes)) if (n.type === 'Root' || n.type === 'Thin') walk(id);
  return out;
}
const isParam = n => /Param$/.test(n.type);
export function paramsOf(st) {
  const seen = new Map();
  for (const id of Object.keys(st.nodes)) { const n = st.nodes[id]; if (isParam(n) && reachable(st).has(id) && !seen.has(n.props.name)) seen.set(n.props.name, { name: n.props.name, type: n.type, def: n.type === 'TextureParam' ? n.props.tex : n.type === 'VectorParam' ? n.props.color : n.type === 'SwitchParam' ? n.props.on : n.props.value, sampler: n.props.sampler }); }
  return [...seen.values()];
}
const thinId = st => Object.keys(st.nodes).find(id => st.nodes[id].type === 'Thin');

// ─── Compile: graph → GLSL ───────────────────────────────────────────────────
// Scalar, vector and texture parameters become uniforms: an instance changes them without a new shader.
// Static switches choose a branch here, so each combination in use is another shader (a permutation).
const T = { 0: 'float', 1: 'float', 2: 'vec2', 3: 'vec3' };
const cast = (e, to) => {
  if (e.t === to) return e.c;
  if (to === 1) return `${e.c}.x`;
  if (to === 2) return e.t === 1 ? `vec2(${e.c})` : `${e.c}.xy`;
  return e.t === 1 ? `vec3(${e.c})` : `vec3(${e.c}, 0.0)`;
};
const num = v => { const s = String(+(+v).toFixed(6)); return /[.e]/.test(s) ? s : s + '.0'; };
export function compile(st, over = {}) {
  const lines = [], memo = new Map(), uniforms = {}, errors = [], used = reachable(st);
  const uni = (kind, key, value) => { const u = `ue_${kind}_${key.replace(/[^A-Za-z0-9]/g, c => '_' + c.charCodeAt(0).toString(36))}`; uniforms[u] = value; return u; };
  const err = (id, msg) => { if (!errors.some(e => e.id === id && e.msg === msg)) errors.push({ id, msg }); };
  const input = (id, pin, type) => {
    const s = source(st, `${id}:${pin}`); if (!s) return null;
    const e = expr(s[0], s[1]); return type ? { t: type, c: cast(e, type) } : e;
  };
  function expr(id, out) {
    const key = `${id}:${out}`; if (memo.has(key)) return memo.get(key);
    const n = st.nodes[id], p = n.props, v = `v_${id}_${out}`; let r;
    const set = (t, c) => { lines.push(`${T[t]} ${v} = ${c};`); return { t, c: v }; };
    const channel = base => out === 'RGB' ? { t: 3, c: `${base}.rgb` } : { t: 1, c: `${base}.${out.toLowerCase()}` };
    if (n.type === 'TextureSample' || n.type === 'TextureParam') {
      const base = `s_${id}`;
      if (!memo.has(base)) {
        const isP = n.type === 'TextureParam', tex = isP && over[p.name] !== undefined ? over[p.name] : p.tex, t = st.texs[tex];
        const need = samplerFor(t); if (need !== p.sampler) err(id, `(Node ${isP ? 'TextureSampleParameter2D' : 'TextureSample'}) Sampler type is ${p.sampler}, should be ${need} for ${tex}`);
        const u = uni('t', isP ? p.name : `${id}_`, { tex, param: isP ? p.name : null }), uv = input(id, 'UVs', 2);
        lines.push(`vec4 ${base} = texture2D(${u}, ${uv ? uv.c : 'vUeUv'});`);
        if (p.sampler === 'Normal') lines.push(`${base}.xy = ${base}.xy * 2.0 - 1.0; ${base}.z = sqrt(max(0.0, 1.0 - dot(${base}.xy, ${base}.xy)));`);
        memo.set(base, true);
      }
      r = channel(base);
    } else if (n.type === 'Constant') r = { t: 1, c: num(p.value) };
    else if (n.type === 'ScalarParam') r = { t: 1, c: uni('s', p.name, { value: over[p.name] ?? p.value, param: p.name }) };
    else if (n.type === 'Constant3') { const c = hexLinear(p.color); r = out === 'RGB' ? { t: 3, c: `vec3(${c.map(num).join(', ')})` } : { t: 1, c: num(c['RGB'.indexOf(out)]) }; }
    else if (n.type === 'VectorParam') r = channel(uni('v', p.name, { color: over[p.name] ?? p.color, param: p.name }));
    else if (n.type === 'SwitchParam') {
      const on = over[p.name] ?? p.on; r = input(id, on ? 'True' : 'False');
      if (!r) { err(id, `(Node StaticSwitchParameter) Missing input ${on ? 'True' : 'False'} of "${p.name}"`); r = { t: 1, c: '0.0' }; }
    } else if (n.type === 'TexCoord') r = set(2, `vUeUv * vec2(${num(p.u)}, ${num(p.v)})`);
    else if (n.type === 'Fresnel') r = set(1, `pow(max(1.0 - ueFacing, 0.0001), ${num(p.exp)}) * (1.0 - ${num(p.base)}) + ${num(p.base)}`);
    else if (n.type === 'OneMinus') { const a = input(id, 'In'); if (!a) { err(id, '(Node OneMinus) Missing 1-x input'); r = { t: 1, c: '0.0' }; } else r = set(a.t, `1.0 - ${a.c}`); }
    else if (n.type === 'Multiply' || n.type === 'Lerp') {
      const a = input(id, 'A') || { t: 1, c: num(p.A) }, b = input(id, 'B') || { t: 1, c: num(p.B) }, t = Math.max(a.t, b.t);
      if (a.t !== b.t && a.t > 1 && b.t > 1) err(id, `(Node ${n.type}) Arithmetic between types float${a.t} and float${b.t} are undefined`);
      r = n.type === 'Multiply' ? set(t, `${cast(a, t)} * ${cast(b, t)}`) : set(t, `mix(${cast(a, t)}, ${cast(b, t)}, ${(input(id, 'Alpha', 1) || { c: num(p.Alpha) }).c})`);
    } else if (n.type === 'Metalness') {
      const bc = input(id, 'BaseColor', 3)?.c || 'vec3(0.0)', sp = input(id, 'Specular', 1)?.c || '0.5', me = input(id, 'Metallic', 1)?.c || '0.0';
      r = set(3, out === 'F0' ? `mix(vec3(0.08 * ${sp}), ${bc}, ${me})` : `${bc} * (1.0 - ${me})`);
    }
    memo.set(key, r); return r;
  }
  const root = Object.keys(st.nodes).find(id => st.nodes[id].type === 'Root'), mat = st.mat;
  const lit = v => v.length === 1 ? num(v[0]) : `vec3(${v.map(num).join(', ')})`;
  const rootPin = pin => { const d = ROOT_DEFAULT[pin]; if (!pinActive(mat, pin)) return lit(d); return input(root, pin, d.length)?.c ?? lit(d); };
  let R;
  if (mat.substrate) {
    const slab = source(st, `${root}:FrontMaterial`)?.[0], g = (pin, d, t) => (slab && input(slab, pin, t)?.c) ?? d;
    if (!slab) err(root, '(Root) Front Material is not connected');
    R = { diffuse: g('DiffuseAlbedo', 'vec3(0.18)', 3), f0: g('F0', 'vec3(0.04)', 3), rough: g('Roughness', '0.5', 1), normal: g('Normal', 'vec3(0.0, 0.0, 1.0)', 3), emissive: g('EmissiveColor', 'vec3(0.0)', 3), opacity: '1.0', mask: rootPin('OpacityMask'), ao: rootPin('AmbientOcclusion'), refr: '1.0' };
  } else {
    lines.push(`vec3 ueBase = clamp(${rootPin('BaseColor')}, 0.0, 1.0); float ueMetal = clamp(${rootPin('Metallic')}, 0.0, 1.0);`);
    R = { diffuse: 'ueBase * (1.0 - ueMetal)', f0: `mix(vec3(0.08 * ${rootPin('Specular')}), ueBase, ueMetal)`, rough: rootPin('Roughness'), normal: rootPin('Normal'), emissive: rootPin('EmissiveColor'), opacity: rootPin('Opacity'), mask: rootPin('OpacityMask'), ao: rootPin('AmbientOcclusion'), refr: rootPin('Refraction') };
  }
  const thin = mat.shading === 'Thin Translucent', tid = thinId(st);
  if (thin) {
    if (mat.blend !== 'Translucent') err(root, 'Thin Translucent needs Blend Mode: Translucent');
    if (mat.lighting !== 'Surface ForwardShading') err(root, 'Thin Translucent needs Lighting Mode: Surface ForwardShading');
    if (!tid) err(root, 'Thin Translucent needs a Thin Translucent Material node in the graph');
  }
  const trans = thin && tid ? input(tid, 'TransmittanceColor', 3)?.c ?? 'vec3(0.5)' : 'vec3(1.0)';
  const src = `${lines.join('\n')}
vec3 ueDiffuse = ${R.diffuse}; vec3 ueF0 = ${R.f0}; float ueRough = clamp(${R.rough}, 0.0, 1.0); vec3 ueNrm = ${R.normal};
vec3 ueEmissive = max(${R.emissive}, 0.0); float ueOpacity = clamp(${R.opacity}, 0.0, 1.0); float ueMask = ${R.mask}; float ueAO = clamp(${R.ao}, 0.0, 1.0); float ueRefr = ${R.refr}; vec3 ueTrans = clamp(${trans}, 0.0, 1.0);`;
  return { ok: !errors.length, errors, src, uniforms, mat: { ...mat }, used, key: src + JSON.stringify({ b: mat.blend, s: mat.shading, l: mat.lighting, r: mat.refraction, t: mat.twoSided, c: mat.clip, x: mat.substrate }) };
}

// ─── Probe: the value that reaches a root pin at one point of the surface ─────
// ctx.texel(name) gives the raw 0–1 texel; facing is N·V (1 = facing the camera, 0 = the edge).
export const MARK = { BC: [0.8, 0.35, 0.12, 0.65], ORM: [0.9, 0.62, 0.23, 1], N: [0.7, 0.4, 0.93, 1], N_GL: [0.7, 0.6, 0.93, 1], E: [0.1, 0.7, 0.9, 1], M: [0.42, 0.42, 0.42, 1] };
export const markFor = name => MARK[Object.keys(MARK).find(k => name.endsWith('_' + k))] || [0.5, 0.5, 0.5, 1];
export function readTexel(t, raw, sampler) {
  let [r, g, b, a = 1] = raw; if (t.flip) g = 1 - g;
  if (t.srgb) [r, g, b] = [r, g, b].map(toLinear);
  if (sampler === 'Normal') { r = r * 2 - 1; g = g * 2 - 1; b = Math.sqrt(Math.max(0, 1 - r * r - g * g)); }
  return [r, g, b, a];
}
export function probe(st, pin, { over = {}, facing = 1, texel = markFor, node = null } = {}) {
  const id = node || Object.keys(st.nodes).find(k => st.nodes[k].type === 'Root');
  const inp = (n, p) => { const s = source(st, `${n}:${p}`); return s ? val(s[0], s[1]) : null; };
  const mixN = (a, b, f) => { const l = Math.max(a.length, b.length), g = (v, i) => v.length === 1 ? v[0] : v[i] ?? 0; return Array.from({ length: l }, (_, i) => f(g(a, i), g(b, i))); };
  function val(n, out) {
    const { type, props: p } = st.nodes[n], ch = v => out === 'RGB' ? v.slice(0, 3) : [v['RGBA'.indexOf(out)]];
    if (type === 'TextureSample' || type === 'TextureParam') { const tex = type === 'TextureParam' && over[p.name] !== undefined ? over[p.name] : p.tex; return ch(readTexel(st.texs[tex], texel(tex), p.sampler)); }
    if (type === 'Constant') return [p.value];
    if (type === 'ScalarParam') return [over[p.name] ?? p.value];
    if (type === 'Constant3') return ch(hexLinear(p.color));
    if (type === 'VectorParam') return ch(hexLinear(over[p.name] ?? p.color));
    if (type === 'SwitchParam') return inp(n, (over[p.name] ?? p.on) ? 'True' : 'False') || [0];
    if (type === 'TexCoord') return [p.u, p.v];
    if (type === 'Fresnel') return [Math.pow(Math.max(1 - facing, 0.0001), p.exp) * (1 - p.base) + p.base];
    if (type === 'OneMinus') return (inp(n, 'In') || [0]).map(v => 1 - v);
    if (type === 'Multiply') return mixN(inp(n, 'A') || [p.A], inp(n, 'B') || [p.B], (a, b) => a * b);
    if (type === 'Lerp') { const k = (inp(n, 'Alpha') || [p.Alpha])[0]; return mixN(inp(n, 'A') || [p.A], inp(n, 'B') || [p.B], (a, b) => a + (b - a) * k); }
    if (type === 'Metalness') { const bc = inp(n, 'BaseColor') || [0, 0, 0], s = (inp(n, 'Specular') || [0.5])[0], m = (inp(n, 'Metallic') || [0])[0]; return out === 'F0' ? bc.map(c => 0.08 * s * (1 - m) + c * m) : bc.map(c => c * (1 - m)); }
    return [0];
  }
  return inp(id, pin);
}
export const near = (a, b, e = 0.012) => !!a && a.length >= b.length && b.every((v, i) => Math.abs(a[i] - v) <= e);
// Tiling that reaches a texture node (1, 1 without coordinates).
export const tilingOf = (st, id, over) => probe(st, 'UVs', { node: id, over }) || [1, 1];

// Convert to Substrate: a Slab feeds Front Material and the old inputs go into it (Base Color and Metallic through a helper).
export function convertToSubstrate(st) {
  if (st.mat.substrate) return false;
  const root = Object.keys(st.nodes).find(k => st.nodes[k].type === 'Root'), old = pin => st.links[`${root}:${pin}`], r = st.nodes[root];
  const h = addNode(st, 'Metalness', r.x, r.y), s = addNode(st, 'Slab', r.x + 290, r.y); r.x += 540;
  for (const [pin, to] of [['BaseColor', `${h}:BaseColor`], ['Specular', `${h}:Specular`], ['Metallic', `${h}:Metallic`], ['Roughness', `${s}:Roughness`], ['Normal', `${s}:Normal`], ['EmissiveColor', `${s}:EmissiveColor`]]) if (old(pin)) st.links[to] = old(pin);
  for (const [pin] of ROOT_PINS) if (!SUBSTRATE_PINS.some(p => p[0] === pin)) delete st.links[`${root}:${pin}`];
  Object.assign(st.links, { [`${s}:DiffuseAlbedo`]: `${h}:DiffuseAlbedo`, [`${s}:F0`]: `${h}:F0`, [`${root}:FrontMaterial`]: `${s}:Slab` });
  st.mat.substrate = true; return true;
}
