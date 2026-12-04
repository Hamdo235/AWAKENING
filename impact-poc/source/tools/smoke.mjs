import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 932, height: 430 }, hasTouch: true, isMobile: true });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.argv[2]); await p.waitForFunction(() => window.POC, null, { timeout: 120000 });
for (const c of ['kf_punch', 'kf_kick', 'mx_run', 'kf_knockdown', 'kf_getup']) { await p.tap(`[data-c="${c}"]`); await p.waitForTimeout(1200); }
await p.waitForTimeout(2500); console.log('après 2,5 s de plus :', await p.evaluate(() => [window.POC.fighters[0].curName, window.POC.fighters[0].cur.time.toFixed(2), window.POC.fighters[0].cur.isRunning()]));
const cur = await p.evaluate(() => window.POC.fighters[0].curName);
await p.screenshot({ path: 'smoke.png' });
console.log('clip après relevé:', cur, '| erreurs:', errs); await b.close();
