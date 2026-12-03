# AWAKENING — Les Dix Minutes

Roguelite en boucle temporelle, jouable dans Safari sur iPhone (paysage, tactile, installable sur l'écran d'accueil).

À minuit, le Vide efface Néo-Valcor. Le Noyau d'Elio rembobine le temps : chaque boucle dure dix minutes,
la ville est toujours la même, les mêmes événements arrivent aux mêmes heures… et Elio se souvient.

**Jouer :** https://hamdo235.github.io/AWAKENING/

## Comment on joue
- **Joystick** (n'importe où à gauche) : se déplacer. Les pouvoirs **tirent tout seuls**.
- **RUPTURE** : esquive éclair (invulnérable). **ÉVEIL** : quand la jauge est pleine, surcharge du Noyau.
- Clavier : ZQSD/WASD/flèches, Espace = Rupture, E = Éveil, Échap = pause.
- Chaque niveau : choisis 1 carte parmi 3 (nouveau pouvoir, niveau, talent).
- **Fusions** : deux pouvoirs au niveau 3 fusionnent (Plasma, Météore, Railgun, Singularité, Paradoxe, Flamme noire, Instant, Horizon, Trou noir, Éclipse).
- **Boucliers élémentaires** : certains ennemis et boss ne cèdent qu'à un élément précis.
- **Le mur du Vide** se referme sur la ville pendant les dix minutes.
- **Chronologie** : convoi Helix, Mara au Marché, la Tour Helix, le Collecteur, les Archives, Kade, le Héraut.
  Réunis les **trois Ancres dans la même boucle** pour briser le Héraut… et affronter Nul.
- **Entre les boucles (le Seuil)** : fragments de mémoire → améliorations permanentes, souvenirs, chronologie.
- Ton **fantôme** rejoue le trajet de ta boucle précédente. Le **rembobinage** te ramène quelques secondes en arrière quand tu tombes.

## Technique
JavaScript + Three.js r149, sans build. Tout est généré en code : ville, personnages, effets, sons et musique (Web Audio).
Fichiers : `core` (sauvegarde), `data` (pouvoirs, ennemis, chronologie, souvenirs), `render` (ville, Vide, effets),
`input`, `powers`, `events` (chronologie, boss), `game` (boucle), `ui`.
