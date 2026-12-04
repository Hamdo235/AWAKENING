// IMPACT — preuve de concept : VRoid (VRM 1.0) + MToon + animations Mixamo reciblées + images clés.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils, VRMHumanBoneName } from '@pixiv/three-vrm';
import { BakedClip, toVRMClip } from './retarget';
import { KEY_CLIPS, buildKeyClip } from './keyframes';

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const T0 = performance.now();

// ---------- rendu ----------
const canvas = $('#c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 200);

// ---------- arène : toit-dojo au crépuscule (procédural) ----------
const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { top: { value: new THREE.Color('#1b2a6b') }, mid: { value: new THREE.Color('#e8607a') }, low: { value: new THREE.Color('#ffc26b') } },
  vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top,mid,low; varying vec3 vp; void main(){ float h=vp.y; vec3 c=mix(low,mid,smoothstep(-.02,.12,h)); c=mix(c,top,smoothstep(.12,.55,h)); gl_FragColor=vec4(c,1.); }',
}));
scene.add(sky);
const sun = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshBasicMaterial({ color: '#fff1c9', fog: false }));
sun.position.set(-14, 7, -70); scene.add(sun);
// silhouettes de ville (InstancedMesh : 1 appel de dessin)
{
  const n = 90, g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshBasicMaterial({ color: '#3a2251' });
  const im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); let s = 7;
  const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const far = i < 45; const w = 2 + r() * 4, h = (far ? 8 : 4) + r() * (far ? 22 : 12);
    o.position.set(-60 + r() * 120, h / 2 - 6, far ? -55 - r() * 10 : -32 - r() * 8); o.scale.set(w, h, w); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color(far ? '#5b3a6e' : '#2a1838'));
  }
  scene.add(im);
}
// sol du dojo : texture procédurale (planches + cercle de combat)
function floorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!;
  x.fillStyle = '#b77b4f'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#a96f45' : '#bf8455'; x.fillRect(0, i * 32, 512, 30); x.fillStyle = '#7a4a2b'; x.fillRect(0, i * 32 + 30, 512, 2); }
  x.strokeStyle = '#f4ead8'; x.lineWidth = 10; x.beginPath(); x.arc(256, 256, 200, 0, 7); x.stroke();
  x.lineWidth = 4; x.beginPath(); x.arc(256, 256, 180, 0, 7); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 64), new THREE.MeshToonMaterial({ map: floorTexture() }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const rim = new THREE.Mesh(new THREE.CylinderGeometry(7.05, 7.3, 0.5, 64, 1, true), new THREE.MeshToonMaterial({ color: '#4a2a3a' }));
rim.position.y = -0.25; scene.add(rim);
// poteaux et cordes lumineuses
for (const sx of [-5.2, 5.2]) for (const sz of [-2.6]) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 12), new THREE.MeshToonMaterial({ color: '#c23a3a' }));
  p.position.set(sx, 1.2, sz); scene.add(p);
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe8a8' }));
  l.position.set(sx, 2.5, sz); scene.add(l);
}
const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 10.4, 6), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
rope.rotation.z = Math.PI / 2; rope.position.set(0, 2.0, -2.6); scene.add(rope);

const hemi = new THREE.HemisphereLight('#ffd7c2', '#4b3561', 1.1); scene.add(hemi);
const key = new THREE.DirectionalLight('#fff2e0', 2.4); key.position.set(-3, 5, 6); scene.add(key);
const back = new THREE.DirectionalLight('#ff8fb0', 1.3); back.position.set(4, 3, -5); scene.add(back);

function blob() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(30,10,30,.55)'); g.addColorStop(1, 'rgba(30,10,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.01; return m;
}

