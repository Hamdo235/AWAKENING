// AWAKENING — moteur : boucle, caméra, régions, missions, monde ouvert, événements de combat, cinématiques, modes
(function () {
  const T = THREE, V = AW.V, rnd = AW.rnd, $ = AW.$;
  const QUAL = [{ pr: 0.7, parts: 0 }, { pr: 1.1, parts: 1 }, { pr: 1.6, parts: 2 }, { pr: 2.2, parts: 2 }];

  class Game {
    constructor(canvas) {
      const q = AW.settings.quality;
      this.renderer = new T.WebGLRenderer({ canvas, antialias: q >= 3, powerPreference: 'high-performance' });
      this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(65, 1, 0.1, 2000); AW.camera = this.camera;
      AW.fx = new AW.FX(this.scene, QUAL[q].parts); AW.world = new AW.World(this.scene); AW.game = this;
      this.time = 0; this.slowT = 0; this.slowS = 1; this.hitstopT = 0; this.shakeA = 0; this.timeSlow = 0; this.gravFlipT = 0; this.sealed = {};
      this.enemies = []; this.player = null; this.mode = 'menu'; this.cine = null; this.menuOpen = false;
      this.cam = { yaw: 0, pitch: 0.25, dist: 6.5, idleT: 0, pos: V(0, 5, 10), look: V() };
      this.dynPR = 1; this.frameAvg = 16; this.tokens = new Set();
      this.dmgLayer = $('dmgLayer'); this.pool = [];
      this.resize(); window.addEventListener('resize', () => this.resize());
    }
    resize() {
      const w = window.innerWidth, h = window.innerHeight, q = QUAL[AW.settings.quality];
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr) * this.dynPR); this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h; this.camera.fov = w < h ? 80 : 65; this.camera.updateProjectionMatrix();
      AW.fx.setScale(h * this.renderer.getPixelRatio());
    }
    adapt(rdt) {
      this.frameAvg += (rdt * 1000 - this.frameAvg) * 0.05; this.adT = (this.adT || 0) + rdt; if (this.adT < 1.5) return; this.adT = 0;
      if (this.frameAvg > 24 && this.dynPR > 0.5) { this.dynPR -= 0.1; this.resize(); } else if (this.frameAvg < 15 && this.dynPR < 1) { this.dynPR = Math.min(1, this.dynPR + 0.05); this.resize(); }
    }

    // ---------- régions ----------
    loadRegion(id, at) {
      this.clearActors();
      AW.world.build(id); this.region = id;
      if (!AW.save.regionsSeen.includes(id) && id !== 'arene') AW.save.regionsSeen.push(id);
      if (!this.player) this.player = new AW.Player(this); else { this.scene.add(this.player.root); this.scene.add(this.player.shadow); }
      const p = this.player; p.pos.copy(at || AW.world.spawnPoint); p.pos.y = AW.world.groundAt(p.pos.x, p.pos.z) + 0.2; p.vel.set(0, 0, 0); p.setState('idle'); p.alive = true; p.dead = false;
      this.cam.yaw = Math.atan2(-p.pos.x, -p.pos.z); this.cam.pos.copy(p.pos).add(V(0, 4, 8));
      this.camps = []; this.missionObjs = []; this.rings = null; this.encounter = null;
      if (this.mode === 'story' || this.mode === 'explore') this.setupCamps(id);
      AW.audio.music(['vide', 'faille'].includes(id) ? 'boss' : 'menu');
      this.showRegionName(id);
      this.prepareMission();
    }
    clearActors() {
      this.enemies.forEach(e => e.destroy()); this.enemies = []; this.tokens.clear();
      if (AW.powers) AW.powers.clear(); if (AW.fx) AW.fx.clear();
      this.boss = null; this.timeStop = null; this.timeSlow = 0; this.gravFlipT = 0; this.sealed = {}; document.body.classList.remove('timestop');
      if (this.portalMark) { this.scene.remove(this.portalMark.mesh); this.portalMark = null; }
      if (this.player) { this.scene.remove(this.player.root); this.scene.remove(this.player.shadow); }
    }
    showRegionName(id) { const R = AW.REGIONS[id]; const el = $('regionCard'); el.querySelector('b').textContent = R.name.toUpperCase(); el.querySelector('small').textContent = R.sub; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
    setupCamps(id) {
      const R = AW.REGIONS[id]; if (!R.enemies.length) return;
      const r = (s) => { let x = s; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; };
      const rr = r(77 + AW.REGION_ORDER.indexOf(id));
      for (let i = 0; i < 6; i++) { const a = rr() * 6.28, d = 35 + rr() * 70; const pos = V(Math.cos(a) * d, 0, Math.sin(a) * d); this.camps.push({ pos, types: [0, 1, 2].slice(0, 2 + Math.floor(rr() * 2)).map(() => R.enemies[Math.floor(rr() * R.enemies.length)]), active: false, clearedT: -999 }); }
    }
    spawnEnemy(type, pos, lvl) {
      if (this.enemies.filter(e => e.alive).length > 14) return null;
      const def = AW.ENEMIES[type] || AW.BOSSES[type]; if (!def) return null;
      const e = def.boss ? new AW.Boss(this, def, lvl || this.level()) : new AW.Enemy(this, def, lvl || this.level());
      e.pos.copy(pos); e.pos.y = AW.world.groundAt(pos.x, pos.z) + (e.fly ? 4 : 0.1); e.yaw = Math.random() * 6;
      this.enemies.push(e); return e;
    }
    level() { const R = AW.REGIONS[this.region]; return Math.max(R.level, this.mode === 'story' || this.mode === 'explore' ? R.level : AW.save.level); }
    requestToken(e) { const P = this.player; if (this.tokens.has(e)) return true; [...this.tokens].forEach(t => { if (!t.alive || t.dist(P) > 20) this.tokens.delete(t); }); if (this.tokens.size < 2) { this.tokens.add(e); return true; } return false; }
    releaseToken(e) { this.tokens.delete(e); }

    // ---------- missions ----------
    currentMission() {
      const s = AW.save; const ch = AW.CHAPTERS[s.chapter]; if (!ch) return null;
      const m = ch.missions[s.mission]; if (!m) return null; return Object.assign({ ci: s.chapter, mi: s.mission, region: ch.region, main: true }, m);
    }
    sideMissions() { const list = AW.SIDE[this.region] || []; return list.filter(m => !AW.save.sideDone.includes(m.id)).map(m => Object.assign({ side: true, region: this.region }, m)); }
    prepareMission() {
      this.markers = [];
      if (this.mode !== 'story' && this.mode !== 'explore') return;
      const m = this.mode === 'story' ? this.currentMission() : null;
      if (m && m.region === this.region) this.markers.push(this.markerFor(m));
      this.sideMissions().forEach((sm, i) => { if (!sm.at && sm.type !== 'collect' && sm.type !== 'trial') return; const at = sm.at ? V(...sm.at) : V(Math.cos(i * 2 + 1) * 50, 0, Math.sin(i * 2 + 1) * 50); this.markers.push(this.markerFor(sm, at)); });
      this.updateObjective();
    }
    markerFor(m, at) {
      const pos = at || (m.at ? V(...m.at) : V(Math.sin(m.mi * 2.3 || 1) * 40, 0, Math.cos(m.mi * 2.3 || 1) * 40)); pos.y = AW.world.groundAt(pos.x, pos.z);
      const col = m.side ? 0x40ffe0 : 0xffd040;
      const beam = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 80, 10, 1, true), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      beam.position.copy(pos).setY(pos.y + 40); AW.world.group.add(beam);
      return { m, pos, mesh: beam };
    }
    updateObjective() {
      const el = $('objective'); const E = this.encounter; let txt = '';
      if (E) { const m = E.m; txt = m.obj || m.title; if (m.type === 'collect') txt += ` (${E.got}/${m.count})`; if (m.type === 'fight' && E.waves) txt += ` · vague ${E.wave + 1}/${E.waves.length}`; if (m.type === 'trial') txt += ` (${E.ringI}/${E.rings.length})`; }
      else if (this.mode === 'story') { const m = this.currentMission(); if (!m) txt = 'Histoire terminée · Explore librement'; else if (m.region !== this.region) txt = `Rejoins ${AW.REGIONS[m.region].name} (CARTE)`; else txt = `${m.title} · suis la colonne dorée`; }
      else if (this.mode === 'explore') txt = 'Exploration libre';
      el.textContent = txt; el.hidden = !txt;
    }
    startMission(mk) {
      const m = mk.m; this.markers = this.markers.filter(x => x !== mk); AW.world.group.remove(mk.mesh);
      const go = () => this.beginEncounter(m, mk.pos);
      if (m.pre) AW.ui.dialog(m.pre, go); else go();
    }
    beginEncounter(m, pos) {
      const E = this.encounter = { m, pos: pos.clone(), wave: -1, got: 0, ringI: 0 };
      if (m.type === 'goto') return this.completeMission();
      if (m.type === 'fight') { E.waves = m.waves; this.nextWave(); }
      if (m.type === 'boss') { const b = this.spawnEnemy(m.boss, pos.clone().add(V(0, 0, -10)), AW.REGIONS[this.region].level); this.boss = b; b.mission = true; this.bossIntro(b); }
      if (m.type === 'collect') { E.objs = AW.world.missionObjects(m.item, m.count, m.id.length * 31); E.guard = m.guard; }
      if (m.type === 'trial') { E.rings = AW.world.rings(m.rings, m.id.length * 17, ['temple', 'montagnes'].includes(this.region) ? 'float' : 'free'); E.ringI = 0; this.toast('Traverse les anneaux dorés'); }
      this.updateObjective(); AW.audio.music(m.type === 'boss' ? 'boss' : 'battle');
    }
    nextWave() {
      const E = this.encounter; E.wave++;
      if (E.wave >= E.waves.length) return this.completeMission();
      if (E.m.awakenWave === E.wave && AW.save.stage < (E.m.awaken || 0)) this.stageUp(E.m.awaken, null);
      E.waves[E.wave].forEach((t, i) => { const a = i / E.waves[E.wave].length * 6.28 + rnd(-0.3, 0.3); this.spawnEnemy(t, E.pos.clone().add(V(Math.cos(a) * 14, 0, Math.sin(a) * 14))); });
      this.banner(`VAGUE ${E.wave + 1}`, 'wave'); this.updateObjective();
    }
    completeMission() {
      const E = this.encounter, m = E ? E.m : null; this.encounter = null;
      if (!m) return;
      if (E.objs) E.objs.forEach(o => AW.world.group.remove(o.mesh));
      if (E.rings) E.rings.forEach(o => AW.world.group.remove(o.mesh));
      const finish = () => {
        const s = AW.save;
        if (m.side) { s.sideDone.push(m.id); if (m.reward) { if (m.reward.sp) s.sp += m.reward.sp; if (m.reward.item) this.giveItem(m.reward.item); } this.gainXp(120 + AW.REGIONS[this.region].level * 30); this.banner('MISSION SECONDAIRE ACCOMPLIE', 'win'); }
        else {
          s.done.push(m.id); this.gainXp(150 + AW.REGIONS[this.region].level * 40); s.sp += 1;
          if (m.awaken && s.stage < m.awaken) this.stageUp(m.awaken, null);
          s.mission++; if (!AW.CHAPTERS[s.chapter].missions[s.mission]) { s.chapter++; s.mission = 0; if (AW.CHAPTERS[s.chapter]) this.banner(`CHAPITRE ${s.chapter + 1} · ${AW.CHAPTERS[s.chapter].title.toUpperCase()}`, 'chapter'); }
          if (m.final) { this.achieve('story'); setTimeout(() => AW.ui.credits(), 1500); }
          else this.banner('MISSION ACCOMPLIE', 'win');
        }
        AW.writeSave(); AW.audio.music('menu'); this.prepareMission();
      };
      if (m.post) setTimeout(() => AW.ui.dialog(m.post, finish), 1200); else finish();
    }

    // ---------- événements de combat ----------
    onDealt(p, e, dmg, o) {
      p.awaken = Math.min(100, p.awaken + (o.kind === 'melee' ? 1.4 : 0.6) * p.S.awaken * (p.awakenT > 0 ? 0 : 1));
      this.combo = (this.combo || 0) + 1; this.comboT = 2.5; this.maxCombo = Math.max(this.maxCombo || 0, this.combo);
    }
    onPlayerHurt(dmg) { const p = this.player; p.awaken = Math.min(100, p.awaken + 2); this.combo = 0; }
    onStagger(e) { this.pop(e.chest.add(V(0, 1.4 * e.scale, 0)), e.boss ? 'POSTURE BRISÉE ! EXÉCUTION' : 'BRISÉ !', '#ffd040', 1.3); AW.audio.guard(); }
    perfectDodge(src) {
      const p = this.player; if (this.timeSlow > 0.5) return;
      this.timeSlow = 1.6 + ((AW.save.upgrades.temps || []).includes('passive') ? 1.2 : 0); this.banner('ESQUIVE PARFAITE', 'power'); AW.audio.perfect(); p.counter = 1; p.awaken = Math.min(100, p.awaken + 6);
      AW.save.records.perfect = (AW.save.records.perfect || 0) + 1; if (AW.save.records.perfect >= 10) this.achieve('perfect10');
      AW.fx.ring(p.chest, 0x9fe8ff, 0.5, 5, 0.4);
    }
    parry(src) {
      const p = this.player; this.pop(p.chest, 'PARADE !', '#7fe0ff', 1.3); AW.audio.perfect(); this.slow(0.4, 0.3); p.counter = 1; p.setState('idle');
      if (src && src.alive && !src.isPlayer) { src.posture += src.maxPosture * 0.5; src.setState('hit'); src.hitT = 0.8; if (src.posture >= src.maxPosture) { src.posture = 0; src.setState('stagger'); src.staggerT = src.boss ? 4 : 2.2; this.onStagger(src); } }
      AW.fx.emit({ pos: p.chest, color: 0x7fe0ff, count: 20, speed: 8, size: [0.3, 0.8], life: [0.2, 0.4] });
    }
    onDeath(e, src) {
      if (e.isPlayer) { this.playerDown(); return; }
      this.releaseToken(e);
      if (!e.summoned) this.gainXp(e.def.xp * (1 + (e.lvl - 1) * 0.25));
      if (Math.random() < 0.35 && !e.def.boss) this.dropOrb(e.pos.clone(), Math.random() < 0.5 ? 'hp' : 'en');
      if (e.boss) {
        AW.save.bosses.includes(e.def.id) || AW.save.bosses.push(e.def.id);
        if (e.def.drop) this.giveItem(e.def.drop);
        this.slow(1.6, 0.2); this.flash(0.6); this.bossBar(null);
        this.enemies.forEach(x => { if (x !== e && x.alive && x.summoned) x.die(null); });
        if (this.onBossDefeat) this.onBossDefeat(e);
        else if (this.encounter && this.encounter.m.type === 'boss') setTimeout(() => this.completeMission(), 1800);
      }
      const E = this.encounter;
      if (E && E.m.type === 'fight' && this.enemies.every(x => !x.alive || x.summoned)) setTimeout(() => { if (this.encounter === E) this.nextWave(); }, 1200);
      if (this.modeHooks && this.modeHooks.onKill) this.modeHooks.onKill(e);
    }
    playerDown() {
      const p = this.player; this.slow(1.2, 0.3); this.banner('K.O.', 'ko');
      setTimeout(() => AW.ui.defeat(), 1800);
    }
    revive() {
      const p = this.player; p.alive = true; p.dead = false; p.hp = p.maxHp; p.en = p.maxEn; p.setState('idle'); p.invuln = 2;
      if (this.encounter && this.encounter.m.type === 'boss' && this.boss) { this.boss.hp = this.boss.maxHp; this.boss.phaseI = 0; }
      if (this.modeHooks && this.modeHooks.onRevive) this.modeHooks.onRevive();
    }
    gainXp(n) {
      const s = AW.save; s.xp += Math.round(n);
      while (s.xp >= AW.xpNeed(s.level)) { s.xp -= AW.xpNeed(s.level); s.level++; s.sp += 1; s.points = (s.points || 0) + 3; this.banner(`NIVEAU ${s.level} !`, 'level'); AW.audio.levelUp(); if (this.player) { this.player.refreshStats(); this.player.hp = this.player.maxHp; } }
    }
    giveItem(id) { const s = AW.save; if (!s.inventory.includes(id)) { s.inventory.push(id); this.toast('Objet obtenu : ' + AW.IT[id].name); } }
    dropOrb(pos, kind) {
      const m = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), new T.MeshBasicMaterial({ color: kind === 'hp' ? 0x60ff80 : 0x40c8ff })); m.position.copy(pos).setY(pos.y + 0.8); AW.world.group.add(m);
      AW.world.pickups.push({ kind: 'orb', orb: kind, mesh: m, pos: m.position });
    }
    sealElement(el, t) { this.sealed[el] = t; this.banner(`${AW.ELEMENTS[el].name.toUpperCase()} SCELLÉ`, 'ko'); }
    gravFlip(t) { this.gravFlipT = t; this.banner('GRAVITÉ INVERSÉE', 'ko'); }
    startTimeStop(by, dur) {
      this.timeStop = { by, t: 0, dur, stored: by.isPlayer ? [] : null }; document.body.classList.add('timestop');
      this.banner('LE TEMPS S\'ARRÊTE', 'power'); AW.audio.timeStop(true); AW.fx.sphere(by.chest, 0xffffff, 0.5, 50, 0.6, 0.5);
    }
    endTimeStop() {
      const ts = this.timeStop; this.timeStop = null; document.body.classList.remove('timestop'); AW.audio.timeStop(false); this.flash(0.4);
      if (ts && ts.stored) { const n = ts.stored.length; ts.stored.forEach(([e, src, dmg, o]) => { if (e.alive) e.hurt(src, dmg * 1.5, Object.assign({}, o, { heavy: true })); }); if (n) this.banner(`${n} COUPS LIBÉRÉS`, 'power'); }
    }
    setElement(el) {
      if (!AW.elementsUnlocked().includes(el)) { this.toast('Élément pas encore éveillé'); return; }
      AW.save.element = el; if (this.player) this.player.applyLook(); AW.audio.ui(); this.pop(this.player.chest.add(V(0, 0.6, 0)), AW.ELEMENTS[el].name.toUpperCase(), AW.hex(AW.ELEMENTS[el].color));
    }
    stageUp(n, lines) {
      const go = () => {
        const s = AW.save; const prev = s.stage; s.stage = Math.max(s.stage, n);
        for (let k = prev + 1; k <= s.stage; k++) AW.STAGES[k].unlock.forEach(el => { const first = AW.ABILITIES.find(a => a.el === el); if (first && !s.unlocked.includes(first.id)) { s.unlocked.push(first.id); s.loadout[el] = [first.id]; } if (!s.element || s.stage === 1) s.element = el; });
        s.element = AW.STAGES[s.stage].unlock[0] || s.element;
        this.awakenCine(this.player, true); this.player.applyLook(); AW.writeSave();
        const st = AW.STAGES[s.stage]; setTimeout(() => this.banner(st.name.toUpperCase(), 'chapter'), 600);
        const mv = { double: 'Double saut', dodge: 'Esquive', airdash: 'Ruée aérienne (ESQUIVE en l\'air)', superspeed: 'Super-vitesse (sprint)', glide: 'Lévitation (maintiens SAUT en tombant)', walljump: 'Rebond mural', blinkdash: 'Esquive-téléportation', flight: 'Vol libre (maintiens SAUT)' };
        setTimeout(() => this.toast('Nouveau : ' + st.move.map(m => mv[m]).join(' · ') + ' · ' + st.unlock.map(e => AW.ELEMENTS[e].name).join(', ')), 2000);
        if (s.stage >= 5) this.achieve('stage5');
      };
      if (lines) { this.enemies.forEach(e => e.frozenCine = true); AW.ui.dialog(lines, go); } else go();
    }
    achieve(id) {
      const s = AW.save; if (s.ach.includes(id)) return; s.ach.push(id); s.sp += 1;
      const A = AW.ACHIEVEMENTS.find(a => a[0] === id); if (!A) return;
      const el = $('achPop'); el.innerHTML = `<small>SUCCÈS · +1 POINT DE COMPÉTENCE</small><b>${A[1]}</b>`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); AW.audio.levelUp();
    }

    // ---------- cinématiques ----------
    bossIntro(b) {
      this.cine = { kind: 'intro', t: 0, dur: 2.8, f: b }; this.bossBar(b);
      const c = $('nameCard'); c.querySelector('b').textContent = b.def.name.toUpperCase(); c.querySelector('small').textContent = b.def.title; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
      AW.audio.sting(1); AW.audio.music('boss');
    }
    bossPhase(b, ph) {
      this.cine = { kind: 'phase', t: 0, dur: 1.8, f: b };
      if (ph.line) this.say(b.def.name, ph.line);
      this.banner(`PHASE ${b.phaseI + 1}`, 'ko'); AW.fx.ring(b.chest, 0xff3050, 1, 14, 0.5); AW.audio.boom(3); this.flash(0.5);
      if (ph.fog) { this.scene.fog.near = 10; this.scene.fog.far = 70; }
      if (ph.shield) b.shield = 6;
      b.aura.material.uniforms.color.value.set(0xff1030);
      AW.audio.setIntensity(Math.min(2, b.phaseI));
      if (this.encounter && this.encounter.m.awakenEvent) { const ev = this.encounter.m.awakenEvent; if (AW.save.stage < ev.stage && b.hp < b.maxHp * ev.at + 1) setTimeout(() => this.stageUp(ev.stage, ev.lines), 1900); }
    }
    awakenCine(p, big) {
      this.cine = { kind: 'awaken', t: 0, dur: big ? 2.4 : 1.2, f: p, big };
      AW.audio.transform(); AW.audio.sting(AW.save.stage * 2);
      const c = p.chest, col = AW.STAGES[AW.save.stage].aura;
      setTimeout(() => { AW.fx.ring(V(p.pos.x, p.pos.y + 0.2, p.pos.z), col, 1, big ? 24 : 12, 0.7, { ground: true }); AW.fx.sphere(c, col, 1, big ? 10 : 5, 0.5, 0.8); AW.fx.rocks(p.pos.clone().add(V(0, 0.3, 0)), AW.world.rockColor, 12, 18); this.flash(big ? 1 : 0.5); this.shake(1); this.enemies.forEach(e => { if (e.alive && e.dist(p) < 10) e.hurt(p, p.dmgBase * 2, { kind: 'power', heavy: true, knock: V().subVectors(e.pos, p.pos).setY(0).normalize().multiplyScalar(20) }); }); }, (big ? 1.5 : 0.7) * 1000);
      if (!big) this.banner('ÉVEIL !', 'power');
    }
    ultCine(p, name, col) {
      this.cine = { kind: 'ult', t: 0, dur: 1.3, f: p };
      const c = $('ultCard'); c.querySelector('b').textContent = name.toUpperCase(); c.querySelector('small').textContent = 'ATTAQUE ULTIME'; c.style.setProperty('--nc', AW.hex(col)); c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
      AW.audio.sting(8);
    }

    // ---------- effets d'écran / HUD ----------
    hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); }
    shake(a) { this.shakeA = Math.max(this.shakeA, a * (AW.settings.shake ? 1 : 0)); }
    slow(t, s) { this.slowT = t; this.slowS = s; }
    flash(a) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = a; requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = 0; }); }
    whiteout() { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = 1; setTimeout(() => { f.style.transition = 'opacity 1.3s'; f.style.opacity = 0; }, 400); }
    banner(txt, kind) { const b = $('banner'); b.textContent = txt; b.className = 'banner show ' + kind; clearTimeout(this.bT); this.bT = setTimeout(() => { b.className = 'banner ' + kind; }, 1700); }
    toast(txt) { const t = $('toast'); t.textContent = txt; t.classList.add('show'); clearTimeout(this.tT); this.tT = setTimeout(() => t.classList.remove('show'), 2200); }
    say(who, line) { const el = $('say'); el.innerHTML = `<b>${who}</b> ${line}`; el.classList.add('show'); clearTimeout(this.sT); this.sT = setTimeout(() => el.classList.remove('show'), 3400); }
    bossBar(b) { $('bossBar').hidden = !b; if (b) $('bossName').textContent = b.def.name.toUpperCase() + ' · ' + b.def.title; }
    dmgNum(pos, v, color, big) { this.pop(pos, AW.fmt(v), color, big ? 1.4 : 1); }
    pop(pos, txt, color, scale = 1) {
      let el = this.pool.find(e => !e._on);
      if (!el) { if (this.pool.length > 40) return; el = document.createElement('div'); el.className = 'dmg'; this.dmgLayer.appendChild(el); this.pool.push(el); }
      el._on = true; el._t = 0; el._p = pos.clone().add(V(rnd(-0.4, 0.4), rnd(0, 0.4), rnd(-0.4, 0.4))); el._s = scale; el.textContent = txt; el.style.color = color; el.style.display = 'block';
    }
    updatePops(dt) {
      const w = window.innerWidth, h = window.innerHeight, tv = V();
      this.pool.forEach(el => {
        if (!el._on) return; el._t += dt; if (el._t > 1) { el._on = false; el.style.display = 'none'; return; }
        el._p.y += dt; tv.copy(el._p).project(this.camera); if (tv.z > 1) { el.style.display = 'none'; return; }
        el.style.display = 'block'; const sc = el._s * (el._t < 0.1 ? 1.6 - el._t * 6 : 1);
        el.style.transform = `translate(${(tv.x * 0.5 + 0.5) * w}px,${(-tv.y * 0.5 + 0.5) * h}px) translate(-50%,-50%) scale(${sc})`; el.style.opacity = el._t > 0.7 ? (1 - el._t) / 0.3 : 1;
      });
    }
    updateHUD(rdt) {
      const p = this.player; if (!p) return;
      const H = this.H || (this.H = { hp: $('hpF'), hpL: $('hpL'), en: $('enF'), aw: $('awF'), awB: document.querySelector('[data-btn="awaken"]'), lvl: $('lvlTxt'), el: document.querySelector('[data-btn="element"]'), p: [1, 2, 3].map(i => document.querySelector(`[data-btn="p${i}"]`)), tP: $('tPanel'), tN: $('tName'), tH: $('tHp'), tPo: $('tPost'), bH: $('bossHp'), bP: $('bossPost'), combo: $('combo'), comboN: $('comboN'), ult: document.querySelector('[data-btn="ult"]') });
      p.hpShown += (p.hp - p.hpShown) * Math.min(1, rdt * 3);
      H.hp.style.width = Math.max(0, p.hp / p.maxHp * 100) + '%'; H.hpL.style.width = Math.max(0, p.hpShown / p.maxHp * 100) + '%'; H.en.style.width = (p.en / p.maxEn * 100) + '%';
      H.aw.style.width = (p.awakenT > 0 ? p.awakenT / 15 * 100 : p.awaken) + '%'; H.aw.classList.toggle('active', p.awakenT > 0);
      H.awB.classList.toggle('ready', p.awaken >= 100 && p.awakenT <= 0 && p.stage > 0); H.awB.classList.toggle('locked', p.stage === 0);
      H.ult.hidden = !(p.awakenT > 0 && p.ultReady);
      H.lvl.textContent = `NIV. ${AW.save.level} · ${AW.STAGES[p.stage].name.toUpperCase()}`;
      const el = AW.save.element, E = AW.ELEMENTS[el], unl = p.stage > 0;
      H.el.style.setProperty('--c', unl ? AW.hex(E.color) : '#555'); H.el.querySelector('span').textContent = unl ? E.icon : '·'; H.el.classList.toggle('sealed', !!this.sealed[el]);
      H.p.forEach((b, i) => {
        const id = (AW.save.loadout[el] || [])[i], ab = id && AW.AB[id];
        b.classList.toggle('empty', !ab || !unl); b.style.setProperty('--c', ab ? AW.hex(E.color) : '#555');
        const lbl = b.querySelector('span'); const t = ab ? ab.name : '—'; if (lbl.textContent !== t) lbl.textContent = t;
        const cd = ab ? Math.max(0, p.cds[id] || 0) : 0; b.style.setProperty('--cd', ab ? (cd / ab.cd * 360) + 'deg' : '0deg'); b.classList.toggle('dim', !!ab && (cd > 0 || p.en < ab.cost));
      });
      const t = p.target && p.target.alive && !p.target.boss ? p.target : null;
      H.tP.hidden = !t; if (t) { H.tN.textContent = `${t.name} · niv. ${t.lvl}`; H.tH.style.width = (t.hp / t.maxHp * 100) + '%'; H.tPo.style.width = (t.state === 'stagger' ? 100 : t.posture / t.maxPosture * 100) + '%'; H.tPo.classList.toggle('broken', t.state === 'stagger'); }
      const b = this.boss; if (b && b.alive) { b.hpShown += (b.hp - b.hpShown) * Math.min(1, rdt * 3); H.bH.style.width = (b.hp / b.maxHp * 100) + '%'; H.bP.style.width = (b.state === 'stagger' ? 100 : b.posture / b.maxPosture * 100) + '%'; H.bP.classList.toggle('broken', b.state === 'stagger'); }
      if (this.comboT > 0) { this.comboT -= rdt; if (this.comboT <= 0) this.combo = 0; }
      H.combo.classList.toggle('on', (this.combo || 0) >= 4); if (H.comboN._v !== this.combo) { H.comboN._v = this.combo; H.comboN.textContent = this.combo || 0; }
      this.drawMinimap();
    }
    drawMinimap() {
      const cv = $('minimap'); if (!cv || cv.hidden) return; const g = cv.getContext('2d'); const S = cv.width, p = this.player, sc = S / 120;
      g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, 6.28); g.clip(); g.fillStyle = 'rgba(6,8,16,0.65)'; g.fillRect(0, 0, S, S);
      g.translate(S / 2, S / 2); g.rotate(this.cam.yaw + Math.PI);
      const pt = (x, z) => [-(x - p.pos.x) * sc, (z - p.pos.z) * sc];
      g.fillStyle = 'rgba(160,170,200,0.25)'; AW.world.boxes.forEach(b => { if (b.top < 1.5 || Math.abs((b.x0 + b.x1) / 2 - p.pos.x) > 70 || Math.abs((b.z0 + b.z1) / 2 - p.pos.z) > 70) return; const [x, y] = pt(b.x1, b.z0); g.fillRect(x, y, (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc); });
      (this.markers || []).forEach(mk => { const [x, y] = pt(mk.pos.x, mk.pos.z); const d = Math.hypot(x, y), m = S / 2 - 6; const k = d > m ? m / d : 1; g.fillStyle = mk.m.side ? '#40ffe0' : '#ffd040'; g.beginPath(); g.arc(x * k, y * k, 4, 0, 6.28); g.fill(); });
      AW.world.portals.forEach(pp => { const [x, y] = pt(pp.pos.x, pp.pos.z); g.strokeStyle = '#c080ff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 4, 0, 6.28); g.stroke(); });
      this.enemies.forEach(e => { if (!e.alive) return; const [x, y] = pt(e.pos.x, e.pos.z); g.fillStyle = e.boss ? '#ff3050' : '#ff7070'; g.fillRect(x - 2, y - 2, e.boss ? 6 : 4, e.boss ? 6 : 4); });
      g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(S / 2, S / 2 - 6); g.lineTo(S / 2 - 4, S / 2 + 4); g.lineTo(S / 2 + 4, S / 2 + 4); g.fill();
    }

    // ---------- caméra ----------
    updateCamera(rdt) {
      const p = this.player; if (!p) return; const C = this.cam, I = AW.input, S = AW.settings;
      const look = I.takeLook();
      if (look.x || look.y) { C.yaw -= look.x * 0.006 * S.sens; C.pitch = AW.clamp(C.pitch + look.y * 0.005 * S.sens * (S.invertY ? -1 : 1), -0.6, 1.2); C.idleT = 0; } else C.idleT += rdt;
      const t = p.target && p.target.alive ? p.target : null;
      if (p.lockOn && t) { C.yaw = AW.lerpAng(C.yaw, Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z), AW.damp(5, rdt)); }
      else if (C.idleT > 1.2 && Math.hypot(p.vel.x, p.vel.z) > 4) C.yaw = AW.lerpAng(C.yaw, Math.atan2(p.vel.x, p.vel.z), AW.damp(1.2, rdt));
      let desired, lookAt;
      const cine = this.cine;
      if (cine && ['intro', 'ult', 'awaken', 'phase'].includes(cine.kind)) {
        const f = cine.f, c = f.chest, k = cine.t / cine.dur, a = f.yaw + 0.6 + k * 0.8 * (cine.kind === 'intro' ? -1 : 1), R = (cine.kind === 'intro' ? 4 + k * 6 : 2.6 + k * 2) * Math.max(1, f.scale * 0.8);
        desired = V(c.x + Math.sin(a) * R, c.y + 0.4 * f.scale - k * 0.3, c.z + Math.cos(a) * R); lookAt = c.clone().add(V(0, 0.2 * f.scale, 0));
        C.pos.lerp(desired, AW.damp(5, rdt));
      } else {
        const boss = this.boss && this.boss.alive ? this.boss : null;
        const dist = (S.camDist || 6.5) + (boss ? 3 : 0) + (p.sprinting && AW.hasMove('superspeed') ? 2 : 0);
        C.dist += (dist - C.dist) * AW.damp(3, rdt);
        const dir = V(-Math.sin(C.yaw) * Math.cos(C.pitch), Math.sin(C.pitch), -Math.cos(C.yaw) * Math.cos(C.pitch));
        lookAt = p.pos.clone().add(V(0, 1.5, 0)); if (t && p.lockOn) lookAt.lerp(t.chest, 0.3);
        const hitT = AW.world.raycast(lookAt, dir, C.dist);
        desired = lookAt.clone().addScaledVector(dir, Math.max(1.2, hitT - 0.3));
        const gy = AW.world.terrain(desired.x, desired.z); if (desired.y < gy + 0.4) desired.y = gy + 0.4;
        C.pos.lerp(desired, AW.damp(14, rdt));
      }
      C.look.lerp(lookAt, AW.damp(16, rdt));
      this.shakeA *= Math.exp(-rdt * 6); const sh = this.shakeA * 0.3;
      this.camera.position.copy(C.pos).add(V(rnd(-sh, sh), rnd(-sh, sh), rnd(-sh, sh))); this.camera.lookAt(C.look);
    }

    // ---------- boucle ----------
    findTarget() {
      const p = this.player; if (p.lockOn && p.target && p.target.alive && p.dist(p.target) < 45) return;
      const f = V(Math.sin(this.cam.yaw), 0, Math.cos(this.cam.yaw)); let best = null, bs = 1e9;
      this.enemies.forEach(e => { if (!e.alive) return; const d = e.dist(p); if (d > 35) return; const dir = V().subVectors(e.pos, p.pos).setY(0).normalize(); const s = d * (1.6 - dir.dot(f)); if (s < bs) { bs = s; best = e; } });
      p.target = best; if (!best) p.lockOn = false;
    }
    update(rdt) {
      this.adapt(rdt);
      if (this.mode === 'menu' || this.menuOpen) { this.updateCamera(rdt); return; }
      let dt = rdt; if (this.slowT > 0) { this.slowT -= rdt; dt *= this.slowS; } if (this.hitstopT > 0) { this.hitstopT -= rdt; dt *= 0.08; }
      this.time += dt;
      const p = this.player;
      if (this.cine) { this.cine.t += rdt; if (this.cine.t > this.cine.dur) { this.cine = null; $('nameCard').classList.remove('show'); } }
      if (this.timeStop) { this.timeStop.t += rdt; if (this.timeStop.t > this.timeStop.dur) this.endTimeStop(); }
      if (this.timeSlow > 0) this.timeSlow -= rdt;
      if (this.gravFlipT > 0) this.gravFlipT -= rdt;
      for (const k in this.sealed) { this.sealed[k] -= rdt; if (this.sealed[k] <= 0) delete this.sealed[k]; }
      const I = AW.input;
      if (I.pressed.target) { p.lockOn = !p.lockOn; if (p.lockOn) { p.target = null; this.findTarget(); } this.toast(p.lockOn ? 'Verrouillage : ON' : 'Verrouillage : OFF'); }
      if (I.pressed.element && !this.cine) { const els = AW.elementsUnlocked(); if (els.length) { const i = els.indexOf(AW.save.element); this.setElement(els[(i + 1) % els.length]); } }
      if (I.pressed.pause) AW.ui.pause();
      if (I.pressed.map) AW.ui.pause('map');
      this.findTarget();
      if (!this.cine || this.cine.kind === 'awaken' || this.cine.kind === 'ult') p.update(dt); else p.animate(dt, AW.POSES.idle, 4);
      const edt = dt * (this.timeSlow > 0 ? 0.3 : 1);
      this.enemies.forEach(e => { if (this.cine && this.cine.f !== e) { e.animate(0, AW.POSES.idle, 0); return; } e.update(edt); });
      for (let i = this.enemies.length - 1; i >= 0; i--) { const e = this.enemies[i]; if (e.dead && e.st > 2.5) { e.destroy(); this.enemies.splice(i, 1); } }
      AW.powers.update(dt);
      this.worldTick(dt);
      AW.world.update(dt, this.time, p.pos);
      AW.fx.update(this.timeStop ? dt * 0.05 : dt, this.camera);
      if (this.modeHooks && this.modeHooks.update) this.modeHooks.update(rdt);
      this.updateCamera(rdt); this.updateHUD(rdt); this.updatePops(rdt);
      this.saveT = (this.saveT || 0) + rdt; if (this.saveT > 45 && (this.mode === 'story' || this.mode === 'explore') && !this.encounter && p.grounded) { this.saveT = 0; this.autosave(); }
    }
    autosave() { const s = AW.save; s.region = this.region; s.pos = [this.player.pos.x, this.player.pos.y, this.player.pos.z]; s.playTime += 45; AW.writeSave(); const el = $('saveIco'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
    worldTick(dt) {
      const p = this.player, W = AW.world; if (!p.alive) return;
      // ramassage
      for (let i = W.pickups.length - 1; i >= 0; i--) {
        const q = W.pickups[i]; const d = q.pos.distanceTo(p.chest);
        if (q.kind === 'orb' && d < 6) q.pos.lerp(p.chest, dt * 6);
        if (d < (q.kind === 'chest' ? 2.2 : 1.6)) {
          W.group.remove(q.mesh); W.pickups.splice(i, 1); AW.audio.ping();
          if (q.kind === 'fragment') { AW.save.collected.push(q.key); AW.save.fragments++; AW.save.sp += 1; this.banner('FRAGMENT DU NOYAU · +1 POINT', 'level'); if (AW.save.fragments >= 20) this.achieve('fragments'); }
          else if (q.kind === 'chest') { AW.save.chests.push(q.key); const pool = AW.ITEMS.filter(it => !AW.save.inventory.includes(it.id) && it.id !== 'veste' && !Object.values(AW.BOSSES).some(b => b.drop === it.id)); if (pool.length) this.giveItem(pool[Math.floor(Math.random() * pool.length)].id); else { AW.save.sp += 1; this.toast('Coffre : +1 point de compétence'); } }
          else if (q.kind === 'orb') { if (q.orb === 'hp') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.15); else p.en = Math.min(p.maxEn, p.en + p.maxEn * 0.3); }
        }
      }
      // portails de région
      if (!this.encounter && (this.mode === 'story' || this.mode === 'explore')) W.portals.forEach(pt => { if (pt.pos.distanceTo(p.chest) < 3 && !this.portalCool) { this.portalCool = true; setTimeout(() => { this.portalCool = false; }, 3000); AW.ui.pause('map', pt.to); } });
      // marqueurs de mission
      if (!this.encounter && !this.cine) (this.markers || []).forEach(mk => { if (Math.hypot(mk.pos.x - p.pos.x, mk.pos.z - p.pos.z) < 9) this.startMission(mk); });
      const E = this.encounter;
      if (E && E.objs) E.objs.forEach(o => {
        if (o.done) return; const d = o.pos.distanceTo(p.pos);
        if (d < 22 && !o.guarded && E.guard) { o.guarded = true; E.guard.forEach((t, i) => this.spawnEnemy(t, o.pos.clone().add(V(Math.cos(i * 2) * 7, 0, Math.sin(i * 2) * 7)))); }
        if (d < 3 && this.enemies.filter(e => e.alive && e.pos.distanceTo(o.pos) < 20).length === 0) { o.done = true; W.group.remove(o.mesh); AW.fx.explode(o.pos.clone().setY(o.pos.y + 1.5), 0xffd040, 2); AW.audio.ping(); E.got++; this.updateObjective(); if (E.got >= E.m.count) this.completeMission(); }
        else if (d < 3 && !o.warned) { o.warned = true; this.toast('Élimine d\'abord les gardes'); setTimeout(() => { o.warned = false; }, 2500); }
      });
      if (E && E.rings) { const r = E.rings[E.ringI]; if (r && r.pos.distanceTo(p.chest) < 3) { r.mesh.visible = false; AW.audio.ping(); E.ringI++; if (E.rings[E.ringI]) E.rings[E.ringI].mesh.visible = true; this.updateObjective(); if (E.ringI >= E.rings.length) this.completeMission(); } }
      // camps d'ennemis
      (this.camps || []).forEach(c => {
        const d = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z);
        if (!c.active && d < 32 && this.time - c.clearedT > 90 && !this.encounter) { c.active = true; c.list = c.types.map((t, i) => this.spawnEnemy(t, c.pos.clone().add(V(Math.cos(i * 2.1) * 5, 0, Math.sin(i * 2.1) * 5)))).filter(Boolean); }
        if (c.active && c.list.every(e => !e.alive)) { c.active = false; c.clearedT = this.time; }
        if (c.active && d > 70) { c.list.forEach(e => { if (e.alive) { e.alive = false; e.dead = true; e.root.visible = false; e.st = 3; } }); c.active = false; }
      });
    }
    render() { this.renderer.render(this.scene, this.camera); }
  }
  AW.Game = Game;
  AW.xpNeed = (l) => Math.floor(80 * Math.pow(l, 1.45));
})();
