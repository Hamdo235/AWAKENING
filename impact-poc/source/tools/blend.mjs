// Mesure la plus grande rotation d'un os entre deux images (60 i/s) pendant une transition, avec et sans fondu.
import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.goto('http://localhost:5173/'); await p.waitForFunction(() => window.POC, null, { timeout: 120000 });
const r = await p.evaluate(() => {
  const { fighters, play, step, pause } = window.POC; pause(true); const f = fighters[0], h = f.vrm.humanoid;
  const bones = Object.keys(h.humanBones);
  const snap = () => bones.map(b => h.getNormalizedBoneNode(b)?.quaternion.clone()).filter(Boolean);
  const pairs = [['kf_stance', 'kf_punch'], ['kf_punch', 'kf_kick'], ['mx_walk', 'mx_run'], ['mx_idle', 'kf_stance'], ['kf_stance', 'kf_block'], ['mx_run', 'kf_hit']];
  const out = [];
  for (const [a, c] of pairs) for (const fade of [0, 0.12]) {
    f.mixer.stopAllAction(); f.cur = undefined; play(f, a, 0); for (let i = 0; i < 12; i++) step(1 / 60);
    let prev = snap(), maxSwitch = 0, maxAfter = 0;
    play(f, c, fade);
    for (let i = 0; i < 30; i++) { step(1 / 60); const cur = snap(); let m = 0; cur.forEach((q, k) => { m = Math.max(m, q.angleTo(prev[k]) * 57.3); }); if (i === 0) maxSwitch = m; else maxAfter = Math.max(maxAfter, m); prev = cur; }
    out.push({ transition: a + ' -> ' + c, fade, firstFrameMaxDeg: +maxSwitch.toFixed(1), next30FramesMaxDeg: +maxAfter.toFixed(1) });
  }
  return out;
});
console.table(r); await b.close();
