# Guide d'intégration du contenu

## 1. Réussites (205)
Source : le PDF des réussites. Régénération :
```bash
pip install pymupdf pillow
python3 tools/import_pdf.py chemin/vers/reussites.pdf
```
Le script écrit `src/data/achievements.data.json` (id `a-<année>-<n>`, titre, description, mot d'anagramme `shortName`,
catégorie, image) et les images dans `public/assets/achievements/`. Les corrections (titres collés au texte, textes manquants,
2013 complétée) et les titres 2027–2046 (le PDF n'a pas de texte pour ces années) sont écrits dans le script.
On peut aussi éditer le JSON à la main. Champ optionnel `quiz: { question, choices, answer }` pour une question dédiée.
- **Trouver l'erreur** : faux souvenirs 2021–2025 dans `FAKES` (`src/data/achievements.ts`).

## 2. Boss
Fichier : `src/data/bosses.ts` : `name`, `lore`, `hp`, `speed`, `patterns` (`radial`, `aimed`, `spiral`, `charge`, `rain`),
`attackDelay`, `rewardPtc`, `unlockCosmetic`, `facing` (sens du personnage sur les images), `arena`
(`surveillance`, `estrade`, `cyber`, `armurerie` : décors dans `src/boss/arenaDecor.ts`).
Sprites : 4 poses par boss dans `docs/references/bosses/<boss>_{repos,attaque1,attaque2,touche}.jpg`,
converties (fond retiré) par `python3 tools/build_sprites.py` vers `public/assets/bosses/`.

## Pingouin
`src/world/penguin.ts` : les 10 sujets du Hall (`TOPICS`) et les explications de chaque aile (`MECHANIC_INTRO`).

## Salle 2013 : portraits
Remplacer `public/assets/room2013/portrait-1.jpg` … `portrait-5.jpg` (carrés, ~320 px) par les 5 photos d'Edward Snowden.
Les visuels actuels sont provisoires (tirés des sprites du boss).

## Équipement
`src/data/equipment.ts` : armes (dégâts, cadence, vitesse, portée, plombs, dispersion) et armures (boucliers, esquive).

## 3. Casino
1. Créer `src/casino/monJeu.ts` qui exporte un objet `CasinoGame` (voir `slotMachine.ts`).
2. Le placer dans `CASINO_GAMES` (`src/casino/registry.ts`) ; la roulette (`roulette.ts`, croupier dans `croupier.ts`) est `CASINO_TABLE`.
Un jeu reçoit `{ store, ui }` : `store.spendPtc(n)`, `store.data.ptc += gain; store.save()`, `ui.openModal(...)`.

## 4. Boutique et cosmétiques
- Objets : `src/data/shopItems.ts`. Un nouvel objet va dans l'inventaire (`store.itemCount(id)` / `store.useItem(id)`), et son effet se code là où il s'applique.
- Cosmétiques : `src/data/cosmetics.ts` (sweat recoloré ou aura ; déblocage gratuit, en PTC ou par un boss).

## 5. Ordre des mécaniques
`BLOCKS` dans `src/data/progression.ts` (mécanique + nombre de salles de chaque aile ; boss : `BOSS_AFTER`). Pour ajouter une mécanique : créer un fichier dans `src/mechanics/`
qui implémente l'interface `Mechanic` (`types.ts`), puis l'enregistrer dans `registry.ts`.

## 6. Personnage
Les planches sources sont dans `docs/references/player_*.webp`. Pour régénérer l'atlas : `npm run atlas`.
