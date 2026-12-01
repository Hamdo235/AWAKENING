// AWAKENING — Elio : déplacements (sprint, double saut, ruée aérienne, lévitation, rebond mural, vol), combat, Éveil
(function () {
  const T = THREE, V = AW.V, rnd = AW.rnd;
  const tv = V();

  // statistiques calculées (niveau + points + équipement + stade)
  AW.playerStats = () => {
    const s = AW.save, st = s.stats; const mods = {};
    Object.values(s.equip).forEach(id => { if (id && AW.IT[id]) Object.entries(AW.IT[id].mods).forEach(([k, v]) => { mods[k] = (mods[k] || 0) + v; }); });
    const lv = 1 + (s.level - 1) * 0.09;
    return {
      hp: Math.round((100 + (s.level - 1) * 14 + st.hp * 18) * (1 + (mods.hp || 0))),
      en: Math.round((100 + st.en * 10) * (1 + (mods.en || 0))),
      regen: 9 * (1 + (mods.regen || 0)) * (1 + st.en * 0.02),
      pow: 10 * lv * (1 + st.pow * 0.05) * (1 + (mods.all || 0)),
      def: Math.min(0.6, st.def * 0.025 + (mods.def || 0)),
      spd: 1 + st.spd * 0.02 + (mods.spd || 0),
      crit: 0.05 + st.crit * 0.012 + (mods.crit || 0), critDmg: 1.6 + (mods.critdmg || 0),
      melee: 1 + (mods.melee || 0), power: 1 + (mods.power || 0), cd: 1 - (mods.cd || 0), awaken: 1 + (mods.awaken || 0),
      perfect: 0.2 + (mods.perfect || 0), armor: !!mods.armor, regenhp: mods.regenhp || 0, combo: 1 + (mods.combo || 0), mods,
    };
  };

  class Player extends AW.Actor {
    constructor(game) {
      const S = AW.playerStats();
      super(game, { team: 0, isPlayer: true, name: 'Elio', look: 'hero', hp: S.hp, posture: 999, aura: 0xff6a24 });
      this.S = S; this.en = this.maxEn = S.en; this.awaken = 0; this.awakenT = 0; this.ultReady = false;
      this.combo = 0; this.comboT = 0; this.airJumps = 0; this.airDashes = 0; this.buffs = {}; this.cds = {}; this.lastCast = null;
      this.target = null; this.lockOn = false; this.blockT = -9; this.counter = 0; this.history = []; this.histT = 0; this.sprintT = 0; this.stepT = 0;
      this.radius = 0.4; this.height = 1.8;
      this.applyLook();
    }
    refreshStats() { const S = this.S = AW.playerStats(); const k = this.hp / this.maxHp; this.maxHp = S.hp; this.hp = Math.min(S.hp, Math.max(1, S.hp * k)); this.maxEn = S.en; this.en = Math.min(this.en, S.en); this.superArmor = S.armor; }
    get stage() { return AW.save.stage; }
    get dmgBase() { return this.S.pow * AW.STAGES[this.stage].mult * (this.awakenT > 0 ? 1.5 : 1) * (this.buffs.inferno > 0 || this.buffs.lightform > 0 ? 1.2 : 1); }
    applyLook() {
      const st = AW.STAGES[this.stage], r = this.rig, el = AW.ELEMENTS[AW.save.element];
      r.setEyes(this.stage ? st.eyes : 0x4a3a2a);
      const it = AW.IT[AW.save.equip.tenue]; if (it && it.color) r.M.top.color.set(it.color);
      r.J.handFx.forEach(h => { h.material.color.set(el ? el.color : 0xffffff); });
      if (r.markMat) { r.markMat.color.set(st.aura); }
      this.aura.material.uniforms.color.value.set(this.stage ? st.aura : 0xcfd8e8); this.aura.material.uniforms.color2.value.set(el ? el.glow : 0xffffff);
    }
    gravity() {
      if (this.game.gravFlipT > 0) return -10;
      if (this.buffs.hover > 0) return this.vel.y > 0 ? 30 : 4;
      if (['airdash', 'cast2air'].includes(this.state)) return 0;
      if (this.state === 'attack' && !this.grounded && this.airCombo) return 6;
      const I = AW.input;
      if (!this.grounded && this.vel.y < 0 && I.held.jump && AW.hasMove('glide')) return 4;
      return 30;
    }
    preHurt(src, dmg, o) {
      const G = this.game;
      if (this.state === 'finisher' || this.state === 'ult') return false;
      // esquive (parfaite)
      if (this.state === 'dodge' || this.state === 'slide' || this.state === 'airdash') {
        if (this.st < this.S.perfect) G.perfectDodge(src);
        return false;
      }
      if (this.buffs.tdodge > 0 && this.tdCharges > 0) { this.tdCharges--; G.perfectDodge(src); if (src && src.alive) { const b = src.facing().multiplyScalar(-2); this.pos.set(src.pos.x + b.x, src.pos.y, src.pos.z + b.z); src.hurt(this, this.dmgBase * 3, { kind: 'melee', heavy: true, el: 'temps' }); } return false; }
      if (this.buffs.barrier > 0 && o.kind !== 'melee') { G.pop(this.chest, 'RENVOYÉ', '#e0c0ff'); if (src && src.alive) src.hurt(this, dmg * 1.5, { kind: 'power', el: 'telekinesie' }); return false; }
      // garde / parade
      if (this.state === 'block') {
        if (G.time - this.blockT < 0.2 && src && o.kind === 'melee') { G.parry(src); return false; }
        dmg *= 0.2; AW.audio.guard(); AW.fx.emit({ pos: this.chest.add(this.facing().multiplyScalar(0.5)), color: 0x9fd8ff, count: 6, speed: 5, size: [0.3, 0.6], life: [0.1, 0.2] });
        this.vel.addScaledVector(this.facing(), -4); this.hp -= dmg * (1 - this.S.def); G.dmgNum(this.chest, dmg, '#9fc8ff'); if (this.hp <= 0) this.die(src); return false;
      }
      return { dmg: dmg * (1 - this.S.def) * [0.6, 1, 1.4][AW.settings.diff === undefined ? 1 : AW.settings.diff] };
    }
    die(src) { super.die(src); }
    onLand() { AW.audio.land(); this.airJumps = 0; this.airDashes = 0; if (this.state === 'jump' || this.state === 'airdash') this.setState('idle'); AW.fx.emit({ dust: true, pos: this.pos.clone().add(V(0, 0.2, 0)), color: AW.world.dustColor, count: 5, speed: 3, size: [0.6, 1.2], size1: 2, life: [0.3, 0.6], drag: 3, alpha: 0.5 }); }
    onLandHard(v) { if (this.state === 'slam') return; }

    // ---------- commandes ----------
    control(dt) {
      const G = this.game, I = AW.input;
      if (!this.alive || this.frozen || G.cine || G.menuOpen) return;
      if (this.status.stun > 0) return;
      const s = I.stick(); const cy = G.cam.yaw;
      const fwd = V(Math.sin(cy), 0, Math.cos(cy)), right = V(-fwd.z, 0, fwd.x);
      this.moveIn = V().addScaledVector(fwd, s.y).addScaledVector(right, s.x); this.moveMag = s.mag;
      // sprint automatique (joystick à fond) ou touche
      if (s.mag > 0.92 || I.held.sprint) this.sprintT += dt; else this.sprintT = 0;
      this.sprinting = this.sprintT > 0.35 && s.mag > 0.5;
      const free = ['idle', 'move', 'jump'].includes(this.state);
      // saut / vol
      if (I.pressed.jump) {
        if (G.chaseT > 0 && G.launched && G.launched.alive) { const dy = Math.max(2, G.launched.pos.y + 3 - this.pos.y); this.vel.y = Math.sqrt(2 * 30 * dy) + 2; this.setState('jump'); G.chaseT = 0; AW.audio.jump(); this.airCombo = true; }
        else if (this.grounded && free) { this.vel.y = 12; this.setState('jump'); AW.audio.jump(); }
        else if (!this.grounded && this.wall && AW.hasMove('walljump') && free) { this.vel.copy(this.wall.clone().multiplyScalar(10)); this.vel.y = 12; this.yaw = Math.atan2(this.wall.x, this.wall.z); this.setState('jump'); AW.audio.jump(); AW.fx.ring(this.chest, 0xffffff, 0.3, 2, 0.2); }
        else if (!this.grounded && this.airJumps < (AW.hasMove('double') ? 1 : 0) && free) { this.airJumps++; this.vel.y = 11; this.setState('jump'); AW.audio.jump(); AW.fx.ring(this.pos.clone(), AW.STAGES[this.stage].aura, 0.3, 2, 0.25, { ground: true }); }
      }
      if (AW.hasMove('flight') && !this.grounded && I.held.jump && this.vel.y < 9 && free) { this.vel.y += 40 * dt; if (Math.random() < 0.4) AW.fx.emit({ pos: this.pos.clone(), color: 0xffffff, count: 1, up: -4, size: [0.3, 0.6], life: [0.2, 0.4] }); }
      // esquive
      if (I.pressed.dodge && this.state !== 'dodge' && this.state !== 'slide' && this.state !== 'finisher') this.dodge();
      // garde
      if (I.pressed.block && (free || this.state === 'attack')) { this.blockT = G.time; this.setState('block'); }
      if (this.state === 'block' && !I.held.block) this.setState('idle');
      // attaques
      if (I.pressed.light) this.light();
      if (I.pressed.heavy) this.heavyStart();
      if (this.state === 'heavyCharge' && (I.released.heavy || !I.held.heavy || this.st > 1.1)) this.heavyRelease();
      // pouvoirs
      ['p1', 'p2', 'p3'].forEach((k, i) => { if (I.pressed[k]) AW.powers.cast(this, i); });
      if (I.pressed.awaken) this.awakenPress();
      if (I.pressed.ult) this.ultPress();
      for (let n = 1; n <= 7; n++) if (I.pressed['el' + n]) G.setElement(AW.ELEMENT_ORDER[n - 1]);
    }
    dodge() {
      const G = this.game; const dir = this.moveIn && this.moveIn.lengthSq() > 0.04 ? this.moveIn.clone().normalize() : this.facing().negate();
      if (AW.hasMove('blinkdash')) { const old = this.chest; this.pos.addScaledVector(dir, 7); this.pos.y += this.grounded ? 0 : 0.5; this.setState('dodge'); this.invuln = 0.2; AW.powers.bolt(old, this.chest, 0x40ffe0, 0.2); AW.audio.blink(); AW.fx.emit({ pos: old, color: 0x40ffe0, count: 12, speed: 4, size: [0.3, 0.7], life: [0.15, 0.3] }); return; }
      if (!this.grounded) { if (AW.hasMove('airdash') && this.airDashes < 1) { this.airDashes++; this.setState('airdash'); this.vel.copy(dir.multiplyScalar(26)); this.vel.y = 0; AW.audio.whoosh(); } return; }
      if (this.sprinting) { this.setState('slide'); this.vel.copy(dir.multiplyScalar(18)); AW.audio.whoosh(); return; }
      if (!AW.hasMove('dodge') && this.stage === 0) { this.setState('dodge'); this.vel.copy(dir.multiplyScalar(10)); return; }
      this.setState('dodge'); this.vel.copy(dir.multiplyScalar(15)); AW.audio.whoosh();
    }
    light() {
      const G = this.game, t = this.target;
      if (t && t.alive && t.state === 'stagger' && this.dist(t) < 4 + t.scale) { this.finisher(t); return; }
      if (this.state === 'attack') { this.queued = true; return; }
      if (!['idle', 'move', 'jump', 'block'].includes(this.state)) return;
      this.combo = this.comboT > 0 ? (this.combo + 1) % (this.grounded ? 4 : 3) : 0; this.startAttack();
    }
    startAttack() {
      this.setState('attack'); this.hitDone = false; this.queued = false; this.airCombo = !this.grounded;
      const t = this.target;
      if (t && t.alive && this.dist(t) < 7) { tv.subVectors(t.pos, this.pos).setY(0); const d = tv.length(); this.yaw = Math.atan2(tv.x, tv.z); if (d > 1.8) this.vel.addScaledVector(tv.normalize(), Math.min(22, (d - 1.4) * 9)); if (!this.grounded) this.vel.y = Math.max(this.vel.y, (t.pos.y - this.pos.y) * 3); }
      else if (this.moveIn && this.moveIn.lengthSq() > 0.04) this.yaw = Math.atan2(this.moveIn.x, this.moveIn.z);
      AW.audio.whoosh();
    }
    meleeHit() {
      const G = this.game; const last = this.grounded ? this.combo === 3 : this.combo === 2;
      const f = this.facing(), c = this.chest.add(f.clone().multiplyScalar(1));
      const crit = Math.random() < this.S.crit + (AW.save.element === 'foudre' && this.upg('foudre', 'passive') ? 0.15 : 0);
      let mult = (last ? 1.8 : 1) * this.S.melee * (this.counter > 0 ? 2.5 : 1) * (crit ? this.S.critDmg : 1);
      if (this.counter > 0) { this.counter = 0; G.pop(this.chest, 'CONTRE !', '#7fe0ff'); }
      let hit = false;
      G.enemies.forEach(e => {
        if (!e.alive || e.chest.distanceTo(c) > 2.2 + e.scale * 0.6) return;
        hit = true;
        const knock = tv.subVectors(e.pos, this.pos).setY(0).normalize().multiplyScalar(last ? 14 : 2).clone();
        const o = { kind: 'melee', heavy: last && this.grounded, knock, crit, posture: (last ? 18 : 8) };
        if (this.buffs.inferno > 0) { o.el = 'feu'; e.burnT = 3; e.burnDps = this.dmgBase * 0.3; }
        if (this.buffs.lightform > 0) { o.el = 'foudre'; e.status.stun = 0.3; }
        if (!this.grounded) { o.heavy = false; e.vel.y = Math.max(e.vel.y, 3); }
        e.hurt(this, this.dmgBase * mult, o);
      });
      if (hit && !this.grounded) this.vel.y = Math.max(this.vel.y, 1.5);
    }
    heavyStart() {
      const G = this.game;
      if (!['idle', 'move', 'jump', 'attack'].includes(this.state)) return;
      if (!this.grounded) { this.setState('slam'); this.vel.set(0, -38, 0); AW.audio.whoosh(); return; }
      this.setState('heavyCharge');
    }
    heavyRelease() {
      const G = this.game;
      if (this.st < 0.4) { // lanceur
        this.setState('launcher'); const c = this.chest.add(this.facing().multiplyScalar(1.2));
        let lt = null;
        G.enemies.forEach(e => { if (e.alive && e.chest.distanceTo(c) < 2.8 + e.scale * 0.5) { e.hurt(this, this.dmgBase * 1.3 * this.S.melee, { kind: 'melee', launch: true, posture: 20 }); if (!e.boss && !(e.def && e.def.armor)) lt = e; } });
        if (lt) { G.launched = lt; G.chaseT = 0.9; G.pop(lt.chest.add(V(0, 1, 0)), 'SAUTE POUR LE SUIVRE !', '#7fe0ff', 0.9); }
        AW.audio.whoosh();
      } else { // attaque chargée
        this.setState('heavyHit'); const c = this.pos.clone(); const R = 5;
        AW.fx.explode(c.clone().setY(c.y + 0.8), AW.ELEMENTS[AW.save.element] ? AW.ELEMENTS[AW.save.element].color : 0xffffff, 3, c.y); AW.fx.crater(c.x, c.y, c.z, 3); AW.audio.boom(2); G.shake(0.6);
        G.enemies.forEach(e => { if (e.alive && e.pos.distanceTo(c) < R + e.scale) e.hurt(this, this.dmgBase * 3.5 * this.S.melee, { kind: 'melee', heavy: true, posture: 45, knock: V().subVectors(e.pos, c).setY(0).normalize().multiplyScalar(16) }); });
        AW.world.props.forEach(p => { if (p.pos.distanceTo(c) < R) { p.flying = true; p.vel.set(rnd(-4, 4), 10, rnd(-4, 4)); } });
      }
    }
    finisher(t) {
      const G = this.game; this.setState('finisher'); this.finT = t; G.slow(1.0, 0.25); G.achieve('finisher');
      const b = V().subVectors(this.pos, t.pos).setY(0).normalize().multiplyScalar(1.6 * t.scale); this.pos.copy(t.pos).add(b); this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
      G.pop(t.chest.add(V(0, 1.2, 0)), 'EXÉCUTION', '#ffd040', 1.4);
    }
    awakenPress() {
      const G = this.game;
      if (this.stage === 0) { G.toast('Ton pouvoir dort encore...'); return; }
      if (this.awakenT > 0) { this.ultPress(); return; }
      if (this.awaken < 100) { G.toast(`Jauge d'Éveil : ${Math.floor(this.awaken)}%`); return; }
      this.awaken = 0; this.awakenT = 15 + (this.S.mods.awaken || 0) * 10; this.ultReady = true; G.awakenCine(this);
    }
    ultPress() { if (this.awakenT > 0 && this.ultReady && this.alive) { this.ultReady = false; AW.powers.ultimate(this); } else if (this.awakenT <= 0) this.game.toast('L\'ultime s\'utilise en mode ÉVEIL'); }
    upg(el, id) { return !!(AW.save.upgrades[el] && AW.save.upgrades[el].includes(id)); }

    // ---------- mise à jour ----------
    update(dt) {
      const G = this.game;
      this.st += dt; this.tickStatus(dt); this.invuln = Math.max(0, this.invuln - dt); this.comboT -= dt; this.dampened = Math.max(0, (this.dampened || 0) - dt);
      for (const k in this.buffs) { this.buffs[k] -= dt; if (this.buffs[k] <= 0) delete this.buffs[k]; }
      for (const k in this.cds) this.cds[k] -= dt * (this.awakenT > 0 ? 2 : 1) * (this.dampened > 0 ? 0.6 : 1);
      if (this.awakenT > 0) { this.awakenT -= dt; if (this.awakenT <= 0) { this.ultReady = false; G.toast('Fin de l\'Éveil'); } }
      this.en = Math.min(this.maxEn, this.en + this.S.regen * (this.awakenT > 0 ? 3 : 1) * dt);
      if (this.S.regenhp && this.alive) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.S.regenhp * dt);
      // historique (Inversion du temps)
      this.histT -= dt; if (this.histT <= 0) { this.histT = 0.1; this.history.push([this.pos.clone(), this.hp]); if (this.history.length > 30) this.history.shift(); }
      this.control(dt);
      if (this.frozen) { this.animate(0, AW.POSES.idle, 0); return; }
      const P = AW.POSES; let pose = P.idle, k = 14;
      const S = this.S, spdM = S.spd * (this.buffs.accel > 0 ? 1.8 : 1) * (this.buffs.lightform > 0 ? 2 : 1) * (this.status.slow > 0 ? 0.5 : 1);
      const asp = (this.buffs.accel > 0 ? 1.8 : 1) * (this.buffs.lightform > 0 ? 1.4 : 1) * (this.awakenT > 0 ? 1.2 : 1);
      const mi = this.moveIn || V();
      switch (this.state) {
        case 'idle': case 'move': case 'jump': {
          const superS = this.sprinting && AW.hasMove('superspeed');
          const sp = (this.sprinting ? (superS ? 26 : 13.5) : 8.5) * spdM;
          const want = mi.clone().multiplyScalar(sp * Math.max(0.35, this.moveMag || 0));
          const acc = this.grounded ? 12 : 4;
          this.vel.x += (want.x - this.vel.x) * AW.damp(acc, dt); this.vel.z += (want.z - this.vel.z) * AW.damp(acc, dt);
          const hs = Math.hypot(this.vel.x, this.vel.z);
          if (hs > 0.5) this.yaw = AW.lerpAng(this.yaw, Math.atan2(this.vel.x, this.vel.z), AW.damp(this.grounded ? 14 : 6, dt));
          if (this.lockOn && this.target && this.target.alive) this.yaw = AW.lerpAng(this.yaw, Math.atan2(this.target.pos.x - this.pos.x, this.target.pos.z - this.pos.z), AW.damp(10, dt));
          if (superS && hs > 10 && Math.random() < 0.8) AW.fx.emit({ pos: this.chest, color: 0x8fe6ff, count: 2, speed: 1, size: [0.4, 0.9], life: [0.15, 0.3] });
          if (!this.grounded) { pose = this.vel.y > 2 ? P.jump : (AW.input.held.jump && AW.hasMove('glide') ? P.glide : P.fall); k = 8; }
          else if (hs > 1) {
            this.runPh += dt * (5 + hs * 0.5); pose = this.sprinting ? AW.sprintPose(this.runPh, Math.min(1, hs / 13)) : AW.runPose(this.runPh, Math.min(1, hs / 9)); k = 16;
            this.stepT -= dt * hs; if (this.stepT <= 0) { this.stepT = 4.5; AW.audio.step(superS ? 1.6 : 1); }
          } else pose = P.idle;
          this.state = this.grounded ? (hs > 1 ? 'move' : 'idle') : (this.state === 'jump' || !this.grounded ? 'jump' : this.state);
          break;
        }
        case 'dodge': {
          pose = AW.hasMove('blinkdash') ? P.idle : P.roll; k = 22; if (!AW.hasMove('blinkdash')) this.rig.body.rotation.x += dt * 16;
          this.vel.multiplyScalar(Math.exp(-3 * dt)); if (this.st > 0.38) { this.setState('idle'); this.rig.body.rotation.x = 0; }
          break;
        }
        case 'slide': pose = P.slide; k = 20; this.vel.multiplyScalar(Math.exp(-1.6 * dt)); if (this.st > 0.6) this.setState('idle'); break;
        case 'airdash': pose = P.flyFast; k = 18; if (Math.random() < 0.7) AW.fx.emit({ pos: this.chest, color: AW.STAGES[this.stage].aura, count: 2, size: [0.4, 0.8], life: [0.15, 0.3] }); if (this.st > 0.25) { this.vel.multiplyScalar(0.4); this.setState('jump'); } break;
        case 'block': pose = P.block; k = 26; this.vel.multiplyScalar(Math.exp(-10 * dt)); break;
        case 'attack': {
          const dur = 0.3 / asp, hitT = 0.1 / asp;
          const seq = this.grounded ? [P.jabR, P.jabL, P.kick, P.upper] : [P.airslash, P.jabL, P.kick];
          pose = seq[this.combo % seq.length]; k = 32;
          this.vel.x *= Math.exp(-8 * dt); this.vel.z *= Math.exp(-8 * dt);
          if (!this.hitDone && this.st >= hitT) { this.hitDone = true; this.meleeHit(); }
          if (this.st >= dur) { this.comboT = 0.45; if (this.queued) { this.combo = (this.combo + 1) % (this.grounded ? 4 : 3); this.startAttack(); } else this.setState(this.grounded ? 'idle' : 'jump'); }
          break;
        }
        case 'heavyCharge': pose = P.heavyWind; k = 14; this.vel.multiplyScalar(Math.exp(-10 * dt)); if (this.st > 0.4 && Math.random() < 0.6) AW.fx.emit({ pos: this.rig.J.handR.getWorldPosition(V()), color: AW.STAGES[this.stage].aura, count: 2, speed: 2, size: [0.3, 0.6], life: [0.15, 0.3] }); break;
        case 'launcher': pose = P.upper; k = 30; this.vel.multiplyScalar(Math.exp(-8 * dt)); if (this.st > 0.35) this.setState('idle'); break;
        case 'heavyHit': pose = P.smash; k = 30; if (this.st > 0.45) this.setState('idle'); break;
        case 'slam': pose = P.slam || P.smash; k = 20; if (this.grounded) { this.slamLand(); } break;
        case 'cast': pose = this.castPose || P.cast1; k = 26; this.vel.x *= Math.exp(-6 * dt); this.vel.z *= Math.exp(-6 * dt); if (this.st > (this.castDur || 0.3)) this.setState(this.grounded ? 'idle' : 'jump'); break;
        case 'finisher': {
          pose = this.st < 0.35 ? P.heavyWind : P.heavy; k = 20;
          if (!this.finDone && this.st > 0.4) { this.finDone = true; const t = this.finT; if (t && t.alive) { const dmg = t.boss ? t.maxHp * 0.12 : t.hp + 1; t.posture = 0; t.setState('idle'); t.hurt(this, dmg, { kind: 'melee', heavy: true, posture: 0, knock: this.facing().multiplyScalar(20) }); AW.fx.explode(t.chest, AW.STAGES[this.stage].aura, 4); G.shake(0.8); G.flash(0.3); } }
          if (this.st > 0.9) { this.finDone = false; this.setState('idle'); }
          break;
        }
        case 'hit': pose = P.hit; k = 28; this.vel.multiplyScalar(Math.exp(-6 * dt)); if (this.st > 0.3) this.setState('idle'); break;
        case 'knockdown': pose = P.ko; k = 10; if (this.st > 0.9 && this.grounded) this.setState('getup'); break;
        case 'getup': pose = P.kneel; k = 12; if (this.st > 0.35) { this.setState('idle'); this.invuln = 0.5; } break;
        case 'launched': pose = P.tumble; k = 12; if (this.grounded && this.st > 0.3) this.setState('knockdown'); break;
        case 'dead': pose = P.ko; k = 6; this.vel.x *= 0.9; this.vel.z *= 0.9; break;
        case 'ult': pose = this.castPose || P.castUp; k = 14; this.vel.multiplyScalar(0.8); if (this.st > (this.castDur || 1)) this.setState('idle'); break;
      }
      this.physics(dt);
      // effets visuels d'Éveil
      const r = this.rig, U = this.aura.material.uniforms; U.time.value = G.time;
      const want = this.awakenT > 0 ? 0.9 : this.buffs.inferno > 0 || this.buffs.lightform > 0 ? 0.7 : this.stage >= 3 ? 0.18 : 0;
      U.intensity.value += (want - U.intensity.value) * AW.damp(6, dt); U.power.value = U.intensity.value; this.aura.visible = U.intensity.value > 0.02;
      this.aura.scale.set(0.7, 1.05, 0.7);
      const handA = this.stage ? 0.35 + (this.state === 'cast' ? 0.5 : 0) + Math.sin(G.time * 6) * 0.1 : 0;
      r.J.handFx.forEach(h => { h.material.opacity += (handA - h.material.opacity) * AW.damp(8, dt); });
      if (r.markMat) r.markMat.opacity = this.stage * 0.12 + (this.awakenT > 0 ? 0.4 : 0);
      this.flare = this.awakenT > 0 ? 0.8 : this.stage >= 4 ? 0.2 : 0;
      r.setHairColor(this.awakenT > 0 ? AW.STAGES[this.stage].aura : 0x2a1a14, this.awakenT > 0 ? 0.6 : 0);
      if (this.awakenT > 0 && Math.random() < 0.5) AW.fx.emit({ pos: this.pos.clone().add(V(rnd(-0.5, 0.5), rnd(0, 1.6), rnd(-0.5, 0.5))), color: AW.STAGES[this.stage].aura, count: 1, up: 6, size: [0.3, 0.7], size1: 0.05, life: [0.3, 0.6] });
      if (this.buffs.inferno > 0 && Math.random() < 0.7) AW.fx.emit({ pos: this.pos.clone().add(V(rnd(-0.5, 0.5), rnd(0, 1.6), rnd(-0.5, 0.5))), color: 0xff5a20, count: 2, up: 5, size: [0.4, 0.8], life: [0.3, 0.5] });
      if (this.buffs.lightform > 0 && Math.random() < 0.5) AW.powers.bolt(this.chest, this.chest.add(V(rnd(-1.5, 1.5), rnd(-1, 1.5), rnd(-1.5, 1.5))), 0x8fe6ff, 0.15);
      this.animate(dt, pose, k);
    }
    slamLand() {
      const G = this.game, c = this.pos.clone(); this.setState('heavyHit'); const big = this.bigSlam; this.bigSlam = null; const R = big ? big.p.radius : 4.5;
      AW.fx.ring(c.clone().setY(c.y + 0.2), 0xffffff, 0.5, R * 1.4, 0.35, { ground: true }); AW.fx.explode(c.clone().setY(c.y + 0.6), AW.STAGES[this.stage].aura, 2.5, c.y); AW.fx.crater(c.x, c.y, c.z, 2.5); AW.audio.boom(1.5); G.shake(0.5);
      G.enemies.forEach(e => { if (e.alive && e.pos.distanceTo(c) < R + e.scale && e.pos.y - c.y < 6) e.hurt(this, big ? AW.powers.dmgOf(this, big) : this.dmgBase * 2.2 * this.S.melee, { kind: big ? 'power' : 'melee', el: big ? 'gravite' : undefined, heavy: true, slam: true, posture: 30, knock: V().subVectors(e.pos, c).setY(0).normalize().multiplyScalar(10) }); });
    }
  }
  AW.Player = Player;
})();
