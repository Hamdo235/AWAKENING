// AWAKENING — données : éléments, pouvoirs, fusions, passifs, ennemis, événements de la boucle, souvenirs, améliorations
(function () {
  const AW = window.AW;
  AW.LOOP_TIME = 600;

  AW.ELEMENTS = {
    feu: { name: 'Feu', color: 0xff6a2a, power: 'braise', g: 'F' },
    foudre: { name: 'Foudre', color: 0x4ad6ff, power: 'arc', g: 'Z' },
    tele: { name: 'Télékinésie', color: 0xc77dff, power: 'orbite', g: 'T' },
    gravite: { name: 'Gravité', color: 0x6f7bff, power: 'puits', g: 'G' },
    temps: { name: 'Temps', color: 0xffd04a, power: 'sablier', g: 'H' },
    espace: { name: 'Espace', color: 0x3dffb5, power: 'faille', g: 'E' },
    vide: { name: 'Vide', color: 0xff4fd8, power: 'neant', g: 'V' }
  };
  AW.BASE_ELEMENTS = ['feu', 'foudre', 'tele'];
  AW.unlockedElements = () => Object.keys(AW.ELEMENTS).filter(e => AW.BASE_ELEMENTS.includes(e) || AW.meta.mem['el_' + e]);

  const L = (arr, lv) => arr[Math.min(arr.length, lv) - 1];
  // pouvoirs automatiques : chacun se déclenche tout seul selon son rythme
  AW.POWERS = {
    braise: { el: ['feu'], name: 'Braise', max: 5, s: lv => ({ cd: L([1.2, 1.1, 1.0, 0.9, 0.8], lv), n: L([1, 1, 2, 2, 3], lv), dmg: L([14, 18, 22, 27, 32], lv), r: L([2.4, 2.7, 3, 3.3, 3.8], lv), burn: lv >= 5 }),
      desc: ['Lance une boule de feu qui explose sur l\'ennemi le plus proche.', '+ dégâts, + explosion', '2 boules de feu', '+ dégâts, + explosion', '3 boules, le sol brûle'] },
    arc: { el: ['foudre'], name: 'Arc', max: 5, s: lv => ({ cd: L([1.4, 1.3, 1.15, 1.05, 0.9], lv), n: L([3, 4, 5, 6, 8], lv), dmg: L([11, 14, 17, 21, 25], lv), range: 10 }),
      desc: ['Un éclair saute d\'ennemi en ennemi.', '+1 rebond, + dégâts', '+1 rebond, plus rapide', '+1 rebond, + dégâts', '8 rebonds'] },
    orbite: { el: ['tele'], name: 'Orbite', max: 5, s: lv => ({ n: L([2, 3, 3, 4, 5], lv), dmg: L([9, 10, 13, 15, 19], lv), r: L([3.2, 3.4, 3.8, 4.0, 4.4], lv), spin: L([2.4, 2.6, 2.9, 3.1, 3.4], lv) }),
      desc: ['Des débris tournent autour de toi et repoussent les ennemis.', '+1 débris', '+ dégâts, + portée', '+1 débris', '5 débris, rotation rapide'] },
    puits: { el: ['gravite'], name: 'Puits', max: 5, s: lv => ({ cd: L([4, 3.6, 3.2, 2.9, 2.6], lv), r: L([4, 4.5, 5, 5.5, 6.2], lv), dmg: L([6, 7, 9, 11, 14], lv), dur: L([2.4, 2.6, 2.8, 3, 3.4], lv) }),
      desc: ['Ouvre un puits de gravité qui aspire et écrase les ennemis.', '+ rayon', '+ dégâts, plus fréquent', '+ rayon, + durée', 'puits énorme'] },
    sablier: { el: ['temps'], name: 'Sablier', max: 5, s: lv => ({ cd: L([3.4, 3.1, 2.8, 2.5, 2.2], lv), r: L([6, 6.8, 7.5, 8.2, 9], lv), dmg: L([10, 13, 16, 19, 23], lv), slow: L([0.55, 0.5, 0.45, 0.4, 0.3], lv), erase: lv >= 3 }),
      desc: ['Une onde ralentit les ennemis autour de toi.', '+ rayon, + dégâts', 'l\'onde efface les projectiles ennemis', '+ rayon, ralentit plus', 'onde géante'] },
    faille: { el: ['espace'], name: 'Faille', max: 5, s: lv => ({ cd: L([2.2, 2, 1.8, 1.6, 1.4], lv), n: L([1, 1, 2, 2, 3], lv), dmg: L([22, 28, 32, 38, 46], lv), len: L([14, 16, 17, 19, 22], lv) }),
      desc: ['Tranche l\'espace : une ligne qui coupe tout sur son passage.', '+ dégâts, + longueur', '2 failles', '+ dégâts', '3 failles'] },
    neant: { el: ['vide'], name: 'Néant', max: 5, s: lv => ({ r: L([2.8, 3.1, 3.5, 3.8, 4.3], lv), dps: L([12, 15, 19, 23, 29], lv), steal: L([0.02, 0.025, 0.03, 0.035, 0.045], lv) }),
      desc: ['Une aura de Vide ronge les ennemis proches et te soigne un peu.', '+ rayon, + dégâts', '+ dégâts, + vol de vie', '+ rayon', 'aura dévorante'] },
    // fusions : deux pouvoirs niveau 3+ fusionnent en un seul, ce qui libère un emplacement
    plasma: { el: ['feu', 'foudre'], fusion: true, name: 'Plasma', max: 3, s: lv => ({ cd: L([0.9, 0.8, 0.7], lv), n: L([7, 8, 10], lv), dmg: L([30, 38, 48], lv), r: 2.8, range: 12 }),
      desc: ['Fusion Feu + Foudre : un éclair en chaîne qui fait exploser chaque cible.', '+ dégâts, + rebonds', 'chaîne de 10'] },
    meteore: { el: ['feu', 'gravite'], fusion: true, name: 'Météore', max: 3, s: lv => ({ cd: L([1.1, 0.95, 0.8], lv), dmg: L([75, 95, 120], lv), r: L([4.5, 5, 5.6], lv) }),
      desc: ['Fusion Feu + Gravité : des météores s\'écrasent sur les ennemis et brûlent le sol.', '+ dégâts', 'pluie de météores'] },
    railgun: { el: ['foudre', 'tele'], fusion: true, name: 'Railgun', max: 3, s: lv => ({ cd: L([0.9, 0.8, 0.7], lv), n: L([3, 4, 5], lv), dmg: L([48, 60, 75], lv), len: 34 }),
      desc: ['Fusion Foudre + Télékinésie : des rails perforants traversent tout.', '+1 rail', '5 rails'] },
    singularite: { el: ['tele', 'gravite'], fusion: true, name: 'Singularité', max: 3, s: lv => ({ n: L([3, 4, 5], lv), r: L([2.6, 2.9, 3.2], lv), dps: L([32, 42, 55], lv), orbit: 5.5 }),
      desc: ['Fusion Télékinésie + Gravité : des trous noirs miniatures tournent autour de toi.', '+1 singularité', '5 singularités'] },
    paradoxe: { el: ['temps', 'espace'], fusion: true, name: 'Paradoxe', max: 3, s: lv => ({ n: L([2, 3, 4], lv), cd: L([0.38, 0.34, 0.3], lv), dmg: L([20, 25, 30], lv) }),
      desc: ['Fusion Temps + Espace : tes doubles d\'autres secondes combattent à tes côtés.', '+1 double', '4 doubles'] },
    flammenoire: { el: ['vide', 'feu'], fusion: true, name: 'Flamme noire', max: 3, s: lv => ({ r: L([5, 5.6, 6.3], lv), dps: L([45, 58, 74], lv), boom: L([30, 40, 52], lv) }),
      desc: ['Fusion Vide + Feu : une aura de flammes noires ; les ennemis tués explosent.', '+ rayon, + dégâts', 'brasier du néant'] },
    instant: { el: ['temps', 'foudre'], fusion: true, name: 'Instant', max: 3, s: lv => ({ cd: L([2.4, 2.1, 1.8], lv), n: L([12, 16, 22], lv), dmg: L([55, 70, 88], lv), freeze: 1.2 }),
      desc: ['Fusion Temps + Foudre : le temps s\'arrête, la foudre frappe tous les ennemis visibles.', '+ cibles', 'foudre absolue'] },
    horizon: { el: ['gravite', 'temps'], fusion: true, name: 'Horizon', max: 3, s: lv => ({ cd: L([3.2, 2.8, 2.4], lv), r: L([7, 8, 9], lv), dmg: L([95, 120, 150], lv) }),
      desc: ['Fusion Gravité + Temps : une zone figée, puis écrasée d\'un coup.', '+ rayon, + dégâts', 'horizon absolu'] },
    trounoir: { el: ['espace', 'vide'], fusion: true, name: 'Trou noir errant', max: 3, s: lv => ({ r: L([6, 7, 8], lv), dps: L([42, 55, 70], lv), spd: L([6, 7, 8], lv) }),
      desc: ['Fusion Espace + Vide : un trou noir chasse les groupes d\'ennemis.', '+ rayon, + dégâts', 'dévoreur de rues'] },
    eclipse: { el: ['tele', 'vide'], fusion: true, name: 'Éclipse', max: 3, s: lv => ({ n: L([6, 8, 10], lv), dmg: L([26, 33, 42], lv), r: L([5.5, 6, 6.5], lv), spin: 3.4 }),
      desc: ['Fusion Télékinésie + Vide : une couronne de lames noires qui pulse.', '+2 lames', 'couronne de 10'] }
  };
  AW.FUSIONS = Object.keys(AW.POWERS).filter(k => AW.POWERS[k].fusion);

  AW.PASSIVES = {
    coeur: { name: 'Cœur', desc: '+20 PV max (et soigne)', max: 5 },
    elan: { name: 'Élan', desc: '+8 % vitesse', max: 5 },
    cadence: { name: 'Cadence', desc: 'Pouvoirs 8 % plus rapides', max: 5 },
    ampleur: { name: 'Ampleur', desc: '+12 % taille des zones', max: 5 },
    force: { name: 'Force', desc: '+12 % dégâts', max: 5 },
    aimant: { name: 'Aimant', desc: '+35 % rayon de ramassage', max: 5 },
    regen: { name: 'Régénération', desc: '+0,6 PV par seconde', max: 5 },
    chance: { name: 'Chance', desc: '+6 % de coups critiques', max: 5 }
  };

  // ennemis du Vide + drones Helix
  AW.ENEMIES = {
    eclat: { name: 'Éclat', hp: 9, spd: 4.4, dmg: 7, r: 0.55, xp: 1, geo: 'octa', size: 0.75, col: 0x1b1428, glow: 0xa070ff },
    rodeur: { name: 'Rôdeur', hp: 16, spd: 3.3, dmg: 10, r: 0.7, xp: 2, geo: 'tetra', size: 1.0, col: 0x24101a, glow: 0xff4f7a, dash: true },
    masse: { name: 'Masse', hp: 70, spd: 2.0, dmg: 16, r: 1.3, xp: 5, geo: 'ico', size: 1.5, col: 0x14141e, glow: 0x7a8aff },
    oeil: { name: 'Œil', hp: 22, spd: 2.7, dmg: 8, r: 0.8, xp: 3, geo: 'sphere', size: 0.9, col: 0x101018, glow: 0xfff0a0, ranged: true },
    tisseur: { name: 'Tisseur', hp: 48, spd: 1.6, dmg: 12, r: 1.1, xp: 6, geo: 'dodeca', size: 1.25, col: 0x0e1a18, glow: 0x3dffb5, spawner: true },
    drone: { name: 'Drone Helix', hp: 20, spd: 3.8, dmg: 8, r: 0.75, xp: 3, geo: 'box', size: 0.9, col: 0x2a0a0e, glow: 0xff3030, ranged: true },
    camion: { name: 'Camion Helix', hp: 420, spd: 2.2, dmg: 20, r: 2.2, xp: 25, geo: 'truck', size: 1, col: 0x2a2e38, glow: 0xff3030, convoy: true }
  };

  // Lieux de Néo-Valcor (coordonnées fixes, la ville est la même à chaque boucle)
  AW.PLACES = {
    horloge: { name: 'Place de l\'Horloge', x: 0, z: 0, r: 22 },
    marche: { name: 'Marché couvert', x: -92, z: -15, r: 17 },
    tour: { name: 'Tour Helix', x: 25, z: -106, r: 16 },
    gare: { name: 'Gare Centrale', x: 76, z: 96, r: 19 },
    archives: { name: 'Archives', x: 104, z: -36, r: 16 },
    toits: { name: 'Les Toits', x: -56, z: -64, r: 16 },
    quais: { name: 'Boulevard des Quais', x: 0, z: 30, r: 0 }
  };
  AW.RIVER = { z0: 46, z1: 56, bridges: [-70, 0, 76], bw: 6 };

  // la chronologie : chaque boucle, les mêmes choses arrivent aux mêmes heures (temps restant, en secondes)
  AW.EVENTS = [
    { id: 'convoi', name: 'Le convoi Helix', place: 'quais', from: 585, to: 470, kind: 'convoy', radio: [592, 'Radio Valcor', 'Un convoi Helix fonce sur le boulevard des Quais. Personne ne sait ce qu\'il transporte.'] },
    { id: 'mara', name: 'Sauver Mara', place: 'marche', from: 545, to: 420, kind: 'defend', dur: 25, radio: [548, 'Mara', 'Elio ! Je suis coincée au Marché couvert, ils sont partout !'] },
    { id: 'varek', name: 'La Tour Helix', place: 'tour', from: 480, to: 330, kind: 'hack', dur: 9, need: 'mara', lock: 'La porte de la Tour est verrouillée. Il faut un code… quelqu\'un doit le connaître.', radio: [482, 'Radio Valcor', 'Alerte à la Tour Helix : les sas sont bloqués.'] },
    { id: 'collecteur', name: 'Le Collecteur', place: 'gare', from: 450, to: 320, kind: 'boss', boss: 'collecteur', ancre: 'Ombre', radio: [452, 'Mara', 'Quelque chose d\'énorme s\'est installé dans la Gare. Il… ramasse les gens.'] },
    { id: 'archives', name: 'Les Archives', place: 'archives', from: 400, to: 270, kind: 'defend', dur: 22, need: 'varek', ancre: 'Savoir', lock: 'Les Archives sont scellées. Tu ne sais pas encore ce que tu cherches ici.', radio: [402, 'Ossian', 'Les Archives viennent de s\'allumer. Ça ne devrait pas arriver.'] },
    { id: 'kade', name: 'Kade', place: 'toits', from: 335, to: 190, kind: 'boss', boss: 'kade', ancre: 'Volonté', radio: [338, 'Kade', 'Le coursier. Je t\'attends sur les Toits. Viens voir ce qu\'est un vrai Éveillé.'] },
    { id: 'heraut', name: 'Le Héraut', place: 'horloge', from: 100, to: 0, kind: 'boss', boss: 'heraut', radio: [104, 'Radio Valcor', 'Le ciel se fend au-dessus de l\'Horloge. Qu\'est-ce que c\'est que ça…'] }
  ];
  AW.ANCRES = ['collecteur', 'archives', 'kade'];

  AW.BOSSES = {
    collecteur: { name: 'Le Collecteur', hp: 2200, r: 2.6, col: 0x2a2230, glow: 0xd0a0ff },
    kade: { name: 'Kade, l\'Éveillé rival', hp: 2700, r: 1.0, col: 0x1a2030, glow: 0x4ad6ff },
    heraut: { name: 'Le Héraut du Vide', hp: 8000, r: 3.2, col: 0xe8e8f0, glow: 0xffffff },
    nul: { name: 'NUL — le Vide originel', hp: 13000, r: 4.5, col: 0x000000, glow: 0xff4fd8 }
  };

  // souvenirs : ce qui reste quand la boucle recommence
  AW.MEMORIES = {
    boucle: { title: 'La première boucle', text: 'Le Vide a tout effacé… puis je me suis réveillé sur la place de l\'Horloge, dix minutes plus tôt. Le Noyau m\'a ramené. Et quelque chose s\'est éveillé : je sens le Temps. Je peux même le rembobiner quand je tombe.', unlock: 'temps' },
    convoi: { title: 'Le convoi', text: 'Les camions d\'Helix transportaient des cages pleines de Vide. Helix ne combat pas la brèche. Helix la nourrit.' },
    mara: { title: 'Mara', text: 'Mara m\'a donné le code de la Tour Helix : 0417. « C\'est Varek qui l\'a choisi. Elle sait ce qui se passe, Elio. Elle a toujours su. »' },
    varek: { title: 'Le Dr Varek', text: 'Varek : « Trois Ancres retiennent cette minute dans le temps : l\'Ombre, dans la Gare ; le Savoir, scellé aux Archives ; la Volonté, que porte Kade. Réunis-les dans la même boucle et le Héraut deviendra mortel. » Elle m\'a aussi appris à plier l\'Espace.', unlock: 'espace' },
    collecteur: { title: 'L\'Ancre de l\'Ombre', text: 'Le Collecteur gardait la première Ancre. En la touchant, j\'ai senti la Gravité se courber autour de moi.', unlock: 'gravite' },
    archives: { title: 'L\'Ancre du Savoir', text: 'Dans les Archives, Ossian avait tout noté : chaque boucle, la même minute, depuis des années. Je ne suis pas le premier porteur du Noyau.' },
    kade: { title: 'L\'Ancre de la Volonté', text: 'Kade a lâché l\'Ancre en tombant. « Je voulais juste que ça s\'arrête », a-t-il dit. Son Vide est passé en moi.', unlock: 'vide' },
    heraut: { title: 'Le Héraut', text: 'Avec les trois Ancres, le Héraut s\'est brisé. Derrière lui, il n\'y avait plus de ville. Seulement Nul.' },
    nul: { title: 'Minuit et une', text: 'J\'ai refermé Nul dans le Noyau. L\'Horloge a sonné minuit… puis minuit et une. Le temps repart. Néo-Valcor ne saura jamais combien de fois elle a disparu.' }
  };

  AW.DIALOGS = {
    prologue: [['', 'Néo-Valcor. 23 h 50.'], ['', 'Elio Varn, coursier, a livré ce soir un colis qu\'il n\'aurait jamais dû ouvrir : le Noyau.'], ['', 'À minuit, le Vide effacera la ville entière.'], ['', 'Mais le Noyau refuse la fin. Il rembobine. Encore. Et encore.'], ['Elio', 'Dix minutes. Je n\'ai que dix minutes.']],
    convoi: [['Elio', 'Des cages… pleines de Vide. Helix nourrit la brèche !']],
    mara: [['Mara', 'Tu es venu… Écoute, je n\'aurai peut-être pas le temps de le répéter.'], ['Mara', 'La Tour Helix. Le code est 0417. Va voir Varek, elle sait tout.'], ['Elio', 'Je m\'en souviendrai. Même si tu l\'oublies.']],
    varekLock: [['Elio', 'Verrouillé. Il me faut un code.']],
    varek: [['Dr Varek', 'Le porteur. Enfin. Combien de boucles, cette fois ?'], ['Dr Varek', 'Trois Ancres retiennent cette minute : l\'Ombre dans la Gare, le Savoir aux Archives, la Volonté que porte Kade.'], ['Dr Varek', 'Réunis-les dans la MÊME boucle, et le Héraut deviendra mortel. Va. Je ne me souviendrai pas de toi.']],
    collecteur: [['Le Collecteur', 'Encore toi… Tu reviens toujours. Je garde tout ce qui revient.']],
    collecteurWin: [['Elio', 'Une Ancre… l\'Ombre. Elle est froide.']],
    archives: [['Ossian', 'Tiens-les à distance ! Le sceau s\'ouvre !']],
    archivesWin: [['Ossian', 'Le Savoir est à toi. Et ces carnets… tu n\'es pas le premier, Elio.']],
    kade: [['Kade', 'Tu es en retard, coursier. Le Vide m\'a choisi bien avant toi.']],
    kadeWin: [['Kade', 'Prends-la… l\'Ancre. Fais-le, ce que je n\'ai pas su faire.']],
    heraut: [['Le Héraut', 'MINUIT EST DÉJÀ ÉCRIT. TU N\'ES QU\'UNE RATURE.']],
    herautShield: [['Elio', 'Mes coups ne le touchent pas… Il me faut les trois Ancres dans la même boucle !']],
    herautWin: [['Elio', 'Le ciel se déchire… il y a quelque chose derrière.'], ['NUL', '…']],
    nulWin: [['Elio', 'Minuit… et une.'], ['Mara', 'Elio ? Pourquoi tu pleures ? Il ne s\'est rien passé.'], ['Elio', 'Rien du tout. Rentrons.']]
  };

  AW.META = [
    { id: 'vie', name: 'Vitalité', desc: '+15 PV max', max: 5, cost: [8, 16, 28, 42, 60] },
    { id: 'force', name: 'Résonance', desc: '+6 % dégâts', max: 5, cost: [10, 20, 34, 50, 70] },
    { id: 'elan', name: 'Élan', desc: '+5 % vitesse', max: 3, cost: [10, 22, 40] },
    { id: 'aimant', name: 'Attraction', desc: '+20 % rayon de ramassage', max: 3, cost: [6, 14, 26] },
    { id: 'relance', name: 'Instinct', desc: '+1 relance de cartes par boucle', max: 3, cost: [12, 26, 45] },
    { id: 'savoir', name: 'Mémoire vive', desc: 'Commence avec 1 carte de plus', max: 2, cost: [30, 65] },
    { id: 'rembob', name: 'Rembobinage', desc: '+1 retour en arrière quand tu tombes', max: 2, cost: [40, 85], need: 'boucle' },
    { id: 'echo', name: 'Écho combattant', desc: 'Ton fantôme de la boucle précédente attaque', max: 3, cost: [20, 45, 75] },
    { id: 'choix', name: 'Clairvoyance', desc: '4 cartes au lieu de 3', max: 1, cost: [70] },
    { id: 'sursis', name: 'Sursis', desc: '+15 s avant l\'effacement (au début)', max: 2, cost: [45, 90] }
  ];
})();
