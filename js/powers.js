// AWAKENING — pouvoirs : 42 capacités, 11 combinaisons, 5 ultimes, projectiles, rayons, zones, signaux d'attaque
(function () {
  const T = THREE, V = AW.V, rnd = AW.rnd;
  const add = (o) => { AW.game.scene.add(o); return o; };
  const glow = (c, op = 0.6) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const SPH = new T.SphereGeometry(1, 16, 12); SPH.userData.keep = true;

  const P = AW.powers = {
    projs: [], fx: [], zones: [],
    G() { return AW.game; },
    foes(owner, r, c) { const G = this.G(); const list = owner.isPlayer ? G.enemies : [G.player]; return list.filter(e => e && e.alive && e.pos.distanceTo(c || owner.pos) < r + (e.scale || 1) * 0.5); },
    elMult(p, el) {
      const s = AW.save, u = s.upgrades[el] || []; let m = 1 + (u.includes('dmg1') ? 0.25 : 0) + (u.includes('dmg2') ? 0.35 : 0);
      m *= 1 + (p.S.mods['el_' + el] || 0); m *= p.S.power; m *= 1 + Math.min(5, Math.floor((s.mastery[el] || 0) / 25)) * 0.05;
      return m;
    },
    dmgOf(p, ab, mult = 1) { return p.dmgBase * (ab.p.dmg || 1) * this.elMult(p, ab.el) * mult * (p.boost || 1); },
    hit(p, e, dmg, o = {}) { return e.hurt(p, dmg, Object.assign({ kind: 'power' }, o)); },

    // ---------- lancer une capacité ----------
    cast(p, slot) {
      const G = this.G(), el = AW.save.element, id = (AW.save.loadout[el] || [])[slot];
      if (!id) { G.toast('Aucune capacité ici : équipe-la dans le menu POUVOIRS'); return; }
      this.castId(p, id);
    },
    castId(p, id, free) {
      const G = this.G(), ab = AW.AB[id]; if (!ab) return false;
      if (!free) {
        if (G.sealed[ab.el] > 0) { G.toast(`${AW.ELEMENTS[ab.el].name} scellé ! (${Math.ceil(G.sealed[ab.el])} s)`); return false; }
        if (!['idle', 'move', 'jump', 'attack', 'block', 'cast'].includes(p.state) || (p.state === 'cast' && p.st < 0.15)) return false;
        if ((p.cds[id] || 0) > 0) { G.toast(`${ab.name} : ${Math.ceil(p.cds[id])} s`); return false; }
        const u = AW.save.upgrades[ab.el] || [];
        let cost = ab.cost * (u.includes('cost1') ? 0.75 : 1); if (id === 'blink' && u.includes('passive')) cost = 0;
        if (p.en < cost) { G.toast('Pas assez d\'énergie'); return false; }
        p.en -= cost;
        p.cds[id] = ab.cd * (u.includes('cd1') ? 0.8 : 1) * p.S.cd * (1 - (p.S.mods['cd_' + ab.el] || 0));
        AW.save.mastery[ab.el] = (AW.save.mastery[ab.el] || 0) + 1;
      }
      const ok = this.kinds[ab.kind].call(this, p, ab);
      if (ok === false) { if (!free) { p.cds[id] = 0; } return false; }
      // combinaisons
      if (!free) {
        const lc = p.lastCast;
        if (lc && lc.el !== ab.el && G.time - lc.t < 2.5) { const C = AW.comboFor(lc.el, ab.el); if (C) { p.lastCast = null; setTimeout(() => this.combo(p, C), 250); return true; } }
        p.lastCast = { el: ab.el, t: G.time };
      }
      return true;
    },
    aimTarget(p, range = 40) { const t = p.target && p.target.alive && p.dist(p.target) < range ? p.target : null; return t; },
    aimDir(p, from) { const t = this.aimTarget(p); if (t) return t.chest.sub(from).normalize(); const cy = this.G().cam.yaw; return V(Math.sin(cy), -0.05, Math.cos(cy)).normalize(); },
    pose(p, pose, dur) { if (['idle', 'move', 'jump', 'attack', 'block', 'cast'].includes(p.state)) { p.setState('cast'); p.castPose = AW.POSES[pose] || AW.POSES.cast1; p.castDur = dur; } const t = this.aimTarget(p); if (t) p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z); else p.yaw = this.G().cam.yaw; },
    hand(p) { p.root.updateMatrixWorld(); return p.rig.J.handR.getWorldPosition(V()).add(p.facing().multiplyScalar(0.4)); },

    kinds: {
      projectile(p, ab) {
        this.pose(p, 'cast1', 0.25); const from = this.hand(p), dir = this.aimDir(p, from);
        this.projectile(p, from, dir.multiplyScalar(ab.p.speed), { dmg: this.dmgOf(p, ab), color: AW.ELEMENTS[ab.el].color, size: ab.p.size, radius: ab.p.radius || 0, burn: ab.p.burn, pierce: ab.p.pierce, stun: ab.p.stun, el: ab.el, homing: ab.p.pierce ? 0 : 2.5, long: ab.p.pierce });
        AW.audio.blast(ab.el === 'foudre' ? 'bolt' : ab.el === 'feu' ? 'fire' : '');
      },
      dash(p, ab) {
        const t = this.aimTarget(p, 25); const dir = t ? V().subVectors(t.pos, p.pos).setY(0).normalize() : (p.moveIn && p.moveIn.lengthSq() > 0.04 ? p.moveIn.clone().normalize() : p.facing());
        const from = p.pos.clone(), to = from.clone().addScaledVector(dir, ab.p.dist); const hitSet = new Set();
        p.setState('cast'); p.castPose = AW.POSES.flyFast; p.castDur = 0.3; p.invuln = 0.35; p.yaw = Math.atan2(dir.x, dir.z);
        this.fx.push({ t: 0, dur: 0.22, run: (e, dt) => {
          const k = Math.min(1, e.t / e.dur); const prev = p.pos.clone(); p.pos.lerpVectors(from, to, k); p.pos.y = Math.max(p.pos.y, AW.world.groundAt(p.pos.x, p.pos.z, p.pos.y + 2)); AW.world.collide(p.pos, 0.4);
          AW.fx.emit({ pos: p.chest, color: AW.ELEMENTS[ab.el].color, count: 4, speed: 2, size: [0.5, 1.1], life: [0.2, 0.5] });
          if (ab.el === 'foudre' && Math.random() < 0.5) this.bolt(prev.clone().add(V(0, 1, 0)), p.chest, 0x8fe6ff, 0.3);
          this.foes(p, 2.5, p.pos).forEach(o => { if (hitSet.has(o)) return; hitSet.add(o); this.hit(p, o, this.dmgOf(p, ab), { el: ab.el, stun: ab.p.stun, knock: dir.clone().multiplyScalar(8) }); if (ab.p.burn) { o.burnT = ab.p.burn; o.burnDps = this.dmgOf(p, ab, 0.3); } if (ab.p.stun) o.status.stun = ab.p.stun; });
          return k >= 1;
        } });
        AW.audio.whoosh();
      },
      nova(p, ab) { this.pose(p, 'kiai', 0.4); const c = p.chest, R = ab.p.radius; AW.fx.explode(c, AW.ELEMENTS[ab.el].color, R * 0.7, AW.world.groundAt(c.x, c.z)); AW.fx.ring(c, AW.ELEMENTS[ab.el].glow, 1, R * 1.4, 0.4); AW.audio.boom(2); this.G().shake(0.5); this.foes(p, R).forEach(o => { this.hit(p, o, this.dmgOf(p, ab), { el: ab.el, heavy: true, knock: V().subVectors(o.pos, p.pos).setY(0).normalize().multiplyScalar(16) }); if (ab.p.burn) { o.burnT = ab.p.burn; o.burnDps = this.dmgOf(p, ab, 0.25); } }); this.pushProps(c, R, 14); },
      wall(p, ab) {
        this.pose(p, 'cast2', 0.35); const f = p.facing(), c = p.pos.clone().addScaledVector(f, 5), side = V(-f.z, 0, f.x);
        const m = new T.Mesh(new T.PlaneGeometry(ab.p.len, 4), glow(0xff5a20, 0.6)); m.position.copy(c).setY(AW.world.groundAt(c.x, c.z) + 2); m.lookAt(m.position.clone().add(f)); add(m);
        this.zones.push({ owner: p, pos: c, dur: ab.p.dur, t: 0, mesh: m, tickT: 0, tick: (z) => {
          for (let k = -ab.p.len / 2; k <= ab.p.len / 2; k += 1.5) if (Math.random() < 0.15) AW.fx.emit({ pos: c.clone().addScaledVector(side, k).setY(m.position.y - 1.5), color: 0xff6020, count: 1, up: 6, size: [0.6, 1.2], life: [0.3, 0.6] });
          this.foes(p, ab.p.len / 2 + 1, c).forEach(o => { const rel = V().subVectors(o.pos, c); if (Math.abs(rel.dot(f)) < 1.6) { this.hit(p, o, this.dmgOf(p, ab), { el: 'feu' }); o.burnT = 3; o.burnDps = this.dmgOf(p, ab, 0.3); } });
          this.projs.forEach(q => { if (q.owner !== p && q.pos.distanceTo(c) < ab.p.len / 2 && Math.abs(V().subVectors(q.pos, c).dot(f)) < 1) q.dead = true; });
        } });
        AW.audio.blast('fire');
      },
      meteor(p, ab) { this.pose(p, 'castUp', 0.4); const t = this.aimTarget(p); const c = t ? t.pos.clone() : p.pos.clone().addScaledVector(p.facing(), 14); c.y = AW.world.groundAt(c.x, c.z); this.meteorAt(p, c, ab.p.radius, this.dmgOf(p, ab), 0xff5a20, 1); },
      buff(p, ab) {
        this.pose(p, 'kiai', 0.4); p.buffs[ab.p.buff] = ab.p.dur; if (ab.p.charges) p.tdCharges = ab.p.charges;
        AW.fx.ring(p.chest, AW.ELEMENTS[ab.el].color, 0.5, 6, 0.4); AW.fx.sphere(p.chest, AW.ELEMENTS[ab.el].color, 0.5, 3, 0.3, 0.6); AW.audio.sting ? AW.audio.sting(2) : 0;
        this.G().banner(ab.name, 'power');
      },
      instant(p, ab) { const t = this.aimTarget(p, 35) || this.nearest(p, 30); if (!t) { this.G().toast('Aucune cible'); return false; } this.pose(p, 'point', 0.25); this.bolt(this.hand(p), t.chest, 0x9fe8ff, 0.8); this.bolt(t.chest.add(V(0, 30, 0)), t.chest, 0xe6f8ff, 1.2); this.hit(p, t, this.dmgOf(p, ab), { el: 'foudre', stun: ab.p.stun }); t.status.stun = ab.p.stun; AW.audio.blast('bolt'); },
      chain(p, ab) {
        const t = this.aimTarget(p, 35) || this.nearest(p, 30); if (!t) { this.G().toast('Aucune cible'); return false; } this.pose(p, 'point', 0.3);
        let prev = this.hand(p), cur = t; const done = new Set();
        for (let k = 0; k < ab.p.jumps && cur; k++) { const c = cur; done.add(c); setTimeout(() => { if (!c.alive) return; this.bolt(prev, c.chest, 0x8fe6ff, 0.7); prev = c.chest; this.hit(p, c, this.dmgOf(p, ab), { el: 'foudre' }); c.status.stun = ab.p.stun; AW.audio.blast('bolt'); }, k * 80); cur = this.G().enemies.filter(e => e.alive && !done.has(e) && e.pos.distanceTo(c.pos) < 14).sort((a, b) => a.pos.distanceTo(c.pos) - b.pos.distanceTo(c.pos))[0]; }
      },
      storm(p, ab) { this.pose(p, 'castUp', 0.5); this.zones.push({ owner: p, pos: p.pos.clone(), dur: ab.p.dur, t: 0, tickT: 0, follow: true, every: 0.3, tick: (z) => { const list = this.foes(p, ab.p.radius); const o = list[Math.floor(Math.random() * list.length)]; const c = o ? o.pos.clone() : p.pos.clone().add(V(rnd(-10, 10), 0, rnd(-10, 10))); c.y = AW.world.groundAt(c.x, c.z); this.bolt(c.clone().add(V(0, 40, 0)), c, 0xe6f8ff, 2); AW.fx.explode(c.clone().setY(c.y + 0.5), 0x8fe6ff, 1.6, c.y); AW.audio.thunder(); if (o) { this.hit(p, o, this.dmgOf(p, ab), { el: 'foudre', stun: 0.6 }); o.status.stun = 0.6; } } }); this.G().flash(0.2); },
      lift(p, ab) { const t = this.aimTarget(p, 30) || this.nearest(p, 25); if (!t) { this.G().toast('Aucune cible'); return false; } this.pose(p, 'castUp', 0.3); const d = t.boss ? 0.8 : ab.p.dur; t.status.lift = d; t.floatY = t.pos.y + (t.boss ? 1.5 : 5); t.liftedBy = p; this.ringAt(t.chest, 0xc070ff); this.hit(p, t, this.dmgOf(p, ab), { el: 'telekinesie' }); if (t.boss) this.G().pop(t.chest, 'RÉSISTE', '#c070ff'); },
      throwobj(p, ab) {
        const t = this.aimTarget(p, 40) || this.nearest(p, 35);
        const W = AW.world; const prop = W.props.filter(q => q.alive && !q.flying && q.pos.distanceTo(p.pos) < 16).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
        const lifted = this.G().enemies.find(e => e.alive && e.status.lift > 0 && e.liftedBy === p);
        this.pose(p, 'throwF', 0.35);
        const mult = (AW.save.upgrades.telekinesie || []).includes('passive') ? 2 : 1;
        if (lifted) { const dir = t && t !== lifted ? V().subVectors(t.pos, lifted.pos).normalize() : p.facing(); lifted.status.lift = 0; delete lifted.status.lift; lifted.vel.copy(dir.multiplyScalar(40)).setY(-6); this.hit(p, lifted, this.dmgOf(p, ab, mult), { el: 'telekinesie', heavy: true, knock: lifted.vel.clone() }); return; }
        if (!prop) { if (!t) { this.G().toast('Rien à lancer à proximité'); return false; } this.hit(p, t, this.dmgOf(p, ab, 0.6 * mult), { el: 'telekinesie', heavy: true, knock: p.facing().multiplyScalar(20) }); this.ringAt(t.chest, 0xc070ff); return; }
        prop.flying = true; prop.pos.y += 2; const tg = t ? t.chest : p.pos.clone().addScaledVector(p.facing(), 25).setY(p.pos.y + 1);
        this.ringAt(prop.pos.clone().setY(prop.pos.y + 1), 0xc070ff);
        this.projectile(p, prop.pos.clone().setY(prop.pos.y + 1), V().subVectors(tg, prop.pos).normalize().multiplyScalar(48), { dmg: this.dmgOf(p, ab, mult * (prop.kind === 'car' ? 1.6 : 1)), color: 0xc070ff, size: 0.2, radius: 3, el: 'telekinesie', mesh: prop.mesh, prop, homing: 3, heavy: true });
      },
      pull(p, ab) { const t = this.aimTarget(p, 35) || this.nearest(p, 30); if (!t) { this.G().toast('Aucune cible'); return false; } this.pose(p, 'cast1', 0.3); if (t.boss) { p.vel.add(V().subVectors(t.pos, p.pos).normalize().multiplyScalar(30)); } else { t.vel.copy(V().subVectors(p.pos, t.pos).normalize().multiplyScalar(Math.min(40, t.dist(p) * 3))).setY(4); t.status.stun = 0.6; } this.bolt(this.hand(p), t.chest, 0xc070ff, 0.4); this.hit(p, t, this.dmgOf(p, ab), { el: 'telekinesie' }); },
      push(p, ab) { this.pose(p, 'cast2', 0.35); const f = p.facing(); AW.fx.ring(p.chest.addScaledVector(f, 2), 0xc070ff, 0.5, 6, 0.3, { quat: new T.Quaternion().setFromUnitVectors(V(0, 0, 1), f) }); AW.audio.boom(1); this.foes(p, ab.p.radius).forEach(o => { const rel = V().subVectors(o.pos, p.pos).setY(0).normalize(); if (rel.dot(f) > 0.3) this.hit(p, o, this.dmgOf(p, ab), { el: 'telekinesie', heavy: true, knock: rel.multiplyScalar(30).setY(6) }); }); this.pushProps(p.pos, ab.p.radius, 25, f); },
      suspend(p, ab) { this.pose(p, 'castUp', 0.5); this.foes(p, ab.p.radius).forEach(o => { o.status.float = o.boss ? 1 : ab.p.dur; o.floatY = o.pos.y + (o.boss ? 1 : 4); this.ringAt(o.chest, 0xc070ff); }); AW.world.props.forEach(q => { if (q.pos.distanceTo(p.pos) < ab.p.radius) { q.flying = true; q.vel.set(0, 8, 0); } }); AW.audio.sting ? 0 : 0; this.G().banner('SUSPENSION', 'power'); },
      barrier(p, ab) { this.pose(p, 'block', 0.3); p.buffs.barrier = ab.p.dur; const m = new T.Mesh(SPH, glow(0xc070ff, 0.18)); m.scale.setScalar(1.8); add(m); this.fx.push({ t: 0, dur: ab.p.dur, mesh: m, run: (e) => { m.position.copy(p.chest); m.material.opacity = 0.12 + Math.sin(e.t * 8) * 0.05; return e.t > e.dur; } }); },
      crush(p, ab) { const t = this.aimTarget(p, 35) || this.nearest(p, 30); if (!t) { this.G().toast('Aucune cible'); return false; } this.pose(p, 'slam', 0.35); t.vel.set(0, -45, 0); t.status.pinned = 1.2; this.ringAt(t.chest, 0x8a6aff); setTimeout(() => { const gy = AW.world.groundAt(t.pos.x, t.pos.z); AW.fx.crater(t.pos.x, gy, t.pos.z, 3); AW.fx.ring(V(t.pos.x, gy + 0.2, t.pos.z), 0x8a6aff, 0.5, 5, 0.3, { ground: true }); AW.audio.boom(1.5); }, 150); this.hit(p, t, this.dmgOf(p, ab), { el: 'gravite', heavy: true, slam: true }); },
      field(p, ab) { this.pose(p, 'slam', 0.4); const t = this.aimTarget(p, 30); const c = t ? t.pos.clone() : p.pos.clone().addScaledVector(p.facing(), 8); c.y = AW.world.groundAt(c.x, c.z); const m = new T.Mesh(new T.CircleGeometry(ab.p.radius, 32), glow(0x8a6aff, 0.25)); m.rotation.x = -Math.PI / 2; m.position.copy(c).setY(c.y + 0.1); add(m); this.zones.push({ owner: p, pos: c, dur: ab.p.dur, t: 0, mesh: m, every: 0.25, tick: () => { this.foes(p, ab.p.radius, c).forEach(o => { o.status.pinned = 0.4; o.status.slow = 0.5; this.hit(p, o, this.dmgOf(p, ab), { el: 'gravite', posture: 3 }); }); AW.fx.emit({ pos: c.clone().add(V(rnd(-ab.p.radius, ab.p.radius), 4, rnd(-ab.p.radius, ab.p.radius))), vel: V(0, -12, 0), color: 0x8a6aff, count: 2, size: [0.3, 0.6], life: [0.3, 0.4] }); } }); },
      impact(p, ab) { p.setState('slam'); p.vel.set(0, p.grounded ? 14 : -40, 0); p.bigSlam = ab; if (p.grounded) setTimeout(() => { if (p.state === 'slam') p.vel.y = -45; }, 300); AW.audio.whoosh(); },
      gpull(p, ab) { this.pose(p, 'cast2', 0.4); const t = this.aimTarget(p, 35); const c = t ? t.pos.clone() : p.pos.clone().addScaledVector(p.facing(), 10); const m = new T.Mesh(SPH, new T.MeshBasicMaterial({ color: 0x100828 })); m.scale.setScalar(0.8); m.position.copy(c).setY(c.y + 1.5); add(m); this.zones.push({ owner: p, pos: c, dur: 1.4, t: 0, mesh: m, every: 0.05, tick: () => { this.foes(p, ab.p.radius, c).forEach(o => { if (!o.boss) o.vel.add(V().subVectors(c, o.pos).setY(0).normalize().multiplyScalar(4)); }); }, end: () => { AW.fx.explode(c.clone().setY(c.y + 1.5), 0x8a6aff, 3); this.foes(p, 5, c).forEach(o => this.hit(p, o, this.dmgOf(p, ab), { el: 'gravite', heavy: true, knock: V(0, 12, 0) })); } }); },
      blackhole(p, ab) { this.pose(p, 'castUp', 0.5); const t = this.aimTarget(p, 40); const c = t ? t.chest : p.chest.addScaledVector(p.facing(), 12); this.blackholeAt(p, c, ab.p.radius, ab.p.dur, this.dmgOf(p, ab)); },
      timefx(p, ab) {
        const G = this.G(); this.pose(p, 'point', 0.4);
        if (ab.p.mode === 'slow') { G.timeSlow = ab.p.dur * (1 + ((AW.save.upgrades.temps || []).includes('passive') ? 0.3 : 0)); G.banner('RALENTI', 'power'); AW.audio.timeStop(true); }
        else G.startTimeStop(p, ab.p.dur);
      },
      reverse(p, ab) { const h = p.history[0]; if (!h) return false; this.ringAt(p.chest, 0xffd040); p.pos.copy(h[0]); p.hp = Math.max(p.hp, h[1]); p.vel.set(0, 0, 0); this.ringAt(p.chest, 0xffd040); this.G().pop(p.chest, 'INVERSION', '#ffd040'); AW.audio.timeStop(false); p.history = []; },
      texplode(p, ab) { this.pose(p, 'point', 0.35); const list = this.foes(p, ab.p.radius); if (!list.length) { this.G().toast('Aucun ennemi proche'); return false; } list.forEach(o => { this.ringAt(o.chest, 0xffd040); const m = new T.Mesh(new T.TorusGeometry(1, 0.05, 6, 24), glow(0xffd040, 0.9)); add(m); this.fx.push({ t: 0, dur: 2, mesh: m, run: (e) => { m.position.copy(o.chest); m.rotation.y += 0.1; m.scale.setScalar(1.6 - e.t * 0.6); if (e.t >= e.dur) { AW.fx.explode(o.chest, 0xffd040, 3); AW.audio.boom(1.5); if (o.alive) this.hit(p, o, this.dmgOf(p, ab), { el: 'temps', heavy: true }); return true; } return false; } }); }); },
      blink(p, ab) { const t = this.aimTarget(p, 25); const old = p.chest; if (t && t.dist(p) > 3) { const b = V().subVectors(p.pos, t.pos).setY(0).normalize().multiplyScalar(2 * t.scale); p.pos.copy(t.pos).add(b); p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z); } else { const d = p.moveIn && p.moveIn.lengthSq() > 0.04 ? p.moveIn.clone().normalize() : V(Math.sin(this.G().cam.yaw), 0, Math.cos(this.G().cam.yaw)); p.pos.addScaledVector(d, ab.p.dist); } p.vel.set(0, Math.max(0, p.vel.y), 0); AW.world.collide(p.pos, 0.4); p.invuln = 0.2; this.bolt(old, p.chest, 0x40ffe0, 0.25); AW.fx.emit({ pos: old, color: 0x40ffe0, count: 12, speed: 4, size: [0.3, 0.7], life: [0.15, 0.3] }); AW.audio.blink(); },
      longblink(p, ab) { const cy = this.G().cam.yaw, pitch = this.G().cam.pitch; const d = V(Math.sin(cy) * Math.cos(pitch), -Math.sin(pitch) * 0.6 + 0.15, Math.cos(cy) * Math.cos(pitch)).normalize(); const old = p.chest; const tt = AW.world.raycast(p.chest, d, ab.p.dist); p.pos.addScaledVector(d, Math.max(0, tt - 1.5)); p.vel.set(0, 2, 0); p.invuln = 0.3; this.bolt(old, p.chest, 0x40ffe0, 0.5); AW.fx.ring(p.chest, 0x40ffe0, 0.5, 4, 0.3); AW.audio.blink(); },
      dimslash(p, ab) { const t = this.aimTarget(p, 35) || this.nearest(p, 30); if (!t) { this.G().toast('Aucune cible'); return false; } this.pose(p, 'airslash', 0.4); for (let k = 0; k < ab.p.hits; k++) setTimeout(() => { if (!t.alive) return; const c = t.chest, a = Math.random() * 6.28; const m = new T.Mesh(new T.PlaneGeometry(4 * t.scale, 0.18), glow(0x40ffe0, 1)); m.position.copy(c); m.lookAt(AW.camera.position); m.rotateZ(a); add(m); this.fx.push({ t: 0, dur: 0.25, mesh: m, run: (e) => { m.material.opacity = 1 - e.t / e.dur; m.scale.x = 1 + e.t * 3; return e.t > e.dur; } }); this.hit(p, t, this.dmgOf(p, ab), { el: 'espace', posture: 4 }); this.foes(p, 4, t.pos).forEach(o => { if (o !== t) this.hit(p, o, this.dmgOf(p, ab, 0.5), { el: 'espace' }); }); AW.audio.hit(false, 0.3); }, k * 70); },
      rift(p, ab) { const t = this.aimTarget(p, 35) || this.nearest(p, 30); if (!t) { this.G().toast('Aucune cible'); return false; } this.pose(p, 'point', 0.4); this.ringAt(t.chest, 0x40ffe0); if (t.boss) { this.hit(p, t, this.dmgOf(p, ab, 0.6), { el: 'espace', heavy: true }); return; } t.root.visible = false; t.status.stun = 1.2; setTimeout(() => { if (!t.alive) return; t.pos.y += 22; t.vel.set(0, -50, 0); t.root.visible = true; this.ringAt(t.chest, 0x40ffe0); this.hit(p, t, this.dmgOf(p, ab), { el: 'espace', heavy: true, slam: true }); }, 450); },
      portal(p, ab) { const G = this.G(); if (!G.portalMark) { const m = new T.Mesh(new T.TorusGeometry(1.2, 0.12, 8, 28), glow(0x40ffe0, 1)); m.position.copy(p.chest); add(m); G.portalMark = { pos: p.pos.clone(), mesh: m }; G.toast('Portail posé. Utilise-le à nouveau pour y revenir.'); } else { const old = p.chest; p.pos.copy(G.portalMark.pos); p.vel.set(0, 0, 0); this.bolt(old, p.chest, 0x40ffe0, 0.6); AW.audio.blink(); G.scene.remove(G.portalMark.mesh); AW.dispose(G.portalMark.mesh); G.portalMark = null; } },
      distort(p, ab) { this.pose(p, 'castUp', 0.4); const list = this.foes(p, ab.p.radius).filter(o => !o.boss); list.forEach(o => { o.status.confused = ab.p.dur; this.ringAt(o.chest, 0x40ffe0); }); AW.fx.sphere(p.chest, 0x40ffe0, 1, ab.p.radius, 0.5, 0.3); this.G().banner('DISTORSION', 'power'); if (!list.length) this.G().toast('Les boss résistent à la distorsion'); },
      beam(p, ab) { this.pose(p, 'cast2', 0.6); const from = p.chest.addScaledVector(p.facing(), 0.8); this.beam(p, from, this.aimDir(p, from), { dmg: this.dmgOf(p, ab) * 0.15, len: ab.p.len, w: ab.p.w, dur: 0.9, color: 0x9a40ff, core: 0x05000a, el: 'vide' }); AW.audio.boom(1); },
      prison(p, ab) { const t = this.aimTarget(p, 35) || this.nearest(p, 30); if (!t) { this.G().toast('Aucune cible'); return false; } this.pose(p, 'point', 0.3); const d = t.boss ? 1.5 : ab.p.dur; t.status.prison = d; const m = new T.Mesh(SPH, glow(0x5a10a0, 0.4)); add(m); this.fx.push({ t: 0, dur: d, mesh: m, tickT: 0, run: (e, dt) => { m.position.copy(t.chest); m.scale.setScalar(1.3 * t.scale + Math.sin(e.t * 10) * 0.05); e.tickT -= dt; if (e.tickT <= 0 && t.alive) { e.tickT = 0.3; this.hit(p, t, this.dmgOf(p, ab), { el: 'vide', posture: 4 }); } t.vel.multiplyScalar(0.2); return e.t > e.dur || !t.alive; } }); },
      collapse(p, ab) { this.pose(p, 'kiai', 0.6); const c = p.chest, R = ab.p.radius; const list = this.foes(p, R); list.forEach(o => { if (!o.boss) o.vel.add(V().subVectors(c, o.pos).normalize().multiplyScalar(18)); }); AW.fx.sphere(c, 0x000000, R, 0.5, 0.4, 0.8); setTimeout(() => { AW.fx.explode(c, 0x9a40ff, R * 0.7, AW.world.groundAt(c.x, c.z)); AW.fx.sphere(c, 0xffffff, 1, R, 0.3, 0.6); AW.audio.boom(4); this.G().shake(1); this.G().flash(0.4); this.foes(p, R, c).forEach(o => this.hit(p, o, this.dmgOf(p, ab), { el: 'vide', heavy: true, knock: V().subVectors(o.pos, c).setY(0).normalize().multiplyScalar(20).setY(10) })); }, 450); },
      rupture(p, ab) { this.pose(p, 'slam', 0.5); const f = p.facing(); const start = p.pos.clone(); for (let s = 3; s <= ab.p.len; s += 3) setTimeout(() => { const c = start.clone().addScaledVector(f, s); c.y = AW.world.groundAt(c.x, c.z); AW.fx.explode(c.clone().setY(c.y + 0.5), 0x9a40ff, 2.2, c.y); AW.fx.crater(c.x, c.y, c.z, 2); this.foes(p, 3, c).forEach(o => { if (!o.ruptured) { o.ruptured = true; setTimeout(() => { o.ruptured = false; }, 1000); this.hit(p, o, this.dmgOf(p, ab), { el: 'vide', heavy: true, knock: V(0, 16, 0) }); } }); if (s % 9 === 0) AW.audio.boom(1.5); }, s * 18); },
      annihil(p, ab) { const G = this.G(); p.setState('ult'); p.castPose = AW.POSES.point || AW.POSES.cast1; p.castDur = 1.4; G.ultCine(p, ab.name, 0x9a40ff); setTimeout(() => { G.whiteout(); AW.audio.boom(5); this.foes(p, ab.p.radius).forEach(o => this.hit(p, o, this.dmgOf(p, ab), { el: 'vide', heavy: true, knock: V().subVectors(o.pos, p.pos).setY(0).normalize().multiplyScalar(30).setY(14) })); this.pushProps(p.pos, ab.p.radius, 30); }, 1000); },
    },

    // ---------- primitives ----------
    nearest(p, r) { return this.foes(p, r).sort((a, b) => a.dist(p) - b.dist(p))[0] || null; },
    ringAt(c, col) { AW.fx.ring(c, col, 0.3, 3, 0.3); AW.fx.emit({ pos: c, color: col, count: 10, speed: 4, size: [0.3, 0.7], life: [0.15, 0.3] }); },
    pushProps(c, r, f, dir) { AW.world.props.forEach(q => { const d = q.pos.distanceTo(c); if (d < r && !q.flying) { const v = (dir ? dir.clone() : V().subVectors(q.pos, c).setY(0).normalize()).multiplyScalar(f * (1 - d / r) + 4); q.flying = true; q.vel.copy(v).setY(8); } }); },
    projectile(owner, pos, vel, o) {
      let mesh = o.mesh;
      if (!mesh) { mesh = new T.Group(); const core = new T.Mesh(SPH, new T.MeshBasicMaterial({ color: 0xffffff })); core.scale.setScalar(o.size * 0.55); const g = new T.Mesh(SPH, glow(o.color, 0.7)); g.scale.setScalar(o.size); mesh.add(core); mesh.add(g); if (o.long) mesh.scale.set(1, 1, 5); add(mesh); mesh.position.copy(pos); }
      this.projs.push(Object.assign({ owner, pos: pos.clone(), vel, mesh, life: 2.5, hitSet: new Set() }, o));
    },
    explodeProj(q) {
      const c = q.pos; const gy = AW.world.groundAt(c.x, c.z);
      AW.fx.explode(c, q.color, Math.max(1, (q.radius || 1) * 0.7), gy); AW.audio.boom(q.radius ? 1 : 0.3);
      if (q.radius) this.foes(q.owner, q.radius, c).forEach(o => { if (q.hitSet.has(o)) return; this.hitProj(q, o, 0.7); });
      if (q.prop) { q.prop.flying = true; q.prop.vel.set(0, 4, 0); q.prop.pos.copy(c); }
    },
    hitProj(q, o, k = 1) {
      q.hitSet.add(o);
      const ok = o.hurt(q.owner, q.dmg * k, { kind: q.owner.isPlayer ? 'power' : 'proj', el: q.el, stun: q.stun, heavy: q.heavy, knock: q.vel.clone().normalize().multiplyScalar(q.heavy ? 14 : 4) });
      if (ok && q.burn) { o.burnT = q.burn; o.burnDps = q.dmg * 0.25; }
      if (ok && q.stun) o.status.stun = q.stun;
      return ok;
    },
    beam(owner, from, dir, o) {
      const g = new T.Group(); const cyl = new T.CylinderGeometry(1, 1, 1, 14, 1, true); cyl.translate(0, 0.5, 0); cyl.rotateX(Math.PI / 2);
      const core = new T.Mesh(cyl, new T.MeshBasicMaterial({ color: o.core || 0xffffff, transparent: true, opacity: 0.95, depthWrite: false })); const outer = new T.Mesh(cyl, glow(o.color, 0.55));
      g.add(core); g.add(outer); g.position.copy(from); g.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize()); add(g);
      const hitT = new Map();
      this.fx.push({ t: 0, dur: o.dur, mesh: g, run: (e, dt) => {
        const len = Math.min(o.len, e.t * 200), w = o.w * Math.min(1, (o.dur - e.t) * 5) * (1 + Math.sin(e.t * 60) * 0.08);
        core.scale.set(w * 0.4, w * 0.4, len); outer.scale.set(w, w, len);
        if (owner.alive) { const f = owner.isPlayer ? from : owner.chest; g.position.copy(f); }
        const org = g.position, d = dir.clone().normalize();
        const targets = owner.isPlayer ? this.G().enemies : [this.G().player];
        targets.forEach(t => { if (!t || !t.alive) return; const rel = V().subVectors(t.chest, org); const along = rel.dot(d); if (along < 0 || along > len) return; if (rel.addScaledVector(d, -along).length() < w * 1.4 + 0.6 * (t.scale || 1)) { const last = hitT.get(t) || -9; if (e.t - last > 0.12) { hitT.set(t, e.t); t.hurt(owner, o.dmg, { kind: owner.isPlayer ? 'power' : 'proj', el: o.el, posture: 2, knock: d.clone().multiplyScalar(2) }); } } });
        if (Math.random() < 0.6) AW.fx.emit({ pos: org.clone().addScaledVector(d, len), color: o.color, count: 3, speed: 8, size: [0.5, 1.2], life: [0.1, 0.25] });
        return e.t > e.dur;
      } });
    },
    bolt(a, b, color, w = 1) {
      const pts = []; const n = 9;
      for (let i = 0; i <= n; i++) { const q = V().lerpVectors(a, b, i / n); if (i && i < n) q.add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(1.2 * w)); pts.push(q); }
      const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false }));
      l.frustumCulled = false; add(l); AW.fx.flash(b, color, 2 * w);
      this.fx.push({ t: 0, dur: 0.3, mesh: l, run: (e) => { l.material.opacity = 1 - e.t / e.dur; return e.t > e.dur; } });
    },
    telegraph(c, r, t) {
      const gy = AW.world.groundAt(c.x, c.z, c.y + 1);
      const ring = new T.Mesh(new T.RingGeometry(r * 0.92, r, 40), new T.MeshBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }));
      const fill = new T.Mesh(new T.CircleGeometry(r, 40), new T.MeshBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0.25, depthWrite: false, side: T.DoubleSide }));
      const g = new T.Group(); g.add(ring); g.add(fill); g.rotation.x = -Math.PI / 2; g.position.set(c.x, gy + 0.08, c.z); add(g);
      this.fx.push({ t: 0, dur: t, mesh: g, enemyFx: true, run: (e) => { const k = e.t / e.dur; fill.scale.setScalar(Math.max(0.01, k)); ring.material.opacity = 0.5 + Math.sin(e.t * 20) * 0.4; return k >= 1; } });
    },
    telegraphLine(o, dir, len, w, t) {
      const g = new T.Mesh(new T.PlaneGeometry(w * 2, len), new T.MeshBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide }));
      g.rotation.x = -Math.PI / 2; g.rotation.z = -Math.atan2(dir.x, dir.z) + Math.PI; const m = o.clone().addScaledVector(dir, len / 2); g.position.set(m.x, AW.world.groundAt(m.x, m.z) + 0.1, m.z); add(g);
      this.fx.push({ t: 0, dur: t, mesh: g, enemyFx: true, run: (e) => { g.material.opacity = 0.2 + Math.sin(e.t * 18) * 0.15; return e.t > e.dur; } });
    },
    meteorAt(p, c, R, dmg, color, scale) {
      this.telegraphFriendly(c, R, 0.8);
      const m = new T.Group(); const rock = new T.Mesh(new T.DodecahedronGeometry(1.4 * scale, 0), AW.toon(0x3a1a0a)); const g = new T.Mesh(SPH, glow(color, 0.7)); g.scale.setScalar(2.2 * scale); m.add(rock); m.add(g); add(m);
      const from = c.clone().add(V(-12, 45, -6));
      this.fx.push({ t: 0, dur: 0.8, mesh: m, run: (e) => { const k = Math.min(1, e.t / e.dur); m.position.lerpVectors(from, c, k); rock.rotation.x += 0.2; AW.fx.emit({ pos: m.position, color, count: 3, speed: 2, size: [0.8, 1.8], life: [0.2, 0.4] }); if (k >= 1) { AW.fx.explode(c.clone().setY(c.y + 1), color, R * 0.7, c.y); AW.fx.crater(c.x, c.y, c.z, R * 0.6); AW.fx.rocks(c.clone().setY(c.y + 0.5), AW.world.rockColor, 10, 18); AW.audio.boom(3); this.G().shake(0.9); this.foes(p, R, c).forEach(o => { this.hit(p, o, dmg, { el: 'feu', heavy: true, knock: V().subVectors(o.pos, c).setY(0).normalize().multiplyScalar(18).setY(12) }); o.burnT = 4; o.burnDps = dmg * 0.08; }); this.pushProps(c, R * 1.2, 22); return true; } return false; } });
    },
    telegraphFriendly(c, r, t) { const g = new T.Mesh(new T.RingGeometry(r * 0.9, r, 40), new T.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide })); g.rotation.x = -Math.PI / 2; g.position.set(c.x, AW.world.groundAt(c.x, c.z) + 0.1, c.z); add(g); this.fx.push({ t: 0, dur: t, mesh: g, run: (e) => e.t > e.dur }); },
    blackholeAt(p, c, R, dur, dmg) {
      const g = new T.Group(); const core = new T.Mesh(SPH, new T.MeshBasicMaterial({ color: 0x000000 })); const disk = new T.Mesh(new T.TorusGeometry(2.2, 0.5, 8, 40), glow(0x8a6aff, 0.8)); disk.rotation.x = 1.3; g.add(core); g.add(disk); g.position.copy(c); g.scale.setScalar(0.1); add(g);
      this.zones.push({ owner: p, pos: c, dur, t: 0, mesh: g, every: 0.05, tick: (z) => {
        const s = Math.min(1, z.t * 3) * (R / 16) * 1.6; g.scale.setScalar(s); disk.rotation.z += 0.3;
        AW.fx.emit({ pos: c.clone().add(V(rnd(-R, R), rnd(-4, 4), rnd(-R, R))), vel: V(), color: 0x8a6aff, count: 2, size: [0.3, 0.7], life: [0.3, 0.5] }); this.G().shake(0.05);
        this.foes(p, R, c).forEach(o => { if (!o.boss) { o.vel.add(V().subVectors(c, o.chest).normalize().multiplyScalar(3)); o.status.stun = 0.2; } if (Math.random() < 0.15) this.hit(p, o, dmg * 0.06, { el: 'gravite', posture: 2 }); });
        AW.world.props.forEach(q => { if (q.pos.distanceTo(c) < R) { q.flying = true; q.vel.add(V().subVectors(c, q.pos).normalize().multiplyScalar(2)); } });
      }, end: () => { AW.fx.explode(c, 0x8a6aff, R * 0.6, AW.world.groundAt(c.x, c.z)); AW.fx.sphere(c, 0x000000, 1, R * 0.5, 0.3, 0.6); AW.audio.boom(4); this.G().shake(1); this.G().flash(0.3); this.foes(p, R * 0.8, c).forEach(o => this.hit(p, o, dmg, { el: 'gravite', heavy: true, knock: V().subVectors(o.pos, c).normalize().multiplyScalar(24).setY(10) })); } });
    },

    // ---------- combinaisons ----------
    combo(p, C) {
      const G = this.G(); if (!p.alive) return;
      G.banner('COMBINAISON : ' + C.name.toUpperCase(), 'combo'); AW.audio.sting(3);
      if (!AW.save.combosFound.includes(C.id)) { AW.save.combosFound.push(C.id); G.toast('Nouvelle combinaison découverte !'); }
      G.achieve('firstcombo'); if (AW.save.combosFound.length >= AW.COMBOS.length) G.achieve('allcombos');
      const m = 3.5 * p.S.combo; const t = this.aimTarget(p, 45) || this.nearest(p, 40); const c = t ? t.pos.clone() : p.pos.clone().addScaledVector(p.facing(), 12); c.y = AW.world.groundAt(c.x, c.z);
      const D = (k) => p.dmgBase * k * m;
      switch (C.id) {
        case 'meteorcollapse': this.meteorAt(p, c, 13, D(5), 0xff3010, 2.2); break;
        case 'temporalthunder': this.foes(p, 35).forEach((o, i) => setTimeout(() => { if (!o.alive) return; this.bolt(o.chest.add(V(0, 40, 0)), o.chest, 0xffe080, 1.5); o.status.stun = 3; this.hit(p, o, D(2), { el: 'foudre' }); AW.fx.ring(o.chest, 0xffd040, 2, 0.5, 0.4); }, i * 60)); G.flash(0.3); break;
        case 'burningorb': this.projectile(p, p.chest.addScaledVector(p.facing(), 1).setY(p.pos.y + 3), (t ? t.chest.sub(p.chest) : p.facing()).normalize().multiplyScalar(30), { dmg: D(4), color: 0xff6a24, size: 1.6, radius: 7, burn: 5, el: 'feu', homing: 3, heavy: true }); break;
        case 'dimthunder': if (t) for (let k = 0; k < 5; k++) setTimeout(() => { if (!t.alive) return; const a = k * 1.256; const old = p.chest; p.pos.set(t.pos.x + Math.cos(a) * 2, t.pos.y, t.pos.z + Math.sin(a) * 2); this.bolt(old, p.chest, 0x40ffe0, 0.4); this.bolt(t.chest.add(V(0, 30, 0)), t.chest, 0xe6f8ff, 1.2); this.hit(p, t, D(1.2), { el: 'foudre', heavy: k === 4 }); AW.audio.blink(); }, k * 120); break;
        case 'singularity': this.blackholeAt(p, c.clone().setY(c.y + 2), 22, 3.5, D(5)); break;
        case 'temporalrift': { const g = new T.Mesh(new T.TorusGeometry(5, 0.4, 8, 40), glow(0xffd040, 0.8)); g.position.copy(c).setY(c.y + 2); add(g); this.zones.push({ owner: p, pos: c, dur: 3.5, t: 0, mesh: g, every: 0.1, tick: () => { g.rotation.z += 0.1; this.foes(p, 14, c).forEach(o => { o.status.stun = 0.4; if (!o.boss) o.vel.add(V().subVectors(c, o.pos).setY(0).normalize().multiplyScalar(2)); if (Math.random() < 0.2) this.hit(p, o, D(0.25), { el: 'temps' }); }); }, end: () => { AW.fx.explode(c.clone().setY(c.y + 2), 0x40ffe0, 6); this.foes(p, 14, c).forEach(o => this.hit(p, o, D(2.5), { el: 'espace', heavy: true })); } }); break; }
        case 'plasmastorm': this.zones.push({ owner: p, pos: p.pos.clone(), dur: 4, t: 0, follow: true, every: 0.2, tick: () => { const list = this.foes(p, 16); const o = list[Math.floor(Math.random() * list.length)]; const q = o ? o.pos.clone() : p.pos.clone().add(V(rnd(-10, 10), 0, rnd(-10, 10))); this.bolt(q.clone().add(V(0, 30, 0)), q, 0xffa060, 1.5); AW.fx.explode(q.clone().setY(q.y + 0.5), 0xff6a24, 2); if (o) { this.hit(p, o, D(0.9), { el: 'feu' }); o.burnT = 3; o.burnDps = D(0.1); } } }); break;
        case 'orbital': for (let k = 0; k < 6; k++) { const rock = new T.Mesh(new T.DodecahedronGeometry(0.7, 0), AW.toon(AW.world.rockColor)); add(rock); this.fx.push({ t: 0, dur: 1.2 + k * 0.15, mesh: rock, run: (e) => { const a = e.t * 5 + k; rock.position.copy(p.chest).add(V(Math.cos(a) * 3, 1 + Math.sin(e.t * 3) * 0.5, Math.sin(a) * 3)); if (e.t >= e.dur) { const tg = this.nearest(p, 40); if (tg) this.projectile(p, rock.position.clone(), V().subVectors(tg.chest, rock.position).normalize().multiplyScalar(50), { dmg: D(1.2), color: 0x8a6aff, size: 0.5, radius: 3, el: 'gravite', homing: 4, heavy: true }); return true; } return false; } }); } break;
        case 'voidflame': { const m = new T.Mesh(new T.CircleGeometry(10, 32), glow(0x200030, 0.6)); m.rotation.x = -Math.PI / 2; m.position.copy(p.pos).setY(p.pos.y + 0.1); add(m); this.zones.push({ owner: p, pos: p.pos.clone(), dur: 5, t: 0, mesh: m, every: 0.25, tick: () => { for (let i = 0; i < 4; i++) AW.fx.emit({ dust: true, pos: m.position.clone().add(V(rnd(-9, 9), 0.5, rnd(-9, 9))), color: 0x100010, count: 1, up: 5, size: [0.6, 1.2], size1: 0.1, life: [0.5, 0.8], alpha: 0.9 }); this.foes(p, 10, m.position).forEach(o => { o.burnT = 4; o.burnDps = D(0.3); this.hit(p, o, D(0.3), { el: 'vide' }); }); } }); break; }
        case 'dimthrow': this.foes(p, 22).filter(o => !o.boss).forEach((o, i) => { o.root.visible = false; o.status.stun = 1; setTimeout(() => { if (!o.alive) return; o.pos.set(c.x + rnd(-2, 2), c.y + 18 + i * 2, c.z + rnd(-2, 2)); o.vel.set(0, -45, 0); o.root.visible = true; this.ringAt(o.chest, 0x40ffe0); this.hit(p, o, D(2), { el: 'espace', heavy: true, slam: true }); }, 400 + i * 80); }); break;
        case 'nullmoment': G.whiteout(); this.foes(p, 45).forEach(o => this.hit(p, o, D(3), { el: 'vide', heavy: true })); AW.audio.boom(4); break;
      }
    },

    // ---------- ultimes (mode Éveil) ----------
    ultimate(p) {
      const G = this.G(), st = AW.STAGES[p.stage]; if (!st.ult) return;
      p.setState('ult'); p.castPose = AW.POSES.castUp; p.castDur = 1.6; p.invuln = 2;
      G.ultCine(p, st.ult.name, st.aura);
      const D = (k) => p.dmgBase * k * 4;
      setTimeout(() => {
        if (!p.alive) return; const c = p.pos.clone();
        switch (st.ult.id) {
          case 'sunrise': this.meteorAt(p, (this.nearest(p, 40) || p).pos.clone(), 22, D(8), 0xffa030, 4); break;
          case 'judgment': for (let k = 0; k < 30; k++) setTimeout(() => { const list = this.foes(p, 40); const o = list[k % Math.max(1, list.length)]; const q = o ? o.pos.clone() : c.clone().add(V(rnd(-20, 20), 0, rnd(-20, 20))); q.y = AW.world.groundAt(q.x, q.z); this.bolt(q.clone().add(V(0, 60, 0)), q, 0xe6f8ff, 2.5); AW.fx.explode(q.clone().setY(q.y + 0.5), 0x8fe6ff, 2.5); AW.audio.thunder(); if (o && o.alive) { this.hit(p, o, D(0.6), { el: 'foudre', heavy: k % 5 === 0 }); o.status.stun = 0.5; } }, k * 60); G.flash(0.4); break;
          case 'horizon': G.startTimeStop(p, 2); this.blackholeAt(p, c.clone().addScaledVector(p.facing(), 10).setY(c.y + 3), 28, 4, D(6)); break;
          case 'thousandgates': for (let k = 0; k < 40; k++) setTimeout(() => { const list = this.foes(p, 45); const o = list[k % Math.max(1, list.length)]; if (!o || !o.alive) return; const a = Math.random() * 6.28; const m = new T.Mesh(new T.PlaneGeometry(5 * o.scale, 0.2), glow(0x40ffe0, 1)); m.position.copy(o.chest); m.lookAt(AW.camera.position); m.rotateZ(a); add(m); this.fx.push({ t: 0, dur: 0.2, mesh: m, run: (e) => { m.material.opacity = 1 - e.t / e.dur; return e.t > e.dur; } }); this.hit(p, o, D(0.35), { el: 'espace', posture: 3 }); AW.audio.hit(false, 0.4); }, k * 45); break;
          case 'absolute': G.whiteout(); AW.audio.boom(5); this.foes(p, 70).forEach(o => this.hit(p, o, D(10), { el: 'vide', heavy: true, knock: V().subVectors(o.pos, c).setY(0).normalize().multiplyScalar(30).setY(14) })); this.pushProps(c, 70, 40); break;
        }
      }, 1300);
    },

    // ---------- mise à jour ----------
    update(dt) {
      const G = this.G(), W = AW.world;
      for (let i = this.projs.length - 1; i >= 0; i--) {
        const q = this.projs[i];
        if (G.timeStop && G.timeStop.by !== q.owner) { q.mesh.position.copy(q.pos); continue; }
        q.life -= dt;
        if (q.homing) { const t = q.owner.isPlayer ? (q.owner.target && q.owner.target.alive ? q.owner.target : null) : G.player; if (t && !q.hitSet.has(t)) { const want = t.chest.sub(q.pos).normalize().multiplyScalar(q.vel.length()); q.vel.lerp(want, Math.min(1, q.homing * dt)); } }
        q.pos.addScaledVector(q.vel, dt); q.mesh.position.copy(q.pos); if (q.long || q.prop) q.mesh.lookAt(q.pos.clone().add(q.vel));
        if (Math.random() < 0.5) AW.fx.emit({ pos: q.pos, color: q.color, count: 1, size: [q.size * 0.8, q.size * 1.4], life: [0.1, 0.2] });
        let boom = false;
        const targets = q.owner.isPlayer ? G.enemies : [G.player];
        for (const o of targets) {
          if (!o || !o.alive || q.hitSet.has(o)) continue;
          if (o.chest.distanceTo(q.pos) < q.size + 0.7 * (o.scale || 1)) { const ok = this.hitProj(q, o); if (q.pierce) continue; if (ok !== false || !o.isPlayer) { boom = true; break; } else { q.vel.negate(); q.owner = G.player; q.hitSet = new Set(); } }
        }
        const gy = W.groundAt(q.pos.x, q.pos.z, q.pos.y);
        if (!boom && (q.pos.y < gy || W.raycast(q.pos, q.vel.clone().normalize(), 0.5) < 0.5)) boom = true;
        if (boom) this.explodeProj(q);
        if (boom || q.life <= 0 || q.dead) { if (q.prop) { q.prop.flying = true; } else { G.scene.remove(q.mesh); AW.dispose(q.mesh); } this.projs.splice(i, 1); }
      }
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const z = this.zones[i]; if (G.timeStop && G.timeStop.by !== z.owner) continue;
        z.t += dt; if (z.follow) z.pos.copy(z.owner.pos);
        z.tickT = (z.tickT || 0) - dt; if (z.tickT <= 0) { z.tickT = z.every || 0.35; z.tick(z); }
        if (z.t >= z.dur) { if (z.end) z.end(z); if (z.mesh) { G.scene.remove(z.mesh); AW.dispose(z.mesh); } this.zones.splice(i, 1); }
      }
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const e = this.fx[i]; if (G.timeStop && e.enemyFx) continue;
        e.t += dt; if (e.run(e, dt)) { if (e.mesh) { G.scene.remove(e.mesh); AW.dispose(e.mesh); } this.fx.splice(i, 1); }
      }
    },
    clear() {
      const G = this.G();
      [...this.projs, ...this.zones, ...this.fx].forEach(e => { if (e.mesh && !e.prop) { G.scene.remove(e.mesh); AW.dispose(e.mesh); } });
      this.projs = []; this.zones = []; this.fx = [];
    },
  };
})();
