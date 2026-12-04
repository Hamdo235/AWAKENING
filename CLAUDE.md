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

## IMPACT (jeu de combat 1v1 vu de côté) — état au 4 déc. 2026
- `impact-poc/` : preuve de concept validée (iPhone 15 Pro Max, écran d'accueil, résolution ×2 : 60 i/s).
- `impact/` : **phase 1 jouable** (build Vite) · `impact-src/` : source TypeScript (Three.js 0.187 + @pixiv/three-vrm 3.6).
  Joueur contre mannequin : boucle fixe 60 Hz, joystick + POING/PIED/GARDE/SAUT, combo poing→poing→pied = mise au sol,
  garde, gel à l'impact, effets, sons Web Audio, hors ligne (sw.js limité aux caches `impact-*`).
- Animations : 7 clips Mixamo du joueur **convertis en JSON** (`impact/anims/`). Les FBX bruts restent dans le dépôt
  **privé** Hamdo235/impact-sources — ne jamais les publier.
- Provisoire : marche = garde accélérée, saut en poses clés, pas de coups aériens.
- Prochaines étapes : vrai test iPhone 10 min (chaleur/fluidité), retours du joueur, nouvelles animations Mixamo
  (pas avant/arrière, saut, autres coups, victoire), puis IA adverse et vrai 2e combattant.
