// Résolution des coups : zone de frappe (os de la main/du pied pendant les images actives)
// contre zones vulnérables de l'adversaire, garde, dégâts, recul, gel à l'impact, mise au sol.
import * as THREE from 'three';
import type { Fighter } from './fighter';
import { COMBO_KNOCKDOWN } from './moves';

export interface HitEvent { x: number; y: number; blocked: boolean; heavy: boolean; knockdown: boolean; damage: number; hitstop: number; combo: number; attacker: Fighter; victim: Fighter }
const _p = new THREE.Vector3();

export function resolve(a: Fighter, b: Fighter): HitEvent | null {
  if (a.state !== 'attack' || !a.move || a.hasHit || a.blocked) return null;
  const m = a.move, st = a.srcTime();
  if (st < m.active[0] || st > m.active[1]) return null;
  if (b.invuln || b.state === 'down' || b.state === 'getup') return null;
  const p = a.bone(m.limb, _p);
  const hit = b.hurt().find(h => Math.hypot(h.x - p.x, h.y - p.y) < h.r + m.radius);
  if (!hit) return null;
  const facingAttacker = Math.sign(a.x - b.x) === b.facing;
  const blocked = (b.state === 'block' || b.state === 'blockstun') && facingAttacker;
  const dir = Math.sign(b.x - a.x) || a.facing;
  const ex = (p.x + hit.x) / 2, ey = (p.y + hit.y) / 2;
  if (blocked) {
    a.blocked = true;
    b.stun = m.blockstun; b.set('blockstun'); b.vx = dir * m.push * 0.7; a.vx = -dir * 0.8;
    return { x: ex, y: ey, blocked: true, heavy: !!m.heavy, knockdown: false, damage: 0, hitstop: Math.ceil(m.hitstop * 0.6), combo: 0, attacker: a, victim: b };
  }
  a.hasHit = true;
  // un coup qui touche un adversaire encore sonné prolonge l'enchaînement
  b.taken = b.state === 'hit' ? b.taken + 1 : 1;
  const hits = b.taken;
  const scale = Math.max(0.5, 1 - (hits - 1) * 0.12); // dégâts réduits dans un long enchaînement
  const dmg = Math.round(m.damage * scale);
  b.hp = Math.max(0, b.hp - dmg); b.lastHurt = b.frame;
  const knock = !!m.knockdown || (m.heavy && hits >= COMBO_KNOCKDOWN) || b.hp === 0;
  if (knock) {
    b.set('down'); b.play('knock'); b.invuln = true; b.vx = dir * 1.2; b.y = 0; b.vy = 0;
  } else {
    b.stun = m.hitstun; b.set('hit'); b.play(m.heavy ? 'hitHeavy' : 'hitLight'); b.vx = dir * m.push;
    if (b.y > 0) { b.vy = 2; }
  }
  return { x: ex, y: ey, blocked: false, heavy: !!m.heavy, knockdown: knock, damage: dmg, hitstop: m.hitstop, combo: hits, attacker: a, victim: b };
}

/** les combattants ne se traversent pas ; ils se font face quand ils sont libres */
export function separate(a: Fighter, b: Fighter) {
  const min = 0.62, d = b.x - a.x;
  if (Math.abs(d) < min && a.y < 0.6 && b.y < 0.6 && a.state !== 'down' && b.state !== 'down') {
    // celui qui avance est repoussé (on ne pousse pas l'autre à travers l'arène) ; contre un mur, l'autre cède
    const over = (min - Math.abs(d)) * (Math.sign(d) || 1);
    let wa = Math.abs(a.vx) + 0.05, wb = Math.abs(b.vx) + 0.05;
    if (Math.abs(a.x) > 5.5) wa = 0.001; if (Math.abs(b.x) > 5.5) wb = 0.001;
    a.x -= over * wa / (wa + wb); b.x += over * wb / (wa + wb);
  }
  for (const [f, o] of [[a, b], [b, a]] as const) {
    if (f.state === 'idle' || f.state === 'walk' || f.state === 'block') f.facing = o.x > f.x ? 1 : -1;
  }
}
