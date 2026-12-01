// AWAKENING — entrées : joystick flottant, caméra au doigt, boutons (déplaçables), clavier + souris
(function () {
  const I = AW.input = {
    joy: { x: 0, y: 0, id: null, ox: 0, oy: 0, mag: 0 }, look: { dx: 0, dy: 0, id: null, lx: 0, ly: 0 },
    held: {}, pressed: {}, released: {}, keys: {}, mouseLook: false,
    init() {
      const zone = AW.$('joyZone'), base = AW.$('joyBase'), knob = AW.$('joyKnob'); const R = 56;
      zone.addEventListener('pointerdown', e => {
        if (this.joy.id !== null) return; e.preventDefault();
        this.joy.id = e.pointerId; zone.setPointerCapture(e.pointerId);
        const r = zone.getBoundingClientRect(); this.joy.ox = e.clientX; this.joy.oy = e.clientY;
        base.style.left = (e.clientX - r.left) + 'px'; base.style.top = (e.clientY - r.top) + 'px'; base.classList.add('on');
      });
      zone.addEventListener('pointermove', e => {
        if (e.pointerId !== this.joy.id) return;
        let dx = e.clientX - this.joy.ox, dy = e.clientY - this.joy.oy; const l = Math.hypot(dx, dy);
        if (l > R) { dx *= R / l; dy *= R / l; }
        knob.style.transform = `translate(${dx}px,${dy}px)`; this.joy.x = dx / R; this.joy.y = -dy / R; this.joy.mag = Math.min(1, l / R);
      });
      const jup = e => { if (e.pointerId !== this.joy.id) return; this.joy.id = null; this.joy.x = this.joy.y = this.joy.mag = 0; base.classList.remove('on'); knob.style.transform = ''; };
      zone.addEventListener('pointerup', jup); zone.addEventListener('pointercancel', jup);
      // caméra : glisser sur la moitié droite de l'écran
      const lz = AW.$('lookZone');
      lz.addEventListener('pointerdown', e => { if (this.look.id !== null) return; this.look.id = e.pointerId; lz.setPointerCapture(e.pointerId); this.look.lx = e.clientX; this.look.ly = e.clientY; this.look.tap = performance.now(); });
      lz.addEventListener('pointermove', e => { if (e.pointerId !== this.look.id) return; this.look.dx += e.clientX - this.look.lx; this.look.dy += e.clientY - this.look.ly; this.look.lx = e.clientX; this.look.ly = e.clientY; });
      const lup = e => { if (e.pointerId !== this.look.id) return; this.look.id = null; };
      lz.addEventListener('pointerup', lup); lz.addEventListener('pointercancel', lup);
      // boutons
      document.querySelectorAll('[data-btn]').forEach(b => this.bindBtn(b));
      // clavier
      const map = { Space: 'jump', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyJ: 'light', KeyK: 'heavy', KeyE: 'p1', KeyR: 'p2', KeyF: 'p3', KeyQ: 'element', KeyG: 'awaken', KeyX: 'block', KeyL: 'block', KeyT: 'target', Tab: 'target', Escape: 'pause', KeyM: 'map', KeyC: 'sprint', KeyV: 'ult' };
      window.addEventListener('keydown', e => {
        if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
        this.keys[e.code] = true; const k = map[e.code]; if (k) { e.preventDefault(); if (!this.held[k]) this.pressed[k] = true; this.held[k] = true; }
        if (/Digit[1-7]/.test(e.code)) { this.pressed['el' + e.code.slice(5)] = true; }
      });
      window.addEventListener('keyup', e => { this.keys[e.code] = false; const k = map[e.code]; if (k) { if (this.held[k]) this.released[k] = true; this.held[k] = false; } });
      // souris (PC) : clic gauche = attaque, clic droit = lourde, glisser = caméra
      const cv = AW.$('c');
      cv.addEventListener('mousedown', e => { if (e.button === 0) { this.pressed.light = true; this.held.light = true; } if (e.button === 2) { this.pressed.heavy = true; this.held.heavy = true; } this.mdrag = true; this.mlx = e.clientX; this.mly = e.clientY; });
      window.addEventListener('mouseup', e => { if (e.button === 0 && this.held.light) { this.released.light = true; this.held.light = false; } if (e.button === 2 && this.held.heavy) { this.released.heavy = true; this.held.heavy = false; } this.mdrag = false; });
      window.addEventListener('mousemove', e => {
        if (document.pointerLockElement === cv) { this.look.dx += e.movementX; this.look.dy += e.movementY; }
        else if (this.mdrag && e.buttons) { this.look.dx += e.clientX - this.mlx; this.look.dy += e.clientY - this.mly; this.mlx = e.clientX; this.mly = e.clientY; }
      });
      cv.addEventListener('contextmenu', e => e.preventDefault());
      cv.addEventListener('dblclick', () => { try { cv.requestPointerLock && cv.requestPointerLock(); } catch (e) { /* refusé */ } });
      window.addEventListener('blur', () => this.reset());
      document.addEventListener('gesturestart', e => e.preventDefault());
    },
    bindBtn(b) {
      const k = b.dataset.btn;
      const down = e => { if (AW.layoutEdit) return; e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (_) { /* rien */ } if (!this.held[k]) this.pressed[k] = true; this.held[k] = true; b.classList.add('down'); };
      const up = e => { if (AW.layoutEdit) return; if (this.held[k]) this.released[k] = true; this.held[k] = false; b.classList.remove('down'); };
      b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      b.addEventListener('contextmenu', e => e.preventDefault());
    },
    stick() {
      let x = this.joy.x, y = this.joy.y; const K = this.keys;
      if (K.KeyA || K.ArrowLeft) x -= 1; if (K.KeyD || K.ArrowRight) x += 1; if (K.KeyW || K.ArrowUp) y += 1; if (K.KeyS || K.ArrowDown) y -= 1;
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      return { x, y, mag: Math.min(1, Math.max(this.joy.mag, l)) };
    },
    takeLook() { const d = { x: this.look.dx, y: this.look.dy }; this.look.dx = this.look.dy = 0; return d; },
    endFrame() { this.pressed = {}; this.released = {}; },
    reset() {
      Object.keys(this.held).forEach(k => { if (this.held[k]) this.released[k] = true; this.held[k] = false; });
      document.querySelectorAll('[data-btn].down').forEach(b => b.classList.remove('down'));
      this.joy.id = null; this.joy.x = this.joy.y = this.joy.mag = 0; this.look.id = null; this.look.dx = this.look.dy = 0;
      const base = AW.$('joyBase'); if (base) base.classList.remove('on');
    },
  };

  // ---------- éditeur de disposition des boutons ----------
  AW.applyLayout = () => {
    const L = AW.settings.layout || {};
    document.querySelectorAll('#controls [data-btn]').forEach(b => {
      const p = L[b.dataset.btn];
      if (p) { b.style.right = 'auto'; b.style.bottom = 'auto'; b.style.left = p.x + '%'; b.style.top = p.y + '%'; }
      else { b.style.left = b.style.top = b.style.right = b.style.bottom = ''; }
    });
    document.documentElement.style.setProperty('--bs', AW.settings.btnScale);
  };
  AW.startLayoutEdit = (done) => {
    AW.layoutEdit = true; document.body.classList.add('layoutEdit');
    const btns = [...document.querySelectorAll('#controls [data-btn]')];
    const handlers = btns.map(b => {
      const onDown = e => {
        e.preventDefault(); b.setPointerCapture(e.pointerId);
        const r = b.getBoundingClientRect(); const ox = e.clientX - r.left, oy = e.clientY - r.top;
        const mv = ev => { const x = (ev.clientX - ox) / window.innerWidth * 100, y = (ev.clientY - oy) / window.innerHeight * 100; b.style.right = 'auto'; b.style.bottom = 'auto'; b.style.left = AW.clamp(x, 0, 95) + '%'; b.style.top = AW.clamp(y, 0, 92) + '%'; };
        const upF = () => { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', upF); AW.settings.layout[b.dataset.btn] = { x: parseFloat(b.style.left), y: parseFloat(b.style.top) }; };
        b.addEventListener('pointermove', mv); b.addEventListener('pointerup', upF);
      };
      b.addEventListener('pointerdown', onDown); return [b, onDown];
    });
    AW.endLayoutEdit = (reset) => {
      handlers.forEach(([b, h]) => b.removeEventListener('pointerdown', h));
      if (reset) AW.settings.layout = {};
      AW.saveSettings(); AW.layoutEdit = false; document.body.classList.remove('layoutEdit'); AW.applyLayout(); done && done();
    };
  };
})();
