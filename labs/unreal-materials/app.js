// Unreal Materials Lab · the interface: Material Editor, Texture Editor, Material Instances and Content Browser.
import { getLang, onLangChange } from '../../i18n.js';
import * as G from './graph.js?v=1';
import { STAGES, LEVELS, startState, graphOf, isDirty, applyGraph, appliedState, isLevel, newInstance, permutations, auditCount, syncSamplers } from './stages.js?v=1';
import { FILES, SIZE, pixels } from './textures.js?v=1';
import { createViewport } from './preview.js?v=1';

const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const L = a => Array.isArray(a) ? a[{ en: 0, ca: 1, es: 2 }[getLang()] ?? 0] : a;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const X = {
  h1: ['From textures <span>to glass, in Unreal.</span>', 'De les textures <span>al vidre, a Unreal.</span>', 'De las texturas <span>al vidrio, en Unreal.</span>'],
  lead: ['A working copy of the <strong>Material Editor</strong>: connect texture channels, decide which maps are <strong>sRGB</strong> and which are <strong>linear</strong>, reuse a material with <strong>Material Instances</strong>, and make transparent materials and <strong>glass</strong>. The names and shortcuts are those of Unreal Engine 5.', 'Una còpia que funciona del <strong>Material Editor</strong>: connecta canals de textura, decideix quins mapes són <strong>sRGB</strong> i quins <strong>lineals</strong>, reutilitza un material amb <strong>Material Instances</strong> i fes materials transparents i <strong>vidre</strong>. Els noms i les dreceres són els d\'Unreal Engine 5.', 'Una copia que funciona del <strong>Material Editor</strong>: conecta canales de textura, decide qué mapas son <strong>sRGB</strong> y cuáles <strong>lineales</strong>, reutiliza un material con <strong>Material Instances</strong> y haz materiales transparentes y <strong>vidrio</strong>. Los nombres y los atajos son los de Unreal Engine 5.'],
  stage: ['STAGE', 'ETAPA', 'ETAPA'], step: ['STEP', 'PAS', 'PASO'], done: ['Done', 'Fet', 'Hecho'], now: ['Now', 'Ara', 'Ahora'], load: ['Click to load', 'Clica per carregar', 'Haz clic para cargar'],
  how: ['HOW, AS IN UNREAL', 'COM ES FA, COM A UNREAL', 'CÓMO SE HACE, COMO EN UNREAL'], why: ['Why:', 'Per què:', 'Por qué:'], notyet: ['Not yet', 'Encara no', 'Todavía no'], next: ['Next step →', 'Pas següent →', 'Paso siguiente →'], nextStage: ['Next stage →', 'Etapa següent →', 'Etapa siguiente →'], sol: ['Show a solution', 'Mostra una solució', 'Muestra una solución'], reset: ['Reset this step', 'Reinicia aquest pas', 'Reinicia este paso'],
  addNode: ['+ Node', '+ Node', '+ Nodo'], search: ['Search nodes…', 'Cerca nodes…', 'Busca nodos…'], open: ['Open', 'Obre', 'Abrir'], toGraph: ['Add to the graph', 'Afegeix al graf', 'Añadir al grafo'], del: ['Delete', 'Elimina', 'Eliminar'], breakL: ['Break links', 'Trenca els enllaços', 'Romper los enlaces'], assign: ['Material of each object', 'Material de cada objecte', 'Material de cada objeto'], scene: ['Scene', 'Escena', 'Escena'],
  keys: ['<kbd>Drag</kbd> pin → pin: connect · <kbd>Alt</kbd>+click pin: break · <kbd>Right-click</kbd>: nodes · hold <kbd>1</kbd> <kbd>3</kbd> <kbd>S</kbd> <kbd>V</kbd> <kbd>L</kbd> <kbd>M</kbd> + click: new node · <kbd>Del</kbd> · <kbd>Ctrl</kbd>+<kbd>Z</kbd>', '<kbd>Arrossega</kbd> pin → pin: connecta · <kbd>Alt</kbd>+clic al pin: trenca · <kbd>Clic dret</kbd>: nodes · mantén <kbd>1</kbd> <kbd>3</kbd> <kbd>S</kbd> <kbd>V</kbd> <kbd>L</kbd> <kbd>M</kbd> + clic: node nou · <kbd>Supr</kbd> · <kbd>Ctrl</kbd>+<kbd>Z</kbd>', '<kbd>Arrastra</kbd> pin → pin: conecta · <kbd>Alt</kbd>+clic en el pin: rompe · <kbd>Clic derecho</kbd>: nodos · mantén <kbd>1</kbd> <kbd>3</kbd> <kbd>S</kbd> <kbd>V</kbd> <kbd>L</kbd> <kbd>M</kbd> + clic: nodo nuevo · <kbd>Supr</kbd> · <kbd>Ctrl</kbd>+<kbd>Z</kbd>'],
  disclaimer: ['A teaching model with its own renderer. Not affiliated with Epic Games.', 'Un model didàctic amb renderitzador propi. Sense relació amb Epic Games.', 'Un modelo didáctico con renderizador propio. Sin relación con Epic Games.'], home: ['All labs ↑', 'Tots els labs ↑', 'Todos los labs ↑'],
  shaders: ['Shaders in use', 'Shaders en ús', 'Shaders en uso'], dirty: ['Changes not applied: the level still shows the previous version. Press Apply.', 'Hi ha canvis sense aplicar: el nivell encara mostra la versió anterior. Prem Apply.', 'Hay cambios sin aplicar: el nivel todavía muestra la versión anterior. Pulsa Apply.'], good: ['Compiled without errors.', 'Compilat sense errors.', 'Compilado sin errores.'],
  compiled: ['Material applied. New shaders compiled: ', 'Material aplicat. Shaders nous compilats: ', 'Material aplicado. Shaders nuevos compilados: '], noChange: ['Nothing to apply: the level is up to date.', 'No hi ha res per aplicar: el nivell està al dia.', 'No hay nada que aplicar: el nivel está al día.'], instVal: ['Value changed. Shaders compiled: 0.', 'Valor canviat. Shaders compilats: 0.', 'Valor cambiado. Shaders compilados: 0.'], instSw: ['A static switch is another version of the shader. Compiled: ', 'Un interruptor estàtic és una altra versió del shader. Compilats: ', 'Un interruptor estático es otra versión del shader. Compilados: '],
  bad: ['These pins cannot be connected (it would make a loop, or the types do not match).', 'Aquests pins no es poden connectar (faria un bucle o els tipus no coincideixen).', 'Estos pines no se pueden conectar (haría un bucle o los tipos no coinciden).'], conn: ['Connected.', 'Connectat.', 'Conectado.'], broke: ['Link broken.', 'Enllaç trencat.', 'Enlace roto.'], pick: ['Now click an input pin, or drop the cable on it. Esc cancels.', 'Ara clica un pin d\'entrada o deixa-hi anar el cable. Esc cancel·la.', 'Ahora haz clic en un pin de entrada o suelta ahí el cable. Esc cancela.'], ready: ['Ready.', 'A punt.', 'Listo.'], undo: ['Undo.', 'Desfet.', 'Deshecho.'], stepDone: ['✓ Step done: ', '✓ Pas completat: ', '✓ Paso completado: '], solved: ['One possible solution. Ctrl+Z brings your version back.', 'Una solució possible. Ctrl+Z recupera la teva versió.', 'Una solución posible. Ctrl+Z recupera tu versión.'],
  first: ['off for this material', 'no actiu en aquest material', 'no activo en este material'], none: ['None', 'Cap', 'Ninguna'],
  file: ['File', 'Fitxer', 'Archivo'], fileSub: ['what the image stores', 'el que guarda la imatge', 'lo que guarda la imagen'], shader: ['Shader', 'Shader', 'Shader'], shaderSub: ['what the material receives', 'el que rep el material', 'lo que recibe el material'], hover: ['Move the pointer over the image to read a pixel.', 'Passa el punter per la imatge per llegir un píxel.', 'Pasa el puntero por la imagen para leer un píxel.'], correct: ['Textures read correctly', 'Textures ben llegides', 'Texturas bien leídas'],
  convSrgb: ['sRGB → linear: the color channels change.', 'sRGB → lineal: els canals de color canvien.', 'sRGB → lineal: los canales de color cambian.'], convLin: ['Linear: the numbers arrive as they are.', 'Lineal: els números arriben tal com són.', 'Lineal: los números llegan tal cual.'], convN: ['Normalmap: 0–1 becomes a direction from −1 to 1, and Z is rebuilt from X and Y.', 'Normalmap: 0–1 passa a ser una direcció de −1 a 1, i Z es recalcula a partir de X i Y.', 'Normalmap: 0–1 pasa a ser una dirección de −1 a 1, y Z se recalcula a partir de X e Y.'],
  tableHead: ['Who gives each value', 'Qui dona cada valor', 'Quién da cada valor'], tableNote: ['Orange: the instance\'s own value. Gray: inherited from the parent.', 'Taronja: valor propi de la instància. Gris: heretat del pare.', 'Naranja: valor propio de la instancia. Gris: heredado del padre.'], noParams: ['The parent has no parameters in use, so there is nothing to change here. Convert a constant to a parameter in the material and press Apply.', 'El pare no té cap paràmetre en ús, i aquí no es pot canviar res. Converteix una constant en paràmetre al material i prem Apply.', 'El padre no tiene ningún parámetro en uso, y aquí no se puede cambiar nada. Convierte una constante en parámetro en el material y pulsa Apply.'], ticks: ['Tick the box to give this instance its own value.', 'Marca la casella perquè aquesta instància tingui un valor propi.', 'Marca la casilla para que esta instancia tenga un valor propio.'],
  rootNote: ['Click a node to see its values.', 'Clica un node per veure\'n els valors.', 'Haz clic en un nodo para ver sus valores.'], linear: ['Linear values', 'Valors lineals', 'Valores lineales'], linked: ['comes from a cable', 've d\'un cable', 'viene de un cable'], delQ: ['Its objects go back to the parent.', 'Els seus objectes tornen al pare.', 'Sus objetos vuelven al padre.'], legend: ['Cheap → expensive', 'Barat → car', 'Barato → caro'], glFail: ['This browser cannot show the 3D preview (WebGL is off). The graph still works.', 'Aquest navegador no pot mostrar la vista 3D (WebGL desactivat). El graf continua funcionant.', 'Este navegador no puede mostrar la vista 3D (WebGL desactivado). El grafo sigue funcionando.'],
};
const x = k => L(X[k]);
const SCENES = { sphere: ['Preview shape', 'Forma de prova', 'Forma de prueba'], trio: ['Three props', 'Tres objectes', 'Tres objetos'], glass: ['Ball and window', 'Bola i finestra', 'Bola y ventana'], bottles: ['Bottles', 'Ampolles', 'Botellas'], leaves: ['Plant', 'Planta', 'Planta'] };
const SLOT = { trio: [['Ball', 'Bola', 'Bola'], ['Box', 'Caixa', 'Caja'], ['Barrel', 'Bidó', 'Bidón']], bottles: [['Left', 'Esquerra', 'Izquierda'], ['Center', 'Centre', 'Centro'], ['Right', 'Dreta', 'Derecha']] };