// ---------- combattants ----------
interface Fighter { vrm: VRM; mixer: THREE.AnimationMixer; actions: Map<string, THREE.AnimationAction>; cur?: THREE.AnimationAction; curName: string; shadow: THREE.Mesh; base: THREE.Vector3; restContact: number; ground: boolean; face: number; tLoad: number }
const BAKED: Record<string, BakedClip> = {};
const MIXAMO = ['mxf_idle', 'mxf_punch', 'mxf_kick', 'mxf_block', 'mxf_hit', 'mxf_knockdown', 'mxf_getup', 'mx_idle', 'mx_walk', 'mx_run', 'mx_samba_fbx', 'mx_mixamo_fbx'];
const LABELS: Record<string, string> = {
  mxf_idle: 'Garde', mxf_punch: 'Poing', mxf_kick: 'Pied', mxf_block: 'Blocage', mxf_hit: 'Touché', mxf_knockdown: 'À terre', mxf_getup: 'Relevé', mx_idle: 'Attente', mx_idle2: 'Attente 2', mx_walk: 'Marche', mx_run: 'Course', mx_samba_fbx: 'Samba (FBX)', mx_mixamo_fbx: 'Clip FBX 2',
  kf_stance: 'Garde', kf_jump: 'Saut', kf_punch: 'Direct', kf_kick: 'Coup de pied', kf_block: 'Blocage', kf_hit: 'Touché', kf_knockdown: 'À terre', kf_getup: 'Relevé',
};
const GROUNDED = new Set(['mx_idle', 'mx_walk', 'mxf_idle', 'mxf_block']);
const fighters: Fighter[] = [];
const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p));
let modelUrl = './models/fighter.vrm';

async function loadFighter(url: string, x: number, face: number): Promise<Fighter> {
  const t = performance.now();
  const gltf = await loader.loadAsync(url);
  const vrm = gltf.userData.vrm as VRM;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  vrm.scene.traverse(o => { o.frustumCulled = false; });
  const tLoad = performance.now() - t;
  // clips construits avant de placer le modèle (repère identité requis par buildKeyClip)
  const mixer = new THREE.AnimationMixer(vrm.scene);
  const actions = new Map<string, THREE.AnimationAction>();
  const all: BakedClip[] = [...Object.values(BAKED), ...KEY_CLIPS.map(k => buildKeyClip(k, vrm))];
  const endZ = new Map<string, number>();
  for (const b of all) { const t = b.tracks.find(t => t.type === 'p'); if (t && b.source === 'keyframes') endZ.set(b.name, t.values[t.values.length - 1]); }
  for (const b of all) {
    const a = mixer.clipAction(toVRMClip(b, vrm));
    if (!b.loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    actions.set(b.name, a);
  }
  vrm.humanoid.resetNormalizedPose(); vrm.update(0); vrm.scene.updateMatrixWorld(true);
  const restContact = contactY(vrm);
  vrm.scene.rotation.y = face * Math.PI / 2; vrm.scene.position.x = x;
  scene.add(vrm.scene);
  const shadow = blob(); scene.add(shadow);
  const f: Fighter = { vrm, mixer, actions, curName: '', shadow, base: new THREE.Vector3(x, 0, 0), restContact, ground: true, face, tLoad };
  mixer.addEventListener('finished', (e: any) => {
    const n = e.action.getClip().name;
    if (n === 'kf_knockdown') return; // reste au sol jusqu'à « Relevé »
    // extraction du déplacement : la position finale des hanches devient la nouvelle base
    const z = endZ.get(n) ?? 0;
    if (z) {
      f.vrm.scene.position.x += f.face * z * vrm.humanoid.normalizedRestPose.hips!.position![1];
      if (Math.abs(f.vrm.scene.position.x) > 3.5) f.vrm.scene.position.x = 0;
      play(f, 'kf_stance', 0);
    } else play(f, 'kf_stance');
  });
  return f;
}
const _w = new THREE.Vector3();
function contactY(vrm: VRM) {
  let m = Infinity;
  for (const b of ['leftFoot', 'rightFoot', 'leftToes', 'rightToes'] as VRMHumanBoneName[]) {
    const n = vrm.humanoid.getRawBoneNode(b); if (n) { n.getWorldPosition(_w); m = Math.min(m, _w.y); }
  }
  return m;
}
const FADE = 0.12;
function play(f: Fighter, name: string, fade = FADE) {
  const a = f.actions.get(name); if (!a) return;
  a.reset().setEffectiveWeight(1).play();
  if (f.cur && f.cur !== a) { if (fade > 0) f.cur.crossFadeTo(a, fade, false); else { f.cur.stop(); a.setEffectiveWeight(1); } }
  f.cur = a; f.curName = name;
  const ex = f.vrm.expressionManager;
  if (ex) {
    for (const k of ['angry', 'sad', 'surprised', 'happy']) ex.setValue(k, 0);
    if (/punch|kick|block|stance|jump/.test(name)) ex.setValue('angry', 0.6);
    if (/hit|knockdown/.test(name)) ex.setValue('surprised', 0.8);
    if (/samba/.test(name)) ex.setValue('happy', 0.9);
  }
}

// ---------- effets (test de charge) ----------
const NP = 3000;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(NP * 3), pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: '#7fd8ff', size: 0.06, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
pts.frustumCulled = false; pts.visible = false; scene.add(pts);
const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: '#bff0ff', transparent: true, blending: THREE.AdditiveBlending }));
ring.visible = false; scene.add(ring);
let fx = false, shake = 0, fxT = 0;
function fxUpdate(dt: number) {
  if (!fx) return;
  fxT += dt;
  for (let i = 0; i < NP; i++) {
    pLife[i] -= dt;
    if (pLife[i] <= 0) {
      pLife[i] = 0.4 + Math.random() * 0.8; const a = Math.random() * 6.28, b = Math.random() * 3.14, s = 2 + Math.random() * 5;
      pPos[i * 3] = 0; pPos[i * 3 + 1] = 1.2; pPos[i * 3 + 2] = 0;
      pVel[i * 3] = Math.cos(a) * Math.sin(b) * s; pVel[i * 3 + 1] = Math.cos(b) * s; pVel[i * 3 + 2] = Math.sin(a) * Math.sin(b) * s;
    }
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
  }
  pGeo.attributes.position.needsUpdate = true;
  const k = (fxT % 0.6) / 0.6; ring.scale.setScalar(0.2 + k * 3); (ring.material as THREE.MeshBasicMaterial).opacity = 1 - k; ring.position.set(0, 1.2, 0);
  if (k < 0.05) shake = 0.12;
}

