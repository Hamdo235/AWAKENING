import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 932, height: 430 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:5174/');
await p.waitForFunction(() => window.IMPACT);
const r = await p.evaluate(() => {
  const { player: P, dummy: D } = IMPACT; IMPACT.pause(true); const out = [];
  for (const [mode, mv, dist] of [['block', 'kick', 1.0], ['stand', 'jab', 0.95], ['stand', 'jab', 1.05], ['stand', 'kick', 1.1]]) {
    IMPACT.setMode(mode); P.x = -0.5; D.x = -0.5 + dist; D.hp = 1000; IMPACT.sim(30);
    out.push(`${mode} ${mv} ${dist}: start P${P.x.toFixed(2)} D${D.x.toFixed(2)} ${D.state} faceD ${D.facing}`);
    P.startMove(mv); let best = 9;
    for (let i = 0; i < 60 && P.state === 'attack'; i++) {
      IMPACT.sim(1);
      const st = P.srcTime(); if (st >= P.move.active[0] && st <= P.move.active[1]) { const h = P.bone(P.move.limb); best = Math.min(best, ...D.hurt().map(c => Math.hypot(c.x - h.x, c.y - h.y) - c.r - P.move.radius)); }
      if (D.state === 'blockstun' || D.state === 'hit') { out.push(`  -> ${D.state} at ${i} hp ${D.hp}`); break; }
    }
    out.push(`  closest gap ${best.toFixed(3)} end P${P.x.toFixed(2)} D${D.x.toFixed(2)} hp ${D.hp}`);
    IMPACT.sim(80);
  }
  return out;
});
console.log(r.join('\n'));
await b.close();
