// AWAKENING — sons et musique synthétisés (Web Audio)
(function () {
  class Audio {
    constructor() { this.ctx = null; this.sfxOn = true; this.musicOn = true; this.chargeNode = null; this.musicTimer = null; }
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.7; this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain(); this.sfx.connect(this.master);
      this.mus = this.ctx.createGain(); this.mus.gain.value = 0.28; this.mus.connect(this.master);
      const len = this.ctx.sampleRate; const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate); const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = b;
      this.apply();
    }
    apply() { if (!this.ctx) return; this.sfx.gain.value = this.sfxOn ? 1 : 0; this.mus.gain.value = this.musicOn ? 0.28 : 0; }
    get ok() { return this.ctx && this.sfxOn; }
    noise(dur, f, q, vol, type = 'lowpass', f2) {
      const c = this.ctx, t = c.currentTime;
      const s = c.createBufferSource(); s.buffer = this.noiseBuf;
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
      const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(fl); fl.connect(g); g.connect(this.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    }
    tone(type, f1, f2, dur, vol, delay = 0) {
      const c = this.ctx, t = c.currentTime + delay;
      const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
    }
    hit(big, L = 0) {
      if (!this.ok) return;
      this.noise((big ? 0.25 : 0.12) * (1 + L), (big ? 1800 : 2600) * (1 - L * 0.4), 1, Math.min(1, (big ? 0.9 : 0.6) + L * 0.3));
      this.tone('sine', (big ? 140 : 190) * (1 - L * 0.45), 35, (big ? 0.25 : 0.12) * (1 + L), Math.min(1, (big ? 0.9 : 0.6) + L * 0.3));
      if (L > 0.2) this.tone('triangle', 70 - L * 25, 28, 0.2 + L * 0.3, 0.5 + L * 0.4); // basse lourde : on sent la puissance
    }
    whoosh() { if (!this.ok) return; this.noise(0.18, 600, 2, 0.35, 'bandpass', 2400); }
    guard() { if (!this.ok) return; this.tone('square', 900, 500, 0.08, 0.15); this.noise(0.08, 3000, 3, 0.3, 'highpass'); }
    blast(kind) {
      if (!this.ok) return;
      if (kind === 'bolt' || kind === 'laser') { this.tone('square', 1800, 300, 0.08, 0.1); this.noise(0.06, 5000, 2, 0.2, 'highpass'); }
      else if (kind === 'heavy') { this.tone('sawtooth', 120, 400, 0.2, 0.2); this.noise(0.2, 600, 1, 0.4); }
      else if (kind === 'fire') { this.noise(0.18, 900, 1, 0.35, 'bandpass', 2500); this.tone('sine', 300, 700, 0.12, 0.12); }
      else { this.tone('sawtooth', 300, 900, 0.12, 0.12); this.tone('sine', 600, 1400, 0.15, 0.2); }
    }
    boom(size = 1) { if (!this.ok) return; this.noise(0.5 + size * 0.2, 900, 0.7, Math.min(1, 0.5 + size * 0.15), 'lowpass', 80); this.tone('sine', 90, 30, 0.5 + size * 0.1, 0.8); }
    snap() { if (!this.ok) return; this.noise(0.05, 5000, 4, 0.9, 'highpass'); this.tone('sine', 3000, 1200, 0.05, 0.3); }
    timeStop(on) {
      if (!this.ok) return;
      if (on) { this.tone('sine', 1600, 60, 1.2, 0.35); this.tone('triangle', 800, 30, 1.4, 0.25); this.noise(1.2, 3000, 1, 0.4, 'lowpass', 100);
        [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5].forEach(d => this.tone('square', 2200, 2100, 0.03, 0.08, d)); }
      else { this.tone('sine', 60, 1600, 0.6, 0.3); this.noise(0.5, 100, 1, 0.5, 'lowpass', 4000); }
    }
    thunder() { if (!this.ok) return; this.noise(0.08, 6000, 1, 0.8, 'highpass'); this.noise(1.6, 400, 0.7, 0.9, 'lowpass', 40); this.tone('sine', 50, 25, 1.2, 0.6); }
    blink() { if (!this.ok) return; this.tone('sine', 3200, 900, 0.07, 0.12); }
    // fanfare de transformation : plus la forme est haute, plus l'accord est grave et large
    sting(form = 0) {
      if (!this.ok) return;
      const base = 110 / Math.pow(1.06, Math.min(14, form));
      [1, 1.5, 2, 2.52, 3].forEach((m, i) => { this.tone('sawtooth', base * m, base * m * 1.01, 1.6, 0.07, i * 0.04); this.tone('square', base * m * 2, base * m * 2, 0.9, 0.03, 0.1 + i * 0.04); });
      this.tone('sine', base / 2, base / 2.2, 2, 0.5);
    }
    setIntensity(n) { this.intensity = n; }
    step(k = 1) { if (!this.ok) return; this.noise(0.05, 900 + Math.random() * 400, 1.5, 0.08 * k, 'bandpass'); }
    land() { if (!this.ok) return; this.noise(0.15, 500, 1, 0.3); this.tone('sine', 90, 40, 0.12, 0.3); }
    jump() { if (!this.ok) return; this.noise(0.1, 1400, 2, 0.12, 'bandpass', 2600); }
    ping() { if (!this.ok) return; this.tone('sine', 1320, 1760, 0.12, 0.15); this.tone('sine', 1760, 2200, 0.15, 0.1, 0.08); }
    perfect() { if (!this.ok) return; this.tone('sine', 2400, 600, 0.5, 0.2); this.noise(0.4, 3000, 2, 0.2, 'highpass'); }
    rumble() { if (!this.ok) return; this.noise(0.9, 300, 0.6, 0.8, 'lowpass', 50); }
    vanish() { if (!this.ok) return; this.tone('sine', 2400, 400, 0.12, 0.2); this.noise(0.1, 4000, 2, 0.2, 'highpass'); }
    ui() { if (!this.ok) return; this.tone('triangle', 880, 1320, 0.06, 0.15); }
    levelUp() { if (!this.ok) return; [523, 659, 784, 1046].forEach((f, i) => this.tone('square', f, f, 0.18, 0.12, i * 0.09)); }
    transform() { if (!this.ok) return; this.tone('sawtooth', 80, 1200, 1.3, 0.25); this.noise(1.4, 200, 1, 0.6, 'lowpass', 6000); setTimeout(() => this.boom(3), 1100); }
    ko() { if (!this.ok) return; this.boom(2); this.tone('sawtooth', 400, 60, 0.9, 0.2); }
    beamStart() {
      if (!this.ok) return null;
      const c = this.ctx, t = c.currentTime;
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 70;
      const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 141;
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
      const g = c.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.08);
      o.connect(f); o2.connect(f); s.connect(f); f.connect(g); g.connect(this.sfx); o.start(); o2.start(); s.start();
      return { stop: () => { const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.25); [o, o2, s].forEach(x => x.stop(n + 0.3)); } };
    }
    chargeLoop(on, level = 0) {
      if (!this.ctx) return;
      if (on && !this.chargeNode && this.sfxOn) {
        const c = this.ctx;
        const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.value = 300;
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55;
        const og = c.createGain(); og.gain.value = 0.08;
        const g = c.createGain(); g.gain.value = 0.001; g.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 0.2);
        s.connect(f); f.connect(g); o.connect(og); og.connect(g); g.connect(this.sfx); s.start(); o.start();
        this.chargeNode = { s, f, o, g };
      }
      if (this.chargeNode) {
        if (on) { this.chargeNode.f.frequency.value = 250 + level * 900; this.chargeNode.o.frequency.value = 50 + level * 60; }
        else { const n = this.ctx.currentTime, cn = this.chargeNode; cn.g.gain.setValueAtTime(cn.g.gain.value, n); cn.g.gain.exponentialRampToValueAtTime(0.001, n + 0.2); cn.s.stop(n + 0.25); cn.o.stop(n + 0.25); this.chargeNode = null; }
      }
    }

    // nouveaux sons de la boucle
    pick() { if (!this.ok) return; this.tone('sine', 1500 + Math.random() * 400, 2400, 0.05, 0.05); }
    zap() { if (!this.ok) return; this.noise(0.12, 4000, 3, 0.25, 'bandpass', 1500); this.tone('square', 1200, 200, 0.1, 0.06); }
    grav() { if (!this.ok) return; this.tone('sine', 200, 40, 0.6, 0.35); this.noise(0.5, 300, 2, 0.2, 'lowpass', 60); }
    tick() { if (!this.ok) return; this.tone('triangle', 2400, 2300, 0.04, 0.2); this.tone('sine', 600, 300, 0.3, 0.12, 0.02); }
    slash() { if (!this.ok) return; this.noise(0.12, 6000, 2, 0.35, 'highpass'); this.tone('sawtooth', 2400, 600, 0.1, 0.07); }
    shieldBreak() { if (!this.ok) return; this.noise(0.4, 5000, 1, 0.6, 'highpass', 800); [1320, 990, 660].forEach((f, i) => this.tone('square', f, f * 0.98, 0.12, 0.1, i * 0.05)); }
    rewind() { if (!this.ok) return; this.tone('sawtooth', 200, 2400, 0.8, 0.18); this.noise(0.8, 300, 1, 0.4, 'bandpass', 5000); [0, 0.1, 0.2, 0.3, 0.4, 0.5].forEach(d => this.tone('square', 3000, 2900, 0.02, 0.1, d)); }
    erase() { if (!this.ok) return; this.tone('sine', 400, 30, 2.5, 0.4); this.noise(2.5, 8000, 0.5, 0.5, 'highpass', 200); }
    memory() { if (!this.ok) return; [659, 784, 988, 1319].forEach((f, i) => { this.tone('sine', f, f, 0.9, 0.12, i * 0.12); this.tone('triangle', f * 2, f * 2, 0.5, 0.04, i * 0.12 + 0.05); }); }
    radio() { if (!this.ok) return; this.noise(0.25, 2000, 4, 0.2, 'bandpass'); this.tone('square', 1000, 1000, 0.05, 0.06, 0.25); this.tone('square', 1000, 1000, 0.05, 0.06, 0.35); }
    alarm() { if (!this.ok) return; for (let i = 0; i < 3; i++) this.tone('square', 880, 660, 0.25, 0.08, i * 0.3); }
    card() { if (!this.ok) return; this.tone('triangle', 660, 1320, 0.15, 0.15); this.tone('sine', 1320, 1760, 0.25, 0.1, 0.06); }
    setTension(k) { this.tension = k; }

    // Musique : pulsation d'horloge, basse obsédante ; la tension monte avec le temps qui reste
    music(kind) {
      if (!this.ctx) return;
      if (this.kind === kind && this.musicTimer) return;
      this.stopMusic(); this.kind = kind;
      const c = this.ctx; let i = 0; let next = c.currentTime + 0.1;
      const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
      const note = (type, f, t, dur, vol, cut, q) => {
        const o = c.createOscillator(); o.type = type; o.frequency.value = f;
        const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut || 2000; fl.Q.value = q || 0.7;
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(fl); fl.connect(g); g.connect(this.mus); o.start(t); o.stop(t + dur + 0.02);
      };
      const click = (t, f, v) => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 6; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03); s.connect(fl); fl.connect(g); g.connect(this.mus); s.start(t, Math.random() * 0.5); s.stop(t + 0.04); };
      const kick = t => { const o = c.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.18); const g = c.createGain(); g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + 0.26); };
      // progression en mineur : la, fa, do, sol
      const prog = kind === 'menu' ? [57, 53, 60, 55] : kind === 'boss' ? [50, 50, 53, 48] : [45, 41, 48, 43];
      const arp = [0, 7, 12, 15, 19, 15, 12, 7];
      const tick = () => {
        const ten = kind === 'loop' ? (this.tension || 0) : kind === 'boss' ? 0.8 : 0;
        const bpm = kind === 'menu' ? 80 : 112 + ten * 34, step = 60 / bpm / 4;
        while (next < c.currentTime + 0.25) {
          const s = i % 16, bar = Math.floor(i / 16) % prog.length, root = prog[bar], I = this.intensity || 0;
          // tic-tac de l'horloge
          if (s % 4 === 0) click(next, s % 8 === 0 ? 3200 : 2400, kind === 'menu' ? 0.12 : 0.22);
          if (kind === 'menu') {
            if (s === 0) { note('triangle', mtof(root - 12), next, step * 15, 0.22, 500); note('sine', mtof(root + 3), next, step * 14, 0.05, 1500); }
            if (s % 3 === 0) note('sine', mtof(root + 12 + arp[(i / 3 | 0) % 8]), next, step * 2.5, 0.07, 2600);
          } else {
            if (s === 0 || s === 8 || (I >= 1 && s === 11) || (kind === 'boss' && s % 4 === 0)) kick(next);
            if (s === 4 || s === 12) click(next, 1200, 0.35);
            note('sawtooth', mtof(root - 12 + (s % 8 === 7 ? 12 : 0)), next, step * 0.85, 0.16, 380 + ten * 900 + I * 300, 4);
            if (s % 2 === 0) note('square', mtof(root + 12 + arp[(i >> 1) % 8]), next, step * 1.4, 0.035 + ten * 0.02, 1800 + ten * 2000);
            if (s === 0) note('sawtooth', mtof(root + 3), next, step * 16, 0.035, 900 + ten * 1200);
            if (ten > 0.6 && s % 4 === 2) note('triangle', mtof(root + 24 + (s === 2 ? 3 : 7)), next, step, 0.05, 4000);
          }
          next += step; i++;
        }
      };
      tick(); this.musicTimer = setInterval(tick, 90);
    }
    stopMusic() { if (this.musicTimer) clearInterval(this.musicTimer); this.musicTimer = null; this.kind = null; }
  }
  AW.audio = new Audio();
})();