// ---------- caméra latérale ----------
function cameraUpdate(dt: number) {
  const xs = fighters.map(f => f.vrm.humanoid.getRawBoneNode('hips')!.getWorldPosition(_w).x);
  const mid = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  const spread = xs.length > 1 ? Math.abs(xs[0] - xs[1]) : 0;
  const dist = Math.max(6.2, 4.4 + spread * 1.4) / Math.min(1, camera.aspect / 1.6);
  camera.position.x += (mid - camera.position.x) * Math.min(1, dt * 4);
  camera.position.y = 1.25; camera.position.z = dist;
  shake *= Math.pow(0.002, dt);
  camera.lookAt(camera.position.x + (Math.random() - .5) * shake, 1.0 + (Math.random() - .5) * shake, 0);
}

// ---------- mesures ----------
const frames: number[] = [];
let groundFix = true;
const stats = { vrmLoadMs: 0, firstFrameMs: 0, animLoadMs: 0 };
function texMemMB() {
  let b = 0; const seen = new Set<any>();
  scene.traverse((o: any) => {
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) for (const k in m) { const t = (m as any)[k]; if (t && t.isTexture && !seen.has(t) && t.image) { seen.add(t); const w = t.image.width || 0, h = t.image.height || 0; b += w * h * 4 * (t.generateMipmaps !== false ? 1.33 : 1); } }
    if (o.isMesh && o.material?.uniforms) for (const k in o.material.uniforms) { const t = o.material.uniforms[k]?.value; if (t && t.isTexture && !seen.has(t) && t.image) { seen.add(t); b += (t.image.width || 0) * (t.image.height || 0) * 4 * 1.33; } }
  });
  return +(b / 1048576).toFixed(1);
}
function report() {
  const s = [...frames].sort((a, b) => a - b);
  const avg = s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    date: new Date().toString(), ua: navigator.userAgent,
    gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    standalone: matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true,
    screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, pixelRatio,
    fighters: fighters.length, effects: fx, clip: fighters[0]?.curName,
    fpsAvg: avg ? +(1000 / avg).toFixed(1) : 0, frameP95ms: +(s[Math.floor(s.length * .95)] || 0).toFixed(1), frameMaxMs: +(s[s.length - 1] || 0).toFixed(1),
    drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, textureMemEstimateMB: texMemMB(),
    jsHeapMB: (performance as any).memory ? +((performance as any).memory.usedJSHeapSize / 1048576).toFixed(1) : 'non disponible (Safari)',
    ...stats, loadPerFighterMs: fighters.map(f => Math.round(f.tLoad)),
  };
}

