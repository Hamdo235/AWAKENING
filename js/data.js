// AWAKENING — données : éléments, capacités, combinaisons, stades d'Éveil, équipement, ennemis, boss, régions, histoire
(function () {
  // ---------- Éléments ----------
  AW.ELEMENTS = {
    feu: { name: 'Feu', color: 0xff6a24, glow: 0xffc040, icon: '🔥', passive: 'Les brûlures se propagent aux ennemis proches.' },
    foudre: { name: 'Foudre', color: 0x4ac0ff, glow: 0xe6f8ff, icon: '⚡', passive: '+15% de chances de coup critique.' },
    telekinesie: { name: 'Télékinésie', color: 0xc070ff, glow: 0xf0d8ff, icon: '✋', passive: 'Les objets et ennemis lancés font 2× plus de dégâts.' },
    gravite: { name: 'Gravité', color: 0x8a6aff, glow: 0x2a1a60, icon: '🌀', passive: 'Les ennemis proches de toi sont ralentis.' },
    temps: { name: 'Temps', color: 0xffd040, glow: 0xfff4c0, icon: '⏳', passive: 'Les esquives parfaites ralentissent le temps plus longtemps.' },
    espace: { name: 'Espace', color: 0x40ffe0, glow: 0xc0fff8, icon: '✦', passive: 'La téléportation courte ne coûte plus d\'énergie.' },
    vide: { name: 'Vide', color: 0x9a40ff, glow: 0x05000a, icon: '◉', passive: 'Les attaques du Vide ignorent les boucliers et les armures.' },
  };
  AW.ELEMENT_ORDER = ['feu', 'foudre', 'telekinesie', 'gravite', 'temps', 'espace', 'vide'];

  // ---------- Capacités (kind = implémentation dans powers.js) ----------
  const A = (id, el, name, cost, cd, kind, desc, p = {}) => ({ id, el, name, cost, cd, kind, desc, p });
  AW.ABILITIES = [
    A('fireball', 'feu', 'Boule de feu', 12, 0.6, 'projectile', 'Une boule de feu qui explose à l\'impact.', { speed: 42, dmg: 2.2, radius: 3, burn: 3, size: 0.55 }),
    A('flamedash', 'feu', 'Ruée de flammes', 15, 3, 'dash', 'Tu traverses tes ennemis en laissant une traînée de feu.', { dist: 14, dmg: 2, burn: 3 }),
    A('firexplosion', 'feu', 'Explosion ardente', 25, 6, 'nova', 'Une explosion de feu autour de toi.', { radius: 8, dmg: 4, burn: 4 }),
    A('flamewall', 'feu', 'Mur de flammes', 22, 8, 'wall', 'Un mur de feu qui brûle et bloque les tirs.', { len: 12, dur: 6, dmg: 1.2 }),
    A('meteor', 'feu', 'Frappe météore', 35, 12, 'meteor', 'Un météore s\'écrase sur ta cible.', { radius: 9, dmg: 9 }),
    A('inferno', 'feu', 'Transformation Inferno', 40, 25, 'buff', 'Pendant 10 s, ton corps devient flamme : tes coups brûlent tout autour.', { buff: 'inferno', dur: 10 }),

    A('bolt', 'foudre', 'Éclair', 10, 0.5, 'instant', 'Un éclair frappe instantanément ta cible.', { dmg: 2, stun: 0.4 }),
    A('thunderdash', 'foudre', 'Ruée foudroyante', 14, 2.5, 'dash', 'Une ruée à la vitesse de l\'éclair qui paralyse.', { dist: 18, dmg: 1.8, stun: 1 }),
    A('chain', 'foudre', 'Foudre en chaîne', 22, 5, 'chain', 'L\'éclair rebondit sur 6 ennemis.', { dmg: 2.5, jumps: 6, stun: 0.8 }),
    A('spear', 'foudre', 'Lance de foudre', 25, 6, 'projectile', 'Une lance qui transperce tout sur sa ligne.', { speed: 90, dmg: 5, pierce: true, size: 0.35, stun: 0.6 }),
    A('thunderstorm', 'foudre', 'Orage', 40, 14, 'storm', 'La foudre s\'abat autour de toi pendant 5 s.', { radius: 14, dur: 5, dmg: 2.5 }),
    A('lightform', 'foudre', 'Transformation Foudre', 40, 25, 'buff', 'Pendant 10 s : vitesse ×2, et tes coups électrocutent.', { buff: 'lightform', dur: 10 }),

    A('lift', 'telekinesie', 'Soulever', 14, 3, 'lift', 'Soulève ta cible dans les airs, sans défense.', { dur: 2.5, dmg: 0.5 }),
    A('throwobj', 'telekinesie', 'Projection d\'objet', 16, 2, 'throwobj', 'Arrache un objet du décor (ou un ennemi) et le lance.', { dmg: 4 }),
    A('pull', 'telekinesie', 'Attraction', 10, 2.5, 'pull', 'Attire ta cible jusqu\'à toi.', { dmg: 0.5 }),
    A('push', 'telekinesie', 'Onde de rejet', 16, 4, 'push', 'Repousse violemment tout ce qui est devant toi.', { radius: 12, dmg: 2.5 }),
    A('suspend', 'telekinesie', 'Suspension', 30, 10, 'suspend', 'Tous les ennemis proches flottent, sans défense.', { radius: 14, dur: 3.5 }),
    A('barrier', 'telekinesie', 'Barrière psychique', 25, 12, 'barrier', 'Un bouclier qui renvoie les tirs pendant 5 s.', { dur: 5 }),

    A('crush', 'gravite', 'Écrasement', 16, 3, 'crush', 'Écrase ta cible au sol sous une gravité énorme.', { dmg: 4 }),
    A('field', 'gravite', 'Champ de gravité', 25, 9, 'field', 'Une zone qui cloue les ennemis au sol.', { radius: 9, dur: 5, dmg: 0.6 }),
    A('impact', 'gravite', 'Impact lourd', 20, 5, 'impact', 'Tu t\'écrases au sol avec une force colossale.', { radius: 10, dmg: 5 }),
    A('hover', 'gravite', 'Apesanteur', 25, 12, 'buff', 'Pendant 8 s tu flottes et les ennemis proches perdent pied.', { buff: 'hover', dur: 8 }),
    A('gpull', 'gravite', 'Puits gravitationnel', 22, 7, 'gpull', 'Aspire tous les ennemis vers un point.', { radius: 18, dmg: 1.5 }),
    A('blackhole', 'gravite', 'Trou noir', 45, 16, 'blackhole', 'Un trou noir aspire tout, puis explose.', { radius: 16, dur: 3, dmg: 10 }),

    A('slow', 'temps', 'Ralenti', 20, 10, 'timefx', 'Le monde ralentit pendant 5 s. Pas toi.', { mode: 'slow', dur: 5 }),
    A('stop', 'temps', 'Arrêt du temps', 45, 22, 'timefx', 'Le temps s\'arrête 4 s. Les dégâts s\'accumulent.', { mode: 'stop', dur: 4 }),
    A('accel', 'temps', 'Accélération', 20, 12, 'buff', 'Pendant 7 s tu bouges et frappes 2× plus vite.', { buff: 'accel', dur: 7 }),
    A('tdodge', 'temps', 'Esquive temporelle', 15, 10, 'buff', 'Les 3 prochains coups reçus sont esquivés et contrés.', { buff: 'tdodge', dur: 8, charges: 3 }),
    A('reverse', 'temps', 'Inversion', 30, 20, 'reverse', 'Tu reviens 3 s en arrière : vie et position.', {}),
    A('texplode', 'temps', 'Explosion temporelle', 35, 12, 'texplode', 'Marque les ennemis : 2 s plus tard, tout explose.', { radius: 16, dmg: 6 }),

    A('blink', 'espace', 'Téléportation', 8, 0.4, 'blink', 'Une téléportation éclair (vers ta cible ou devant toi).', { dist: 9 }),
    A('longblink', 'espace', 'Saut spatial', 18, 3, 'longblink', 'Téléportation à longue distance, dans la direction visée.', { dist: 35 }),
    A('dimslash', 'espace', 'Lame dimensionnelle', 25, 6, 'dimslash', 'Des lames surgissent de portails autour de ta cible.', { dmg: 1.4, hits: 8 }),
    A('rift', 'espace', 'Faille spatiale', 28, 8, 'rift', 'Ta cible disparaît dans une faille et tombe du ciel.', { dmg: 6 }),
    A('portal', 'espace', 'Portail', 10, 1, 'portal', '1re fois : pose un portail. 2e fois : tu y retournes.', {}),
    A('distort', 'espace', 'Distorsion', 30, 15, 'distort', 'L\'espace se tord : les ennemis s\'attaquent entre eux 5 s.', { radius: 18, dur: 5 }),

    A('voidblast', 'vide', 'Rayon du Vide', 25, 4, 'beam', 'Un rayon de néant qui traverse tout.', { dmg: 7, len: 60, w: 1.2 }),
    A('prison', 'vide', 'Prison du Vide', 22, 8, 'prison', 'Enferme ta cible dans une sphère de néant qui la ronge.', { dur: 4, dmg: 1.5 }),
    A('collapse', 'vide', 'Effondrement du réel', 40, 12, 'collapse', 'La réalité s\'effondre autour de toi.', { radius: 14, dmg: 9 }),
    A('rupture', 'vide', 'Rupture dimensionnelle', 35, 10, 'rupture', 'Une déchirure traverse le monde devant toi.', { len: 40, dmg: 8 }),
    A('annihil', 'vide', 'Annihilation absolue', 70, 40, 'annihil', 'Tout ce qui t\'entoure cesse d\'exister.', { radius: 40, dmg: 25 }),
  ];
  AW.AB = {}; AW.ABILITIES.forEach(a => { AW.AB[a.id] = a; });

  // ---------- Combinaisons (deux éléments enchaînés en moins de 2,5 s) ----------
  AW.COMBOS = [
    { a: 'feu', b: 'gravite', id: 'meteorcollapse', name: 'Effondrement Météorique', desc: 'Un météore attiré par la gravité écrase tout.' },
    { a: 'foudre', b: 'temps', id: 'temporalthunder', name: 'Tonnerre Temporel', desc: 'La foudre fige le temps sur chaque ennemi touché.' },
    { a: 'telekinesie', b: 'feu', id: 'burningorb', name: 'Orbe Ardent', desc: 'Un orbe de débris en feu projeté sur la cible.' },
    { a: 'espace', b: 'foudre', id: 'dimthunder', name: 'Foudre Dimensionnelle', desc: 'Cinq frappes éclair surgies de nulle part.' },
    { a: 'gravite', b: 'vide', id: 'singularity', name: 'Singularité', desc: 'Un point de néant qui dévore l\'espace.' },
    { a: 'temps', b: 'espace', id: 'temporalrift', name: 'Faille Temporelle', desc: 'Une faille qui fige et aspire les ennemis.' },
    { a: 'feu', b: 'foudre', id: 'plasmastorm', name: 'Tempête de Plasma', desc: 'Une tempête de feu et d\'éclairs.' },
    { a: 'telekinesie', b: 'gravite', id: 'orbital', name: 'Barrage Orbital', desc: 'Des rochers en orbite bombardent les ennemis.' },
    { a: 'vide', b: 'feu', id: 'voidflame', name: 'Flamme du Néant', desc: 'Des flammes noires qui ne s\'éteignent jamais.' },
    { a: 'espace', b: 'telekinesie', id: 'dimthrow', name: 'Lancer Dimensionnel', desc: 'Les ennemis traversent des portails et s\'écrasent.' },
    { a: 'temps', b: 'vide', id: 'nullmoment', name: 'Instant Nul', desc: 'Le temps s\'efface : tous les ennemis subissent d\'un coup.' },
  ];
  AW.comboFor = (a, b) => AW.COMBOS.find(c => (c.a === a && c.b === b) || (c.a === b && c.b === a));

  // ---------- Stades d'Éveil ----------
  AW.STAGES = [
    { name: 'Dormant', aura: 0xcfd8e8, eyes: 0x4a3a2a, mult: 1, unlock: [], move: [], ult: null, passive: 'Un humain ordinaire. Pour l\'instant.' },
    { name: 'Premier Éveil', aura: 0xff6a24, eyes: 0xffa040, mult: 1.2, unlock: ['feu'], move: ['double', 'dodge'], ult: { id: 'sunrise', name: 'Soleil Naissant' }, passive: 'Double saut et esquive. +20% de dégâts.' },
    { name: 'Éveil Élémentaire', aura: 0x4ac0ff, eyes: 0x8fe6ff, mult: 1.45, unlock: ['foudre', 'telekinesie'], move: ['airdash', 'superspeed'], ult: { id: 'judgment', name: 'Jugement Foudroyant' }, passive: 'Ruée aérienne et super-vitesse. +45% de dégâts.' },
    { name: 'Éveil Avancé', aura: 0xb070ff, eyes: 0xe080ff, mult: 1.75, unlock: ['gravite', 'temps'], move: ['glide', 'walljump'], ult: { id: 'horizon', name: 'Horizon des Événements' }, passive: 'Lévitation et rebond mural. +75% de dégâts.' },
    { name: 'Éveil Transcendant', aura: 0x40ffe0, eyes: 0xc0fff8, mult: 2.1, unlock: ['espace'], move: ['blinkdash'], ult: { id: 'thousandgates', name: 'Mille Portails' }, passive: 'Ton esquive devient une téléportation. +110% de dégâts.' },
    { name: 'Éveil Absolu', aura: 0xffffff, eyes: 0xffffff, mult: 2.6, unlock: ['vide'], move: ['flight'], ult: { id: 'absolute', name: 'Annihilation Absolue' }, passive: 'Vol libre. +160% de dégâts. Tu plies la réalité.' },
  ];
  AW.hasMove = (m) => AW.STAGES.slice(0, (AW.save ? AW.save.stage : 0) + 1).some(s => s.move.includes(m));
  AW.elementsUnlocked = () => AW.STAGES.slice(0, AW.save.stage + 1).flatMap(s => s.unlock);

  // ---------- Arbres de compétences (par élément) ----------
  AW.TREE_UPG = [
    { id: 'dmg1', name: 'Puissance I', desc: '+25% de dégâts pour cet élément', cost: 2 },
    { id: 'cd1', name: 'Fluidité', desc: '−20% de temps de recharge', cost: 2 },
    { id: 'dmg2', name: 'Puissance II', desc: '+35% de dégâts supplémentaires', cost: 3, req: 'dmg1' },
    { id: 'cost1', name: 'Économie', desc: '−25% d\'énergie consommée', cost: 2 },
    { id: 'passive', name: 'Maîtrise', desc: '', cost: 4, req: 'dmg2' },
  ];
  AW.ABILITY_COST = [0, 1, 2, 2, 3, 4];

  // ---------- Équipement ----------
  const I = (id, slot, name, desc, mods, color) => ({ id, slot, name, desc, mods, color });
  AW.ITEMS = [
    I('veste', 'tenue', 'Veste de coursier', 'Ta vieille veste. Confortable.', {}, 0x1d5a6a),
    I('manteau', 'tenue', 'Manteau de l\'Éveillé', '+15% de vie, +10% de défense.', { hp: 0.15, def: 0.1 }, 0x2a2a3a),
    I('armurehelix', 'tenue', 'Armure Helix volée', '+30% de défense, −5% de vitesse.', { def: 0.3, spd: -0.05 }, 0x3a4048),
    I('tenuetemple', 'tenue', 'Tenue du Temple', '+20% d\'énergie, +15% régénération d\'énergie.', { en: 0.2, regen: 0.15 }, 0xc8a060),
    I('capevide', 'tenue', 'Cape du Néant', '+20% à tous les dégâts de pouvoir.', { power: 0.2 }, 0x140a20),
    I('gantscoursier', 'gants', 'Gants de coursier', '+8% de chances de critique.', { crit: 0.08 }),
    I('gantsardents', 'gants', 'Gants ardents', '+25% de dégâts de Feu.', { el_feu: 0.25 }),
    I('gantsfoudre', 'gants', 'Gants d\'orage', '−20% de recharge de la Foudre.', { cd_foudre: 0.2 }),
    I('gantelets', 'gants', 'Gantelets lourds', '+30% de dégâts au corps à corps.', { melee: 0.3 }),
    I('gantsvide', 'gants', 'Gants de l\'Abîme', '+30% de dégâts du Vide et de la Gravité.', { el_vide: 0.3, el_gravite: 0.3 }),
    I('amulette', 'accessoire', 'Amulette de Mara', '+20% de vie.', { hp: 0.2 }),
    I('bague', 'accessoire', 'Bague de l\'instant', 'Esquive parfaite plus facile.', { perfect: 0.12 }),
    I('cristal', 'accessoire', 'Cristal résonant', '+30% de régénération d\'énergie.', { regen: 0.3 }),
    I('ampli', 'accessoire', 'Amplificateur Helix', '+25% de dégâts critiques, +5% de critique.', { critdmg: 0.25, crit: 0.05 }),
    I('reliquenoyau', 'relique', 'Relique du Noyau', 'La jauge d\'Éveil se remplit 40% plus vite.', { awaken: 0.4 }),
    I('oeiltemps', 'relique', 'Sablier brisé', '−20% de recharge de toutes les capacités.', { cd: 0.2 }),
    I('coeurgolem', 'relique', 'Cœur de Golem', 'Super-armure : les petits coups ne t\'interrompent plus.', { armor: 1 }),
    I('larmesylve', 'relique', 'Larme de Sylve', 'Ta vie remonte lentement.', { regenhp: 0.01 }),
    I('oeilvide', 'relique', 'Œil du Néant', '+15% à tous les dégâts, les combinaisons font 2× plus mal.', { all: 0.15, combo: 1 }),
  ];
  AW.IT = {}; AW.ITEMS.forEach(i => { AW.IT[i.id] = i; });

  // ---------- Ennemis ----------
  const E = (id, name, o) => Object.assign({ id, name }, o);
  AW.ENEMIES = {
    soldat: E('soldat', 'Soldat Helix', { hp: 60, atk: 8, spd: 6, posture: 40, kind: 'melee', look: 'helix', xp: 12 }),
    eclaireur: E('eclaireur', 'Éclaireur Helix', { hp: 45, atk: 7, spd: 10, posture: 30, kind: 'fast', look: 'scout', xp: 14 }),
    colosse: E('colosse', 'Colosse Helix', { hp: 220, atk: 18, spd: 4, posture: 120, kind: 'heavy', look: 'heavy', xp: 35, armor: true, scale: 1.45 }),
    tireur: E('tireur', 'Tireur Helix', { hp: 50, atk: 9, spd: 5.5, posture: 30, kind: 'ranged', look: 'gunner', xp: 15 }),
    drone: E('drone', 'Drone Helix', { hp: 35, atk: 6, spd: 9, posture: 20, kind: 'flyer', look: 'drone', xp: 10, fly: true }),
    chasseur: E('chasseur', 'Chasseur d\'Éveillés', { hp: 160, atk: 14, spd: 9, posture: 90, kind: 'hunter', look: 'hunter', xp: 50, dampen: true }),
    golemp: E('golemp', 'Gardien de pierre', { hp: 180, atk: 16, spd: 4.5, posture: 110, kind: 'heavy', look: 'stone', xp: 40, armor: true, scale: 1.6 }),
    goule: E('goule', 'Bête d\'ombre', { hp: 70, atk: 11, spd: 11, posture: 40, kind: 'fast', look: 'ghoul', xp: 18 }),
    spectre: E('spectre', 'Spectre', { hp: 80, atk: 10, spd: 7, posture: 50, kind: 'caster', look: 'wraith', xp: 22, fly: true }),
    aberration: E('aberration', 'Aberration', { hp: 140, atk: 16, spd: 8, posture: 80, kind: 'caster', look: 'aberr', xp: 40, fly: true }),
    ombre: E('ombre', 'Ombre du Néant', { hp: 160, atk: 18, spd: 11, posture: 80, kind: 'fast', look: 'voidling', xp: 45 }),
    mannequin: E('mannequin', 'Mannequin d\'entraînement', { hp: 99999, atk: 0, spd: 0, posture: 9999, kind: 'dummy', look: 'dummy', xp: 0 }),
  };

  // ---------- Boss (moves = attaques utilisées selon la phase) ----------
  const B = (id, name, title, o) => Object.assign({ id, name, title, boss: true }, o);
  AW.BOSSES = {
    golem: B('golem', 'Golem Helix MK-I', 'Prototype de capture', { hp: 1400, atk: 20, spd: 5, scale: 3, look: 'mech', posture: 300, xp: 300, drop: 'coeurgolem',
      phases: [{ at: 1, moves: ['slam', 'missiles', 'charge'] }, { at: 0.5, moves: ['slam', 'missiles', 'charge', 'shockring'], speed: 1.3, line: 'MODE COMBAT INTENSIF ACTIVÉ.' }] }),
    collecteur: B('collecteur', 'Le Collecteur', 'Chasseur d\'Éveillés', { hp: 2200, atk: 24, spd: 11, scale: 1.2, look: 'collector', posture: 260, xp: 500, drop: 'ampli',
      phases: [{ at: 1, moves: ['combo', 'dashstrike', 'volley'] }, { at: 0.6, moves: ['combo', 'dashstrike', 'volley', 'steal'], line: 'Ton pouvoir... il m\'appartient maintenant.' }, { at: 0.25, moves: ['combo', 'dashstrike', 'steal', 'shockring'], speed: 1.3, line: 'Je vais tout te prendre !' }] }),
    gardien: B('gardien', 'Gardien Ancien', 'Le sceau du Temple', { hp: 3600, atk: 30, spd: 4, scale: 4.2, look: 'colossus', posture: 500, xp: 800, drop: 'tenuetemple', weakAfterStagger: true,
      phases: [{ at: 1, moves: ['slam', 'sweep', 'shockring'] }, { at: 0.5, moves: ['slam', 'sweep', 'shockring', 'rockrain'], speed: 1.2, line: 'L\'ÉPREUVE... N\'EST PAS... TERMINÉE.' }] }),
    sylve: B('sylve', 'Sylve', 'Reine de la Forêt Sombre', { hp: 4200, atk: 32, spd: 10, scale: 1.6, look: 'sylve', posture: 380, xp: 1000, drop: 'larmesylve',
      phases: [{ at: 1, moves: ['combo', 'roots', 'volley'] }, { at: 0.66, moves: ['roots', 'volley', 'summon', 'teleport'], fog: true, line: 'La forêt te voit. Toi, tu ne me vois plus.' }, { at: 0.33, moves: ['combo', 'roots', 'teleport', 'summon', 'beam'], speed: 1.3, line: 'Racines, dévorez-le !' }] }),
    kade: B('kade', 'Kade', 'L\'Éveillé rival', { hp: 5200, atk: 36, spd: 14, scale: 1, look: 'kade', posture: 420, xp: 1300, drop: 'gantsfoudre', mirror: true,
      phases: [{ at: 1, moves: ['combo', 'dashstrike', 'volley', 'blink'] }, { at: 0.6, moves: ['combo', 'dashstrike', 'beam', 'blink', 'chainbolt'], line: 'Tu crois être le seul à avoir progressé ?' }, { at: 0.3, moves: ['combo', 'blink', 'beam', 'chainbolt', 'shockring'], speed: 1.35, line: 'MONTRE-MOI TOUT !' }] }),
    varek: B('varek', 'Dr Isolde Varek', 'Prototype Oméga', { hp: 7000, atk: 40, spd: 7, scale: 2.6, look: 'omega', posture: 520, xp: 1700, drop: 'armurehelix', absorb: true,
      phases: [{ at: 1, moves: ['missiles', 'beam', 'slam'] }, { at: 0.6, moves: ['missiles', 'beam', 'charge', 'shield'], line: 'Votre pouvoir nourrit mon armure, Elio.' }, { at: 0.3, moves: ['missiles', 'beam', 'shockring', 'summon'], speed: 1.3, line: 'Si je ne peux pas vous contrôler... je vous détruirai.' }] }),
    heraut: B('heraut', 'Le Héraut', 'Voix de la Faille', { hp: 9000, atk: 44, spd: 9, scale: 2.2, look: 'herald', posture: 600, xp: 2200, drop: 'oeiltemps',
      phases: [{ at: 1, moves: ['volley', 'beam', 'teleport'] }, { at: 0.66, moves: ['volley', 'beam', 'teleport', 'gravflip'], line: 'Le haut. Le bas. Simples illusions.' }, { at: 0.33, moves: ['beam', 'gravflip', 'rockrain', 'summon'], speed: 1.3, line: 'Nul arrive. Agenouille-toi.' }] }),
    nul: B('nul', 'Nul', 'Le Vide originel', { hp: 15000, atk: 52, spd: 10, scale: 3.2, look: 'nul', posture: 900, xp: 5000, drop: 'oeilvide', final: true,
      phases: [{ at: 1, moves: ['volley', 'beam', 'slam'] }, { at: 0.8, moves: ['volley', 'beam', 'teleport', 'summon'], line: 'Tu portes un morceau de moi, petit humain.' },
        { at: 0.6, moves: ['beam', 'gravflip', 'shockring', 'steal'], shield: true, line: 'Rends-le-moi.' }, { at: 0.4, moves: ['rockrain', 'beam', 'teleport', 'missiles'], speed: 1.25, line: 'Je suis ce qui existait avant la lumière.' },
        { at: 0.2, moves: ['beam', 'shockring', 'gravflip', 'rockrain', 'summon'], speed: 1.45, line: 'TOUT RETOURNE AU VIDE !' }] }),
    alpha: B('alpha', 'Chasseur Alpha', 'Boss caché du District', { hp: 3000, atk: 30, spd: 13, scale: 1.3, look: 'hunter', posture: 300, xp: 900, drop: 'gantelets', optional: true,
      phases: [{ at: 1, moves: ['combo', 'dashstrike', 'volley', 'blink'] }, { at: 0.4, moves: ['combo', 'dashstrike', 'shockring', 'steal'], speed: 1.3, line: 'Personne ne m\'échappe.' }] }),
    wyrm: B('wyrm', 'Wyrm des Cimes', 'Boss caché des Montagnes', { hp: 6000, atk: 40, spd: 9, scale: 3.5, look: 'stone', posture: 500, xp: 1600, drop: 'gantsvide', optional: true,
      phases: [{ at: 1, moves: ['slam', 'rockrain', 'charge'] }, { at: 0.5, moves: ['slam', 'rockrain', 'shockring', 'charge'], speed: 1.3, line: 'GRRRRAAAAH !' }] }),
  };

  // ---------- Régions ----------
  AW.REGIONS = {
    ville: { name: 'Néo-Valcor', sub: 'La ville moderne', sky: [0x2a3a6a, 0xff9a6a, 0x3a2a3a], fog: 0x6a5070, fogN: 50, fogF: 240, ground: 0x3a3a42, accent: 0x40c8ff, light: 0xffd8c0, level: 1,
      gen: 'city', size: 140, enemies: ['soldat', 'eclaireur', 'tireur', 'drone'], weather: null, music: 'city' },
    industriel: { name: 'District Mort', sub: 'Zone industrielle abandonnée', sky: [0x3a3020, 0xb07040, 0x2a2018], fog: 0x6a5038, fogN: 40, fogF: 200, ground: 0x4a4038, accent: 0xff8a30, light: 0xffc890, level: 6,
      gen: 'industrial', size: 140, enemies: ['soldat', 'colosse', 'tireur', 'chasseur', 'drone'], weather: 'rain', music: 'industrial' },
    temple: { name: 'Temple Oublié', sub: 'Ruines millénaires', sky: [0x4a7ad0, 0xffd6b0, 0xfff4e8], fog: 0xe8d8c0, fogN: 60, fogF: 280, ground: 0x9a8a70, accent: 0xffd040, light: 0xfff0d8, level: 11,
      gen: 'temple', size: 130, enemies: ['golemp', 'spectre', 'goule'], weather: null, music: 'temple' },
    foret: { name: 'Forêt Sombre', sub: 'Là où la lumière n\'entre plus', sky: [0x0a1a14, 0x2a4a30, 0x0a140a], fog: 0x1a2a20, fogN: 20, fogF: 120, ground: 0x1a2a16, accent: 0x60ff90, light: 0xa0d0a0, level: 15,
      gen: 'forest', size: 130, enemies: ['goule', 'spectre', 'goule'], weather: 'fog', music: 'forest' },
    montagnes: { name: 'Les Hauteurs', sub: 'Pics enneigés', sky: [0x5a8ad0, 0xe8f0ff, 0xffffff], fog: 0xdde8f4, fogN: 70, fogF: 320, ground: 0x8a8a90, accent: 0xa0e0ff, light: 0xffffff, level: 19,
      gen: 'mountains', size: 150, enemies: ['chasseur', 'golemp', 'spectre', 'eclaireur'], weather: 'snow', music: 'mountains' },
    labo: { name: 'Laboratoire Helix', sub: 'Complexe souterrain', sky: [0x05080c, 0x0a2030, 0x020406], fog: 0x0a1820, fogN: 30, fogF: 160, ground: 0x20262c, accent: 0x40ffd0, light: 0xc0f0ff, level: 23,
      gen: 'lab', size: 110, enemies: ['soldat', 'colosse', 'tireur', 'chasseur', 'drone'], weather: null, music: 'lab', indoor: true },
    faille: { name: 'La Faille', sub: 'Entre les dimensions', sky: [0x10002a, 0x8a2aff, 0x200040], fog: 0x2a1050, fogN: 50, fogF: 260, ground: 0x2a1a40, accent: 0xff40ff, light: 0xe0c0ff, level: 27,
      gen: 'rift', size: 130, enemies: ['aberration', 'spectre', 'ombre'], weather: 'storm', music: 'rift' },
    vide: { name: 'Le Vide', sub: 'Avant toute chose', sky: [0x000000, 0x1a1a2a, 0x000000], fog: 0x05050a, fogN: 60, fogF: 300, ground: 0x0a0a10, accent: 0xffffff, light: 0xffffff, level: 31,
      gen: 'void', size: 120, enemies: ['ombre', 'aberration'], weather: null, music: 'void' },
    arene: { name: 'Arène d\'entraînement', sub: 'Teste tes pouvoirs', sky: [0x1a2a4a, 0x4a6aa0, 0x10182a], fog: 0x2a3a5a, fogN: 80, fogF: 300, ground: 0x2a3040, accent: 0x40c8ff, light: 0xffffff, level: 1,
      gen: 'arena', size: 80, enemies: [], weather: null, music: 'city' },
  };
  AW.REGION_ORDER = ['ville', 'industriel', 'temple', 'foret', 'montagnes', 'labo', 'faille', 'vide'];

  // ---------- Personnages ----------
  AW.SPEAKERS = {
    elio: { name: 'Elio', color: '#ff8a4a' }, mara: { name: 'Mara', color: '#5ad0ff' }, ossian: { name: 'Ossian', color: '#ffd060' },
    kade: { name: 'Kade', color: '#a0b8ff' }, varek: { name: 'Dr Varek', color: '#ff5a6a' }, collecteur: { name: 'Le Collecteur', color: '#c0c0c0' },
    sylve: { name: 'Sylve', color: '#70ff9a' }, heraut: { name: 'Le Héraut', color: '#e080ff' }, nul: { name: 'Nul', color: '#ffffff' }, radio: { name: 'Radio Helix', color: '#ff9a4a' },
  };

  // ---------- Histoire : chapitres et missions ----------
  // types : goto (atteindre un point), fight (vagues), boss, collect (ramasser n objets), trial (parcours d'anneaux)
  const M = (o) => o;
  AW.CHAPTERS = [
    { title: 'L\'Étincelle', region: 'ville', missions: [
      M({ id: 'c1m1', title: 'Livraison de nuit', type: 'goto', at: [30, 0, -40], obj: 'Livre le colis sur le toit indiqué', pre: [['elio', 'Dernière livraison de la soirée. Après ça, je dors pendant trois jours.'], ['mara', 'Elio ? C\'est Mara. Le client du toit attend. Et regarde le ciel... il y a un truc bizarre.']], post: [['elio', '...Le ciel se déchire ?!']] }),
      M({ id: 'c1m2', title: 'La Faille', type: 'fight', at: [30, 0, -40], waves: [['soldat', 'soldat'], ['soldat', 'eclaireur', 'soldat']], obj: 'Survis aux soldats d\'Helix', awaken: 1, awakenWave: 1,
        pre: [['radio', 'Cible localisée. Sujet exposé à la Faille. Capturez-le vivant.'], ['elio', 'Hein ? Moi ?!']], post: [['elio', 'Mes mains... elles brûlent. Mais ça ne fait pas mal.'], ['mara', 'Elio... tu viens de mettre le feu à un soldat. Avec tes mains. Rejoins-moi, vite.']] }),
      M({ id: 'c1m3', title: 'Apprendre à brûler', type: 'fight', at: [-50, 0, 20], waves: [['soldat', 'tireur', 'soldat'], ['drone', 'drone', 'eclaireur', 'soldat']], obj: 'Rejoins Mara et repousse Helix',
        pre: [['mara', 'Ils arrivent par la place. Utilise ce... truc. Le feu. Bouton POUVOIR.']], post: [['mara', 'J\'ai piraté leur réseau. Ils ont envoyé une machine pour toi. Un Golem.']] }),
      M({ id: 'c1m4', title: 'Golem Helix MK-I', type: 'boss', boss: 'golem', at: [0, 0, 60], obj: 'Détruis le Golem', pre: [['radio', 'Golem MK-I déployé. Neutralisation du sujet autorisée.'], ['elio', 'Je livrais des pizzas hier...']],
        post: [['mara', 'Tu l\'as... détruit. Elio, il faut quitter la ville. Le District Mort. J\'ai une planque là-bas.']] }),
    ] },
    { title: 'Le District Mort', region: 'industriel', missions: [
      M({ id: 'c2m1', title: 'La planque', type: 'goto', at: [-40, 0, -30], obj: 'Trouve la planque de Mara', pre: [['mara', 'Ma planque est dans le vieil entrepôt. Attention, Helix patrouille.']], post: [['mara', 'Ces brouilleurs autour du district... Ils traquent l\'énergie des Éveillés. Il faut les détruire.']] }),
      M({ id: 'c2m2', title: 'Brouilleurs', type: 'collect', item: 'brouilleur', count: 3, obj: 'Détruis les 3 brouilleurs Helix', guard: ['soldat', 'colosse', 'tireur'],
        post: [['radio', 'Brouilleurs hors ligne. Le Collecteur est en route.'], ['mara', 'Le Collecteur ? Elio, ce type vole les pouvoirs des Éveillés.']] }),
      M({ id: 'c2m3', title: 'Le Collecteur', type: 'boss', boss: 'collecteur', at: [40, 0, 40], obj: 'Survis au Collecteur', awakenEvent: { stage: 2, at: 0.4, lines: [['collecteur', 'Ton feu est à moi.'], ['elio', '...Non. Il y a autre chose. Plus profond.'], ['elio', 'Je sens... l\'orage. Et je sens chaque objet autour de moi.']] },
        pre: [['collecteur', 'Un nouveau. Ton pouvoir ira rejoindre ma collection.']], post: [['collecteur', 'Impossible... deux éléments...'], ['mara', 'Quelqu\'un t\'attend au Temple Oublié. Un vieil homme, Ossian. Il dit qu\'il t\'attend depuis 300 ans.']] }),
    ] },
    { title: 'Le Temple Oublié', region: 'temple', missions: [
      M({ id: 'c3m1', title: 'L\'ascension', type: 'trial', rings: 8, obj: 'Traverse les anneaux jusqu\'au sanctuaire (double saut, ruée aérienne)', pre: [['ossian', 'Le Noyau s\'est réveillé en toi. Montre-moi comment tu te déplaces, jeune Éveillé.']], post: [['ossian', 'Pas mal. Maintenant, les gardiens.']] }),
      M({ id: 'c3m2', title: 'Les gardiens de pierre', type: 'fight', at: [0, 0, 0], waves: [['golemp', 'spectre'], ['golemp', 'golemp', 'spectre', 'goule']], obj: 'Vaincs les gardiens', post: [['ossian', 'Le dernier gardien protège le sceau. Brise-le.']] }),
      M({ id: 'c3m3', title: 'Le Gardien Ancien', type: 'boss', boss: 'gardien', at: [0, 0, -50], obj: 'Brise le Gardien Ancien (casse sa posture pour atteindre son cœur)', awaken: 3,
        pre: [['ossian', 'Son cœur n\'est vulnérable que quand sa posture se brise. Parades, attaques lourdes.']], post: [['ossian', 'Le sceau est brisé. Gravité. Temps. Ils sont à toi maintenant.'], ['ossian', 'Le Noyau est un fragment de Nul, le Vide originel. Celui qui le porte devient sa porte... ou son geôlier.'], ['elio', 'Pas de pression, donc.']] }),
    ] },
    { title: 'La Forêt Sombre', region: 'foret', missions: [
      M({ id: 'c4m1', title: 'Traces', type: 'collect', item: 'trace', count: 4, obj: 'Suis les traces d\'énergie de Kade', guard: ['goule', 'spectre'], pre: [['mara', 'Un autre Éveillé est passé par la forêt. Kade. Il travaille peut-être pour Helix.']] }),
      M({ id: 'c4m2', title: 'Les bêtes d\'ombre', type: 'fight', at: [20, 0, -30], waves: [['goule', 'goule', 'goule'], ['spectre', 'goule', 'spectre', 'goule']], obj: 'Survis à la meute' }),
      M({ id: 'c4m3', title: 'Sylve', type: 'boss', boss: 'sylve', at: [0, 0, 40], obj: 'Vaincs la Reine de la Forêt', pre: [['sylve', 'Encore un porteur. La Faille vous attire tous... et je vous dévore tous.']], post: [['sylve', 'Le Néant... t\'attend... aux Hauteurs...'], ['mara', 'Kade est aux Hauteurs. Il t\'attend.']] }),
    ] },
    { title: 'Les Hauteurs', region: 'montagnes', missions: [
      M({ id: 'c5m1', title: 'L\'ascension glacée', type: 'trial', rings: 10, obj: 'Grimpe jusqu\'au sommet (lévitation, rebond mural)' }),
      M({ id: 'c5m2', title: 'Kade', type: 'boss', boss: 'kade', at: [0, 0, 0], obj: 'Affronte Kade', awakenEvent: { stage: 4, at: 0.35, lines: [['kade', 'Helix m\'a promis de me libérer du Noyau si je t\'amenais.'], ['elio', 'Alors on est pareils. Sauf que moi...'], ['elio', '...je ne fuis plus.']] },
        pre: [['kade', 'Elio Varn. On porte le même fardeau. Mais un seul de nous deux sortira d\'ici.']], post: [['kade', 'L\'espace lui-même t\'obéit... J\'avais tort.'], ['kade', 'Varek est au Laboratoire. Elle veut ouvrir la Faille en grand. Va.']] }),
    ] },
    { title: 'Le Laboratoire', region: 'labo', missions: [
      M({ id: 'c6m1', title: 'Infiltration', type: 'fight', at: [0, 0, -30], waves: [['soldat', 'tireur', 'colosse'], ['chasseur', 'drone', 'drone', 'soldat']], obj: 'Force l\'entrée du laboratoire' }),
      M({ id: 'c6m2', title: 'Les prisonniers', type: 'collect', item: 'cellule', count: 4, obj: 'Libère les 4 Éveillés prisonniers', guard: ['soldat', 'chasseur'], post: [['mara', 'Ils sont libres. Varek est au cœur du labo.']] }),
      M({ id: 'c6m3', title: 'Prototype Oméga', type: 'boss', boss: 'varek', at: [0, 0, 30], obj: 'Arrête le Dr Varek', pre: [['varek', 'Elio. Vous êtes la clé qui ouvre la porte de Nul. Je vous remercie d\'être venu jusqu\'à moi.']], post: [['varek', 'Trop tard... la Faille... est ouverte...'], ['elio', 'Alors j\'y vais.']] }),
    ] },
    { title: 'La Faille', region: 'faille', missions: [
      M({ id: 'c7m1', title: 'Les aberrations', type: 'fight', at: [0, 0, 0], waves: [['aberration', 'spectre', 'aberration'], ['ombre', 'aberration', 'ombre', 'spectre']], obj: 'Traverse la Faille' }),
      M({ id: 'c7m2', title: 'Le Héraut', type: 'boss', boss: 'heraut', at: [0, 0, 40], obj: 'Vaincs le Héraut', awaken: 5,
        pre: [['heraut', 'Porteur du fragment. Nul réclame ce qui lui appartient.']], post: [['elio', 'Ce silence... je le connais. Il était en moi depuis le début.'], ['ossian', 'L\'Éveil Absolu. Tu ne portes plus le Noyau, Elio. Tu ES le Noyau.']] }),
    ] },
    { title: 'Le Vide', region: 'vide', missions: [
      M({ id: 'c8m1', title: 'Nul', type: 'boss', boss: 'nul', at: [0, 0, 0], obj: 'Affronte Nul', final: true,
        pre: [['nul', 'Rends-moi ce que tu portes, et le monde retrouvera le silence.'], ['elio', 'Le monde n\'a pas besoin de silence. Il a besoin de bruit, de lumière, de gens.'], ['elio', 'Et il m\'a moi.']],
        post: [['nul', 'Un humain... ordinaire...'], ['elio', 'Je l\'étais. Plus maintenant.'], ['mara', 'Elio ! La Faille se referme ! Tu reviens ?'], ['elio', 'J\'ai encore une livraison à finir.']] }),
    ] },
  ];
  AW.allMissions = () => AW.CHAPTERS.flatMap((c, ci) => c.missions.map((m, mi) => Object.assign({ ci, mi }, m)));

  // ---------- Missions secondaires (par région) ----------
  AW.SIDE = {
    ville: [{ id: 'sv1', title: 'Course sur les toits', type: 'trial', rings: 8, reward: { sp: 1, item: 'gantscoursier' } }, { id: 'sv2', title: 'Nettoyage de quartier', type: 'fight', at: [-60, 0, -60], waves: [['soldat', 'tireur', 'eclaireur', 'soldat']], reward: { sp: 1, item: 'amulette' } }],
    industriel: [{ id: 'si1', title: 'Le Chasseur Alpha', type: 'boss', boss: 'alpha', at: [-60, 0, 60], reward: { sp: 2 } }, { id: 'si2', title: 'Ferraille volante', type: 'fight', at: [60, 0, -60], waves: [['drone', 'drone', 'drone', 'drone'], ['colosse', 'drone', 'drone']], reward: { sp: 1, item: 'gantsardents' } }],
    temple: [{ id: 'st1', title: 'Le chemin des anciens', type: 'trial', rings: 10, reward: { sp: 2, item: 'cristal' } }],
    foret: [{ id: 'sf1', title: 'Chasse nocturne', type: 'fight', at: [-50, 0, -50], waves: [['goule', 'goule', 'goule', 'goule'], ['spectre', 'spectre', 'goule', 'goule']], reward: { sp: 2, item: 'bague' } }],
    montagnes: [{ id: 'sm1', title: 'Le Wyrm des Cimes', type: 'boss', boss: 'wyrm', at: [60, 0, -60], reward: { sp: 3 } }],
    labo: [{ id: 'sl1', title: 'Données secrètes', type: 'collect', item: 'donnees', count: 3, guard: ['soldat', 'tireur'], reward: { sp: 2, item: 'manteau' } }],
    faille: [{ id: 'sr1', title: 'Échos de la Faille', type: 'fight', at: [-40, 0, 40], waves: [['ombre', 'ombre'], ['aberration', 'aberration', 'ombre']], reward: { sp: 3, item: 'reliquenoyau' } }],
    vide: [{ id: 'sz1', title: 'Le dernier anneau', type: 'trial', rings: 12, reward: { sp: 3, item: 'capevide' } }],
  };

  AW.ACHIEVEMENTS = [
    ['firstcombo', 'Alchimiste', 'Déclencher une combinaison de pouvoirs'], ['allcombos', 'Maître des forces', 'Découvrir les 11 combinaisons'],
    ['perfect10', 'Insaisissable', 'Réussir 10 esquives parfaites'], ['juggle', 'Jongleur', 'Garder un ennemi en l\'air pendant 8 coups'],
    ['finisher', 'Exécution', 'Réussir une exécution'], ['stage5', 'Absolu', 'Atteindre l\'Éveil Absolu'], ['story', 'Le Noyau', 'Terminer l\'histoire'],
    ['fragments', 'Collectionneur', 'Trouver 20 fragments du Noyau'], ['bossrush', 'Marathon', 'Terminer le Boss Rush'], ['survival15', 'Survivant', 'Atteindre la vague 15 en Survie'],
  ];
})();
