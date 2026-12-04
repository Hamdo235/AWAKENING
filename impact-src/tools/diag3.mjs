import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 932, height: 430 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:5174/');
await p.waitForFunction(() => window.IMPACT);
await p.evaluate(() => { IMPACT.pause(true); IMPACT.player.x = -0.5; IMPACT.dummy.x = 0.4; IMPACT.sim(20); });
const key = (c, d) => p.evaluate(([c, d]) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c })), [c, d]);
const log = []; let last = '';
// joueur humain : un appui toutes les 10 images, J J K
for (const [k, at] of [['KeyJ', 0], ['KeyJ', 12], ['KeyK', 26]]) {}
const plan = { 0: 'KeyJ', 12: 'KeyJ', 26: 'KeyK' };
for (let f = 0; f < 200; f++) {
  if (plan[f]) await key(plan[f], true); if (plan[f - 2]) await key(plan[f - 2], false);
  await p.evaluate(() => IMPACT.sim(1));
  const s = await p.evaluate(() => `${IMPACT.player.moveName}/${IMPACT.player.state} -> ${IMPACT.dummy.state} hp${IMPACT.dummy.hp} taken${IMPACT.dummy.taken}`);
  if (s !== last) { log.push(f + ': ' + s); last = s; }
  if (f === 60) { await p.evaluate(() => IMPACT.pause(false)); await p.waitForTimeout(150); await p.screenshot({ path: 'shots/knock.png' }); await p.evaluate(() => IMPACT.pause(true)); }
}
console.log(log.join('\n'));
await b.close();
