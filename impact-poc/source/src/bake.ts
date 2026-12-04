// Page de développement : convertit les animations Mixamo brutes (dossier raw/, jamais publié)
// en clips normalisés JSON (public/anims/). Lancée par tools/bake.mjs via Playwright.
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { bakeMixamo, BakedClip } from './retarget';

const JOBS: { file: string; clip?: string; name: string; inPlace?: boolean; loop?: boolean; rest?: string }[] = [
  { file: 'Xbot.glb', clip: 'idle', name: 'mx_idle', loop: true },
  { file: 'Xbot.glb', clip: 'walk', name: 'mx_walk', inPlace: true, loop: true },
  { file: 'Xbot.glb', clip: 'run', name: 'mx_run', inPlace: true, loop: true },
  { file: 'samba.fbx', name: 'mx_samba_fbx', loop: true },
  { file: 'mixamo.fbx', name: 'mx_mixamo_fbx', loop: true },
  { file: 'Fighting Idle.fbx', name: 'mxf_idle', loop: true },
  { file: 'Punching Bag.fbx', name: 'mxf_punch', inPlace: true },
  { file: 'Mma Kick.fbx', name: 'mxf_kick', inPlace: true },
  { file: 'Center Block.fbx', name: 'mxf_block', loop: true },
  { file: 'Head Hit.fbx', name: 'mxf_hit' },
  { file: 'Knocked Down.fbx', name: 'mxf_knockdown' },
  { file: 'Getting Up.fbx', name: 'mxf_getup' },
];
async function load(file: string) {
  const url = '/raw/' + encodeURIComponent(file);
  if (file.endsWith('.fbx')) { const g = await new FBXLoader().loadAsync(url); return { root: g as THREE.Object3D, clips: g.animations }; }
  const g = await new GLTFLoader().loadAsync(url); return { root: g.scene as THREE.Object3D, clips: g.animations };
}
(async () => {
  const out: Record<string, BakedClip> = {}; const info: any[] = [];
  for (const j of JOBS) {
    const { root, clips } = await load(j.file);
    const c = j.clip ? clips.find(c => c.name === j.clip)! : clips[0];
    const b = bakeMixamo(root, c, j.name, j.file, { inPlace: j.inPlace, loop: j.loop, restClip: j.rest ? clips.find(c => c.name === j.rest) : undefined });
    out[j.name] = b;
    info.push({ name: j.name, file: j.file, srcClip: c.name, allClips: clips.map(c => c.name), duration: +c.duration.toFixed(2), srcTracks: c.tracks.length, bakedTracks: b.tracks.length });
  }
  (window as any).__baked = out; (window as any).__info = info;
})().catch(e => { (window as any).__err = String(e.stack || e); });
