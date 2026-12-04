// IMPACT — phase 1 : boucle fixe 60 Hz, un combattant jouable contre un mannequin d'entraînement.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import type { BakedClip } from './retarget';
import { AIR_CLIPS, buildKeyClip } from './keyframes';
import { Fighter } from './fighter';
import { MOVES } from './moves';
import { bindTouch, poll, Btn, Frame } from './input';
import { resolve, separate, HitEvent } from './combat';
import { buildStage, blobShadow, Fx, SideCamera } from './stage';
import { unlock, sfx } from './audio';

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const DT = 1 / 60;

// ---------- rendu ----------
const canvas = $('#c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
let pixelRatio = Math.min(2, devicePixelRatio || 1);
renderer.setPixelRatio(pixelRatio);
const scene = new THREE.Scene();
buildStage(scene);
const camera = new SideCamera(innerWidth / innerHeight);
const fx = new Fx(scene);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.cam.aspect = w / h; camera.cam.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- chargement ----------
const ANIMS = ['mxf_idle', 'mxf_punch', 'mxf_kick', 'mxf_block', 'mxf_hit', 'mxf_knockdown', 'mxf_getup'];
const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p));

async function loadFighter(baked: Record<string, BakedClip>, name: string, isPlayer: boolean, x: number, tint?: THREE.Color) {
  const gltf = await loader.loadAsync('./models/fighter.vrm');
  const vrm = gltf.userData.vrm as VRM;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  vrm.scene.traverse(o => { o.frustumCulled = false; });
  if (tint) {
    // le mannequin : mêmes formes, vêtements recolorés (les matériaux sont propres à chaque chargement)
    vrm.scene.traverse(o => {
      const m = (o as THREE.Mesh).material; if (!m) return;
      for (const mat of Array.isArray(m) ? m : [m]) {
        if (/CLOTH/.test(mat.name) && (mat as any).color) { (mat as any).color.copy(tint); if ((mat as any).shadeColorFactor) (mat as any).shadeColorFactor.copy(tint).multiplyScalar(0.55); }
      }
    });
  }
  // les poses clés se construisent avant de placer le modèle (repère identité)
  const clips: Record<string, BakedClip> = { ...baked };
  for (const k of AIR_CLIPS) clips[k.name] = buildKeyClip(k, vrm);
  const shadow = blobShadow(); scene.add(shadow);
  const f = new Fighter(vrm, clips, name, isPlayer, x, shadow);
  scene.add(vrm.scene);
  return f;
}

// ---------- état du jeu ----------
let player: Fighter, dummy: Fighter;
let hitstop = 0, simFrame = 0;
type DummyMode = 'stand' | 'block' | 'random';
let dummyMode: DummyMode = 'stand';
let showBoxes = false;
const NONE: Record<Btn, boolean> = { punch: false, kick: false, guard: false, jump: false };
let comboShown = 0, comboTimer = 0;

function dummyInput(): Frame {
  const f: Frame = { x: 0, up: false, down: false, held: { ...NONE }, pressed: { ...NONE } };
  if (dummyMode === 'block') f.held.guard = true;
  if (dummyMode === 'random') {
    // garde quand on l'attaque de près, contre parfois après avoir été touché
    const near = Math.abs(player.x - dummy.x) < 1.6;
    const sinceHurt = simFrame - dummy.lastHurt;
    if (near && player.state === 'attack' && (simFrame >> 5) % 3 !== 0) f.held.guard = true;
    if (near && sinceHurt > 20 && sinceHurt < 40 && Math.random() < 0.08) f.pressed.punch = true;
  }
  return f;
}

function onHit(e: HitEvent) {
  hitstop = Math.max(hitstop, e.hitstop);
  fx.impact(e.x, e.y, e.blocked ? 'block' : e.heavy ? 'heavy' : 'light');
  if (e.blocked) sfx('block');
  else {
    sfx(e.heavy ? 'hitHeavy' : 'hit');
    if (e.knockdown) setTimeout(() => sfx('fall'), 450);
    if (e.attacker === player && e.combo >= 2) { comboShown = e.combo; comboTimer = 1.2; }
  }
}

function sim() {
  simFrame++;
  if (hitstop > 0) { hitstop--; return; } // gel à l'impact : tout s'arrête, les appuis restent mémorisés
  const inp = poll();
  const pState = player.state, pMove = player.moveName;
  player.control(inp);
  dummy.control(dummyInput());
  if (player.state === 'attack' && (pState !== 'attack' || pMove !== player.moveName)) sfx(MOVES[player.moveName].heavy ? 'whooshHeavy' : 'whoosh');
  if (player.state === 'jump' && pState !== 'jump') sfx('jump');
  const wasAir = player.y > 0;
  player.step(); dummy.step();
  if (wasAir && player.state === 'land') sfx('land');
  player.animate(DT); dummy.animate(DT);
  for (const [a, b] of [[player, dummy], [dummy, player]] as const) { const e = resolve(a, b); if (e) onHit(e); }
  separate(player, dummy);
  // régénération (entraînement) : après 1,5 s sans coup, la vie remonte
  for (const f of [player, dummy]) if (f.frame - f.lastHurt > 90 && f.hp < f.maxHp && f.state !== 'down') f.hp = Math.min(f.maxHp, f.hp + 12);
}