// ---------- interface ----------
function buildUI() {
  const mk = (names: string[], el: string) => { $(el).innerHTML = names.map(n => `<button data-c="${n}">${LABELS[n] ?? n}</button>`).join(''); };
  mk(MIXAMO.filter(n => BAKED[n]), '#mx');
  mk(KEY_CLIPS.map(k => k.name), '#kf');
  document.querySelectorAll<HTMLButtonElement>('[data-c]').forEach(b => b.onclick = () => { fighters.forEach(f => play(f, b.dataset.c!)); mark(); });
}
function mark() { document.querySelectorAll<HTMLButtonElement>('[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === fighters[0]?.curName)); }
$('#stress').onclick = async () => {
  if (fighters.length < 2) {
    $('#stress').textContent = 'Chargement…';
    const f = await loadFighter(modelUrl, 1.1, -1); fighters.push(f); fighters[0].base.x = -1.1; fighters[0].vrm.scene.position.x = -1.1;
    play(f, fighters[0].curName || 'kf_stance');
    fx = true; pts.visible = ring.visible = true;
    $('#stress').textContent = '1 combattant';
  } else {
    const f = fighters.pop()!; scene.remove(f.vrm.scene); scene.remove(f.shadow); VRMUtils.deepDispose(f.vrm.scene);
    fighters[0].base.x = 0; fighters[0].vrm.scene.position.x = 0;
    fx = false; pts.visible = ring.visible = false; $('#stress').textContent = '2 combattants + effets';
  }
  frames.length = 0;
};
$('#ground').onclick = () => { groundFix = !groundFix; $('#ground').textContent = 'Ancrage pieds : ' + (groundFix ? 'oui' : 'non'); };
$('#res').onclick = () => { pixelRatio = pixelRatio >= 2 ? 1 : pixelRatio + 0.5; renderer.setPixelRatio(pixelRatio); resize(); $('#res').textContent = 'Résolution ×' + pixelRatio; frames.length = 0; };
$('#rep').onclick = () => {
  const r = JSON.stringify(report(), null, 1); ($('#out') as HTMLTextAreaElement).value = r; $('#repbox').hidden = false;
  navigator.clipboard?.writeText(r).then(() => { $('#copied').textContent = 'Copié dans le presse-papiers.'; }, () => { $('#copied').textContent = 'Copie auto impossible : sélectionne le texte.'; });
};
$('#close').onclick = () => { $('#repbox').hidden = true; };
// import d'animations Mixamo FBX et de personnages VRM par l'utilisateur
($('#fbx') as HTMLInputElement).onchange = async (ev) => {
  const files = [...((ev.target as HTMLInputElement).files || [])];
  const [{ FBXLoader }, { bakeMixamo }] = await Promise.all([import('three/examples/jsm/loaders/FBXLoader.js'), import('./retarget')]);
  for (const file of files) {
    try {
      const url = URL.createObjectURL(file); const g = await new FBXLoader().loadAsync(url); URL.revokeObjectURL(url);
      const name = 'user_' + file.name.replace(/\.fbx$/i, '');
      const b = bakeMixamo(g, g.animations[0], name, file.name, { inPlace: true, loop: false });
      BAKED[name] = b; LABELS[name] = file.name.replace(/\.fbx$/i, '');
      for (const f of fighters) { const a = f.mixer.clipAction(toVRMClip(b, f.vrm)); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; f.actions.set(name, a); }
      MIXAMO.push(name);
    } catch (e) { alertMsg('FBX illisible : ' + file.name + ' (' + e + ')'); }
  }
  buildUI(); mark();
};
($('#vrmf') as HTMLInputElement).onchange = async (ev) => {
  const file = (ev.target as HTMLInputElement).files?.[0]; if (!file) return;
  modelUrl = URL.createObjectURL(file);
  for (const f of fighters.splice(0)) { scene.remove(f.vrm.scene); scene.remove(f.shadow); VRMUtils.deepDispose(f.vrm.scene); }
  try { const f = await loadFighter(modelUrl, 0, 1); fighters.push(f); play(f, 'kf_stance'); fx = false; pts.visible = ring.visible = false; $('#stress').textContent = '2 combattants + effets'; mark(); }
  catch (e) { alertMsg('VRM illisible : ' + e); }
};
function alertMsg(s: string) { $('#msg').textContent = s; setTimeout(() => { $('#msg').textContent = ''; }, 6000); }

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- boucle ----------
let last = performance.now();
let hudT = 0, first = true, paused = false;
function tick() {
  const now = performance.now(); const dt = Math.min((now - last) / 1000, 1 / 20); last = now;
  if (!paused) step(dt);
  renderer.render(scene, camera);
  if (first) { first = false; stats.firstFrameMs = Math.round(performance.now() - T0); }
  frames.push(dt * 1000); if (frames.length > 240) frames.shift();
  hudT += dt; if (hudT > 0.5) { hudT = 0; hud(); }
  requestAnimationFrame(tick);
}
function step(dt: number) {
  for (const f of fighters) {
    f.mixer.update(dt);
    f.vrm.update(dt); // ressorts (cheveux, vêtements), expressions, contraintes
    // Ancrage au sol : clips « au sol » -> pied le plus bas verrouillé au sol ;
    // tous les autres -> anti-pénétration (on ne fait que remonter, jamais descendre).
    f.vrm.scene.position.y = 0;
    if (groundFix) {
      f.vrm.scene.updateMatrixWorld(true);
      const lift = f.restContact - contactY(f.vrm);
      f.vrm.scene.position.y = GROUNDED.has(f.curName) ? lift : Math.max(0, lift);
    }
    const hp = f.vrm.humanoid.getRawBoneNode('hips')!.getWorldPosition(_w);
    f.shadow.position.set(hp.x, 0.01, hp.z); f.shadow.scale.setScalar(Math.max(0.4, 1.2 - hp.y * 0.3));
  }
  fxUpdate(dt);
  cameraUpdate(dt);
}
function hud() {
  const r = report();
  $('#hud').textContent = `${r.fpsAvg} i/s · p95 ${r.frameP95ms} ms · ${r.drawCalls} appels · ${(r.triangles / 1000).toFixed(0)}k tri · tex ≈${r.textureMemEstimateMB} Mo`;
}

// ---------- démarrage ----------
(async () => {
  try {
    const ta = performance.now();
    const names = [...MIXAMO];
    const res = await Promise.all(names.map(n => fetch(`./anims/${n}.json`).then(r => r.ok ? r.json() : null).catch(() => null)));
    res.forEach((b, i) => { if (b) BAKED[names[i]] = b; });
    stats.animLoadMs = Math.round(performance.now() - ta);
    const tv = performance.now();
    fighters.push(await loadFighter(modelUrl, 0, 1));
    stats.vrmLoadMs = Math.round(performance.now() - tv);
    buildUI(); resize(); play(fighters[0], 'kf_stance'); mark();
    camera.position.set(0, 1.25, 6.2);
    $('#load').hidden = true;
    (window as any).POC = { fighters, play, step, report, renderer, scene, camera, BAKED, contactY, setGround: (v: boolean) => { groundFix = v; }, GROUNDED, pause: (v: boolean) => { paused = v; } };
    tick();
  } catch (e: any) { $('#load').textContent = 'Erreur : ' + (e?.message || e); console.error(e); }
})();
