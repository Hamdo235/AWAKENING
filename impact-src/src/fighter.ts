// Un combattant : modèle VRM, animations, machine à états, physique 2D (axe X + saut).
import * as THREE from 'three';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import { BakedClip, toVRMClip } from './retarget';
import { SEGS, MOVES, Move, Seg } from './moves';
import type { Frame } from './input';
import { consume, Btn } from './input';

export type State = 'idle' | 'walk' | 'jump' | 'land' | 'attack' | 'block' | 'blockstun' | 'hit' | 'down' | 'getup';
const DT = 1 / 60;
const WALK = 1.7, JUMP_V = 6.2, GRAV = 18, AIR_X = 2.4;
const _v = new THREE.Vector3();

/** Extrait [a,b] d'un clip (en secondes) et le recale à 0, en échantillonnant les bornes. */
function cut(clip: THREE.AnimationClip, a: number, b: number): THREE.AnimationClip {
  const tracks = clip.tracks.map(tr => {
    const interp = (tr as any).createInterpolant(); const n = tr.getValueSize();
    const times: number[] = [0], vals: number[] = [...(interp.evaluate(a) as unknown as number[]).slice(0, n)];
    for (let i = 0; i < tr.times.length; i++) { const t = tr.times[i]; if (t > a + 1e-4 && t < b - 1e-4) { times.push(t - a); for (let k = 0; k < n; k++) vals.push(tr.values[i * n + k]); } }
    times.push(b - a); vals.push(...(interp.evaluate(b) as unknown as number[]).slice(0, n));
    const T = tr.constructor as any; return new T(tr.name, times, vals);
  });
  return new THREE.AnimationClip(clip.name + `_${a}_${b}`, b - a, tracks);
}

