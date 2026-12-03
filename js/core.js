// AWAKENING — Les Dix Minutes : utilitaires, sauvegarde (méta-progression entre les boucles), réglages
window.AW = window.AW || {};
(function () {
  const AW = window.AW;
  AW.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  AW.lerp = (a, b, t) => a + (b - a) * t;
  AW.rnd = (a, b) => a + Math.random() * (b - a);
  AW.pick = a => a[Math.floor(Math.random() * a.length)];
  AW.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  AW.$ = id => document.getElementById(id);
  AW.css = n => '#' + n.toString(16).padStart(6, '0');
  AW.fmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  AW.angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  // générateur déterministe : la ville est identique à chaque boucle (c'est le principe)
  AW.seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  const KEY = 'awakening_loop_v2', SKEY = 'awakening_loop_settings', GKEY = 'awakening_loop_ghost';
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };

  AW.defaultSettings = { music: true, sfx: true, quality: 'auto', shake: true, numbers: true, zoom: 1, btnScale: 1 };
  AW.newMeta = () => ({ v: 2, loops: 0, frags: 0, totalFrags: 0, upg: {}, mem: {}, known: {}, seen: {}, startEl: 'feu', ended: false, prologue: false,
    best: { time: 0, level: 0, kills: 0, endless: 0 }, stats: { kills: 0, deaths: 0, bosses: 0, fusions: 0 } });

  AW.settings = Object.assign({}, AW.defaultSettings);
  try { Object.assign(AW.settings, JSON.parse(ls.get(SKEY) || '{}')); } catch (e) { }
  AW.saveSettings = () => ls.set(SKEY, JSON.stringify(AW.settings));

  AW.meta = AW.newMeta();
  AW.loadMeta = () => { try { const m = JSON.parse(ls.get(KEY) || 'null'); if (m && m.v === 2) AW.meta = Object.assign(AW.newMeta(), m); } catch (e) { } };
  AW.saveMeta = () => ls.set(KEY, JSON.stringify(AW.meta));
  AW.hasSave = () => !!ls.get(KEY);
  AW.resetMeta = () => { AW.meta = AW.newMeta(); ls.del(KEY); ls.del(GKEY); };
  AW.exportCode = () => btoa(unescape(encodeURIComponent(JSON.stringify(AW.meta))));
  AW.importCode = str => { try { const m = JSON.parse(decodeURIComponent(escape(atob(str.trim())))); if (!m || m.v !== 2) return false; AW.meta = Object.assign(AW.newMeta(), m); AW.saveMeta(); return true; } catch (e) { return false; } };
  AW.upg = id => AW.meta.upg[id] || 0;
  AW.hasMem = id => !!AW.meta.mem[id];

  // fantôme : trajet de la boucle précédente (x,z arrondis, un point toutes les 0,25 s)
  AW.saveGhost = arr => ls.set(GKEY, JSON.stringify(arr));
  AW.loadGhost = () => { try { return JSON.parse(ls.get(GKEY) || 'null'); } catch (e) { return null; } };
  AW.loadMeta();
})();
