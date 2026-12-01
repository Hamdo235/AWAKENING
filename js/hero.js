// AWAKENING — le héros Elio, les apparences des ennemis et des boss, poses supplémentaires
(function () {
  const T = THREE;
  const P = AW.POSES;
  const pose = (o) => { const r = { body: o.body || [0, 0, 0], hy: o.hy || 0 }; ['spine', 'neck', 'shL', 'elL', 'shR', 'elR', 'hipL', 'knL', 'hipR', 'knR'].forEach(k => { r[k] = o[k] || [0, 0, 0]; }); return r; };

  // ---------- poses d'action ----------
  P.jump = pose({ spine: [0.1, 0, 0], neck: [-0.1, 0, 0], shL: [-0.6, 0, 0.5], elL: [-1.2, 0, 0], shR: [-0.6, 0, -0.5], elR: [-1.2, 0, 0], hipL: [-1.3, 0, 0.1], knL: [1.9, 0, 0], hipR: [-0.4, 0, -0.1], knR: [1.0, 0, 0] });
  P.fall = pose({ spine: [-0.1, 0, 0], neck: [0.1, 0, 0], shL: [-0.3, 0, 1.0], elL: [-0.5, 0, 0], shR: [-0.3, 0, -1.0], elR: [-0.5, 0, 0], hipL: [-0.5, 0, 0.15], knL: [0.7, 0, 0], hipR: [-0.1, 0, -0.15], knR: [0.4, 0, 0] });
  P.roll = pose({ spine: [0.9, 0, 0], neck: [0.5, 0, 0], shL: [-1.4, 0, 0.3], elL: [-1.8, 0, 0], shR: [-1.4, 0, -0.3], elR: [-1.8, 0, 0], hipL: [-1.9, 0, 0.1], knL: [2.2, 0, 0], hipR: [-1.9, 0, -0.1], knR: [2.2, 0, 0], hy: -0.45 });
  P.slide = pose({ body: [-0.5, 0, 0], spine: [-0.1, 0.3, 0], neck: [0.4, -0.3, 0], shL: [0.3, 0, 0.9], elL: [-0.3, 0, 0], shR: [-0.6, 0, -0.5], elR: [-1.2, 0, 0], hipL: [-1.4, 0, 0.1], knL: [0.2, 0, 0], hipR: [-0.8, 0, -0.1], knR: [1.6, 0, 0], hy: -0.55 });
  P.heavy = pose({ spine: [0.3, -0.8, 0], neck: [0, 0.6, 0], shR: [-1.9, -0.6, -0.4], elR: [-0.2, 0, 0], shL: [-0.8, 0, 0.6], elL: [-1.4, 0, 0], hipL: [-0.7, 0, 0.2], knL: [0.8, 0, 0], hipR: [0.5, 0, -0.2], knR: [0.3, 0, 0], hy: -0.15 });
  P.heavyWind = pose({ spine: [-0.2, 0.9, 0], neck: [0, -0.7, 0], shR: [0.5, 0, -1.2], elR: [-1.6, 0, 0], shL: [-1.2, 0, 0.4], elL: [-1.8, 0, 0], hipL: [-0.4, 0, 0.2], knL: [0.6, 0, 0], hipR: [0.3, 0, -0.2], knR: [0.6, 0, 0], hy: -0.12 });
  P.kneel = pose({ spine: [0.7, 0, 0], neck: [0.3, 0, 0], shL: [0.2, 0, 0.3], elL: [-0.4, 0, 0], shR: [0.2, 0, -0.3], elR: [-0.4, 0, 0], hipL: [-1.6, 0, 0.1], knL: [2.4, 0, 0], hipR: [-0.2, 0, -0.1], knR: [1.8, 0, 0], hy: -0.5 });
  P.glide = pose({ body: [0.5, 0, 0], neck: [-0.5, 0, 0], shL: [0, 0, 1.4], elL: [-0.1, 0, 0], shR: [0, 0, -1.4], elR: [-0.1, 0, 0], hipL: [0.1, 0, 0.1], knL: [0.3, 0, 0], hipR: [0.1, 0, -0.1], knR: [0.4, 0, 0] });
  P.sprintArms = null;
  P.cast1 = P.blastR; P.cast2 = P.beamFire; P.castUp = P.raise || P.charge;
  P.airslash = pose({ spine: [0.2, -0.9, 0], neck: [0, 0.7, 0], shR: [-1.2, -1.2, -0.4], elR: [-0.1, 0, 0], shL: [-0.6, 0, 0.6], elL: [-1.2, 0, 0], hipL: [-1.2, 0, 0.1], knL: [1.5, 0, 0], hipR: [-0.6, 0, -0.1], knR: [1.2, 0, 0] });

  AW.sprintPose = function (ph, amt) {
    const p = AW.runPose(ph, amt); const s = Math.sin(ph);
    p.body = [0.55 * amt, 0, 0]; p.shL = [0.9 + 0.6 * s, 0, 0.15]; p.shR = [0.9 - 0.6 * s, 0, -0.15]; p.elL = [-0.3, 0, 0]; p.elR = [-0.3, 0, 0];
    return p;
  };

  // ---------- Apparences ----------
  const LOOKS = {
    hero: { skin: 0xe8b890, top: 0x1d5a6a, trim: 0xf0f0f0, pants: 0x1a1c22, sash: 0x2a2c34, bands: 0x16181e, boots: 0xe8e8ec, hair: 0x2a1a14, hairStyle: 'swept', eyes: 0x4a3a2a, hero: true },
    helix: { skin: 0xc8a890, top: 0x2a3038, trim: 0xff8a30, pants: 0x20242a, sash: 0x3a3f48, bands: 0xff8a30, boots: 0x15171c, hair: 0x2a3038, hairStyle: 'helmet', visor: 0xff8a30, pads: true },
    scout: { skin: 0xc8a890, top: 0x1a2028, trim: 0x40c8ff, pants: 0x14181e, sash: 0x40c8ff, bands: 0x40c8ff, boots: 0x101216, hair: 0x1a2028, hairStyle: 'helmet', visor: 0x40c8ff, bulk: 0.9 },
    heavy: { skin: 0xc8a890, top: 0x4a4a52, trim: 0xffd040, pants: 0x2a2a30, sash: 0xffd040, bands: 0x4a4a52, boots: 0x1a1a1e, hair: 0x4a4a52, hairStyle: 'helmet', visor: 0xffd040, pads: true, padColor: 0x6a6a72, bulk: 1.35 },
    gunner: { skin: 0xc8a890, top: 0x2a3830, trim: 0x80ff60, pants: 0x1a221c, sash: 0x80ff60, bands: 0x2a3830, boots: 0x101410, hair: 0x2a3830, hairStyle: 'helmet', visor: 0x80ff60, gun: true },
    hunter: { skin: 0xb89880, top: 0x101014, trim: 0xff3050, pants: 0x0a0a0e, sash: 0xff3050, bands: 0xff3050, boots: 0x0a0a0e, hair: 0x101014, hairStyle: 'helmet', visor: 0xff3050, pads: true, cape: 0x2a0a14 },
    stone: { skin: 0x8a8070, top: 0x7a7060, trim: 0xffd040, pants: 0x6a6050, sash: 0xffd040, bands: 0x7a7060, boots: 0x5a5040, hair: 0x7a7060, hairStyle: 'none', eyes: 0xffd040, pads: true, padColor: 0x8a8070, bulk: 1.4, glowEyes: true },
    ghoul: { skin: 0x2a2a30, top: 0x1a1a20, trim: 0x60ff90, pants: 0x101014, sash: 0x60ff90, bands: 0x1a1a20, boots: 0x101014, hair: 0x101014, hairStyle: 'mohawk', eyes: 0x60ff90, horns: 0x101014, bulk: 1.1, hunch: true, glowEyes: true },
    wraith: { skin: 0xc0c8e0, top: 0x2a2a4a, trim: 0xa0b0ff, pants: 0x2a2a4a, sash: 0xa0b0ff, bands: 0x2a2a4a, boots: 0x2a2a4a, hair: 0xe0e8ff, hairStyle: 'long', eyes: 0xa0b0ff, female: true, float: true, glowEyes: true },
    aberr: { skin: 0x6a2a8a, top: 0x2a0a3a, trim: 0xff40ff, pants: 0x2a0a3a, sash: 0xff40ff, bands: 0xff40ff, boots: 0x1a0624, hair: 0xff40ff, hairStyle: 'mohawk', eyes: 0xff40ff, horns: 0xff80ff, bulk: 1.25, float: true, glowEyes: true },
    voidling: { skin: 0x08080c, top: 0x050508, trim: 0xffffff, pants: 0x050508, sash: 0xffffff, bands: 0xffffff, boots: 0x050508, hair: 0x050508, hairStyle: 'spiky', eyes: 0xffffff, glowEyes: true },
    dummy: { skin: 0xc8a060, top: 0xc8a060, trim: 0x8a2a2a, pants: 0xb09050, sash: 0x8a2a2a, bands: 0xb09050, boots: 0x8a7040, hair: 0xc8a060, hairStyle: 'none', eyes: 0x202020 },
    collector: { skin: 0xd8d0c8, top: 0x18181c, trim: 0xc0c0c0, pants: 0x101014, sash: 0xc0c0c0, bands: 0xc0c0c0, boots: 0x101014, hair: 0xd0d0d8, hairStyle: 'long', eyes: 0xff3050, pads: true, padColor: 0x3a3a40, cape: 0x18181c },
    sylve: { skin: 0x5a7a5a, top: 0x1a3a20, trim: 0x60ff90, pants: 0x14281a, sash: 0x60ff90, bands: 0x2a4a2a, boots: 0x14281a, hair: 0x2a5a2a, hairStyle: 'long', eyes: 0x90ffb0, female: true, horns: 0x4a3a2a, antlers: true, glowEyes: true },
    kade: { skin: 0xd8b898, top: 0xe8e8f0, trim: 0x6080ff, pants: 0x14182a, sash: 0x6080ff, bands: 0x14182a, boots: 0x14182a, hair: 0xd8e0ff, hairStyle: 'spiky', eyes: 0x80a0ff, cape: 0x14182a },
    herald: { skin: 0xe0d0f0, top: 0x2a0a4a, trim: 0xff80ff, pants: 0x1a0630, sash: 0xff80ff, bands: 0xff80ff, boots: 0x1a0630, hair: 0xf0e0ff, hairStyle: 'long', eyes: 0xff80ff, halo: 0xff80ff, cape: 0x2a0a4a, float: true, glowEyes: true },
    nul: { skin: 0x030305, top: 0x020203, trim: 0xffffff, pants: 0x020203, sash: 0xffffff, bands: 0xffffff, boots: 0x020203, hair: 0x020203, hairStyle: 'long', eyes: 0xffffff, halo: 0xffffff, wings: 0x050508, glowEyes: true, float: true },
    mech: { skin: 0x5a6068, top: 0x3a4048, trim: 0xff8a30, pants: 0x2a3036, sash: 0xff8a30, bands: 0x6a7078, boots: 0x20242a, hair: 0x3a4048, hairStyle: 'helmet', visor: 0xff3020, pads: true, padColor: 0x5a6068, bulk: 1.6 },
    colossus: { skin: 0x9a8a70, top: 0x8a7a60, trim: 0x40e0ff, pants: 0x7a6a50, sash: 0x40e0ff, bands: 0x8a7a60, boots: 0x6a5a40, hair: 0x8a7a60, hairStyle: 'none', eyes: 0x40e0ff, pads: true, padColor: 0x9a8a70, bulk: 1.5, glowEyes: true },
    omega: { skin: 0xe0e4ea, top: 0xc8ccd4, trim: 0xff3050, pants: 0x8a8e96, sash: 0xff3050, bands: 0xff3050, boots: 0x5a5e66, hair: 0xc8ccd4, hairStyle: 'helmet', visor: 0xff3050, pads: true, padColor: 0xff3050, bulk: 1.4 },
  };
  AW.LOOKS = LOOKS;

  const UPV = new T.Vector3(0, 1, 0);
  const coneG = {}; const cone = (r, l) => { const k = r + '_' + l; if (!coneG[k]) { const g = new T.ConeGeometry(r, l, 6); g.translate(0, l / 2, 0); g.userData.keep = true; coneG[k] = g; } return coneG[k]; };
  const dirFrom = (e, a) => { e *= Math.PI / 180; a *= Math.PI / 180; return new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); };

  const baseBuild = AW.buildCharacter;
  AW.buildLook = function (name, over) {
    if (name === 'drone') return buildDrone();
    const L = Object.assign({}, LOOKS[name] || LOOKS.helix, over || {});
    const rig = baseBuild(L);
    const J = rig.J, head = J.head, spine = J.spine;
    if (L.hairStyle === 'swept') {
      // coiffure du héros : mèches balayées vers l'arrière + mèche asymétrique
      const add = (be, ba, te, ta, len, rad, kind) => {
        const base = dirFrom(be, ba).multiplyScalar(rig.R * 0.92), tip = dirFrom(te, ta);
        const m = new T.Mesh(cone(rad, len), rig.M.hair); m.add(new T.Mesh(m.geometry, AW.outlineMat(0.01)));
        m.position.copy(base); m.quaternion.setFromUnitVectors(UPV, tip); head.add(m); rig.spikes.push({ m, tip, len, kind, base });
      };
      [[70, 170, 20, 180, 0.3], [62, 140, 15, 155, 0.28], [62, 205, 15, 200, 0.28], [50, 120, 0, 130, 0.24], [50, 240, 0, 230, 0.24], [80, 40, 30, 160, 0.26], [80, 320, 30, 200, 0.26], [40, 180, -20, 180, 0.26], [70, 90, 10, 120, 0.2], [70, 270, 10, 240, 0.2]]
        .forEach(([be, ba, te, ta, l]) => add(be, ba, te, ta, l, 0.06, 'crown'));
      [[50, 25, -55, 40, 0.17], [55, 5, -45, 15, 0.14], [45, 340, -20, 320, 0.1]].forEach(([be, ba, te, ta, l]) => add(be, ba, te, ta, l, 0.05, 'bang'));
    }
    if (L.hero) {
      // capuche, pans de veste ouverte, t-shirt, mains lumineuses, marques d'éveil
      const hood = AW.part(new T.TorusGeometry(0.14, 0.06, 8, 18, Math.PI * 1.3), rig.M.top, spine, 0.01); hood.position.set(0, 0.6, -0.05); hood.rotation.set(Math.PI / 2 - 0.3, 0, Math.PI * 0.85);
      const panelG = new T.BoxGeometry(0.12, 0.5, 0.03); panelG.translate(0, -0.25, 0);
      [-1, 1].forEach(s => { const p = AW.part(panelG, rig.M.top, spine, 0.008); p.position.set(s * 0.13, 0.58, 0.15); p.rotation.set(-0.12, 0, s * 0.06); J['panel' + s] = p; });
      const tee = new T.Mesh(new T.PlaneGeometry(0.15, 0.44), AW.toon(0xf0f0f0)); tee.position.set(0, 0.33, 0.158); spine.add(tee);
      J.handFx = [J.handL, J.handR].map(h => { const g = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), new T.MeshBasicMaterial({ color: 0xff6a24, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); h.add(g); return g; });
      J.marks = [];
      const markM = new T.MeshBasicMaterial({ color: 0xff6a24, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
      [J.shL, J.shR].forEach((sh, k) => { for (let i = 0; i < 3; i++) { const m = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.24, 4), markM); m.position.set((k ? -1 : 1) * 0.06, -0.12 - i * 0.02, 0.05 - i * 0.03); m.rotation.z = (k ? 1 : -1) * (0.2 + i * 0.25); sh.add(m); J.marks.push(m); } });
      rig.markMat = markM;
      const skirtG = new T.PlaneGeometry(0.4, 0.3, 2, 2); skirtG.translate(0, -0.15, 0);
      const tail = new T.Mesh(skirtG, AW.toon(L.top, { side: T.DoubleSide })); tail.position.set(0, 0.06, -0.15); tail.rotation.x = 0.2; spine.add(tail); J.coat = tail;
    }
    if (L.gun) { const g = AW.part(new T.BoxGeometry(0.08, 0.1, 0.6), AW.toon(0x1a1a1e), J.handR, 0.01); g.position.set(0, -0.05, 0.25); }
    if (L.antlers) { [-1, 1].forEach(s => { for (let k = 0; k < 3; k++) { const a = AW.part(cone(0.025, 0.25 - k * 0.05), AW.toon(0x4a3a2a), head, 0.006); a.position.set(s * (0.1 + k * 0.03), 0.15 + k * 0.05, -0.02); a.rotation.set(-0.3, 0, -s * (0.4 + k * 0.4)); } }); }
    if (L.glowEyes) { [rig.eyeL, rig.eyeR].forEach(e => { const g = new T.Mesh(new T.CircleGeometry(0.03, 10), new T.MeshBasicMaterial({ color: L.eyes, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })); g.position.z = 0.002; e.add(g); }); }
    if (L.float) { [J.hipL, J.hipR].forEach(h => { h.scale.set(0.6, 0.8, 0.6); }); const trailG = new T.ConeGeometry(0.22, 0.9, 8); trailG.rotateX(Math.PI); trailG.translate(0, -0.45, 0); const tr = AW.part(trailG, rig.M.top, J.hips, 0.012); tr.position.y = -0.1; }
    rig.look = L;
    return rig;
  };

  // drone volant : rig minimal compatible
  function buildDrone() {
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const core = AW.part(new T.SphereGeometry(0.4, 14, 10), AW.toon(0x3a4048), body, 0.02); core.position.y = 1.3;
    const ring = AW.part(new T.TorusGeometry(0.6, 0.06, 6, 20), AW.toon(0xff8a30), body, 0.012); ring.position.y = 1.3; ring.rotation.x = Math.PI / 2;
    const eye = new T.Mesh(new T.SphereGeometry(0.14, 10, 8), new T.MeshBasicMaterial({ color: 0xff3020 })); eye.position.set(0, 1.3, 0.34); body.add(eye);
    [-1, 1].forEach(s => { const r = AW.part(new T.BoxGeometry(0.5, 0.03, 0.12), AW.toon(0x20242a), body, 0.008); r.position.set(s * 0.65, 1.55, 0); });
    const hand = new T.Group(); hand.position.set(0, 1.3, 0.4); body.add(hand);
    const J = { hips: new T.Group(), handL: hand, handR: hand, head: core, spine: body };
    root.traverse(o => { o.frustumCulled = false; });
    return { root, body, J, M: {}, spikes: [], simple: true, ring, R: 0.4, setMouth() {}, setEyes() {}, setHairColor() {}, look: { drone: true } };
  }

  // animation des détails du héros
  const baseHair = AW.updateHair;
  AW.updateHair = function (rig, t, flare) {
    if (rig.simple) { if (rig.ring) rig.ring.rotation.z = t * 3; rig.body.position.y = Math.sin(t * 3) * 0.12; return; }
    baseHair(rig, t, flare);
    if (rig.J.coat) rig.J.coat.rotation.x = 0.2 + Math.sin(t * 4) * 0.06 + flare * 0.4;
    if (rig.J.panel1) { rig.J.panel1.rotation.x = -0.12 - flare * 0.2; rig.J['panel-1'].rotation.x = -0.12 - flare * 0.2; }
  };
  const baseApply = AW.applyPose;
  AW.applyPose = function (rig, target, k, dt) { if (rig.simple) return; baseApply(rig, target, k, dt); };
})();
