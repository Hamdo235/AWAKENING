// AWAKENING — noyau : espace de noms, outils, sauvegarde (3 emplacements, auto, export), réglages
window.AW = window.AW || {};
(function () {
  const T = THREE;
  AW.V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  AW.rnd = (a, b) => a + Math.random() * (b - a);
  AW.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  AW.lerpAng = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  AW.damp = (k, dt) => 1 - Math.exp(-k * dt);
  AW.$ = (id) => document.getElementById(id);
  AW.hex = (c) => '#' + new T.Color(c).getHexString();
  AW.fmt = (n) => Math.round(n).toLocaleString('fr-FR');

  // ---------- Réglages (communs à tous les emplacements) ----------
  const SET_KEY = 'awakening_settings_v1';
  AW.defaultSettings = () => ({ quality: 1, music: true, sfx: true, sens: 1, invertY: false, btnScale: 1, layout: {}, autoTarget: true, shake: true, assistAim: true, diff: 1 });
  AW.settings = (() => { try { return Object.assign(AW.defaultSettings(), JSON.parse(localStorage.getItem(SET_KEY)) || {}); } catch (e) { return AW.defaultSettings(); } })();
  AW.saveSettings = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(AW.settings)); } catch (e) { /* stockage indisponible */ } };

  // ---------- Sauvegarde ----------
  const SLOT_KEY = (i) => 'awakening_slot_' + i;
  AW.newSave = () => ({
    v: 1, created: Date.now(), updated: Date.now(), playTime: 0,
    level: 1, xp: 0, sp: 0, stage: 0,
    stats: { hp: 0, en: 0, pow: 0, def: 0, spd: 0, crit: 0 }, // points investis
    unlocked: [], // capacités débloquées
    loadout: { feu: [], foudre: [], telekinesie: [], gravite: [], temps: [], espace: [], vide: [] },
    element: 'feu', upgrades: {}, mastery: {},
    equip: { tenue: 'veste', gants: null, accessoire: null, relique: null }, inventory: ['veste'],
    chapter: 0, mission: 0, done: [], sideDone: [], bosses: [], collected: [], chests: [], regionsSeen: ['ville'],
    region: 'ville', pos: null, records: {}, ach: [], combosFound: [], fragments: 0,
  });
  AW.slot = null; AW.save = null;
  AW.loadSlot = (i) => { try { const s = JSON.parse(localStorage.getItem(SLOT_KEY(i))); if (!s) return null; return Object.assign(AW.newSave(), s); } catch (e) { return null; } };
  AW.slotInfo = (i) => { const s = AW.loadSlot(i); if (!s) return null; return { level: s.level, chapter: s.chapter, stage: s.stage, time: s.playTime, region: s.region, updated: s.updated }; };
  AW.useSlot = (i, fresh) => { AW.slot = i; AW.save = fresh ? AW.newSave() : (AW.loadSlot(i) || AW.newSave()); AW.writeSave(); };
  AW.writeSave = () => {
    if (AW.slot === null || !AW.save) return false;
    AW.save.updated = Date.now();
    try { localStorage.setItem(SLOT_KEY(AW.slot), JSON.stringify(AW.save)); return true; } catch (e) { return false; }
  };
  AW.deleteSlot = (i) => { try { localStorage.removeItem(SLOT_KEY(i)); } catch (e) { /* rien */ } };
  AW.exportSave = () => btoa(unescape(encodeURIComponent(JSON.stringify(AW.save))));
  AW.importSave = (code) => { const o = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); if (!o || !o.loadout) throw new Error('code invalide'); AW.save = Object.assign(AW.newSave(), o); AW.writeSave(); };
  AW.lastSlot = () => { try { return +(localStorage.getItem('awakening_last') || -1); } catch (e) { return -1; } };
  AW.setLastSlot = (i) => { try { localStorage.setItem('awakening_last', String(i)); } catch (e) { /* rien */ } };

  // ---------- Libération mémoire ----------
  AW.dispose = (o) => {
    if (!o) return;
    o.traverse(m => {
      if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose();
      if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(mt => { if (!(mt.userData && mt.userData.keep)) mt.dispose(); });
    });
  };
})();
