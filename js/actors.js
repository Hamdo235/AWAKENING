// AWAKENING — acteurs : physique, dégâts, posture, statuts, réactions ; IA des ennemis ; moteur des boss
(function () {
  const T = THREE, V = AW.V, rnd = AW.rnd;
  const tv = V(), tv2 = V();

  let shTex = null;
  function blob() {
    if (!shTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); shTex = new T.CanvasTexture(c); }
    const g = new T.CircleGeometry(0.8, 18); g.rotateX(-Math.PI / 2);
    return new T.Mesh(g, new T.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  }

  class Actor {
    constructor(game, o) {
      this.game = game; this.team = o.team; this.isPlayer = !!o.isPlayer; this.name = o.name;
      this.rig = AW.buildLook(o.look, o.lookOver); this.root = this.rig.root; this.scale = o.scale || 1; this.root.scale.setScalar(this.scale);
      game.scene.add(this.root); this.shadow = blob(); game.scene.add(this.shadow);
      this.aura = AW.fx.createAura(o.aura || 0xffffff, 0xffffff); this.aura.visible = false; this.root.add(this.aura);
      this.pos = V(); this.vel = V(); this.yaw = 0; this.alive = true; this.dead = false;
      this.maxHp = this.hp = o.hp; this.hpShown = this.hp; this.maxPosture = o.posture || 50; this.posture = 0;
      this.state = 'idle'; this.st = 0; this.st2 = 0; this.status = {}; this.invuln = 0; this.grounded = true; this.airT = 0; this.runPh = 0;
      this.radius = 0.45 * this.scale; this.height = 1.8 * this.scale; this.fly = !!o.fly; this.flyH = o.flyH || 4;
    }
    get chest() { return V(this.pos.x, this.pos.y + 1.1 * this.scale, this.pos.z); }
    facing(out = V()) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
    dist(o) { return this.pos.distanceTo(o.pos); }
    setState(s) { this.state = s; this.st = 0; }
    can() { return this.alive && !this.frozen && !this.status.stun && !this.status.prison && ['idle', 'move'].includes(this.state); }
    get frozen() { return this.game.timeStop && this.game.timeStop.by !== this; }

    hurt(src, dmg, o = {}) {
      if (!this.alive || this.invuln > 0) return false;
      const G = this.game;
      const r = this.preHurt ? this.preHurt(src, dmg, o) : { dmg };
      if (r === false) return false;
      dmg = r.dmg;
      if (G.timeStop && G.timeStop.stored && this !== G.timeStop.by && !this.isPlayer) { G.timeStop.stored.push([this, src, dmg, o]); AW.fx.hitSpark(this.chest, 0xffd040, false); G.dmgNum(this.chest, dmg, '#ffd040'); return true; }
      this.hp -= dmg; this.lastHitT = G.time;
      const c = this.chest;
      G.dmgNum(c, dmg, this.isPlayer ? '#ff6060' : o.crit ? '#ffd040' : (o.el ? AW.hex(AW.ELEMENTS[o.el].color) : '#ffffff'), o.crit || o.heavy);
      AW.fx.hitSpark(c, o.el ? AW.ELEMENTS[o.el].color : 0xffffff, o.heavy, o.heavy ? 0.4 : 0.15);
      AW.audio.hit(o.heavy, o.heavy ? 0.4 : 0.1);
      G.hitstop(o.heavy ? 0.09 : 0.035); G.shake(o.heavy ? 0.35 : 0.1);
      if (src && src.isPlayer) G.onDealt(src, this, dmg, o);
      if (this.isPlayer) G.onPlayerHurt(dmg);
      if (this.hp <= 0) { this.die(src, o); return true; }
      // posture
      if (!this.isPlayer) {
        this.posture += (o.posture || dmg * 0.6);
        if (this.posture >= this.maxPosture && this.state !== 'stagger') { this.posture = 0; this.setState('stagger'); this.staggerT = this.boss ? 4 : 2.2; G.onStagger(this); return true; }
      }
      const armor = (this.def && this.def.armor && !o.heavy && !o.launch) || this.superArmor;
      if (armor) return true;
      if (this.state === 'stagger') return true;
      if (o.launch && !this.boss && !this.def?.armor) { this.vel.set(0, o.launchV || 13, 0); this.setState('launched'); this.juggle = 0; return true; }
      if (this.state === 'launched' || (!this.grounded && !this.fly)) { this.vel.y = Math.max(this.vel.y, o.slam ? -40 : 3.2); this.juggle = (this.juggle || 0) + 1; if (o.knock) this.vel.add(o.knock.clone().multiplyScalar(0.3)); if (this.juggle >= 8 && src && src.isPlayer) G.achieve('juggle'); this.setState('launched'); return true; }
      if (o.heavy && !this.boss) { this.vel.copy(o.knock || V()); this.vel.y = Math.max(this.vel.y, 6); this.setState('knockdown'); return true; }
      if (!this.boss || o.heavy) { this.setState('hit'); this.hitT = o.stun || 0.3; if (o.knock) this.vel.add(o.knock); }
      return true;
    }
    die(src, o) {
      this.hp = 0; this.alive = false; this.setState('dead'); this.vel.y = Math.max(this.vel.y, 5);
      if (o && o.knock) this.vel.add(o.knock);
      this.game.onDeath(this, src);
    }

    physics(dt) {
      const W = AW.world;
      const g = this.isPlayer ? this.gravity() : (this.fly && this.alive ? 0 : 30);
      if (this.status.float > 0 || this.status.lift > 0) { this.vel.y += (this.floatY - this.pos.y) * 4 * dt - this.vel.y * 3 * dt; }
      else this.vel.y -= g * dt;
      if (this.status.pinned > 0) { this.vel.x *= 0.5; this.vel.z *= 0.5; this.vel.y = Math.min(this.vel.y, -20); }
      this.pos.addScaledVector(this.vel, dt);
      const gy = W.groundAt(this.pos.x, this.pos.z, this.pos.y);
      const was = this.grounded;
      if (this.pos.y <= gy) {
        if (this.vel.y < -14 && this.onLandHard) this.onLandHard(-this.vel.y);
        this.pos.y = gy; if (this.vel.y < 0) this.vel.y = 0; this.grounded = true;
      } else this.grounded = this.pos.y - gy < 0.05;
      if (this.grounded && !was && this.onLand) this.onLand();
      this.wall = W.collide(this.pos, this.radius, this.height);
      if (this.pos.y < -40) this.onFall();
      if (Math.hypot(this.pos.x, this.pos.z) > 200) this.pos.multiplyScalar(0.995);
    }
    onFall() { this.pos.copy(AW.world.spawnPoint); this.vel.set(0, 0, 0); if (!this.isPlayer) this.die(null); }

    tickStatus(dt) {
      const s = this.status;
      for (const k in s) { if (typeof s[k] === 'number') { s[k] -= dt; if (s[k] <= 0) delete s[k]; } }
      if (this.burnT > 0 && this.alive) { this.burnT -= dt; this.hp -= this.burnDps * dt; if (Math.random() < 0.3) AW.fx.emit({ pos: this.chest, color: 0xff5a20, count: 1, up: 3, size: [0.3, 0.6], life: [0.3, 0.5], spread: 0.5 }); if (this.hp <= 0) this.die(this.game.player); }
      if (s.stun && Math.random() < 0.3) AW.fx.emit({ pos: this.chest.add(V(0, 0.6 * this.scale, 0)), color: 0x9fe0ff, count: 1, speed: 2, size: [0.15, 0.3], life: [0.15, 0.3] });
    }

    animate(dt, pose, k) {
      const r = this.rig; if (r.simple) { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.shadowUpd(); AW.updateHair(r, this.game.time, 0); return; }
      AW.applyPose(r, pose, k, dt);
      AW.updateHair(r, this.game.time, this.flare || 0);
      this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
      this.shadowUpd();
    }
    shadowUpd() {
      const gy = AW.world.groundAt(this.pos.x, this.pos.z, this.pos.y);
      this.shadow.position.set(this.pos.x, gy + 0.04, this.pos.z); const h = this.pos.y - gy;
      this.shadow.scale.setScalar(this.scale * Math.max(0.3, 1 - h * 0.03)); this.shadow.material.opacity = Math.max(0.1, 1 - h * 0.04); this.shadow.visible = !this.dead;
    }
    destroy() { this.game.scene.remove(this.root); this.game.scene.remove(this.shadow); }
  }
  AW.Actor = Actor;

  // =================== ENNEMIS ===================
  class Enemy extends Actor {
    constructor(game, def, lvl) {
      const k = 1 + (lvl - 1) * 0.28, ka = 1 + (lvl - 1) * 0.16;
      super(game, { team: 1, name: def.name, look: def.look, hp: Math.round(def.hp * k), posture: def.posture * Math.sqrt(k), scale: def.scale, fly: def.fly, aura: 0xff3050 });
      this.def = def; this.lvl = lvl; this.atk = def.atk * ka; this.spd = def.spd; this.boss = !!def.boss;
      this.aiT = rnd(0.5, 1.5); this.intent = 'approach'; this.circle = Math.random() > 0.5 ? 1 : -1; this.cool = 0;
    }
    get dmgMult() { return 1; }
    attackHit(range, mult, o = {}) {
      const P = this.game.player; if (!P.alive) return;
      const d = P.chest.distanceTo(this.chest);
      if (d < range * this.scale) P.hurt(this, this.atk * mult, Object.assign({ kind: 'melee', knock: tv.subVectors(P.pos, this.pos).setY(0).normalize().multiplyScalar(o.heavy ? 14 : 4).clone() }, o));
    }
    shoot(dir, o = {}) {
      const c = this.chest.add(this.facing().multiplyScalar(0.7 * this.scale));
      AW.powers.projectile(this, c, dir.normalize().multiplyScalar(o.speed || 32), Object.assign({ dmg: this.atk * (o.mult || 0.8), color: o.color || 0xff5030, size: o.size || 0.35, radius: 0, homing: o.homing || 0.6 }, o));
    }
    update(dt) {
      this.st += dt; this.tickStatus(dt);
      const G = this.game, P = G.player;
      if (this.frozen) { this.animate(0, AW.POSES.idle, 0); return; }
      let pose = AW.POSES.idle, k = 12;
      const sp = this.status.slow > 0 ? 0.4 : 1;
      if (this.alive && !this.status.stun && !this.status.prison && !this.status.float && !this.status.lift) this.think(dt * sp);
      switch (this.state) {
        case 'idle': case 'move': {
          const m = this.moveV || V(); const s = this.spd * sp;
          this.vel.x += (m.x * s - this.vel.x) * AW.damp(8, dt); this.vel.z += (m.z * s - this.vel.z) * AW.damp(8, dt);
          if (this.fly) { const want = AW.world.groundAt(this.pos.x, this.pos.z) + this.flyH + (P.pos.y - this.pos.y > 2 ? P.pos.y - this.pos.y : 0) * 0.5; this.vel.y += (want - this.pos.y) * 3 * dt - this.vel.y * 2 * dt; }
          const hs = Math.hypot(this.vel.x, this.vel.z);
          if (hs > 1 && this.grounded) { this.runPh += dt * (5 + hs * 0.5); pose = AW.runPose(this.runPh, Math.min(1, hs / 10)); } else pose = this.fly ? AW.POSES.hover : AW.POSES.idle;
          break;
        }
        case 'windup': pose = this.windPose || AW.POSES.windup; k = 10; this.vel.multiplyScalar(0.9); if (Math.random() < 0.5) AW.fx.emit({ pos: this.rig.J.handR.getWorldPosition(V()), color: 0xff3050, count: 1, size: [0.3, 0.5], life: [0.1, 0.2] }); if (this.st > this.windT) this.execute(); break;
        case 'attack': pose = this.atkPose || AW.POSES.jabR; k = 30; this.vel.multiplyScalar(0.85); if (this.st > (this.atkDur || 0.4)) this.setState('idle'); break;
        case 'hit': pose = AW.POSES.hit; k = 30; this.vel.multiplyScalar(0.88); if (this.st > this.hitT) this.setState('idle'); break;
        case 'launched': pose = AW.POSES.tumble; k = 14; this.vel.x *= 0.95; this.vel.z *= 0.95; if (this.grounded && this.st > 0.2) { this.setState('knockdown'); this.st = 0.4; } break;
        case 'knockdown': pose = AW.POSES.ko; k = 10; this.vel.x *= 0.9; this.vel.z *= 0.9; if (this.st > 1.1 && this.grounded) this.setState('getup'); break;
        case 'getup': pose = AW.POSES.kneel; k = 10; if (this.st > 0.4) { this.setState('idle'); this.invuln = 0.3; } break;
        case 'stagger': pose = AW.POSES.kneel; k = 8; this.vel.multiplyScalar(0.8); if (Math.random() < 0.3) AW.fx.emit({ pos: this.chest.add(V(0, 0.8 * this.scale, 0)), color: 0xffd040, count: 1, speed: 2, size: [0.2, 0.4], life: [0.2, 0.4] }); if (this.st > this.staggerT) { this.setState('idle'); this.posture = 0; } break;
        case 'dead': pose = AW.POSES.ko; k = 6; if (this.st > 1.6 && !this.dead) { this.dead = true; this.root.visible = false; AW.fx.emit({ pos: this.chest, color: 0x404040, count: 24, speed: 4, up: 2, size: [0.4, 1], life: [0.5, 1], dust: true, alpha: 0.6 }); } break;
        default: if (this.bossState) { const r = this.bossState(dt); if (r) { pose = r[0]; k = r[1]; } }
      }
      if (this.status.float > 0 || this.status.lift > 0) pose = AW.POSES.tumble;
      if (this.status.stun > 0 && this.state !== 'dead') { pose = AW.POSES.hit; this.vel.x *= 0.8; this.vel.z *= 0.8; }
      this.invuln = Math.max(0, this.invuln - dt);
      this.physics(dt);
      if (this.alive && P && ['idle', 'move', 'windup'].includes(this.state)) {
        const tgt = this.status.confused > 0 && this.confTarget && this.confTarget.alive ? this.confTarget : P;
        this.yaw = AW.lerpAng(this.yaw, Math.atan2(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z), AW.damp(8, dt));
      }
      if (this.rig.J.body !== undefined) { /* rien */ }
      if (this.state === 'launched') this.rig.body.rotation.x -= dt * 8;
      this.animate(dt, pose, k);
    }
    // ---------- IA ----------
    think(dt) {
      const G = this.game, P = G.player; this.moveV = V();
      if (!P || !P.alive || G.cine) return;
      if (this.def.kind === 'dummy') return;
      let tgt = P;
      if (this.status.confused > 0) { if (!this.confTarget || !this.confTarget.alive) this.confTarget = G.enemies.filter(e => e !== this && e.alive)[0]; if (this.confTarget) tgt = this.confTarget; }
      if (!['idle', 'move'].includes(this.state)) return;
      tv.subVectors(tgt.pos, this.pos); tv.y = 0; const d = tv.length(); if (d > 0.01) tv.divideScalar(d);
      this.cool -= dt; this.aiT -= dt;
      const kind = this.def.kind;
      const want = kind === 'ranged' || kind === 'flyer' || kind === 'caster' ? 16 : kind === 'heavy' ? 2.5 * this.scale : 2.2 * this.scale;
      const token = G.requestToken(this);
      if (this.boss) { if (this.cool <= 0) this.pickMove(d); else { this.moveV.copy(tv).multiplyScalar(d > 6 ? 1 : -0.2); } return; }
      if (kind === 'ranged' || kind === 'flyer' || kind === 'caster') {
        const side = V(-tv.z, 0, tv.x).multiplyScalar(this.circle * 0.6);
        this.moveV.copy(tv).multiplyScalar(d > want + 4 ? 1 : d < want - 4 ? -0.8 : 0).add(side);
        if (this.cool <= 0 && d < 40) { this.cool = rnd(1.6, 2.8); this.windT = 0.5; this.windPose = AW.POSES.cast1; this.nextAtk = kind === 'caster' && Math.random() < 0.4 ? 'aoe' : 'shot'; this.setState('windup'); }
        if (kind === 'caster' && Math.random() < dt * 0.15) this.teleportNear(tgt);
      } else {
        if (token && d > want) this.moveV.copy(tv).multiplyScalar(kind === 'fast' ? 1.3 : 1);
        else if (!token) { const side = V(-tv.z, 0, tv.x).multiplyScalar(this.circle * 0.7); this.moveV.copy(tv).multiplyScalar(d < 8 ? -0.6 : d > 12 ? 0.6 : 0).add(side); }
        if (token && d <= want + 0.6 && this.cool <= 0) { this.cool = kind === 'fast' ? rnd(0.8, 1.4) : rnd(1.4, 2.2); this.windT = kind === 'heavy' ? 0.85 : kind === 'fast' ? 0.3 : 0.45; this.windPose = kind === 'heavy' ? AW.POSES.heavyWind : AW.POSES.windup; this.nextAtk = kind === 'heavy' ? 'slam' : 'combo'; this.setState('windup'); if (kind === 'heavy') AW.powers.telegraph(this.pos.clone(), 4 * this.scale * 0.8, this.windT); }
        if (kind === 'fast' && d < 4 && Math.random() < dt * 0.6) { this.vel.addScaledVector(V(-tv.z, 0, tv.x), 14 * this.circle); }
        if (this.def.dampen && d < 15) P.dampened = 0.5;
      }
      if (this.aiT <= 0) { this.aiT = rnd(1.5, 3); if (Math.random() < 0.3) this.circle *= -1; }
    }
    teleportNear(t) { AW.fx.emit({ pos: this.chest, color: 0xa0b0ff, count: 12, speed: 4, size: [0.3, 0.7], life: [0.2, 0.4] }); const a = Math.random() * 6.28; this.pos.set(t.pos.x + Math.cos(a) * 12, this.pos.y, t.pos.z + Math.sin(a) * 12); AW.audio.blink(); }
    execute() {
      const G = this.game, P = G.player, tgt = this.status.confused > 0 && this.confTarget ? this.confTarget : P;
      const a = this.nextAtk;
      if (a === 'combo') { this.setState('attack'); this.atkPose = AW.POSES.jabR; this.atkDur = 0.45; this.vel.addScaledVector(this.facing(), 8); this.hitAt(0.1, 2.4, 1); this.hitAt(0.28, 2.4, 0.8, AW.POSES.jabL); }
      else if (a === 'slam') { this.setState('attack'); this.atkPose = AW.POSES.smash; this.atkDur = 0.6; const c = this.pos.clone(); AW.fx.ring(c.clone().setY(c.y + 0.2), 0xff5030, 0.5, 4 * this.scale, 0.35, { ground: true }); AW.audio.boom(1); G.shake(0.3); if (P.pos.distanceTo(c) < 3.4 * this.scale && P.pos.y - c.y < 2) P.hurt(this, this.atk * 1.8, { kind: 'melee', heavy: true, knock: V().subVectors(P.pos, c).setY(0).normalize().multiplyScalar(14) }); }
      else if (a === 'shot') { this.setState('attack'); this.atkPose = AW.POSES.cast1; this.atkDur = 0.3; const n = this.def.kind === 'flyer' ? 1 : this.def.kind === 'caster' ? 3 : 2; for (let i = 0; i < n; i++) setTimeout(() => { if (this.alive && !this.frozen) this.shoot(tgt.chest.sub(this.chest).add(V(rnd(-1, 1), 0, rnd(-1, 1))), { color: this.def.kind === 'caster' ? 0xa080ff : 0xff6030 }); }, i * 160); AW.audio.blast(); }
      else if (a === 'aoe') { this.setState('attack'); this.atkPose = AW.POSES.castUp; this.atkDur = 0.5; const c = tgt.pos.clone(); AW.powers.telegraph(c, 4, 0.9); setTimeout(() => { if (!this.alive) return; AW.fx.explode(c.clone().setY(c.y + 1), 0xa080ff, 3, c.y); if (P.pos.distanceTo(c) < 4) P.hurt(this, this.atk * 1.5, { kind: 'power', heavy: true, knock: V(0, 10, 0) }); }, 900); }
      G.releaseToken(this);
    }
    hitAt(t, range, mult, pose) { setTimeout(() => { if (!this.alive || this.state !== 'attack' || this.frozen) return; if (pose) this.atkPose = pose; this.attackHit(range, mult); AW.audio.whoosh(); }, t * 1000); }
  }
  AW.Enemy = Enemy;

  // =================== BOSS ===================
  class Boss extends Enemy {
    constructor(game, def, lvl) {
      super(game, Object.assign({}, def, { kind: 'boss' }), lvl);
      this.def = def; this.boss = true; this.phaseI = 0; this.cool = 1.5; this.moveI = 0;
      this.hp = this.maxHp = Math.round(def.hp * (1 + (lvl - 1) * 0.12)); this.atk = def.atk * (1 + (lvl - 1) * 0.08);
      this.speedM = 1; this.rig.setHairColor && this.rig.look.hairStyle !== 'helmet' && 0;
      if (def.look === 'nul' || def.look === 'herald') this.fly = true, this.flyH = 2.5;
    }
    get phase() { return this.def.phases[this.phaseI]; }
    preHurt(src, dmg, o) {
      const G = this.game;
      if (this.shield > 0 && !(o.el === 'vide' || o.heavy)) { if (!this.shT || G.time - this.shT > 0.6) { this.shT = G.time; G.pop(this.chest, 'BOUCLIER', '#9fb0ff'); } return false; }
      if (this.def.weakAfterStagger && this.state !== 'stagger' && o.el !== 'vide') dmg *= 0.25;
      if (this.def.absorb && o.el && o.el === this.absorbEl) { this.hp = Math.min(this.maxHp, this.hp + dmg * 0.5); if (!this.abT || G.time - this.abT > 0.8) { this.abT = G.time; G.pop(this.chest, 'ABSORBÉ !', AW.hex(AW.ELEMENTS[o.el].color)); } return false; }
      if (this.state === 'stagger') dmg *= 1.5;
      return { dmg };
    }
    pickMove(d) {
      const ph = this.phase; const moves = ph.moves;
      const m = moves[Math.floor(Math.random() * moves.length)];
      this.cool = rnd(1.4, 2.4) / (ph.speed || 1);
      this.startMove(m);
    }
    startMove(m) {
      const G = this.game, P = G.player; this.move = m; this.setState('bmove'); this.mt = 0; this.mdata = {};
      const tel = (c, r, t) => AW.powers.telegraph(c, r, t);
      switch (m) {
        case 'slam': this.mdata.c = P.pos.clone(); this.mdata.r = 3 * this.scale; tel(this.mdata.c, this.mdata.r, 1); this.mdata.wind = 1; break;
        case 'missiles': this.mdata.pts = []; for (let i = 0; i < 6; i++) { const c = P.pos.clone().add(V(rnd(-7, 7), 0, rnd(-7, 7))); c.y = AW.world.groundAt(c.x, c.z); tel(c, 3, 1.2); this.mdata.pts.push(c); } this.mdata.wind = 1.2; break;
        case 'charge': this.mdata.dir = V().subVectors(P.pos, this.pos).setY(0).normalize(); AW.powers.telegraphLine(this.pos.clone(), this.mdata.dir, 30, 2.5 * this.scale, 0.8); this.mdata.wind = 0.8; break;
        case 'shockring': this.mdata.wind = 0.9; tel(this.pos.clone(), 3 * this.scale, 0.9); break;
        case 'combo': case 'dashstrike': this.mdata.wind = m === 'dashstrike' ? 0.5 : 0.35; break;
        case 'volley': case 'chainbolt': this.mdata.wind = 0.6; break;
        case 'steal': this.mdata.wind = 0.8; break;
        case 'sweep': this.mdata.wind = 0.8; tel(this.pos.clone(), 5 * this.scale, 0.8); break;
        case 'rockrain': this.mdata.pts = []; for (let i = 0; i < 10; i++) { const c = P.pos.clone().add(V(rnd(-12, 12), 0, rnd(-12, 12))); c.y = AW.world.groundAt(c.x, c.z); tel(c, 2.6, 1.3 + i * 0.1); this.mdata.pts.push(c); } this.mdata.wind = 1.3; break;
        case 'roots': this.mdata.c = P.pos.clone(); tel(this.mdata.c, 3.5, 0.9); this.mdata.wind = 0.9; break;
        case 'summon': this.mdata.wind = 1; break;
        case 'teleport': case 'blink': this.mdata.wind = 0.25; break;
        case 'beam': this.mdata.dir = V().subVectors(P.chest, this.chest).normalize(); AW.powers.telegraphLine(this.pos.clone(), V(this.mdata.dir.x, 0, this.mdata.dir.z).normalize(), 60, 2.2, 1.1); this.mdata.wind = 1.1; break;
        case 'shield': this.mdata.wind = 0.5; break;
        case 'gravflip': this.mdata.wind = 0.7; break;
      }
    }
    bossState(dt) {
      if (this.state !== 'bmove') return null;
      const G = this.game, P = G.player, m = this.move, D = this.mdata; this.mt += dt;
      const sp = this.phase.speed || 1;
      const face = () => { this.yaw = AW.lerpAng(this.yaw, Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z), AW.damp(10, dt)); };
      const done = () => this.setState('idle');
      const fired = D.fired;
      if (this.mt < D.wind / sp) { face(); this.vel.multiplyScalar(0.85); if (Math.random() < 0.6) AW.fx.emit({ pos: this.chest, color: 0xff3050, count: 2, speed: 3, size: [0.4, 0.8], life: [0.15, 0.3], spread: this.scale }); return [m === 'slam' || m === 'shockring' ? AW.POSES.heavyWind : AW.POSES.windup, 10]; }
      switch (m) {
        case 'slam':
          if (!fired) { D.fired = 1; this.pos.lerp(V(D.c.x, this.pos.y, D.c.z), 0.6); AW.fx.explode(D.c.clone().setY(D.c.y + 1), 0xff6030, 4, D.c.y); AW.fx.crater(D.c.x, D.c.y, D.c.z, D.r); AW.audio.boom(2); G.shake(0.7); if (P.pos.distanceTo(D.c) < D.r && P.pos.y - D.c.y < 2.5) P.hurt(this, this.atk * 2, { kind: 'melee', heavy: true, knock: V().subVectors(P.pos, D.c).setY(0).normalize().multiplyScalar(18).setY(8) }); }
          if (this.mt > D.wind / sp + 0.6) done(); return [AW.POSES.smash, 20];
        case 'missiles':
          if (!fired) { D.fired = 1; D.pts.forEach((c, i) => setTimeout(() => { if (!this.alive) return; AW.fx.explode(c.clone().setY(c.y + 1), 0xff8030, 2.5, c.y); AW.audio.boom(1); if (P.pos.distanceTo(c) < 3 && P.pos.y - c.y < 3) P.hurt(this, this.atk * 1.2, { kind: 'power', heavy: true, knock: V(0, 10, 0) }); }, i * 90)); }
          if (this.mt > D.wind / sp + 0.7) done(); return [AW.POSES.castUp, 12];
        case 'charge':
          if (!fired) { D.fired = 1; D.hit = false; }
          this.vel.copy(D.dir).multiplyScalar(40 * sp);
          if (!D.hit && P.pos.distanceTo(this.pos) < 2.5 * this.scale) { D.hit = true; P.hurt(this, this.atk * 1.8, { kind: 'melee', heavy: true, knock: D.dir.clone().multiplyScalar(22).setY(8) }); }
          if (Math.random() < 0.6) AW.fx.emit({ dust: true, pos: this.pos.clone().add(V(0, 0.5, 0)), color: AW.world.dustColor, count: 2, speed: 3, size: [1, 2], size1: 3, life: [0.4, 0.8], alpha: 0.5 });
          if (this.mt > D.wind / sp + 0.8) { this.vel.multiplyScalar(0.2); done(); } return [AW.POSES.flyFast, 14];
        case 'shockring':
          if (!fired) { D.fired = 1; D.r = 1; AW.audio.boom(2); G.shake(0.5); }
          D.r += 26 * dt; AW.fx.ring(this.pos.clone().setY(this.pos.y + 0.3), 0xff4060, D.r, D.r + 0.5, 0.06, { ground: true });
          { const pd = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z); if (!D.hit && Math.abs(pd - D.r) < 1.2 && P.grounded) { D.hit = true; P.hurt(this, this.atk * 1.3, { kind: 'power', heavy: true, knock: V().subVectors(P.pos, this.pos).setY(0).normalize().multiplyScalar(14).setY(10) }); } }
          if (D.r > 30) done(); return [AW.POSES.smash, 14];
        case 'combo': case 'dashstrike':
          if (!fired) { D.fired = 1; if (m === 'dashstrike') { const b = P.facing().multiplyScalar(-2.5); this.pos.set(P.pos.x + b.x, P.pos.y, P.pos.z + b.z); AW.audio.blink(); AW.fx.emit({ pos: this.chest, color: 0xffffff, count: 12, speed: 5, size: [0.3, 0.6], life: [0.15, 0.3] }); } D.n = 0; D.t = 0; }
          face(); D.t -= dt;
          if (D.t <= 0 && D.n < 4) { D.t = 0.22 / sp; D.n++; this.vel.addScaledVector(this.facing(), 6); this.attackHit(2.8, D.n === 4 ? 1.6 : 0.8, { heavy: D.n === 4 }); AW.audio.whoosh(); }
          if (D.n >= 4 && D.t < -0.3) done(); return [[AW.POSES.jabR, AW.POSES.jabL, AW.POSES.kick, AW.POSES.upper][Math.max(0, D.n - 1)], 30];
        case 'volley': case 'chainbolt':
          if (!fired) { D.fired = 1; const n = m === 'volley' ? 5 : 3; for (let i = 0; i < n; i++) setTimeout(() => { if (!this.alive || this.frozen) return; const dir = P.chest.sub(this.chest).add(V(rnd(-2, 2), rnd(-1, 1), rnd(-2, 2))); this.shoot(dir, { mult: 0.9, color: m === 'chainbolt' ? 0x80c0ff : this.def.mirror ? AW.ELEMENTS[AW.save.element].color : 0xb060ff, speed: m === 'chainbolt' ? 70 : 34, size: 0.45, homing: 1.2 }); AW.audio.blast(); }, i * 150 / sp); }
          if (this.mt > D.wind / sp + 0.9) done(); return [AW.POSES.cast1, 20];
        case 'steal':
          if (!fired) { D.fired = 1; const el = AW.save.element; G.sealElement(el, 8); AW.powers.bolt(this.chest, P.chest, 0xc0c0c0, 1); G.pop(P.chest, 'ÉLÉMENT VOLÉ : ' + AW.ELEMENTS[el].name.toUpperCase(), '#c0c0c0'); this.stolen = el; }
          if (this.mt > D.wind / sp + 0.6) done(); return [AW.POSES.point || AW.POSES.cast1, 14];
        case 'sweep':
          if (!fired) { D.fired = 1; AW.fx.ring(this.pos.clone().setY(this.pos.y + 0.8), 0xff5030, 1, 5 * this.scale, 0.3, { ground: true }); AW.audio.whoosh(); if (P.pos.distanceTo(this.pos) < 5 * this.scale && P.pos.y - this.pos.y < 2) P.hurt(this, this.atk * 1.5, { kind: 'melee', heavy: true, knock: V().subVectors(P.pos, this.pos).setY(0).normalize().multiplyScalar(18).setY(6) }); }
          if (this.mt > D.wind / sp + 0.5) done(); return [AW.POSES.kick, 20];
        case 'rockrain':
          if (!fired) { D.fired = 1; D.pts.forEach((c, i) => setTimeout(() => { if (!this.alive) return; AW.fx.rocks(c.clone().setY(c.y + 8), AW.world.rockColor, 3, 4); AW.fx.explode(c.clone().setY(c.y + 0.8), 0xa08060, 2, c.y); AW.audio.rumble(); if (P.pos.distanceTo(c) < 2.6 && P.pos.y - c.y < 3) P.hurt(this, this.atk * 1.1, { kind: 'power', heavy: true }); }, i * 100)); }
          if (this.mt > D.wind / sp + 1.2) done(); return [AW.POSES.castUp, 12];
        case 'roots':
          if (!fired) { D.fired = 1; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; AW.fx.rocks(D.c.clone().add(V(Math.cos(a) * 2, 0.2, Math.sin(a) * 2)), 0x3a2a1a, 2, 10); } AW.audio.rumble(); if (P.pos.distanceTo(D.c) < 3.5) { P.hurt(this, this.atk, { kind: 'power' }); P.status.stun = 1.2; G.pop(P.chest, 'ENRACINÉ', '#60ff90'); } }
          if (this.mt > D.wind / sp + 0.5) done(); return [AW.POSES.castUp, 12];
        case 'summon':
          if (!fired) { D.fired = 1; const pool = AW.REGIONS[AW.world.id].enemies.length ? AW.REGIONS[AW.world.id].enemies : ['ombre']; for (let i = 0; i < 2; i++) { const e = G.spawnEnemy(pool[Math.floor(Math.random() * pool.length)], this.pos.clone().add(V(rnd(-8, 8), 0, rnd(-8, 8)))); if (e) e.summoned = true; } AW.fx.ring(this.chest, 0xff3050, 1, 8, 0.4); }
          if (this.mt > D.wind / sp + 0.5) done(); return [AW.POSES.castUp, 12];
        case 'teleport': case 'blink':
          if (!fired) { D.fired = 1; AW.fx.emit({ pos: this.chest, color: 0xffffff, count: 16, speed: 5, size: [0.4, 0.8], life: [0.2, 0.4] }); const a = Math.random() * 6.28, r = m === 'blink' ? 5 : 12; this.pos.set(P.pos.x + Math.cos(a) * r, this.pos.y, P.pos.z + Math.sin(a) * r); AW.audio.blink(); this.cool *= 0.4; }
          done(); return [AW.POSES.idle, 12];
        case 'beam':
          if (!fired) { D.fired = 1; AW.powers.beam(this, this.chest, D.dir, { dmg: this.atk * 0.12, len: 60, w: 1.2, dur: 1.2, color: this.def.mirror ? AW.ELEMENTS.foudre.color : 0xff3060, enemy: true }); }
          if (this.mt > D.wind / sp + 1.3) done(); return [AW.POSES.beamFire, 20];
        case 'shield':
          if (!fired) { D.fired = 1; this.shield = 5; G.pop(this.chest, 'BOUCLIER : ATTAQUES LOURDES OU VIDE', '#9fb0ff'); }
          done(); return [AW.POSES.block, 12];
        case 'gravflip':
          if (!fired) { D.fired = 1; G.gravFlip(3); }
          if (this.mt > D.wind / sp + 0.4) done(); return [AW.POSES.castUp, 12];
      }
      done(); return null;
    }
    update(dt) {
      if (this.shield > 0) { this.shield -= dt; if (Math.random() < 0.3) AW.fx.ring(this.chest, 0x9fb0ff, 1.5 * this.scale, 2 * this.scale, 0.15); }
      if (this.def.absorb && this.alive) { this.absT = (this.absT || 0) - dt; if (this.absT <= 0) { this.absT = 8; const els = AW.elementsUnlocked(); this.absorbEl = els[Math.floor(Math.random() * els.length)]; if (this.absorbEl) { this.game.pop(this.chest, 'ABSORBE : ' + AW.ELEMENTS[this.absorbEl].name.toUpperCase(), AW.hex(AW.ELEMENTS[this.absorbEl].color)); this.aura.material.uniforms.color.value.set(AW.ELEMENTS[this.absorbEl].color); } } }
      // phases
      const next = this.def.phases[this.phaseI + 1];
      if (next && this.alive && this.hp < this.maxHp * next.at && !this.game.cine) { this.phaseI++; this.game.bossPhase(this, next); }
      super.update(dt);
      this.aura.visible = this.alive; const U = this.aura.material.uniforms; U.time.value = this.game.time; U.intensity.value = 0.3 + this.phaseI * 0.15; U.power.value = U.intensity.value;
    }
  }
  AW.Boss = Boss;
})();
