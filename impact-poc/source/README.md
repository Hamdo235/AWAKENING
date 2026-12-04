# IMPACT — preuve de concept (code source)

Démo publiée : https://hamdo235.github.io/AWAKENING/impact-poc/

- `src/retarget.ts` : reciblage Mixamo → squelette humanoïde VRM normalisé (clips indépendants du personnage).
- `src/keyframes.ts` : animations de combat en images clés + recalage automatique des pieds au sol.
- `src/main.ts` : arène, caméra latérale, MToon, fondus, ancrage au sol, test de charge, import FBX/VRM, rapport.
- `src/bake.ts` + `tools/bake.mjs` : conversion hors ligne des FBX/GLB Mixamo (dossier `raw/`, **jamais publié**) en JSON.
- `tools/optimize_vrm.py` : réduction des textures d'un VRM sans perdre les extensions VRM.
- `tools/validate.mjs`, `tools/blend.mjs`, `tools/smoke.mjs` : tests automatiques (Playwright + Chromium).

Construction : `npm ci && npx vite build` (Node 22). Les fichiers Mixamo bruts ne sont pas dans ce dépôt.
