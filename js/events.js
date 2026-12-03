// AWAKENING — la chronologie de la boucle (mêmes événements aux mêmes heures) et les boss
(function () {
  const AW = window.AW, R = AW.R;
  const EV = AW.events = {};
  const G = () => AW.G;
  const place = id => AW.PLACES[id];

  EV.update = function (dt) {
    const g = G(), P = g.P;
    if (g.endless) return endless(dt);
    if (g.phase !== 'city') { if (g.phase === 'nul') nulPhase(dt); return; }
    for (const ev of AW.EVENTS) {
      const s = g.ev[ev.id], pl = place(ev.place);
      if (ev.radio && !s.radio && g.remain <= ev.radio[0]) { s.radio = 1; AW.ui.feed(ev.radio[1], ev.radio[2]); AW.audio.radio(); if (!AW.meta.known[ev.id]) { AW.meta.known[ev.id] = 1; AW.saveMeta(); } }
      if (s.st === 'wait' && g.remain <= ev.from) { s.st = 'open'; if (ev.kind === 'convoy') startConvoy(ev, s); if (ev.id === 'heraut') startBoss(ev, s); }
      if (s.st === 'open' && g.remain < ev.to && ev.kind !== 'boss') { s.st = 'missed'; AW.ui.feed('', ev.name + ' : trop tard pour cette boucle.'); }
      if (s.st === 'open' && ev.kind === 'boss' && ev.id !== 'heraut' && g.remain < ev.to) { s.st = 'missed'; AW.ui.feed('', ev.name + ' a disparu. Trop tard pour cette boucle.'); }
      if (s.st === 'open' && ev.kind !== 'convoy') {
        const d = Math.hypot(P.x - pl.x, P.z - pl.z);
        if (d < pl.r * 0.85) {
          if (ev.need && !AW.hasMem(ev.need)) { if (!s.lockShown) { s.lockShown = 1; AW.ui.feed('Elio', ev.lock); } }
          else if (ev.kind === 'boss') startBoss(ev, s);
          else startHold(ev, s);
        }
      }
      if (s.st === 'active') { if (ev.kind === 'convoy') convoy(ev, s, dt); else if (ev.kind !== 'boss') hold(ev, s, dt); }
    }
    // marqueurs au sol des lieux d'événements ouverts
    for (const ev of AW.EVENTS) {
      const s = g.ev[ev.id], pl = place(ev.place); if (ev.kind === 'convoy') continue;
      if (s.st === 'open') { const lock = ev.need && !AW.hasMem(ev.need); const c = lock ? 0x777090 : 0xffd04a; R.ring(pl.x, pl.z, pl.r * 0.85, c, 0.5 + 0.3 * Math.sin(g.clock * 4)); R.ring(pl.x, pl.z, pl.r * 0.85 * (g.clock % 1), c, 0.4 * (1 - g.clock % 1)); }
    }
  };

  function success(ev, s) {
    const g = G(); s.st = 'done'; g.evDone++;
    AW.meta.known[ev.id] = 1;
    if (ev.ancre) { g.P.ancres[ev.id] = true; AW.ui.banner('ANCRE DE ' + (ev.ancre === 'Ombre' ? 'L\'' : 'LA ') + ev.ancre.toUpperCase(), 'ancre'); AW.audio.memory(); }
    g.remember(ev.id);
    g.P.hp = Math.min(g.P.maxHp, g.P.hp + g.P.maxHp * 0.35);
    g.queue += 1;
  }
  function fail(ev, s, msg) { s.st = 'failed'; AW.ui.feed('', msg); AW.audio.erase(); }

  // ---- le convoi : trois camions à détruire avant qu'ils quittent la ville ----
  function startConvoy(ev, s) {
    const g = G(); s.st = 'active'; s.trucks = [];
    for (let i = 0; i < 3; i++) {
      const e = g.spawn('camion', 150 + i * 11, 30, { extra: { event: true } }); e.hp = e.maxHp = 380 + i * 40; e.model = g.addModel(R.makeTruck()); e.model.rotation.y = Math.PI;
      e.onDeath = () => { g.removeModel(e.model); R.emit(e.x, 2, e.z, 0xa070ff, 40, 12, 0.9, 0.9, 4); AW.audio.boom(2); R.shock(e.x, e.z, 8, 0xff3030); };
      s.trucks.push(e);
      for (let k = 0; k < 2; k++) g.spawn('drone', 150 + i * 11 + AW.rnd(-3, 3), 26 + k * 8, { extra: { event: true } });
    }
  }
  function convoy(ev, s, dt) {
    let alive = 0, escaped = 0;
    for (const e of s.trucks) {
      if (e.dead && !e.escaped) continue;
      if (e.escaped) { escaped++; continue; }
      alive++; e.model.userData.cage.rotation.y += dt * 2;
      if (e.x < -165) { e.escaped = true; e.dead = true; G().removeModel(e.model); escaped++; alive--; }
    }
    if (!alive) { if (!escaped) { success(ev, s); AW.ui.dialog(AW.DIALOGS.convoi); } else fail(ev, s, 'Un camion s\'est échappé. Le convoi est perdu pour cette boucle.'); }
  }

  // ---- tenir une zone : protéger Mara, pirater la Tour, ouvrir les Archives ----
  function startHold(ev, s) {
    const g = G(), pl = place(ev.place); s.st = 'active'; s.t = ev.dur; s.spawnT = 0;
    if (ev.id === 'mara') { s.npc = { x: pl.x, z: pl.z - 2, hp: 160, maxHp: 160 }; s.model = g.addModel(R.makeMara()); s.model.position.set(pl.x, 0, pl.z - 2); s.model.rotation.y = Math.PI; }
    else { s.npc = ev.id === 'archives' ? { x: pl.x, z: pl.z, hp: 260, maxHp: 260 } : null; s.model = g.addModel(R.makeTerminal(ev.id === 'archives' ? 0x3dffb5 : 0xff3030)); s.model.position.set(pl.x, 0, pl.z); }
    if (ev.id === 'archives') AW.ui.dialog(AW.DIALOGS.archives);
    if (ev.id === 'varek') AW.ui.feed('Elio', 'Code 0417… Le sas s\'ouvre. Il faut tenir le terminal.');
    if (ev.id === 'mara') AW.ui.feed('Mara', 'Elio ! Ne les laisse pas m\'approcher !');
    AW.audio.alarm();
  }
  function hold(ev, s, dt) {
    const g = G(), P = g.P, pl = place(ev.place);
    const inside = Math.hypot(P.x - pl.x, P.z - pl.z) < (ev.kind === 'hack' ? 3.5 : pl.r * 0.9);
    if (inside) s.t -= dt;
    s.spawnT -= dt;
    if (s.spawnT <= 0) {
      s.spawnT = ev.id === 'archives' ? 0.45 : 0.7;
      const a = Math.random() * 6.28, x = pl.x + Math.cos(a) * (pl.r + 6), z = pl.z + Math.sin(a) * (pl.r + 6);
      if (!R.blocked(x, z, 1)) {
        const type = ev.id === 'varek' ? (Math.random() < 0.6 ? 'drone' : 'eclat') : AW.pick(['eclat', 'eclat', 'rodeur', 'masse']);
        const e = g.spawn(type, x, z, { extra: { event: true } });
        if (s.npc && Math.random() < 0.55 && type !== 'drone') e.target = s.npc;
      }
    }
    if (s.model) { s.model.userData.ph = (s.model.userData.ph || 0); if (s.model.userData.gem) s.model.userData.gem.rotation.y += dt * 2; }
    const k = 1 - s.t / ev.dur, c = ev.id === 'archives' ? 0x3dffb5 : ev.id === 'varek' ? 0xff3030 : 0xffd04a, rr = ev.kind === 'hack' ? 3.5 : pl.r * 0.9;
    R.ring(pl.x, pl.z, rr, c, inside ? 0.9 : 0.35); R.disc(pl.x, pl.z, rr * k, c, 0.18);
    if (s.npc) {
      const n = s.npc; if (n.hitT > 0) n.hitT -= dt;
      const w = 3 * Math.max(0, n.hp / n.maxHp); R.quad(n.x - 1.5, n.z + 2.2, n.x + 1.5, n.z + 2.2, 0.35, 0x401018, 1, 0.2); R.quad(n.x - 1.5, n.z + 2.2, n.x - 1.5 + w, n.z + 2.2, 0.35, n.hitT > 0 ? 0xffffff : 0x4affa0, 1, 0.21);
      if (n.hp <= 0) { cleanupHold(s); for (const e of g.enemies) if (e.target === n) e.target = null; return fail(ev, s, ev.id === 'mara' ? 'Mara est tombée… Elle reviendra à la prochaine boucle.' : 'Le sceau des Archives s\'est brisé.'); }
    }
    if (s.t <= 0) {
      cleanupHold(s); for (const e of g.enemies) if (s.npc && e.target === s.npc) e.target = null;
      g.near(pl.x, pl.z, pl.r + 8, e => { if (!e.boss) g.kill(e, []); });
      R.shock(pl.x, pl.z, pl.r + 6, c, 0.6);
      success(ev, s);
      if (ev.id === 'mara') AW.ui.dialog(AW.DIALOGS.mara);
      else if (ev.id === 'varek') AW.ui.dialog(AW.DIALOGS.varek);
      else if (ev.id === 'archives') AW.ui.dialog(AW.DIALOGS.archivesWin);
    }
  }
  function cleanupHold(s) { if (s.model) G().removeModel(s.model); s.model = null; }

  // ---------- boss ----------
  function startBoss(ev, s) {
    const g = G(), pl = place(ev.place); s.st = 'active';
    const b = makeBoss(ev.boss, ev.id === 'heraut' ? 0 : pl.x, ev.id === 'heraut' ? -9 : pl.z);
    b.ev = ev; b.evs = s;
    if (ev.id === 'heraut') {
      const n = Object.keys(g.P.ancres).length;
      if (n < 3) { b.invuln = true; b.onInvulnHit = () => { if (!b.warned) { b.warned = 1; AW.ui.dialog(AW.DIALOGS.herautShield); } }; AW.ui.feed('', 'Ancres : ' + n + ' / 3. Le Héraut est intouchable.'); }
    }
    AW.ui.dialog(AW.DIALOGS[ev.boss] || [['', b.name]]);
  }
  function makeBoss(id, x, z, mul = 1) {
    const g = G(), d = AW.BOSSES[id];
    const b = { boss: true, id, name: d.name, x, z, vx: 0, vz: 0, kx: 0, kz: 0, r: d.r, hp: d.hp * mul, maxHp: d.hp * mul, dmg: 18, t: 2, phase: 1, flash: 0, slowT: 0, slowK: 1, freezeT: 0, d: { glow: d.glow }, yaw: 0, a: 0, orbT: 0 };
    b.model = g.addModel(R.makeBoss(id)); b.model.position.set(x, 0, z);
    g.enemies.push(b); g.boss = b; AW.audio.setIntensity(2); AW.audio.music('boss');
    R.shock(x, z, 12, d.glow, 0.8); G().shake = 0.6;
    return b;
  }
  EV.makeBoss = makeBoss;
  function ring(b, n, spd, off = 0, col) { for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; G().eshot(b.x, b.z, Math.cos(a) * spd, Math.sin(a) * spd, b.dmg * 0.8, col); } }
  function aimed(b, n, spread, spd, col) { const P = G().P, a0 = Math.atan2(P.z - b.z, P.x - b.x); for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * spread; G().eshot(b.x, b.z, Math.cos(a) * spd, Math.sin(a) * spd, b.dmg * 0.8, col); } }
  function circleTele(x, z, r, delay, dmg, col) {
    R.timed(delay, k => { R.ring(x, z, r, col, 0.8); R.disc(x, z, r * k, col, 0.3); });
    G().later(delay, () => { const P = G().P; if (Math.hypot(P.x - x, P.z - z) < r + P.r) G().hurt(dmg); R.flashDisc(x, z, r, col, 0.3); R.emit(x, 1, z, col, 12, r * 3, 0.4, 0.7); AW.audio.boom(0.5); });
  }
  function lineTele(x1, z1, x2, z2, w, delay, dmg, col, after) {
    R.timed(delay, k => { R.quad(x1, z1, x2, z2, w, col, 0.25 + k * 0.3, 0.15); });
    G().later(delay, () => { const P = G().P; let hit = false; AW.powers.segHit(x1, z1, x2, z2, w / 2, () => {}); const dx = x2 - x1, dz = z2 - z1, L2 = dx * dx + dz * dz; let t = ((P.x - x1) * dx + (P.z - z1) * dz) / L2; t = AW.clamp(t, 0, 1); if (Math.hypot(x1 + dx * t - P.x, z1 + dz * t - P.z) < w / 2 + P.r) hit = true; if (hit) G().hurt(dmg); R.lineFx(x1, z1, x2, z2, w, col, 0.3); if (after) after(); });
  }
  function shieldUp(b, frac) {
    const own = G().ownedEls(); b.shield = AW.pick(own.length ? own : AW.unlockedElements()); b.shieldHp = b.shieldMax = b.maxHp * frac;
    AW.ui.feed('', b.name + ' se protège : bouclier de ' + AW.ELEMENTS[b.shield].name + ' ! Seul cet élément le brise.');
  }

  EV.bossUpdate = function (b, dt) {
    const g = G(), P = g.P; if (b.flash > 0) b.flash -= dt;
    let mul = b.slowT > 0 ? (b.slowT -= dt, b.slowK) : 1;
    const dx = P.x - b.x, dz = P.z - b.z, dist = Math.hypot(dx, dz) || 1;
    b.t -= dt * mul; b.a += dt;
    const u = b.model.userData, hpK = b.hp / b.maxHp;
    if (b.id === 'collecteur') {
      if (b.phase === 1 && hpK < 0.5) { b.phase = 2; shieldUp(b, 0.12); }
      if (b.st !== 'grab') { const sp = 2.4 * mul; b.x += dx / dist * sp * dt * (dist > 6 ? 1 : -0.5); b.z += dz / dist * sp * dt * (dist > 6 ? 1 : -0.5); }
      u.hands.forEach((h, i) => { const a = b.a * 1.5 + i * Math.PI; h.position.set(Math.cos(a) * 3.2, 3 + Math.sin(b.a * 3 + i) * 0.4, Math.sin(a) * 3.2); });
      b.model.rotation.y = Math.atan2(dx, dz);
      if (b.t <= 0) {
        const r = Math.random(); b.t = b.phase === 2 ? 1.6 : 2.3;
        if (r < 0.4) { ring(b, b.phase === 2 ? 22 : 16, 7, b.a, 0xd0a0ff); if (b.phase === 2) g.later(0.4, () => ring(b, 22, 7, b.a + 0.15, 0xd0a0ff)); AW.audio.blast(); }
        else if (r < 0.75) { const x2 = b.x + dx / dist * 20, z2 = b.z + dz / dist * 20; b.st = 'grab'; lineTele(b.x, b.z, x2, z2, 3, 0.8, 22, 0xd0a0ff, () => { b.x = x2 - dx / dist * 2; b.z = z2 - dz / dist * 2; b.st = null; R.collide(b, b.r, true); }); }
        else { for (let i = 0; i < 6; i++) g.spawn(i % 3 ? 'eclat' : 'rodeur', b.x + AW.rnd(-5, 5), b.z + AW.rnd(-5, 5), { extra: { event: true } }); R.shock(b.x, b.z, 6, 0xd0a0ff); }
      }
    } else if (b.id === 'kade') {
      if (b.phase === 1 && hpK < 0.5) { b.phase = 2; shieldUp(b, 0.12); }
      const hum = u.hum;
      if (b.st === 'dash') { b.x += b.ddx * 30 * dt; b.z += b.ddz * 30 * dt; b.dt -= dt; R.emit(b.x, 1, b.z, 0x4ad6ff, 3, 2, 0.4, 0.7); if (b.dt <= 0) b.st = null; }
      else if (b.st !== 'wind') { const want = dist > 10 ? 1 : dist < 7 ? -1 : 0; const sp = 6 * mul; b.x += (dx / dist * want - dz / dist * 0.8) * sp * dt; b.z += (dz / dist * want + dx / dist * 0.8) * sp * dt; }
      R.collide(b, 1, true); if (b.model) { b.model.rotation.y = Math.atan2(dx, dz); R.animHumanoid(hum, b.st === 'dash' ? 14 : 6, dt); }
      if (b.t <= 0) {
        const r = Math.random(); b.t = b.phase === 2 ? 1.3 : 1.9;
        if (r < 0.35) { b.st = 'wind'; const x2 = b.x + dx / dist * 24, z2 = b.z + dz / dist * 24; b.ddx = dx / dist; b.ddz = dz / dist; lineTele(b.x, b.z, x2, z2, 2.2, 0.55, 20, 0x4ad6ff, () => { b.st = 'dash'; b.dt = 0.8; }); }
        else if (r < 0.7) { aimed(b, b.phase === 2 ? 7 : 5, 0.22, 13, 0x4ad6ff); AW.audio.zap(); }
        else { const n = b.phase === 2 ? 6 : 4; for (let i = 0; i < n; i++) circleTele(P.x + (i ? AW.rnd(-6, 6) : P.vx * 0.5), P.z + (i ? AW.rnd(-6, 6) : P.vz * 0.5), 2.6, 0.9, 20, 0x4ad6ff); }
      }
    } else if (b.id === 'heraut') {
      if (!b.invuln && b.phase === 1 && hpK < 0.6) { b.phase = 2; shieldUp(b, 0.08); }
      if (!b.invuln && b.phase === 2 && hpK < 0.3) { b.phase = 3; }
      b.x = Math.cos(b.a * 0.25) * 10; b.z = Math.sin(b.a * 0.25) * 10;
      u.core.rotation.y += dt; u.halo.rotation.z += dt * 0.5; u.wings.rotation.y -= dt * 0.4; u.core.position.y = 5 + Math.sin(b.a * 2) * 0.4;
      if (b.st === 'spiral') { b.sp -= dt; b.ss = (b.ss || 0) - dt; if (b.ss <= 0) { b.ss = 0.09; for (let k = 0; k < (b.phase === 3 ? 3 : 2); k++) { const a = b.a * 2.2 + k * Math.PI * 2 / (b.phase === 3 ? 3 : 2); g.eshot(b.x, b.z, Math.cos(a) * 7, Math.sin(a) * 7, 14, 0xffffff); } } if (b.sp <= 0) b.st = null; }
      if (b.st === 'beams') {
        b.bt -= dt; const act = b.bt < 2.6; const n = b.phase === 3 ? 4 : 3;
        for (let i = 0; i < n; i++) { const a = b.ba + i / n * Math.PI * 2 + (act ? (2.6 - b.bt) * 0.6 : 0), x2 = b.x + Math.cos(a) * 30, z2 = b.z + Math.sin(a) * 30;
          R.quad(b.x, b.z, x2, z2, act ? 1.6 : 0.3, 0xffffff, act ? 0.9 : 0.5, 0.5);
          if (act) { const ddx = x2 - b.x, ddz = z2 - b.z, L2 = ddx * ddx + ddz * ddz; let t = AW.clamp(((P.x - b.x) * ddx + (P.z - b.z) * ddz) / L2, 0, 1); if (Math.hypot(b.x + ddx * t - P.x, b.z + ddz * t - P.z) < 0.8 + P.r) g.hurt(18); } }
        if (b.bt <= 0) b.st = null;
      }
      if (b.t <= 0 && !b.st) {
        const r = Math.random(); b.t = b.phase === 3 ? 1.4 : 2.0;
        if (r < 0.3) { b.st = 'spiral'; b.sp = 3; }
        else if (r < 0.55) { b.st = 'beams'; b.bt = 3.4; b.ba = Math.random() * 6; b.t = 3.6; }
        else if (r < 0.85) { for (let i = 0; i < (b.phase === 3 ? 8 : 6); i++) circleTele(P.x + (i ? AW.rnd(-8, 8) : 0), P.z + (i ? AW.rnd(-8, 8) : 0), 3.4, 1.0, 26, 0xffffff); }
        else { for (let i = 0; i < 4; i++) g.spawn('masse', b.x + AW.rnd(-8, 8), b.z + AW.rnd(-8, 8), { extra: { event: true } }); }
      }
      if (b.invuln) R.shieldAt(b.x, 5, b.z, 5, b.a, 0xffffff, 0.5);
    } else if (b.id === 'nul') {
      u.shards.children.forEach((s, i) => { const a = s.userData.a + b.a * 0.7; s.position.set(Math.cos(a) * 7, 4 + Math.sin(b.a * 2 + i) * 1.5, Math.sin(a) * 7); s.rotation.y += dt * 3; });
      u.iris.lookAt(P.x, 5, P.z + 100); b.model.rotation.y = Math.atan2(dx, dz);
      if (b.phase === 1 && hpK < 0.66) { b.phase = 2; shieldUp(b, 0.07); }
      if (b.phase === 2 && hpK < 0.33) { b.phase = 3; shieldUp(b, 0.07); AW.ui.feed('NUL', '…POURQUOI… REFUSES-TU… LA FIN…'); }
      const sp = 2 * mul; if (dist > 9) { b.x += dx / dist * sp * dt; b.z += dz / dist * sp * dt; }
      if (b.st === 'pull') { b.pt -= dt; P.x -= dx / dist * 5.5 * dt; P.z -= dz / dist * 5.5 * dt; R.ring(b.x, b.z, 14 * (b.pt % 0.5) * 2, 0xff4fd8, 0.6); b.ps = (b.ps || 0) - dt; if (b.ps <= 0) { b.ps = 0.5; ring(b, 14, 6, b.a, 0xff4fd8); } if (b.pt <= 0) b.st = null; }
      if (b.st === 'spiral') { b.sp -= dt; b.ss = (b.ss || 0) - dt; if (b.ss <= 0) { b.ss = 0.07; for (let k = 0; k < 2; k++) { const a = b.a * 2.6 * (k ? -1 : 1); g.eshot(b.x, b.z, Math.cos(a) * 7.5, Math.sin(a) * 7.5, 16, k ? 0xffffff : 0xff4fd8); } } if (b.sp <= 0) b.st = null; }
      if (b.t <= 0 && !b.st) {
        const r = Math.random(); b.t = b.phase === 3 ? 1.2 : 1.8;
        if (r < 0.28) { b.st = 'spiral'; b.sp = 3.2; }
        else if (r < 0.48) { b.st = 'pull'; b.pt = 2.5; }
        else if (r < 0.78) { for (let i = 0; i < 7; i++) circleTele(P.x + (i ? AW.rnd(-9, 9) : 0), P.z + (i ? AW.rnd(-9, 9) : 0), 3.2, 0.95, 26, 0xff4fd8); }
        else { aimed(b, 9, 0.16, 11, 0xffffff); if (b.phase >= 2) g.later(0.3, () => aimed(b, 9, 0.16, 11, 0xff4fd8)); }
      }
    }
    // contact
    if (dist < b.r + P.r && !b.invuln) g.hurt(b.dmg);
    if (b.flash > 0 && b.model) b.model.scale.setScalar(1.04); else if (b.model) b.model.scale.setScalar(1);
  };

  EV.bossDown = function (b) {
    const g = G(); g.boss = null; g.bossKills++; AW.meta.stats.bosses++;
    R.shock(b.x, b.z, 16, b.d.glow, 0.9); R.shock(b.x, b.z, 10, 0xffffff, 0.6); R.emit(b.x, 3, b.z, b.d.glow, 90, 18, 1.2, 1, 5);
    AW.audio.ko(); g.shake = 1; AW.ui.flash('#ffffff', 0.4);
    g.removeModel(b.model);
    for (const gm of g.gems) gm.pull = true;
    for (let i = 0; i < 14; i++) g.dropGem(b.x + AW.rnd(-3, 3), b.z + AW.rnd(-3, 3), 18, 'xp');
    g.dropGem(b.x, b.z, 5, 'frag'); g.dropGem(b.x + 1, b.z, 40, 'heart');
    AW.audio.music(g.endless ? 'boss' : 'loop'); AW.audio.setIntensity(1);
    if (g.endless) { g.queue++; return; }
    if (b.id === 'nul') return victory();
    const ev = b.ev, s = b.evs; success(ev, s);
    if (b.id === 'collecteur') AW.ui.dialog(AW.DIALOGS.collecteurWin);
    if (b.id === 'kade') AW.ui.dialog(AW.DIALOGS.kadeWin);
    if (b.id === 'heraut') { AW.ui.dialog(AW.DIALOGS.herautWin, () => startNul()); }
  };

  // ---- au-delà du Héraut : la ville disparaît, Nul apparaît ----
  function startNul() {
    const g = G(); g.phase = 'nul'; g.noCollide = true; g.nulT = 0;
    for (const e of g.enemies) if (!e.boss) e.dead = true;
    g.eshots.length = 0; AW.ui.banner('LE TEMPS S\'ARRÊTE', 'erase'); AW.audio.timeStop(true);
    g.later(2.5, () => { const b = makeBoss('nul', g.P.x, g.P.z - 16); b.dmg = 22; AW.ui.feed('NUL', 'TU AS REFUSÉ MINUIT MILLE FOIS. JE SUIS CE QUI RESTE APRÈS.'); });
  }
  function nulPhase(dt) { const g = G(); R.U.voidR.value = Math.max(0, R.U.voidR.value - dt * 70); }
  function victory() {
    const g = G(); g.remember('nul'); AW.meta.ended = true; AW.saveMeta();
    AW.ui.dialog(AW.DIALOGS.nulWin, () => { g.endLoop('victory'); });
  }

  // ---- boucle infinie : des boss reviennent régulièrement ----
  function endless(dt) {
    const g = G(); g.bossTimer -= dt;
    if (g.bossTimer <= 0 && !g.boss) {
      g.bossTimer = 150; const id = AW.pick(['collecteur', 'kade', 'heraut']); const P = g.P;
      const b = makeBoss(id, P.x + 14, P.z - 10, 1 + g.elapsed / 300); AW.ui.feed('', b.name + ' surgit de la boucle !');
    }
  }
})();
