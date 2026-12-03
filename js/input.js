// AWAKENING — commandes : un joystick flottant pour bouger, deux boutons (Rupture, Éveil). Les pouvoirs tirent seuls.
(function () {
  const AW = window.AW;
  const I = AW.input = { mx: 0, mz: 0, dash: false, awake: false, keys: {}, stick: null, enabled: false };
  let base, knob, sid = null, sx = 0, sy = 0;
  I.init = function () {
    base = AW.$('stickBase'); knob = AW.$('stickKnob');
    const zone = AW.$('touchZone');
    zone.addEventListener('pointerdown', e => {
      AW.audio.init(); if (!I.enabled || sid !== null) return;
      sid = e.pointerId; sx = e.clientX; sy = e.clientY; zone.setPointerCapture && zone.setPointerCapture(e.pointerId);
      base.style.transform = `translate(${sx}px,${sy}px)`; knob.style.transform = `translate(${sx}px,${sy}px)`; base.classList.add('on'); knob.classList.add('on');
    });
    const move = e => {
      if (e.pointerId !== sid) return; const R = 56 * (AW.settings.btnScale || 1);
      let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy);
      if (l > R) { // le socle suit le doigt : pas besoin de revenir au point de départ
        sx += dx * (1 - R / l); sy += dy * (1 - R / l); dx = e.clientX - sx; dy = e.clientY - sy;
        base.style.transform = `translate(${sx}px,${sy}px)`;
      }
      const k = Math.min(1, Math.hypot(dx, dy) / R); const a = Math.atan2(dy, dx);
      I.tx = Math.cos(a) * (k < 0.15 ? 0 : k); I.tz = Math.sin(a) * (k < 0.15 ? 0 : k);
      knob.style.transform = `translate(${sx + dx}px,${sy + dy}px)`;
    };
    const up = e => { if (e.pointerId !== sid) return; sid = null; I.tx = I.tz = 0; base.classList.remove('on'); knob.classList.remove('on'); };
    zone.addEventListener('pointermove', move); zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    const btn = (id, key) => {
      const b = AW.$(id);
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AW.audio.init(); I[key] = true; b.classList.add('down'); });
      const off = () => b.classList.remove('down');
      b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    };
    btn('bDash', 'dash'); btn('bAwake', 'awake');
    window.addEventListener('keydown', e => {
      AW.audio.init(); const k = e.key.toLowerCase(); I.keys[k] = true;
      if (k === ' ' || k === 'shift') I.dash = true; if (k === 'e') I.awake = true;
      if (k === 'escape' || k === 'p') AW.ui && AW.ui.togglePause();
      if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', e => { I.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { I.keys = {}; I.tx = I.tz = 0; sid = null; });
    I.tx = I.tz = 0;
  };
  I.read = function () {
    const K = I.keys; const x = (K.d || K.arrowright ? 1 : 0) - (K.a || K.q || K.arrowleft ? 1 : 0), z = (K.s || K.arrowdown ? 1 : 0) - (K.w || K.z || K.arrowup ? 1 : 0);
    if (x || z) { const l = Math.hypot(x, z); I.mx = x / l; I.mz = z / l; } else { I.mx = I.tx; I.mz = I.tz; }
  };
  I.consume = k => { const v = I[k]; I[k] = false; return v; };
  I.reset = () => { I.dash = I.awake = false; I.tx = I.tz = 0; };
})();
