// Sons synthétisés (Web Audio), aucun fichier. Démarre au premier toucher (règle iOS).
let ctx: AudioContext | null = null, master: GainNode, noise: AudioBuffer;
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { (navigator as any).audioSession && ((navigator as any).audioSession.type = 'playback'); } catch { /* iOS 17+ seulement */ }
  ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function env(g: GainNode, t: number, a: number, peak: number, dur: number) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function noiseHit(t: number, f0: number, f1: number, q: number, peak: number, dur: number, type: BiquadFilterType = 'bandpass') {
  const s = ctx!.createBufferSource(); s.buffer = noise; const f = ctx!.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx!.createGain(); env(g, t, 0.004, peak, dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function thump(t: number, f0: number, f1: number, peak: number, dur: number) {
  const o = ctx!.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx!.createGain(); env(g, t, 0.003, peak, dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
export function sfx(kind: 'whoosh' | 'whooshHeavy' | 'hit' | 'hitHeavy' | 'block' | 'fall' | 'jump' | 'land') {
  if (!ctx) return; const t = ctx.currentTime;
  switch (kind) {
    case 'whoosh': noiseHit(t, 900, 2600, 1.2, 0.18, 0.12); break;
    case 'whooshHeavy': noiseHit(t, 500, 1800, 1, 0.28, 0.2); break;
    case 'hit': thump(t, 180, 60, 0.9, 0.12); noiseHit(t, 2500, 900, 0.8, 0.5, 0.07); break;
    case 'hitHeavy': thump(t, 140, 40, 1, 0.22); noiseHit(t, 1800, 500, 0.7, 0.7, 0.14); noiseHit(t + 0.01, 5000, 2000, 2, 0.25, 0.05, 'highpass'); break;
    case 'block': noiseHit(t, 3200, 2400, 6, 0.4, 0.06); thump(t, 420, 300, 0.25, 0.05); break;
    case 'fall': thump(t, 90, 35, 1, 0.35); noiseHit(t, 400, 120, 0.8, 0.5, 0.3, 'lowpass'); break;
    case 'jump': noiseHit(t, 600, 1400, 1, 0.08, 0.1); break;
    case 'land': thump(t, 120, 60, 0.35, 0.08); break;
  }
}
