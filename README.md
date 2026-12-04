# 🏛️ 40 niveaux de l'humanité (2006–2046)

Jeu web en **3D isométrique** (Three.js) réalisé pour la **Nuit de l'Info 2026**.
Vos souvenirs du futur s'effacent : traversez les 41 salles du musée (une par année), inspectez les 205 réussites de l'Humanité, relevez les épreuves des portes et battez les gardiens.

## Lancer le jeu

```bash
npm install
npm run dev        # http://localhost:5173
```

`npm run build` produit une version statique dans `dist/`. `npm test` lance les tests de progression.
Le workflow `.github/workflows/deploy.yml` déploie le jeu sur GitHub Pages à chaque push sur `main` ou `dev` (il faut d'abord activer Pages avec la source « GitHub Actions » dans les réglages du dépôt).

## Commandes (PC)

| Touche | Action |
|---|---|
| **Z Q S D** | se déplacer |
| **E** | inspecter / interagir |
| **Flèches** | tirer (boss) |
| **T** | Boussole à cartes (aile Collecte) |
| **I** | Inventaire (armes, armures, objets) |
| **Espace** | Bouclier (boss, maintenir) |
| **1–5** / **B** | Changer d'arme / bandage (boss) |
| **M** | musique on/off |
| **Échap** | menu / fermer |

## Déroulement

- **Hall (Hub)** : point d'apparition. **Kernel, le pingouin** (mascotte Cyber PLeutre) accueille le joueur et répond sur 10 sujets. Armoire = **vestiaire**, grande porte = lancer/reprendre la visite, petite porte = mémo des commandes.
- **41 salles, une par année de 2006 à 2046**, 5 réussites chacune (205 au total, importées du PDF). Le numéro de salle et l'année sont affichés en haut à gauche.
- **8 ailes**, chacune avec sa mécanique ; la première salle de chaque aile est un **checkpoint** où le pingouin explique la nouvelle règle. Un échec renvoie au checkpoint.
- **4 gardiens** (arène séparée, combat façon *The Binding of Isaac*, une phase) après les salles 10, 20, 30 et 41, puis **casino** et **boutique**.
- **Mode libre** (menu Échap, désactivé par défaut) : à chaque porte, choisir entre relever le défi ou passer à la salle suivante ; les gardiens peuvent aussi être passés (sans récompense).
- **Casino** : table de **roulette** européenne tenue par un croupier, **Machine à Souvenirs**, **Roue du Temps**, **Avant/Après** (dater la réussite suivante), **Dés de l'Avenir**.
- **Boutique** : consommables (Passe-Épreuve, indices, cœurs, double PTC, boussole, **bandages**, **trousse de réanimation**), **5 armes** (pistolet, mitraillette, fusil à pompe, laser, canon) et **3 armures** (points de bouclier, esquive). Inventaire : touche **I** ; en combat, **1–5** changent d'arme et **B** utilise un bandage.
- **Salle 2013** : décor spécial « l'année Snowden » (caméras qui suivent le joueur, écrans d'interception, dossiers classifiés) et 5 portraits d'Edward Snowden (`public/assets/room2013/portrait-1..5.jpg`). Le sol reprend le dallage « hacker vert » de l'arène du boss Snowden (`hackerFloor` dans `src/boss/arenaDecor.ts`).
- **Combat** : chaque coup de boss retire un demi-cœur ; **Espace** (maintenir) lève un bouclier qui pare les projectiles (jauge de 2 s, recharge en 4 s, pas de tir pendant la garde).
- **Boutique** tenue par **Marcel**, le vendeur (derrière son comptoir, il salue quand on approche).
- **Secrets** : une **trappe** sous le tapis à bosse du Hall mène à la **Salle -1** (cave secrète : statue dorée de Kernel +50 PTC, ordinateur PLeutre-OS, caisses à fouiller, coffre à code). La **Salle 6** (2011) est entièrement **à l'envers**.
- **10 chapeaux secrets** (Commun → Légendaire) cachés dans le musée ; une fois trouvés, ils s'ajoutent au vestiaire (liste : `src/data/hats.ts`, cachettes : `src/world/hats.ts`).
- **PTC (Pleutre-Coins)** : +1 par réussite inspectée (la première fois), +5 par porte franchie, une récompense par boss, et le casino.

