# AWAKENING — The Power Within

Action-RPG 3D surnaturel, jouable dans Safari sur iPhone (installable sur l'écran d'accueil) et sur PC.

Elio Varn, coursier de 19 ans à Néo-Valcor, voit le Noyau — un fragment de Nul, le Vide originel — s'éveiller en lui.
De simple humain, il devient un être capable de plier la réalité.

## Contenu
- **7 pouvoirs, 41 capacités** : Feu, Foudre, Télékinésie, Gravité, Temps, Espace, Vide.
- **11 combinaisons** : enchaîne deux éléments en moins de 2,5 s (Feu + Gravité = Effondrement Météorique, etc.).
- **6 stades d'Éveil** avec nouveaux déplacements : double saut, esquive, ruée aérienne, super-vitesse, lévitation, rebond mural, esquive-téléportation, vol libre. Mode ÉVEIL et 5 attaques ultimes.
- **Combat** : combos au sol et en l'air, lanceur + poursuite aérienne, plongeon, attaque chargée, esquive parfaite (ralenti), parade, posture et exécutions.
- **8 régions** (ville, district industriel, temple, forêt, montagnes, laboratoire, Faille, Vide) : toits praticables, objets à lancer, fragments cachés, coffres, camps d'ennemis, météo.
- **8 chapitres, 22 missions**, 10 missions secondaires, **10 boss** à phases (dont 2 cachés) avec attaques signalées.
- **Progression** : niveaux, 6 caractéristiques, arbres de compétences par élément, maîtrise, 19 équipements, succès.
- **Modes** : Histoire, Exploration libre, Arène d'entraînement, Boss Rush, Survie, 4 Défis.
- **Sauvegarde** : 3 emplacements, sauvegarde auto, export/import par code.

## Commandes PC
WASD bouger · souris (glisser / double-clic) caméra · clic gauche / J frappe · clic droit / K lourd · Espace saut · Maj esquive · X garde ·
E / R / F capacités · Q élément suivant (1-7 direct) · G éveil · V ultime · T cible · M carte · Échap menu

## Technique
JavaScript + Three.js r149 (`vendor/`, licence MIT), sans outil de build. Personnages, effets, monde et sons générés en code.
PWA : `manifest.json` + `sw.js` (hors connexion une fois servi en HTTPS).
