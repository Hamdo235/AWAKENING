// Animations de combat écrites en code (images clés), dans l'espace humanoïde normalisé VRM.
// Repère : personnage tourné vers +Z, sa gauche = +X, haut = +Y. Angles en degrés, ordre Euler XYZ.
//  - jambe vers l'avant : upperLeg X négatif ; genou plié : lowerLeg X positif
//  - buste penché en avant : spine X positif ; rotation du buste vers la gauche : Y positif
//  - bras gauche abaissé : Z négatif ; bras gauche vers l'avant : Y négatif (côté droit : signes Y et Z inversés)
// Les poses marquées `plant` sont recalées automatiquement pour que le pied le plus bas touche le sol.
import * as THREE from 'three';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import type { BakedClip } from './retarget';

type E = [number, number, number];
type Pose = Partial<Record<VRMHumanBoneName, E>>;
interface Key { t: number; pose: Pose; hips?: E; plant?: boolean }
export interface KeyClip { name: string; keys: Key[]; loop?: boolean }

const FINGERS = ['Index', 'Middle', 'Ring', 'Little'] as const;
function fist(side: 'left' | 'right', k = 1): Pose {
  const s = side === 'left' ? -1 : 1, p: Pose = {};
  for (const f of FINGERS) {
    p[`${side}${f}Proximal` as VRMHumanBoneName] = [0, 0, s * 75 * k];
    p[`${side}${f}Intermediate` as VRMHumanBoneName] = [0, 0, s * 95 * k];
    p[`${side}${f}Distal` as VRMHumanBoneName] = [0, 0, s * 60 * k];
  }
  p[`${side}ThumbProximal` as VRMHumanBoneName] = [0, s * -25 * k, s * 20 * k];
  p[`${side}ThumbDistal` as VRMHumanBoneName] = [0, s * -30 * k, 0];
  return p;
}
const FISTS: Pose = { ...fist('left'), ...fist('right') };
const P = (...ps: Pose[]): Pose => Object.assign({}, FISTS, ...ps);

// Garde de combat (pied gauche devant, épaule gauche devant)
const STANCE: Pose = {
  hips: [0, -28, 0], spine: [8, 0, 0], chest: [4, -6, 0], upperChest: [2, -4, 0], neck: [-4, 10, 0], head: [-6, 26, 0],
  leftUpperLeg: [-30, 0, 7], leftLowerLeg: [38, 0, 0], leftFoot: [-8, 22, 0],
  rightUpperLeg: [14, 0, -9], rightLowerLeg: [34, 0, 0], rightFoot: [-28, 20, 0],
  leftUpperArm: [0, -74, -56], leftLowerArm: [0, -138, 0], leftHand: [0, 0, -10],
  rightUpperArm: [0, 60, 62], rightLowerArm: [0, 150, 0], rightHand: [0, 0, 10],
};
const STANCE_B: Pose = { ...STANCE, spine: [10, 0, 0], leftUpperArm: [0, -72, -58], rightUpperArm: [0, 58, 64], head: [-4, 26, 0] };
const ST = P(STANCE), STB = P(STANCE_B);

