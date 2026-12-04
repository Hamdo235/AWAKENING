// node tools/look.mjs clip t camX camY camZ out.png
import { chromium } from 'playwright';
const [clip, t, cx, cy, cz, out] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } });
await p.goto('http://localhost:5173/'); await p.waitForFunction(() => window.POC, null, { timeout: 120000 });
await p.evaluate(([clip, t, cx, cy, cz]) => { const { fighters, play, step, camera } = window.POC; const f = fighters[0];
  f.mixer.stopAllAction(); f.cur = undefined; play(f, clip, 0); for (let i = 0; i < 20; i++) step(+t / 20);
  window.POC.pause(true); camera.position.set(+cx, +cy, +cz); camera.lookAt(0, 1.0, 0); }, [clip, t, cx, cy, cz]);
// fige la caméra : remplace la boucle
await p.evaluate(() => { const { renderer, scene, camera } = window.POC; renderer.render(scene, camera); });
await p.screenshot({ path: out }); await b.close();
