// Validation automatique : node tools/validate.mjs [url] [dossier_captures]
// Pour chaque animation : échantillonne 40 instants, mesure pieds/sol, longueurs d'os, articulations
// en hyperextension, valeurs NaN, coût CPU ; prend 3 captures (début, milieu, impact/fin).
import { chromium } from 'playwright';
import fs from 'fs';
const url = process.argv[2] || 'http://localhost:5173/';
const shots = process.argv[3] || 'shots';
fs.mkdirSync(shots, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 640 } });
const errors = [];
p.on('pageerror', e => errors.push('pageerror: ' + e.message));
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
const t0 = Date.now();
await p.goto(url);
await p.waitForFunction(() => window.POC, null, { timeout: 180000 });
const loadMs = Date.now() - t0;
const res = await p.evaluate(async () => {
  const { fighters, play, step, BAKED, setGround, renderer, scene, camera } = window.POC;
  const f = fighters[0], vrm = f.vrm, h = vrm.humanoid;
  const THREE_V = (o) => { const e = o.matrixWorld.elements; return [e[12], e[13], e[14]]; };
  const pairs = [['leftUpperArm', 'leftLowerArm'], ['leftLowerArm', 'leftHand'], ['rightUpperArm', 'rightLowerArm'], ['rightLowerArm', 'rightHand'],
    ['leftUpperLeg', 'leftLowerLeg'], ['leftLowerLeg', 'leftFoot'], ['rightUpperLeg', 'rightLowerLeg'], ['rightLowerLeg', 'rightFoot'], ['hips', 'head']];
  const dist = (a, b) => { const A = THREE_V(h.getRawBoneNode(a)), B = THREE_V(h.getRawBoneNode(b)); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
  setGround(false);
  h.resetNormalizedPose(); vrm.update(0); vrm.scene.updateMatrixWorld(true);
  const rest = pairs.slice(0, 8).map(([a, b]) => dist(a, b));
  const names = [...Object.keys(BAKED), 'kf_stance', 'kf_jump', 'kf_punch', 'kf_kick', 'kf_block', 'kf_hit', 'kf_knockdown', 'kf_getup'];
  const out = [];
  const euler = (bone) => { const q = h.getNormalizedBoneNode(bone).quaternion; const x = q.x, y = q.y, z = q.z, w = q.w;
    // Euler XYZ (convention three.js)
    const m13 = 2 * (x * z + w * y), m11 = 1 - 2 * (y * y + z * z), m12 = 2 * (x * y - w * z), m23 = 2 * (y * z - w * x), m33 = 1 - 2 * (x * x + y * y), m22 = 1 - 2 * (x * x + z * z), m32 = 2 * (y * z + w * x);
    const Y = Math.asin(Math.max(-1, Math.min(1, m13))); let X, Z;
    if (Math.abs(m13) < 0.9999) { X = Math.atan2(-m23, m33); Z = Math.atan2(-m12, m11); } else { X = Math.atan2(m32, m22); Z = 0; }
    return [X * 57.3, Y * 57.3, Z * 57.3]; };
  for (const n of names) {
    const a = f.actions.get(n); if (!a) continue;
    const dur = a.getClip().duration;
    // départ net : on arrête tout puis on joue l'animation seule
    f.mixer.stopAllAction(); f.cur = undefined; play(f, n, 0); vrm.scene.position.x = 0;
    let minC = 1e9, maxC = -1e9, maxLen = 0, knee = 0, elbow = 0, nan = 0, cpu = 0, footYs = [];
    const N = 40;
    for (let i = 0; i < N; i++) {
      const t0 = performance.now();
      step(dur / N);
      cpu += performance.now() - t0;
      vrm.scene.updateMatrixWorld(true);
      const c = window.POC.contactY(vrm) - f.restContact;
      if (!Number.isFinite(c)) nan++;
      minC = Math.min(minC, c); maxC = Math.max(maxC, c); footYs.push(+c.toFixed(3));
      pairs.slice(0, 8).forEach(([x, y], k) => { maxLen = Math.max(maxLen, Math.abs(dist(x, y) / rest[k] - 1)); });
      for (const s of ['left', 'right']) {
        if (euler(s + 'LowerLeg')[0] < -8) knee++;
        const ey = euler(s + 'LowerArm')[1]; if (s === 'left' ? ey > 12 : ey < -12) elbow++;
      }
    }
    out.push({ clip: n, src: BAKED[n]?.source || 'keyframes', duration: +dur.toFixed(2), contactMinCm: +(minC * 100).toFixed(1), contactMaxCm: +(maxC * 100).toFixed(1),
      boneLenMaxDevPct: +(maxLen * 100).toFixed(3), kneeHyperext: knee, elbowHyperext: elbow, nan, cpuMsPerFrame: +(cpu / N).toFixed(2) });
  }
  // test du mode « ancrage pieds » sur les clips au sol Mixamo
  setGround(true);
  const ground = [];
  for (const n of names) {
    if (!f.actions.get(n)) continue;
    f.mixer.stopAllAction(); f.cur = undefined; play(f, n, 0);
    const dur = f.actions.get(n).getClip().duration; let mn = 1e9, mx = -1e9;
    for (let i = 0; i < 40; i++) { step(dur / 40); vrm.scene.updateMatrixWorld(true); const c = window.POC.contactY(vrm) + vrm.scene.position.y * 0 - f.restContact; mn = Math.min(mn, c); mx = Math.max(mx, c); }
    ground.push({ clip: n, contactMinCm: +(mn * 100).toFixed(1), contactMaxCm: +(mx * 100).toFixed(1) });
  }
  return { out, ground, mats: (() => { const s = new Set(); vrm.scene.traverse(o => { (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => s.add(m.type + (m.isMToonMaterial ? '(MToon)' : ''))); }); return [...s]; })(),
    springJoints: vrm.springBoneManager ? vrm.springBoneManager.joints.size : 0, expressions: vrm.expressionManager?.expressions.map(e => e.expressionName).length,
    humanBones: Object.keys(h.humanBones).length, metaVersion: vrm.meta.metaVersion };
});
// captures : 3 instants par animation
const clips = res.out.map(o => o.clip);
for (const n of clips) {
  const d = res.out.find(o => o.clip === n).duration;
  const ts = n.includes('knockdown') ? [0.25, 0.5, 0.95] : n.includes('getup') ? [0.1, 0.5, 0.98] : [0.15, 0.45, 0.75];
  let k = 0;
  for (const tt of ts) {
    await p.evaluate(([n, t, d]) => { const { fighters, play, step, setGround } = window.POC; const f = fighters[0]; setGround(true);
      f.mixer.stopAllAction(); f.cur = undefined; play(f, n, 0); f.vrm.scene.position.x = 0; for (let i = 0; i < 20; i++) step(t * d / 20); for (let i = 0; i < 10; i++) step(0.0001); window.POC.pause(true); }, [n, tt, d]);
    await p.waitForTimeout(80);
    await p.screenshot({ path: `${shots}/${n}_${k++}.png` });
    await p.evaluate(() => window.POC.pause(false));
  }
}
// performance (Chromium + SwiftShader, rendu logiciel : PAS représentatif d'un iPhone)
const perf = {};
for (const mode of ['1 combattant', '2 combattants + effets']) {
  if (mode !== '1 combattant') { await p.click('#stress'); await p.waitForFunction(() => window.POC.fighters.length === 2, null, { timeout: 120000 }); }
  await p.evaluate(() => { const { fighters, play } = window.POC; fighters.forEach(f => play(f, 'mx_run')); });
  await p.waitForTimeout(6000);
  perf[mode] = await p.evaluate(() => window.POC.report());
  await p.screenshot({ path: `${shots}/perf_${mode.startsWith('1') ? 1 : 2}.png` });
}
fs.writeFileSync(`${shots}/results.json`, JSON.stringify({ loadMs, ...res, perf, errors }, null, 1));
console.log(JSON.stringify({ loadMs, mats: res.mats, springJoints: res.springJoints, expressions: res.expressions, humanBones: res.humanBones, metaVersion: res.metaVersion }, null, 0));
console.table(res.out); console.table(res.ground);
for (const [k, v] of Object.entries(perf)) console.log(k, JSON.stringify({ fps: v.fpsAvg, p95: v.frameP95ms, calls: v.drawCalls, tri: v.triangles, tex: v.textureMemEstimateMB, heap: v.jsHeapMB, vrmLoadMs: v.vrmLoadMs, gpu: v.gpu }));
console.log('erreurs:', errors.length, errors.slice(0, 10));
await b.close();