const CROSS_WIND: Pose = { ...STANCE, hips: [0, -36, 0], chest: [4, -14, 0], rightUpperArm: [0, 22, 66], rightLowerArm: [0, 145, 0] };
const CROSS_HIT: Pose = {
  ...STANCE, hips: [0, 4, 0], spine: [14, 10, 0], chest: [6, 16, 0], upperChest: [2, 10, 0], head: [-10, -12, 0], neck: [-4, -10, 0],
  rightUpperArm: [-6, 86, 8], rightLowerArm: [0, 6, 0], rightHand: [0, 0, 0],
  leftUpperArm: [0, -20, -72], leftLowerArm: [0, -140, 0],
  rightUpperLeg: [6, 0, -9], rightLowerLeg: [22, 0, 0], rightFoot: [-26, 40, 0],
};
const KICK_CHAMBER: Pose = {
  ...STANCE, hips: [0, -10, 0], spine: [-6, 0, 0], chest: [-6, -6, 0],
  rightUpperLeg: [-92, 0, -8], rightLowerLeg: [115, 0, 0], rightFoot: [10, 0, 0],
  leftUpperLeg: [-14, 0, 6], leftLowerLeg: [24, 0, 0], leftFoot: [-10, 30, 0],
};
const KICK_HIT: Pose = {
  ...KICK_CHAMBER, hips: [0, 10, 0], spine: [-16, 0, 0], chest: [-8, 0, 0], head: [6, 0, 0],
  rightUpperLeg: [-98, 0, -6], rightLowerLeg: [4, 0, 0], rightFoot: [40, 0, 0],
  leftUpperArm: [0, -30, -50], rightUpperArm: [0, 10, 58], rightLowerArm: [0, 90, 0],
};
const BLOCK: Pose = {
  ...STANCE, spine: [16, -4, 0], chest: [8, 0, 0], head: [16, 18, 0], neck: [8, 6, 0],
  leftUpperArm: [-8, -62, -50], leftLowerArm: [0, -132, -18], leftHand: [-20, 0, -20],
  rightUpperArm: [-8, 60, 54], rightLowerArm: [0, 132, 18], rightHand: [-20, 0, 20],
  leftUpperLeg: [-36, 0, 8], leftLowerLeg: [48, 0, 0], rightUpperLeg: [10, 0, -10], rightLowerLeg: [44, 0, 0],
};
const HURT: Pose = {
  ...STANCE, hips: [-10, -20, 0], spine: [-16, 0, 6], chest: [-12, 6, 4], neck: [-14, 0, 0], head: [-24, 10, 8],
  leftUpperArm: [0, -10, -40], leftLowerArm: [0, -60, 0], rightUpperArm: [0, 6, 52], rightLowerArm: [0, 70, 0],
  leftUpperLeg: [-20, 0, 7], leftLowerLeg: [20, 0, 0],
};
const FLY: Pose = {
  hips: [-40, -10, 0], spine: [-18, 0, 0], chest: [-10, 0, 0], head: [-20, 0, 0],
  leftUpperArm: [0, 10, -30], leftLowerArm: [0, -40, 0], rightUpperArm: [0, -10, 34], rightLowerArm: [0, 40, 0],
  leftUpperLeg: [-50, 0, 10], leftLowerLeg: [60, 0, 0], rightUpperLeg: [-30, 0, -10], rightLowerLeg: [30, 0, 0],
};
const LIE: Pose = {
  hips: [-90, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], head: [10, 20, 0],
  leftUpperArm: [0, 10, -10], leftLowerArm: [0, -20, 0], rightUpperArm: [0, -8, 14], rightLowerArm: [0, 20, 0],
  leftUpperLeg: [-6, 0, 8], leftLowerLeg: [8, 0, 0], leftFoot: [30, 0, 0],
  rightUpperLeg: [-14, 0, -8], rightLowerLeg: [24, 0, 0], rightFoot: [30, 0, 0],
};
const SIT: Pose = {
  hips: [-30, 0, 0], spine: [30, 0, 0], chest: [16, 0, 0], head: [-6, 10, 0],
  leftUpperArm: [0, 30, -70], leftLowerArm: [0, -10, 0], rightUpperArm: [0, -30, 70], rightLowerArm: [0, 10, 0],
  leftUpperLeg: [-70, 0, 12], leftLowerLeg: [110, 0, 0], leftFoot: [-10, 0, 0],
  rightUpperLeg: [-40, 0, -10], rightLowerLeg: [40, 0, 0], rightFoot: [30, 0, 0],
};
const CROUCH: Pose = {
  hips: [0, -20, 0], spine: [34, 0, 0], chest: [10, 0, 0], head: [-26, 20, 0],
  leftUpperArm: [0, -30, -60], leftLowerArm: [0, -100, 0], rightUpperArm: [0, 30, 66], rightLowerArm: [0, 100, 0],
  leftUpperLeg: [-95, 0, 10], leftLowerLeg: [130, 0, 0], leftFoot: [-30, 10, 0],
  rightUpperLeg: [-30, 0, -10], rightLowerLeg: [120, 0, 0], rightFoot: [-60, 10, 0],
};
const JUMP_LOAD: Pose = { ...STANCE, spine: [24, 0, 0], leftUpperLeg: [-60, 0, 7], leftLowerLeg: [90, 0, 0], leftFoot: [-24, 20, 0], rightUpperLeg: [-24, 0, -9], rightLowerLeg: [84, 0, 0], rightFoot: [-50, 20, 0] };
const JUMP_UP: Pose = { ...STANCE, spine: [-4, 0, 0], leftUpperLeg: [-6, 0, 5], leftLowerLeg: [10, 0, 0], leftFoot: [40, 0, 0], rightUpperLeg: [8, 0, -5], rightLowerLeg: [16, 0, 0], rightFoot: [40, 0, 0], leftUpperArm: [0, -50, -30], rightUpperArm: [0, 44, 36] };
const JUMP_TUCK: Pose = { ...STANCE, spine: [16, 0, 0], leftUpperLeg: [-80, 0, 8], leftLowerLeg: [110, 0, 0], leftFoot: [10, 0, 0], rightUpperLeg: [-50, 0, -8], rightLowerLeg: [110, 0, 0], rightFoot: [10, 0, 0] };

