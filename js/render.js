// AWAKENING — rendu : Néo-Valcor vue du dessus, Vide qui dissout la ville, effets en « mode immédiat »
(function () {
  const AW = window.AW, T = THREE;
  const R = AW.R = {};
  R.U = { voidR: { value: 230 }, time: { value: 0 }, pS: { value: new T.Vector2(-9999, -9999) }, pD: { value: 0 }, cutR: { value: 120 } };
  R.boxes = []; R.grid = new Map(); const CELL = 10;

  // ---------- matériaux qui se dissolvent dans le Vide ----------
  function voidify(mat, cut) {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uVoidR = R.U.voidR; sh.uniforms.uPS = R.U.pS; sh.uniforms.uPD = R.U.pD; sh.uniforms.uCutR = R.U.cutR;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying float vVZ;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vVZ = -mvPosition.z;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying float vVZ; uniform float uVoidR, uPD, uCutR; uniform vec2 uPS;\nfloat vhash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
        .replace('void main() {', 'void main() {\n float vEdge = length(vWP.xz) - uVoidR;\n if (vEdge > 0.0) { float n = vhash(floor(vWP.xz * 1.5) + floor(vWP.y * 1.5)); if (vEdge > 4.0 || n < vEdge / 4.0) discard; }\n' +
          (cut ? ' if (vVZ < uPD - 2.0 && vWP.y > 1.0) { vec2 dd = gl_FragCoord.xy - uPS; float q = dot(dd, dd); if (q < uCutR * uCutR * 0.55) discard; if (q < uCutR * uCutR && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard; }\n' : ''))
        .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.92, 0.88, 1.0), smoothstep(-3.0, 0.0, vEdge));\n#include <dithering_fragment>');
    };
    return mat;
  }
  R.voidify = voidify;

  // ---------- accumulateur de géométrie (une seule draw call pour toute la ville) ----------
  class Acc {
    constructor() { this.p = []; this.n = []; this.c = []; }
    quad(a, b, c, d, nx, ny, nz, col) {
      const P = this.p, N = this.n, C = this.c;
      for (const v of [a, b, c, a, c, d]) { P.push(v[0], v[1], v[2]); N.push(nx, ny, nz); C.push(col.r, col.g, col.b); }
    }
    box(x, y, z, sx, sy, sz, side, top) {
      const x0 = x - sx / 2, x1 = x + sx / 2, y0 = y, y1 = y + sy, z0 = z - sz / 2, z1 = z + sz / 2;
      top = top || side;
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, top);
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, side);
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, side);
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, side);
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, side);
    }
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      return g;
    }
  }
  const col = (h) => new T.Color(h);

  function addCollider(x0, x1, z0, z1, h, water) {
    const b = { x0, x1, z0, z1, h, water: !!water }; const i = R.boxes.length; R.boxes.push(b);
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
      const k = cx * 1000 + cz; if (!R.grid.has(k)) R.grid.set(k, []); R.grid.get(k).push(i);
    }
  }
  // repousse un cercle hors des bâtiments (et de l'eau pour Elio)
  R.collide = function (o, r, ignoreWater) {
    const cx0 = Math.floor((o.x - r) / CELL), cx1 = Math.floor((o.x + r) / CELL), cz0 = Math.floor((o.z - r) / CELL), cz1 = Math.floor((o.z + r) / CELL);
    let hit = false;
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
      const L = R.grid.get(cx * 1000 + cz); if (!L) continue;
      for (let j = 0; j < L.length; j++) {
        const b = R.boxes[L[j]]; if (ignoreWater && b.water) continue;
        const px = o.x < b.x0 ? b.x0 : o.x > b.x1 ? b.x1 : o.x, pz = o.z < b.z0 ? b.z0 : o.z > b.z1 ? b.z1 : o.z;
        let dx = o.x - px, dz = o.z - pz; const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; o.x += dx * k; o.z += dz * k; }
          else { // centre dans la boîte : sortir par le côté le plus proche
            const l = o.x - b.x0, rr = b.x1 - o.x, t = o.z - b.z0, bb = b.z1 - o.z, m = Math.min(l, rr, t, bb);
            if (m === l) o.x = b.x0 - r; else if (m === rr) o.x = b.x1 + r; else if (m === t) o.z = b.z0 - r; else o.z = b.z1 + r;
          }
          hit = true;
        }
      }
    }
    return hit;
  };
  R.blocked = function (x, z, r) { const o = { x, z }; return R.collide(o, r || 0.1, false); };

  // ---------- textures procédurales ----------
  function glowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); return t;
  }

  R.init = function (canvas) {
    const rd = R.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    R.prMax = Math.min(window.devicePixelRatio || 1, AW.settings.quality === 'low' ? 1 : 2); R.pr = Math.min(R.prMax, 1.5);
    rd.setPixelRatio(R.pr);
    const s = R.scene = new T.Scene(); s.background = new T.Color(0x07060f); s.fog = new T.Fog(0x07060f, 70, 150);
    R.camera = new T.PerspectiveCamera(42, 1, 1, 420);
    s.add(new T.HemisphereLight(0x7080ff, 0x141020, 0.75));
    const dl = new T.DirectionalLight(0xffd6b8, 0.85); dl.position.set(-0.6, 1, 0.45); s.add(dl);
    R.glowT = glowTex();
    buildGround(); buildCity(); buildVoid(); buildPools();
    R.resize(); window.addEventListener('resize', R.resize); window.addEventListener('orientationchange', () => setTimeout(R.resize, 200));
    R.camPos = new T.Vector3(0, 40, 30); R.camLook = new T.Vector3();
  };
  R.resize = function () {
    const w = window.innerWidth, h = window.innerHeight;
    R.renderer.setSize(w, h, false); R.camera.aspect = w / h; R.camera.updateProjectionMatrix(); R.W = w; R.H = h;
    if (R.pMat) R.pMat.uniforms.uScale.value = h * R.pr / (2 * Math.tan(T.MathUtils.degToRad(R.camera.fov / 2)));
  };
  R.setPR = function (pr) { pr = AW.clamp(pr, 0.6, R.prMax); if (Math.abs(pr - R.pr) < 0.05) return; R.pr = pr; R.renderer.setPixelRatio(pr); R.resize(); };

  // ---------- sol : rues, places, fleuve, Vide ----------
  function buildGround() {
    const P = AW.PLACES, arr = [];
    for (const k in P) arr.push(new T.Vector3(P[k].x, P[k].z, P[k].r));
    const m = new T.ShaderMaterial({
      uniforms: { uVoidR: R.U.voidR, uTime: R.U.time, uPlaces: { value: arr }, fogColor: { value: new T.Color(0x07060f) }, fogNear: { value: 70 }, fogFar: { value: 150 } },
      vertexShader: 'varying vec3 vWP; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `
        uniform float uVoidR, uTime, fogNear, fogFar; uniform vec3 uPlaces[${arr.length}]; uniform vec3 fogColor; varying vec3 vWP; varying float vD;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec2 p = vWP.xz; vec2 g = mod(p + 4.0, 30.0);
          float sx = step(g.x, 8.0), sz = step(g.y, 8.0);
          vec3 c = vec3(0.085, 0.088, 0.12);
          vec2 t = fract(p * 0.5); c += 0.018 * step(0.93, max(t.x, t.y));
          if (sx + sz > 0.5) {
            c = vec3(0.05, 0.052, 0.07);
            float cx = abs(g.x - 4.0), cz = abs(g.y - 4.0);
            if (sx > 0.5 && sz < 0.5) { if (cx < 0.14 && fract(p.y * 0.16) < 0.5) c = vec3(0.55, 0.45, 0.2); if (g.x < 0.35 || g.x > 7.65) c = vec3(0.2, 0.2, 0.27); }
            if (sz > 0.5 && sx < 0.5) { if (cz < 0.14 && fract(p.x * 0.16) < 0.5) c = vec3(0.55, 0.45, 0.2); if (g.y < 0.35 || g.y > 7.65) c = vec3(0.2, 0.2, 0.27); }
            if (sx > 0.5 && sz > 0.5) { if (fract((p.x + p.y) * 0.6) < 0.5 && (cx > 2.5 || cz > 2.5)) c = vec3(0.3, 0.3, 0.36); }
          }
          for (int i = 0; i < ${arr.length}; i++) {
            vec3 pl = uPlaces[i]; float d = length(p - pl.xy);
            if (pl.z > 0.0 && d < pl.z) { c = vec3(0.1, 0.095, 0.135); c += 0.035 * step(0.42, abs(fract(d * 0.22) - 0.5)); float a = atan(p.y - pl.y, p.x - pl.x); c += 0.02 * step(0.5, fract(a * 3.8197)); if (d > pl.z - 0.7) c = vec3(0.5, 0.42, 0.75); }
          }
          if (p.y > 46.0 && p.y < 56.0) {
            if (abs(p.x + 70.0) < 6.0 || abs(p.x) < 6.0 || abs(p.x - 76.0) < 6.0) { c = vec3(0.16, 0.15, 0.19) + 0.03 * step(0.5, fract(p.y)); }
            else { float w = sin(p.x * 0.25 + uTime * 1.4 + sin(p.y * 0.9 + uTime)) * 0.5 + 0.5; c = mix(vec3(0.02, 0.045, 0.09), vec3(0.05, 0.13, 0.22), w * 0.7); c += 0.35 * step(0.992, hash(floor(p * 2.0) + floor(uTime * 3.0))); }
          }
          float e = length(p) - uVoidR;
          if (e > 0.0) { float n = hash(floor(p * 2.5) + floor(uTime * 10.0)); c = vec3(0.012, 0.0, 0.03) + step(0.975, n) * 0.85; }
          c += vec3(1.0, 0.94, 1.0) * smoothstep(5.0, 0.0, abs(e)) * 0.9;
          c = mix(c, fogColor, smoothstep(fogNear, fogFar, vD));
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    const g = new T.PlaneGeometry(440, 440, 1, 1); g.rotateX(-Math.PI / 2);
    R.ground = new T.Mesh(g, m); R.scene.add(R.ground);
  }

  // ---------- la ville (toujours identique : graine fixe) ----------
  function buildCity() {
    const rng = AW.seeded(417), P = AW.PLACES, RV = AW.RIVER;
    const body = new Acc(), win = new Acc();
    const winCols = [0xffc070, 0xffd9a0, 0x80d0ff, 0xa0b8ff, 0xff70c0, 0xffe070].map(col);
    const inPlace = (x0, x1, z0, z1, m) => {
      for (const k in P) { const p = P[k]; if (p.r <= 0) continue; const px = AW.clamp(p.x, x0, x1), pz = AW.clamp(p.z, z0, z1); if ((p.x - px) ** 2 + (p.z - pz) ** 2 < (p.r + m) ** 2) return true; }
      return false;
    };
    const tint = (x, z) => { // chaque quartier a sa teinte
      if (Math.hypot(x - 25, z + 120) < 50) return [0.2, 0.1, 0.12];
      if (Math.hypot(x + 100, z + 15) < 45) return [0.18, 0.14, 0.11];
      if (z > 60) return [0.12, 0.13, 0.18];
      if (Math.hypot(x - 110, z + 35) < 45) return [0.11, 0.15, 0.15];
      return [0.13, 0.13, 0.19];
    };
    const building = (x, z, sx, sz, h) => {
      const t = tint(x, z), v = 0.75 + rng() * 0.5;
      const side = new T.Color(t[0] * v, t[1] * v, t[2] * v), top = new T.Color(t[0] * v * 1.8, t[1] * v * 1.8, t[2] * v * 1.9);
      body.box(x, 0, z, sx, h, sz, side, top);
      addCollider(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h);
      // fenêtres : bandes lumineuses par étage
      const wc = winCols[Math.floor(rng() * winCols.length)];
      for (let y = 1.6; y < h - 0.8; y += 2.3) {
        if (rng() < 0.3) continue;
        const c2 = rng() < 0.15 ? winCols[Math.floor(rng() * winCols.length)] : wc, k = 0.35 + rng() * 0.65, cc = new T.Color(c2.r * k, c2.g * k, c2.b * k);
        const hx = sx / 2 - 0.6, hz = sz / 2 - 0.6, y0 = y, y1 = y + 0.75, e = 0.04;
        if (hx > 0.3) { win.quad([x - hx, y0, z + sz / 2 + e], [x + hx, y0, z + sz / 2 + e], [x + hx, y1, z + sz / 2 + e], [x - hx, y1, z + sz / 2 + e], 0, 0, 1, cc);
          win.quad([x + hx, y0, z - sz / 2 - e], [x - hx, y0, z - sz / 2 - e], [x - hx, y1, z - sz / 2 - e], [x + hx, y1, z - sz / 2 - e], 0, 0, -1, cc); }
        if (hz > 0.3) { win.quad([x + sx / 2 + e, y0, z + hz], [x + sx / 2 + e, y0, z - hz], [x + sx / 2 + e, y1, z - hz], [x + sx / 2 + e, y1, z + hz], 1, 0, 0, cc);
          win.quad([x - sx / 2 - e, y0, z - hz], [x - sx / 2 - e, y0, z + hz], [x - sx / 2 - e, y1, z + hz], [x - sx / 2 - e, y1, z - hz], -1, 0, 0, cc); }
      }
      // toit : blocs techniques et parfois une enseigne néon
      if (rng() < 0.6) body.box(x + (rng() - 0.5) * sx * 0.5, h, z + (rng() - 0.5) * sz * 0.5, 1.2 + rng() * 1.5, 0.8 + rng(), 1.2 + rng() * 1.5, side, top);
      if (rng() < 0.18) { const nc = winCols[Math.floor(rng() * winCols.length)]; win.box(x, h, z + sz / 2 - 0.3, Math.min(sx * 0.7, 5), 1.2, 0.3, nc, nc); }
    };
    for (let bx = -6; bx < 6; bx++) for (let bz = -6; bz < 6; bz++) {
      let x0 = bx * 30 + 4, x1 = bx * 30 + 26, z0 = bz * 30 + 4, z1 = bz * 30 + 26;
      if (z1 > RV.z0 - 2 && z0 < RV.z1 + 2) { if (z0 < RV.z0) z1 = RV.z0 - 3; else z0 = RV.z1 + 3; }
      if (z1 - z0 < 5) continue;
      const nx = 1 + Math.floor(rng() * 3), nz = 1 + Math.floor(rng() * 2);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const lx0 = x0 + (x1 - x0) * i / nx, lx1 = x0 + (x1 - x0) * (i + 1) / nx, lz0 = z0 + (z1 - z0) * j / nz, lz1 = z0 + (z1 - z0) * (j + 1) / nz;
        const m = 0.6 + rng() * 1.2, sx = lx1 - lx0 - m * 2, sz = lz1 - lz0 - m * 2;
        if (sx < 3 || sz < 3) continue;
        const cx = (lx0 + lx1) / 2, cz = (lz0 + lz1) / 2;
        if (inPlace(cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2, 3)) continue;
        const d = Math.hypot(cx, cz); if (d > 185) continue;
        const h = 4 + rng() * 9 + (rng() < 0.2 ? 6 + rng() * 8 : 0);
        building(cx, cz, sx, sz, h);
      }
    }
    // fleuve : collisions (sauf ponts), ponts et garde-corps
    let xs = -200; const brs = RV.bridges.slice().sort((a, b) => a - b);
    const stone = col(0x2a2833), rail = col(0x8a80b0);
    for (const bxp of brs) { addCollider(xs, bxp - RV.bw, RV.z0, RV.z1, 0, true); xs = bxp + RV.bw;
      body.box(bxp - RV.bw + 0.2, 0, (RV.z0 + RV.z1) / 2, 0.4, 1.1, RV.z1 - RV.z0 + 2, stone, rail); body.box(bxp + RV.bw - 0.2, 0, (RV.z0 + RV.z1) / 2, 0.4, 1.1, RV.z1 - RV.z0 + 2, stone, rail);
      addCollider(bxp - RV.bw, bxp - RV.bw + 0.4, RV.z0 - 1, RV.z1 + 1, 1); addCollider(bxp + RV.bw - 0.4, bxp + RV.bw, RV.z0 - 1, RV.z1 + 1, 1); }
    addCollider(xs, 200, RV.z0, RV.z1, 0, true);
    for (let x = -180; x < 180; x += 4) { if (brs.some(b => Math.abs(x - b) < RV.bw + 1)) continue; body.box(x, 0, RV.z0 - 0.3, 3.6, 0.6, 0.15, rail, rail); body.box(x, 0, RV.z1 + 0.3, 3.6, 0.6, 0.15, rail, rail); }

    // ---- lieux remarquables ----
    const L = R.landmarks = {};
    // l'Horloge : tour au centre de la place (on apparaît au sud)
    const hs = col(0x2b2638), ht = col(0x4a4060), gold = col(0xffd04a);
    body.box(0, 0, 0, 7, 22, 7, hs, ht); body.box(0, 22, 0, 8, 1, 8, ht, ht); body.box(0, 23, 0, 6, 6, 6, hs, ht); body.box(0, 29, 0, 3, 5, 3, ht, gold);
    addCollider(-3.5, 3.5, -3.5, 3.5, 30);
    // Gare : grand hall au sud
    const gs = col(0x1f2433), gt = col(0x39405a);
    body.box(76, 0, 124, 48, 11, 12, gs, gt); addCollider(52, 100, 118, 130, 11);
    for (let i = -2; i <= 2; i++) win.box(76 + i * 9, 3, 117.9, 5, 6, 0.2, col(0x6a7ab0), col(0x6a7ab0));
    win.box(76, 11.5, 117.8, 10, 2, 0.3, col(0xffd9a0), col(0xffd9a0));
    // Tour Helix : très haute, rayures rouges
    const tsd = col(0x1a1216), red = col(0xff2a3a);
    body.box(25, 0, -130, 16, 72, 16, tsd, col(0x3a2028)); addCollider(17, 33, -138, -122, 72);
    for (let y = 4; y < 72; y += 6) win.box(25, y, -130, 16.3, 0.5, 16.3, red, red);
    win.box(25, 72, -130, 2, 4, 2, red, red);
    // Archives : bâtiment à colonnes
    const as = col(0x1f2a2a), at = col(0x3a5050);
    body.box(128, 0, -36, 14, 10, 24, as, at); addCollider(121, 135, -48, -24, 10);
    for (let i = -4; i <= 4; i++) body.box(120.6, 0, -36 + i * 2.6, 0.8, 9, 0.8, col(0x8a9a9a), col(0x8a9a9a));
    win.box(120.4, 6, -36, 0.2, 2, 6, col(0x3dffb5), col(0x3dffb5));
    // Marché : halle + étals colorés
    body.box(-122, 0, -15, 14, 8, 28, col(0x2a2018), col(0x5a3a28)); addCollider(-129, -115, -29, -1, 8);
    const awn = [0xff6a2a, 0xffd04a, 0x3dffb5, 0xff4fd8, 0x4ad6ff].map(col);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.2, x = -92 + Math.cos(a) * 20, z = -15 + Math.sin(a) * 20; if (R.blocked(x, z, 2)) continue; body.box(x, 0, z, 2.6, 1.1, 2.0, col(0x3a2a20)); body.box(x, 1.9, z, 3, 0.25, 2.4, awn[i % 5], awn[i % 5]); }
    // Toits : réservoirs et antennes
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, x = -56 + Math.cos(a) * 19, z = -64 + Math.sin(a) * 19; if (R.blocked(x, z, 2)) continue;
      if (i % 2) { body.box(x, 0, z, 2.4, 3.5, 2.4, col(0x3a3440), col(0x55506a)); } else { body.box(x, 0, z, 0.3, 9, 0.3, col(0x777090)); win.box(x, 9, z, 0.5, 0.5, 0.5, red, red); } }
    // lampadaires le long des rues
    const glows = [];
    for (let k = -5; k <= 5; k++) for (let t = -170; t <= 170; t += 15) {
      for (const [x, z] of [[k * 30 + 4.6, t], [t, k * 30 + 4.6]]) {
        if (Math.hypot(x, z) > 180 || R.blocked(x, z, 0.5)) continue;
        if (z > RV.z0 - 1 && z < RV.z1 + 1) continue;
        body.box(x, 0, z, 0.2, 4, 0.2, col(0x55506a)); win.box(x, 4, z, 0.5, 0.3, 0.5, col(0xffe0a0), col(0xffe0a0));
        glows.push(x, z);
      }
    }
    R.cityMat = voidify(new T.MeshLambertMaterial({ vertexColors: true }), true);
    R.city = new T.Mesh(body.geo(), R.cityMat); R.scene.add(R.city);
    R.winMat = voidify(new T.MeshBasicMaterial({ vertexColors: true }), true);
    R.wins = new T.Mesh(win.geo(), R.winMat); R.scene.add(R.wins);
    // halos des lampadaires au sol (une seule mesh)
    const gp = [], gu = [], gi = [];
    for (let i = 0; i < glows.length; i += 2) {
      const x = glows[i], z = glows[i + 1], s = 3.2, b = gp.length / 3;
      gp.push(x - s, 0.05, z - s, x + s, 0.05, z - s, x + s, 0.05, z + s, x - s, 0.05, z + s); gu.push(0, 0, 1, 0, 1, 1, 0, 1); gi.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(gp, 3)); gg.setAttribute('uv', new T.Float32BufferAttribute(gu, 2)); gg.setIndex(gi);
    const gm = voidify(new T.MeshBasicMaterial({ map: R.glowT, color: 0x7a6030, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), false);
    R.scene.add(new T.Mesh(gg, gm));
    // cadrans de l'Horloge avec aiguilles (elles montrent le temps qui reste avant minuit)
    R.hands = [];
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, fx = Math.sin(a) * 3.06, fz = Math.cos(a) * 3.06;
      const face = new T.Mesh(new T.CircleGeometry(2.3, 32), new T.MeshBasicMaterial({ color: 0xffe6a8 })); face.position.set(fx, 26, fz); face.rotation.y = a; R.scene.add(face);
      const hand = new T.Mesh(new T.PlaneGeometry(0.22, 2), new T.MeshBasicMaterial({ color: 0x120c18 })); hand.geometry.translate(0, 0.9, 0); hand.position.set(fx * 1.01, 26, fz * 1.01); hand.rotation.y = a; R.scene.add(hand); R.hands.push(hand);
      const hh = new T.Mesh(new T.PlaneGeometry(0.3, 1.3), new T.MeshBasicMaterial({ color: 0x120c18 })); hh.geometry.translate(0, 0.55, 0); hh.position.copy(hand.position); hh.rotation.y = a; R.scene.add(hh);
    }
  }

  // ---------- le mur du Vide ----------
  function buildVoid() {
    const g = new T.CylinderGeometry(1, 1, 50, 96, 1, true); g.translate(0, 25, 0);
    const m = new T.ShaderMaterial({
      uniforms: { uTime: R.U.time }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vP;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){ float y = vUv.y; float a = vUv.x * 300.0;
          float streak = hash(vec2(floor(a), floor(y * 6.0 - uTime * 4.0 + hash(vec2(floor(a), 1.0)) * 10.0)));
          float base = pow(1.0 - y, 3.0); float v = base * 0.9 + step(0.92, streak) * (1.0 - y) * 0.7;
          vec3 c = mix(vec3(0.55, 0.2, 1.0), vec3(1.0), base);
          gl_FragColor = vec4(c * v, 1.0); }`
    });
    R.voidWall = new T.Mesh(g, m); R.scene.add(R.voidWall);
  }

  // ---------- pools instanciés et effets ----------
  function inst(geo, mat, cap) { const m = new T.InstancedMesh(geo, mat, cap); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; R.scene.add(m); m.cap = cap; return m; }
  function withColor(m) { m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(m.cap * 3), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); return m; }
  const GEOS = {
    octa: () => new T.OctahedronGeometry(1, 0), tetra: () => new T.TetrahedronGeometry(1.1, 0), ico: () => new T.IcosahedronGeometry(1, 0),
    sphere: () => new T.SphereGeometry(0.9, 10, 8), dodeca: () => new T.DodecahedronGeometry(1, 0), box: () => new T.BoxGeometry(1.3, 0.6, 1.3)
  };
  function buildPools() {
    R.en = {};
    for (const k in AW.ENEMIES) {
      const d = AW.ENEMIES[k]; if (!GEOS[d.geo]) continue; const g = GEOS[d.geo]();
      const body = withColor(inst(g, new T.MeshLambertMaterial({ color: d.col, emissive: d.glow, emissiveIntensity: 0.18 }), 320));
      const rim = inst(g, new T.MeshBasicMaterial({ color: d.glow, side: T.BackSide }), 320);
      R.en[k] = { body, rim, n: 0 };
    }
    R.shield = withColor(inst(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ wireframe: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), 80));
    R.shots = withColor(inst(new T.SphereGeometry(0.36, 8, 6), new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false }), 400));
    R.eshots = withColor(inst(new T.SphereGeometry(0.42, 8, 6), new T.MeshBasicMaterial(), 600));
    R.ecore = inst(new T.SphereGeometry(0.22, 6, 4), new T.MeshBasicMaterial({ color: 0xffffff }), 600);
    R.gems = withColor(inst(new T.OctahedronGeometry(0.32, 0), new T.MeshBasicMaterial(), 500));
    R.blocks = withColor(inst(new T.BoxGeometry(0.9, 0.9, 0.9), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6a3aa0, emissiveIntensity: 0.5 }), 40));
    const dg = new T.CircleGeometry(1, 40); dg.rotateX(-Math.PI / 2);
    R.discs = withColor(inst(dg, new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false }), 120));
    const rg = new T.RingGeometry(0.9, 1, 48); rg.rotateX(-Math.PI / 2);
    R.rings = withColor(inst(rg, new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false }), 160));
    const bg = new T.RingGeometry(0.0, 1, 40); bg.rotateX(-Math.PI / 2);
    R.darks = withColor(inst(bg, new T.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false }), 40));
    // rubans (éclairs, rails, failles, télégraphes en ligne)
    const QC = 1400; const qg = new T.BufferGeometry();
    R.qPos = new Float32Array(QC * 12); R.qCol = new Float32Array(QC * 12); const qi = new Uint16Array(QC * 6);
    for (let i = 0; i < QC; i++) { const b = i * 4; qi.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6); }
    qg.setAttribute('position', new T.BufferAttribute(R.qPos, 3).setUsage(T.DynamicDrawUsage)); qg.setAttribute('color', new T.BufferAttribute(R.qCol, 3).setUsage(T.DynamicDrawUsage)); qg.setIndex(new T.BufferAttribute(qi, 1));
    R.quads = new T.Mesh(qg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); R.quads.frustumCulled = false; R.scene.add(R.quads); R.qCap = QC; R.qn = 0;
    // particules
    const PC = 2400; R.PC = PC; const pg = new T.BufferGeometry();
    R.pPos = new Float32Array(PC * 3); R.pColA = new Float32Array(PC * 3); R.pSize = new Float32Array(PC); R.pAlpha = new Float32Array(PC);
    pg.setAttribute('position', new T.BufferAttribute(R.pPos, 3).setUsage(T.DynamicDrawUsage)); pg.setAttribute('color', new T.BufferAttribute(R.pColA, 3).setUsage(T.DynamicDrawUsage));
    pg.setAttribute('size', new T.BufferAttribute(R.pSize, 1).setUsage(T.DynamicDrawUsage)); pg.setAttribute('alpha', new T.BufferAttribute(R.pAlpha, 1).setUsage(T.DynamicDrawUsage));
    R.pMat = new T.ShaderMaterial({ uniforms: { map: { value: R.glowT }, uScale: { value: 400 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale; void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * vA * t.a, 1.0); }' });
    R.points = new T.Points(pg, R.pMat); R.points.frustumCulled = false; R.scene.add(R.points);
    R.P = { x: new Float32Array(PC), y: new Float32Array(PC), z: new Float32Array(PC), vx: new Float32Array(PC), vy: new Float32Array(PC), vz: new Float32Array(PC), life: new Float32Array(PC), max: new Float32Array(PC), s0: new Float32Array(PC), s1: new Float32Array(PC), g: new Float32Array(PC), drag: new Float32Array(PC), r: new Float32Array(PC), gg: new Float32Array(PC), b: new Float32Array(PC), n: 0, next: 0 };
    R.fx = [];
    // halo du Noyau sous Elio
    R.pglow = new T.Mesh(dg, new T.MeshBasicMaterial({ map: R.glowT, color: 0xff6a2a, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); R.pglow.position.y = 0.06; R.scene.add(R.pglow);
    const dgu = R.pglow.geometry; // uv d'un cercle : déjà correctes pour la texture radiale
  }

  // ---------- API « mode immédiat » : la boucle de jeu redessine chaque image ----------
  const tmpC = new T.Color();
  function setM(m, i, x, y, z, s, yaw, sy) {
    const a = m.instanceMatrix.array, o = i * 16, c = Math.cos(yaw || 0) * s, sn = Math.sin(yaw || 0) * s, h = sy === undefined ? s : sy;
    a[o] = c; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = h; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
  }
  function setC(m, i, hex, k) { tmpC.setHex(hex); const a = m.instanceColor.array, o = i * 3; a[o] = tmpC.r * k; a[o + 1] = tmpC.g * k; a[o + 2] = tmpC.b * k; }
  function push(m, x, y, z, s, yaw, hex, k, sy) { if (m.count >= m.cap) return -1; const i = m.count++; setM(m, i, x, y, z, s, yaw, sy); if (hex !== undefined && m.instanceColor) setC(m, i, hex, k === undefined ? 1 : k); return i; }
  R.disc = (x, z, r, hex, a, y) => push(R.discs, x, y || 0.08, z, r, 0, hex, a);
  R.ring = (x, z, r, hex, a, y) => push(R.rings, x, y || 0.1, z, r, 0, hex, a);
  R.dark = (x, z, r, a, y) => push(R.darks, x, y || 0.07, z, r, 0, 0x000000, 1);
  R.shot = (x, y, z, s, hex) => push(R.shots, x, y, z, s, 0, hex, 1);
  R.eshot = (x, z, s, hex) => { push(R.eshots, x, 1, z, s, 0, hex, 1); push(R.ecore, x, 1, z, s, 0); };
  R.gem = (x, y, z, s, yaw, hex) => push(R.gems, x, y, z, s, yaw, hex, 1);
  R.block = (x, y, z, s, yaw, hex) => push(R.blocks, x, y, z, s, yaw, hex, 1);
  R.shieldAt = (x, y, z, s, yaw, hex, a) => push(R.shield, x, y, z, s, yaw, hex, a);
  R.enemy = (type, x, y, z, s, yaw, flash) => {
    const E = R.en[type]; if (!E) return; const b = E.body;
    const i = push(b, x, y, z, s, yaw, 0xffffff, 1 + flash * 5); push(E.rim, x, y, z, s * 1.14, yaw);
  };
  R.quad = (x1, z1, x2, z2, w, hex, a, y) => {
    if (R.qn >= R.qCap) return; const i = R.qn++, P = R.qPos, C = R.qCol, o = i * 12; y = y || 0.6;
    let dx = x2 - x1, dz = z2 - z1; const l = Math.hypot(dx, dz) || 1; const nx = -dz / l * w / 2, nz = dx / l * w / 2;
    P[o] = x1 + nx; P[o + 1] = y; P[o + 2] = z1 + nz; P[o + 3] = x2 + nx; P[o + 4] = y; P[o + 5] = z2 + nz; P[o + 6] = x2 - nx; P[o + 7] = y; P[o + 8] = z2 - nz; P[o + 9] = x1 - nx; P[o + 10] = y; P[o + 11] = z1 - nz;
    tmpC.setHex(hex); for (let k = 0; k < 4; k++) { C[o + k * 3] = tmpC.r * a; C[o + k * 3 + 1] = tmpC.g * a; C[o + k * 3 + 2] = tmpC.b * a; }
  };
  // éclair zigzag entre deux points
  R.bolt = (x1, z1, x2, z2, hex, w, a, y) => {
    const n = Math.max(3, Math.floor(Math.hypot(x2 - x1, z2 - z1) / 1.6)); let px = x1, pz = z1; const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    for (let i = 1; i <= n; i++) { const t = i / n, j = i === n ? 0 : (Math.random() - 0.5) * 1.6; const qx = x1 + dx * t + nx * j, qz = z1 + dz * t + nz * j; R.quad(px, pz, qx, qz, w, hex, a, y); R.quad(px, pz, qx, qz, w * 0.35, 0xffffff, a, (y || 0.6) + 0.01); px = qx; pz = qz; }
  };
  // effets temporisés : f(k) appelée chaque image avec k de 0 à 1
  R.timed = (dur, f) => { R.fx.push({ t: 0, dur, f }); };
  R.shock = (x, z, r, hex, dur = 0.4, y) => R.timed(dur, k => { R.ring(x, z, 0.5 + r * (1 - Math.pow(1 - k, 2)), hex, (1 - k) * 1.2, y); });
  R.flashDisc = (x, z, r, hex, dur = 0.25) => R.timed(dur, k => R.disc(x, z, r * (0.7 + k * 0.3), hex, (1 - k) * 0.7));
  R.boltFx = (pts, hex, w = 0.35, dur = 0.16) => R.timed(dur, k => { for (let i = 0; i < pts.length - 2; i += 2) R.bolt(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], hex, w * (1 - k * 0.5), 1 - k, 1); });
  R.lineFx = (x1, z1, x2, z2, w, hex, dur = 0.2) => R.timed(dur, k => { R.quad(x1, z1, x2, z2, w * (1 - k), hex, 1 - k, 0.9); R.quad(x1, z1, x2, z2, w * 0.3 * (1 - k), 0xffffff, 1 - k, 0.91); });

  // particules : emit(x,y,z, couleur, nombre, vitesse, durée, taille, montée, gravité)
  R.emit = (x, y, z, hex, n, spd = 4, life = 0.6, size = 0.6, up = 0, grav = 0, drag = 2) => {
    const P = R.P; tmpC.setHex(hex);
    for (let k = 0; k < n; k++) {
      const i = P.next; P.next = (P.next + 1) % R.PC; if (i >= P.n) P.n = i + 1;
      const a = Math.random() * Math.PI * 2, s = spd * (0.3 + Math.random() * 0.7), e = (Math.random() - 0.3);
      P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = Math.cos(a) * s; P.vz[i] = Math.sin(a) * s; P.vy[i] = up + e * s * 0.6;
      P.life[i] = P.max[i] = life * (0.6 + Math.random() * 0.6); P.s0[i] = size * (0.7 + Math.random() * 0.6); P.s1[i] = size * 0.2; P.g[i] = grav; P.drag[i] = drag;
      P.r[i] = tmpC.r; P.gg[i] = tmpC.g; P.b[i] = tmpC.b;
    }
  };
  R.spark = (x, y, z, hex, size, a) => { // particule d'une seule image
    const P = R.P, i = P.next; P.next = (P.next + 1) % R.PC; if (i >= P.n) P.n = i + 1; tmpC.setHex(hex);
    P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = P.vy[i] = P.vz[i] = 0; P.life[i] = 0.001; P.max[i] = 0.001 / (a || 1); P.s0[i] = P.s1[i] = size; P.g[i] = 0; P.drag[i] = 0; P.r[i] = tmpC.r; P.gg[i] = tmpC.g; P.b[i] = tmpC.b;
  };

  // nombres de dégâts (DOM, recyclés)
  R.nums = []; R.numI = 0;
  R.initNums = (layer) => { for (let i = 0; i < 36; i++) { const d = document.createElement('div'); d.className = 'num'; layer.appendChild(d); R.nums.push({ el: d, t: 0, x: 0, y: 0, z: 0 }); } };
  R.num = (x, y, z, txt, cls) => {
    if (!AW.settings.numbers || !R.nums.length) return; const n = R.nums[R.numI]; R.numI = (R.numI + 1) % R.nums.length;
    n.t = 0.75; n.x = x + (Math.random() - 0.5) * 0.6; n.y = y; n.z = z; n.el.textContent = txt; n.el.className = 'num ' + (cls || ''); n.el.style.display = 'block';
  };
  const v3 = new T.Vector3();
  R.toScreen = (x, y, z) => { v3.set(x, y, z).project(R.camera); return [(v3.x * 0.5 + 0.5) * R.W, (-v3.y * 0.5 + 0.5) * R.H, v3.z]; };

  // ---------- modèles : Elio, son fantôme, Mara, boss ----------
  function lam(c, e, ei) { return new T.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 1 }); }
  function humanoid(cfg) {
    const g = new T.Group(), M = cfg.mat ? () => cfg.mat : null;
    const m = n => M ? M() : lam(cfg[n]);
    const legG = new T.CylinderGeometry(0.13, 0.11, 0.85, 6); legG.translate(0, -0.42, 0);
    const armG = new T.CylinderGeometry(0.1, 0.08, 0.7, 6); armG.translate(0, -0.33, 0);
    const legL = new T.Mesh(legG, m('pants')); legL.position.set(-0.17, 0.9, 0); const legR = legL.clone(); legR.position.x = 0.17;
    const body = new T.Mesh(new T.CylinderGeometry(0.3, 0.36, 0.9, 8), m('coat')); body.position.y = 1.3;
    const tail = new T.Mesh(new T.CylinderGeometry(0.36, 0.46, 0.45, 8, 1, true), m('coat')); tail.position.y = 0.72;
    const head = new T.Mesh(new T.SphereGeometry(0.27, 12, 10), m('skin')); head.position.y = 2.0;
    const hair = new T.Group(); for (let i = 0; i < 7; i++) { const s = new T.Mesh(new T.ConeGeometry(0.11, 0.42, 5), m('hair')); const a = i / 7 * Math.PI * 2; s.position.set(Math.cos(a) * 0.18, 0.16, Math.sin(a) * 0.18 - 0.04); s.rotation.set(Math.sin(a) * 0.9 - 0.4, 0, -Math.cos(a) * 0.9); hair.add(s); }
    const cap = new T.Mesh(new T.SphereGeometry(0.29, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), m('hair')); hair.add(cap); hair.position.y = 2.05;
    const armL = new T.Mesh(armG, m('coat')); armL.position.set(-0.42, 1.68, 0); const armR = armL.clone(); armR.position.x = 0.42;
    g.add(legL, legR, body, tail, head, hair, armL, armR);
    let scarf = null, core = null;
    if (cfg.scarf !== undefined) { scarf = new T.Mesh(new T.TorusGeometry(0.24, 0.09, 6, 12), M ? M() : lam(cfg.scarf)); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.76; g.add(scarf);
      const tailS = new T.Mesh(new T.BoxGeometry(0.16, 0.6, 0.05), M ? M() : lam(cfg.scarf)); tailS.position.set(0.12, 1.5, -0.32); tailS.rotation.x = 0.4; g.add(tailS); g.userData.tailS = tailS; }
    if (cfg.bag) { const bag = new T.Mesh(new T.BoxGeometry(0.55, 0.45, 0.22), M ? M() : lam(cfg.bag)); bag.position.set(0, 1.35, -0.38); g.add(bag); }
    if (cfg.core) { core = new T.Mesh(new T.IcosahedronGeometry(0.11, 0), new T.MeshBasicMaterial({ color: cfg.core })); core.position.set(0, 1.45, 0.33); g.add(core); }
    g.userData = Object.assign(g.userData, { legL, legR, armL, armR, body, head, core, ph: 0 });
    g.scale.setScalar(cfg.scale || 1);
    return g;
  }
  R.makeElio = () => humanoid({ pants: 0x22222e, coat: 0x34508a, skin: 0xf0c8a8, hair: 0x2a2030, scarf: 0xff6a2a, bag: 0x6a4a36, core: 0xffffff, scale: 1.2 });
  R.makeGhost = () => humanoid({ mat: new T.MeshBasicMaterial({ color: 0x6fa8ff, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false }), scarf: 1 });
  R.makeMara = () => humanoid({ pants: 0x222018, coat: 0x2f6f5a, skin: 0xd8a888, hair: 0xb03a2a, scarf: 0xffd04a });
  R.makeKade = () => { const g = humanoid({ pants: 0x0c0c12, coat: 0x101826, skin: 0xe0c0b0, hair: 0xe8f4ff, scarf: 0x4ad6ff, core: 0x4ad6ff, scale: 1.2 }); return g; };
  R.animHumanoid = (g, spd, dt) => {
    const u = g.userData; u.ph += dt * (4 + spd * 1.2); const s = Math.min(1, spd / 6), sw = Math.sin(u.ph) * 0.8 * s;
    u.legL.rotation.x = sw; u.legR.rotation.x = -sw; u.armL.rotation.x = -sw * 0.8; u.armR.rotation.x = sw * 0.8;
    u.body.position.y = 1.3 + Math.abs(Math.cos(u.ph)) * 0.06 * s; if (u.tailS) u.tailS.rotation.x = 0.4 + s * 0.9 + Math.sin(u.ph * 2) * 0.15;
  };
  R.makeBoss = (id) => {
    const g = new T.Group(), u = g.userData;
    if (id === 'collecteur') {
      const cloak = new T.Mesh(new T.ConeGeometry(2.2, 5, 10, 1, true), lam(0x1a1220, 0x3a1060, 0.4)); cloak.position.y = 2.5; cloak.rotation.x = Math.PI;
      const mask = new T.Mesh(new T.SphereGeometry(1.5, 16, 12), lam(0xe8ded0)); mask.scale.set(1, 1.25, 0.6); mask.position.set(0, 5.4, 0.3);
      const eyeM = new T.MeshBasicMaterial({ color: 0xd0a0ff });
      const e1 = new T.Mesh(new T.BoxGeometry(0.6, 0.14, 0.1), eyeM); e1.position.set(-0.5, 5.6, 1.2); e1.rotation.z = 0.25; const e2 = e1.clone(); e2.position.x = 0.5; e2.rotation.z = -0.25;
      const hands = []; for (let i = 0; i < 2; i++) { const h = new T.Mesh(new T.DodecahedronGeometry(0.9, 0), lam(0xe8ded0, 0x6a3aa0, 0.3)); g.add(h); hands.push(h); }
      g.add(cloak, mask, e1, e2); u.hands = hands; u.mask = mask;
    } else if (id === 'kade') {
      const k = R.makeKade(); g.add(k); u.hum = k;
    } else if (id === 'heraut') {
      const core = new T.Mesh(new T.OctahedronGeometry(2.2, 0), lam(0xf4f0ff, 0xffffff, 0.35)); core.position.y = 5; core.scale.y = 1.6;
      const halo = new T.Mesh(new T.TorusGeometry(3.2, 0.14, 6, 48), new T.MeshBasicMaterial({ color: 0xffffff })); halo.position.y = 5; halo.rotation.x = Math.PI / 2;
      const wings = new T.Group(); for (let i = 0; i < 6; i++) { const w = new T.Mesh(new T.BoxGeometry(0.3, 0.2, 5.5), lam(0xd8d8e8, 0x8080ff, 0.3)); w.geometry.translate(0, 0, 3.6); w.rotation.y = i / 6 * Math.PI * 2; wings.add(w); } wings.position.y = 4.4;
      g.add(core, halo, wings); u.core = core; u.halo = halo; u.wings = wings;
    } else if (id === 'nul') {
      const sph = new T.Mesh(new T.SphereGeometry(4.2, 24, 18), new T.MeshBasicMaterial({ color: 0x000000 })); sph.position.y = 5;
      const rim = new T.Mesh(new T.SphereGeometry(4.6, 24, 18), new T.MeshBasicMaterial({ color: 0xff4fd8, side: T.BackSide })); rim.position.y = 5;
      const iris = new T.Mesh(new T.TorusGeometry(1.6, 0.25, 8, 40), new T.MeshBasicMaterial({ color: 0xffffff })); iris.position.set(0, 5, 4.1);
      const shards = new T.Group(); for (let i = 0; i < 10; i++) { const s = new T.Mesh(new T.OctahedronGeometry(0.7, 0), new T.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0x111111 })); s.userData.a = i / 10 * Math.PI * 2; shards.add(s); }
      g.add(sph, rim, iris, shards); u.iris = iris; u.shards = shards; u.sph = sph;
    }
    return g;
  };
  R.makeTruck = () => {
    const g = new T.Group();
    const b = new T.Mesh(new T.BoxGeometry(5, 2.4, 2.4), lam(0x2a2e38)); b.position.y = 1.5;
    const c = new T.Mesh(new T.BoxGeometry(1.6, 1.8, 2.3), lam(0x3a3e48)); c.position.set(3.2, 1.2, 0);
    const s1 = new T.Mesh(new T.BoxGeometry(5.05, 0.25, 2.45), new T.MeshBasicMaterial({ color: 0xff3030 })); s1.position.y = 2.2;
    const cage = new T.Mesh(new T.IcosahedronGeometry(0.8, 0), new T.MeshBasicMaterial({ color: 0xa070ff, wireframe: true })); cage.position.y = 3.2;
    g.add(b, c, s1, cage); g.userData.cage = cage; return g;
  };
  R.makeTerminal = (hex) => {
    const g = new T.Group();
    const p = new T.Mesh(new T.CylinderGeometry(0.5, 0.7, 1.6, 6), lam(0x2a2a3a)); p.position.y = 0.8;
    const s = new T.Mesh(new T.OctahedronGeometry(0.5, 0), new T.MeshBasicMaterial({ color: hex })); s.position.y = 2.3; g.add(p, s); g.userData.gem = s; return g;
  };

  // ---------- image ----------
  R.frame = function (dt) {
    R.U.time.value += dt;
    // effets temporisés
    for (let i = R.fx.length - 1; i >= 0; i--) { const f = R.fx[i]; f.t += dt; const k = Math.min(1, f.t / f.dur); f.f(k); if (k >= 1) R.fx.splice(i, 1); }
    // particules
    const P = R.P;
    for (let i = 0; i < P.n; i++) {
      if (P.life[i] <= 0) { R.pAlpha[i] = 0; R.pSize[i] = 0; continue; }
      P.life[i] -= dt; const dr = Math.max(0, 1 - P.drag[i] * dt);
      P.vx[i] *= dr; P.vy[i] = P.vy[i] * dr - P.g[i] * dt; P.vz[i] *= dr;
      P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
      const k = Math.max(0, P.life[i] / P.max[i]);
      R.pPos[i * 3] = P.x[i]; R.pPos[i * 3 + 1] = P.y[i]; R.pPos[i * 3 + 2] = P.z[i];
      R.pColA[i * 3] = P.r[i]; R.pColA[i * 3 + 1] = P.gg[i]; R.pColA[i * 3 + 2] = P.b[i];
      R.pSize[i] = P.s1[i] + (P.s0[i] - P.s1[i]) * k; R.pAlpha[i] = P.max[i] < 0.01 ? Math.min(1, 0.001 / P.max[i]) : Math.min(1, k * 1.5);
      if (P.max[i] < 0.01) P.life[i] = -1; // étincelle : vit une seule image
    }
    const pg = R.points.geometry; pg.setDrawRange(0, P.n);
    for (const a of ['position', 'color', 'size', 'alpha']) pg.attributes[a].needsUpdate = true;
    // rubans
    R.quads.geometry.setDrawRange(0, R.qn * 6); R.quads.geometry.attributes.position.needsUpdate = true; R.quads.geometry.attributes.color.needsUpdate = true;
    // instanciés
    const all = [R.shield, R.shots, R.eshots, R.ecore, R.gems, R.blocks, R.discs, R.rings, R.darks];
    for (const k in R.en) all.push(R.en[k].body, R.en[k].rim);
    for (const m of all) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // nombres
    for (const n of R.nums) { if (n.t <= 0) continue; n.t -= dt; n.y += dt * 2.2; if (n.t <= 0) { n.el.style.display = 'none'; continue; } const s = R.toScreen(n.x, n.y, n.z); n.el.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-50%)`; n.el.style.opacity = Math.min(1, n.t * 3); }
    R.voidWall.scale.set(R.U.voidR.value, 1, R.U.voidR.value);
    R.renderer.render(R.scene, R.camera);
    // remise à zéro du mode immédiat
    for (const m of all) m.count = 0; R.qn = 0;
  };
  // point de vue : caméra plongeante qui suit Elio
  R.follow = function (x, z, dt, shake) {
    const zm = AW.settings.zoom || 1, aspect = R.W / R.H, far = aspect < 1.2 ? 1.25 : 1;
    const tx = x, tz = z + 2, h = 31 * zm * far, back = 19 * zm * far;
    const k = 1 - Math.exp(-dt * 6);
    R.camLook.x += (tx - R.camLook.x) * k; R.camLook.z += (tz - R.camLook.z) * k;
    R.camera.position.set(R.camLook.x + (Math.random() - 0.5) * shake, h + (Math.random() - 0.5) * shake, R.camLook.z + back);
    R.camera.lookAt(R.camLook.x, 0, R.camLook.z - 1);
    R.camera.updateMatrixWorld();
    // trou de visibilité dans les immeubles devant Elio
    v3.set(x, 1.2, z).applyMatrix4(R.camera.matrixWorldInverse); R.U.pD.value = -v3.z;
    const s = R.toScreen(x, 1.2, z); R.U.pS.value.set(s[0] * R.pr, (R.H - s[1]) * R.pr); R.U.cutR.value = 110 * R.pr * (R.H / 400);
  };
  R.setClock = function (remain) { // aiguilles : 23 h 50 → minuit
    const mins = 60 - remain / 60; const am = mins / 60 * Math.PI * 2;
    for (const h of R.hands) h.rotation.z = -am;
  };
})();
