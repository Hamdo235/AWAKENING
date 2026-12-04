// Robot : charge le jeu, vérifie l'absence d'erreurs, joue des enchaînements et contrôle les résultats.
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:5174/';
const out = process.argv[3] || 'shots';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 932, height: 430 }, deviceScaleFactor: 1, hasTouch: true });
const errs = [];
p.on('pageerror', e => errs.push('pageerror ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
const t0 = Date.now();
await p.goto(url);
await p.waitForFunction(() => window.IMPACT, null, { timeout: 60000 });
console.log('chargé en', Date.now() - t0, 'ms');
const R = {};
await p.evaluate(() => IMPACT.pause(true));
// accéléré : on pilote la simulation image par image, appuis clavier simulés
const key = async (code, down) => p.evaluate(([c, d]) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c })), [code, down]);
const tap = async code => { await key(code, true); await p.evaluate(() => IMPACT.sim(1)); await key(code, false); };
const sim = n => p.evaluate(n => IMPACT.sim(n), n);
const st = () => p.evaluate(() => ({ p: { x: +IMPACT.player.x.toFixed(2), s: IMPACT.player.state, hp: IMPACT.player.hp, m: IMPACT.player.moveName }, d: { x: +IMPACT.dummy.x.toFixed(2), s: IMPACT.dummy.state, hp: IMPACT.dummy.hp } }));
await sim(30);
// 1) approcher
await key('KeyD', true); await sim(40); await key('KeyD', false); await sim(10);
R.approach = await st();
await p.evaluate(() => { IMPACT.player.x = -0.5; IMPACT.dummy.x = 0.5; });
// 2) jab seul
await tap('KeyJ'); let hit = null;
for (let i = 0; i < 40; i++) { await sim(1); const s = await st(); if (s.d.hp < 1000 && !hit) hit = { frame: i + 1, ...s }; }
R.jab = hit; await sim(60);
// 3) enchaînement poing → poing → pied, en martelant à chaque image (comme un joueur)
await p.evaluate(() => { IMPACT.dummy.hp = 1000; });
await p.evaluate(() => { IMPACT.player.x = -0.5; IMPACT.dummy.x = 0.5; }); await sim(10);
const seq = []; let lastMove = '';
for (const [k, n] of [['KeyJ', 22], ['KeyJ', 24], ['KeyK', 40]]) {
  for (let i = 0; i < n; i++) { if (i % 3 === 0) await key(k, true); await sim(1); if (i % 3 === 1) await key(k, false); const s = await st(); const tag = s.p.m + '@' + s.p.s + ' hp' + s.d.hp + ' ' + s.d.s; if (tag !== lastMove) { seq.push(tag); lastMove = tag; } }
}
await key('KeyJ', false); await key('KeyK', false); await sim(5);
R.combo = { seq, after: await st() };
await p.screenshot({ path: out + '/combo.png' });
await sim(150); R.recover = await st();
// 4) garde : mannequin en garde, coup de pied doit être bloqué
await p.evaluate(() => { IMPACT.setMode('block'); IMPACT.dummy.hp = 1000; IMPACT.player.x = -0.5; IMPACT.dummy.x = 0.5; });
await sim(30); await tap('KeyK');
let blk = null; for (let i = 0; i < 60; i++) { await sim(1); const s = await st(); if (s.d.s === 'blockstun' && !blk) blk = s; }
R.block = { blk, after: await st() };
// 5) saut
await p.evaluate(() => { IMPACT.setMode('stand'); });
await tap('Space'); let maxY = 0; for (let i = 0; i < 60; i++) { await sim(1); maxY = Math.max(maxY, await p.evaluate(() => IMPACT.player.y)); }
R.jump = { maxY: +maxY.toFixed(2), after: await st() };
// 6) le mannequin réagit
await p.evaluate(() => { IMPACT.setMode('random'); IMPACT.player.x = -0.5; IMPACT.dummy.x = 0.45; });
for (let i = 0; i < 6; i++) { await tap('KeyJ'); await sim(40); }
R.random = await st();
await p.evaluate(() => IMPACT.pause(false));
// 7) captures en temps réel + mesure i/s
await p.evaluate(() => { IMPACT.setMode('stand'); IMPACT.setBoxes(true); });
await p.waitForTimeout(500);
await key('KeyJ', true); await p.waitForTimeout(80); await key('KeyJ', false); await p.waitForTimeout(120);
await p.screenshot({ path: out + '/boxes.png' });
await p.evaluate(() => IMPACT.setBoxes(false));
await p.waitForTimeout(2500);
R.perf = await p.evaluate(() => IMPACT.stats());
await p.screenshot({ path: out + '/idle.png' });
// 8) tactile : bouton POING via de vrais événements tactiles (simulation en pause pour compter les images)
await p.evaluate(() => { IMPACT.pause(true); IMPACT.player.x = -0.5; IMPACT.dummy.x = 0.4; IMPACT.dummy.hp = 1000; IMPACT.sim(20); });
const bp = await p.locator('#bP').boundingBox();
await p.touchscreen.tap(bp.x + bp.width / 2, bp.y + bp.height / 2);
await sim(1); R.touchStart = await st(); await sim(30);
R.touch = await st();
// joystick tactile : glisser à droite depuis la moitié gauche
const cdp = await p.context().newCDPSession(p);
const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
await p.evaluate(() => { IMPACT.player.x = -2; IMPACT.dummy.x = 2; IMPACT.sim(5); });
await tp('touchStart', 150, 300); await tp('touchMove', 190, 300); await tp('touchMove', 230, 302);
const x0 = await p.evaluate(() => IMPACT.player.x); await sim(30); const x1 = await p.evaluate(() => IMPACT.player.x);
await tp('touchEnd'); await sim(5);
R.stick = { moved: +(x1 - x0).toFixed(2), state: (await st()).p.s };
await p.evaluate(() => IMPACT.pause(false));
await p.click('#help'); await p.waitForTimeout(100); await p.screenshot({ path: out + '/help.png' });
R.errors = errs;
console.log(JSON.stringify(R, null, 1));
await b.close();