export const KEY_CLIPS: KeyClip[] = [
  { name: 'kf_stance', loop: true, keys: [{ t: 0, pose: ST, plant: true }, { t: 0.8, pose: STB, plant: true }, { t: 1.6, pose: ST, plant: true }] },
  { name: 'kf_jump', keys: [
    { t: 0, pose: ST, plant: true }, { t: 0.14, pose: P(JUMP_LOAD), plant: true }, { t: 0.26, pose: P(JUMP_UP), hips: [0, 1.25, 0] },
    { t: 0.5, pose: P(JUMP_TUCK), hips: [0, 1.75, 0] }, { t: 0.72, pose: P(JUMP_UP), hips: [0, 1.25, 0] },
    { t: 0.84, pose: P(JUMP_LOAD), plant: true }, { t: 1.1, pose: ST, plant: true }] },
  { name: 'kf_punch', keys: [
    { t: 0, pose: ST, plant: true }, { t: 0.07, pose: P(CROSS_WIND), plant: true }, { t: 0.15, pose: P(CROSS_HIT), plant: true },
    { t: 0.24, pose: P(CROSS_HIT), plant: true }, { t: 0.46, pose: ST, plant: true }] },
  { name: 'kf_kick', keys: [
    { t: 0, pose: ST, plant: true }, { t: 0.14, pose: P(KICK_CHAMBER), plant: true }, { t: 0.24, pose: P(KICK_HIT), plant: true },
    { t: 0.36, pose: P(KICK_HIT), plant: true }, { t: 0.5, pose: P(KICK_CHAMBER), plant: true }, { t: 0.72, pose: ST, plant: true }] },
  { name: 'kf_block', loop: true, keys: [{ t: 0, pose: P(BLOCK), plant: true }, { t: 0.6, pose: P(BLOCK, { spine: [18, -4, 0] }), plant: true }, { t: 1.2, pose: P(BLOCK), plant: true }] },
  { name: 'kf_hit', keys: [
    { t: 0, pose: ST, plant: true }, { t: 0.06, pose: P(HURT), plant: true, hips: [0, 0, -0.1] },
    { t: 0.22, pose: P(HURT, { head: [-16, 10, 4] }), plant: true, hips: [0, 0, -0.14] }, { t: 0.55, pose: ST, plant: true, hips: [0, 0, -0.14] }] },
  { name: 'kf_knockdown', keys: [
    { t: 0, pose: ST, plant: true }, { t: 0.08, pose: P(HURT), plant: true, hips: [0, 0, -0.12] },
    { t: 0.3, pose: P(FLY), hips: [0, 1.05, -0.7] }, { t: 0.55, pose: P(FLY, { hips: [-75, -6, 0] }), hips: [0, 0.45, -1.15] },
    { t: 0.66, pose: P(LIE), hips: [0, 0.2, -1.3] }, { t: 0.76, pose: P(LIE, { hips: [-82, 0, 0], head: [0, 20, 0] }), hips: [0, 0.26, -1.34] },
    { t: 0.9, pose: P(LIE), hips: [0, 0.2, -1.36] }] },
  { name: 'kf_getup', keys: [
    { t: 0, pose: P(LIE), hips: [0, 0.2, -1.36] }, { t: 0.3, pose: P(SIT), plant: true, hips: [0, 0, -1.3] },
    { t: 0.6, pose: P(CROUCH), plant: true, hips: [0, 0, -1.22] }, { t: 0.95, pose: ST, plant: true, hips: [0, 0, -1.2] }] },
];

