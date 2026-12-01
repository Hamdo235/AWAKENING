# Notes pour Claude

- Joueur sur iPhone, sans Mac : web app pour Safari (paysage, tactile), installable en PWA. Interface en français.
- JavaScript + Three.js r149, scripts classiques dans l'ordre de `index.html`, espace de noms global `AW`. Pas de build.
- Tout est procédural (personnages, effets, sons Web Audio). Contenu 100 % original.
- Tests : Playwright + Chromium (`--use-gl=swiftshader`), intercepter `three.min.js` vers `vendor/`.
- Fichiers : core (sauvegarde), data (pouvoirs, ennemis, boss, régions, histoire), character + hero (modèles), fx, world (régions, collisions),
  audio, input, actors (ennemis/boss), player, powers (capacités/combos/ultimes), game (boucle, missions, caméra), ui (menus, modes).