export class Fighter {
  vrm: VRM; mixer: THREE.AnimationMixer; actions = new Map<string, THREE.AnimationAction>();
  name: string; isPlayer: boolean;
  x: number; y = 0; vx = 0; vy = 0; facing: 1 | -1;
  hp = 1000; maxHp = 1000;
  state: State = 'idle'; t = 0; // images écoulées dans l'état
  seg = ''; move?: Move; moveName = ''; hasHit = false; blocked = false; combo = 0;
  stun = 0; taken = 0; invuln = false; lastHurt = -999; frame = 0;
  restContact = 0; hipsH = 1; prevHz = 0;
  shadow: THREE.Mesh;
  /** consomme un appui mémorisé (le mannequin n'utilise pas le tampon du joueur) */
  eat: (b: Btn) => void = consume;
  constructor(vrm: VRM, clips: Record<string, BakedClip>, name: string, isPlayer: boolean, x: number, shadow: THREE.Mesh) {
    this.vrm = vrm; this.name = name; this.isPlayer = isPlayer; this.x = x; this.facing = x < 0 ? 1 : -1; this.shadow = shadow;
    this.mixer = new THREE.AnimationMixer(vrm.scene);
    this.hipsH = vrm.humanoid.normalizedRestPose.hips!.position![1];
    const full = new Map<string, THREE.AnimationClip>();
    for (const [k, b] of Object.entries(clips)) full.set(k, toVRMClip(b, vrm));
    for (const [k, s] of Object.entries(SEGS)) {
      const c = full.get(s.clip); if (!c) throw new Error('clip manquant ' + s.clip);
      const a = this.mixer.clipAction(cut(c, s.from, Math.min(s.to, c.duration)));
      a.timeScale = s.speed;
      if (!s.loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(k, a);
    }
    vrm.humanoid.resetNormalizedPose(); vrm.scene.updateMatrixWorld(true);
    this.restContact = this.contact();
    this.play('idle', 0);
  }
  // ---------- animation ----------
  play(seg: string, fade?: number) {
    const a = this.actions.get(seg)!; const s: Seg = SEGS[seg];
    const prev = this.seg ? this.actions.get(this.seg) : undefined;
    a.reset().setEffectiveWeight(1).play();
    const f = fade ?? s.fade ?? 0.12;
    if (prev && prev !== a) { if (f > 0) prev.crossFadeTo(a, f, false); else prev.stop(); }
    this.seg = seg; this.prevHz = NaN;
  }
  /** temps courant dans le fichier source (pour comparer aux repères des coups) */
  srcTime() { const s = SEGS[this.seg]; return s.from + this.actions.get(this.seg)!.time; }
  segDone() { const a = this.actions.get(this.seg)!; const s = SEGS[this.seg]; return !s.loop && a.time >= (s.to - s.from) - 1e-3; }
  contact() {
    let m = Infinity;
    for (const b of ['leftFoot', 'rightFoot', 'leftToes', 'rightToes'] as VRMHumanBoneName[]) { const n = this.vrm.humanoid.getRawBoneNode(b); if (n) { n.getWorldPosition(_v); m = Math.min(m, _v.y); } }
    return m;
  }
  bone(b: VRMHumanBoneName, out = new THREE.Vector3()) { return this.vrm.humanoid.getRawBoneNode(b)!.getWorldPosition(out); }
  // ---------- états ----------
  set(s: State) { this.state = s; this.t = 0; }
  startMove(name: string) {
    const m = MOVES[name]; this.move = m; this.moveName = name; this.hasHit = false; this.blocked = false;
    this.set('attack'); this.play(m.seg); this.vx = 0;
  }
  canAct() { return this.state === 'idle' || this.state === 'walk' || this.state === 'land' && this.t > 3; }
  /** décision du joueur (ou de l'IA) pour cette image */
  control(inp: Frame) {
    this.frame++;
    const fwd = inp.x * this.facing;
    if (this.state === 'attack' && this.move && (this.hasHit || this.blocked)) {
      // annulation dans le coup suivant (enchaînement), dès que le coup a touché ou a été bloqué
      for (const nxt of this.move.cancel) {
        const btn = nxt === 'kick' ? 'kick' : 'punch';
        if (inp.pressed[btn]) { this.eat(btn); this.combo++; this.startMove(nxt); return; }
      }
    }
    if (this.state === 'block' && !inp.held.guard) { this.set('idle'); this.play('idle'); }
    if (!this.canAct() && this.state !== 'block') return;
    if (inp.pressed.punch) { this.eat('punch'); this.combo = 0; this.startMove('jab'); return; }
    if (inp.pressed.kick) { this.eat('kick'); this.combo = 0; this.startMove('kick'); return; }
    if (inp.held.guard) { if (this.state !== 'block') { this.set('block'); this.play('block'); } this.vx = 0; return; }
    if (this.state === 'block') return;
    if (inp.pressed.jump) { this.eat('jump'); this.set('jump'); this.vy = JUMP_V; this.vx = inp.x * AIR_X; this.play('air'); return; }
    if (fwd !== 0) { if (this.state !== 'walk') { this.set('walk'); this.play('walk', 0.15); } this.vx = inp.x * (fwd > 0 ? WALK : WALK * 0.8); }
    else if (this.state === 'walk') { this.set('idle'); this.play('idle', 0.15); this.vx = 0; }
  }
  /** physique + transitions automatiques, une image */
  step() {
    this.t++;
    switch (this.state) {
      case 'jump':
        this.vy -= GRAV * DT; this.y += this.vy * DT;
        if (this.y <= 0) { this.y = 0; this.vy = 0; this.vx = 0; this.set('land'); this.play('land'); }
        break;
      case 'land': if (this.t > 7) { this.set('idle'); this.play('idle'); } break;
      case 'attack': {
        const m = this.move!; const st = this.srcTime();
        if (m.lunge && st < m.active[1]) this.vx = this.facing * m.lunge * (st < m.active[0] ? 1 : 0.4); else this.vx *= 0.7;
        if (this.segDone()) { this.set('idle'); this.play('idle'); this.combo = 0; }
        break;
      }
      case 'hit': case 'blockstun':
        this.vx *= 0.86;
        if (this.t >= this.stun) { const nx = this.state === 'blockstun' ? 'block' : 'idle'; this.set(nx); this.play(nx, 0.1); }
        break;
      case 'down':
        this.vx *= 0.9;
        if (this.t > 45) { this.set('getup'); this.play('getup'); }
        break;
      case 'getup': this.vx = 0; if (this.segDone()) { this.invuln = false; this.set('idle'); this.play('idle'); } break;
    }
    this.x += this.vx * DT;
    this.x = Math.max(-5.6, Math.min(5.6, this.x));
  }
  /** avance l'animation et place le modèle (déplacement des hanches converti en déplacement du combattant) */
  animate(dt: number) {
    this.mixer.update(dt);
    this.vrm.update(dt);
    const hz = this.vrm.humanoid.getNormalizedBoneNode('hips')!.position.z;
    const rootMotion = this.state === 'attack' && this.moveName === 'kick' || this.state === 'down' || this.state === 'getup' || this.state === 'hit';
    if (rootMotion && !Number.isNaN(this.prevHz)) this.x += this.facing * (hz - this.prevHz) * (this.state === 'down' ? 0.55 : 0.8);
    this.prevHz = hz;
    this.x = Math.max(-5.6, Math.min(5.6, this.x));
    const sc = this.vrm.scene;
    sc.rotation.y = this.facing * Math.PI / 2;
    sc.position.set(this.x - this.facing * hz, this.y, 0);
    // anti-pénétration du sol
    sc.updateMatrixWorld(true);
    const lift = this.restContact - this.contact() + this.y;
    if (lift > 0 && this.y === 0) { sc.position.y += lift; }
    this.shadow.position.set(this.x, 0.012, 0); this.shadow.scale.setScalar(Math.max(0.45, 1 - this.y * 0.25));
  }
  /** zones vulnérables (cercles dans le plan du combat) */
  hurt(): { x: number; y: number; r: number }[] {
    return (['hips', 'upperChest', 'head'] as VRMHumanBoneName[]).map((b, i) => { const p = this.bone(b, _v); return { x: p.x, y: p.y, r: [0.24, 0.24, 0.16][i] }; });
  }
}
