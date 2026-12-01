// AWAKENING — personnages 3D construits en code (toon shading + contours)
(function () {
  const T = THREE;

  const gradientMap = (() => {
    const d = new Uint8Array([85, 165, 255]);
    const t = new T.DataTexture(d, 3, 1, T.RedFormat);
    t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
  })();
  AW.gradientMap = gradientMap;
  AW.toon = (color, o = {}) => new T.MeshToonMaterial(Object.assign({ color, gradientMap }, o));

  const outlineCache = {};
  AW.outlineMat = (th = 0.018, color = 0x07070d) => {
    const k = th + '_' + color;
    if (!outlineCache[k]) {
      outlineCache[k] = new T.ShaderMaterial({
        uniforms: { th: { value: th }, col: { value: new T.Color(color) } },
        vertexShader: 'uniform float th; void main(){ vec3 p = position + normal * th; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
        fragmentShader: 'uniform vec3 col; void main(){ gl_FragColor = vec4(col, 1.0); }',
        side: T.BackSide,
      });
    }
    return outlineCache[k];
  };

  function part(geo, mat, parent, th = 0.016) {
    const m = new T.Mesh(geo, mat);
    parent.add(m);
    if (th) m.add(new T.Mesh(geo, AW.outlineMat(th)));
    return m;
  }
  AW.part = part;

  // Membre effilé arrondi, pend vers -Y depuis l'origine
  const geoCache = {};
  function limb(r1, r2, len, seg = 10) {
    const k = [r1, r2, len, seg].join('_');
    if (geoCache[k]) return geoCache[k];
    const pts = []; const n = 5;
    for (let i = 0; i <= n; i++) { const a = Math.PI / 2 * (i / n); pts.push(new T.Vector2(Math.cos(a) * r2 + 1e-4, -len - Math.sin(a) * r2)); }
    pts.reverse();
    for (let i = 0; i <= n; i++) { const a = Math.PI / 2 * (i / n); pts.push(new T.Vector2(Math.cos(a) * r1 + 1e-4, Math.sin(a) * r1)); }
    const g = new T.LatheGeometry(pts, seg); g.computeVertexNormals();
    return (geoCache[k] = g);
  }
  function lathe(arr, seg = 14) {
    const k = 'L' + arr.join(',') + seg;
    if (geoCache[k]) return geoCache[k];
    const g = new T.LatheGeometry(arr.map(p => new T.Vector2(Math.max(p[0], 1e-4), p[1])), seg); g.computeVertexNormals();
    return (geoCache[k] = g);
  }
  const TORSO = [[0, -0.02], [0.17, 0], [0.18, 0.1], [0.2, 0.24], [0.24, 0.38], [0.255, 0.48], [0.24, 0.56], [0.17, 0.62], [0.07, 0.65], [0, 0.66]];
  const TORSO_F = [[0, -0.02], [0.16, 0], [0.15, 0.1], [0.17, 0.26], [0.2, 0.4], [0.205, 0.5], [0.19, 0.57], [0.13, 0.62], [0.06, 0.645], [0, 0.65]];
  const PELVIS = [[0, -0.13], [0.12, -0.11], [0.19, -0.04], [0.19, 0.04], [0.17, 0.09], [0, 0.1]];

  // ---------- Textures du visage ----------
  const texCache = {};
  function eyeTex(color, mirror, female) {
    const k = 'eye' + color + mirror + (female ? 'f' : '');
    if (texCache[k]) return texCache[k];
    const c = document.createElement('canvas'); c.width = 128; c.height = 96;
    const g = c.getContext('2d');
    if (mirror) { g.translate(128, 0); g.scale(-1, 1); }
    // amande (coin extérieur à droite)
    g.beginPath();
    g.moveTo(14, 52); g.quadraticCurveTo(48, 14, 116, 30); g.quadraticCurveTo(100, 78, 40, 76); g.quadraticCurveTo(20, 72, 14, 52); g.closePath();
    g.fillStyle = '#f6f4ee'; g.fill();
    g.save(); g.clip();
    const col = '#' + new T.Color(color).getHexString();
    const gr = g.createRadialGradient(56, 46, 4, 56, 50, 30);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, '#111');
    g.fillStyle = gr; g.beginPath(); g.ellipse(56, 52, 24, 28, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#05050a'; g.beginPath(); g.ellipse(56, 54, 10, 13, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(48, 42, 6, 0, Math.PI * 2); g.fill();
    g.restore();
    // trait supérieur épais
    g.strokeStyle = '#07070d'; g.lineCap = 'round'; g.lineWidth = female ? 9 : 10;
    g.beginPath(); g.moveTo(10, 54); g.quadraticCurveTo(48, 12, 122, 28); g.stroke();
    if (female) { g.lineWidth = 6; g.beginPath(); g.moveTo(112, 30); g.lineTo(126, 20); g.stroke(); }
    g.lineWidth = 4; g.beginPath(); g.moveTo(40, 77); g.quadraticCurveTo(80, 80, 104, 62); g.stroke();
    const t = new T.CanvasTexture(c); t.anisotropy = 2;
    return (texCache[k] = t);
  }
  function mouthTex(open) {
    const k = 'mouth' + open;
    if (texCache[k]) return texCache[k];
    const c = document.createElement('canvas'); c.width = 64; c.height = 48;
    const g = c.getContext('2d');
    g.strokeStyle = '#2a0d0d'; g.lineCap = 'round';
    if (open) {
      g.fillStyle = '#5a1010'; g.beginPath(); g.moveTo(10, 14); g.quadraticCurveTo(32, 8, 54, 14); g.quadraticCurveTo(46, 44, 32, 44); g.quadraticCurveTo(18, 44, 10, 14); g.fill();
      g.fillStyle = '#f4f0ea'; g.fillRect(14, 12, 36, 6);
      g.lineWidth = 3; g.stroke();
    } else {
      g.lineWidth = 4; g.beginPath(); g.moveTo(16, 24); g.quadraticCurveTo(32, 20, 48, 25); g.stroke();
    }
    const t = new T.CanvasTexture(c);
    return (texCache[k] = t);
  }

  // ---------- Cheveux ----------
  const CONE = {};
  function coneGeo(r, l) {
    const k = r.toFixed(3) + '_' + l.toFixed(3);
    if (!CONE[k]) { const g = new T.ConeGeometry(r, l, 6, 1); g.translate(0, l / 2, 0); CONE[k] = g; }
    return CONE[k];
  }
  function dirFrom(elev, az) {
    const e = elev * Math.PI / 180, a = az * Math.PI / 180;
    return new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
  }
  const UPV = new T.Vector3(0, 1, 0);
  function buildHair(head, mat, style, R) {
    const spikes = [];
    if (style === 'none') return spikes;
    const capGeo = new T.SphereGeometry(R * 1.07, 18, 12, 0, Math.PI * 2, 0, style === 'helmet' ? 1.9 : 1.55);
    const cap = part(capGeo, mat, head, 0.012);
    cap.rotation.x = -0.42; cap.position.set(0, 0.012, -0.012);
    const add = (be, ba, te, ta, len, rad, kind) => {
      const base = dirFrom(be, ba).multiplyScalar(R * 0.92);
      const tip = dirFrom(te, ta);
      const m = new T.Mesh(coneGeo(rad, len), mat);
      m.add(new T.Mesh(m.geometry, AW.outlineMat(0.01)));
      m.position.copy(base); head.add(m);
      m.quaternion.setFromUnitVectors(UPV, tip);
      spikes.push({ m, tip, len, kind, base: base.clone() });
    };
    if (style === 'spiky') {
      const crown = [[70, 180, 0.30], [55, 145, 0.28], [55, 215, 0.28], [40, 165, 0.27], [40, 195, 0.27], [35, 120, 0.22], [35, 240, 0.22],
        [20, 150, 0.21], [20, 210, 0.21], [5, 175, 0.2], [80, 30, 0.22], [70, 330, 0.22], [60, 70, 0.22], [60, 290, 0.22], [25, 95, 0.17], [25, 265, 0.17]];
      crown.forEach(([e, a, l]) => add(Math.max(e - 25, 5), a, e, a, l, 0.065, 'crown'));
      [[58, 20, -15, 28, 0.11], [58, 340, -18, 332, 0.12], [62, 0, -5, 3, 0.09], [40, 50, -40, 62, 0.11], [40, 310, -40, 298, 0.11]].forEach(([be, ba, te, ta, l]) => add(be, ba, te, ta, l, 0.045, 'bang'));
    } else if (style === 'long') {
      [[20, 180, -70, 180, 0.6], [25, 150, -70, 160, 0.55], [25, 210, -70, 200, 0.55], [10, 120, -75, 130, 0.45], [10, 240, -75, 230, 0.45],
        [45, 170, -55, 175, 0.5], [45, 190, -55, 185, 0.5], [60, 180, 10, 180, 0.22]].forEach(([be, ba, te, ta, l]) => add(be, ba, te, ta, l, 0.07, 'long'));
      [[40, 20, -60, 25, 0.13], [42, 340, -60, 335, 0.13], [10, 70, -80, 70, 0.3], [10, 290, -80, 290, 0.3]].forEach(([be, ba, te, ta, l]) => add(be, ba, te, ta, l, 0.05, 'bang'));
    } else if (style === 'mohawk') {
      for (let i = 0; i < 7; i++) { const a = 200 - i * 30; add(60, a, 55 + (i === 3 ? 20 : 0), a, 0.18 + (i > 1 && i < 5 ? 0.06 : 0), 0.05, 'crown'); }
    } else if (style === 'bun') {
      const bun = part(new T.SphereGeometry(R * 0.5, 12, 10), mat, head, 0.01); bun.position.set(0, R * 0.75, -R * 0.75);
      [[40, 20, -50, 25, 0.12], [42, 340, -50, 335, 0.12], [10, 75, -80, 75, 0.28], [10, 285, -80, 285, 0.28]].forEach(([be, ba, te, ta, l]) => add(be, ba, te, ta, l, 0.045, 'bang'));
      add(-10, 180, -85, 180, 0.55, 0.05, 'long');
    } else if (style === 'helmet') {
      // pas de mèches
    }
    return spikes;
  }

  // ---------- Construction ----------
  AW.buildCharacter = function (L) {
    const bulk = L.bulk || 1;
    const root = new T.Group();
    const body = new T.Group(); root.add(body);
    const J = {};
    const M = {
      skin: AW.toon(L.skin), top: AW.toon(L.top), trim: AW.toon(L.trim), pants: AW.toon(L.pants),
      sash: AW.toon(L.sash), bands: AW.toon(L.bands), boots: AW.toon(L.boots), hair: AW.toon(L.hair, { emissive: 0x000000 }),
    };
    const hips = new T.Group(); hips.position.y = 0.96; body.add(hips); J.hips = hips;
    const pel = part(lathe(PELVIS), M.pants, hips); pel.scale.set(bulk, 1, 0.75 * bulk);
    const spine = new T.Group(); spine.position.y = 0.06; hips.add(spine); J.spine = spine;
    const torso = part(lathe(L.female ? TORSO_F : TORSO), M.top, spine); torso.scale.set(bulk, 1, 0.64 * bulk);
    // ceinture + pans
    const belt = part(new T.TorusGeometry(0.19, 0.04, 6, 18), M.sash, spine, 0.01); belt.rotation.x = Math.PI / 2; belt.scale.set(bulk, 0.75 * bulk, 1); belt.position.y = 0.02;
    const tailG = new T.BoxGeometry(0.07, 0.26, 0.02); tailG.translate(0, -0.13, 0);
    const tail1 = part(tailG, M.sash, spine, 0.008); tail1.position.set(0.1 * bulk, -0.01, 0.12 * bulk); tail1.rotation.z = 0.15; J.tail1 = tail1;
    const tail2 = part(tailG, M.sash, spine, 0.008); tail2.position.set(0.15 * bulk, -0.01, 0.1 * bulk); tail2.rotation.z = 0.3; tail2.scale.y = 0.8; J.tail2 = tail2;
    // col en V
    const vG = new T.BoxGeometry(0.035, 0.22, 0.03);
    [-1, 1].forEach(s => { const v = part(vG, M.trim, spine, 0.006); v.position.set(s * 0.05 * bulk, 0.5, 0.152 * bulk); v.rotation.set(-0.25, 0, s * 0.45); });
    // armure
    if (L.pads) {
      const padM = AW.toon(L.padColor || L.top);
      [-1, 1].forEach(s => {
        const p = part(new T.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), padM, spine, 0.012);
        p.position.set(s * 0.27 * bulk, 0.55, 0); p.rotation.z = -s * 0.5; p.scale.set(bulk, bulk, bulk);
      });
      const plate = part(lathe([[0, 0.1], [0.2, 0.12], [0.24, 0.3], [0.26, 0.45], [0.2, 0.56], [0, 0.58]]), AW.toon(L.padColor || L.trim), spine, 0.012);
      plate.scale.set(bulk * 1.02, 1, 0.66 * bulk);
    }
    if (L.cape) {
      const capeG = new T.PlaneGeometry(0.62, 1.15, 1, 6); capeG.translate(0, -0.575, 0);
      const cape = new T.Mesh(capeG, AW.toon(L.cape, { side: T.DoubleSide }));
      cape.position.set(0, 0.58, -0.19 * bulk); cape.scale.x = bulk; spine.add(cape); J.cape = cape;
    }
    // cou + tête
    const neck = new T.Group(); neck.position.y = 0.6; spine.add(neck); J.neck = neck;
    part(limb(0.055, 0.062, 0.08), M.skin, neck, 0.01).rotation.x = Math.PI;
    const head = new T.Group(); head.position.y = 0.19; head.scale.setScalar(1.22); neck.add(head); J.head = head;
    const R = 0.15;
    const skull = part(new T.SphereGeometry(R, 20, 16), M.skin, head, 0.012); skull.scale.set(0.93, 1.06, 1);
    const jaw = part(new T.SphereGeometry(0.1, 14, 10), M.skin, head, 0); jaw.position.set(0, -0.07, 0.035); jaw.scale.set(1, 0.85, 1.05);
    [-1, 1].forEach(s => { const e = part(new T.SphereGeometry(0.03, 8, 6), M.skin, head, 0.008); e.position.set(s * 0.138, -0.01, 0); e.scale.set(0.6, 1, 0.8); });
    const eyeG = new T.PlaneGeometry(0.1, 0.078);
    const eyeMatL = new T.MeshBasicMaterial({ map: eyeTex(L.eyes || 0x3a2a20, false, L.female), transparent: true, depthWrite: false });
    const eyeMatR = new T.MeshBasicMaterial({ map: eyeTex(L.eyes || 0x3a2a20, true, L.female), transparent: true, depthWrite: false });
    const eyeL = new T.Mesh(eyeG, eyeMatL); eyeL.position.set(0.055, 0.005, 0.141); eyeL.rotation.y = 0.36; head.add(eyeL);
    const eyeR = new T.Mesh(eyeG, eyeMatR); eyeR.position.set(-0.055, 0.005, 0.141); eyeR.rotation.y = -0.36; head.add(eyeR);
    const browM = new T.MeshBasicMaterial({ color: L.hairStyle === 'helmet' ? 0x101014 : new T.Color(L.hair).multiplyScalar(0.6) });
    const browG = new T.BoxGeometry(0.07, 0.014, 0.012);
    const browL = new T.Mesh(browG, browM); browL.position.set(0.058, 0.05, 0.143); browL.rotation.set(0, 0.36, -0.28); head.add(browL);
    const browR = new T.Mesh(browG, browM); browR.position.set(-0.058, 0.05, 0.143); browR.rotation.set(0, -0.36, 0.28); head.add(browR);
    const mouthM = new T.MeshBasicMaterial({ map: mouthTex(false), transparent: true, depthWrite: false });
    const mouth = new T.Mesh(new T.PlaneGeometry(0.06, 0.045), mouthM); mouth.position.set(0, -0.085, 0.132); mouth.rotation.x = -0.15; head.add(mouth);
    const spikes = buildHair(head, M.hair, L.hairStyle || 'spiky', R);
    if (L.hairStyle === 'helmet') {
      const visor = new T.Mesh(new T.BoxGeometry(0.24, 0.05, 0.06), new T.MeshBasicMaterial({ color: L.visor || 0xff3050 }));
      visor.position.set(0, 0.025, 0.13); head.add(visor);
      eyeL.visible = eyeR.visible = browL.visible = browR.visible = false;
    }
    if (L.horns) {
      const hm = AW.toon(L.horns);
      [-1, 1].forEach(s => {
        const h = part(coneGeo(0.035, 0.22), hm, head, 0.008);
        h.position.set(s * 0.1, 0.1, -0.01); h.rotation.set(-0.35, 0, -s * 0.55);
      });
    }
    // bras
    const mkArm = (s) => {
      const sh = new T.Group(); sh.position.set(s * 0.26 * bulk, 0.5, 0); spine.add(sh);
      part(new T.SphereGeometry(0.095 * bulk, 10, 8), M.skin, sh, 0.012);
      part(limb(0.08 * bulk, 0.066 * bulk, 0.26), M.skin, sh);
      const el = new T.Group(); el.position.y = -0.3; sh.add(el);
      part(limb(0.068 * bulk, 0.056 * bulk, 0.22), M.skin, el);
      const band = part(new T.CylinderGeometry(0.074 * bulk, 0.07 * bulk, 0.1, 10), M.bands, el, 0.01); band.position.y = -0.19;
      const hand = new T.Group(); hand.position.y = -0.28; el.add(hand);
      const fist = part(new T.SphereGeometry(0.066 * bulk, 10, 8), M.skin, hand, 0.012); fist.scale.set(1, 1.1, 1.2);
      return [sh, el, hand];
    };
    [J.shL, J.elL, J.handL] = mkArm(1);
    [J.shR, J.elR, J.handR] = mkArm(-1);
    // jambes
    const mkLeg = (s) => {
      const hp = new T.Group(); hp.position.set(s * 0.105 * bulk, -0.03, 0); hips.add(hp);
      part(limb(0.1 * bulk, 0.085 * bulk, 0.4), M.pants, hp);
      const kn = new T.Group(); kn.position.y = -0.44; hp.add(kn);
      part(limb(0.088 * bulk, 0.1 * bulk, 0.34), M.pants, kn);
      const wrap = part(new T.CylinderGeometry(0.07, 0.075, 0.07, 10), M.bands, kn, 0.008); wrap.position.y = -0.38;
      const ft = new T.Group(); ft.position.set(0, -0.44, 0.02); kn.add(ft);
      const boot = part(new T.SphereGeometry(0.07, 10, 8), M.boots, ft, 0.012); boot.scale.set(1.05 * bulk, 0.75, 1.75); boot.position.z = 0.05;
      return [hp, kn, ft];
    };
    [J.hipL, J.knL, J.ftL] = mkLeg(1);
    [J.hipR, J.knR, J.ftR] = mkLeg(-1);

    // ailes, auréole, anneaux temporels
    if (L.wings) {
      const wg = new T.PlaneGeometry(1.1, 0.75, 4, 1); wg.translate(0.55, 0, 0);
      const pa = wg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setY(i, pa.getY(i) + x * x * 0.35 - (pa.getY(i) < 0 ? x * 0.25 : 0)); }
      const wm = AW.toon(L.wings, { side: T.DoubleSide });
      [-1, 1].forEach(s => { const w = new T.Mesh(wg, wm); w.position.set(s * 0.08, 0.48, -0.16 * bulk); w.scale.x = s; w.rotation.set(0.1, s * -0.5, s * 0.25); spine.add(w); J['wing' + s] = w; });
    }
    const mkHalo = (color) => {
      const h = new T.Mesh(new T.TorusGeometry(0.2, 0.018, 8, 32), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }));
      h.position.set(0, 0.32, -0.06); h.rotation.x = -1.2; head.add(h); return h;
    };
    if (L.halo) J.halo = mkHalo(L.halo);
    if (L.player) {
      J.pHalo = new T.Group(); body.add(J.pHalo); J.pHalo.position.set(0, 1.62, -0.32); J.pHalo.visible = false;
      const ring = new T.Mesh(new T.TorusGeometry(0.42, 0.025, 8, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }));
      J.pHalo.add(ring);
      for (let i = 0; i < 12; i++) { const sp = new T.Mesh(new T.ConeGeometry(0.025, 0.16, 4), ring.material); const a = i / 12 * Math.PI * 2; sp.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0); sp.rotation.z = a - Math.PI / 2; J.pHalo.add(sp); }
      // cornes d'énergie (Démoniaque)
      J.pHorns = new T.Group(); head.add(J.pHorns); J.pHorns.visible = false;
      const hm = new T.MeshBasicMaterial({ color: 0xff2010 });
      [-1, 1].forEach(s => { const h = new T.Mesh(new T.ConeGeometry(0.035, 0.3, 6), hm); h.position.set(s * 0.09, 0.14, 0.02); h.rotation.set(-0.5, 0, -s * 0.45); J.pHorns.add(h); const h2 = new T.Mesh(new T.ConeGeometry(0.06, 0.42, 6), new T.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false })); h2.position.copy(h.position); h2.rotation.copy(h.rotation); J.pHorns.add(h2); });
      // ailes de lumière (Céleste)
      J.pWings = new T.Group(); spine.add(J.pWings); J.pWings.position.set(0, 0.48, -0.18); J.pWings.visible = false;
      const wmat = new T.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      [-1, 1].forEach(s => {
        const w = new T.Group(); w.scale.x = s; w.rotation.y = s * -0.4; J.pWings.add(w); J['pWing' + s] = w;
        for (let k = 0; k < 6; k++) { const f = new T.Mesh(new T.PlaneGeometry(0.75 - k * 0.07, 0.12), wmat); f.position.set(0.35 + k * 0.06, 0.15 - k * 0.12, 0); f.rotation.z = 0.5 - k * 0.22; f.geometry.translate(0.3, 0, 0); w.add(f); }
      });
      // orbes élémentaires (Transcendante)
      J.orbs = new T.Group(); root.add(J.orbs); J.orbs.position.y = 1.2; J.orbs.visible = false;
      [0xff4a24, 0x3aa8ff, 0x8a2cff, 0xffa018, 0x30f0d0, 0xffe070, 0xff1a1a].forEach((c, k) => {
        const o = new T.Mesh(new T.SphereGeometry(0.08, 10, 8), new T.MeshBasicMaterial({ color: c })); o.userData.k = k;
        const gl = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false })); o.add(gl);
        J.orbs.add(o);
      });
      J.rings = new T.Group(); root.add(J.rings); J.rings.position.y = 1.1; J.rings.visible = false;
      const rm = new T.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      [1.0, 1.25].forEach((r, i) => {
        const g = new T.Group(); const t = new T.Mesh(new T.TorusGeometry(r, 0.015, 6, 64), rm); g.add(t);
        for (let k = 0; k < 12; k++) { const tick = new T.Mesh(new T.BoxGeometry(0.02, 0.1, 0.02), rm); const a = k / 12 * Math.PI * 2; tick.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); tick.rotation.z = a; g.add(tick); }
        g.rotation.x = i ? 1.2 : -1.0; J.rings.add(g);
      });
    }
    root.traverse(o => { o.frustumCulled = false; });
    const rig = {
      root, body, J, M, spikes, eyeL, eyeR, mouth, look: L, R,
      baseHair: new T.Color(L.hair), baseEyes: L.eyes || 0x3a2a20, flare: 0, hairGlow: 0,
      pose: {}, mouthOpen: false,
    };
    rig.setMouth = (open) => { if (open !== rig.mouthOpen) { rig.mouthOpen = open; mouth.material.map = mouthTex(open); } };
    rig.setEyes = (color) => {
      eyeL.material.map = eyeTex(color, false, L.female); eyeR.material.map = eyeTex(color, true, L.female);
    };
    rig.setHairColor = (c, glow) => {
      M.hair.color.set(c);
      M.hair.emissive.set(c).multiplyScalar(glow || 0);
    };
    return rig;
  };

  // ---------- Poses ----------
  const P = {};
  const J10 = ['spine', 'neck', 'shL', 'elL', 'shR', 'elR', 'hipL', 'knL', 'hipR', 'knR'];
  function pose(o) { const r = { body: o.body || [0, 0, 0], hy: o.hy || 0 }; J10.forEach(k => { r[k] = o[k] || [0, 0, 0]; }); return r; }
  P.idle = pose({ spine: [0.08, 0.3, 0], neck: [0, -0.25, 0], shL: [-1.05, 0, 0.3], elL: [-1.95, 0, 0], shR: [-0.8, 0, -0.35], elR: [-2.1, 0, 0], hipL: [-0.4, 0.2, 0.12], knL: [0.55, 0, 0], hipR: [0.2, -0.2, -0.12], knR: [0.4, 0, 0], hy: -0.06 });
  P.hover = pose({ spine: [0.05, 0.2, 0], neck: [0, -0.15, 0], shL: [-0.7, 0, 0.35], elL: [-1.5, 0, 0], shR: [-0.55, 0, -0.35], elR: [-1.6, 0, 0], hipL: [-1.1, 0, 0.12], knL: [1.7, 0, 0], hipR: [-0.25, 0, -0.08], knR: [0.7, 0, 0] });
  P.flyFast = pose({ body: [1.25, 0, 0], neck: [-0.9, 0, 0], shL: [0.55, 0, 0.3], elL: [-0.3, 0, 0], shR: [0.55, 0, -0.3], elR: [-0.3, 0, 0], hipL: [0.25, 0, 0.05], knL: [0.25, 0, 0], hipR: [0.1, 0, -0.05], knR: [0.6, 0, 0] });
  P.flyUp = pose({ body: [-0.15, 0, 0], neck: [-0.2, 0, 0], shL: [0.2, 0, 0.35], elL: [-0.2, 0, 0], shR: [0.2, 0, -0.35], elR: [-0.2, 0, 0], hipL: [0.05, 0, 0.05], knL: [0.2, 0, 0], hipR: [0.05, 0, -0.05], knR: [0.3, 0, 0] });
  P.flyDown = pose({ body: [0.25, 0, 0], neck: [0.2, 0, 0], shL: [-0.4, 0, 0.6], elL: [-0.6, 0, 0], shR: [-0.4, 0, -0.6], elR: [-0.6, 0, 0], hipL: [-0.6, 0, 0.1], knL: [1.0, 0, 0], hipR: [-0.6, 0, -0.1], knR: [1.0, 0, 0] });
  P.jabR = pose({ spine: [0.15, -0.55, 0], neck: [0, 0.45, 0], shR: [-1.6, 0, -0.05], elR: [-0.05, 0, 0], shL: [-1.2, 0, 0.35], elL: [-2.05, 0, 0], hipL: [-0.5, 0, 0.1], knL: [0.5, 0, 0], hipR: [0.3, 0, -0.1], knR: [0.2, 0, 0], hy: -0.08 });
  P.jabL = pose({ spine: [0.15, 0.55, 0], neck: [0, -0.45, 0], shL: [-1.6, 0, 0.05], elL: [-0.05, 0, 0], shR: [-1.2, 0, -0.35], elR: [-2.05, 0, 0], hipL: [0.3, 0, 0.1], knL: [0.2, 0, 0], hipR: [-0.5, 0, -0.1], knR: [0.5, 0, 0], hy: -0.08 });
  P.kick = pose({ spine: [-0.35, 0.5, 0.15], neck: [0.3, -0.4, 0], shL: [-0.4, 0, 0.9], elL: [-1.2, 0, 0], shR: [-0.9, 0, -0.6], elR: [-1.8, 0, 0], hipR: [-1.65, 0, -0.25], knR: [0.05, 0, 0], hipL: [0.15, 0, 0.1], knL: [0.35, 0, 0] });
  P.upper = pose({ body: [-0.2, 0, 0], spine: [-0.3, -0.35, 0], neck: [-0.2, 0.3, 0], shR: [-2.85, 0, -0.25], elR: [-0.35, 0, 0], shL: [-0.5, 0, 0.6], elL: [-1.6, 0, 0], hipL: [-0.6, 0, 0.1], knL: [0.7, 0, 0], hipR: [0.4, 0, -0.1], knR: [0.4, 0, 0] });
  P.smash = pose({ body: [0.3, 0, 0], spine: [0.4, 0, 0], neck: [-0.3, 0, 0], shR: [-2.0, 0, 0.35], elR: [-0.3, 0, 0], shL: [-2.0, 0, -0.35], elL: [-0.3, 0, 0], hipL: [-0.5, 0, 0.1], knL: [0.9, 0, 0], hipR: [-0.2, 0, -0.1], knR: [0.6, 0, 0] });
  P.windup = pose({ spine: [-0.1, 0.8, 0], neck: [0, -0.7, 0], shR: [0.4, 0, -0.7], elR: [-1.9, 0, 0], shL: [-1.3, 0, 0.3], elL: [-1.8, 0, 0], hipL: [-0.5, 0, 0.15], knL: [0.6, 0, 0], hipR: [0.3, 0, -0.15], knR: [0.5, 0, 0], hy: -0.1 });
  P.block = pose({ spine: [0.25, 0, 0], neck: [0.15, 0, 0], shL: [-1.35, 0.3, -0.25], elL: [-1.65, 0, 0], shR: [-1.35, -0.3, 0.25], elR: [-1.65, 0, 0], hipL: [-0.35, 0, 0.12], knL: [0.6, 0, 0], hipR: [-0.1, 0, -0.12], knR: [0.5, 0, 0], hy: -0.08 });
  P.charge = pose({ spine: [-0.18, 0, 0], neck: [-0.4, 0, 0], shL: [0.15, 0, 0.55], elL: [-0.7, 0, 0], shR: [0.15, 0, -0.55], elR: [-0.7, 0, 0], hipL: [-0.2, 0, 0.3], knL: [0.55, 0, 0], hipR: [-0.2, 0, -0.3], knR: [0.55, 0, 0], hy: -0.12 });
  P.blastR = pose({ spine: [0, -0.7, 0], neck: [0, 0.6, 0], shR: [-1.57, 0.1, 0], elR: [-0.05, 0, 0], shL: [-0.4, 0, 0.5], elL: [-1.3, 0, 0], hipL: [-0.35, 0, 0.1], knL: [0.4, 0, 0], hipR: [0.2, 0, -0.1], knR: [0.3, 0, 0] });
  P.blastL = pose({ spine: [0, 0.7, 0], neck: [0, -0.6, 0], shL: [-1.57, -0.1, 0], elL: [-0.05, 0, 0], shR: [-0.4, 0, -0.5], elR: [-1.3, 0, 0], hipL: [0.2, 0, 0.1], knL: [0.3, 0, 0], hipR: [-0.35, 0, -0.1], knR: [0.4, 0, 0] });
  P.beamCharge = pose({ spine: [0.05, -1.0, 0], neck: [0, 0.9, 0], shL: [0.1, 0, -0.5], elL: [-1.5, 0, 0], shR: [0.45, 0, -0.15], elR: [-1.35, 0, 0], hipL: [-0.4, 0, 0.25], knL: [0.6, 0, 0], hipR: [0.3, 0, -0.2], knR: [0.5, 0, 0], hy: -0.12 });
  P.beamFire = pose({ spine: [0.1, 0, 0], neck: [0, 0, 0], shL: [-1.5, 0, -0.18], elL: [-0.05, 0, 0], shR: [-1.5, 0, 0.18], elR: [-0.05, 0, 0], hipL: [-0.5, 0, 0.2], knL: [0.6, 0, 0], hipR: [0.35, 0, -0.15], knR: [0.4, 0, 0], hy: -0.1 });
  P.hit = pose({ body: [-0.35, 0, 0], spine: [-0.45, 0, 0], neck: [-0.4, 0, 0], shL: [-0.6, 0, 0.9], elL: [-0.6, 0, 0], shR: [-0.6, 0, -0.9], elR: [-0.6, 0, 0], hipL: [-0.5, 0, 0.1], knL: [0.8, 0, 0], hipR: [-0.2, 0, -0.1], knR: [0.4, 0, 0] });
  P.tumble = pose({ spine: [-0.6, 0, 0], neck: [-0.5, 0, 0], shL: [-2.4, 0, 0.6], elL: [-0.3, 0, 0], shR: [-2.4, 0, -0.6], elR: [-0.3, 0, 0], hipL: [-0.9, 0, 0.3], knL: [1.2, 0, 0], hipR: [-0.3, 0, -0.3], knR: [0.5, 0, 0] });
  P.ko = pose({ body: [-1.5, 0, 0], spine: [-0.1, 0, 0], neck: [0.2, 0.5, 0], shL: [-0.3, 0, 1.2], elL: [-0.3, 0, 0], shR: [-0.2, 0, -1.4], elR: [-0.4, 0, 0], hipL: [-0.3, 0, 0.3], knL: [0.6, 0, 0], hipR: [0, 0, -0.2], knR: [0.2, 0, 0], hy: -0.75 });
  P.transform = pose({ spine: [-0.32, 0, 0], neck: [-0.55, 0, 0], shL: [-0.2, 0, 0.9], elL: [-1.2, 0, 0], shR: [-0.2, 0, -0.9], elR: [-1.2, 0, 0], hipL: [-0.15, 0, 0.32], knL: [0.5, 0, 0], hipR: [-0.15, 0, -0.32], knR: [0.5, 0, 0], hy: -0.12 });
  P.victory = pose({ spine: [-0.1, 0.2, 0], neck: [-0.25, -0.2, 0], shR: [-2.95, 0, -0.25], elR: [-0.25, 0, 0], shL: [0.1, 0, 0.25], elL: [-0.6, 0, 0], hipL: [0.05, 0, 0.12], knL: [0.1, 0, 0], hipR: [0.05, 0, -0.12], knR: [0.1, 0, 0] });
  P.stand = pose({ shL: [0.05, 0, 0.18], elL: [-0.25, 0, 0], shR: [0.05, 0, -0.18], elR: [-0.25, 0, 0], neck: [0.05, 0, 0] });
  P.godwalkA = pose({ spine: [-0.08, 0.05, 0], neck: [-0.12, 0, 0], shL: [0.12, 0, 0.12], elL: [-0.15, 0, 0], shR: [0.12, 0, -0.12], elR: [-0.15, 0, 0] });
  P.raise = pose({ spine: [-0.25, 0, 0], neck: [-0.6, 0, 0], shL: [-3.0, 0, 0.25], elL: [-0.15, 0, 0], shR: [-3.0, 0, -0.25], elR: [-0.15, 0, 0], hipL: [-0.15, 0, 0.25], knL: [0.4, 0, 0], hipR: [-0.15, 0, -0.25], knR: [0.4, 0, 0], hy: -0.08 });
  P.throwF = pose({ spine: [0.35, 0, 0], neck: [0.1, 0, 0], shL: [-1.7, 0, -0.1], elL: [-0.05, 0, 0], shR: [-1.7, 0, 0.1], elR: [-0.05, 0, 0], hipL: [-0.6, 0, 0.15], knL: [0.6, 0, 0], hipR: [0.4, 0, -0.15], knR: [0.3, 0, 0], hy: -0.1 });
  P.point = pose({ spine: [-0.05, -0.25, 0], neck: [-0.1, 0.25, 0], shR: [-1.6, 0.15, 0], elR: [-0.05, 0, 0], shL: [0.1, 0, 0.12], elL: [-0.2, 0, 0], hipL: [0, 0, 0.06], knL: [0.05, 0, 0], hipR: [0, 0, -0.06], knR: [0.05, 0, 0] });
  P.slam = pose({ body: [0.5, 0, 0], spine: [0.5, 0, 0], neck: [-0.4, 0, 0], shL: [-2.6, 0, 0.2], elL: [-0.2, 0, 0], shR: [-2.6, 0, -0.2], elR: [-0.2, 0, 0], hipL: [-1.4, 0, 0.2], knL: [1.8, 0, 0], hipR: [-0.6, 0, -0.2], knR: [1.4, 0, 0] });
  P.kiai = pose({ spine: [-0.2, 0, 0], neck: [-0.3, 0, 0], shL: [-0.4, 0, 1.3], elL: [-0.2, 0, 0], shR: [-0.4, 0, -1.3], elR: [-0.2, 0, 0], hipL: [-0.2, 0, 0.35], knL: [0.6, 0, 0], hipR: [-0.2, 0, -0.35], knR: [0.6, 0, 0], hy: -0.14 });
  P.land = pose({ spine: [0.35, 0, 0], neck: [-0.2, 0, 0], shL: [-0.5, 0, 0.6], elL: [-0.9, 0, 0], shR: [-0.5, 0, -0.6], elR: [-0.9, 0, 0], hipL: [-1.0, 0, 0.2], knL: [1.6, 0, 0], hipR: [-0.5, 0, -0.2], knR: [1.2, 0, 0], hy: -0.35 });
  AW.POSES = P;

  // Course (procédurale)
  AW.runPose = function (ph, amt) {
    const s = Math.sin(ph), c = Math.cos(ph);
    return pose({
      body: [0.35 * amt, 0, 0], spine: [0.1, 0.25 * s, 0], neck: [-0.2, -0.2 * s, 0],
      shL: [0.9 * s, 0, 0.2], elL: [-1.5, 0, 0], shR: [-0.9 * s, 0, -0.2], elR: [-1.5, 0, 0],
      hipL: [-1.0 * s - 0.2, 0, 0.05], knL: [0.4 + 0.9 * Math.max(0, c), 0, 0],
      hipR: [1.0 * s - 0.2, 0, -0.05], knR: [0.4 + 0.9 * Math.max(0, -c), 0, 0], hy: -0.04 + Math.abs(c) * 0.05,
    });
  };

  AW.godwalkPose = function (ph, amt) {
    const s = Math.sin(ph), c = Math.cos(ph);
    return pose({
      body: [0, 0, 0], spine: [-0.08, 0.08 * s, 0], neck: [-0.14, -0.06 * s, 0],
      shL: [0.18 * s * amt + 0.1, 0, 0.12], elL: [-0.15, 0, 0], shR: [-0.18 * s * amt + 0.1, 0, -0.12], elR: [-0.15, 0, 0],
      hipL: [-0.32 * s * amt, 0, 0.03], knL: [0.08 + 0.35 * Math.max(0, c) * amt, 0, 0],
      hipR: [0.32 * s * amt, 0, -0.03], knR: [0.08 + 0.35 * Math.max(0, -c) * amt, 0, 0], hy: Math.abs(c) * 0.02 * amt,
    });
  };
  const KEYS = ['body', ...J10];
  AW.applyPose = function (rig, target, k, dt) {
    const a = 1 - Math.exp(-k * dt);
    KEYS.forEach(key => {
      const t = target[key];
      const o = key === 'body' ? rig.body.rotation : rig.J[key].rotation;
      o.x += (t[0] - o.x) * a; o.y += (t[1] - o.y) * a; o.z += (t[2] - o.z) * a;
    });
    const hy = 0.96 + target.hy;
    rig.J.hips.position.y += (hy - rig.J.hips.position.y) * a;
  };

  const tmpV = new T.Vector3(), upBack = new T.Vector3(0, 0.96, -0.28).normalize();
  AW.updateHair = function (rig, t, flare) {
    rig.flare += (flare - rig.flare) * 0.12;
    const f = rig.flare;
    rig.spikes.forEach((s, i) => {
      if (s.kind === 'crown' || (s.kind === 'bang' && f > 0.01) || s.kind === 'long') {
        const k = s.kind === 'bang' ? f * 0.35 : s.kind === 'long' ? f * 0.85 : f * 0.75;
        tmpV.copy(s.tip).lerp(upBack, k).normalize();
        tmpV.x += Math.sin(t * 9 + i) * 0.03 * (0.3 + f); tmpV.z += Math.cos(t * 7 + i * 2) * 0.02 * (0.3 + f);
        tmpV.normalize();
        s.m.quaternion.setFromUnitVectors(UPV, tmpV);
        s.m.scale.y = 1 + f * 0.35;
      }
    });
    if (rig.J.cape) rig.J.cape.rotation.x = 0.15 + Math.sin(t * 3) * 0.06 + f * 0.3;
    if (rig.J['wing1']) { const w = Math.sin(t * 2.4) * 0.25; rig.J['wing1'].rotation.y = -0.5 - w; rig.J['wing-1'].rotation.y = 0.5 + w; }
    if (rig.J.halo) rig.J.halo.rotation.z = t * 0.5;
    if (rig.J.rings && rig.J.rings.visible) { rig.J.rings.children[0].rotation.z = t * 1.2; rig.J.rings.children[1].rotation.z = -t * 0.8; rig.J.rings.rotation.y = t * 0.3; }
    if (rig.J.pHalo && rig.J.pHalo.visible) rig.J.pHalo.rotation.z = t * 0.25;
    if (rig.J.pWings && rig.J.pWings.visible) { const w = Math.sin(t * 2) * 0.15; rig.J['pWing1'].rotation.y = -0.4 - w; rig.J['pWing-1'].rotation.y = 0.4 + w; }
    if (rig.J.orbs && rig.J.orbs.visible) rig.J.orbs.children.forEach(o => { const a = t * 1.6 + o.userData.k * 0.9; o.position.set(Math.cos(a) * 0.9, Math.sin(a * 1.3) * 0.5, Math.sin(a) * 0.9); });
    rig.J.tail1.rotation.x = Math.sin(t * 4) * 0.1; rig.J.tail2.rotation.x = Math.sin(t * 4 + 1) * 0.12;
  };
})();
