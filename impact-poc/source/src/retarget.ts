// Retargeting Mixamo -> squelette humanoïde VRM « normalisé ».
//
// Principe (dérivé de l'exemple officiel three-vrm, généralisé) :
//  - Un os VRM normalisé a une rotation de repos = identité, axes alignés sur le monde,
//    personnage tourné vers +Z. Une rotation locale normalisée q_n est donc :
//        q_n = R_parent_repos_monde * q_source * inverse(R_os_repos_monde)
//    ce qui transforme une rotation exprimée dans le repère source en rotation « monde ».
//  - La translation des hanches est convertie en coordonnées monde puis divisée par
//    la hauteur des hanches au repos de la source : clip indépendant de la taille.
//    À l'exécution on multiplie par la hauteur des hanches du personnage VRM.
//  - Le résultat (BakedClip) ne dépend d'aucun personnage : on le calcule une fois
//    (hors ligne), on le stocke en JSON compact, et tous les combattants le partagent.
import * as THREE from 'three';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';

export const MIXAMO_TO_VRM: Record<string, VRMHumanBoneName> = {
  Hips: 'hips', Spine: 'spine', Spine1: 'chest', Spine2: 'upperChest', Neck: 'neck', Head: 'head',
  LeftShoulder: 'leftShoulder', LeftArm: 'leftUpperArm', LeftForeArm: 'leftLowerArm', LeftHand: 'leftHand',
  LeftHandThumb1: 'leftThumbMetacarpal', LeftHandThumb2: 'leftThumbProximal', LeftHandThumb3: 'leftThumbDistal',
  LeftHandIndex1: 'leftIndexProximal', LeftHandIndex2: 'leftIndexIntermediate', LeftHandIndex3: 'leftIndexDistal',
  LeftHandMiddle1: 'leftMiddleProximal', LeftHandMiddle2: 'leftMiddleIntermediate', LeftHandMiddle3: 'leftMiddleDistal',
  LeftHandRing1: 'leftRingProximal', LeftHandRing2: 'leftRingIntermediate', LeftHandRing3: 'leftRingDistal',
  LeftHandPinky1: 'leftLittleProximal', LeftHandPinky2: 'leftLittleIntermediate', LeftHandPinky3: 'leftLittleDistal',
  RightShoulder: 'rightShoulder', RightArm: 'rightUpperArm', RightForeArm: 'rightLowerArm', RightHand: 'rightHand',
  RightHandThumb1: 'rightThumbMetacarpal', RightHandThumb2: 'rightThumbProximal', RightHandThumb3: 'rightThumbDistal',
  RightHandIndex1: 'rightIndexProximal', RightHandIndex2: 'rightIndexIntermediate', RightHandIndex3: 'rightIndexDistal',
  RightHandMiddle1: 'rightMiddleProximal', RightHandMiddle2: 'rightMiddleIntermediate', RightHandMiddle3: 'rightMiddleDistal',
  RightHandRing1: 'rightRingProximal', RightHandRing2: 'rightRingIntermediate', RightHandRing3: 'rightRingDistal',
  RightHandPinky1: 'rightLittleProximal', RightHandPinky2: 'rightLittleIntermediate', RightHandPinky3: 'rightLittleDistal',
  LeftUpLeg: 'leftUpperLeg', LeftLeg: 'leftLowerLeg', LeftFoot: 'leftFoot', LeftToeBase: 'leftToes',
  RightUpLeg: 'rightUpperLeg', RightLeg: 'rightLowerLeg', RightFoot: 'rightFoot', RightToeBase: 'rightToes',
};

export interface BakedTrack { bone: VRMHumanBoneName; type: 'q' | 'p'; times: number[]; values: number[] }
export interface BakedClip { name: string; source: string; duration: number; tracks: BakedTrack[]; loop?: boolean }

/** Nom d'os Mixamo sans préfixe, quel que soit le format (FBX « mixamorigHips », glTF « mixamorig:Hips »). */
export const stripMixamo = (n: string) => n.replace(/^mixamorig\d*[:_]?/, '');

/**
 * Convertit un clip Mixamo (chargé en FBX ou glTF) en clip normalisé indépendant du personnage.
 * @param root   la scène source au repos (avant tout mixer.update)
 * @param clip   le clip source
 * @param opts.inPlace supprime la dérive horizontale des hanches (déplacement géré par le moteur)
 */
