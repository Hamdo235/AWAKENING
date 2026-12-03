// Banc d'essai technique : mesure RÉELLE sur l'appareil (iPhone) — personnage 3D, ennemis animés par squelette,
// caméra, joystick, multitouch, ombres, particules, combat, sauvegarde, hors-ligne. Aucun chiffre n'est inventé : tout est mesuré ici.
(function () {
  const T = THREE, $ = id => document.getElementById(id);
  const PRESETS = {
    perf: { name: 'PERFORMANCE', pr: 1, shadow: 0, enemies: 15, particles: 1500, props: 150, std: false },
    bal: { name: 'ÉQUILIBRÉ', pr: 1.5, shadow: 1024, enemies: 30, particles: 4000, props: 300, std: false },
    qual: { name: 'QUALITÉ', pr: 2, shadow: 2048, enemies: 60, particles: 10000, props: 600, std: true }
  };
  const R = { feats: {}, runs: [], touchMax: 0, save: {}, errors: [] };
  window.addEventListener('error', e => R.errors.push(String(e.message)));
  const canvas = $('c');
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color(0x20263a); scene.fog = new T.Fog(0x20263a, 30, 90);
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 200);
  const hemi = new T.HemisphereLight(0xbcd0ff, 0x302020, 0.7); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffeedd, 0.9); sun.position.set(20, 30, 10); scene.add(sun); scene.add(sun.target);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -25; sun.shadow.camera.right = sun.shadow.camera.top = 25;
  let Q = PRESETS.bal, qKey = 'bal', world = null;

  // ---------- personnage à squelette (SkinnedMesh) construit en code ----------
  const NB = 5, H = 1.8;
  const skinGeo = (() => {
    const g = new T.CylinderGeometry(0.32, 0.4, H, 10, 10); g.translate(0, H / 2, 0);
    const p = g.attributes.position, idx = [], w = [];
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / H * (NB - 1), b = Math.min(NB - 2, Math.floor(y)), f = y - b; idx.push(b, b + 1, 0, 0); w.push(1 - f, f, 0, 0); }
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(w, 4)); return g;
  })();
  const headGeo = new T.SphereGeometry(0.3, 12, 10), armGeo = new T.CapsuleGeometry ? new T.CapsuleGeometry(0.1, 0.6, 4, 8) : new T.CylinderGeometry(0.1, 0.1, 0.8);
  function makeRig(color, std) {
    const bones = []; let parent = null;
    for (let i = 0; i < NB; i++) { const b = new T.Bone(); b.position.y = i ? H / (NB - 1) : 0; if (parent) parent.add(b); bones.push(b); parent = b; }
    const mat = std ? new T.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1 }) : new T.MeshLambertMaterial({ color });
    const m = new T.SkinnedMesh(skinGeo, mat); m.add(bones[0]); m.bind(new T.Skeleton(bones));
    const head = new T.Mesh(headGeo, mat); head.position.y = 0.3; bones[NB - 1].add(head);
    const aL = new T.Mesh(armGeo, mat); aL.position.set(-0.45, -0.2, 0); bones[NB - 2].add(aL); const aR = aL.clone(); aR.position.x = 0.45; bones[NB - 2].add(aR);
    m.castShadow = true; m.frustumCulled = false; m.userData = { bones, aL, aR };
    return m;
  }
  // clip de marche (keyframes sur les os) joué par AnimationMixer
  function walkClip(i) {
    const t = [0, 0.25, 0.5, 0.75, 1], q = a => new T.Quaternion().setFromEuler(new T.Euler(0, 0, a)).toArray();
    const tracks = [];
    for (let b = 1; b < NB; b++) { const s = 0.12 * (b % 2 ? 1 : -1); tracks.push(new T.QuaternionKeyframeTrack(`.bones[${b}].quaternion`, t, [].concat(q(0), q(s), q(0), q(-s), q(0)))); }
    return new T.AnimationClip('walk', 1, tracks);
  }
  const clip = walkClip();

  // ---------- monde ----------
  function build() {
    if (world) { scene.remove(world.root); world.root.traverse(o => { if (o.geometry && o.geometry !== skinGeo && o.geometry !== headGeo && o.geometry !== armGeo) o.geometry.dispose(); }); }
    const root = new T.Group(); scene.add(root);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr));
    renderer.shadowMap.enabled = !!Q.shadow; sun.castShadow = !!Q.shadow;
    if (Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    const gm = Q.std ? new T.MeshStandardMaterial({ color: 0x3a4a3a, roughness: 0.9 }) : new T.MeshLambertMaterial({ color: 0x3a4a3a });
    const ground = new T.Mesh(new T.PlaneGeometry(200, 200), gm); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; root.add(ground);
    const pm = Q.std ? new T.MeshStandardMaterial({ color: 0x8890a8, roughness: 0.7 }) : new T.MeshLambertMaterial({ color: 0x8890a8 });
    const props = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), pm, Q.props); props.castShadow = props.receiveShadow = true;
    const m4 = new T.Matrix4(), rng = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (let i = 0; i < Q.props; i++) { const x = (rng() - 0.5) * 160, z = (rng() - 0.5) * 160; if (Math.hypot(x, z) < 8) { i--; continue; } const h = 1 + rng() * 6, s = 1 + rng() * 3; m4.makeScale(s, h, s); m4.setPosition(x, h / 2, z); props.setMatrixAt(i, m4); }
    root.add(props);
    const player = makeRig(0x3070ff, Q.std); root.add(player);
    const enemies = [];
    for (let i = 0; i < Q.enemies; i++) {
      const e = makeRig(0xd04040, Q.std), a = Math.random() * 6.28, d = 10 + Math.random() * 25; e.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      const mix = new T.AnimationMixer(e); const act = mix.clipAction(clip); act.time = Math.random(); act.play();
      root.add(e); enemies.push({ m: e, mix, hp: 3, kx: 0, kz: 0, flash: 0 });
    }
    // particules (Points mis à jour par le CPU)
    const N = Q.particles, pg = new T.BufferGeometry(), pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
    pg.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    const pts = new T.Points(pg, new T.PointsMaterial({ color: 0x88ccff, size: 0.25, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; root.add(pts);
    for (let i = 0; i < N; i++) pos[i * 3 + 1] = -100;
    world = { root, player, enemies, pts, pos, vel, life, N, pi: 0, yaw: 0, hp: 100 };
    document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === qKey));
  }
  function burst(x, y, z, n, s) { const W = world; for (let k = 0; k < n; k++) { const i = W.pi; W.pi = (W.pi + 1) % W.N; W.pos[i * 3] = x; W.pos[i * 3 + 1] = y; W.pos[i * 3 + 2] = z; const a = Math.random() * 6.28, u = Math.random(); W.vel[i * 3] = Math.cos(a) * s * u; W.vel[i * 3 + 1] = Math.random() * s; W.vel[i * 3 + 2] = Math.sin(a) * s * u; W.life[i] = 0.6 + Math.random() * 0.6; } }

  // ---------- entrées tactiles (pointer events, multitouch) ----------
  const inp = { mx: 0, mz: 0, look: 0, attack: false, power: false, dash: false, active: new Set() };
  let sid = null, sx = 0, sy = 0, lid = null, lx = 0;
  const count = () => { R.touchMax = Math.max(R.touchMax, inp.active.size); };
  canvas.addEventListener('pointerdown', e => { audioInit(); inp.active.add(e.pointerId); count();
    if (e.clientX < innerWidth * 0.45 && sid === null) { sid = e.pointerId; sx = e.clientX; sy = e.clientY; $('stick').style.cssText = $('knob').style.cssText = `display:block;left:${sx}px;top:${sy}px`; }
    else if (lid === null) { lid = e.pointerId; lx = e.clientX; } });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId === sid) { let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy), k = Math.min(1, l / 55); if (l > 55) { dx *= 55 / l; dy *= 55 / l; } inp.mx = l > 6 ? dx / Math.max(l, 1) * k : 0; inp.mz = l > 6 ? dy / Math.max(l, 1) * k : 0; $('knob').style.left = sx + dx + 'px'; $('knob').style.top = sy + dy + 'px'; }
    if (e.pointerId === lid) { inp.look += (e.clientX - lx) * 0.008; lx = e.clientX; } });
  const up = e => { inp.active.delete(e.pointerId); if (e.pointerId === sid) { sid = null; inp.mx = inp.mz = 0; $('stick').style.display = $('knob').style.display = 'none'; } if (e.pointerId === lid) lid = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  [['bA', 'attack'], ['bP', 'power'], ['bD', 'dash']].forEach(([id, k]) => { const b = $(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); inp[k] = true; inp.active.add(e.pointerId); count(); b.classList.add('down'); });
    const off = e => { inp.active.delete(e.pointerId); b.classList.remove('down'); }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); });
  document.addEventListener('gesturestart', e => e.preventDefault());

  // ---------- son (Web Audio, déverrouillé au premier toucher) ----------
  let ac = null;
  function audioInit() { if (ac) { if (ac.state !== 'running') ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } }
  function sfx(f) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.22); }

  // ---------- simulation ----------
  let bot = false, cd = 0, kills = 0; const camTarget = new T.Vector3();
  function step(dt) {
    const W = world, P = W.player;
    if (bot) { const t = performance.now() / 1000; inp.mx = Math.cos(t * 0.4); inp.mz = Math.sin(t * 0.4); if (Math.random() < 0.05) inp.attack = true; if (Math.random() < 0.01) inp.power = true; }
    W.yaw += inp.look; inp.look = 0;
    const c = Math.cos(W.yaw), s = Math.sin(W.yaw), mx = inp.mx * c - inp.mz * s, mz = inp.mx * s + inp.mz * c;
    let sp = 7; if (inp.dash) { sp = 40; inp.dash = false; burst(P.position.x, 1, P.position.z, 30, 3); sfx(900); }
    P.position.x += mx * sp * dt; P.position.z += mz * sp * dt;
    if (mx || mz) P.rotation.y = Math.atan2(mx, mz);
    const b = P.userData.bones, ph = performance.now() / 160 * Math.hypot(mx, mz);
    for (let i = 1; i < NB; i++) b[i].rotation.z = Math.sin(ph + i) * 0.08 * Math.hypot(mx, mz);
    cd -= dt;
    if (inp.attack && cd <= 0) { cd = 0.25; P.userData.aR.rotation.x = -1.4; sfx(220);
      for (const e of W.enemies) { const dx = e.m.position.x - P.position.x, dz = e.m.position.z - P.position.z, d = Math.hypot(dx, dz); if (d < 2.6) { e.hp--; e.flash = 0.1; e.kx = dx / d * 14; e.kz = dz / d * 14; burst(e.m.position.x, 1.2, e.m.position.z, 25, 4); } } }
    inp.attack = false; P.userData.aR.rotation.x *= 0.85;
    if (inp.power) { inp.power = false; sfx(120); burst(P.position.x, 1, P.position.z, 600, 9);
      for (const e of W.enemies) { const dx = e.m.position.x - P.position.x, dz = e.m.position.z - P.position.z, d = Math.hypot(dx, dz) || 1; if (d < 8) { e.hp -= 2; e.kx = dx / d * 25; e.kz = dz / d * 25; } } }
    for (const e of W.enemies) {
      const m = e.m, dx = P.position.x - m.position.x, dz = P.position.z - m.position.z, d = Math.hypot(dx, dz) || 1;
      if (e.hp <= 0) { kills++; burst(m.position.x, 1, m.position.z, 80, 6); const a = Math.random() * 6.28; m.position.set(P.position.x + Math.cos(a) * 30, 0, P.position.z + Math.sin(a) * 30); e.hp = 3; }
      m.position.x += (dx / d * 3 + e.kx) * dt; m.position.z += (dz / d * 3 + e.kz) * dt; e.kx *= 0.9; e.kz *= 0.9; m.rotation.y = Math.atan2(dx, dz);
      e.mix.update(dt);
    }
    // particules
    const p = W.pos, v = W.vel, L = W.life;
    for (let i = 0; i < W.N; i++) { if (L[i] <= 0) continue; L[i] -= dt; v[i * 3 + 1] -= 9 * dt; p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt; if (L[i] <= 0) p[i * 3 + 1] = -100; }
    W.pts.geometry.attributes.position.needsUpdate = true;
    if (Math.random() < 0.3) burst(P.position.x, 1.5, P.position.z, 4, 1.5); // aura permanente
    // caméra à la 3e personne
    camTarget.set(P.position.x + s * 7, 4.5, P.position.z + c * 7); camera.position.lerp(camTarget, 1 - Math.exp(-dt * 8));
    camera.lookAt(P.position.x, 1.4, P.position.z);
    sun.position.set(P.position.x + 20, 30, P.position.z + 10); sun.target.position.copy(P.position);
  }

  // ---------- mesures ----------
  const ft = []; let last = performance.now(), phase = null;
  function stats(arr) {
    if (!arr.length) return null; const s = arr.slice().sort((a, b) => a - b), n = s.length, sum = s.reduce((a, b) => a + b, 0);
    const pct = q => s[Math.min(n - 1, Math.floor(n * q))];
    const worst1 = s.slice(Math.floor(n * 0.99)); const low1 = 1000 / (worst1.reduce((a, b) => a + b, 0) / worst1.length);
    return { frames: n, fpsMoy: +(1000 * n / sum).toFixed(1), p50ms: +pct(0.5).toFixed(1), p95ms: +pct(0.95).toFixed(1), p99ms: +pct(0.99).toFixed(1), low1pct: +low1.toFixed(1), saccades: +(100 * s.filter(x => x > 25).length / n).toFixed(1) + '%' };
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dtms = now - last; last = now; const dt = Math.min(0.05, dtms / 1000);
    if (document.hidden) return;
    ft.push(dtms); if (ft.length > 600) ft.shift();
    if (phase) { phase.ft.push(dtms); phase.min.push(dtms); }
    step(dt);
    renderer.render(scene, camera);
    const st = stats(ft.slice(-120));
    if (st && (now | 0) % 4 === 0) $('hud').textContent = `${Q.name}  ${st.fpsMoy} img/s  p95 ${st.p95ms} ms\nennemis ${Q.enemies}  particules ${Q.particles}  ombres ${Q.shadow || 'non'}  résolution x${renderer.getPixelRatio().toFixed(2)}\nappels ${renderer.info.render.calls}  triangles ${renderer.info.render.triangles}  toucher max ${R.touchMax}  éliminés ${kills}` + (phase ? `\n${phase.label} : ${Math.round((now - phase.t0) / 1000)} s / ${phase.dur} s` : '');
  }
  function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);

  // tests automatiques : 60 s par préréglage, ou 15 min en ÉQUILIBRÉ (dérive thermique, minute par minute)
  function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
  async function runPhase(key, secs, label, perMinute) {
    qKey = key; Q = PRESETS[key]; build(); await wait(1500);
    phase = { ft: [], min: [], t0: performance.now(), dur: secs, label }; const mins = [];
    for (let s = 0; s < secs; s += 1) { await wait(1000); if (perMinute && (s + 1) % 60 === 0) { mins.push(stats(phase.min).fpsMoy); phase.min = []; } }
    const res = Object.assign({ test: label, preset: Q.name, ennemis: Q.enemies, particules: Q.particles, ombres: Q.shadow, pixelRatio: renderer.getPixelRatio(), appels: renderer.info.render.calls, triangles: renderer.info.render.triangles }, stats(phase.ft));
    if (perMinute) res.imgParMinute = mins;
    phase = null; R.runs.push(res); return res;
  }
  let lock = null;
  async function wake() { try { if ('wakeLock' in navigator) lock = await navigator.wakeLock.request('screen'); R.feats.wakeLockObtenu = !!lock; } catch (e) { R.feats.wakeLockObtenu = 'refusé : ' + e.name; } }
  $('auto').onclick = async () => { bot = true; await wake(); for (const k of ['perf', 'bal', 'qual']) await runPhase(k, 60, 'auto-60s', false); bot = false; report(); };
  $('long').onclick = async () => { bot = true; await wake(); await runPhase('bal', 900, 'endurance-15min', true); bot = false; report(); };
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { qKey = b.dataset.q; Q = PRESETS[qKey]; build(); });

  // ---------- capacités de l'appareil (détection réelle, pas supposée) ----------
  async function detect() {
    const F = R.feats, gl = renderer.getContext();
    F.date = new Date().toISOString(); F.ua = navigator.userAgent; F.ecran = `${screen.width}x${screen.height} dpr ${devicePixelRatio}`;
    F.modeAutonome = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
    F.webgl2 = renderer.capabilities.isWebGL2; F.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const dbg = gl.getExtension('WEBGL_debug_renderer_info'); F.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    F.webgpu = !!navigator.gpu; if (navigator.gpu) { try { const a = await navigator.gpu.requestAdapter(); F.webgpuAdapter = !!a; if (a && a.limits) F.webgpuMaxTexture = a.limits.maxTextureDimension2D; } catch (e) { F.webgpuAdapter = 'erreur ' + e.name; } }
    F.wakeLockAPI = 'wakeLock' in navigator; F.vibrate = typeof navigator.vibrate === 'function'; F.gamepadAPI = typeof navigator.getGamepads === 'function';
    F.audioSession = !!navigator.audioSession; F.fullscreenAPI = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    F.orientationLock = !!(screen.orientation && screen.orientation.lock); F.serviceWorker = 'serviceWorker' in navigator; F.indexedDB = !!window.indexedDB;
    F.notifications = 'Notification' in window; F.deviceMotion = 'DeviceMotionEvent' in window; F.offscreenCanvas = 'OffscreenCanvas' in window; F.wasm = typeof WebAssembly === 'object';
    F.memoireJS = performance.memory ? Math.round(performance.memory.jsHeapSizeLimit / 1048576) + ' Mo' : 'non exposée (normal sur Safari)';
    if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); F.quotaStockage = Math.round(e.quota / 1048576) + ' Mo'; F.stockageUtilise = Math.round(e.usage / 1024) + ' Ko'; }
    if (navigator.storage && navigator.storage.persisted) F.stockagePersistant = await navigator.storage.persisted();
    // test sauvegarde : 1 Mo en IndexedDB, écriture + relecture
    try {
      const big = { t: Date.now(), data: 'x'.repeat(1 << 20) }; const t0 = performance.now();
      const db = await new Promise((res, rej) => { const r = indexedDB.open('bench', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      await new Promise((res, rej) => { const tx = db.transaction('s', 'readwrite'); tx.objectStore('s').put(big, 'save'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      const t1 = performance.now();
      const got = await new Promise((res, rej) => { const r = db.transaction('s').objectStore('s').get('save'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      R.save.indexedDB_1Mo = `écriture ${(t1 - t0).toFixed(1)} ms, relecture ${(performance.now() - t1).toFixed(1)} ms, intègre=${got && got.data.length === big.data.length}`;
      const prev = localStorage.getItem('bench_last'); R.save.derniereVisite = prev || 'première visite'; localStorage.setItem('bench_last', new Date().toISOString());
    } catch (e) { R.save.erreur = String(e); }
    if (location.protocol === 'https:' && 'serviceWorker' in navigator) { try { await navigator.serviceWorker.register('sw.js'); F.horsLigne = 'service worker installé (recharger en mode avion pour vérifier)'; } catch (e) { F.horsLigne = 'échec ' + e.name; } }
  }
  function report() {
    if (ac) R.feats.latenceAudio = `base ${(ac.baseLatency * 1000 || 0).toFixed(1)} ms, sortie ${((ac.outputLatency || 0) * 1000).toFixed(1)} ms, état ${ac.state}`;
    R.feats.toucherSimultaneMax = R.touchMax; R.feats.manettesConnectees = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean).map(g => g.id) : [];
    $('out').textContent = JSON.stringify(R, null, 1); $('panel').style.display = 'block';
  }
  $('rep').onclick = report; $('close').onclick = () => $('panel').style.display = 'none';
  $('copy').onclick = () => { const t = $('out').textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => $('copy').textContent = 'Copié !').catch(() => { const r = document.createRange(); r.selectNodeContents($('out')); getSelection().removeAllRanges(); getSelection().addRange(r); $('copy').textContent = 'Sélectionné : copie manuelle'; }); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && lock === null && phase) wake(); });

  resize(); build(); detect(); requestAnimationFrame(loop);
  window.BENCH = { R, run: runPhase, PRESETS, report };
})();
