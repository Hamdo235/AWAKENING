// AWAKENING — les pouvoirs automatiques et leurs fusions (chacun a sa propre forme d'attaque)
(function () {
  const AW = window.AW, R = AW.R;
  const W = AW.powers = {};
  const col = el => AW.ELEMENTS[el].color;
  let ghosts = [];
  W.clear = () => { for (const g of ghosts) R.scene.remove(g); ghosts = []; W.hole = null; };
  W.dropState = ids => {};

  const G = () => AW.G;
  function explode(x, z, r, dmg, els, c, kb = 6) {
    G().near(x, z, r, e => G().hit(e, dmg, els, { kb, fx: x, fz: z }));
    R.flashDisc(x, z, r, c, 0.25); R.shock(x, z, r, c, 0.3); R.emit(x, 1, z, c, 14, r * 3, 0.45, 0.7, 2);
  }
  function burn(x, z, r, dps, t, els, c) { G().zones.push({ x, z, r, dps, t, tick: 0.1, els, col: c }); }
  function segHit(x1, z1, x2, z2, w, fn) { // ennemis touchés par un segment
    const dx = x2 - x1, dz = z2 - z1, L2 = dx * dx + dz * dz || 1;
    for (const e of G().enemies) {
      if (e.dead) continue; let t = ((e.x - x1) * dx + (e.z - z1) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = x1 + dx * t - e.x, pz = z1 + dz * t - e.z; if (px * px + pz * pz < (w + e.r) ** 2) fn(e);
    }
  }
  W.segHit = segHit; W.explode = explode;
  function chain(P, n, range, hop, dmg, els, c, each) {
    let cx = P.x, cz = P.z; const hit = new Set(), pts = [P.x, P.z];
    for (let k = 0; k < n; k++) {
      const e = G().nearest(cx, cz, k ? hop : range, hit); if (!e) break;
      hit.add(e); pts.push(e.x, e.z); G().hit(e, dmg, els, {}); if (each) each(e); cx = e.x; cz = e.z;
    }
    if (pts.length > 2) { R.boltFx(pts, c, 0.42); AW.audio.zap(); }
    return pts.length > 2;
  }
  function shoot(P, e, spd, c, size, onHit, o = {}) {
    const dx = e.x - P.x, dz = e.z - P.z, l = Math.hypot(dx, dz) || 1;
    G().pshots.push(Object.assign({ x: P.x, z: P.z, vx: dx / l * spd, vz: dz / l * spd, life: 1.4, r: 0.5, col: c, size, onHit, target: e, homing: true }, o));
  }

  const PW = {
    braise(p, S, dt, P, st) {
      p.t -= dt * st.rate; if (p.t > 0) return;
      const ts = G().nearestN(P.x, P.z, S.n, 18); if (!ts.length) { p.t = 0.2; return; }
      for (let i = 0; i < S.n; i++) { const e = ts[i % ts.length]; shoot(P, e, 22, 0xff7a3a, 1.3, (x, z) => { explode(x, z, S.r * st.area, S.dmg, ['feu'], 0xff6a2a); if (S.burn) burn(x, z, S.r * 0.7 * st.area, S.dmg * 0.5, 2, ['feu'], 0xff6a2a); }); }
      p.t = S.cd; AW.audio.blast('fire');
    },
    arc(p, S, dt, P, st) {
      p.t -= dt * st.rate; if (p.t > 0) return;
      p.t = chain(P, S.n, S.range, 7, S.dmg, ['foudre'], 0x4ad6ff) ? S.cd : 0.2;
    },
    orbite(p, S, dt, P, st) {
      p.a = (p.a || 0) + dt * S.spin; const r = S.r * st.area, now = G().clock;
      for (let i = 0; i < S.n; i++) {
        const a = p.a + i / S.n * Math.PI * 2, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
        R.block(x, 1.1, z, 1, a * 2, 0xc77dff);
        G().near(x, z, 0.7, e => { if (e.orbT > now) return; e.orbT = now + 0.45; G().hit(e, S.dmg, ['tele'], { kb: 9 }); R.emit(x, 1, z, 0xc77dff, 3, 4, 0.3, 0.5); });
      }
    },
    puits(p, S, dt, P, st) {
      p.t -= dt * st.rate;
      if (p.t <= 0) {
        const ts = G().nearestN(P.x, P.z, 6, 16); if (!ts.length) { p.t = 0.3; return; }
        const e = AW.pick(ts); p.wells = p.wells || []; p.wells.push({ x: e.x, z: e.z, t: S.dur, tick: 0 }); p.t = S.cd; AW.audio.grav();
      }
      if (!p.wells) return;
      for (let i = p.wells.length - 1; i >= 0; i--) {
        const w = p.wells[i], r = S.r * st.area; w.t -= dt; w.tick -= dt;
        G().near(w.x, w.z, r, e => { if (e.boss || (e.d && e.d.convoy)) return; const dx = w.x - e.x, dz = w.z - e.z, l = Math.hypot(dx, dz) || 1; e.x += dx / l * Math.min(l, 7 * dt); e.z += dz / l * Math.min(l, 7 * dt); });
        if (w.tick <= 0) { w.tick = 0.3; G().near(w.x, w.z, r, e => G().hit(e, S.dmg, ['gravite'], { nonum: Math.random() < 0.6 })); }
        R.dark(w.x, w.z, r * 0.55); R.ring(w.x, w.z, r, 0x6f7bff, 0.6); R.ring(w.x, w.z, r * (0.3 + (w.t * 2 % 1) * 0.7), 0x6f7bff, 0.5);
        if (Math.random() < 0.7) { const a = Math.random() * 6.28; R.emit(w.x + Math.cos(a) * r, 0.5, w.z + Math.sin(a) * r, 0x6f7bff, 1, 0.2, 0.5, 0.5); }
        if (w.t <= 0) { p.wells.splice(i, 1); R.shock(w.x, w.z, r, 0x6f7bff, 0.3); }
      }
    },
    sablier(p, S, dt, P, st) {
      p.t -= dt * st.rate; if (p.t > 0) return; p.t = S.cd;
      const r = S.r * st.area;
      G().near(P.x, P.z, r, e => G().hit(e, S.dmg, ['temps'], { slow: S.slow, slowT: 2.2 }));
      if (S.erase) { const sh = G().eshots; for (let i = sh.length - 1; i >= 0; i--) if ((sh[i].x - P.x) ** 2 + (sh[i].z - P.z) ** 2 < r * r) { R.emit(sh[i].x, 1, sh[i].z, 0xffd04a, 2, 2, 0.3, 0.4); sh.splice(i, 1); } }
      R.shock(P.x, P.z, r, 0xffd04a, 0.55); R.flashDisc(P.x, P.z, r, 0xffd04a, 0.4); AW.audio.tick();
    },
    faille(p, S, dt, P, st) {
      p.t -= dt * st.rate; if (p.t > 0) return;
      const ts = G().nearestN(P.x, P.z, 6, 15); if (!ts.length) { p.t = 0.25; return; }
      p.t = S.cd;
      for (let i = 0; i < S.n; i++) {
        const e = ts[i % ts.length], a = Math.atan2(e.z - P.z, e.x - P.x) + AW.rnd(-0.7, 0.7) + (i ? Math.PI / 2 : 0), L = S.len * st.area / 2;
        const x1 = e.x - Math.cos(a) * L, z1 = e.z - Math.sin(a) * L, x2 = e.x + Math.cos(a) * L, z2 = e.z + Math.sin(a) * L;
        R.timed(0.2, k => R.quad(x1, z1, x2, z2, 0.12, 0x3dffb5, 0.8));
        G().later(0.2 + i * 0.06, () => { segHit(x1, z1, x2, z2, 0.9, o => G().hit(o, S.dmg, ['espace'], {})); R.lineFx(x1, z1, x2, z2, 1.4, 0x3dffb5, 0.25); R.emit((x1 + x2) / 2, 1, (z1 + z2) / 2, 0x3dffb5, 12, 8, 0.4, 0.6); AW.audio.slash(); });
      }
    },
    neant(p, S, dt, P, st) {
      const r = S.r * st.area; p.tk = (p.tk || 0) - dt;
      R.dark(P.x, P.z, r, 0.6, 0.05); R.ring(P.x, P.z, r, 0xff4fd8, 0.55); R.ring(P.x, P.z, r * (1 - (G().clock * 0.8 % 1)), 0xff4fd8, 0.3);
      if (p.tk > 0) return; p.tk = 0.25; let dealt = 0;
      G().near(P.x, P.z, r, e => { dealt += G().hit(e, S.dps * 0.25, ['vide'], { nonum: Math.random() < 0.7 }); });
      if (dealt) P.hp = Math.min(P.maxHp, P.hp + Math.min(4, dealt * S.steal));
    },
    // --- fusions ---
    plasma(p, S, dt, P, st) {
      p.t -= dt * st.rate; if (p.t > 0) return;
      p.t = chain(P, S.n, S.range, 8, S.dmg * 0.5, ['feu', 'foudre'], 0xffb070, e => explode(e.x, e.z, S.r * st.area, S.dmg * 0.6, ['feu', 'foudre'], 0xff8a3a, 4)) ? S.cd : 0.2;
    },
    meteore(p, S, dt, P, st) {
      p.t -= dt * st.rate; if (p.t > 0) return;
      const ts = G().nearestN(P.x, P.z, 8, 20); if (!ts.length) { p.t = 0.3; return; } p.t = S.cd;
      const e = AW.pick(ts), x = e.x, z = e.z, r = S.r * st.area;
      R.timed(0.55, k => { R.ring(x, z, r, 0xff6a2a, 0.7); R.disc(x, z, r * k, 0xff6a2a, 0.25); R.spark(x - 6 * (1 - k), 1 + 14 * (1 - k), z - 4 * (1 - k), 0xffb070, 3, 1); });
      G().later(0.55, () => { explode(x, z, r, S.dmg, ['feu', 'gravite'], 0xff6a2a, 10); burn(x, z, r * 0.8, S.dmg * 0.25, 2.5, ['feu', 'gravite'], 0xff4a1a); AW.audio.boom(1); G().shake = Math.max(G().shake, 0.25); });
    },
    railgun(p, S, dt, P, st) {
      p.t -= dt * st.rate; if (p.t > 0) return;
      const ts = G().nearestN(P.x, P.z, S.n, 26); if (!ts.length) { p.t = 0.2; return; } p.t = S.cd;
      for (const e of ts) {
        const a = Math.atan2(e.z - P.z, e.x - P.x), x2 = P.x + Math.cos(a) * S.len, z2 = P.z + Math.sin(a) * S.len;
        segHit(P.x, P.z, x2, z2, 0.8 * st.area, o => G().hit(o, S.dmg, ['foudre', 'tele'], { kb: 5 }));
        R.lineFx(P.x, P.z, x2, z2, 1.2 * st.area, 0x9ad0ff, 0.22);
      }
      AW.audio.blast('laser');
    },
    singularite(p, S, dt, P, st) {
      p.a = (p.a || 0) + dt * 1.3; p.tk = (p.tk || 0) - dt; const tick = p.tk <= 0; if (tick) p.tk = 0.25;
      for (let i = 0; i < S.n; i++) {
        const a = p.a + i / S.n * Math.PI * 2, x = P.x + Math.cos(a) * S.orbit * st.area, z = P.z + Math.sin(a) * S.orbit * st.area, r = S.r * st.area;
        R.dark(x, z, r * 0.45); R.ring(x, z, r, 0x9a7bff, 0.6);
        G().near(x, z, r, e => { if (!e.boss) { e.x += (x - e.x) * Math.min(1, dt * 3); e.z += (z - e.z) * Math.min(1, dt * 3); } if (tick) G().hit(e, S.dps * 0.25, ['tele', 'gravite'], { nonum: Math.random() < 0.6 }); });
      }
    },
    paradoxe(p, S, dt, P, st) {
      while (ghosts.length < S.n) { const g = R.makeGhost(); g.scale.setScalar(0.9); R.scene.add(g); ghosts.push(g); }
      p.a = (p.a || 0) + dt * 0.9; p.cds = p.cds || [];
      for (let i = 0; i < S.n; i++) {
        const a = p.a + i / S.n * Math.PI * 2, x = P.x + Math.cos(a) * 3.5, z = P.z + Math.sin(a) * 3.5, g = ghosts[i];
        g.position.set(x, 0, z); g.rotation.y = P.face; R.animHumanoid(g, 6, dt); g.visible = true;
        p.cds[i] = (p.cds[i] || Math.random() * S.cd) - dt * st.rate;
        if (p.cds[i] <= 0) { const e = G().nearest(x, z, 16); p.cds[i] = S.cd; if (e) shoot({ x, z }, e, 26, i % 2 ? 0xffd04a : 0x3dffb5, 1, (sx, sz, h) => { if (h) G().hit(h, S.dmg, ['temps', 'espace'], { slow: 0.6, slowT: 1 }); }); }
      }
    },
    flammenoire(p, S, dt, P, st) {
      const r = S.r * st.area; p.tk = (p.tk || 0) - dt;
      R.dark(P.x, P.z, r, 0.7, 0.05); R.ring(P.x, P.z, r, 0xff4fd8, 0.7); R.ring(P.x, P.z, r * 0.92, 0xff6a2a, 0.5);
      if (Math.random() < 0.8) { const a = Math.random() * 6.28, d = Math.random() * r; R.emit(P.x + Math.cos(a) * d, 0.4, P.z + Math.sin(a) * d, Math.random() < 0.5 ? 0xff4fd8 : 0x3a0a2a, 1, 0.5, 0.7, 0.9, 3); }
      if (p.tk > 0) return; p.tk = 0.25; let dealt = 0;
      G().near(P.x, P.z, r, e => { dealt += G().hit(e, S.dps * 0.25, ['vide', 'feu'], { nonum: Math.random() < 0.7 }); });
      if (dealt) P.hp = Math.min(P.maxHp, P.hp + Math.min(3, dealt * 0.01));
    },
    instant(p, S, dt, P, st) {
      p.t -= dt * st.rate; if (p.t > 0) return;
      const ts = G().nearestN(P.x, P.z, S.n, 24); if (!ts.length) { p.t = 0.3; return; } p.t = S.cd;
      AW.ui.flash('#ffe8a0', 0.25); AW.audio.thunder();
      for (const e of ts) { G().hit(e, S.dmg, ['temps', 'foudre'], { freeze: S.freeze }); R.boltFx([e.x - 3, e.z - 9, e.x, e.z], 0xffe070, 0.5, 0.22); R.flashDisc(e.x, e.z, 1.6, 0xffe070, 0.3); }
    },
    horizon(p, S, dt, P, st) {
      p.t -= dt * st.rate; if (p.t > 0) return;
      const e = G().nearest(P.x, P.z, 18); if (!e) { p.t = 0.3; return; } p.t = S.cd;
      const x = e.x, z = e.z, r = S.r * st.area;
      G().near(x, z, r, o => G().hit(o, 1, ['gravite', 'temps'], { freeze: 1.3, nonum: true }));
      R.timed(1.2, k => { R.ring(x, z, r * (1 - k * 0.85), 0xffd04a, 0.8); R.ring(x, z, r, 0x6f7bff, 0.6); R.disc(x, z, r, 0x6f7bff, 0.12); });
      G().later(1.2, () => { explode(x, z, r * 0.9, S.dmg, ['gravite', 'temps'], 0x9a8bff, 0); R.dark(x, z, r * 0.5); AW.audio.boom(1.5); G().shake = Math.max(G().shake, 0.3); });
      AW.audio.grav();
    },
    trounoir(p, S, dt, P, st) {
      if (!p.h) p.h = { x: P.x + 3, z: P.z };
      const h = p.h, ts = G().nearestN(h.x, h.z, 6, 22); let tx = P.x, tz = P.z;
      if (ts.length) { tx = 0; tz = 0; for (const e of ts) { tx += e.x; tz += e.z; } tx /= ts.length; tz /= ts.length; }
      if (Math.hypot(h.x - P.x, h.z - P.z) > 20) { tx = P.x; tz = P.z; }
      const dx = tx - h.x, dz = tz - h.z, l = Math.hypot(dx, dz) || 1, sp = Math.min(l * 3, S.spd);
      h.x += dx / l * sp * dt; h.z += dz / l * sp * dt;
      const r = S.r * st.area; p.tk = (p.tk || 0) - dt; const tick = p.tk <= 0; if (tick) p.tk = 0.25;
      G().near(h.x, h.z, r, e => { if (!e.boss) { const ex = h.x - e.x, ez = h.z - e.z, el = Math.hypot(ex, ez) || 1; e.x += ex / el * Math.min(el, 9 * dt); e.z += ez / el * Math.min(el, 9 * dt); } if (tick) G().hit(e, S.dps * 0.25, ['espace', 'vide'], { nonum: Math.random() < 0.6 }); });
      R.dark(h.x, h.z, r * 0.4); R.ring(h.x, h.z, r * 0.42, 0xffffff, 0.8); R.ring(h.x, h.z, r, 0xff4fd8, 0.45);
      for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28; R.emit(h.x + Math.cos(a) * r, 0.5, h.z + Math.sin(a) * r, 0x3dffb5, 1, 0.3, 0.4, 0.5); }
    },
    eclipse(p, S, dt, P, st) {
      p.a = (p.a || 0) + dt * S.spin; const pulse = 0.65 + 0.35 * Math.sin(G().clock * 2.4), r = S.r * st.area * pulse, now = G().clock;
      for (let i = 0; i < S.n; i++) {
        const a = p.a + i / S.n * Math.PI * 2, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
        R.quad(x - Math.cos(a + 1.57) * 0.8, z - Math.sin(a + 1.57) * 0.8, x + Math.cos(a + 1.57) * 0.8, z + Math.sin(a + 1.57) * 0.8, 0.5, 0xff4fd8, 0.9, 1);
        G().near(x, z, 0.9, e => { if (e.orbT > now) return; e.orbT = now + 0.35; G().hit(e, S.dmg, ['tele', 'vide'], { kb: 5 }); });
      }
    }
  };
  W.update = function (dt, P) {
    const st = G().S;
    for (const p of P.powers) { const d = AW.POWERS[p.id]; PW[p.id](p, d.s(p.lv), dt, P, st); }
    if (!P.powers.some(p => p.id === 'paradoxe')) for (const g of ghosts) g.visible = false;
  };
  W.onKill = function (e) {
    const P = G().P, f = P.powers.find(p => p.id === 'flammenoire');
    if (f && !e.boss) { const S = AW.POWERS.flammenoire.s(f.lv); explode(e.x, e.z, 2.6, S.boom, ['vide', 'feu'], 0xff4fd8, 3); }
  };
})();
