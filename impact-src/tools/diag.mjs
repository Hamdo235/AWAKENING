import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 932, height: 430 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:5174/');
await p.waitForFunction(() => window.IMPACT);
const r = await p.evaluate(() => {
  const { player: P, dummy: D } = IMPACT; const out = [];
  P.x = 0; D.x = 0.9; IMPACT.sim(5);
  for (const mv of ['jab', 'cross', 'kick']) {
    P.x = 0; D.x = 0.9; P.set('idle'); P.play('idle', 0); IMPACT.sim(20);
    P.startMove(mv); const rows = [];
    for (let i = 0; i < 70 && P.state === 'attack'; i++) {
      IMPACT.sim(1);
      const h = P.bone(P.move.limb); const st = P.srcTime();
      rows.push([i, st.toFixed(2), 'px', P.x.toFixed(2), 'limb', h.x.toFixed(2), h.y.toFixed(2), 'dx', D.x.toFixed(2), 'hurt', D.hurt().map(c => c.x.toFixed(2) + ',' + c.y.toFixed(2)).join(' '), 'hp', D.hp].join(' '));
    }
    out.push(mv, ...rows.filter((_, i) => i % 2 === 0));
  }
  return out;
});
console.log(r.join('\n'));
await b.close();
