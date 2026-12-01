// AWAKENING — monde : régions procédurales, collisions (boîtes + relief), toits praticables, objets à lancer, fragments, coffres, météo
(function () {
  const T = THREE;
  const V = AW.V, rnd = AW.rnd;
  function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  const SKY_VS = 'varying vec3 vW; void main(){ vW = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }';
  const SKY_FS = `uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform float t; varying vec3 vW;
    void main(){ float h = vW.y; vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.5)) : mix(hor, bot, pow(-h, 0.4));
      float n = sin(vW.x * 40.0 + t * 0.05) * sin(vW.z * 37.0) * sin(vW.y * 50.0); c += vec3(0.02) * n;
      gl_FragColor = vec4(c, 1.0); }`;

  class World {
    constructor(scene) {
      this.scene = scene; this.group = new T.Group(); scene.add(this.group);
      this.hemi = new T.HemisphereLight(0xffffff, 0x404040, 0.8); scene.add(this.hemi);
      this.sun = new T.DirectionalLight(0xffffff, 0.9); this.sun.position.set(60, 100, 40); scene.add(this.sun);
      this.sky = new T.Mesh(new T.SphereGeometry(900, 32, 16), new T.ShaderMaterial({ uniforms: { top: { value: new T.Color() }, hor: { value: new T.Color() }, bot: { value: new T.Color() }, t: { value: 0 } }, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: T.BackSide, depthWrite: false }));
      this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
      scene.fog = new T.Fog(0x000000, 50, 300);
      this.boxes = []; this.grid = new Map(); this.props = []; this.pickups = []; this.portals = []; this.spinners = []; this.emitters = [];
      this.id = null; this.dustColor = 0x808080; this.rockColor = 0x707070;
    }

    // ---------- relief ----------
    terrain(x, z) {
      const g = this.gen, s = this.seedOff || 0;
      switch (g) {
        case 'temple': { const r = Math.hypot(x, z); return Math.max(0, 6 * Math.sin(x * 0.03 + s) * Math.cos(z * 0.028)) + (r > 120 ? (r - 120) * 0.8 : 0); }
        case 'forest': { const r = Math.hypot(x, z); return 2.2 * Math.sin(x * 0.05 + s) * Math.cos(z * 0.045) + 1.2 * Math.sin(x * 0.11 - z * 0.08) + (r > 118 ? (r - 118) * 1.2 : 0); }
        case 'mountains': { const r = Math.hypot(x, z); const peak = Math.max(0, 1 - Math.hypot(x - 20, z + 30) / 90) * 55; return peak + 6 * Math.sin(x * 0.04) * Math.cos(z * 0.05) + (r > 135 ? (r - 135) * 1.5 : 0); }
        case 'rift': case 'void': return -80;
        default: { const r = Math.hypot(x, z); return r > this.size ? (r - this.size) * 1.2 : 0; }
      }
    }
    // sol sous un point (relief ou toit d'une boîte)
    groundAt(x, z, y = 9999) {
      let g = this.terrain(x, z);
      const cell = this.grid.get(this.key(x, z));
      if (cell) for (const b of cell) { if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.top <= y + 0.7 && b.top > g) g = b.top; }
      return g;
    }
    groundY(x, z) { return this.groundAt(x, z); }
    key(x, z) { return Math.floor(x / 16) + ',' + Math.floor(z / 16); }
    addBox(x, z, w, d, h, y0 = null, o = {}) {
      const base = y0 === null ? this.terrain(x, z) - 0.5 : y0;
      const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, bottom: base, top: base + h + (y0 === null ? 0.5 : 0), solid: o.solid !== false };
      this.boxes.push(b);
      for (let gx = Math.floor(b.x0 / 16); gx <= Math.floor(b.x1 / 16); gx++) for (let gz = Math.floor(b.z0 / 16); gz <= Math.floor(b.z1 / 16); gz++) {
        const k = gx + ',' + gz; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(b);
      }
      return b;
    }
    // collision cylindre/boîtes ; renvoie la normale du mur touché (pour le rebond mural)
    collide(pos, r, h = 1.8) {
      let wall = null;
      const cell = this.grid.get(this.key(pos.x, pos.z)); if (!cell) return null;
      const near = new Set(cell);
      [[r, 0], [-r, 0], [0, r], [0, -r]].forEach(([dx, dz]) => { const c = this.grid.get(this.key(pos.x + dx, pos.z + dz)); if (c) c.forEach(b => near.add(b)); });
      for (const b of near) {
        if (!b.solid || pos.y >= b.top - 0.35 || pos.y + h <= b.bottom) continue;
        if (pos.x < b.x0 - r || pos.x > b.x1 + r || pos.z < b.z0 - r || pos.z > b.z1 + r) continue;
        const dl = pos.x - (b.x0 - r), dr = (b.x1 + r) - pos.x, db = pos.z - (b.z0 - r), df = (b.z1 + r) - pos.z;
        const m = Math.min(dl, dr, db, df);
        if (m === dl) { pos.x = b.x0 - r; wall = V(-1, 0, 0); } else if (m === dr) { pos.x = b.x1 + r; wall = V(1, 0, 0); }
        else if (m === db) { pos.z = b.z0 - r; wall = V(0, 0, -1); } else { pos.z = b.z1 + r; wall = V(0, 0, 1); }
      }
      return wall;
    }
    // rayon (caméra) contre les boîtes : distance du premier obstacle
    raycast(o, d, maxT) {
      let best = maxT;
      for (const b of this.boxes) {
        if (!b.solid) continue;
        let t0 = 0, t1 = best;
        const ax = [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.bottom, b.top], [o.z, d.z, b.z0, b.z1]];
        let hit = true;
        for (const [p, dd, mn, mx] of ax) {
          if (Math.abs(dd) < 1e-6) { if (p < mn || p > mx) { hit = false; break; } continue; }
          let ta = (mn - p) / dd, tb = (mx - p) / dd; if (ta > tb) { const tt = ta; ta = tb; tb = tt; }
          t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { hit = false; break; }
        }
        if (hit && t0 < best) best = t0;
      }
      return best;
    }

    // ---------- construction d'une région ----------
    build(id) {
      this.clear();
      const R = AW.REGIONS[id]; this.id = id; this.R = R; this.gen = R.gen; this.size = R.size; this.seedOff = AW.REGION_ORDER.indexOf(id) * 1.7;
      const u = this.sky.material.uniforms; u.top.value.set(R.sky[0]); u.hor.value.set(R.sky[1]); u.bot.value.set(R.sky[2]);
      this.scene.fog.color.set(R.fog); this.scene.fog.near = R.fogN; this.scene.fog.far = R.fogF;
      this.hemi.color.set(R.light); this.hemi.groundColor.set(R.ground); this.sun.color.set(R.light);
      this.dustColor = new T.Color(R.ground).lerp(new T.Color(0xffffff), 0.3).getHex(); this.rockColor = R.ground;
      this.weather = R.weather; this.lightT = 2;
      this.mergeStart();
      this.buildGround(R);
      this['gen_' + R.gen](R, rng(1000 + AW.REGION_ORDER.indexOf(id) * 97));
      this.mergeEnd();
      this.placePickups(id);
      this.spawnPoint = this.spawnPoint || V(0, 0, 0); this.spawnPoint.y = this.groundAt(this.spawnPoint.x, this.spawnPoint.z) + 0.1;
    }
    clear() {
      this.scene.remove(this.group); AW.dispose(this.group);
      this.group = new T.Group(); this.scene.add(this.group);
      this.boxes = []; this.grid = new Map(); this.props = []; this.pickups = []; this.portals = []; this.spinners = []; this.emitters = []; this.spawnPoint = null;
    }
    buildGround(R) {
      const S = this.gen === 'rift' || this.gen === 'void' ? 10 : 400, N = this.gen === 'mountains' || this.gen === 'forest' || this.gen === 'temple' ? 120 : 60;
      if (S === 10) return;
      const g = new T.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, cols = new Float32Array(p.count * 3); const c = new T.Color(), c0 = new T.Color(R.ground), cs = new T.Color(0xf4f8ff);
      const r = rng(7);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), y = this.terrain(x, z); p.setY(i, y);
        c.copy(c0).multiplyScalar(0.85 + r() * 0.25);
        if (this.gen === 'mountains' && y > 18) c.lerp(cs, Math.min(1, (y - 18) / 12));
        if (this.gen === 'city' || this.gen === 'industrial') { const road = Math.abs(((x % 40) + 40) % 40 - 20) < 5 || Math.abs(((z % 40) + 40) % 40 - 20) < 5; if (road) c.multiplyScalar(0.7); }
        if (this.gen === 'lab' || this.gen === 'arena') { const line = Math.abs(((x % 8) + 8) % 8) < 0.2 || Math.abs(((z % 8) + 8) % 8) < 0.2; if (line) c.set(this.R.accent).multiplyScalar(0.5); }
        cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new T.BufferAttribute(cols, 3)); g.computeVertexNormals();
      this.group.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: this.gen !== 'city' })));
    }

    // fusion des boîtes en un seul maillage (1 appel de dessin) + contours
    mergeStart() { this.mPos = []; this.mNor = []; this.mCol = []; this.wPos = []; this.wCol = []; }
    box(x, z, w, d, h, color, y0 = null, o = {}) {
      const b = this.addBox(x, z, w, d, h, y0, o);
      const cx = x, cz = z, y1 = b.bottom, y2 = b.top, c = new T.Color(color);
      const P = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([a, bb, cc]) => [cx + a * w / 2, bb < 0 ? y1 : y2, cz + cc * d / 2]);
      const F = [[0, 3, 2, 1, [0, 0, -1]], [4, 5, 6, 7, [0, 0, 1]], [0, 4, 7, 3, [-1, 0, 0]], [1, 2, 6, 5, [1, 0, 0]], [3, 7, 6, 2, [0, 1, 0]], [0, 1, 5, 4, [0, -1, 0]]];
      F.forEach(([a, bb, cc, dd, n], fi) => {
        const shade = fi === 4 ? 1.08 : fi === 5 ? 0.5 : (fi < 2 ? 0.92 : 0.82);
        [a, bb, cc, a, cc, dd].forEach(k => { this.mPos.push(...P[k]); this.mNor.push(...n); this.mCol.push(c.r * shade, c.g * shade, c.b * shade); });
      });
      if (o.windows) this.windows(cx, cz, w, d, y1, y2, o.windows);
      return b;
    }
    windows(cx, cz, w, d, y1, y2, col) {
      const r = Math.random, c = new T.Color(col);
      for (let y = y1 + 3; y < y2 - 2; y += 3.2) for (const side of [0, 1, 2, 3]) {
        const len = side < 2 ? w : d; const n = Math.floor(len / 3);
        for (let k = 0; k < n; k++) {
          if (r() < 0.45) continue;
          const off = -len / 2 + 1.5 + k * 3; const lit = r() < 0.6 ? 1 : 0.25;
          let x0, z0, x1, z1; const e = 0.05;
          if (side === 0) { x0 = cx + off - 0.6; x1 = cx + off + 0.6; z0 = z1 = cz + d / 2 + e; }
          else if (side === 1) { x0 = cx + off + 0.6; x1 = cx + off - 0.6; z0 = z1 = cz - d / 2 - e; }
          else if (side === 2) { z0 = cz + off + 0.6; z1 = cz + off - 0.6; x0 = x1 = cx + w / 2 + e; }
          else { z0 = cz + off - 0.6; z1 = cz + off + 0.6; x0 = x1 = cx - w / 2 - e; }
          const q = [[x0, y, z0], [x1, y, z1], [x1, y + 1.6, z1], [x0, y + 1.6, z0]];
          [0, 1, 2, 0, 2, 3].forEach(i => { this.wPos.push(...q[i]); this.wCol.push(c.r * lit, c.g * lit, c.b * lit); });
        }
      }
    }
    mergeEnd() {
      if (this.mPos.length) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(this.mPos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.mNor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.mCol, 3));
        const m = new T.Mesh(g, AW.toon(0xffffff, { vertexColors: true })); this.group.add(m);
        const ol = new T.Mesh(g, AW.outlineMat(0.08, this.R.outline || 0x07070d)); this.group.add(ol);
      }
      if (this.wPos.length) {
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.wPos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.wCol, 3));
        this.group.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
      }
      this.mPos = this.mNor = this.mCol = this.wPos = this.wCol = null;
    }
    // objets à lancer (télékinésie)
    prop(x, z, kind) {
      const y = this.groundAt(x, z); let mesh, r = 0.8;
      if (kind === 'car') { mesh = new T.Group(); const b = AW.part(new T.BoxGeometry(2, 0.8, 4), AW.toon([0xc83030, 0x3060c8, 0xe0e0e0, 0x30a060][Math.floor(Math.random() * 4)]), mesh, 0.05); b.position.y = 0.6; const t = AW.part(new T.BoxGeometry(1.7, 0.6, 2), AW.toon(0x202830), mesh, 0.04); t.position.y = 1.3; r = 1.8; }
      else if (kind === 'barrel') { mesh = new T.Group(); const b = AW.part(new T.CylinderGeometry(0.5, 0.5, 1.2, 10), AW.toon(0xc86020), mesh, 0.04); b.position.y = 0.6; r = 0.6; }
      else if (kind === 'rock') { mesh = new T.Group(); const b = AW.part(new T.DodecahedronGeometry(0.9, 0), AW.toon(this.rockColor), mesh, 0.06); b.position.y = 0.8; r = 1; }
      else { mesh = new T.Group(); const b = AW.part(new T.BoxGeometry(1.2, 1.2, 1.2), AW.toon(0x8a6a40), mesh, 0.05); b.position.y = 0.6; r = 0.8; }
      mesh.position.set(x, y, z); mesh.rotation.y = Math.random() * 6; this.group.add(mesh);
      const p = { mesh, pos: mesh.position, r, kind, alive: true, home: V(x, y, z), vel: V(), flying: false };
      this.props.push(p); return p;
    }

    // ---------- générateurs ----------
    gen_city(R, r) {
      for (let gx = -4; gx <= 4; gx++) for (let gz = -4; gz <= 4; gz++) {
        const cx = gx * 40, cz = gz * 40; if (Math.hypot(cx, cz) > 150) continue;
        if (gx === 0 && gz === 0) { this.spawnPoint = V(0, 0, 8); this.box(0, 0, 14, 14, 0.6, 0x5a5a66); continue; } // place centrale
        const n = r() < 0.3 ? 1 : 2 + Math.floor(r() * 2);
        for (let k = 0; k < n; k++) {
          const w = 8 + r() * 10, d = 8 + r() * 10, h = 6 + r() * (Math.hypot(cx, cz) < 60 ? 22 : 40);
          const ox = n === 1 ? 0 : (k % 2 ? 1 : -1) * (14 - w / 2) * 0.9, oz = n === 1 ? 0 : (k > 1 ? 1 : -1) * (14 - d / 2) * 0.9;
          const shade = 0.35 + r() * 0.3; const col = new T.Color(shade * 0.9, shade * 0.95, shade * 1.1).getHex();
          const b = this.box(cx + ox, cz + oz, w, d, h, col, null, { windows: r() < 0.5 ? 0xffd890 : 0x8ae0ff });
          if (r() < 0.4) this.box(cx + ox, cz + oz, w * 0.4, d * 0.4, 2.5, 0x4a4a52, b.top); // édicule sur le toit
        }
        if (r() < 0.5) this.prop(cx + 18, cz + rnd(-10, 10), 'car');
        if (r() < 0.4) this.prop(cx + rnd(-8, 8), cz + 19, 'crate');
        if (r() < 0.3) this.prop(cx + 19, cz + 19, 'barrel');
      }
      this.portals.push({ to: 'industriel', pos: V(-130, 0, 0) });
      this.emitters.push({ kind: 'motes', color: 0xffd890 });
    }
    gen_industrial(R, r) {
      this.spawnPoint = V(0, 0, 0);
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, d = 25 + r() * 110, x = Math.cos(a) * d, z = Math.sin(a) * d;
        const t = r();
        if (t < 0.4) this.box(x, z, 18 + r() * 16, 12 + r() * 10, 8 + r() * 8, 0x6a5a4a, null, { windows: 0xffa040 });
        else if (t < 0.7) { const c = [0xc84a2a, 0x2a6ac8, 0x3a8a4a, 0xc8a02a][Math.floor(r() * 4)]; const st = 1 + Math.floor(r() * 3); for (let k = 0; k < st; k++) this.box(x, z, 3, 7, 3, c, this.terrain(x, z) + k * 3); }
        else { this.box(x, z, 4, 4, 25 + r() * 20, 0x5a4a40); }
      }
      for (let i = 0; i < 24; i++) { const a = r() * Math.PI * 2, d = 12 + r() * 100; this.prop(Math.cos(a) * d, Math.sin(a) * d, r() < 0.5 ? 'barrel' : 'crate'); }
      this.portals.push({ to: 'ville', pos: V(130, 0, 0) }, { to: 'temple', pos: V(-130, 0, 0) });
    }
    gen_temple(R, r) {
      this.spawnPoint = V(0, 0, 60);
      // pyramide à degrés
      for (let k = 0; k < 6; k++) this.box(0, -50, 46 - k * 7, 46 - k * 7, 3, k % 2 ? 0xb8a888 : 0xa89878, this.terrain(0, -50) + k * 3);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; this.box(Math.cos(a) * 40, Math.sin(a) * 40 + 10, 2.5, 2.5, 10 + (i % 3) * 3, 0xc8b898); }
      for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, d = 50 + r() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d; this.box(x, z, 6 + r() * 8, 6 + r() * 8, 2 + r() * 5, 0x9a8a6a); }
      // plateformes flottantes (parcours)
      for (let i = 0; i < 10; i++) { const a = i * 0.7, d = 30 + i * 4; this.box(Math.cos(a) * d, Math.sin(a) * d, 5, 5, 1, 0xd8c8a0, 8 + i * 3, { float: true }); }
      for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, d = 20 + r() * 90; this.prop(Math.cos(a) * d, Math.sin(a) * d, 'rock'); }
      this.portals.push({ to: 'industriel', pos: V(0, 0, 115) }, { to: 'foret', pos: V(110, 0, 20) });
      this.emitters.push({ kind: 'motes', color: 0xffe0a0 });
    }
    gen_forest(R, r) {
      this.spawnPoint = V(0, 0, 0);
      const n = AW.settings.quality === 0 ? 160 : 280;
      const trunkG = new T.CylinderGeometry(0.4, 0.6, 1, 6); trunkG.translate(0, 0.5, 0);
      const leafG = new T.ConeGeometry(1, 1, 7); leafG.translate(0, 0.5, 0);
      const trunks = new T.InstancedMesh(trunkG, AW.toon(0x2a1e14), n), leaves = new T.InstancedMesh(leafG, AW.toon(0x1a3a22), n * 2);
      const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(); let li = 0;
      for (let i = 0; i < n; i++) {
        let x, z; do { x = rnd(-125, 125); z = rnd(-125, 125); } while (Math.hypot(x, z) < 14);
        const h = 6 + r() * 10, y = this.terrain(x, z);
        m.compose(p.set(x, y, z), q, s.set(1, h, 1)); trunks.setMatrixAt(i, m);
        for (let k = 0; k < 2; k++) { m.compose(p.set(x, y + h * (0.45 + k * 0.28), z), q, s.set(3.6 - k * 1.2, h * 0.55, 3.6 - k * 1.2)); leaves.setMatrixAt(li++, m); }
        this.addBox(x, z, 1, 1, h);
      }
      leaves.count = li; this.group.add(trunks); this.group.add(leaves);
      for (let i = 0; i < 20; i++) { const a = r() * Math.PI * 2, d = 15 + r() * 90; this.prop(Math.cos(a) * d, Math.sin(a) * d, 'rock'); }
      for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2, d = 30 + r() * 70; this.box(Math.cos(a) * d, Math.sin(a) * d, 8, 8, 4 + r() * 5, 0x3a3a34); }
      this.portals.push({ to: 'temple', pos: V(-110, 0, 0) }, { to: 'montagnes', pos: V(110, 0, 0) });
      this.emitters.push({ kind: 'fireflies' });
    }
    gen_mountains(R, r) {
      this.spawnPoint = V(-60, 0, 60);
      for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = 20 + r() * 100, x = Math.cos(a) * d, z = Math.sin(a) * d; this.box(x, z, 4 + r() * 6, 4 + r() * 6, 6 + r() * 18, 0x7a7a84); }
      for (let i = 0; i < 12; i++) { const a = i * 0.55, d = 70 - i * 4; this.box(20 + Math.cos(a) * d, -30 + Math.sin(a) * d, 5, 5, 1.2, 0xc8d8e8, this.terrain(20 + Math.cos(a) * d, -30 + Math.sin(a) * d) + 3 + i * 2.5, { float: true }); }
      for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, d = 20 + r() * 100; this.prop(Math.cos(a) * d, Math.sin(a) * d, 'rock'); }
      this.portals.push({ to: 'foret', pos: V(-125, 0, 0) }, { to: 'labo', pos: V(125, 0, 30) });
    }
    gen_lab(R, r) {
      this.spawnPoint = V(0, 0, -80);
      const wall = (x, z, w, d) => this.box(x, z, w, d, 9, 0x2a3440, null, { windows: 0x40ffd0 });
      wall(0, -100, 200, 4); wall(0, 100, 200, 4); wall(-100, 0, 4, 200); wall(100, 0, 4, 200);
      for (let i = -2; i <= 2; i++) { wall(i * 35, -45, 22, 3); wall(i * 35 + 17, 45, 22, 3); wall(-50, i * 30, 3, 16); wall(50, i * 30 + 15, 3, 16); }
      for (let i = 0; i < 14; i++) { const x = rnd(-85, 85), z = rnd(-85, 85); if (Math.abs(z) < 20 && Math.abs(x) < 20) continue; this.box(x, z, 3, 3, 4, 0x1a2a30); const tube = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 4, 12), new T.MeshBasicMaterial({ color: 0x40ffd0, transparent: true, opacity: 0.35 })); tube.position.set(x, 6, z); this.group.add(tube); }
      for (let i = 0; i < 14; i++) this.prop(rnd(-80, 80), rnd(-80, 80), r() < 0.5 ? 'crate' : 'barrel');
      this.portals.push({ to: 'montagnes', pos: V(0, 0, -92) }, { to: 'faille', pos: V(0, 0, 92) });
    }
    gen_rift(R, r) {
      this.spawnPoint = V(0, 0, 0);
      const islands = [[0, 0, 40], [0, 55, 26], [50, 20, 22], [-50, 20, 22], [-40, -45, 20], [40, -45, 20], [0, -80, 18], [80, -20, 16], [-80, -20, 16]];
      islands.forEach(([x, z, s], i) => { this.box(x, z, s, s, 6, 0x3a2a5a, -6 + (i % 3) * 2); if (i) this.box(x, z, s * 0.6, s * 0.6, 4, 0x2a1a40, -10 + (i % 3) * 2); });
      // ponts
      for (let i = 1; i < islands.length; i++) { const [x, z] = islands[i]; const n = Math.floor(Math.hypot(x, z) / 7); for (let k = 1; k < n; k++) { const t = k / n; if (k % 2) this.box(x * t, z * t, 3, 3, 0.8, 0x6a4a9a, (i % 3) * 2 * t - 0.8, { float: true }); } }
      for (let i = 0; i < 20; i++) { const a = r() * Math.PI * 2, d = 120 + r() * 150; const m = new T.Mesh(new T.OctahedronGeometry(4 + r() * 10, 0), AW.toon(r() < 0.5 ? 0xff40ff : 0x8a2aff, { emissive: 0x401060 })); m.position.set(Math.cos(a) * d, -20 + r() * 80, Math.sin(a) * d); this.group.add(m); this.spinners.push({ m, sp: rnd(-0.5, 0.5) }); }
      this.portals.push({ to: 'labo', pos: V(0, 0, 60) }, { to: 'vide', pos: V(0, 0, -84) });
      this.emitters.push({ kind: 'sparks', color: 0xff60ff });
    }
    gen_void(R, r) {
      this.spawnPoint = V(0, 0, 40);
      this.box(0, 0, 110, 110, 4, 0x0a0a12, -4);
      const g = new T.BufferGeometry(); const pts = [];
      for (let i = -55; i <= 55; i += 5) { pts.push(i, 0.05, -55, i, 0.05, 55, -55, 0.05, i, 55, 0.05, i); }
      g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); this.group.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x3a3a5a })));
      for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, d = 90 + r() * 160; const geo = [new T.IcosahedronGeometry(6, 0), new T.BoxGeometry(8, 8, 8), new T.TorusGeometry(7, 1.5, 6, 20)][i % 3]; const m = new T.Mesh(geo, AW.toon(r() < 0.7 ? 0xe8e8f0 : 0x101018)); m.add(new T.Mesh(geo, AW.outlineMat(0.15, 0xffffff))); m.position.set(Math.cos(a) * d, rnd(-10, 70), Math.sin(a) * d); this.group.add(m); this.spinners.push({ m, sp: rnd(-0.3, 0.3) }); }
      this.portals.push({ to: 'faille', pos: V(0, 0, 50) });
      this.emitters.push({ kind: 'motes', color: 0xffffff });
    }
    gen_arena(R, r) {
      this.spawnPoint = V(0, 0, 20);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; this.box(Math.cos(a) * 60, Math.sin(a) * 60, 3, 3, 12, 0x3a4a6a); }
      for (let i = 0; i < 4; i++) this.box(rnd(-30, 30), rnd(-30, 30), 6, 6, 3 + i * 2, 0x4a5a7a);
      for (let i = 0; i < 12; i++) this.prop(rnd(-40, 40), rnd(-40, 40), ['crate', 'barrel', 'car', 'rock'][i % 4]);
    }

    // ---------- fragments, coffres, portails ----------
    placePickups(id) {
      if (id === 'arene') return;
      const r = rng(5000 + AW.REGION_ORDER.indexOf(id) * 31), save = AW.save;
      const roofs = this.boxes.filter(b => b.top > 4 && (b.x1 - b.x0) > 3);
      for (let i = 0; i < 4; i++) { // fragments du Noyau (cachés en hauteur)
        const key = id + ':f' + i; if (save.collected.includes(key)) continue;
        let p; if (roofs.length) { const b = roofs[Math.floor(r() * roofs.length)]; p = V((b.x0 + b.x1) / 2, b.top + 1, (b.z0 + b.z1) / 2); } else { const a = r() * 6.28, d = 30 + r() * 60; p = V(Math.cos(a) * d, 0, Math.sin(a) * d); p.y = this.groundAt(p.x, p.z) + 1; }
        const m = new T.Mesh(new T.OctahedronGeometry(0.5, 0), new T.MeshBasicMaterial({ color: 0x9ff0ff })); m.add(new T.Mesh(new T.OctahedronGeometry(0.8, 0), new T.MeshBasicMaterial({ color: 0x40c8ff, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false })));
        m.position.copy(p); this.group.add(m); this.pickups.push({ kind: 'fragment', key, mesh: m, pos: p });
      }
      for (let i = 0; i < 2; i++) { // coffres
        const key = id + ':c' + i; if (save.chests.includes(key)) continue;
        const a = r() * 6.28, d = 40 + r() * 70; const p = V(Math.cos(a) * d, 0, Math.sin(a) * d); p.y = this.groundAt(p.x, p.z);
        const m = new T.Group(); const b = AW.part(new T.BoxGeometry(1.4, 0.9, 1), AW.toon(0x6a4a2a), m, 0.04); b.position.y = 0.45; const lid = AW.part(new T.BoxGeometry(1.5, 0.3, 1.1), AW.toon(0xd4a030), m, 0.04); lid.position.y = 1.05;
        m.position.copy(p); this.group.add(m); this.pickups.push({ kind: 'chest', key, mesh: m, pos: p });
      }
      this.portals.forEach(pt => {
        pt.pos.y = this.groundAt(pt.pos.x, pt.pos.z) + 2.5;
        const ring = new T.Mesh(new T.TorusGeometry(2.4, 0.25, 8, 32), new T.MeshBasicMaterial({ color: this.R.accent })); ring.position.copy(pt.pos); ring.lookAt(0, pt.pos.y, 0);
        const fill = new T.Mesh(new T.CircleGeometry(2.3, 24), new T.MeshBasicMaterial({ color: this.R.accent, transparent: true, opacity: 0.25, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false })); ring.add(fill);
        this.group.add(ring); pt.mesh = ring;
      });
    }
    // objets de mission (brouilleurs, traces, cellules, données) et anneaux de parcours
    missionObjects(kind, n, seed) {
      const r = rng(seed); const out = [];
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + r(), d = 35 + r() * 60; const p = V(Math.cos(a) * d, 0, Math.sin(a) * d); p.y = this.groundAt(p.x, p.z);
        const g = new T.Group(); const col = { brouilleur: 0xff8a30, trace: 0x60ff90, cellule: 0x40ffd0, donnees: 0x40c8ff }[kind] || 0xffffff;
        const b = AW.part(new T.CylinderGeometry(0.8, 1, 2.4, 8), AW.toon(0x2a2a30), g, 0.05); b.position.y = 1.2;
        const top = new T.Mesh(new T.SphereGeometry(0.6, 10, 8), new T.MeshBasicMaterial({ color: col })); top.position.y = 2.8; g.add(top);
        const beam = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 30, 6, 1, true), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false })); beam.position.y = 17; g.add(beam);
        g.position.copy(p); this.group.add(g); out.push({ mesh: g, pos: p, done: false, kind });
      }
      return out;
    }
    rings(n, seed, path) {
      const r = rng(seed), out = []; let p = this.spawnPoint ? this.spawnPoint.clone() : V();
      const floats = this.boxes.filter(b => b.float);
      for (let i = 0; i < n; i++) {
        let q;
        if (path === 'float' && floats[i]) { const b = floats[i]; q = V((b.x0 + b.x1) / 2, b.top + 3, (b.z0 + b.z1) / 2); }
        else { const a = r() * 6.28; q = p.clone().add(V(Math.cos(a) * 16, 0, Math.sin(a) * 16)); q.x = AW.clamp(q.x, -100, 100); q.z = AW.clamp(q.z, -100, 100); const roof = this.groundAt(q.x, q.z); q.y = roof + 3 + (i % 3) * 3; }
        const m = new T.Mesh(new T.TorusGeometry(2.2, 0.22, 8, 28), new T.MeshBasicMaterial({ color: 0xffd040 })); m.position.copy(q); m.lookAt(p.x, q.y, p.z); m.visible = i === 0;
        this.group.add(m); out.push({ mesh: m, pos: q }); p = q;
      }
      return out;
    }

    update(dt, t, focus) {
      this.sky.material.uniforms.t.value = t;
      this.spinners.forEach(s => { s.m.rotation.y += s.sp * dt; s.m.rotation.x += s.sp * 0.4 * dt; });
      this.pickups.forEach(p => { p.mesh.rotation.y += dt * 1.5; if (p.kind === 'fragment') p.mesh.position.y = p.pos.y + Math.sin(t * 2 + p.pos.x) * 0.3; });
      this.portals.forEach(p => { if (p.mesh) p.mesh.rotation.z += dt; });
      // objets lancés
      this.props.forEach(p => {
        if (!p.flying) return;
        p.vel.y -= 30 * dt; p.pos.addScaledVector(p.vel, dt); p.mesh.rotation.x += dt * 6; p.mesh.rotation.z += dt * 4;
        const gy = this.groundAt(p.pos.x, p.pos.z, p.pos.y);
        if (p.pos.y <= gy) { p.pos.y = gy; p.flying = false; p.vel.set(0, 0, 0); if (p.onLand) { p.onLand(p); p.onLand = null; } }
      });
      const fx = AW.fx; if (!fx) return;
      this.acc = (this.acc || 0) + dt; if (this.acc < 0.06) return; const wd = this.acc; this.acc = 0;
      const f = focus || V();
      if (this.weather === 'rain' || this.weather === 'storm') for (let i = 0; i < 7; i++) fx.emit({ dust: true, pos: V(f.x + rnd(-25, 25), f.y + rnd(8, 18), f.z + rnd(-25, 25)), vel: V(-2, -40, -1), color: 0xb8c4dc, count: 1, size: [0.1, 0.16], size1: 0.1, life: [0.45, 0.6], alpha: 0.5 });
      if (this.weather === 'snow') for (let i = 0; i < 4; i++) fx.emit({ dust: true, pos: V(f.x + rnd(-25, 25), f.y + rnd(4, 14), f.z + rnd(-25, 25)), vel: V(1, -2.5, 0.5), color: 0xffffff, count: 1, size: [0.12, 0.2], size1: 0.15, life: [3, 5], alpha: 0.9 });
      if (this.weather === 'fog' && Math.random() < 0.3) fx.emit({ dust: true, pos: V(f.x + rnd(-20, 20), this.groundAt(f.x, f.z) + 0.6, f.z + rnd(-20, 20)), vel: V(0.5, 0, 0.3), color: 0x2a3a30, count: 1, size: [3, 5], size1: 7, life: [3, 5], alpha: 0.3 });
      if (this.weather === 'storm') {
        this.lightT -= wd;
        if (this.lightT <= 0) { this.lightT = rnd(3, 7); const x = f.x + rnd(-50, 50), z = f.z + rnd(-50, 50), gy = this.groundAt(x, z); if (AW.powers) AW.powers.bolt(V(x, gy + 70, z), V(x, gy, z), 0xe0d0ff, 2.5); fx.explode(V(x, gy + 0.5, z), 0xd0c0ff, 2, gy); if (AW.game) AW.game.flash(0.25); if (AW.audio) AW.audio.thunder(); }
      }
      this.emitters.forEach(e => {
        if (e.kind === 'motes') fx.emit({ pos: V(f.x + rnd(-30, 30), f.y + rnd(0, 15), f.z + rnd(-30, 30)), vel: V(0, 0.3, 0), color: e.color, count: 1, size: [0.1, 0.2], life: [2, 4], alpha: 0.7 });
        else if (e.kind === 'fireflies') fx.emit({ pos: V(f.x + rnd(-25, 25), f.y + rnd(0, 5), f.z + rnd(-25, 25)), vel: V(rnd(-0.5, 0.5), 0.2, rnd(-0.5, 0.5)), color: 0xc0ff60, count: 1, size: [0.15, 0.25], life: [2, 4] });
        else if (e.kind === 'sparks') fx.emit({ pos: V(f.x + rnd(-40, 40), f.y + rnd(-5, 20), f.z + rnd(-40, 40)), vel: V(0, 1, 0), color: e.color, count: 1, size: [0.15, 0.3], life: [1.5, 3] });
      });
    }
  }
  AW.World = World;
})();
