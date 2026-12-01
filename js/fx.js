// AWAKENING — effets visuels (particules, auras, éclairs, ondes de choc, rayons, cratères)
(function () {
  const T = THREE;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const tmpC = new T.Color();

  function pointSystem(n, additive) {
    const g = new T.BufferGeometry();
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
    g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('pcolor', new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('psize', new T.BufferAttribute(size, 1).setUsage(T.DynamicDrawUsage));
    g.setAttribute('palpha', new T.BufferAttribute(alpha, 1).setUsage(T.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    const m = new T.ShaderMaterial({
      uniforms: { scale: { value: 400 } },
      vertexShader: `attribute float psize; attribute float palpha; attribute vec3 pcolor; varying vec3 vC; varying float vA; uniform float scale;
        void main(){ vC = pcolor; vA = palpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(psize * scale / max(-mv.z, 0.1), 220.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: additive
        ? `varying vec3 vC; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float a = clamp(1.0 - d, 0.0, 1.0); a = a * a; gl_FragColor = vec4(vC * (1.0 + a * 0.6), a * vA); }`
        : `varying vec3 vC; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float a = smoothstep(1.0, 0.55, d); gl_FragColor = vec4(vC, a * vA); }`,
      transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
    });
    const pts = new T.Points(g, m); pts.frustumCulled = false;
    const P = { pts, g, n, count: 0, pos, col, size, alpha,
      vel: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n), s0: new Float32Array(n), s1: new Float32Array(n),
      drag: new Float32Array(n), grav: new Float32Array(n), a0: new Float32Array(n) };
    return P;
  }

  function spawn(P, x, y, z, vx, vy, vz, r, g, b, s0, s1, life, drag, grav, a0) {
    if (P.count >= P.n) return;
    const i = P.count++;
    P.pos[i * 3] = x; P.pos[i * 3 + 1] = y; P.pos[i * 3 + 2] = z;
    P.vel[i * 3] = vx; P.vel[i * 3 + 1] = vy; P.vel[i * 3 + 2] = vz;
    P.col[i * 3] = r; P.col[i * 3 + 1] = g; P.col[i * 3 + 2] = b;
    P.s0[i] = s0; P.s1[i] = s1; P.size[i] = s0; P.life[i] = life; P.max[i] = life; P.drag[i] = drag; P.grav[i] = grav; P.a0[i] = a0; P.alpha[i] = a0;
  }

  function updateSystem(P, dt) {
    let i = 0;
    while (i < P.count) {
      P.life[i] -= dt;
      if (P.life[i] <= 0) {
        const j = --P.count;
        if (i !== j) {
          for (let k = 0; k < 3; k++) { P.pos[i * 3 + k] = P.pos[j * 3 + k]; P.vel[i * 3 + k] = P.vel[j * 3 + k]; P.col[i * 3 + k] = P.col[j * 3 + k]; }
          P.s0[i] = P.s0[j]; P.s1[i] = P.s1[j]; P.life[i] = P.life[j]; P.max[i] = P.max[j]; P.drag[i] = P.drag[j]; P.grav[i] = P.grav[j]; P.a0[i] = P.a0[j];
        }
        continue;
      }
      const d = Math.max(0, 1 - P.drag[i] * dt);
      P.vel[i * 3] *= d; P.vel[i * 3 + 1] = P.vel[i * 3 + 1] * d - P.grav[i] * dt; P.vel[i * 3 + 2] *= d;
      P.pos[i * 3] += P.vel[i * 3] * dt; P.pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt; P.pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
      const t = 1 - P.life[i] / P.max[i];
      P.size[i] = P.s0[i] + (P.s1[i] - P.s0[i]) * t;
      P.alpha[i] = P.a0[i] * (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85);
      i++;
    }
    P.g.setDrawRange(0, P.count);
    P.g.attributes.position.needsUpdate = true; P.g.attributes.pcolor.needsUpdate = true;
    P.g.attributes.psize.needsUpdate = true; P.g.attributes.palpha.needsUpdate = true;
  }

  const AURA_VS = `uniform float time; uniform float power; varying float vH; varying vec3 vN; varying vec3 vV;
    void main(){ vec3 p = position; float h = p.y * 0.5 + 0.5;
      float n = sin(p.x * 7.0 + time * 9.0) * sin(p.z * 6.0 - time * 7.0) + sin(time * 13.0 + p.y * 9.0 + p.x * 3.0) * 0.5;
      p.y += max(0.0, p.y) * (0.45 + 0.35 * n) * power * 0.8; p.xz *= 1.0 + 0.1 * n * power;
      vH = h; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
  const AURA_FS = `uniform vec3 color; uniform vec3 color2; uniform float intensity; uniform float time; varying float vH; varying vec3 vN; varying vec3 vV;
    void main(){ float f = 1.0 - abs(dot(vN, vV)); f = pow(f, 2.4);
      float flick = 0.7 + 0.3 * sin(time * 31.0 + vH * 23.0);
      float a = f * intensity * flick * (0.25 + 0.55 * vH) * 0.7;
      vec3 c = mix(color, color2, smoothstep(0.4, 1.0, f));
      gl_FragColor = vec4(c * 1.3, a); }`;

  class FX {
    constructor(scene, quality) {
      this.scene = scene;
      this.q = quality;
      this.glow = pointSystem([900, 1800, 2600][quality], true);
      this.dust = pointSystem([300, 600, 900][quality], false);
      scene.add(this.glow.pts); scene.add(this.dust.pts);
      this.rings = []; this.spheres = []; this.craters = []; this.debris = []; this.anim = [];
      this.light = new T.PointLight(0xffffff, 0, 60, 1.6); scene.add(this.light);
      this.lightI = 0;
      const ringG = new T.RingGeometry(0.75, 1, 48);
      for (let i = 0; i < 14; i++) {
        const m = new T.Mesh(ringG, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
        m.visible = false; m.frustumCulled = false; scene.add(m); this.rings.push({ m, t: 0, d: 1, s0: 1, s1: 2, a: 1 });
      }
      const sphG = new T.SphereGeometry(1, 20, 14);
      for (let i = 0; i < 12; i++) {
        const m = new T.Mesh(sphG, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
        m.visible = false; m.frustumCulled = false; scene.add(m); this.spheres.push({ m, t: 0, d: 1, s0: 1, s1: 2, a: 1 });
      }
      // cratères
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      gr.addColorStop(0, 'rgba(20,12,8,0.85)'); gr.addColorStop(0.55, 'rgba(40,26,18,0.7)'); gr.addColorStop(0.75, 'rgba(90,70,55,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      const ct = new T.CanvasTexture(c);
      const cg = new T.CircleGeometry(1, 24); cg.rotateX(-Math.PI / 2);
      for (let i = 0; i < 16; i++) {
        const m = new T.Mesh(cg, new T.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        m.visible = false; scene.add(m); this.craters.push({ m, t: 0 });
      }
      this.craterI = 0;
      const dg = new T.DodecahedronGeometry(1, 0);
      for (let i = 0; i < 40; i++) {
        const m = new T.Mesh(dg, AW.toon(0x886655)); m.add(new T.Mesh(dg, AW.outlineMat(0.08)));
        m.visible = false; scene.add(m); this.debris.push({ m, v: new T.Vector3(), w: new T.Vector3(), t: 0 });
      }
      this.debrisI = 0;
      // projectiles
      this.blastPool = [];
      this.coreG = new T.SphereGeometry(1, 14, 10);
    }

    setScale(h) { this.glow.pts.material.uniforms.scale.value = h * 0.55; this.dust.pts.material.uniforms.scale.value = h * 0.55; }

    // o: pos, color, count, speed, spread, size[a,b], life[a,b], drag, grav, vel, up, additive
    emit(o) {
      const P = o.dust ? this.dust : this.glow;
      const n = Math.ceil((o.count || 10) * (this.q === 0 ? 0.5 : this.q === 1 ? 0.8 : 1));
      tmpC.set(o.color || 0xffffff);
      const sp = o.speed || 0, spr = o.spread || 0;
      for (let i = 0; i < n; i++) {
        let dx = rnd(-1, 1), dy = rnd(-1, 1), dz = rnd(-1, 1); const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
        const s = sp * rnd(0.4, 1);
        const vx = (o.vel ? o.vel.x : 0) + dx * s, vy = (o.vel ? o.vel.y : 0) + dy * s + (o.up || 0) * rnd(0.5, 1), vz = (o.vel ? o.vel.z : 0) + dz * s;
        const v = o.vary || 0;
        spawn(P, o.pos.x + dx * spr * Math.random(), o.pos.y + dy * spr * Math.random(), o.pos.z + dz * spr * Math.random(), vx, vy, vz,
          Math.min(1, tmpC.r + rnd(-v, v)), Math.min(1, tmpC.g + rnd(-v, v)), Math.min(1, tmpC.b + rnd(-v, v)),
          o.size ? rnd(o.size[0], o.size[1]) : 0.5, o.size1 !== undefined ? o.size1 : (o.size ? o.size[0] * 0.2 : 0.1),
          o.life ? rnd(o.life[0], o.life[1]) : 0.5, o.drag || 0, o.grav || 0, o.alpha || 1);
      }
    }

    ring(pos, color, s0, s1, dur, opts = {}) {
      const r = this.rings.find(r => !r.m.visible) || this.rings[0];
      r.m.visible = true; r.m.position.copy(pos); r.m.material.color.set(color);
      if (opts.ground) r.m.rotation.set(-Math.PI / 2, 0, 0);
      else if (opts.quat) r.m.quaternion.copy(opts.quat);
      else if (AW.camera) r.m.quaternion.copy(AW.camera.quaternion);
      r.t = 0; r.d = dur; r.s0 = s0; r.s1 = s1; r.a = opts.alpha || 0.9; r.m.scale.setScalar(s0);
    }

    sphere(pos, color, s0, s1, dur, alpha = 0.9) {
      const r = this.spheres.find(r => !r.m.visible) || this.spheres[0];
      r.m.visible = true; r.m.position.copy(pos); r.m.material.color.set(color);
      r.t = 0; r.d = dur; r.s0 = s0; r.s1 = s1; r.a = alpha; r.m.scale.setScalar(s0);
    }

    flash(pos, color, intensity) {
      this.light.position.copy(pos); this.light.color.set(color);
      this.lightI = Math.max(this.lightI, intensity);
    }

    crater(x, y, z, size) {
      const c = this.craters[this.craterI++ % this.craters.length];
      c.m.visible = true; c.m.position.set(x, y + 0.04, z); c.m.scale.setScalar(size); c.m.material.opacity = 1; c.t = 25;
    }

    rocks(pos, color, n, power) {
      for (let i = 0; i < n; i++) {
        const d = this.debris[this.debrisI++ % this.debris.length];
        d.m.visible = true; d.m.position.copy(pos); d.m.material.color.set(color);
        d.m.scale.setScalar(rnd(0.12, 0.4) * (power > 20 ? 1.4 : 1));
        d.v.set(rnd(-1, 1) * power * 0.5, rnd(0.5, 1) * power, rnd(-1, 1) * power * 0.5);
        d.w.set(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)); d.t = rnd(2.5, 4);
      }
    }

    // Explosion complète
    explode(pos, color, size, groundY) {
      const cd = AW.camera ? AW.camera.position.distanceTo(pos) : 99;
      const lim = Math.max(0.4, Math.min(1, (cd - 1.5) / (size * 1.4))); // évite qu'une explosion recouvre l'écran
      this.sphere(pos, 0xffffff, size * 0.2 * lim, size * 0.8 * lim, 0.25, 0.9);
      this.sphere(pos, color, size * 0.3 * lim, size * 1.3 * lim, 0.5, 0.6 * lim + 0.1);
      this.emit({ pos, color, count: 30 + size * 6, speed: size * 9, size: [0.4, 1.2 + size * 0.15], life: [0.3, 0.8], drag: 3, vary: 0.15 });
      this.emit({ pos, color: 0xffffff, count: 12, speed: size * 14, size: [0.2, 0.4], life: [0.2, 0.5], drag: 2 });
      this.flash(pos, color, 2 + size * 0.6);
      if (groundY !== undefined && pos.y - groundY < size * 1.5) {
        this.ring(new T.Vector3(pos.x, groundY + 0.15, pos.z), color, size * 0.3, size * 2.6, 0.55, { ground: true });
        this.emit({ dust: true, pos: new T.Vector3(pos.x, groundY + 0.4, pos.z), color: AW.world ? AW.world.dustColor : 0x9a8070, count: 14 + size * 3, speed: size * 4, up: 2, size: [1.2, 2.2], size1: 3.5, life: [0.8, 1.6], drag: 2, alpha: 0.6 });
      }
    }

    hitSpark(pos, color, big, L = 0) {
      const k = 1 + L * 1.6;
      this.emit({ pos, color: 0xffffff, count: (big ? 18 : 8) * k, speed: (big ? 16 : 10) * (1 + L * 0.6), size: [0.15, 0.35 * k], life: [0.1, 0.25], drag: 6 });
      this.emit({ pos, color, count: (big ? 14 : 6) * k, speed: (big ? 10 : 6) * (1 + L * 0.6), size: [0.4 * k, 0.8 * k], life: [0.15, 0.3 + L * 0.2], drag: 5 });
      this.sphere(pos, 0xffffff, 0.2, (big ? 1.4 : 0.8) * (1 + L * 0.8), 0.12, 0.9);
      if (L > 0.15) { this.sphere(pos, color, 0.3, (big ? 2.2 : 1.3) * (1 + L), 0.18, 0.5); this.ring(pos, color, 0.3, (big ? 4 : 2.2) * (1 + L), 0.22, { alpha: 0.8 }); }
      if (L > 0.4 && big) this.flash(pos, color, 2 + L * 3);
    }

    // ----- Aura -----
    createAura(color, color2) {
      const mat = new T.ShaderMaterial({
        uniforms: { time: { value: 0 }, power: { value: 0 }, intensity: { value: 0 }, color: { value: new T.Color(color) }, color2: { value: new T.Color(color2 || 0xffffff) } },
        vertexShader: AURA_VS, fragmentShader: AURA_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide,
      });
      const m = new T.Mesh(new T.SphereGeometry(1, 24, 18), mat);
      m.scale.set(0.75, 1.15, 0.75); m.position.y = 1.0; m.frustumCulled = false; m.renderOrder = 5;
      return m;
    }

    createLightning(color) {
      const n = 4 * 6 * 2;
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
      const l = new T.LineSegments(g, new T.LineBasicMaterial({ color, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }));
      l.frustumCulled = false; l.visible = false;
      l.userData.t = 0;
      return l;
    }
    regenLightning(l, h, r) {
      const a = l.geometry.attributes.position.array; let k = 0;
      for (let b = 0; b < 4; b++) {
        let x = rnd(-r, r), y = rnd(0.2, h), z = rnd(-r, r);
        for (let s = 0; s < 6; s++) {
          const nx = x + rnd(-0.25, 0.25), ny = y + rnd(-0.3, 0.3), nz = z + rnd(-0.25, 0.25);
          a[k++] = x; a[k++] = y; a[k++] = z; a[k++] = nx; a[k++] = ny; a[k++] = nz;
          x = nx; y = ny; z = nz;
        }
      }
      l.geometry.attributes.position.needsUpdate = true;
    }

    // ----- Projectiles -----
    getBlast(color, size) {
      let b = this.blastPool.find(b => !b.visible);
      if (!b) {
        b = new T.Group();
        const core = new T.Mesh(this.coreG, new T.MeshBasicMaterial({ color: 0xffffff }));
        const glow = new T.Mesh(this.coreG, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false }));
        core.scale.setScalar(0.5); b.add(core); b.add(glow); b.userData.glow = glow; b.frustumCulled = false;
        this.scene.add(b); this.blastPool.push(b);
      }
      b.visible = true; b.userData.glow.material.color.set(color); b.scale.setScalar(size);
      return b;
    }

    createBeam(color) {
      const g = new T.Group();
      const cyl = new T.CylinderGeometry(1, 1, 1, 16, 1, true); cyl.translate(0, 0.5, 0); cyl.rotateX(Math.PI / 2);
      const core = new T.Mesh(cyl, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }));
      const outer = new T.Mesh(cyl, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      const outer2 = new T.Mesh(cyl, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      const head = new T.Mesh(this.coreG, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }));
      const headCore = new T.Mesh(this.coreG, new T.MeshBasicMaterial({ color: 0xffffff }));
      const muzzle = new T.Mesh(this.coreG, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false }));
      [core, outer, outer2, head, headCore, muzzle].forEach(m => { m.frustumCulled = false; g.add(m); });
      g.userData = { core, outer, outer2, head, headCore, muzzle };
      g.visible = false; this.scene.add(g);
      g.setBeam = (len, w, t) => {
        const u = g.userData; const fl = 1 + Math.sin(t * 60) * 0.08;
        u.core.scale.set(w * 0.45 * fl, w * 0.45 * fl, len); u.outer.scale.set(w * fl, w * fl, len); u.outer2.scale.set(w * 1.6, w * 1.6, len);
        u.head.position.z = len; u.head.scale.setScalar(w * 2.2 * fl); u.headCore.position.z = len; u.headCore.scale.setScalar(w * 1.1);
        u.muzzle.scale.setScalar(w * 1.8 * fl);
      };
      return g;
    }

    update(dt, camera) {
      updateSystem(this.glow, dt); updateSystem(this.dust, dt);
      this.rings.forEach(r => {
        if (!r.m.visible) return; r.t += dt; const k = r.t / r.d;
        if (k >= 1) { r.m.visible = false; return; }
        const e = 1 - Math.pow(1 - k, 3);
        r.m.scale.setScalar(r.s0 + (r.s1 - r.s0) * e); r.m.material.opacity = r.a * (1 - k);
      });
      this.spheres.forEach(r => {
        if (!r.m.visible) return; r.t += dt; const k = r.t / r.d;
        if (k >= 1) { r.m.visible = false; return; }
        const e = 1 - Math.pow(1 - k, 2);
        r.m.scale.setScalar(r.s0 + (r.s1 - r.s0) * e); r.m.material.opacity = r.a * (1 - k * k);
      });
      this.craters.forEach(c => {
        if (!c.m.visible) return; c.t -= dt;
        if (c.t < 3) c.m.material.opacity = Math.max(0, c.t / 3);
        if (c.t <= 0) c.m.visible = false;
      });
      const W = AW.world;
      this.debris.forEach(d => {
        if (!d.m.visible) return; d.t -= dt;
        d.v.y -= 30 * dt; d.m.position.addScaledVector(d.v, dt);
        d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt;
        const gy = W ? W.groundY(d.m.position.x, d.m.position.z) : 0;
        if (d.m.position.y < gy + 0.1) { d.m.position.y = gy + 0.1; d.v.y *= -0.35; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.6); }
        if (d.t < 0.5) d.m.scale.multiplyScalar(0.9);
        if (d.t <= 0) d.m.visible = false;
      });
      this.lightI *= Math.exp(-dt * 7);
      this.light.intensity = this.lightI;
    }

    clear() {
      this.glow.count = 0; this.dust.count = 0;
      [...this.rings, ...this.spheres].forEach(r => { r.m.visible = false; });
      this.craters.forEach(c => { c.m.visible = false; });
      this.debris.forEach(d => { d.m.visible = false; });
      this.blastPool.forEach(b => { b.visible = false; });
      this.lightI = 0;
    }
  }
  AW.FX = FX;
})();
