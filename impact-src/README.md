# IMPACT — phase 1 (source)

Jeu de combat 1 contre 1 vu de côté. Phase 1 : un combattant jouable contre un mannequin d'entraînement.

- `npm ci`, puis `npx vite` (développement) ou `npx vite build` (sortie dans `dist/`, publiée dans `../impact/`).
- Les fichiers lourds ne sont pas dupliqués ici. Pour construire, copier `../impact/anims/` vers `public/anims/` et `../impact/models/` vers `public/models/`.
- Les animations sont des clips Mixamo **convertis** (JSON intégré au jeu). Les fichiers FBX d'origine ne sont jamais publiés.
- Test robot : `node tools/robot.mjs http://localhost:5174/` (Playwright + Chromium).