// ---------- affichage des zones (mode débogage) ----------
const boxGeo = new THREE.RingGeometry(0.96, 1, 28);
const boxes: THREE.Mesh[] = [];
function boxMesh(i: number, color: string) {
  if (!boxes[i]) { boxes[i] = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.85 })); boxes[i].renderOrder = 10; scene.add(boxes[i]); }
  return boxes[i];
}
const _p = new THREE.Vector3();
function drawBoxes() {
  let i = 0;
  if (showBoxes) for (const f of [player, dummy]) {
    for (const h of f.hurt()) { const m = boxMesh(i++, '#4fd1ff'); m.visible = true; m.position.set(h.x, h.y, 0.5); m.scale.setScalar(h.r); (m.material as THREE.MeshBasicMaterial).color.set(f.invuln ? '#888' : '#4fd1ff'); }
    if (f.state === 'attack' && f.move) {
      const st = f.srcTime(), on = st >= f.move.active[0] && st <= f.move.active[1];
      const p = f.bone(f.move.limb, _p); const m = boxMesh(i++, '#ff4040'); m.visible = true; m.position.set(p.x, p.y, 0.5); m.scale.setScalar(f.move.radius);
      (m.material as THREE.MeshBasicMaterial).color.set(on ? '#ff3030' : '#ffcf40');
    }
  }
  for (; i < boxes.length; i++) if (boxes[i]) boxes[i].visible = false;
}

// ---------- interface ----------
function hud(dt: number) {
  ($('#hpP') as HTMLElement).style.width = (player.hp / player.maxHp * 100) + '%';
  ($('#hpD') as HTMLElement).style.width = (dummy.hp / dummy.maxHp * 100) + '%';
  comboTimer -= dt;
  const c = $('#combo');
  if (comboTimer > 0) { c.textContent = comboShown + ' COUPS'; c.style.opacity = String(Math.min(1, comboTimer * 3)); } else c.style.opacity = '0';
}
function buildUI() {
  bindTouch($('#zone'), $('#knob'), $('#base'), { punch: $('#bP'), kick: $('#bK'), guard: $('#bG'), jump: $('#bJ') });
  const modes: [DummyMode, string][] = [['stand', 'Immobile'], ['block', 'Garde'], ['random', 'Réagit']];
  const mb = $('#mode');
  const label = () => { mb.textContent = 'Mannequin : ' + modes.find(m => m[0] === dummyMode)![1]; };
  mb.onclick = () => { const i = modes.findIndex(m => m[0] === dummyMode); dummyMode = modes[(i + 1) % modes.length][0]; label(); };
  label();
  const bb = $('#boxes');
  bb.onclick = () => { showBoxes = !showBoxes; bb.classList.toggle('on', showBoxes); };
  const hb = $('#help');
  hb.onclick = () => { $('#howto').hidden = !$('#howto').hidden; };
  $('#howto').onclick = () => { $('#howto').hidden = true; };
  const first = () => { unlock(); };
  addEventListener('pointerdown', first); addEventListener('keydown', first);
}

// ---------- boucle ----------
let paused = false;
let acc = 0, last = performance.now(), slow = 0, fast = 0;
const frameMs: number[] = [];
function tick() {
  requestAnimationFrame(tick);
  const now = performance.now(); let dt = (now - last) / 1000; last = now;
  frameMs.push(dt * 1000); if (frameMs.length > 120) frameMs.shift();
  dt = Math.min(dt, 0.1);
  acc += dt; let n = 0;
  while (acc >= DT && n < 4) { if (!paused) sim(); acc -= DT; n++; }
  if (n === 4) acc = 0;
  fx.update(dt);
  camera.update([player.x, dummy.x], [player.y, dummy.y], fx.shake, dt);
  drawBoxes();
  hud(dt);
  renderer.render(scene, camera.cam);
  // résolution dynamique : baisse si l'appareil peine, remonte s'il est à l'aise
  if (dt > 0.021) slow++; else slow = Math.max(0, slow - 1);
  if (dt < 0.0175) fast++; else fast = 0;
  if (slow > 45 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); resize(); slow = 0; }
  if (fast > 600 && pixelRatio < Math.min(2, devicePixelRatio || 1)) { pixelRatio += 0.25; renderer.setPixelRatio(pixelRatio); resize(); fast = 0; }
}

(async () => {
  try {
    const baked: Record<string, BakedClip> = {};
    const res = await Promise.all(ANIMS.map(n => fetch(`./anims/${n}.json`).then(r => { if (!r.ok) throw new Error(n); return r.json(); })));
    res.forEach((b, i) => { baked[ANIMS[i]] = b; });
    [player, dummy] = await Promise.all([
      loadFighter(baked, 'TOI', true, -1.3),
      loadFighter(baked, 'MANNEQUIN', false, 1.3, new THREE.Color('#5a6a8a')),
    ]);
    dummy.eat = () => { };
    buildUI();
    $('#load').hidden = true;
    (window as any).IMPACT = {
      player, dummy, renderer, scene,
      sim: (n: number) => { for (let i = 0; i < n; i++) sim(); },
      pause: (v: boolean) => { paused = v; }, setMode: (m: DummyMode) => { dummyMode = m; }, setBoxes: (v: boolean) => { showBoxes = v; },
      stats: () => { const s = [...frameMs].sort((a, b) => a - b); return { fps: Math.round(1000 / (s.reduce((a, b) => a + b, 0) / s.length)), p95: Math.round(s[Math.floor(s.length * 0.95)]), pixelRatio, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
    };
    tick();
  } catch (e: any) { $('#load').textContent = 'Erreur de chargement : ' + (e?.message || e); console.error(e); }
})();