/** Construit le clip pour un VRM précis : convertit les poses en quaternions et recale les pieds au sol. */
export function buildKeyClip(kc: KeyClip, vrm: VRM): BakedClip {
  const h = vrm.humanoid;
  const hipsNode = h.getNormalizedBoneNode('hips')!;
  const hipsH = h.normalizedRestPose.hips!.position![1];
  const bones = new Set<VRMHumanBoneName>();
  kc.keys.forEach(k => Object.keys(k.pose).forEach(b => bones.add(b as VRMHumanBoneName)));
  const e = new THREE.Euler(), q = new THREE.Quaternion(), w = new THREE.Vector3();
  const D = Math.PI / 180;
  // hauteur de contact au repos (point le plus bas des pieds/orteils)
  const contact = () => {
    vrm.scene.updateMatrixWorld(true); let m = Infinity;
    for (const b of ['leftFoot', 'rightFoot', 'leftToes', 'rightToes'] as VRMHumanBoneName[]) {
      const n = h.getNormalizedBoneNode(b); if (n) { n.getWorldPosition(w); m = Math.min(m, w.y); }
    }
    return m;
  };
  h.resetNormalizedPose();
  const rest = contact();
  const qt: Record<string, number[]> = {}; const hp: number[] = [];
  for (const k of kc.keys) {
    h.resetNormalizedPose();
    for (const b of bones) {
      const r = k.pose[b] ?? [0, 0, 0];
      q.setFromEuler(e.set(r[0] * D, r[1] * D, r[2] * D, 'XYZ'));
      h.getNormalizedBoneNode(b)?.quaternion.copy(q);
      (qt[b] ??= []).push(q.x, q.y, q.z, q.w);
    }
    let y = k.hips ? k.hips[1] : 1, x = k.hips ? k.hips[0] : 0, z = k.hips ? k.hips[2] : 0;
    if (k.plant) {
      hipsNode.position.set(0, hipsH, 0);
      y = 1 + (rest - contact()) / hipsH;
    }
    hp.push(x, y, z);
  }
  h.resetNormalizedPose();
  const times = kc.keys.map(k => k.t);
  const tracks: BakedClip['tracks'] = [...bones].map(b => ({ bone: b, type: 'q' as const, times, values: qt[b] }));
  tracks.push({ bone: 'hips', type: 'p', times, values: hp });
  return { name: kc.name, source: 'keyframes', duration: times[times.length - 1], tracks, loop: kc.loop };
}

// Poses aériennes pour le saut physique (la hauteur vient du moteur, pas de l'animation).
export const AIR_CLIPS: KeyClip[] = [
  { name: 'kf_air', keys: [{ t: 0, pose: P(JUMP_UP), hips: [0, 1, 0] }, { t: 0.3, pose: P(JUMP_TUCK), hips: [0, 1, 0] }, { t: 0.7, pose: P(JUMP_TUCK, { spine: [10, 0, 0] }), hips: [0, 1, 0] }] },
  { name: 'kf_land', keys: [{ t: 0, pose: P(JUMP_LOAD), plant: true }, { t: 0.12, pose: P(JUMP_LOAD), plant: true }] },
];
