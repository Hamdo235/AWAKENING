// Arène (toit-dojo au crépuscule, tout procédural), lumières, ombres, effets d'impact, caméra latérale.
import * as THREE from 'three';

export function buildStage(scene: THREE.Scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color('#1b2a6b') }, mid: { value: new THREE.Color('#e8607a') }, low: { value: new THREE.Color('#ffc26b') } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,mid,low; varying vec3 vp; void main(){ float h=vp.y; vec3 c=mix(low,mid,smoothstep(-.02,.12,h)); c=mix(c,top,smoothstep(.12,.55,h)); gl_FragColor=vec4(c,1.); }',
  }));
  scene.add(sky);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshBasicMaterial({ color: '#fff1c9' }));
  sun.position.set(-14, 7, -70); scene.add(sun);
  {
    const n = 90, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n), o = new THREE.Object3D(); let s = 7;
    const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const far = i < 45, w = 2 + r() * 4, h = (far ? 8 : 4) + r() * (far ? 22 : 12);
      o.position.set(-60 + r() * 120, h / 2 - 6, far ? -55 - r() * 10 : -32 - r() * 8); o.scale.set(w, h, w); o.updateMatrix();
      im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color(far ? '#5b3a6e' : '#2a1838'));
    }
    scene.add(im);
  }
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!;
  x.fillStyle = '#b77b4f'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#a96f45' : '#bf8455'; x.fillRect(0, i * 32, 512, 30); x.fillStyle = '#7a4a2b'; x.fillRect(0, i * 32 + 30, 512, 2); }
  x.strokeStyle = '#f4ead8'; x.lineWidth = 10; x.beginPath(); x.arc(256, 256, 200, 0, 7); x.stroke();
  x.lineWidth = 4; x.beginPath(); x.arc(256, 256, 180, 0, 7); x.stroke();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 64), new THREE.MeshToonMaterial({ map: tex }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(7.05, 7.3, 0.5, 64, 1, true), new THREE.MeshToonMaterial({ color: '#4a2a3a' }));
  rim.position.y = -0.25; scene.add(rim);
  for (const sx of [-6, 6]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 12), new THREE.MeshToonMaterial({ color: '#c23a3a' }));
    p.position.set(sx, 1.2, -2.6); scene.add(p);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe8a8' }));
    l.position.set(sx, 2.5, -2.6); scene.add(l);
  }
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 12, 6), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
  rope.rotation.z = Math.PI / 2; rope.position.set(0, 2.0, -2.6); scene.add(rope);
  scene.add(new THREE.HemisphereLight('#ffd7c2', '#4b3561', 1.1));
  const key = new THREE.DirectionalLight('#fff2e0', 2.4); key.position.set(-3, 5, 6); scene.add(key);
  const back = new THREE.DirectionalLight('#ff8fb0', 1.3); back.position.set(4, 3, -5); scene.add(back);
}

export function blobShadow() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(30,10,30,.55)'); g.addColorStop(1, 'rgba(30,10,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; return m;
}

// ---------- effets d'impact (pool, aucune allocation pendant le jeu) ----------
const NS = 160;
export class Fx {
  pts: THREE.Points; pos = new Float32Array(NS * 3); vel = new Float32Array(NS * 3); life = new Float32Array(NS); col = new Float32Array(NS * 3);
  rings: { m: THREE.Mesh; t: number; max: number }[] = [];
  flash: THREE.Mesh; flashT = 0; shake = 0; i = 0;
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!;
    const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(0.4, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.09, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pts.frustumCulled = false; scene.add(this.pts);
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 40), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false; scene.add(m); this.rings.push({ m, t: 1, max: 1 });
    }
    this.flash = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.flash.visible = false; scene.add(this.flash);
    this.life.fill(0);
  }
  impact(x: number, y: number, kind: 'light' | 'heavy' | 'block') {
    const n = kind === 'heavy' ? 46 : kind === 'block' ? 18 : 26;
    const color = kind === 'block' ? [0.55, 0.85, 1] : kind === 'heavy' ? [1, 0.75, 0.35] : [1, 0.95, 0.8];
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % NS, a = Math.random() * Math.PI * 2, s = (kind === 'heavy' ? 5 : 3.2) * (0.4 + Math.random());
      this.pos.set([x, y, 0.3], i * 3); this.vel.set([Math.cos(a) * s, Math.sin(a) * s + 1, (Math.random() - 0.5) * 2], i * 3);
      this.col.set(color, i * 3); this.life[i] = 0.25 + Math.random() * 0.25;
    }
    const r = this.rings.find(r => r.t >= r.max) ?? this.rings[0];
    r.t = 0; r.max = kind === 'heavy' ? 0.28 : 0.18; r.m.position.set(x, y, 0.35); r.m.visible = true;
    (r.m.material as THREE.MeshBasicMaterial).color.setRGB(color[0], color[1], color[2]);
    this.flash.position.set(x, y, 0.4); this.flashT = kind === 'heavy' ? 0.09 : 0.05; this.flash.visible = true;
    this.shake = Math.max(this.shake, kind === 'heavy' ? 0.16 : kind === 'block' ? 0.04 : 0.07);
  }
  update(dt: number) {
    for (let i = 0; i < NS; i++) {
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -99; continue; }
      this.life[i] -= dt; this.vel[i * 3 + 1] -= 9 * dt;
      for (let k = 0; k < 3; k++) { this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt; this.vel[i * 3 + k] *= 0.94; }
    }
    this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
    for (const r of this.rings) {
      if (r.t >= r.max) { r.m.visible = false; continue; }
      r.t += dt; const k = r.t / r.max; r.m.scale.setScalar(0.1 + k * 0.6); (r.m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    }
    if (this.flashT > 0) { this.flashT -= dt; this.flash.scale.setScalar(0.25 + (0.1 - this.flashT) * 2); (this.flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, this.flashT * 10); } else this.flash.visible = false;
    this.shake *= Math.pow(0.0015, dt);
  }
}

export class SideCamera {
  cam: THREE.PerspectiveCamera; x = 0; dist = 5;
  constructor(aspect: number) { this.cam = new THREE.PerspectiveCamera(30, aspect, 0.1, 200); }
  update(xs: number[], ys: number[], shake: number, dt: number) {
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2, spread = Math.max(...xs) - Math.min(...xs);
    const want = Math.max(4.6, 3.2 + spread * 1.15) * Math.max(1, 1.9 / this.cam.aspect);
    const k = Math.min(1, dt * 5);
    this.x += (mid - this.x) * k; this.dist += (want - this.dist) * k;
    const lift = Math.max(...ys) * 0.35;
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    this.cam.position.set(this.x + sx, 1.25 + lift + sy, this.dist);
    this.cam.lookAt(this.x + sx * 0.5, 1.0 + lift + sy * 0.5, 0);
  }
}
