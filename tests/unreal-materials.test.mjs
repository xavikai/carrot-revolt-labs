import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../labs/unreal-materials/graph.js';
import { STAGES, startState, permutations, textureOk, rightTexture, twoLooks, applyGraph, isDirty, syncSamplers, newInstance } from '../labs/unreal-materials/stages.js';
import { FILES, SIZE, pixels } from '../labs/unreal-materials/textures.js';

const steps = STAGES.flatMap(s => s.steps), byId = id => steps.find(s => s.id === id);
const start = s => { const st = startState(s); if (s.audit) syncSamplers(st); return st; };

test('every step starts unsolved and its solution solves it', () => {
  assert.equal(new Set(steps.map(s => s.id)).size, steps.length);
  for (const s of steps) { const st = start(s); assert.equal(!!s.check(st), false, `${s.id} starts solved`); s.solve(st); assert.equal(!!s.check(st), true, `${s.id} solution fails`); }
});
test('every text exists in English, Catalan and Spanish', () => {
  const ok = (t, at) => { assert.equal(t.length, 3, at); for (const x of t) assert.ok(x.trim(), at); };
  for (const s of STAGES) ok(s.name, s.id);
  for (const s of steps) { ok(s.title, s.id); ok(s.text, s.id); ok(s.why, s.id); assert.ok(s.how.length >= 2); s.how.forEach(h => ok(h, s.id)); for (const f of [s.text, s.why, ...s.how]) assert.deepEqual(...f.slice(1).map(x => (x.match(/<b>/g) || []).length), `${s.id} bold`); }
});
test('start links are valid', () => {
  for (const s of steps) { const st = start(s); for (const [to, from] of Object.entries(st.links)) { delete st.links[to]; assert.ok(G.canConnect(st, from, to), `${s.id}: ${from} → ${to}`); st.links[to] = from; } }
});
test('sRGB turns a data value of 0.5 into 0.21, and never touches alpha', () => {
  const v = G.readTexel({ srgb: true }, [.5, .5, .5, .5], 'Color'); assert.ok(Math.abs(v[0] - .214) < .001); assert.equal(v[3], .5);
  assert.equal(G.readTexel({ srgb: false }, [.5, .5, .5, .5], 'Masks')[1], .5);
});
test('a sampler that does not match its texture is a compile error', () => {
  const st = start(byId('space2')); assert.match(G.compile(st).errors[0].msg, /Sampler type is Color, should be Linear Color for T_Panel_ORM/);
  G.setCompression(st.texs.T_Panel_ORM, 'masks'); assert.match(G.compile(st).errors[0].msg, /should be Masks/);
  st.nodes.orm.props.sampler = 'Masks'; assert.equal(G.compile(st).ok, true);
});
test('OpenGL normals need the green channel flipped', () => {
  const s = byId('space3'), st = start(s); s.solve(st); st.texs.T_Panel_N_GL.flip = false; assert.equal(s.check(st), false);
  const a = pixels('T_Panel_N').data, b = pixels('T_Panel_N_GL').data; for (let i = 1; i < a.length; i += 4004) assert.ok(Math.abs(a[i] + b[i] - 255) <= 1);
});
test('parameters are uniforms and static switches are permutations', () => {
  const st = start(byId('inst2')), k = G.compile(st).key; assert.equal(G.compile(st, { Tint: '#112233', Roughness: .9 }).key, k);
  assert.equal(permutations(st), 1); byId('inst2').solve(st); assert.equal(permutations(st), 1); assert.ok(twoLooks(st));
  const sw = start(byId('inst3')); byId('inst3').solve(sw); assert.equal(permutations(sw), 2);
  const c = start(byId('inst1')), k1 = G.compile(c).key; c.nodes.rough.props.value = .9; assert.notEqual(G.compile(c).key, k1, 'constants live in the shader');
});
test('RGB into a one-channel pin silently reads R', () => {
  const st = start(byId('maps2')); G.connect(st, 'orm:RGB', 'root:Roughness'); assert.equal(G.compile(st).ok, true); assert.equal(G.probe(st, 'Roughness')[0], .9);
});
test('links cannot make a loop, and pins follow the Blend Mode', () => {
  const st = start(byId('glass2')); G.addNode(st, 'Multiply', 0, 0); const id = Object.keys(st.nodes).at(-1);
  assert.ok(G.connect(st, 'lerp:Out', `${id}:A`)); assert.equal(G.canConnect(st, `${id}:Out`, 'lerp:A'), false);
  const m = { ...G.DEFAULT_MAT }; assert.equal(G.pinActive(m, 'Opacity'), false); m.blend = 'Masked'; assert.ok(G.pinActive(m, 'OpacityMask')); assert.equal(G.pinActive(m, 'Opacity'), false); m.blend = 'Translucent'; assert.ok(G.pinActive(m, 'Opacity')); assert.equal(G.pinActive(m, 'Refraction'), false);
});
test('Thin Translucent needs its node and Surface ForwardShading', () => {
  const st = start(byId('glass4')); byId('glass4').solve(st); st.mat.lighting = G.LIGHTING[0]; assert.equal(G.compile(st).ok, false);
});
test('Substrate conversion keeps the same surface', () => {
  const st = start(byId('more1')), bc = G.probe(st, 'BaseColor'), m = G.probe(st, 'Metallic')[0]; byId('more1').solve(st);
  const slab = Object.keys(st.nodes).find(i => st.nodes[i].type === 'Slab'), d = G.probe(st, 'DiffuseAlbedo', { node: slab }), f = G.probe(st, 'F0', { node: slab });
  bc.forEach((c, i) => { assert.ok(Math.abs(d[i] - c * (1 - m)) < 1e-9); assert.ok(Math.abs(f[i] - (.04 * (1 - m) + c * m)) < 1e-9); });
  assert.ok(G.near(G.probe(st, 'Roughness', { node: slab }), [.62]));
});
test('texture files exist and their right settings pass the review', () => {
  for (const n of Object.keys(FILES)) { assert.equal(pixels(n).data.length, SIZE * SIZE * 4); assert.ok(textureOk(n, rightTexture(n)), n); }
});
test('Apply sends the graph to the level', () => { const st = start(byId('inst1')); assert.equal(isDirty(st), false); st.nodes.rough.props.value = .2; assert.ok(isDirty(st)); assert.ok(applyGraph(st)); assert.equal(isDirty(st), false); assert.equal(newInstance(st), 'MI_Panel_01'); });
