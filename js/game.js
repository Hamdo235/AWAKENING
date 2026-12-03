// AWAKENING — la boucle : Elio, les ennemis, les échos (XP), les cartes, la mort et le rembobinage
(function () {
  const AW = window.AW, R = AW.R, I = AW.input;
  const G = AW.G = { state: 'idle', enemies: [], eshots: [], pshots: [], gems: [], zones: [], timers: [], models: [] };
  let P = null;
  AW.xpNeed = l => Math.round(4 + l * 2 + l * l * 0.1);

  // ---------- démarrage d'une boucle ----------
  G.start = function (mode) {
    G.clear();
    const u = AW.upg;
    G.mode = mode; G.endless = mode === 'endless';
    G.total = AW.LOOP_TIME + 15 * u('sursis'); G.remain = G.total; G.elapsed = 0; G.clock = 0;
    G.spawnAcc = 0; G.tideT = 55; G.shake = 0; G.noCollide = false; G.phase = 'city'; G.bossTimer = 120;
    P = G.P = { x: 0, z: 10, vx: 0, vz: 0, face: Math.PI, r: 0.6, hp: 1, maxHp: 1, inv: 1, dashCd: 0, dashT: 0, dx: 0, dz: 1,
      lvl: 1, xp: 0, need: AW.xpNeed(1), powers: [], pas: {}, aw: 0, awT: 0, rerolls: 1 + u('relance'), rewinds: (AW.hasMem('boucle') ? 1 : 0) + u('rembob'),
      kills: 0, ancres: {}, snaps: [], snapT: 0, outT: 0, echoT: 0 };
    G.calc(); P.hp = P.maxHp = G.S.maxHp;
    G.queue = u('savoir'); G.memGained = []; G.evDone = 0; G.bossKills = 0; G.fragBonus = 0;
    G.ev = {}; for (const e of AW.EVENTS) G.ev[e.id] = { st: 'wait' };
    G.rec = []; G.recT = 0; const gh = AW.loadGhost(); G.ghostPath = gh && gh.p && gh.p.length > 8 ? gh.p : null;
    if (!G.elio) { G.elio = R.makeElio(); R.scene.add(G.elio); }
    if (!G.ghost) { G.ghost = R.makeGhost(); R.scene.add(G.ghost); }
    G.elio.visible = true; G.ghost.visible = false;
    const el = AW.unlockedElements().includes(AW.meta.startEl) ? AW.meta.startEl : 'feu';
    G.addPower(AW.ELEMENTS[el].power);
    R.U.voidR.value = 230; R.camLook.set(P.x, 0, P.z);
    G.state = 'run'; I.reset();
    AW.audio.setIntensity(0); AW.audio.music(G.endless ? 'boss' : 'loop');
    if (!G.endless) AW.ui.feed('', AW.meta.loops === 0 ? 'Il reste dix minutes avant que le Vide efface Néo-Valcor.' : 'Boucle ' + (AW.meta.loops + 1) + '. Tu te souviens de tout.');
    else AW.ui.feed('', 'Boucle infinie : survis le plus longtemps possible.');
  };
  G.clear = function () {
    for (const m of G.models) R.scene.remove(m); G.models = [];
    G.enemies = []; G.eshots = []; G.pshots = []; G.gems = []; G.zones = []; G.timers = []; G.boss = null; G.npc = null;
    if (AW.powers) AW.powers.clear();
  };
  G.addModel = m => { R.scene.add(m); G.models.push(m); return m; };
  G.removeModel = m => { R.scene.remove(m); const i = G.models.indexOf(m); if (i >= 0) G.models.splice(i, 1); };
  G.later = (t, f) => G.timers.push({ t, f });

  // ---------- statistiques dérivées ----------
  G.calc = function () {
    const p = P.pas, u = AW.upg, aw = P.awT > 0;
    G.S = { dmg: (1 + 0.12 * (p.force || 0)) * (1 + 0.06 * u('force')) * (aw ? 1.35 : 1), rate: 1 / (1 - 0.08 * (p.cadence || 0)) * (aw ? 2 : 1),
      area: 1 + 0.12 * (p.ampleur || 0), spd: 8.2 * (1 + 0.08 * (p.elan || 0)) * (1 + 0.05 * u('elan')), magnet: 4 * (1 + 0.35 * (p.aimant || 0)) * (1 + 0.2 * u('aimant')),
      regen: 0.6 * (p.regen || 0), crit: 0.05 + 0.06 * (p.chance || 0), maxHp: 100 + 15 * u('vie') + 20 * (p.coeur || 0) };
    P.maxHp = G.S.maxHp;
  };
  G.ownedEls = () => { const s = new Set(); for (const p of P.powers) for (const e of AW.POWERS[p.id].el) s.add(e); return [...s]; };
  G.addPower = id => { P.powers.push({ id, lv: 1, t: 0.3 + Math.random() * 0.5 }); AW.meta.seen[id] = 1; };

  // ---------- grille spatiale des ennemis ----------
  const cells = new Map(), CS = 4;
  function rebuildGrid() {
    for (const a of cells.values()) a.length = 0;
    for (const e of G.enemies) { if (e.dead) continue; const k = Math.floor(e.x / CS) * 4096 + Math.floor(e.z / CS); let a = cells.get(k); if (!a) { a = []; cells.set(k, a); } a.push(e); }
  }
  G.near = function (x, z, r, fn) {
    const c0 = Math.floor((x - r - 3) / CS), c1 = Math.floor((x + r + 3) / CS), d0 = Math.floor((z - r - 3) / CS), d1 = Math.floor((z + r + 3) / CS);
    for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) {
      const a = cells.get(cx * 4096 + cz); if (!a) continue;
      for (let i = 0; i < a.length; i++) { const e = a[i]; if (e.dead) continue; const dx = e.x - x, dz = e.z - z, rr = r + e.r; if (dx * dx + dz * dz < rr * rr) fn(e); }
    }
  };
  G.nearest = function (x, z, maxR, skip) {
    let best = null, bd = maxR * maxR;
    for (const e of G.enemies) { if (e.dead || e.untargetable || (skip && skip.has(e))) continue; const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < bd) { bd = d; best = e; } }
    return best;
  };
  G.nearestN = function (x, z, n, maxR) {
    const arr = []; const m2 = maxR * maxR;
    for (const e of G.enemies) { if (e.dead || e.untargetable) continue; const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < m2) arr.push([d, e]); }
    arr.sort((a, b) => a[0] - b[0]); return arr.slice(0, n).map(a => a[1]);
  };

  // ---------- ennemis ----------
  G.spawn = function (type, x, z, o = {}) {
    const d = AW.ENEMIES[type], t = G.elapsed / 60;
    const hpMul = (1 + t * 0.5 + (G.endless ? t * t * 0.03 : 0)) * (o.hpMul || 1), dmgMul = 1 + t * 0.1;
    const e = { type, d, x, z, vx: 0, vz: 0, kx: 0, kz: 0, hp: d.hp * hpMul, r: d.r, spd: d.spd * (0.9 + Math.random() * 0.2), dmg: d.dmg * dmgMul, flash: 0, slowT: 0, slowK: 1, freezeT: 0,
      t: Math.random() * 2, yaw: Math.random() * 6, spin: (Math.random() - 0.5) * 3, size: d.size, xp: d.xp, orbT: 0 };
    if (o.elite) {
      e.elite = true; e.hp *= 5; e.r *= 1.35; e.size *= 1.4; e.xp *= 6; e.dmg *= 1.4;
      const own = G.ownedEls(), pool = Math.random() < 0.7 && own.length ? own : AW.unlockedElements();
      e.shield = AW.pick(pool); e.shieldHp = e.shieldMax = e.hp * 0.5;
    }
    e.maxHp = e.hp; Object.assign(e, o.extra || {});
    G.enemies.push(e); return e;
  };
  function spawnPoint(minD, maxD) {
    const vr = R.U.voidR.value - 3;
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * Math.PI * 2, d = AW.rnd(minD, maxD); let x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
      const dc = Math.hypot(x, z); if (G.phase === 'city' && dc > vr) { x *= vr / dc; z *= vr / dc; }
      if ((G.noCollide || !R.blocked(x, z, 1)) && Math.hypot(x - P.x, z - P.z) > 12) return [x, z];
    }
    return null;
  }
  function pickType() {
    const t = G.elapsed, w = [['eclat', 10], ['rodeur', t > 35 ? 4 : 0], ['oeil', t > 80 ? 3 : 0], ['masse', t > 140 ? 2.2 : 0], ['tisseur', t > 230 ? 1 : 0]];
    let s = 0; for (const a of w) s += a[1]; let r = Math.random() * s; for (const a of w) { r -= a[1]; if (r <= 0) return a[0]; } return 'eclat';
  }
  function spawner(dt) {
    if (G.phase !== 'city' && G.phase !== 'nul') return;
    const cap = AW.settings.quality === 'low' ? 150 : 230;
    const rate = (1.3 + G.elapsed * 0.011) * (G.boss ? 0.45 : 1) * (G.phase === 'nul' ? 0.5 : 1);
    G.spawnAcc += dt * rate;
    while (G.spawnAcc >= 1) {
      G.spawnAcc -= 1; if (G.enemies.length >= cap) continue;
      const p = spawnPoint(24, 32); if (!p) continue;
      G.spawn(pickType(), p[0], p[1], { elite: G.elapsed > 100 && Math.random() < 0.045 });
    }
    // marée : un anneau d'Éclats qui se referme sur Elio
    G.tideT -= dt;
    if (G.tideT <= 0 && G.elapsed > 50) {
      G.tideT = 48; const n = Math.min(40, 16 + Math.floor(G.elapsed / 20));
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = P.x + Math.cos(a) * 21, z = P.z + Math.sin(a) * 21; if (!R.blocked(x, z, 0.8)) G.spawn(G.elapsed > 300 && i % 4 === 0 ? 'rodeur' : 'eclat', x, z); }
      AW.ui.feed('', 'Une marée du Vide se referme sur toi !');
    }
  }
  G.eshot = (x, z, vx, vz, dmg, col, r = 0.42, life = 5) => { G.eshots.push({ x, z, vx, vz, dmg, col: col || 0xff3d6a, r, life }); };

  function updateEnemies(dt) {
    const now = G.clock;
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (e.boss) { AW.events.bossUpdate(e, dt); continue; }
      if (e.flash > 0) e.flash -= dt;
      let mul = 1; if (e.freezeT > 0) { e.freezeT -= dt; mul = 0; } else if (e.slowT > 0) { e.slowT -= dt; mul = e.slowK; }
      const tx = e.target ? e.target.x : P.x, tz = e.target ? e.target.z : P.z;
      let dx = tx - e.x, dz = tz - e.z; const dist = Math.hypot(dx, dz) || 1; dx /= dist; dz /= dist;
      let wx = dx * e.spd, wz = dz * e.spd; e.t -= dt * mul;
      const d = e.d;
      if (d.convoy) { wx = -e.spd; wz = (30 - e.z) * 0.5; }
      else if (d.dash) {
        if (e.st === 'wind') { wx = wz = 0; R.quad(e.x, e.z, e.x + e.ddx * 7, e.z + e.ddz * 7, 0.5, 0xff4f7a, 0.5); if (e.t <= 0) { e.st = 'dash'; e.t = 0.35; } }
        else if (e.st === 'dash') { wx = e.ddx * 18; wz = e.ddz * 18; if (e.t <= 0) { e.st = null; e.t = 2.2 + Math.random(); } }
        else if (dist < 9 && e.t <= 0 && !e.target) { e.st = 'wind'; e.t = 0.45; e.ddx = dx; e.ddz = dz; }
      } else if (d.ranged) {
        if (dist < 8) { wx = -dx * e.spd; wz = -dz * e.spd; } else if (dist < 12) { wx = -dz * e.spd * 0.6; wz = dx * e.spd * 0.6; }
        if (e.t <= 0 && dist < 18) {
          e.t = e.type === 'drone' ? 2.6 : 2.3;
          const n = e.type === 'drone' ? 3 : 1;
          for (let i = 0; i < n; i++) G.later(i * 0.14, () => { if (!e.dead) G.eshot(e.x, e.z, (P.x - e.x) / dist * 9, (P.z - e.z) / dist * 9, e.dmg, e.type === 'drone' ? 0xff3030 : 0xffe070); });
        }
      } else if (d.spawner && e.t <= 0) { e.t = 6; for (let i = 0; i < 3; i++) G.spawn('eclat', e.x + AW.rnd(-2, 2), e.z + AW.rnd(-2, 2)); }
      const k = Math.min(1, dt * 5);
      e.vx += (wx * mul - e.vx) * k; e.vz += (wz * mul - e.vz) * k;
      e.x += (e.vx + e.kx) * dt; e.z += (e.vz + e.kz) * dt; const kd = Math.max(0, 1 - dt * 8); e.kx *= kd; e.kz *= kd;
      e.yaw += e.spin * dt * mul + (d.geo === 'octa' ? dt * 2 * mul : 0);
      // contact
      if (!e.target && dist < e.r + P.r + 0.1 && mul > 0) G.hurt(e.dmg);
      if (e.target && dist < e.r + 1 && mul > 0 && e.t <= 0) { e.target.hp -= e.dmg; e.t = 1; e.target.hitT = 0.2; }
      // séparation
      G.near(e.x, e.z, e.r, o => { if (o === e || o.boss) return; const ox = e.x - o.x, oz = e.z - o.z, dd = Math.hypot(ox, oz) || 0.01, ov = e.r + o.r - dd; if (ov > 0) { e.x += ox / dd * ov * 0.5; e.z += oz / dd * ov * 0.5; } });
      if (!d.convoy && !G.noCollide) R.collide(e, e.r * 0.8, true);
      if (!e.target && !d.convoy && !e.event && dist > 55) { e.dead = true; e.despawn = true; }
      if (now < 0) e.dead = true;
    }
  }

  // ---------- dégâts infligés ----------
  G.hit = function (e, dmg, els, o = {}) {
    if (e.dead || e.invuln) { if (e.invuln && e.onInvulnHit) e.onInvulnHit(); return 0; }
    dmg *= G.S.dmg; const crit = Math.random() < G.S.crit; if (crit) dmg *= 2;
    if (e.shield) {
      const match = els.includes(e.shield);
      e.shieldHp -= match ? dmg * 1.4 : dmg * 0.12; e.flash = 0.06;
      if (Math.random() < 0.25) R.num(e.x, 2.2, e.z, match ? Math.round(dmg) : 'résiste', match ? 'sh' : 'res');
      if (e.shieldHp <= 0) G.breakShield(e);
      return 0;
    }
    e.hp -= dmg; e.flash = 0.1;
    if (!o.nonum && (crit || dmg > 8 || Math.random() < 0.35)) R.num(e.x, 2 + e.r, e.z, Math.round(dmg), crit ? 'crit' : '');
    if (o.kb && !e.boss && !e.d.convoy) { const dx = e.x - (o.fx !== undefined ? o.fx : P.x), dz = e.z - (o.fz !== undefined ? o.fz : P.z), l = Math.hypot(dx, dz) || 1, k = o.kb / (e.elite ? 2.5 : 1) / (e.type === 'masse' ? 2 : 1); e.kx += dx / l * k; e.kz += dz / l * k; }
    if (o.slow) { e.slowT = Math.max(e.slowT, o.slowT || 2); e.slowK = Math.min(e.boss ? 1 : 1, e.boss ? Math.max(0.6, o.slow) : o.slow); }
    if (o.freeze) { if (e.boss) { e.slowT = o.freeze; e.slowK = 0.6; } else e.freezeT = Math.max(e.freezeT, o.freeze); }
    if (e.hp <= 0) G.kill(e, els);
    return dmg;
  };
  G.breakShield = function (e) {
    const c = AW.ELEMENTS[e.shield].color; e.shield = null; e.flash = 0.3;
    R.shock(e.x, e.z, 5, c, 0.5); R.emit(e.x, 1.5, e.z, c, 30, 12, 0.6, 0.8, 3);
    R.num(e.x, 3, e.z, 'RUPTURE !', 'brk'); AW.audio.shieldBreak(); G.shake = Math.max(G.shake, 0.5);
    P.aw = Math.min(100, P.aw + 6);
    if (e.onShieldBreak) e.onShieldBreak();
  };
  G.kill = function (e, els) {
    e.dead = true; P.kills++;
    const c = e.d ? e.d.glow : 0xffffff;
    R.emit(e.x, 1, e.z, c, e.elite ? 26 : 8, e.elite ? 9 : 6, 0.5, 0.55, 1.5);
    if (e.boss) return AW.events.bossDown(e);
    if (e.onDeath) e.onDeath();
    P.aw = Math.min(100, P.aw + (e.elite ? 6 : 0.7));
    G.dropGem(e.x, e.z, e.xp, 'xp');
    if (e.elite) { G.dropGem(e.x + 0.8, e.z, 1, 'frag'); if (Math.random() < 0.4) G.dropGem(e.x - 0.8, e.z, 25, 'heart'); }
    else if (Math.random() < 0.004) G.dropGem(e.x, e.z, 20, 'heart');
    if (AW.powers.onKill) AW.powers.onKill(e);
  };

  // ---------- échos (XP), fragments, cœurs ----------
  G.dropGem = function (x, z, v, kind) {
    if (kind === 'xp' && G.gems.length > 340) { const g = G.gems[Math.floor(Math.random() * G.gems.length)]; if (g.kind === 'xp') { g.v += v; return; } }
    G.gems.push({ x: x + AW.rnd(-0.4, 0.4), z: z + AW.rnd(-0.4, 0.4), v, kind, y: 0.6, vy: 4, pull: false, yaw: Math.random() * 6 });
  };
  function updateGems(dt) {
    const m = G.S.magnet;
    for (let i = G.gems.length - 1; i >= 0; i--) {
      const g = G.gems[i]; g.vy -= 20 * dt; g.y = Math.max(0.6, g.y + g.vy * dt); g.yaw += dt * 3;
      const dx = P.x - g.x, dz = P.z - g.z, d = Math.hypot(dx, dz);
      if (d < m || g.pull || P.awT > 0) { g.pull = true; const s = 6 + (g.sp = (g.sp || 0) + dt * 40); g.x += dx / d * s * dt; g.z += dz / d * s * dt; }
      if (d < 0.9) {
        G.gems.splice(i, 1);
        if (g.kind === 'xp') G.gainXp(g.v);
        else if (g.kind === 'frag') { G.fragBonus += g.v; R.num(P.x, 2.6, P.z, '+1 fragment', 'frag'); AW.audio.ping(); }
        else { P.hp = Math.min(P.maxHp, P.hp + g.v); R.num(P.x, 2.6, P.z, '+' + g.v, 'heal'); AW.audio.ping(); }
        continue;
      }
      const col = g.kind === 'frag' ? 0xff4fd8 : g.kind === 'heart' ? 0xff4060 : g.v < 3 ? 0x4ad6ff : g.v < 12 ? 0x4affa0 : 0xffd04a;
      R.gem(g.x, g.y, g.z, g.kind === 'xp' ? (g.v < 3 ? 0.9 : g.v < 12 ? 1.2 : 1.6) : 1.5, g.yaw, col);
    }
  }
  G.gainXp = function (v) {
    P.xp += v; G.pickT = (G.pickT || 0);
    if (G.clock - (G.lastPing || 0) > 0.07) { AW.audio.pick(); G.lastPing = G.clock; }
    while (P.xp >= P.need) { P.xp -= P.need; P.lvl++; P.need = AW.xpNeed(P.lvl); G.queue++; }
  };

  // ---------- cartes (choix à chaque niveau) ----------
  G.makeCards = function (n) {
    const pool = [], owned = {}; for (const p of P.powers) owned[p.id] = p;
    const consumed = new Set(); for (const p of P.powers) { const d = AW.POWERS[p.id]; if (d.fusion) for (const e of d.el) consumed.add(AW.ELEMENTS[e].power); }
    for (const f of AW.FUSIONS) {
      if (owned[f]) continue; const d = AW.POWERS[f], a = owned[AW.ELEMENTS[d.el[0]].power], b = owned[AW.ELEMENTS[d.el[1]].power];
      if (a && b && a.lv >= 3 && b.lv >= 3) pool.push({ kind: 'fusion', id: f, w: 1000 });
    }
    for (const p of P.powers) { const d = AW.POWERS[p.id]; if (p.lv < d.max) pool.push({ kind: 'up', id: p.id, w: d.fusion ? 14 : 10 }); }
    if (P.powers.length < 4) for (const el of AW.unlockedElements()) { const id = AW.ELEMENTS[el].power; if (!owned[id] && !consumed.has(id)) pool.push({ kind: 'new', id, w: 7 }); }
    const pc = Object.keys(P.pas).length;
    for (const k in AW.PASSIVES) { const lv = P.pas[k] || 0; if (lv >= AW.PASSIVES[k].max) continue; if (!lv && pc >= 4) continue; pool.push({ kind: 'pas', id: k, w: lv ? 6 : 4.5 }); }
    const out = [];
    while (out.length < n && pool.length) {
      let s = 0; for (const c of pool) s += c.w; let r = Math.random() * s, j = 0;
      for (; j < pool.length; j++) { r -= pool[j].w; if (r <= 0) break; }
      out.push(pool.splice(Math.min(j, pool.length - 1), 1)[0]);
    }
    if (!out.length) out.push({ kind: 'heal' }, { kind: 'frag' });
    return out;
  };
  G.openDraft = function () {
    G.state = 'draft'; G.cards = G.makeCards(3 + AW.upg('choix')); AW.audio.levelUp(); AW.ui.showDraft(G.cards);
  };
  G.reroll = function () { if (P.rerolls <= 0) return; P.rerolls--; G.cards = G.makeCards(3 + AW.upg('choix')); AW.ui.showDraft(G.cards); AW.audio.ui(); };
  G.choose = function (c) {
    if (c.kind === 'new') G.addPower(c.id);
    else if (c.kind === 'up') { const p = P.powers.find(p => p.id === c.id); p.lv++; }
    else if (c.kind === 'pas') { P.pas[c.id] = (P.pas[c.id] || 0) + 1; G.calc(); if (c.id === 'coeur') P.hp = Math.min(P.maxHp, P.hp + 20); }
    else if (c.kind === 'fusion') {
      const d = AW.POWERS[c.id], comp = d.el.map(e => AW.ELEMENTS[e].power);
      P.powers = P.powers.filter(p => !comp.includes(p.id)); AW.powers.dropState(comp); G.addPower(c.id);
      AW.meta.stats.fusions++; AW.ui.banner('FUSION : ' + d.name.toUpperCase(), 'fusion'); AW.audio.transform();
      R.shock(P.x, P.z, 12, AW.ELEMENTS[d.el[0]].color, 0.7); R.shock(P.x, P.z, 9, AW.ELEMENTS[d.el[1]].color, 0.9);
    }
    else if (c.kind === 'heal') P.hp = P.maxHp;
    else if (c.kind === 'frag') G.fragBonus += 3;
    G.queue--; AW.ui.hideDraft();
    G.state = 'run'; G.calc();
  };

  // ---------- Elio ----------
  G.hurt = function (d) {
    if (P.inv > 0 || G.state !== 'run' || P.dead) return;
    d *= P.awT > 0 ? 0.5 : 1; P.hp -= d; P.inv = 0.55; G.shake = Math.max(G.shake, 0.35);
    AW.ui.hurtFlash(); AW.audio.hit(true, 0); R.emit(P.x, 1.2, P.z, 0xff4060, 10, 6, 0.4, 0.5, 2);
    if (P.hp <= 0) G.die();
  };
  G.die = function () {
    if (P.rewinds > 0) return G.rewind();
    P.dead = true; P.hp = 0; AW.meta.stats.deaths++;
    G.state = 'dying'; G.dyingT = 1.6; AW.audio.ko(); G.elio.visible = false;
    R.emit(P.x, 1.2, P.z, 0xffffff, 60, 14, 1.2, 0.9, 3);
  };
  // rembobinage : retour quelques secondes en arrière (position, PV, horloge)
  G.rewind = function () {
    P.rewinds--;
    const s = P.snaps.length > 12 ? P.snaps[P.snaps.length - 12] : P.snaps[0] || { x: P.x, z: P.z, hp: P.maxHp, remain: G.remain };
    P.x = s.x; P.z = s.z; P.hp = Math.max(s.hp, P.maxHp * 0.5); if (!G.endless && G.phase === 'city') G.remain = Math.min(G.total, s.remain);
    P.snaps.length = 0; P.inv = 2.5;
    G.near(P.x, P.z, 14, e => { if (!e.boss && !e.event && !e.d.convoy) { e.dead = true; e.despawn = true; R.emit(e.x, 1, e.z, 0x6fa8ff, 4, 4, 0.4, 0.5); } });
    G.eshots.length = 0;
    AW.ui.rewindFx(); AW.audio.rewind(); AW.ui.banner('REMBOBINAGE', 'rewind');
    R.camLook.set(P.x, 0, P.z);
  };
  function updatePlayer(dt) {
    I.read();
    const S = G.S, u = G.elio.userData;
    if (P.inv > 0) P.inv -= dt; if (P.dashCd > 0) P.dashCd -= dt;
    let tvx = I.mx * S.spd, tvz = I.mz * S.spd;
    if (I.mx || I.mz) { P.dx = I.mx; P.dz = I.mz; }
    if (I.consume('dash') && P.dashCd <= 0) {
      P.dashT = 0.17; P.dashCd = 1.0; P.inv = Math.max(P.inv, 0.3); AW.audio.whoosh();
      const l = Math.hypot(P.dx, P.dz) || 1; P.ddx = P.dx / l; P.ddz = P.dz / l;
    }
    if (P.dashT > 0) { P.dashT -= dt; tvx = P.ddx * 30; tvz = P.ddz * 30; R.emit(P.x, 1, P.z, 0x6fa8ff, 2, 1, 0.35, 0.7); }
    const k = Math.min(1, dt * (P.dashT > 0 ? 30 : 14));
    P.vx += (tvx - P.vx) * k; P.vz += (tvz - P.vz) * k;
    P.x += P.vx * dt; P.z += P.vz * dt;
    if (!G.noCollide) R.collide(P, P.r, false);
    P.x = AW.clamp(P.x, -190, 190); P.z = AW.clamp(P.z, -190, 190);
    const sp = Math.hypot(P.vx, P.vz);
    if (sp > 0.5) P.face = Math.atan2(P.vx, P.vz);
    // dehors : le Vide ronge
    const dc = Math.hypot(P.x, P.z);
    if (G.phase === 'city' && dc > R.U.voidR.value) {
      P.outT += dt; if (P.outT > 0.4) { P.outT = 0; P.hp -= 6 + G.elapsed * 0.02; AW.ui.hurtFlash(); if (P.hp <= 0) G.die(); }
      if (G.clock - (G.voidWarn || -9) > 4) { G.voidWarn = G.clock; AW.ui.feed('', 'Le Vide te ronge ! Retourne vers l\'Horloge.'); }
    }
    // régénération, Éveil
    if (S.regen) P.hp = Math.min(P.maxHp, P.hp + S.regen * dt);
    if (P.awT > 0) { P.awT -= dt; if (P.awT <= 0) { G.calc(); AW.audio.setIntensity(G.boss ? 2 : 1); } if (Math.random() < 0.6) R.emit(P.x, 1.4, P.z, G.mainColor(), 1, 3, 0.5, 0.7, 3); }
    if (I.consume('awake') && P.aw >= 100 && P.awT <= 0) G.awaken();
    // instantanés pour le rembobinage
    P.snapT -= dt; if (P.snapT <= 0) { P.snapT = 0.5; P.snaps.push({ x: P.x, z: P.z, hp: P.hp, remain: G.remain }); if (P.snaps.length > 30) P.snaps.shift(); }
    // modèle
    const m = G.elio; m.position.set(P.x, 0, P.z);
    m.rotation.y += AW.angDiff(m.rotation.y, P.face) * Math.min(1, dt * 14);
    R.animHumanoid(m, P.dashT > 0 ? 12 : sp, dt);
    m.visible = !(P.inv > 0 && P.inv < 0.5 && Math.floor(G.clock * 20) % 2 === 0) && !P.dead;
    const mc = G.mainColor(); if (u.core) u.core.material.color.setHex(mc);
    R.pglow.position.set(P.x, 0.06, P.z); R.pglow.material.color.setHex(mc); R.pglow.scale.setScalar(P.awT > 0 ? 6 : 3.2);
  }
  G.mainColor = () => { const p = P.powers[P.powers.length - 1]; return p ? AW.ELEMENTS[AW.POWERS[p.id].el[0]].color : 0xffffff; };
  G.awaken = function () {
    P.aw = 0; P.awT = 8; P.inv = Math.max(P.inv, 1); G.calc();
    const c = G.mainColor(), dmg = 60 * (1 + G.elapsed / 120);
    G.near(P.x, P.z, 11, e => G.hit(e, dmg, G.ownedEls(), { kb: 25 }));
    R.shock(P.x, P.z, 14, c, 0.7); R.shock(P.x, P.z, 9, 0xffffff, 0.5); R.emit(P.x, 1, P.z, c, 60, 16, 0.9, 0.9, 4);
    AW.audio.transform(); AW.audio.setIntensity(2); AW.ui.banner('ÉVEIL', 'awake'); G.shake = 0.8;
  };

  // ---------- fantôme de la boucle précédente ----------
  function updateGhost(dt) {
    G.recT -= dt; if (G.recT <= 0 && G.phase === 'city') { G.recT = 0.25; G.rec.push(Math.round(P.x * 10) / 10, Math.round(P.z * 10) / 10); }
    const gp = G.ghostPath; if (!gp || G.endless || G.phase !== 'city') { G.ghost.visible = false; return; }
    const t = (G.total - G.remain) / 0.25, i = Math.floor(t), f = t - i;
    if (i * 2 + 3 >= gp.length) { G.ghost.visible = false; return; }
    const x = AW.lerp(gp[i * 2], gp[i * 2 + 2], f), z = AW.lerp(gp[i * 2 + 1], gp[i * 2 + 3], f);
    const g = G.ghost; const sp = Math.hypot(x - g.position.x, z - g.position.z) / Math.max(dt, 0.001);
    if (sp > 0.3) g.rotation.y = Math.atan2(x - g.position.x, z - g.position.z);
    g.position.set(x, 0, z); g.visible = true; R.animHumanoid(g, Math.min(sp, 10), dt);
    const lv = AW.upg('echo');
    if (lv) {
      P.echoT -= dt;
      if (P.echoT <= 0) {
        P.echoT = 1.4 - lv * 0.3; const e = G.nearest(x, z, 13);
        if (e) { G.hit(e, 9 * lv * (1 + G.elapsed / 150), ['temps']); R.boltFx([x, z, e.x, e.z], 0x6fa8ff, 0.25); }
      }
    }
  }

  // ---------- projectiles ----------
  function updateShots(dt) {
    for (let i = G.eshots.length - 1; i >= 0; i--) {
      const s = G.eshots[i]; let m = 1; if (s.slowT > 0) { s.slowT -= dt; m = 0.35; }
      s.x += s.vx * dt * m; s.z += s.vz * dt * m; s.life -= dt;
      if (s.life <= 0) { G.eshots.splice(i, 1); continue; }
      if ((s.x - P.x) ** 2 + (s.z - P.z) ** 2 < (s.r + P.r) ** 2) { G.eshots.splice(i, 1); G.hurt(s.dmg); continue; }
      R.eshot(s.x, s.z, s.r / 0.42, s.col);
    }
    for (let i = G.pshots.length - 1; i >= 0; i--) {
      const s = G.pshots[i]; s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
      if (s.homing && s.target && !s.target.dead) { const dx = s.target.x - s.x, dz = s.target.z - s.z, l = Math.hypot(dx, dz) || 1, sp = Math.hypot(s.vx, s.vz); s.vx += (dx / l * sp - s.vx) * Math.min(1, dt * 8); s.vz += (dz / l * sp - s.vz) * Math.min(1, dt * 8); }
      let hit = null; G.near(s.x, s.z, s.r, e => { if (!hit && !(s.hitSet && s.hitSet.has(e))) hit = e; });
      if (hit || s.life <= 0) {
        if (hit || s.boomOnEnd) s.onHit(s.x, s.z, hit);
        if (hit && s.pierce > 0) { s.pierce--; (s.hitSet = s.hitSet || new Set()).add(hit); } else { G.pshots.splice(i, 1); continue; }
      }
      R.shot(s.x, 1, s.z, s.size || 1, s.col); if (Math.random() < 0.5) R.emit(s.x, 1, s.z, s.col, 1, 0.5, 0.25, 0.5);
    }
  }

  // ---------- zones au sol (brûlures…) ----------
  function updateZones(dt) {
    for (let i = G.zones.length - 1; i >= 0; i--) {
      const z = G.zones[i]; z.t -= dt; z.tick -= dt;
      if (z.tick <= 0) { z.tick = 0.3; G.near(z.x, z.z, z.r, e => G.hit(e, z.dps * 0.3, z.els, { nonum: Math.random() < 0.7 })); }
      R.disc(z.x, z.z, z.r, z.col, 0.22 * Math.min(1, z.t)); if (Math.random() < 0.5) R.emit(z.x + AW.rnd(-z.r, z.r) * 0.7, 0.3, z.z + AW.rnd(-z.r, z.r) * 0.7, z.col, 1, 0.5, 0.6, 0.7, 2);
      if (z.t <= 0) G.zones.splice(i, 1);
    }
  }

  // ---------- boucle principale ----------
  G.update = function (dt) {
    if (G.state === 'dying') {
      G.dyingT -= dt; R.U.voidR.value = Math.max(0, R.U.voidR.value - dt * 160);
      if (G.dyingT <= 0) G.endLoop('death');
      return frameCommon(dt, false);
    }
    if (G.state === 'erasing') {
      G.eraseT -= dt; R.U.voidR.value = Math.max(0, R.U.voidR.value - dt * 45);
      if (Math.random() < 0.5) R.emit(P.x + AW.rnd(-20, 20), 1, P.z + AW.rnd(-15, 15), 0xffffff, 2, 3, 1, 0.8, 4);
      if (G.eraseT <= 0) G.endLoop('erase');
      return frameCommon(dt, false);
    }
    if (G.state !== 'run') return frameCommon(dt, false);
    if (G.queue > 0) { G.openDraft(); return frameCommon(0, false); }
    G.clock += dt; G.elapsed += dt;
    if (!G.endless && G.phase === 'city') G.remain -= dt;
    // le Vide se referme
    if (G.endless) R.U.voidR.value = AW.lerp(R.U.voidR.value, 115, dt);
    else if (G.phase === 'city') R.U.voidR.value = Math.min(230, 40 + 165 * (G.remain / AW.LOOP_TIME));
    for (let i = G.timers.length - 1; i >= 0; i--) { const t = G.timers[i]; t.t -= dt; if (t.t <= 0) { G.timers.splice(i, 1); t.f(); } }
    rebuildGrid();
    updatePlayer(dt);
    if (G.state !== 'run') return frameCommon(dt, true);
    updateGhost(dt);
    spawner(dt);
    AW.events.update(dt);
    updateEnemies(dt);
    AW.powers.update(dt, P);
    updateShots(dt);
    updateZones(dt);
    updateGems(dt);
    if (G.enemies.some(e => e.dead)) G.enemies = G.enemies.filter(e => !e.dead);
    if (!G.endless && G.phase === 'city' && G.remain <= 0) { G.state = 'erasing'; G.eraseT = 3.2; AW.audio.erase(); AW.ui.banner('MINUIT', 'erase'); AW.ui.feed('', 'Le Vide efface Néo-Valcor…'); }
    if (!G.endless && G.phase === 'city') AW.audio.setTension(1 - G.remain / G.total);
    frameCommon(dt, true);
  };
  function frameCommon(dt, live) {
    // dessin des ennemis (instanciés)
    for (const e of G.enemies) {
      if (e.dead || e.boss || e.model) continue;
      const bob = Math.sin(G.clock * 3 + e.yaw) * 0.15, y = e.size * 0.9 + 0.3 + bob;
      R.enemy(e.type, e.x, y, e.z, e.size, e.yaw, e.flash > 0 ? 1 : e.freezeT > 0 ? 0.25 : 0);
      if (e.shield) R.shieldAt(e.x, y, e.z, e.size * 1.2, -e.yaw, AW.ELEMENTS[e.shield].color, 0.25 + 0.25 * (e.shieldHp / e.shieldMax));
      if (e.freezeT > 0) R.ring(e.x, e.z, e.r + 0.4, 0xffd04a, 0.5);
    }
    for (const e of G.enemies) if (e.model && !e.dead) { e.model.position.set(e.x, 0, e.z); if (e.shield) R.shieldAt(e.x, 2, e.z, (e.boss ? e.r * 1.6 : 3.2), G.clock, AW.ELEMENTS[e.shield].color, 0.6); }
    // ombre et ombre portée sous Elio
    if (P && !P.dead) R.dark(P.x, P.z, 0.7, 0.5, 0.04);
    G.shake = Math.max(0, G.shake - dt * 2);
    if (P) R.follow(P.x, P.z, dt || 0.016, AW.settings.shake ? G.shake : 0);
    if (P) R.setClock(G.endless ? 0 : G.remain);
    AW.ui.hud(dt);
  }
  G.idleFrame = function (dt) { // menus : la caméra tourne lentement autour de l'Horloge
    const t = performance.now() / 1000 * 0.07, cam = R.camera;
    cam.position.set(Math.sin(t) * 70, 48, Math.cos(t) * 70); cam.lookAt(0, 8, 0); cam.updateMatrixWorld();
    R.U.pS.value.set(-9999, -9999); R.U.voidR.value = AW.lerp(R.U.voidR.value, 120 + Math.sin(t * 3) * 8, Math.min(1, dt * 0.8));
    R.setClock(600 - (performance.now() / 1000 % 600));
    if (Math.random() < 0.3) R.emit(AW.rnd(-60, 60), 0.5, AW.rnd(-60, 60), AW.pick([0xa070ff, 0x4ad6ff, 0xff6a2a]), 1, 1, 2.5, 0.8, 2);
  };

  // ---------- fin de boucle ----------
  G.endLoop = function (reason) {
    if (G.state === 'end') return;
    G.state = 'end'; const m = AW.meta;
    if (G.rec.length > 20 && !G.endless) AW.saveGhost({ t: 0.25, p: G.rec });
    const firstLoop = !m.mem.boucle;
    if (!G.endless && reason !== 'victory' && reason !== 'quit') G.remember('boucle', true);
    const survived = G.endless ? G.elapsed : G.total - Math.max(0, G.remain);
    const frags = Math.floor(P.kills / 14) + P.lvl + G.evDone * 6 + G.bossKills * 12 + Math.floor(survived / 30) + G.fragBonus + (reason === 'victory' ? 60 : 0);
    m.frags += frags; m.totalFrags += frags; m.loops += G.endless ? 0 : 1; m.stats.kills += P.kills;
    m.best.level = Math.max(m.best.level, P.lvl); m.best.kills = Math.max(m.best.kills, P.kills);
    if (G.endless) m.best.endless = Math.max(m.best.endless, Math.floor(G.elapsed)); else m.best.time = Math.max(m.best.time, Math.floor(survived));
    AW.saveMeta(); AW.audio.stopMusic(); AW.audio.setIntensity(0);
    const data = { reason, survived, kills: P.kills, lvl: P.lvl, frags, mem: G.memGained.slice(), ancres: Object.keys(P.ancres).length, ev: G.evDone, firstLoop, powers: P.powers.map(p => p.id + ':' + p.lv) };
    G.clear(); G.elio.visible = false; G.ghost.visible = false;
    AW.ui.showResults(data);
  };
  G.remember = function (id, silent) {
    const m = AW.meta; if (m.mem[id]) return false;
    m.mem[id] = 1; const d = AW.MEMORIES[id]; if (d && d.unlock) m.mem['el_' + d.unlock] = 1;
    G.memGained.push(id); AW.saveMeta();
    if (!silent) { AW.ui.memoryPop(d.title, d.unlock ? 'Nouvel élément : ' + AW.ELEMENTS[d.unlock].name : ''); AW.audio.memory(); }
    return true;
  };
})();
