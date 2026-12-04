// Données des animations et des coups. Les temps (from/to/active) sont en secondes DANS le fichier
// Mixamo source ; `speed` accélère la lecture. Les frames de jeu (60 Hz) en découlent :
//   démarrage = (active[0]-from)/speed*60, actives = (active[1]-active[0])/speed*60, etc.
// Repères mesurés automatiquement (tools/analyze.mjs) sur les FBX Mixamo du joueur.
import type { VRMHumanBoneName } from '@pixiv/three-vrm';

export interface Seg { clip: string; from: number; to: number; speed: number; loop?: boolean; fade?: number }
export const SEGS: Record<string, Seg> = {
  idle: { clip: 'mxf_idle', from: 0, to: 3.3, speed: 1, loop: true },
  walk: { clip: 'mxf_idle', from: 0, to: 3.3, speed: 1.8, loop: true },  // pas chassé (en attendant un vrai pas Mixamo)
  block: { clip: 'mxf_block', from: 0.2, to: 1.4, speed: 1, loop: true, fade: 0.06 },
  jab: { clip: 'mxf_punch', from: 0.3, to: 0.66, speed: 1.15, fade: 0.05 },
  cross: { clip: 'mxf_punch', from: 0.92, to: 1.32, speed: 1.1, fade: 0.05 },
  kick: { clip: 'mxf_kick', from: 0.18, to: 1.7, speed: 1.55, fade: 0.06 },
  hitLight: { clip: 'mxf_hit', from: 0, to: 0.7, speed: 1.6, fade: 0.04 },
  hitHeavy: { clip: 'mxf_hit', from: 0, to: 1.25, speed: 1.3, fade: 0.04 },
  knock: { clip: 'mxf_knockdown', from: 0.3, to: 1.95, speed: 1.25, fade: 0.05 },
  getup: { clip: 'mxf_getup', from: 3.5, to: 5.95, speed: 1.6, fade: 0.15 },
  air: { clip: 'kf_air', from: 0, to: 0.7, speed: 1, fade: 0.08 },
  land: { clip: 'kf_land', from: 0, to: 0.12, speed: 1, fade: 0.04 },
};

export interface Move {
  seg: string; active: [number, number]; limb: VRMHumanBoneName; radius: number;
  damage: number; hitstun: number; blockstun: number; push: number; hitstop: number;
  knockdown?: boolean; heavy?: boolean; cancel: string[]; lunge?: number; sfx: 'light' | 'heavy';
}
export const MOVES: Record<string, Move> = {
  jab: { seg: 'jab', active: [0.40, 0.50], limb: 'leftHand', radius: 0.13, damage: 40, hitstun: 20, blockstun: 9, push: 1.6, hitstop: 5, cancel: ['cross', 'kick'], lunge: 1.2, sfx: 'light' },
  cross: { seg: 'cross', active: [1.03, 1.15], limb: 'rightHand', radius: 0.14, damage: 55, hitstun: 22, blockstun: 11, push: 2.0, hitstop: 7, cancel: ['kick'], lunge: 1.4, sfx: 'light' },
  kick: { seg: 'kick', active: [0.52, 0.80], limb: 'rightFoot', radius: 0.17, damage: 90, hitstun: 28, blockstun: 15, push: 3.4, hitstop: 10, heavy: true, cancel: [], sfx: 'heavy' },
};
/** Le coup de pied qui termine un enchaînement d'au moins 2 coups met au sol. */
export const COMBO_KNOCKDOWN = 2;