### Les 8 ailes (modifiables dans `BLOCKS`, `src/data/progression.ts`)
| Salles | Années | Mécanique |
|---|---|---|
| 1–5 | 2006–2010 | **Quiz** (description → réussite, réussite exposée, domaine) |
| 6–10 | 2011–2015 | **Memory** des réussites de la salle |
| 11–15 | 2016–2020 | **Anagramme** d'un mot-clé (3 essais) |
| 16–20 | 2021–2025 | **Trouver l'erreur** : désigner le faux souvenir |
| 21–25 | 2026–2030 | **Trouver les cartes** : 1 carte cachée par salle, les 5 ouvrent la dernière porte |
| 26–30 | 2031–2035 | **Simon** sur les 5 réussites, avec des sons, séquence croissante |
| 31–35 | 2036–2040 | **Guess the Year** : dater une réussite déjà croisée (curseur de 1980 à 2070, ±5 ans acceptés) |
| 36–41 | 2041–2046 | **Deckbuilder** contre « La Porte » : les réussites inspectées deviennent des cartes |

### Les gardiens
| Après la salle | Boss | Projectiles | Attaques spéciales (toujours annoncées) |
|---|---|---|---|
| 10 | Edward Snowden (30 PV) | dossiers classifiés | zones de surveillance, laser |
| 20 | Donald Trump (40 PV) | pièces d'or | pluie d'or (ombres au sol), charge, onde de choc |
| 30 | Le Hacker (50 PV) | glyphes 0/1 | pare-feu avec trou vert, lasers, tourbillon, zones |
| 41 | Le Robot Chevalier (65 PV, bouclier directionnel) | éclats violets | charge, onde de choc, lasers, pare-feu, tourbillon, pluie |

Chaque attaque spéciale affiche d'abord un avertissement (ligne ou cercle rouge, ombre, flèche au sol, trou signalé en vert) avant de frapper. Code : `src/boss/hazards.ts`, et les listes `patterns` dans `src/data/bosses.ts`.

### Ambiance et finitions
- **Arrivée** : à chaque lancement, courte cinématique (~4 s, Espace / Entrée / clic pour passer) : la petite porte du mur vert s'ouvre, le visiteur (avec son personnage, son skin et son chapeau) entre en marchant du seuil jusqu'au Hall, puis Kernel l'accueille. Code : `playEntrance` dans `src/world/game.ts`.
- **Finitions communes** (`src/render/polish.ts`) : ombres douces sous les personnages et les meubles, occlusion au pied des murs, flaques de lumière, poussière dans la lumière, reflets de vitre sur les tableaux, vignette, transitions en fondu avec léger recadrage.
- **Petits détails** : nuages de poussière à chaque pas, son coupé quand l'onglet passe en arrière-plan.
- **Appliques murales** : petites lampes en laiton à abat-jour chaud, avec halo sur le mur et léger scintillement, dans le Hall, les salles du musée et la boutique (option `sconces` de `buildShell`). Volontairement absentes des arènes de boss, de la salle 2013 (Snowden), du casino (néons) et de la Salle -1 (torches).
- **Arène de Snowden** : sol « hacker vert » : dallage quasi noir, grille matricielle aux joints lumineux, glyphes de code, pluie de code animée, goulottes de données et lueurs vertes discrètes.