export function bakeMixamo(root: THREE.Object3D, clip: THREE.AnimationClip, name: string, source: string,
  opts: { inPlace?: boolean; loop?: boolean; restClip?: THREE.AnimationClip } = {}): BakedClip {
  if (opts.restClip) {
    // source dont la pose par défaut n'est pas une pose en T : on impose la pose en T fournie
    const m = new THREE.AnimationMixer(root); m.clipAction(opts.restClip).play(); m.update(0); m.stopAllAction(); m.uncacheRoot(root);
  }
  root.updateMatrixWorld(true);
  const byName = new Map<string, THREE.Object3D>();
  // premier nœud trouvé = celui que three.js anime (PropertyBinding prend le premier en parcours)
  root.traverse(o => { const k = THREE.PropertyBinding.sanitizeNodeName(o.name); if (!byName.has(k)) byName.set(k, o); });
  const hips = [...byName.entries()].find(([k]) => stripMixamo(k) === 'Hips')?.[1];
  if (!hips) throw new Error('Os Hips Mixamo introuvable');
  const hipsRest = new THREE.Vector3(); hips.getWorldPosition(hipsRest);
  const rootPos = new THREE.Vector3(); root.getWorldPosition(rootPos);
  const hipsH = hipsRest.y - rootPos.y;
  const restInv = new THREE.Quaternion(), parentRest = new THREE.Quaternion(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  const tracks: BakedTrack[] = [];
  const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
  for (const t of clip.tracks) {
    const dot = t.name.lastIndexOf('.');
    const node = byName.get(t.name.slice(0, dot)); const prop = t.name.slice(dot + 1);
    if (!node) continue;
    const bone = MIXAMO_TO_VRM[stripMixamo(node.name.replace(/[:]/g, ''))] ?? MIXAMO_TO_VRM[stripMixamo(THREE.PropertyBinding.sanitizeNodeName(node.name))];
    if (!bone) continue;
    const vals = Array.from(t.values);
    if (prop === 'quaternion') {
      node.getWorldQuaternion(restInv).invert();
      node.parent!.getWorldQuaternion(parentRest);
      for (let i = 0; i < vals.length; i += 4) {
        q.fromArray(vals, i).premultiply(parentRest).multiply(restInv);
        // continuité de signe (évite les sauts lors de l'interpolation)
        if (i >= 4 && q.x * vals[i - 4] + q.y * vals[i - 3] + q.z * vals[i - 2] + q.w * vals[i - 1] < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        q.toArray(vals, i);
      }
      tracks.push({ bone, type: 'q', times: Array.from(t.times).map(r4), values: vals.map(r4) });
    } else if (prop === 'position' && bone === 'hips') {
      const pm = node.parent!.matrixWorld;
      for (let i = 0; i < vals.length; i += 3) {
        v.fromArray(vals, i).applyMatrix4(pm).sub(rootPos).divideScalar(hipsH);
        v.toArray(vals, i);
      }
      if (opts.inPlace) {
        const n = vals.length / 3, x0 = vals[0], z0 = vals[2], x1 = vals[(n - 1) * 3], z1 = vals[(n - 1) * 3 + 2];
        for (let k = 0; k < n; k++) { const f = n > 1 ? k / (n - 1) : 0; vals[k * 3] -= x0 + (x1 - x0) * f; vals[k * 3 + 2] -= z0 + (z1 - z0) * f; }
      }
      tracks.push({ bone, type: 'p', times: Array.from(t.times).map(r4), values: vals.map(r4) });
    }
  }
  return { name, source, duration: clip.duration, tracks, loop: opts.loop };
}

/** Clip normalisé -> AnimationClip three.js pour un personnage VRM précis. */
export function toVRMClip(b: BakedClip, vrm: VRM): THREE.AnimationClip {
  const hipsH = vrm.humanoid.normalizedRestPose.hips!.position![1];
  const tracks: THREE.KeyframeTrack[] = [];
  for (const t of b.tracks) {
    const node = vrm.humanoid.getNormalizedBoneNode(t.bone);
    if (!node) continue;
    if (t.type === 'q') tracks.push(new THREE.QuaternionKeyframeTrack(`${node.name}.quaternion`, t.times, t.values));
    else tracks.push(new THREE.VectorKeyframeTrack(`${node.name}.position`, t.times, t.values.map(x => x * hipsH)));
  }
  return new THREE.AnimationClip(b.name, b.duration, tracks);
}
