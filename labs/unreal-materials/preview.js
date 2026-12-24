// Unreal Materials Lab · the viewport. Each compiled graph becomes a real shader on top of three.js lighting.
import * as THREE from 'three';
import { OrbitControls } from '../../vendor/OrbitControls.js';
import { RoomEnvironment } from '../../vendor/RoomEnvironment.js';
import { hexLinear, isTranslucent } from './graph.js?v=1';
import { pixels, SIZE } from './textures.js?v=1';

const FULL = 'varying vec2 vP; void main(){ vP = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const tile = (g, u, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };
const downUV = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); return g; };   // V grows downwards, as in Unreal

export function createViewport(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.prepend(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60), controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 2.5; controls.maxDistance = 12; controls.maxPolarAngle = 1.62;
  scene.background = new THREE.Color(0x23262b);
  const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(); scene.environment = pmrem.fromScene(room, 0.03).texture; scene.environmentIntensity = 0.62; room.dispose();
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6); key.position.set(-2.6, 5, 3.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 }); scene.add(key);

  const gridTex = (a, b, n, repeat) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 256 / n, y * 256 / n, 256 / n, 256 / n); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; return t; };
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), std(0xffffff, { map: gridTex('#4b4f55', '#43474d', 2, 12), roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const errorMat = std(0xffffff, { map: gridTex('#8b8f94', '#62666b', 8, 2), roughness: 0.8 });

  // ─── Scenes: `targets` are the objects that wear the student's material; everything else is set dressing. ───
  const groups = {};
  const add = (name, meshes, dress = []) => { const g = new THREE.Group(); g.visible = false; for (const m of [...meshes, ...dress]) { m.castShadow = m.receiveShadow = true; g.add(m); } scene.add(g); groups[name] = { g, targets: meshes }; };
  const at = (geo, x, y, z, ry = 0, mat = errorMat) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; return m; };
  const shapes = { sphere: tile(downUV(new THREE.SphereGeometry(1, 128, 80)), 3, 1.5), cube: downUV(new THREE.BoxGeometry(1.55, 1.55, 1.55)), plane: downUV(new THREE.BoxGeometry(2.1, 2.1, 0.04)) };
  const lathe = (pts, seg = 72) => downUV(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(90), seg));
  const bottle = lathe([[0.02, 0], [0.4, 0.01], [0.44, 0.08], [0.44, 0.6], [0.44, 1.05], [0.4, 1.22], [0.2, 1.45], [0.14, 1.6], [0.135, 1.95], [0.17, 1.97], [0.17, 2.05], [0.13, 2.06]]);
  const props = () => {
    const wallTex = document.createElement('canvas'); wallTex.width = 1024; wallTex.height = 512; const g = wallTex.getContext('2d');
    g.fillStyle = '#4a5058'; g.fillRect(0, 0, 1024, 512); ['#a83a31', '#c08c2c', '#357a54', '#325f90', '#5d407e'].forEach((c, i) => { g.fillStyle = c; g.fillRect(90 + i * 180, 0, 80, 512); }); g.fillStyle = '#c9ccd1'; for (let y = 40; y < 512; y += 74) g.fillRect(0, y, 1024, 7);
    const t = new THREE.CanvasTexture(wallTex); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return [at(new THREE.BoxGeometry(6.4, 3.2, 0.1), 0, 1.6, -2.1, 0, std(0xffffff, { map: t })), at(new THREE.BoxGeometry(0.5, 0.5, 0.5), -0.55, 0.25, -1.2, 0.5, std(0xe8792b)), at(new THREE.SphereGeometry(0.28, 32, 20), 0.75, 0.28, -1.15, 0, std(0x2f7fd0, { roughness: 0.3 }))];
  };
  add('sphere', [at(shapes.sphere, 0, 1.02, 0)]);
  add('trio', [at(shapes.sphere, -1.75, 0.72, 0), at(shapes.cube, 0, 0.62, 0, 0.5), at(lathe([[0.02, 0], [0.5, 0], [0.56, 0.05], [0.56, 0.5], [0.62, 0.55], [0.56, 0.6], [0.56, 1.1], [0.62, 1.15], [0.56, 1.2], [0.56, 1.65], [0.5, 1.7], [0.02, 1.7]]), 1.75, 0, 0)]);
  groups.trio.targets[0].scale.setScalar(0.72); groups.trio.targets[1].scale.setScalar(0.8);
  add('glass', [at(downUV(new THREE.SphereGeometry(0.78, 96, 64)), -0.85, 0.8, 0.1), at(downUV(new THREE.BoxGeometry(1.35, 1.9, 0.05)), 1, 0.96, 0, -0.28)], props());
  add('bottles', [at(bottle, -1.2, 0, 0), at(bottle, 0, 0, 0.15), at(bottle, 1.2, 0, 0)], props());
  const pot = at(new THREE.CylinderGeometry(0.42, 0.3, 0.55, 40), 0, 0.275, 0, 0, std(0xa8583a)), soil = at(new THREE.CylinderGeometry(0.38, 0.38, 0.02, 32), 0, 0.55, 0, 0, std(0x2c211a));
  add('leaves', [at(plant(), 0, 0.5, 0)], [pot, soil]);
  const leafPx = pixels('T_Leaf_BC'), leafTex = new THREE.DataTexture(leafPx.data, SIZE, SIZE); leafTex.needsUpdate = true;
  groups.leaves.targets[0].customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.33, side: THREE.DoubleSide });

  function plant() {   // bent leaf cards in one mesh: many layers, like game foliage
    const P = [], NR = [], U = [], I = []; let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), M = new THREE.Matrix4(), e = new THREE.Euler(), v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let k = 0; k < 30; k++) {
      const len = 0.95 + r() * 0.5, tilt = 0.25 + (k % 3) * 0.33 + r() * 0.15, base = P.length / 3; M.makeRotationFromEuler(e.set(0, k * 2.4 + r() * 0.4, 0));
      for (let j = 0; j <= 6; j++) { const f = j / 6, a = tilt + f * 0.75; for (const x of [-0.5, 0.5]) { let y = 0, z = 0; for (let q = 0; q < j; q++) { const b = tilt + q / 6 * 0.75; y += Math.cos(b) * len / 6; z += Math.sin(b) * len / 6; } v.set(x * len * 0.72, y, z + 0.05).applyMatrix4(M); n.set(0, Math.sin(a), -Math.cos(a)).applyMatrix4(M); P.push(...v); NR.push(...n); U.push(x + 0.5, 1 - f); } }
      for (let j = 0; j < 6; j++) { const i = base + j * 2; I.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  const CAMS = { sphere: [[1.6, 1.8, 4.1], 1], trio: [[0.8, 2, 6.3], 0.8], glass: [[0.35, 1.75, 6], 0.95], bottles: [[0.3, 1.7, 6.2], 0.98], leaves: [[1.4, 2.3, 5], 1.05] };

  // ─── Textures as the engine reads them ───
  const textures = new Map();
  function textureFor(name, t) {
    const k = `${name}|${t.srgb}|${t.flip}`; if (textures.has(k)) return textures.get(k);
    let { data } = pixels(name); if (t.flip) { data = data.slice(); for (let i = 1; i < data.length; i += 4) data[i] = 255 - data[i]; }
    const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat); tex.colorSpace = t.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); tex.needsUpdate = true;
    textures.set(k, tex); return tex;
  }

  // ─── Material: the compiled graph inside the standard lighting ───
  const rt = (samples, depth = true) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth });
  const back = rt(0), main = rt(4), res = new THREE.Vector2(4, 4);
  const readsScene = m => isTranslucent(m) && m.blend === 'Translucent' && (m.refraction !== 'None' || m.shading === 'Thin Translucent');
  function build(c) {
    const m = c.mat, mat = new THREE.MeshStandardMaterial({ side: m.twoSided ? THREE.DoubleSide : THREE.FrontSide }), tr = isTranslucent(m), U = { ueCost: { value: 0 }, ueScene: { value: back.texture }, ueRes: { value: res } };
    let decl = 'varying vec2 vUeUv; uniform float ueCost; uniform sampler2D ueScene; uniform vec2 ueRes;\n';
    for (const [u, v] of Object.entries(c.uniforms)) { const kind = 'tex' in v ? 'sampler2D' : 'color' in v ? 'vec4' : 'float'; decl += `uniform ${kind} ${u};\n`; U[u] = { value: kind === 'vec4' ? new THREE.Vector4() : kind === 'float' ? 0 : null }; }
    if (tr) { mat.transparent = true; mat.depthWrite = readsScene(m); mat.blending = m.blend === 'Additive' ? THREE.AdditiveBlending : m.blend === 'Modulate' ? THREE.MultiplyBlending : readsScene(m) ? THREE.NoBlending : THREE.NormalBlending; if (m.blend === 'Modulate') mat.premultipliedAlpha = true; }
    const cost = tr ? 0.3 : m.blend === 'Masked' ? 0.17 : 0.12;
    const smoke = m.lighting.startsWith('Volumetric');
    const light = `reflectedLight.indirectDiffuse *= ueAO; reflectedLight.indirectSpecular *= mix(1.0, ueAO, 0.7);
      ${m.shading === 'Unlit' ? 'reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));' : ''}
      ${tr && smoke ? 'reflectedLight = ReflectedLight(ueDiffuse * 0.55, vec3(0.0), vec3(0.0), vec3(0.0));' : ''}
      ${tr && m.lighting === 'Surface TranslucencyVolume' ? 'reflectedLight.directSpecular = vec3(0.0);' : ''}`;
    const bent = m.refraction === 'Index Of Refraction' ? 'normal.xy' : m.refraction === 'Pixel Normal Offset' ? '(normal.xy - ueGeoN.xy)' : 'vec2(0.0)';
    const bg = `vec2 ueS = gl_FragCoord.xy / ueRes - ${bent} * (ueRefr - 1.0) * vec2(0.15 * ueRes.y / ueRes.x, 0.15); vec3 ueBack = texture2D(ueScene, clamp(ueS, 0.002, 0.998)).rgb;`;
    const out = !tr ? 'gl_FragColor = vec4(outgoingLight, 1.0);'
      : m.blend === 'Additive' ? 'gl_FragColor = vec4(outgoingLight * ueOpacity, 1.0);'
        : m.blend === 'Modulate' ? 'gl_FragColor = vec4(mix(vec3(1.0), outgoingLight, ueOpacity), 1.0);'
          : m.shading === 'Thin Translucent' ? `${bg} vec3 ueT = pow(max(ueTrans, 0.0001), vec3(1.0 / max(ueFacing, 0.6))); gl_FragColor = vec4(ueBack * ueT * (1.0 - ueOpacity) + totalDiffuse * ueOpacity + totalSpecular + totalEmissiveRadiance, 1.0);`
            : readsScene(m) ? `${bg} gl_FragColor = vec4(mix(ueBack, outgoingLight, ueOpacity), 1.0);` : 'gl_FragColor = vec4(outgoingLight, ueOpacity);';
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec2 vUeUv;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvUeUv = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${decl}
        mat3 ueFrame(vec3 p, vec3 N, vec2 uv) { vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 a = dFdx(uv), b = dFdy(uv); vec3 q1p = cross(q1, N), q0p = cross(N, q0); vec3 T = q1p * a.x + q0p * b.x, B = q1p * a.y + q0p * b.y; float d = max(dot(T, T), dot(B, B)); float s = d == 0.0 ? 0.0 : inversesqrt(d); return mat3(T * s, B * s, N); }
        void main() {`)
        .replace('#include <normal_fragment_maps>', `vec3 ueGeoN = normal; float ueFacing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          ${c.src}
          ${m.blend === 'Masked' ? `if (ueMask < ${m.clip.toFixed(4)}) discard;` : ''}
          normal = normalize(ueFrame(-vViewPosition, normal, vUeUv) * ueNrm + normal * 1e-5); totalEmissiveRadiance = ueEmissive;`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          material.diffuseColor = ueDiffuse; material.specularColor = ueF0; material.roughness = min(max(ueRough, 0.045) + geometryRoughness, 1.0);`)
        .replace('#include <aomap_fragment>', light)
        .replace('#include <opaque_fragment>', `${out}\nif (ueCost > 0.0) gl_FragColor = vec4(ueCost, 0.0, 0.0, 1.0);`)
        .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
    };
    mat.customProgramCacheKey = () => c.key;
    mat.userData = { U, tr, cost, reads: readsScene(m), blending: mat.blending, cast: !tr };
    return mat;
  }
  const slots = [];
  function assign(i, c, over, texs) {
    if (!c.ok) return errorMat;
    let s = slots[i]; if (!s || s.key !== c.key) { s?.mat.dispose(); s = slots[i] = { key: c.key, mat: build(c) }; }
    const U = s.mat.userData.U;
    for (const [u, v] of Object.entries(c.uniforms)) {
      if ('tex' in v) { const n = v.param && over[v.param] !== undefined ? over[v.param] : v.tex; U[u].value = textureFor(n, texs[n]); }
      else if ('color' in v) U[u].value.set(...hexLinear(v.color), 1); else U[u].value = +v.value;
    }
    return s.mat;
  }

  // ─── Drawing ───
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quadScene.add(quad);
  const post = new THREE.ShaderMaterial({ uniforms: { src: { value: main.texture } }, vertexShader: FULL, depthTest: false, depthWrite: false, fragmentShader: 'uniform sampler2D src; varying vec2 vP; void main(){ gl_FragColor = vec4(texture2D(src, vP).rgb, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const ramp = new THREE.ShaderMaterial({ uniforms: { src: { value: main.texture } }, vertexShader: FULL, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: 'uniform sampler2D src; varying vec2 vP; void main(){ float c = texture2D(src, vP).r; vec3 k = mix(vec3(0.03,0.05,0.03), vec3(0.05,0.6,0.12), smoothstep(0.0,0.12,c)); k = mix(k, vec3(0.55,0.5,0.08), smoothstep(0.2,0.6,c)); k = mix(k, vec3(0.85,0.08,0.05), smoothstep(0.6,1.1,c)); k = mix(k, vec3(0.95,0.45,0.75), smoothstep(1.3,1.9,c)); k = mix(k, vec3(1.0), smoothstep(1.9,2.7,c)); gl_FragColor = vec4(k, 1.0); }' });
  const cheap = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0, 0) }), black = new THREE.Color(0);
  let cur = null, dirty = true, spec = null, view = 'Lit';
  function draw() {
    if (!cur) return;
    const { g, targets } = groups[cur], reads = targets.some(t => t.material.userData?.reads);
    if (view === 'Lit') {
      if (reads) { targets.forEach(t => { t.visible = !t.material.userData?.reads; }); renderer.setRenderTarget(back); renderer.render(scene, camera); targets.forEach(t => { t.visible = true; }); }
      renderer.setRenderTarget(main); renderer.render(scene, camera); quad.material = post;
    } else {
      const saved = []; g.traverse(o => { if (o.isMesh && !targets.includes(o)) { saved.push([o, o.material]); o.material = cheap; } }); saved.push([floor, floor.material]); floor.material = cheap;
      const bgc = scene.background; scene.background = black;
      const on = v => targets.forEach(({ material: m }) => { const d = m.userData; if (!d?.U) return; d.U.ueCost.value = v ? d.cost : 0; if (d.tr) { m.blending = v ? THREE.AdditiveBlending : d.blending; m.depthWrite = v ? false : d.reads; } });
      on(true); renderer.setRenderTarget(main); renderer.render(scene, camera); on(false); saved.forEach(([o, m]) => { o.material = m; }); scene.background = bgc; quad.material = ramp;
    }
    renderer.setRenderTarget(null); renderer.render(quadScene, quadCam);
  }
  function resize() { const w = Math.max(2, host.clientWidth), h = Math.max(2, host.clientHeight), d = renderer.getPixelRatio(); renderer.setSize(w, h, false); res.set(Math.round(w * d), Math.round(h * d)); back.setSize(res.x, res.y); main.setSize(res.x, res.y); camera.aspect = w / h; frameFov(); dirty = true; }
  function frameFov() { camera.fov = camera.aspect < 1.35 ? Math.min(62, 32 * 1.35 / camera.aspect) : 32; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host); resize();
  controls.addEventListener('change', () => { dirty = true; });
  let lost = false; renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  renderer.domElement.addEventListener('webglcontextrestored', () => { lost = false; dirty = true; });
  (function loop() { requestAnimationFrame(loop); if (document.hidden || lost) return; controls.update(); if (dirty) { dirty = false; draw(); } })();

  return {
    renderer,
    // spec: { scene, shape, view, texs, slots: [{ compiled, over }] } — one slot for the whole scene or one per object.
    show(next) {
      spec = next; view = next.view;
      if (cur !== next.scene) { for (const [k, v] of Object.entries(groups)) v.g.visible = k === next.scene; cur = next.scene; const [p, y] = CAMS[cur]; controls.target.set(0, y, 0); camera.position.set(...p); controls.update(); }
      const { targets } = groups[cur];
      if (cur === 'sphere') { const t = targets[0]; t.geometry = shapes[next.shape] || shapes.sphere; t.position.y = next.shape === 'cube' ? 0.8 : next.shape === 'plane' ? 1.07 : 1.02; t.rotation.y = next.shape === 'sphere' ? 0 : 0.2; }
      targets.forEach((t, i) => { const k = next.slots.length > 1 ? i : 0, s = next.slots[k]; t.material = assign(k, s.compiled, s.over, next.texs); t.castShadow = t.material.userData?.cast ?? true; });
      dirty = true;
    },
    resetView() { const [p, y] = CAMS[cur]; camera.position.set(...p); controls.target.set(0, y, 0); controls.update(); dirty = true; },
    drawNow: draw,
  };
}