const PRE = 'carrot-revolt-ue:';
const store = { get(k, d) { try { const v = localStorage.getItem(PRE + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch { /* storage unavailable */ } } };
const S = { stage: Math.min(STAGES.length - 1, Math.max(0, store.get('stage', 0) | 0)), step: 0, st: null, done: store.get('done', {}), undo: [], redo: [], sel: null, known: new Set(), chan: 'RGB', okBefore: null };
const stage = () => STAGES[S.stage], step = () => stage().steps[S.step];
let msgTimer; const say = (t, hold) => { $('#msg').textContent = t; clearTimeout(msgTimer); if (hold) msgTimer = setTimeout(() => {}, hold); };
let vp = null; try { vp = createViewport($('#view')); } catch (e) { console.error(e); }

// ─── History and storage ─────────────────────────────────────────────────────
const snap = () => JSON.stringify(S.st);
function push() { S.undo.push(snap()); if (S.undo.length > 80) S.undo.shift(); S.redo = []; }
function travel(from, to) { if (!from.length) return; to.push(snap()); S.st = JSON.parse(from.pop()); if (S.sel && !S.st.nodes[S.sel]) S.sel = null; all(); say(x('undo')); }
const key = () => `step:${step().id}`;
function load(fresh) {
  const saved = !fresh && store.get(key(), null); S.st = saved && saved.nodes && saved.applied ? saved : startState(step());
  if (step().audit) syncSamplers(S.st);
  S.known = new Set(); known();
}
function known() { const a = appliedState(S.st); let n = 0; for (const o of [{}, ...Object.values(S.st.insts).map(i => i.over)]) { const c = G.compile(a, o); if (!S.known.has(c.key)) { S.known.add(c.key); n++; } } return n; }

// ─── Everything that follows a change ────────────────────────────────────────
function changed({ graph = true, details = true } = {}) { if (step().audit) syncSamplers(S.st); store.set(key(), S.st); if (graph) renderNodes(); if (details) renderDetails(); renderChrome(); render3D(); progress(); }
function all() { renderStages(); renderTabs(); renderNodes(); renderDetails(); renderTiles(); renderAsset(); renderChrome(); render3D(); S.okBefore = null; progress(true); store.set(key(), S.st); }
function render3D() {
  if (!vp) return; const st = S.st, level = isLevel(st);
  const slots = level ? st.slots.map(s => { const over = st.insts[s]?.over || {}; return { compiled: G.compile(appliedState(st), over), over }; }) : [{ compiled: G.compile(st), over: {} }];
  vp.show({ scene: st.scene, shape: st.shape, view: st.view, texs: st.texs, slots });
}
function renderChrome() {
  const st = S.st, c = G.compile(st), dirty = isDirty(st), lev = isLevel(st);
  $('#shaders').innerHTML = `${x('shaders')}: <b>${permutations(st)}</b>`; $('#apply').classList.toggle('hot', dirty); $('#apply').disabled = !c.ok;
  $('#log').className = `ue-log ${c.ok ? dirty && lev ? 'warn' : 'ok' : 'bad'}`;
  $('#log').innerHTML = c.ok ? `<span>${esc(dirty && lev ? x('dirty') : x('good'))}</span>` : c.errors.map(e => `<button type="button" data-node="${e.id}">[SM6] ${esc(e.msg)}</button>`).join('');
  $$('.ue-node').forEach(n => n.classList.toggle('error', c.errors.some(e => e.id === n.dataset.node)));
  const m = $('#tabs [data-tab="M"]'); if (m) m.querySelector('i').textContent = dirty ? '*' : '';
  // View bar
  const free = step().free;
  $('#view-bar').innerHTML = `<select id="view-mode" aria-label="View Mode">${['Lit', 'Shader Complexity'].map(v => `<option${v === st.view ? ' selected' : ''}>${v}</option>`).join('')}</select>${free ? `<label>${x('scene')} <select id="scene">${Object.entries(SCENES).map(([k, v]) => `<option value="${k}"${k === st.scene ? ' selected' : ''}>${esc(L(v))}</option>`).join('')}</select></label>` : ''}${st.scene === 'sphere' ? `<span class="ue-shapes">${[['sphere', '●'], ['cube', '■'], ['plane', '▬']].map(([k, s]) => `<button type="button" data-shape="${k}" aria-label="${k}" aria-pressed="${k === st.shape}">${s}</button>`).join('')}</span>` : ''}${st.view !== 'Lit' ? `<span class="ue-ramp">${x('legend')} <i></i></span>` : ''}`;
  $('#slots').hidden = !lev;
  $('#slots').innerHTML = lev ? SLOT[st.scene].map((n, i) => `<label><span>${esc(L(n))}</span><select data-slot="${i}" aria-label="${esc(L(n))}">${['M', ...Object.keys(st.insts)].map(k => `<option value="${k}"${st.slots[i] === k ? ' selected' : ''}>${esc(k === 'M' ? st.name : k)}</option>`).join('')}</select></label>`).join('') : '';
}

// ─── Stages, guide and step card ─────────────────────────────────────────────
const solved = i => i === S.step ? !!step().check(S.st) : !!S.done[stage().steps[i].id];
function renderStages() {
  $('#lead').innerHTML = `<h1>${x('h1')}</h1><p>${x('lead')}</p>`; $('#keys').innerHTML = x('keys'); $('#add-node').textContent = x('addNode'); $('#disclaimer').textContent = x('disclaimer'); { const home = $('#foot-home'); if (home) home.textContent = x('home'); }   // embeds have no link back to the collection
  $('#stage-switch').innerHTML = `<span class="control-label">${x('stage')}</span>` + STAGES.map((s, i) => `<button type="button" class="model-button${i === S.stage ? ' active' : ''}" data-stage="${i}" aria-pressed="${i === S.stage}"><b>${i + 1}</b>${esc(L(s.name))}<small>${esc(s.sub)}</small></button>`).join('');
}
function renderGuide() {
  const g = $('#guide'); g.style.setProperty('--n', stage().steps.length);
  g.innerHTML = stage().steps.map((s, i) => { const d = solved(i); return `<li class="${d ? 'done' : ''}${i === S.step ? ' current' : ''}"><button type="button" data-step="${i}"${i === S.step ? ' aria-current="step"' : ''}><b>${d ? '✓' : i + 1}</b><span><strong>${esc(L(s.title))}</strong><small>${x(d ? 'done' : i === S.step ? 'now' : 'load')}</small></span></button></li>`; }).join('');
}
function renderCard() {
  const s = step(), d = solved(S.step), last = S.step === stage().steps.length - 1, c = $('#step-card'); c.classList.toggle('done', d);
  c.innerHTML = `<div><span class="control-label">${x('stage')} ${S.stage + 1} · ${x('step')} ${S.step + 1} / ${stage().steps.length}</span><h3>${esc(L(s.title))}</h3><p>${L(s.text)}</p></div><div><span class="control-label">${x('how')}</span><ol>${s.how.map(h => `<li>${L(h)}</li>`).join('')}</ol><p class="why"><b>${x('why')}</b> ${L(s.why)}</p></div>
  <div class="step-actions"><span class="step-state">${d ? '✓ ' + x('done') : x('notyet')}</span>${d && !last ? `<button type="button" class="go" data-act="next">${x('next')}</button>` : ''}${d && last && S.stage < STAGES.length - 1 ? `<button type="button" class="go" data-act="stage">${x('nextStage')}</button>` : ''}<button type="button" data-act="solve">${x('sol')}</button><button type="button" data-act="reset">${x('reset')}</button></div>`;
}
function progress(force) {
  const d = solved(S.step); if (d && !S.done[step().id]) { S.done[step().id] = true; store.set('done', S.done); }
  if (force || d !== S.okBefore) { renderGuide(); renderCard(); if (d && S.okBefore === false) say(x('stepDone') + L(step().title)); }
  S.okBefore = d;
}
function enter(fresh) { S.undo = []; S.redo = []; S.sel = null; S.chan = 'RGB'; closeMenu(); load(fresh); all(); fit(); say(x('ready')); }
$('#stage-switch').onclick = e => { const b = e.target.closest('[data-stage]'); if (b) { S.stage = +b.dataset.stage; S.step = 0; store.set('stage', S.stage); enter(); } };
$('#guide').onclick = e => { const b = e.target.closest('[data-step]'); if (b) { S.step = +b.dataset.step; enter(); } };
$('#step-card').onclick = e => {
  const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
  if (a === 'next') { S.step++; enter(); } else if (a === 'stage') { S.stage++; S.step = 0; store.set('stage', S.stage); enter(); }
  else { push(); S.sel = null; if (a === 'solve') { S.st = startState(step()); if (step().audit) syncSamplers(S.st); step().solve(S.st); } else S.st = startState(step()); known(); all(); fit(); if (a === 'solve') say(x('solved')); }
};

// ─── Tabs and Content Browser ────────────────────────────────────────────────
const tabName = t => t === 'M' ? S.st.name : t;
function openTab(t) { S.st.tab = t; S.sel = null; S.chan = 'RGB'; renderTabs(); renderAsset(); renderDetails(); renderNodes(); renderTiles(); renderChrome(); store.set(key(), S.st); if (t === 'M') requestAnimationFrame(wires); }
function renderTabs() { const st = S.st; if (st.tab !== 'M' && !st.insts[st.tab] && !st.texs[st.tab]) st.tab = 'M'; $('#tabs').innerHTML = ['M', ...(st.tab === 'M' ? [] : [st.tab])].map(t => `<button type="button" role="tab" data-tab="${t}" aria-selected="${t === st.tab}" class="${t === 'M' ? 'mat' : st.insts[t] ? 'inst' : 'tex'}">${esc(tabName(t))}<i></i></button>`).join(''); }
$('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) openTab(b.dataset.tab); };
const thumbs = new Map();
function thumb(name) {
  if (!thumbs.has(name)) { const c = document.createElement('canvas'), n = 96; c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), p = pixels(name).data, k = SIZE / n; for (let y = 0; y < n; y++) for (let q = 0; q < n; q++) { const i = ((y * k | 0) * SIZE + (q * k | 0)) * 4, o = (y * n + q) * 4, a = p[i + 3] / 255; for (let j = 0; j < 3; j++) im.data[o + j] = p[i + j] * a + 40 * (1 - a); im.data[o + 3] = 255; } g.putImageData(im, 0, 0); thumbs.set(name, c.toDataURL()); }
  return thumbs.get(name);
}
function lookColor(over) { const a = appliedState(S.st), v = G.paramsOf(a).find(p => p.type === 'VectorParam'); return v ? over[v.name] ?? v.def : '#8a9097'; }
function renderTiles() {
  const st = S.st, tile = (id, cls, img, name, type) => `<div class="ue-tile ${cls}${st.tab === id ? ' open' : ''}"><button type="button" class="ue-tile-main" data-open="${id}"${cls === 'tex' ? ' draggable="true"' : ''} title="${esc(name)}">${img}<b>${esc(name)}</b><small>${type}</small></button><button type="button" class="ue-more" data-more="${id}" aria-label="Menu ${esc(name)}">⋮</button></div>`;
  const ball = c => `<span class="ue-ball" style="--c:${c}"></span>`;
  $('#tiles').innerHTML = tile('M', 'mat', ball(lookColor({})), st.name, 'Material') + Object.entries(st.insts).map(([k, i]) => tile(k, 'inst', ball(lookColor(i.over)), k, 'Material Instance')).join('') + st.assets.map(n => tile(n, 'tex', `<img src="${thumb(n)}" alt="" draggable="false">`, n, 'Texture')).join('');
}
$('#tiles').onclick = e => { const m = e.target.closest('[data-more]'); if (m) { const r = m.getBoundingClientRect(); assetMenu(m.dataset.more, r.left, r.top); return; } const b = e.target.closest('[data-open]'); if (b) openTab(b.dataset.open); };
$('#tiles').oncontextmenu = e => { const t = e.target.closest('.ue-tile'); if (!t) return; e.preventDefault(); assetMenu(t.querySelector('[data-open]').dataset.open, e.clientX, e.clientY); };
$('#tiles').ondragstart = e => { const b = e.target.closest('[data-open]'); if (b) { e.dataTransfer.setData('text/plain', b.dataset.open); e.dataTransfer.effectAllowed = 'copy'; } };
function assetMenu(id, cx, cy) {
  const st = S.st, items = [[x('open'), () => openTab(id)]];
  if (id === 'M') items.push(['Create Material Instance', () => { push(); const n = newInstance(st); openTab(n); changed(); }]);
  else if (st.insts[id]) items.push([`${x('del')} · ${x('delQ')}`, () => { push(); delete st.insts[id]; st.slots = st.slots.map(s => s === id ? 'M' : s); if (st.tab === id) st.tab = 'M'; all(); }]);
  else items.push([x('toGraph'), () => dropTexture(id)]);
  menu(items, cx, cy);
}
function dropTexture(name, p) { push(); openTab('M'); const w = p || center(); S.sel = G.addNode(S.st, 'TextureSample', w.x, w.y, { tex: name }); changed(); }

// ─── Menus ───────────────────────────────────────────────────────────────────
const menuEl = $('#menu');
function menu(items, cx, cy, search) {
  menuEl.innerHTML = (search ? `<input type="search" placeholder="${x('search')}" aria-label="${x('search')}">` : '') + `<div>${items.map((it, i) => `<button type="button" data-i="${i}">${esc(it[0])}${it[2] ? `<kbd>${it[2]}</kbd>` : ''}</button>`).join('')}</div>`;
  menuEl.hidden = false; const w = menuEl.offsetWidth, h = menuEl.offsetHeight; menuEl.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, cx))}px`; menuEl.style.top = `${Math.max(6, Math.min(innerHeight - h - 6, cy))}px`;
  const run = i => { closeMenu(); items[i][1](); };
  menuEl.onclick = e => { const b = e.target.closest('[data-i]'); if (b) run(+b.dataset.i); };
  const inp = menuEl.querySelector('input'), vis = () => [...menuEl.querySelectorAll('[data-i]')].filter(b => !b.hidden);
  if (inp) { inp.oninput = () => menuEl.querySelectorAll('[data-i]').forEach(b => { b.hidden = !b.textContent.toLowerCase().replace(/\s/g, '').includes(inp.value.toLowerCase().replace(/\s/g, '')); }); inp.focus({ preventScroll: true }); } else vis()[0]?.focus({ preventScroll: true });
  menuEl.onkeydown = e => { const v = vis(), i = v.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); v[Math.min(v.length - 1, i + 1)]?.focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); v[Math.max(0, i - 1)]?.focus(); } if (e.key === 'Enter' && e.target === inp && v[0]) { e.preventDefault(); run(+v[0].dataset.i); } };
}
function closeMenu() { menuEl.hidden = true; }
addEventListener('pointerdown', e => { if (!menuEl.hidden && !menuEl.contains(e.target)) closeMenu(); }, true);
function nodeMenu(cx, cy, w, from) {
  const list = Object.entries(G.NODES).filter(([, d]) => !d.hidden).sort((a, b) => a[1].title.localeCompare(b[1].title));
  menu(list.map(([t, d]) => [d.title, () => { push(); const id = create(t, w); if (from) autoLink(from, id); changed(); }, d.key]), cx, cy, true);
}
function create(type, w) { return (S.sel = G.addNode(S.st, type, Math.round(w.x), Math.round(w.y), /^Texture/.test(type) ? { tex: S.st.assets[0] || 'T_Panel_BC' } : {})); }
function autoLink(from, id) { const { ins, outs } = G.pinsOf(S.st, id); if (from.dir === 'out') ins.some(([p]) => G.connect(S.st, from.key, `${id}:${p}`)); else outs.some(([p]) => G.connect(S.st, `${id}:${p}`, from.key)); }

// ─── Graph: nodes and wires ──────────────────────────────────────────────────
const graph = $('#graph'), world = $('#world'), svg = $('#wires');
let zoom = 1, px = 0, py = 0, wire = null, drag = null, held = null;
const PIN = { R: '#e0483e', G: '#58b84a', B: '#3f7fe0', A: '#a7abb1' };
const pinHTML = (id, p, dir, on) => `<button type="button" class="pin ${dir}${on ? ' on' : ''}" data-pin="${id}:${p}" data-dir="${dir}" style="--p:${dir === 'out' && PIN[p] || '#eef1f4'}" aria-label="${dir === 'in' ? 'Input' : 'Output'} ${p}"></button>`;
function nodeHTML(id, n) {
  const d = G.NODES[n.type], st = S.st, { ins, outs } = G.pinsOf(st, id), p = n.props, root = n.type === 'Root';
  const usedOut = k => Object.values(st.links).includes(`${id}:${k}`);
  const row = ([k]) => { const active = !root || G.pinActive(st.mat, k), v = !st.links[`${id}:${k}`] && p[k] !== undefined && typeof p[k] === 'number' ? ` <em>${p[k]}</em>` : ''; let label = G.PIN_LABEL[k] ?? k; if (k === 'Refraction') label += st.mat.refraction !== 'None' ? '' : ' (Disabled)'; return `<div class="row${active ? '' : ' off'}"${active ? '' : ` title="${x('first')}"`}>${pinHTML(id, k, 'in', !!st.links[`${id}:${k}`])}<span>${label}${v}</span></div>`; };
  const sub = p.name !== undefined ? `<small>${n.type === 'ScalarParam' ? `Param (${+(+p.value).toFixed(3)})` : n.type === 'SwitchParam' ? `Default: ${p.on ? 'True' : 'False'}` : 'Param'}</small>` : n.type === 'TexCoord' ? `<small>UTiling ${p.u} · VTiling ${p.v}</small>` : '';
  const title = root ? st.name : p.name ?? (n.type === 'Constant' ? +(+p.value).toFixed(3) : d.title);
  const pic = p.tex ? `<img src="${thumb(p.tex)}" alt="" draggable="false">` : p.color ? `<i class="sw" style="background:${p.color}"></i>` : '';
  return `<div class="ue-node c-${d.cat}${S.sel === id ? ' sel' : ''}" data-node="${id}" style="left:${n.x}px;top:${n.y}px"><header>${esc(title)}${sub}</header><div class="cols"><div>${ins.map(row).join('')}</div>${pic}<div>${outs.map(([k]) => `<div class="row out"><span>${G.PIN_LABEL[k] ?? k}</span>${pinHTML(id, k, 'out', usedOut(k))}</div>`).join('')}</div></div>${p.tex ? `<footer>${esc(p.tex)}<br>Sampler: ${p.sampler}</footer>` : ''}</div>`;
}
function renderNodes() { graph.hidden = S.st.tab !== 'M'; $('#nodes').innerHTML = Object.entries(S.st.nodes).map(([id, n]) => nodeHTML(id, n)).join(''); const c = G.compile(S.st); $$('.ue-node').forEach(n => { n.classList.toggle('error', c.errors.some(e => e.id === n.dataset.node)); n.classList.toggle('loose', !c.used.has(n.dataset.node)); }); wires(); }
function pinPos(k, dir) { const el = $(`.pin[data-pin="${k}"][data-dir="${dir}"]`); if (!el) return null; const r = el.getBoundingClientRect(), b = world.getBoundingClientRect(); return { x: (r.left + r.width / 2 - b.left) / zoom, y: (r.top + r.height / 2 - b.top) / zoom }; }
const curve = (a, b) => { const d = Math.max(45, Math.abs(b.x - a.x) * 0.5); return `M${a.x},${a.y}C${a.x + d},${a.y} ${b.x - d},${b.y} ${b.x},${b.y}`; };
function wires() {
  if (graph.hidden) return; let h = '';
  for (const [to, from] of Object.entries(S.st.links)) { const a = pinPos(from, 'out'), b = pinPos(to, 'in'), out = from.split(':')[1]; if (a && b) h += `<path d="${curve(a, b)}" stroke="${PIN[out] || '#e8ebee'}"/>`; }
  if (wire?.pt) { const a = pinPos(wire.key, wire.dir); if (a) h += `<path class="draft" d="${wire.dir === 'out' ? curve(a, wire.pt) : curve(wire.pt, a)}"/>`; }
  svg.innerHTML = h;
}
function place() { world.style.transform = `translate(${px}px,${py}px) scale(${zoom})`; graph.style.backgroundPosition = `${px}px ${py}px`; wires(); }
function fit() {
  if (graph.hidden) return; const ns = $$('.ue-node'); if (!ns.length) return;
  const l = Math.min(...ns.map(n => n.offsetLeft)), t = Math.min(...ns.map(n => n.offsetTop)), r = Math.max(...ns.map(n => n.offsetLeft + n.offsetWidth)), b = Math.max(...ns.map(n => n.offsetTop + n.offsetHeight)), W = graph.clientWidth, H = graph.clientHeight;
  zoom = Math.max(0.35, Math.min(1.1, (W - 50) / (r - l), (H - 70) / (b - t))); px = (W - (r - l) * zoom) / 2 - l * zoom; py = 44 + (H - 54 - (b - t) * zoom) / 2 - t * zoom; place();
}
function zoomBy(k, cx = graph.clientWidth / 2, cy = graph.clientHeight / 2) { const z = Math.max(0.3, Math.min(1.8, zoom * k)); px = cx - (cx - px) * z / zoom; py = cy - (cy - py) * z / zoom; zoom = z; place(); }
const toWorld = e => { const b = graph.getBoundingClientRect(); return { x: (e.clientX - b.left - px) / zoom, y: (e.clientY - b.top - py) / zoom }; };
const center = () => ({ x: (graph.clientWidth / 2 - px) / zoom - 80, y: (graph.clientHeight / 2 - py) / zoom - 60 });
$('#fit').onclick = fit; $('#zoom-in').onclick = () => zoomBy(1.2); $('#zoom-out').onclick = () => zoomBy(1 / 1.2); $('#add-node').onclick = e => { const r = e.target.getBoundingClientRect(); nodeMenu(r.left, r.bottom + 4, center()); };
graph.addEventListener('wheel', e => { e.preventDefault(); const b = graph.getBoundingClientRect(); zoomBy(e.deltaY > 0 ? 0.9 : 1.11, e.clientX - b.left, e.clientY - b.top); }, { passive: false });
graph.ondragover = e => { e.preventDefault(); }; graph.ondrop = e => { const n = e.dataTransfer.getData('text/plain'); if (S.st.texs[n]) { e.preventDefault(); dropTexture(n, toWorld(e)); } };

function startWire(k, dir) { wire = { key: k, dir, pt: null }; graph.classList.add('wiring'); $$('.pin').forEach(p => { const other = p.dataset.dir !== dir; p.classList.toggle('can', other && (dir === 'out' ? G.canConnect(S.st, k, p.dataset.pin) : G.canConnect(S.st, p.dataset.pin, k))); p.classList.toggle('from', p.dataset.pin === k && p.dataset.dir === dir); }); say(x('pick')); }
function endWire() { wire = null; graph.classList.remove('wiring'); $$('.pin.can,.pin.from').forEach(p => p.classList.remove('can', 'from')); wires(); }
function join(k, dir) { const from = wire.dir === 'out' ? wire.key : k, to = wire.dir === 'out' ? k : wire.key; if (dir === wire.dir || !G.canConnect(S.st, from, to)) { endWire(); say(x('bad')); return; } push(); G.connect(S.st, from, to); endWire(); say(x('conn')); changed(); }
function breakPin(k, dir) { const hits = Object.entries(S.st.links).filter(([to, from]) => dir === 'in' ? to === k : from === k); if (!hits.length) return; push(); hits.forEach(([to]) => delete S.st.links[to]); say(x('broke')); changed(); }
graph.addEventListener('pointerdown', e => {
  if (e.target.closest('.ue-tools')) return; const pin = e.target.closest('.pin'), node = e.target.closest('.ue-node'); graph.focus({ preventScroll: true });
  if (e.button === 0 && pin) {
    e.preventDefault(); let k = pin.dataset.pin, dir = pin.dataset.dir;
    if (e.altKey) { breakPin(k, dir); return; }
    if (wire) { join(k, dir); return; }
    if (e.ctrlKey && dir === 'in' && S.st.links[k]) { const from = S.st.links[k]; push(); delete S.st.links[k]; changed(); k = from; dir = 'out'; }
    startWire(k, dir); drag = { kind: 'wire', x: e.clientX, y: e.clientY, moved: false }; return;
  }
  if (wire) endWire();
  if (e.button === 0 && held && !node) { const t = Object.entries(G.NODES).find(([, d]) => d.key?.toLowerCase() === held && !d.hidden); if (t) { push(); create(t[0], toWorld(e)); changed(); return; } }
  if (e.button === 0 && node) { const n = S.st.nodes[node.dataset.node]; if (S.sel !== node.dataset.node) { S.sel = node.dataset.node; $$('.ue-node').forEach(q => q.classList.toggle('sel', q === node)); renderDetails(); } drag = { kind: 'node', el: node, n, x: e.clientX, y: e.clientY, ox: n.x, oy: n.y, before: snap(), moved: false }; graph.setPointerCapture(e.pointerId); return; }
  drag = { kind: 'pan', button: e.button, x: e.clientX, y: e.clientY, ox: px, oy: py, moved: false, target: e.target }; graph.setPointerCapture(e.pointerId); if (e.button) e.preventDefault();
});
addEventListener('pointermove', e => {
  if (wire && (drag?.kind === 'wire' || wire.pt)) { wire.pt = toWorld(e); if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true; wires(); }
  if (!drag || drag.kind === 'wire') return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 4) return; drag.moved = true;
  if (drag.kind === 'node') { drag.n.x = Math.round(drag.ox + dx / zoom); drag.n.y = Math.round(drag.oy + dy / zoom); drag.el.style.left = `${drag.n.x}px`; drag.el.style.top = `${drag.n.y}px`; wires(); } else { px = drag.ox + dx; py = drag.oy + dy; place(); }
});
addEventListener('pointerup', e => {
  const d = drag; drag = null; if (!d) return;
  if (d.kind === 'wire' && wire) {
    if (!d.moved) { wire.pt = null; return; }   // click, then click: also fine on a touch screen
    const el = document.elementFromPoint(e.clientX, e.clientY), t = el?.closest('.pin') || el?.closest('.row')?.querySelector('.pin');
    if (t) join(t.dataset.pin, t.dataset.dir); else if (el?.closest('#graph') && !el.closest('.ue-node')) { const from = { ...wire }, w = toWorld(e); endWire(); nodeMenu(e.clientX, e.clientY, w, from); } else endWire();
  } else if (d.kind === 'node' && d.moved) { S.undo.push(d.before); S.redo = []; const { x: nx, y: ny } = d.n, id = d.el.dataset.node, a = S.st.applied.nodes[id]; if (a) { a.x = nx; a.y = ny; } store.set(key(), S.st); renderChrome(); }   // moving a node is not a material change
  else if (d.kind === 'pan' && !d.moved) {
    if (d.button === 2) { const el = document.elementFromPoint(e.clientX, e.clientY), pin = el?.closest('.pin'), node = el?.closest('.ue-node'); if (pin) menu([[x('breakL'), () => breakPin(pin.dataset.pin, pin.dataset.dir)]], e.clientX, e.clientY); else if (node) contextNode(node.dataset.node, e.clientX, e.clientY); else nodeMenu(e.clientX, e.clientY, toWorld(e)); }
    else if (d.button === 0) { S.sel = null; $$('.ue-node.sel').forEach(n => n.classList.remove('sel')); renderDetails(); }
  }
});
addEventListener('pointercancel', () => { drag = null; if (wire) endWire(); });
graph.oncontextmenu = e => e.preventDefault(); graph.onauxclick = e => e.preventDefault();
function contextNode(id, cx, cy) {
  const n = S.st.nodes[id], items = []; S.sel = id; renderNodes(); renderDetails();
  if (G.NODES[n.type].param) items.push(['Convert to Parameter', () => { push(); G.convertToParameter(S.st, id); changed(); const i = $('#details [data-p="name"]'); i?.focus(); i?.select(); }]);
  if (n.type === 'Root') { if (!S.st.mat.substrate && S.st.mat.blend === 'Opaque') items.push(['Convert to Substrate', () => { push(); G.convertToSubstrate(S.st); S.sel = null; changed(); fit(); }]); }
  else items.push([x('del'), () => remove(id), 'Del']);
  if (items.length) menu(items, cx, cy);
}
function remove(id) { if (!S.st.nodes[id] || S.st.nodes[id].type === 'Root') return; push(); G.removeNode(S.st, id); S.sel = null; changed(); }
$('#log').onclick = e => { const b = e.target.closest('[data-node]'); if (b) { if (S.st.tab !== 'M') openTab('M'); S.sel = b.dataset.node; renderNodes(); renderDetails(); } };

// ─── Details ─────────────────────────────────────────────────────────────────
const row = (label, body, extra = '') => `<div class="d-row ${extra}"><span>${label}</span><div>${body}</div></div>`;
const select = (attr, list, v) => `<select ${attr}>${list.map(o => { const [k, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
const numF = (attr, v, max = 1, st = 0.01) => `<input type="range" min="0" max="${max}" step="${st}" value="${v}" ${attr} aria-label="${attr.match(/"(.+?)"/)?.[1]}"><input type="number" step="${st}" value="${+(+v).toFixed(4)}" ${attr}>`;
const check = (attr, v) => `<input type="checkbox" ${attr}${v ? ' checked' : ''}>`;
const linText = c => `<small class="lin">${x('linear')}: ${G.hexLinear(c).map(v => v.toFixed(3)).join(' · ')}</small>`;
const rangeFor = n => /ior|refrac/i.test(n) ? 2.5 : /tiling|emiss|intens|strength/i.test(n) ? 10 : 1;
function renderDetails() {
  const st = S.st, el = $('#details'), n = S.sel && st.nodes[S.sel]; let h = `<h3>Details</h3>`;
  if (st.tab !== 'M' && st.texs[st.tab]) {
    const t = st.texs[st.tab];
    h += `<h4>Compression</h4>${row('Compression Settings', select('data-t="comp"', Object.entries(G.COMPRESSION), t.comp), 'stack')}<h4>Texture</h4>${row('sRGB', check('data-t="srgb"', t.srgb))}<h4>Adjustments</h4>${row('Flip Green Channel', check('data-t="flip"', t.flip))}<p class="d-note">${x(t.comp === 'normal' ? 'convN' : t.srgb ? 'convSrgb' : 'convLin')}</p>${row('Sampler Type', `<b>${G.samplerFor(t)}</b>`)}${step().audit ? `<p class="d-score">${x('correct')}: <b>${auditCount(st)} / ${st.assets.length}</b></p>` : ''}`;
  } else if (st.insts[st.tab]) {
    const over = st.insts[st.tab].over, ps = G.paramsOf(appliedState(st));
    h += row('Parent', `<button type="button" class="link" data-parent>${esc(st.name)}</button>`) + `<h4>Parameter Groups</h4>` + (ps.length ? `<p class="d-note">${x('ticks')}</p>` : `<p class="d-note">${x('noParams')}</p>`);
    for (const p of ps) { const on = over[p.name] !== undefined, v = on ? over[p.name] : p.def, a = `data-o="${esc(p.name)}"${on ? '' : ' disabled'}`; h += `<div class="d-over${on ? ' on' : ''}"><label><input type="checkbox" data-tick="${esc(p.name)}"${on ? ' checked' : ''}> ${esc(p.name)}</label><div>${p.type === 'VectorParam' ? `<input type="color" value="${v}" ${a} aria-label="${esc(p.name)}">` : p.type === 'SwitchParam' ? `<input type="checkbox" ${a}${v ? ' checked' : ''} aria-label="${esc(p.name)}">` : p.type === 'TextureParam' ? select(a, st.assets, v) : numF(a, v, rangeFor(p.name))}</div></div>`; }
  } else if (n && n.type !== 'Root') {
    const p = n.props, d = G.NODES[n.type]; h += `<h4>${d.title}</h4>`;
    if (p.name !== undefined) h += row('Parameter Name', `<input type="text" data-p="name" value="${esc(p.name)}" maxlength="32">`);
    if (p.value !== undefined) h += row(p.name !== undefined ? 'Default Value' : 'Value', numF('data-p="value"', p.value, rangeFor(p.name || (Object.entries(st.links).some(([to, f]) => to === 'root:Refraction' && f.startsWith(S.sel + ':')) ? 'ior' : ''))), 'stack');
    if (p.color !== undefined) h += row(p.name !== undefined ? 'Default Value' : 'Constant', `<input type="color" data-p="color" value="${p.color}">${linText(p.color)}`);
    if (p.on !== undefined) h += row('Default Value', check('data-p="on"', p.on));
    if (p.tex !== undefined) h += row('Texture', select('data-p="tex"', st.assets.includes(p.tex) ? st.assets : [p.tex, ...st.assets], p.tex), 'stack') + row('Sampler Type', select('data-p="sampler"', G.SAMPLERS, p.sampler), 'stack');
    if (p.u !== undefined) h += row('UTiling', `<input type="number" step="0.5" data-p="u" value="${p.u}">`) + row('VTiling', `<input type="number" step="0.5" data-p="v" value="${p.v}">`);
    if (p.exp !== undefined) h += row('Exponent', `<input type="number" step="0.5" min="0.1" data-p="exp" value="${p.exp}">`) + row('Base Reflect Fraction', `<input type="number" step="0.01" data-p="base" value="${p.base}">`);
    for (const k of ['A', 'B', 'Alpha']) if (p[k] !== undefined) h += row(`Const ${k}`, st.links[`${S.sel}:${k}`] ? `<small>${x('linked')}</small>` : `<input type="number" step="0.05" data-p="${k}" value="${p[k]}">`);
    if (d.param) h += `<button type="button" class="d-btn" data-convert>Convert to Parameter</button>`;
  } else {
    const m = st.mat, tr = G.isTranslucent(m);
    h += `<h4>Material</h4>${row('Material Domain', '<b>Surface</b>')}${m.substrate ? row('Blend Mode', `<b>Opaque</b>`) + row('Substrate', '<b>Slab</b>') : row('Blend Mode', select('data-m="blend"', G.BLEND, m.blend)) + row('Shading Model', select('data-m="shading"', G.SHADING, m.shading))}${row('Two Sided', check('data-m="twoSided"', m.twoSided))}${m.blend === 'Masked' ? row('Opacity Mask Clip Value', `<input type="number" step="0.05" min="0" max="1" data-m="clip" value="${m.clip}">`) : ''}`;
    if (tr) h += `<h4>Translucency</h4>${row('Lighting Mode', select('data-m="lighting"', G.LIGHTING, m.lighting), 'stack')}<h4>Refraction</h4>${row('Refraction Method', select('data-m="refraction"', G.REFRACTION, m.refraction), 'stack')}`;
    h += `<p class="d-note">${x('rootNote')}</p>`;
  }
  el.innerHTML = h;
}
// One undo step per gesture on a slider or color.
let gesture = false; const begin = () => { if (!gesture) { push(); gesture = true; } };
const value = t => t.type === 'checkbox' ? t.checked : t.type === 'range' || t.type === 'number' ? (t.value === '' || !Number.isFinite(+t.value) ? null : +t.value) : t.value;
function edit(e, final) {
  const t = e.target, d = t.dataset, v = value(t); if (v === null || (final && !gesture && t.type !== 'checkbox' && t.tagName !== 'SELECT')) return;
  const st = S.st, twin = () => t.parentElement.querySelectorAll('input').forEach(o => { if (o !== t && (o.type === 'range' || o.type === 'number')) o.value = v; });
  if (d.p) {
    const n = st.nodes[S.sel]; begin(); n.props[d.p] = d.p === 'name' ? v.trim() || 'Param' : v; if (d.p === 'tex') n.props.sampler = G.samplerFor(st.texs[v]); twin();
    changed({ details: final && t.type !== 'text' }); if (d.p === 'color') { const s = t.parentElement?.querySelector('.lin'); if (s) s.outerHTML = linText(v); }
  } else if (d.m) { begin(); st.mat[d.m] = v; if (d.m === 'blend' && !G.isTranslucent(st.mat) && st.mat.shading === 'Thin Translucent') st.mat.shading = 'Default Lit'; changed({ details: t.tagName === 'SELECT' || final }); }
  else if (d.t) { begin(); const x1 = st.texs[st.tab]; d.t === 'comp' ? G.setCompression(x1, v) : x1[d.t] = v; changed(); renderAsset(); }
  else if (d.o !== undefined) { begin(); const sw = t.type === 'checkbox'; st.insts[st.tab].over[d.o] = v; twin(); const n = known(); changed({ details: false }); renderAsset(); renderTiles(); say(sw ? x('instSw') + n : x('instVal')); }
  else if (d.tick !== undefined) { begin(); const o = st.insts[st.tab].over; if (v) o[d.tick] = G.paramsOf(appliedState(st)).find(p => p.name === d.tick).def; else delete o[d.tick]; known(); changed(); renderAsset(); renderTiles(); }
}
$('#details').addEventListener('input', e => edit(e, false));
$('#details').addEventListener('change', e => { if (gesture && !['checkbox'].includes(e.target.type) && e.target.tagName !== 'SELECT') store.set(key(), S.st); gesture = false; });
$('#details').onclick = e => { if (e.target.closest('[data-parent]')) openTab('M'); if (e.target.closest('[data-convert]')) { push(); G.convertToParameter(S.st, S.sel); changed(); const i = $('#details [data-p="name"]'); i?.focus(); i?.select(); } };

$('#apply').onclick = () => { if (!isDirty(S.st)) { say(x('noChange')); return; } push(); applyGraph(S.st); const n = known(); changed(); renderTiles(); renderAsset(); say(x('compiled') + n); };
$('#view-bar').onchange = e => { const st = S.st; if (e.target.id === 'view-mode') { st.view = e.target.value; if (st.view === 'Shader Complexity' && G.isTranslucent(st.mat)) st.flags.sawCost = true; changed({ graph: false, details: false }); } if (e.target.id === 'scene') { push(); st.scene = e.target.value; if (LEVELS[st.scene]) known(); changed({ graph: false }); } };
$('#view-bar').onclick = e => { const b = e.target.closest('[data-shape]'); if (b) { S.st.shape = b.dataset.shape; changed({ graph: false, details: false }); } };
$('#slots').onchange = e => { const i = e.target.dataset.slot; if (i !== undefined) { push(); S.st.slots[+i] = e.target.value; changed({ graph: false, details: false }); renderAsset(); } };

// ─── Texture Editor and instance table ───────────────────────────────────────
let texCanvas = null;
function renderAsset() {
  const st = S.st, el = $('#asset'); el.hidden = st.tab === 'M'; graph.hidden = !el.hidden; if (el.hidden) { el.innerHTML = ''; return; }
  if (st.texs[st.tab]) {
    el.className = 'ue-asset tex-ed';
    el.innerHTML = `<div class="ue-bar">${['RGB', 'R', 'G', 'B', 'A'].map(c => `<button type="button" data-chan="${c}" aria-pressed="${c === S.chan}">${c}</button>`).join('')}<span>${esc(FILES[st.tab])} · 512 × 512</span></div><div class="tex-body"><canvas width="${SIZE}" height="${SIZE}" aria-label="${esc(st.tab)}"></canvas><div class="tex-read" id="read"></div></div>`;
    texCanvas = el.querySelector('canvas'); const g = texCanvas.getContext('2d'), im = g.createImageData(SIZE, SIZE), p = pixels(st.tab).data, k = 'RGBA'.indexOf(S.chan), flip = st.texs[st.tab].flip;
    for (let i = 0; i < p.length; i += 4) { const gr = flip ? 255 - p[i + 1] : p[i + 1], c = [p[i], gr, p[i + 2], p[i + 3]]; for (let j = 0; j < 3; j++) im.data[i + j] = S.chan === 'RGB' ? c[j] : c[k]; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0); read(null);
    texCanvas.onpointermove = e => { const r = texCanvas.getBoundingClientRect(); read(Math.floor((e.clientX - r.left) / r.width * SIZE), Math.floor((e.clientY - r.top) / r.height * SIZE)); };
    el.querySelector('.ue-bar').onclick = e => { const b = e.target.closest('[data-chan]'); if (b) { S.chan = b.dataset.chan; renderAsset(); } };
  } else {
    const ps = G.paramsOf(appliedState(st)), names = Object.keys(st.insts), cell = (p, v) => p.type === 'VectorParam' ? `<i class="sw" style="background:${v}"></i> ${v}` : p.type === 'SwitchParam' ? (v ? 'True' : 'False') : typeof v === 'number' ? +v.toFixed(3) : esc(v);
    el.className = 'ue-asset inst-ed';
    el.innerHTML = `<h3>${x('tableHead')}</h3>${ps.length ? `<div class="scroll"><table><thead><tr><th></th><th>${esc(st.name)}</th>${names.map(n => `<th class="${n === st.tab ? 'cur' : ''}"><button type="button" data-inst="${esc(n)}">${esc(n)}</button></th>`).join('')}</tr></thead><tbody>${ps.map(p => `<tr><th>${esc(p.name)}</th><td class="own">${cell(p, p.def)}</td>${names.map(n => { const o = st.insts[n].over[p.name]; return `<td class="${o !== undefined ? 'over' : 'inh'}">${cell(p, o ?? p.def)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p>${x('tableNote')}</p>` : `<p>${x('noParams')}</p>`}`;
    el.onclick = e => { const b = e.target.closest('[data-inst]'); if (b) openTab(b.dataset.inst); };
  }
}
function read(px0, py0) {
  const st = S.st, box = $('#read'); if (!box) return; const t = st.texs[st.tab], has = px0 !== null && px0 >= 0 && py0 >= 0 && px0 < SIZE && py0 < SIZE, i = has ? (py0 * SIZE + px0) * 4 : (150 * SIZE + 100) * 4, raw = [...pixels(st.tab).data.slice(i, i + 4)].map(v => v / 255), out = G.readTexel(t, raw, G.samplerFor(t));
  const chans = S.chan === 'RGB' ? [0, 1, 2] : ['RGBA'.indexOf(S.chan)], bar = (v, c) => { const f = t.comp === 'normal' && c !== 3 ? (v + 1) / 2 : v; return `<i style="--w:${Math.max(0, Math.min(1, f)) * 100}%"></i>`; };
  box.innerHTML = `<table><tr><th></th><th>${x('file')}<small>${x('fileSub')}</small></th><th></th><th>${x('shader')}<small>${x('shaderSub')}</small></th></tr>${chans.map(c => `<tr class="k${'RGBA'[c]}"><th>${'RGBA'[c]}</th><td>${raw[c].toFixed(2)}<small>${Math.round(raw[c] * 255)}</small><i style="--w:${raw[c] * 100}%"></i></td><td>→</td><td class="${Math.abs(raw[c] - out[c]) > 0.01 ? 'moved' : ''}">${(Math.abs(out[c]) < 0.005 ? 0 : out[c]).toFixed(2)}${bar(out[c], c)}</td></tr>`).join('')}</table><p>${has ? `x ${px0} · y ${py0}` : x('hover')}</p>`;
}

// ─── Keyboard ────────────────────────────────────────────────────────────────
let inside = false; $('#workspace').addEventListener('pointerenter', () => { inside = true; }); $('#workspace').addEventListener('pointerleave', () => { inside = false; });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeMenu(); if (wire) endWire(); return; }
  if (!inside && !$('#workspace').contains(document.activeElement)) return;
  const typing = e.target.closest?.('input:not([type=range]):not([type=checkbox]),select,textarea'), c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (typing) return;
  if (c && k === 'z') { e.preventDefault(); e.shiftKey ? travel(S.redo, S.undo) : travel(S.undo, S.redo); return; }
  if (c && k === 'y') { e.preventDefault(); travel(S.redo, S.undo); return; }
  if (c || e.altKey || S.st.tab !== 'M') return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel) { e.preventDefault(); remove(S.sel); } else if (e.key === 'Home') { e.preventDefault(); fit(); } else if (/^[13stvlmuo]$/.test(k)) held = k;
});
addEventListener('keyup', () => { held = null; }); addEventListener('blur', () => { held = null; });
new ResizeObserver(() => fit()).observe(graph);
onLangChange(() => { closeMenu(); all(); });
enter();
if (!vp) $('#view').innerHTML = `<p class="gl-fail">${x('glFail')}</p>`;
window.__ueLab = { S, vp, enter };
