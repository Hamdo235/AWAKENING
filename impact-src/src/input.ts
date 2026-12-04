// Entrées : joystick flottant + boutons tactiles (multitouch), clavier AZERTY/QWERTY, manette.
// Le moteur lit un état par image de simulation (60 Hz) ; les appuis sont mémorisés
// dans un tampon de quelques images pour qu'un appui légèrement trop tôt ne soit pas perdu.
export type Btn = 'punch' | 'kick' | 'guard' | 'jump';
export interface Frame { x: number; up: boolean; down: boolean; held: Record<Btn, boolean>; pressed: Record<Btn, boolean> }

const BUFFER = 8; // images (≈ 133 ms)
const held: Record<Btn, boolean> = { punch: false, kick: false, guard: false, jump: false };
const lastPress: Record<Btn, number> = { punch: -99, kick: -99, guard: -99, jump: -99 };
let frameNo = 0;
let stickX = 0, stickY = 0;
const keys = new Set<string>();

function press(b: Btn) { if (!held[b]) lastPress[b] = frameNo; held[b] = true; }
function release(b: Btn) { held[b] = false; }

// ---------- clavier ----------
const KEYMAP: Record<string, Btn> = { KeyJ: 'punch', KeyK: 'kick', KeyL: 'guard', Space: 'jump', KeyU: 'punch', KeyI: 'kick' };
addEventListener('keydown', e => {
  if (e.repeat) return; keys.add(e.code);
  const b = KEYMAP[e.code]; if (b) { press(b); e.preventDefault(); }
  if (e.code === 'KeyW' || e.code === 'KeyZ' || e.code === 'ArrowUp') press('jump');
});
addEventListener('keyup', e => { keys.delete(e.code); const b = KEYMAP[e.code]; if (b) release(b); if (e.code === 'KeyW' || e.code === 'KeyZ' || e.code === 'ArrowUp') release('jump'); });
addEventListener('blur', () => { keys.clear(); (Object.keys(held) as Btn[]).forEach(release); stickX = stickY = 0; });

// ---------- tactile ----------
export function bindTouch(zone: HTMLElement, knob: HTMLElement, base: HTMLElement, buttons: Record<Btn, HTMLElement>) {
  let sid = -1, ox = 0, oy = 0;
  const R = 56;
  zone.addEventListener('pointerdown', e => {
    if (sid !== -1) return; sid = e.pointerId; ox = e.clientX; oy = e.clientY;
    zone.setPointerCapture(e.pointerId);
    base.style.cssText = `display:block;left:${ox}px;top:${oy}px`; knob.style.cssText = `display:block;left:${ox}px;top:${oy}px`;
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== sid) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    stickX = dx / R; stickY = dy / R;
    if (stickY < -0.6 && Math.abs(stickX) < 0.85) press('jump'); else release('jump');
    knob.style.left = ox + dx + 'px'; knob.style.top = oy + dy + 'px';
  });
  const end = (e: PointerEvent) => { if (e.pointerId !== sid) return; sid = -1; stickX = stickY = 0; release('jump'); base.style.display = knob.style.display = 'none'; };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  (Object.keys(buttons) as Btn[]).forEach(b => {
    const el = buttons[b]; const ids = new Set<number>();
    el.addEventListener('pointerdown', e => { ids.add(e.pointerId); el.setPointerCapture(e.pointerId); el.classList.add('on'); press(b); e.preventDefault(); });
    const up = (e: PointerEvent) => { ids.delete(e.pointerId); if (!ids.size) { el.classList.remove('on'); release(b); } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
}

// ---------- lecture par image de simulation ----------
export function poll(): Frame {
  frameNo++;
  let x = stickX, y = stickY;
  if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) x = -1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x = 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y = 1;
  const gp = navigator.getGamepads?.()[0];
  if (gp) {
    if (Math.abs(gp.axes[0]) > 0.25) x = gp.axes[0];
    if (gp.buttons[14]?.pressed) x = -1; if (gp.buttons[15]?.pressed) x = 1;
    const map: [number, Btn][] = [[2, 'punch'], [3, 'kick'], [5, 'guard'], [0, 'jump']];
    for (const [i, b] of map) { const p = !!gp.buttons[i]?.pressed; if (p && !gpPrev[i]) press(b); if (!p && gpPrev[i]) release(b); gpPrev[i] = p; }
  }
  const pressed = {} as Record<Btn, boolean>;
  (Object.keys(held) as Btn[]).forEach(b => { pressed[b] = frameNo - lastPress[b] <= BUFFER; });
  return { x: Math.abs(x) < 0.3 ? 0 : Math.sign(x), up: held.jump, down: y > 0.6, held: { ...held }, pressed };
}
const gpPrev: boolean[] = [];
/** Consomme un appui mémorisé (pour qu'il ne déclenche qu'une action). */
export function consume(b: Btn) { lastPress[b] = -99; }
