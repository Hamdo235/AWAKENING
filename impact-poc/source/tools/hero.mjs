import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1180, height: 560 }, deviceScaleFactor: 2 });
await p.goto('http://localhost:5173/'); await p.waitForFunction(() => window.POC, null, { timeout: 120000 });
const shots = [
  ['01_garde_34', 'kf_stance', 0.3, [2.3, 1.45, 2.5], 1.15, true],
  ['02_direct', 'kf_punch', 0.2, null, 0, false],
  ['03_coup_de_pied', 'kf_kick', 0.3, [1.2, 1.3, 4.2], 1.0, true],
  ['04_a_terre', 'kf_knockdown', 0.85, null, 0, false],
  ['05_course_mixamo', 'mx_run', 0.2, [1.8, 1.3, 3.6], 1.0, true],
  ['06_samba_fbx_mixamo', 'mx_samba_fbx', 6.0, [2.0, 1.4, 3.0], 1.05, true],
  ['07_portrait', 'kf_stance', 0.3, [1.2, 1.55, 1.3], 1.42, true],
];
for (const [name, clip, t, cam, ly, hideUI] of shots) {
  await p.evaluate(([clip, t, cam, ly, hideUI]) => {
    const { fighters, play, step, camera, pause, renderer, scene } = window.POC; pause(false);
    document.body.classList.toggle('clean', hideUI);
    const f = fighters[0]; f.vrm.scene.position.x = 0; f.mixer.stopAllAction(); f.cur = undefined; play(f, clip, 0);
    const n = Math.ceil(t * 60); for (let i = 0; i < n; i++) step(t / n);
    pause(true);
    if (cam) { camera.position.set(...cam); camera.lookAt(0, ly, 0); }
    renderer.render(scene, camera);
    document.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === clip));
  }, [clip, t, cam, ly, hideUI]);
  await p.waitForTimeout(100);
  await p.screenshot({ path: `hero/${name}.png` });
}
// deux combattants + effets, vue de jeu
await p.evaluate(() => { window.POC.pause(false); document.body.classList.remove('clean'); });
await p.click('#stress'); await p.waitForFunction(() => window.POC.fighters.length === 2, null, { timeout: 120000 });
await p.evaluate(() => { const { fighters, play } = window.POC; play(fighters[0], 'kf_punch'); play(fighters[1], 'kf_hit'); });
await p.waitForTimeout(900);
await p.screenshot({ path: 'hero/08_deux_combattants_effets.png' });
await b.close();
