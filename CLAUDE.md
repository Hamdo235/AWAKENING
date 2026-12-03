# Notes pour Claude

- Joueur sur iPhone, sans Mac : web app pour Safari (paysage, tactile), installable en PWA. Interface en français.
- JavaScript + Three.js r149, scripts classiques dans l'ordre de `index.html`, espace de noms global `AW`. Pas de build.
- **Ce jeu doit rester totalement différent de Limit Breaker** (demande explicite du joueur) : roguelite en boucle temporelle,
  vue du dessus, pouvoirs automatiques, 2 boutons seulement (Rupture, Éveil), cartes à chaque niveau, fusions, méta-progression.
- Tout est procédural (ville à graine fixe, personnages, effets, sons Web Audio). Contenu 100 % original.
- Tests : Playwright + Chromium (`--use-gl=swiftshader`), intercepter `three.min.js` vers `vendor/`.
  Simulation accélérée possible : appeler `AW.G.update(0.05)` en boucle puis `AW.R.frame` de temps en temps.
- Fichiers : core (sauvegarde méta), data (éléments, pouvoirs, fusions, ennemis, chronologie, souvenirs, améliorations),
  render (ville, Vide, pools instanciés, effets « mode immédiat »), input, powers, events (chronologie + boss), game (boucle), ui.