### Easter egg : code secret
Tapez **`zszsqdqdba`** (ou ↑ ↓ ↑ ↓ ← → ← → B A) n'importe où hors d'un champ de texte (`src/world/konami.ts`) :
- bandeau « CODE SECRET ! » et pluie de pièces PTC, glyphes et confettis 8-bit ;
- message de Kernel ;
- la première fois : succès « Rétro-gamer » (+100 PTC et l'**Aura 8-bit**, couleurs qui clignotent façon console, portée tout de suite) ;
- à chaque fois : bascule du **mode rétro** (lignes de balayage d'écran cathodique, couleurs plus vives).

### Code raccourci : `azertyuiop`
Taper **`azertyuiop`** (hors champ de texte) téléporte devant la porte du dernier gardien : salle 41 (2046), épreuves de la dernière aile validées, porte du fond ouverte, checkpoint salle 36. Il suffit d'appuyer sur E pour affronter le Robot Chevalier.

### Écran de connexion
Façade du musée la nuit (murs vert et bordeaux, lambris, appliques, poussière dorée), frise des 41 années qui défile, Kernel qui fait signe. On entre **uniquement en cliquant** sur le billet « ▶ Cliquer pour jouer ».

### Succès (touche U, menu Échap, livre d'or de la salle de fin)
Notification animée au déblocage ; récompenses versées directement (aucune n'exige le shop ni le casino). Code : `src/data/successes.ts`, `src/world/successes.ts`.
| Succès | Condition | Récompense |
|---|---|---|
| 🏛️ Le musée est sauvé | finir le jeu une fois | +150 PTC · Sweat du conservateur |
| 🧘 Fait main | finir sans aucun achat chez Marcel (shop) | +120 PTC · Aura de l'ascète |
| 🎲 Joueur prudent | finir sans aucune mise au casino | +120 PTC · Sweat bordeaux « joueur prudent » |
| 👑 Collectionneur | posséder tous les cosmétiques du vestiaire | +300 PTC · Aura du collectionneur |
| 🕹️ Rétro-gamer | taper le code `zszsqdqdba` | +100 PTC · Aura 8-bit |
| 🎩 Chasseur de chapeaux | trouver les 10 chapeaux cachés | +100 PTC |
| 🕯️ Sous le tapis | découvrir la Salle -1 | +40 PTC |
| ⚔️ Gardien des gardiens | vaincre les 4 gardiens | +80 PTC |

Le suivi « sans shop / sans casino » repart à zéro à chaque nouvelle partie.

### Salle des remerciements (fin du jeu)
Après la dernière salle : bannière, guirlandes, confettis, tapis rouge, appliques. Six personnages en arc remercient le joueur avec des bulles de texte nettes (Edward Snowden, Marcel le vendeur, Kernel, le croupier, le Hacker, le Robot Chevalier) ; E pour un message plus long. Un livre d'or affiche les succès, la porte ramène au Hall pour une nouvelle visite.

### Personnages jouables (onglet « Personnages » du vestiaire)
| Personnage | Apparence | Bonus | Déblocage |
|---|---|---|---|
| Max | le visiteur d'origine | aucun (polyvalent) | gratuit |
| Inès | peau foncée, coupe afro | +1 cœur en combat | gratuit |
| Léo | petit, roux | vitesse +12 % | gratuit |
| Léa | cheveux longs | bouclier +35 % | 40 PTC |
| Hugo | grand, chignon, lunettes noires, barbe | cadence de tir +18 % | 60 PTC |
| Kernel | la mascotte, se dandine | vitesse +8 % | écouter ses 10 sujets |
| Le Hacker | sprite du boss | cadence de tir +18 % | battre le Hacker |
| Robot Chevalier | sprite du boss | +1 cœur en combat | battre le Robot |

Données : `src/data/characters.ts`, atlas générés dans `src/render/characterAtlas.ts`. Les chapeaux et accessoires se calent automatiquement sur la tête mesurée de chaque frame (réglages par chapeau : `FITS` dans `src/data/hats.ts`).

### Vestiaire
Onglets **Skins** (9, changent tout le corps : Rétro 8-bit, Zombie, Glace, Fantôme, Ombre, Robot métal, Néon, Statue dorée), **Sweats**, **Chapeaux** (10 secrets + 4 en vente), **Accessoires** (lunettes, moustache, monocle, visière) et **Auras** (dont l'arc-en-ciel), avec un aperçu du personnage en direct (survoler = essayer). Données : `src/data/skins.ts`, `src/data/hats.ts`, `src/data/cosmetics.ts`.

## Architecture

```
src/
  core/       input (ZQSD), state (sauvegarde localStorage), audio WebAudio, rng déterministe
  data/       achievements (+ achievements.data.json importé du PDF), rooms, progression, bosses, shopItems, cosmetics
  render/     engine (caméra iso, rendu pixel), roomBuilder (murs, portes, bancs…), player (sprite), textures
  world/      game (boucle, scènes), scenes (Hub, salle, casino, boutique), penguin (mascotte + dialogues)
  mechanics/  une mécanique par fichier + registry.ts
  boss/       combat de boss + décors d'arène
  casino/     interface CasinoGame + registry (emplacements prêts à brancher)
  ui/         fenêtres, vestiaire, boutique, fiche de réussite
tools/        import_pdf.py (réussites + images), build_sprites.py (boss, pingouin), build_player_atlas.py
docs/         images de référence + INTEGRATION.md
```

L'intégration des vraies données (réussites, images, boss, jeux de casino) est décrite dans [docs/INTEGRATION.md](docs/INTEGRATION.md).
